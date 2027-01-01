import type {
  LoadedAudioTrack,
  PhotoItem,
  ProjectSettings,
  SlideState,
} from '../types/editor';
import { sampleAudioEnergy } from './audio';
import { drawAudioVisualizer, drawEffectsLayer } from './effects';
import {
  applyProEffectsPostPass,
  getPixelAdjustedSource,
  needsPixelAdjustmentPass,
} from './imageFx';
import { CAPTION_FONT_CSS, PALETTES, PHOTO_FILTERS } from './palettes';
import { buildTimelineSegments, getSlideState, getTotalDuration } from './timeline';
import { renderWebGLTransition } from './webglTransitions';

const CAPTION_FADE_OUT = 0.4;
const DEV_YEAR = '2026';

export interface RenderAssets {
  bgImage?: HTMLImageElement | null;
  watermarkImage?: HTMLImageElement | null;
  introImage?: HTMLImageElement | null;
  outroImage?: HTMLImageElement | null;
  audioTrack?: LoadedAudioTrack | null;
}

export interface RenderOptions {
  /** Render raw untouched media without filters, color grading, or pro effects (for Before/After compare) */
  bypassFx?: boolean;
}

let activeBypassFx = false;
let transFromCanvas: HTMLCanvasElement | null = null;
let transToCanvas: HTMLCanvasElement | null = null;

function ensureTransScratch(which: 'from' | 'to', w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  let c = which === 'from' ? transFromCanvas : transToCanvas;
  if (!c) {
    c = document.createElement('canvas');
    if (which === 'from') transFromCanvas = c;
    else transToCanvas = c;
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, w, h);
  return [c, ctx];
}

function getKenBurnsAmount(settings: ProjectSettings): number {
  if (settings.kenBurns === 'off') return 0;
  if (settings.kenBurns === 'strong') return 0.18;
  return 0.09;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildPhotoFilterCss(photo: PhotoItem): string {
  if (activeBypassFx) return 'none';
  const adj = photo.adjustments;
  const skipCssPreset = needsPixelAdjustmentPass(adj);
  const preset = skipCssPreset ? '' : (PHOTO_FILTERS.find((f) => f.id === adj.filter)?.css ?? '');
  const parts: string[] = [];
  if (preset) parts.push(preset);

  const combinedBrightness = Math.max(20, (adj.brightness ?? 100) + (adj.exposure ?? 0));
  if (combinedBrightness !== 100) parts.push(`brightness(${combinedBrightness}%)`);

  const contrast = adj.contrast ?? 100;
  if (contrast !== 100) parts.push(`contrast(${contrast}%)`);

  const temp = adj.temperature ?? 0;
  const saturation = Math.max(0, (adj.saturation ?? 100) + (temp < 0 ? Math.min(20, -temp * 0.35) : 0));
  if (saturation !== 100) parts.push(`saturate(${Math.round(saturation)}%)`);

  const sepiaBase = adj.sepia ?? 0;
  const tempSepia = temp > 0 ? Math.round(temp * 0.7) : 0;
  const totalSepia = Math.min(100, sepiaBase + tempSepia);
  if (totalSepia > 0) parts.push(`sepia(${totalSepia}%)`);

  const tempHue = temp > 0 ? -temp * 0.25 : -temp * 0.45;
  const totalHue = Math.round((adj.hueRotate ?? 0) + tempHue);
  if (totalHue !== 0) parts.push(`hue-rotate(${totalHue}deg)`);

  const blur = adj.blur ?? 0;
  if (blur > 0) parts.push(`blur(${blur}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function getDrawableSource(photo: PhotoItem): {
  source: CanvasImageSource;
  nw: number;
  nh: number;
} | null {
  if (
    photo.mediaType === 'video' &&
    photo.videoEl &&
    photo.videoEl.readyState >= 2 &&
    photo.videoEl.videoWidth > 0 &&
    photo.videoEl.videoHeight > 0
  ) {
    return {
      source: photo.videoEl,
      nw: photo.videoEl.videoWidth,
      nh: photo.videoEl.videoHeight,
    };
  }
  const img = photo.image;
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  if (!nw || !nh) return null;
  return { source: img, nw, nh };
}

function drawImageTransformed(
  ctx: CanvasRenderingContext2D,
  photo: PhotoItem,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  panRatioX = 0,
  forceBlurBg = false
): void {
  const drawable = getDrawableSource(photo);
  if (!drawable || dw <= 0 || dh <= 0) return;
  const { nw, nh } = drawable;
  const source = activeBypassFx
    ? drawable.source
    : getPixelAdjustedSource(
        photo.id,
        drawable.source,
        nw,
        nh,
        photo.adjustments,
        photo.mediaType === 'video'
      );

  const adj = photo.adjustments;
  const cropMul = Math.max(1, (adj.cropZoom ?? 100) / 100);
  const combinedZoom = Math.max(1, zoom) * cropMul;
  const isRotated90 = adj.rotation === 90 || adj.rotation === 270;
  const effW = isRotated90 ? nh : nw;
  const effH = isRotated90 ? nw : nh;
  const imgAspect = effW / effH;
  const areaAspect = dw / dh;
  const useBlurBg = forceBlurBg || adj.fitMode === 'blur-bg';
  const filterStr = buildPhotoFilterCss(photo);

  const clipAlpha = Math.max(0.05, Math.min(1, (adj.opacity ?? 100) / 100));
  const panPctX = (adj.panX ?? 0) / 100;
  const panPctY = (adj.panY ?? 0) / 100;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();

  const isWideOverflow = imgAspect > areaAspect;
  if (useBlurBg) {
    // Draw zoomed blurred background so media fills 9:16 cleanly without cropping
    ctx.save();
    ctx.filter = filterStr === 'none' ? 'blur(26px) brightness(0.58)' : `${filterStr} blur(26px) brightness(0.58)`;
    ctx.globalAlpha *= clipAlpha;
    const bgScale = Math.max(dw / effW, dh / effH) * 1.18;
    ctx.translate(dx + dw / 2, dy + dh / 2);
    if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
    if (adj.flipH) ctx.scale(-1, 1);
    ctx.drawImage(source, (-nw * bgScale) / 2, (-nh * bgScale) / 2, nw * bgScale, nh * bgScale);
    ctx.restore();

    // Draw sharp complete foreground fitted cleanly inside container
    const fgScale = Math.min(dw / effW, dh / effH) * combinedZoom;
    const fgDrawW = nw * fgScale;
    const fgDrawH = nh * fgScale;
    const fgEffW = effW * fgScale;
    const fgEffH = effH * fgScale;
    const fgMaxX = Math.max(0, (fgEffW - dw) / 2);
    const fgMaxY = Math.max(0, (fgEffH - dh) / 2);
    const fgShiftX =
      fgMaxX > 0 ? Math.max(-fgMaxX, Math.min(fgMaxX, panPctX * fgMaxX - panRatioX * fgMaxX)) : panPctX * dw * 0.15;
    const fgShiftY =
      fgMaxY > 0 ? Math.max(-fgMaxY, Math.min(fgMaxY, panPctY * fgMaxY)) : panPctY * dh * 0.15;
    const showDepth = Math.abs(imgAspect - areaAspect) > 0.06 && combinedZoom <= 1.05;

    ctx.save();
    ctx.filter = filterStr;
    ctx.globalAlpha *= clipAlpha;
    ctx.translate(dx + dw / 2 + fgShiftX, dy + dh / 2 + fgShiftY);
    if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
    if (adj.flipH) ctx.scale(-1, 1);
    if (showDepth) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = Math.max(12, Math.min(36, Math.min(dw, dh) * 0.04));
      ctx.shadowOffsetY = 6;
    }
    ctx.drawImage(source, -fgDrawW / 2, -fgDrawH / 2, fgDrawW, fgDrawH);
    ctx.restore();
    ctx.restore();
    return;
  }

  // Standard cover mode respecting focal point, zoom, cropZoom, exact panX/panY bounds (no black bars), rotation, flip, and color filters
  ctx.filter = filterStr;
  ctx.globalAlpha *= clipAlpha;
  const baseScale = Math.max(dw / effW, dh / effH) * combinedZoom;
  const drawW = nw * baseScale;
  const drawH = nh * baseScale;

  const maxShiftX = Math.max(0, (effW * baseScale - dw) / 2);
  const maxShiftY = Math.max(0, (effH * baseScale - dh) / 2);

  let baseShiftY = 0;
  if (!isWideOverflow || maxShiftY > 0) {
    if (adj.focalPoint === 'top') baseShiftY = maxShiftY * 0.85;
    else if (adj.focalPoint === 'bottom') baseShiftY = -maxShiftY * 0.85;
  }

  const rawShiftX = -panRatioX * maxShiftX + panPctX * maxShiftX;
  const rawShiftY = baseShiftY + panPctY * maxShiftY;
  const shiftX = Math.max(-maxShiftX, Math.min(maxShiftX, rawShiftX));
  const shiftY = Math.max(-maxShiftY, Math.min(maxShiftY, rawShiftY));

  ctx.translate(dx + dw / 2 + shiftX, dy + dh / 2 + shiftY);
  if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
  if (adj.flipH) ctx.scale(-1, 1);
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawFullBleedBackdrop(
  ctx: CanvasRenderingContext2D,
  photo: PhotoItem,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom: number,
  filterCss: string
): void {
  const drawable = getDrawableSource(photo);
  if (!drawable || dw <= 0 || dh <= 0) return;
  const { source, nw, nh } = drawable;
  const adj = photo.adjustments;
  const isRotated90 = adj.rotation === 90 || adj.rotation === 270;
  const effW = isRotated90 ? nh : nw;
  const effH = isRotated90 ? nw : nh;
  const scale = Math.max(dw / effW, dh / effH) * Math.max(1, zoom);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.filter = filterCss;
  ctx.translate(dx + dw / 2, dy + dh / 2);
  if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
  if (adj.flipH) ctx.scale(-1, 1);
  ctx.drawImage(source, (-nw * scale) / 2, (-nh * scale) / 2, nw * scale, nh * scale);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let i = 0;
  while (i < words.length && lines.length < maxLines - 1) {
    let line = words[i++];
    while (i < words.length) {
      const next = `${line} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) {
        line = next;
        i++;
      } else break;
    }
    lines.push(line);
  }
  if (i < words.length) {
    let rest = words.slice(i).join(' ');
    if (ctx.measureText(rest).width > maxWidth) {
      while (rest.length > 1 && ctx.measureText(`${rest}…`).width > maxWidth) {
        rest = rest.slice(0, -1).trimEnd();
      }
      rest = `${rest}…`;
    }
    lines.push(rest);
  }
  return lines;
}

