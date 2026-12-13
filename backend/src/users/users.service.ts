import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {}

  async listUsers(params: { search?: string; role?: string; page?: number; perPage?: number }) {
    const page = Math.max(1, params.page || 1);
    const perPage = Math.min(50, Math.max(1, params.perPage || 20));
    const skip = (page - 1) * perPage;

    const where: Record<string, unknown> = { deletedAt: null };
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { username: { contains: q, mode: 'insensitive' } },
        { profile: { firstName: { contains: q, mode: 'insensitive' } } },
        { profile: { lastName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    if (params.role?.trim()) {
      where.userRoles = { some: { role: { key: params.role.trim() } } };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          username: true,
          emailVerifiedAt: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          profile: true,
          userRoles: {
            select: { role: { select: { id: true, key: true, nameAr: true, nameEn: true } } },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u) => ({
        ...u,
        roles: u.userRoles.map((ur) => ur.role),
        userRoles: undefined,
      })),
      meta: {
        page,
        perPage,
        total,
        totalPages: Math.ceil(total / perPage),
      },
    };
  }

  async setUserActiveStatus(actorId: string, userId: string, isActive: boolean) {
    if (actorId === userId && !isActive) {
      throw new BadRequestException('Administrators cannot suspend their own account');
    }

    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { isActive } }),
      ...(!isActive
        ? [
            this.prisma.authSession.updateMany({
              where: { userId, revokedAt: null },
              data: { revokedAt: new Date() },
            }),
          ]
        : []),
      this.prisma.adminActivityLog.create({
        data: {
          actorId,
          action: isActive ? 'user.activated' : 'user.suspended',
          entityType: 'user',
          entityId: userId,
        },
      }),
    ]);

    this.cache?.invalidate(`auth:user:${userId}`);
    return { id: userId, isActive };
  }

  async getUserDetails(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        username: true,
        emailVerifiedAt: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        profile: true,
        developerProfile: true,
        userRoles: {
          select: { role: { select: { id: true, key: true, nameAr: true, nameEn: true } } },
        },
        _count: {
          select: {
            reviews: true,
            favorites: true,
            installationEvents: true,
            authSessions: { where: { revokedAt: null } },
          },
        },
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return {
      ...user,
      roles: user.userRoles.map((ur) => ur.role),
      userRoles: undefined,
    };
  }
}
