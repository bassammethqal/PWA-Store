import { BadRequestException, Injectable } from '@nestjs/common';
import { assertResolvesToPublicIp } from '../common/validators/safe-public-url.validator';

export interface ManifestInspectionResult {
  valid: boolean;
  name?: string;
  shortName?: string;
  description?: string;
  startUrl?: string;
  display?: string;
  iconUrl?: string;
  themeColor?: string;
  warnings: string[];
}

@Injectable()
export class ManifestValidatorService {
  async inspectManifest(manifestUrl: string): Promise<ManifestInspectionResult> {
    try {
      await assertResolvesToPublicIp(manifestUrl);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Manifest URL failed public security checks',
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(manifestUrl, {
        method: 'GET',
        headers: { Accept: 'application/manifest+json, application/json' },
        redirect: 'manual',
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new BadRequestException(`Manifest server responded with HTTP ${response.status}`);
      }

      const contentLength = Number(response.headers.get('content-length') || 0);
      if (contentLength > 512 * 1024) {
        throw new BadRequestException('Manifest file exceeds 512KB limit');
      }

      const rawText = await response.text();
      if (rawText.length > 512 * 1024) {
        throw new BadRequestException('Manifest file exceeds 512KB limit');
      }

      const json = JSON.parse(rawText) as Record<string, unknown>;
      const warnings: string[] = [];

      const name = typeof json.name === 'string' ? json.name.trim() : undefined;
      const shortName = typeof json.short_name === 'string' ? json.short_name.trim() : undefined;
      const description = typeof json.description === 'string' ? json.description.trim() : undefined;
      const display = typeof json.display === 'string' ? json.display.trim() : undefined;
      const themeColor = typeof json.theme_color === 'string' ? json.theme_color.trim() : undefined;

      let startUrl: string | undefined;
      if (typeof json.start_url === 'string' && json.start_url.trim()) {
        startUrl = new URL(json.start_url.trim(), manifestUrl).toString();
      } else {
        warnings.push('Manifest is missing start_url');
      }

      let iconUrl: string | undefined;
      if (Array.isArray(json.icons) && json.icons.length > 0) {
        const preferred =
          json.icons.find(
            (ic) =>
              ic &&
              typeof ic === 'object' &&
              typeof (ic as { sizes?: string }).sizes === 'string' &&
              (ic as { sizes: string }).sizes.includes('512'),
          ) || json.icons[0];
        if (preferred && typeof preferred === 'object' && typeof (preferred as { src?: string }).src === 'string') {
          iconUrl = new URL((preferred as { src: string }).src, manifestUrl).toString();
        }
      } else {
        warnings.push('Manifest is missing icons array');
      }

      if (!name && !shortName) {
        warnings.push('Manifest should define name or short_name');
      }

      if (!display || !['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].includes(display)) {
        warnings.push('Manifest display mode is recommended to be standalone or minimal-ui');
      }

      return {
        valid: Boolean((name || shortName) && startUrl && iconUrl),
        name,
        shortName,
        description,
        startUrl,
        display,
        iconUrl,
        themeColor,
        warnings,
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        error instanceof Error ? `Unable to inspect manifest: ${error.message}` : 'Unable to inspect manifest',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
