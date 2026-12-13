import { DevicePlatform } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';

export class RegisterDeviceTokenDto {
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  fcmToken!: string;

  @IsOptional()
  @IsEnum(DevicePlatform)
  platform?: DevicePlatform;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceName?: string;
}

export class UnregisterDeviceTokenDto {
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  fcmToken!: string;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.notificationsService.listForUser(userId);
  }

  @Patch(':id/read')
  markRead(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.notificationsService.markAsRead(userId, id);
  }

  @Post('read-all')
  markAllRead(@CurrentUser('id') userId: string) {
    return this.notificationsService.markAllAsRead(userId);
  }

  @Get('tokens')
  listTokens(@CurrentUser('id') userId: string) {
    return this.notificationsService.listDeviceTokens(userId);
  }

  @Post('tokens')
  registerToken(@CurrentUser('id') userId: string, @Body() dto: RegisterDeviceTokenDto) {
    return this.notificationsService.registerDeviceToken(userId, dto);
  }

  @Delete('tokens')
  unregisterToken(@CurrentUser('id') userId: string, @Body() dto: UnregisterDeviceTokenDto) {
    return this.notificationsService.unregisterDeviceToken(userId, dto.fcmToken);
  }
}