function hexGlow(hex: string, alpha = 0.55): string {
  if (hex.startsWith('#') && hex.length === 7) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(0, 229, 255, ${alpha})`;
}

interface LayoutMetrics {
  width: number;
  height: number;
  minDim: number;
  s: number;
  isLandscape: boolean;
  isSquare: boolean;
  titleY: number;
  topClear: number;
  availableH: number;
  stageCenterY: number;
  captionTopY: number;
  badgeCenterY: number;
}

function getLayoutMetrics(width: number, height: number, settings: ProjectSettings): LayoutMetrics {
  const aspect = width / height;
  const isLandscape = aspect > 1.2;
  const isSquare = aspect >= 0.85 && aspect <= 1.2;
  const minDim = Math.min(width, height);
  const s = minDim / 1080;

  const titleY = settings.showBrandTitle ? (isLandscape ? height * 0.08 : height * 0.072) : 0;
  const topClear = settings.showBrandTitle ? titleY + height * 0.048 : height * 0.024;
  const bottomReserve =
    (settings.showCaptions && settings.captionStyle.position === 'bottom' ? height * 0.1 : 0) +
    (settings.showProjectBadge ? height * 0.08 : 0) +
    height * 0.022;

  const availableH = Math.max(height * 0.5, height - topClear - bottomReserve);
  const stageCenterY = topClear + availableH * 0.5;
  const captionTopY = topClear + availableH + height * 0.01;
  const badgeCenterY = Math.min(height - height * 0.068, height - height * 0.068);

  return { width, height, minDim, s, isLandscape, isSquare, titleY, topClear, availableH, stageCenterY, captionTopY, badgeCenterY };
}

function drawAnimatedBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  styleId: NonNullable<ProjectSettings['background']['animatedStyle']>,
  t: number
): void {
  const minD = Math.min(width, height);
  const maxD = Math.max(width, height);

  if (styleId === 'nebula') {
    ctx.fillStyle = '#070514';
    ctx.fillRect(0, 0, width, height);
    const clouds = [
      { cx: 0.3 + Math.sin(t * 0.35) * 0.18, cy: 0.35 + Math.cos(t * 0.28) * 0.14, r: 0.62, c: 'rgba(139, 92, 246, 0.32)' },
      { cx: 0.72 + Math.cos(t * 0.26) * 0.16, cy: 0.62 + Math.sin(t * 0.31) * 0.15, r: 0.58, c: 'rgba(236, 72, 153, 0.24)' },
      { cx: 0.5 + Math.sin(t * 0.22 + 2) * 0.22, cy: 0.5 + Math.cos(t * 0.39 + 1) * 0.2, r: 0.5, c: 'rgba(6, 182, 212, 0.22)' },
    ];
    for (const cl of clouds) {
      const g = ctx.createRadialGradient(cl.cx * width, cl.cy * height, 0, cl.cx * width, cl.cy * height, maxD * cl.r);
      g.addColorStop(0, cl.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
    for (let i = 0; i < 42; i++) {
      const sx = (((Math.sin(i * 91.7 + 17.3) * 43758.5453) % 1) + 1) % 1 * width;
      const sy = (((Math.sin(i * 213.1 + 41.9) * 43758.5453) % 1) + 1) % 1 * height;
      const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1 + (i % 4) * 0.5) + i));
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, (1 + (i % 3) * 0.7) * (minD / 720)), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (styleId === 'waves') {
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, '#070812');
    base.addColorStop(1, '#120b24');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    const layers = [
      { y: 0.42, amp: 0.06, freq: 2.2, speed: 0.7, color: 'rgba(124, 58, 237, 0.28)' },
      { y: 0.55, amp: 0.075, freq: 1.7, speed: -0.55, color: 'rgba(236, 72, 153, 0.22)' },
      { y: 0.68, amp: 0.065, freq: 2.6, speed: 0.9, color: 'rgba(6, 182, 212, 0.24)' },
      { y: 0.82, amp: 0.05, freq: 3.1, speed: -0.8, color: 'rgba(56, 189, 248, 0.18)' },
    ];
    for (const l of layers) {
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(0, height);
      const steps = 32;
      for (let i = 0; i <= steps; i++) {
        const rx = i / steps;
        const wy =
          l.y * height +
          Math.sin(rx * Math.PI * 2 * l.freq + t * l.speed) * height * l.amp +
          Math.cos(rx * Math.PI * l.freq - t * l.speed * 0.6) * height * (l.amp * 0.45);
        ctx.lineTo(rx * width, wy);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (styleId === 'gold2027') {
    const base = ctx.createRadialGradient(width * 0.5, height * 0.55, 0, width * 0.5, height * 0.55, maxD * 0.78);
    base.addColorStop(0, '#241a0a');
    base.addColorStop(0.55, '#0e0a16');
    base.addColorStop(1, '#05040a');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 24; i++) {
      const seedX = (((Math.sin(i * 127.1 + 31.7) * 43758.5453) % 1) + 1) % 1;
      const speed = 0.06 + (i % 5) * 0.018;
      const y = (1 - (((t * speed + i * 0.17) % 1) + 1) % 1) * (height * 1.15) - height * 0.08;
      const x = (seedX + Math.sin(t * 0.7 + i) * 0.04) * width;
      const r = (minD * (0.012 + (i % 4) * 0.014));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(255, 243, 196, 0.55)' : 'rgba(234, 179, 56, 0.38)');
      g.addColorStop(1, 'rgba(234, 179, 56, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (styleId === 'sunsetflow') {
    const shift = Math.sin(t * 0.45) * 0.12;
    const g = ctx.createLinearGradient(0, height * (0.1 + shift), width, height * (0.95 - shift));
    g.addColorStop(0, '#1a0c24');
    g.addColorStop(0.42, '#7f1d42');
    g.addColorStop(0.74, '#c2410c');
    g.addColorStop(1, '#f59e0b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    const sunY = height * (0.64 + Math.sin(t * 0.5) * 0.05);
    const sun = ctx.createRadialGradient(width * 0.5, sunY, 0, width * 0.5, sunY, minD * 0.48);
    sun.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
    sun.addColorStop(0.5, 'rgba(251, 146, 60, 0.16)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (styleId === 'oceanflow') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#041f2e');
    bg.addColorStop(0.5, '#07354b');
    bg.addColorStop(1, '#04121f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 5; i++) {
      const rx = ((i + 0.5) / 5 + Math.sin(t * 0.35 + i * 1.6) * 0.08) * width;
      const rayW = width * 0.2;
      const rg = ctx.createLinearGradient(rx, 0, rx + Math.sin(t * 0.4 + i) * width * 0.08, height * 0.85);
      rg.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
      rg.addColorStop(0.6, 'rgba(52, 211, 153, 0.07)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx - rayW * 0.4, 0);
      ctx.lineTo(rx + rayW * 0.4, 0);
      ctx.lineTo(rx + rayW * 1.1, height);
      ctx.lineTo(rx - rayW * 0.9, height);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  // Default: 'aurora'
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#030b14');
  sky.addColorStop(0.55, '#081b2a');
  sky.addColorStop(1, '#0b1024');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const ribbons = [
    { y: 0.32, c1: 'rgba(16, 185, 129, 0.34)', c2: 'rgba(6, 182, 212, 0.05)', freq: 1.5, spd: 0.55 },
    { y: 0.48, c1: 'rgba(6, 182, 212, 0.28)', c2: 'rgba(139, 92, 246, 0.06)', freq: 2.1, spd: -0.45 },
    { y: 0.66, c1: 'rgba(139, 92, 246, 0.25)', c2: 'rgba(16, 185, 129, 0.04)', freq: 1.2, spd: 0.38 },
  ];
  for (const r of ribbons) {
    const cx = width * (0.5 + Math.sin(t * r.spd) * 0.16);
    const cy = height * r.y;
    const rad = maxD * 0.58;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, r.c1);
    g.addColorStop(0.55, r.c2);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.4, 0.52 + Math.sin(t * r.freq) * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: ProjectSettings,
  assets: RenderAssets,
  t = 0
): void {
  const palette = PALETTES[settings.palette];
  const bg = settings.background;

  if (bg.mode === 'solid') {
    ctx.fillStyle = bg.solidColor || '#0d1017';
    ctx.fillRect(0, 0, width, height);
  } else if (bg.mode === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, bg.gradientStart || '#14182a');
    grad.addColorStop(1, bg.gradientEnd || '#2e1635');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bg.mode === 'animated') {
    drawAnimatedBackground(ctx, width, height, bg.animatedStyle ?? 'aurora', t);
    return;
  } else if (bg.mode === 'image' && assets.bgImage) {
    const img = assets.bgImage;
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    const scale = Math.max(width / nw, height / nh);
    ctx.save();
    ctx.filter = 'brightness(0.55) blur(4px)';
    ctx.drawImage(img, (width - nw * scale) / 2, (height - nh * scale) / 2, nw * scale, nh * scale);
    ctx.restore();
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, palette.bgStops[0]);
    bgGrad.addColorStop(0.5, palette.bgStops[1]);
    bgGrad.addColorStop(1, palette.bgStops[2]);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  const ambient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * 0.7);
  ambient.addColorStop(0, palette.ambientPrimary);
  ambient.addColorStop(0.5, palette.ambientSecondary);
  ambient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, width, height);
}

// ==================== STYLES ====================

function drawCarouselStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string,
  accentB: string
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const thetaStep = 360 / total;
  const rotationAngle = -slideState.effectiveIndex * thetaStep;
  const radius = layout.isLandscape ? layout.width * 0.34 : layout.width * 0.43;
  const heroTargetW = layout.isLandscape ? layout.width * 0.54 : layout.isSquare ? layout.width * 0.68 : layout.width * 0.8;
  const heroTargetH = layout.availableH * 0.86;
  const frontBoost = layout.isLandscape ? 1.65 : layout.isSquare ? 1.75 : 2.05;
  const baseW = heroTargetW / (1 + frontBoost);
  const baseH = heroTargetH / (1 + frontBoost);

  const cards = photos.map((_, i) => {
    const angleRad = ((thetaStep * i + rotationAngle) * Math.PI) / 180;
    const x = layout.width / 2 + Math.sin(angleRad) * radius;
    const z = Math.cos(angleRad) * radius;
    const baseScale = (z + radius * 2) / (radius * 3);
    let normAngle = ((angleRad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (normAngle > Math.PI) normAngle -= 2 * Math.PI;
    const maxBoostAngle = (thetaStep * Math.PI) / 180;
    const rawFront = Math.max(0, 1 - Math.abs(normAngle) / Math.max(0.0001, maxBoostAngle));
    const frontFactor = rawFront * rawFront * (3 - 2 * rawFront);
    const totalScale = baseScale * (1 + frontFactor * frontBoost);
    return { index: i, x, y: layout.stageCenterY, z, w: baseW * totalScale, h: baseH * totalScale, scale: totalScale, angleRad, frontFactor };
  });

  cards.sort((a, b) => a.z - b.z);
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  for (const card of cards) {
    const photo = photos[card.index];
    if (!photo) continue;
    const radiusPx = 18 * card.scale;
    const zoom = card.frontFactor > 0.55 ? 1 + kbProgress * kbAmount : 1;
    const panRatio = card.frontFactor > 0.55 && kbAmount > 0 ? (kbProgress - 0.5) * 0.5 * (card.index % 2 === 0 ? 1 : -1) : 0;

    ctx.save();
    ctx.translate(card.x, card.y);
    ctx.rotate(Math.sin(card.angleRad) * 0.065);
    ctx.globalAlpha = Math.min(1, 0.36 + card.scale * 0.55 + card.frontFactor * 0.32);
    ctx.shadowColor = card.frontFactor > 0.5 ? hexGlow(accentB) : hexGlow(accentA);
    ctx.shadowBlur = (16 + card.frontFactor * 36) * s;
    ctx.shadowOffsetY = 10 * s;
    drawRoundedRect(ctx, -card.w / 2, -card.h / 2, card.w, card.h, radiusPx);
    ctx.fillStyle = '#0e1118';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.save();
    drawRoundedRect(ctx, -card.w / 2, -card.h / 2, card.w, card.h, radiusPx);
    ctx.clip();
    drawImageTransformed(ctx, photo, -card.w / 2, -card.h / 2, card.w, card.h, zoom, panRatio);
    ctx.restore();

    const grad = ctx.createLinearGradient(-card.w / 2, -card.h / 2, card.w / 2, card.h / 2);
    grad.addColorStop(0, card.frontFactor > 0.5 ? accentB : 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, accentA);
    ctx.strokeStyle = grad;
    ctx.lineWidth = (2.2 + card.frontFactor * 2.2) * s;
    drawRoundedRect(ctx, -card.w / 2, -card.h / 2, card.w, card.h, radiusPx);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMosaicStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.stageCenterY;
  const currentIdx = slideState.currentPhotoIndex;
  const mainW = layout.isLandscape ? layout.width * 0.6 : layout.isSquare ? layout.width * 0.72 : layout.width * 0.8;
  const mainH = layout.isLandscape ? layout.availableH * 0.86 : layout.isSquare ? layout.availableH * 0.82 : layout.availableH * 0.84;
  const orbW = mainW * 0.3;
  const orbH = mainH * 0.32;
  const orbitRx = layout.isLandscape ? layout.width * 0.38 : layout.width * 0.36;
  const orbitRy = layout.isLandscape ? layout.availableH * 0.2 : layout.availableH * 0.26;
  const orbitCount = Math.min(3, Math.max(0, total - 1));

  const orbiters = Array.from({ length: orbitCount }, (_, k) => {
    const idx = (currentIdx + k + 1) % total;
    const rad = (((k / orbitCount) * 360 + t * 18) * Math.PI) / 180;
    return { idx, rad, depth: (Math.sin(rad) + 1) / 2 };
  }).sort((a, b) => a.depth - b.depth);

  for (const orb of orbiters) {
    const photo = photos[orb.idx];
    if (!photo) continue;
    const ox = cx + Math.cos(orb.rad) * orbitRx;
    const oy = cy + Math.sin(orb.rad) * orbitRy;
    const scale = 0.72 + orb.depth * 0.2;
    const w = orbW * scale;
    const h = orbH * scale;
    ctx.save();
    ctx.globalAlpha = 0.5 + orb.depth * 0.38;
    ctx.translate(ox, oy);
    ctx.rotate(Math.sin(orb.rad) * 0.1);
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 14 * s);
    ctx.save();
    ctx.clip();
    drawImageTransformed(ctx, photo, -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 2 * s;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 14 * s);
    ctx.stroke();
    ctx.restore();
  }

  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const popScale = (1 + Math.sin(t * 2.2) * 0.02) * (slideState.inTransition ? 0.92 + slideState.easedProgress * 0.08 : 1);
  const w = mainW * popScale;
  const h = mainH * popScale;
  const mainPhoto = photos[currentIdx];
  if (mainPhoto) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = hexGlow(accentB);
    ctx.shadowBlur = 42 * s;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 22 * s);
    ctx.fillStyle = '#0b0d12';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 22 * s);
    ctx.clip();
    drawImageTransformed(ctx, mainPhoto, -w / 2, -h / 2, w, h, 1 + kbProgress * kbAmount);
    ctx.restore();
    ctx.strokeStyle = accentB;
    ctx.lineWidth = 4.5 * s;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 22 * s);
    ctx.stroke();
    ctx.strokeStyle = accentA;
    ctx.lineWidth = 2 * s;
    drawRoundedRect(ctx, -w / 2 + 6 * s, -h / 2 + 6 * s, w - 12 * s, h - 12 * s, 17 * s);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPolaroidStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentB: string
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.stageCenterY;
  const current = slideState.currentPhotoIndex;
  const polaroidW = layout.isLandscape ? layout.width * 0.56 : layout.isSquare ? layout.width * 0.74 : layout.width * 0.84;
  const polaroidH = layout.isLandscape ? layout.availableH * 0.86 : layout.isSquare ? layout.availableH * 0.88 : layout.availableH * 0.82;
  const border = 16 * s;
  const bottomBorder = 64 * s;
  const wobble = Math.sin(t * 1.8) * 0.018;
  const floatY = Math.sin(t * 1.5) * 7 * s;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const transEase = slideState.inTransition ? slideState.easedProgress : 1;
  const spread = layout.isLandscape ? layout.width * 0.22 : layout.width * 0.13;

  const layers =
    total > 1
      ? [
          { idx: (current - 1 + total) % total, ox: -spread, oy: -18 * s, rot: -0.24, sc: 0.78, a: 0.72, cur: false },
          { idx: (current + 1) % total, ox: spread, oy: 22 * s, rot: 0.21, sc: 0.78, a: 0.72, cur: false },
          { idx: current, ox: 0, oy: (1 - transEase) * 28 * s, rot: -0.035, sc: 0.88 + transEase * 0.12, a: 1, cur: true },
        ]
      : [{ idx: 0, ox: 0, oy: 0, rot: -0.025, sc: 1, a: 1, cur: true }];

  layers.forEach((l, li) => {
    const photo = photos[l.idx];
    if (!photo) return;
    ctx.save();
    ctx.translate(cx + l.ox, cy + l.oy + (l.cur ? floatY : floatY * 0.45));
    ctx.rotate(l.rot + wobble * (li === 0 ? 0.65 : li === 1 ? -0.7 : 1));
    ctx.scale(l.sc, l.sc);
    ctx.globalAlpha = l.a;
    ctx.shadowColor = l.cur ? hexGlow(accentB) : 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = l.cur ? 38 * s : 30 * s;
    ctx.shadowOffsetY = 14 * s;
    ctx.fillStyle = '#f6f6ef';
    drawRoundedRect(ctx, -polaroidW / 2, -polaroidH / 2, polaroidW, polaroidH, 10 * s);
    ctx.fill();
    ctx.shadowBlur = 0;

    const px = -polaroidW / 2 + border;
    const py = -polaroidH / 2 + border;
    const pw = polaroidW - border * 2;
    const ph = polaroidH - border - bottomBorder;
    drawImageTransformed(ctx, photo, px, py, pw, ph, l.cur ? 1 + kbProgress * kbAmount : 1);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1.5 * s;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = '#262626';
    ctx.font = `italic 600 ${Math.round(28 * s)}px Fraunces, Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const raw = photo.caption.trim() || `#${l.idx + 1}`;
    ctx.fillText(raw.length > 22 ? `${raw.slice(0, 21)}…` : raw, 0, polaroidH / 2 - bottomBorder / 2);

    if (l.cur) {
      ctx.strokeStyle = accentB;
      ctx.lineWidth = 3 * s;
      drawRoundedRect(ctx, -polaroidW / 2, -polaroidH / 2, polaroidW, polaroidH, 10 * s);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawFilmStripStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentB: string
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const stripH = layout.isLandscape ? layout.availableH * 0.78 : layout.isSquare ? layout.availableH * 0.78 : layout.availableH * 0.72;
  const stripTop = layout.stageCenterY - stripH / 2;
  const stripBottom = stripTop + stripH;

  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, stripTop, layout.width, stripH);

  const photoH = stripH - 64 * s;
  const photoW = layout.isLandscape ? photoH * 1.25 : layout.isSquare ? photoH * 0.92 : Math.min(layout.width * 0.84, photoH * 0.76);
  const stepWidth = photoW + 24 * s;
  const photoY = stripTop + 32 * s;
  const continuousCenterX = layout.width / 2 - slideState.effectiveIndex * stepWidth;
  const holeSpacing = 56 * s;
  const holeOffset = ((continuousCenterX * 0.65 - t * 22 * s) % holeSpacing + holeSpacing) % holeSpacing;

  ctx.fillStyle = '#1b1f29';
  for (let x = holeOffset - holeSpacing; x < layout.width + holeSpacing; x += holeSpacing) {
    drawRoundedRect(ctx, x, stripTop + 12 * s, 24 * s, 18 * s, 4 * s);
    ctx.fill();
    drawRoundedRect(ctx, x, stripBottom - 30 * s, 24 * s, 18 * s, 4 * s);
    ctx.fill();
  }

  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const loopW = total * stepWidth;

  for (let wrap = -2; wrap <= 2; wrap++) {
    for (let i = 0; i < total; i++) {
      const photo = photos[i];
      if (!photo) continue;
      const cx = continuousCenterX + i * stepWidth + wrap * loopW;
      if (cx + photoW < -40 || cx - photoW > layout.width + 40) continue;
      const focus = 1 - Math.min(1, Math.abs(cx - layout.width / 2) / stepWidth);
      ctx.save();
      ctx.translate(cx, photoY + photoH / 2);
      ctx.scale(0.9 + focus * 0.14, 0.9 + focus * 0.14);
      ctx.globalAlpha = 0.55 + focus * 0.45;
      ctx.fillStyle = '#eceef2';
      drawRoundedRect(ctx, -photoW / 2 - 5 * s, -photoH / 2 - 5 * s, photoW + 10 * s, photoH + 10 * s, 6 * s);
      ctx.fill();
      drawImageTransformed(ctx, photo, -photoW / 2, -photoH / 2, photoW, photoH, focus > 0.6 ? 1 + kbProgress * kbAmount : 1);
      if (focus > 0.55) {
        ctx.strokeStyle = accentB;
        ctx.lineWidth = 4 * s;
        ctx.strokeRect(-photoW / 2, -photoH / 2, photoW, photoH);
      }
      ctx.restore();
    }
  }
}

function drawZoomFlashStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.stageCenterY;
  const baseW = layout.isLandscape ? layout.width * 0.76 : layout.isSquare ? layout.width * 0.82 : layout.width * 0.88;
  const baseH = layout.availableH * 0.88;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0.5;
  const scale = (1 + Math.sin(t * 2.0) * 0.025) * (slideState.inTransition ? 0.94 + slideState.easedProgress * 0.06 : 1);
  const w = baseW * scale;
  const h = baseH * scale;

  for (let r = 0; r < 3; r++) {
    const rp = (t * 0.48 + r * 0.333) % 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = (1 - rp) * 0.4;
    ctx.strokeStyle = r % 2 === 0 ? accentB : accentA;
    ctx.lineWidth = 2.6 * s;
    drawRoundedRect(ctx, -(w * (0.95 + rp * 0.45)) / 2, -(h * (0.95 + rp * 0.45)) / 2, w * (0.95 + rp * 0.45), h * (0.95 + rp * 0.45), 28 * s);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 1.1) * 0.012);
  ctx.shadowColor = hexGlow(accentB);
  ctx.shadowBlur = 44 * s;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 24 * s);
  ctx.fillStyle = '#0b0d12';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.save();
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 24 * s);
  ctx.clip();
  drawImageTransformed(ctx, photo, -w / 2, -h / 2, w, h, 1 + kbProgress * kbAmount);
  ctx.restore();
  ctx.strokeStyle = accentA;
  ctx.lineWidth = 4.5 * s;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 24 * s);
  ctx.stroke();
  ctx.strokeStyle = accentB;
  ctx.lineWidth = 2 * s;
  drawRoundedRect(ctx, -w / 2 + 6 * s, -h / 2 + 6 * s, w - 12 * s, h - 12 * s, 19 * s);
  ctx.stroke();
  ctx.restore();

  if (slideState.isPaused && slideState.timeInPhoto < 0.22) {
    ctx.fillStyle = `rgba(255,255,255,${(1 - slideState.timeInPhoto / 0.22) * 0.42})`;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }
}

function drawBlurredBackdropStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentB: string
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  // Full-bleed live blurred backdrop so there are no empty dark margins
  drawFullBleedBackdrop(ctx, photo, -40, -40, layout.width + 80, layout.height + 80, 1.12, 'blur(34px) brightness(0.55) saturate(1.18)');

  const w = layout.isLandscape ? layout.width * 0.86 : layout.width * 0.92;
  const h = layout.availableH * 0.9;
  const x = (layout.width - w) / 2;
  const y = layout.stageCenterY - h / 2;

  ctx.save();
  ctx.globalAlpha = slideState.inTransition ? 0.55 + 0.45 * Math.abs(slideState.easedProgress - 0.5) * 2 : 1;
  ctx.shadowColor = 'rgba(0,0,0,0.68)';
  ctx.shadowBlur = 44 * s;
  drawRoundedRect(ctx, x, y, w, h, 22 * s);
  ctx.fillStyle = '#0d1017';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 22 * s);
  ctx.clip();
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * (kbAmount * 0.7), 0, true);
  ctx.restore();

  ctx.strokeStyle = `${accentB}99`;
  ctx.lineWidth = 2.5 * s;
  drawRoundedRect(ctx, x, y, w, h, 22 * s);
  ctx.stroke();
  ctx.restore();
}

function drawCube3DStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string,
  accentB: string
): void {
  const s = layout.s;
  const w = layout.isLandscape ? layout.width * 0.76 : layout.width * 0.9;
  const h = layout.availableH * 0.9;
  const cx = layout.width / 2;
  const cy = layout.stageCenterY;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  if (!slideState.inTransition) {
    const p = photos[slideState.currentPhotoIndex];
    if (!p) return;
    ctx.save();
    ctx.translate(cx, cy);
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 20 * s);
    ctx.save();
    ctx.clip();
    drawImageTransformed(ctx, p, -w / 2, -h / 2, w, h, 1 + kbProgress * kbAmount);
    ctx.restore();
    ctx.strokeStyle = accentB;
    ctx.lineWidth = 4 * s;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 20 * s);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const prog = slideState.easedProgress;
  const fromPhoto = photos[slideState.fromIndex];
  const toPhoto = photos[slideState.toIndex];

  // Leaving face
  if (fromPhoto) {
    const scaleX = Math.max(0.02, 1 - prog);
    const faceW = w * scaleX;
    const x = cx - w / 2;
    ctx.save();
    ctx.globalAlpha = 1 - prog * 0.45;
    drawRoundedRect(ctx, x, cy - h / 2, faceW, h, 14 * s);
    ctx.save();
    ctx.clip();
    drawImageTransformed(ctx, fromPhoto, x, cy - h / 2, faceW, h);
    ctx.fillStyle = `rgba(0,0,0,${prog * 0.55})`;
    ctx.fillRect(x, cy - h / 2, faceW, h);
    ctx.restore();
    ctx.strokeStyle = accentA;
    ctx.lineWidth = 3 * s;
    drawRoundedRect(ctx, x, cy - h / 2, faceW, h, 14 * s);
    ctx.stroke();
    ctx.restore();
  }

  // Entering face
  if (toPhoto) {
    const scaleX = Math.max(0.02, prog);
    const faceW = w * scaleX;
    const x = cx + w / 2 - faceW;
    ctx.save();
    ctx.globalAlpha = 0.55 + prog * 0.45;
    drawRoundedRect(ctx, x, cy - h / 2, faceW, h, 14 * s);
    ctx.save();
    ctx.clip();
    drawImageTransformed(ctx, toPhoto, x, cy - h / 2, faceW, h);
    ctx.fillStyle = `rgba(0,0,0,${(1 - prog) * 0.5})`;
    ctx.fillRect(x, cy - h / 2, faceW, h);
    ctx.restore();
    ctx.strokeStyle = accentB;
    ctx.lineWidth = 3 * s;
    drawRoundedRect(ctx, x, cy - h / 2, faceW, h, 14 * s);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMagazineStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string
): void {
  const total = photos.length;
  const s = layout.s;
  const pageW = layout.isLandscape ? layout.width * 0.74 : layout.width * 0.9;
  const pageH = layout.availableH * 0.9;
  const x = layout.width / 2 - pageW / 2;
  const y = layout.stageCenterY - pageH / 2;
  const curIdx = slideState.inTransition ? slideState.toIndex : slideState.currentPhotoIndex;
  const curPhoto = photos[curIdx];
  if (!curPhoto) return;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  // Underlying editorial sheet
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 42 * s;
  ctx.fillStyle = '#f8f7f3';
  ctx.fillRect(x, y, pageW, pageH);
  ctx.shadowBlur = 0;

  const pad = 18 * s;
  drawImageTransformed(ctx, curPhoto, x + pad, y + pad, pageW - pad * 2, pageH - pad * 4.2, 1 + kbProgress * kbAmount * 0.5);

  ctx.fillStyle = '#18181b';
  ctx.font = `600 ${Math.round(21 * s)}px 'JetBrains Mono', monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`EDIÇÃO ${String(curIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, x + pad, y + pageH - pad * 1.6);
  ctx.fillStyle = accentA;
  ctx.fillRect(x + pageW - pad - 56 * s, y + pageH - pad * 1.65, 56 * s, 4 * s);
  ctx.restore();

  // Turning page sweep during transition
  if (slideState.inTransition) {
    const prevPhoto = photos[slideState.fromIndex];
    if (prevPhoto) {
      const remainW = Math.max(0, pageW * (1 - slideState.easedProgress));
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, remainW, pageH);
      ctx.clip();
      ctx.fillStyle = '#f8f7f3';
      ctx.fillRect(x, y, pageW, pageH);
      drawImageTransformed(ctx, prevPhoto, x + pad, y + pad, pageW - pad * 2, pageH - pad * 4.2);
      const spineGrad = ctx.createLinearGradient(x + remainW - 60 * s, 0, x + remainW, 0);
      spineGrad.addColorStop(0, 'rgba(0,0,0,0)');
      spineGrad.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = spineGrad;
      ctx.fillRect(x, y, pageW, pageH);
      ctx.restore();
    }
  }
}

function drawGlitchStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const w = layout.isLandscape ? layout.width * 0.82 : layout.width * 0.92;
  const h = layout.availableH * 0.9;
  const x = layout.width / 2 - w / 2;
  const y = layout.stageCenterY - h / 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const glitchPower = slideState.inTransition
    ? Math.sin(slideState.transitionProgress * Math.PI) * 18 * s
    : Math.sin(t * 21) > 0.94
      ? 6 * s
      : 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 14 * s);
  ctx.clip();

  if (glitchPower > 0.5) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawImageTransformed(ctx, photo, x - glitchPower, y, w, h, 1 + kbProgress * kbAmount);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `${accentA}44`;
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.65;
    drawImageTransformed(ctx, photo, x + glitchPower, y, w, h, 1 + kbProgress * kbAmount);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `${accentB}44`;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  ctx.globalAlpha = glitchPower > 0.5 ? 0.82 : 1;
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * kbAmount);

  // Subtle VHS scanlines (kept soft so image stays vivid)
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let ly = y; ly < y + h; ly += Math.max(5, 7 * s)) {
    ctx.fillRect(x, ly, w, 1.5 * s);
  }
  ctx.restore();

  ctx.strokeStyle = glitchPower > 0.5 ? accentA : accentB;
  ctx.lineWidth = 3.5 * s;
  drawRoundedRect(ctx, x, y, w, h, 14 * s);
  ctx.stroke();
}

function drawSplitStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string,
  accentB: string
): void {
  const total = photos.length;
  const s = layout.s;
  const curIdx = slideState.currentPhotoIndex;
  const nextIdx = (curIdx + 1) % total;
  const pA = photos[curIdx];
  const pB = photos[nextIdx];
  if (!pA || !pB) return;

  const pad = 22 * s;
  const gap = 14 * s;
  const totalH = layout.availableH * 0.92;
  const topY = layout.stageCenterY - totalH / 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  if (layout.isLandscape) {
    const halfW = (layout.width - pad * 2 - gap) / 2;
    ctx.save();
    drawRoundedRect(ctx, pad, topY, halfW, totalH, 18 * s);
    ctx.clip();
    drawImageTransformed(ctx, pA, pad, topY, halfW, totalH, 1 + kbProgress * kbAmount);
    ctx.restore();
    ctx.strokeStyle = accentB;
    ctx.lineWidth = 3.5 * s;
    drawRoundedRect(ctx, pad, topY, halfW, totalH, 18 * s);
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, pad + halfW + gap, topY, halfW, totalH, 18 * s);
    ctx.clip();
    drawImageTransformed(ctx, pB, pad + halfW + gap, topY, halfW, totalH);
    ctx.restore();
    ctx.strokeStyle = accentA;
    ctx.lineWidth = 2.5 * s;
    drawRoundedRect(ctx, pad + halfW + gap, topY, halfW, totalH, 18 * s);
    ctx.stroke();
  } else {
    const mainH = totalH * 0.68;
    const subH = totalH - mainH - gap;
    const fullW = layout.width - pad * 2;
    ctx.save();
    drawRoundedRect(ctx, pad, topY, fullW, mainH, 18 * s);
    ctx.clip();
    drawImageTransformed(ctx, pA, pad, topY, fullW, mainH, 1 + kbProgress * kbAmount);
    ctx.restore();
    ctx.strokeStyle = accentB;
    ctx.lineWidth = 3.5 * s;
    drawRoundedRect(ctx, pad, topY, fullW, mainH, 18 * s);
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, pad, topY + mainH + gap, fullW, subH, 18 * s);
    ctx.clip();
    drawImageTransformed(ctx, pB, pad, topY + mainH + gap, fullW, subH);
    ctx.restore();
    ctx.strokeStyle = accentA;
    ctx.lineWidth = 2.5 * s;
    drawRoundedRect(ctx, pad, topY + mainH + gap, fullW, subH, 18 * s);
    ctx.stroke();
  }
}

function drawCinemaStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentB: string,
  settings: ProjectSettings
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const barH = layout.isLandscape ? layout.height * 0.085 : layout.height * 0.1;
  const frameY = barH;
  const frameH = layout.height - barH * 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const pan = kbAmount > 0 ? (kbProgress - 0.5) * 0.55 * (slideState.currentPhotoIndex % 2 === 0 ? 1 : -1) : 0;

  ctx.save();
  ctx.globalAlpha = slideState.inTransition ? 0.45 + 0.55 * Math.abs(slideState.easedProgress - 0.5) * 2 : 1;
  drawImageTransformed(ctx, photo, 0, frameY, layout.width, frameH, 1 + kbProgress * kbAmount, pan);
  ctx.restore();

  // Letterbox cinema bars
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, layout.width, barH);
  ctx.fillRect(0, layout.height - barH, layout.width, barH);

  // Subtle hairline frame dividers
  if (so.borderWidth > 0) {
    ctx.fillStyle = `${accentB}88`;
    const lineH = Math.max(1, so.borderWidth * 0.5 * s);
    ctx.fillRect(0, barH - lineH, layout.width, lineH);
    ctx.fillRect(0, layout.height - barH, layout.width, lineH);
  }
}

function drawNeonFrameStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const glowScale = Math.max(0, so.frameGlow / 70);
  const rad = so.cornerRadius * s;
  const bw = Math.max(0, so.borderWidth * s);

  const w = layout.isLandscape ? layout.width * 0.84 : layout.width * 0.88;
  const h = layout.availableH * 0.86;
  const x = layout.width / 2 - w / 2;
  const y = layout.stageCenterY - h / 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const pulse = 0.82 + Math.sin(t * 3.6) * 0.18;

  ctx.save();
  ctx.shadowColor = accentA;
  ctx.shadowBlur = 46 * s * glowScale * pulse;
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.fillStyle = '#090b10';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.clip();
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * kbAmount);
  ctx.restore();

  if (bw > 0) {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, accentB);
    grad.addColorStop(0.5, accentA);
    grad.addColorStop(1, accentB);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.5, bw * 1.2);
    ctx.shadowColor = accentB;
    ctx.shadowBlur = 18 * s * glowScale;
    drawRoundedRect(ctx, x, y, w, h, rad);
    ctx.stroke();
  }

  // Animated corner brackets
  const off = 18 * s;
  const arm = 48 * s;
  ctx.shadowColor = accentB;
  ctx.shadowBlur = 14 * s * glowScale;
  ctx.strokeStyle = accentB;
  ctx.lineWidth = Math.max(2, 3.5 * s);
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x - off, y - off + arm); ctx.lineTo(x - off, y - off); ctx.lineTo(x - off + arm, y - off);
  // Top-right
  ctx.moveTo(x + w + off - arm, y - off); ctx.lineTo(x + w + off, y - off); ctx.lineTo(x + w + off, y - off + arm);
  // Bottom-left
  ctx.moveTo(x - off, y + h + off - arm); ctx.lineTo(x - off, y + h + off); ctx.lineTo(x - off + arm, y + h + off);
  // Bottom-right
  ctx.moveTo(x + w + off - arm, y + h + off); ctx.lineTo(x + w + off, y + h + off); ctx.lineTo(x + w + off, y + h + off - arm);
  ctx.stroke();
  ctx.restore();
}

function drawCollageStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const rad = so.cornerRadius * s;
  const glowScale = Math.max(0, so.frameGlow / 70);
  const bw = Math.max(0, so.borderWidth * s);
  const cur = slideState.currentPhotoIndex;
  const prevIdx = (cur - 1 + total) % total;
  const nextIdx = (cur + 1) % total;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  const mainW = layout.isLandscape ? layout.width * 0.66 : layout.isSquare ? layout.width * 0.76 : layout.width * 0.82;
  const mainH = layout.availableH * 0.84;
  const subW = mainW * 0.52;
  const subH = mainH * 0.46;
  const cx = layout.width / 2;
  const cy = layout.stageCenterY;
  const drift = Math.sin(t * 1.4) * 8 * s;

  if (total > 1) {
    // Back-left card
    ctx.save();
    ctx.translate(cx - mainW * 0.42, cy - mainH * 0.16 + drift);
    ctx.rotate(-0.14);
    ctx.globalAlpha = 0.72;
    drawRoundedRect(ctx, -subW / 2, -subH / 2, subW, subH, rad * 0.8);
    ctx.save();
    ctx.clip();
    drawImageTransformed(ctx, photos[prevIdx], -subW / 2, -subH / 2, subW, subH);
    ctx.restore();
    ctx.strokeStyle = `${accentA}bb`;
    ctx.lineWidth = Math.max(1.5, bw * 0.7);
    drawRoundedRect(ctx, -subW / 2, -subH / 2, subW, subH, rad * 0.8);
    ctx.stroke();
    ctx.restore();

    // Back-right card
    ctx.save();
    ctx.translate(cx + mainW * 0.42, cy + mainH * 0.16 - drift);
    ctx.rotate(0.12);
    ctx.globalAlpha = 0.78;
    drawRoundedRect(ctx, -subW / 2, -subH / 2, subW, subH, rad * 0.8);
    ctx.save();
    ctx.clip();
    drawImageTransformed(ctx, photos[nextIdx], -subW / 2, -subH / 2, subW, subH);
    ctx.restore();
    ctx.strokeStyle = `${accentB}bb`;
    ctx.lineWidth = Math.max(1.5, bw * 0.7);
    drawRoundedRect(ctx, -subW / 2, -subH / 2, subW, subH, rad * 0.8);
    ctx.stroke();
    ctx.restore();
  }

  // Hero center shot
  const active = photos[cur];
  if (active) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = hexGlow(accentB, 0.5 * glowScale);
    ctx.shadowBlur = 38 * s * glowScale;
    drawRoundedRect(ctx, -mainW / 2, -mainH / 2, mainW, mainH, rad);
    ctx.fillStyle = '#0c0f16';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.save();
    drawRoundedRect(ctx, -mainW / 2, -mainH / 2, mainW, mainH, rad);
    ctx.clip();
    drawImageTransformed(ctx, active, -mainW / 2, -mainH / 2, mainW, mainH, 1 + kbProgress * kbAmount);
    ctx.restore();

    if (bw > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, bw * 1.1);
      drawRoundedRect(ctx, -mainW / 2, -mainH / 2, mainW, mainH, rad);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawMirrorStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentB: string,
  settings: ProjectSettings
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const rad = so.cornerRadius * s;
  const glowScale = Math.max(0, so.frameGlow / 70);
  const bw = Math.max(0, so.borderWidth * s);

  const w = layout.isLandscape ? layout.width * 0.8 : layout.width * 0.92;
  const h = layout.availableH * 0.68;
  const refH = h * 0.34;
  const totalBlockH = h + 12 * s + refH;
  const x = layout.width / 2 - w / 2;
  const y = layout.stageCenterY - totalBlockH / 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  // Glossy reflection below hero frame
  const refY = y + h + 12 * s;
  ctx.save();
  ctx.beginPath();
  drawRoundedRect(ctx, x, refY, w, refH, rad);
  ctx.clip();
  ctx.globalAlpha = 0.34;
  ctx.translate(0, refY + h);
  ctx.scale(1, -1);
  drawImageTransformed(ctx, photo, x, 0, w, h, 1 + kbProgress * kbAmount);
  ctx.restore();

  // Fade reflection mask into background
  const fadeGrad = ctx.createLinearGradient(0, refY, 0, refY + refH);
  fadeGrad.addColorStop(0, 'rgba(11,13,18,0.18)');
  fadeGrad.addColorStop(1, 'rgba(11,13,18,0.96)');
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(x - 2, refY - 2, w + 4, refH + 4);

  // Main hero frame
  ctx.save();
  ctx.shadowColor = hexGlow(accentB, 0.5 * glowScale);
  ctx.shadowBlur = 36 * s * glowScale;
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.fillStyle = '#0c0f16';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.clip();
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * kbAmount);
  ctx.restore();

  if (bw > 0) {
    ctx.strokeStyle = accentB;
    ctx.lineWidth = Math.max(1.5, bw);
    drawRoundedRect(ctx, x, y, w, h, rad);
    ctx.stroke();
  }
  ctx.restore();
}

// ==================== NEW IMAGE-FIRST STYLES ====================

function drawKenBurnsStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number
): void {
  const { width, height } = layout;
  const fromPhoto = photos[slideState.fromIndex];
  const toPhoto = photos[slideState.toIndex];
  const current = photos[slideState.currentPhotoIndex];
  const effectiveKb = Math.max(0.08, kbAmount * 1.15);

  const drawShot = (photo: PhotoItem, idx: number, ratio: number, alpha: number) => {
    const dir = idx % 2 === 0 ? 1 : -1;
    const zoom = idx % 3 === 0 ? 1.02 + effectiveKb * ratio : 1.02 + effectiveKb * (1 - ratio * 0.85);
    const pan = (ratio - 0.5) * 0.55 * dir;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    drawImageTransformed(ctx, photo, 0, 0, width, height, zoom, pan);
    ctx.restore();
  };

  if (slideState.inTransition && fromPhoto && toPhoto && fromPhoto !== toPhoto) {
    const p = slideState.easedProgress;
    drawShot(fromPhoto, slideState.fromIndex, 1, 1);
    drawShot(toPhoto, slideState.toIndex, 0, p);
  } else if (current) {
    const ratio = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
    drawShot(current, slideState.currentPhotoIndex, ratio, 1);
  }

  // Subtle edge vignette for crisp editorial depth without dimming the center
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.36,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,7,12,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

function drawGlassCardStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const rad = Math.max(14, so.cornerRadius || 22) * s;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  // Full-bleed blurred live background
  drawFullBleedBackdrop(ctx, photo, -48, -48, layout.width + 96, layout.height + 96, 1.15, 'blur(36px) brightness(0.52) saturate(1.22)');

  const w = layout.isLandscape ? layout.width * 0.88 : layout.width * 0.92;
  const h = layout.availableH * 0.92;
  const x = (layout.width - w) / 2;
  const y = layout.stageCenterY - h / 2;
  const framePad = Math.max(8, Math.round(12 * s));

  ctx.save();
  ctx.globalAlpha = slideState.inTransition ? 0.65 + 0.35 * slideState.easedProgress : 1;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 46 * s;
  ctx.shadowOffsetY = 14 * s;
  drawRoundedRect(ctx, x, y, w, h, rad + framePad * 0.45);
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Outer frosted hairline border
  const rimGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  rimGrad.addColorStop(0, 'rgba(255,255,255,0.48)');
  rimGrad.addColorStop(0.5, `${accentB}55`);
  rimGrad.addColorStop(1, `${accentA}66`);
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = Math.max(1.5, 2.2 * s);
  drawRoundedRect(ctx, x, y, w, h, rad + framePad * 0.45);
  ctx.stroke();

  // Crisp inner hero image
  const ix = x + framePad;
  const iy = y + framePad;
  const iw = w - framePad * 2;
  const ih = h - framePad * 2;
  ctx.save();
  drawRoundedRect(ctx, ix, iy, iw, ih, rad);
  ctx.clip();
  drawImageTransformed(ctx, photo, ix, iy, iw, ih, 1 + kbProgress * Math.max(0.04, kbAmount));

  // Soft diagonal specular sheen sweep
  const sweep = ((t * 0.22) % 2.4) - 0.7;
  const sx = ix + sweep * iw;
  const sheen = ctx.createLinearGradient(sx - iw * 0.16, iy, sx + iw * 0.16, iy + ih * 0.4);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.restore();
  ctx.restore();
}

function drawStoryFrameStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentB: string,
  settings: ProjectSettings
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const rad = Math.max(16, settings.styleOptions.cornerRadius || 24) * s;
  const w = layout.isLandscape ? layout.width * 0.92 : layout.width * 0.94;
  const h = layout.availableH * 0.94;
  const x = (layout.width - w) / 2;
  const y = layout.stageCenterY - h / 2;

  const curIdx = slideState.currentPhotoIndex;
  const curPhoto = photos[curIdx];
  const fromPhoto = photos[slideState.fromIndex];
  const toPhoto = photos[slideState.toIndex];
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 34 * s;
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.fillStyle = '#0a0d14';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.clip();

  if (slideState.inTransition && fromPhoto && toPhoto && fromPhoto !== toPhoto) {
    const p = slideState.easedProgress;
    drawImageTransformed(ctx, fromPhoto, x - p * w * 0.25, y, w, h, 1.02 + p * 0.04);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p));
    drawImageTransformed(ctx, toPhoto, x + (1 - p) * w * 0.22, y, w, h, 1.06 - p * 0.06);
    ctx.restore();
  } else if (curPhoto) {
    drawImageTransformed(ctx, curPhoto, x, y, w, h, 1 + kbProgress * kbAmount);
  }

  // Subtle top scrim for progress bars legibility
  const topScrim = ctx.createLinearGradient(0, y, 0, y + 72 * s);
  topScrim.addColorStop(0, 'rgba(0,0,0,0.48)');
  topScrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(x, y, w, 72 * s);

  // Story / Reels progress bars
  const maxBars = Math.min(total, 12);
  const displayIdx = Math.min(maxBars - 1, Math.floor((curIdx / Math.max(1, total)) * maxBars));
  const barGap = 8 * s;
  const barPadX = 24 * s;
  const barY = y + 22 * s;
  const barH = Math.max(3, 5 * s);
  const segW = (w - barPadX * 2 - barGap * (maxBars - 1)) / maxBars;
  for (let i = 0; i < maxBars; i++) {
    const bx = x + barPadX + i * (segW + barGap);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    drawRoundedRect(ctx, bx, barY, segW, barH, barH / 2);
    ctx.fill();
    if (i < displayIdx) {
      ctx.fillStyle = '#ffffff';
      drawRoundedRect(ctx, bx, barY, segW, barH, barH / 2);
      ctx.fill();
    } else if (i === displayIdx) {
      ctx.fillStyle = accentB || '#ffffff';
      drawRoundedRect(ctx, bx, barY, Math.max(barH, segW * Math.max(0.06, kbProgress)), barH, barH / 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1.2, 2 * s);
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.stroke();
  ctx.restore();
}

function drawGalleryStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string
): void {
  const total = photos.length;
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const frameW = layout.isLandscape ? layout.width * 0.84 : layout.width * 0.92;
  const frameH = layout.availableH * 0.92;
  const x = (layout.width - frameW) / 2;
  const y = layout.stageCenterY - frameH / 2;
  const pad = Math.max(12, 18 * s);
  const footerH = Math.max(30, 44 * s);
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  ctx.save();
  ctx.globalAlpha = slideState.inTransition ? 0.65 + 0.35 * slideState.easedProgress : 1;
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = 46 * s;
  ctx.shadowOffsetY = 16 * s;
  ctx.fillStyle = '#f5f3ee';
  drawRoundedRect(ctx, x, y, frameW, frameH, 4 * s);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const px = x + pad;
  const py = y + pad;
  const pw = frameW - pad * 2;
  const ph = frameH - pad - footerH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  drawImageTransformed(ctx, photo, px, py, pw, ph, 1 + kbProgress * kbAmount * 0.6);
  ctx.restore();

  ctx.strokeStyle = 'rgba(24,24,27,0.12)';
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.strokeRect(px, py, pw, ph);

  const label = photo.caption.trim() || 'GALERIA';
  ctx.fillStyle = '#18181b';
  ctx.font = `600 ${Math.round(18 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.length > 28 ? `${label.slice(0, 27)}…` : label, px, y + frameH - footerH * 0.5);

  ctx.fillStyle = accentA;
  ctx.font = `600 ${Math.round(18 * s)}px 'JetBrains Mono', monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(`${String(slideState.currentPhotoIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, px + pw, y + frameH - footerH * 0.5);
  ctx.restore();
}

function drawParallaxStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const rad = Math.max(12, settings.styleOptions.cornerRadius || 20) * s;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const driftX = Math.sin(t * 0.85) * 14 * s;
  const driftY = Math.cos(t * 0.65) * 9 * s;

  // Back layer drifting opposite to hero frame
  drawFullBleedBackdrop(ctx, photo, -60 - driftX * 1.4, -60 - driftY * 1.4, layout.width + 120, layout.height + 120, 1.18, 'blur(24px) brightness(0.46) saturate(1.18)');

  // Mid echo plate for subtle 3D parallax separation
  const w = layout.isLandscape ? layout.width * 0.82 : layout.width * 0.9;
  const h = layout.availableH * 0.88;
  const cx = layout.width / 2;
  const cy = layout.stageCenterY;

  ctx.save();
  ctx.translate(cx - driftX * 0.9, cy - driftY * 0.9);
  ctx.globalAlpha = 0.28;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = accentA;
  ctx.fill();
  ctx.restore();

  // Foreground hero frame
  const enterShift = slideState.inTransition ? (1 - slideState.easedProgress) * 65 * s : 0;
  ctx.save();
  ctx.translate(cx + driftX * 0.6 + enterShift, cy + driftY * 0.5);
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = 44 * s;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = '#0c0f16';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.clip();
  drawImageTransformed(ctx, photo, -w / 2, -h / 2, w, h, 1.04 + kbProgress * kbAmount);
  ctx.restore();

  const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, `${accentB}cc`);
  grad.addColorStop(1, `${accentA}88`);
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(1.5, 2.6 * s);
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.stroke();
  ctx.restore();
}

function drawLightGlowStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const photo = photos[slideState.currentPhotoIndex];
  if (!photo) return;
  const s = layout.s;
  const rad = Math.max(16, settings.styleOptions.cornerRadius || 24) * s;
  const glowScale = Math.max(0.35, (settings.styleOptions.frameGlow || 75) / 70);
  const w = layout.isLandscape ? layout.width * 0.86 : layout.width * 0.9;
  const h = layout.availableH * 0.9;
  const x = (layout.width - w) / 2;
  const y = layout.stageCenterY - h / 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const pulse = 0.88 + Math.sin(t * 2.1) * 0.12;

  // Dual animated radiant aura halo behind the hero image
  ctx.save();
  const auraA = ctx.createRadialGradient(
    x + w * (0.28 + Math.sin(t * 0.8) * 0.12),
    y + h * (0.3 + Math.cos(t * 0.7) * 0.12),
    0,
    x + w * 0.3,
    y + h * 0.32,
    Math.max(w, h) * 0.72
  );
  auraA.addColorStop(0, hexGlow(accentA, 0.52 * glowScale * pulse));
  auraA.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraA;
  ctx.fillRect(0, 0, layout.width, layout.height);

  const auraB = ctx.createRadialGradient(
    x + w * (0.72 + Math.cos(t * 0.75) * 0.12),
    y + h * (0.7 + Math.sin(t * 0.65) * 0.12),
    0,
    x + w * 0.72,
    y + h * 0.72,
    Math.max(w, h) * 0.72
  );
  auraB.addColorStop(0, hexGlow(accentB, 0.48 * glowScale * pulse));
  auraB.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraB;
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = slideState.inTransition ? 0.62 + 0.38 * slideState.easedProgress : 1;
  ctx.shadowColor = hexGlow(accentB, 0.55 * glowScale);
  ctx.shadowBlur = 44 * s * glowScale * pulse;
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.fillStyle = '#0a0d14';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.clip();
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * kbAmount);

  // Traveling warm/accent light leak bar
  const beamPos = ((t * 0.25) % 2.2) - 0.6;
  const bx = x + beamPos * w;
  const beam = ctx.createLinearGradient(bx - w * 0.22, y, bx + w * 0.22, y + h);
  beam.addColorStop(0, 'rgba(255,255,255,0)');
  beam.addColorStop(0.5, hexGlow(accentB, 0.14));
  beam.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  const strokeGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  strokeGrad.addColorStop(0, accentB);
  strokeGrad.addColorStop(0.5, 'rgba(255,255,255,0.65)');
  strokeGrad.addColorStop(1, accentA);
  ctx.strokeStyle = strokeGrad;
  ctx.lineWidth = Math.max(1.8, 3 * s);
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.stroke();
  ctx.restore();
}

function drawMorphStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number
): void {
  const { width, height } = layout;
  const total = photos.length;
  if (total === 0) return;

  const isHoldingWithNext = !slideState.inTransition && slideState.currentPhotoIndex < total - 1;
  const fromIdx = slideState.inTransition ? slideState.fromIndex : slideState.currentPhotoIndex;
  const toIdx = slideState.inTransition ? slideState.toIndex : Math.min(total - 1, slideState.currentPhotoIndex + 1);
  const fromPhoto = photos[fromIdx];
  const toPhoto = photos[toIdx];

  if (!fromPhoto) return;

  // Determine continuous morph progress across hold tail + transition for seamless reshaping
  let morphP = 0;
  let fromRatio = 0;
  let toRatio = 0;

  if (slideState.inTransition && fromPhoto && toPhoto && fromIdx !== toIdx) {
    // Pass linear u (0.36 -> 1.0); shader applies a single smooth S-curve
    morphP = 0.36 + 0.64 * Math.max(0, Math.min(1, slideState.transitionProgress));
    fromRatio = 1;
    toRatio = 0;
  } else if (isHoldingWithNext) {
    const holdRatio = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
    fromRatio = holdRatio;
    if (holdRatio > 0.35) {
      // Gentle early onset across final 65% of hold (0 -> 0.36)
      morphP = ((holdRatio - 0.35) / 0.65) * 0.36;
    }
  } else {
    fromRatio = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  }

  // Crisp full-bleed shot when not yet morphing
  if (morphP <= 0.001 || !toPhoto || fromIdx === toIdx) {
    const m = getClipMotionTransform(fromPhoto, fromRatio, Math.max(0.04, kbAmount * 0.85));
    drawImageTransformed(ctx, fromPhoto, 0, 0, width, height, m.zoom, m.panRatioX);
    return;
  }

  // Render source and target frames to scratch buffers for GPU WebGL morphing
  const sFrom = ensureTransScratch('from', width, height);
  const sTo = ensureTransScratch('to', width, height);
  if (sFrom && sTo) {
    const [fromCanvas, fCtx] = sFrom;
    const [toCanvas, tCtx] = sTo;
    const mFrom = getClipMotionTransform(fromPhoto, fromRatio, Math.max(0.04, kbAmount * 0.85));
    const mTo = getClipMotionTransform(toPhoto, toRatio, Math.max(0.04, kbAmount * 0.85));

    fCtx.clearRect(0, 0, width, height);
    drawImageTransformed(fCtx, fromPhoto, 0, 0, width, height, mFrom.zoom, mFrom.panRatioX);

    tCtx.clearRect(0, 0, width, height);
    drawImageTransformed(tCtx, toPhoto, 0, 0, width, height, mTo.zoom, mTo.panRatioX);

    const rendered = renderWebGLTransition(ctx, fromCanvas, toCanvas, 'morph', morphP, width, height);
    if (rendered) return;

    // Gentle Canvas2D wave-slice morph fallback if WebGL is unavailable
    const mid = Math.sin(morphP * Math.PI);
    const softMid = mid * mid;
    const slices = 32;
    const sliceH = height / slices;
    ctx.save();
    for (let i = 0; i < slices; i++) {
      const sy = i * sliceH;
      const shift = Math.sin(i * 0.28 + morphP * 3.2) * 10 * softMid * layout.s;
      ctx.globalAlpha = 1;
      ctx.drawImage(fromCanvas, 0, sy, width, sliceH + 1, shift * morphP, sy, width, sliceH + 1);
      ctx.globalAlpha = morphP;
      ctx.drawImage(toCanvas, 0, sy, width, sliceH + 1, -shift * (1 - morphP), sy, width, sliceH + 1);
    }
    ctx.restore();
    return;
  }

  // Minimal fallback
  const mFrom = getClipMotionTransform(fromPhoto, fromRatio, Math.max(0.05, kbAmount));
  drawImageTransformed(ctx, fromPhoto, 0, 0, width, height, mFrom.zoom, mFrom.panRatioX);
  ctx.save();
  ctx.globalAlpha = morphP;
  drawImageTransformed(ctx, toPhoto, 0, 0, width, height, 1.02);
  ctx.restore();
}

function drawCollageTile(
  ctx: CanvasRenderingContext2D,
  photo: PhotoItem,
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number,
  zoom: number,
  isActive: boolean,
  accentA: string,
  accentB: string,
  bw: number,
  glowScale: number,
  s: number,
  fadeAlpha = 1
): void {
  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  if (isActive && glowScale > 0) {
    ctx.shadowColor = hexGlow(accentB, 0.55 * glowScale);
    ctx.shadowBlur = 24 * s * glowScale;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16 * s;
  }
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.fillStyle = '#0c0f16';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, rad);
  ctx.clip();
  drawImageTransformed(ctx, photo, x, y, w, h, zoom);
  ctx.restore();

  if (isActive) {
    ctx.strokeStyle = accentB;
    ctx.lineWidth = Math.max(2, bw * 1.15 || 3.2 * s);
    drawRoundedRect(ctx, x, y, w, h, rad);
    ctx.stroke();
  } else if (bw > 0) {
    ctx.strokeStyle = `${accentA}66`;
    ctx.lineWidth = Math.max(1, bw * 0.65);
    drawRoundedRect(ctx, x, y, w, h, rad);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = Math.max(1, 1.5 * s);
    drawRoundedRect(ctx, x, y, w, h, rad);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrid3Style(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const rad = Math.max(8, so.cornerRadius || 16) * s;
  const bw = Math.max(0, so.borderWidth * s);
  const glowScale = Math.max(0, so.frameGlow / 70);
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  const pad = 20 * s;
  const gap = 14 * s;
  const boxW = layout.width - pad * 2;
  const boxH = layout.availableH * 0.94;
  const startX = pad;
  const startY = layout.stageCenterY - boxH / 2;

  const cur = slideState.currentPhotoIndex;
  const p0 = photos[cur % total];
  const p1 = photos[(cur + 1) % total];
  const p2 = photos[(cur + 2) % total];
  const fade = slideState.inTransition ? 0.62 + 0.38 * slideState.easedProgress : 1;
  const heroZoom = 1 + kbProgress * Math.max(0.03, kbAmount);

  if (layout.isLandscape) {
    const heroW = boxW * 0.61 - gap * 0.5;
    const sideW = boxW - heroW - gap;
    const sideH = (boxH - gap) / 2;
    if (p0) drawCollageTile(ctx, p0, startX, startY, heroW, boxH, rad, heroZoom, true, accentA, accentB, bw, glowScale, s, fade);
    if (p1) drawCollageTile(ctx, p1, startX + heroW + gap, startY, sideW, sideH, rad, 1.02, false, accentA, accentB, bw, glowScale, s, fade);
    if (p2) drawCollageTile(ctx, p2, startX + heroW + gap, startY + sideH + gap, sideW, sideH, rad, 1.02, false, accentA, accentB, bw, glowScale, s, fade);
  } else {
    const heroH = boxH * 0.6 - gap * 0.5;
    const subH = boxH - heroH - gap;
    const subW = (boxW - gap) / 2;
    if (p0) drawCollageTile(ctx, p0, startX, startY, boxW, heroH, rad, heroZoom, true, accentA, accentB, bw, glowScale, s, fade);
    if (p1) drawCollageTile(ctx, p1, startX, startY + heroH + gap, subW, subH, rad, 1.02, false, accentA, accentB, bw, glowScale, s, fade);
    if (p2) drawCollageTile(ctx, p2, startX + subW + gap, startY + heroH + gap, subW, subH, rad, 1.02, false, accentA, accentB, bw, glowScale, s, fade);
  }
}

function drawGrid2x2Style(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const rad = Math.max(8, so.cornerRadius || 16) * s;
  const bw = Math.max(0, so.borderWidth * s);
  const glowScale = Math.max(0, so.frameGlow / 70);
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  const pad = 20 * s;
  const gap = 14 * s;
  const boxW = layout.width - pad * 2;
  const boxH = layout.availableH * 0.94;
  const startX = pad;
  const startY = layout.stageCenterY - boxH / 2;
  const cellW = (boxW - gap) / 2;
  const cellH = (boxH - gap) / 2;

  const pageSize = 4;
  const cur = slideState.currentPhotoIndex;
  const pageStart = Math.floor(cur / pageSize) * pageSize;
  const activeSlot = cur % pageSize;
  const fade = slideState.inTransition ? 0.68 + 0.32 * slideState.easedProgress : 1;

  for (let i = 0; i < pageSize; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const photo = photos[(pageStart + i) % total];
    if (!photo) continue;
    const isActive = i === activeSlot;
    const zoom = isActive ? 1 + kbProgress * Math.max(0.03, kbAmount) : 1.01;
    drawCollageTile(
      ctx,
      photo,
      startX + col * (cellW + gap),
      startY + row * (cellH + gap),
      cellW,
      cellH,
      rad,
      zoom,
      isActive,
      accentA,
      accentB,
      bw,
      glowScale,
      s,
      fade
    );
  }
}

function drawGrid6Style(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number,
  accentA: string,
  accentB: string,
  settings: ProjectSettings
): void {
  const total = photos.length;
  if (total === 0) return;
  const s = layout.s;
  const so = settings.styleOptions;
  const rad = Math.max(6, Math.min(20, so.cornerRadius || 12)) * s;
  const bw = Math.max(0, so.borderWidth * s);
  const glowScale = Math.max(0, so.frameGlow / 70);
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  const cols = layout.isLandscape || layout.isSquare ? 3 : 2;
  const rows = cols === 3 ? 2 : 3;
  const pageSize = cols * rows;

  const pad = 18 * s;
  const gap = 12 * s;
  const boxW = layout.width - pad * 2;
  const boxH = layout.availableH * 0.94;
  const startX = pad;
  const startY = layout.stageCenterY - boxH / 2;
  const cellW = (boxW - gap * (cols - 1)) / cols;
  const cellH = (boxH - gap * (rows - 1)) / rows;

  const cur = slideState.currentPhotoIndex;
  const pageStart = Math.floor(cur / pageSize) * pageSize;
  const activeSlot = cur % pageSize;
  const fade = slideState.inTransition ? 0.68 + 0.32 * slideState.easedProgress : 1;

  for (let i = 0; i < pageSize; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const photo = photos[(pageStart + i) % total];
    if (!photo) continue;
    const isActive = i === activeSlot;
    const zoom = isActive ? 1 + kbProgress * Math.max(0.03, kbAmount) : 1.01;
    drawCollageTile(
      ctx,
      photo,
      startX + col * (cellW + gap),
      startY + row * (cellH + gap),
      cellW,
      cellH,
      rad,
      zoom,
      isActive,
      accentA,
      accentB,
      bw,
      glowScale,
      s,
      fade
    );
  }
}

// ==================== BRAND, INTRO, OUTRO, CAPTIONS, OVERLAYS ====================

function drawBrandTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  layout: LayoutMetrics,
  accentA: string
): void {
  const clean = text.trim();
  if (!clean) return;
  const maxWidth = layout.width * 0.88;
  let fontSize = (layout.isLandscape ? 58 : 72) * layout.s;
  const fontFamily = "Fraunces, Georgia, 'Times New Roman', serif";
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 700 ${Math.round(fontSize)}px ${fontFamily}`;
  const m = ctx.measureText(clean);
  if (m.width > maxWidth) {
    fontSize = Math.max(18, fontSize * (maxWidth / m.width));
    ctx.font = `italic 700 ${Math.round(fontSize)}px ${fontFamily}`;
  }
  ctx.shadowColor = accentA;
  ctx.shadowBlur = 30 * layout.s;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(clean, layout.width / 2, layout.titleY);
  ctx.restore();
}

function drawNeonProjectBadge(
  ctx: CanvasRenderingContext2D,
  projectName: string,
  layout: LayoutMetrics,
  t: number,
  accentA: string,
  accentB: string
): void {
  const clean = projectName.trim();
  if (!clean) return;
  const s = layout.s;
  const centerY = layout.badgeCenterY;
  const fontFamily = "Fraunces, Georgia, 'Times New Roman', serif";
  let fontSize = (layout.isLandscape ? 38 : 44) * s;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 700 ${Math.round(fontSize)}px ${fontFamily}`;
  const maxWidth = layout.width * 0.86;
  let m = ctx.measureText(clean);
  if (m.width > maxWidth - 70 * s) {
    fontSize = Math.max(18, fontSize * ((maxWidth - 70 * s) / m.width));
    ctx.font = `italic 700 ${Math.round(fontSize)}px ${fontFamily}`;
    m = ctx.measureText(clean);
  }
  const pillW = Math.min(layout.width * 0.9, Math.max(m.width + 76 * s, 300 * s));
  const pillH = fontSize + 26 * s;
  const pillX = layout.width / 2 - pillW / 2;
  const pillY = centerY - pillH / 2;
  const pulse = 0.84 + Math.sin(t * 4.2) * 0.16;

  ctx.fillStyle = 'rgba(10, 8, 22, 0.58)';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.strokeStyle = accentA;
  ctx.globalAlpha = 0.88 * pulse;
  ctx.shadowColor = accentA;
  ctx.shadowBlur = 22 * s * pulse;
  ctx.lineWidth = 4 * s;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.stroke();

  ctx.strokeStyle = accentB;
  ctx.shadowColor = accentB;
  ctx.shadowBlur = 12 * s;
  ctx.lineWidth = 2 * s;
  drawRoundedRect(ctx, pillX + 3 * s, pillY + 3 * s, pillW - 6 * s, pillH - 6 * s, (pillH - 6 * s) / 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff9ff';
  ctx.shadowColor = accentB;
  ctx.shadowBlur = 12 * s;
  ctx.fillText(clean, layout.width / 2, centerY);
  ctx.restore();
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  captionText: string,
  layout: LayoutMetrics,
  settings: ProjectSettings,
  slideState: SlideState,
  alphaBase: number
): void {
  const clean = captionText.trim();
  if (!clean || alphaBase <= 0.01) return;

  const cs = settings.captionStyle;
  const anim = cs.animation;
  const enterT = slideState.isPaused ? Math.min(1, slideState.timeInPhoto / 0.5) : 0;

  let displayText = clean;
  let alpha = alphaBase;
  let offsetY = 0;

  if (anim === 'typewriter' && slideState.isPaused) {
    const chars = Math.max(1, Math.floor(clean.length * Math.min(1, slideState.timeInPhoto / 0.9)));
    displayText = clean.slice(0, chars);
  } else if (anim === 'fade') {
    alpha *= slideState.isPaused ? enterT : 0.45;
  } else if (anim === 'slide') {
    alpha *= slideState.isPaused ? enterT : 0.4;
    offsetY = (1 - enterT) * 26 * layout.s;
  }

  const s = layout.s;
  const sizeMul = cs.size === 'sm' ? 0.8 : cs.size === 'lg' ? 1.2 : 1;
  let fontSize = (layout.isLandscape ? 30 : 34) * s * sizeMul;
  const fontFamily = CAPTION_FONT_CSS[cs.font];
  const paddingX = 28 * s;
  const paddingY = 12 * s;
  const maxWidth = layout.width * 0.86;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(fontSize)}px ${fontFamily}`;

  let lines = wrapTextLines(ctx, displayText, maxWidth - paddingX * 2, 2);
  if (lines.length > 1) {
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest > maxWidth - paddingX * 2) {
      fontSize = Math.max(15, fontSize * ((maxWidth - paddingX * 2) / widest));
      ctx.font = `600 ${Math.round(fontSize)}px ${fontFamily}`;
      lines = wrapTextLines(ctx, displayText, maxWidth - paddingX * 2, 2);
    }
  }

  const lineHeight = fontSize * 1.28;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pillW = Math.min(layout.width * 0.9, maxLineW + paddingX * 2);
  const pillH = lines.length * lineHeight + paddingY * 2;
  const pillX = layout.width / 2 - pillW / 2;

  let pillY = layout.captionTopY;
  if (cs.position === 'top') pillY = layout.titleY + 56 * s;
  else if (cs.position === 'center') pillY = layout.height / 2 - pillH / 2;
  pillY += offsetY;

  ctx.fillStyle = cs.bgColor ? `${cs.bgColor}bf` : 'rgba(7,9,16,0.72)';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 16 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5 * s;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 16 * s);
  ctx.stroke();

  ctx.fillStyle = cs.color || '#f8fafc';
  const startY = pillY + paddingY + lineHeight / 2;
  lines.forEach((line, idx) => ctx.fillText(line, layout.width / 2, startY + idx * lineHeight));
  ctx.restore();
}

