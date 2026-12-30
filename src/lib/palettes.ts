import type {
  AspectRatio,
  CaptionFont,
  DurationMode,
  EffectId,
  PaletteId,
  PhotoFilterId,
  ProjectSettings,
  ResolutionPreset,
  TransitionType,
  VisualStyle,
} from '../types/editor';

export interface PaletteSpec {
  id: PaletteId;
  label: string;
  bgStops: [string, string, string];
  ambientPrimary: string;
  ambientSecondary: string;
  accentA: string;
  accentB: string;
  particleHueRange: [number, number];
  swatch: string;
}

export const PALETTES: Record<PaletteId, PaletteSpec> = {
  neon: {
    id: 'neon',
    label: 'Neon Clássico',
    bgStops: ['#0f0c29', '#302b63', '#24243e'],
    ambientPrimary: 'rgba(138, 43, 226, 0.18)',
    ambientSecondary: 'rgba(0, 229, 255, 0.08)',
    accentA: '#ff2bd6',
    accentB: '#00e5ff',
    particleHueRange: [280, 340],
    swatch: 'linear-gradient(135deg, #ff2bd6, #00e5ff)',
  },
  sunset: {
    id: 'sunset',
    label: 'Pôr do Sol',
    bgStops: ['#160c18', '#3d1c2e', '#1e1320'],
    ambientPrimary: 'rgba(244, 63, 94, 0.2)',
    ambientSecondary: 'rgba(251, 146, 60, 0.1)',
    accentA: '#f43f5e',
    accentB: '#fb923c',
    particleHueRange: [10, 45],
    swatch: 'linear-gradient(135deg, #f43f5e, #fb923c)',
  },
  gold: {
    id: 'gold',
    label: 'Dourado Noir',
    bgStops: ['#09090b', '#1c1917', '#111014'],
    ambientPrimary: 'rgba(245, 158, 11, 0.16)',
    ambientSecondary: 'rgba(254, 240, 138, 0.07)',
    accentA: '#f59e0b',
    accentB: '#fef08a',
    particleHueRange: [38, 56],
    swatch: 'linear-gradient(135deg, #f59e0b, #fef08a)',
  },
  ocean: {
    id: 'ocean',
    label: 'Oceano',
    bgStops: ['#07131e', '#0c2d48', '#0a1929'],
    ambientPrimary: 'rgba(14, 165, 233, 0.18)',
    ambientSecondary: 'rgba(52, 211, 153, 0.09)',
    accentA: '#38bdf8',
    accentB: '#34d399',
    particleHueRange: [165, 210],
    swatch: 'linear-gradient(135deg, #38bdf8, #34d399)',
  },
};

export type StyleCategory = 'todos' | 'movimento' | 'editorial' | 'efeitos';

export interface StyleOption {
  id: VisualStyle;
  name: string;
  description: string;
  category: Exclude<StyleCategory, 'todos'>;
}

export const STYLE_CATEGORIES: { id: StyleCategory; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'movimento', label: '3D & Movimento' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'efeitos', label: 'Retrô & Efeitos' },
];

export const STYLE_OPTIONS: StyleOption[] = [
  { id: 'carousel', name: 'Carrossel 3D', description: 'Órbita em profundidade com destaque frontal.', category: 'movimento' },
  { id: 'mosaic', name: 'Mosaico Órbita', description: 'Mídia principal com miniaturas orbitando.', category: 'movimento' },
  { id: 'cube3d', name: 'Cubo 3D', description: 'Rotação lateral estilo cubo entre clipes.', category: 'movimento' },
  { id: 'mirror', name: 'Reflexo Espelhado', description: 'Destaque central com reflexo suave abaixo.', category: 'movimento' },
  { id: 'cinema', name: 'Cinema Widescreen', description: 'Barras letterbox de filme e enquadramento amplo.', category: 'editorial' },
  { id: 'polaroid', name: 'Polaroid Flutuante', description: 'Molduras inclinadas com transição suave.', category: 'editorial' },
  { id: 'magazine', name: 'Páginas / Revista', description: 'Virada editorial com sombra de lombada.', category: 'editorial' },
  { id: 'collage', name: 'Colagem Editorial', description: 'Camadas assimétricas com prévia dos clipes.', category: 'editorial' },
  { id: 'split', name: 'Tela Dividida', description: 'Painel duplo alternando clipe atual e próximo.', category: 'editorial' },
  { id: 'blurred', name: 'Fundo Desfocado', description: 'Mídia inteira nítida sobre fundo blur.', category: 'editorial' },
  { id: 'filmstrip', name: 'Film Strip Rolante', description: 'Película contínua com perfurações.', category: 'efeitos' },
  { id: 'zoomflash', name: 'Zoom Cinematográfico', description: 'Flash suave, anéis de luz e zoom.', category: 'efeitos' },
  { id: 'neonframe', name: 'Moldura Neon', description: 'Cantoneiras luminosas com brilho duplo pulsante.', category: 'efeitos' },
  { id: 'glitch', name: 'VHS / Glitch', description: 'Aberração RGB e scanlines nas transições.', category: 'efeitos' },
];

