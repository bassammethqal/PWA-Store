import React, { useId } from 'react';

export type Icon3DName =
  | 'education'
  | 'productivity'
  | 'tools'
  | 'health-fitness'
  | 'finance-business'
  | 'social'
  | 'entertainment'
  | 'shopping'
  | 'travel-navigation'
  | 'games'
  | 'featured'
  | 'recommended'
  | 'most_downloaded'
  | 'top_rated'
  | 'newest'
  | 'recently_updated'
  | 'empty-search'
  | 'empty-favorites'
  | 'empty-notifications'
  | 'notification-bell'
  | 'feature-fast'
  | 'feature-shield'
  | 'feature-offline'
  | 'feature-devices';

interface Icon3DProps {
  name: Icon3DName | string;
  size?: number;
  className?: string;
}

export const Icon3D: React.FC<Icon3DProps> = ({ name, size = 44, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const id = (suffix: string) => `${uid}-${suffix}`;

  const renderShape = () => {
    switch (name) {
      case 'education':
        return (
          <g>
            {/* 3D Open Book & Graduation Cap */}
            <ellipse cx="32" cy="56" rx="22" ry="4.5" fill="#182860" opacity="0.18" />
            <path d="M10 28 C10 24 14 22 20 22 L31 25 L31 50 L18 47 C13 46 10 43 10 39 Z" fill={`url(#${id('blue')})`} />
            <path d="M54 28 C54 24 50 22 44 22 L33 25 L33 50 L46 47 C51 46 54 43 54 39 Z" fill={`url(#${id('sky')})`} />
            <path d="M13 26 L30 29 L30 47 L13 44 Z" fill="#FFFFFF" />
            <path d="M51 26 L34 29 L34 47 L51 44 Z" fill="#F1F5F9" />
            <path d="M32 7 L54 16 L32 25 L10 16 Z" fill={`url(#${id('navy')})`} />
            <path d="M21 20 L43 20 L43 27 C43 30 38 32 32 32 C26 32 21 30 21 27 Z" fill={`url(#${id('blue')})`} />
            <rect x="49" y="16" width="3" height="14" rx="1.5" fill={`url(#${id('gold')})`} />
            <circle cx="50.5" cy="31" r="3" fill={`url(#${id('gold')})`} />
            <ellipse cx="26" cy="13" rx="8" ry="2.2" fill="#FFFFFF" opacity="0.28" />
          </g>
        );

      case 'productivity':
        return (
          <g>
            {/* 3D Checklist Clipboard with Gold Badge */}
            <ellipse cx="32" cy="57" rx="20" ry="4" fill="#182860" opacity="0.18" />
            <rect x="13" y="11" width="38" height="44" rx="10" fill={`url(#${id('navy')})`} />
            <rect x="13" y="9" width="38" height="42" rx="10" fill={`url(#${id('blue')})`} />
            <rect x="18" y="16" width="28" height="30" rx="6" fill="#FFFFFF" />
            <rect x="23" y="6" width="18" height="8" rx="4" fill={`url(#${id('gold')})`} />
            <rect x="22" y="22" width="14" height="4" rx="2" fill="#CBD5E1" />
            <rect x="22" y="30" width="20" height="4" rx="2" fill="#CBD5E1" />
            <rect x="22" y="38" width="12" height="4" rx="2" fill="#CBD5E1" />
            <circle cx="44" cy="43" r="11" fill={`url(#${id('emerald')})`} />
            <path d="M39 43 L42.5 46.5 L49.5 39.5" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <ellipse cx="24" cy="13" rx="8" ry="2" fill="#FFFFFF" opacity="0.35" />
          </g>
        );

      case 'tools':
        return (
          <g>
            {/* 3D Gear + Wrench Block */}
            <ellipse cx="32" cy="56" rx="21" ry="4" fill="#182860" opacity="0.18" />
            <circle cx="32" cy="32" r="22" fill={`url(#${id('navy')})`} />
            <circle cx="32" cy="30" r="21" fill={`url(#${id('sky')})`} />
            <path d="M32 13 L36 16 L41 14 L43 19 L48 20 L47 25 L51 29 L48 34 L50 39 L45 41 L44 46 L39 45 L35 49 L30 46 L25 48 L23 43 L18 42 L19 37 L15 33 L18 28 L16 23 L21 21 L22 16 L27 17 Z" fill={`url(#${id('blue')})`} />
            <circle cx="33" cy="31" r="9" fill={`url(#${id('gold')})`} />
            <circle cx="33" cy="31" r="4.5" fill="#182860" />
            <ellipse cx="26" cy="18" rx="9" ry="3" fill="#FFFFFF" opacity="0.32" />
          </g>
        );

      case 'health-fitness':
        return (
          <g>
            {/* 3D Glossy Heart + Pulse Shield */}
            <ellipse cx="32" cy="56" rx="20" ry="4" fill="#182860" opacity="0.18" />
            <path d="M32 52 C17 42 10 32 10 22 C10 14 16 9 23 9 C27.5 9 30.5 11.5 32 14.5 C33.5 11.5 36.5 9 41 9 C48 9 54 14 54 22 C54 32 47 42 32 52 Z" fill={`url(#${id('roseDark')})`} transform="translate(0,2.5)" />
            <path d="M32 52 C17 42 10 32 10 22 C10 14 16 9 23 9 C27.5 9 30.5 11.5 32 14.5 C33.5 11.5 36.5 9 41 9 C48 9 54 14 54 22 C54 32 47 42 32 52 Z" fill={`url(#${id('rose')})`} />
            <path d="M18 30 L25 30 L29 22 L34 38 L38 27 L42 30 L47 30" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <ellipse cx="22" cy="17" rx="5" ry="2.6" transform="rotate(-25 22 17)" fill="#FFFFFF" opacity="0.45" />
          </g>
        );

      case 'finance-business':
        return (
          <g>
            {/* 3D Wallet & Gold Coin */}
            <ellipse cx="32" cy="56" rx="22" ry="4" fill="#182860" opacity="0.18" />
            <rect x="9" y="18" width="44" height="33" rx="9" fill={`url(#${id('navy')})`} />
            <rect x="9" y="15" width="44" height="32" rx="9" fill={`url(#${id('blue')})`} />
            <path d="M14 15 L44 10 C47 9.5 50 11.5 50 15 Z" fill={`url(#${id('sky')})`} />
            <rect x="37" y="25" width="18" height="12" rx="6" fill={`url(#${id('navy')})`} />
            <circle cx="43" cy="31" r="3" fill={`url(#${id('gold')})`} />
            <circle cx="44" cy="14" r="9.5" fill={`url(#${id('amber')})`} />
            <circle cx="44" cy="13" r="8.5" fill={`url(#${id('gold')})`} />
            <ellipse cx="22" cy="20" rx="9" ry="2.2" fill="#FFFFFF" opacity="0.3" />
          </g>
        );

      case 'social':
        return (
          <g>
            {/* 3D Overlapping Chat Bubbles */}
            <ellipse cx="32" cy="56" rx="22" ry="4" fill="#182860" opacity="0.18" />
            <rect x="22" y="19" width="32" height="25" rx="10" fill={`url(#${id('navy')})`} />
            <path d="M10 14 C10 10 13 7 17 7 L39 7 C43 7 46 10 46 14 L46 31 C46 35 43 38 39 38 L23 38 L13 45 L15 38 C12 37 10 34 10 31 Z" fill={`url(#${id('sky')})`} />
            <path d="M22 23 C22 19 25 16 29 16 L49 16 C53 16 56 19 56 23 L56 38 C56 42 53 45 49 45 L47 45 L50 52 L40 45 L29 45 C25 45 22 42 22 38 Z" fill={`url(#${id('blue')})`} />
            <circle cx="33" cy="31" r="2.8" fill="#FFFFFF" />
            <circle cx="40" cy="31" r="2.8" fill={`url(#${id('gold')})`} />
            <circle cx="47" cy="31" r="2.8" fill="#FFFFFF" />
            <ellipse cx="24" cy="12" rx="9" ry="2" fill="#FFFFFF" opacity="0.35" />
          </g>
        );

      case 'entertainment':
        return (
          <g>
            {/* 3D Play Cushion & Star */}
            <ellipse cx="32" cy="56" rx="21" ry="4" fill="#182860" opacity="0.18" />
            <rect x="10" y="13" width="44" height="40" rx="14" fill={`url(#${id('violetDark')})`} />
            <rect x="10" y="10" width="44" height="40" rx="14" fill={`url(#${id('violet')})`} />
            <path d="M27 21 L44 30 L27 39 Z" fill={`url(#${id('gold')})`} />
            <ellipse cx="25" cy="15" rx="10" ry="2.5" fill="#FFFFFF" opacity="0.35" />
          </g>
        );

      case 'shopping':
        return (
          <g>
            {/* 3D Glossy Shopping Bag */}
            <ellipse cx="32" cy="56" rx="20" ry="4" fill="#182860" opacity="0.18" />
            <path d="M23 19 C23 11 41 11 41 19" stroke={`url(#${id('gold')})`} strokeWidth="4.5" strokeLinecap="round" fill="none" />
            <path d="M13 20 L51 20 L54 50 C54 53 51 55 48 55 L16 55 C13 55 10 53 10 50 Z" fill={`url(#${id('navy')})`} />
            <path d="M13 18 L51 18 L53 47 C53 50 50 52 47 52 L17 52 C14 52 11 50 11 47 Z" fill={`url(#${id('blue')})`} />
            <circle cx="32" cy="35" r="8" fill={`url(#${id('gold')})`} />
            <ellipse cx="25" cy="23" rx="9" ry="2" fill="#FFFFFF" opacity="0.35" />
          </g>
        );

      case 'travel-navigation':
        return (
          <g>
            {/* 3D Compass / Location Pin */}
            <ellipse cx="32" cy="57" rx="18" ry="4" fill="#182860" opacity="0.2" />
            <path d="M32 54 C32 54 50 37 50 25 C50 14.5 42 7 32 7 C22 7 14 14.5 14 25 C14 37 32 54 32 54 Z" fill={`url(#${id('navy')})`} transform="translate(0,2)" />
            <path d="M32 54 C32 54 50 37 50 25 C50 14.5 42 7 32 7 C22 7 14 14.5 14 25 C14 37 32 54 32 54 Z" fill={`url(#${id('sky')})`} />
            <circle cx="32" cy="24" r="9.5" fill={`url(#${id('gold')})`} />
            <circle cx="32" cy="24" r="4.5" fill="#FFFFFF" />
            <ellipse cx="25" cy="14" rx="5" ry="2.2" transform="rotate(-25 25 14)" fill="#FFFFFF" opacity="0.45" />
          </g>
        );

      case 'games':
        return (
          <g>
            {/* 3D Gamepad Controller */}
            <ellipse cx="32" cy="55" rx="23" ry="4" fill="#182860" opacity="0.18" />
            <path d="M18 19 L46 19 C53 19 58 26 57 35 L55 44 C54 48 49 50 45 47 L39 41 L25 41 L19 47 C15 50 10 48 9 44 L7 35 C6 26 11 19 18 19 Z" fill={`url(#${id('navy')})`} transform="translate(0,2.5)" />
            <path d="M18 19 L46 19 C53 19 58 26 57 35 L55 44 C54 48 49 50 45 47 L39 41 L25 41 L19 47 C15 50 10 48 9 44 L7 35 C6 26 11 19 18 19 Z" fill={`url(#${id('blue')})`} />
            <rect x="16" y="27" width="10" height="4" rx="2" fill="#FFFFFF" />
            <rect x="19" y="24" width="4" height="10" rx="2" fill="#FFFFFF" />
            <circle cx="44" cy="26" r="2.8" fill={`url(#${id('gold')})`} />
            <circle cx="49" cy="31" r="2.8" fill={`url(#${id('emerald')})`} />
            <circle cx="39" cy="31" r="2.8" fill={`url(#${id('rose')})`} />
            <circle cx="44" cy="36" r="2.8" fill={`url(#${id('sky')})`} />
            <ellipse cx="32" cy="22" rx="11" ry="2" fill="#FFFFFF" opacity="0.3" />
          </g>
        );

      case 'featured':
      case 'top_rated':
        return (
          <g>
            {/* 3D Golden Star Medal */}
            <ellipse cx="32" cy="56" rx="18" ry="4" fill="#182860" opacity="0.18" />
            <circle cx="32" cy="31" r="22" fill={`url(#${id('amber')})`} transform="translate(0,2)" />
            <circle cx="32" cy="30" r="22" fill={`url(#${id('gold')})`} />
            <path d="M32 16 L36.5 25 L46.5 26.5 L39.2 33.5 L41 43.5 L32 38.8 L23 43.5 L24.8 33.5 L17.5 26.5 L27.5 25 Z" fill="#FFFFFF" />
            <ellipse cx="24" cy="16" rx="7" ry="2.2" transform="rotate(-22 24 16)" fill="#FFFFFF" opacity="0.55" />
          </g>
        );

      case 'most_downloaded':
      case 'feature-fast':
        return (
          <g>
            {/* 3D Rocket / Lightning Capsule */}
            <ellipse cx="32" cy="56" rx="19" ry="4" fill="#182860" opacity="0.18" />
            <rect x="10" y="10" width="44" height="44" rx="15" fill={`url(#${id('navy')})`} transform="translate(0,2)" />
            <rect x="10" y="9" width="44" height="44" rx="15" fill={`url(#${id('blue')})`} />
            <path d="M35 16 L21 34 L31 34 L28 47 L43 28 L33 28 Z" fill={`url(#${id('gold')})`} />
            <ellipse cx="24" cy="14" rx="9" ry="2" fill="#FFFFFF" opacity="0.35" />
          </g>
        );

      case 'recently_updated':
      case 'newest':
        return (
          <g>
            {/* 3D Isometric Cube with Spark */}
            <ellipse cx="32" cy="56" rx="20" ry="4" fill="#182860" opacity="0.18" />
            <path d="M32 8 L54 19 L32 30 L10 19 Z" fill={`url(#${id('sky')})`} />
            <path d="M10 19 L32 30 L32 53 L10 42 Z" fill={`url(#${id('blue')})`} />
            <path d="M54 19 L32 30 L32 53 L54 42 Z" fill={`url(#${id('navy')})`} />
            <circle cx="48" cy="14" r="7" fill={`url(#${id('gold')})`} />
            <ellipse cx="30" cy="15" rx="7" ry="2" fill="#FFFFFF" opacity="0.4" />
          </g>
        );

      case 'notification-bell':
      case 'empty-notifications':
        return (
          <g>
            {/* 3D Golden Bell */}
            <ellipse cx="32" cy="56" rx="18" ry="4" fill="#182860" opacity="0.18" />
            <circle cx="32" cy="48" r="6" fill={`url(#${id('amber')})`} />
            <path d="M32 9 C22 9 16 17 16 28 L13 38 C12 41 14 44 17 44 L47 44 C50 44 52 41 51 38 L48 28 C48 17 42 9 32 9 Z" fill={`url(#${id('gold')})`} />
            <circle cx="46" cy="15" r="7.5" fill={`url(#${id('blue')})`} />
            <ellipse cx="25" cy="19" rx="4" ry="8" transform="rotate(15 25 19)" fill="#FFFFFF" opacity="0.45" />
          </g>
        );

      case 'empty-favorites':
        return (
          <g>
            <ellipse cx="32" cy="56" rx="19" ry="4" fill="#182860" opacity="0.18" />
            <rect x="11" y="11" width="42" height="42" rx="14" fill={`url(#${id('sky')})`} />
            <path d="M32 45 C21 38 16 30 16 23 C16 18 20 15 25 15 C28.5 15 30.8 16.8 32 19 C33.2 16.8 35.5 15 39 15 C44 15 48 18 48 23 C48 30 43 38 32 45 Z" fill={`url(#${id('rose')})`} />
            <ellipse cx="23" cy="15" rx="7" ry="2" fill="#FFFFFF" opacity="0.4" />
          </g>
        );

      case 'feature-shield':
        return (
          <g>
            <ellipse cx="32" cy="56" rx="18" ry="4" fill="#182860" opacity="0.18" />
            <path d="M32 7 L52 15 L52 31 C52 43 43 51 32 55 C21 51 12 43 12 31 L12 15 Z" fill={`url(#${id('navy')})`} transform="translate(0,2)" />
            <path d="M32 7 L52 15 L52 31 C52 43 43 51 32 55 C21 51 12 43 12 31 L12 15 Z" fill={`url(#${id('emerald')})`} />
            <path d="M23 30 L29 36 L41 23" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <ellipse cx="23" cy="16" rx="6" ry="2" transform="rotate(-18 23 16)" fill="#FFFFFF" opacity="0.4" />
          </g>
        );

      case 'feature-offline':
        return (
          <g>
            <ellipse cx="32" cy="56" rx="21" ry="4" fill="#182860" opacity="0.18" />
            <path d="M18 44 L47 44 C53 44 57 39 57 33 C57 27.5 53 23 47.5 22.5 C45 14.5 38 10 30 10 C21 10 14 17 13.5 26 C9.5 27.5 7 31 7 35.5 C7 40.5 11.5 44 18 44 Z" fill={`url(#${id('navy')})`} transform="translate(0,2)" />
            <path d="M18 44 L47 44 C53 44 57 39 57 33 C57 27.5 53 23 47.5 22.5 C45 14.5 38 10 30 10 C21 10 14 17 13.5 26 C9.5 27.5 7 31 7 35.5 C7 40.5 11.5 44 18 44 Z" fill={`url(#${id('sky')})`} />
            <circle cx="32" cy="30" r="8" fill={`url(#${id('gold')})`} />
            <path d="M28 30 L31 33 L36 27" stroke="#182860" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </g>
        );

      case 'feature-devices':
      case 'recommended':
      case 'empty-search':
      default:
        return (
          <g>
            <ellipse cx="32" cy="56" rx="20" ry="4" fill="#182860" opacity="0.18" />
            <rect x="9" y="14" width="38" height="29" rx="7" fill={`url(#${id('navy')})`} />
            <rect x="12" y="17" width="32" height="22" rx="4" fill={`url(#${id('sky')})`} />
            <rect x="36" y="20" width="20" height="32" rx="6" fill={`url(#${id('blue')})`} />
            <rect x="39" y="24" width="14" height="22" rx="3" fill="#FFFFFF" />
            <circle cx="46" cy="49" r="1.8" fill={`url(#${id('gold')})`} />
            <ellipse cx="24" cy="20" rx="8" ry="2" fill="#FFFFFF" opacity="0.38" />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-sm ${className}`}
    >
      <defs>
        <linearGradient id={id('blue')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={id('navy')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={id('amber')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={id('emerald')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={id('rose')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id={id('roseDark')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#BE123C" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id={id('violet')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id={id('violetDark')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5B21B6" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
      </defs>
      {renderShape()}
    </svg>
  );
};
