import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  Film,
  FlipHorizontal,
  Music,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AudioVisualizerStyle,
  CaptionAnimation,
  CaptionFont,
  CaptionPosition,
  CaptionSize,
  CropAspectPreset,
  EffectId,
  KenBurnsIntensity,
  LoadedAudioTrack,
  MotionPreset,
  PhotoAdjustments,
  PhotoItem,
  ProEffectsSettings,
  ProjectSettings,
  StyleVisualOptions,
  TextOverlayItem,
  TransitionSfxType,
  TransitionType,
  UserLookPreset,
  VisualStyle,
  WatermarkCorner,
} from '../types/editor';
import { DEFAULT_PHOTO_ADJUSTMENTS, DEFAULT_PRO_EFFECTS } from '../types/editor';
import {
  ANIMATED_BG_OPTIONS,
  ASPECT_RATIO_OPTIONS,
  CROP_ASPECT_OPTIONS,
  DURATION_PRESETS,
  EFFECT_OPTIONS,
  GRADIENT_BG_PRESETS,
  MOTION_PRESET_OPTIONS,
  PALETTES,
  PHOTO_FILTERS,
  QUICK_EMOJIS,
  SOLID_BG_PRESETS,
  STYLE_CATEGORIES,
  STYLE_OPTIONS,
  type StyleCategory,
  TRANSITION_OPTIONS,
  TRANSITION_SFX_OPTIONS,
  TRANSITION_TYPE_OPTIONS,
  VIDEO_SPEED_OPTIONS,
} from '../lib/palettes';
import { getBaseHoldTime, getPhotoHoldTime } from '../lib/timeline';
import { StylePreviewThumb } from './StylePreviewThumb';

const LOOK_PRESETS_KEY = 'ursinho-arts-look-presets-v1';

function loadSavedLookPresets(): UserLookPreset[] {
  try {
    const raw = localStorage.getItem(LOOK_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UserLookPreset[]) : [];
  } catch {
    return [];
  }
}

