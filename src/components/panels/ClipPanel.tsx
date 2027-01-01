import React, { useMemo, useState } from 'react';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Film,
  FlipHorizontal,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CropAspectPreset,
  MotionPreset,
  PhotoAdjustments,
  PhotoItem,
  ProjectSettings,
  TransitionType,
} from '../../types/editor';
import { DEFAULT_PHOTO_ADJUSTMENTS } from '../../types/editor';
import {
  CROP_ASPECT_OPTIONS,
  MOTION_PRESET_OPTIONS,
  PHOTO_FILTERS,
  TRANSITION_TYPE_OPTIONS,
  VIDEO_SPEED_OPTIONS,
} from '../../lib/palettes';
import { getBaseHoldTime, getPhotoHoldTime } from '../../lib/timeline';
import {
  AccordionSection,
  normalizeSearch,
  SegmentedControl,
  StudioSlider,
  ToggleRow,
} from './InspectorControls';

type ClipSectionId =
  | 'geral'
  | 'trim'
  | 'filtros'
  | 'luz'
  | 'cor'
  | 'enquadramento'
  | 'fades';

const COLOR_RESET_PATCH: Partial<PhotoAdjustments> = {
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
  gradeShadowsTint: 0,
  gradeMidtonesWarmth: 0,
  gradeHighlightsTint: 0,
};

const SECTION_KEYWORDS: Record<ClipSectionId, string> = {
  geral: 'legenda texto duracao velocidade transicao entrada dividir duplicar',
  trim: 'corte trim video inicio fim audio original volume mudo fade som',
  filtros: 'filtro preset bw vintage vibrante fade teal kodak fuji cinema quente frio intensidade',
  luz: 'brilho exposicao contraste realces highlights sombras shadows nitidez sharpen desfoque blur opacidade luz',
  cor: 'saturacao vibracao temperatura sepia matiz hue color grading sombras medios realces frio quente',
  enquadramento: 'cortar crop enquadramento zoom recorte posicao x y preencher blur topo centro base girar espelhar movimento keyframes',
  fades: 'fade entrada saida video transicao opacidade movimento',
};

interface ClipPanelProps {
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
  selectedPhoto: PhotoItem | undefined;
  selectedIndex: number;
  photoCount: number;
  onUpdatePhotoCaption: (index: number, caption: string) => void;
  onUpdatePhotoDuration: (index: number, duration: number | undefined) => void;
  onUpdatePhotoAdjustments: (index: number, patch: Partial<PhotoAdjustments>) => void;
  onUpdateClipProps: (index: number, patch: Partial<PhotoItem>) => void;
  onApplyColorToAll: (index: number) => void;
  onApplyFitToAll: (index: number) => void;
  onApplyTransitionToAll: (index: number) => void;
  onSplitClipAtPlayhead: () => void;
  onDuplicatePhoto: (index: number) => void;
}

