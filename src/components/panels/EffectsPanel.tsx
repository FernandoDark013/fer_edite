import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  EffectId,
  ProEffectsSettings,
  ProjectSettings,
  StyleVisualOptions,
} from '../../types/editor';
import { DEFAULT_PRO_EFFECTS } from '../../types/editor';
import { EFFECT_OPTIONS } from '../../lib/palettes';
import {
  AccordionSection,
  normalizeSearch,
  StudioSlider,
  ToggleRow,
} from './InspectorControls';

type EffectsSectionId = 'pro' | 'atmosfera';

interface EffectsPanelProps {
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
}

export const EffectsPanel = React.memo(function EffectsPanel({
  settings,
  onSettingsChange,
}: EffectsPanelProps) {
  const [effectQuery, setEffectQuery] = useState('');
  const [onlyActiveEffects, setOnlyActiveEffects] = useState(false);
  const [openSections, setOpenSections] = useState<Record<EffectsSectionId, boolean>>({
    pro: true,
    atmosfera: true,
  });

  const toggleSection = (id: EffectsSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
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

  const fx = settings.proEffects ?? DEFAULT_PRO_EFFECTS;

  const activeProCount = [
    settings.styleOptions.vignette > 0,
    fx.portraitBlur > 0,
    fx.tiltShift > 0,
    fx.glow > 0,
    fx.grain > 0,
    fx.duotone > 0,
    fx.chromatic > 0,
    fx.pixelate > 0,
    fx.posterize > 0,
  ].filter(Boolean).length;

  const isEffectChecked = (id: EffectId) =>
    settings.effects.includes(id) ||
    (id === 'particles' && settings.showParticles) ||
    (id === 'ghosts' && settings.showGhosts);

  const activeAtmosphereCount = useMemo(
    () => EFFECT_OPTIONS.filter((eff) => isEffectChecked(eff.id)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.effects, settings.showParticles, settings.showGhosts]
  );

  const filteredEffects = useMemo(() => {
    const q = normalizeSearch(effectQuery.trim());
    return EFFECT_OPTIONS.filter((eff) => {
      if (onlyActiveEffects && !isEffectChecked(eff.id)) return false;
      if (q && !normalizeSearch(eff.label).includes(q)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectQuery, onlyActiveEffects, settings.effects, settings.showParticles, settings.showGhosts]);

  return (
    <div>
      <AccordionSection
        title="Efeitos profissionais"
        open={openSections.pro}
        onToggle={() => toggleSection('pro')}
        meta={activeProCount > 0 ? `${activeProCount} ativo(s)` : undefined}
        metaActive={activeProCount > 0}
        onReset={
          activeProCount > 0
            ? () => {
                onSettingsChange({
                  proEffects: { ...DEFAULT_PRO_EFFECTS },
                  styleOptions: { ...settings.styleOptions, vignette: 0 },
                });
              }
            : undefined
        }
        resetLabel="Zerar efeitos"
      >
        <StudioSlider
          label="Vinheta"
          value={settings.styleOptions.vignette}
          defaultValue={0}
          min={0}
          max={80}
          unit="%"
          onChange={(vignette) => updateStyleOpt({ vignette })}
        />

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
          <StudioSlider
            key={key}
            label={label}
            value={fx[key]}
            defaultValue={0}
            min={0}
            max={100}
            unit="%"
            onChange={(val) => updateProFx({ [key]: val })}
          />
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
      </AccordionSection>

      <AccordionSection
        title="Atmosfera e sobreposições"
        open={openSections.atmosfera}
        onToggle={() => toggleSection('atmosfera')}
        meta={
          activeAtmosphereCount > 0 ? `${activeAtmosphereCount} ativo(s)` : undefined
        }
        metaActive={activeAtmosphereCount > 0}
        onReset={
          activeAtmosphereCount > 0
            ? () =>
                onSettingsChange({
                  effects: [],
                  showParticles: false,
                  showGhosts: false,
                })
            : undefined
        }
        resetLabel="Limpar atmosfera"
      >
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2 text-[#6F798D]" />
            <input
              type="text"
              value={effectQuery}
              onChange={(e) => setEffectQuery(e.target.value)}
              placeholder="Filtrar efeitos..."
              aria-label="Filtrar efeitos atmosféricos"
              className="w-full rounded-md border border-[#232938] bg-[#0B0D12] py-1 pr-6 pl-7 text-[11px] text-white placeholder-[#5D677B] outline-none focus:border-cyan-400"
            />
            {effectQuery && (
              <button
                type="button"
                onClick={() => setEffectQuery('')}
                aria-label="Limpar busca"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-[#788296] hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOnlyActiveEffects((v) => !v)}
            className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
              onlyActiveEffects
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-[#232938] bg-[#0B0D12] text-[#8B95A7] hover:text-white'
            }`}
          >
            Ativos
          </button>
        </div>

        {filteredEffects.length === 0 ? (
          <p className="py-3 text-center text-[11px] text-[#6F798D]">
            Nenhum efeito corresponde ao filtro.
          </p>
        ) : (
          <div className="space-y-1.5">
            {filteredEffects.map((eff) => {
              const checked = isEffectChecked(eff.id);
              return (
                <div
                  key={eff.id}
                  className={`rounded-lg border px-3 py-2 transition-colors ${
                    checked
                      ? 'border-cyan-400/50 bg-[#182030]'
                      : 'border-[#202634] bg-[#131722] hover:border-[#323B52]'
                  }`}
                >
                  <ToggleRow
                    label={eff.label}
                    checked={checked}
                    onChange={() => toggleEffect(eff.id)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </AccordionSection>
    </div>
  );
});
