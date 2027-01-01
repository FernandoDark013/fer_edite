import React from 'react';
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
export const StylePreviewThumb = React.memo(function StylePreviewThumb({
  styleId,
  palette,
}: StylePreviewThumbProps) {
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

      {styleId === 'kenburns' && (
        <>
          <rect x="0" y="0" width="88" height="52" rx="4" fill="#1e2940" />
          <path d="M12 43 L34 19 L51 34 L63 23 L78 43 Z" fill="#334366" />
          <circle cx="64" cy="14" r="5" fill={accentB} fillOpacity="0.65" />
          <path d="M8 12 V7 H14 M80 12 V7 H74 M8 40 V45 H14 M80 40 V45 H74" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}

      {styleId === 'glasscard' && (
        <>
          <rect x="0" y="0" width="88" height="52" rx="4" fill="#1c2438" opacity="0.9" />
          <circle cx="20" cy="16" r="14" fill={accentA} fillOpacity="0.24" />
          <circle cx="68" cy="38" r="16" fill={accentB} fillOpacity="0.24" />
          <rect x="9" y="5" width="70" height="42" rx="5" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.32)" strokeWidth="1" />
          <rect x="13" y="8" width="62" height="36" rx="3" fill="#2f3c5a" />
          <line x1="20" y1="8" x2="36" y2="44" stroke="rgba(255,255,255,0.18)" strokeWidth="5" />
        </>
      )}

      {styleId === 'storyframe' && (
        <>
          <rect x="6" y="3.5" width="76" height="45" rx="4.5" fill="#2b3650" stroke={accentB} strokeOpacity="0.85" strokeWidth="1.2" />
          <rect x="12" y="7" width="14" height="1.8" rx="0.9" fill="#ffffff" />
          <rect x="28" y="7" width="14" height="1.8" rx="0.9" fill="#ffffff" fillOpacity="0.55" />
          <rect x="44" y="7" width="14" height="1.8" rx="0.9" fill="#ffffff" fillOpacity="0.3" />
          <rect x="60" y="7" width="14" height="1.8" rx="0.9" fill="#ffffff" fillOpacity="0.3" />
          <path d="M18 41 L36 22 L51 35 L60 26 L72 41 Z" fill="#3a496a" />
        </>
      )}

      {styleId === 'gallery' && (
        <>
          <rect x="8" y="3.5" width="72" height="45" rx="1.5" fill="#f3f1eb" />
          <rect x="12" y="7" width="64" height="33" fill="#2b354d" />
          <path d="M22 36 L38 20 L52 32 L61 24 L69 36 Z" fill="#3c4b6b" />
          <rect x="12" y="43" width="16" height="2" rx="1" fill="#27272a" fillOpacity="0.6" />
          <rect x="64" y="43" width="12" height="2" rx="1" fill={accentA} />
        </>
      )}

      {styleId === 'parallax' && (
        <>
          <rect x="2" y="4" width="84" height="44" rx="3" fill="#182034" opacity="0.85" />
          <rect x="10" y="8" width="68" height="36" rx="4" fill="#242f49" stroke={accentA} strokeOpacity="0.45" strokeWidth="1" />
          <rect x="16" y="6" width="58" height="39" rx="4" fill="#324161" stroke={accentB} strokeWidth="1.4" />
        </>
      )}

      {styleId === 'lightglow' && (
        <>
          <rect x="8" y="5" width="72" height="42" rx="7" fill={accentA} fillOpacity="0.32" />
          <rect x="11" y="7" width="66" height="38" rx="5.5" fill={accentB} fillOpacity="0.35" />
          <rect x="13" y="8" width="62" height="36" rx="4.5" fill="#2c3957" stroke={accentB} strokeWidth="1.3" />
          <line x1="28" y1="8" x2="48" y2="44" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="6" />
        </>
      )}

      {styleId === 'morph' && (
        <>
          <rect x="0" y="0" width="88" height="52" rx="4" fill="#1b2438" />
          <path d="M0 0 H52 C38 14, 58 28, 36 52 H0 Z" fill={accentA} fillOpacity="0.48" />
          <path d="M88 0 H48 C34 16, 56 30, 34 52 H88 Z" fill={accentB} fillOpacity="0.42" />
          <path d="M49 0 C35 16, 57 30, 35 52" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.5" />
          <path d="M44 0 C30 16, 52 30, 30 52" fill="none" stroke={accentB} strokeOpacity="0.55" strokeWidth="1" />
        </>
      )}

      {styleId === 'grid3' && (
        <>
          <rect x="5" y="4" width="46" height="44" rx="2.5" fill="#324161" stroke={accentB} strokeWidth="1.3" />
          <rect x="54" y="4" width="29" height="20.5" rx="2" fill="#252f47" stroke={accentA} strokeWidth="0.9" />
          <rect x="54" y="27.5" width="29" height="20.5" rx="2" fill="#252f47" stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" />
        </>
      )}

      {styleId === 'grid2x2' && (
        <>
          <rect x="6" y="4" width="36.5" height="20.5" rx="2.2" fill="#324161" stroke={accentB} strokeWidth="1.3" />
          <rect x="45.5" y="4" width="36.5" height="20.5" rx="2.2" fill="#252f47" stroke="rgba(255,255,255,0.32)" strokeWidth="0.9" />
          <rect x="6" y="27.5" width="36.5" height="20.5" rx="2.2" fill="#252f47" stroke="rgba(255,255,255,0.32)" strokeWidth="0.9" />
          <rect x="45.5" y="27.5" width="36.5" height="20.5" rx="2.2" fill="#2c3854" stroke={accentA} strokeWidth="0.9" />
        </>
      )}

      {styleId === 'grid6' && (
        <>
          {[0, 1, 2].map((col) =>
            [0, 1].map((row) => (
              <rect
                key={`${col}-${row}`}
                x={6 + col * 26}
                y={4 + row * 23}
                width="23.5"
                height="20.5"
                rx="1.8"
                fill={col === 0 && row === 0 ? '#354566' : '#252f47'}
                stroke={col === 0 && row === 0 ? accentB : 'rgba(255,255,255,0.28)'}
                strokeWidth={col === 0 && row === 0 ? '1.2' : '0.8'}
              />
            ))
          )}
        </>
      )}
    </svg>
  );
});
