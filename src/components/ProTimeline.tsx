import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  ImagePlus,
  Minus,
  Music,
  Play,
  Plus,
  Scissors,
  Shuffle,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { LoadedAudioTrack, PhotoItem, ProjectSettings, TransitionType } from '../types/editor';
import { detectAudioBeatTimestamps } from '../lib/audio';
import { TRANSITION_TYPE_OPTIONS } from '../lib/palettes';
import { buildTimelineSegments } from '../lib/timeline';

interface ProTimelineProps {
  photos: PhotoItem[];
  selectedIndex: number;
  settings: ProjectSettings;
  audioTrack: LoadedAudioTrack | null;
  currentTime: number;
  totalDuration: number;
  onSeek: (timeSec: number) => void;
  onSelectClip: (index: number) => void;
  onReorderPhotos: (from: number, to: number) => void;
  onRemovePhoto: (index: number) => void;
  onDuplicatePhoto: (index: number) => void;
  onSplitAtPlayhead: () => void;
  onReverseTimeline: () => void;
  onClearAll: () => void;
  onAddMedia: () => void;
  onResizePhoto: (index: number, durationOverride: number) => void;
  onTrimVideo: (index: number, trimStart: number, trimEnd: number) => void;
  onUpdateTransition: (
    targetClipIndex: number,
    transitionIn: TransitionType,
    transitionDuration?: number
  ) => void;
  onApplyTransitionToAll: (sourceClipIndex: number) => void;
  onPreviewTransition: (timeSec: number) => void;
}

const MIN_PX_PER_SEC = 34;
const MAX_PX_PER_SEC = 180;
const LABEL_COL_W = 86;