function persistLookPresets(presets: UserLookPreset[]) {
  try {
    localStorage.setItem(LOOK_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage quota errors
  }
}

export type SidebarTab = 'estilo' | 'foto' | 'texto' | 'efeitos' | 'audio';

interface SidebarPanelsProps {
  tab: SidebarTab;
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
  onUploadBgImage: (file: File) => void;
  onUploadWatermark: (file: File) => void;
  onUploadIntroImage: (file: File) => void;
  onUploadOutroImage: (file: File) => void;
  audioTrack: LoadedAudioTrack | null;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onSyncPhotosToAudio: () => void;
  onSyncPhotosToBeats: () => void;
  selectedOverlayId: string | null;
  onSelectOverlayId: (id: string | null) => void;
}

export function SidebarPanels({
  tab,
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
  onSelectOverlayId,
}: SidebarPanelsProps) {
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const introImgInputRef = useRef<HTMLInputElement | null>(null);
  const outroImgInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [styleCategory, setStyleCategory] = useState<StyleCategory>('todos');
  const [savedPresets, setSavedPresets] = useState<UserLookPreset[]>(loadSavedLookPresets);
  const [presetName, setPresetName] = useState('');

  const saveCurrentLookPreset = () => {
    const label = presetName.trim() || `Look ${savedPresets.length + 1}`;
    const srcAdj = selectedPhoto?.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS;
    const nextPreset: UserLookPreset = {
      id: `look-${Date.now().toString(36)}`,
      name: label,
      visualStyle: settings.visualStyle,
      styleOptions: { ...settings.styleOptions },
      filter: srcAdj.filter,
      filterIntensity: srcAdj.filterIntensity ?? 100,
      brightness: srcAdj.brightness,
      contrast: srcAdj.contrast,
      saturation: srcAdj.saturation,
      vibrance: srcAdj.vibrance ?? 0,
      exposure: srcAdj.exposure ?? 0,
      shadows: srcAdj.shadows ?? 0,
      highlights: srcAdj.highlights ?? 0,
      sharpen: srcAdj.sharpen ?? 0,
      temperature: srcAdj.temperature ?? 0,
      gradeShadowsTint: srcAdj.gradeShadowsTint ?? 0,
      gradeMidtonesWarmth: srcAdj.gradeMidtonesWarmth ?? 0,
      gradeHighlightsTint: srcAdj.gradeHighlightsTint ?? 0,
      proEffects: { ...(settings.proEffects ?? DEFAULT_PRO_EFFECTS) },
      transitionIn: srcAdj.transitionIn,
      transitionDuration: srcAdj.transitionDuration,
      effects: [...settings.effects],
    };
    const next = [nextPreset, ...savedPresets].slice(0, 20);
    setSavedPresets(next);
    persistLookPresets(next);
    setPresetName('');
  };

  const applyLookPreset = (preset: UserLookPreset) => {
    onSettingsChange({
      visualStyle: preset.visualStyle,
      styleOptions: { ...preset.styleOptions },
      proEffects: { ...DEFAULT_PRO_EFFECTS, ...preset.proEffects },
      effects: [...preset.effects],
    });
    if (selectedPhoto) {
      onUpdatePhotoAdjustments(selectedIndex, {
        filter: preset.filter,
        filterIntensity: preset.filterIntensity,
        brightness: preset.brightness,
        contrast: preset.contrast,
        saturation: preset.saturation,
        vibrance: preset.vibrance,
        exposure: preset.exposure,
        shadows: preset.shadows,
        highlights: preset.highlights,
        sharpen: preset.sharpen,
        temperature: preset.temperature,
        gradeShadowsTint: preset.gradeShadowsTint,
        gradeMidtonesWarmth: preset.gradeMidtonesWarmth,
        gradeHighlightsTint: preset.gradeHighlightsTint,
        transitionIn: preset.transitionIn,
        transitionDuration: preset.transitionDuration,
      });
    }
  };

  const deleteLookPreset = (id: string) => {
    const next = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(next);
    persistLookPresets(next);
  };

  const updateStyleOpt = (patch: Partial<StyleVisualOptions>) => {
    onSettingsChange({ styleOptions: { ...settings.styleOptions, ...patch } });
  };

  const updateProFx = (patch: Partial<ProEffectsSettings>) => {
    onSettingsChange({
      proEffects: { ...(settings.proEffects ?? DEFAULT_PRO_EFFECTS), ...patch },
    });
  };

  const toggleEffect = (id: EffectId) => {
    const exists = settings.effects.includes(id);
    const nextEffects = exists
      ? settings.effects.filter((e) => e !== id)
      : [...settings.effects, id];
    const patch: Partial<ProjectSettings> = { effects: nextEffects };
    if (id === 'particles') patch.showParticles = !exists;
    if (id === 'ghosts') patch.showGhosts = !exists;
    onSettingsChange(patch);
  };

  const addOverlay = (text = 'Novo texto') => {
    const id = `ov-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const next: TextOverlayItem = {
      id,
      text,
      x: 0.5,
      y: 0.25,
      size: text.length <= 2 ? 72 : 42,
      color: '#ffffff',
      bgColor: '',
      font: 'display',
    };
    onSettingsChange({ overlays: [...settings.overlays, next] });
    onSelectOverlayId(id);
  };

  const updateOverlay = (id: string, patch: Partial<TextOverlayItem>) => {
    onSettingsChange({
      overlays: settings.overlays.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    });
  };

  const removeOverlay = (id: string) => {
    onSettingsChange({ overlays: settings.overlays.filter((o) => o.id !== id) });
    if (selectedOverlayId === id) onSelectOverlayId(null);
  };

  if (tab === 'estilo') {
    const activePalette = PALETTES[settings.palette];
    const filteredStyles =
      styleCategory === 'todos'
        ? STYLE_OPTIONS
        : STYLE_OPTIONS.filter((s) => s.category === styleCategory);
    const so = settings.styleOptions;

    return (
      <div className="divide-y divide-[#1C212D]">
        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">
              Estilo visual ({filteredStyles.length})
            </h2>
            <span className="truncate text-[11px] text-cyan-300">
              {STYLE_OPTIONS.find((s) => s.id === settings.visualStyle)?.name}
            </span>
          </div>

          <button
            onClick={() =>
              onSettingsChange({
                visualStyle: 'original',
                kenBurns: 'off',
                showParticles: false,
                showGhosts: false,
                effects: [],
                proEffects: { ...DEFAULT_PRO_EFFECTS },
                showBrandTitle: false,
                showProjectBadge: false,
                showOutro: false,
                styleOptions: {
                  frameGlow: 0,
                  cornerRadius: 0,
                  borderWidth: 0,
                  vignette: 0,
                },
              })
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#283142] bg-[#131823] px-3 py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Só mídia (limpar efeitos e molduras)
          </button>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
            {STYLE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setStyleCategory(cat.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  styleCategory === cat.id
                    ? 'bg-[#22293A] text-white'
                    : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {filteredStyles.map((style) => {
              const active = settings.visualStyle === style.id;
              return (
                <button
                  key={style.id}
                  onClick={() => onSettingsChange({ visualStyle: style.id as VisualStyle })}
                  title={style.description}
                  className={`group flex flex-col gap-1.5 rounded-lg border p-1.5 text-left transition-colors ${
                    active
                      ? 'border-cyan-400 bg-[#182131] text-white'
                      : 'border-[#222836] bg-[#131722] text-[#A8B1C2] hover:border-[#3A4560] hover:text-white'
                  }`}
                >
                  <StylePreviewThumb styleId={style.id} palette={activePalette} />
                  <span className="truncate px-0.5 text-[11px] font-medium">{style.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-2.5 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Meus presets salvos</h2>
            <span className="font-mono text-[10px] tabular-nums text-[#6F798D]">
              {savedPresets.length}
            </span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              maxLength={28}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveCurrentLookPreset();
              }}
              placeholder="Nome do look..."
              className="min-w-0 flex-1 rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
            <button
              onClick={saveCurrentLookPreset}
              title="Salvar estilo, cor, efeitos e transição atuais"
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-cyan-500/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#071016] transition-colors hover:bg-cyan-400"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Salvar
            </button>
          </div>
          {savedPresets.length === 0 ? (
            <p className="text-[11px] leading-relaxed text-[#6F798D]">
              Salve sua combinação de estilo, filtros, cor e efeitos para reutilizar em 1 clique.
            </p>
          ) : (
            <div className="space-y-1.5">
              {savedPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center gap-1.5 rounded-md border border-[#222836] bg-[#131722] px-2 py-1.5"
                >
                  <button
                    onClick={() => applyLookPreset(preset)}
                    className="min-w-0 flex-1 text-left text-xs font-medium text-[#D8DEE9] transition-colors hover:text-cyan-300"
                  >
                    <span className="block truncate">{preset.name}</span>
                  </button>
                  <button
                    onClick={() => deleteLookPreset(preset.id)}
                    title="Remover preset"
                    aria-label={`Remover preset ${preset.name}`}
                    className="shrink-0 rounded p-1 text-[#6F798D] hover:bg-[#1E2433] hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Ajustes do estilo</h2>
            <button
              onClick={() =>
                updateStyleOpt({ frameGlow: 70, cornerRadius: 20, borderWidth: 3, vignette: 34 })
              }
              title="Restaurar padrão"
              className="rounded p-1 text-[#8B95A7] hover:bg-[#1C2230] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
          {(
            [
              ['frameGlow', 'Brilho da moldura', 0, 100, '%'],
              ['cornerRadius', 'Cantos arredondados', 0, 36, 'px'],
              ['borderWidth', 'Espessura da borda', 0, 10, 'px'],
              ['vignette', 'Vinheta de borda', 0, 80, '%'],
            ] as const
          ).map(([key, label, min, max, unit]) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C6CEDB]">{label}</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">
                  {so[key]}
                  {unit}
                </span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={min}
                max={max}
                value={so[key]}
                onChange={(e) => updateStyleOpt({ [key]: parseInt(e.target.value, 10) })}
              />
            </div>
          ))}
        </section>

        <section className="space-y-3.5 p-4">
          <div>
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Formato</h2>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
              {ASPECT_RATIO_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onSettingsChange({ aspectRatio: opt.id })}
                  title={opt.hint}
                  className={`rounded-md py-1.5 font-mono text-xs tabular-nums transition-colors ${
                    settings.aspectRatio === opt.id ? 'bg-[#22293A] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Paleta de cores</h2>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {Object.values(PALETTES).map((pal) => (
                <button
                  key={pal.id}
                  onClick={() => onSettingsChange({ palette: pal.id })}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                    settings.palette === pal.id
                      ? 'border-cyan-400/60 bg-[#1B2231] text-white'
                      : 'border-[#232836] bg-[#141822] text-[#9DA7B8] hover:text-white'
                  }`}
                >
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: pal.swatch }} aria-hidden="true" />
                  <span className="truncate">{pal.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-3 p-4">
          <h2 className="text-xs font-semibold text-[#9DA7B8]">Fundo do vídeo</h2>
          <div className="grid grid-cols-5 gap-1 rounded-lg bg-[#0B0D12] p-1">
            {(
              [
                ['palette', 'Paleta'],
                ['solid', 'Cor'],
                ['gradient', 'Degradê'],
                ['animated', 'Animado'],
                ['image', 'Imagem'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => onSettingsChange({ background: { ...settings.background, mode } })}
                className={`rounded-md py-1.5 text-[10px] font-medium transition-colors ${
                  settings.background.mode === mode ? 'bg-[#22293A] text-white' : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {settings.background.mode === 'solid' && (
            <div className="space-y-2.5">
              <label className="flex items-center justify-between text-xs text-[#C6CEDB]">
                <span>Cor personalizada</span>
                <input
                  type="color"
                  value={settings.background.solidColor}
                  onChange={(e) =>
                    onSettingsChange({ background: { ...settings.background, solidColor: e.target.value } })
                  }
                  className="h-7 w-12 cursor-pointer rounded border border-[#2C3446] bg-transparent"
                />
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {SOLID_BG_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    onClick={() =>
                      onSettingsChange({ background: { ...settings.background, solidColor: hex } })
                    }
                    title={hex}
                    aria-label={`Cor de fundo ${hex}`}
                    className={`h-7 rounded-md border transition-transform hover:scale-105 ${
                      settings.background.solidColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                        : 'border-[#2C3446]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {settings.background.mode === 'gradient' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between rounded-md bg-[#141822] px-2 py-1.5 text-[11px] text-[#C6CEDB]">
                  <span>Topo</span>
                  <input
                    type="color"
                    value={settings.background.gradientStart}
                    onChange={(e) =>
                      onSettingsChange({ background: { ...settings.background, gradientStart: e.target.value } })
                    }
                    className="h-6 w-8 cursor-pointer bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between rounded-md bg-[#141822] px-2 py-1.5 text-[11px] text-[#C6CEDB]">
                  <span>Base</span>
                  <input
                    type="color"
                    value={settings.background.gradientEnd}
                    onChange={(e) =>
                      onSettingsChange({ background: { ...settings.background, gradientEnd: e.target.value } })
                    }
                    className="h-6 w-8 cursor-pointer bg-transparent"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {GRADIENT_BG_PRESETS.map((g) => (
                  <button
                    key={g.label}
                    onClick={() =>
                      onSettingsChange({
                        background: {
                          ...settings.background,
                          gradientStart: g.start,
                          gradientEnd: g.end,
                        },
                      })
                    }
                    className="group flex flex-col gap-1 rounded-md border border-[#232836] bg-[#141822] p-1 text-center hover:border-cyan-400/60"
                  >
                    <span
                      className="block h-5 w-full rounded-sm"
                      style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }}
                    />
                    <span className="text-[9px] text-[#9DA7B8] group-hover:text-white">{g.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {settings.background.mode === 'animated' && (
            <div className="grid grid-cols-2 gap-1.5">
              {ANIMATED_BG_OPTIONS.map((opt) => {
                const active = (settings.background.animatedStyle ?? 'aurora') === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() =>
                      onSettingsChange({
                        background: { ...settings.background, animatedStyle: opt.id },
                      })
                    }
                    className={`flex flex-col gap-1 rounded-lg border p-1.5 text-left transition-colors ${
                      active
                        ? 'border-cyan-400 bg-[#182131] text-white'
                        : 'border-[#232836] bg-[#141822] text-[#9DA7B8] hover:text-white'
                    }`}
                  >
                    <span
                      className="block h-6 w-full rounded-sm"
                      style={{ background: opt.preview }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[10px] font-medium">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {settings.background.mode === 'image' && (
            <div>
              <input
                ref={bgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) onUploadBgImage(f);
                }}
              />
              <button
                onClick={() => bgInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] py-2 text-xs text-[#C6CEDB] hover:border-cyan-400"
              >
                <Upload className="h-3.5 w-3.5" />
                {settings.background.imageUrl ? 'Trocar imagem de fundo' : 'Escolher imagem de fundo'}
              </button>
            </div>
          )}
        </section>

        <section className="space-y-3.5 p-4">
          <div>
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Transição padrão</h2>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
              {TRANSITION_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  onClick={() => onSettingsChange({ transitionTime: sec })}
                  className={`rounded-md py-1.5 font-mono text-xs tabular-nums transition-colors ${
                    settings.transitionTime === sec ? 'bg-[#22293A] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Duração padrão</h2>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
              {(Object.keys(DURATION_PRESETS) as (keyof typeof DURATION_PRESETS)[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => onSettingsChange({ durationMode: mode })}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    settings.durationMode === mode ? 'bg-[#22293A] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {DURATION_PRESETS[mode].label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Zoom Ken Burns</h2>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
              {(
                [
                  ['off', 'Off'],
                  ['soft', 'Suave'],
                  ['strong', 'Forte'],
                ] as [KenBurnsIntensity, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => onSettingsChange({ kenBurns: val })}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    settings.kenBurns === val ? 'bg-[#22293A] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (tab === 'foto') {
    if (!selectedPhoto) {
      return (
        <div className="p-6 text-center text-xs text-[#8B95A7]">
          Selecione ou importe uma foto ou vídeo na timeline para cortar, ajustar velocidade, filtros e transições.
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

    return (
      <div className="divide-y divide-[#1C212D]">
        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-white">
              {isVideo && <Film className="h-3.5 w-3.5 text-cyan-400" />}
              {isVideo ? 'Vídeo' : 'Foto'} {selectedIndex + 1} / {photoCount}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={onSplitClipAtPlayhead}
                title="Dividir clipe no cursor (S)"
                className="inline-flex items-center gap-1 rounded-md bg-[#171B26] px-2 py-1 text-[11px] text-[#C6CEDB] hover:bg-[#22293A]"
              >
                <Scissors className="h-3 w-3" />
                Dividir
              </button>
              <button
                onClick={() => onDuplicatePhoto(selectedIndex)}
                title="Duplicar clipe"
                className="rounded-md bg-[#171B26] p-1.5 text-[#8B95A7] hover:bg-[#22293A] hover:text-white"
              >
                <Copy className="h-3 w-3" />
              </button>
              <button
                onClick={() => onUpdatePhotoAdjustments(selectedIndex, { ...DEFAULT_PHOTO_ADJUSTMENTS })}
                title="Resetar ajustes visuais"
                className="rounded-md bg-[#171B26] p-1.5 text-[#8B95A7] hover:bg-[#22293A] hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <p className="truncate font-mono text-[11px] tabular-nums text-[#7E8799]">
            {selectedPhoto.naturalWidth}×{selectedPhoto.naturalHeight} · {effectiveDur.toFixed(1)}s na timeline
          </p>

          <div>
            <label className="mb-1 block text-xs text-[#8B95A7]">Legenda</label>
            <textarea
              rows={2}
              maxLength={120}
              value={selectedPhoto.caption}
              onChange={(e) => onUpdatePhotoCaption(selectedIndex, e.target.value)}
              placeholder={isVideo ? 'Escreva a legenda deste vídeo...' : 'Escreva a legenda desta foto...'}
              className="w-full resize-none rounded-lg border border-[#252B3A] bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder-[#555E70] outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {!isVideo ? (
              <div>
                <label className="mb-1 block text-xs text-[#8B95A7]">Duração</label>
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
                <label className="mb-1 block text-xs text-[#8B95A7]">Velocidade</label>
                <select
                  value={clipSpeed}
                  onChange={(e) =>
                    onUpdateClipProps(selectedIndex, { playbackSpeed: parseFloat(e.target.value) })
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
              <label className="mb-1 block text-xs text-[#8B95A7]">Transição entrada</label>
              <select
                value={adj.transitionIn}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, { transitionIn: e.target.value as TransitionType })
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

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#9DA7B8]">Duração desta transição</span>
              <span className="flex items-center gap-2 font-mono tabular-nums text-[#8B95A7]">
                {(adj.transitionDuration ?? settings.transitionTime).toFixed(2)}s
                {adj.transitionDuration !== undefined && (
                  <button
                    onClick={() => onUpdatePhotoAdjustments(selectedIndex, { transitionDuration: undefined })}
                    className="font-sans text-[10px] text-cyan-400 hover:text-cyan-300"
                  >
                    Padrão
                  </button>
                )}
              </span>
            </div>
            <input
              type="range"
              className="studio-slider w-full"
              min={0.15}
              max={1.5}
              step={0.05}
              value={adj.transitionDuration ?? settings.transitionTime}
              onChange={(e) =>
                onUpdatePhotoAdjustments(selectedIndex, {
                  transitionDuration: parseFloat(e.target.value),
                })
              }
            />
          </div>

          {photoCount > 1 && (
            <button
              onClick={() => onApplyTransitionToAll(selectedIndex)}
              className="w-full rounded-md border border-[#252B3A] bg-[#141822] py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
            >
              Aplicar transição a todos os clipes
            </button>
          )}
        </section>

        {isVideo && (
          <section className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#9DA7B8]">Corte de vídeo (Trim)</h2>
              <button
                onClick={() => onUpdateClipProps(selectedIndex, { trimStart: 0, trimEnd: srcDur })}
                title="Remover cortes"
                className="text-[11px] text-cyan-400 hover:text-cyan-300"
              >
                Restaurar
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C6CEDB]">Início</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">{trimStart.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={0}
                max={Math.max(0, srcDur - 0.3)}
                step={0.1}
                value={trimStart}
                onChange={(e) => {
                  const nextStart = parseFloat(e.target.value);
                  onUpdateClipProps(selectedIndex, {
                    trimStart: Math.min(nextStart, trimEnd - 0.3),
                  });
                }}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C6CEDB]">Fim</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">
                  {trimEnd.toFixed(1)}s / {srcDur.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={0.3}
                max={srcDur}
                step={0.1}
                value={trimEnd}
                onChange={(e) => {
                  const nextEnd = parseFloat(e.target.value);
                  onUpdateClipProps(selectedIndex, {
                    trimEnd: Math.max(nextEnd, trimStart + 0.3),
                  });
                }}
              />
            </div>

            <div className="space-y-2 border-t border-[#1D2230] pt-3">
              <label className="flex items-center justify-between text-xs text-[#C6CEDB]">
                <span>Áudio original do clipe</span>
                <input
                  type="checkbox"
                  checked={keepAudio}
                  onChange={(e) =>
                    onUpdateClipProps(selectedIndex, { keepOriginalAudio: e.target.checked })
                  }
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>

              {keepAudio && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        onUpdateClipProps(selectedIndex, { clipMuted: !selectedPhoto.clipMuted })
                      }
                      aria-label={selectedPhoto.clipMuted ? 'Ativar áudio do clipe' : 'Silenciar clipe'}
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
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#9DA7B8]">Fade in áudio</span>
                        <span className="font-mono tabular-nums text-[#8B95A7]">
                          {(selectedPhoto.audioFadeIn ?? 0).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        className="studio-slider w-full"
                        min={0}
                        max={2}
                        step={0.1}
                        value={selectedPhoto.audioFadeIn ?? 0}
                        onChange={(e) =>
                          onUpdateClipProps(selectedIndex, { audioFadeIn: parseFloat(e.target.value) })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#9DA7B8]">Fade out áudio</span>
                        <span className="font-mono tabular-nums text-[#8B95A7]">
                          {(selectedPhoto.audioFadeOut ?? 0).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        className="studio-slider w-full"
                        min={0}
                        max={2}
                        step={0.1}
                        value={selectedPhoto.audioFadeOut ?? 0}
                        onChange={(e) =>
                          onUpdateClipProps(selectedIndex, { audioFadeOut: parseFloat(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="space-y-2.5 p-4">
          <h2 className="text-xs font-semibold text-[#9DA7B8]">Fades do clipe (vídeo)</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#C6CEDB]">Entrada</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">
                  {(adj.fadeIn ?? 0).toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={0}
                max={2}
                step={0.1}
                value={adj.fadeIn ?? 0}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, { fadeIn: parseFloat(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#C6CEDB]">Saída</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">
                  {(adj.fadeOut ?? 0).toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={0}
                max={2}
                step={0.1}
                value={adj.fadeOut ?? 0}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, { fadeOut: parseFloat(e.target.value) })
                }
              />
            </div>
          </div>
        </section>

        <section className="space-y-2.5 p-4">
          <h2 className="text-xs font-semibold text-[#9DA7B8]">Filtros prontos</h2>
          <div className="grid grid-cols-3 gap-1.5">
            {PHOTO_FILTERS.map((f) => {
              const active = adj.filter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => onUpdatePhotoAdjustments(selectedIndex, { filter: f.id })}
                  className={`group flex flex-col overflow-hidden rounded-md border text-center transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-[#222836] bg-[#141822] text-[#8B95A7] hover:border-[#3A4560] hover:text-white'
                  }`}
                >
                  <div className="relative h-10 w-full overflow-hidden bg-[#0B0D12]">
                    {selectedPhoto?.thumbUrl ? (
                      <img
                        src={selectedPhoto.thumbUrl}
                        alt={f.label}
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
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C6CEDB]">Intensidade do filtro</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">
                  {adj.filterIntensity ?? 100}%
                </span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={0}
                max={100}
                value={adj.filterIntensity ?? 100}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, {
                    filterIntensity: parseInt(e.target.value, 10),
                  })
                }
              />
            </div>
          )}
        </section>

        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Ajustes básicos & cor</h2>
            <button
              onClick={() =>
                onUpdatePhotoAdjustments(selectedIndex, {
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
                })
              }
              className="text-[11px] text-cyan-400 hover:text-cyan-300"
            >
              Zerar
            </button>
          </div>
          {(
            [
              ['brightness', 'Brilho', 50, 160, 100, '%'],
              ['exposure', 'Exposição', -50, 50, 0, ''],
              ['contrast', 'Contraste', 50, 160, 100, '%'],
              ['highlights', 'Realces (Highlights)', -50, 50, 0, ''],
              ['shadows', 'Sombras (Shadows)', -50, 50, 0, ''],
              ['saturation', 'Saturação', 0, 200, 100, '%'],
              ['vibrance', 'Vibração', -100, 100, 0, ''],
              ['temperature', 'Temperatura', -50, 50, 0, ''],
              ['sharpen', 'Nitidez (Sharpen)', 0, 100, 0, '%'],
              ['sepia', 'Sépia', 0, 100, 0, '%'],
              ['hueRotate', 'Matiz (Hue)', -180, 180, 0, '°'],
              ['blur', 'Desfoque', 0, 20, 0, 'px'],
              ['opacity', 'Opacidade', 20, 100, 100, '%'],
            ] as const
          ).map(([key, label, min, max, fallback, unit]) => {
            const val = adj[key] ?? fallback;
            const signed =
              key === 'exposure' ||
              key === 'temperature' ||
              key === 'vibrance' ||
              key === 'shadows' ||
              key === 'highlights';
            const display = signed && val > 0 ? `+${val}${unit}` : `${val}${unit}`;
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#C6CEDB]">{label}</span>
                  <span className="font-mono tabular-nums text-[#8B95A7]">{display}</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={min}
                  max={max}
                  value={val}
                  onChange={(e) =>
                    onUpdatePhotoAdjustments(selectedIndex, { [key]: parseInt(e.target.value, 10) })
                  }
                />
              </div>
            );
          })}

          <div className="space-y-2.5 border-t border-[#1C212D] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#9DA7B8]">
                Color Grading (frio ↔ quente)
              </span>
              <button
                onClick={() =>
                  onUpdatePhotoAdjustments(selectedIndex, {
                    gradeShadowsTint: 0,
                    gradeMidtonesWarmth: 0,
                    gradeHighlightsTint: 0,
                  })
                }
                className="text-[10px] text-cyan-400 hover:text-cyan-300"
              >
                Zerar
              </button>
            </div>
            {(
              [
                ['gradeShadowsTint', 'Sombras'],
                ['gradeMidtonesWarmth', 'Médios'],
                ['gradeHighlightsTint', 'Realces'],
              ] as const
            ).map(([key, label]) => {
              const val = adj[key] ?? 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#C6CEDB]">{label}</span>
                    <span className="font-mono tabular-nums text-[#8B95A7]">
                      {val > 0 ? `+${val}` : val}
                    </span>
                  </div>
                  <input
                    type="range"
                    className="studio-slider w-full"
                    min={-50}
                    max={50}
                    value={val}
                    onChange={(e) =>
                      onUpdatePhotoAdjustments(selectedIndex, {
                        [key]: parseInt(e.target.value, 10),
                      })
                    }
                  />
                </div>
              );
            })}
          </div>

          {photoCount > 1 && (
            <button
              onClick={() => onApplyColorToAll(selectedIndex)}
              className="mt-1 w-full rounded-md border border-[#252B3A] bg-[#141822] py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
            >
              Aplicar cor a todos os clipes
            </button>
          )}
        </section>

        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Cortar (Crop) e enquadramento</h2>
            <button
              onClick={() =>
                onUpdatePhotoAdjustments(selectedIndex, {
                  cropZoom: 100,
                  cropAspect: 'free',
                  panX: 0,
                  panY: 0,
                })
              }
              className="text-[11px] text-cyan-400 hover:text-cyan-300"
            >
              Centralizar
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
            {CROP_ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  onUpdatePhotoAdjustments(selectedIndex, { cropAspect: opt.id as CropAspectPreset });
                  if (opt.id === '1:1' || opt.id === '9:16' || opt.id === '16:9') {
                    onSettingsChange({ aspectRatio: opt.id });
                  }
                }}
                className={`rounded-md py-1 font-mono text-[11px] tabular-nums transition-colors ${
                  (adj.cropAspect ?? 'free') === opt.id
                    ? 'bg-[#22293A] text-white'
                    : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#C6CEDB]">Zoom / Recorte</span>
              <span className="font-mono tabular-nums text-[#8B95A7]">{adj.cropZoom ?? 100}%</span>
            </div>
            <input
              type="range"
              className="studio-slider w-full"
              min={100}
              max={250}
              value={adj.cropZoom ?? 100}
              onChange={(e) =>
                onUpdatePhotoAdjustments(selectedIndex, { cropZoom: parseInt(e.target.value, 10) })
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#C6CEDB]">Posição X</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">{adj.panX ?? 0}%</span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={-100}
                max={100}
                value={adj.panX ?? 0}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, { panX: parseInt(e.target.value, 10) })
                }
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#C6CEDB]">Posição Y</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">{adj.panY ?? 0}%</span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={-100}
                max={100}
                value={adj.panY ?? 0}
                onChange={(e) =>
                  onUpdatePhotoAdjustments(selectedIndex, { panY: parseInt(e.target.value, 10) })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
            <button
              onClick={() => onUpdatePhotoAdjustments(selectedIndex, { fitMode: 'cover' })}
              className={`rounded-md py-1.5 text-xs font-medium ${
                adj.fitMode === 'cover' ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
              }`}
            >
              Preencher
            </button>
            <button
              onClick={() => onUpdatePhotoAdjustments(selectedIndex, { fitMode: 'blur-bg' })}
              className={`rounded-md py-1.5 text-xs font-medium ${
                adj.fitMode === 'blur-bg' ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
              }`}
            >
              Inteira (blur)
            </button>
          </div>

          {adj.fitMode === 'cover' && (
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
              {(
                [
                  ['top', 'Topo'],
                  ['center', 'Centro'],
                  ['bottom', 'Base'],
                ] as const
              ).map(([fp, label]) => (
                <button
                  key={fp}
                  onClick={() => onUpdatePhotoAdjustments(selectedIndex, { focalPoint: fp })}
                  className={`rounded-md py-1 text-xs ${
                    adj.focalPoint === fp ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {photoCount > 1 && (
            <button
              onClick={() => onApplyFitToAll(selectedIndex)}
              className="w-full rounded-md border border-[#252B3A] bg-[#141822] py-1.5 text-[11px] font-medium text-[#C6CEDB] transition-colors hover:border-cyan-400/60 hover:text-white"
            >
              Aplicar enquadramento a todos os clipes
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() =>
                onUpdatePhotoAdjustments(selectedIndex, {
                  rotation: ((adj.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#252B3A] bg-[#141822] py-2 text-xs text-[#C6CEDB] hover:border-cyan-400"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Girar ({adj.rotation}°)
            </button>
            <button
              onClick={() => onUpdatePhotoAdjustments(selectedIndex, { flipH: !adj.flipH })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs ${
                adj.flipH
                  ? 'border-cyan-400/60 bg-[#1B2231] text-white'
                  : 'border-[#252B3A] bg-[#141822] text-[#C6CEDB]'
              }`}
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              Espelhar
            </button>
          </div>

          <div className="space-y-2 border-t border-[#1C212D] pt-3">
            <h3 className="text-[11px] font-semibold text-[#9DA7B8]">
              Movimento do clipe (Keyframes)
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {MOTION_PRESET_OPTIONS.map((mp) => {
                const active = (adj.motionPreset ?? 'auto') === mp.id;
                return (
                  <button
                    key={mp.id}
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
        </section>
      </div>
    );
  }

  if (tab === 'texto') {
    const cs = settings.captionStyle;
    return (
      <div className="divide-y divide-[#1C212D]">
        <section className="space-y-2.5 p-4">
          <h2 className="text-xs font-semibold text-[#9DA7B8]">Identidade do vídeo</h2>
          <label className="flex items-center justify-between text-xs text-[#C6CEDB]">
            <span>Título superior</span>
            <input
              type="checkbox"
              checked={settings.showBrandTitle}
              onChange={(e) => onSettingsChange({ showBrandTitle: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
          <input
            type="text"
            maxLength={32}
            value={settings.brandTitle}
            onChange={(e) => onSettingsChange({ brandTitle: e.target.value })}
            placeholder="Título superior"
            className="w-full rounded-lg border border-[#252B3A] bg-[#0B0D12] px-3 py-1.5 font-display text-sm italic text-white outline-none focus:border-cyan-400"
          />

          <label className="flex items-center justify-between pt-1 text-xs text-[#C6CEDB]">
            <span>Assinatura neon inferior</span>
            <input
              type="checkbox"
              checked={settings.showProjectBadge}
              onChange={(e) => onSettingsChange({ showProjectBadge: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
          <input
            type="text"
            maxLength={32}
            value={settings.projectName}
            onChange={(e) => onSettingsChange({ projectName: e.target.value })}
            placeholder="Assinatura inferior"
            className="w-full rounded-lg border border-[#252B3A] bg-[#0B0D12] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />
        </section>

        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Estilo das legendas</h2>
            <input
              type="checkbox"
              checked={settings.showCaptions}
              onChange={(e) => onSettingsChange({ showCaptions: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
            {(
              [
                ['sans', 'Sans'],
                ['display', 'Serif'],
                ['mono', 'Mono'],
              ] as [CaptionFont, string][]
            ).map(([f, label]) => (
              <button
                key={f}
                onClick={() => onSettingsChange({ captionStyle: { ...cs, font: f } })}
                className={`rounded-md py-1 text-xs ${
                  cs.font === f ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
            {(
              [
                ['sm', 'Peq.'],
                ['md', 'Méd.'],
                ['lg', 'Grande'],
              ] as [CaptionSize, string][]
            ).map(([sz, label]) => (
              <button
                key={sz}
                onClick={() => onSettingsChange({ captionStyle: { ...cs, size: sz } })}
                className={`rounded-md py-1 text-xs ${
                  cs.size === sz ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
            {(
              [
                ['top', 'Topo'],
                ['center', 'Centro'],
                ['bottom', 'Base'],
              ] as [CaptionPosition, string][]
            ).map(([pos, label]) => (
              <button
                key={pos}
                onClick={() => onSettingsChange({ captionStyle: { ...cs, position: pos } })}
                className={`rounded-md py-1 text-xs ${
                  cs.position === pos ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={cs.animation}
              onChange={(e) =>
                onSettingsChange({ captionStyle: { ...cs, animation: e.target.value as CaptionAnimation } })
              }
              className="rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1.5 text-xs text-white outline-none"
            >
              <option value="none">Sem animação</option>
              <option value="fade">Fade suave</option>
              <option value="slide">Deslizar</option>
              <option value="typewriter">Máquina de escrever</option>
            </select>
            <div className="flex items-center justify-end gap-2">
              <input
                type="color"
                title="Cor do texto"
                value={cs.color}
                onChange={(e) => onSettingsChange({ captionStyle: { ...cs, color: e.target.value } })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
              <input
                type="color"
                title="Cor de fundo"
                value={cs.bgColor}
                onChange={(e) => onSettingsChange({ captionStyle: { ...cs, bgColor: e.target.value } })}
                className="h-7 w-9 cursor-pointer bg-transparent"
              />
            </div>
          </div>
        </section>

        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Intro e Outro (Imagens e textos)</h2>
          </div>

          <input
            ref={introImgInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onUploadIntroImage(f);
            }}
          />
          <input
            ref={outroImgInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onUploadOutroImage(f);
            }}
          />

          <label className="flex items-center justify-between text-xs text-[#C6CEDB]">
            <span>Cartão de abertura (Intro)</span>
            <input
              type="checkbox"
              checked={settings.intro.enabled}
              onChange={(e) => onSettingsChange({ intro: { ...settings.intro, enabled: e.target.checked } })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
          {settings.intro.enabled && (
            <div className="space-y-2.5 rounded-lg border border-[#222836] bg-[#131722] p-2.5">
              <div className="flex items-center gap-2">
                {settings.intro.imageUrl ? (
                  <img
                    src={settings.intro.imageUrl}
                    alt="Prévia da intro"
                    className="h-10 w-10 shrink-0 rounded-md border border-[#2A3244] object-cover"
                  />
                ) : null}
                <button
                  onClick={() => introImgInputRef.current?.click()}
                  className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-[#283142] bg-[#0B0D12] px-2.5 py-1.5 text-[11px] font-medium text-[#D8DEE9] hover:border-cyan-400/60 hover:text-white"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {settings.intro.imageUrl ? 'Trocar imagem da intro' : 'Escolher imagem da intro'}
                  </span>
                </button>
                {settings.intro.imageUrl && (
                  <button
                    onClick={() =>
                      onSettingsChange({ intro: { ...settings.intro, imageUrl: undefined } })
                    }
                    title="Remover imagem da intro"
                    aria-label="Remover imagem da intro"
                    className="shrink-0 rounded-md p-1.5 text-[#8B95A7] hover:bg-[#1E2433] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {settings.intro.imageUrl && (
                <>
                  <div className="grid grid-cols-2 gap-1 rounded-md bg-[#0B0D12] p-0.5">
                    {(
                      [
                        ['cover', 'Preencher'],
                        ['contain', 'Inteira'],
                      ] as const
                    ).map(([fit, label]) => (
                      <button
                        key={fit}
                        onClick={() =>
                          onSettingsChange({ intro: { ...settings.intro, imageFit: fit } })
                        }
                        className={`rounded py-1 text-[10px] font-medium ${
                          (settings.intro.imageFit ?? 'cover') === fit
                            ? 'bg-[#22293A] text-white'
                            : 'text-[#8B95A7]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#C6CEDB]">Opacidade da imagem</span>
                      <span className="font-mono tabular-nums text-[#8B95A7]">
                        {settings.intro.imageOpacity ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      className="studio-slider w-full"
                      min={10}
                      max={100}
                      value={settings.intro.imageOpacity ?? 100}
                      onChange={(e) =>
                        onSettingsChange({
                          intro: { ...settings.intro, imageOpacity: parseInt(e.target.value, 10) },
                        })
                      }
                    />
                  </div>
                  <label className="flex items-center justify-between text-[11px] text-[#C6CEDB]">
                    <span>Mostrar texto sobre a imagem</span>
                    <input
                      type="checkbox"
                      checked={settings.intro.showTextOverImage ?? true}
                      onChange={(e) =>
                        onSettingsChange({
                          intro: { ...settings.intro, showTextOverImage: e.target.checked },
                        })
                      }
                      className="h-3.5 w-3.5 accent-cyan-400"
                    />
                  </label>
                </>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#C6CEDB]">Duração da intro</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0.3}
                      max={15}
                      step={0.1}
                      value={Number(settings.intro.duration.toFixed(1))}
                      onChange={(e) => {
                        const raw = parseFloat(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        onSettingsChange({
                          intro: {
                            ...settings.intro,
                            duration: Math.max(0.3, Math.min(15, Math.round(raw * 10) / 10)),
                          },
                        });
                      }}
                      className="w-14 rounded border border-[#252B3A] bg-[#0B0D12] px-1.5 py-0.5 text-right font-mono text-[11px] tabular-nums text-white outline-none focus:border-cyan-400"
                    />
                    <span className="font-mono text-[10px] text-[#8B95A7]">s</span>
                  </div>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={0.3}
                  max={15}
                  step={0.1}
                  value={Math.max(0.3, Math.min(15, settings.intro.duration))}
                  onChange={(e) =>
                    onSettingsChange({
                      intro: { ...settings.intro, duration: parseFloat(e.target.value) },
                    })
                  }
                />
                <div className="grid grid-cols-6 gap-1">
                  {[1, 2, 3, 5, 8, 10].map((sec) => (
                    <button
                      key={sec}
                      onClick={() =>
                        onSettingsChange({
                          intro: { ...settings.intro, duration: sec },
                        })
                      }
                      className={`rounded py-1 font-mono text-[10px] tabular-nums transition-colors ${
                        Math.abs(settings.intro.duration - sec) < 0.05
                          ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                          : 'bg-[#0B0D12] text-[#8B95A7] hover:text-white'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                maxLength={32}
                value={settings.intro.title}
                onChange={(e) => onSettingsChange({ intro: { ...settings.intro, title: e.target.value } })}
                placeholder="Título de abertura"
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                maxLength={48}
                value={settings.intro.subtitle}
                onChange={(e) => onSettingsChange({ intro: { ...settings.intro, subtitle: e.target.value } })}
                placeholder="Subtítulo"
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          )}

          <label className="flex items-center justify-between pt-1 text-xs text-[#C6CEDB]">
            <span>Cartão final (Outro)</span>
            <input
              type="checkbox"
              checked={settings.showOutro}
              onChange={(e) => onSettingsChange({ showOutro: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>
          {settings.showOutro && (
            <div className="space-y-2.5 rounded-lg border border-[#222836] bg-[#131722] p-2.5">
              <div className="flex items-center gap-2">
                {settings.outroImageUrl ? (
                  <img
                    src={settings.outroImageUrl}
                    alt="Prévia da imagem final"
                    className="h-10 w-10 shrink-0 rounded-md border border-[#2A3244] object-cover"
                  />
                ) : null}
                <button
                  onClick={() => outroImgInputRef.current?.click()}
                  className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-[#283142] bg-[#0B0D12] px-2.5 py-1.5 text-[11px] font-medium text-[#D8DEE9] hover:border-cyan-400/60 hover:text-white"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {settings.outroImageUrl ? 'Trocar imagem final' : 'Escolher imagem final'}
                  </span>
                </button>
                {settings.outroImageUrl && (
                  <button
                    onClick={() => onSettingsChange({ outroImageUrl: undefined })}
                    title="Remover imagem final"
                    aria-label="Remover imagem final"
                    className="shrink-0 rounded-md p-1.5 text-[#8B95A7] hover:bg-[#1E2433] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {settings.outroImageUrl && (
                <>
                  <div className="grid grid-cols-2 gap-1 rounded-md bg-[#0B0D12] p-0.5">
                    {(
                      [
                        ['cover', 'Preencher'],
                        ['contain', 'Inteira'],
                      ] as const
                    ).map(([fit, label]) => (
                      <button
                        key={fit}
                        onClick={() => onSettingsChange({ outroImageFit: fit })}
                        className={`rounded py-1 text-[10px] font-medium ${
                          (settings.outroImageFit ?? 'cover') === fit
                            ? 'bg-[#22293A] text-white'
                            : 'text-[#8B95A7]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#C6CEDB]">Opacidade da imagem</span>
                      <span className="font-mono tabular-nums text-[#8B95A7]">
                        {settings.outroImageOpacity ?? 100}%
                      </span>
                    </div>
                    <input
                      type="range"
                      className="studio-slider w-full"
                      min={10}
                      max={100}
                      value={settings.outroImageOpacity ?? 100}
                      onChange={(e) =>
                        onSettingsChange({ outroImageOpacity: parseInt(e.target.value, 10) })
                      }
                    />
                  </div>
                  <label className="flex items-center justify-between text-[11px] text-[#C6CEDB]">
                    <span>Mostrar texto/moldura sobre a imagem</span>
                    <input
                      type="checkbox"
                      checked={settings.outroShowTextOverImage ?? true}
                      onChange={(e) =>
                        onSettingsChange({ outroShowTextOverImage: e.target.checked })
                      }
                      className="h-3.5 w-3.5 accent-cyan-400"
                    />
                  </label>
                </>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#C6CEDB]">Duração final</span>
                  <span className="font-mono tabular-nums text-[#8B95A7]">
                    {settings.outroDuration.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={0.5}
                  max={6}
                  step={0.1}
                  value={settings.outroDuration}
                  onChange={(e) =>
                    onSettingsChange({ outroDuration: parseFloat(e.target.value) })
                  }
                />
              </div>

              <input
                type="text"
                maxLength={28}
                value={settings.outroAuthor}
                onChange={(e) => onSettingsChange({ outroAuthor: e.target.value })}
                placeholder="Crédito final"
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          )}
        </section>

        <section className="space-y-2.5 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Textos / emojis livres</h2>
            <button
              onClick={() => addOverlay('Novo texto')}
              className="inline-flex items-center gap-1 rounded-md bg-[#1A202E] px-2 py-1 text-[11px] text-white hover:bg-[#242C3F]"
            >
              <Plus className="h-3 w-3" />
              Texto
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                onClick={() => addOverlay(em)}
                className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141822] text-sm hover:bg-[#22293A]"
              >
                {em}
              </button>
            ))}
          </div>

          {settings.overlays.length > 0 && (
            <div className="space-y-2 pt-1">
              {settings.overlays.map((ov) => (
                <div
                  key={ov.id}
                  onClick={() => onSelectOverlayId(ov.id)}
                  className={`space-y-1.5 rounded-lg border p-2 ${
                    selectedOverlayId === ov.id
                      ? 'border-cyan-400/60 bg-[#182030]'
                      : 'border-[#232836] bg-[#141822]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={ov.text}
                      onChange={(e) => updateOverlay(ov.id, { text: e.target.value })}
                      className="min-w-0 flex-1 rounded bg-[#0B0D12] px-2 py-1 text-xs text-white outline-none"
                    />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeOverlay(ov.id);
                      }}
                      className="rounded p-1 text-[#8B95A7] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={18}
                      max={110}
                      value={ov.size}
                      onChange={(e) => updateOverlay(ov.id, { size: parseInt(e.target.value, 10) })}
                      className="studio-slider flex-1"
                    />
                    <input
                      type="color"
                      value={ov.color}
                      onChange={(e) => updateOverlay(ov.id, { color: e.target.value })}
                      className="h-5 w-7 cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-[#788296]">Arraste os textos/emojis direto no preview.</p>
            </div>
          )}
        </section>

        <section className="space-y-2.5 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Marca d'água / Logo PNG</h2>
            <input
              type="checkbox"
              checked={settings.watermark.enabled}
              onChange={(e) => onSettingsChange({ watermark: { ...settings.watermark, enabled: e.target.checked } })}
              className="h-4 w-4 accent-cyan-400"
            />
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/webp,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onUploadWatermark(f);
            }}
          />
          <button
            onClick={() => logoInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] py-2 text-xs text-[#C6CEDB] hover:border-cyan-400"
          >
            <Upload className="h-3.5 w-3.5" />
            {settings.watermark.imageUrl ? 'Trocar logo PNG' : 'Carregar logo PNG'}
          </button>

          {settings.watermark.enabled && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
                {(
                  [
                    ['top-left', 'Sup. Esq.'],
                    ['top-right', 'Sup. Dir.'],
                    ['bottom-left', 'Inf. Esq.'],
                    ['bottom-right', 'Inf. Dir.'],
                  ] as [WatermarkCorner, string][]
                ).map(([c, label]) => (
                  <button
                    key={c}
                    onClick={() => onSettingsChange({ watermark: { ...settings.watermark, corner: c } })}
                    className={`rounded-md py-1 text-[11px] ${
                      settings.watermark.corner === c ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-[#8B95A7]">
                <span className="w-16">Opacidade</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={settings.watermark.opacity}
                  onChange={(e) =>
                    onSettingsChange({
                      watermark: { ...settings.watermark, opacity: parseInt(e.target.value, 10) },
                    })
                  }
                  className="studio-slider flex-1"
                />
                <span className="w-9 text-right font-mono tabular-nums">{settings.watermark.opacity}%</span>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (tab === 'efeitos') {
    const fx = settings.proEffects ?? DEFAULT_PRO_EFFECTS;
    return (
      <div className="divide-y divide-[#1C212D]">
        <section className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#9DA7B8]">Efeitos profissionais</h2>
            <button
              onClick={() => {
                updateProFx({ ...DEFAULT_PRO_EFFECTS });
                updateStyleOpt({ vignette: 0 });
              }}
              className="text-[11px] text-cyan-400 hover:text-cyan-300"
            >
              Zerar
            </button>
          </div>

          {/* Vignette synced to styleOptions.vignette */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#C6CEDB]">Vinheta</span>
              <span className="font-mono tabular-nums text-[#8B95A7]">
                {settings.styleOptions.vignette}%
              </span>
            </div>
            <input
              type="range"
              className="studio-slider w-full"
              min={0}
              max={80}
              value={settings.styleOptions.vignette}
              onChange={(e) => updateStyleOpt({ vignette: parseInt(e.target.value, 10) })}
            />
          </div>

          {(
            [
              ['portraitBlur', 'Desfoque de fundo (Retrato)'],
              ['tiltShift', 'Tilt-Shift (Miniatura)'],
              ['glow', 'Glow / Bloom'],
              ['grain', 'Grão / Ruído de filme'],
              ['duotone', 'Duotone'],
              ['chromatic', 'Glitch / Aberração cromática'],
              ['pixelate', 'Pixelizar'],
              ['posterize', 'Posterizar'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C6CEDB]">{label}</span>
                <span className="font-mono tabular-nums text-[#8B95A7]">{fx[key]}%</span>
              </div>
              <input
                type="range"
                className="studio-slider w-full"
                min={0}
                max={100}
                value={fx[key]}
                onChange={(e) => updateProFx({ [key]: parseInt(e.target.value, 10) })}
              />
            </div>
          ))}

          {fx.duotone > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center justify-between rounded-md bg-[#141822] px-2 py-1.5 text-[11px] text-[#C6CEDB]">
                <span>Sombras</span>
                <input
                  type="color"
                  value={fx.duotoneDark}
                  onChange={(e) => updateProFx({ duotoneDark: e.target.value })}
                  className="h-5 w-8 cursor-pointer bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between rounded-md bg-[#141822] px-2 py-1.5 text-[11px] text-[#C6CEDB]">
                <span>Luzes</span>
                <input
                  type="color"
                  value={fx.duotoneLight}
                  onChange={(e) => updateProFx({ duotoneLight: e.target.value })}
                  className="h-5 w-8 cursor-pointer bg-transparent"
                />
              </label>
            </div>
          )}
        </section>

        <section className="space-y-2 p-4">
          <h2 className="mb-2 text-xs font-semibold text-[#9DA7B8]">Atmosfera e sobreposições</h2>
          {EFFECT_OPTIONS.map((eff) => {
            const checked =
              settings.effects.includes(eff.id) ||
              (eff.id === 'particles' && settings.showParticles) ||
              (eff.id === 'ghosts' && settings.showGhosts);
            return (
              <label
                key={eff.id}
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                  checked
                    ? 'border-cyan-400/50 bg-[#182030] text-white'
                    : 'border-[#202634] bg-[#131722] text-[#A8B1C2] hover:border-[#323B52]'
                }`}
              >
                <span>{eff.label}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleEffect(eff.id)}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            );
          })}
        </section>
      </div>
    );
  }

  // Audio tab
  const aud = settings.audio;
  return (
    <div className="space-y-4 p-4">
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onUploadAudio(f);
        }}
      />

      <div>
        <h2 className="text-xs font-semibold text-[#9DA7B8]">Trilha sonora</h2>
        <button
          onClick={() => audioInputRef.current?.click()}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] px-3 py-3 text-xs font-medium text-[#D8DEE9] hover:border-cyan-400"
        >
          <Music className="h-4 w-4 text-cyan-400" />
          {audioTrack ? 'Trocar música (MP3/WAV/M4A)' : 'Importar música (MP3/WAV/M4A)'}
        </button>
      </div>

      {audioTrack && (
        <div className="space-y-4 rounded-xl border border-[#232938] bg-[#141822] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white">{audioTrack.name}</p>
              <p className="font-mono text-[11px] tabular-nums text-[#8B95A7]">
                {audioTrack.duration.toFixed(1)}s
              </p>
            </div>
            <button
              onClick={onRemoveAudio}
              title="Remover música"
              className="rounded p-1 text-[#8B95A7] hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Volume */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSettingsChange({ audio: { ...aud, muted: !aud.muted } })}
              className="rounded p-1 text-[#C6CEDB] hover:bg-[#22293A]"
            >
              {aud.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={aud.volume}
              onChange={(e) => onSettingsChange({ audio: { ...aud, volume: parseInt(e.target.value, 10) } })}
              className="studio-slider flex-1"
            />
            <span className="w-9 text-right font-mono text-xs tabular-nums text-[#9DA7B8]">{aud.volume}%</span>
          </div>

          {/* Trim */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-[#8B95A7]">Início (s)</label>
              <input
                type="number"
                min={0}
                max={Math.max(0, Math.floor(audioTrack.duration - 1))}
                step={0.5}
                value={aud.trimStart}
                onChange={(e) =>
                  onSettingsChange({ audio: { ...aud, trimStart: Math.max(0, parseFloat(e.target.value) || 0) } })
                }
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#8B95A7]">Fim (0 = total)</label>
              <input
                type="number"
                min={0}
                max={Math.ceil(audioTrack.duration)}
                step={0.5}
                value={aud.trimEnd}
                onChange={(e) =>
                  onSettingsChange({ audio: { ...aud, trimEnd: Math.max(0, parseFloat(e.target.value) || 0) } })
                }
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
          </div>

          {/* Fades */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-[#8B95A7]">Fade-in (s)</label>
              <input
                type="number"
                min={0}
                max={5}
                step={0.2}
                value={aud.fadeIn}
                onChange={(e) =>
                  onSettingsChange({ audio: { ...aud, fadeIn: Math.max(0, parseFloat(e.target.value) || 0) } })
                }
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[#8B95A7]">Fade-out (s)</label>
              <input
                type="number"
                min={0}
                max={5}
                step={0.2}
                value={aud.fadeOut}
                onChange={(e) =>
                  onSettingsChange({ audio: { ...aud, fadeOut: Math.max(0, parseFloat(e.target.value) || 0) } })
                }
                className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white"
              />
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-[#C6CEDB]">
            <span>Repetir em loop</span>
            <input
              type="checkbox"
              checked={aud.loop}
              onChange={(e) => onSettingsChange({ audio: { ...aud, loop: e.target.checked } })}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between gap-2 text-xs text-[#C6CEDB]">
            <span>Ducking automático (abaixar em vídeos)</span>
            <input
              type="checkbox"
              checked={Boolean(aud.autoDucking)}
              onChange={(e) =>
                onSettingsChange({ audio: { ...aud, autoDucking: e.target.checked } })
              }
              className="h-4 w-4 shrink-0 accent-cyan-400"
            />
          </label>

          <div>
            <label className="mb-1 block text-[11px] text-[#8B95A7]">
              Som nas transições (SFX)
            </label>
            <select
              value={aud.transitionSfx ?? 'none'}
              onChange={(e) =>
                onSettingsChange({
                  audio: { ...aud, transitionSfx: e.target.value as TransitionSfxType },
                })
              }
              className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            >
              {TRANSITION_SFX_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] text-[#8B95A7]">Visualizador de áudio</label>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
              {(
                [
                  ['none', 'Off'],
                  ['bars', 'Barras'],
                  ['pulse', 'Pulso'],
                ] as [AudioVisualizerStyle, string][]
              ).map(([vis, label]) => (
                <button
                  key={vis}
                  onClick={() => onSettingsChange({ audio: { ...aud, visualizer: vis } })}
                  className={`rounded-md py-1 text-xs ${
                    aud.visualizer === vis ? 'bg-[#22293A] text-white' : 'text-[#8B95A7]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={onSyncPhotosToBeats}
              disabled={photoCount === 0}
              className="w-full rounded-lg bg-cyan-500/90 py-2 text-xs font-semibold text-[#071016] transition-colors hover:bg-cyan-400 disabled:opacity-45"
            >
              Sincronizar cortes com a batida
            </button>
            <button
              onClick={onSyncPhotosToAudio}
              disabled={photoCount === 0}
              className="w-full rounded-lg bg-[#22293A] py-2 text-xs font-medium text-white transition-colors hover:bg-[#2C354C] disabled:opacity-45"
            >
              Distribuir fotos igualmente
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
