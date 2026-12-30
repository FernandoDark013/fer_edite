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
import { buildTimelineSegments, getSlideState } from './timeline';
import { renderWebGLTransition } from './webglTransitions';

const CAPTION_FADE_OUT = 0.4;
const DEV_YEAR = '2026';

export interface RenderAssets {
  bgImage?: HTMLImageElement | null;
  watermarkImage?: HTMLImageElement | null;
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
  const userPanX = panPctX * dw * 0.35;
  const userPanY = panPctY * dh * 0.35;

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();

  if (useBlurBg) {
    // Draw zoomed blurred background so media fits without cropping
    ctx.save();
    ctx.filter = filterStr === 'none' ? 'blur(22px) brightness(0.62)' : `${filterStr} blur(22px) brightness(0.62)`;
    ctx.globalAlpha *= clipAlpha;
    const bgScale = Math.max(dw / effW, dh / effH) * 1.15;
    ctx.translate(dx + dw / 2, dy + dh / 2);
    if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
    if (adj.flipH) ctx.scale(-1, 1);
    ctx.drawImage(source, (-nw * bgScale) / 2, (-nh * bgScale) / 2, nw * bgScale, nh * bgScale);
    ctx.restore();

    // Draw sharp foreground fitted cleanly inside container
    ctx.save();
    ctx.filter = filterStr;
    ctx.globalAlpha *= clipAlpha;
    const fgScale = Math.min(dw / effW, dh / effH) * combinedZoom;
    ctx.translate(dx + dw / 2 + userPanX, dy + dh / 2 + userPanY);
    if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
    if (adj.flipH) ctx.scale(-1, 1);
    ctx.drawImage(source, (-nw * fgScale) / 2, (-nh * fgScale) / 2, nw * fgScale, nh * fgScale);
    ctx.restore();
    ctx.restore();
    return;
  }

  // Standard cover mode respecting focal point, zoom, cropZoom, panX/panY, opacity, rotation, flip, and color filters
  ctx.filter = filterStr;
  ctx.globalAlpha *= clipAlpha;
  let baseScale = Math.max(dw / effW, dh / effH) * combinedZoom;
  const drawW = nw * baseScale;
  const drawH = nh * baseScale;

  let shiftY = 0;
  if (imgAspect < areaAspect) {
    const excessY = Math.max(0, (effH * baseScale - dh) / 2);
    if (adj.focalPoint === 'top') shiftY = excessY * 0.85;
    else if (adj.focalPoint === 'bottom') shiftY = -excessY * 0.85;
  }
  const excessX = Math.max(0, (effW * baseScale - dw) / 2);
  const shiftX = -panRatioX * excessX + userPanX;

  ctx.translate(dx + dw / 2 + shiftX, dy + dh / 2 + shiftY + userPanY);
  if (adj.rotation) ctx.rotate((adj.rotation * Math.PI) / 180);
  if (adj.flipH) ctx.scale(-1, 1);
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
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

  const titleY = settings.showBrandTitle ? (isLandscape ? height * 0.09 : height * 0.082) : 0;
  const topClear = settings.showBrandTitle ? titleY + height * 0.055 : height * 0.045;
  const bottomReserve =
    (settings.showCaptions && settings.captionStyle.position === 'bottom' ? height * 0.11 : 0) +
    (settings.showProjectBadge ? height * 0.09 : 0) +
    height * 0.035;

  const availableH = Math.max(height * 0.45, height - topClear - bottomReserve);
  const stageCenterY = topClear + availableH * 0.5;
  const captionTopY = topClear + availableH + height * 0.012;
  const badgeCenterY = Math.min(height - height * 0.075, height - height * 0.075);

