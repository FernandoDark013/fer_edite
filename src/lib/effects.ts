import type { AudioVisualizerStyle, EffectId } from '../types/editor';

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const PARTICLE_SEEDS = Array.from({ length: 28 }, (_, i) => ({
  x0: seededRandom(i * 11 + 1),
  y0: seededRandom(i * 11 + 2),
  vx: (seededRandom(i * 11 + 3) - 0.5) * 0.035,
  vy: (seededRandom(i * 11 + 4) - 0.5) * 0.035,
  size: seededRandom(i * 11 + 5) * 2.6 + 1.2,
  baseOpacity: seededRandom(i * 11 + 6) * 0.42 + 0.18,
  twinkleSpeed: 1.4 + seededRandom(i * 11 + 7) * 2.2,
  twinklePhase: seededRandom(i * 11 + 8) * Math.PI * 2,
  hueMix: seededRandom(i * 11 + 9),
}));

const GHOST_SEEDS = Array.from({ length: 5 }, (_, i) => ({
  edge: i % 4,
  lane: 0.16 + seededRandom(i * 17 + 1) * 0.68,
  speedMul: 0.08 + seededRandom(i * 17 + 2) * 0.05,
  drift: (seededRandom(i * 17 + 3) - 0.5) * 0.08,
  phaseOffset: seededRandom(i * 17 + 4),
  sizeFactor: 22 + seededRandom(i * 17 + 5) * 18,
  baseOpacity: 0.42 + seededRandom(i * 17 + 6) * 0.25,
  wobbleSpeed: 2.0 + seededRandom(i * 17 + 7) * 1.4,
  wobblePhase: seededRandom(i * 17 + 8) * Math.PI * 2,
}));

const SNOW_SEEDS = Array.from({ length: 48 }, (_, i) => ({
  x0: seededRandom(i * 13 + 3),
  y0: seededRandom(i * 13 + 7),
  speedY: 0.08 + seededRandom(i * 13 + 11) * 0.11,
  swayAmp: 0.015 + seededRandom(i * 13 + 17) * 0.025,
  swayFreq: 1.2 + seededRandom(i * 13 + 19) * 1.8,
  size: 1.8 + seededRandom(i * 13 + 23) * 3.8,
  alpha: 0.4 + seededRandom(i * 13 + 29) * 0.45,
}));

const RAIN_SEEDS = Array.from({ length: 55 }, (_, i) => ({
  x0: seededRandom(i * 19 + 2),
  y0: seededRandom(i * 19 + 5),
  speedY: 0.65 + seededRandom(i * 19 + 8) * 0.45,
  len: 18 + seededRandom(i * 19 + 12) * 28,
  alpha: 0.16 + seededRandom(i * 19 + 15) * 0.26,
}));

const CONFETTI_COLORS = ['#ff2bd6', '#00e5ff', '#facc15', '#fb7185', '#34d399', '#a78bfa'];
const CONFETTI_SEEDS = Array.from({ length: 40 }, (_, i) => ({
  x0: seededRandom(i * 23 + 1),
  y0: seededRandom(i * 23 + 4),
  speedY: 0.14 + seededRandom(i * 23 + 7) * 0.16,
  sway: 0.025 + seededRandom(i * 23 + 10) * 0.03,
  spin: (seededRandom(i * 23 + 13) - 0.5) * 7,
  w: 6 + seededRandom(i * 23 + 16) * 7,
  h: 3 + seededRandom(i * 23 + 19) * 4,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
}));

const HEART_SEEDS = Array.from({ length: 16 }, (_, i) => ({
  x0: seededRandom(i * 31 + 2),
  y0: seededRandom(i * 31 + 6),
  speedY: 0.09 + seededRandom(i * 31 + 9) * 0.09,
  sway: 0.02 + seededRandom(i * 31 + 12) * 0.025,
  size: 10 + seededRandom(i * 31 + 15) * 14,
  alpha: 0.35 + seededRandom(i * 31 + 18) * 0.4,
}));

const SPARK_SEEDS = Array.from({ length: 34 }, (_, i) => ({
  x0: seededRandom(i * 37 + 1),
  y0: seededRandom(i * 37 + 4),
  speedY: 0.22 + seededRandom(i * 37 + 7) * 0.22,
  drift: (seededRandom(i * 37 + 10) - 0.5) * 0.09,
  size: 1.5 + seededRandom(i * 37 + 13) * 2.5,
  phase: seededRandom(i * 37 + 16) * Math.PI * 2,
}));

