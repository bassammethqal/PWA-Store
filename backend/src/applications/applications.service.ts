import { Injectable, NotFoundException, OnModuleInit, Optional } from '@nestjs/common';
import { ApplicationStatus, HomepageSectionType, Prisma } from '@prisma/client';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { normalizeArabicText } from '../common/utils/arabic-normalizer';
import { PrismaService } from '../prisma/prisma.service';

const PUBLISHED_FILTER: Prisma.ApplicationWhereInput = {
  status: ApplicationStatus.APPROVED,
  isPublished: true,
  deletedAt: null,
};

const APP_CARD_SELECT = {
  id: true,
  slug: true,
  nameAr: true,
  nameEn: true,
  publisherName: true,
  shortDescriptionAr: true,
  shortDescriptionEn: true,
  iconUrl: true,
  appUrl: true,
  manifestUrl: true,
  currentVersion: true,
  isFeatured: true,
  supportsOffline: true,
  isPwaInstallable: true,
  installClicksCount: true,
  confirmedInstallsCount: true,
  ratingAverage: true,
  reviewsCount: true,
  lastUpdatedAt: true,
  createdAt: true,
  categories: {
    select: {
      isPrimary: true,
      category: {
        select: { id: true, slug: true, nameAr: true, nameEn: true },
      },
    },
  },
  developer: {
    select: { id: true, displayName: true, studioName: true, isVerified: true },
  },
} satisfies Prisma.ApplicationSelect;

