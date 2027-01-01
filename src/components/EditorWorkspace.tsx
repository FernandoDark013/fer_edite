import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  Film,
  FolderOpen,
  Grid3x3,
  ImagePlus,
  Keyboard,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  Palette,
  Pause,
  Play,
  Redo2,
  Repeat,
  Save,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  StepBack,
  StepForward,
  Type,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  LoadedAudioTrack,
  PhotoAdjustments,
  PhotoItem,
  ProjectSettings,
} from '../types/editor';
import { getCanvasDimensions, STYLE_OPTIONS } from '../lib/palettes';
import { type RenderAssets, renderFrameAtTime } from '../lib/renderer';
import {
  getClipSourceTime,
  getPhotoStartTime,
  getSlideState,
  getTotalDuration,
} from '../lib/timeline';
import { ProTimeline } from './ProTimeline';
import { SidebarPanels, type SidebarTab } from './SidebarPanels';

interface EditorWorkspaceProps {
  photos: PhotoItem[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
  renderAssets: RenderAssets;
  audioTrack: LoadedAudioTrack | null;
  onImportFiles: (files: File[], replace?: boolean) => void;
  onLoadDemo: () => void;
  onUpdatePhotoCaption: (index: number, caption: string) => void;
  onUpdatePhotoDuration: (index: number, duration: number | undefined) => void;
  onUpdatePhotoAdjustments: (index: number, patch: Partial<PhotoAdjustments>) => void;
  onUpdateClipProps: (index: number, patch: Partial<PhotoItem>) => void;
  onApplyColorToAll: (index: number) => void;
  onApplyFitToAll: (index: number) => void;
  onApplyTransitionToAll: (index: number) => void;
  onSplitClipAtTime: (timeSec: number) => void;
  onDuplicatePhoto: (index: number) => void;
  onRemovePhoto: (index: number) => void;
  onReorderPhotos: (from: number, to: number) => void;
  onReverseTimeline: () => void;
  onClearAll: () => void;
  onUploadBgImage: (file: File) => void;
  onUploadWatermark: (file: File) => void;
  onUploadIntroImage: (file: File) => void;
  onUploadOutroImage: (file: File) => void;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onSyncPhotosToAudio: () => void;
  onSyncPhotosToBeats: () => void;
  onTimeChange?: (timeSec: number) => void;
  onSaveProject: () => void;
  onOpenProject: (file: File) => void;
  onCaptureSnapshot: (timeSec: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isImporting: boolean;
}

const PREVIEW_MAX_WIDTH = 720;
const PREVIEW_SPEEDS = [0.5, 1, 1.5, 2, 3, 4, 5] as const;

function formatTimecode(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

const SIDEBAR_TABS: { id: SidebarTab; label: string; Icon: typeof Palette }[] = [
  { id: 'estilo', label: 'Estilo', Icon: Palette },
  { id: 'foto', label: 'Clipe', Icon: Film },
  { id: 'texto', label: 'Texto', Icon: Type },
  { id: 'efeitos', label: 'Efeitos', Icon: Layers },
  { id: 'audio', label: 'Áudio', Icon: Music },
];

const SHORTCUT_ITEMS: [string, string][] = [
  ['Espaço', 'Reproduzir / Pausar'],
  ['J / K / L', 'Voltar 2s / Pausar / Reproduzir'],
  [', / .', 'Quadro anterior / próximo (±1/30s)'],
  ['← / →', 'Clipe anterior / próximo'],
  ['S', 'Dividir clipe no cursor'],
  ['Delete', 'Remover clipe selecionado'],
  ['M', 'Silenciar / ativar prévia'],
  ['G', 'Mostrar / ocultar grade guia'],
  ['C', 'Comparar antes / depois'],
  ['Segurar \\', 'Ver original (segurar)'],
  ['Ctrl + Z / Y', 'Desfazer / Refazer'],
  ['?', 'Abrir / fechar atalhos'],
];

export function EditorWorkspace({
  photos,
  selectedIndex,
  onSelectIndex,
  settings,
  onSettingsChange,
  renderAssets,
  audioTrack,
  onImportFiles,
  onLoadDemo,
  onUpdatePhotoCaption,
  onUpdatePhotoDuration,
  onUpdatePhotoAdjustments,
  onUpdateClipProps,
  onApplyColorToAll,
  onApplyFitToAll,
  onApplyTransitionToAll,
  onSplitClipAtTime,
  onDuplicatePhoto,
  onRemovePhoto,
  onReorderPhotos,
  onReverseTimeline,
  onClearAll,
  onUploadBgImage,
  onUploadWatermark,
  onUploadIntroImage,
  onUploadOutroImage,
  onUploadAudio,
  onRemoveAudio,
  onSyncPhotosToAudio,
  onSyncPhotosToBeats,
  onTimeChange,
  onSaveProject,
  onOpenProject,
  onCaptureSnapshot,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isImporting,
}: EditorWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareStageRef = useRef<HTMLDivElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const openProjInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  // Web Audio real-time preview nodes
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);

  const [tab, setTab] = useState<SidebarTab>('estilo');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [draggingOverlayId, setDraggingOverlayId] = useState<string | null>(null);

  // Pro NLE preview controls
  const [previewSpeed, setPreviewSpeed] = useState<(typeof PREVIEW_SPEEDS)[number]>(1);
  const [loopPreview, setLoopPreview] = useState(true);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [blinkOriginal, setBlinkOriginal] = useState(false);
  const [comparePos, setComparePos] = useState(50);
  const [draggingCompare, setDraggingCompare] = useState(false);
  const [expandPreview, setExpandPreview] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [isWideScreen, setIsWideScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)');
    const sync = () => setIsWideScreen(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [stageBox, setStageBox] = useState<{ w: number; h: number }>({ w: 640, h: 480 });

  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageBox({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expandPreview, isWideScreen]);

  const totalDuration = useMemo(
    () => getTotalDuration(photos, settings),
    [photos, settings]
  );
  const dims = useMemo(
    () => getCanvasDimensions(settings.aspectRatio, '720p'),
    [settings.aspectRatio]
  );
  const maxPreviewWidth = expandPreview ? 1280 : 960;
  const scaleFactor = dims.width > maxPreviewWidth ? maxPreviewWidth / dims.width : 1;
  const previewW = Math.round(dims.width * scaleFactor);
  const previewH = Math.round(dims.height * scaleFactor);

  // Fit preview frame strictly inside available stage box with minimal margin
  const stagePad = expandPreview ? 4 : 8;
  const availW = Math.max(120, stageBox.w - stagePad);
  const availH = Math.max(120, stageBox.h - stagePad);
  const fitScale = Math.min(availW / previewW, availH / previewH);
  const fitW = Math.max(80, Math.floor(previewW * fitScale));
  const fitH = Math.max(80, Math.floor(previewH * fitScale));

  const stopPreviewAudio = useCallback(() => {
    try {
      audioSrcRef.current?.stop();
    } catch {
      // Already stopped
    }
    audioSrcRef.current = null;
  }, []);

  const startPreviewAudioAt = useCallback(
    (offsetSec: number) => {
      stopPreviewAudio();
      if (!audioTrack || !settings.audio.enabled || settings.audio.muted) return;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const gain = ctx.createGain();
      gain.gain.value = previewMuted ? 0 : Math.max(0, Math.min(1, settings.audio.volume / 100));
      gain.connect(ctx.destination);
      audioGainRef.current = gain;

      const trimStart = Math.max(0, Math.min(settings.audio.trimStart, audioTrack.duration - 0.1));
      const trimEnd =
        settings.audio.trimEnd > trimStart
          ? Math.min(settings.audio.trimEnd, audioTrack.duration)
          : audioTrack.duration;
      const segLen = Math.max(0.1, trimEnd - trimStart);

      const src = ctx.createBufferSource();
      src.buffer = audioTrack.buffer;
      src.loop = settings.audio.loop;
      src.loopStart = trimStart;
      src.loopEnd = trimEnd;
      src.connect(gain);

      const rel = settings.audio.loop ? offsetSec % segLen : offsetSec;
      if (!settings.audio.loop && offsetSec >= segLen) return;
      src.start(0, trimStart + rel);
      audioSrcRef.current = src;
    },
    [audioTrack, settings.audio, previewMuted, stopPreviewAudio]
  );

  // Live gain adjustment while playing
  useEffect(() => {
    if (audioGainRef.current) {
      audioGainRef.current.gain.value =
        settings.audio.muted || previewMuted
          ? 0
          : Math.max(0, Math.min(1, settings.audio.volume / 100));
    }
  }, [settings.audio.volume, settings.audio.muted, previewMuted]);

  // Cleanup AudioContext on unmount
  useEffect(() => {
    return () => {
      stopPreviewAudio();
      void audioCtxRef.current?.close().catch(() => undefined);
    };
  }, [stopPreviewAudio]);

  useEffect(() => {
    if (isPlaying) {
      startPreviewAudioAt(currentTime);
    } else {
      stopPreviewAudio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, audioTrack, settings.audio.enabled, settings.audio.trimStart, settings.audio.trimEnd, settings.audio.loop]);

  useEffect(() => {
    if (photos.length === 0) {
      setIsPlaying(false);
      setCurrentTime(0);
      return;
    }
    if (currentTime > totalDuration) {
      setCurrentTime(0);
    }
  }, [photos.length, totalDuration, currentTime]);

  const drawAt = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;
      renderFrameAtTime(ctx, previewW, previewH, t, photos, settings, renderAssets, {
        bypassFx: blinkOriginal,
      });

      if (compareMode && beforeCanvasRef.current) {
        const bCtx = beforeCanvasRef.current.getContext('2d', { alpha: false });
        if (bCtx) {
          renderFrameAtTime(bCtx, previewW, previewH, t, photos, settings, renderAssets, {
            bypassFx: true,
          });
        }
      }
    },
    [previewW, previewH, photos, settings, renderAssets, compareMode, blinkOriginal]
  );

  useEffect(() => {
    drawAt(currentTime);
    onTimeChange?.(currentTime);
  }, [drawAt, currentTime, onTimeChange]);

  // Synchronize HTMLVideoElement clips during preview playback and scrubbing
  useEffect(() => {
    if (photos.length === 0) return;
    const state = getSlideState(currentTime, photos, settings);
    const activeIdx = state.isIntro || state.isOutro ? -1 : state.currentPhotoIndex;

    photos.forEach((clip, idx) => {
      if (clip.mediaType !== 'video' || !clip.videoEl) return;
      const vid = clip.videoEl;
      if (idx !== activeIdx) {
        if (!vid.paused) vid.pause();
        return;
      }

      const targetTime = getClipSourceTime(clip, state.timeInPhoto);
      const speed = Math.max(0.25, Math.min(16, (clip.playbackSpeed ?? 1) * previewSpeed));
      if (Math.abs(vid.playbackRate - speed) > 0.01) {
        try {
          vid.playbackRate = speed;
        } catch {
          vid.playbackRate = Math.min(5, speed);
        }
      }

      const wantAudio = (clip.keepOriginalAudio ?? true) && !clip.clipMuted && !previewMuted;
      vid.muted = !isPlaying || !wantAudio;
      vid.volume = Math.max(0, Math.min(1, (clip.clipVolume ?? 100) / 100));

      if (isPlaying) {
        if (Math.abs(vid.currentTime - targetTime) > 0.25) {
          try {
            vid.currentTime = targetTime;
          } catch {
            // ignore seek error
          }
        }
        if (vid.paused) {
          void vid.play().catch(() => undefined);
        }
      } else {
        if (!vid.paused) vid.pause();
        if (Math.abs(vid.currentTime - targetTime) > 0.04) {
          const onSeeked = () => drawAt(currentTime);
          vid.addEventListener('seeked', onSeeked, { once: true });
          try {
            vid.currentTime = targetTime;
          } catch {
            vid.removeEventListener('seeked', onSeeked);
          }
        }
      }
    });
  }, [photos, currentTime, isPlaying, settings, previewSpeed, previewMuted, drawAt]);

  // Pause all video clips when unmounting
  useEffect(() => {
    return () => {
      photos.forEach((clip) => {
        if (clip.videoEl && !clip.videoEl.paused) clip.videoEl.pause();
      });
    };
  }, [photos]);

  useEffect(() => {
    if (!isPlaying || photos.length === 0 || totalDuration <= 0) {
      lastTsRef.current = 0;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (ts: number) => {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const dt = Math.min(0.1, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;

      setCurrentTime((prev) => {
        const next = prev + dt * previewSpeed;
        if (next >= totalDuration) {
          if (loopPreview) {
            startPreviewAudioAt(0);
            return 0;
          }
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, photos.length, totalDuration, previewSpeed, loopPreview, startPreviewAudioAt]);

  const jumpToPhoto = useCallback(
    (index: number) => {
      if (photos.length === 0) return;
      const safe = (index + photos.length) % photos.length;
      setIsPlaying(false);
      onSelectIndex(safe);
      setCurrentTime(getPhotoStartTime(safe, photos, settings));
    },
    [photos, settings, onSelectIndex]
  );

  const stepFrame = useCallback(
    (dir: -1 | 1) => {
      if (photos.length === 0) return;
      setIsPlaying(false);
      setCurrentTime((t) => Math.max(0, Math.min(totalDuration, t + dir * (1 / 30))));
    },
    [photos.length, totalDuration]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
        if (expandPreview) {
          setExpandPreview(false);
          return;
        }
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
        return;
      }

      if (photos.length === 0) return;
      const k = e.key.toLowerCase();
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (k === 'j') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTime((t) => Math.max(0, t - 2));
      } else if (k === 'k') {
        e.preventDefault();
        setIsPlaying(false);
      } else if (k === 'l') {
        e.preventDefault();
        setIsPlaying(true);
      } else if (e.key === ',') {
        e.preventDefault();
        stepFrame(-1);
      } else if (e.key === '.') {
        e.preventDefault();
        stepFrame(1);
      } else if (k === 'm') {
        e.preventDefault();
        setPreviewMuted((m) => !m);
      } else if (k === 'g') {
        e.preventDefault();
        setShowGrid((g) => !g);
      } else if (k === 'c' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setCompareMode((v) => !v);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToPhoto(selectedIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToPhoto(selectedIndex + 1);
      } else if (k === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsPlaying(false);
        onSplitClipAtTime(currentTime);
      } else if (e.key === '\\') {
        e.preventDefault();
        setBlinkOriginal(true);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        setIsPlaying(false);
        onRemovePhoto(selectedIndex);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === '\\') setBlinkOriginal(false);
    };
    const onBlur = () => setBlinkOriginal(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    photos.length,
    selectedIndex,
    jumpToPhoto,
    stepFrame,
    onUndo,
    onRedo,
    onSplitClipAtTime,
    onRemovePhoto,
    currentTime,
    shortcutsOpen,
    expandPreview,
  ]);

  // Drag free overlays directly over preview canvas
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (settings.overlays.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    let closestId: string | null = null;
    let closestDist = 0.14;
    for (const ov of settings.overlays) {
      const d = Math.hypot(ov.x - nx, ov.y - ny);
      if (d < closestDist) {
        closestDist = d;
        closestId = ov.id;
      }
    }

    if (closestId) {
      setSelectedOverlayId(closestId);
      setDraggingOverlayId(closestId);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingOverlayId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / rect.height));
    onSettingsChange({
      overlays: settings.overlays.map((o) =>
        o.id === draggingOverlayId ? { ...o, x: nx, y: ny } : o
      ),
    });
  };

  const handleCanvasPointerUp = () => {
    setDraggingOverlayId(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) {
      onImportFiles(files, false);
      setSidebarOpen(false);
    }
  };

  const handleDropZone = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer.files).filter(
      (f) =>
        f.type.startsWith('image/') ||
        f.type.startsWith('video/') ||
        /\.(heic|heif|mp4|webm|mov|m4v|ogv)$/i.test(f.name)
    );
    if (files.length > 0) onImportFiles(files, false);
  };

  const selectedPhoto = photos[selectedIndex];
  const leftTabs = isWideScreen ? SIDEBAR_TABS.filter((t) => t.id !== 'foto') : SIDEBAR_TABS;
  const activeLeftTab: SidebarTab = isWideScreen && tab === 'foto' ? 'estilo' : tab;

  const handleSplitClipAtPlayhead = useCallback(() => {
    setIsPlaying(false);
    onSplitClipAtTime(currentTimeRef.current);
  }, [onSplitClipAtTime]);

  const handleSeek = useCallback((t: number) => {
    setIsPlaying(false);
    setCurrentTime(t);
  }, []);

  const handleSelectClipFromTimeline = useCallback(
    (i: number) => {
      jumpToPhoto(i);
      if (!isWideScreen && tab !== 'foto' && window.innerWidth >= 768 && !expandPreview) {
        setTab('foto');
      }
    },
    [jumpToPhoto, isWideScreen, tab, expandPreview]
  );

  const handleAddMedia = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleResizePhoto = useCallback(
    (index: number, dur: number) => onUpdatePhotoDuration(index, dur),
    [onUpdatePhotoDuration]
  );

  const handleTrimVideo = useCallback(
    (index: number, trimStart: number, trimEnd: number) =>
      onUpdateClipProps(index, { trimStart, trimEnd }),
    [onUpdateClipProps]
  );

  const handleUpdateTransition = useCallback(
    (
      targetIdx: number,
      transitionIn: PhotoAdjustments['transitionIn'],
      transitionDuration?: number
    ) => onUpdatePhotoAdjustments(targetIdx, { transitionIn, transitionDuration }),
    [onUpdatePhotoAdjustments]
  );

  const handlePreviewTransition = useCallback((timeSec: number) => {
    setCurrentTime(timeSec);
    setIsPlaying(true);
  }, []);

  const sharedPanelProps = useMemo(
    () => ({
      settings,
      onSettingsChange,
      selectedPhoto,
      selectedIndex,
      photoCount: photos.length,
      onUpdatePhotoCaption,
      onUpdatePhotoDuration,
      onUpdatePhotoAdjustments,
      onUpdateClipProps,
      onApplyColorToAll,
      onApplyFitToAll,
      onApplyTransitionToAll,
      onSplitClipAtPlayhead: handleSplitClipAtPlayhead,
      onDuplicatePhoto,
      onUploadBgImage,
      onUploadWatermark,
      onUploadIntroImage,
      onUploadOutroImage,
      audioTrack,
      onUploadAudio,
      onRemoveAudio,
      onSyncPhotosToAudio,
      onSyncPhotosToBeats,
      selectedOverlayId,
      onSelectOverlayId: setSelectedOverlayId,
    }),
    [
      settings,
      onSettingsChange,
      selectedPhoto,
      selectedIndex,
      photos.length,
      onUpdatePhotoCaption,
      onUpdatePhotoDuration,
      onUpdatePhotoAdjustments,
      onUpdateClipProps,
      onApplyColorToAll,
      onApplyFitToAll,
      onApplyTransitionToAll,
      handleSplitClipAtPlayhead,
      onDuplicatePhoto,
      onUploadBgImage,
      onUploadWatermark,
      onUploadIntroImage,
      onUploadOutroImage,
      audioTrack,
      onUploadAudio,
      onRemoveAudio,
      onSyncPhotosToAudio,
      onSyncPhotosToBeats,
      selectedOverlayId,
    ]
  );

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,video/*,.heic,.heif,.mp4,.webm,.mov,.m4v"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={openProjInputRef}
        type="file"
        accept=".json,.ursinho.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onOpenProject(f);
        }}
      />

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-[2px] md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Tabbed Control Sidebar — docked on md+ (768px+) */}
      <aside
        className={`fixed top-12 bottom-0 left-0 z-30 flex w-[260px] shrink-0 flex-col border-r border-[#1F2431] bg-[#10131A] transition-transform duration-200 ${
          expandPreview
            ? 'md:hidden'
            : 'md:static md:top-auto md:z-auto md:translate-x-0'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between border-b border-[#1F2431] px-4 py-2.5 md:hidden">
          <span className="text-xs font-semibold text-[#C6CEDB]">Painel do editor</span>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar painel"
            className="rounded-md p-1 text-[#8B95A7] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Icon Tabs (4 on xl+ where Ajustes is docked right, 5 on smaller screens) */}
        <div
          className={`grid shrink-0 border-b border-[#1F2431] bg-[#0D1016] ${
            leftTabs.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
          }`}
        >
          {leftTabs.map(({ id, label, Icon }) => {
            const active = activeLeftTab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex flex-col items-center gap-1 border-b-2 py-2.5 text-[10px] font-medium transition-colors ${
                  active
                    ? 'border-cyan-400 bg-[#141822] text-white'
                    : 'border-transparent text-[#8B95A7] hover:text-[#D8DEE9]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto">
          <SidebarPanels tab={activeLeftTab} {...sharedPanelProps} />
        </div>

        <footer className="border-t border-[#1F2431] px-4 py-2.5 text-[11px] text-[#788296]">
          <span>Criado por </span>
          <span className="font-display italic text-[#C6CEDB]">Fernando Dark</span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono tabular-nums">2026</span>
        </footer>
      </aside>

      {/* Main Column */}
      <main className="flex min-w-0 flex-1 flex-col bg-[#0B0D12]">
        {/* Toolbar */}
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#1F2431] bg-[#10131A] px-2.5 sm:px-3">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#282F3E] bg-[#171B26] px-2.5 py-1.5 text-xs font-medium text-[#D8DEE9] md:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Ajustes
            </button>
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Desfazer (Ctrl+Z)"
              aria-label="Desfazer"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1C2230] disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Refazer (Ctrl+Y)"
              aria-label="Refazer"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1C2230] disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>

            <span className="mx-1 hidden h-4 w-px bg-[#242A38] md:block" aria-hidden="true" />

            <span className="hidden text-xs font-medium text-[#D8DEE9] md:inline">
              {STYLE_OPTIONS.find((s) => s.id === settings.visualStyle)?.name}
            </span>
            <span className="hidden font-mono text-xs tabular-nums text-[#7C8698] xl:inline">
              · {settings.aspectRatio} · {dims.width}×{dims.height}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => openProjInputRef.current?.click()}
              title="Abrir projeto salvo (.json)"
              className="hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[#C6CEDB] hover:bg-[#1C2230] sm:inline-flex"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Abrir
            </button>
            <button
              onClick={onSaveProject}
              disabled={photos.length === 0}
              title="Salvar projeto completo (.json)"
              className="hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[#C6CEDB] hover:bg-[#1C2230] disabled:opacity-35 sm:inline-flex"
            >
              <Save className="h-3.5 w-3.5" />
              Salvar
            </button>
            <button
              onClick={() => onCaptureSnapshot(currentTime)}
              disabled={photos.length === 0}
              title="Capturar capa atual em PNG"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[#C6CEDB] hover:bg-[#1C2230] disabled:opacity-35"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Capa PNG</span>
            </button>
            <button
              onClick={() => setShortcutsOpen(true)}
              title="Atalhos de teclado (?)"
              aria-label="Atalhos de teclado"
              className="hidden h-8 w-8 items-center justify-center rounded-md text-[#9DA7B8] hover:bg-[#1C2230] hover:text-white md:flex"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setCompareMode((v) => !v)}
              disabled={photos.length === 0}
              title="Comparar antes e depois (C)"
              aria-label="Comparar antes e depois"
              className={`hidden h-8 w-8 items-center justify-center rounded-md disabled:opacity-35 sm:flex ${
                compareMode
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-[#9DA7B8] hover:bg-[#1C2230] hover:text-white'
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              onPointerDown={() => setBlinkOriginal(true)}
              onPointerUp={() => setBlinkOriginal(false)}
              onPointerLeave={() => setBlinkOriginal(false)}
              onPointerCancel={() => setBlinkOriginal(false)}
              disabled={photos.length === 0}
              title="Segure para ver o original sem edição (\)"
              aria-label="Segurar para ver original"
              className={`hidden h-8 w-8 items-center justify-center rounded-md disabled:opacity-35 sm:flex ${
                blinkOriginal
                  ? 'bg-amber-500/25 text-amber-200'
                  : 'text-[#9DA7B8] hover:bg-[#1C2230] hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setShowGrid((g) => !g)}
              title="Grade guia / área segura (G)"
              aria-label="Grade guia"
              className={`hidden h-8 w-8 items-center justify-center rounded-md sm:flex ${
                showGrid
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-[#9DA7B8] hover:bg-[#1C2230] hover:text-white'
              }`}
            >
              <Grid3x3 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setExpandPreview((v) => !v)}
              title={expandPreview ? 'Restaurar editor (Esc)' : 'Aumentar tela de visualização'}
              aria-label={expandPreview ? 'Restaurar editor' : 'Aumentar tela de visualização'}
              className={`flex h-8 w-8 items-center justify-center rounded-md ${
                expandPreview
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-[#9DA7B8] hover:bg-[#1C2230] hover:text-white'
              }`}
            >
              {expandPreview ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>

            <span className="mx-0.5 hidden h-4 w-px bg-[#242A38] sm:block" aria-hidden="true" />

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1A202E] px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap hover:bg-[#252D40] disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mídia</span>
            </button>
            <span className="rounded-md bg-[#0B0D12] px-2 py-1 font-mono text-xs tabular-nums text-[#C6CEDB] whitespace-nowrap">
              {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
            </span>
          </div>
        </div>

        {/* Canvas Stage */}
        <div
          ref={stageContainerRef}
          className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden transition-colors ${
            expandPreview ? 'p-0.5' : 'p-1'
          } ${
            isDraggingFiles ? 'bg-cyan-500/10' : 'bg-[#090B10]'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (e.dataTransfer.types.includes('Files')) setIsDraggingFiles(true);
          }}
          onDragLeave={() => setIsDraggingFiles(false)}
          onDrop={handleDropZone}
        >
          {photos.length === 0 ? (
            <div className="flex max-w-md flex-col items-center rounded-xl border border-dashed border-[#2C3446] bg-[#10131A]/90 px-8 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1A202E] text-cyan-400">
                <Upload className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">
                Importe fotos ou vídeos
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8B95A7]">
                Aceita JPG, PNG, WebP, HEIC, MP4, WebM e MOV — arraste os arquivos ou abra um projeto salvo.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isImporting}
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  <ImagePlus className="h-4 w-4" />
                  {isImporting ? 'Carregando...' : 'Escolher mídia'}
                </button>
                <button
                  onClick={onLoadDemo}
                  disabled={isImporting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1A202E] px-4 py-2.5 text-sm font-medium text-[#D8DEE9] hover:bg-[#242C3F] disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  Testar exemplo
                </button>
              </div>
            </div>
          ) : (
            <div
              ref={compareStageRef}
              style={{ width: fitW, height: fitH }}
              className="relative shrink-0"
            >
              <canvas
                ref={canvasRef}
                width={previewW}
                height={previewH}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                className={`block h-full w-full rounded-lg border border-[#222838] bg-black shadow-2xl ${
                  settings.overlays.length > 0 && !compareMode ? 'cursor-move touch-none' : ''
                }`}
              />
              {blinkOriginal && !compareMode && (
                <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-amber-500/85 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#170F02] uppercase shadow">
                  Original
                </span>
              )}
              {compareMode && (
                <>
                  <canvas
                    ref={beforeCanvasRef}
                    width={previewW}
                    height={previewH}
                    aria-hidden="true"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                    className="pointer-events-none absolute inset-0 h-full w-full rounded-lg"
                  />
                  <div
                    role="slider"
                    aria-label="Divisor de comparação antes e depois"
                    aria-valuemin={5}
                    aria-valuemax={95}
                    aria-valuenow={Math.round(comparePos)}
                    tabIndex={0}
                    style={{ left: `${comparePos}%` }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowLeft') {
                        e.stopPropagation();
                        setComparePos((p) => Math.max(5, p - 5));
                      } else if (e.key === 'ArrowRight') {
                        e.stopPropagation();
                        setComparePos((p) => Math.min(95, p + 5));
                      }
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDraggingCompare(true);
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (!draggingCompare || !compareStageRef.current) return;
                      const rect = compareStageRef.current.getBoundingClientRect();
                      const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                      setComparePos(Math.max(5, Math.min(95, pct)));
                    }}
                    onPointerUp={() => setDraggingCompare(false)}
                    className="absolute inset-y-0 z-10 w-6 -translate-x-1/2 cursor-ew-resize touch-none"
                  >
                    <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.85)]" />
                    <div className="absolute top-1/2 left-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-[#0B0D12]/90 text-white shadow-lg">
                      <SplitSquareHorizontal className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase backdrop-blur-sm">
                    Antes
                  </span>
                  <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-cyan-300 uppercase backdrop-blur-sm">
                    Depois
                  </span>
                </>
              )}
              {showGrid && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg"
                >
                  {/* Safe area frame (10% margin) */}
                  <div className="absolute inset-[10%] border border-cyan-300/45" />
                  {/* Rule of thirds */}
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
                  {/* Center crosshair */}
                  <div className="absolute top-1/2 left-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-cyan-300/65" />
                  <div className="absolute top-1/2 left-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-cyan-300/65" />
                </div>
              )}
            </div>
          )}

          {isDraggingFiles && (
            <div className="pointer-events-none absolute inset-4 flex items-center justify-center rounded-xl border-2 border-dashed border-cyan-400 bg-[#0B0D12]/80 text-sm font-medium text-cyan-300">
              Solte as fotos ou vídeos para adicionar à timeline
            </div>
          )}
        </div>

        {/* Pro NLE Transport Bar */}
        {photos.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#1F2431] bg-[#10131A] px-3 py-1 sm:px-4">
            <div className="flex items-center gap-1">
              <button
                onClick={() => jumpToPhoto(selectedIndex - 1)}
                title="Clipe anterior (←)"
                aria-label="Clipe anterior"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                onClick={() => stepFrame(-1)}
                title="Voltar 1 quadro (,)"
                aria-label="Voltar 1 quadro"
                className="hidden h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white sm:flex"
              >
                <StepBack className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setIsPlaying((p) => !p)}
                title={isPlaying ? 'Pausar (Espaço / K)' : 'Reproduzir (Espaço / L)'}
                aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                className="flex h-8 w-9 items-center justify-center rounded-md bg-cyan-500/90 text-[#071016] hover:bg-cyan-400"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
              </button>
              <button
                onClick={() => stepFrame(1)}
                title="Avançar 1 quadro (.)"
                aria-label="Avançar 1 quadro"
                className="hidden h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white sm:flex"
              >
                <StepForward className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => jumpToPhoto(selectedIndex + 1)}
                title="Próximo clipe (→)"
                aria-label="Próximo clipe"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white"
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <span className="ml-2 font-mono text-xs tabular-nums text-white whitespace-nowrap">
                {formatTimecode(currentTime)}
                <span className="text-[#6F798D]"> / {formatTimecode(totalDuration)}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="hidden items-center gap-0.5 rounded-md bg-[#0B0D12] p-0.5 sm:flex">
                {PREVIEW_SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setPreviewSpeed(sp)}
                    title={`Velocidade da prévia ${sp}x`}
                    className={`rounded px-1.5 py-1 font-mono text-[10px] tabular-nums transition-colors ${
                      previewSpeed === sp ? 'bg-[#22293A] text-white' : 'text-[#8B95A7] hover:text-white'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
              <button
                onClick={() => setLoopPreview((v) => !v)}
                title={loopPreview ? 'Repetição ativada' : 'Repetição desativada'}
                aria-label="Alternar repetição"
                className={`flex h-7 w-7 items-center justify-center rounded-md ${
                  loopPreview
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-[#8B95A7] hover:bg-[#1E2433] hover:text-white'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setPreviewMuted((m) => !m)}
                title={previewMuted ? 'Ativar áudio da prévia (M)' : 'Silenciar prévia (M)'}
                aria-label={previewMuted ? 'Ativar áudio' : 'Silenciar'}
                className={`flex h-7 w-7 items-center justify-center rounded-md ${
                  previewMuted
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white'
                }`}
              >
                {previewMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        )}

        {/* Proportional Multi-Track Pro Timeline */}
        {!expandPreview && (
          <ProTimeline
            photos={photos}
            selectedIndex={selectedIndex}
            settings={settings}
            audioTrack={audioTrack}
            currentTime={currentTime}
            totalDuration={totalDuration}
            onSeek={handleSeek}
            onSelectClip={handleSelectClipFromTimeline}
            onReorderPhotos={onReorderPhotos}
            onRemovePhoto={onRemovePhoto}
            onDuplicatePhoto={onDuplicatePhoto}
            onSplitAtPlayhead={handleSplitClipAtPlayhead}
            onReverseTimeline={onReverseTimeline}
            onClearAll={onClearAll}
            onAddMedia={handleAddMedia}
            onResizePhoto={handleResizePhoto}
            onTrimVideo={handleTrimVideo}
            onUpdateTransition={handleUpdateTransition}
            onApplyTransitionToAll={onApplyTransitionToAll}
            onPreviewTransition={handlePreviewTransition}
          />
        )}
      </main>

      {/* Dedicated Right Ajustes Inspector — always visible on xl+ (1280px+) */}
      {isWideScreen && !expandPreview && (
        <aside className="flex w-[264px] shrink-0 flex-col border-l border-[#1F2431] bg-[#10131A]">
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#1F2431] bg-[#0D1016] px-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
              <span>Ajustes</span>
            </div>
            {photos.length > 0 && (
              <span className="font-mono text-[10px] tabular-nums text-[#8B95A7]">
                Clipe {selectedIndex + 1}/{photos.length}
              </span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto">
            <SidebarPanels tab="foto" {...sharedPanelProps} />
          </div>
        </aside>
      )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          onClick={() => setShortcutsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-[#282F3E] bg-[#12151D] p-5"
          >
            <div className="flex items-center justify-between border-b border-[#1F2431] pb-3">
              <h2 id="shortcuts-title" className="text-sm font-semibold text-white">
                Atalhos de edição
              </h2>
              <button
                onClick={() => setShortcutsOpen(false)}
                aria-label="Fechar atalhos"
                className="rounded-md p-1 text-[#8B95A7] hover:bg-[#1E2433] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 divide-y divide-[#1C212D]">
              {SHORTCUT_ITEMS.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-4 py-2 text-xs">
                  <span className="text-[#C6CEDB]">{label}</span>
                  <kbd className="rounded border border-[#2B3345] bg-[#0B0D12] px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 whitespace-nowrap">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
