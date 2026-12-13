import { BadRequestException } from '@nestjs/common';
import { BannerPlacement, DeveloperRequestStatus, NotificationType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  const createService = () => {
    const tx = {
      developerRequest: { update: jest.fn().mockResolvedValue({ id: 'req-1', status: 'APPROVED' }) },
      developerProfile: { upsert: jest.fn().mockResolvedValue({ id: 'dev-1', isVerified: true }) },
      userRole: { upsert: jest.fn().mockResolvedValue({}) },
      adminActivityLog: { create: jest.fn().mockResolvedValue({}) },
      review: {
        update: jest.fn().mockResolvedValue({ id: 'rev-1' }),
        aggregate: jest.fn().mockResolvedValue({ _avg: { rating: 4.5 }, _count: { id: 2 } }),
      },
      application: { update: jest.fn().mockResolvedValue({}) },
      appSetting: { upsert: jest.fn().mockResolvedValue({}) },
    };

    const prisma = {
      developerRequest: { findUnique: jest.fn() },
      role: { findUnique: jest.fn() },
      category: { findUnique: jest.fn() },
      review: { findFirst: jest.fn() },
      user: { findMany: jest.fn() },
      adminActivityLog: { create: jest.fn().mockResolvedValue({}) },
      appSetting: { findMany: jest.fn().mockResolvedValue([{ key: 'ads.enabled', value: false }]) },
      $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    } as unknown as PrismaService;

    const notifications = {
      isFcmActive: jest.fn().mockReturnValue(false),
      sendToUser: jest.fn().mockResolvedValue(undefined),
      sendToUsers: jest.fn().mockResolvedValue(undefined),
    } as unknown as NotificationsService;

    return { service: new AdminService(prisma, notifications), prisma, notifications, tx };
  };

  it('approving a developer request creates developer profile, assigns role, and notifies user', async () => {
    const { service, prisma, notifications, tx } = createService();
    (prisma.developerRequest.findUnique as jest.Mock).mockResolvedValue({
      id: 'req-1',
      userId: 'user-1',
      displayName: 'Studio A',
      studioName: 'Studio A',
      contactEmail: 'dev@example.com',
      websiteUrl: 'https://studio.example.com',
      socialLinks: null,
      bio: 'Building clean PWAs',
      status: DeveloperRequestStatus.PENDING,
    });
    (prisma.role.findUnique as jest.Mock).mockResolvedValue({ id: 'role-dev', key: 'developer' });

    const res = await service.approveDeveloperRequest('admin-1', 'req-1');
    expect(res.profile.id).toBe('dev-1');
    expect(tx.userRole.upsert).toHaveBeenCalledTimes(1);
    expect(tx.adminActivityLog.create).toHaveBeenCalledTimes(1);
    expect(notifications.sendToUser).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ type: NotificationType.DEVELOPER_REQUEST_APPROVED }),
    );
  });

  it('blocks deleting a category that still has child categories', async () => {
    const { service, prisma } = createService();
    (prisma.category.findUnique as jest.Mock).mockResolvedValue({
      id: 'cat-1',
      slug: 'games',
      _count: { children: 2, applicationCategories: 1 },
    });

    await expect(service.deleteCategory('admin-1', 'cat-1')).rejects.toThrow(BadRequestException);
  });

  it('soft-deleting a review recalculates app review statistics and logs audit event', async () => {
    const { service, prisma, tx } = createService();
    (prisma.review.findFirst as jest.Mock).mockResolvedValue({
      id: 'rev-1',
      applicationId: 'app-1',
      deletedAt: null,
    });

    const result = await service.deleteReview('mod-1', 'rev-1');
    expect(result).toEqual({ deleted: true, id: 'rev-1' });
    expect(tx.application.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'app-1' },
        data: { ratingAverage: 4.5, reviewsCount: 2 },
      }),
    );
    expect(tx.adminActivityLog.create).toHaveBeenCalledTimes(1);
  });

  it('keeps ads disabled in Phase 1 even if ads.enabled=true is passed in settings update', async () => {
    const { service, tx } = createService();

    await service.updateSettings('admin-1', { 'ads.enabled': true, 'store.name': 'PWA Store' });
    expect(tx.appSetting.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: 'ads.enabled' },
        update: expect.objectContaining({ value: false }),
      }),
    );
  });

  it('blocks creating an active AD_SLOT_RESERVED banner in Phase 1', async () => {
    const { service } = createService();
    await expect(
      service.createBanner('admin-1', {
        titleAr: 'إعلان',
        placement: BannerPlacement.AD_SLOT_RESERVED,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('broadcasts notifications to target role users even when FCM is inactive', async () => {
    const { service, prisma, notifications } = createService();
    (prisma.user.findMany as jest.Mock).mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);

    const res = await service.broadcastNotification('admin-1', {
      targetType: 'ROLE',
      targetRoleKey: 'developer',
      titleAr: 'تنبيه هام',
      bodyAr: 'تحديث إرشادات المراجعة',
    });

    expect(res).toEqual({ sentCount: 2, fcmActive: false });
    expect(notifications.sendToUsers).toHaveBeenCalledWith(
      ['u1', 'u2'],
      expect.objectContaining({ type: NotificationType.ADMIN_BROADCAST }),
    );
  });
});
