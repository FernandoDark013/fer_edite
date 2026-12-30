import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  FolderOpen,
  ImagePlus,
  Layers,
  Music,
  Palette,
  Pause,
  Play,
  Redo2,
  Save,
  Scissors,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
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
  getPhotoHoldTime,
  getPhotoStartTime,
  getSlideState,
  getTotalDuration,
} from '../lib/timeline';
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
  onSplitClipAtTime: (timeSec: number) => void;
  onDuplicatePhoto: (index: number) => void;
  onRemovePhoto: (index: number) => void;
  onReorderPhotos: (from: number, to: number) => void;
  onClearAll: () => void;
  onUploadBgImage: (file: File) => void;
  onUploadWatermark: (file: File) => void;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onSyncPhotosToAudio: () => void;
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

const SIDEBAR_TABS: { id: SidebarTab; label: string; Icon: typeof Palette }[] = [
  { id: 'estilo', label: 'Estilo', Icon: Palette },
  { id: 'foto', label: 'Clipe', Icon: Film },
  { id: 'texto', label: 'Texto', Icon: Type },
  { id: 'efeitos', label: 'Efeitos', Icon: Layers },
  { id: 'audio', label: 'Áudio', Icon: Music },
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
  onSplitClipAtTime,
  onDuplicatePhoto,
  onRemovePhoto,
  onReorderPhotos,
  onClearAll,
  onUploadBgImage,
  onUploadWatermark,
  onUploadAudio,
  onRemoveAudio,
  onSyncPhotosToAudio,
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [dragFromIndex, setDragFromIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [draggingOverlayId, setDraggingOverlayId] = useState<string | null>(null);

  const totalDuration = getTotalDuration(photos, settings);
  const dims = getCanvasDimensions(settings.aspectRatio, '720p');
  const scaleFactor = dims.width > PREVIEW_MAX_WIDTH ? PREVIEW_MAX_WIDTH / dims.width : 1;
  const previewW = Math.round(dims.width * scaleFactor);
  const previewH = Math.round(dims.height * scaleFactor);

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
      gain.gain.value = Math.max(0, Math.min(1, settings.audio.volume / 100));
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
    [audioTrack, settings.audio, stopPreviewAudio]
  );

  // Live gain adjustment while playing
  useEffect(() => {
    if (audioGainRef.current) {
      audioGainRef.current.gain.value = settings.audio.muted
        ? 0
        : Math.max(0, Math.min(1, settings.audio.volume / 100));
    }
  }, [settings.audio.volume, settings.audio.muted]);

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
      renderFrameAtTime(ctx, previewW, previewH, t, photos, settings, renderAssets);
    },
    [previewW, previewH, photos, settings, renderAssets]
  );

  useEffect(() => {
    drawAt(currentTime);
  }, [drawAt, currentTime]);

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
      const speed = Math.max(0.25, Math.min(4, clip.playbackSpeed ?? 1));
      if (Math.abs(vid.playbackRate - speed) > 0.01) vid.playbackRate = speed;

      const wantAudio = (clip.keepOriginalAudio ?? true) && !clip.clipMuted;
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
  }, [photos, currentTime, isPlaying, settings, drawAt]);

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
        const next = prev + dt;
        if (next >= totalDuration) {
          startPreviewAudioAt(0);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, photos.length, totalDuration, startPreviewAudioAt]);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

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
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToPhoto(selectedIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToPhoto(selectedIndex + 1);
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsPlaying(false);
        onSplitClipAtTime(currentTime);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photos.length, selectedIndex, jumpToPhoto, onUndo, onRedo, onSplitClipAtTime, currentTime]);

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
  const videoCount = photos.filter((p) => p.mediaType === 'video').length;
  const imageCount = photos.length - videoCount;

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
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Tabbed Control Sidebar */}
      <aside
        className={`fixed top-14 bottom-0 left-0 z-30 flex w-[308px] shrink-0 flex-col border-r border-[#1F2431] bg-[#10131A] transition-transform duration-200 lg:static lg:top-auto lg:z-auto lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#1F2431] px-4 py-2.5 lg:hidden">
          <span className="text-xs font-semibold text-[#C6CEDB]">Painel do editor</span>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar painel"
            className="rounded-md p-1 text-[#8B95A7] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5 Clean Icon Tabs */}
        <div className="grid shrink-0 grid-cols-5 border-b border-[#1F2431] bg-[#0D1016]">
          {SIDEBAR_TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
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
          <SidebarPanels
            tab={tab}
            settings={settings}
            onSettingsChange={onSettingsChange}
            selectedPhoto={selectedPhoto}
            selectedIndex={selectedIndex}
            photoCount={photos.length}
            onUpdatePhotoCaption={onUpdatePhotoCaption}
            onUpdatePhotoDuration={onUpdatePhotoDuration}
            onUpdatePhotoAdjustments={onUpdatePhotoAdjustments}
            onUpdateClipProps={onUpdateClipProps}
            onSplitClipAtPlayhead={() => {
              setIsPlaying(false);
              onSplitClipAtTime(currentTime);
            }}
            onDuplicatePhoto={onDuplicatePhoto}
            onUploadBgImage={onUploadBgImage}
            onUploadWatermark={onUploadWatermark}
            audioTrack={audioTrack}
            onUploadAudio={onUploadAudio}
            onRemoveAudio={onRemoveAudio}
            onSyncPhotosToAudio={onSyncPhotosToAudio}
            selectedOverlayId={selectedOverlayId}
            onSelectOverlayId={setSelectedOverlayId}
          />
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
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#1F2431] bg-[#10131A] px-3 sm:px-4">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#282F3E] bg-[#171B26] px-2.5 py-1.5 text-xs font-medium text-[#D8DEE9] lg:hidden"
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
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1A202E] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#252D40] disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mídia</span>
            </button>
            <span className="rounded-md bg-[#0B0D12] px-2 py-1 font-mono text-xs tabular-nums text-[#C6CEDB]">
              {currentTime.toFixed(1)}/{totalDuration.toFixed(1)}s
            </span>
          </div>
        </div>

        {/* Canvas Stage */}
        <div
          className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 transition-colors ${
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
            <canvas
              ref={canvasRef}
              width={previewW}
              height={previewH}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              className={`block max-h-full max-w-full rounded-lg border border-[#222838] bg-black shadow-2xl ${
                settings.overlays.length > 0 ? 'cursor-move touch-none' : ''
              }`}
            />
          )}

          {isDraggingFiles && (
            <div className="pointer-events-none absolute inset-4 flex items-center justify-center rounded-xl border-2 border-dashed border-cyan-400 bg-[#0B0D12]/80 text-sm font-medium text-cyan-300">
              Solte as fotos ou vídeos para adicionar à timeline
            </div>
          )}
        </div>

        {/* Transport + Scrubber */}
        {photos.length > 0 && (
          <div className="shrink-0 space-y-1.5 border-t border-[#1F2431] bg-[#10131A] px-4 py-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => jumpToPhoto(selectedIndex - 1)}
                  title="Foto anterior (←)"
                  aria-label="Foto anterior"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setIsPlaying((p) => !p)}
                  title={isPlaying ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)'}
                  aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-[#22293A] text-white hover:bg-[#2C354C]"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
                </button>
                <button
                  onClick={() => jumpToPhoto(selectedIndex + 1)}
                  title="Próxima foto (→)"
                  aria-label="Próxima foto"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[#C6CEDB] hover:bg-[#1E2433] hover:text-white"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <input
                type="range"
                className="studio-slider flex-1"
                min={0}
                max={Math.max(0.1, totalDuration)}
                step={0.05}
                value={Math.min(currentTime, totalDuration)}
                aria-label="Linha do tempo"
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentTime(parseFloat(e.target.value));
                }}
              />
            </div>

            {/* Waveform visualization when audio is loaded */}
            {audioTrack && (
              <div className="flex h-6 items-end gap-[2px] overflow-hidden rounded bg-[#0B0D12] px-1 py-0.5">
                {audioTrack.waveform.slice(0, 120).map((val, idx) => {
                  const pct = totalDuration > 0 ? currentTime / totalDuration : 0;
                  const played = idx / 120 <= pct;
                  return (
                    <span
                      key={idx}
                      className={`flex-1 rounded-[1px] ${played ? 'bg-cyan-400' : 'bg-[#283146]'}`}
                      style={{ height: `${Math.max(12, Math.round(val * 100))}%` }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Timeline strip */}
        <div className="shrink-0 border-t border-[#1F2431] bg-[#10131A]">
          <div className="flex items-center justify-between gap-2 border-b border-[#1A1F2B] px-4 py-1.5">
            <div className="flex items-center gap-2 text-xs text-[#9DA7B8]">
              <span className="font-medium text-[#D8DEE9]">Timeline</span>
              <span aria-hidden="true" className="text-[#475063]">·</span>
              <span className="font-mono tabular-nums text-[#8B95A7]">
                {photos.length === 0
                  ? '0 clipes'
                  : videoCount > 0
                    ? `${videoCount} vídeo${videoCount === 1 ? '' : 's'} · ${imageCount} foto${imageCount === 1 ? '' : 's'}`
                    : `${imageCount} foto${imageCount === 1 ? '' : 's'}`}
              </span>
              {photos.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#475063]">·</span>
                  <span className="font-mono tabular-nums text-[#8B95A7]">
                    {totalDuration.toFixed(1)}s
                  </span>
                </>
              )}
            </div>

            {photos.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setIsPlaying(false);
                    onSplitClipAtTime(currentTime);
                  }}
                  title="Dividir clipe no cursor (S)"
                  aria-label="Dividir clipe no cursor"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#262D3C] bg-[#171B26] px-2 text-[11px] font-medium text-[#C6CEDB] hover:border-cyan-400/60 hover:bg-[#22293A] hover:text-white"
                >
                  <Scissors className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dividir</span>
                </button>
                <button
                  onClick={() => onDuplicatePhoto(selectedIndex)}
                  title="Duplicar clipe selecionado"
                  aria-label="Duplicar clipe"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#262D3C] bg-[#171B26] text-[#C6CEDB] hover:bg-[#22293A]"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onReorderPhotos(selectedIndex, selectedIndex - 1)}
                  disabled={selectedIndex <= 0}
                  title="Mover clipe para a esquerda"
                  aria-label="Mover clipe para a esquerda"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#262D3C] bg-[#171B26] text-[#C6CEDB] hover:bg-[#22293A] disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onReorderPhotos(selectedIndex, selectedIndex + 1)}
                  disabled={selectedIndex >= photos.length - 1}
                  title="Mover clipe para a direita"
                  aria-label="Mover clipe para a direita"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#262D3C] bg-[#171B26] text-[#C6CEDB] hover:bg-[#22293A] disabled:opacity-35"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={onClearAll}
                  className="ml-1 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[#8B95A7] hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Limpar</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex min-h-[84px] items-center gap-2 overflow-x-auto px-4 py-2">
            {photos.map((photo, i) => {
              const isSelected = i === selectedIndex;
              const isDropTarget = dragOverIndex === i && dragFromIndex !== i;
              const isVideo = photo.mediaType === 'video';
              const clipDur = getPhotoHoldTime(photo, settings);
              return (
                <div
                  key={photo.id}
                  draggable
                  onDragStart={(e) => {
                    setDragFromIndex(i);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(i));
                  }}
                  onDragEnd={() => {
                    setDragFromIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIndex(i);
                  }}
                  onDragLeave={() => setDragOverIndex(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = dragFromIndex ?? parseInt(e.dataTransfer.getData('text/plain'), 10);
                    setDragFromIndex(null);
                    setDragOverIndex(null);
                    if (!Number.isNaN(from) && from !== i) onReorderPhotos(from, i);
                  }}
                  onClick={() => {
                    jumpToPhoto(i);
                    if (tab !== 'foto' && window.innerWidth >= 1024) setTab('foto');
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      jumpToPhoto(i);
                    }
                  }}
                  title={`${photo.name}${photo.caption ? ` — ${photo.caption}` : ''}`}
                  className={`group relative h-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 bg-[#161A24] transition-transform duration-150 ${
                    isVideo ? 'w-24' : 'w-16'
                  } ${
                    isSelected
                      ? 'border-cyan-400'
                      : isDropTarget
                        ? 'scale-105 border-cyan-300'
                        : 'border-[#262D3C] hover:border-[#495570]'
                  } ${dragFromIndex === i ? 'opacity-40' : ''}`}
                >
                  <img
                    src={photo.thumbUrl}
                    alt={photo.name}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  {isVideo && (
                    <span className="pointer-events-none absolute top-1 left-1 flex h-4 w-4 items-center justify-center rounded bg-black/75 text-cyan-300">
                      <Film className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1.5 pt-2 pb-0.5 font-mono text-[10px] tabular-nums text-white">
                    <span>{i + 1}</span>
                    <span>
                      {isVideo
                        ? `${clipDur.toFixed(1)}s`
                        : photo.durationOverride
                          ? `${photo.durationOverride}s`
                          : photo.adjustments.filter !== 'none'
                            ? 'FX'
                            : ''}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemovePhoto(i);
                    }}
                    aria-label={`Remover clipe ${i + 1}`}
                    className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white opacity-90 hover:bg-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}

            <button
              onClick={() => fileInputRef.current?.click()}
              aria-label="Adicionar fotos ou vídeos"
              title="Adicionar fotos ou vídeos"
              className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] text-[#8B95A7] hover:border-cyan-400/70 hover:text-cyan-300"
            >
              <ImagePlus className="h-4 w-4" />
              <span className="text-[10px] font-medium">Mais</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