export const ClipPanel = React.memo(function ClipPanel({
  settings,
  onSettingsChange,
  selectedPhoto,
  selectedIndex,
  photoCount,
  onUpdatePhotoCaption,
  onUpdatePhotoDuration,
  onUpdatePhotoAdjustments,
  onUpdateClipProps,
  onApplyColorToAll,
  onApplyFitToAll,
  onApplyTransitionToAll,
  onSplitClipAtPlayhead,
  onDuplicatePhoto,
}: ClipPanelProps) {
  const [query, setQuery] = useState('');
  const [openSections, setOpenSections] = useState<Record<ClipSectionId, boolean>>({
    geral: true,
    trim: true,
    filtros: true,
    luz: true,
    cor: false,
    enquadramento: false,
    fades: false,
  });

  const normalizedQuery = useMemo(() => normalizeSearch(query.trim()), [query]);

  const toggleSection = (id: ClipSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allExpanded = useMemo(
    () => Object.values(openSections).every(Boolean),
    [openSections]
  );

  const toggleAllSections = () => {
    const next = !allExpanded;
    setOpenSections({
      geral: next,
      trim: next,
      filtros: next,
      luz: next,
      cor: next,
      enquadramento: next,
      fades: next,
    });
  };

  if (!selectedPhoto) {
    return (
      <div className="p-6 text-center text-xs leading-relaxed text-[#8B95A7]">
        Selecione ou importe uma foto ou vídeo na timeline para ajustar corte, cor, filtros, enquadramento e transições.
      </div>
    );
  }

  const adj = selectedPhoto.adjustments;
  const baseHold = getBaseHoldTime(settings);
  const isVideo = selectedPhoto.mediaType === 'video';
  const srcDur = Math.max(0.4, selectedPhoto.sourceDuration ?? 0.4);
  const trimStart = Math.max(0, Math.min(selectedPhoto.trimStart ?? 0, srcDur - 0.3));
  const trimEnd = Math.max(trimStart + 0.3, Math.min(selectedPhoto.trimEnd ?? srcDur, srcDur));
  const clipSpeed = selectedPhoto.playbackSpeed ?? 1;
  const clipVol = selectedPhoto.clipVolume ?? 100;
  const keepAudio = selectedPhoto.keepOriginalAudio ?? true;
  const effectiveDur = getPhotoHoldTime(selectedPhoto, settings);

  // Active-change counters for clean unboxed metadata hints
  const luzModifiedCount = [
    (adj.brightness ?? 100) !== 100,
    (adj.exposure ?? 0) !== 0,
    (adj.contrast ?? 100) !== 100,
    (adj.highlights ?? 0) !== 0,
    (adj.shadows ?? 0) !== 0,
    (adj.sharpen ?? 0) !== 0,
    (adj.blur ?? 0) !== 0,
    (adj.opacity ?? 100) !== 100,
  ].filter(Boolean).length;

  const corModifiedCount = [
    (adj.saturation ?? 100) !== 100,
    (adj.vibrance ?? 0) !== 0,
    (adj.temperature ?? 0) !== 0,
    (adj.sepia ?? 0) !== 0,
    (adj.hueRotate ?? 0) !== 0,
    (adj.gradeShadowsTint ?? 0) !== 0,
    (adj.gradeMidtonesWarmth ?? 0) !== 0,
    (adj.gradeHighlightsTint ?? 0) !== 0,
  ].filter(Boolean).length;

  const cropModifiedCount = [
    (adj.cropZoom ?? 100) !== 100,
    (adj.cropAspect ?? 'free') !== 'free',
    (adj.panX ?? 0) !== 0,
    (adj.panY ?? 0) !== 0,
    adj.rotation !== 0,
    adj.flipH,
    (adj.motionPreset ?? 'auto') !== 'auto',
  ].filter(Boolean).length;

  const fadesModified = (adj.fadeIn ?? 0) > 0 || (adj.fadeOut ?? 0) > 0;
  const hasAnyColorOrFilterChange =
    adj.filter !== 'none' || luzModifiedCount > 0 || corModifiedCount > 0;

  const matchesSection = (id: ClipSectionId) =>
    !normalizedQuery || SECTION_KEYWORDS[id].includes(normalizedQuery);

  const isSectionOpen = (id: ClipSectionId) =>
    Boolean(normalizedQuery) || openSections[id];

  const anyVisible = (
    ['geral', 'trim', 'filtros', 'luz', 'cor', 'enquadramento', 'fades'] as ClipSectionId[]
  ).some((id) => (id === 'trim' ? isVideo : true) && matchesSection(id));

  return (
    <div>
      {/* Compact sticky clip summary + quick actions + search filter */}
      <div className="sticky top-0 z-10 space-y-2.5 border-b border-[#1F2431] bg-[#10131A]/95 px-3.5 py-2.5 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-white">
              {isVideo && <Film className="h-3.5 w-3.5 shrink-0 text-cyan-400" />}
              <span className="truncate">
                {isVideo ? 'Vídeo' : 'Foto'} {selectedIndex + 1}/{photoCount}
              </span>
            </div>
            <p className="truncate font-mono text-[10px] tabular-nums text-[#7E8799]">
              {selectedPhoto.naturalWidth}×{selectedPhoto.naturalHeight} · {effectiveDur.toFixed(1)}s
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onSplitClipAtPlayhead}
              title="Dividir clipe no cursor (S)"
              aria-label="Dividir clipe"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-[#171B26] text-[#C6CEDB] transition-colors hover:bg-[#22293A] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              <Scissors className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicatePhoto(selectedIndex)}
              title="Duplicar clipe"
              aria-label="Duplicar clipe"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-[#171B26] text-[#8B95A7] transition-colors hover:bg-[#22293A] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdatePhotoAdjustments(selectedIndex, { ...DEFAULT_PHOTO_ADJUSTMENTS })
              }
              title="Resetar todos os ajustes deste clipe"
              aria-label="Resetar ajustes do clipe"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-[#171B26] text-[#8B95A7] transition-colors hover:bg-[#22293A] hover:text-rose-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[#6F798D]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ajuste..."
              aria-label="Buscar ajuste do clipe"
              className="w-full rounded-md border border-[#232938] bg-[#0B0D12] py-1 pr-6 pl-7 text-[11px] text-white placeholder-[#5D677B] outline-none focus:border-cyan-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-[#788296] hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={toggleAllSections}
            title={allExpanded ? 'Recolher todas as seções' : 'Expandir todas as seções'}
            aria-label={allExpanded ? 'Recolher seções' : 'Expandir seções'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#232938] bg-[#0B0D12] text-[#8B95A7] transition-colors hover:border-[#3A4560] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
          >
            {allExpanded ? (
              <ChevronsDownUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronsUpDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {!anyVisible && (
        <div className="p-6 text-center text-xs text-[#7E8799]">
          Nenhum ajuste encontrado para "{query}".
        </div>
      )}

      {matchesSection('geral') && (
        <AccordionSection
          title="Legenda, tempo e transição"
          open={isSectionOpen('geral')}
          onToggle={() => toggleSection('geral')}
          meta={adj.transitionIn !== 'auto' ? adj.transitionIn : `${effectiveDur.toFixed(1)}s`}
          metaActive={adj.transitionIn !== 'auto'}
        >
          <div>
            <label className="mb-1 block text-[11px] text-[#8B95A7]">Legenda</label>
            <textarea
              rows={2}
              maxLength={120}
              value={selectedPhoto.caption}
              onChange={(e) => onUpdatePhotoCaption(selectedIndex, e.target.value)}
              placeholder={
                isVideo
                  ? 'Escreva a legenda deste vídeo...'
                  : 'Escreva a legenda desta foto...'
              }
              className="w-full resize-none rounded-lg border border-[#252B3A] bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder-[#555E70] outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {!isVideo ? (
              <div>
                <label className="mb-1 block text-[11px] text-[#8B95A7]">Duração</label>
                <select
                  value={selectedPhoto.durationOverride ?? 'default'}
                  onChange={(e) =>
                    onUpdatePhotoDuration(
                      selectedIndex,
                      e.target.value === 'default' ? undefined : parseFloat(e.target.value)
                    )
                  }
                  className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                >
                  <option value="default">Padrão ({baseHold}s)</option>
                  {[1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0].map((s) => (
                    <option key={s} value={s}>
                      {s.toFixed(1)}s
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] text-[#8B95A7]">Velocidade</label>
                <select
                  value={clipSpeed}
                  onChange={(e) =>
                    onUpdateClipProps(selectedIndex, {
                      playbackSpeed: parseFloat(e.target.value),
                    })
                  }
                  className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                >
                  {VIDEO_SPEED_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}x
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-[#8B95A7]">Transição entrada</label>
              <select
                value={adj.transitionIn}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, {
                    transitionIn: e.target.value as TransitionType,
                  })
                }
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
              >
                {(['Base', 'Movimento', 'Câmera', 'Criativa'] as const).map((cat) => (
                  <optgroup key={cat} label={cat}>
                    {TRANSITION_TYPE_OPTIONS.filter((tr) => tr.category === cat).map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          <StudioSlider
            label="Duração da transição"
            value={adj.transitionDuration ?? settings.transitionTime}
            defaultValue={settings.transitionTime}
            min={0.15}
            max={1.5}
            step={0.05}
            decimals={2}
            unit="s"
            compact
            onChange={(transitionDuration) =>
              onUpdatePhotoAdjustments(selectedIndex, { transitionDuration })
            }
          />

          {photoCount > 1 && (
            <button
              type="button"
              onClick={() => onApplyTransitionToAll(selectedIndex)}
              className="w-full rounded-md border border-[#252B3A] bg-[#141822] py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
            >
              Aplicar transição a todos
            </button>
          )}
        </AccordionSection>
      )}

      {isVideo && matchesSection('trim') && (
        <AccordionSection
          title="Corte e áudio do vídeo"
          open={isSectionOpen('trim')}
          onToggle={() => toggleSection('trim')}
          meta={`${trimStart.toFixed(1)}s–${trimEnd.toFixed(1)}s`}
          metaActive={trimStart > 0.05 || trimEnd < srcDur - 0.05}
          onReset={
            trimStart > 0.05 || trimEnd < srcDur - 0.05
              ? () => onUpdateClipProps(selectedIndex, { trimStart: 0, trimEnd: srcDur })
              : undefined
          }
          resetLabel="Remover cortes"
        >
          <StudioSlider
            label="Início"
            value={trimStart}
            min={0}
            max={Math.max(0, srcDur - 0.3)}
            step={0.1}
            decimals={1}
            unit="s"
            onChange={(nextStart) =>
              onUpdateClipProps(selectedIndex, {
                trimStart: Math.min(nextStart, trimEnd - 0.3),
              })
            }
          />
          <StudioSlider
            label="Fim"
            value={trimEnd}
            min={0.3}
            max={srcDur}
            step={0.1}
            decimals={1}
            unit="s"
            onChange={(nextEnd) =>
              onUpdateClipProps(selectedIndex, {
                trimEnd: Math.max(nextEnd, trimStart + 0.3),
              })
            }
          />

          <div className="space-y-2.5 border-t border-[#1D2230] pt-3">
            <ToggleRow
              label="Áudio original do clipe"
              checked={keepAudio}
              onChange={(checked) =>
                onUpdateClipProps(selectedIndex, { keepOriginalAudio: checked })
              }
            />

            {keepAudio && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClipProps(selectedIndex, {
                        clipMuted: !selectedPhoto.clipMuted,
                      })
                    }
                    aria-label={
                      selectedPhoto.clipMuted ? 'Ativar áudio do clipe' : 'Silenciar clipe'
                    }
                    className="rounded p-1 text-[#C6CEDB] hover:bg-[#22293A]"
                  >
                    {selectedPhoto.clipMuted ? (
                      <VolumeX className="h-4 w-4 text-rose-400" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    className="studio-slider flex-1"
                    min={0}
                    max={150}
                    value={clipVol}
                    onChange={(e) =>
                      onUpdateClipProps(selectedIndex, {
                        clipVolume: parseInt(e.target.value, 10),
                        clipMuted: false,
                      })
                    }
                  />
                  <span className="w-10 text-right font-mono text-xs tabular-nums text-[#8B95A7]">
                    {clipVol}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <StudioSlider
                    label="Fade in"
                    value={selectedPhoto.audioFadeIn ?? 0}
                    defaultValue={0}
                    min={0}
                    max={2}
                    step={0.1}
                    decimals={1}
                    unit="s"
                    compact
                    onChange={(audioFadeIn) =>
                      onUpdateClipProps(selectedIndex, { audioFadeIn })
                    }
                  />
                  <StudioSlider
                    label="Fade out"
                    value={selectedPhoto.audioFadeOut ?? 0}
                    defaultValue={0}
                    min={0}
                    max={2}
                    step={0.1}
                    decimals={1}
                    unit="s"
                    compact
                    onChange={(audioFadeOut) =>
                      onUpdateClipProps(selectedIndex, { audioFadeOut })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </AccordionSection>
      )}

      {matchesSection('filtros') && (
        <AccordionSection
          title="Filtros prontos"
          open={isSectionOpen('filtros')}
          onToggle={() => toggleSection('filtros')}
          meta={
            adj.filter !== 'none'
              ? PHOTO_FILTERS.find((f) => f.id === adj.filter)?.label
              : undefined
          }
          metaActive={adj.filter !== 'none'}
          onReset={
            adj.filter !== 'none'
              ? () => onUpdatePhotoAdjustments(selectedIndex, { filter: 'none', filterIntensity: 100 })
              : undefined
          }
        >
          <div className="grid grid-cols-3 gap-1.5">
            {PHOTO_FILTERS.map((f) => {
              const active = adj.filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdatePhotoAdjustments(selectedIndex, { filter: f.id })}
                  className={`group flex flex-col overflow-hidden rounded-md border text-center transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-[#222836] bg-[#141822] text-[#8B95A7] hover:border-[#3A4560] hover:text-white'
                  }`}
                >
                  <div className="relative h-10 w-full overflow-hidden bg-[#0B0D12]">
                    {selectedPhoto.thumbUrl ? (
                      <img
                        src={selectedPhoto.thumbUrl}
                        alt={f.label}
                        loading="lazy"
                        style={{ filter: f.css || undefined }}
                        className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        style={{ filter: f.css || undefined }}
                        className="h-full w-full bg-gradient-to-br from-amber-400 via-rose-500 to-cyan-500"
                      />
                    )}
                  </div>
                  <span className="truncate px-1 py-1 text-[10px] font-medium">{f.label}</span>
                </button>
              );
            })}
          </div>
          {adj.filter !== 'none' && (
            <StudioSlider
              label="Intensidade do filtro"
              value={adj.filterIntensity ?? 100}
              defaultValue={100}
              min={0}
              max={100}
              unit="%"
              onChange={(filterIntensity) =>
                onUpdatePhotoAdjustments(selectedIndex, { filterIntensity })
              }
            />
          )}
        </AccordionSection>
      )}

      {matchesSection('luz') && (
        <AccordionSection
          title="Luz e detalhe"
          open={isSectionOpen('luz')}
          onToggle={() => toggleSection('luz')}
          meta={luzModifiedCount > 0 ? `${luzModifiedCount} ativo(s)` : undefined}
          metaActive={luzModifiedCount > 0}
          onReset={
            luzModifiedCount > 0
              ? () =>
                  onUpdatePhotoAdjustments(selectedIndex, {
                    brightness: 100,
                    exposure: 0,
                    contrast: 100,
                    highlights: 0,
                    shadows: 0,
                    sharpen: 0,
                    blur: 0,
                    opacity: 100,
                  })
              : undefined
          }
        >
          <StudioSlider
            label="Brilho"
            value={adj.brightness ?? 100}
            defaultValue={100}
            min={50}
            max={160}
            unit="%"
            onChange={(brightness) => onUpdatePhotoAdjustments(selectedIndex, { brightness })}
          />
          <StudioSlider
            label="Exposição"
            value={adj.exposure ?? 0}
            defaultValue={0}
            min={-50}
            max={50}
            signed
            onChange={(exposure) => onUpdatePhotoAdjustments(selectedIndex, { exposure })}
          />
          <StudioSlider
            label="Contraste"
            value={adj.contrast ?? 100}
            defaultValue={100}
            min={50}
            max={160}
            unit="%"
            onChange={(contrast) => onUpdatePhotoAdjustments(selectedIndex, { contrast })}
          />
          <StudioSlider
            label="Realces"
            value={adj.highlights ?? 0}
            defaultValue={0}
            min={-50}
            max={50}
            signed
            onChange={(highlights) => onUpdatePhotoAdjustments(selectedIndex, { highlights })}
          />
          <StudioSlider
            label="Sombras"
            value={adj.shadows ?? 0}
            defaultValue={0}
            min={-50}
            max={50}
            signed
            onChange={(shadows) => onUpdatePhotoAdjustments(selectedIndex, { shadows })}
          />
          <StudioSlider
            label="Nitidez"
            value={adj.sharpen ?? 0}
            defaultValue={0}
            min={0}
            max={100}
            unit="%"
            onChange={(sharpen) => onUpdatePhotoAdjustments(selectedIndex, { sharpen })}
          />
          <StudioSlider
            label="Desfoque"
            value={adj.blur ?? 0}
            defaultValue={0}
            min={0}
            max={20}
            unit="px"
            onChange={(blur) => onUpdatePhotoAdjustments(selectedIndex, { blur })}
          />
          <StudioSlider
            label="Opacidade"
            value={adj.opacity ?? 100}
            defaultValue={100}
            min={20}
            max={100}
            unit="%"
            onChange={(opacity) => onUpdatePhotoAdjustments(selectedIndex, { opacity })}
          />
        </AccordionSection>
      )}

      {matchesSection('cor') && (
        <AccordionSection
          title="Cor e color grading"
          open={isSectionOpen('cor')}
          onToggle={() => toggleSection('cor')}
          meta={corModifiedCount > 0 ? `${corModifiedCount} ativo(s)` : undefined}
          metaActive={corModifiedCount > 0}
          onReset={
            corModifiedCount > 0
              ? () =>
                  onUpdatePhotoAdjustments(selectedIndex, {
                    saturation: 100,
                    vibrance: 0,
                    temperature: 0,
                    sepia: 0,
                    hueRotate: 0,
                    gradeShadowsTint: 0,
                    gradeMidtonesWarmth: 0,
                    gradeHighlightsTint: 0,
                  })
              : undefined
          }
        >
          <StudioSlider
            label="Saturação"
            value={adj.saturation ?? 100}
            defaultValue={100}
            min={0}
            max={200}
            unit="%"
            onChange={(saturation) => onUpdatePhotoAdjustments(selectedIndex, { saturation })}
          />
          <StudioSlider
            label="Vibração"
            value={adj.vibrance ?? 0}
            defaultValue={0}
            min={-100}
            max={100}
            signed
            onChange={(vibrance) => onUpdatePhotoAdjustments(selectedIndex, { vibrance })}
          />
          <StudioSlider
            label="Temperatura"
            value={adj.temperature ?? 0}
            defaultValue={0}
            min={-50}
            max={50}
            signed
            onChange={(temperature) => onUpdatePhotoAdjustments(selectedIndex, { temperature })}
          />
          <StudioSlider
            label="Sépia"
            value={adj.sepia ?? 0}
            defaultValue={0}
            min={0}
            max={100}
            unit="%"
            onChange={(sepia) => onUpdatePhotoAdjustments(selectedIndex, { sepia })}
          />
          <StudioSlider
            label="Matiz"
            value={adj.hueRotate ?? 0}
            defaultValue={0}
            min={-180}
            max={180}
            unit="°"
            onChange={(hueRotate) => onUpdatePhotoAdjustments(selectedIndex, { hueRotate })}
          />

          <div className="space-y-2.5 border-t border-[#1C212D] pt-3">
            <span className="block text-[11px] font-semibold text-[#9DA7B8]">
              Balanço tonal (frio ↔ quente)
            </span>
            <StudioSlider
              label="Sombras"
              value={adj.gradeShadowsTint ?? 0}
              defaultValue={0}
              min={-50}
              max={50}
              signed
              compact
              onChange={(gradeShadowsTint) =>
                onUpdatePhotoAdjustments(selectedIndex, { gradeShadowsTint })
              }
            />
            <StudioSlider
              label="Médios"
              value={adj.gradeMidtonesWarmth ?? 0}
              defaultValue={0}
              min={-50}
              max={50}
              signed
              compact
              onChange={(gradeMidtonesWarmth) =>
                onUpdatePhotoAdjustments(selectedIndex, { gradeMidtonesWarmth })
              }
            />
            <StudioSlider
              label="Realces"
              value={adj.gradeHighlightsTint ?? 0}
              defaultValue={0}
              min={-50}
              max={50}
              signed
              compact
              onChange={(gradeHighlightsTint) =>
                onUpdatePhotoAdjustments(selectedIndex, { gradeHighlightsTint })
              }
            />
          </div>

          {photoCount > 1 && (
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onApplyColorToAll(selectedIndex)}
                className="flex-1 rounded-md border border-[#252B3A] bg-[#141822] py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
              >
                Aplicar cor a todos
              </button>
              {hasAnyColorOrFilterChange && (
                <button
                  type="button"
                  onClick={() => onUpdatePhotoAdjustments(selectedIndex, COLOR_RESET_PATCH)}
                  className="rounded-md border border-[#252B3A] bg-[#141822] px-2.5 py-1.5 text-[11px] text-[#8B95A7] hover:text-rose-300"
                >
                  Zerar
                </button>
              )}
            </div>
          )}
        </AccordionSection>
      )}

      {matchesSection('enquadramento') && (
        <AccordionSection
          title="Enquadramento e corte"
          open={isSectionOpen('enquadramento')}
          onToggle={() => toggleSection('enquadramento')}
          meta={cropModifiedCount > 0 ? `${cropModifiedCount} ativo(s)` : undefined}
          metaActive={cropModifiedCount > 0}
          onReset={
            cropModifiedCount > 0
              ? () =>
                  onUpdatePhotoAdjustments(selectedIndex, {
                    cropZoom: 100,
                    cropAspect: 'free',
                    panX: 0,
                    panY: 0,
                    rotation: 0,
                    flipH: false,
                    motionPreset: 'auto',
                  })
              : undefined
          }
          resetLabel="Centralizar e resetar"
        >
          <SegmentedControl
            options={CROP_ASPECT_OPTIONS.map((opt) => ({
              value: opt.id as CropAspectPreset,
              label: opt.label,
            }))}
            value={(adj.cropAspect ?? 'free') as CropAspectPreset}
            onChange={(cropAspect) => {
              onUpdatePhotoAdjustments(selectedIndex, { cropAspect });
              if (cropAspect === '1:1' || cropAspect === '9:16' || cropAspect === '16:9') {
                onSettingsChange({ aspectRatio: cropAspect });
              }
            }}
            columns={3}
            mono
            ariaLabel="Proporção de corte"
          />

          <StudioSlider
            label="Zoom / Recorte"
            value={adj.cropZoom ?? 100}
            defaultValue={100}
            min={100}
            max={250}
            unit="%"
            onChange={(cropZoom) => onUpdatePhotoAdjustments(selectedIndex, { cropZoom })}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <StudioSlider
              label="Posição X"
              value={adj.panX ?? 0}
              defaultValue={0}
              min={-100}
              max={100}
              signed
              unit="%"
              compact
              onChange={(panX) => onUpdatePhotoAdjustments(selectedIndex, { panX })}
            />
            <StudioSlider
              label="Posição Y"
              value={adj.panY ?? 0}
              defaultValue={0}
              min={-100}
              max={100}
              signed
              unit="%"
              compact
              onChange={(panY) => onUpdatePhotoAdjustments(selectedIndex, { panY })}
            />
          </div>

          <SegmentedControl
            options={[
              { value: 'cover', label: 'Preencher' },
              { value: 'blur-bg', label: 'Inteira (blur)' },
            ]}
            value={adj.fitMode}
            onChange={(fitMode) => onUpdatePhotoAdjustments(selectedIndex, { fitMode })}
            columns={2}
          />

          {adj.fitMode === 'cover' && (
            <SegmentedControl
              options={[
                { value: 'top', label: 'Topo' },
                { value: 'center', label: 'Centro' },
                { value: 'bottom', label: 'Base' },
              ]}
              value={adj.focalPoint}
              onChange={(focalPoint) => onUpdatePhotoAdjustments(selectedIndex, { focalPoint })}
              columns={3}
            />
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdatePhotoAdjustments(selectedIndex, {
                  rotation: ((adj.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#252B3A] bg-[#141822] py-2 text-xs text-[#C6CEDB] transition-colors hover:border-cyan-400"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Girar ({adj.rotation}°)
            </button>
            <button
              type="button"
              onClick={() => onUpdatePhotoAdjustments(selectedIndex, { flipH: !adj.flipH })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs transition-colors ${
                adj.flipH
                  ? 'border-cyan-400/60 bg-[#1B2231] text-white'
                  : 'border-[#252B3A] bg-[#141822] text-[#C6CEDB] hover:border-[#3A4560]'
              }`}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              Espelhar
            </button>
          </div>

          <div className="space-y-2 border-t border-[#1C212D] pt-3">
            <span className="block text-[11px] font-semibold text-[#9DA7B8]">
              Movimento do clipe
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {MOTION_PRESET_OPTIONS.map((mp) => {
                const active = (adj.motionPreset ?? 'auto') === mp.id;
                return (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() =>
                      onUpdatePhotoAdjustments(selectedIndex, {
                        motionPreset: mp.id as MotionPreset,
                      })
                    }
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                        : 'border-[#252B3A] bg-[#141822] text-[#8B95A7] hover:text-white'
                    }`}
                  >
                    {mp.label}
                  </button>
                );
              })}
            </div>
          </div>

          {photoCount > 1 && (
            <button
              type="button"
              onClick={() => onApplyFitToAll(selectedIndex)}
              className="w-full rounded-md border border-[#252B3A] bg-[#141822] py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
            >
              Aplicar enquadramento a todos
            </button>
          )}
        </AccordionSection>
      )}

      {matchesSection('fades') && (
        <AccordionSection
          title="Fades do clipe"
          open={isSectionOpen('fades')}
          onToggle={() => toggleSection('fades')}
          meta={
            fadesModified
              ? `${(adj.fadeIn ?? 0).toFixed(1)}s / ${(adj.fadeOut ?? 0).toFixed(1)}s`
              : undefined
          }
          metaActive={fadesModified}
          onReset={
            fadesModified
              ? () => onUpdatePhotoAdjustments(selectedIndex, { fadeIn: 0, fadeOut: 0 })
              : undefined
          }
        >
          <div className="grid grid-cols-2 gap-2.5">
            <StudioSlider
              label="Entrada"
              value={adj.fadeIn ?? 0}
              defaultValue={0}
              min={0}
              max={2}
              step={0.1}
              decimals={1}
              unit="s"
              compact
              onChange={(fadeIn) => onUpdatePhotoAdjustments(selectedIndex, { fadeIn })}
            />
            <StudioSlider
              label="Saída"
              value={adj.fadeOut ?? 0}
              defaultValue={0}
              min={0}
              max={2}
              step={0.1}
              decimals={1}
              unit="s"
              compact
              onChange={(fadeOut) => onUpdatePhotoAdjustments(selectedIndex, { fadeOut })}
            />
          </div>
        </AccordionSection>
      )}
    </div>
  );
});