  return { width, height, minDim, s, isLandscape, isSquare, titleY, stageCenterY, captionTopY, badgeCenterY };
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: ProjectSettings,
  assets: RenderAssets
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
  const radius = layout.isLandscape ? layout.width * 0.32 : layout.width * 0.4;
  const baseW = (layout.isLandscape ? 235 : 225) * s;
  const baseH = (layout.isLandscape ? 305 : layout.isSquare ? 290 : 320) * s;
  const frontBoost = layout.isLandscape ? 1.85 : layout.isSquare ? 1.95 : 2.35;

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
  const mainW = (layout.isLandscape ? 520 : 540) * s;
  const mainH = (layout.isLandscape ? 600 : layout.isSquare ? 580 : 720) * s;
  const orbW = 210 * s;
  const orbH = 265 * s;
  const orbitRx = layout.isLandscape ? layout.width * 0.34 : 310 * s;
  const orbitRy = layout.isLandscape ? layout.height * 0.16 : 190 * s;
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
  const polaroidW = (layout.isLandscape ? 430 : 490) * s;
  const polaroidH = (layout.isLandscape ? 515 : 605) * s;
  const border = 22 * s;
  const bottomBorder = 98 * s;
  const wobble = Math.sin(t * 1.8) * 0.025;
  const floatY = Math.sin(t * 1.5) * 9 * s;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;
  const transEase = slideState.inTransition ? slideState.easedProgress : 1;
  const spread = layout.isLandscape ? 235 * s : 145 * s;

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
  const stripH = layout.isLandscape ? layout.height * 0.56 : layout.isSquare ? layout.height * 0.56 : layout.height * 0.42;
  const stripTop = layout.stageCenterY - stripH / 2;
  const stripBottom = stripTop + stripH;

  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, stripTop, layout.width, stripH);

  const photoH = stripH - 82 * s;
  const photoW = layout.isLandscape ? photoH * 1.15 : layout.isSquare ? photoH * 0.85 : photoH * 0.72;
  const stepWidth = photoW + 28 * s;
  const photoY = stripTop + 41 * s;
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
  const baseW = (layout.isLandscape ? 580 : layout.isSquare ? 590 : 620) * s;
  const baseH = (layout.isLandscape ? 540 : layout.isSquare ? 610 : 820) * s;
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
  const w = layout.isLandscape ? layout.width * 0.72 : layout.width * 0.84;
  const h = layout.isLandscape ? layout.height * 0.66 : layout.isSquare ? layout.height * 0.68 : layout.height * 0.62;
  const x = (layout.width - w) / 2;
  const y = layout.stageCenterY - h / 2;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  ctx.save();
  ctx.globalAlpha = slideState.inTransition ? 0.5 + 0.5 * Math.abs(slideState.easedProgress - 0.5) * 2 : 1;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 40 * s;
  drawRoundedRect(ctx, x, y, w, h, 24 * s);
  ctx.fillStyle = '#0d1017';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 24 * s);
  ctx.clip();
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * (kbAmount * 0.6), 0, true);
  ctx.restore();

  ctx.strokeStyle = `${accentB}aa`;
  ctx.lineWidth = 3 * s;
  drawRoundedRect(ctx, x, y, w, h, 24 * s);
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
  const w = (layout.isLandscape ? 580 : 620) * s;
  const h = (layout.isLandscape ? 540 : layout.isSquare ? 620 : 820) * s;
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
  const pageW = (layout.isLandscape ? 600 : 620) * s;
  const pageH = (layout.isLandscape ? 540 : layout.isSquare ? 640 : 840) * s;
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

  const pad = 26 * s;
  drawImageTransformed(ctx, curPhoto, x + pad, y + pad, pageW - pad * 2, pageH - pad * 3.4, 1 + kbProgress * kbAmount * 0.5);

  ctx.fillStyle = '#18181b';
  ctx.font = `600 ${Math.round(22 * s)}px 'JetBrains Mono', monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`EDIÇÃO ${String(curIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, x + pad, y + pageH - pad * 1.3);
  ctx.fillStyle = accentA;
  ctx.fillRect(x + pageW - pad - 56 * s, y + pageH - pad * 1.35, 56 * s, 4 * s);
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
      drawImageTransformed(ctx, prevPhoto, x + pad, y + pad, pageW - pad * 2, pageH - pad * 3.4);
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
  const w = (layout.isLandscape ? 620 : 650) * s;
  const h = (layout.isLandscape ? 540 : layout.isSquare ? 620 : 840) * s;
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

  ctx.globalAlpha = glitchPower > 0.5 ? 0.78 : 1;
  drawImageTransformed(ctx, photo, x, y, w, h, 1 + kbProgress * kbAmount);

  // Subtle VHS scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let ly = y; ly < y + h; ly += Math.max(4, 6 * s)) {
    ctx.fillRect(x, ly, w, 1.8 * s);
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

  const pad = 34 * s;
  const gap = 18 * s;
  const topY = layout.stageCenterY - (layout.isLandscape ? 255 : 360) * s;
  const totalH = (layout.isLandscape ? 510 : 720) * s;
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
    const mainH = totalH * 0.64;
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
  const barH = layout.isLandscape ? layout.height * 0.12 : layout.height * 0.145;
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

  const w = layout.isLandscape ? layout.width * 0.72 : layout.width * 0.8;
  const h = layout.isLandscape ? layout.height * 0.64 : layout.isSquare ? layout.height * 0.64 : layout.height * 0.58;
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

  const mainW = (layout.isLandscape ? 540 : 580) * s;
  const mainH = (layout.isLandscape ? 560 : layout.isSquare ? 590 : 740) * s;
  const subW = mainW * 0.56;
  const subH = mainH * 0.5;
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

  const w = layout.isLandscape ? layout.width * 0.6 : layout.width * 0.78;
  const h = layout.isLandscape ? layout.height * 0.52 : layout.isSquare ? layout.height * 0.5 : layout.height * 0.48;
  const x = layout.width / 2 - w / 2;
  const y = layout.stageCenterY - h * 0.62;
  const kbProgress = slideState.photoDuration > 0 ? Math.min(1, slideState.timeInPhoto / slideState.photoDuration) : 0;

  // Glossy reflection below hero frame
  const refH = h * 0.44;
  const refY = y + h + 14 * s;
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

function drawIntroCard(
  ctx: CanvasRenderingContext2D,
  settings: ProjectSettings,
  layout: LayoutMetrics,
  progress: number,
  accentA: string,
  accentB: string
): void {
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.height / 2;
  const fadeIn = Math.min(1, progress / 0.25);
  const fadeOut = progress > 0.78 ? Math.max(0, 1 - (progress - 0.78) / 0.22) : 1;
  const alpha = fadeIn * fadeOut;
  const scale = 0.92 + Math.min(1, progress / 0.6) * 0.08;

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
  accentB: string
): void {
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0.01) return;
  const s = layout.s;
  const cx = layout.width / 2;
  const cy = layout.height / 2;
  const pad = 48 * s;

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

function drawBackgroundForStyle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: ProjectSettings,
  assets: RenderAssets
): void {
  if (settings.visualStyle === 'original' && settings.background.mode === 'palette') {
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, width, height);
  } else {
    drawBackground(ctx, width, height, settings, assets);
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
  drawBackgroundForStyle(fCtx, layout.width, layout.height, settings, assets);
  drawVisualStyleById(fCtx, photos, fromState, layout, t, kbAmount, palette, settings);

  drawBackgroundForStyle(tCtx, layout.width, layout.height, settings, assets);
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

  drawBackgroundForStyle(ctx, width, height, settings, assets);
  drawEffectsLayer(ctx, effectSet, width, height, t, layout.minDim, palette.particleHueRange, palette.accentA, palette.accentB, 'back');

  const energy = sampleAudioEnergy(assets.audioTrack ?? null, settings.audio, t);
  if (energy > 0 && settings.audio.visualizer === 'pulse') {
    drawAudioVisualizer(ctx, 'pulse', energy, width, height, t, palette.accentA, palette.accentB);
  }

  if (slideState.isIntro) {
    drawIntroCard(ctx, settings, layout, slideState.introProgress, palette.accentA, palette.accentB);
    drawEffectsLayer(ctx, effectSet, width, height, t, layout.minDim, palette.particleHueRange, palette.accentA, palette.accentB, 'front');
    return slideState;
  }

  if (slideState.isOutro) {
    drawOutroCard(ctx, settings, layout, t, slideState.outroAlpha, palette.accentA, palette.accentB);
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
