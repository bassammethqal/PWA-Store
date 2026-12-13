import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { MemoryCacheService } from '../../common/cache/memory-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

@Injectable()
export class JwtAccessStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly fallbackCache = new MemoryCacheService();

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_ACCESS_SECRET') || 'dev-only-change-in-production-access-secret',
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (!payload?.sub || payload.type !== 'access') {
      throw new UnauthorizedException('Invalid access token');
    }

    const cache = this.cache ?? this.fallbackCache;
    return cache.getOrLoad(
      `auth:user:${payload.sub}`,
      async () => {
        const user = await this.prisma.user.findFirst({
          where: { id: payload.sub, deletedAt: null },
          select: {
            id: true,
            email: true,
            username: true,
            emailVerifiedAt: true,
            isActive: true,
            userRoles: {
              select: {
                role: {
                  select: {
                    key: true,
                    rolePermissions: {
                      select: {
                        permission: {
                          select: { key: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!user || !user.isActive) {
          throw new UnauthorizedException('Account is inactive or not found');
        }

        const roles = user.userRoles.map((ur) => ur.role.key);
        const permSet = new Set<string>();
        for (const ur of user.userRoles) {
          for (const rp of ur.role.rolePermissions) {
            permSet.add(rp.permission.key);
          }
        }

        return {
          id: user.id,
          email: user.email,
          username: user.username,
          emailVerifiedAt: user.emailVerifiedAt,
          isActive: user.isActive,
          roles,
          permissions: Array.from(permSet),
        };
      },
      { ttlMs: 15_000, staleTtlMs: 30_000 },
    );
  }
}
