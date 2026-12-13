import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveTree() {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: 'asc' }, { nameAr: 'asc' }],
      include: {
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { nameAr: 'asc' }],
          include: {
            _count: {
              select: {
                applicationCategories: {
                  where: {
                    application: { isPublished: true, deletedAt: null, status: 'APPROVED' },
                  },
                },
              },
            },
          },
        },
        _count: {
          select: {
            applicationCategories: {
              where: {
                application: { isPublished: true, deletedAt: null, status: 'APPROVED' },
              },
            },
          },
        },
      },
    });

    return categories.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      nameAr: cat.nameAr,
      nameEn: cat.nameEn,
      descriptionAr: cat.descriptionAr,
      descriptionEn: cat.descriptionEn,
      icon3dUrl: cat.icon3dUrl,
      sortOrder: cat.sortOrder,
      appsCount: cat._count.applicationCategories,
      children: cat.children.map((sub) => ({
        id: sub.id,
        slug: sub.slug,
        nameAr: sub.nameAr,
        nameEn: sub.nameEn,
        descriptionAr: sub.descriptionAr,
        descriptionEn: sub.descriptionEn,
        icon3dUrl: sub.icon3dUrl,
        sortOrder: sub.sortOrder,
        appsCount: sub._count.applicationCategories,
      })),
    }));
  }
}
