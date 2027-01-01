import type {
  AnimatedBgId,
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
  aurora: {
    id: 'aurora',
    label: 'Aurora Boreal',
    bgStops: ['#04131c', '#0b2b36', '#161133'],
    ambientPrimary: 'rgba(16, 185, 129, 0.18)',
    ambientSecondary: 'rgba(139, 92, 246, 0.1)',
    accentA: '#10b981',
    accentB: '#a78bfa',
    particleHueRange: [145, 270],
    swatch: 'linear-gradient(135deg, #10b981, #8b5cf6)',
  },
  cherry: {
    id: 'cherry',
    label: 'Cerejeira',
    bgStops: ['#1c0b16', '#3c162e', '#1e1024'],
    ambientPrimary: 'rgba(244, 114, 182, 0.2)',
    ambientSecondary: 'rgba(251, 207, 232, 0.08)',
    accentA: '#f472b6',
    accentB: '#fbcfe8',
    particleHueRange: [320, 355],
    swatch: 'linear-gradient(135deg, #f472b6, #fde2e4)',
  },
  emerald: {
    id: 'emerald',
    label: 'Esmeralda',
    bgStops: ['#051410', '#0d2e24', '#081813'],
    ambientPrimary: 'rgba(52, 211, 153, 0.16)',
    ambientSecondary: 'rgba(250, 204, 21, 0.08)',
    accentA: '#34d399',
    accentB: '#fde047',
    particleHueRange: [130, 170],
    swatch: 'linear-gradient(135deg, #059669, #fde047)',
  },
  midnight: {
    id: 'midnight',
    label: 'Virada 2027',
    bgStops: ['#09071a', '#1d1538', '#0c0a18'],
    ambientPrimary: 'rgba(218, 175, 64, 0.18)',
    ambientSecondary: 'rgba(129, 140, 248, 0.1)',
    accentA: '#f0c44f',
    accentB: '#fff3c4',
    particleHueRange: [38, 54],
    swatch: 'linear-gradient(135deg, #1d1538, #f0c44f)',
  },
  crimson: {
    id: 'crimson',
    label: 'Fogo Rubi',
    bgStops: ['#160709', '#3b0e15', '#1d0b0d'],
    ambientPrimary: 'rgba(225, 29, 72, 0.2)',
    ambientSecondary: 'rgba(249, 115, 22, 0.1)',
    accentA: '#fb7185',
    accentB: '#fb923c',
    particleHueRange: [350, 28],
    swatch: 'linear-gradient(135deg, #e11d48, #f97316)',
  },
  mono: {
    id: 'mono',
    label: 'Grafite P&B',
    bgStops: ['#09090b', '#18181b', '#0f0f12'],
    ambientPrimary: 'rgba(228, 228, 231, 0.1)',
    ambientSecondary: 'rgba(113, 113, 122, 0.08)',
    accentA: '#e4e4e7',
    accentB: '#a1a1aa',
    particleHueRange: [0, 360],
    swatch: 'linear-gradient(135deg, #18181b, #e4e4e7)',
  },
};

export const SOLID_BG_PRESETS: string[] = [
  '#090b10',
  '#111827',
  '#1e1b4b',
  '#3b0764',
  '#4c0519',
  '#042f2e',
  '#0c4a6e',
  '#451a03',
  '#f4f4f5',
  '#fef3c7',
];

export const GRADIENT_BG_PRESETS: { label: string; start: string; end: string }[] = [
  { label: 'Noite', start: '#0f172a', end: '#312e81' },
  { label: 'Neon', start: '#2e1065', end: '#083344' },
  { label: 'Pôr', start: '#4c0519', end: '#9a3412' },
  { label: '2027', start: '#120d26', end: '#5b4212' },
  { label: 'Rosa', start: '#3b0a28', end: '#7c2d5e' },
  { label: 'Mata', start: '#052e16', end: '#115e59' },
  { label: 'Oceano', start: '#082f49', end: '#1e1b4b' },
  { label: 'Prata', start: '#18181b', end: '#3f3f46' },
];