function drawFreeOverlays(
  ctx: CanvasRenderingContext2D,
  settings: ProjectSettings,
  layout: LayoutMetrics
): void {
  const s = layout.s;
  for (const ov of settings.overlays) {
    const clean = ov.text.trim();
    if (!clean) continue;
    const x = ov.x * layout.width;
    const y = ov.y * layout.height;
    const fontSize = Math.max(14, ov.size * s);
    ctx.save();
    ctx.font = `700 ${Math.round(fontSize)}px ${CAPTION_FONT_CSS[ov.font]}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (ov.bgColor) {
      const m = ctx.measureText(clean);
      const padX = 16 * s;
      const padY = 8 * s;
      ctx.fillStyle = ov.bgColor;
      drawRoundedRect(ctx, x - m.width / 2 - padX, y - fontSize / 2 - padY, m.width + padX * 2, fontSize + padY * 2, 12 * s);
      ctx.fill();
    }
    ctx.fillStyle = ov.color || '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 10 * s;
    ctx.fillText(clean, x, y);
    ctx.restore();
  }
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  settings: ProjectSettings,
  layout: LayoutMetrics,
  img: HTMLImageElement | null | undefined
): void {
  if (!settings.watermark.enabled || !img) return;
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  if (!nw || !nh) return;
  const targetW = layout.minDim * (settings.watermark.size / 100);
  const targetH = targetW * (nh / nw);
  const margin = 30 * layout.s;

  let x = margin;
  let y = margin;
  if (settings.watermark.corner === 'top-right') {
    x = layout.width - targetW - margin;
  } else if (settings.watermark.corner === 'bottom-left') {
    y = layout.height - targetH - margin;
  } else if (settings.watermark.corner === 'bottom-right') {
    x = layout.width - targetW - margin;
    y = layout.height - targetH - margin;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, settings.watermark.opacity / 100));
  ctx.drawImage(img, x, y, targetW, targetH);
  ctx.restore();
}

function drawFittedCardImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  fit: 'cover' | 'contain',
  opacityPct: number,
  alpha: number,
  zoom = 1
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0) return;

  const finalAlpha = Math.max(0, Math.min(1, alpha * (opacityPct / 100)));
  if (fit === 'contain') {
    const bgScale = Math.max(width / iw, height / ih) * 1.16;
    const bgW = iw * bgScale;
    const bgH = ih * bgScale;
    ctx.save();
    ctx.globalAlpha = finalAlpha;
    ctx.filter = 'blur(26px) brightness(0.55)';
    ctx.drawImage(img, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
    ctx.restore();
  }

  const scale =
    fit === 'contain'
      ? Math.min(width / iw, height / ih) * zoom
      : Math.max(width / iw, height / ih) * zoom;
  const drawW = iw * scale;
  const drawH = ih * scale;
  const dx = (width - drawW) / 2;
  const dy = (height - drawH) / 2;

  ctx.save();
  ctx.globalAlpha = finalAlpha;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function drawIntroCard(
  ctx: CanvasRenderingContext2D,
  settings: ProjectSettings,
  layout: LayoutMetrics,
  progress: number,
  accentA: string,
  accentB: string,
  introImage?: HTMLImageElement | null
): void {
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.height / 2;
  const fadeIn = Math.min(1, progress / 0.25);
  const fadeOut = progress > 0.78 ? Math.max(0, 1 - (progress - 0.78) / 0.22) : 1;
  const alpha = fadeIn * fadeOut;
  const scale = 0.92 + Math.min(1, progress / 0.6) * 0.08;
  const showText = !introImage || (settings.intro.showTextOverImage ?? true);

  if (introImage) {
    drawFittedCardImage(
      ctx,
      introImage,
      layout.width,
      layout.height,
      settings.intro.imageFit ?? 'cover',
      settings.intro.imageOpacity ?? 100,
      alpha,
      1 + progress * 0.05
    );
    if (showText) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.42;
      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, layout.width, layout.height);
      ctx.restore();
    }
  }

  if (!showText) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const lineW = 280 * s * Math.min(1, progress / 0.4);
  ctx.fillStyle = accentB;
  ctx.fillRect(-lineW / 2, -96 * s, lineW, 4 * s);

  const title = settings.intro.title.trim() || settings.brandTitle;
  let fontSize = (layout.isLandscape ? 82 : 92) * s;
  ctx.font = `italic 700 ${Math.round(fontSize)}px Fraunces, Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const m = ctx.measureText(title);
  if (m.width > layout.width * 0.84) {
    fontSize = Math.max(24, fontSize * ((layout.width * 0.84) / m.width));
    ctx.font = `italic 700 ${Math.round(fontSize)}px Fraunces, Georgia, serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = accentA;
  ctx.shadowBlur = 34 * s;
  ctx.fillText(title, 0, -10 * s);

  if (settings.intro.subtitle.trim()) {
    ctx.shadowBlur = 0;
    ctx.font = `500 ${Math.round(30 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.fillText(settings.intro.subtitle.trim(), 0, 74 * s);
  }
  ctx.restore();
}

function drawOutroCard(
  ctx: CanvasRenderingContext2D,
  settings: ProjectSettings,
  layout: LayoutMetrics,
  t: number,
  alpha: number,
  accentA: string,
  accentB: string,
  outroImage?: HTMLImageElement | null
): void {
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0.01) return;
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.height / 2;
  const pad = 48 * s;
  const showText = !outroImage || (settings.outroShowTextOverImage ?? true);

  if (outroImage) {
    drawFittedCardImage(
      ctx,
      outroImage,
      layout.width,
      layout.height,
      settings.outroImageFit ?? 'cover',
      settings.outroImageOpacity ?? 100,
      a,
      1.02
    );
    if (showText) {
      ctx.save();
      ctx.globalAlpha = a * 0.45;
      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, layout.width, layout.height);
      ctx.restore();
    }
  }

  if (!showText) return;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = accentA;
  ctx.shadowColor = accentA;
  ctx.shadowBlur = 32 * s;
  ctx.lineWidth = 5 * s;
  drawRoundedRect(ctx, pad, pad, layout.width - pad * 2, layout.height - pad * 2, 42 * s);
  ctx.stroke();

  ctx.strokeStyle = accentB;
  ctx.shadowColor = accentB;
  ctx.shadowBlur = 18 * s;
  ctx.lineWidth = 2.5 * s;
  drawRoundedRect(ctx, pad + 12 * s, pad + 12 * s, layout.width - (pad + 12 * s) * 2, layout.height - (pad + 12 * s) * 2, 32 * s);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowBlur = 0;
  ctx.font = `600 ${Math.round(28 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.fillText('EDITADO POR', cx, cy - 130 * s);

  const author = settings.outroAuthor.trim() || 'Fernando Dark';
  let fontSize = (layout.isLandscape ? 88 : 102) * s;
  ctx.font = `italic 700 ${Math.round(fontSize)}px Fraunces, Georgia, serif`;
  const m = ctx.measureText(author);
  if (m.width > layout.width * 0.82) {
    fontSize = Math.max(28, fontSize * ((layout.width * 0.82) / m.width));
    ctx.font = `italic 700 ${Math.round(fontSize)}px Fraunces, Georgia, serif`;
  }
  const pulse = 0.86 + Math.sin(t * 5) * 0.14;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = accentA;
  ctx.shadowBlur = 42 * s * pulse;
  ctx.fillText(author, cx, cy);

  ctx.shadowBlur = 0;
  const lineW = 300 * s;
  const grad = ctx.createLinearGradient(cx - lineW / 2, 0, cx + lineW / 2, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, accentB);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - lineW / 2, cy + 96 * s, lineW, 4 * s);

  ctx.font = `600 ${Math.round(28 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
  ctx.fillText(settings.brandTitle.trim() || 'UrsinhO_ArTs-', cx, cy + 150 * s);

  ctx.font = `500 ${Math.round(20 * s)}px 'JetBrains Mono', monospace`;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
  ctx.fillText(`© ${DEV_YEAR}`, cx, cy + 198 * s);
  ctx.restore();
}

function drawHourglass2027Backdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t = 0
): void {
  const cx = width * (0.5 + Math.sin(t * 0.35) * 0.06);
  const cy = height * (0.5 + Math.cos(t * 0.28) * 0.05);
  const maxR = Math.max(width, height) * 0.82;
  const bg = ctx.createRadialGradient(cx, cy, maxR * 0.04, width * 0.5, height * 0.5, maxR);
  bg.addColorStop(0, '#271b40');
  bg.addColorStop(0.45, '#110d22');
  bg.addColorStop(1, '#05040a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Breathing champagne & rose-gold aurora glow behind the scene
  const auraX = width * (0.5 + Math.sin(t * 0.48) * 0.14);
  const auraY = height * (0.72 + Math.cos(t * 0.4) * 0.06);
  const aura = ctx.createRadialGradient(auraX, auraY, 0, auraX, auraY, Math.min(width, height) * 0.62);
  aura.addColorStop(0, `rgba(234, 186, 68, ${(0.2 + Math.sin(t * 1.1) * 0.05).toFixed(3)})`);
  aura.addColorStop(0.55, 'rgba(148, 86, 36, 0.08)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  const roseX = width * (0.28 + Math.cos(t * 0.33) * 0.18);
  const roseY = height * (0.22 + Math.sin(t * 0.42) * 0.08);
  const rose = ctx.createRadialGradient(roseX, roseY, 0, roseX, roseY, Math.min(width, height) * 0.45);
  rose.addColorStop(0, 'rgba(217, 119, 152, 0.14)');
  rose.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rose;
  ctx.fillRect(0, 0, width, height);
}

function drawNewYearFirework(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  progress: number,
  maxRadius: number,
  colorHex: string,
  s: number
): void {
  if (progress <= 0 || progress >= 1) return;
  const ease = 1 - Math.pow(1 - progress, 3);
  const fade = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
  const sparks = 18;

  ctx.save();
  for (let i = 0; i < sparks; i++) {
    const ang = (i / sparks) * Math.PI * 2 + (bx * 0.01);
    const rFactor = 0.65 + (i % 3) * 0.18;
    const dist = ease * maxRadius * rFactor;
    const drop = progress * progress * maxRadius * 0.28;
    const px = bx + Math.cos(ang) * dist;
    const py = by + Math.sin(ang) * dist + drop;
    const prevDist = Math.max(0, dist - maxRadius * 0.14 * (1 - progress * 0.5));
    const tx = bx + Math.cos(ang) * prevDist;
    const ty = by + Math.sin(ang) * prevDist + drop * 0.72;

    ctx.strokeStyle = colorHex;
    ctx.globalAlpha = fade * 0.55;
    ctx.lineWidth = Math.max(1, 2.2 * s * (1 - progress * 0.5));
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(px, py);
    ctx.stroke();

    ctx.fillStyle = '#fff9db';
    ctx.globalAlpha = fade * 0.9;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.1, (2.2 + (i % 2) * 0.9) * s * (1 - progress * 0.4)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGoldenHourglass(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hgW: number,
  hgH: number,
  sandProgress: number,
  t: number,
  transitionFlare: number
): void {
  const p = Math.max(0.02, Math.min(0.98, sandProgress));
  const topFill = Math.max(0, 1 - p);
  const botFill = Math.max(0, p);
  const halfW = hgW * 0.5;
  const halfH = hgH * 0.5;
  const capH = Math.max(6, hgH * 0.068);
  const glassTop = -halfH + capH;
  const glassBot = halfH - capH;
  const bulbHalfH = (glassBot - glassTop) * 0.5;
  const neckW = Math.max(3, hgW * 0.075);

  // Subtle floating levitation & gentle tilt wobble
  const bobY = Math.sin(t * 2.1) * (hgH * 0.018);
  const wobble = Math.sin(t * 1.15) * 0.028 + transitionFlare * Math.sin(t * 12) * 0.025;

  ctx.save();
  ctx.translate(cx, cy + bobY);

  // Rotating golden clock / astrolabe dial behind hourglass
  ctx.save();
  const dialR = hgH * 0.62;
  ctx.strokeStyle = 'rgba(246, 212, 118, 0.22)';
  ctx.lineWidth = Math.max(1, hgW * 0.012);
  ctx.beginPath();
  ctx.arc(0, 0, dialR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.rotate(t * 0.22);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const inner = i % 3 === 0 ? dialR * 0.87 : dialR * 0.92;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 242, 184, 0.52)' : 'rgba(234, 179, 56, 0.28)';
    ctx.lineWidth = i % 3 === 0 ? Math.max(1.4, hgW * 0.016) : Math.max(0.8, hgW * 0.01);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * dialR, Math.sin(a) * dialR);
    ctx.stroke();
  }
  ctx.restore();

  // Counter-rotating dotted orbit ring + traveling light bead
  ctx.save();
  ctx.rotate(-t * 0.45);
  ctx.setLineDash([4, 9]);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.24)';
  ctx.lineWidth = Math.max(1, hgW * 0.01);
  ctx.beginPath();
  ctx.arc(0, 0, dialR * 1.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Traveling glowing orbit star
  ctx.fillStyle = '#fff9d6';
  ctx.shadowColor = '#f5c852';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(dialR * 1.12, 0, Math.max(2, hgW * 0.025), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Ambient pulsing halo behind hourglass
  const halo = ctx.createRadialGradient(0, 0, hgW * 0.08, 0, 0, hgH * 0.72);
  const pulseGlow = 0.24 + Math.sin(t * 2.8) * 0.05 + transitionFlare * 0.28;
  halo.addColorStop(0, `rgba(250, 212, 102, ${pulseGlow.toFixed(3)})`);
  halo.addColorStop(0.55, `rgba(212, 162, 48, ${(0.09 + transitionFlare * 0.12).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, hgH * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Expanding golden shockwave ring on photo transitions
  if (transitionFlare > 0.02) {
    const waveR = hgH * (0.28 + (1 - transitionFlare) * 0.52);
    ctx.strokeStyle = `rgba(255, 240, 178, ${(transitionFlare * 0.75).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, hgW * 0.024 * transitionFlare);
    ctx.beginPath();
    ctx.arc(0, 0, waveR, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(wobble);

  const traceGlassPath = () => {
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.84, glassTop);
    ctx.bezierCurveTo(-halfW * 0.84, glassTop + bulbHalfH * 0.72, -neckW, -bulbHalfH * 0.14, -neckW, 0);
    ctx.bezierCurveTo(-neckW, bulbHalfH * 0.14, -halfW * 0.84, glassBot - bulbHalfH * 0.72, -halfW * 0.84, glassBot);
    ctx.lineTo(halfW * 0.84, glassBot);
    ctx.bezierCurveTo(halfW * 0.84, glassBot - bulbHalfH * 0.72, neckW, bulbHalfH * 0.14, neckW, 0);
    ctx.bezierCurveTo(neckW, -bulbHalfH * 0.14, halfW * 0.84, glassTop + bulbHalfH * 0.72, halfW * 0.84, glassTop);
    ctx.closePath();
  };

  // Smoked glass base fill
  traceGlassPath();
  const glassGrad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
  glassGrad.addColorStop(0, 'rgba(255, 245, 214, 0.14)');
  glassGrad.addColorStop(0.35, 'rgba(30, 26, 46, 0.58)');
  glassGrad.addColorStop(0.75, 'rgba(18, 15, 32, 0.72)');
  glassGrad.addColorStop(1, 'rgba(255, 232, 166, 0.16)');
  ctx.fillStyle = glassGrad;
  ctx.fill();

  // Clip sand strictly inside glass silhouette
  ctx.save();
  traceGlassPath();
  ctx.clip();

  // Upper bulb golden sand draining over time with subtle ripple
  if (topFill > 0.01) {
    const sandTopY = -bulbHalfH * (0.1 + 0.84 * topFill);
    const wave = Math.sin(t * 3.4) * hgH * 0.008;
    const sandGrad = ctx.createLinearGradient(0, sandTopY, 0, 0);
    sandGrad.addColorStop(0, '#fff2b8');
    sandGrad.addColorStop(0.45, '#e8bc4a');
    sandGrad.addColorStop(1, '#b8821b');
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(-halfW, sandTopY + wave);
    ctx.quadraticCurveTo(0, sandTopY + hgH * 0.042, halfW, sandTopY - wave);
    ctx.lineTo(halfW, 2);
    ctx.lineTo(-halfW, 2);
    ctx.closePath();
    ctx.fill();
  }

  // Lower bulb conical golden sand pile filling up toward 2027
  if (botFill > 0.01) {
    const pileBaseY = glassBot;
    const fillHeight = bulbHalfH * (0.12 + 0.82 * botFill);
    const peakY = pileBaseY - fillHeight;
    const pileGrad = ctx.createLinearGradient(0, peakY, 0, pileBaseY);
    pileGrad.addColorStop(0, '#fff6cc');
    pileGrad.addColorStop(0.35, '#f0c44f');
    pileGrad.addColorStop(1, '#9f6b12');
    ctx.fillStyle = pileGrad;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.92, pileBaseY + 2);
    ctx.lineTo(-halfW * 0.88, pileBaseY - fillHeight * 0.56);
    ctx.quadraticCurveTo(0, peakY - hgH * 0.025, halfW * 0.88, pileBaseY - fillHeight * 0.56);
    ctx.lineTo(halfW * 0.92, pileBaseY + 2);
    ctx.closePath();
    ctx.fill();

    // Soft bright shimmer + bouncing impact sparks on sand peak
    const peakGlow = ctx.createRadialGradient(0, peakY, 0, 0, peakY, hgW * 0.25);
    peakGlow.addColorStop(0, 'rgba(255, 250, 224, 0.92)');
    peakGlow.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = peakGlow;
    ctx.beginPath();
    ctx.arc(0, peakY, hgW * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff9d6';
    for (let i = 0; i < 6; i++) {
      const bp = (t * 2.8 + i * 0.17) % 1;
      const dir = i % 2 === 0 ? 1 : -1;
      const bx = dir * bp * hgW * (0.14 + (i % 3) * 0.04);
      const by = peakY - Math.sin(bp * Math.PI) * hgH * 0.045;
      ctx.globalAlpha = (1 - bp) * 0.85;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(0.9, hgW * 0.011), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Falling golden sand stream & animated sparkling grains
  const streamEndY = glassBot - bulbHalfH * (0.12 + 0.82 * botFill);
  if (streamEndY > 2) {
    const streamW = Math.max(1.6, hgW * 0.025) * (1 + transitionFlare * 0.55);
    const streamGrad = ctx.createLinearGradient(0, -2, 0, streamEndY);
    streamGrad.addColorStop(0, '#fff9db');
    streamGrad.addColorStop(0.5, '#f5c852');
    streamGrad.addColorStop(1, 'rgba(255, 224, 130, 0.65)');
    ctx.fillStyle = streamGrad;
    ctx.fillRect(-streamW * 0.5, -2, streamW, streamEndY + 2);

    ctx.fillStyle = '#fff9d6';
    for (let i = 0; i < 12; i++) {
      const phase = (t * 2.6 + i * 0.083) % 1;
      const gy = phase * streamEndY;
      const gx = Math.sin(t * 9.5 + i * 2.1) * (hgW * 0.026) * (0.35 + phase * 0.9);
      const r = Math.max(1, hgW * (0.009 + (i % 2) * 0.004));
      ctx.globalAlpha = 0.45 + 0.55 * (1 - phase);
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Diagonal animated glass sheen gliding across bulbs
  const sheenX = -halfW * 1.4 + (((t * 0.28) % 1) * halfW * 2.8);
  const sheen = ctx.createLinearGradient(sheenX - hgW * 0.16, 0, sheenX + hgW * 0.16, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,250,230,0.22)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-halfW, glassTop, hgW, glassBot - glassTop);

  // Specular glass highlight along left curve
  ctx.strokeStyle = 'rgba(255, 252, 236, 0.45)';
  ctx.lineWidth = Math.max(1.2, hgW * 0.024);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-halfW * 0.62, glassTop + bulbHalfH * 0.14);
  ctx.quadraticCurveTo(-halfW * 0.58, glassTop + bulbHalfH * 0.62, -neckW * 1.45, -bulbHalfH * 0.12);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-neckW * 1.45, bulbHalfH * 0.18);
  ctx.quadraticCurveTo(-halfW * 0.58, glassBot - bulbHalfH * 0.52, -halfW * 0.64, glassBot - bulbHalfH * 0.14);
  ctx.stroke();

  ctx.restore(); // end glass clip

  // Outer golden glass outline
  traceGlassPath();
  ctx.strokeStyle = 'rgba(246, 212, 118, 0.9)';
  ctx.shadowColor = 'rgba(234, 179, 56, 0.6)';
  ctx.shadowBlur = Math.max(9, hgW * 0.12);
  ctx.lineWidth = Math.max(1.6, hgW * 0.024);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Delicate brass side pillars
  const pillarGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
  pillarGrad.addColorStop(0, '#fae08d');
  pillarGrad.addColorStop(0.5, '#b6831e');
  pillarGrad.addColorStop(1, '#fae08d');
  ctx.strokeStyle = pillarGrad;
  ctx.lineWidth = Math.max(2, hgW * 0.032);
  const px = halfW * 0.9;
  ctx.beginPath();
  ctx.moveTo(-px, glassTop);
  ctx.lineTo(-px, glassBot);
  ctx.moveTo(px, glassTop);
  ctx.lineTo(px, glassBot);
  ctx.stroke();

  // Ornate top and bottom gold caps with metallic highlight sweep
  const capW = hgW * 1.06;
  const drawCap = (y: number) => {
    const shift = Math.sin(t * 2.1) * 0.18;
    const cg = ctx.createLinearGradient(-capW / 2, y, capW / 2, y + capH);
    cg.addColorStop(0, '#8d6414');
    cg.addColorStop(Math.max(0.08, 0.28 + shift * 0.4), '#f9e18f');
    cg.addColorStop(Math.min(0.92, 0.5 + shift * 0.4), '#fff9d6');
    cg.addColorStop(0.76, '#d4a334');
    cg.addColorStop(1, '#7a540e');
    ctx.fillStyle = cg;
    drawRoundedRect(ctx, -capW / 2, y, capW, capH, capH * 0.42);
    ctx.fill();
  };
  drawCap(-halfH);
  drawCap(halfH - capH);

  // Brief golden flare at hourglass neck on photo transitions
  if (transitionFlare > 0.02) {
    const ng = ctx.createRadialGradient(0, 0, 0, 0, 0, hgW * 0.42 * (0.8 + transitionFlare * 0.4));
    ng.addColorStop(0, `rgba(255, 250, 224, ${(transitionFlare * 0.95).toFixed(3)})`);
    ng.addColorStop(0.45, `rgba(245, 198, 76, ${(transitionFlare * 0.48).toFixed(3)})`);
    ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(0, 0, hgW * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHourglass2027Style(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  settings: ProjectSettings
): void {
  const { width, height, s, isLandscape } = layout;
  const totalDur = Math.max(0.5, getTotalDuration(photos, settings));
  const yearProgress = Math.max(0, Math.min(1, t / totalDur));
  const transFlare = slideState.inTransition
    ? Math.sin(Math.max(0, Math.min(1, slideState.transitionProgress)) * Math.PI)
    : 0;

  // Periodic background fireworks throughout the video + grand finale burst near 2027
  const fwColors = ['#fde68a', '#f9a8d4', '#fff5cc', '#fbbf24'];
  const fwCount = yearProgress > 0.78 ? 5 : 2;
  for (let i = 0; i < fwCount; i++) {
    const period = yearProgress > 0.78 ? 1.55 : 2.6;
    const cycle = (t / period + i * (1 / fwCount)) % 1;
    const fx = (((Math.sin(Math.floor(t / period + i * 0.7) * 71.3 + i * 43.1) * 43758.5) % 1) + 1) % 1;
    const fy = (((Math.sin(Math.floor(t / period + i * 0.7) * 119.7 + i * 29.3) * 43758.5) % 1) + 1) % 1;
    drawNewYearFirework(
      ctx,
      width * (0.14 + fx * 0.72),
      height * (0.12 + fy * 0.62),
      cycle,
      Math.min(width, height) * (0.11 + (i % 2) * 0.045),
      fwColors[i % fwColors.length],
      s
    );
  }

  // Twinkling background stardust + rising golden champagne bokeh embers
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const sx = (((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1) + 1) % 1 * width;
    const sy = (((Math.sin(i * 269.5 + 183.3) * 43758.5453) % 1) + 1) % 1 * height;
    const twinkle = 0.25 + 0.75 * Math.pow(Math.sin(t * (1.5 + (i % 5) * 0.45) + i * 1.7) * 0.5 + 0.5, 2);
    const sr = (1.2 + (i % 3) * 1.2) * s;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255, 240, 178, ${(twinkle * 0.9).toFixed(3)})` : `rgba(255, 255, 255, ${(twinkle * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising glowing bokeh orbs
  for (let i = 0; i < 16; i++) {
    const speed = 0.055 + (i % 4) * 0.022;
    const phase = (t * speed + i * 0.19) % 1;
    const bx = ((((Math.sin(i * 53.7) * 43758.5) % 1) + 1) % 1 + Math.sin(t * 0.9 + i) * 0.03) * width;
    const by = (1.06 - phase * 1.12) * height;
    const r = (4 + (i % 4) * 4.5) * s;
    const fade = Math.sin(phase * Math.PI);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    g.addColorStop(0, `rgba(255, 243, 196, ${(fade * 0.42).toFixed(3)})`);
    g.addColorStop(1, 'rgba(234, 179, 56, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cascading golden confetti ribbons during final arrival into 2027
  if (yearProgress > 0.8) {
    const cFade = Math.min(1, (yearProgress - 0.8) / 0.12);
    const paletteConf = ['#fde68a', '#f59e0b', '#fffbeb', '#f9a8d4'];
    for (let i = 0; i < 28; i++) {
      const cx = ((((Math.sin(i * 91.3) * 43758.5) % 1) + 1) % 1) * width + Math.sin(t * 2.4 + i) * 24 * s;
      const cy = ((t * (0.18 + (i % 4) * 0.06) + i * 0.13) % 1.15 - 0.08) * height;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (2.2 + (i % 3)) + i);
      ctx.globalAlpha = cFade * 0.82;
      ctx.fillStyle = paletteConf[i % paletteConf.length];
      ctx.fillRect(-4 * s, -2 * s, 8 * s, 4 * s);
      ctx.restore();
    }
  }
  ctx.restore();

  // Compute responsive photo card + hourglass geometry
  let cardX: number;
  let cardY: number;
  let cardW: number;
  let cardH: number;
  let hgCx: number;
  let hgCy: number;
  let hgH: number;
  let hgW: number;
  let headerY: number;
  let footerY: number;

  if (isLandscape) {
    cardW = width * 0.62;
    cardH = height * 0.78;
    cardX = width * 0.045;
    cardY = (height - cardH) * 0.5;
    hgCx = width * 0.83;
    hgCy = height * 0.52;
    hgH = height * 0.48;
    hgW = hgH * 0.58;
    headerY = hgCy - hgH * 0.74;
    footerY = hgCy + hgH * 0.74;
  } else {
    const topSafe = settings.showBrandTitle ? height * 0.12 : height * 0.045;
    headerY = topSafe + 18 * s;
    cardW = width * 0.9;
    cardH = height * 0.55;
    cardX = (width - cardW) * 0.5;
    cardY = headerY + 38 * s;
    hgH = height * 0.18;
    hgW = hgH * 0.62;
    hgCx = width * 0.5;
    hgCy = cardY + cardH + hgH * 0.64;
    footerY = Math.min(height - 28 * s, hgCy + hgH * 0.66);
  }

  // Animated Year Header: 2026 -> 2027 (pulses into radiant FELIZ 2027!)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hdrX = isLandscape ? hgCx : width * 0.5;
  const hdrPulse = 1 + Math.sin(t * 3.1) * 0.025 + (yearProgress > 0.9 ? Math.sin(t * 8) * 0.035 : 0);
  const hdrFont = Math.round((isLandscape ? 42 : 46) * s);
  ctx.translate(hdrX, headerY);
  ctx.scale(hdrPulse, hdrPulse);
  ctx.font = `italic 700 ${hdrFont}px Fraunces, Georgia, serif`;
  ctx.fillStyle = '#fef3c7';
  ctx.shadowColor = `rgba(234, 179, 56, ${(0.72 + Math.sin(t * 3) * 0.2).toFixed(3)})`;
  ctx.shadowBlur = (22 + transFlare * 16) * s;
  ctx.fillText(yearProgress > 0.92 ? '✦  2027  ✦' : '2026  →  2027', 0, 0);
  ctx.restore();

  // Golden-rimmed photo card
  const radius = Math.max(8, Math.min(36, settings.styleOptions.cornerRadius || 20)) * s;
  const fromPhoto = photos[slideState.fromIndex];
  const toPhoto = photos[slideState.toIndex];
  const current = photos[slideState.currentPhotoIndex];

  ctx.save();
  ctx.shadowColor = `rgba(218, 170, 52, ${(0.32 + Math.sin(t * 2.2) * 0.08 + transFlare * 0.3).toFixed(3)})`;
  ctx.shadowBlur = 30 * s;
  ctx.fillStyle = '#090712';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.clip();
  if (slideState.inTransition && fromPhoto && toPhoto && fromPhoto !== toPhoto) {
    const p = slideState.easedProgress;
    const mFrom = getClipMotionTransform(fromPhoto, 1, kbAmount);
    const mTo = getClipMotionTransform(toPhoto, 0, kbAmount);
    drawImageTransformed(ctx, fromPhoto, cardX, cardY, cardW, cardH, mFrom.zoom, mFrom.panRatioX);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p));
    drawImageTransformed(ctx, toPhoto, cardX, cardY, cardW, cardH, mTo.zoom, mTo.panRatioX);
    ctx.restore();
  } else if (current) {
    const ratio = slideState.timeInPhoto / Math.max(0.01, slideState.photoDuration);
    const m = getClipMotionTransform(current, ratio, kbAmount);
    drawImageTransformed(ctx, current, cardX, cardY, cardW, cardH, m.zoom, m.panRatioX);
  }
  ctx.restore();

  // Rotating champagne-gold border sheen gliding around the photo card
  const angle = t * 0.85;
  const bx1 = cardX + cardW * (0.5 + Math.cos(angle) * 0.65);
  const by1 = cardY + cardH * (0.5 + Math.sin(angle) * 0.65);
  const bx2 = cardX + cardW * (0.5 - Math.cos(angle) * 0.65);
  const by2 = cardY + cardH * (0.5 - Math.sin(angle) * 0.65);
  const borderGrad = ctx.createLinearGradient(bx1, by1, bx2, by2);
  borderGrad.addColorStop(0, '#fff7cc');
  borderGrad.addColorStop(0.35, '#d4a334');
  borderGrad.addColorStop(0.65, '#8a5d10');
  borderGrad.addColorStop(1, '#fff1b3');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = Math.max(2, (settings.styleOptions.borderWidth || 3) * s);
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.stroke();
  ctx.restore();

  // Animated hourglass pouring time from 2026 into 2027
  drawGoldenHourglass(ctx, hgCx, hgCy, hgW, hgH, yearProgress, t, transFlare);

  // Subtle progress bar + animated label under the hourglass
  ctx.save();
  const barW = isLandscape ? width * 0.24 : width * 0.5;
  const barH = Math.max(3, 5 * s);
  const barX = hgCx - barW * 0.5;
  const barY = footerY - 14 * s;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  drawRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
  ctx.fill();
  const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  fillGrad.addColorStop(0, '#d4a334');
  fillGrad.addColorStop(1, '#fff6cc');
  ctx.fillStyle = fillGrad;
  const fillW = Math.max(barH, barW * yearProgress);
  drawRoundedRect(ctx, barX, barY, fillW, barH, barH / 2);
  ctx.fill();

  // Glowing tip bead on progress bar
  ctx.fillStyle = '#fff9d6';
  ctx.shadowColor = '#f5c852';
  ctx.shadowBlur = 10 * s;
  ctx.beginPath();
  ctx.arc(barX + fillW, barY + barH * 0.5, Math.max(2.5, barH * 0.85), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round((isLandscape ? 20 : 22) * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(254, 243, 199, 0.94)';
  const remainingSec = Math.max(0, Math.ceil((1 - yearProgress) * totalDur));
  const label =
    yearProgress > 0.92
      ? 'FELIZ 2027!'
      : yearProgress > 0.65 && remainingSec <= 10
        ? `CONTAGEM • ${remainingSec}s PARA 2027`
        : 'CONTAGEM PARA 2027';
  ctx.fillText(label, hgCx, footerY + 12 * s);
  ctx.restore();
}

function drawBackgroundForStyle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: ProjectSettings,
  assets: RenderAssets,
  t = 0
): void {
  if (settings.visualStyle === 'original' && settings.background.mode === 'palette') {
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, width, height);
  } else if (settings.visualStyle === 'hourglass2027' && settings.background.mode === 'palette') {
    drawHourglass2027Backdrop(ctx, width, height, t);
  } else {
    drawBackground(ctx, width, height, settings, assets, t);
  }
}

function drawVisualStyleById(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  palette: (typeof PALETTES)[keyof typeof PALETTES],
  settings: ProjectSettings
): void {
  switch (settings.visualStyle) {
    case 'original':
      drawOriginalStyle(ctx, photos, slideState, layout, kbAmount);
      break;
    case 'mosaic':
      drawMosaicStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB);
      break;
    case 'polaroid':
      drawPolaroidStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentB);
      break;
    case 'filmstrip':
      drawFilmStripStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentB);
      break;
    case 'zoomflash':
      drawZoomFlashStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB);
      break;
    case 'blurred':
      drawBlurredBackdropStyle(ctx, photos, slideState, layout, kbAmount, palette.accentB);
      break;
    case 'cube3d':
      drawCube3DStyle(ctx, photos, slideState, layout, kbAmount, palette.accentA, palette.accentB);
      break;
    case 'magazine':
      drawMagazineStyle(ctx, photos, slideState, layout, kbAmount, palette.accentA);
      break;
    case 'glitch':
      drawGlitchStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB);
      break;
    case 'split':
      drawSplitStyle(ctx, photos, slideState, layout, kbAmount, palette.accentA, palette.accentB);
      break;
    case 'cinema':
      drawCinemaStyle(ctx, photos, slideState, layout, kbAmount, palette.accentB, settings);
      break;
    case 'neonframe':
      drawNeonFrameStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'collage':
      drawCollageStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'mirror':
      drawMirrorStyle(ctx, photos, slideState, layout, kbAmount, palette.accentB, settings);
      break;
    case 'hourglass2027':
      drawHourglass2027Style(ctx, photos, slideState, layout, t, kbAmount, settings);
      break;
    case 'kenburns':
      drawKenBurnsStyle(ctx, photos, slideState, layout, kbAmount);
      break;
    case 'glasscard':
      drawGlassCardStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'storyframe':
      drawStoryFrameStyle(ctx, photos, slideState, layout, kbAmount, palette.accentB, settings);
      break;
    case 'gallery':
      drawGalleryStyle(ctx, photos, slideState, layout, kbAmount, palette.accentA);
      break;
    case 'parallax':
      drawParallaxStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'lightglow':
      drawLightGlowStyle(ctx, photos, slideState, layout, t, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'morph':
      drawMorphStyle(ctx, photos, slideState, layout, kbAmount);
      break;
    case 'grid3':
      drawGrid3Style(ctx, photos, slideState, layout, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'grid2x2':
      drawGrid2x2Style(ctx, photos, slideState, layout, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'grid6':
      drawGrid6Style(ctx, photos, slideState, layout, kbAmount, palette.accentA, palette.accentB, settings);
      break;
    case 'carousel':
    default:
      drawCarouselStyle(ctx, photos, slideState, layout, kbAmount, palette.accentA, palette.accentB);
      break;
  }
}

// Per-slide WebGL GLSL transition rendering complete styled frames (no style snapping!)
function applyCustomTransitionOverlay(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  t: number,
  kbAmount: number,
  palette: (typeof PALETTES)[keyof typeof PALETTES],
  settings: ProjectSettings,
  assets: RenderAssets
): boolean {
  if (!slideState.inTransition) return false;
  const fromPhoto = photos[slideState.fromIndex];
  const toPhoto = photos[slideState.toIndex];
  const tr = toPhoto?.adjustments.transitionIn ?? 'auto';
  if (tr === 'auto' || !fromPhoto || !toPhoto) return false;

  const sFrom = ensureTransScratch('from', layout.width, layout.height);
  const sTo = ensureTransScratch('to', layout.width, layout.height);
  if (!sFrom || !sTo) return false;

  const [fromCanvas, fCtx] = sFrom;
  const [toCanvas, tCtx] = sTo;

  const fromState: SlideState = {
    ...slideState,
    effectiveIndex: slideState.fromIndex,
    currentPhotoIndex: slideState.fromIndex,
    toIndex: slideState.fromIndex,
    isPaused: true,
    inTransition: false,
    transitionProgress: 1,
    easedProgress: 1,
    timeInPhoto: slideState.photoDuration,
  };

  const toState: SlideState = {
    ...slideState,
    effectiveIndex: slideState.toIndex,
    currentPhotoIndex: slideState.toIndex,
    fromIndex: slideState.toIndex,
    isPaused: true,
    inTransition: false,
    transitionProgress: 1,
    easedProgress: 1,
    timeInPhoto: 0,
  };

  // Render complete styled frames (background + visualStyle) so transitions never glitch the layout
  drawBackgroundForStyle(fCtx, layout.width, layout.height, settings, assets, t);
  drawVisualStyleById(fCtx, photos, fromState, layout, t, kbAmount, palette, settings);

  drawBackgroundForStyle(tCtx, layout.width, layout.height, settings, assets, t);
  drawVisualStyleById(tCtx, photos, toState, layout, t, kbAmount, palette, settings);

  // Attempt GPU WebGL GLSL shader transition first
  const rendered = renderWebGLTransition(
    ctx,
    fromCanvas,
    toCanvas,
    tr,
    slideState.transitionProgress,
    layout.width,
    layout.height
  );
  if (rendered) return true;

  // Graceful Canvas2D fallback using the rendered styled frames (preserves style cleanly)
  const p = slideState.easedProgress;
  ctx.drawImage(fromCanvas, 0, 0, layout.width, layout.height);

  if (tr === 'flash') {
    if (p >= 0.5) ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    const a = Math.sin(slideState.transitionProgress * Math.PI) * 0.9;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(0, 0, layout.width, layout.height);
  } else if (tr === 'fadeblack') {
    if (p >= 0.5) ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    const a = Math.sin(slideState.transitionProgress * Math.PI);
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.fillRect(0, 0, layout.width, layout.height);
  } else if (tr === 'fade' || tr === 'lumafade' || tr === 'blur' || tr === 'pixelate' || tr === 'morph') {
    ctx.save();
    ctx.globalAlpha = p;
    ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    ctx.restore();
  } else if (tr === 'slide' || tr === 'whippan') {
    const offset = (1 - p) * layout.width;
    ctx.drawImage(toCanvas, offset, 0, layout.width, layout.height);
  } else if (tr === 'slide-right') {
    const offset = -(1 - p) * layout.width;
    ctx.drawImage(toCanvas, offset, 0, layout.width, layout.height);
  } else if (tr === 'slide-up') {
    const offset = (1 - p) * layout.height;
    ctx.drawImage(toCanvas, 0, offset, layout.width, layout.height);
  } else if (tr === 'slide-down') {
    const offset = -(1 - p) * layout.height;
    ctx.drawImage(toCanvas, 0, offset, layout.width, layout.height);
  } else if (tr === 'wipe' || tr === 'pagecurl') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, layout.width * p, layout.height);
    ctx.clip();
    ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    ctx.restore();
  } else if (tr === 'mask-circle') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(layout.width / 2, layout.height / 2, Math.hypot(layout.width, layout.height) * 0.6 * p, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    ctx.restore();
  } else if (tr === 'mask-diamond') {
    const r = (layout.width + layout.height) * 0.6 * p;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(layout.width / 2, layout.height / 2 - r);
    ctx.lineTo(layout.width / 2 + r, layout.height / 2);
    ctx.lineTo(layout.width / 2, layout.height / 2 + r);
    ctx.lineTo(layout.width / 2 - r, layout.height / 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    ctx.restore();
  } else if (tr === 'zoom' || tr === 'zoomblur' || tr === 'zoom-out') {
    const scale = tr === 'zoom-out' ? 0.75 + p * 0.25 : 1.35 - p * 0.35;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(layout.width / 2, layout.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-layout.width / 2, -layout.height / 2);
    ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    ctx.restore();
  } else if (tr === 'spin') {
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(layout.width / 2, layout.height / 2);
    ctx.rotate((1 - p) * 0.45);
    ctx.translate(-layout.width / 2, -layout.height / 2);
    ctx.drawImage(toCanvas, 0, 0, layout.width, layout.height);
    ctx.restore();
  } else if (tr === 'glitch') {
    ctx.save();
    ctx.globalAlpha = p;
    ctx.drawImage(toCanvas, Math.sin(p * 30) * 16, 0, layout.width, layout.height);
    ctx.restore();
  }
  return true;
}

// ==================== ORIGINAL / CLEAN MEDIA MODE ====================

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function getClipMotionTransform(
  photo: PhotoItem,
  ratio: number,
  kbAmount: number
): { zoom: number; panRatioX: number } {
  const eased = easeInOutCubic(ratio);
  const preset = photo.adjustments.motionPreset ?? 'auto';
  if (preset === 'zoom-in') {
    return { zoom: 1 + 0.16 * eased, panRatioX: 0 };
  }
  if (preset === 'zoom-out') {
    return { zoom: 1.16 - 0.16 * eased, panRatioX: 0 };
  }
  if (preset === 'pan-left') {
    return { zoom: 1.12, panRatioX: -0.75 + 1.5 * eased };
  }
  if (preset === 'pan-right') {
    return { zoom: 1.12, panRatioX: 0.75 - 1.5 * eased };
  }
  return { zoom: 1 + kbAmount * eased, panRatioX: 0 };
}

function drawOriginalStyle(
  ctx: CanvasRenderingContext2D,
  photos: PhotoItem[],
  slideState: SlideState,
  layout: LayoutMetrics,
  kbAmount: number
): void {
  const { width, height } = layout;
  const fromPhoto = photos[slideState.fromIndex];
  const toPhoto = photos[slideState.toIndex];
  const current = photos[slideState.currentPhotoIndex];

  if (slideState.inTransition && fromPhoto && toPhoto && fromPhoto !== toPhoto) {
    const p = slideState.easedProgress;
    const mFrom = getClipMotionTransform(fromPhoto, 1, kbAmount);
    const mTo = getClipMotionTransform(toPhoto, 0, kbAmount);
    ctx.save();
    drawImageTransformed(ctx, fromPhoto, 0, 0, width, height, mFrom.zoom, mFrom.panRatioX);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p));
    drawImageTransformed(ctx, toPhoto, 0, 0, width, height, mTo.zoom, mTo.panRatioX);
    ctx.restore();
    return;
  }

  if (current) {
    const ratio = slideState.timeInPhoto / Math.max(0.01, slideState.photoDuration);
    const m = getClipMotionTransform(current, ratio, kbAmount);
    drawImageTransformed(ctx, current, 0, 0, width, height, m.zoom, m.panRatioX);
  }
}

// ==================== MASTER FRAME RENDERER ====================

export function renderFrameAtTime(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  photos: PhotoItem[],
  settings: ProjectSettings,
  assets: RenderAssets = {},
  options: RenderOptions = {}
): SlideState {
  activeBypassFx = Boolean(options.bypassFx);
  const palette = PALETTES[settings.palette];
  const layout = getLayoutMetrics(width, height, settings);
  const { outroStart } = buildTimelineSegments(photos, settings);
  const slideState = getSlideState(t, photos, settings);
  const kbAmount = getKenBurnsAmount(settings);

  const effectSet = new Set(settings.effects);
  if (settings.showParticles) effectSet.add('particles');
  if (settings.showGhosts) effectSet.add('ghosts');

  drawBackgroundForStyle(ctx, width, height, settings, assets, t);
  drawEffectsLayer(ctx, effectSet, width, height, t, layout.minDim, palette.particleHueRange, palette.accentA, palette.accentB, 'back');

  const energy = sampleAudioEnergy(assets.audioTrack ?? null, settings.audio, t);
  if (energy > 0 && settings.audio.visualizer === 'pulse') {
    drawAudioVisualizer(ctx, 'pulse', energy, width, height, t, palette.accentA, palette.accentB);
  }

  if (slideState.isIntro) {
    drawIntroCard(
      ctx,
      settings,
      layout,
      slideState.introProgress,
      palette.accentA,
      palette.accentB,
      assets.introImage
    );
    drawEffectsLayer(ctx, effectSet, width, height, t, layout.minDim, palette.particleHueRange, palette.accentA, palette.accentB, 'front');
    return slideState;
  }

  if (slideState.isOutro) {
    drawOutroCard(
      ctx,
      settings,
      layout,
      t,
      slideState.outroAlpha,
      palette.accentA,
      palette.accentB,
      assets.outroImage
    );
    drawEffectsLayer(ctx, effectSet, width, height, t, layout.minDim, palette.particleHueRange, palette.accentA, palette.accentB, 'front');
    return slideState;
  }

  if (settings.showBrandTitle) {
    drawBrandTitle(ctx, settings.brandTitle, layout, palette.accentA);
  }

  if (photos.length > 0) {
    const handledCustomTransition = applyCustomTransitionOverlay(
      ctx,
      photos,
      slideState,
      layout,
      t,
      kbAmount,
      palette,
      settings,
      assets
    );
    if (!handledCustomTransition) {
      drawVisualStyleById(ctx, photos, slideState, layout, t, kbAmount, palette, settings);
    }

    if (settings.showCaptions) {
      const current = photos[slideState.currentPhotoIndex];
      const timeUntilOutro = outroStart - t;
      const fadeOut =
        settings.showOutro && timeUntilOutro < CAPTION_FADE_OUT
          ? Math.max(0, timeUntilOutro / CAPTION_FADE_OUT)
          : 1;
      if (current?.caption) {
        drawCaption(ctx, current.caption, layout, settings, slideState, fadeOut);
      }
    }
  }

  if (settings.showProjectBadge) {
    drawNeonProjectBadge(ctx, settings.projectName || settings.brandTitle, layout, t, palette.accentA, palette.accentB);
  }

  drawFreeOverlays(ctx, settings, layout);
  drawWatermark(ctx, settings, layout, assets.watermarkImage);

  if (energy > 0 && settings.audio.visualizer === 'bars') {
    drawAudioVisualizer(ctx, 'bars', energy, width, height, t, palette.accentA, palette.accentB);
  }

  drawEffectsLayer(ctx, effectSet, width, height, t, layout.minDim, palette.particleHueRange, palette.accentA, palette.accentB, 'front');

  // Subtle depth vignette controlled by styleOptions.vignette
  const vigAlpha = Math.max(0, Math.min(0.85, (settings.styleOptions?.vignette ?? 34) / 100));
  if (vigAlpha > 0.01) {
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.34,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, `rgba(0,0,0,${vigAlpha})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  // Per-clip fade in / fade out overlay (works across all 14 visual styles)
  if (!slideState.isIntro && !slideState.isOutro && slideState.isPaused && photos.length > 0) {
    const activeClip = photos[slideState.currentPhotoIndex];
    const fi = activeClip?.adjustments.fadeIn ?? 0;
    const fo = activeClip?.adjustments.fadeOut ?? 0;
    let blackAlpha = 0;
    if (fi > 0.02 && slideState.timeInPhoto < fi) {
      blackAlpha = Math.max(blackAlpha, 1 - Math.max(0, slideState.timeInPhoto / fi));
    }
    const timeRemaining = Math.max(0, slideState.photoDuration - slideState.timeInPhoto);
    if (fo > 0.02 && timeRemaining < fo) {
      blackAlpha = Math.max(blackAlpha, 1 - timeRemaining / fo);
    }
    if (blackAlpha > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(0,0,0,${Math.min(1, blackAlpha)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  // Apply combinable pro post-processing effects (portrait blur, tilt-shift, glow, grain, duotone, chromatic, pixelate, posterize)
  if (!activeBypassFx) {
    applyProEffectsPostPass(ctx, width, height, settings.proEffects, t);
  }
  activeBypassFx = false;

  return slideState;
}
