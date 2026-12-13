import { ApplicationStatus, DeveloperRequestStatus, ReportStatus } from '@prisma/client';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AdminService } from './admin.service';
import {
  AdminCreateAppDto,
  AdminUpdateAppDto,
  BroadcastNotificationDto,
  CreateBannerDto,
  CreateCategoryDto,
  ReorderCategoriesDto,
  ResolveReportDto,
  SaveNotificationTemplatesDto,
  SetHomepageSectionAppsDto,
  ToggleFeatureDto,
  TogglePublishDto,
  UpdateBannerDto,
  UpdateCategoryDto,
  UpdateDeveloperProfileStatusDto,
  UpdateHomepageSectionDto,
  UpdateReviewVisibilityDto,
  UpdateStoreSettingsDto,
} from './dto/admin.dtos';
import { RejectReasonDto, ValidateManifestDto } from '../developers/dto/developer.dtos';

@ApiTags('Admin Console')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // 1. Dashboard Overview
  @RequirePermissions('admin.dashboard.view')
  @Get('dashboard')
  getDashboard() {
    return this.adminService.getDashboard();
  }

  // 2. Applications Management
  @RequirePermissions('apps.manage')
  @Get('apps')
  listApps(
    @Query('search') search?: string,
    @Query('status') status?: ApplicationStatus,
    @Query('published') published?: string,
    @Query('featured') featured?: string,
    @Query('categoryId') categoryId?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.adminService.listApps({
      search,
      status,
      published,
      featured,
      categoryId,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 20,
    });
  }

  @RequirePermissions('apps.manage')
  @Post('apps/inspect-manifest')
  inspectManifest(@Body() dto: ValidateManifestDto) {
    return this.adminService.inspectManifest(dto.manifestUrl);
  }

  @RequirePermissions('apps.manage')
  @Post('apps')
  createApp(@CurrentUser('id') actorId: string, @Body() dto: AdminCreateAppDto) {
    return this.adminService.createApp(actorId, dto);
  }

  @RequirePermissions('apps.manage')
  @Patch('apps/:id')
  updateApp(@CurrentUser('id') actorId: string, @Param('id') id: string, @Body() dto: AdminUpdateAppDto) {
    return this.adminService.updateApp(actorId, id, dto);
  }

  @RequirePermissions('apps.manage')
  @Patch('apps/:id/publish')
  togglePublish(@CurrentUser('id') actorId: string, @Param('id') id: string, @Body() dto: TogglePublishDto) {
    return this.adminService.toggleAppPublish(actorId, id, dto.isPublished);
  }

  @RequirePermissions('apps.manage')
  @Patch('apps/:id/feature')
  toggleFeature(@CurrentUser('id') actorId: string, @Param('id') id: string, @Body() dto: ToggleFeatureDto) {
    return this.adminService.toggleAppFeature(actorId, id, dto.isFeatured);
  }

  @RequirePermissions('apps.manage')
  @Delete('apps/:id')
  deleteApp(@CurrentUser('id') actorId: string, @Param('id') id: string) {
    return this.adminService.deleteApp(actorId, id);
  }

  @RequirePermissions('apps.manage')
  @Get('apps/:id/versions')
  getAppVersions(@Param('id') id: string) {
    return this.adminService.getAppVersions(id);
  }

  // 3. Developer Requests & Profiles
  @RequirePermissions('developers.review')
  @Get('developers/requests')
  listDeveloperRequests(@Query('status') status?: DeveloperRequestStatus) {
    return this.adminService.listDeveloperRequests(status);
  }

  @RequirePermissions('developers.review')
  @Post('developers/requests/:id/approve')
  approveDeveloperRequest(@CurrentUser('id') actorId: string, @Param('id') id: string) {
    return this.adminService.approveDeveloperRequest(actorId, id);
  }

  @RequirePermissions('developers.review')
  @Post('developers/requests/:id/reject')
  rejectDeveloperRequest(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.adminService.rejectDeveloperRequest(actorId, id, dto.reason);
  }

  @RequirePermissions('developers.manage')
  @Get('developers')
  listDevelopers(@Query('search') search?: string) {
    return this.adminService.listDevelopers(search);
  }

  @RequirePermissions('developers.manage')
  @Patch('developers/:id/status')
  updateDeveloperStatus(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateDeveloperProfileStatusDto,
  ) {
    return this.adminService.updateDeveloperStatus(actorId, id, dto);
  }

  // 4. Categories Management
  @RequirePermissions('categories.manage')
  @Get('categories')
  listCategories() {
    return this.adminService.listCategories();
  }

  @RequirePermissions('categories.manage')
  @Post('categories')
  createCategory(@CurrentUser('id') actorId: string, @Body() dto: CreateCategoryDto) {
    return this.adminService.createCategory(actorId, dto);
  }

  @RequirePermissions('categories.manage')
  @Patch('categories/reorder')
  reorderCategories(@CurrentUser('id') actorId: string, @Body() dto: ReorderCategoriesDto) {
    return this.adminService.reorderCategories(actorId, dto);
  }

  @RequirePermissions('categories.manage')
  @Patch('categories/:id')
  updateCategory(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.adminService.updateCategory(actorId, id, dto);
  }

  @RequirePermissions('categories.manage')
  @Delete('categories/:id')
  deleteCategory(@CurrentUser('id') actorId: string, @Param('id') id: string) {
    return this.adminService.deleteCategory(actorId, id);
  }

  // 5. Reviews & Reports Moderation
  @RequirePermissions('reviews.moderate')
  @Get('reviews')
  listReviews(
    @Query('search') search?: string,
    @Query('isHidden') isHidden?: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ) {
    return this.adminService.listReviews({
      search,
      isHidden,
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 20,
    });
  }

  @RequirePermissions('reviews.moderate')
  @Patch('reviews/:id/visibility')
  setReviewVisibility(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateReviewVisibilityDto,
  ) {
    return this.adminService.setReviewVisibility(actorId, id, dto.isHidden);
  }

  @RequirePermissions('reviews.moderate')
  @Delete('reviews/:id')
  deleteReview(@CurrentUser('id') actorId: string, @Param('id') id: string) {
    return this.adminService.deleteReview(actorId, id);
  }

  @RequirePermissions('reviews.moderate')
  @Get('reports')
  listReports(@Query('status') status?: ReportStatus) {
    return this.adminService.listReports(status);
  }

  @RequirePermissions('reviews.moderate')
  @Patch('reports/:id')
  resolveReport(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: ResolveReportDto,
  ) {
    return this.adminService.resolveReport(actorId, id, dto);
  }

  // 6. Notifications Broadcast & Templates
  @RequirePermissions('notifications.send')
  @Get('notifications/overview')
  getNotificationsOverview() {
    return this.adminService.getNotificationsOverview();
  }

  @RequirePermissions('notifications.send')
  @Post('notifications/broadcast')
  broadcastNotification(@CurrentUser('id') actorId: string, @Body() dto: BroadcastNotificationDto) {
    return this.adminService.broadcastNotification(actorId, dto);
  }

  @RequirePermissions('notifications.send')
  @Put('notifications/templates')
  saveNotificationTemplates(
    @CurrentUser('id') actorId: string,
    @Body() dto: SaveNotificationTemplatesDto,
  ) {
    return this.adminService.saveNotificationTemplates(actorId, dto);
  }

  // 7. Homepage Banners & Sections
  @RequirePermissions('homepage.manage')
  @Get('banners')
  listBanners() {
    return this.adminService.listBanners();
  }

  @RequirePermissions('homepage.manage')
  @Post('banners')
  createBanner(@CurrentUser('id') actorId: string, @Body() dto: CreateBannerDto) {
    return this.adminService.createBanner(actorId, dto);
  }

  @RequirePermissions('homepage.manage')
  @Patch('banners/:id')
  updateBanner(@CurrentUser('id') actorId: string, @Param('id') id: string, @Body() dto: UpdateBannerDto) {
    return this.adminService.updateBanner(actorId, id, dto);
  }

  @RequirePermissions('homepage.manage')
  @Delete('banners/:id')
  deleteBanner(@CurrentUser('id') actorId: string, @Param('id') id: string) {
    return this.adminService.deleteBanner(actorId, id);
  }

  @RequirePermissions('homepage.manage')
  @Get('homepage-sections')
  listHomepageSections() {
    return this.adminService.listHomepageSections();
  }

  @RequirePermissions('homepage.manage')
  @Patch('homepage-sections/:id')
  updateHomepageSection(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: UpdateHomepageSectionDto,
  ) {
    return this.adminService.updateHomepageSection(actorId, id, dto);
  }

  @RequirePermissions('homepage.manage')
  @Put('homepage-sections/:id/apps')
  setHomepageSectionApps(
    @CurrentUser('id') actorId: string,
    @Param('id') id: string,
    @Body() dto: SetHomepageSectionAppsDto,
  ) {
    return this.adminService.setHomepageSectionApps(actorId, id, dto.applicationIds);
  }

  // 8. Versions Overview
  @RequirePermissions('updates.review')
  @Get('versions')
  listVersions(@Query('search') search?: string) {
    return this.adminService.listVersions(search);
  }

  // 9. Analytics & Audit Logs
  @RequirePermissions('analytics.view')
  @Get('analytics')
  getAnalytics(@Query('days') days?: string) {
    return this.adminService.getAnalytics(days ? Number(days) : 14);
  }

  @RequirePermissions('audit_logs.view')
  @Get('audit-logs')
  listAuditLogs(
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
    @Query('entityType') entityType?: string,
  ) {
    return this.adminService.listAuditLogs({
      page: page ? Number(page) : 1,
      perPage: perPage ? Number(perPage) : 25,
      entityType,
    });
  }

  // 10. Store Settings
  @RequirePermissions('settings.manage')
  @Get('settings')
  getSettings() {
    return this.adminService.getSettings();
  }

  @RequirePermissions('settings.manage')
  @Put('settings')
  updateSettings(@CurrentUser('id') actorId: string, @Body() dto: UpdateStoreSettingsDto) {
    return this.adminService.updateSettings(actorId, dto.settings);
  }
}