export const ANIMATED_BG_OPTIONS: { id: AnimatedBgId; label: string; preview: string }[] = [
  { id: 'aurora', label: 'Aurora Boreal', preview: 'linear-gradient(135deg, #064e3b, #312e81, #06b6d4)' },
  { id: 'nebula', label: 'Nebulosa Cósmica', preview: 'linear-gradient(135deg, #1e1038, #701a75, #0e7490)' },
  { id: 'waves', label: 'Ondas Neon', preview: 'linear-gradient(135deg, #090d1a, #4c1d95, #ec4899)' },
  { id: 'gold2027', label: 'Ouro 2027', preview: 'linear-gradient(135deg, #0c0918, #453109, #f0c44f)' },
  { id: 'sunsetflow', label: 'Pôr do Sol Fluido', preview: 'linear-gradient(135deg, #2b0f22, #be123c, #f97316)' },
  { id: 'oceanflow', label: 'Oceano Vivo', preview: 'linear-gradient(135deg, #041e2e, #0284c7, #10b981)' },
];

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
  { id: 'kenburns', name: 'Tela Cheia Dinâmica', description: 'Foto em 100% da tela com movimento suave e crossfade.', category: 'editorial' },
  { id: 'morph', name: 'Metamorfose (Morph)', description: 'Uma imagem se transforma fluidamente na próxima em tela cheia.', category: 'movimento' },
  { id: 'storyframe', name: 'Reels / Story Pro', description: 'Quadro amplo com barra de progresso superior e slide suave.', category: 'movimento' },
  { id: 'glasscard', name: 'Vidro Fosco HD', description: 'Foto grande e nítida sobre fundo desfocado com borda de vidro.', category: 'editorial' },
  { id: 'gallery', name: 'Galeria Museu', description: 'Enquadramento amplo com passe-partout fino e sombra elegante.', category: 'editorial' },
  { id: 'parallax', name: 'Parallax 3D', description: 'Profundidade em camadas com fundo vivo em movimento oposto.', category: 'movimento' },
  { id: 'lightglow', name: 'Aura Luminosa', description: 'Destaque grande envolvido por brilho colorido e feixe de luz.', category: 'efeitos' },
  { id: 'carousel', name: 'Carrossel 3D', description: 'Órbita em profundidade com destaque frontal amplo.', category: 'movimento' },
  { id: 'mosaic', name: 'Mosaico Órbita', description: 'Mídia principal grande com miniaturas orbitando.', category: 'movimento' },
  { id: 'cube3d', name: 'Cubo 3D', description: 'Rotação lateral estilo cubo entre clipes.', category: 'movimento' },
  { id: 'mirror', name: 'Reflexo Espelhado', description: 'Destaque central amplo com reflexo suave abaixo.', category: 'movimento' },
  { id: 'cinema', name: 'Cinema Widescreen', description: 'Barras letterbox finas e enquadramento amplo.', category: 'editorial' },
  { id: 'polaroid', name: 'Polaroid Flutuante', description: 'Molduras inclinadas amplas com transição suave.', category: 'editorial' },
  { id: 'magazine', name: 'Páginas / Revista', description: 'Virada editorial ampla com sombra de lombada.', category: 'editorial' },
  { id: 'collage', name: 'Colagem Editorial', description: 'Camadas assimétricas com destaque central grande.', category: 'editorial' },
  { id: 'grid3', name: 'Trio Colagem (3)', description: '1 foto grande e 2 menores preenchendo a tela juntas.', category: 'editorial' },
  { id: 'grid2x2', name: 'Grade 2×2 (4)', description: '4 fotos grandes em grade simultânea com destaque suave.', category: 'editorial' },
  { id: 'grid6', name: 'Mural (6 Fotos)', description: 'Mural completo com 6 fotos nítidas ao mesmo tempo.', category: 'editorial' },
  { id: 'split', name: 'Tela Dividida', description: 'Painel duplo amplo alternando clipe atual e próximo.', category: 'editorial' },
  { id: 'blurred', name: 'Fundo Desfocado', description: 'Mídia inteira nítida em destaque sobre fundo blur cheio.', category: 'editorial' },
  { id: 'filmstrip', name: 'Film Strip Rolante', description: 'Película ampla contínua com perfurações.', category: 'efeitos' },
  { id: 'zoomflash', name: 'Zoom Cinematográfico', description: 'Flash suave, anéis de luz e zoom em destaque.', category: 'efeitos' },
  { id: 'neonframe', name: 'Moldura Neon', description: 'Cantoneiras luminosas com brilho duplo pulsante.', category: 'efeitos' },
  { id: 'glitch', name: 'VHS / Glitch', description: 'Aberração RGB e scanlines suaves nas transições.', category: 'efeitos' },
  { id: 'hourglass2027', name: 'Ampulheta 2027', description: 'Ampulheta dourada escoando o tempo rumo a 2027 enquanto as fotos passam.', category: 'efeitos' },
];

export const VIDEO_SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5] as const;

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
  { id: 'aquarium', label: 'Aquário com peixes coloridos' },
  { id: 'newyear2027', label: 'Virada 2027' },
  { id: 'tiktok', label: 'Vibração TikTok' },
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
    animatedStyle: 'aurora',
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