export const VIDEO_SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export const PHOTO_FILTERS: { id: PhotoFilterId; label: string; css: string }[] = [
  { id: 'none', label: 'Original', css: '' },
  { id: 'cinematic', label: 'Cinema', css: 'contrast(1.12) saturate(0.88) sepia(0.14)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.45) contrast(0.96) brightness(1.04)' },
  { id: 'bw', label: 'P&B', css: 'grayscale(1) contrast(1.12)' },
  { id: 'vibrant', label: 'Vibrante', css: 'saturate(1.4) contrast(1.08)' },
  { id: 'warm', label: 'Quente', css: 'sepia(0.24) saturate(1.2) hue-rotate(-8deg)' },
  { id: 'cool', label: 'Frio', css: 'saturate(1.08) hue-rotate(14deg) brightness(1.02)' },
];

export const TRANSITION_TYPE_OPTIONS: { id: TransitionType; label: string }[] = [
  { id: 'auto', label: 'Padrão do estilo' },
  { id: 'fade', label: 'Fade suave' },
  { id: 'slide', label: 'Deslizar lateral' },
  { id: 'zoom', label: 'Zoom explosivo' },
  { id: 'flash', label: 'Flash branco' },
  { id: 'spin', label: 'Giro rápido' },
];

export const EFFECT_OPTIONS: { id: EffectId; label: string }[] = [
  { id: 'particles', label: 'Partículas de luz' },
  { id: 'ghosts', label: 'Fantasmas flutuantes' },
  { id: 'snow', label: 'Neve' },
  { id: 'rain', label: 'Chuva' },
  { id: 'confetti', label: 'Confete' },
  { id: 'hearts', label: 'Corações' },
  { id: 'sparks', label: 'Faíscas' },
  { id: 'grain', label: 'Grão de filme' },
  { id: 'lightleak', label: 'Vazamento de luz' },
];

export const CAPTION_FONT_CSS: Record<CaptionFont, string> = {
  sans: "'Plus Jakarta Sans', system-ui, sans-serif",
  display: "Fraunces, Georgia, 'Times New Roman', serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
};

export const DURATION_PRESETS: Record<DurationMode, { label: string; hold: number }> = {
  short: { label: 'Curto', hold: 1.6 },
  medium: { label: 'Médio', hold: 2.5 },
  long: { label: 'Longo', hold: 4.0 },
};

export const TRANSITION_OPTIONS = [0.3, 0.5, 0.8, 1.2];

export const ASPECT_RATIO_OPTIONS: { id: AspectRatio; label: string; hint: string }[] = [
  { id: '9:16', label: '9:16', hint: 'Reels / TikTok' },
  { id: '1:1', label: '1:1', hint: 'Quadrado' },
  { id: '16:9', label: '16:9', hint: 'YouTube' },
];

export const QUICK_EMOJIS = ['🧸', '✨', '🔥', '💜', '🎬', '📸', '🌙', '💫', '🎉', '❤️'];

export function getCanvasDimensions(
  aspectRatio: AspectRatio,
  resolution: ResolutionPreset
): { width: number; height: number } {
  const isHD = resolution === '1080p';
  switch (aspectRatio) {
    case '1:1':
      return isHD ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
    case '16:9':
      return isHD ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
    case '9:16':
    default:
      return isHD ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  }
}

export const DEFAULT_SETTINGS: ProjectSettings = {
  brandTitle: 'UrsinhO_ArTs-',
  projectName: 'UrsinhO_ArTs-',
  outroAuthor: 'Fernando Dark',
  visualStyle: 'carousel',
  styleOptions: {
    frameGlow: 70,
    cornerRadius: 20,
    borderWidth: 3,
    vignette: 34,
  },
  palette: 'neon',
  aspectRatio: '9:16',
  transitionTime: 0.5,
  durationMode: 'medium',
  kenBurns: 'soft',
  showParticles: true,
  showGhosts: true,
  effects: ['particles', 'ghosts'],
  showBrandTitle: true,
  showProjectBadge: true,
  showCaptions: true,
  captionStyle: {
    font: 'sans',
    size: 'md',
    color: '#f8fafc',
    bgColor: '#070910',
    position: 'bottom',
    animation: 'fade',
  },
  intro: {
    enabled: false,
    title: 'UrsinhO_ArTs-',
    subtitle: 'Memórias em movimento',
    duration: 2.0,
  },
  showOutro: true,
  outroDuration: 1.8,
  background: {
    mode: 'palette',
    solidColor: '#0d1017',
    gradientStart: '#14182a',
    gradientEnd: '#2e1635',
  },
  watermark: {
    enabled: false,
    corner: 'top-right',
    size: 12,
    opacity: 75,
  },
  overlays: [],
  audio: {
    enabled: true,
    name: '',
    volume: 85,
    muted: false,
    trimStart: 0,
    trimEnd: 0,
    fadeIn: 0.6,
    fadeOut: 1.0,
    loop: true,
    visualizer: 'bars',
  },
};
