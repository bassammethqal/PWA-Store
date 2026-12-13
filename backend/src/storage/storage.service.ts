import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as crypto from 'node:crypto';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);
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
  private bucketReadyPromise: Promise<void> | null = null;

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

  private detectImageMime(buffer: Buffer, declaredMime?: string): string | null {
    if (!buffer || buffer.length < 4) return null;

    if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return 'image/png';
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'image/webp';
    }
    if (buffer.length >= 6 && (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a')) {
      return 'image/gif';
    }
    if (buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x01 && buffer[3] === 0x00) {
      return 'image/x-icon';
    }

    if (declaredMime && ALLOWED_IMAGE_MIMES.has(declaredMime)) {
      return null;
    }
    return null;
  }

  private async ensurePublicBucket(): Promise<void> {
    if (!this.client) return;
    if (this.bucketReadyPromise) return this.bucketReadyPromise;

    this.bucketReadyPromise = (async () => {
      try {
        const { data: bucket, error } = await this.client!.storage.getBucket(this.bucket);
        if (error || !bucket) {
          const { error: createErr } = await this.client!.storage.createBucket(this.bucket, {
            public: true,
            fileSizeLimit: MAX_SCREENSHOT_BYTES,
            allowedMimeTypes: Array.from(ALLOWED_IMAGE_MIMES),
          });
          if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
            throw new Error(createErr.message);
          }
          this.logger.log(`Created public Supabase Storage bucket "${this.bucket}".`);
          return;
        }

        if (!bucket.public) {
          const { error: updateErr } = await this.client!.storage.updateBucket(this.bucket, {
            public: true,
            fileSizeLimit: MAX_SCREENSHOT_BYTES,
          });
          if (updateErr) {
            throw new Error(updateErr.message);
          }
          this.logger.log(`Updated Supabase Storage bucket "${this.bucket}" to public.`);
        }
      } catch (err) {
        this.bucketReadyPromise = null;
        throw err;
      }
    })();

    return this.bucketReadyPromise;
  }

  async uploadImage(
    file: UploadedImageFile,
    folder: 'icons' | 'screenshots' | 'banners' | 'avatars',
    userId: string,
  ): Promise<{ url: string; path: string; mimeType: string; size: number }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const declaredMime = (file.mimetype || '').toLowerCase();
    const isGenericMime = !declaredMime || declaredMime === 'application/octet-stream';
    if (!isGenericMime && !ALLOWED_IMAGE_MIMES.has(declaredMime)) {
      throw new BadRequestException('Only PNG, JPEG, WebP, GIF, and ICO images are allowed');
    }

    const maxBytes = folder === 'icons' || folder === 'avatars' ? MAX_ICON_BYTES : MAX_SCREENSHOT_BYTES;
    if (file.size > maxBytes) {
      throw new BadRequestException(`File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))}MB)`);
    }

    const detectedMime = this.detectImageMime(file.buffer, declaredMime);
    if (!detectedMime) {
      throw new BadRequestException('File contents do not match a supported image format');
    }
    if (!isGenericMime && declaredMime !== detectedMime) {
      const bothIco =
        (declaredMime === 'image/x-icon' || declaredMime === 'image/vnd.microsoft.icon') &&
        detectedMime === 'image/x-icon';
      if (!bothIco) {
        throw new BadRequestException('File contents do not match declared image format');
      }
    }

    if (!this.client) {
      throw new InternalServerErrorException('Supabase Storage is not configured on the server');
    }

    try {
      await this.ensurePublicBucket();
    } catch (err) {
      this.logger.error(`Supabase bucket check failed: ${err instanceof Error ? err.message : String(err)}`);
      throw new InternalServerErrorException('Storage bucket initialization failed');
    }

    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/x-icon': 'ico',
    };
    const ext = extMap[detectedMime] || 'png';
    const objectPath = `${folder}/${userId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

    const { error } = await this.client.storage.from(this.bucket).upload(objectPath, file.buffer, {
      contentType: detectedMime,
      upsert: false,
      cacheControl: '31536000',
    });

    if (error) {
      this.logger.error(`Supabase upload failed: ${error.message}`);
      throw new InternalServerErrorException(`Failed to upload image to storage: ${error.message}`);
    }

    const { data } = this.client.storage.from(this.bucket).getPublicUrl(objectPath);
    return { url: data.publicUrl, path: objectPath, mimeType: detectedMime, size: file.size };
  }
}
