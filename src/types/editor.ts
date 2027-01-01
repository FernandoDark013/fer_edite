export type VisualStyle =
  | 'original'
  | 'carousel'
  | 'mosaic'
  | 'polaroid'
  | 'filmstrip'
  | 'zoomflash'
  | 'blurred'
  | 'cube3d'
  | 'magazine'
  | 'glitch'
  | 'split'
  | 'cinema'
  | 'neonframe'
  | 'collage'
  | 'mirror'
  | 'hourglass2027'
  | 'kenburns'
  | 'glasscard'
  | 'storyframe'
  | 'gallery'
  | 'parallax'
  | 'lightglow'
  | 'morph'
  | 'grid3'
  | 'grid2x2'
  | 'grid6';

export type AspectRatio = '9:16' | '1:1' | '16:9';

export type ResolutionPreset = '720p' | '1080p' | '4k';

export type MotionPreset = 'auto' | 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';

export type TransitionSfxType = 'none' | 'whoosh' | 'pop' | 'flash' | 'glitch';

export type DurationMode = 'short' | 'medium' | 'long';

export type PaletteId =
  | 'neon'
  | 'sunset'
  | 'gold'
  | 'ocean'
  | 'aurora'
  | 'cherry'
  | 'emerald'
  | 'midnight'
  | 'crimson'
  | 'mono';

export type ExportFormat = 'mp4' | 'webm';

export type PhotoFilterId =
  | 'none'
  | 'bw'
  | 'vintage'
  | 'vibrant'
  | 'fade'
  | 'tealorange'
  | 'kodak'
  | 'fujifilm'
  | 'cinematic'
  | 'warm'
  | 'cool';

export type TransitionType =
  | 'auto'
  | 'fade'
  | 'fadeblack'
  | 'slide'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'zoom'
  | 'zoom-out'
  | 'wipe'
  | 'whippan'
  | 'glitch'
  | 'flash'
  | 'zoomblur'
  | 'spin'
  | 'blur'
  | 'lumafade'
  | 'morph'
  | 'mask-circle'
  | 'mask-diamond'
  | 'pagecurl'
  | 'pixelate';

export type CropAspectPreset = 'free' | '1:1' | '4:5' | '9:16' | '16:9' | '4:3';

export type ImageExportFormat = 'png' | 'jpeg';

export type FitMode = 'cover' | 'blur-bg';

export type FocalPoint = 'top' | 'center' | 'bottom';

export type KenBurnsIntensity = 'off' | 'soft' | 'strong';

export type CaptionFont = 'sans' | 'display' | 'mono';

export type CaptionSize = 'sm' | 'md' | 'lg';

export type CaptionPosition = 'top' | 'center' | 'bottom';

export type CaptionAnimation = 'none' | 'fade' | 'slide' | 'typewriter';

export type EffectId =
  | 'bees'
  | 'butterflies'
  | 'fireflies'
  | 'petals'
  | 'bubbles'
  | 'stars'
  | 'leaves'
  | 'musicnotes'
  | 'particles'
  | 'ghosts'
  | 'snow'
  | 'confetti'
  | 'hearts'
  | 'rain'
  | 'sparks'
  | 'grain'
  | 'lightleak'
  | 'tiktok'
  | 'newyear2027'
  | 'aquarium';

export type BackgroundMode = 'palette' | 'solid' | 'gradient' | 'animated' | 'image';

export type AnimatedBgId =
  | 'aurora'
  | 'nebula'
  | 'waves'
  | 'gold2027'
  | 'sunsetflow'
  | 'oceanflow';

export type WatermarkCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type AudioVisualizerStyle = 'none' | 'bars' | 'pulse';

export type MediaType = 'image' | 'video';

export interface StyleVisualOptions {
  frameGlow: number; // 0..100
  cornerRadius: number; // 0..36
  borderWidth: number; // 0..10
  vignette: number; // 0..80
}

export interface ProEffectsSettings {
  portraitBlur: number; // 0..100 (desfoque de fundo / modo retrato)
  grain: number; // 0..100 (grão de filme)
  glow: number; // 0..100 (glow / bloom)
  tiltShift: number; // 0..100 (efeito miniatura)
  duotone: number; // 0..100 (intensidade duotone)
  duotoneDark: string;
  duotoneLight: string;
  chromatic: number; // 0..100 (glitch / aberração cromática)
  pixelate: number; // 0..100 (pixelizar)
  posterize: number; // 0..100 (posterizar)
}

