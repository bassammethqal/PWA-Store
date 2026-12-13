import { BadRequestException, Injectable } from '@nestjs/common';
import { assertResolvesToPublicIp } from '../common/validators/safe-public-url.validator';

export interface ManifestInspectionResult {
  valid: boolean;
  resolvedManifestUrl?: string;
  name?: string;
  shortName?: string;
  description?: string;
  startUrl?: string;
  display?: string;
  iconUrl?: string;
  themeColor?: string;
  warnings: string[];
}

interface ManifestIconEntry {
  src?: string;
  sizes?: string;
  type?: string;
  purpose?: string;
}

const IMAGE_EXTENSIONS_RE = /\.(?:png|jpe?g|webp|gif|svg|ico|avif)(?:[?#].*)?$/i;
const MANIFEST_EXTENSIONS_RE = /\.(?:webmanifest|json)(?:[?#].*)?$/i;

@Injectable()
export class ManifestValidatorService {
  private async safeFetchPublic(
    url: string,
    accept: string,
    maxRedirects = 3,
  ): Promise<{ response: Response; finalUrl: string }> {
    let currentUrl = url;
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      await assertResolvesToPublicIp(currentUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);

      let response: Response;
      try {
        response = await fetch(currentUrl, {
          method: 'GET',
          headers: { Accept: accept, 'User-Agent': 'PWA-Store-Inspector/2.0' },
          redirect: 'manual',
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (response.status >= 300 && response.status < 400) {
        const loc = response.headers.get('location');
        if (!loc || hop === maxRedirects) {
          throw new BadRequestException(`Manifest redirect limit reached (HTTP ${response.status})`);
        }
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }

      return { response, finalUrl: currentUrl };
    }

    throw new BadRequestException('Unable to reach manifest URL');
  }

  private extractHtmlLinkHref(html: string, relPattern: RegExp): string | undefined {
    const linkTags = html.match(/<link\b[^>]*>/gi) || [];
    for (const tag of linkTags) {
      const relMatch = tag.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rel = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '').trim();
      if (!relPattern.test(rel)) continue;

      const hrefMatch = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '').trim();
      if (href) return href;
    }
    return undefined;
  }

  private selectBestManifestIcon(icons: unknown[], baseUrl: string): string | undefined {
    const candidates = icons.filter(
      (ic): ic is ManifestIconEntry =>
        Boolean(ic && typeof ic === 'object' && typeof (ic as ManifestIconEntry).src === 'string' && (ic as ManifestIconEntry).src!.trim()),
    );
    if (candidates.length === 0) return undefined;

    const scoreIcon = (ic: ManifestIconEntry): number => {
      let score = 0;
      const sizes = (ic.sizes || '').toLowerCase();
      const matches = sizes.match(/\d+/g);
      if (matches?.length) {
        const maxDim = Math.max(...matches.map((n) => Number(n) || 0));
        score += Math.min(maxDim, 1024);
      }
      if ((ic.purpose || 'any').includes('any')) score += 40;
      if ((ic.type || '').includes('png') || (ic.src || '').toLowerCase().endsWith('.png')) score += 20;
      if ((ic.type || '').includes('webp') || (ic.src || '').toLowerCase().endsWith('.webp')) score += 15;
      if ((ic.type || '').includes('svg') || (ic.src || '').toLowerCase().endsWith('.svg')) score += 10;
      return score;
    };

    const sorted = [...candidates].sort((a, b) => scoreIcon(b) - scoreIcon(a));
    try {
      return new URL(sorted[0].src!.trim(), baseUrl).toString();
    } catch {
      return undefined;
    }
  }

  async inspectManifest(manifestUrl: string): Promise<ManifestInspectionResult> {
    try {
      let targetUrl = manifestUrl.trim();
      let { response, finalUrl } = await this.safeFetchPublic(
        targetUrl,
        'application/manifest+json, application/json, text/html;q=0.8',
      );

      if (!response.ok) {
        throw new BadRequestException(`Manifest server responded with HTTP ${response.status}`);
      }

      const contentLength = Number(response.headers.get('content-length') || 0);
      if (contentLength > 512 * 1024) {
        throw new BadRequestException('Manifest file exceeds 512KB limit');
      }

      let rawText = (await response.text()).replace(/^\uFEFF/, '');
      if (rawText.length > 512 * 1024) {
        throw new BadRequestException('Manifest file exceeds 512KB limit');
      }

      let htmlIconFallback: string | undefined;
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const looksLikeHtml = contentType.includes('text/html') || /^\s*</.test(rawText);

      if (looksLikeHtml) {
        const rawIconHref =
          this.extractHtmlLinkHref(rawText, /\bapple-touch-icon\b/i) ||
          this.extractHtmlLinkHref(rawText, /\bicon\b/i);
        if (rawIconHref) {
          try {
            htmlIconFallback = new URL(rawIconHref, finalUrl).toString();
          } catch {
            // ignore malformed link
          }
        }

        const manifestHref = this.extractHtmlLinkHref(rawText, /\bmanifest\b/i);
        const probeUrls = manifestHref
          ? [new URL(manifestHref, finalUrl).toString()]
          : [
              new URL('/manifest.webmanifest', finalUrl).toString(),
              new URL('/manifest.json', finalUrl).toString(),
            ];

        let loadedManifest = false;
        for (const probe of probeUrls) {
          try {
            const fetched = await this.safeFetchPublic(
              probe,
              'application/manifest+json, application/json',
            );
            if (!fetched.response.ok) continue;
            const probeText = (await fetched.response.text()).replace(/^\uFEFF/, '');
            if (probeText.length <= 512 * 1024 && /^\s*\{/.test(probeText)) {
              rawText = probeText;
              finalUrl = fetched.finalUrl;
              loadedManifest = true;
              break;
            }
          } catch {
            // try next candidate
          }
        }

        if (!loadedManifest) {
          if (htmlIconFallback) {
            return {
              valid: false,
              resolvedManifestUrl: finalUrl,
              startUrl: finalUrl,
              iconUrl: htmlIconFallback,
              warnings: ['Manifest JSON was not found; imported page icon instead.'],
            };
          }
          throw new BadRequestException('No valid Web Manifest JSON found at this URL');
        }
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
        startUrl = new URL(json.start_url.trim(), finalUrl).toString();
      } else {
        warnings.push('Manifest is missing start_url');
      }

      let iconUrl =
        Array.isArray(json.icons) && json.icons.length > 0
          ? this.selectBestManifestIcon(json.icons, finalUrl)
          : undefined;

      if (!iconUrl) {
        iconUrl = htmlIconFallback;
      }
      if (!iconUrl) {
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
        resolvedManifestUrl: finalUrl,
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
    }
  }

  async resolveAppIconUrl(iconUrl?: string | null, manifestUrl?: string | null): Promise<string | null> {
    const trimmed = iconUrl?.trim();

    if (trimmed === '/app-icons/monjez.svg') {
      if (manifestUrl?.trim()) {
        try {
          const inspected = await this.inspectManifest(manifestUrl.trim());
          if (inspected.iconUrl) return inspected.iconUrl;
        } catch {
          // fall back to null so frontend renders default store icon cleanly
        }
      }
      return null;
    }

    if (trimmed) {
      const isDirectImageOrAsset =
        trimmed.startsWith('/') ||
        IMAGE_EXTENSIONS_RE.test(trimmed) ||
        trimmed.includes('/storage/v1/object/public/');

      if (MANIFEST_EXTENSIONS_RE.test(trimmed)) {
        try {
          const inspected = await this.inspectManifest(trimmed);
          if (inspected.iconUrl) return inspected.iconUrl;
        } catch {
          return null;
        }
      }

      if (!isDirectImageOrAsset) {
        try {
          const headRes = await this.safeFetchPublic(trimmed, 'image/*, application/manifest+json, text/html;q=0.5');
          const ct = (headRes.response.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('json') || ct.includes('html')) {
            const inspected = await this.inspectManifest(trimmed);
            if (inspected.iconUrl) return inspected.iconUrl;
          }
        } catch {
          // keep original URL so browser can attempt load or fallback onError
        }
      }

      return trimmed;
    }

    if (manifestUrl?.trim()) {
      try {
        const inspected = await this.inspectManifest(manifestUrl.trim());
        if (inspected.iconUrl) return inspected.iconUrl;
      } catch {
        // non-fatal; app can save without icon and use fallback
      }
    }

    return null;
  }
}
