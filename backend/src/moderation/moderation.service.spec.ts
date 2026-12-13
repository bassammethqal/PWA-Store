import { ForbiddenException } from '@nestjs/common';
import { SubmissionStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ModerationService } from './moderation.service';

describe('ModerationService', () => {
  const createService = () => {
    const tx = {
      applicationVersion: { updateMany: jest.fn(), create: jest.fn() },
      application: { update: jest.fn() },
      updateSubmission: { update: jest.fn().mockResolvedValue({ id: 'upd-1', status: SubmissionStatus.APPROVED }) },
      adminActivityLog: { create: jest.fn() },
    };

    const prisma = {
      application: { findFirst: jest.fn() },
      updateSubmission: { findUnique: jest.fn() },
      favorite: { findMany: jest.fn() },
      $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    } as unknown as PrismaService;

    const notifications = {
      sendToUser: jest.fn().mockResolvedValue(undefined),
      sendToUsers: jest.fn().mockResolvedValue(undefined),
    } as unknown as NotificationsService;

    return { service: new ModerationService(prisma, notifications), prisma, notifications, tx };
  };

  it('prevents moderator from reviewing their own application', async () => {
    const { service, prisma } = createService();
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({
      id: 'app-1',
      status: 'PENDING_REVIEW',
      developer: { userId: 'mod-1' },
    });

    await expect(service.approveSubmission('mod-1', 'app-1')).rejects.toThrow(ForbiddenException);
  });

  it('approving an update publishes the new version and notifies favoriting users', async () => {
    const { service, prisma, notifications, tx } = createService();
    (prisma.updateSubmission.findUnique as jest.Mock).mockResolvedValue({
      id: 'upd-1',
      applicationId: 'app-1',
      versionNumber: '2.0.0',
      appUrl: 'https://app.example.com/',
      manifestUrl: 'https://app.example.com/manifest.json',
      releaseDate: new Date(),
      changelogAr: 'تحديث رئيسي',
      changelogEn: 'Major update',
      fixesImprovements: 'Speed',
      status: SubmissionStatus.PENDING,
      application: {
        id: 'app-1',
        nameAr: 'تطبيق',
        nameEn: 'App',
        slug: 'app',
        manifestUrl: 'https://app.example.com/manifest.json',
        developer: { userId: 'dev-user-1' },
      },
    });
    (prisma.favorite.findMany as jest.Mock).mockResolvedValue([{ userId: 'fav-u1' }, { userId: 'fav-u2' }]);

    await service.approveUpdate('mod-2', 'upd-1');

    expect(tx.applicationVersion.create).toHaveBeenCalled();
    expect(tx.application.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ currentVersion: '2.0.0' }),
      }),
    );
    expect(notifications.sendToUser).toHaveBeenCalledWith('dev-user-1', expect.any(Object));
    expect(notifications.sendToUsers).toHaveBeenCalledWith(['fav-u1', 'fav-u2'], expect.any(Object));
  });
});
