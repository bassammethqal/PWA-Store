import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  const makeContext = (user: unknown): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  it('allows access when no permissions or verified email are required', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    expect(guard.canActivate(makeContext(null))).toBe(true);
  });

  it('blocks unverified email when RequireVerifiedEmail is set', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockImplementation((key: string) => {
        if (key === 'requireVerifiedEmail') return true;
        return undefined;
      }),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    expect(() =>
      guard.canActivate(
        makeContext({
          id: 'u1',
          emailVerifiedAt: null,
          roles: ['user'],
          permissions: ['reviews.create'],
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('enforces required permissions and grants super_admin full access', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockImplementation((key: string) => {
        if (key === 'requiredPermissions') return ['apps.review'];
        return undefined;
      }),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    expect(() =>
      guard.canActivate(
        makeContext({
          id: 'u1',
          emailVerifiedAt: new Date(),
          roles: ['user'],
          permissions: ['reviews.create'],
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(
      guard.canActivate(
        makeContext({
          id: 'm1',
          emailVerifiedAt: new Date(),
          roles: ['review_moderator'],
          permissions: ['apps.review'],
        }),
      ),
    ).toBe(true);

    expect(
      guard.canActivate(
        makeContext({
          id: 'a1',
          emailVerifiedAt: new Date(),
          roles: ['super_admin'],
          permissions: [],
        }),
      ),
    ).toBe(true);
  });
});