export function drawEffectsLayer(
  ctx: CanvasRenderingContext2D,
  effects: Set<EffectId>,
  width: number,
  height: number,
  t: number,
  minDim: number,
  hueRange: [number, number],
  accentA: string,
  accentB: string,
  layer: 'back' | 'front'
): void {
  const s = minDim / 720;

  if (layer === 'back') {
    if (effects.has('particles')) {
      for (const p of PARTICLE_SEEDS) {
        const x = (((p.x0 + p.vx * t) % 1) + 1) % 1 * width;
        const y = (((p.y0 + p.vy * t) % 1) + 1) % 1 * height;
        const alpha = Math.max(
          0.08,
          Math.min(0.75, p.baseOpacity + Math.sin(t * p.twinkleSpeed + p.twinklePhase) * 0.16)
        );
        const hue = hueRange[0] + p.hueMix * (hueRange[1] - hueRange[0]);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = `hsl(${hue}, 80%, 74%)`;
        ctx.shadowBlur = 10 * s;
        ctx.shadowColor = `hsl(${hue}, 80%, 74%)`;
        ctx.beginPath();
        ctx.arc(x, y, p.size * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (effects.has('lightleak')) {
      const lx = width * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.6)));
      const ly = height * (0.25 + 0.45 * (0.5 + 0.5 * Math.cos(t * 0.45)));
      const r = Math.max(width, height) * 0.65;
      const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
      grad.addColorStop(0, `${accentA}38`);
      grad.addColorStop(0.5, `${accentB}18`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    return;
  }

  // Front atmospheric overlays
  if (effects.has('ghosts')) {
    const margin = 110 * s;
    for (const g of GHOST_SEEDS) {
      const progress = (t * g.speedMul + g.phaseOffset) % 1;
      const wobble = Math.sin(t * g.wobbleSpeed + g.wobblePhase) * 18 * s;
      let x = 0;
      let y = 0;
      if (g.edge === 0) {
        x = -margin + progress * (width + margin * 2);
        y = height * g.lane + (progress - 0.5) * height * g.drift + wobble;
      } else if (g.edge === 1) {
        x = width + margin - progress * (width + margin * 2);
        y = height * g.lane + (progress - 0.5) * height * g.drift + wobble;
      } else if (g.edge === 2) {
        x = width * g.lane + (progress - 0.5) * width * g.drift + wobble;
        y = -margin + progress * (height + margin * 2);
      } else {
        x = width * g.lane + (progress - 0.5) * width * g.drift + wobble;
        y = height + margin - progress * (height + margin * 2);
      }

      const size = g.sizeFactor * s;
      const fadeEdge = Math.sin(progress * Math.PI);
      ctx.save();
      ctx.globalAlpha = g.baseOpacity * Math.min(1, fadeEdge * 2.2);
      ctx.shadowColor = 'rgba(180, 225, 255, 0.85)';
      ctx.shadowBlur = size * 0.6;
      ctx.fillStyle = 'rgba(245, 250, 255, 0.92)';

      const left = x - size * 0.7;
      const right = x + size * 0.7;
      const top = y - size;
      const bottom = y + size * 0.6;

      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(left, top + size * 0.4);
      ctx.arc(x, top + size * 0.4, size * 0.7, Math.PI, 2 * Math.PI, false);
      ctx.lineTo(right, bottom);

      const waveCount = 4;
      const waveWidth = (right - left) / waveCount;
      for (let i = 0; i < waveCount; i++) {
        const sx = right - i * waveWidth;
        const ex = sx - waveWidth;
        const mx = (sx + ex) / 2;
        const my = bottom + (i % 2 === 0 ? size * 0.16 : -size * 0.08);
        ctx.quadraticCurveTo(mx, my, ex, bottom);
      }
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(24, 28, 44, 0.95)';
      const eyeY = top + size * 0.55;
      const eyeSpacing = size * 0.25;
      ctx.beginPath();
      ctx.ellipse(x - eyeSpacing, eyeY, size * 0.11, size * 0.16, 0, 0, Math.PI * 2);
      ctx.ellipse(x + eyeSpacing, eyeY, size * 0.11, size * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - eyeSpacing + size * 0.03, eyeY - size * 0.04, size * 0.04, 0, Math.PI * 2);
      ctx.arc(x + eyeSpacing + size * 0.03, eyeY - size * 0.04, size * 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (effects.has('snow')) {
    ctx.save();
    ctx.fillStyle = '#f8fafc';
    for (const fl of SNOW_SEEDS) {
      const y = ((fl.y0 + fl.speedY * t) % 1) * height;
      const x = (((fl.x0 + Math.sin(t * fl.swayFreq + fl.y0 * 10) * fl.swayAmp) % 1) + 1) % 1 * width;
      ctx.globalAlpha = fl.alpha;
      ctx.beginPath();
      ctx.arc(x, y, fl.size * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (effects.has('rain')) {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 1.5 * s;
    for (const drop of RAIN_SEEDS) {
      const y = ((drop.y0 + drop.speedY * t) % 1) * (height + 40) - 20;
      const x = (((drop.x0 - drop.speedY * t * 0.12) % 1) + 1) % 1 * width;
      ctx.globalAlpha = drop.alpha;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4 * s, y + drop.len * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (effects.has('confetti')) {
    for (const c of CONFETTI_SEEDS) {
      const y = ((c.y0 + c.speedY * t) % 1) * height;
      const x = (((c.x0 + Math.sin(t * 2 + c.y0 * 12) * c.sway) % 1) + 1) % 1 * width;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * c.spin);
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.85;
      ctx.fillRect((-c.w * s) / 2, (-c.h * s) / 2, c.w * s, c.h * s);
      ctx.restore();
    }
  }

  if (effects.has('hearts')) {
    for (const h of HEART_SEEDS) {
      const y = (1 - ((h.y0 + h.speedY * t) % 1)) * (height + 40) - 20;
      const x = (((h.x0 + Math.sin(t * 1.6 + h.y0 * 9) * h.sway) % 1) + 1) % 1 * width;
      const sz = h.size * s;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = h.alpha;
      ctx.fillStyle = '#fb7185';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 10 * s;
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.3);
      ctx.bezierCurveTo(-sz * 0.6, -sz * 0.2, -sz * 0.9, -sz * 0.8, 0, -sz * 0.35);
      ctx.bezierCurveTo(sz * 0.9, -sz * 0.8, sz * 0.6, -sz * 0.2, 0, sz * 0.3);
      ctx.fill();
      ctx.restore();
    }
  }

  if (effects.has('sparks')) {
    for (const sp of SPARK_SEEDS) {
      const y = (1 - ((sp.y0 + sp.speedY * t) % 1)) * height;
      const x = (((sp.x0 + sp.drift * t) % 1) + 1) % 1 * width;
      const flicker = 0.5 + 0.5 * Math.sin(t * 10 + sp.phase);
      ctx.save();
      ctx.globalAlpha = 0.35 + flicker * 0.55;
      ctx.fillStyle = flicker > 0.5 ? '#fde047' : '#fb923c';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12 * s;
      ctx.beginPath();
      ctx.arc(x, y, sp.size * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (effects.has('grain')) {
    const tick = Math.floor(t * 18);
    ctx.save();
    for (let i = 0; i < 160; i++) {
      const gx = seededRandom(tick * 131 + i * 7) * width;
      const gy = seededRandom(tick * 137 + i * 11) * height;
      const bright = seededRandom(tick * 149 + i * 13) > 0.5;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(gx, gy, 2.2 * s, 2.2 * s);
    }
    ctx.restore();
  }
}

export function drawAudioVisualizer(
  ctx: CanvasRenderingContext2D,
  style: AudioVisualizerStyle,
  energy: number,
  width: number,
  height: number,
  t: number,
  accentA: string,
  accentB: string
): void {
  if (style === 'none' || energy <= 0.005) return;
  const s = Math.min(width, height) / 720;

  if (style === 'pulse') {
    const r = Math.min(width, height) * (0.4 + energy * 0.18);
    const grad = ctx.createRadialGradient(width / 2, height / 2, r * 0.25, width / 2, height / 2, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.75, `${accentB}${Math.round(energy * 48).toString(16).padStart(2, '0')}`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  // Spectrum bars centered neatly along the bottom
  const count = 24;
  const barW = Math.max(3, 8 * s);
  const gap = Math.max(3, 6 * s);
  const totalW = count * barW + (count - 1) * gap;
  const startX = (width - totalW) / 2;
  const baseY = height - 16 * s;
  const maxBarH = 54 * s;

  ctx.save();
  for (let i = 0; i < count; i++) {
    const centerBias = 1 - Math.abs(i - (count - 1) / 2) / (count / 2);
    const wave = 0.45 + 0.55 * Math.abs(Math.sin(t * 7.5 + i * 0.55));
    const barH = Math.max(4 * s, maxBarH * energy * (0.35 + centerBias * 0.65) * wave);
    const x = startX + i * (barW + gap);
    const grad = ctx.createLinearGradient(0, baseY - barH, 0, baseY);
    grad.addColorStop(0, accentA);
    grad.addColorStop(1, accentB);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.roundRect(x, baseY - barH, barW, barH, barW / 2);
    ctx.fill();
  }
  ctx.restore();
}
