import { ConfigService } from '@nestjs/config';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  it('delivers in-app notifications even when Firebase credentials are not configured', async () => {
    const prisma = {
      notification: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    } as unknown as PrismaService;

    const config = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;

    const service = new NotificationsService(prisma, config);
    expect(service.isFcmActive()).toBe(false);

    await service.sendToUsers(['u1', 'u2'], {
      type: NotificationType.FAVORITE_APP_UPDATED,
      titleAr: 'تحديث جديد',
      bodyAr: 'تم نشر إصدار جديد',
      actionUrl: '/apps/test',
    });

    expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
  });
});
