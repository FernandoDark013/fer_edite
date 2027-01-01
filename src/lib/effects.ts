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

const BEE_SEEDS = Array.from({ length: 6 }, (_, i) => ({
  cx: 0.18 + seededRandom(i * 41 + 1) * 0.64,
  cy: 0.16 + seededRandom(i * 41 + 2) * 0.68,
  rx: 0.22 + seededRandom(i * 41 + 3) * 0.22,
  ry: 0.1 + seededRandom(i * 41 + 4) * 0.14,
  fx: 0.42 + seededRandom(i * 41 + 5) * 0.36,
  fy: 0.78 + seededRandom(i * 41 + 6) * 0.65,
  phase: seededRandom(i * 41 + 7) * Math.PI * 2,
  size: 13 + seededRandom(i * 41 + 8) * 7,
  wingSpeed: 36 + seededRandom(i * 41 + 9) * 14,
}));

const BUTTERFLY_COLORS = [
  ['#f472b6', '#fbcfe8'],
  ['#38bdf8', '#bae6fd'],
  ['#fbbf24', '#fef08a'],
  ['#c084fc', '#e9d5ff'],
  ['#34d399', '#a7f3d0'],
] as const;
const BUTTERFLY_SEEDS = Array.from({ length: 5 }, (_, i) => ({
  x0: seededRandom(i * 43 + 1),
  y0: 0.15 + seededRandom(i * 43 + 2) * 0.7,
  speedX: (i % 2 === 0 ? 1 : -1) * (0.09 + seededRandom(i * 43 + 3) * 0.06),
  waveAmp: 0.06 + seededRandom(i * 43 + 4) * 0.06,
  waveFreq: 1.4 + seededRandom(i * 43 + 5) * 1.1,
  flapSpeed: 10 + seededRandom(i * 43 + 6) * 5,
  size: 14 + seededRandom(i * 43 + 7) * 8,
  phase: seededRandom(i * 43 + 8) * Math.PI * 2,
  colors: BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length],
}));

const FIREFLY_SEEDS = Array.from({ length: 22 }, (_, i) => ({
  x0: seededRandom(i * 47 + 1),
  y0: seededRandom(i * 47 + 2),
  vx: (seededRandom(i * 47 + 3) - 0.5) * 0.05,
  vy: (seededRandom(i * 47 + 4) - 0.5) * 0.04,
  pulseSpeed: 1.8 + seededRandom(i * 47 + 5) * 2.4,
  phase: seededRandom(i * 47 + 6) * Math.PI * 2,
  size: 2.2 + seededRandom(i * 47 + 7) * 2.4,
}));

const PETAL_COLORS = ['#fda4af', '#fbcfe8', '#fecdd3', '#fed7aa'];
const PETAL_SEEDS = Array.from({ length: 24 }, (_, i) => ({
  x0: seededRandom(i * 53 + 1),
  y0: seededRandom(i * 53 + 2),
  speedY: 0.09 + seededRandom(i * 53 + 3) * 0.1,
  swayAmp: 0.03 + seededRandom(i * 53 + 4) * 0.04,
  swayFreq: 1.1 + seededRandom(i * 53 + 5) * 1.3,
  spin: (seededRandom(i * 53 + 6) - 0.5) * 3.5,
  size: 6 + seededRandom(i * 53 + 7) * 6,
  color: PETAL_COLORS[i % PETAL_COLORS.length],
}));

const BUBBLE_SEEDS = Array.from({ length: 18 }, (_, i) => ({
  x0: seededRandom(i * 59 + 1),
  y0: seededRandom(i * 59 + 2),
  speedY: 0.06 + seededRandom(i * 59 + 3) * 0.08,
  swayAmp: 0.018 + seededRandom(i * 59 + 4) * 0.025,
  swayFreq: 1.0 + seededRandom(i * 59 + 5) * 1.4,
  size: 9 + seededRandom(i * 59 + 6) * 16,
  alpha: 0.35 + seededRandom(i * 59 + 7) * 0.35,
}));

const STAR_SEEDS = Array.from({ length: 26 }, (_, i) => ({
  x: 0.05 + seededRandom(i * 61 + 1) * 0.9,
  y: 0.05 + seededRandom(i * 61 + 2) * 0.9,
  speed: 1.5 + seededRandom(i * 61 + 3) * 2.8,
  phase: seededRandom(i * 61 + 4) * Math.PI * 2,
  size: 7 + seededRandom(i * 61 + 5) * 11,
  warm: seededRandom(i * 61 + 6) > 0.45,
}));

const LEAF_COLORS = ['#d97706', '#ea580c', '#eab308', '#b45309', '#dc2626'];
const LEAF_SEEDS = Array.from({ length: 20 }, (_, i) => ({
  x0: seededRandom(i * 67 + 1),
  y0: seededRandom(i * 67 + 2),
  speedY: 0.1 + seededRandom(i * 67 + 3) * 0.1,
  swayAmp: 0.04 + seededRandom(i * 67 + 4) * 0.045,
  swayFreq: 1.0 + seededRandom(i * 67 + 5) * 1.2,
  spin: (seededRandom(i * 67 + 6) - 0.5) * 2.8,
  size: 8 + seededRandom(i * 67 + 7) * 7,
  color: LEAF_COLORS[i % LEAF_COLORS.length],
}));

