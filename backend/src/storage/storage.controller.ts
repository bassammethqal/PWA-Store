import { BadRequestException, Controller, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { StorageService, type UploadedImageFile } from './storage.service';

@ApiTags('Storage')
@ApiBearerAuth()
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: UploadedImageFile,
    @Query('folder') folder: string,
    @CurrentUser('id') userId: string,
  ) {
    const allowedFolders = ['icons', 'screenshots', 'banners', 'avatars'] as const;
    const safeFolder = allowedFolders.includes(folder as (typeof allowedFolders)[number])
      ? (folder as (typeof allowedFolders)[number])
      : 'screenshots';

    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    return this.storageService.uploadImage(file, safeFolder, userId);
  }
}
