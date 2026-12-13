import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService implements OnModuleInit {
  private readonly fallbackCache = new MemoryCacheService();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV !== 'test' && process.env.DATABASE_URL) {
      setTimeout(() => {
        void this.getActiveTree().catch(() => {});
      }, 400).unref();
    }
  }

  async getActiveTree() {
    const cache = this.cache ?? this.fallbackCache;
    return cache.getOrLoad(
      'categories:tree',
      async () => {
        const categories = await this.prisma.category.findMany({
          where: { isActive: true, parentId: null },
          orderBy: [{ sortOrder: 'asc' }, { nameAr: 'asc' }],
          select: {
            id: true,
            slug: true,
            nameAr: true,
            nameEn: true,
            descriptionAr: true,
            descriptionEn: true,
            icon3dUrl: true,
            sortOrder: true,
            children: {
              where: { isActive: true },
              orderBy: [{ sortOrder: 'asc' }, { nameAr: 'asc' }],
              select: {
                id: true,
                slug: true,
                nameAr: true,
                nameEn: true,
                descriptionAr: true,
                descriptionEn: true,
                icon3dUrl: true,
                sortOrder: true,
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
      },
      { ttlMs: 60_000, staleTtlMs: 3_600_000 },
    );
  }
}
