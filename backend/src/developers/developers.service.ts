import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  ApplicationStatus,
  DeveloperRequestStatus,
  NotificationType,
  Prisma,
  SubmissionStatus,
} from '@prisma/client';
import * as crypto from 'node:crypto';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ManifestValidatorService } from './manifest-validator.service';
import {
  CreateApplicationDto,
  CreateDeveloperRequestDto,
  SubmitUpdateDto,
  UpdateApplicationDto,
} from './dto/developer.dtos';

@Injectable()
export class DevelopersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly manifestValidator?: ManifestValidatorService,
  ) {}

  private slugify(text: string): string {
    const base = text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
    return base || 'pwa-app';
  }

  private async ensureUniqueSlug(nameEn: string): Promise<string> {
    const base = this.slugify(nameEn);
    let candidate = base;
    let attempt = 0;
    while (await this.prisma.application.findUnique({ where: { slug: candidate }, select: { id: true } })) {
      attempt += 1;
      candidate = `${base}-${crypto.randomBytes(2).toString('hex')}`;
      if (attempt > 10) {
        candidate = `${base}-${Date.now()}`;
        break;
      }
    }
    return candidate;
  }

  private async getActiveDeveloperProfile(userId: string) {
    const profile = await this.prisma.developerProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new ForbiddenException('Developer profile not found. Please submit a developer application first.');
    }
    if (profile.isSuspended) {
      throw new ForbiddenException('Your developer account is currently suspended.');
    }
    return profile;
  }

  // ==========================================================================
  // Developer Onboarding Requests
  // ==========================================================================

  async getMyDeveloperStatus(userId: string) {
    const [profile, latestRequest] = await Promise.all([
      this.prisma.developerProfile.findUnique({ where: { userId } }),
      this.prisma.developerRequest.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { profile, latestRequest };
  }

  async submitDeveloperRequest(userId: string, dto: CreateDeveloperRequestDto) {
    const existingProfile = await this.prisma.developerProfile.findUnique({ where: { userId } });
    if (existingProfile) {
      throw new ConflictException('Your account already has an approved developer profile.');
    }

    const pending = await this.prisma.developerRequest.findFirst({
      where: { userId, status: DeveloperRequestStatus.PENDING },
    });
    if (pending) {
      throw new ConflictException('You already have a pending developer request under review.');
    }

    return this.prisma.developerRequest.create({
      data: {
        userId,
        displayName: dto.displayName.trim(),
        studioName: dto.studioName?.trim() || null,
        contactEmail: dto.contactEmail.trim().toLowerCase(),
        phone: dto.phone?.trim() || null,
        websiteUrl: dto.websiteUrl?.trim() || null,
        socialLinks: (dto.socialLinks ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        bio: dto.bio.trim(),
        status: DeveloperRequestStatus.PENDING,
      },
    });
  }

  async listDeveloperRequests(status?: DeveloperRequestStatus) {
    return this.prisma.developerRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'asc' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
        reviewer: {
          select: { id: true, username: true },
        },
      },
    });
  }

  async approveDeveloperRequest(reviewerId: string, requestId: string) {
    const req = await this.prisma.developerRequest.findUnique({ where: { id: requestId } });
    if (!req) {
      throw new NotFoundException('Developer request not found');
    }
    if (req.status !== DeveloperRequestStatus.PENDING) {
      throw new BadRequestException('Developer request is not pending');
    }

    const developerRole = await this.prisma.role.findUnique({ where: { key: 'developer' } });
    if (!developerRole) {
      throw new BadRequestException('Developer role is missing from database');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedReq = await tx.developerRequest.update({
        where: { id: requestId },
        data: {
          status: DeveloperRequestStatus.APPROVED,
          reviewedBy: reviewerId,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });

      await tx.developerProfile.upsert({
        where: { userId: req.userId },
        update: {
          displayName: req.displayName,
          studioName: req.studioName,
          contactEmail: req.contactEmail,
          websiteUrl: req.websiteUrl,
          socialLinks: (req.socialLinks ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          bio: req.bio,
          isSuspended: false,
        },
        create: {
          userId: req.userId,
          displayName: req.displayName,
          studioName: req.studioName,
          contactEmail: req.contactEmail,
          websiteUrl: req.websiteUrl,
          socialLinks: (req.socialLinks ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          bio: req.bio,
        },
      });

      await tx.userRole.upsert({
        where: { userId_roleId: { userId: req.userId, roleId: developerRole.id } },
        update: {},
        create: { userId: req.userId, roleId: developerRole.id, assignedBy: reviewerId },
      });

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'developer_request.approved',
          entityType: 'developer_request',
          entityId: requestId,
          metadata: { applicantUserId: req.userId },
        },
      });

      return updatedReq;
    });

    await this.notifications.sendToUser(req.userId, {
      type: NotificationType.DEVELOPER_REQUEST_APPROVED,
      titleAr: 'تم قبول طلب الانضمام كمطور',
      titleEn: 'Developer Request Approved',
      bodyAr: 'تهانينا! تمت الموافقة على حسابك كمطور ويمكنك الآن تقديم تطبيقاتك للمراجعة.',
      bodyEn: 'Congratulations! Your developer account is approved and ready.',
      actionUrl: '/developer',
    });

    return updated;
  }

  async rejectDeveloperRequest(reviewerId: string, requestId: string, reason: string) {
    const req = await this.prisma.developerRequest.findUnique({ where: { id: requestId } });
    if (!req) {
      throw new NotFoundException('Developer request not found');
    }
    if (req.status !== DeveloperRequestStatus.PENDING) {
      throw new BadRequestException('Developer request is not pending');
    }

    const cleanReason = reason.replace(/<[^>]*>?/gm, '').trim();

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedReq = await tx.developerRequest.update({
        where: { id: requestId },
        data: {
          status: DeveloperRequestStatus.REJECTED,
          rejectionReason: cleanReason,
          reviewedBy: reviewerId,
          reviewedAt: new Date(),
        },
      });

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'developer_request.rejected',
          entityType: 'developer_request',
          entityId: requestId,
          metadata: { applicantUserId: req.userId, reason: cleanReason },
        },
      });

      return updatedReq;
    });

    await this.notifications.sendToUser(req.userId, {
      type: NotificationType.DEVELOPER_REQUEST_REJECTED,
      titleAr: 'تم رفض طلب الانضمام كمطور',
      titleEn: 'Developer Request Rejected',
      bodyAr: `سبب الرفض: ${cleanReason}`,
      bodyEn: `Reason: ${cleanReason}`,
      actionUrl: '/developer',
    });

    return updated;
  }

  // ==========================================================================
  // Developer Dashboard & App Lifecycle
  // ==========================================================================

  async getDashboard(userId: string) {
    const profile = await this.getActiveDeveloperProfile(userId);

    const apps = await this.prisma.application.findMany({
      where: { developerId: profile.id, deletedAt: null },
      select: {
        id: true,
        nameAr: true,
        nameEn: true,
        slug: true,
        iconUrl: true,
        status: true,
        isPublished: true,
        viewsCount: true,
        installClicksCount: true,
        confirmedInstallsCount: true,
        ratingAverage: true,
        reviewsCount: true,
      },
      orderBy: { installClicksCount: 'desc' },
    });

    const summary = {
      totalApps: apps.length,
      publishedApps: apps.filter((a) => a.status === ApplicationStatus.APPROVED && a.isPublished).length,
      pendingApps: apps.filter((a) => a.status === ApplicationStatus.PENDING_REVIEW).length,
      changesRequestedApps: apps.filter((a) => a.status === ApplicationStatus.CHANGES_REQUESTED).length,
      rejectedApps: apps.filter((a) => a.status === ApplicationStatus.REJECTED).length,
      totalViews: apps.reduce((sum, a) => sum + a.viewsCount, 0),
      totalInstallClicks: apps.reduce((sum, a) => sum + a.installClicksCount, 0),
      totalConfirmedInstalls: apps.reduce((sum, a) => sum + a.confirmedInstallsCount, 0),
      totalReviews: apps.reduce((sum, a) => sum + a.reviewsCount, 0),
      averageRating: 0,
    };

    const weightedSum = apps.reduce((sum, a) => sum + Number(a.ratingAverage) * a.reviewsCount, 0);
    summary.averageRating = summary.totalReviews > 0 ? Number((weightedSum / summary.totalReviews).toFixed(2)) : 0;

    const recentReviews = await this.prisma.review.findMany({
      where: {
        application: { developerId: profile.id, deletedAt: null },
        deletedAt: null,
        isHidden: false,
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        application: { select: { id: true, nameAr: true, nameEn: true, slug: true } },
        user: {
          select: {
            id: true,
            username: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    return {
      developerProfile: profile,
      summary,
      topApps: apps.slice(0, 5).map((a) => ({ ...a, ratingAverage: Number(a.ratingAverage) })),
      recentReviews,
    };
  }

  async listOwnApps(userId: string) {
    const profile = await this.getActiveDeveloperProfile(userId);
    const apps = await this.prisma.application.findMany({
      where: { developerId: profile.id, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      include: {
        categories: { include: { category: { select: { id: true, slug: true, nameAr: true, nameEn: true } } } },
        images: { orderBy: { sortOrder: 'asc' } },
        versions: { orderBy: { releaseDate: 'desc' } },
        submissions: { orderBy: { createdAt: 'desc' }, take: 5 },
        updateSubmissions: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });

    return apps.map((app) => ({
      ...app,
      ratingAverage: Number(app.ratingAverage),
      categories: app.categories.map((c) => c.category),
    }));
  }

  async createApp(userId: string, dto: CreateApplicationDto) {
    const profile = await this.getActiveDeveloperProfile(userId);

    const activeCategories = await this.prisma.category.findMany({
      where: { id: { in: dto.categoryIds }, isActive: true },
      select: { id: true },
    });
    if (activeCategories.length !== dto.categoryIds.length) {
      throw new BadRequestException('One or more selected categories are invalid');
    }

    const pendingCount = await this.prisma.application.count({
      where: { developerId: profile.id, status: ApplicationStatus.PENDING_REVIEW, deletedAt: null },
    });
    if (pendingCount >= 15) {
      throw new BadRequestException('Maximum pending applications queue reached');
    }

    const slug = await this.ensureUniqueSlug(dto.nameEn);
    const releaseDate = dto.releaseDate ? new Date(dto.releaseDate) : new Date();
    const resolvedIconUrl = this.manifestValidator
      ? await this.manifestValidator.resolveAppIconUrl(dto.iconUrl, dto.manifestUrl)
      : dto.iconUrl?.trim() || null;

    const created = await this.prisma.application.create({
      data: {
        developerId: profile.id,
        publisherName: dto.publisherName.trim(),
        nameAr: dto.nameAr.trim(),
        nameEn: dto.nameEn.trim(),
        slug,
        shortDescriptionAr: dto.shortDescriptionAr.trim(),
        shortDescriptionEn: dto.shortDescriptionEn?.trim() || null,
        descriptionAr: dto.descriptionAr?.trim() || null,
        descriptionEn: dto.descriptionEn?.trim() || null,
        features: (dto.features ?? []) as Prisma.InputJsonValue,
        appUrl: dto.appUrl.trim(),
        manifestUrl: dto.manifestUrl.trim(),
        iconUrl: resolvedIconUrl,
        privacyPolicyUrl: dto.privacyPolicyUrl?.trim() || null,
        currentVersion: dto.version.trim(),
        releaseDate,
        lastUpdatedAt: releaseDate,
        supportsOffline: Boolean(dto.supportsOffline),
        status: ApplicationStatus.PENDING_REVIEW,
        isPublished: false,
        categories: {
          create: dto.categoryIds.map((catId, index) => ({
            categoryId: catId,
            isPrimary: index === 0,
          })),
        },
        images: dto.screenshots?.length
          ? {
              create: dto.screenshots.map((shot, index) => ({
                imageUrl: shot.imageUrl.trim(),
                caption: shot.caption?.trim() || null,
                sortOrder: index + 1,
              })),
            }
          : undefined,
        versions: {
          create: [
            {
              versionNumber: dto.version.trim(),
              appUrl: dto.appUrl.trim(),
              manifestUrl: dto.manifestUrl.trim(),
              releaseNotesAr: 'الإصدار الأول المقدم للمراجعة.',
              releaseNotesEn: 'Initial submitted release.',
              releaseDate,
              isCurrent: true,
            },
          ],
        },
        submissions: {
          create: [
            {
              submittedBy: userId,
              payloadSnapshot: dto as unknown as Prisma.InputJsonValue,
              status: SubmissionStatus.PENDING,
            },
          ],
        },
      },
      include: {
        categories: { include: { category: true } },
        images: true,
        versions: true,
      },
    });

    return {
      ...created,
      ratingAverage: Number(created.ratingAverage),
      categories: created.categories.map((c) => c.category),
    };
  }

  async updateOwnApp(userId: string, appId: string, dto: UpdateApplicationDto) {
    const profile = await this.getActiveDeveloperProfile(userId);
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    if (app.developerId !== profile.id) {
      throw new ForbiddenException('You do not have permission to edit another developer’s application');
    }

    if (app.status === ApplicationStatus.PENDING_REVIEW) {
      throw new BadRequestException('Cannot edit application while it is under review');
    }

    if (app.status === ApplicationStatus.APPROVED && (dto.appUrl || dto.manifestUrl || dto.version)) {
      throw new BadRequestException('Use the version update workflow to change app URL, manifest, or version of a published app');
    }

    if (dto.categoryIds) {
      const validCats = await this.prisma.category.findMany({
        where: { id: { in: dto.categoryIds }, isActive: true },
        select: { id: true },
      });
      if (validCats.length !== dto.categoryIds.length) {
        throw new BadRequestException('Invalid category selection');
      }
    }

    const nextIconUrl =
      dto.iconUrl !== undefined
        ? this.manifestValidator
          ? await this.manifestValidator.resolveAppIconUrl(dto.iconUrl, dto.manifestUrl ?? app.manifestUrl)
          : dto.iconUrl?.trim() || null
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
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
              imageUrl: shot.imageUrl.trim(),
              caption: shot.caption?.trim() || null,
              sortOrder: idx + 1,
            })),
          });
        }
      }

      return tx.application.update({
        where: { id: appId },
        data: {
          ...(dto.nameAr !== undefined ? { nameAr: dto.nameAr.trim() } : {}),
          ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn.trim() } : {}),
          ...(dto.publisherName !== undefined ? { publisherName: dto.publisherName.trim() } : {}),
          ...(dto.shortDescriptionAr !== undefined ? { shortDescriptionAr: dto.shortDescriptionAr.trim() } : {}),
          ...(dto.shortDescriptionEn !== undefined ? { shortDescriptionEn: dto.shortDescriptionEn?.trim() || null } : {}),
          ...(dto.descriptionAr !== undefined ? { descriptionAr: dto.descriptionAr?.trim() || null } : {}),
          ...(dto.descriptionEn !== undefined ? { descriptionEn: dto.descriptionEn?.trim() || null } : {}),
          ...(dto.features !== undefined ? { features: dto.features as Prisma.InputJsonValue } : {}),
          ...(dto.appUrl !== undefined ? { appUrl: dto.appUrl.trim() } : {}),
          ...(dto.manifestUrl !== undefined ? { manifestUrl: dto.manifestUrl.trim() } : {}),
          ...(nextIconUrl !== undefined ? { iconUrl: nextIconUrl } : {}),
          ...(dto.version !== undefined ? { currentVersion: dto.version.trim() } : {}),
          ...(dto.privacyPolicyUrl !== undefined ? { privacyPolicyUrl: dto.privacyPolicyUrl?.trim() || null } : {}),
          ...(dto.supportsOffline !== undefined ? { supportsOffline: dto.supportsOffline } : {}),
        },
        include: {
          categories: { include: { category: true } },
          images: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    return {
      ...updated,
      ratingAverage: Number(updated.ratingAverage),
      categories: updated.categories.map((c) => c.category),
    };
  }

  async resubmitOwnApp(userId: string, appId: string) {
    const profile = await this.getActiveDeveloperProfile(userId);
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }
    if (app.developerId !== profile.id) {
      throw new ForbiddenException('Access denied');
    }

    if (
      app.status !== ApplicationStatus.REJECTED &&
      app.status !== ApplicationStatus.CHANGES_REQUESTED &&
      app.status !== ApplicationStatus.DRAFT
    ) {
      throw new BadRequestException('Only draft, rejected, or changes-requested applications can be resubmitted');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: appId },
        data: {
          status: ApplicationStatus.PENDING_REVIEW,
          isPublished: false,
          rejectionReason: null,
        },
      });

      await tx.applicationSubmission.create({
        data: {
          applicationId: appId,
          submittedBy: userId,
          payloadSnapshot: {
            resubmittedAt: new Date().toISOString(),
            nameAr: app.nameAr,
            nameEn: app.nameEn,
            appUrl: app.appUrl,
            manifestUrl: app.manifestUrl,
            version: app.currentVersion,
          },
          status: SubmissionStatus.PENDING,
        },
      });

      return updated;
    });
  }

  async submitAppUpdate(userId: string, appId: string, dto: SubmitUpdateDto) {
    const profile = await this.getActiveDeveloperProfile(userId);
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }
    if (app.developerId !== profile.id) {
      throw new ForbiddenException('You can only submit updates for your own applications');
    }
    if (app.status !== ApplicationStatus.APPROVED) {
      throw new BadRequestException('Updates can only be submitted for approved applications');
    }

    const existingPendingUpdate = await this.prisma.updateSubmission.findFirst({
      where: { applicationId: appId, status: SubmissionStatus.PENDING },
    });
    if (existingPendingUpdate) {
      throw new ConflictException('An update submission is already pending review for this application');
    }

    const versionConflict = await this.prisma.applicationVersion.findUnique({
      where: { applicationId_versionNumber: { applicationId: appId, versionNumber: dto.versionNumber.trim() } },
    });
    if (versionConflict) {
      throw new ConflictException(`Version ${dto.versionNumber} already exists for this application`);
    }

    return this.prisma.updateSubmission.create({
      data: {
        applicationId: appId,
        submittedBy: userId,
        versionNumber: dto.versionNumber.trim(),
        appUrl: dto.appUrl.trim(),
        manifestUrl: dto.manifestUrl?.trim() || app.manifestUrl,
        releaseDate: dto.releaseDate ? new Date(dto.releaseDate) : new Date(),
        changelogAr: dto.changelogAr.trim(),
        changelogEn: dto.changelogEn?.trim() || null,
        fixesImprovements: dto.fixesImprovements?.trim() || null,
        status: SubmissionStatus.PENDING,
      },
    });
  }

  async replyToReview(userId: string, appId: string, reviewId: string, replyText: string) {
    const profile = await this.getActiveDeveloperProfile(userId);
    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, applicationId: appId, deletedAt: null },
      include: { application: { select: { developerId: true, nameAr: true, nameEn: true, slug: true } } },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }
    if (review.application.developerId !== profile.id) {
      throw new ForbiddenException('You can only reply to reviews on your own applications');
    }

    const cleanReply = replyText.replace(/<[^>]*>?/gm, '').trim();
    const updated = await this.prisma.review.update({
      where: { id: reviewId },
      data: {
        developerReply: cleanReply,
        repliedBy: userId,
        repliedAt: new Date(),
      },
    });

    await this.notifications.sendToUser(review.userId, {
      type: NotificationType.REVIEW_REPLY,
      titleAr: `رد المطور على تقييمك في ${review.application.nameAr}`,
      titleEn: `Developer replied to your review on ${review.application.nameEn}`,
      bodyAr: cleanReply,
      bodyEn: cleanReply,
      actionUrl: `/apps/${review.application.slug}`,
    });

    return updated;
  }
}
