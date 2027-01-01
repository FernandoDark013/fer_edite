import React, { useMemo, useRef, useState } from 'react';
import { BookmarkPlus, RotateCcw, Trash2, Upload } from 'lucide-react';
import type {
  KenBurnsIntensity,
  PhotoAdjustments,
  PhotoItem,
  ProjectSettings,
  StyleVisualOptions,
  UserLookPreset,
  VisualStyle,
} from '../../types/editor';
import { DEFAULT_PHOTO_ADJUSTMENTS, DEFAULT_PRO_EFFECTS } from '../../types/editor';
import {
  ANIMATED_BG_OPTIONS,
  ASPECT_RATIO_OPTIONS,
  DURATION_PRESETS,
  GRADIENT_BG_PRESETS,
  PALETTES,
  SOLID_BG_PRESETS,
  STYLE_CATEGORIES,
  STYLE_OPTIONS,
  type StyleCategory,
  TRANSITION_OPTIONS,
} from '../../lib/palettes';
import { StylePreviewThumb } from '../StylePreviewThumb';
import {
  AccordionSection,
  SegmentedControl,
  StudioSlider,
} from './InspectorControls';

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

type StyleSectionId = 'estilos' | 'presets' | 'moldura' | 'formato' | 'fundo' | 'ritmo';

const DEFAULT_STYLE_OPTS: StyleVisualOptions = {
  frameGlow: 70,
  cornerRadius: 20,
  borderWidth: 3,
  vignette: 34,
};

interface StylePanelProps {
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
  selectedPhoto: PhotoItem | undefined;
  selectedIndex: number;
  onUpdatePhotoAdjustments: (index: number, patch: Partial<PhotoAdjustments>) => void;
  onUploadBgImage: (file: File) => void;
}

