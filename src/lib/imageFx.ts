import type { PhotoAdjustments, PhotoFilterId, ProEffectsSettings } from '../types/editor';

// ==================== HELPERS ====================

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }
  return [15, 23, 42];
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

// ==================== FILM NOISE TILE CACHE ====================

let grainTileCanvas: HTMLCanvasElement | null = null;
const grainPatternCache = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();

function getGrainTile(): HTMLCanvasElement {
  if (grainTileCanvas) return grainTileCanvas;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.floor(Math.random() * 256);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  grainTileCanvas = c;
  return c;
}

// Precomputed 256-entry luminance curve LUTs to avoid Math.pow inside hot per-pixel loops
const SHADOW_MASK_LUT = new Float32Array(256);
const HIGHLIGHT_MASK_LUT = new Float32Array(256);
const GRADE_SHADOW_LUT = new Float32Array(256);
const GRADE_MID_LUT = new Float32Array(256);

for (let i = 0; i < 256; i++) {
  const l = i / 255;
  const inv = 1 - l;
  SHADOW_MASK_LUT[i] = Math.pow(inv, 1.8);
  HIGHLIGHT_MASK_LUT[i] = Math.pow(l, 1.8);
  GRADE_SHADOW_LUT[i] = inv * inv;
  GRADE_MID_LUT[i] = Math.max(0, 1 - Math.abs(l - 0.5) * 2.2);
}

// ==================== PER-CLIP PIXEL ADJUSTMENTS ====================

export function needsPixelAdjustmentPass(adj: PhotoAdjustments): boolean {
  const intensity = adj.filterIntensity ?? 100;
  const hasRichFilter =
    intensity > 0 &&
    (adj.filter === 'fade' ||
      adj.filter === 'tealorange' ||
      adj.filter === 'kodak' ||
      adj.filter === 'fujifilm');
  const hasIntensityBlend = adj.filter !== 'none' && intensity < 99;
  return (
    hasRichFilter ||
    hasIntensityBlend ||
    (adj.vibrance ?? 0) !== 0 ||
    (adj.shadows ?? 0) !== 0 ||
    (adj.highlights ?? 0) !== 0 ||
    (adj.sharpen ?? 0) > 0 ||
    (adj.gradeShadowsTint ?? 0) !== 0 ||
    (adj.gradeMidtonesWarmth ?? 0) !== 0 ||
    (adj.gradeHighlightsTint ?? 0) !== 0
  );
}

/**
 * Applies fast luminance/color math (vibrance, shadows, highlights, sharpen,
 * and filmic preset LUTs with filterIntensity blending) to an ImageData buffer in-place.
 */
