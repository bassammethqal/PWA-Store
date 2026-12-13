import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as crypto from 'node:crypto';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_ICON_BYTES = 2 * 1024 * 1024;
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

export interface UploadedImageFile {
  mimetype: string;
  size: number;
  buffer: Buffer;
  originalname?: string;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: SupabaseClient | null = null;
  private readonly bucket: string;

  constructor(private readonly config: ConfigService) {
    const url = this.config.get<string>('SUPABASE_URL');
    const key = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    this.bucket = this.config.get<string>('SUPABASE_STORAGE_BUCKET') || 'pwa-assets';

    if (url && key) {
      this.client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } else {
      this.logger.warn('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing; Storage uploads disabled.');
    }
  }

  private verifyImageMagicBytes(buffer: Buffer, mime: string): boolean {
    if (buffer.length < 12) return false;
    if (mime === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    if (mime === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mime === 'image/webp') {
      return buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    }
    return false;
  }

  async uploadImage(
    file: UploadedImageFile,
    folder: 'icons' | 'screenshots' | 'banners' | 'avatars',
    userId: string,
  ): Promise<{ url: string; path: string }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      throw new BadRequestException('Only PNG, JPEG, and WebP images are allowed');
    }

    const maxBytes = folder === 'icons' || folder === 'avatars' ? MAX_ICON_BYTES : MAX_SCREENSHOT_BYTES;
    if (file.size > maxBytes) {
      throw new BadRequestException(`File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))}MB)`);
    }

    if (!this.verifyImageMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException('File contents do not match declared image format');
    }

    if (!this.client) {
      throw new InternalServerErrorException('Supabase Storage is not configured on the server');
    }

    const ext = file.mimetype === 'image/png' ? 'png' : file.mimetype === 'image/webp' ? 'webp' : 'jpg';
    const objectPath = `${folder}/${userId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

    const { error } = await this.client.storage.from(this.bucket).upload(objectPath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
      cacheControl: '31536000',
    });

    if (error) {
      this.logger.error(`Supabase upload failed: ${error.message}`);
      throw new InternalServerErrorException('Failed to upload image to storage');
    }

    const { data } = this.client.storage.from(this.bucket).getPublicUrl(objectPath);
    return { url: data.publicUrl, path: objectPath };
  }
}