function formatRulerTick(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface TrimDragState {
  index: number;
  edge: 'left' | 'right';
  startClientX: number;
  isVideo: boolean;
  origStart: number;
  origEnd: number;
  origDuration: number;
  sourceDuration: number;
  speed: number;
}

export const ProTimeline = React.memo(function ProTimeline({
  photos,
  selectedIndex,
  settings,
  audioTrack,
  currentTime,
  totalDuration,
  onSeek,
  onSelectClip,
  onReorderPhotos,
  onRemovePhoto,
  onDuplicatePhoto,
  onSplitAtPlayhead,
  onReverseTimeline,
  onClearAll,
  onAddMedia,
  onResizePhoto,
  onTrimVideo,
  onUpdateTransition,
  onApplyTransitionToAll,
  onPreviewTransition,
}: ProTimelineProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pxPerSec, setPxPerSec] = useState(68);
  const [dragFromIndex, setDragFromIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [trimDrag, setTrimDrag] = useState<TrimDragState | null>(null);
  const [transitionModalIndex, setTransitionModalIndex] = useState<number | null>(null);

  const { segments } = useMemo(() => buildTimelineSegments(photos, settings), [photos, settings]);

  const activeModalTarget =
    transitionModalIndex !== null && transitionModalIndex > 0 && transitionModalIndex < photos.length
      ? transitionModalIndex
      : null;
  const activeFromPhoto = activeModalTarget !== null ? photos[activeModalTarget - 1] : undefined;
  const activeToPhoto = activeModalTarget !== null ? photos[activeModalTarget] : undefined;
  const activeFromSeg = activeModalTarget !== null ? segments[activeModalTarget - 1] : undefined;
  const activeTr: TransitionType = activeToPhoto?.adjustments.transitionIn ?? 'auto';
  const activeTrDur = activeToPhoto?.adjustments.transitionDuration ?? settings.transitionTime;
  const groupedTransitions = useMemo(() => {
    const groups: { category: string; items: typeof TRANSITION_TYPE_OPTIONS }[] = [];
    for (const item of TRANSITION_TYPE_OPTIONS) {
      let g = groups.find((x) => x.category === item.category);
      if (!g) {
        g = { category: item.category, items: [] };
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }, []);

  const { videoCount, imageCount, hasCaptions } = useMemo(() => {
    let videos = 0;
    let captions = false;
    for (const p of photos) {
      if (p.mediaType === 'video') videos++;
      if (!captions && p.caption.trim().length > 0) captions = true;
    }
    return {
      videoCount: videos,
      imageCount: photos.length - videos,
      hasCaptions: captions,
    };
  }, [photos]);

  const effectiveTotal = Math.max(totalDuration, 1);
  const trackWidthPx = Math.max(640, Math.ceil(effectiveTotal * pxPerSec) + 96);
  const playheadLeftPx = Math.max(0, Math.min(currentTime, effectiveTotal)) * pxPerSec;

  const beatMarkers = useMemo(() => {
    if (!audioTrack || !settings.audio.enabled) return [];
    const trimStart = Math.max(0, Math.min(settings.audio.trimStart, audioTrack.duration - 0.1));
    const trimEnd =
      settings.audio.trimEnd > trimStart
        ? Math.min(settings.audio.trimEnd, audioTrack.duration)
        : audioTrack.duration;
    return detectAudioBeatTimestamps(audioTrack, trimStart, trimEnd, 0.55).filter(
      (t) => t > 0 && t < effectiveTotal
    );
  }, [audioTrack, settings.audio.enabled, settings.audio.trimStart, settings.audio.trimEnd, effectiveTotal]);

  const tickStep = useMemo(() => {
    if (pxPerSec >= 120) return 1;
    if (pxPerSec >= 75) return 2;
    if (pxPerSec >= 45) return 5;
    return 10;
  }, [pxPerSec]);

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let s = 0; s <= Math.ceil(effectiveTotal) + tickStep; s += tickStep) {
      arr.push(s);
    }
    return arr;
  }, [effectiveTotal, tickStep]);

  const seekFromClientX = useCallback(
    (clientX: number, trackEl: HTMLElement) => {
      const rect = trackEl.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left);
      const t = Math.max(0, Math.min(effectiveTotal, x / pxPerSec));
      onSeek(t);
    },
    [effectiveTotal, pxPerSec, onSeek]
  );

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsScrubbing(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX, e.currentTarget);
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    seekFromClientX(e.clientX, e.currentTarget);
  };

  const handleRulerPointerUp = () => {
    setIsScrubbing(false);
  };

  const startTrimDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    index: number,
    edge: 'left' | 'right',
    holdDuration: number
  ) => {
    const clip = photos[index];
    if (!clip) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectClip(index);
    const isVideo = clip.mediaType === 'video';
    const srcDur = Math.max(0.4, clip.sourceDuration ?? 0.4);
    const tStart = Math.max(0, Math.min(clip.trimStart ?? 0, srcDur - 0.3));
    const tEnd = Math.max(tStart + 0.3, Math.min(clip.trimEnd ?? srcDur, srcDur));
    setTrimDrag({
      index,
      edge,
      startClientX: e.clientX,
      isVideo,
      origStart: tStart,
      origEnd: tEnd,
      origDuration: holdDuration,
      sourceDuration: srcDur,
      speed: Math.max(0.25, clip.playbackSpeed ?? 1),
    });
  };

  useEffect(() => {
    if (!trimDrag) return;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - trimDrag.startClientX;
      const dt = dx / pxPerSec;

      if (trimDrag.isVideo) {
        const srcDelta = dt * trimDrag.speed;
        if (trimDrag.edge === 'left') {
          const nextStart = Math.max(0, Math.min(trimDrag.origEnd - 0.3, trimDrag.origStart + srcDelta));
          onTrimVideo(trimDrag.index, Math.round(nextStart * 10) / 10, trimDrag.origEnd);
        } else {
          const nextEnd = Math.max(
            trimDrag.origStart + 0.3,
            Math.min(trimDrag.sourceDuration, trimDrag.origEnd + srcDelta)
          );
          onTrimVideo(trimDrag.index, trimDrag.origStart, Math.round(nextEnd * 10) / 10);
        }
      } else if (trimDrag.edge === 'right') {
        const nextDur = Math.max(0.4, Math.min(15, trimDrag.origDuration + dt));
        onResizePhoto(trimDrag.index, Math.round(nextDur * 10) / 10);
      }
    };
    const onUp = () => setTrimDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [trimDrag, pxPerSec, onTrimVideo, onResizePhoto]);

  const handleFitZoom = () => {
    const el = scrollRef.current;
    if (!el || effectiveTotal <= 0) return;
    const avail = Math.max(260, el.clientWidth - 48);
    const fit = Math.max(MIN_PX_PER_SEC, Math.min(MAX_PX_PER_SEC, Math.floor(avail / effectiveTotal)));
    setPxPerSec(fit);
  };

  const audioBars = useMemo(() => {
    if (!audioTrack || audioTrack.waveform.length === 0) return [];
    const targetCount = Math.max(48, Math.min(360, Math.floor((effectiveTotal * pxPerSec) / 6)));
    const src = audioTrack.waveform;
    return Array.from({ length: targetCount }, (_, i) => {
      const idx = Math.floor((i / targetCount) * src.length);
      return src[idx] ?? 0;
    });
  }, [audioTrack, effectiveTotal, pxPerSec]);

  return (
    <div className="shrink-0 border-t border-[#1F2431] bg-[#10131A]">
      {/* Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A1F2B] px-3 py-1 sm:px-4">
        <div className="flex items-center gap-2 text-xs text-[#9DA7B8]">
          <span className="font-medium text-[#D8DEE9]">Timeline</span>
          <span aria-hidden="true" className="text-[#475063]">·</span>
          <span className="font-mono tabular-nums text-[#8B95A7] whitespace-nowrap">
            {photos.length === 0
              ? '0 clipes'
              : videoCount > 0
                ? `${videoCount}V · ${imageCount}F`
                : `${imageCount} foto${imageCount === 1 ? '' : 's'}`}
          </span>
          {photos.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#475063]">·</span>
              <span className="font-mono tabular-nums text-[#8B95A7] whitespace-nowrap">
                {totalDuration.toFixed(1)}s
              </span>
            </>
          )}
        </div>

        {photos.length > 0 && (
          <div className="flex items-center gap-1">
            {photos.length >= 2 && (
              <button
                onClick={() => setTransitionModalIndex(selectedIndex > 0 ? selectedIndex : 1)}
                title="Escolher transição entre fotos"
                className="inline-flex h-7 items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 text-[11px] font-medium text-cyan-200 whitespace-nowrap hover:border-cyan-400 hover:bg-cyan-500/20"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Transições</span>
              </button>
            )}
            <button
              onClick={onSplitAtPlayhead}
              title="Dividir clipe no cursor (S)"
              aria-label="Dividir clipe no cursor"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-[#262D3C] bg-[#171B26] px-2 text-[11px] font-medium text-[#C6CEDB] whitespace-nowrap hover:border-cyan-400/60 hover:bg-[#22293A] hover:text-white"
            >
              <Scissors className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dividir</span>
            </button>
            <button
              onClick={() => onDuplicatePhoto(selectedIndex)}
              title="Duplicar clipe selecionado"
              aria-label="Duplicar clipe"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#262D3C] bg-[#171B26] text-[#C6CEDB] hover:bg-[#22293A] hover:text-white"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onReverseTimeline}
              disabled={photos.length < 2}
              title="Inverter ordem dos clipes"
              aria-label="Inverter timeline"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#262D3C] bg-[#171B26] text-[#C6CEDB] hover:bg-[#22293A] hover:text-white disabled:opacity-35"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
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

            <span className="mx-1 hidden h-4 w-px bg-[#242A38] sm:block" aria-hidden="true" />

            {/* Zoom controls */}
            <div className="hidden items-center gap-0.5 rounded-md border border-[#262D3C] bg-[#0B0D12] p-0.5 sm:flex">
              <button
                onClick={() => setPxPerSec((z) => Math.max(MIN_PX_PER_SEC, z - 16))}
                title="Reduzir zoom da timeline"
                aria-label="Reduzir zoom"
                className="flex h-5 w-5 items-center justify-center rounded text-[#9DA7B8] hover:bg-[#1E2433] hover:text-white"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                onClick={handleFitZoom}
                title="Ajustar timeline à largura"
                className="px-1.5 font-mono text-[10px] tabular-nums text-[#9DA7B8] hover:text-white whitespace-nowrap"
              >
                Ajustar
              </button>
              <button
                onClick={() => setPxPerSec((z) => Math.min(MAX_PX_PER_SEC, z + 16))}
                title="Aumentar zoom da timeline"
                aria-label="Aumentar zoom"
                className="flex h-5 w-5 items-center justify-center rounded text-[#9DA7B8] hover:bg-[#1E2433] hover:text-white"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            <button
              onClick={onClearAll}
              title="Limpar todos os clipes"
              className="ml-0.5 inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-[#8B95A7] hover:bg-rose-500/15 hover:text-rose-300 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Limpar</span>
            </button>
          </div>
        )}
      </div>

      {/* Multi-track grid */}
      <div className="flex max-h-[144px] overflow-hidden">
        {/* Sticky track labels */}
        <div
          className="hidden shrink-0 flex-col border-r border-[#1F2431] bg-[#0D1016] text-[10px] font-medium text-[#7F899D] sm:flex"
          style={{ width: LABEL_COL_W }}
        >
          <div className="h-5 border-b border-[#1A1F2B]" />
          <div className="flex h-[50px] items-center gap-1.5 border-b border-[#1A1F2B] px-2.5 text-[#C6CEDB]">
            <Film className="h-3 w-3 shrink-0 text-cyan-400" />
            <span className="truncate">Mídia</span>
          </div>
          {hasCaptions && (
            <div className="flex h-6 items-center gap-1.5 border-b border-[#1A1F2B] px-2.5">
              <Type className="h-3 w-3 shrink-0 text-amber-300" />
              <span className="truncate">Legendas</span>
            </div>
          )}
          {audioTrack && (
            <div className="flex h-7 items-center gap-1.5 px-2.5">
              <Music className="h-3 w-3 shrink-0 text-emerald-400" />
              <span className="truncate">Áudio</span>
            </div>
          )}
        </div>

        {/* Scrollable timeline tracks (Ctrl+Scroll zooms timeline) */}
        <div
          ref={scrollRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 16 : -16;
              setPxPerSec((z) => Math.max(MIN_PX_PER_SEC, Math.min(MAX_PX_PER_SEC, z + delta)));
            }
          }}
          className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden bg-[#0B0D12]"
        >
          <div className="relative" style={{ width: trackWidthPx }}>
            {/* Time Ruler (scrubbable) */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              onPointerCancel={handleRulerPointerUp}
              title="Clique ou arraste para posicionar o cursor"
              className="relative h-5 cursor-ew-resize select-none border-b border-[#1F2431] bg-[#0E1118]"
            >
              {ticks.map((sec) => {
                const left = sec * pxPerSec;
                return (
                  <div
                    key={sec}
                    className="pointer-events-none absolute top-0 bottom-0 flex flex-col justify-between"
                    style={{ left }}
                  >
                    <span className="pl-1 font-mono text-[9px] tabular-nums text-[#7C8698]">
                      {formatRulerTick(sec)}
                    </span>
                    <span className="h-1.5 w-px bg-[#2D3548]" />
                  </div>
                );
              })}
            </div>

            {/* Track 1: Media clips (proportional width + drag reorder + trim/resize handles) */}
            <div className="relative h-[50px] border-b border-[#1A1F2B]">
              {photos.length === 0 ? (
                <div className="flex h-full items-center px-4 text-xs text-[#6B7589]">
                  Arraste fotos ou vídeos para iniciar a edição
                </div>
              ) : (
                <>
                  {segments.map((seg) => {
                    const i = seg.photoIndex;
                    const photo = photos[i];
                    if (!photo) return null;
                    const isSelected = i === selectedIndex;
                    const isDropTarget = dragOverIndex === i && dragFromIndex !== i;
                    const isVideo = photo.mediaType === 'video';
                    const clipLeft = seg.holdStart * pxPerSec;
                    const clipWidth = Math.max(46, seg.holdDuration * pxPerSec - 2);
                    const speed = photo.playbackSpeed ?? 1;
                    const hasTrim =
                      isVideo &&
                      ((photo.trimStart ?? 0) > 0.05 ||
                        (photo.trimEnd ?? photo.sourceDuration ?? 0) < (photo.sourceDuration ?? 0) - 0.05);

                    return (
                      <div
                        key={photo.id}
                        draggable={!trimDrag}
                        onDragStart={(e) => {
                          if (trimDrag) return;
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
                          const from =
                            dragFromIndex ?? parseInt(e.dataTransfer.getData('text/plain'), 10);
                          setDragFromIndex(null);
                          setDragOverIndex(null);
                          if (!Number.isNaN(from) && from !== i) onReorderPhotos(from, i);
                        }}
                        onClick={() => onSelectClip(i)}
                        style={{ left: clipLeft, width: clipWidth }}
                        title={`${photo.name} · ${seg.holdDuration.toFixed(1)}s${photo.caption ? ` — ${photo.caption}` : ''}`}
                        className={`group absolute top-1.5 bottom-1.5 cursor-pointer overflow-hidden rounded-md border-2 bg-[#161A24] select-none transition-colors ${
                          isSelected
                            ? 'z-10 border-cyan-400'
                            : isDropTarget
                              ? 'z-10 border-cyan-300'
                              : 'border-[#273044] hover:border-[#495570]'
                        } ${dragFromIndex === i ? 'opacity-40' : ''}`}
                      >
                        <img
                          src={photo.thumbUrl}
                          alt={photo.name}
                          draggable={false}
                          className="pointer-events-none h-full w-full object-cover opacity-85"
                        />

                        {/* Left trim handle (videos only) */}
                        {isVideo && (
                          <div
                            onPointerDown={(e) => startTrimDrag(e, i, 'left', seg.holdDuration)}
                            title="Arraste para cortar o início do vídeo"
                            className="absolute top-0 bottom-0 left-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center bg-black/45 opacity-70 hover:bg-cyan-400/90 hover:opacity-100"
                          >
                            <span className="h-5 w-0.5 rounded-full bg-white/85" />
                          </div>
                        )}

                        {/* Right trim / resize handle (videos & photos) */}
                        <div
                          onPointerDown={(e) => startTrimDrag(e, i, 'right', seg.holdDuration)}
                          title={
                            isVideo
                              ? 'Arraste para cortar o final do vídeo'
                              : 'Arraste para ajustar a duração da foto'
                          }
                          className="absolute top-0 right-0 bottom-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center bg-black/45 opacity-70 hover:bg-cyan-400/90 hover:opacity-100"
                        >
                          <span className="h-5 w-0.5 rounded-full bg-white/85" />
                        </div>

                        {/* Top badges */}
                        <div className="pointer-events-none absolute top-1 left-2 right-6 flex items-center gap-1 overflow-hidden">
                          {isVideo && (
                            <span className="inline-flex h-4 items-center gap-0.5 rounded bg-black/75 px-1 font-mono text-[9px] text-cyan-300">
                              <Film className="h-2.5 w-2.5" />
                              {speed !== 1 ? `${speed}x` : hasTrim ? 'TRIM' : ''}
                            </span>
                          )}
                          {!isVideo && photo.adjustments.filter !== 'none' && (
                            <span className="rounded bg-black/70 px-1 font-mono text-[9px] text-amber-300">
                              FX
                            </span>
                          )}
                        </div>

                        {/* Bottom info strip */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2.5 pt-2 pb-0.5 font-mono text-[10px] tabular-nums text-white">
                          <span>{i + 1}</span>
                          <span>{seg.holdDuration.toFixed(1)}s</span>
                        </div>

                        {/* Remove button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemovePhoto(i);
                          }}
                          aria-label={`Remover clipe ${i + 1}`}
                          className="absolute top-0.5 right-2.5 z-30 flex h-4 w-4 items-center justify-center rounded-full bg-black/85 text-white opacity-0 hover:bg-rose-600 group-hover:opacity-100"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    );
                  })}

                  {/* Clickable transition markers between every pair of adjacent clips */}
                  {segments.slice(0, -1).map((seg) => {
                    const nextIdx = seg.photoIndex + 1;
                    const nextPhoto = photos[nextIdx];
                    if (!nextPhoto) return null;
                    const trId = nextPhoto.adjustments.transitionIn ?? 'auto';
                    const trDur = nextPhoto.adjustments.transitionDuration ?? settings.transitionTime;
                    const trLabel =
                      TRANSITION_TYPE_OPTIONS.find((o) => o.id === trId)?.label ?? 'Transição';
                    const isCustom = trId !== 'auto';
                    const transCenterX = ((seg.holdEnd + seg.transEnd) / 2) * pxPerSec;
                    return (
                      <button
                        key={`tr-${nextPhoto.id}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTransitionModalIndex(nextIdx);
                        }}
                        style={{ left: transCenterX }}
                        title={`${seg.photoIndex + 1} → ${nextIdx + 1}: ${trLabel} (${trDur.toFixed(1)}s) — clique para trocar`}
                        aria-label={`Transição entre clipe ${seg.photoIndex + 1} e ${nextIdx + 1}`}
                        className={`absolute top-1/2 z-30 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border transition-transform hover:scale-110 ${
                          isCustom
                            ? 'border-cyan-300 bg-[#0d2733] text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.38)]'
                            : 'border-[#3a455d] bg-[#141925] text-[#9da7b8] hover:border-cyan-400 hover:text-cyan-200'
                        }`}
                      >
                        <Shuffle className="h-3 w-3" />
                      </button>
                    );
                  })}

                  {/* Quick Add button at end of track */}
                  <button
                    onClick={onAddMedia}
                    title="Adicionar fotos ou vídeos"
                    style={{ left: Math.max(0, totalDuration * pxPerSec) + 8 }}
                    className="absolute top-1.5 bottom-1.5 flex w-14 flex-col items-center justify-center gap-0.5 rounded-md border border-dashed border-[#2C3446] bg-[#141822] text-[#8B95A7] hover:border-cyan-400/70 hover:text-cyan-300"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span className="text-[9px] font-medium">Mais</span>
                  </button>
                </>
              )}
            </div>

            {/* Track 2: Caption markers */}
            {hasCaptions && (
              <div className="relative h-6 border-b border-[#1A1F2B] bg-[#0C0F16]">
                {segments.map((seg) => {
                  const photo = photos[seg.photoIndex];
                  const text = photo?.caption.trim();
                  if (!text) return null;
                  const left = seg.holdStart * pxPerSec;
                  const width = Math.max(28, seg.holdDuration * pxPerSec - 2);
                  return (
                    <button
                      key={`cap-${photo.id}`}
                      onClick={() => onSelectClip(seg.photoIndex)}
                      style={{ left, width }}
                      title={text}
                      className={`absolute top-1 bottom-1 flex items-center overflow-hidden rounded px-1.5 text-left text-[10px] ${
                        seg.photoIndex === selectedIndex
                          ? 'bg-amber-400/30 text-amber-100 ring-1 ring-amber-400/60'
                          : 'bg-amber-500/15 text-amber-200/80 hover:bg-amber-500/25'
                      }`}
                    >
                      <span className="truncate">{text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Track 3: Audio waveform */}
            {audioTrack && (
              <div
                onPointerDown={handleRulerPointerDown}
                onPointerMove={handleRulerPointerMove}
                onPointerUp={handleRulerPointerUp}
                onPointerCancel={handleRulerPointerUp}
                className="relative flex h-7 cursor-ew-resize items-end gap-[2px] overflow-hidden bg-[#0A0D13] px-0.5 py-0.5"
                style={{ width: Math.max(120, effectiveTotal * pxPerSec) }}
              >
                {audioBars.map((val, idx) => {
                  const frac = audioBars.length > 0 ? idx / audioBars.length : 0;
                  const played = frac <= (effectiveTotal > 0 ? currentTime / effectiveTotal : 0);
                  return (
                    <span
                      key={idx}
                      className={`flex-1 rounded-[1px] ${played ? 'bg-emerald-400' : 'bg-[#263244]'}`}
                      style={{ height: `${Math.max(12, Math.round(val * 100))}%` }}
                    />
                  );
                })}
                {/* Visible rhythmic beat markers */}
                {beatMarkers.map((bt, idx) => (
                  <span
                    key={`beat-${idx}`}
                    aria-hidden="true"
                    title={`Batida em ${bt.toFixed(1)}s`}
                    style={{ left: bt * pxPerSec }}
                    className="pointer-events-none absolute top-0 bottom-0 w-px bg-amber-400/75"
                  />
                ))}
              </div>
            )}

            {/* Vertical cyan Playhead spanning Ruler + All Tracks */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-40 w-[2px] bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.65)]"
              style={{ left: playheadLeftPx }}
            >
              <div className="h-2.5 w-2.5 -translate-x-[4px] rotate-45 rounded-[1px] bg-cyan-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Transition Picker Modal */}
      {activeModalTarget !== null && activeFromPhoto && activeToPhoto && (
        <div
          onClick={() => setTransitionModalIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transition-picker-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#282F3E] bg-[#12151D] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1F2431] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={activeFromPhoto.thumbUrl}
                  alt=""
                  className="h-7 w-7 rounded border border-[#2C3446] object-cover"
                />
                <Shuffle className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <img
                  src={activeToPhoto.thumbUrl}
                  alt=""
                  className="h-7 w-7 rounded border border-cyan-400/70 object-cover"
                />
                <div className="min-w-0">
                  <h2 id="transition-picker-title" className="truncate text-xs font-semibold text-white">
                    Transição: Foto {activeModalTarget} → Foto {activeModalTarget + 1}
                  </h2>
                  <p className="font-mono text-[10px] tabular-nums text-[#8B95A7]">
                    {TRANSITION_TYPE_OPTIONS.find((o) => o.id === activeTr)?.label} · {activeTrDur.toFixed(2)}s
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTransitionModalIndex(null)}
                aria-label="Fechar transições"
                className="rounded-md p-1 text-[#8B95A7] hover:bg-[#1E2433] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {groupedTransitions.map((group) => (
                <div key={group.category} className="space-y-1.5">
                  <p className="text-[10px] font-semibold tracking-wider text-[#7C8698] uppercase">
                    {group.category}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {group.items.map((item) => {
                      const active = activeTr === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            onUpdateTransition(activeModalTarget, item.id, activeTrDur)
                          }
                          className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/20 text-white'
                              : 'border-[#232A3A] bg-[#0C0F16] text-[#B8C1D1] hover:border-[#3A4661] hover:text-white'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="space-y-2 border-t border-[#1F2431] pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#C6CEDB]">Duração da transição</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {activeTrDur.toFixed(2)}s
                  </span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={0.15}
                  max={1.5}
                  step={0.05}
                  value={activeTrDur}
                  onChange={(e) =>
                    onUpdateTransition(activeModalTarget, activeTr, parseFloat(e.target.value))
                  }
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.2, 0.4, 0.6, 1.0].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdateTransition(activeModalTarget, activeTr, d)}
                      className={`rounded-md border py-1 font-mono text-[10px] tabular-nums ${
                        Math.abs(activeTrDur - d) < 0.03
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-[#232A3A] bg-[#0B0D12] text-[#8B95A7] hover:text-white'
                      }`}
                    >
                      {d.toFixed(1)}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1F2431] bg-[#0D1016] px-4 py-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (activeFromSeg) {
                      onPreviewTransition(Math.max(0, activeFromSeg.holdEnd - 0.35));
                    }
                    setTransitionModalIndex(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A202E] px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-[#242C3F]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Testar corte
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyTransitionToAll(activeModalTarget);
                    setTransitionModalIndex(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C3446] bg-[#141822] px-3 py-1.5 text-xs font-medium text-[#D8DEE9] hover:border-cyan-400/60 hover:text-white"
                >
                  Aplicar a todas
                </button>
              </div>
              <button
                type="button"
                onClick={() => setTransitionModalIndex(null)}
                className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-[#071016] hover:bg-cyan-400"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