export const DEFAULT_PRO_EFFECTS: ProEffectsSettings = {
  portraitBlur: 0,
  grain: 0,
  glow: 0,
  tiltShift: 0,
  duotone: 0,
  duotoneDark: '#0f172a',
  duotoneLight: '#38bdf8',
  chromatic: 0,
  pixelate: 0,
  posterize: 0,
};

export interface PhotoAdjustments {
  filter: PhotoFilterId;
  filterIntensity: number; // 0..100 (default 100)
  brightness: number; // 50..160 (default 100)
  contrast: number; // 50..160 (default 100)
  saturation: number; // 0..200 (default 100)
  vibrance: number; // -100..100 (default 0)
  exposure: number; // -50..50 (default 0)
  temperature: number; // -50..50 (default 0, cool..warm)
  sharpen: number; // 0..100 (default 0)
  shadows: number; // -50..50 (default 0)
  highlights: number; // -50..50 (default 0)
  sepia: number; // 0..100 (default 0)
  hueRotate: number; // -180..180 deg (default 0)
  blur: number; // 0..20 px (default 0)
  opacity: number; // 20..100 % (default 100)
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  fitMode: FitMode;
  focalPoint: FocalPoint;
  transitionIn: TransitionType;
  /** Optional individual transition duration in seconds (0.15..1.5) */
  transitionDuration?: number;
  cropZoom: number; // 100..250 (default 100)
  cropAspect?: CropAspectPreset;
  panX: number; // -100..100 (default 0)
  panY: number; // -100..100 (default 0)
  fadeIn: number; // 0..2 sec (default 0)
  fadeOut: number; // 0..2 sec (default 0)
  /** Animated keyframe motion preset per clip */
  motionPreset?: MotionPreset;
  /** 3-way cinematic color grading balance (-50 cool/teal .. +50 warm/amber) */
  gradeShadowsTint?: number;
  gradeMidtonesWarmth?: number;
  gradeHighlightsTint?: number;
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  filter: 'none',
  filterIntensity: 100,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  vibrance: 0,
  exposure: 0,
  temperature: 0,
  sharpen: 0,
  shadows: 0,
  highlights: 0,
  sepia: 0,
  hueRotate: 0,
  blur: 0,
  opacity: 100,
  rotation: 0,
  flipH: false,
  fitMode: 'blur-bg',
  focalPoint: 'center',
  transitionIn: 'auto',
  cropZoom: 100,
  cropAspect: 'free',
  panX: 0,
  panY: 0,
  fadeIn: 0,
  fadeOut: 0,
  motionPreset: 'auto',
  gradeShadowsTint: 0,
  gradeMidtonesWarmth: 0,
  gradeHighlightsTint: 0,
};

export interface UserLookPreset {
  id: string;
  name: string;
  visualStyle: VisualStyle;
  styleOptions: StyleVisualOptions;
  filter: PhotoFilterId;
  filterIntensity: number;
  brightness: number;
  contrast: number;
  saturation: number;
  vibrance: number;
  exposure: number;
  shadows: number;
  highlights: number;
  sharpen: number;
  temperature: number;
  gradeShadowsTint: number;
  gradeMidtonesWarmth: number;
  gradeHighlightsTint: number;
  proEffects: ProEffectsSettings;
  transitionIn: TransitionType;
  transitionDuration?: number;
  effects: EffectId[];
}

export interface PhotoItem {
  id: string;
  name: string;
  caption: string;
  thumbUrl: string;
  imageUrl: string;
  image: HTMLImageElement;
  naturalWidth: number;
  naturalHeight: number;
  /** Optional per-photo hold duration override in seconds (images only) */
  durationOverride?: number;
  adjustments: PhotoAdjustments;
  /** Media kind: photo (default) or uploaded video clip */
  mediaType?: MediaType;
  videoUrl?: string;
  videoEl?: HTMLVideoElement;
  /** Full source duration in seconds for video clips */
  sourceDuration?: number;
  /** Trim start in seconds inside the source video */
  trimStart?: number;
  /** Trim end in seconds inside the source video */
  trimEnd?: number;
  /** Playback rate multiplier for video clips (0.5..2) */
  playbackSpeed?: number;
  /** Original video audio volume (0..150) */
  clipVolume?: number;
  clipMuted?: boolean;
  keepOriginalAudio?: boolean;
  /** Per-clip audio fade-in/out in seconds */
  audioFadeIn?: number;
  audioFadeOut?: number;
  /** Optional decoded audio track from the video clip for export mixing */
  audioBuffer?: AudioBuffer;
}

