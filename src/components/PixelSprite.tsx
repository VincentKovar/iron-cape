import React from 'react';
import { GENERATED_ASSETS } from '../data/assets.ts';

interface PixelSpriteProps {
  spriteKey: string;
  accentColor?: string;
  className?: string;
  animate?: boolean;
}

const DIRECT_PORTRAITS: Record<string, string> = {
  stardust: GENERATED_ASSETS.heroPortraits.stardust,
  fantomah: GENERATED_ASSETS.heroPortraits.fantomah,
  black_terror: GENERATED_ASSETS.heroPortraits.black_terror,
  miss_fury: GENERATED_ASSETS.heroPortraits.miss_fury,
};

interface SheetCrop {
  src: string;
  viewBox: string;
  align?: string;
  filter?: string;
}

const SHEET_CROPS: Record<string, SheetCrop> = {
  // Skyship Siege sheet (Bulletman, Bulletgirl, Airboy, Spy Smasher)
  bulletman: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '1.5 1.5 47 47', align: 'xMidYMin slice' },
  bulletgirl: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '51.5 1.5 47 47', align: 'xMidYMin slice' },
  aviator: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '1.5 51.5 47 47', align: 'xMidYMin slice' },
  goggles: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '51.5 51.5 47 47', align: 'xMidYMin slice' },
  valkyrie: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '51.5 1.5 47 47', align: 'xMidYMid slice', filter: 'sepia(0.32) saturate(1.3) brightness(1.06)' },
  captain: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '2 52 46 46', align: 'xMidYMin slice', filter: 'contrast(1.08) saturate(0.92)' },
  tricorn: { src: GENERATED_ASSETS.cardSheets.skyship, viewBox: '52 52 46 46', align: 'xMidYMin slice', filter: 'hue-rotate(190deg) saturate(1.18)' },

  // Foundry Noir sheet (The Clock, The Flame, Spider Queen, Green Lama)
  clock: { src: GENERATED_ASSETS.cardSheets.foundry, viewBox: '1.5 1.5 47 47', align: 'xMidYMin slice' },
  flame: { src: GENERATED_ASSETS.cardSheets.foundry, viewBox: '51.5 1.5 47 47', align: 'xMidYMin slice' },
  spider: { src: GENERATED_ASSETS.cardSheets.foundry, viewBox: '1.5 51.5 47 47', align: 'xMidYMin slice' },
  mystic: { src: GENERATED_ASSETS.cardSheets.foundry, viewBox: '51.5 51.5 47 47', align: 'xMidYMin slice' },
  comet: { src: GENERATED_ASSETS.cardSheets.foundry, viewBox: '58 10 34 34', align: 'xMidYMid slice', filter: 'brightness(1.12) contrast(1.12)' },
  titan: { src: GENERATED_ASSETS.cardSheets.foundry, viewBox: '51.5 51.5 47 47', align: 'xMidYMid slice', filter: 'hue-rotate(-15deg) saturate(1.35) contrast(1.1)' },

  // Midnight Syndicate sheet (Blue Beetle, Woman in Red, Black Hood, Cat-Man)
  beetle: { src: GENERATED_ASSETS.cardSheets.midnight, viewBox: '1.5 1.5 47 47', align: 'xMidYMin slice' },
  crimson_hat: { src: GENERATED_ASSETS.cardSheets.midnight, viewBox: '51.5 1.5 47 47', align: 'xMidYMin slice' },
  hood: { src: GENERATED_ASSETS.cardSheets.midnight, viewBox: '1.5 51.5 47 47', align: 'xMidYMin slice' },
  catman: { src: GENERATED_ASSETS.cardSheets.midnight, viewBox: '51.5 51.5 47 47', align: 'xMidYMin slice' },
  boomerang: { src: GENERATED_ASSETS.cardSheets.midnight, viewBox: '51.5 51.5 47 47', align: 'xMidYMin slice', filter: 'hue-rotate(-28deg) saturate(1.3)' },

  // Tactics & Gear sheet (Zeppelin Barrage, Tesla Coil, Noir Drone, Magno)
  zeppelin: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '1.5 1.5 47 47', align: 'xMidYMid slice' },
  lightning: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '51.5 1.5 47 47', align: 'xMidYMid slice' },
  drone: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '1.5 51.5 47 47', align: 'xMidYMid slice' },
  magnet: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '51.5 51.5 47 47', align: 'xMidYMin slice' },
  ray: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '58 4 34 34', align: 'xMidYMid slice', filter: 'saturate(1.35) brightness(1.08)' },
  dynamic: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '58 56 32 32', align: 'xMidYMin slice', filter: 'hue-rotate(12deg) brightness(1.08)' },
  searchlight: { src: GENERATED_ASSETS.cardSheets.tactics, viewBox: '1.5 1.5 47 47', align: 'xMidYMid slice', filter: 'sepia(0.28) brightness(1.12)' },

  // Dramatic zoomed detail crops from our 4 bespoke hero portraits for signature spells
  gauntlet: { src: GENERATED_ASSETS.heroPortraits.black_terror, viewBox: '0 44 48 48', align: 'xMidYMid slice' },
  juggernaut: { src: GENERATED_ASSETS.heroPortraits.black_terror, viewBox: '14 2 72 72', align: 'xMidYMin slice', filter: 'saturate(0.75) contrast(1.15)' },
  shield_wall: { src: GENERATED_ASSETS.heroPortraits.black_terror, viewBox: '24 26 52 52', align: 'xMidYMid slice', filter: 'brightness(0.95) contrast(1.12)' },
  automaton: { src: GENERATED_ASSETS.heroPortraits.stardust, viewBox: '16 6 68 68', align: 'xMidYMin slice', filter: 'saturate(0.55) contrast(1.15)' },
  skull: { src: GENERATED_ASSETS.heroPortraits.fantomah, viewBox: '28 12 46 46', align: 'xMidYMid slice', filter: 'hue-rotate(70deg) saturate(1.25)' },
  hex: { src: GENERATED_ASSETS.heroPortraits.fantomah, viewBox: '10 4 80 80', align: 'xMidYMin slice', filter: 'hue-rotate(55deg) saturate(1.35)' },
  claws: { src: GENERATED_ASSETS.heroPortraits.miss_fury, viewBox: '6 40 44 44', align: 'xMidYMid slice' },
  panther: { src: GENERATED_ASSETS.heroPortraits.miss_fury, viewBox: '20 6 60 60', align: 'xMidYMin slice', filter: 'contrast(1.14) saturate(1.2)' },
};