@Injectable()
export class ApplicationsService implements OnModuleInit {
  private readonly fallbackCache = new MemoryCacheService();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV !== 'test' && process.env.DATABASE_URL) {
      setTimeout(() => {
        void this.getHomepageData().catch(() => {});
      }, 250).unref();
    }
  }

  private get memCache(): MemoryCacheService {
    return this.cache ?? this.fallbackCache;
  }

  private serializeCard(app: Prisma.ApplicationGetPayload<{ select: typeof APP_CARD_SELECT }>) {
    const primaryCat = app.categories.find((c) => c.isPrimary)?.category ?? app.categories[0]?.category ?? null;
    return {
      ...app,
      ratingAverage: Number(app.ratingAverage),
      primaryCategory: primaryCat,
      categories: app.categories.map((c) => c.category),
    };
  }

  async getHomepageData() {
    return this.memCache.getOrLoad(
      'storefront:homepage',
      async () => {
        const now = new Date();
        const [banners, sections, categories, settingsRows, allPublished] = await Promise.all([
          this.prisma.banner.findMany({
            where: {
              isActive: true,
              placement: { not: 'AD_SLOT_RESERVED' },
              OR: [{ startsAt: null }, { startsAt: { lte: now } }],
              AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
            },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              titleAr: true,
              titleEn: true,
              subtitleAr: true,
              subtitleEn: true,
              imageUrl: true,
              targetUrl: true,
              placement: true,
              sortOrder: true,
              targetApplication: { select: APP_CARD_SELECT },
            },
          }),
          this.prisma.homepageSection.findMany({
            where: { isVisible: true, sectionType: { not: HomepageSectionType.AD_SLOT_RESERVED } },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              key: true,
              titleAr: true,
              titleEn: true,
              sectionType: true,
              applications: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  application: { select: APP_CARD_SELECT },
                },
              },
            },
          }),
          this.prisma.category.findMany({
            where: { isActive: true, parentId: null },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              slug: true,
              nameAr: true,
              nameEn: true,
              descriptionAr: true,
              descriptionEn: true,
              icon3dUrl: true,
              _count: {
                select: {
                  applicationCategories: {
                    where: { application: PUBLISHED_FILTER },
                  },
                },
              },
            },
          }),
          this.prisma.appSetting.findMany({
            where: { key: { in: ['store.name', 'store.tagline', 'store.logo_url', 'store.colors', 'ads.enabled'] } },
            select: { key: true, value: true },
          }),
          this.prisma.application.findMany({
            where: PUBLISHED_FILTER,
            select: APP_CARD_SELECT,
          }),
        ]);

    const resolvedSections = sections.map((section) => {
      if (section.sectionType === HomepageSectionType.CATEGORIES) {
        return {
          id: section.id,
          key: section.key,
          titleAr: section.titleAr,
          titleEn: section.titleEn,
          sectionType: section.sectionType,
          apps: [],
        };
      }

      const curatedApps = section.applications
        .map((sa) => sa.application)
        .filter((app) => app !== null);

      if (curatedApps.length > 0) {
        return {
          id: section.id,
          key: section.key,
          titleAr: section.titleAr,
          titleEn: section.titleEn,
          sectionType: section.sectionType,
          apps: curatedApps.map((a) => this.serializeCard(a)),
        };
      }

      let apps: Array<Prisma.ApplicationGetPayload<{ select: typeof APP_CARD_SELECT }>> = [];
      switch (section.sectionType) {
        case HomepageSectionType.FEATURED:
          apps = [...allPublished]
            .filter((a) => a.isFeatured)
            .sort((a, b) => Number(b.ratingAverage) - Number(a.ratingAverage) || b.installClicksCount - a.installClicksCount)
            .slice(0, 8);
          break;
        case HomepageSectionType.RECOMMENDED:
          apps = [...allPublished]
            .sort((a, b) => Number(b.ratingAverage) - Number(a.ratingAverage) || b.reviewsCount - a.reviewsCount)
            .slice(0, 10);
          break;
        case HomepageSectionType.MOST_DOWNLOADED:
          apps = [...allPublished]
            .sort((a, b) => b.installClicksCount - a.installClicksCount || b.confirmedInstallsCount - a.confirmedInstallsCount)
            .slice(0, 9);
          break;
        case HomepageSectionType.TOP_RATED:
          apps = [...allPublished]
            .sort((a, b) => Number(b.ratingAverage) - Number(a.ratingAverage) || b.reviewsCount - a.reviewsCount)
            .slice(0, 10);
          break;
        case HomepageSectionType.NEWEST:
          apps = [...allPublished]
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, 10);
          break;
        case HomepageSectionType.RECENTLY_UPDATED:
          apps = [...allPublished]
            .sort(
              (a, b) =>
                (b.lastUpdatedAt?.getTime() || b.createdAt.getTime()) -
                (a.lastUpdatedAt?.getTime() || a.createdAt.getTime()),
            )
            .slice(0, 10);
          break;
        case HomepageSectionType.GAMES:
          apps = [...allPublished]
            .filter((a) => a.categories.some((c) => c.category.slug === 'games' || c.category.slug.startsWith('games-')))
            .sort((a, b) => Number(b.ratingAverage) - Number(a.ratingAverage) || b.installClicksCount - a.installClicksCount)
            .slice(0, 10);
          break;
        default:
          apps = [];
      }

      return {
        id: section.id,
        key: section.key,
        titleAr: section.titleAr,
        titleEn: section.titleEn,
        sectionType: section.sectionType,
        apps: apps.map((a) => this.serializeCard(a)),
      };
    });

    const settings: Record<string, unknown> = {};
    for (const s of settingsRows) {
      settings[s.key] = s.value;
    }

        return {
          banners: banners.map((b) => ({
            ...b,
            targetApplication: b.targetApplication ? this.serializeCard(b.targetApplication) : null,
          })),
          sections: resolvedSections.filter(
            (s) => s.sectionType === HomepageSectionType.CATEGORIES || s.apps.length > 0,
          ),
          categories: categories.map((c) => ({
            id: c.id,
            slug: c.slug,
            nameAr: c.nameAr,
            nameEn: c.nameEn,
            descriptionAr: c.descriptionAr,
            descriptionEn: c.descriptionEn,
            icon3dUrl: c.icon3dUrl,
            appsCount: c._count.applicationCategories,
          })),
          settings,
        };
      },
      { ttlMs: 45_000, staleTtlMs: 3_600_000 },
    );
  }

  async searchApps(params: {
    search?: string;
    category?: string;
    minRating?: number;
    sort?: string;
    page?: number;
    perPage?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    const perPage = Math.min(48, Math.max(1, params.perPage || 16));
    const categorySlug = params.category?.trim() || '';
    const searchRaw = params.search?.trim() || '';
    const normSearch = normalizeArabicText(searchRaw);
    const cacheKey = `apps:list:${JSON.stringify({
      q: normSearch || searchRaw,
      c: categorySlug,
      r: params.minRating || 0,
      s: params.sort || 'relevance',
      p: page,
      pp: perPage,
    })}`;

    return this.memCache.getOrLoad(
      cacheKey,
      async () => {
        const where: Prisma.ApplicationWhereInput = { ...PUBLISHED_FILTER };

        if (categorySlug) {
          where.categories = {
            some: {
              category: {
                isActive: true,
                OR: [{ slug: categorySlug }, { parent: { slug: categorySlug } }],
              },
            },
          };
        }

        if (params.minRating && params.minRating > 0) {
          where.ratingAverage = { gte: params.minRating };
        }

        const orderBy: Prisma.ApplicationOrderByWithRelationInput[] =
          params.sort === 'most_downloaded'
            ? [{ installClicksCount: 'desc' }, { confirmedInstallsCount: 'desc' }]
            : params.sort === 'top_rated'
              ? [{ ratingAverage: 'desc' }, { reviewsCount: 'desc' }]
              : params.sort === 'recently_updated'
                ? [{ lastUpdatedAt: 'desc' }]
                : [{ createdAt: 'desc' }];

        // Fast database-level pagination when no normalized text search is active
        if (!searchRaw) {
          const [rows, total] = await Promise.all([
            this.prisma.application.findMany({
              where,
              select: APP_CARD_SELECT,
              orderBy,
              skip: (page - 1) * perPage,
              take: perPage,
            }),
            this.prisma.application.count({ where }),
          ]);

          return {
            items: rows.map((app) => this.serializeCard(app)),
            meta: {
              page,
              perPage,
              total,
              totalPages: Math.ceil(total / perPage),
            },
          };
        }

        if (!normSearch) {
          where.OR = [
            { nameAr: { contains: searchRaw, mode: 'insensitive' } },
            { nameEn: { contains: searchRaw, mode: 'insensitive' } },
            { publisherName: { contains: searchRaw, mode: 'insensitive' } },
          ];
        }

        // Fetch matching candidates; for Arabic normalized queries we score in-memory cleanly on published catalog
        const allPublished = await this.prisma.application.findMany({
          where,
          select: APP_CARD_SELECT,
          orderBy,
        });

        let scored = allPublished.map((app) => {
          let relevance = 0;
          if (normSearch) {
            const nameAr = normalizeArabicText(app.nameAr);
            const nameEn = normalizeArabicText(app.nameEn);
            const pub = normalizeArabicText(app.publisherName);
            const descAr = normalizeArabicText(app.shortDescriptionAr);
            const descEn = normalizeArabicText(app.shortDescriptionEn || '');
            const cats = app.categories
              .map((c) => `${normalizeArabicText(c.category.nameAr)} ${normalizeArabicText(c.category.nameEn)}`)
              .join(' ');

            if (nameAr === normSearch || nameEn === normSearch) relevance += 120;
            if (nameAr.includes(normSearch) || nameEn.includes(normSearch)) relevance += 70;
            if (pub.includes(normSearch)) relevance += 45;
            if (cats.includes(normSearch)) relevance += 35;
            if (descAr.includes(normSearch) || descEn.includes(normSearch)) relevance += 20;

            const tokens = normSearch.split(' ').filter((w) => w.length >= 2);
            for (const token of tokens) {
              if (nameAr.includes(token) || nameEn.includes(token)) relevance += 25;
              if (pub.includes(token)) relevance += 15;
              if (cats.includes(token)) relevance += 12;
              if (descAr.includes(token) || descEn.includes(token)) relevance += 8;
            }
          } else {
            relevance = 1;
          }

          return { app, relevance };
        });

        if (normSearch) {
          scored = scored.filter((entry) => entry.relevance > 0);
          if (!params.sort || params.sort === 'relevance') {
            scored.sort((a, b) => b.relevance - a.relevance || Number(b.app.ratingAverage) - Number(a.app.ratingAverage));
          }
        }

        const total = scored.length;
        const paged = scored.slice((page - 1) * perPage, page * perPage).map((entry) => this.serializeCard(entry.app));

        return {
          items: paged,
          meta: {
            page,
            perPage,
            total,
            totalPages: Math.ceil(total / perPage),
          },
        };
      },
      { ttlMs: 30_000, staleTtlMs: 300_000 },
    );
  }

  async suggest(query: string) {
    const q = query.trim();
    if (!q) return { apps: [], categories: [] };

    const norm = normalizeArabicText(q);
    return this.memCache.getOrLoad(
      `apps:suggest:${norm || q.toLowerCase()}`,
      async () => {
        const [apps, categories] = await Promise.all([
          this.prisma.application.findMany({
            where: PUBLISHED_FILTER,
            select: APP_CARD_SELECT,
            take: 100,
          }),
          this.prisma.category.findMany({
            where: { isActive: true },
            select: { id: true, slug: true, nameAr: true, nameEn: true, icon3dUrl: true },
          }),
        ]);

        const matchedApps = apps
          .filter((app) => {
            const hay = normalizeArabicText(
              `${app.nameAr} ${app.nameEn} ${app.publisherName} ${app.shortDescriptionAr} ${app.shortDescriptionEn || ''}`,
            );
            return hay.includes(norm);
          })
          .slice(0, 6)
          .map((a) => this.serializeCard(a));

        const matchedCats = categories
          .filter((c) => normalizeArabicText(`${c.nameAr} ${c.nameEn}`).includes(norm))
          .slice(0, 4);

        return { apps: matchedApps, categories: matchedCats };
      },
      { ttlMs: 30_000, staleTtlMs: 300_000 },
    );
  }

  async getBySlug(slug: string) {
    return this.memCache.getOrLoad(
      `apps:detail:${slug}`,
      async () => {
        const app = await this.prisma.application.findFirst({
          where: { ...PUBLISHED_FILTER, slug },
          include: {
            developer: {
              select: { id: true, displayName: true, studioName: true, websiteUrl: true, isVerified: true },
            },
            categories: {
              select: {
                isPrimary: true,
                categoryId: true,
                category: { select: { id: true, slug: true, nameAr: true, nameEn: true } },
              },
            },
            images: {
              orderBy: { sortOrder: 'asc' },
              select: { id: true, imageUrl: true, caption: true, deviceType: true, sortOrder: true },
            },
            versions: {
              orderBy: { releaseDate: 'desc' },
              select: {
                id: true,
                versionNumber: true,
                appUrl: true,
                manifestUrl: true,
                releaseNotesAr: true,
                releaseNotesEn: true,
                fixesImprovements: true,
                releaseDate: true,
                isCurrent: true,
              },
            },
          },
        });

        if (!app) {
          throw new NotFoundException('Application not found');
        }

        const primaryCat = app.categories.find((c) => c.isPrimary)?.category ?? app.categories[0]?.category ?? null;
        const categoryIds = app.categories.map((c) => c.categoryId);

        const similarRaw = categoryIds.length
          ? await this.prisma.application.findMany({
              where: {
                ...PUBLISHED_FILTER,
                id: { not: app.id },
                categories: { some: { categoryId: { in: categoryIds } } },
              },
              orderBy: [{ ratingAverage: 'desc' }, { installClicksCount: 'desc' }],
              take: 4,
              select: APP_CARD_SELECT,
            })
          : [];

        return {
          ...app,
          ratingAverage: Number(app.ratingAverage),
          primaryCategory: primaryCat,
          categories: app.categories.map((c) => c.category),
          similarApps: similarRaw.map((s) => this.serializeCard(s)),
        };
      },
      { ttlMs: 30_000, staleTtlMs: 300_000 },
    );
  }

  async getReviewsBySlug(slug: string, page = 1, perPage = 10) {
    const safePage = Math.max(1, page);
    const safePerPage = Math.min(30, Math.max(1, perPage));
    return this.memCache.getOrLoad(
      `apps:reviews:${slug}:${safePage}:${safePerPage}`,
      async () => {
        const app = await this.prisma.application.findFirst({
          where: { ...PUBLISHED_FILTER, slug },
          select: { id: true },
        });
        if (!app) {
          throw new NotFoundException('Application not found');
        }

        const where: Prisma.ReviewWhereInput = {
          applicationId: app.id,
          isHidden: false,
          deletedAt: null,
        };

        const [items, total] = await this.prisma.$transaction([
          this.prisma.review.findMany({
            where,
            skip: (safePage - 1) * safePerPage,
            take: safePerPage,
            orderBy: { createdAt: 'desc' },
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  profile: { select: { firstName: true, lastName: true, avatarUrl: true } },
                },
              },
            },
          }),
          this.prisma.review.count({ where }),
        ]);

        return {
          items,
          meta: {
            page: safePage,
            perPage: safePerPage,
            total,
            totalPages: Math.ceil(total / safePerPage),
          },
        };
      },
      { ttlMs: 20_000, staleTtlMs: 120_000 },
    );
  }
}
