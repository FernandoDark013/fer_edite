import type { PaletteSpec } from '../lib/palettes';
import type { VisualStyle } from '../types/editor';

interface StylePreviewThumbProps {
  styleId: VisualStyle;
  palette: PaletteSpec;
}

/**
 * Compact schematic preview SVG representing each visual style layout
 * tinted with the user's currently selected color palette.
 */
export function StylePreviewThumb({ styleId, palette }: StylePreviewThumbProps) {
  const { bgStops, accentA, accentB } = palette;
  const gradId = `sp-${styleId}`;

  return (
    <svg
      viewBox="0 0 88 52"
      className="h-[46px] w-full rounded-md"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={bgStops[0]} />
          <stop offset="55%" stopColor={bgStops[1]} />
          <stop offset="100%" stopColor={bgStops[2]} />
        </linearGradient>
      </defs>
      <rect width="88" height="52" rx="4" fill={`url(#${gradId})`} />

      {styleId === 'original' && (
        <>
          <rect x="0" y="0" width="88" height="52" rx="4" fill="#171c28" />
          <path d="M18 39 L35 21 L49 33 L58 25 L72 39 Z" fill="#2c364c" />
          <circle cx="60" cy="15" r="4.5" fill="#4b5a78" />
          <rect x="1" y="1" width="86" height="50" rx="3.5" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        </>
      )}

      {styleId === 'carousel' && (
        <>
          <rect x="8" y="14" width="18" height="24" rx="2.5" fill="#1e2436" stroke={accentA} strokeOpacity="0.65" strokeWidth="1" opacity="0.7" />
          <rect x="62" y="14" width="18" height="24" rx="2.5" fill="#1e2436" stroke={accentA} strokeOpacity="0.65" strokeWidth="1" opacity="0.7" />
          <rect x="27" y="7" width="34" height="38" rx="3" fill="#2a334a" stroke={accentB} strokeWidth="1.6" />
        </>
      )}

      {styleId === 'mosaic' && (
        <>
          <rect x="10" y="18" width="16" height="19" rx="2" fill="#1f2536" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <rect x="63" y="11" width="15" height="18" rx="2" fill="#1f2536" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <rect x="28" y="8" width="32" height="36" rx="3" fill="#2c354c" stroke={accentB} strokeWidth="1.6" />
          <rect x="31" y="11" width="26" height="30" rx="2" fill="none" stroke={accentA} strokeWidth="0.9" />
        </>
      )}

      {styleId === 'polaroid' && (
        <>
          <g transform="rotate(-11 30 27)">
            <rect x="18" y="12" width="22" height="29" rx="1.5" fill="#e9e8e0" opacity="0.75" />
            <rect x="20" y="14" width="18" height="19" fill="#2b3347" />
          </g>
          <g transform="rotate(9 58 27)">
            <rect x="48" y="13" width="22" height="28" rx="1.5" fill="#e9e8e0" opacity="0.75" />
            <rect x="50" y="15" width="18" height="18" fill="#2b3347" />
          </g>
          <rect x="30" y="7" width="28" height="37" rx="2" fill="#f6f6ef" stroke={accentB} strokeWidth="1.2" />
          <rect x="33" y="10" width="22" height="25" fill="#303b54" />
        </>
      )}

      {styleId === 'filmstrip' && (
        <>
          <rect x="0" y="10" width="88" height="32" fill="#090a0d" />
          {[6, 16, 26, 36, 46, 56, 66, 76].map((x) => (
            <g key={x}>
              <rect x={x} y="12.5" width="4.5" height="3" rx="0.8" fill="#283044" />
              <rect x={x} y="36.5" width="4.5" height="3" rx="0.8" fill="#283044" />
            </g>
          ))}
          <rect x="4" y="17.5" width="20" height="17" rx="1" fill="#232a3b" opacity="0.7" />
          <rect x="28" y="17.5" width="32" height="17" rx="1" fill="#33405c" stroke={accentB} strokeWidth="1.4" />
          <rect x="64" y="17.5" width="20" height="17" rx="1" fill="#232a3b" opacity="0.7" />
        </>
      )}

      {styleId === 'zoomflash' && (
        <>
          <rect x="14" y="5" width="60" height="42" rx="6" fill="none" stroke={accentA} strokeOpacity="0.4" strokeWidth="1" />
          <rect x="21" y="9" width="46" height="34" rx="4" fill="none" stroke={accentB} strokeOpacity="0.55" strokeWidth="1.2" />
          <rect x="28" y="12" width="32" height="28" rx="3" fill="#2f3a55" stroke={accentA} strokeWidth="1.6" />
        </>
      )}

      {styleId === 'blurred' && (
        <>
          <rect x="8" y="6" width="72" height="40" rx="4" fill="#222a3e" opacity="0.55" />
          <rect x="28" y="9" width="32" height="34" rx="2.5" fill="#394664" stroke={accentB} strokeWidth="1.2" />
        </>
      )}

      {styleId === 'cube3d' && (
        <>
          <polygon points="16,11 43,7 43,45 16,41" fill="#242d42" stroke={accentA} strokeWidth="1.2" />
          <polygon points="45,7 72,11 72,41 45,45" fill="#313d59" stroke={accentB} strokeWidth="1.4" />
        </>
      )}

      {styleId === 'magazine' && (
        <>
          <rect x="19" y="6" width="50" height="40" rx="1.5" fill="#f3f2ed" />
          <rect x="23" y="10" width="42" height="26" fill="#2c354c" />
          <rect x="23" y="39" width="22" height="2.5" rx="1" fill="#27272a" opacity="0.55" />
          <rect x="52" y="39" width="13" height="2.5" rx="1" fill={accentA} />
        </>
      )}

      {styleId === 'glitch' && (
        <>
          <rect x="23" y="8" width="38" height="36" rx="2.5" fill={accentA} opacity="0.45" />
          <rect x="29" y="8" width="38" height="36" rx="2.5" fill={accentB} opacity="0.45" />
          <rect x="26" y="8" width="36" height="36" rx="2.5" fill="#2b354d" stroke={accentB} strokeWidth="1.3" />
          <line x1="26" y1="18" x2="62" y2="18" stroke="rgba(0,0,0,0.45)" strokeWidth="1.5" />
          <line x1="26" y1="27" x2="62" y2="27" stroke="rgba(0,0,0,0.45)" strokeWidth="1.5" />
          <line x1="26" y1="35" x2="62" y2="35" stroke="rgba(0,0,0,0.45)" strokeWidth="1.5" />
        </>
      )}

      {styleId === 'split' && (
        <>
          <rect x="10" y="9" width="32" height="34" rx="2.5" fill="#323e59" stroke={accentB} strokeWidth="1.3" />
          <rect x="46" y="9" width="32" height="34" rx="2.5" fill="#252f45" stroke={accentA} strokeWidth="1.3" />
        </>
      )}

      {styleId === 'cinema' && (
        <>
          <rect x="0" y="10" width="88" height="32" fill="#2d3852" />
          <rect x="0" y="0" width="88" height="10" fill="#050608" />
          <rect x="0" y="42" width="88" height="10" fill="#050608" />
          <line x1="0" y1="10" x2="88" y2="10" stroke={accentB} strokeOpacity="0.7" strokeWidth="1" />
          <line x1="0" y1="42" x2="88" y2="42" stroke={accentB} strokeOpacity="0.7" strokeWidth="1" />
        </>
      )}

      {styleId === 'neonframe' && (
        <>
          <rect x="19" y="10" width="50" height="32" rx="3" fill="#2b354e" stroke={accentA} strokeWidth="1.3" />
          <path d="M14 14 V6 H22 M66 6 H74 V14 M14 38 V46 H22 M66 46 H74 V38" fill="none" stroke={accentB} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {styleId === 'collage' && (
        <>
          <g transform="rotate(-10 26 22)">
            <rect x="14" y="10" width="24" height="22" rx="2" fill="#20283b" stroke={accentA} strokeWidth="1" />
          </g>
          <g transform="rotate(9 62 31)">
            <rect x="50" y="20" width="24" height="22" rx="2" fill="#20283b" stroke={accentB} strokeWidth="1" />
          </g>
          <rect x="28" y="8" width="32" height="36" rx="3" fill="#32405e" stroke="#ffffff" strokeWidth="1.4" />
        </>
      )}

      {styleId === 'mirror' && (
        <>
          <rect x="20" y="7" width="48" height="25" rx="2.5" fill="#32405e" stroke={accentB} strokeWidth="1.3" />
          <rect x="20" y="34" width="48" height="12" rx="2" fill="#232d45" opacity="0.45" />
        </>
      )}

      {styleId === 'hourglass2027' && (
        <>
          <rect x="0" y="0" width="88" height="52" fill="#0d0b1a" />
          <rect x="10" y="8" width="40" height="36" rx="3" fill="#2a243d" stroke="#d4af37" strokeWidth="1.2" />
          <rect x="14" y="12" width="32" height="28" rx="1.5" fill="#3b3257" opacity="0.85" />
          <line x1="60" y1="9" x2="76" y2="9" stroke="#f6df8c" strokeWidth="2" strokeLinecap="round" />
          <line x1="60" y1="43" x2="76" y2="43" stroke="#f6df8c" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M62 11 C62 20, 68 23, 68 26 C68 29, 62 32, 62 41 L74 41 C74 32, 68 29, 68 26 C68 23, 74 20, 74 11 Z"
            fill="#1f1b33"
            stroke="#f0cd67"
            strokeWidth="1.1"
          />
          <polygon points="64,18 72,18 68,24" fill="#e6b94c" />
          <polygon points="63,40 73,40 68,32" fill="#f3cc64" />
          <line x1="68" y1="24" x2="68" y2="33" stroke="#fff3c4" strokeWidth="0.9" />
          <text
            x="68"
            y="7"
            textAnchor="middle"
            fill="#fae392"
            fontSize="5"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            2027
          </text>
        </>
      )}
    </svg>
  );
}
