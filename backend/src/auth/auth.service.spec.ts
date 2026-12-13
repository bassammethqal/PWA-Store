import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  const createService = () => {
    const prisma = {
      user: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      role: {
        findUnique: jest.fn(),
      },
      authSession: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      verificationToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    } as unknown as PrismaService;

    const jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
      verifyAsync: jest.fn(),
    } as unknown as JwtService;

    const config = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_ACCESS_SECRET') return 'test-access-secret';
        if (key === 'JWT_REFRESH_SECRET') return 'test-refresh-secret';
        return undefined;
      }),
    } as unknown as ConfigService;

    const mailService = {
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    } as unknown as MailService;

    return {
      service: new AuthService(prisma, jwtService, config, mailService),
      prisma,
      jwtService,
      mailService,
    };
  };

  it('rejects registration if email already exists', async () => {
    const { service, prisma } = createService();
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ email: 'dup@example.com', username: 'other' });

    await expect(
      service.register(
        {
          firstName: 'Ali',
          lastName: 'Hassan',
          username: 'alihassan',
          email: 'dup@example.com',
          password: 'Password123!',
        },
        {},
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('registers user with default user role only and issues tokens', async () => {
    const { service, prisma, mailService } = createService();
    (prisma.user.findFirst as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'u-1',
        email: 'new@example.com',
        username: 'newuser',
        emailVerifiedAt: null,
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        profile: { firstName: 'New', lastName: 'User' },
        developerProfile: null,
        userRoles: [{ role: { key: 'user', rolePermissions: [{ permission: { key: 'favorites.manage' } }] } }],
      });
    (prisma.role.findUnique as jest.Mock).mockResolvedValue({ id: 'role-user', key: 'user' });
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: 'u-1', email: 'new@example.com' });

    const res = await service.register(
      {
        firstName: 'New',
        lastName: 'User',
        username: 'newuser',
        email: 'new@example.com',
        password: 'Password123!',
      },
      { ipAddress: '127.0.0.1' },
    );

    expect(res.user.roles).toEqual(['user']);
    expect(res.accessToken).toBe('signed-jwt-token');
    expect(res.refreshToken).toBe('signed-jwt-token');
    expect(mailService.sendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  it('revokes all sessions if refresh token reuse is detected', async () => {
    const { service, prisma, jwtService } = createService();
    (jwtService.verifyAsync as jest.Mock).mockResolvedValue({ sub: 'u-1', jti: 'sess-1', type: 'refresh' });
    (prisma.authSession.findUnique as jest.Mock).mockResolvedValue({
      id: 'sess-1',
      userId: 'u-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 100000),
      refreshTokenHash: 'abc',
    });

    await expect(service.refresh({ refreshToken: 'reused-token-string' }, {})).rejects.toThrow(UnauthorizedException);
    expect(prisma.authSession.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rejects invalid password on login', async () => {
    const { service, prisma } = createService();
    const hash = await argon2.hash('CorrectPass123!');
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({
      id: 'u-1',
      email: 'u@example.com',
      passwordHash: hash,
      isActive: true,
    });

    await expect(service.login({ login: 'u@example.com', password: 'WrongPassword' }, {})).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
