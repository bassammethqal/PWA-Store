import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ApplicationStatus, DeveloperRequestStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { DevelopersService } from './developers.service';

describe('DevelopersService', () => {
  const createService = () => {
    const prisma = {
      developerProfile: { findUnique: jest.fn() },
      developerRequest: { findFirst: jest.fn(), create: jest.fn() },
      application: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
      },
      category: { findMany: jest.fn() },
      updateSubmission: { findFirst: jest.fn(), create: jest.fn() },
      applicationVersion: { findUnique: jest.fn() },
    } as unknown as PrismaService;

    const notifications = {
      sendToUser: jest.fn().mockResolvedValue(undefined),
    } as unknown as NotificationsService;

    return { service: new DevelopersService(prisma, notifications), prisma };
  };

  it('prevents duplicate pending developer requests', async () => {
    const { service, prisma } = createService();
    (prisma.developerProfile.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.developerRequest.findFirst as jest.Mock).mockResolvedValue({ id: 'req-1', status: DeveloperRequestStatus.PENDING });

    await expect(
      service.submitDeveloperRequest('user-1', {
        displayName: 'Dev',
        contactEmail: 'dev@example.com',
        bio: 'Experienced PWA builder with 5 years.',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents developer from editing another developer application', async () => {
    const { service, prisma } = createService();
    (prisma.developerProfile.findUnique as jest.Mock).mockResolvedValue({ id: 'dev-A', isSuspended: false });
    (prisma.application.findFirst as jest.Mock).mockResolvedValue({ id: 'app-1', developerId: 'dev-B', status: ApplicationStatus.REJECTED });

    await expect(service.updateOwnApp('user-A', 'app-1', { nameAr: 'تعديل غير مصرح' })).rejects.toThrow(ForbiddenException);
  });

  it('submits new applications as PENDING_REVIEW and never published directly', async () => {
    const { service, prisma } = createService();
    (prisma.developerProfile.findUnique as jest.Mock).mockResolvedValue({ id: 'dev-1', isSuspended: false });
    (prisma.category.findMany as jest.Mock).mockResolvedValue([{ id: 'cat-1' }]);
    (prisma.application.count as jest.Mock).mockResolvedValue(0);
    (prisma.application.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.application.create as jest.Mock).mockImplementation(async ({ data }) => ({
      ...data,
      id: 'app-new',
      ratingAverage: 0,
      categories: [],
      images: [],
      versions: [],
    }));

    const created = await service.createApp('user-1', {
      nameAr: 'تطبيقي',
      nameEn: 'My App',
      publisherName: 'My Studio',
      categoryIds: ['cat-1'],
      shortDescriptionAr: 'وصف قصير للتطبيق الجديد الرائع',
      appUrl: 'https://myapp.example.com/',
      manifestUrl: 'https://myapp.example.com/manifest.json',
      version: '1.0.0',
    });

    expect(created.status).toBe(ApplicationStatus.PENDING_REVIEW);
    expect(created.isPublished).toBe(false);
  });
});
