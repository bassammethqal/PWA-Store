import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  ApplicationStatus,
  BannerPlacement,
  DeveloperRequestStatus,
  HomepageSectionType,
  NotificationType,
  Prisma,
  ReportStatus,
  SubmissionStatus,
} from '@prisma/client';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { ManifestValidatorService } from '../developers/manifest-validator.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminCreateAppDto,
  AdminUpdateAppDto,
  BroadcastNotificationDto,
  CreateBannerDto,
  CreateCategoryDto,
  ReorderCategoriesDto,
  ResolveReportDto,
  SaveNotificationTemplatesDto,
  UpdateBannerDto,
  UpdateCategoryDto,
  UpdateDeveloperProfileStatusDto,
  UpdateHomepageSectionDto,
} from './dto/admin.dtos';

const ALLOWED_SETTING_KEYS = new Set([
  'store.name',
  'store.tagline',
  'store.logo_url',
  'store.colors',
  'store.default_locale',
  'store.available_locales',
  'store.maintenance_mode',
  'notifications.in_app_enabled',
  'notifications.fcm_enabled',
  'homepage.show_games_section',
  'ads.enabled',
  'ads.reserved_slots',
]);

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `item-${Date.now()}`;
}

function stripHtml(text: string): string {
  return text.replace(/<[^>]*>?/gm, '').trim();
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly cache?: MemoryCacheService,
    @Optional() private readonly manifestValidator?: ManifestValidatorService,
  ) {}

  async inspectManifest(manifestUrl: string) {
    if (!this.manifestValidator) {
      throw new BadRequestException('Manifest validator is unavailable');
    }
    return this.manifestValidator.inspectManifest(manifestUrl);
  }

  private async logActivity(
    actorId: string,
    action: string,
    entityType: string,
    entityId?: string | null,
    metadata?: Record<string, unknown>,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    await tx.adminActivityLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId: entityId ?? null,
        metadata: metadata ? (metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }

  private async recalculateAppReviewStats(tx: Prisma.TransactionClient, applicationId: string) {
    const agg = await tx.review.aggregate({
      where: { applicationId, deletedAt: null, isHidden: false },
      _avg: { rating: true },
      _count: { id: true },
    });

    await tx.application.update({
      where: { id: applicationId },
      data: {
        ratingAverage: agg._avg.rating ? Number(agg._avg.rating.toFixed(2)) : 0,
        reviewsCount: agg._count.id,
      },
    });
  }

  // =========================================================================
  // 1. Dashboard Overview
  // =========================================================================

  async getDashboard() {
    const load = async () => {
      const fourteenDaysAgo = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
      fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

      const [
        [
          totalUsers,
          totalDevelopers,
          pendingDeveloperRequests,
          publishedApps,
          pendingApps,
          pendingUpdates,
          totalReviews,
        ],
        [
          pendingReports,
          totalPageViews,
          appAggregates,
          recentViews,
          recentInstalls,
          recentAuditLogs,
          topCategories,
        ],
      ] = await Promise.all([
        Promise.all([
          this.prisma.user.count({ where: { deletedAt: null } }),
          this.prisma.developerProfile.count(),
          this.prisma.developerRequest.count({ where: { status: DeveloperRequestStatus.PENDING } }),
          this.prisma.application.count({
            where: { deletedAt: null, status: ApplicationStatus.APPROVED, isPublished: true },
          }),
          this.prisma.application.count({
            where: {
              deletedAt: null,
              status: { in: [ApplicationStatus.PENDING_REVIEW, ApplicationStatus.CHANGES_REQUESTED] },
            },
          }),
          this.prisma.updateSubmission.count({ where: { status: SubmissionStatus.PENDING } }),
          this.prisma.review.count({ where: { deletedAt: null, isHidden: false } }),
        ]),
        Promise.all([
          this.prisma.report.count({ where: { status: ReportStatus.PENDING } }),
          this.prisma.pageView.count(),
          this.prisma.application.aggregate({
            where: { deletedAt: null, isPublished: true },
            _sum: { installClicksCount: true, confirmedInstallsCount: true },
            _avg: { ratingAverage: true },
          }),
          this.prisma.pageView.findMany({
            where: { createdAt: { gte: fourteenDaysAgo } },
            select: { createdAt: true },
          }),
          this.prisma.installationEvent.findMany({
            where: { createdAt: { gte: fourteenDaysAgo } },
            select: { createdAt: true, eventType: true },
          }),
          this.prisma.adminActivityLog.findMany({
            take: 8,
            orderBy: { createdAt: 'desc' },
            include: {
              actor: {
                select: {
                  id: true,
                  username: true,
                  email: true,
                  profile: { select: { firstName: true, lastName: true } },
                },
              },
            },
          }),
          this.prisma.category.findMany({
            where: { parentId: null, isActive: true },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              slug: true,
              nameAr: true,
              nameEn: true,
              _count: {
                select: {
                  applicationCategories: {
                    where: { application: { deletedAt: null, isPublished: true } },
                  },
                },
              },
            },
          }),
        ]),
      ]);

      const dailyMap = new Map<string, { date: string; views: number; installClicks: number; confirmedInstalls: number }>();
      for (let i = 0; i < 14; i += 1) {
        const d = new Date(fourteenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
        const key = d.toISOString().slice(0, 10);
        dailyMap.set(key, { date: key, views: 0, installClicks: 0, confirmedInstalls: 0 });
      }

      for (const v of recentViews) {
        const key = v.createdAt.toISOString().slice(0, 10);
        const bucket = dailyMap.get(key);
        if (bucket) bucket.views += 1;
      }

      for (const ev of recentInstalls) {
        const key = ev.createdAt.toISOString().slice(0, 10);
        const bucket = dailyMap.get(key);
        if (bucket) {
          if (ev.eventType === 'INSTALLED_CONFIRMED') {
            bucket.confirmedInstalls += 1;
          } else {
            bucket.installClicks += 1;
          }
        }
      }

      return {
        kpis: {
          totalUsers,
          totalDevelopers,
          pendingDeveloperRequests,
          publishedApps,
          pendingApps,
          pendingUpdates,
          totalReviews,
          averageRating: Number(Number(appAggregates._avg.ratingAverage || 0).toFixed(2)),
          totalPageViews,
          totalInstallClicks: appAggregates._sum.installClicksCount ?? 0,
          totalConfirmedInstalls: appAggregates._sum.confirmedInstallsCount ?? 0,
          pendingReports,
        },
        chartSeries: Array.from(dailyMap.values()),
        categoryBreakdown: topCategories.map((c) => ({
          id: c.id,
          slug: c.slug,
          nameAr: c.nameAr,
          nameEn: c.nameEn,
          appsCount: c._count.applicationCategories,
        })),
        recentActivity: recentAuditLogs,
      };
    };

    if (!this.cache) return load();
    return this.cache.getOrLoad('admin:dashboard', load, { ttlMs: 15_000, staleTtlMs: 60_000 });
  }

  // =========================================================================
  // 2. Applications Management
  // =========================================================================

  async listApps(params: {
    search?: string;
    status?: ApplicationStatus;
    published?: string;
    featured?: string;
    categoryId?: string;
    page?: number;
    perPage?: number;
  }) {
    const page = Math.max(1, params.page || 1);
    const perPage = Math.min(50, Math.max(1, params.perPage || 20));
    const skip = (page - 1) * perPage;

    const where: Prisma.ApplicationWhereInput = { deletedAt: null };
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { nameAr: { contains: q, mode: 'insensitive' } },
        { nameEn: { contains: q, mode: 'insensitive' } },
        { publisherName: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (params.status) where.status = params.status;
    if (params.published === 'true') where.isPublished = true;
    if (params.published === 'false') where.isPublished = false;
    if (params.featured === 'true') where.isFeatured = true;
    if (params.categoryId) {
      where.categories = { some: { categoryId: params.categoryId } };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        skip,
        take: perPage,
        orderBy: [{ updatedAt: 'desc' }],
        include: {
          developer: { select: { id: true, displayName: true, studioName: true, isVerified: true } },
          categories: { include: { category: { select: { id: true, slug: true, nameAr: true, nameEn: true } } } },
          images: { orderBy: { sortOrder: 'asc' } },
          _count: { select: { versions: true, reviews: true } },
        },
      }),
      this.prisma.application.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        ...item,
        ratingAverage: Number(item.ratingAverage),
      })),
      meta: { page, perPage, total, totalPages: Math.ceil(total / perPage) },
    };
  }

  async createApp(actorId: string, dto: AdminCreateAppDto) {
    let developerId = dto.developerId;
    if (developerId) {
      const dev = await this.prisma.developerProfile.findUnique({ where: { id: developerId } });
      if (!dev) throw new NotFoundException('Developer profile not found');
    } else {
      const existingActorDev = await this.prisma.developerProfile.findUnique({ where: { userId: actorId } });
      if (existingActorDev) {
        developerId = existingActorDev.id;
      } else {
        const firstVerified = await this.prisma.developerProfile.findFirst({
          where: { isSuspended: false },
          orderBy: { createdAt: 'asc' },
        });
        if (!firstVerified) {
          const actorUser = await this.prisma.user.findUnique({
            where: { id: actorId },
            include: { profile: true },
          });
          if (!actorUser) {
            throw new BadRequestException('No developer profile available to own the application');
          }
          const autoProfile = await this.prisma.developerProfile.create({
            data: {
              userId: actorId,
              displayName: actorUser.profile
                ? `${actorUser.profile.firstName} ${actorUser.profile.lastName}`.trim()
                : actorUser.username,
              contactEmail: actorUser.email,
              isVerified: true,
            },
          });
          developerId = autoProfile.id;
        } else {
          developerId = firstVerified.id;
        }
      }
    }

    const categories = await this.prisma.category.findMany({
      where: { id: { in: dto.categoryIds } },
    });
    if (categories.length !== dto.categoryIds.length) {
      throw new BadRequestException('One or more category IDs are invalid');
    }

    const baseSlug = slugify(dto.nameEn);
    const existingSlug = await this.prisma.application.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const isPublished = dto.isPublished ?? true;
    const version = dto.version || '1.0.0';
    const resolvedIconUrl = this.manifestValidator
      ? await this.manifestValidator.resolveAppIconUrl(dto.iconUrl, dto.manifestUrl)
      : dto.iconUrl && dto.iconUrl !== '/app-icons/monjez.svg'
        ? dto.iconUrl
        : null;

    const created = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          developerId: developerId!,
          publisherName: stripHtml(dto.publisherName),
          nameAr: stripHtml(dto.nameAr),
          nameEn: stripHtml(dto.nameEn),
          slug,
          shortDescriptionAr: stripHtml(dto.shortDescriptionAr),
          shortDescriptionEn: dto.shortDescriptionEn ? stripHtml(dto.shortDescriptionEn) : null,
          descriptionAr: dto.descriptionAr ? stripHtml(dto.descriptionAr) : null,
          descriptionEn: dto.descriptionEn ? stripHtml(dto.descriptionEn) : null,
          features: dto.features?.map(stripHtml) ?? [],
          appUrl: dto.appUrl,
          manifestUrl: dto.manifestUrl,
          iconUrl: resolvedIconUrl,
          privacyPolicyUrl: dto.privacyPolicyUrl ?? null,
          currentVersion: version,
          releaseDate: new Date(),
          lastUpdatedAt: new Date(),
          status: isPublished ? ApplicationStatus.APPROVED : ApplicationStatus.DRAFT,
          isPublished,
          isFeatured: dto.isFeatured ?? false,
          isSponsored: dto.isSponsored ?? false,
          supportsOffline: dto.supportsOffline ?? false,
          isPwaInstallable: dto.isPwaInstallable ?? true,
          categories: {
            create: dto.categoryIds.map((catId, idx) => ({
              categoryId: catId,
              isPrimary: idx === 0,
            })),
          },
          images: dto.screenshots?.length
            ? {
                create: dto.screenshots.map((shot, idx) => ({
                  imageUrl: shot.imageUrl,
                  caption: shot.caption ? stripHtml(shot.caption) : null,
                  sortOrder: idx,
                })),
              }
            : undefined,
          versions: {
            create: {
              versionNumber: version,
              appUrl: dto.appUrl,
              manifestUrl: dto.manifestUrl,
              releaseNotesAr: 'الإصدار المعتمد من الإدارة',
              releaseNotesEn: 'Admin initial release',
              releaseDate: new Date(),
              isCurrent: true,
            },
          },
        },
        include: {
          categories: { include: { category: true } },
          images: true,
          developer: true,
        },
      });

      await this.logActivity(actorId, 'admin.app.created', 'application', app.id, { slug: app.slug }, tx);
      return app;
    });

    this.cache?.invalidateStorefront();
    return created;
  }

  async updateApp(actorId: string, appId: string, dto: AdminUpdateAppDto) {
    const existing = await this.prisma.application.findFirst({ where: { id: appId, deletedAt: null } });
    if (!existing) throw new NotFoundException('Application not found');

    if (dto.categoryIds) {
      const cats = await this.prisma.category.findMany({ where: { id: { in: dto.categoryIds } } });
      if (cats.length !== dto.categoryIds.length) {
        throw new BadRequestException('One or more category IDs are invalid');
      }
    }

    const nextIconUrl =
      dto.iconUrl !== undefined
        ? this.manifestValidator
          ? await this.manifestValidator.resolveAppIconUrl(dto.iconUrl, dto.manifestUrl ?? existing.manifestUrl)
          : dto.iconUrl && dto.iconUrl !== '/app-icons/monjez.svg'
            ? dto.iconUrl
            : null
        : undefined;

    return this.prisma.$transaction(async (tx) => {
      if (dto.categoryIds) {
        await tx.applicationCategory.deleteMany({ where: { applicationId: appId } });
        await tx.applicationCategory.createMany({
          data: dto.categoryIds.map((catId, idx) => ({
            applicationId: appId,
            categoryId: catId,
            isPrimary: idx === 0,
          })),
        });
      }

      if (dto.screenshots) {
        await tx.applicationImage.deleteMany({ where: { applicationId: appId } });
        if (dto.screenshots.length > 0) {
          await tx.applicationImage.createMany({
            data: dto.screenshots.map((shot, idx) => ({
              applicationId: appId,
              imageUrl: shot.imageUrl,
              caption: shot.caption ? stripHtml(shot.caption) : null,
              sortOrder: idx,
            })),
          });
        }
      }

      const updated = await tx.application.update({
        where: { id: appId },
        data: {
          nameAr: dto.nameAr !== undefined ? stripHtml(dto.nameAr) : undefined,
          nameEn: dto.nameEn !== undefined ? stripHtml(dto.nameEn) : undefined,
          publisherName: dto.publisherName !== undefined ? stripHtml(dto.publisherName) : undefined,
          shortDescriptionAr:
            dto.shortDescriptionAr !== undefined ? stripHtml(dto.shortDescriptionAr) : undefined,
          shortDescriptionEn:
            dto.shortDescriptionEn !== undefined ? stripHtml(dto.shortDescriptionEn) : undefined,
          descriptionAr: dto.descriptionAr !== undefined ? stripHtml(dto.descriptionAr) : undefined,
          descriptionEn: dto.descriptionEn !== undefined ? stripHtml(dto.descriptionEn) : undefined,
          features: dto.features !== undefined ? dto.features.map(stripHtml) : undefined,
          appUrl: dto.appUrl,
          manifestUrl: dto.manifestUrl,
          iconUrl: nextIconUrl,
          privacyPolicyUrl: dto.privacyPolicyUrl,
          supportsOffline: dto.supportsOffline,
          isPwaInstallable: dto.isPwaInstallable,
          status: dto.status,
          isPublished: dto.isPublished,
          isFeatured: dto.isFeatured,
          isSponsored: dto.isSponsored,
        },
        include: {
          categories: { include: { category: true } },
          images: { orderBy: { sortOrder: 'asc' } },
          developer: true,
        },
      });

      await this.logActivity(actorId, 'admin.app.updated', 'application', appId, { nameEn: updated.nameEn }, tx);
      return updated;
    }).then((updated) => {
      this.cache?.invalidateStorefront();
      return updated;
    });
  }

  async toggleAppPublish(actorId: string, appId: string, isPublished: boolean) {
    const app = await this.prisma.application.findFirst({ where: { id: appId, deletedAt: null } });
    if (!app) throw new NotFoundException('Application not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextStatus = isPublished ? ApplicationStatus.APPROVED : ApplicationStatus.HIDDEN;
      const res = await tx.application.update({
        where: { id: appId },
        data: {
          isPublished,
          status: nextStatus,
        },
      });
      await this.logActivity(
        actorId,
        isPublished ? 'admin.app.published' : 'admin.app.hidden',
        'application',
        appId,
        undefined,
        tx,
      );
      return res;
    });

    this.cache?.invalidateStorefront();
    return { id: updated.id, isPublished: updated.isPublished, status: updated.status };
  }

  async toggleAppFeature(actorId: string, appId: string, isFeatured: boolean) {
    const app = await this.prisma.application.findFirst({ where: { id: appId, deletedAt: null } });
    if (!app) throw new NotFoundException('Application not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.application.update({
        where: { id: appId },
        data: { isFeatured },
      });
      await this.logActivity(
        actorId,
        isFeatured ? 'admin.app.featured' : 'admin.app.unfeatured',
        'application',
        appId,
        undefined,
        tx,
      );
      return res;
    });

    this.cache?.invalidateStorefront();
    return { id: updated.id, isFeatured: updated.isFeatured };
  }

  async deleteApp(actorId: string, appId: string) {
    const app = await this.prisma.application.findFirst({ where: { id: appId, deletedAt: null } });
    if (!app) throw new NotFoundException('Application not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: appId },
        data: { deletedAt: new Date(), isPublished: false, isFeatured: false },
      });
      await this.logActivity(actorId, 'admin.app.deleted', 'application', appId, { slug: app.slug }, tx);
    });

    this.cache?.invalidateStorefront();
    return { deleted: true, id: appId };
  }

  async getAppVersions(appId: string) {
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
      select: { id: true, nameAr: true, nameEn: true, currentVersion: true },
    });
    if (!app) throw new NotFoundException('Application not found');

    const versions = await this.prisma.applicationVersion.findMany({
      where: { applicationId: appId },
      orderBy: [{ isCurrent: 'desc' }, { releaseDate: 'desc' }],
    });

    return { app, versions };
  }

  // =========================================================================
  // 3. Developers & Join Requests Management
  // =========================================================================

  async listDeveloperRequests(status?: DeveloperRequestStatus) {
    return this.prisma.developerRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            emailVerifiedAt: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
        reviewer: {
          select: { id: true, username: true },
        },
      },
    });
  }

  async approveDeveloperRequest(actorId: string, requestId: string) {
    const request = await this.prisma.developerRequest.findUnique({
      where: { id: requestId },
    });
    if (!request) throw new NotFoundException('Developer request not found');
    if (request.status !== DeveloperRequestStatus.PENDING) {
      throw new BadRequestException('Developer request has already been reviewed');
    }

    const developerRole = await this.prisma.role.findUnique({ where: { key: 'developer' } });
    if (!developerRole) {
      throw new BadRequestException('Developer system role is missing');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedRequest = await tx.developerRequest.update({
        where: { id: requestId },
        data: {
          status: DeveloperRequestStatus.APPROVED,
          reviewedBy: actorId,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });

      const devProfile = await tx.developerProfile.upsert({
        where: { userId: request.userId },
        update: {
          displayName: request.displayName,
          studioName: request.studioName,
          contactEmail: request.contactEmail,
          websiteUrl: request.websiteUrl,
          socialLinks: request.socialLinks ?? Prisma.JsonNull,
          bio: request.bio,
          isVerified: true,
          isSuspended: false,
        },
        create: {
          userId: request.userId,
          displayName: request.displayName,
          studioName: request.studioName,
          contactEmail: request.contactEmail,
          websiteUrl: request.websiteUrl,
          socialLinks: request.socialLinks ?? Prisma.JsonNull,
          bio: request.bio,
          isVerified: true,
          isSuspended: false,
        },
      });

      await tx.userRole.upsert({
        where: { userId_roleId: { userId: request.userId, roleId: developerRole.id } },
        update: {},
        create: {
          userId: request.userId,
          roleId: developerRole.id,
          assignedBy: actorId,
        },
      });

      await this.logActivity(
        actorId,
        'admin.developer_request.approved',
        'developer_request',
        requestId,
        { userId: request.userId, displayName: request.displayName },
        tx,
      );

      return { request: updatedRequest, profile: devProfile };
    });

    await this.notifications.sendToUser(request.userId, {
      type: NotificationType.DEVELOPER_REQUEST_APPROVED,
      titleAr: 'تم قبول طلب الانضمام كمطور',
      titleEn: 'Developer account approved',
      bodyAr: `تهانينا! تم تفعيل حساب المطور (${request.displayName}) ويمكنك الآن نشر تطبيقاتك للمراجعة.`,
      bodyEn: `Your developer account (${request.displayName}) is now active.`,
      actionUrl: '/developer',
    });

    this.cache?.invalidate(`auth:user:${request.userId}`);
    this.cache?.invalidate('admin:dashboard');
    return result;
  }

  async rejectDeveloperRequest(actorId: string, requestId: string, reason: string) {
    const request = await this.prisma.developerRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Developer request not found');
    if (request.status !== DeveloperRequestStatus.PENDING) {
      throw new BadRequestException('Developer request has already been reviewed');
    }

    const cleanReason = stripHtml(reason);
    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.developerRequest.update({
        where: { id: requestId },
        data: {
          status: DeveloperRequestStatus.REJECTED,
          rejectionReason: cleanReason,
          reviewedBy: actorId,
          reviewedAt: new Date(),
        },
      });

      await this.logActivity(
        actorId,
        'admin.developer_request.rejected',
        'developer_request',
        requestId,
        { userId: request.userId, reason: cleanReason },
        tx,
      );

      return res;
    });

    await this.notifications.sendToUser(request.userId, {
      type: NotificationType.DEVELOPER_REQUEST_REJECTED,
      titleAr: 'تم رفض طلب الانضمام كمطور',
      titleEn: 'Developer application rejected',
      bodyAr: `سبب الرفض: ${cleanReason}`,
      bodyEn: `Rejection reason: ${cleanReason}`,
      actionUrl: '/developer',
    });

    return updated;
  }

  async listDevelopers(search?: string) {
    const where: Prisma.DeveloperProfileWhereInput = search?.trim()
      ? {
          OR: [
            { displayName: { contains: search.trim(), mode: 'insensitive' } },
            { studioName: { contains: search.trim(), mode: 'insensitive' } },
            { contactEmail: { contains: search.trim(), mode: 'insensitive' } },
          ],
        }
      : {};

    return this.prisma.developerProfile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            isActive: true,
            lastLoginAt: true,
          },
        },
        applications: {
          where: { deletedAt: null },
          select: {
            id: true,
            slug: true,
            nameAr: true,
            nameEn: true,
            status: true,
            isPublished: true,
            currentVersion: true,
            ratingAverage: true,
          },
        },
      },
    });
  }

  async updateDeveloperStatus(actorId: string, developerId: string, dto: UpdateDeveloperProfileStatusDto) {
    const dev = await this.prisma.developerProfile.findUnique({ where: { id: developerId } });
    if (!dev) throw new NotFoundException('Developer profile not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.developerProfile.update({
        where: { id: developerId },
        data: {
          isVerified: dto.isVerified ?? dev.isVerified,
          isSuspended: dto.isSuspended ?? dev.isSuspended,
        },
      });
      await this.logActivity(
        actorId,
        'admin.developer.status_updated',
        'developer_profile',
        developerId,
        { isVerified: res.isVerified, isSuspended: res.isSuspended },
        tx,
      );
      return res;
    });

    return updated;
  }

  // =========================================================================
  // 4. Categories Management
  // =========================================================================

  async listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        parent: { select: { id: true, nameAr: true, nameEn: true, slug: true } },
        _count: {
          select: {
            children: true,
            applicationCategories: { where: { application: { deletedAt: null } } },
          },
        },
      },
    });
  }

  async createCategory(actorId: string, dto: CreateCategoryDto) {
    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({ where: { id: dto.parentId } });
      if (!parent) throw new NotFoundException('Parent category not found');
    }

    const slug = dto.slug ? dto.slug.toLowerCase() : slugify(dto.nameEn);
    const exists = await this.prisma.category.findUnique({ where: { slug } });
    if (exists) throw new ConflictException('Category slug already exists');

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.category.create({
        data: {
          parentId: dto.parentId || null,
          nameAr: stripHtml(dto.nameAr),
          nameEn: stripHtml(dto.nameEn),
          slug,
          descriptionAr: dto.descriptionAr ? stripHtml(dto.descriptionAr) : null,
          descriptionEn: dto.descriptionEn ? stripHtml(dto.descriptionEn) : null,
          icon3dUrl: dto.icon3dUrl || null,
          sortOrder: dto.sortOrder ?? 0,
          isActive: dto.isActive ?? true,
        },
      });
      await this.logActivity(actorId, 'admin.category.created', 'category', created.id, { slug }, tx);
      return created;
    }).then((res) => {
      this.cache?.invalidateStorefront();
      return res;
    });
  }

  async updateCategory(actorId: string, id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');

    if (dto.parentId !== undefined) {
      if (dto.parentId === id) {
        throw new BadRequestException('Category cannot be its own parent');
      }
      if (dto.parentId) {
        const parent = await this.prisma.category.findUnique({ where: { id: dto.parentId } });
        if (!parent) throw new NotFoundException('Parent category not found');
      }
    }

    if (dto.slug && dto.slug !== existing.slug) {
      const dup = await this.prisma.category.findUnique({ where: { slug: dto.slug } });
      if (dup) throw new ConflictException('Category slug already exists');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: {
          parentId: dto.parentId === undefined ? undefined : dto.parentId,
          nameAr: dto.nameAr !== undefined ? stripHtml(dto.nameAr) : undefined,
          nameEn: dto.nameEn !== undefined ? stripHtml(dto.nameEn) : undefined,
          slug: dto.slug ? dto.slug.toLowerCase() : undefined,
          descriptionAr: dto.descriptionAr !== undefined ? stripHtml(dto.descriptionAr) : undefined,
          descriptionEn: dto.descriptionEn !== undefined ? stripHtml(dto.descriptionEn) : undefined,
          icon3dUrl: dto.icon3dUrl,
          sortOrder: dto.sortOrder,
          isActive: dto.isActive,
        },
      });
      await this.logActivity(actorId, 'admin.category.updated', 'category', id, { slug: updated.slug }, tx);
      return updated;
    }).then((res) => {
      this.cache?.invalidateStorefront();
      return res;
    });
  }

  async deleteCategory(actorId: string, id: string) {
    const cat = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { children: true, applicationCategories: true } } },
    });
    if (!cat) throw new NotFoundException('Category not found');
    if (cat._count.children > 0) {
      throw new BadRequestException('Delete or reassign child categories before removing this category');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await this.logActivity(actorId, 'admin.category.deleted', 'category', id, { slug: cat.slug }, tx);
    });

    this.cache?.invalidateStorefront();
    return { deleted: true, id };
  }

  async reorderCategories(actorId: string, dto: ReorderCategoriesDto) {
    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        await tx.category.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        });
      }
      await this.logActivity(
        actorId,
        'admin.category.reordered',
        'category',
        null,
        { count: dto.items.length },
        tx,
      );
    });
    this.cache?.invalidateStorefront();
    return { reordered: dto.items.length };
  }

  // =========================================================================
  // 5. Reviews & Reports Moderation
  // =========================================================================

  async listReviews(params: { search?: string; isHidden?: string; page?: number; perPage?: number }) {
    const page = Math.max(1, params.page || 1);
    const perPage = Math.min(50, Math.max(1, params.perPage || 20));
    const skip = (page - 1) * perPage;

    const where: Prisma.ReviewWhereInput = { deletedAt: null };
    if (params.isHidden === 'true') where.isHidden = true;
    if (params.isHidden === 'false') where.isHidden = false;
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { comment: { contains: q, mode: 'insensitive' } },
        { user: { username: { contains: q, mode: 'insensitive' } } },
        { application: { nameAr: { contains: q, mode: 'insensitive' } } },
        { application: { nameEn: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        skip,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: {
          application: { select: { id: true, slug: true, nameAr: true, nameEn: true } },
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              profile: { select: { firstName: true, lastName: true } },
            },
          },
          _count: { select: { reports: true } },
        },
      }),
      this.prisma.review.count({ where }),
    ]);

    return { items, meta: { page, perPage, total, totalPages: Math.ceil(total / perPage) } };
  }

  async setReviewVisibility(actorId: string, reviewId: string, isHidden: boolean) {
    const review = await this.prisma.review.findFirst({ where: { id: reviewId, deletedAt: null } });
    if (!review) throw new NotFoundException('Review not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.review.update({
        where: { id: reviewId },
        data: { isHidden },
      });
      await this.recalculateAppReviewStats(tx, review.applicationId);
      await this.logActivity(
        actorId,
        isHidden ? 'admin.review.hidden' : 'admin.review.shown',
        'review',
        reviewId,
        undefined,
        tx,
      );
      return res;
    });

    this.cache?.invalidateStorefront();
    return { id: updated.id, isHidden: updated.isHidden };
  }

  async deleteReview(actorId: string, reviewId: string) {
    const review = await this.prisma.review.findFirst({ where: { id: reviewId, deletedAt: null } });
    if (!review) throw new NotFoundException('Review not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.review.update({
        where: { id: reviewId },
        data: { deletedAt: new Date(), isHidden: true },
      });
      await this.recalculateAppReviewStats(tx, review.applicationId);
      await this.logActivity(actorId, 'admin.review.deleted', 'review', reviewId, undefined, tx);
    });

    this.cache?.invalidateStorefront();
    return { deleted: true, id: reviewId };
  }

  async listReports(status?: ReportStatus) {
    return this.prisma.report.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        reporter: { select: { id: true, username: true, email: true } },
        resolver: { select: { id: true, username: true } },
        application: { select: { id: true, slug: true, nameAr: true, nameEn: true } },
        review: {
          select: {
            id: true,
            rating: true,
            comment: true,
            isHidden: true,
            deletedAt: true,
            user: { select: { id: true, username: true } },
          },
        },
      },
    });
  }

  async resolveReport(actorId: string, reportId: string, dto: ResolveReportDto) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Report not found');

    return this.prisma.$transaction(async (tx) => {
      if (report.reviewId && dto.actionOnReview && dto.actionOnReview !== 'NONE') {
        if (dto.actionOnReview === 'HIDE') {
          await tx.review.update({ where: { id: report.reviewId }, data: { isHidden: true } });
        } else if (dto.actionOnReview === 'DELETE') {
          await tx.review.update({
            where: { id: report.reviewId },
            data: { deletedAt: new Date(), isHidden: true },
          });
        }
        if (report.applicationId) {
          await this.recalculateAppReviewStats(tx, report.applicationId);
        }
      }

      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          status: dto.status,
          resolutionNote: dto.resolutionNote ? stripHtml(dto.resolutionNote) : null,
          resolvedBy: actorId,
          resolvedAt: new Date(),
        },
      });

      await this.logActivity(
        actorId,
        'admin.report.resolved',
        'report',
        reportId,
        { status: dto.status, actionOnReview: dto.actionOnReview ?? 'NONE' },
        tx,
      );

      return updated;
    }).then((updated) => {
      this.cache?.invalidateStorefront();
      return updated;
    });
  }

  // =========================================================================
  // 6. Notifications & Templates Management
  // =========================================================================

  async getNotificationsOverview() {
    const [recentNotifications, activeTokensCount, totalNotificationsCount, templateSetting] = await Promise.all([
      this.prisma.notification.findMany({
        take: 25,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, username: true, email: true } },
        },
      }),
      this.prisma.notificationToken.count({ where: { isActive: true } }),
      this.prisma.notification.count(),
      this.prisma.appSetting.findUnique({ where: { key: 'notification_templates' } }),
    ]);

    return {
      fcmActive: this.notifications.isFcmActive(),
      activeTokensCount,
      totalNotificationsCount,
      recentNotifications,
      templates: (templateSetting?.value as unknown[]) ?? [],
    };
  }

  async broadcastNotification(actorId: string, dto: BroadcastNotificationDto) {
    let recipientIds: string[] = [];

    if (dto.targetType === 'USER') {
      if (!dto.targetUserId) throw new BadRequestException('targetUserId is required when targetType is USER');
      const user = await this.prisma.user.findFirst({ where: { id: dto.targetUserId, deletedAt: null } });
      if (!user) throw new NotFoundException('Target user not found');
      recipientIds = [user.id];
    } else if (dto.targetType === 'ROLE') {
      if (!dto.targetRoleKey) throw new BadRequestException('targetRoleKey is required when targetType is ROLE');
      const users = await this.prisma.user.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          userRoles: { some: { role: { key: dto.targetRoleKey } } },
        },
        select: { id: true },
      });
      recipientIds = users.map((u) => u.id);
    } else {
      const users = await this.prisma.user.findMany({
        where: { deletedAt: null, isActive: true },
        select: { id: true },
      });
      recipientIds = users.map((u) => u.id);
    }

    if (recipientIds.length === 0) {
      throw new BadRequestException('No matching active recipients found');
    }

    await this.notifications.sendToUsers(recipientIds, {
      type: dto.type ?? NotificationType.ADMIN_BROADCAST,
      titleAr: stripHtml(dto.titleAr),
      titleEn: dto.titleEn ? stripHtml(dto.titleEn) : undefined,
      bodyAr: stripHtml(dto.bodyAr),
      bodyEn: dto.bodyEn ? stripHtml(dto.bodyEn) : undefined,
      actionUrl: dto.actionUrl || '/',
    });

    await this.logActivity(actorId, 'admin.notifications.broadcast', 'notification', null, {
      targetType: dto.targetType,
      targetRoleKey: dto.targetRoleKey,
      recipientCount: recipientIds.length,
      titleAr: dto.titleAr,
    });

    return {
      sentCount: recipientIds.length,
      fcmActive: this.notifications.isFcmActive(),
    };
  }

  async saveNotificationTemplates(actorId: string, dto: SaveNotificationTemplatesDto) {
    const saved = await this.prisma.$transaction(async (tx) => {
      const res = await tx.appSetting.upsert({
        where: { key: 'notification_templates' },
        update: {
          value: dto.templates as unknown as Prisma.InputJsonValue,
          updatedBy: actorId,
        },
        create: {
          key: 'notification_templates',
          value: dto.templates as unknown as Prisma.InputJsonValue,
          updatedBy: actorId,
        },
      });
      await this.logActivity(actorId, 'admin.notifications.templates_updated', 'app_setting', 'notification_templates', {
        count: dto.templates.length,
      }, tx);
      return res;
    });
    return saved.value;
  }

  // =========================================================================
  // 7. Homepage Banners & Sections Curation
  // =========================================================================

  async listBanners() {
    return this.prisma.banner.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        targetApplication: { select: { id: true, slug: true, nameAr: true, nameEn: true } },
      },
    });
  }

  async createBanner(actorId: string, dto: CreateBannerDto) {
    if (dto.placement === BannerPlacement.AD_SLOT_RESERVED) {
      throw new BadRequestException('Advertising banner placement is reserved for a future release');
    }

    if (dto.targetApplicationId) {
      const app = await this.prisma.application.findFirst({ where: { id: dto.targetApplicationId, deletedAt: null } });
      if (!app) throw new NotFoundException('Target application not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const created = await tx.banner.create({
        data: {
          titleAr: stripHtml(dto.titleAr),
          titleEn: dto.titleEn ? stripHtml(dto.titleEn) : null,
          subtitleAr: dto.subtitleAr ? stripHtml(dto.subtitleAr) : null,
          subtitleEn: dto.subtitleEn ? stripHtml(dto.subtitleEn) : null,
          imageUrl: dto.imageUrl || null,
          targetApplicationId: dto.targetApplicationId || null,
          targetUrl: dto.targetUrl || null,
          placement: dto.placement ?? BannerPlacement.HERO,
          sortOrder: dto.sortOrder ?? 0,
          isActive: dto.isActive ?? true,
        },
      });
      await this.logActivity(actorId, 'admin.banner.created', 'banner', created.id, { titleAr: created.titleAr }, tx);
      return created;
    }).then((res) => {
      this.cache?.invalidateStorefront();
      return res;
    });
  }

  async updateBanner(actorId: string, id: string, dto: UpdateBannerDto) {
    const existing = await this.prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Banner not found');
    if (dto.placement === BannerPlacement.AD_SLOT_RESERVED) {
      throw new BadRequestException('Advertising banner placement is reserved for a future release');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.banner.update({
        where: { id },
        data: {
          titleAr: dto.titleAr !== undefined ? stripHtml(dto.titleAr) : undefined,
          titleEn: dto.titleEn !== undefined ? stripHtml(dto.titleEn) : undefined,
          subtitleAr: dto.subtitleAr !== undefined ? stripHtml(dto.subtitleAr) : undefined,
          subtitleEn: dto.subtitleEn !== undefined ? stripHtml(dto.subtitleEn) : undefined,
          imageUrl: dto.imageUrl,
          targetApplicationId: dto.targetApplicationId === undefined ? undefined : dto.targetApplicationId,
          targetUrl: dto.targetUrl,
          placement: dto.placement,
          sortOrder: dto.sortOrder,
          isActive: dto.isActive,
        },
      });
      await this.logActivity(actorId, 'admin.banner.updated', 'banner', id, undefined, tx);
      return updated;
    }).then((res) => {
      this.cache?.invalidateStorefront();
      return res;
    });
  }

  async deleteBanner(actorId: string, id: string) {
    const existing = await this.prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Banner not found');

    await this.prisma.$transaction(async (tx) => {
      await tx.banner.delete({ where: { id } });
      await this.logActivity(actorId, 'admin.banner.deleted', 'banner', id, undefined, tx);
    });
    this.cache?.invalidateStorefront();
    return { deleted: true, id };
  }

  async listHomepageSections() {
    return this.prisma.homepageSection.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        applications: {
          orderBy: { sortOrder: 'asc' },
          include: {
            application: { select: { id: true, slug: true, nameAr: true, nameEn: true, iconUrl: true } },
          },
        },
      },
    });
  }

  async updateHomepageSection(actorId: string, id: string, dto: UpdateHomepageSectionDto) {
    const section = await this.prisma.homepageSection.findUnique({ where: { id } });
    if (!section) throw new NotFoundException('Homepage section not found');
    if (section.sectionType === HomepageSectionType.AD_SLOT_RESERVED && dto.isVisible === true) {
      throw new BadRequestException('Reserved advertising section cannot be activated in Phase 1');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.homepageSection.update({
        where: { id },
        data: {
          titleAr: dto.titleAr !== undefined ? stripHtml(dto.titleAr) : undefined,
          titleEn: dto.titleEn !== undefined ? stripHtml(dto.titleEn) : undefined,
          sortOrder: dto.sortOrder,
          isVisible: dto.isVisible,
          config: dto.config ? (dto.config as Prisma.InputJsonValue) : undefined,
        },
      });
      await this.logActivity(actorId, 'admin.homepage_section.updated', 'homepage_section', id, { key: section.key }, tx);
      return updated;
    }).then((res) => {
      this.cache?.invalidateStorefront();
      return res;
    });
  }

  async setHomepageSectionApps(actorId: string, id: string, applicationIds: string[]) {
    const section = await this.prisma.homepageSection.findUnique({ where: { id } });
    if (!section) throw new NotFoundException('Homepage section not found');

    const uniqueIds = Array.from(new Set(applicationIds));
    if (uniqueIds.length > 0) {
      const count = await this.prisma.application.count({
        where: { id: { in: uniqueIds }, deletedAt: null },
      });
      if (count !== uniqueIds.length) {
        throw new BadRequestException('One or more application IDs do not exist');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.homepageSectionApp.deleteMany({ where: { sectionId: id } });
      if (uniqueIds.length > 0) {
        await tx.homepageSectionApp.createMany({
          data: uniqueIds.map((applicationId, index) => ({
            sectionId: id,
            applicationId,
            sortOrder: index,
          })),
        });
      }
      await this.logActivity(
        actorId,
        'admin.homepage_section.apps_updated',
        'homepage_section',
        id,
        { count: uniqueIds.length },
        tx,
      );
    });

    this.cache?.invalidateStorefront();
    return this.prisma.homepageSection.findUnique({
      where: { id },
      include: {
        applications: {
          orderBy: { sortOrder: 'asc' },
          include: {
            application: { select: { id: true, slug: true, nameAr: true, nameEn: true, iconUrl: true } },
          },
        },
      },
    });
  }

  // =========================================================================
  // 8. Versions Overview
  // =========================================================================

  async listVersions(search?: string) {
    const where: Prisma.ApplicationVersionWhereInput = search?.trim()
      ? {
          OR: [
            { versionNumber: { contains: search.trim(), mode: 'insensitive' } },
            { application: { nameAr: { contains: search.trim(), mode: 'insensitive' } } },
            { application: { nameEn: { contains: search.trim(), mode: 'insensitive' } } },
          ],
        }
      : {};

    return this.prisma.applicationVersion.findMany({
      where,
      take: 60,
      orderBy: [{ releaseDate: 'desc' }],
      include: {
        application: {
          select: { id: true, slug: true, nameAr: true, nameEn: true, publisherName: true, isPublished: true },
        },
      },
    });
  }

  // =========================================================================
  // 9. Analytics & Audit Logs
  // =========================================================================

  async getAnalytics(daysInput = 14) {
    const days = Math.min(30, Math.max(7, daysInput));
    const startDate = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
    startDate.setUTCHours(0, 0, 0, 0);

    const [totalUsers, totalApps, publishedApps, pendingSubmissions] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.application.count({ where: { deletedAt: null } }),
      this.prisma.application.count({ where: { deletedAt: null, isPublished: true } }),
      this.prisma.application.count({
        where: { deletedAt: null, status: { in: [ApplicationStatus.PENDING_REVIEW, ApplicationStatus.CHANGES_REQUESTED] } },
      }),
    ]);

    const [pendingUpdates, totalPageViews, appAgg, viewsList] = await Promise.all([
      this.prisma.updateSubmission.count({ where: { status: SubmissionStatus.PENDING } }),
      this.prisma.pageView.count(),
      this.prisma.application.aggregate({
        where: { deletedAt: null, isPublished: true },
        _sum: { installClicksCount: true, confirmedInstallsCount: true },
        _avg: { ratingAverage: true },
      }),
      this.prisma.pageView.findMany({
        where: { createdAt: { gte: startDate } },
        select: { createdAt: true },
      }),
    ]);

    const [installsList, topApps, platformBreakdown] = await Promise.all([
      this.prisma.installationEvent.findMany({
        where: { createdAt: { gte: startDate } },
        select: { createdAt: true, eventType: true },
      }),
      this.prisma.application.findMany({
        where: { deletedAt: null, isPublished: true },
        orderBy: [{ installClicksCount: 'desc' }, { viewsCount: 'desc' }],
        take: 10,
        select: {
          id: true,
          slug: true,
          nameAr: true,
          nameEn: true,
          viewsCount: true,
          installClicksCount: true,
          confirmedInstallsCount: true,
          ratingAverage: true,
          reviewsCount: true,
        },
      }),
      this.prisma.installationEvent.groupBy({
        by: ['platform'],
        _count: { id: true },
      }),
    ]);

    const seriesMap = new Map<string, { date: string; views: number; installClicks: number; confirmedInstalls: number }>();
    for (let i = 0; i < days; i += 1) {
      const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      seriesMap.set(key, { date: key, views: 0, installClicks: 0, confirmedInstalls: 0 });
    }
    for (const v of viewsList) {
      const bucket = seriesMap.get(v.createdAt.toISOString().slice(0, 10));
      if (bucket) bucket.views += 1;
    }
    for (const ev of installsList) {
      const bucket = seriesMap.get(ev.createdAt.toISOString().slice(0, 10));
      if (bucket) {
        if (ev.eventType === 'INSTALLED_CONFIRMED') bucket.confirmedInstalls += 1;
        else bucket.installClicks += 1;
      }
    }

    return {
      summary: {
        totalUsers,
        totalApps,
        publishedApps,
        pendingQueueCount: pendingSubmissions + pendingUpdates,
        totalPageViews,
        totalInstallClicks: appAgg._sum.installClicksCount ?? 0,
        totalConfirmedInstalls: appAgg._sum.confirmedInstallsCount ?? 0,
        averageRating: Number(Number(appAgg._avg.ratingAverage || 0).toFixed(2)),
      },
      timeSeries: Array.from(seriesMap.values()),
      topApps: topApps.map((a) => ({ ...a, ratingAverage: Number(a.ratingAverage) })),
      platformBreakdown: platformBreakdown.map((p) => ({ platform: p.platform, count: p._count.id })),
    };
  }

  async listAuditLogs(params: { page?: number; perPage?: number; entityType?: string }) {
    const page = Math.max(1, params.page || 1);
    const perPage = Math.min(50, Math.max(1, params.perPage || 25));
    const skip = (page - 1) * perPage;

    const where: Prisma.AdminActivityLogWhereInput = params.entityType?.trim()
      ? { entityType: params.entityType.trim() }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.adminActivityLog.findMany({
        where,
        skip,
        take: perPage,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              email: true,
              profile: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
      this.prisma.adminActivityLog.count({ where }),
    ]);

    return { items, meta: { page, perPage, total, totalPages: Math.ceil(total / perPage) } };
  }

  // =========================================================================
  // 10. Store Settings
  // =========================================================================

  async getSettings() {
    const rows = await this.prisma.appSetting.findMany({
      orderBy: { key: 'asc' },
    });
    const map: Record<string, unknown> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  }

  async updateSettings(actorId: string, settings: Record<string, unknown>) {
    const entries = Object.entries(settings).filter(([key]) => ALLOWED_SETTING_KEYS.has(key));
    if (entries.length === 0) {
      throw new BadRequestException('No valid setting keys provided');
    }

    await this.prisma.$transaction(async (tx) => {
      for (const [key, rawValue] of entries) {
        // Section 21 requirement: Keep ads disabled during Phase 1 even if infrastructure setting is inspected
        const value = key === 'ads.enabled' ? false : rawValue;
        await tx.appSetting.upsert({
          where: { key },
          update: {
            value: value as Prisma.InputJsonValue,
            updatedBy: actorId,
          },
          create: {
            key,
            value: value as Prisma.InputJsonValue,
            updatedBy: actorId,
          },
        });
      }

      await this.logActivity(
        actorId,
        'admin.settings.updated',
        'app_setting',
        null,
        { keys: entries.map(([k]) => k) },
        tx,
      );
    });

    this.cache?.invalidateStorefront();
    return this.getSettings();
  }
}
