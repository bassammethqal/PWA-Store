import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DeveloperRequestStatus } from '@prisma/client';
import { RequirePermissions, RequireVerifiedEmail } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DevelopersService } from './developers.service';
import {
  CreateApplicationDto,
  CreateDeveloperRequestDto,
  RejectReasonDto,
  ReplyReviewDto,
  SubmitUpdateDto,
  UpdateApplicationDto,
  ValidateManifestDto,
} from './dto/developer.dtos';
import { ManifestValidatorService } from './manifest-validator.service';

@ApiTags('Developers')
@ApiBearerAuth()
@Controller()
export class DevelopersController {
  constructor(
    private readonly developersService: DevelopersService,
    private readonly manifestValidator: ManifestValidatorService,
  ) {}

  // --- Onboarding Requests ---

  @Get('developers/request/me')
  getMyRequest(@CurrentUser('id') userId: string) {
    return this.developersService.getMyDeveloperStatus(userId);
  }

  @RequireVerifiedEmail()
  @Post('developers/request')
  submitRequest(@CurrentUser('id') userId: string, @Body() dto: CreateDeveloperRequestDto) {
    return this.developersService.submitDeveloperRequest(userId, dto);
  }

  @RequirePermissions('developers.review')
  @Get('developers/requests')
  listRequests(@Query('status') status?: DeveloperRequestStatus) {
    return this.developersService.listDeveloperRequests(status);
  }

  @RequirePermissions('developers.review')
  @Post('developers/requests/:id/approve')
  approveRequest(@CurrentUser('id') reviewerId: string, @Param('id') id: string) {
    return this.developersService.approveDeveloperRequest(reviewerId, id);
  }

  @RequirePermissions('developers.review')
  @Post('developers/requests/:id/reject')
  rejectRequest(
    @CurrentUser('id') reviewerId: string,
    @Param('id') id: string,
    @Body() dto: RejectReasonDto,
  ) {
    return this.developersService.rejectDeveloperRequest(reviewerId, id, dto.reason);
  }

  // --- Developer Portal ---

  @RequirePermissions('developer.dashboard')
  @Get('developer/dashboard')
  getDashboard(@CurrentUser('id') userId: string) {
    return this.developersService.getDashboard(userId);
  }

  @RequirePermissions('developer.dashboard')
  @Get('developer/apps')
  listOwnApps(@CurrentUser('id') userId: string) {
    return this.developersService.listOwnApps(userId);
  }

  @RequirePermissions('apps.submit')
  @Post('developer/validate-manifest')
  validateManifest(@Body() dto: ValidateManifestDto) {
    return this.manifestValidator.inspectManifest(dto.manifestUrl);
  }

  @RequirePermissions('apps.submit')
  @Post('developer/apps')
  createApp(@CurrentUser('id') userId: string, @Body() dto: CreateApplicationDto) {
    return this.developersService.createApp(userId, dto);
  }

  @RequirePermissions('apps.update_own')
  @Patch('developer/apps/:id')
  updateApp(
    @CurrentUser('id') userId: string,
    @Param('id') appId: string,
    @Body() dto: UpdateApplicationDto,
  ) {
    return this.developersService.updateOwnApp(userId, appId, dto);
  }

  @RequirePermissions('apps.submit')
  @Post('developer/apps/:id/resubmit')
  resubmitApp(@CurrentUser('id') userId: string, @Param('id') appId: string) {
    return this.developersService.resubmitOwnApp(userId, appId);
  }

  @RequirePermissions('apps.submit_update')
  @Post('developer/apps/:id/updates')
  submitUpdate(
    @CurrentUser('id') userId: string,
    @Param('id') appId: string,
    @Body() dto: SubmitUpdateDto,
  ) {
    return this.developersService.submitAppUpdate(userId, appId, dto);
  }

  @RequirePermissions('developer.dashboard')
  @Post('developer/apps/:id/reviews/:reviewId/reply')
  replyReview(
    @CurrentUser('id') userId: string,
    @Param('id') appId: string,
    @Param('reviewId') reviewId: string,
    @Body() dto: ReplyReviewDto,
  ) {
    return this.developersService.replyToReview(userId, appId, reviewId, dto.reply);
  }
}