function applyPixelAdjustmentsToImageData(
  imgData: ImageData,
  adj: PhotoAdjustments
): void {
  const d = imgData.data;
  const w = imgData.width;
  const h = imgData.height;

  const vibrance = (adj.vibrance ?? 0) / 100; // -1..1
  const shadows = (adj.shadows ?? 0) / 50; // -1..1
  const highlights = (adj.highlights ?? 0) / 50; // -1..1
  const gShad = (adj.gradeShadowsTint ?? 0) / 50; // -1 cool teal .. +1 warm amber
  const gMid = (adj.gradeMidtonesWarmth ?? 0) / 50; // -1 cool/green .. +1 warm/magenta
  const gHigh = (adj.gradeHighlightsTint ?? 0) / 50; // -1 cool blue .. +1 warm gold
  const filterId: PhotoFilterId = adj.filter;
  const fi = Math.max(0, Math.min(1, (adj.filterIntensity ?? 100) / 100));

  for (let i = 0; i < d.length; i += 4) {
    const oR = d[i];
    const oG = d[i + 1];
    const oB = d[i + 2];
    let r = oR;
    let g = oG;
    let b = oB;

    // 1. Filmic preset curves & split toning
    if (fi > 0.001 && filterId !== 'none') {
      let fr = r;
      let fg = g;
      let fb = b;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (filterId === 'bw') {
        const gray = clamp255((0.299 * r + 0.587 * g + 0.114 * b - 128) * 1.14 + 128);
        fr = gray;
        fg = gray;
        fb = gray;
      } else if (filterId === 'vintage') {
        fr = r * 0.393 + g * 0.769 + b * 0.189;
        fg = r * 0.349 + g * 0.686 + b * 0.168;
        fb = r * 0.272 + g * 0.534 + b * 0.131;
      } else if (filterId === 'vibrant') {
        const avg = (r + g + b) / 3;
        fr = avg + (r - avg) * 1.45;
        fg = avg + (g - avg) * 1.45;
        fb = avg + (b - avg) * 1.45;
      } else if (filterId === 'fade') {
        // Lifted matte blacks + gently rolled highlights
        fr = 28 + r * 0.82;
        fg = 26 + g * 0.82;
        fb = 30 + b * 0.8;
      } else if (filterId === 'tealorange') {
        // Classic cinema split tone: cool teal shadows, warm amber highlights
        const sWeight = (1 - lum) * (1 - lum);
        const hWeight = lum * lum;
        fr = r - sWeight * 22 + hWeight * 34;
        fg = g + sWeight * 10 + hWeight * 8;
        fb = b + sWeight * 28 - hWeight * 24;
      } else if (filterId === 'kodak') {
        // Kodak Gold emulation: warm midtones, rich yellows, lifted cyan shadows
        fr = r * 1.06 + 8;
        fg = g * 1.02 + 2;
        fb = b * 0.88 + (1 - lum) * 14;
      } else if (filterId === 'fujifilm') {
        // Fujifilm emulation: lush greens, crisp cool shadows, subtle magenta highlight roll
        fr = r * 0.98 + lum * 6;
        fg = g * 1.05 + (1 - lum) * 4;
        fb = b * 1.04 + (1 - lum) * 12;
      } else if (filterId === 'cinematic') {
        fr = r * 0.98 + 4;
        fg = g * 0.96 + 2;
        fb = b * 0.9 + (1 - lum) * 18;
      } else if (filterId === 'warm') {
        fr = r * 1.1;
        fg = g * 1.02;
        fb = b * 0.86;
      } else if (filterId === 'cool') {
        fr = r * 0.9;
        fg = g * 1.01;
        fb = b * 1.12;
      }

      r = oR + (fr - oR) * fi;
      g = oG + (fg - oG) * fi;
      b = oB + (fb - oB) * fi;
    }

    // 2. Shadows & Highlights (precomputed LUT luminance masks)
    const needShadowsHighlights = shadows !== 0 || highlights !== 0;
    const needGrade = gShad !== 0 || gMid !== 0 || gHigh !== 0;
    if (needShadowsHighlights || needGrade) {
      const lumIdx = clamp255(0.299 * r + 0.587 * g + 0.114 * b) | 0;
      if (shadows !== 0) {
        const shift = shadows * 58 * SHADOW_MASK_LUT[lumIdx];
        r += shift;
        g += shift;
        b += shift;
      }
      if (highlights !== 0) {
        const shift = highlights * 58 * HIGHLIGHT_MASK_LUT[lumIdx];
        r += shift;
        g += shift;
        b += shift;
      }

      // 2b. 3-way cinematic Color Grading (Shadows / Midtones / Highlights balance)
      if (needGrade) {
        if (gShad !== 0) {
          const wS = GRADE_SHADOW_LUT[lumIdx];
          r += gShad * 28 * wS;
          g -= gShad * 6 * wS;
          b -= gShad * 30 * wS;
        }
        if (gMid !== 0) {
          const wM = GRADE_MID_LUT[lumIdx];
          r += gMid * 24 * wM;
          g += gMid * 6 * wM;
          b -= gMid * 24 * wM;
        }
        if (gHigh !== 0) {
          const wH = HIGHLIGHT_MASK_LUT[lumIdx];
          r += gHigh * 30 * wH;
          g += gHigh * 12 * wH;
          b -= gHigh * 28 * wH;
        }
      }
    }

    // 3. Vibrance (smart saturation: boosts muted colors more than already saturated ones)
    if (vibrance !== 0) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const avg = (r + g + b) / 3;
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const amt = vibrance * (1 - sat) * 1.15;
      r = avg + (r - avg) * (1 + amt);
      g = avg + (g - avg) * (1 + amt);
      b = avg + (b - avg) * (1 + amt);
    }

    d[i] = clamp255(r);
    d[i + 1] = clamp255(g);
    d[i + 2] = clamp255(b);
  }

  // 4. Sharpen (fast 3x3 unsharp kernel)
  const sharpenAmt = ((adj.sharpen ?? 0) / 100) * 1.1;
  if (sharpenAmt > 0.01 && w > 2 && h > 2) {
    const src = new Uint8ClampedArray(d);
    const stride = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * stride + x * 4;
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avg =
            (src[idx - 4 + c] +
              src[idx + 4 + c] +
              src[idx - stride + c] +
              src[idx + stride + c]) *
            0.25;
          d[idx + c] = clamp255(center + (center - avg) * sharpenAmt * 2.2);
        }
      }
    }
  }
}