export const StylePanel = React.memo(function StylePanel({
  settings,
  onSettingsChange,
  selectedPhoto,
  selectedIndex,
  onUpdatePhotoAdjustments,
  onUploadBgImage,
}: StylePanelProps) {
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [styleCategory, setStyleCategory] = useState<StyleCategory>('todos');
  const [savedPresets, setSavedPresets] = useState<UserLookPreset[]>(loadSavedLookPresets);
  const [presetName, setPresetName] = useState('');
  const [openSections, setOpenSections] = useState<Record<StyleSectionId, boolean>>({
    estilos: true,
    presets: false,
    moldura: false,
    formato: true,
    fundo: false,
    ritmo: false,
  });

  const toggleSection = (id: StyleSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const updateStyleOpt = (patch: Partial<StyleVisualOptions>) => {
    onSettingsChange({ styleOptions: { ...settings.styleOptions, ...patch } });
  };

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

  const activePalette = PALETTES[settings.palette];
  const filteredStyles = useMemo(
    () =>
      styleCategory === 'todos'
        ? STYLE_OPTIONS
        : STYLE_OPTIONS.filter((s) => s.category === styleCategory),
    [styleCategory]
  );

  const activeStyleName = useMemo(
    () => STYLE_OPTIONS.find((s) => s.id === settings.visualStyle)?.name ?? '',
    [settings.visualStyle]
  );

  const so = settings.styleOptions;
  const styleOptChanged =
    so.frameGlow !== DEFAULT_STYLE_OPTS.frameGlow ||
    so.cornerRadius !== DEFAULT_STYLE_OPTS.cornerRadius ||
    so.borderWidth !== DEFAULT_STYLE_OPTS.borderWidth ||
    so.vignette !== DEFAULT_STYLE_OPTS.vignette;

  const bgModeLabels: Record<ProjectSettings['background']['mode'], string> = {
    palette: 'Paleta',
    solid: 'Cor',
    gradient: 'Degradê',
    animated: 'Animado',
    image: 'Imagem',
  };

  return (
    <div>
      <AccordionSection
        title="Estilo visual"
        open={openSections.estilos}
        onToggle={() => toggleSection('estilos')}
        meta={activeStyleName}
        metaActive
      >
        <button
          type="button"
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
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#283142] bg-[#131823] px-3 py-1.5 text-[11px] font-medium text-[#C6CEDB] whitespace-nowrap transition-colors hover:border-cyan-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
        >
          <RotateCcw className="h-3 w-3 shrink-0" />
          Só mídia (limpar efeitos)
        </button>

        <SegmentedControl
          options={STYLE_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
          value={styleCategory}
          onChange={setStyleCategory}
          columns={2}
          ariaLabel="Filtrar categoria de estilo"
        />

        <div className="grid grid-cols-2 gap-2">
          {filteredStyles.map((style) => {
            const active = settings.visualStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onSettingsChange({ visualStyle: style.id as VisualStyle })}
                title={style.description}
                className={`group flex flex-col gap-1.5 rounded-lg border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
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
      </AccordionSection>

      <AccordionSection
        title="Formato e paleta"
        open={openSections.formato}
        onToggle={() => toggleSection('formato')}
        meta={`${settings.aspectRatio} · ${activePalette.label}`}
      >
        <div className="space-y-2">
          <span className="block text-[11px] text-[#8B95A7]">Proporção</span>
          <SegmentedControl
            options={ASPECT_RATIO_OPTIONS.map((opt) => ({
              value: opt.id,
              label: opt.label,
              title: opt.hint,
            }))}
            value={settings.aspectRatio}
            onChange={(aspectRatio) => onSettingsChange({ aspectRatio })}
            columns={3}
            mono
            ariaLabel="Formato do vídeo"
          />
        </div>

        <div className="space-y-2">
          <span className="block text-[11px] text-[#8B95A7]">Paleta de cores</span>
          <div className="grid grid-cols-2 gap-1.5">
            {Object.values(PALETTES).map((pal) => (
              <button
                key={pal.id}
                type="button"
                onClick={() => onSettingsChange({ palette: pal.id })}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                  settings.palette === pal.id
                    ? 'border-cyan-400/60 bg-[#1B2231] text-white'
                    : 'border-[#232836] bg-[#141822] text-[#9DA7B8] hover:text-white'
                }`}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ background: pal.swatch }}
                  aria-hidden="true"
                />
                <span className="truncate">{pal.label}</span>
              </button>
            ))}
          </div>
        </div>
      </AccordionSection>

      <AccordionSection
        title="Moldura e acabamento"
        open={openSections.moldura}
        onToggle={() => toggleSection('moldura')}
        meta={styleOptChanged ? 'Personalizado' : 'Padrão'}
        metaActive={styleOptChanged}
        onReset={
          styleOptChanged ? () => updateStyleOpt(DEFAULT_STYLE_OPTS) : undefined
        }
      >
        <StudioSlider
          label="Brilho da moldura"
          value={so.frameGlow}
          defaultValue={DEFAULT_STYLE_OPTS.frameGlow}
          min={0}
          max={100}
          unit="%"
          onChange={(frameGlow) => updateStyleOpt({ frameGlow })}
        />
        <StudioSlider
          label="Cantos arredondados"
          value={so.cornerRadius}
          defaultValue={DEFAULT_STYLE_OPTS.cornerRadius}
          min={0}
          max={36}
          unit="px"
          onChange={(cornerRadius) => updateStyleOpt({ cornerRadius })}
        />
        <StudioSlider
          label="Espessura da borda"
          value={so.borderWidth}
          defaultValue={DEFAULT_STYLE_OPTS.borderWidth}
          min={0}
          max={10}
          unit="px"
          onChange={(borderWidth) => updateStyleOpt({ borderWidth })}
        />
        <StudioSlider
          label="Vinheta de borda"
          value={so.vignette}
          defaultValue={DEFAULT_STYLE_OPTS.vignette}
          min={0}
          max={80}
          unit="%"
          onChange={(vignette) => updateStyleOpt({ vignette })}
        />
      </AccordionSection>

      <AccordionSection
        title="Fundo do vídeo"
        open={openSections.fundo}
        onToggle={() => toggleSection('fundo')}
        meta={bgModeLabels[settings.background.mode]}
        metaActive={settings.background.mode !== 'palette'}
      >
        <SegmentedControl
          options={[
            { value: 'palette', label: 'Paleta' },
            { value: 'solid', label: 'Cor' },
            { value: 'gradient', label: 'Degradê' },
            { value: 'animated', label: 'Anim.' },
            { value: 'image', label: 'Foto' },
          ]}
          value={settings.background.mode}
          onChange={(mode) =>
            onSettingsChange({ background: { ...settings.background, mode } })
          }
          columns={5}
          size="xs"
          ariaLabel="Modo de fundo"
        />

        {settings.background.mode === 'solid' && (
          <div className="space-y-2.5">
            <label className="flex items-center justify-between text-xs text-[#C6CEDB]">
              <span>Cor personalizada</span>
              <input
                type="color"
                value={settings.background.solidColor}
                onChange={(e) =>
                  onSettingsChange({
                    background: { ...settings.background, solidColor: e.target.value },
                  })
                }
                className="h-7 w-12 cursor-pointer rounded border border-[#2C3446] bg-transparent"
              />
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {SOLID_BG_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    onSettingsChange({
                      background: { ...settings.background, solidColor: hex },
                    })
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
                    onSettingsChange({
                      background: { ...settings.background, gradientStart: e.target.value },
                    })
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
                    onSettingsChange({
                      background: { ...settings.background, gradientEnd: e.target.value },
                    })
                  }
                  className="h-6 w-8 cursor-pointer bg-transparent"
                />
              </label>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {GRADIENT_BG_PRESETS.map((g) => (
                <button
                  key={g.label}
                  type="button"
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
                  <span className="truncate text-[9px] text-[#9DA7B8] group-hover:text-white">
                    {g.label}
                  </span>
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
                  type="button"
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
              type="button"
              onClick={() => bgInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] py-2 text-xs text-[#C6CEDB] hover:border-cyan-400"
            >
              <Upload className="h-3.5 w-3.5" />
              {settings.background.imageUrl
                ? 'Trocar imagem de fundo'
                : 'Escolher imagem de fundo'}
            </button>
          </div>
        )}
      </AccordionSection>

      <AccordionSection
        title="Ritmo e transição padrão"
        open={openSections.ritmo}
        onToggle={() => toggleSection('ritmo')}
        meta={`${settings.transitionTime}s · ${DURATION_PRESETS[settings.durationMode].label}`}
      >
        <div className="space-y-1.5">
          <span className="block text-[11px] text-[#8B95A7]">Transição padrão</span>
          <SegmentedControl
            options={TRANSITION_OPTIONS.map((sec) => ({ value: sec, label: `${sec}s` }))}
            value={settings.transitionTime}
            onChange={(transitionTime) => onSettingsChange({ transitionTime })}
            columns={3}
            mono
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] text-[#8B95A7]">Duração padrão</span>
          <SegmentedControl
            options={(Object.keys(DURATION_PRESETS) as (keyof typeof DURATION_PRESETS)[]).map(
              (mode) => ({
                value: mode,
                label: DURATION_PRESETS[mode].label,
              })
            )}
            value={settings.durationMode}
            onChange={(durationMode) => onSettingsChange({ durationMode })}
            columns={3}
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] text-[#8B95A7]">Zoom Ken Burns</span>
          <SegmentedControl
            options={[
              { value: 'off' as KenBurnsIntensity, label: 'Off' },
              { value: 'soft' as KenBurnsIntensity, label: 'Suave' },
              { value: 'strong' as KenBurnsIntensity, label: 'Forte' },
            ]}
            value={settings.kenBurns}
            onChange={(kenBurns) => onSettingsChange({ kenBurns })}
            columns={3}
          />
        </div>
      </AccordionSection>

      <AccordionSection
        title="Meus presets salvos"
        open={openSections.presets}
        onToggle={() => toggleSection('presets')}
        meta={savedPresets.length > 0 ? String(savedPresets.length) : undefined}
        metaActive={savedPresets.length > 0}
      >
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
            type="button"
            onClick={saveCurrentLookPreset}
            title="Salvar estilo, cor, efeitos e transição atuais"
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-cyan-500/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#071016] whitespace-nowrap transition-colors hover:bg-cyan-400"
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
                  type="button"
                  onClick={() => applyLookPreset(preset)}
                  className="min-w-0 flex-1 text-left text-xs font-medium text-[#D8DEE9] transition-colors hover:text-cyan-300"
                >
                  <span className="block truncate">{preset.name}</span>
                </button>
                <button
                  type="button"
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
      </AccordionSection>
    </div>
  );
});