const MUSIC_SEEDS = Array.from({ length: 12 }, (_, i) => ({
  x0: 0.08 + seededRandom(i * 71 + 1) * 0.84,
  y0: seededRandom(i * 71 + 2),
  speedY: 0.08 + seededRandom(i * 71 + 3) * 0.07,
  swayAmp: 0.025 + seededRandom(i * 71 + 4) * 0.03,
  swayFreq: 1.4 + seededRandom(i * 71 + 5) * 1.2,
  size: 20 + seededRandom(i * 71 + 6) * 12,
  symbol: i % 2 === 0 ? '♪' : '♫',
  alpha: 0.5 + seededRandom(i * 71 + 7) * 0.35,
}));

interface AquariumFishSpec {
  bodyA: string;
  bodyB: string;
  fin: string;
  stripe?: string;
}

const AQUARIUM_FISH_SPECIES: readonly AquariumFishSpec[] = [
  { bodyA: '#ff6b1a', bodyB: '#ff9f43', fin: '#ffd166', stripe: '#fff7ed' }, // Clownfish
  { bodyA: '#1d4ed8', bodyB: '#0ea5e9', fin: '#facc15', stripe: '#0f172a' }, // Blue Tang
  { bodyA: '#ec4899', bodyB: '#fb7185', fin: '#fbcfe8', stripe: '#fdf2f8' }, // Coral Angelfish
  { bodyA: '#f59e0b', bodyB: '#fde047', fin: '#fef9c3' }, // Golden Butterflyfish
  { bodyA: '#06b6d4', bodyB: '#38bdf8', fin: '#67e8f9', stripe: '#f43f5e' }, // Neon Tetra
  { bodyA: '#8b5cf6', bodyB: '#c084fc', fin: '#f472b6' }, // Violet Betta
  { bodyA: '#10b981', bodyB: '#34d399', fin: '#a7f3d0', stripe: '#fef08a' }, // Emerald Reef
  { bodyA: '#ef4444', bodyB: '#fb923c', fin: '#fde68a', stripe: '#ffffff' }, // Koi
];

const AQUARIUM_FISH_SEEDS = Array.from({ length: 9 }, (_, i) => {
  const dir = i % 2 === 0 ? 1 : -1;
  const depth = i < 3 ? 0 : i < 6 ? 1 : 2;
  const sizeBase = depth === 0 ? 17 : depth === 1 ? 23 : 29;
  return {
    species: AQUARIUM_FISH_SPECIES[i % AQUARIUM_FISH_SPECIES.length],
    dir,
    x0: seededRandom(i * 79 + 1),
    y0: 0.14 + seededRandom(i * 79 + 2) * 0.68,
    speedX: (depth === 0 ? 0.048 : depth === 1 ? 0.068 : 0.088) + seededRandom(i * 79 + 3) * 0.032,
    waveAmp: 0.022 + seededRandom(i * 79 + 4) * 0.032,
    waveFreq: 0.75 + seededRandom(i * 79 + 5) * 0.65,
    swimFreq: 7.5 + seededRandom(i * 79 + 6) * 4.5,
    phase: seededRandom(i * 79 + 7) * Math.PI * 2,
    size: sizeBase + seededRandom(i * 79 + 8) * 7,
    alpha: depth === 0 ? 0.68 : depth === 1 ? 0.86 : 0.96,
  };
});

const AQUARIUM_PLANT_SEEDS = [
  { x: 0.05, h: 0.24, w: 12, color: '#059669', phase: 0.2 },
  { x: 0.09, h: 0.31, w: 14, color: '#10b981', phase: 1.4 },
  { x: 0.14, h: 0.19, w: 10, color: '#0d9488', phase: 2.3 },
  { x: 0.86, h: 0.2, w: 10, color: '#0d9488', phase: 0.9 },
  { x: 0.91, h: 0.32, w: 15, color: '#10b981', phase: 2.1 },
  { x: 0.96, h: 0.25, w: 12, color: '#047857', phase: 3.4 },
] as const;

const AQUARIUM_BUBBLE_SEEDS = Array.from({ length: 22 }, (_, i) => ({
  x0: (i < 7 ? 0.06 + seededRandom(i * 83 + 1) * 0.12 : i < 14 ? 0.82 + seededRandom(i * 83 + 1) * 0.12 : 0.12 + seededRandom(i * 83 + 1) * 0.76),
  y0: seededRandom(i * 83 + 2),
  speedY: 0.11 + seededRandom(i * 83 + 3) * 0.12,
  swayAmp: 0.008 + seededRandom(i * 83 + 4) * 0.015,
  swayFreq: 2.0 + seededRandom(i * 83 + 5) * 2.2,
  phase: seededRandom(i * 83 + 6) * Math.PI * 2,
  size: 2.5 + seededRandom(i * 83 + 7) * 5.8,
  alpha: 0.38 + seededRandom(i * 83 + 8) * 0.42,
}));

function drawAquariumFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dir: number,
  tilt: number,
  wag: number,
  spec: AquariumFishSpec,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;

  const bodyLen = size * 1.15;
  const bodyH = size * 0.62;

  // Tail fin (animated wag)
  const tailSwing = wag * size * 0.26;
  ctx.fillStyle = spec.fin;
  ctx.beginPath();
  ctx.moveTo(-bodyLen * 0.42, 0);
  ctx.quadraticCurveTo(-bodyLen * 0.75, -bodyH * 0.5 + tailSwing * 0.6, -bodyLen * 0.96, -bodyH * 0.68 + tailSwing);
  ctx.quadraticCurveTo(-bodyLen * 0.78, tailSwing * 0.4, -bodyLen * 0.96, bodyH * 0.68 + tailSwing);
  ctx.quadraticCurveTo(-bodyLen * 0.75, bodyH * 0.5 + tailSwing * 0.6, -bodyLen * 0.42, 0);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  ctx.fillStyle = spec.fin;
  ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath();
  ctx.moveTo(-bodyLen * 0.22, -bodyH * 0.42);
  ctx.quadraticCurveTo(-bodyLen * 0.02, -bodyH * 0.98 + tailSwing * 0.2, bodyLen * 0.22, -bodyH * 0.44);
  ctx.closePath();
  ctx.fill();

  // Ventral fin
  ctx.beginPath();
  ctx.moveTo(-bodyLen * 0.16, bodyH * 0.36);
  ctx.quadraticCurveTo(-bodyLen * 0.04, bodyH * 0.78, bodyLen * 0.1, bodyH * 0.38);
  ctx.closePath();
  ctx.fill();

  // Main body gradient
  ctx.globalAlpha = alpha;
  const bodyGrad = ctx.createLinearGradient(-bodyLen * 0.45, -bodyH * 0.5, bodyLen * 0.5, bodyH * 0.5);
  bodyGrad.addColorStop(0, spec.bodyA);
  bodyGrad.addColorStop(1, spec.bodyB);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(bodyLen * 0.56, 0);
  ctx.bezierCurveTo(bodyLen * 0.44, -bodyH * 0.62, -bodyLen * 0.24, -bodyH * 0.66, -bodyLen * 0.5, 0);
  ctx.bezierCurveTo(-bodyLen * 0.24, bodyH * 0.66, bodyLen * 0.44, bodyH * 0.62, bodyLen * 0.56, 0);
  ctx.closePath();
  ctx.fill();

  // Decorative stripes clipped inside body
  if (spec.stripe) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = spec.stripe;
    ctx.globalAlpha = alpha * 0.78;
    ctx.beginPath();
    ctx.ellipse(bodyLen * 0.02, 0, bodyLen * 0.1, bodyH * 0.72, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-bodyLen * 0.24, 0, bodyLen * 0.065, bodyH * 0.62, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Glossy top rim highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = Math.max(0.8, size * 0.055);
  ctx.beginPath();
  ctx.arc(bodyLen * 0.02, bodyH * 0.08, bodyH * 0.48, -Math.PI * 0.72, -Math.PI * 0.18);
  ctx.stroke();

  // Tiny pectoral fin fluttering
  ctx.save();
  ctx.translate(bodyLen * 0.06, bodyH * 0.12);
  ctx.rotate(-0.35 + wag * 0.35);
  ctx.fillStyle = spec.fin;
  ctx.globalAlpha = alpha * 0.65;
  ctx.beginPath();
  ctx.ellipse(-size * 0.14, 0, size * 0.17, size * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eye with specular dot
  const eyeX = bodyLen * 0.28;
  const eyeY = -bodyH * 0.11;
  const eyeR = Math.max(1.5, size * 0.11);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.3, eyeY - eyeR * 0.3, Math.max(0.7, eyeR * 0.36), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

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
    if (effects.has('aquarium')) {
      ctx.save();
      // Subtle translucent aquatic water tint
      const waterGrad = ctx.createLinearGradient(0, 0, 0, height);
      waterGrad.addColorStop(0, 'rgba(6, 182, 212, 0.20)');
      waterGrad.addColorStop(0.55, 'rgba(8, 145, 178, 0.10)');
      waterGrad.addColorStop(1, 'rgba(13, 148, 136, 0.22)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, 0, width, height);

      // Sweeping underwater sun caustic shafts from the top
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        const baseX = width * (0.14 + i * 0.24) + Math.sin(t * (0.45 + i * 0.12) + i * 1.7) * width * 0.06;
        const topW = width * 0.07;
        const botW = width * 0.19;
        const slant = Math.sin(t * 0.35 + i) * width * 0.08;
        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + slant, height * 0.85);
        rayGrad.addColorStop(0, 'rgba(103, 232, 249, 0.20)');
        rayGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.07)');
        rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX - topW / 2, 0);
        ctx.lineTo(baseX + topW / 2, 0);
        ctx.lineTo(baseX + slant + botW / 2, height * 0.85);
        ctx.lineTo(baseX + slant - botW / 2, height * 0.85);
        ctx.closePath();
        ctx.fill();
      }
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

  // Abelhinhas voando com trilha de pólen e asas batendo
  if (effects.has('bees')) {
    for (const b of BEE_SEEDS) {
      const posAt = (time: number) => ({
        x: (b.cx + Math.sin(time * b.fx + b.phase) * b.rx) * width,
        y: (b.cy + Math.sin(time * b.fy + b.phase * 1.3) * b.ry) * height,
      });

      const curr = posAt(t);
      const prev = posAt(t - 0.04);
      const movingRight = curr.x >= prev.x;
      const tilt = Math.max(-0.35, Math.min(0.35, (curr.y - prev.y) / Math.max(4, Math.abs(curr.x - prev.x) + 4) * 0.65));
      const sz = b.size * s;
      const flap = 0.55 + 0.45 * Math.sin(t * b.wingSpeed + b.phase);

      // Soft dashed pollen trail behind the bee
      ctx.save();
      for (let d = 1; d <= 5; d++) {
        const pt = posAt(t - d * 0.09);
        ctx.globalAlpha = (0.48 - d * 0.08);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.2, (3.2 - d * 0.4) * s), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(curr.x, curr.y);
      if (!movingRight) ctx.scale(-1, 1);
      ctx.rotate(movingRight ? tilt : -tilt);

      // Translucent fluttering wings
      ctx.fillStyle = 'rgba(240, 249, 255, 0.82)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = Math.max(0.8, 1 * s);
      ctx.save();
      ctx.translate(-sz * 0.12, -sz * 0.42);
      ctx.rotate(-0.45 + flap * 0.55);
      ctx.beginPath();
      ctx.ellipse(-sz * 0.12, -sz * 0.25, sz * 0.34, sz * 0.52, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(sz * 0.08, -sz * 0.36);
      ctx.rotate(0.25 - flap * 0.45);
      ctx.beginPath();
      ctx.ellipse(sz * 0.06, -sz * 0.22, sz * 0.28, sz * 0.42, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tiny stinger
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.moveTo(-sz * 0.92, 0);
      ctx.lineTo(-sz * 1.25, -sz * 0.14);
      ctx.lineTo(-sz * 1.25, sz * 0.14);
      ctx.closePath();
      ctx.fill();

      // Golden oval body + dark stripes clipped cleanly
      ctx.save();
      ctx.shadowColor = 'rgba(250, 204, 21, 0.45)';
      ctx.shadowBlur = 8 * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, sz, sz * 0.66, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.clip();

      ctx.fillStyle = '#292524';
      ctx.fillRect(-sz * 0.62, -sz * 0.7, sz * 0.26, sz * 1.4);
      ctx.fillRect(-sz * 0.14, -sz * 0.7, sz * 0.26, sz * 1.4);
      ctx.restore();

      // Outline + cute eye & smile
      ctx.strokeStyle = 'rgba(41, 37, 36, 0.85)';
      ctx.lineWidth = Math.max(1, 1.3 * s);
      ctx.beginPath();
      ctx.ellipse(0, 0, sz, sz * 0.66, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(sz * 0.52, -sz * 0.14, sz * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sz * 0.56, -sz * 0.18, sz * 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = Math.max(0.8, 1.1 * s);
      ctx.beginPath();
      ctx.arc(sz * 0.58, sz * 0.06, sz * 0.16, 0.2, Math.PI * 0.75);
      ctx.stroke();

      // Tiny antennae
      ctx.beginPath();
      ctx.moveTo(sz * 0.62, -sz * 0.52);
      ctx.quadraticCurveTo(sz * 0.82, -sz * 0.88, sz * 0.98, -sz * 0.76);
      ctx.stroke();

      ctx.restore();
    }
  }

  // Borboletas coloridas
  if (effects.has('butterflies')) {
    for (const bf of BUTTERFLY_SEEDS) {
      const progress = (((bf.x0 + bf.speedX * t) % 1.24) + 1.24) % 1.24;
      const x = bf.speedX > 0 ? (progress - 0.12) * width : (1.12 - progress) * width;
      const y = (bf.y0 + Math.sin(t * bf.waveFreq + bf.phase) * bf.waveAmp) * height;
      const sz = bf.size * s;
      const flap = 0.28 + 0.72 * Math.abs(Math.sin(t * bf.flapSpeed + bf.phase));
      const [c1, c2] = bf.colors;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * bf.waveFreq + bf.phase) * 0.25);

      ctx.fillStyle = c1;
      ctx.shadowColor = c1;
      ctx.shadowBlur = 10 * s;
      ctx.beginPath();
      ctx.ellipse(-sz * 0.45 * flap, -sz * 0.25, sz * 0.62 * flap, sz * 0.42, -0.4, 0, Math.PI * 2);
      ctx.ellipse(sz * 0.45 * flap, -sz * 0.25, sz * 0.62 * flap, sz * 0.42, 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.ellipse(-sz * 0.34 * flap, sz * 0.28, sz * 0.42 * flap, sz * 0.32, 0.45, 0, Math.PI * 2);
      ctx.ellipse(sz * 0.34 * flap, sz * 0.28, sz * 0.42 * flap, sz * 0.32, -0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 0.11, sz * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Vaga-lumes brilhando suavemente
  if (effects.has('fireflies')) {
    for (const ff of FIREFLY_SEEDS) {
      const x = ((((ff.x0 + ff.vx * t + Math.sin(t * 0.8 + ff.phase) * 0.04) % 1) + 1) % 1) * width;
      const y = ((((ff.y0 + ff.vy * t + Math.cos(t * 0.7 + ff.phase) * 0.04) % 1) + 1) % 1) * height;
      const glow = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * ff.pulseSpeed + ff.phase), 2);
      const r = ff.size * s * (2.6 + glow * 1.8);
      ctx.save();
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(254, 249, 195, ${glow})`);
      grad.addColorStop(0.45, `rgba(190, 242, 100, ${glow * 0.45})`);
      grad.addColorStop(1, 'rgba(190, 242, 100, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Pétalas delicadas caindo
  if (effects.has('petals')) {
    for (const pt of PETAL_SEEDS) {
      const y = (((pt.y0 + pt.speedY * t) % 1.12) - 0.06) * height;
      const x = ((((pt.x0 + Math.sin(t * pt.swayFreq + pt.y0 * 10) * pt.swayAmp) % 1) + 1) % 1) * width;
      const sz = pt.size * s;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * pt.spin + pt.y0 * 6);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.ellipse(0, 0, sz, sz * 0.52, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Bolhas de sabão subindo
  if (effects.has('bubbles')) {
    for (const bb of BUBBLE_SEEDS) {
      const y = (1.08 - ((bb.y0 + bb.speedY * t) % 1.18)) * height;
      const x = ((((bb.x0 + Math.sin(t * bb.swayFreq + bb.y0 * 8) * bb.swayAmp) % 1) + 1) % 1) * width;
      const r = bb.size * s;
      ctx.save();
      ctx.globalAlpha = bb.alpha;
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.08, x, y, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      grad.addColorStop(0.65, 'rgba(186, 230, 253, 0.14)');
      grad.addColorStop(0.92, 'rgba(244, 114, 182, 0.38)');
      grad.addColorStop(1, 'rgba(103, 232, 249, 0.65)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = Math.max(0.8, 1 * s);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Estrelas cintilantes de 4 pontas
  if (effects.has('stars')) {
    for (const st of STAR_SEEDS) {
      const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * st.speed + st.phase), 3);
      if (twinkle < 0.08) continue;
      const x = st.x * width;
      const y = st.y * height;
      const sz = st.size * s * (0.45 + twinkle * 0.75);
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = twinkle * 0.92;
      ctx.fillStyle = st.warm ? '#fef08a' : '#e0f2fe';
      ctx.shadowColor = st.warm ? '#facc15' : '#38bdf8';
      ctx.shadowBlur = 12 * s;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.quadraticCurveTo(sz * 0.16, -sz * 0.16, sz, 0);
      ctx.quadraticCurveTo(sz * 0.16, sz * 0.16, 0, sz);
      ctx.quadraticCurveTo(-sz * 0.16, sz * 0.16, -sz, 0);
      ctx.quadraticCurveTo(-sz * 0.16, -sz * 0.16, 0, -sz);
      ctx.fill();
      ctx.restore();
    }
  }

  // Folhas de outono
  if (effects.has('leaves')) {
    for (const lf of LEAF_SEEDS) {
      const y = (((lf.y0 + lf.speedY * t) % 1.14) - 0.07) * height;
      const x = ((((lf.x0 + Math.sin(t * lf.swayFreq + lf.y0 * 9) * lf.swayAmp) % 1) + 1) % 1) * width;
      const sz = lf.size * s;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * lf.spin + lf.x0 * 6);
      ctx.fillStyle = lf.color;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.quadraticCurveTo(sz * 0.85, -sz * 0.15, 0, sz);
      ctx.quadraticCurveTo(-sz * 0.85, -sz * 0.15, 0, -sz);
      ctx.fill();
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
      ctx.lineWidth = Math.max(0.7, 0.9 * s);
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.75);
      ctx.lineTo(0, sz * 0.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Notas musicais flutuando
  if (effects.has('musicnotes')) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const mn of MUSIC_SEEDS) {
      const y = (1.08 - ((mn.y0 + mn.speedY * t) % 1.18)) * height;
      const x = ((((mn.x0 + Math.sin(t * mn.swayFreq + mn.y0 * 10) * mn.swayAmp) % 1) + 1) % 1) * width;
      ctx.globalAlpha = mn.alpha;
      ctx.font = `700 ${Math.round(mn.size * s)}px system-ui, sans-serif`;
      ctx.fillStyle = accentB;
      ctx.shadowColor = accentA;
      ctx.shadowBlur = 10 * s;
      ctx.fillText(mn.symbol, x, y);
    }
    ctx.restore();
  }

  // Vibração TikTok: borda neon ciano/magenta pulsante, flashes cromáticos, cantoneiras e notas duplas
  if (effects.has('tiktok')) {
    const cyan = '#25f4ee';
    const pink = '#fe2c55';
    const pulse = 0.55 + 0.45 * Math.pow(Math.sin(t * 6.2) * 0.5 + 0.5, 2);
    const pad = Math.max(8, 16 * s);
    const bracketLen = Math.max(18, 42 * s);

    ctx.save();

    // Soft dual-tone neon edge aura (cyan left, pink right)
    const leftGlow = ctx.createLinearGradient(0, 0, width * 0.22, 0);
    leftGlow.addColorStop(0, `rgba(37, 244, 238, ${(0.28 + pulse * 0.14).toFixed(3)})`);
    leftGlow.addColorStop(1, 'rgba(37, 244, 238, 0)');
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, 0, width * 0.22, height);

    const rightGlow = ctx.createLinearGradient(width, 0, width * 0.78, 0);
    rightGlow.addColorStop(0, `rgba(254, 44, 85, ${(0.28 + pulse * 0.14).toFixed(3)})`);
    rightGlow.addColorStop(1, 'rgba(254, 44, 85, 0)');
    ctx.fillStyle = rightGlow;
    ctx.fillRect(width * 0.78, 0, width * 0.22, height);

    // Subtle rhythmic glitch bars every ~1.7s
    const glitchCycle = (t * 0.58) % 1;
    if (glitchCycle < 0.09) {
      const strength = Math.sin((glitchCycle / 0.09) * Math.PI);
      const bandCount = 5;
      for (let i = 0; i < bandCount; i++) {
        const yNorm = (((Math.sin(Math.floor(t * 14) * 31.7 + i * 79.3) * 43758.5) % 1) + 1) % 1;
        const bh = Math.max(3, (6 + (i % 3) * 7) * s);
        const by = yNorm * (height - bh);
        const shift = (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 8) * s * strength;
        ctx.fillStyle = i % 2 === 0 ? `rgba(37, 244, 238, ${(0.26 * strength).toFixed(3)})` : `rgba(254, 44, 85, ${(0.26 * strength).toFixed(3)})`;
        ctx.fillRect(Math.max(0, shift), by, width, bh);
      }
    }

    // Subtle horizontal scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    const step = Math.max(4, Math.round(6 * s));
    for (let y = 0; y < height; y += step) {
      ctx.fillRect(0, y, width, 1);
    }

    // Dual-tone corner viewfinder brackets
    const lw = Math.max(2, 3.6 * s);
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    // Cyan top-left & bottom-left
    ctx.strokeStyle = cyan;
    ctx.shadowColor = cyan;
    ctx.shadowBlur = 12 * s * pulse;
    ctx.beginPath();
    ctx.moveTo(pad, pad + bracketLen);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + bracketLen, pad);
    ctx.moveTo(pad, height - pad - bracketLen);
    ctx.lineTo(pad, height - pad);
    ctx.lineTo(pad + bracketLen, height - pad);
    ctx.stroke();

    // Magenta top-right & bottom-right
    ctx.strokeStyle = pink;
    ctx.shadowColor = pink;
    ctx.shadowBlur = 12 * s * pulse;
    ctx.beginPath();
    ctx.moveTo(width - pad - bracketLen, pad);
    ctx.lineTo(width - pad, pad);
    ctx.lineTo(width - pad, pad + bracketLen);
    ctx.moveTo(width - pad - bracketLen, height - pad);
    ctx.lineTo(width - pad, height - pad);
    ctx.lineTo(width - pad, height - pad - bracketLen);
    ctx.stroke();

    // Dual-tone chromatic music notes floating up side margins
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const noteCount = 8;
    const offset = Math.max(1.8, 3.2 * s);
    for (let i = 0; i < noteCount; i++) {
      const phase = ((t * (0.14 + (i % 3) * 0.04) + i * 0.125) % 1 + 1) % 1;
      const isLeft = i % 2 === 0;
      const baseX = isLeft ? width * 0.085 : width * 0.915;
      const x = baseX + Math.sin(t * 2.2 + i * 1.9) * width * 0.025;
      const y = (0.94 - phase * 0.86) * height;
      const fade = Math.sin(phase * Math.PI);
      const sym = i % 3 === 0 ? '♫' : '♪';
      const fontSize = Math.round((22 + (i % 3) * 6) * s);
      ctx.font = `800 ${fontSize}px system-ui, sans-serif`;
      ctx.globalAlpha = 0.82 * fade;
      ctx.shadowBlur = 0;
      ctx.fillStyle = cyan;
      ctx.fillText(sym, x - offset, y);
      ctx.fillStyle = pink;
      ctx.fillText(sym, x + offset, y);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(sym, x, y);
    }

    ctx.restore();
  }

  // Efeito Virada 2027: aurora champanhe, fogos dourados, selo 2027 cintilante, confetes metálicos, bokeh e cantoneiras
  if (effects.has('newyear2027')) {
    const gold = '#f0c44f';
    const champagne = '#fff3c4';
    const roseGold = '#f4a261';
    const pad = Math.max(10, 18 * s);
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.8);

    ctx.save();

    // Soft breathing champagne-gold corner aura
    const topLeftAura = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.min(width, height) * 0.55);
    topLeftAura.addColorStop(0, `rgba(240, 196, 79, ${(0.18 + 0.06 * pulse).toFixed(3)})`);
    topLeftAura.addColorStop(1, 'rgba(240, 196, 79, 0)');
    ctx.fillStyle = topLeftAura;
    ctx.fillRect(0, 0, width, height);

    const topRightAura = ctx.createRadialGradient(width, 0, 0, width, 0, Math.min(width, height) * 0.5);
    topRightAura.addColorStop(0, `rgba(244, 162, 97, ${(0.14 + 0.05 * Math.cos(t * 2.1)).toFixed(3)})`);
    topRightAura.addColorStop(1, 'rgba(244, 162, 97, 0)');
    ctx.fillStyle = topRightAura;
    ctx.fillRect(0, 0, width, height);

    // Subtle rising warm champagne bokeh orbs
    for (let i = 0; i < 14; i++) {
      const seed = i * 19.37 + 1.1;
      const speed = 0.045 + (i % 4) * 0.015;
      const yNorm = 1.08 - (((seed * 0.13 + t * speed) % 1.18 + 1.18) % 1.18);
      const xBase = (((Math.sin(seed) * 43758.5) % 1) + 1) % 1;
      const xNorm = xBase + Math.sin(t * (0.9 + (i % 3) * 0.3) + seed) * 0.03;
      const r = (5 + (i % 4) * 4.5) * s;
      const alpha = Math.max(0, Math.sin(Math.min(1, Math.max(0, yNorm)) * Math.PI)) * (0.18 + (i % 3) * 0.06);
      const x = xNorm * width;
      const y = yNorm * height;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.1);
      g.addColorStop(0, `rgba(255, 243, 196, ${alpha.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(240, 196, 79, ${(alpha * 0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(240, 196, 79, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Periodic golden fireworks bursts along upper sky/margins
    const burstCount = 3;
    for (let b = 0; b < burstCount; b++) {
      const period = 2.6 + b * 0.45;
      const raw = (t + b * 0.95) / period;
      const cycle = Math.floor(raw);
      const progress = raw - cycle;
      if (progress > 0.78) continue;
      const p = progress / 0.78;
      const randA = (((Math.sin(cycle * 91.7 + b * 37.3) * 43758.5) % 1) + 1) % 1;
      const randB = (((Math.sin(cycle * 53.1 + b * 17.9) * 43758.5) % 1) + 1) % 1;
      // Keep fireworks framing left/right upper quadrants so center subject stays clean
      const bx = (b % 2 === 0 ? 0.1 + randA * 0.24 : 0.66 + randA * 0.24) * width;
      const by = (0.1 + randB * 0.28) * height;
      const maxR = (42 + randA * 34) * s;
      const easeOut = 1 - Math.pow(1 - p, 2.4);
      const fade = Math.max(0, 1 - Math.pow(p, 1.8));
      const color = b % 3 === 0 ? gold : b % 3 === 1 ? champagne : roseGold;
      const sparkCount = 16;

      ctx.strokeStyle = color;
      ctx.fillStyle = champagne;
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.lineCap = 'round';
      for (let k = 0; k < sparkCount; k++) {
        const ang = (k / sparkCount) * Math.PI * 2 + b * 0.4;
        const dist = maxR * easeOut * (0.78 + (k % 2) * 0.22);
        const tail = Math.max(0, dist - 14 * s * (1 - p * 0.45));
        const gravity = p * p * 16 * s;
        const x1 = bx + Math.cos(ang) * tail;
        const y1 = by + Math.sin(ang) * tail + gravity * 0.5;
        const x2 = bx + Math.cos(ang) * dist;
        const y2 = by + Math.sin(ang) * dist + gravity;
        ctx.globalAlpha = fade * 0.85;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.globalAlpha = fade;
        ctx.beginPath();
        ctx.arc(x2, y2, Math.max(0.9, 1.7 * s), 0, Math.PI * 2);
        ctx.fill();
      }
      if (p < 0.28) {
        const flashAlpha = (1 - p / 0.28) * 0.6;
        const fg = ctx.createRadialGradient(bx, by, 0, bx, by, maxR * 0.55);
        fg.addColorStop(0, `rgba(255, 250, 224, ${flashAlpha.toFixed(3)})`);
        fg.addColorStop(1, 'rgba(240, 196, 79, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(bx, by, maxR * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cascading metallic gold/champagne/rose confetti ribbons
    const confettiColors = ['#f0c44f', '#fff3c4', '#e5a93c', '#f4a261', '#ffffff'];
    for (let i = 0; i < 22; i++) {
      const seed = i * 11.73 + 3.1;
      const speedY = 0.085 + (i % 5) * 0.018;
      const y = ((((seed * 0.09 + t * speedY) % 1.16) + 1.16) % 1.16 - 0.08) * height;
      const xBase = (((Math.sin(seed * 2.1) * 43758.5) % 1) + 1) % 1;
      const x = xBase * width + Math.sin(t * (1.8 + (i % 3) * 0.45) + seed) * 18 * s;
      const w = (4.5 + (i % 3) * 2.2) * s;
      const h = (9 + (i % 4) * 3) * s;
      const spin = t * (2.6 + (i % 4) * 0.8) + seed;
      const flip = Math.cos(t * (3.2 + (i % 3)) + seed);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spin);
      ctx.scale(1, Math.max(0.18, Math.abs(flip)));
      ctx.fillStyle = confettiColors[i % confettiColors.length];
      ctx.globalAlpha = 0.68 + 0.25 * Math.abs(flip);
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // Elegant thin golden frame + corner diamond flourishes
    ctx.globalAlpha = 0.72 + 0.22 * pulse;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.shadowColor = gold;
    ctx.shadowBlur = 10 * s;
    const cornerLen = Math.max(18, 38 * s);
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + cornerLen);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + cornerLen, pad);
    // Top-right
    ctx.moveTo(width - pad - cornerLen, pad);
    ctx.lineTo(width - pad, pad);
    ctx.lineTo(width - pad, pad + cornerLen);
    // Bottom-left
    ctx.moveTo(pad, height - pad - cornerLen);
    ctx.lineTo(pad, height - pad);
    ctx.lineTo(pad + cornerLen, height - pad);
    // Bottom-right
    ctx.moveTo(width - pad - cornerLen, height - pad);
    ctx.lineTo(width - pad, height - pad);
    ctx.lineTo(width - pad, height - pad - cornerLen);
    ctx.stroke();

    // Corner diamond studs
    ctx.fillStyle = champagne;
    const dSize = Math.max(2.5, 4.5 * s);
    const corners: [number, number][] = [
      [pad, pad],
      [width - pad, pad],
      [pad, height - pad],
      [width - pad, height - pad],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - dSize);
      ctx.lineTo(cx + dSize, cy);
      ctx.lineTo(cx, cy + dSize);
      ctx.lineTo(cx - dSize, cy);
      ctx.closePath();
      ctx.fill();
    }

    // Floating celebratory "2027" crest near top center with shimmer sweep & sparkles
    const badgeY = pad + Math.max(30, 52 * s) + Math.sin(t * 2.2) * 3 * s;
    const fontSize = Math.round(Math.max(20, 34 * s));
    const badgeText = '2027';
    ctx.font = `800 ${fontSize}px Fraunces, Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(badgeText).width;
    const pillW = textW + 46 * s;
    const pillH = fontSize + 16 * s;
    const pillX = width / 2 - pillW / 2;
    const pillY = badgeY - pillH / 2;

    // Glassy dark-gold pill backdrop
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(240, 196, 79, 0.45)';
    ctx.shadowBlur = 18 * s;
    ctx.fillStyle = 'rgba(12, 9, 24, 0.68)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(240, 196, 79, 0.8)';
    ctx.lineWidth = Math.max(1.2, 2 * s);
    ctx.stroke();

    // Sweeping highlight clipped inside pill
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
    ctx.clip();
    const sweepPhase = ((t * 0.45) % 1.6) - 0.3;
    const sweepX = pillX + sweepPhase * pillW;
    const sheen = ctx.createLinearGradient(sweepX - 24 * s, pillY, sweepX + 24 * s, pillY + pillH);
    sheen.addColorStop(0, 'rgba(255, 243, 196, 0)');
    sheen.addColorStop(0.5, 'rgba(255, 243, 196, 0.32)');
    sheen.addColorStop(1, 'rgba(255, 243, 196, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.restore();

    // Metallic gradient "2027" text
    const textGrad = ctx.createLinearGradient(0, badgeY - fontSize * 0.5, 0, badgeY + fontSize * 0.5);
    textGrad.addColorStop(0, '#fff7d6');
    textGrad.addColorStop(0.52, '#f0c44f');
    textGrad.addColorStop(1, '#c99322');
    ctx.fillStyle = textGrad;
    ctx.shadowColor = 'rgba(240, 196, 79, 0.55)';
    ctx.shadowBlur = 10 * s;
    ctx.fillText(badgeText, width / 2, badgeY + 1 * s);

    // Twinkling 4-point sparkles flanking the 2027 badge
    const sparklePoints: [number, number, number][] = [
      [pillX - 10 * s, badgeY - 6 * s, 0],
      [pillX + pillW + 10 * s, badgeY + 4 * s, 1.8],
      [pillX + 12 * s, badgeY, 3.1],
      [pillX + pillW - 12 * s, badgeY, 4.4],
    ];
    for (const [sx, sy, ph] of sparklePoints) {
      const tw = Math.pow(0.5 + 0.5 * Math.sin(t * 4.2 + ph), 3);
      if (tw < 0.12) continue;
      const sz = (5 + tw * 6.5) * s;
      ctx.globalAlpha = tw * 0.95;
      ctx.fillStyle = champagne;
      ctx.shadowColor = gold;
      ctx.shadowBlur = 10 * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sz);
      ctx.quadraticCurveTo(sx + sz * 0.18, sy - sz * 0.18, sx + sz, sy);
      ctx.quadraticCurveTo(sx + sz * 0.18, sy + sz * 0.18, sx, sy + sz);
      ctx.quadraticCurveTo(sx - sz * 0.18, sy + sz * 0.18, sx - sz, sy);
      ctx.quadraticCurveTo(sx - sz * 0.18, sy - sz * 0.18, sx, sy - sz);
      ctx.fill();
    }

    ctx.restore();
  }

  if (effects.has('aquarium')) {
    ctx.save();

    // Subtle glass shimmer along top surface
    const surfaceGrad = ctx.createLinearGradient(0, 0, 0, Math.max(18, 42 * s));
    surfaceGrad.addColorStop(0, 'rgba(165, 243, 252, 0.26)');
    surfaceGrad.addColorStop(1, 'rgba(165, 243, 252, 0)');
    ctx.fillStyle = surfaceGrad;
    ctx.fillRect(0, 0, width, Math.max(18, 42 * s));

    // Gently swaying aquatic plants at bottom left & right
    for (const pl of AQUARIUM_PLANT_SEEDS) {
      const baseX = pl.x * width;
      const baseY = height + 4 * s;
      const plantH = pl.h * height;
      const sway1 = Math.sin(t * 1.45 + pl.phase) * 18 * s;
      const sway2 = Math.sin(t * 1.9 + pl.phase + 0.8) * 28 * s;
      const halfW = pl.w * s * 0.5;
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = pl.color;
      ctx.beginPath();
      ctx.moveTo(baseX - halfW, baseY);
      ctx.bezierCurveTo(
        baseX - halfW * 0.6 + sway1,
        baseY - plantH * 0.42,
        baseX - halfW * 0.2 + sway2,
        baseY - plantH * 0.78,
        baseX + sway2,
        baseY - plantH
      );
      ctx.bezierCurveTo(
        baseX + halfW * 0.35 + sway2,
        baseY - plantH * 0.74,
        baseX + halfW * 0.8 + sway1,
        baseY - plantH * 0.38,
        baseX + halfW,
        baseY
      );
      ctx.closePath();
      ctx.fill();
    }

    // Rising air bubbles with specular highlights
    for (const b of AQUARIUM_BUBBLE_SEEDS) {
      const progress = (t * b.speedY + b.y0) % 1;
      const y = height + 16 * s - progress * (height + 32 * s);
      const x = b.x0 * width + Math.sin(t * b.swayFreq + b.phase) * width * b.swayAmp;
      const r = b.size * s;
      const edgeFade = Math.min(1, progress * 6, (1 - progress) * 5);

      ctx.globalAlpha = b.alpha * edgeFade;
      ctx.strokeStyle = 'rgba(207, 250, 254, 0.9)';
      ctx.lineWidth = Math.max(0.8, 1.15 * s);
      ctx.fillStyle = 'rgba(165, 243, 252, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(x - r * 0.32, y - r * 0.32, Math.max(0.7, r * 0.26), 0, Math.PI * 2);
      ctx.fill();
    }

    // Colorful swimming tropical fish (layered depth, articulated fins & wagging tail)
    for (const fish of AQUARIUM_FISH_SEEDS) {
      const margin = fish.size * 2.2 * s;
      const span = width + margin * 2;
      const progress = (t * fish.speedX + fish.x0) % 1;
      const x = fish.dir > 0 ? -margin + progress * span : width + margin - progress * span;
      const wavePhase = t * fish.waveFreq + fish.phase;
      const y = fish.y0 * height + Math.sin(wavePhase) * height * fish.waveAmp;
      const tilt = Math.cos(wavePhase) * 0.14;
      const wag = Math.sin(t * fish.swimFreq + fish.phase);

      drawAquariumFish(
        ctx,
        x,
        y,
        fish.size * s,
        fish.dir,
        tilt,
        wag,
        fish.species,
        fish.alpha
      );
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
