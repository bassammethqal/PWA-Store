import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma, ReportTargetType } from '@prisma/client';
import { MemoryCacheService } from '../common/cache/memory-cache.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: MemoryCacheService,
  ) {}

  private async recalculateStats(tx: Prisma.TransactionClient, applicationId: string) {
    const agg = await tx.review.aggregate({
      where: { applicationId, isHidden: false, deletedAt: null },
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

  async create(userId: string, slug: string, dto: { rating: number; comment?: string }) {
    const app = await this.prisma.application.findFirst({
      where: { slug, status: 'APPROVED', isPublished: true, deletedAt: null },
      include: { developer: { select: { userId: true } } },
    });

    if (!app) {
      throw new NotFoundException('Application not found');
    }

    if (app.developer.userId === userId) {
      throw new BadRequestException('Developers cannot review their own applications');
    }

    const existing = await this.prisma.review.findUnique({
      where: { applicationId_userId: { applicationId: app.id, userId } },
    });

    if (existing && !existing.deletedAt) {
      throw new ConflictException('You have already reviewed this application');
    }

    const cleanComment = dto.comment?.replace(/<[^>]*>?/gm, '').trim() || null;

    return this.prisma.$transaction(async (tx) => {
      const review = existing
        ? await tx.review.update({
            where: { id: existing.id },
            data: {
              rating: dto.rating,
              comment: cleanComment,
              deletedAt: null,
              isHidden: false,
            },
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  profile: { select: { firstName: true, lastName: true, avatarUrl: true } },
                },
              },
            },
          })
        : await tx.review.create({
            data: {
              applicationId: app.id,
              userId,
              rating: dto.rating,
              comment: cleanComment,
            },
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  profile: { select: { firstName: true, lastName: true, avatarUrl: true } },
                },
              },
            },
          });

      await this.recalculateStats(tx, app.id);
      return review;
    }).then((review) => {
      this.cache?.invalidateStorefront();
      return review;
    });
  }

  async update(userId: string, reviewId: string, dto: { rating?: number; comment?: string }) {
    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId) {
      throw new ForbiddenException('You can only edit your own review');
    }

    const cleanComment =
      dto.comment !== undefined ? dto.comment.replace(/<[^>]*>?/gm, '').trim() || null : review.comment;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: reviewId },
        data: {
          rating: dto.rating ?? review.rating,
          comment: cleanComment,
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              profile: { select: { firstName: true, lastName: true, avatarUrl: true } },
            },
          },
        },
      });

      await this.recalculateStats(tx, review.applicationId);
      return updated;
    }).then((updated) => {
      this.cache?.invalidateStorefront();
      return updated;
    });
  }

  async remove(userId: string, reviewId: string) {
    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId) {
      throw new ForbiddenException('You can only delete your own review');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.review.update({
        where: { id: reviewId },
        data: { deletedAt: new Date() },
      });
      await this.recalculateStats(tx, review.applicationId);
    });

    this.cache?.invalidateStorefront();
    return { deleted: true };
  }

  async report(userId: string, reviewId: string, dto: { reason: string; details?: string }) {
    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
    });
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const report = await this.prisma.report.create({
      data: {
        reporterId: userId,
        targetType: ReportTargetType.REVIEW,
        reviewId,
        applicationId: review.applicationId,
        reason: dto.reason.replace(/<[^>]*>?/gm, '').trim(),
        details: dto.details?.replace(/<[^>]*>?/gm, '').trim() || null,
      },
    });

    return { id: report.id, status: report.status };
  }
}
