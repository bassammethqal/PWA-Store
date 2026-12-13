import { BadRequestException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { ApplicationStatus, NotificationType, SubmissionStatus } from '@prisma/client';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {}

  async listPendingSubmissions(status?: ApplicationStatus) {
    return this.prisma.application.findMany({
      where: {
        deletedAt: null,
        status: status ?? ApplicationStatus.PENDING_REVIEW,
      },
      orderBy: { updatedAt: 'asc' },
      include: {
        developer: {
          select: { id: true, userId: true, displayName: true, studioName: true, contactEmail: true, isVerified: true },
        },
        categories: { include: { category: { select: { id: true, slug: true, nameAr: true, nameEn: true } } } },
        images: { orderBy: { sortOrder: 'asc' } },
        submissions: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
  }

  async approveSubmission(reviewerId: string, appId: string) {
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
      include: { developer: { select: { userId: true } } },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }
    if (app.developer.userId === reviewerId) {
      throw new ForbiddenException('Moderators cannot review their own applications');
    }
    if (
      app.status !== ApplicationStatus.PENDING_REVIEW &&
      app.status !== ApplicationStatus.CHANGES_REQUESTED
    ) {
      throw new BadRequestException('Application is not awaiting review');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedApp = await tx.application.update({
        where: { id: appId },
        data: {
          status: ApplicationStatus.APPROVED,
          isPublished: true,
          rejectionReason: null,
          lastUpdatedAt: new Date(),
        },
      });

      const latestPending = await tx.applicationSubmission.findFirst({
        where: { applicationId: appId, status: SubmissionStatus.PENDING },
        orderBy: { createdAt: 'desc' },
      });

      if (latestPending) {
        await tx.applicationSubmission.update({
          where: { id: latestPending.id },
          data: {
            status: SubmissionStatus.APPROVED,
            reviewerId,
            reviewedAt: new Date(),
          },
        });
      } else {
        await tx.applicationSubmission.create({
          data: {
            applicationId: appId,
            submittedBy: app.developer.userId,
            payloadSnapshot: { action: 'approved_directly' },
            status: SubmissionStatus.APPROVED,
            reviewerId,
            reviewedAt: new Date(),
          },
        });
      }

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'application.approved',
          entityType: 'application',
          entityId: appId,
        },
      });

      return updatedApp;
    });

    await this.notifications.sendToUser(app.developer.userId, {
      type: NotificationType.APP_APPROVED,
      titleAr: `تمت الموافقة على تطبيق ${app.nameAr}`,
      titleEn: `Application Approved: ${app.nameEn}`,
      bodyAr: 'تم اعتماد تطبيقك ونشره بنجاح في متجر PWA Store.',
      bodyEn: 'Your application has been approved and published on PWA Store.',
      actionUrl: `/apps/${app.slug}`,
    });

    this.cache?.invalidateStorefront();
    return updated;
  }

  async rejectSubmission(reviewerId: string, appId: string, reason: string) {
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
      include: { developer: { select: { userId: true } } },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }
    if (app.developer.userId === reviewerId) {
      throw new ForbiddenException('Moderators cannot review their own applications');
    }
    if (app.status !== ApplicationStatus.PENDING_REVIEW) {
      throw new BadRequestException('Only pending applications can be rejected');
    }

    const cleanReason = reason.replace(/<[^>]*>?/gm, '').trim();

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedApp = await tx.application.update({
        where: { id: appId },
        data: {
          status: ApplicationStatus.REJECTED,
          isPublished: false,
          rejectionReason: cleanReason,
        },
      });

      const latestPending = await tx.applicationSubmission.findFirst({
        where: { applicationId: appId, status: SubmissionStatus.PENDING },
        orderBy: { createdAt: 'desc' },
      });

      if (latestPending) {
        await tx.applicationSubmission.update({
          where: { id: latestPending.id },
          data: {
            status: SubmissionStatus.REJECTED,
            reviewerId,
            decisionNote: cleanReason,
            reviewedAt: new Date(),
          },
        });
      }

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'application.rejected',
          entityType: 'application',
          entityId: appId,
          metadata: { reason: cleanReason },
        },
      });

      return updatedApp;
    });

    await this.notifications.sendToUser(app.developer.userId, {
      type: NotificationType.APP_REJECTED,
      titleAr: `تم رفض تطبيق ${app.nameAr}`,
      titleEn: `Application Rejected: ${app.nameEn}`,
      bodyAr: `سبب الرفض: ${cleanReason}`,
      bodyEn: `Reason: ${cleanReason}`,
      actionUrl: '/developer',
    });

    return updated;
  }

  async requestChangesSubmission(reviewerId: string, appId: string, note: string) {
    const app = await this.prisma.application.findFirst({
      where: { id: appId, deletedAt: null },
      include: { developer: { select: { userId: true } } },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }
    if (app.developer.userId === reviewerId) {
      throw new ForbiddenException('Moderators cannot review their own applications');
    }
    if (app.status !== ApplicationStatus.PENDING_REVIEW) {
      throw new BadRequestException('Only pending applications can receive change requests');
    }

    const cleanNote = note.replace(/<[^>]*>?/gm, '').trim();

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedApp = await tx.application.update({
        where: { id: appId },
        data: {
          status: ApplicationStatus.CHANGES_REQUESTED,
          isPublished: false,
          rejectionReason: cleanNote,
        },
      });

      const latestPending = await tx.applicationSubmission.findFirst({
        where: { applicationId: appId, status: SubmissionStatus.PENDING },
        orderBy: { createdAt: 'desc' },
      });

      if (latestPending) {
        await tx.applicationSubmission.update({
          where: { id: latestPending.id },
          data: {
            status: SubmissionStatus.CHANGES_REQUESTED,
            reviewerId,
            decisionNote: cleanNote,
            reviewedAt: new Date(),
          },
        });
      }

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'application.changes_requested',
          entityType: 'application',
          entityId: appId,
          metadata: { note: cleanNote },
        },
      });

      return updatedApp;
    });

    await this.notifications.sendToUser(app.developer.userId, {
      type: NotificationType.APP_CHANGES_REQUESTED,
      titleAr: `مطلوب تعديلات على تطبيق ${app.nameAr}`,
      titleEn: `Changes Requested: ${app.nameEn}`,
      bodyAr: `ملاحظات المراجعة: ${cleanNote}`,
      bodyEn: `Review notes: ${cleanNote}`,
      actionUrl: '/developer',
    });

    return updated;
  }

  // ==========================================================================
  // Application Update Submissions Review
  // ==========================================================================

  async listUpdateSubmissions(status?: SubmissionStatus) {
    return this.prisma.updateSubmission.findMany({
      where: { status: status ?? SubmissionStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      include: {
        application: {
          select: { id: true, nameAr: true, nameEn: true, slug: true, currentVersion: true, iconUrl: true },
        },
        author: {
          select: { id: true, username: true, email: true },
        },
      },
    });
  }

  async approveUpdate(reviewerId: string, updateId: string) {
    const update = await this.prisma.updateSubmission.findUnique({
      where: { id: updateId },
      include: {
        application: {
          select: {
            id: true,
            nameAr: true,
            nameEn: true,
            slug: true,
            manifestUrl: true,
            developer: { select: { userId: true } },
          },
        },
      },
    });

    if (!update) {
      throw new NotFoundException('Update submission not found');
    }
    if (update.application.developer.userId === reviewerId) {
      throw new ForbiddenException('Moderators cannot approve updates for their own applications');
    }
    if (update.status !== SubmissionStatus.PENDING) {
      throw new BadRequestException('Update submission is not pending');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.applicationVersion.updateMany({
        where: { applicationId: update.applicationId, isCurrent: true },
        data: { isCurrent: false },
      });

      await tx.applicationVersion.create({
        data: {
          applicationId: update.applicationId,
          versionNumber: update.versionNumber,
          appUrl: update.appUrl,
          manifestUrl: update.manifestUrl || update.application.manifestUrl,
          releaseNotesAr: update.changelogAr,
          releaseNotesEn: update.changelogEn,
          fixesImprovements: update.fixesImprovements,
          releaseDate: update.releaseDate,
          isCurrent: true,
        },
      });

      await tx.application.update({
        where: { id: update.applicationId },
        data: {
          currentVersion: update.versionNumber,
          appUrl: update.appUrl,
          manifestUrl: update.manifestUrl || update.application.manifestUrl,
          lastUpdatedAt: update.releaseDate,
        },
      });

      const approvedUpdate = await tx.updateSubmission.update({
        where: { id: updateId },
        data: {
          status: SubmissionStatus.APPROVED,
          reviewerId,
          reviewedAt: new Date(),
        },
      });

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'update_submission.approved',
          entityType: 'update_submission',
          entityId: updateId,
          metadata: { applicationId: update.applicationId, versionNumber: update.versionNumber },
        },
      });

      return approvedUpdate;
    });

    // Notify developer
    await this.notifications.sendToUser(update.application.developer.userId, {
      type: NotificationType.UPDATE_APPROVED,
      titleAr: `تم اعتماد تحديث ${update.application.nameAr} (v${update.versionNumber})`,
      titleEn: `Update Approved: ${update.application.nameEn} (v${update.versionNumber})`,
      bodyAr: 'أصبح الإصدار الجديد متاحاً الآن للمستخدمين في المتجر.',
      bodyEn: 'Your new version is now live on PWA Store.',
      actionUrl: `/apps/${update.application.slug}`,
    });

    // Notify all users who added this app to favorites
    const favUsers = await this.prisma.favorite.findMany({
      where: { applicationId: update.applicationId },
      select: { userId: true },
    });

    const watcherIds = favUsers
      .map((f) => f.userId)
      .filter((uid) => uid !== update.application.developer.userId);

    if (watcherIds.length > 0) {
      await this.notifications.sendToUsers(watcherIds, {
        type: NotificationType.FAVORITE_APP_UPDATED,
        titleAr: `تحديث جديد لتطبيق ${update.application.nameAr}`,
        titleEn: `New Update for ${update.application.nameEn}`,
        bodyAr: `تم إطلاق الإصدار v${update.versionNumber}: ${update.changelogAr}`,
        bodyEn: `Version v${update.versionNumber} released: ${update.changelogEn || update.changelogAr}`,
        actionUrl: `/apps/${update.application.slug}`,
      });
    }

    this.cache?.invalidateStorefront();
    return result;
  }

  async rejectUpdate(reviewerId: string, updateId: string, reason: string) {
    const update = await this.prisma.updateSubmission.findUnique({
      where: { id: updateId },
      include: {
        application: {
          select: {
            id: true,
            nameAr: true,
            nameEn: true,
            developer: { select: { userId: true } },
          },
        },
      },
    });

    if (!update) {
      throw new NotFoundException('Update submission not found');
    }
    if (update.application.developer.userId === reviewerId) {
      throw new ForbiddenException('Moderators cannot review updates for their own applications');
    }
    if (update.status !== SubmissionStatus.PENDING) {
      throw new BadRequestException('Update submission is not pending');
    }

    const cleanReason = reason.replace(/<[^>]*>?/gm, '').trim();

    const rejected = await this.prisma.$transaction(async (tx) => {
      const res = await tx.updateSubmission.update({
        where: { id: updateId },
        data: {
          status: SubmissionStatus.REJECTED,
          reviewerId,
          decisionNote: cleanReason,
          reviewedAt: new Date(),
        },
      });

      await tx.adminActivityLog.create({
        data: {
          actorId: reviewerId,
          action: 'update_submission.rejected',
          entityType: 'update_submission',
          entityId: updateId,
          metadata: { applicationId: update.applicationId, reason: cleanReason },
        },
      });

      return res;
    });

    await this.notifications.sendToUser(update.application.developer.userId, {
      type: NotificationType.UPDATE_REJECTED,
      titleAr: `تم رفض تحديث ${update.application.nameAr} (v${update.versionNumber})`,
      titleEn: `Update Rejected: ${update.application.nameEn} (v${update.versionNumber})`,
      bodyAr: `سبب الرفض: ${cleanReason}`,
      bodyEn: `Reason: ${cleanReason}`,
      actionUrl: '/developer',
    });

    return rejected;
  }
}