// Small LRU cache for processed clip images so static frames stay at 60fps
const clipFxCache = new Map<string, HTMLCanvasElement>();
const MAX_CACHE_ENTRIES = 16;

export function getPixelAdjustedSource(
  cacheId: string,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  adj: PhotoAdjustments,
  isVideo: boolean
): CanvasImageSource {
  if (!needsPixelAdjustmentPass(adj)) return source;

  // Cap processing dimensions for live responsiveness while preserving crisp detail
  const maxDim = isVideo ? 720 : 1440;
  const scale = Math.max(srcW, srcH) > maxDim ? maxDim / Math.max(srcW, srcH) : 1;
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const key = isVideo
    ? ''
    : `${cacheId}|${w}x${h}|${adj.filter}|${adj.filterIntensity ?? 100}|${adj.vibrance ?? 0}|${adj.shadows ?? 0}|${adj.highlights ?? 0}|${adj.sharpen ?? 0}|${adj.gradeShadowsTint ?? 0}|${adj.gradeMidtonesWarmth ?? 0}|${adj.gradeHighlightsTint ?? 0}`;

  if (key && clipFxCache.has(key)) {
    const cached = clipFxCache.get(key)!;
    // Refresh true LRU order
    clipFxCache.delete(key);
    clipFxCache.set(key, cached);
    return cached;
  }

  let out: HTMLCanvasElement;
  if (key) {
    out = document.createElement('canvas');
  } else {
    out = tempClipCanvas;
  }
  if (out.width !== w || out.height !== h) {
    out.width = w;
    out.height = h;
  }
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return source;
  ctx.drawImage(source, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  applyPixelAdjustmentsToImageData(data, adj);
  ctx.putImageData(data, 0, 0);

  if (key) {
    if (clipFxCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = clipFxCache.keys().next().value;
      if (oldest) clipFxCache.delete(oldest);
    }
    clipFxCache.set(key, out);
  }
  return out;
}

const tempClipCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : ({} as HTMLCanvasElement);
let fxScratchA: HTMLCanvasElement | null = null;
let fxScratchB: HTMLCanvasElement | null = null;

function ensureScratch(which: 'a' | 'b', w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  let c = which === 'a' ? fxScratchA : fxScratchB;
  if (!c) {
    c = document.createElement('canvas');
    if (which === 'a') fxScratchA = c;
    else fxScratchB = c;
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.clearRect(0, 0, w, h);
  return [c, ctx];
}

// ==================== GLOBAL PRO EFFECTS POST-PASS ====================

export function hasActiveProEffects(fx: ProEffectsSettings | undefined): boolean {
  if (!fx) return false;
  return (
    fx.portraitBlur > 0 ||
    fx.tiltShift > 0 ||
    fx.glow > 0 ||
    fx.duotone > 0 ||
    fx.chromatic > 0 ||
    fx.pixelate > 0 ||
    fx.posterize > 0 ||
    fx.grain > 0
  );
}

/**
 * Applies combinable professional post-processing effects directly onto the rendered frame.
 * Every effect safely stacks and scales cleanly with both preview and 1080p export sizes.
 */
export function applyProEffectsPostPass(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fx: ProEffectsSettings | undefined,
  t: number
): void {
  if (!fx || !hasActiveProEffects(fx) || width <= 0 || height <= 0) return;
  const srcCanvas = ctx.canvas;

  // 1. Pixelate (mosaic downscale/upscale)
  if (fx.pixelate > 0) {
    const block = Math.max(2, Math.round(2 + (fx.pixelate / 100) * 28 * (Math.min(width, height) / 720)));
    const sw = Math.max(4, Math.round(width / block));
    const sh = Math.max(4, Math.round(height / block));
    const s = ensureScratch('a', sw, sh);
    if (s) {
      const [sc, sctx] = s;
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(srcCanvas, 0, 0, sw, sh);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sc, 0, 0, width, height);
      ctx.restore();
    }
  }

  // 2. Posterize + Duotone (single combined ImageData pass on downscaled buffer when possible)
  if (fx.posterize > 0 || fx.duotone > 0) {
    const maxPx = 960;
    const scale = Math.max(width, height) > maxPx ? maxPx / Math.max(width, height) : 1;
    const pw = Math.max(1, Math.round(width * scale));
    const ph = Math.max(1, Math.round(height * scale));
    const s = ensureScratch('a', pw, ph);
    if (s) {
      const [sc, sctx] = s;
      sctx.drawImage(srcCanvas, 0, 0, pw, ph);
      const img = sctx.getImageData(0, 0, pw, ph);
      const d = img.data;
      const postMix = fx.posterize / 100;
      const levels = Math.max(2, Math.round(14 - postMix * 11));
      const step = 255 / (levels - 1);
      const duoMix = fx.duotone / 100;
      const darkRgb = hexToRgb(fx.duotoneDark || '#0f172a');
      const lightRgb = hexToRgb(fx.duotoneLight || '#38bdf8');

      for (let i = 0; i < d.length; i += 4) {
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];

        if (duoMix > 0.001) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const dr = darkRgb[0] + (lightRgb[0] - darkRgb[0]) * lum;
          const dg = darkRgb[1] + (lightRgb[1] - darkRgb[1]) * lum;
          const db = darkRgb[2] + (lightRgb[2] - darkRgb[2]) * lum;
          r = r + (dr - r) * duoMix;
          g = g + (dg - g) * duoMix;
          b = b + (db - b) * duoMix;
        }

        if (postMix > 0.001) {
          const pr = Math.round(r / step) * step;
          const pg = Math.round(g / step) * step;
          const pb = Math.round(b / step) * step;
          r = r + (pr - r) * postMix;
          g = g + (pg - g) * postMix;
          b = b + (pb - b) * postMix;
        }

        d[i] = clamp255(r);
        d[i + 1] = clamp255(g);
        d[i + 2] = clamp255(b);
      }
      sctx.putImageData(img, 0, 0);
      ctx.drawImage(sc, 0, 0, width, height);
    }
  }

  // 3. Portrait Blur (radial focus mask: sharp center, blurred outer background)
  if (fx.portraitBlur > 0) {
    const blurPx = Math.max(2, (fx.portraitBlur / 100) * 18 * (Math.min(width, height) / 720));
    const s = ensureScratch('a', width, height);
    if (s) {
      const [sc, sctx] = s;
      sctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      sctx.drawImage(srcCanvas, 0, 0, width, height);
      sctx.filter = 'none';
      // Punch soft transparent hole in center
      sctx.globalCompositeOperation = 'destination-out';
      const rInner = Math.min(width, height) * 0.22;
      const rOuter = Math.max(width, height) * 0.56;
      const g = sctx.createRadialGradient(width / 2, height * 0.48, rInner, width / 2, height * 0.48, rOuter);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, width, height);
      sctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sc, 0, 0);
    }
  }

  // 4. Tilt-Shift (horizontal miniature focus band)
  if (fx.tiltShift > 0) {
    const blurPx = Math.max(2, (fx.tiltShift / 100) * 16 * (Math.min(width, height) / 720));
    const s = ensureScratch('a', width, height);
    if (s) {
      const [sc, sctx] = s;
      sctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      sctx.drawImage(srcCanvas, 0, 0, width, height);
      sctx.filter = 'none';
      sctx.globalCompositeOperation = 'destination-out';
      const lg = sctx.createLinearGradient(0, 0, 0, height);
      lg.addColorStop(0, 'rgba(0,0,0,0)');
      lg.addColorStop(0.28, 'rgba(0,0,0,1)');
      lg.addColorStop(0.72, 'rgba(0,0,0,1)');
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = lg;
      sctx.fillRect(0, 0, width, height);
      sctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sc, 0, 0);
    }
  }

  // 5. Glow / Bloom (screen-blended soft bright pass)
  if (fx.glow > 0) {
    const amt = fx.glow / 100;
    const blurPx = Math.max(6, (8 + amt * 26) * (Math.min(width, height) / 720));
    const s = ensureScratch('a', width, height);
    if (s) {
      const [sc, sctx] = s;
      sctx.filter = `blur(${blurPx.toFixed(1)}px) brightness(${(1.05 + amt * 0.35).toFixed(2)})`;
      sctx.drawImage(srcCanvas, 0, 0, width, height);
      sctx.filter = 'none';
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.65, amt * 0.55);
      ctx.drawImage(sc, 0, 0);
      ctx.restore();
    }
  }

  // 6. Glitch / Chromatic Aberration (RGB horizontal split + subtle scanline slice)
  if (fx.chromatic > 0) {
    const amt = fx.chromatic / 100;
    const shift = Math.max(1, amt * 18 * (width / 720));
    const s = ensureScratch('b', width, height);
    if (s) {
      const [sc, sctx] = s;
      sctx.drawImage(srcCanvas, 0, 0, width, height);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.6, 0.25 + amt * 0.35);
      ctx.drawImage(sc, -shift, 0);
      ctx.drawImage(sc, shift, 0);
      ctx.restore();

      // Color tint fringe bands
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = `rgba(255, 0, 85, ${(amt * 0.14).toFixed(3)})`;
      ctx.fillRect(-shift, 0, Math.min(shift * 2, width), height);
      ctx.fillStyle = `rgba(0, 235, 255, ${(amt * 0.14).toFixed(3)})`;
      ctx.fillRect(width - Math.min(shift * 2, width), 0, Math.min(shift * 2, width), height);

      // Periodic glitch slice jump
      if (amt > 0.2) {
        const seed = Math.floor(t * 14);
        const slices = 3;
        for (let k = 0; k < slices; k++) {
          const rnd = Math.sin(seed * 31.7 + k * 91.3) * 43758.5453;
          const f = rnd - Math.floor(rnd);
          const sy = Math.floor(f * height);
          const sh = Math.max(6, Math.floor((0.02 + (k % 2) * 0.025) * height));
          const offX = (f - 0.5) * shift * 3.2;
          ctx.drawImage(sc, 0, sy, width, sh, offX, sy, width, sh);
        }
      }
      ctx.restore();
    }
  }

  // 7. Film Grain / Noise (cached tiled animated noise overlay)
  if (fx.grain > 0) {
    const ox = Math.floor((t * 137) % 256);
    const oy = Math.floor((t * 211) % 256);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = Math.min(0.45, (fx.grain / 100) * 0.42);
    let pat = grainPatternCache.get(ctx);
    if (pat === undefined) {
      pat = ctx.createPattern(getGrainTile(), 'repeat');
      grainPatternCache.set(ctx, pat);
    }
    if (pat) {
      ctx.translate(-ox, -oy);
      ctx.fillStyle = pat;
      ctx.fillRect(ox, oy, width, height);
    }
    ctx.restore();
  }
}
