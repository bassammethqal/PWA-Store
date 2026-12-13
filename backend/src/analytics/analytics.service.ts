import { Injectable } from '@nestjs/common';
import { DevicePlatform, InstallationEventType } from '@prisma/client';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private hashIp(ip?: string): string | null {
    if (!ip) return null;
    return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 32);
  }

  async logPageView(params: {
    applicationId?: string;
    userId?: string | null;
    path: string;
    locale?: string;
    referrer?: string;
    ip?: string;
  }) {
    await this.prisma.$transaction(async (tx) => {
      await tx.pageView.create({
        data: {
          applicationId: params.applicationId ?? null,
          userId: params.userId ?? null,
          path: params.path.slice(0, 300),
          locale: params.locale === 'en' ? 'en' : 'ar',
          referrer: params.referrer?.slice(0, 500) ?? null,
          ipHash: this.hashIp(params.ip),
        },
      });

      if (params.applicationId) {
        await tx.application.updateMany({
          where: { id: params.applicationId, deletedAt: null },
          data: { viewsCount: { increment: 1 } },
        });
      }
    });

    return { recorded: true };
  }

  async logInstallEvent(params: {
    applicationId: string;
    eventType: InstallationEventType;
    platform?: DevicePlatform;
    userId?: string | null;
    ip?: string;
    userAgent?: string;
  }) {
    await this.prisma.$transaction(async (tx) => {
      await tx.installationEvent.create({
        data: {
          applicationId: params.applicationId,
          userId: params.userId ?? null,
          eventType: params.eventType,
          platform: params.platform ?? DevicePlatform.WEB,
          ipHash: this.hashIp(params.ip),
          userAgent: params.userAgent?.slice(0, 500) ?? null,
        },
      });

      if (params.eventType === InstallationEventType.INSTALL_CLICKED) {
        await tx.application.updateMany({
          where: { id: params.applicationId, deletedAt: null },
          data: { installClicksCount: { increment: 1 } },
        });
      } else if (params.eventType === InstallationEventType.INSTALLED_CONFIRMED) {
        await tx.application.updateMany({
          where: { id: params.applicationId, deletedAt: null },
          data: { confirmedInstallsCount: { increment: 1 } },
        });
      }
    });

    return { recorded: true };
  }
}
