import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const rows = await this.prisma.favorite.findMany({
      where: {
        userId,
        application: { status: 'APPROVED', isPublished: true, deletedAt: null },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        application: {
          include: {
            categories: { include: { category: { select: { id: true, slug: true, nameAr: true, nameEn: true } } } },
            developer: { select: { id: true, displayName: true, studioName: true, isVerified: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      ...row.application,
      ratingAverage: Number(row.application.ratingAverage),
      primaryCategory:
        row.application.categories.find((c) => c.isPrimary)?.category ??
        row.application.categories[0]?.category ??
        null,
      categories: row.application.categories.map((c) => c.category),
    }));
  }

  async listIdsForUser(userId: string) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      select: { applicationId: true },
    });
    return rows.map((r) => r.applicationId);
  }

  async toggle(userId: string, applicationId: string) {
    const app = await this.prisma.application.findFirst({
      where: { id: applicationId, status: 'APPROVED', isPublished: true, deletedAt: null },
      select: { id: true },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    const existing = await this.prisma.favorite.findUnique({
      where: { userId_applicationId: { userId, applicationId } },
    });

    if (existing) {
      await this.prisma.favorite.delete({ where: { id: existing.id } });
      return { applicationId, isFavorite: false };
    }

    await this.prisma.favorite.create({
      data: { userId, applicationId },
    });
    return { applicationId, isFavorite: true };
  }

  async remove(userId: string, applicationId: string) {
    await this.prisma.favorite.deleteMany({
      where: { userId, applicationId },
    });
    return { applicationId, isFavorite: false };
  }
}
