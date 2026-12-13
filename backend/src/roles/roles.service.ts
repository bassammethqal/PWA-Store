import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {}

  async listRoles() {
    return this.prisma.role.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
        _count: {
          select: { userRoles: true },
        },
      },
    });
  }

  async listPermissions() {
    return this.prisma.permission.findMany({
      orderBy: [{ group: 'asc' }, { key: 'asc' }],
    });
  }

  async createRole(
    actorId: string,
    dto: { key: string; nameAr: string; nameEn: string; description?: string; permissionKeys: string[] },
  ) {
    const key = dto.key.trim().toLowerCase();
    const existing = await this.prisma.role.findUnique({ where: { key } });
    if (existing) {
      throw new ConflictException('Role key already exists');
    }

    const perms = await this.prisma.permission.findMany({
      where: { key: { in: dto.permissionKeys } },
    });
    if (perms.length !== dto.permissionKeys.length) {
      throw new BadRequestException('One or more permission keys are invalid');
    }

    const role = await this.prisma.role.create({
      data: {
        key,
        nameAr: dto.nameAr.trim(),
        nameEn: dto.nameEn.trim(),
        description: dto.description?.trim() || null,
        isSystem: false,
        rolePermissions: {
          create: perms.map((p) => ({ permissionId: p.id })),
        },
      },
      include: { rolePermissions: { include: { permission: true } } },
    });

    await this.prisma.adminActivityLog.create({
      data: {
        actorId,
        action: 'role.created',
        entityType: 'role',
        entityId: role.id,
        metadata: { key: role.key, permissions: dto.permissionKeys },
      },
    });

    return role;
  }

  async updateRolePermissions(actorId: string, roleId: string, permissionKeys: string[]) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role not found');
    }

    if (role.key === 'super_admin') {
      throw new BadRequestException('Super Admin permissions cannot be restricted');
    }

    const perms = await this.prisma.permission.findMany({
      where: { key: { in: permissionKeys } },
    });
    if (perms.length !== permissionKeys.length) {
      throw new BadRequestException('One or more permission keys are invalid');
    }

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId } }),
      this.prisma.rolePermission.createMany({
        data: perms.map((p) => ({ roleId, permissionId: p.id })),
      }),
      this.prisma.adminActivityLog.create({
        data: {
          actorId,
          action: 'role.permissions_updated',
          entityType: 'role',
          entityId: roleId,
          metadata: { roleKey: role.key, permissions: permissionKeys },
        },
      }),
    ]);

    this.cache?.invalidatePrefix('auth:user:');
    return this.prisma.role.findUnique({
      where: { id: roleId },
      include: { rolePermissions: { include: { permission: true } } },
    });
  }

  async assignUserRoles(actorId: string, targetUserId: string, roleKeys: string[]) {
    const targetUser = await this.prisma.user.findFirst({ where: { id: targetUserId, deletedAt: null } });
    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }

    const roles = await this.prisma.role.findMany({ where: { key: { in: roleKeys } } });
    if (roles.length !== roleKeys.length || roles.length === 0) {
      throw new BadRequestException('One or more role keys are invalid');
    }

    await this.prisma.$transaction([
      this.prisma.userRole.deleteMany({ where: { userId: targetUserId } }),
      this.prisma.userRole.createMany({
        data: roles.map((r) => ({ userId: targetUserId, roleId: r.id, assignedBy: actorId })),
      }),
      this.prisma.adminActivityLog.create({
        data: {
          actorId,
          action: 'user.roles_updated',
          entityType: 'user',
          entityId: targetUserId,
          metadata: { roleKeys },
        },
      }),
    ]);

    this.cache?.invalidate(`auth:user:${targetUserId}`);
    return { userId: targetUserId, roles: roleKeys };
  }
}
