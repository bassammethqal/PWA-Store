import { ApplicationStatus, SubmissionStatus } from '@prisma/client';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/auth.decorators';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModerationService } from './moderation.service';

export class ModerationDecisionDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1500)
  reason!: string;
}

@ApiTags('Moderation')
@ApiBearerAuth()
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @RequirePermissions('apps.review')
  @Get('submissions')
  listSubmissions(@Query('status') status?: ApplicationStatus) {
    return this.moderationService.listPendingSubmissions(status);
  }

  @RequirePermissions('apps.review')
  @Post('submissions/:appId/approve')
  approveSubmission(@CurrentUser('id') reviewerId: string, @Param('appId') appId: string) {
    return this.moderationService.approveSubmission(reviewerId, appId);
  }

  @RequirePermissions('apps.review')
  @Post('submissions/:appId/reject')
  rejectSubmission(
    @CurrentUser('id') reviewerId: string,
    @Param('appId') appId: string,
    @Body() dto: ModerationDecisionDto,
  ) {
    return this.moderationService.rejectSubmission(reviewerId, appId, dto.reason);
  }

  @RequirePermissions('apps.review')
  @Post('submissions/:appId/request-changes')
  requestChanges(
    @CurrentUser('id') reviewerId: string,
    @Param('appId') appId: string,
    @Body() dto: ModerationDecisionDto,
  ) {
    return this.moderationService.requestChangesSubmission(reviewerId, appId, dto.reason);
  }

  @RequirePermissions('updates.review')
  @Get('updates')
  listUpdates(@Query('status') status?: SubmissionStatus) {
    return this.moderationService.listUpdateSubmissions(status);
  }

  @RequirePermissions('updates.review')
  @Post('updates/:updateId/approve')
  approveUpdate(@CurrentUser('id') reviewerId: string, @Param('updateId') updateId: string) {
    return this.moderationService.approveUpdate(reviewerId, updateId);
  }

  @RequirePermissions('updates.review')
  @Post('updates/:updateId/reject')
  rejectUpdate(
    @CurrentUser('id') reviewerId: string,
    @Param('updateId') updateId: string,
    @Body() dto: ModerationDecisionDto,
  ) {
    return this.moderationService.rejectUpdate(reviewerId, updateId, dto.reason);
  }
}
