import { Module } from '@nestjs/common';
import { ManifestValidatorService } from '../developers/manifest-validator.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [NotificationsModule],
  controllers: [AdminController],
  providers: [AdminService, ManifestValidatorService],
})
export class AdminModule {}
