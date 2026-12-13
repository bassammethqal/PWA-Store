import { Module } from '@nestjs/common';
import { DevelopersController } from './developers.controller';
import { DevelopersService } from './developers.service';
import { ManifestValidatorService } from './manifest-validator.service';

@Module({
  controllers: [DevelopersController],
  providers: [DevelopersService, ManifestValidatorService],
  exports: [DevelopersService, ManifestValidatorService],
})
export class DevelopersModule {}