export interface TextOverlayItem {
  id: string;
  text: string;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  size: number; // 18..96 relative to 1080p minDim
  color: string;
  bgColor: string; // empty string = transparent
  font: CaptionFont;
}

export interface CaptionStyleSettings {
  font: CaptionFont;
  size: CaptionSize;
  color: string;
  bgColor: string;
  position: CaptionPosition;
  animation: CaptionAnimation;
}

export interface IntroSettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  duration: number;
  imageUrl?: string;
  imageFit?: 'cover' | 'contain';
  imageOpacity?: number; // 10..100
  showTextOverImage?: boolean;
}

export interface BackgroundSettings {
  mode: BackgroundMode;
  solidColor: string;
  gradientStart: string;
  gradientEnd: string;
  animatedStyle?: AnimatedBgId;
  imageUrl?: string;
}

export interface WatermarkSettings {
  enabled: boolean;
  imageUrl?: string;
  corner: WatermarkCorner;
  size: number; // 6..24 (% of minDim)
  opacity: number; // 10..100
}

export interface AudioSettings {
  enabled: boolean;
  name: string;
  volume: number; // 0..100
  muted: boolean;
  trimStart: number; // seconds
  trimEnd: number; // seconds (0 = full duration)
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  loop: boolean;
  visualizer: AudioVisualizerStyle;
  autoDucking?: boolean;
  transitionSfx?: TransitionSfxType;
}

export interface LoadedAudioTrack {
  name: string;
  buffer: AudioBuffer;
  duration: number;
  /** Normalized RMS energy bins (0..1) for waveform display & beat visualizer */
  waveform: number[];
}

export interface ProjectSettings {
  brandTitle: string;
  projectName: string;
  outroAuthor: string;
  visualStyle: VisualStyle;
  styleOptions: StyleVisualOptions;
  palette: PaletteId;
  aspectRatio: AspectRatio;
  transitionTime: number;
  durationMode: DurationMode;
  kenBurns: KenBurnsIntensity;
  showParticles: boolean;
  showGhosts: boolean;
  effects: EffectId[];
  proEffects: ProEffectsSettings;
  showBrandTitle: boolean;
  showProjectBadge: boolean;
  showCaptions: boolean;
  captionStyle: CaptionStyleSettings;
  intro: IntroSettings;
  showOutro: boolean;
  outroDuration: number;
  outroImageUrl?: string;
  outroImageFit?: 'cover' | 'contain';
  outroImageOpacity?: number; // 10..100
  outroShowTextOverImage?: boolean;
  background: BackgroundSettings;
  watermark: WatermarkSettings;
  overlays: TextOverlayItem[];
  audio: AudioSettings;
}

export interface TimelineSegment {
  photoIndex: number;
  holdStart: number;
  holdEnd: number;
  transEnd: number;
  holdDuration: number;
}

export interface SlideState {
  effectiveIndex: number;
  currentPhotoIndex: number;
  fromIndex: number;
  toIndex: number;
  isPaused: boolean;
  timeInPhoto: number;
  photoDuration: number;
  inTransition: boolean;
  transitionProgress: number;
  easedProgress: number;
  isIntro: boolean;
  introProgress: number;
  isOutro: boolean;
  outroAlpha: number;
}

export interface ExportConfig {
  format: ExportFormat;
  resolution: ResolutionPreset;
  fps: 24 | 30 | 60;
  quality: 'standard' | 'high';
  includeAudio: boolean;
}

export interface ExportProgress {
  status: 'idle' | 'preparing' | 'rendering' | 'finalizing' | 'done' | 'error' | 'cancelled';
  currentFrame: number;
  totalFrames: number;
  percent: number;
  message: string;
  fileSizeMB?: string;
  durationSec?: number;
}

export interface SavedProjectPayload {
  version: 2;
  savedAt: string;
  settings: Omit<ProjectSettings, 'background' | 'watermark'> & {
    background: BackgroundSettings;
    watermark: WatermarkSettings;
  };
  photos: {
    id: string;
    name: string;
    caption: string;
    dataUrl: string;
    durationOverride?: number;
    adjustments: PhotoAdjustments;
  }[];
}
