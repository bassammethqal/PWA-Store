import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DevicePlatform, NotificationType, Prisma } from '@prisma/client';
import * as admin from 'firebase-admin';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationDispatchInput {
  type: NotificationType;
  titleAr: string;
  titleEn?: string;
  bodyAr: string;
  bodyEn?: string;
  actionUrl?: string;
  data?: Record<string, string | number | boolean>;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private messaging: admin.messaging.Messaging | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKeyRaw = this.config.get<string>('FIREBASE_PRIVATE_KEY');

    if (projectId && clientEmail && privateKeyRaw) {
      try {
        const privateKey = privateKeyRaw.replace(/\\n/g, '\n');
        const app =
          admin.apps.length > 0
            ? admin.app()
            : admin.initializeApp({
                credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
              });
        this.messaging = admin.messaging(app);
        this.logger.log('Firebase Cloud Messaging initialized.');
      } catch (error) {
        this.logger.warn(
          `FCM initialization failed; continuing with in-app notifications only: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    } else {
      this.logger.log('Firebase credentials not configured; in-app notifications active.');
    }
  }

  isFcmActive(): boolean {
    return Boolean(this.messaging);
  }

  async listForUser(userId: string) {
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return { items, unreadCount };
  }

  async markAsRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { read: true };
  }

  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { readAll: true };
  }

  async registerDeviceToken(userId: string, dto: { fcmToken: string; platform?: DevicePlatform; deviceName?: string }) {
    const token = dto.fcmToken.trim();
    const record = await this.prisma.notificationToken.upsert({
      where: { fcmToken: token },
      update: {
        userId,
        platform: dto.platform ?? DevicePlatform.WEB,
        deviceName: dto.deviceName?.slice(0, 120) ?? null,
        isActive: true,
        lastUsedAt: new Date(),
      },
      create: {
        userId,
        fcmToken: token,
        platform: dto.platform ?? DevicePlatform.WEB,
        deviceName: dto.deviceName?.slice(0, 120) ?? null,
        isActive: true,
        lastUsedAt: new Date(),
      },
    });
    return { id: record.id, isActive: record.isActive };
  }

  async unregisterDeviceToken(userId: string, fcmToken: string) {
    await this.prisma.notificationToken.updateMany({
      where: { userId, fcmToken: fcmToken.trim() },
      data: { isActive: false },
    });
    return { unregistered: true };
  }

  async listDeviceTokens(userId: string) {
    return this.prisma.notificationToken.findMany({
      where: { userId, isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, platform: true, deviceName: true, lastUsedAt: true, createdAt: true },
    });
  }

  async sendToUser(userId: string, input: NotificationDispatchInput): Promise<void> {
    await this.sendToUsers([userId], input);
  }

  async sendToUsers(userIds: string[], input: NotificationDispatchInput): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    await this.prisma.notification.createMany({
      data: uniqueIds.map((userId) => ({
        userId,
        type: input.type,
        titleAr: input.titleAr,
        titleEn: input.titleEn ?? null,
        bodyAr: input.bodyAr,
        bodyEn: input.bodyEn ?? null,
        actionUrl: input.actionUrl ?? null,
        data: (input.data ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      })),
    });

    if (!this.messaging) return;

    const tokens = await this.prisma.notificationToken.findMany({
      where: { userId: { in: uniqueIds }, isActive: true },
      select: { id: true, fcmToken: true },
    });

    if (tokens.length === 0) return;

    const stringData: Record<string, string> = {
      type: input.type,
      actionUrl: input.actionUrl || '/',
    };
    if (input.data) {
      for (const [k, v] of Object.entries(input.data)) {
        stringData[k] = String(v);
      }
    }

    // Batch in chunks of 500 per FCM multicast limits
    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      try {
        const res = await this.messaging.sendEachForMulticast({
          tokens: chunk.map((t) => t.fcmToken),
          notification: {
            title: input.titleAr,
            body: input.bodyAr,
          },
          data: stringData,
          webpush: {
            fcmOptions: {
              link: input.actionUrl || '/',
            },
          },
        });

        const invalidTokenIds: string[] = [];
        res.responses.forEach((resp, idx) => {
          const code = resp.error?.code;
          if (
            !resp.success &&
            (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token')
          ) {
            invalidTokenIds.push(chunk[idx].id);
          }
        });

        if (invalidTokenIds.length > 0) {
          await this.prisma.notificationToken.updateMany({
            where: { id: { in: invalidTokenIds } },
            data: { isActive: false },
          });
        }
      } catch (error) {
        this.logger.warn(
          `FCM multicast failed gracefully (in-app notifications delivered): ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }
}
