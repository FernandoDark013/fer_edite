import type {
  AspectRatio,
  CaptionFont,
  CropAspectPreset,
  DurationMode,
  EffectId,
  MotionPreset,
  PaletteId,
  PhotoFilterId,
  ProjectSettings,
  ResolutionPreset,
  TransitionSfxType,
  TransitionType,
  VisualStyle,
} from '../types/editor';
import { DEFAULT_PRO_EFFECTS } from '../types/editor';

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
  { id: 'original', name: 'Original (Limpo)', description: 'Apenas sua foto ou vídeo sem molduras nem efeitos.', category: 'editorial' },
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
  { id: 'bw', label: 'P&B', css: 'grayscale(1) contrast(1.14)' },
  { id: 'vintage', label: 'Sépia', css: 'sepia(0.55) contrast(0.95) brightness(1.04)' },
  { id: 'vibrant', label: 'Vivid / Pop', css: 'saturate(1.48) contrast(1.12) brightness(1.02)' },
  { id: 'fade', label: 'Fade Matte', css: 'contrast(0.84) brightness(1.08) saturate(0.86)' },
  { id: 'tealorange', label: 'Teal & Orange', css: 'contrast(1.16) saturate(1.22)' },
  { id: 'kodak', label: 'Kodak Gold', css: 'contrast(1.08) saturate(1.18) sepia(0.18) brightness(1.03)' },
  { id: 'fujifilm', label: 'Fujifilm', css: 'contrast(1.04) saturate(1.1) hue-rotate(8deg) brightness(1.02)' },
  { id: 'cinematic', label: 'Cinema', css: 'contrast(1.12) saturate(0.88) sepia(0.14)' },
  { id: 'warm', label: 'Quente', css: 'sepia(0.24) saturate(1.2) hue-rotate(-8deg)' },
  { id: 'cool', label: 'Frio', css: 'saturate(1.08) hue-rotate(14deg) brightness(1.02)' },
];

export const TRANSITION_TYPE_OPTIONS: { id: TransitionType; label: string; category: string }[] = [
  { id: 'auto', label: 'Padrão do estilo', category: 'Base' },
  { id: 'fade', label: 'Fade / Crossfade', category: 'Base' },
  { id: 'fadeblack', label: 'Fade to Black', category: 'Base' },
  { id: 'lumafade', label: 'Luma Fade', category: 'Base' },
  { id: 'slide', label: 'Slide Esquerda', category: 'Movimento' },
  { id: 'slide-right', label: 'Slide Direita', category: 'Movimento' },
  { id: 'slide-up', label: 'Slide Cima', category: 'Movimento' },
  { id: 'slide-down', label: 'Slide Baixo', category: 'Movimento' },
  { id: 'whippan', label: 'Whip Pan (Blur)', category: 'Movimento' },
  { id: 'wipe', label: 'Wipe / Cortina', category: 'Movimento' },
  { id: 'zoom', label: 'Zoom In', category: 'Câmera' },
  { id: 'zoom-out', label: 'Zoom Out', category: 'Câmera' },
  { id: 'zoomblur', label: 'Zoom Blur (Cross)', category: 'Câmera' },
  { id: 'spin', label: 'Spin / Rotação', category: 'Câmera' },
  { id: 'blur', label: 'Blur Transition', category: 'Câmera' },
  { id: 'flash', label: 'Flash / Light Leak', category: 'Criativa' },
  { id: 'glitch', label: 'Glitch', category: 'Criativa' },
  { id: 'morph', label: 'Morph / Warp', category: 'Criativa' },
  { id: 'mask-circle', label: 'Máscara Círculo', category: 'Criativa' },
  { id: 'mask-diamond', label: 'Máscara Losango', category: 'Criativa' },
  { id: 'pagecurl', label: 'Page Curl / Flip 3D', category: 'Criativa' },
  { id: 'pixelate', label: 'Pixelate / Mosaic', category: 'Criativa' },
];

export const CROP_ASPECT_OPTIONS: { id: CropAspectPreset; label: string; ratio: number | null }[] = [
  { id: 'free', label: 'Livre', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
];

export const MOTION_PRESET_OPTIONS: { id: MotionPreset; label: string }[] = [
  { id: 'auto', label: 'Padrão' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'pan-left', label: 'Pan ←' },
  { id: 'pan-right', label: 'Pan →' },
];

export const TRANSITION_SFX_OPTIONS: { id: TransitionSfxType; label: string }[] = [
  { id: 'none', label: 'Sem som' },
  { id: 'whoosh', label: 'Whoosh' },
  { id: 'pop', label: 'Pop' },
  { id: 'flash', label: 'Flash / Camera' },
  { id: 'glitch', label: 'Glitch digital' },
];

export const EFFECT_OPTIONS: { id: EffectId; label: string }[] = [
  { id: 'bees', label: 'Abelhinhas voando' },
  { id: 'butterflies', label: 'Borboletas' },
  { id: 'fireflies', label: 'Vaga-lumes' },
  { id: 'petals', label: 'Pétalas caindo' },
  { id: 'bubbles', label: 'Bolhas de sabão' },
  { id: 'stars', label: 'Estrelas cintilantes' },
  { id: 'leaves', label: 'Folhas de outono' },
  { id: 'musicnotes', label: 'Notas musicais' },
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

export const TRANSITION_OPTIONS = [0.2, 0.3, 0.4, 0.5, 0.8, 1.2];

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
  const is4K = resolution === '4k';
  const isHD = resolution === '1080p';
  switch (aspectRatio) {
    case '1:1':
      return is4K ? { width: 2160, height: 2160 } : isHD ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
    case '16:9':
      return is4K ? { width: 3840, height: 2160 } : isHD ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
    case '9:16':
    default:
      return is4K ? { width: 2160, height: 3840 } : isHD ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  }
}

export const DEFAULT_SETTINGS: ProjectSettings = {
  brandTitle: 'UrsinhO_ArTs-',
  projectName: 'UrsinhO_ArTs-',
  outroAuthor: 'Fernando Dark',
  visualStyle: 'original',
  styleOptions: {
    frameGlow: 0,
    cornerRadius: 0,
    borderWidth: 0,
    vignette: 0,
  },
  palette: 'neon',
  aspectRatio: '9:16',
  transitionTime: 0.4,
  durationMode: 'medium',
  kenBurns: 'off',
  showParticles: false,
  showGhosts: false,
  effects: [],
  proEffects: { ...DEFAULT_PRO_EFFECTS },
  showBrandTitle: false,
  showProjectBadge: false,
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
  showOutro: false,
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
    autoDucking: false,
    transitionSfx: 'none',
  },
};
