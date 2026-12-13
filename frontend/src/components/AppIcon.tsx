import React, { useEffect, useState } from 'react';

const DEFAULT_FALLBACK_ICON = '/logo-icon.png';
const BROKEN_LEGACY_PATHS = new Set(['/app-icons/monjez.svg', '/brand/pwa-store-icon.svg']);

export function sanitizeIconSrc(src?: string | null, fallback = DEFAULT_FALLBACK_ICON): string {
  const trimmed = src?.trim() || '';
  if (!trimmed || BROKEN_LEGACY_PATHS.has(trimmed)) {
    return fallback;
  }
  return trimmed;
}

interface AppIconProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackSrc?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  src,
  fallbackSrc = DEFAULT_FALLBACK_ICON,
  alt = '',
  loading = 'lazy',
  decoding = 'async',
  onError,
  ...rest
}) => {
  const sanitized = sanitizeIconSrc(src, fallbackSrc);
  const [currentSrc, setCurrentSrc] = useState(sanitized);
  const [usedFallback, setUsedFallback] = useState(sanitized === fallbackSrc);

  useEffect(() => {
    const next = sanitizeIconSrc(src, fallbackSrc);
    setCurrentSrc(next);
    setUsedFallback(next === fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      {...rest}
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onError={(e) => {
        if (!usedFallback && currentSrc !== fallbackSrc) {
          setUsedFallback(true);
          setCurrentSrc(fallbackSrc);
        }
        onError?.(e);
      }}
    />
  );
};
