import { DevicePlatform, InstallationEventType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../common/decorators/auth.decorators';
import { AnalyticsService } from './analytics.service';

export class LogPageViewDto {
  @IsOptional()
  @IsUUID()
  applicationId?: string;

  @IsString()
  @MaxLength(300)
  path!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  referrer?: string;
}

export class LogInstallEventDto {
  @IsUUID()
  applicationId!: string;

  @IsEnum(InstallationEventType)
  eventType!: InstallationEventType;

  @IsOptional()
  @IsEnum(DevicePlatform)
  platform?: DevicePlatform;
}

@ApiTags('Analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Public()
  @Post('page-view')
  logPageView(@Body() dto: LogPageViewDto, @Req() req: Request) {
    return this.analyticsService.logPageView({
      ...dto,
      ip: req.ip,
    });
  }

  @Public()
  @Post('install-event')
  logInstallEvent(@Body() dto: LogInstallEventDto, @Req() req: Request) {
    return this.analyticsService.logInstallEvent({
      ...dto,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