/**
 * High-detail 1930s dieselpunk card artwork renderer.
 * Displays bespoke 32-bit illustrated portraits, SVG-cropped 2x2 sheet panels
 * with zero distortion, and rich shaded 64x64 illustrations for utility tactics.
 */
export function PixelSprite({
  spriteKey,
  accentColor = '#d99b38',
  className = 'w-full h-full',
  animate = false,
}: PixelSpriteProps) {
  const idleCls = animate ? 'anim-pixel-idle' : '';

  const directSrc = DIRECT_PORTRAITS[spriteKey];
  if (directSrc) {
    return (
      <img
        src={directSrc}
        alt={spriteKey.replace(/_/g, ' ')}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover object-top ${idleCls} ${className}`}
      />
    );
  }

  const crop = SHEET_CROPS[spriteKey];
  if (crop) {
    return (
      <svg
        viewBox={crop.viewBox}
        preserveAspectRatio={crop.align || 'xMidYMid slice'}
        className={`w-full h-full block ${idleCls} ${className}`}
        role="img"
        aria-label={spriteKey.replace(/_/g, ' ')}
      >
        <image
          href={crop.src}
          x="0"
          y="0"
          width="100"
          height="100"
          preserveAspectRatio="none"
          style={crop.filter ? { filter: crop.filter } : undefined}
        />
      </svg>
    );
  }

  // Rich shaded 64x64 dieselpunk SVG illustrations for remaining utility tactics & card back
  const c = accentColor;
  const gradId = `g_${spriteKey}`;

  const renderRichVector = () => {
    switch (spriteKey) {
      case 'battery':
        return (
          <>
            <defs>
              <radialGradient id={gradId} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#fff2c2" stopOpacity="0.95" />
                <stop offset="55%" stopColor={c} stopOpacity="0.7" />
                <stop offset="100%" stopColor="#0f151d" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="64" height="64" fill="#101720" />
            <circle cx="32" cy="32" r="26" fill={`url(#${gradId})`} />
            <rect x="24" y="8" width="16" height="6" rx="2" fill="#c98e34" stroke="#4d3210" strokeWidth="1.5" />
            <rect x="17" y="14" width="30" height="36" rx="4" fill="#232f3d" stroke="#d99b38" strokeWidth="2" />
            <rect x="22" y="19" width="20" height="26" rx="2" fill="#0d131a" />
            <rect x="24" y="21" width="16" height="22" rx="1.5" fill={c} />
            <rect x="26" y="23" width="4" height="18" rx="1" fill="#fff4d6" opacity="0.55" />
            <path d="M17 26h30M17 38h30" stroke="#8c6222" strokeWidth="1.5" />
            <rect x="14" y="48" width="36" height="7" rx="2" fill="#8f5429" stroke="#f0bc63" strokeWidth="1.2" />
          </>
        );
      case 'wrench':
        return (
          <>
            <defs>
              <radialGradient id={gradId} cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#d99b38" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#0e141c" stopOpacity="1" />
              </radialGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#${gradId})`} />
            <g transform="rotate(-38 32 32)">
              <rect x="27" y="18" width="10" height="34" rx="4" fill="#7d8a96" stroke="#182029" strokeWidth="2" />
              <rect x="29" y="20" width="3" height="28" rx="1" fill="#cfd8e3" opacity="0.65" />
              <path d="M18 14a14 14 0 1 0 28 0l-8 1-2 7h-8l-2-7z" fill="#b4c0cc" stroke="#182029" strokeWidth="2" />
              <circle cx="32" cy="48" r="3" fill="#d99b38" stroke="#182029" strokeWidth="1.2" />
            </g>
            <circle cx="48" cy="44" r="9" fill="#b8643a" stroke="#f0bc63" strokeWidth="1.8" />
            <circle cx="48" cy="44" r="3.5" fill="#0e141c" />
          </>
        );
      case 'bee':
        return (
          <>
            <defs>
              <radialGradient id={gradId} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#e8744a" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#121720" stopOpacity="1" />
              </radialGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#${gradId})`} />
            <ellipse cx="21" cy="22" rx="12" ry="7" transform="rotate(-24 21 22)" fill="#b8d9f0" opacity="0.72" stroke="#f0bc63" strokeWidth="1" />
            <ellipse cx="43" cy="22" rx="12" ry="7" transform="rotate(24 43 22)" fill="#b8d9f0" opacity="0.72" stroke="#f0bc63" strokeWidth="1" />
            <ellipse cx="32" cy="34" rx="11" ry="15" fill={c} stroke="#1a1210" strokeWidth="2" />
            <path d="M22 30h20M22 36h20M24 42h16" stroke="#1a1210" strokeWidth="3" />
            <circle cx="32" cy="19" r="7" fill="#27303c" stroke="#f0bc63" strokeWidth="1.5" />
            <circle cx="29" cy="18" r="2" fill="#ffcf6b" />
            <circle cx="35" cy="18" r="2" fill="#ffcf6b" />
            <path d="M30 49l2 8 2-8z" fill="#f0bc63" />
          </>
        );
      case 'flask':
        return (
          <>
            <defs>
              <radialGradient id={gradId} cx="50%" cy="62%" r="52%">
                <stop offset="0%" stopColor="#63f5b5" stopOpacity="0.75" />
                <stop offset="60%" stopColor={c} stopOpacity="0.3" />
                <stop offset="100%" stopColor="#0e141c" stopOpacity="1" />
              </radialGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#${gradId})`} />
            <rect x="26" y="8" width="12" height="10" rx="2" fill="#b87d32" stroke="#1d1812" strokeWidth="1.5" />
            <path d="M25 18h14l14 30a6 6 0 0 1-5 8H16a6 6 0 0 1-5-8z" fill="#18272b" stroke="#d99b38" strokeWidth="2" />
            <path d="M17 38h30l5 10a4 4 0 0 1-4 6H16a4 4 0 0 1-4-6z" fill={c} opacity="0.88" />
            <circle cx="27" cy="45" r="3" fill="#c9ffe8" opacity="0.75" />
            <circle cx="37" cy="42" r="2" fill="#c9ffe8" opacity="0.65" />
            <path d="M23 24l-5 12" stroke="#ffffff" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
          </>
        );
      case 'arrow':
        return (
          <>
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#261920" />
                <stop offset="100%" stopColor="#0d131a" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#${gradId})`} />
            <circle cx="32" cy="32" r="24" fill="none" stroke={c} strokeWidth="2" opacity="0.35" />
            <circle cx="32" cy="32" r="14" fill="none" stroke="#f0bc63" strokeWidth="1.5" opacity="0.45" />
            <line x1="12" y1="52" x2="48" y2="16" stroke="#d99b38" strokeWidth="4" strokeLinecap="round" />
            <path d="M52 12l-13 3 10 10z" fill="#f0bc63" stroke="#18120c" strokeWidth="1.2" />
            <path d="M10 54l8-2-6-6zM15 49l8-2-6-6z" fill={c} />
          </>
        );
      case 'card_back':
      default:
        return (
          <>
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#24303e" />
                <stop offset="50%" stopColor="#141b24" />
                <stop offset="100%" stopColor="#241c14" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#${gradId})`} />
            <rect x="6" y="6" width="52" height="52" rx="4" fill="none" stroke="#d99b38" strokeWidth="2" />
            <rect x="11" y="11" width="42" height="42" rx="2" fill="none" stroke="#d99b38" strokeWidth="0.9" opacity="0.6" />
            <polygon points="32,16 46,32 32,48 18,32" fill="#1a222d" stroke="#f0bc63" strokeWidth="2" />
            <circle cx="32" cy="32" r="6" fill="#d99b38" />
            <circle cx="32" cy="32" r="2.5" fill="#141b24" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-full h-full block ${idleCls} ${className}`}
      role="img"
      aria-label={spriteKey.replace(/_/g, ' ')}
    >
      {renderRichVector()}
    </svg>
  );
}
