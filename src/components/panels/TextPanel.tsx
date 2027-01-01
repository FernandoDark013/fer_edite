import React, { useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import type {
  CaptionAnimation,
  CaptionFont,
  CaptionPosition,
  CaptionSize,
  ProjectSettings,
  TextOverlayItem,
  WatermarkCorner,
} from '../../types/editor';
import { QUICK_EMOJIS } from '../../lib/palettes';
import {
  AccordionSection,
  SegmentedControl,
  StudioSlider,
  ToggleRow,
} from './InspectorControls';

type TextSectionId = 'identidade' | 'legendas' | 'introOutro' | 'livres' | 'marca';

interface TextPanelProps {
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
  onUploadWatermark: (file: File) => void;
  onUploadIntroImage: (file: File) => void;
  onUploadOutroImage: (file: File) => void;
  selectedOverlayId: string | null;
  onSelectOverlayId: (id: string | null) => void;
}

export const TextPanel = React.memo(function TextPanel({
  settings,
  onSettingsChange,
  onUploadWatermark,
  onUploadIntroImage,
  onUploadOutroImage,
  selectedOverlayId,
  onSelectOverlayId,
}: TextPanelProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const introImgInputRef = useRef<HTMLInputElement | null>(null);
  const outroImgInputRef = useRef<HTMLInputElement | null>(null);

  const [openSections, setOpenSections] = useState<Record<TextSectionId, boolean>>({
    identidade: true,
    legendas: true,
    introOutro: false,
    livres: false,
    marca: false,
  });

  const toggleSection = (id: TextSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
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

  const cs = settings.captionStyle;
  const introOutroCount =
    (settings.intro.enabled ? 1 : 0) + (settings.showOutro ? 1 : 0);

  return (
    <div>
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

      <AccordionSection
        title="Identidade do vídeo"
        open={openSections.identidade}
        onToggle={() => toggleSection('identidade')}
        meta={
          settings.showBrandTitle || settings.showProjectBadge ? 'Ativo' : 'Oculto'
        }
        metaActive={settings.showBrandTitle || settings.showProjectBadge}
      >
        <ToggleRow
          label="Título superior"
          checked={settings.showBrandTitle}
          onChange={(showBrandTitle) => onSettingsChange({ showBrandTitle })}
        />
        {settings.showBrandTitle && (
          <input
            type="text"
            maxLength={32}
            value={settings.brandTitle}
            onChange={(e) => onSettingsChange({ brandTitle: e.target.value })}
            placeholder="Título superior"
            className="w-full rounded-lg border border-[#252B3A] bg-[#0B0D12] px-3 py-1.5 font-display text-sm italic text-white outline-none focus:border-cyan-400"
          />
        )}

        <ToggleRow
          label="Assinatura neon inferior"
          checked={settings.showProjectBadge}
          onChange={(showProjectBadge) => onSettingsChange({ showProjectBadge })}
        />
        {settings.showProjectBadge && (
          <input
            type="text"
            maxLength={32}
            value={settings.projectName}
            onChange={(e) => onSettingsChange({ projectName: e.target.value })}
            placeholder="Assinatura inferior"
            className="w-full rounded-lg border border-[#252B3A] bg-[#0B0D12] px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />
        )}
      </AccordionSection>

      <AccordionSection
        title="Estilo das legendas"
        open={openSections.legendas}
        onToggle={() => toggleSection('legendas')}
        meta={settings.showCaptions ? 'Ativo' : 'Oculto'}
        metaActive={settings.showCaptions}
      >
        <ToggleRow
          label="Exibir legendas"
          checked={settings.showCaptions}
          onChange={(showCaptions) => onSettingsChange({ showCaptions })}
        />

        <SegmentedControl
          options={[
            { value: 'sans' as CaptionFont, label: 'Sans' },
            { value: 'display' as CaptionFont, label: 'Serif' },
            { value: 'mono' as CaptionFont, label: 'Mono' },
          ]}
          value={cs.font}
          onChange={(font) => onSettingsChange({ captionStyle: { ...cs, font } })}
          columns={3}
        />

        <SegmentedControl
          options={[
            { value: 'sm' as CaptionSize, label: 'Peq.' },
            { value: 'md' as CaptionSize, label: 'Méd.' },
            { value: 'lg' as CaptionSize, label: 'Grande' },
          ]}
          value={cs.size}
          onChange={(size) => onSettingsChange({ captionStyle: { ...cs, size } })}
          columns={3}
        />

        <SegmentedControl
          options={[
            { value: 'top' as CaptionPosition, label: 'Topo' },
            { value: 'center' as CaptionPosition, label: 'Centro' },
            { value: 'bottom' as CaptionPosition, label: 'Base' },
          ]}
          value={cs.position}
          onChange={(position) =>
            onSettingsChange({ captionStyle: { ...cs, position } })
          }
          columns={3}
        />

        <div className="grid grid-cols-2 gap-2">
          <select
            value={cs.animation}
            onChange={(e) =>
              onSettingsChange({
                captionStyle: { ...cs, animation: e.target.value as CaptionAnimation },
              })
            }
            className="rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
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
              onChange={(e) =>
                onSettingsChange({ captionStyle: { ...cs, color: e.target.value } })
              }
              className="h-7 w-9 cursor-pointer bg-transparent"
            />
            <input
              type="color"
              title="Cor de fundo"
              value={cs.bgColor}
              onChange={(e) =>
                onSettingsChange({ captionStyle: { ...cs, bgColor: e.target.value } })
              }
              className="h-7 w-9 cursor-pointer bg-transparent"
            />
          </div>
        </div>
      </AccordionSection>

      <AccordionSection
        title="Intro e Outro"
        open={openSections.introOutro}
        onToggle={() => toggleSection('introOutro')}
        meta={introOutroCount > 0 ? `${introOutroCount} ativo(s)` : 'Off'}
        metaActive={introOutroCount > 0}
      >
        <ToggleRow
          label="Cartão de abertura (Intro)"
          checked={settings.intro.enabled}
          onChange={(enabled) =>
            onSettingsChange({ intro: { ...settings.intro, enabled } })
          }
        />
        {settings.intro.enabled && (
          <div className="space-y-2.5 rounded-lg border border-[#222836] bg-[#131722] p-2.5">
            <div className="flex items-center gap-2">
              {settings.intro.imageUrl && (
                <img
                  src={settings.intro.imageUrl}
                  alt="Prévia da intro"
                  className="h-10 w-10 shrink-0 rounded-md border border-[#2A3244] object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => introImgInputRef.current?.click()}
                className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-[#283142] bg-[#0B0D12] px-2.5 py-1.5 text-[11px] font-medium text-[#D8DEE9] hover:border-cyan-400/60 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {settings.intro.imageUrl ? 'Trocar imagem' : 'Imagem da intro'}
                </span>
              </button>
              {settings.intro.imageUrl && (
                <button
                  type="button"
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
                <SegmentedControl
                  options={[
                    { value: 'cover', label: 'Preencher' },
                    { value: 'contain', label: 'Inteira' },
                  ]}
                  value={settings.intro.imageFit ?? 'cover'}
                  onChange={(imageFit) =>
                    onSettingsChange({ intro: { ...settings.intro, imageFit } })
                  }
                  columns={2}
                  size="xs"
                />
                <StudioSlider
                  label="Opacidade da imagem"
                  value={settings.intro.imageOpacity ?? 100}
                  defaultValue={100}
                  min={10}
                  max={100}
                  unit="%"
                  compact
                  onChange={(imageOpacity) =>
                    onSettingsChange({ intro: { ...settings.intro, imageOpacity } })
                  }
                />
                <ToggleRow
                  label="Texto sobre a imagem"
                  checked={settings.intro.showTextOverImage ?? true}
                  compact
                  onChange={(showTextOverImage) =>
                    onSettingsChange({ intro: { ...settings.intro, showTextOverImage } })
                  }
                />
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
                    type="button"
                    onClick={() =>
                      onSettingsChange({ intro: { ...settings.intro, duration: sec } })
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
              onChange={(e) =>
                onSettingsChange({ intro: { ...settings.intro, title: e.target.value } })
              }
              placeholder="Título de abertura"
              className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              maxLength={48}
              value={settings.intro.subtitle}
              onChange={(e) =>
                onSettingsChange({ intro: { ...settings.intro, subtitle: e.target.value } })
              }
              placeholder="Subtítulo"
              className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>
        )}

        <div className="border-t border-[#1C212D] pt-2.5">
          <ToggleRow
            label="Cartão final (Outro)"
            checked={settings.showOutro}
            onChange={(showOutro) => onSettingsChange({ showOutro })}
          />
        </div>
        {settings.showOutro && (
          <div className="space-y-2.5 rounded-lg border border-[#222836] bg-[#131722] p-2.5">
            <div className="flex items-center gap-2">
              {settings.outroImageUrl && (
                <img
                  src={settings.outroImageUrl}
                  alt="Prévia da imagem final"
                  className="h-10 w-10 shrink-0 rounded-md border border-[#2A3244] object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => outroImgInputRef.current?.click()}
                className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md border border-[#283142] bg-[#0B0D12] px-2.5 py-1.5 text-[11px] font-medium text-[#D8DEE9] hover:border-cyan-400/60 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {settings.outroImageUrl ? 'Trocar imagem' : 'Imagem final'}
                </span>
              </button>
              {settings.outroImageUrl && (
                <button
                  type="button"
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
                <SegmentedControl
                  options={[
                    { value: 'cover', label: 'Preencher' },
                    { value: 'contain', label: 'Inteira' },
                  ]}
                  value={settings.outroImageFit ?? 'cover'}
                  onChange={(outroImageFit) => onSettingsChange({ outroImageFit })}
                  columns={2}
                  size="xs"
                />
                <StudioSlider
                  label="Opacidade da imagem"
                  value={settings.outroImageOpacity ?? 100}
                  defaultValue={100}
                  min={10}
                  max={100}
                  unit="%"
                  compact
                  onChange={(outroImageOpacity) => onSettingsChange({ outroImageOpacity })}
                />
                <ToggleRow
                  label="Texto sobre a imagem"
                  checked={settings.outroShowTextOverImage ?? true}
                  compact
                  onChange={(outroShowTextOverImage) =>
                    onSettingsChange({ outroShowTextOverImage })
                  }
                />
              </>
            )}

            <StudioSlider
              label="Duração final"
              value={settings.outroDuration}
              min={0.5}
              max={6}
              step={0.1}
              decimals={1}
              unit="s"
              compact
              onChange={(outroDuration) => onSettingsChange({ outroDuration })}
            />

            <input
              type="text"
              maxLength={28}
              value={settings.outroAuthor}
              onChange={(e) => onSettingsChange({ outroAuthor: e.target.value })}
              placeholder="Crédito final"
              className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>
        )}
      </AccordionSection>

      <AccordionSection
        title="Textos e emojis livres"
        open={openSections.livres}
        onToggle={() => toggleSection('livres')}
        meta={settings.overlays.length > 0 ? String(settings.overlays.length) : undefined}
        metaActive={settings.overlays.length > 0}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#788296]">Arraste direto no preview</span>
          <button
            type="button"
            onClick={() => addOverlay('Novo texto')}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#1A202E] px-2.5 py-1 text-[11px] font-medium text-white whitespace-nowrap hover:bg-[#242C3F]"
          >
            <Plus className="h-3 w-3" />
            Texto
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {QUICK_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => addOverlay(em)}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141822] text-sm transition-colors hover:bg-[#22293A]"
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
                    className="min-w-0 flex-1 rounded bg-[#0B0D12] px-2 py-1 text-xs text-white outline-none focus:ring-1 focus:ring-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeOverlay(ov.id);
                    }}
                    aria-label="Remover texto"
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
                    onChange={(e) =>
                      updateOverlay(ov.id, { size: parseInt(e.target.value, 10) })
                    }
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
          </div>
        )}
      </AccordionSection>

      <AccordionSection
        title="Marca d'água / Logo"
        open={openSections.marca}
        onToggle={() => toggleSection('marca')}
        meta={settings.watermark.enabled ? 'Ativo' : 'Off'}
        metaActive={settings.watermark.enabled}
      >
        <ToggleRow
          label="Exibir logo PNG"
          checked={settings.watermark.enabled}
          onChange={(enabled) =>
            onSettingsChange({ watermark: { ...settings.watermark, enabled } })
          }
        />
        <button
          type="button"
          onClick={() => logoInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] py-2 text-xs text-[#C6CEDB] hover:border-cyan-400"
        >
          <Upload className="h-3.5 w-3.5" />
          {settings.watermark.imageUrl ? 'Trocar logo PNG' : 'Carregar logo PNG'}
        </button>

        {settings.watermark.enabled && (
          <div className="space-y-2.5">
            <SegmentedControl
              options={[
                { value: 'top-left' as WatermarkCorner, label: 'Sup. Esq.' },
                { value: 'top-right' as WatermarkCorner, label: 'Sup. Dir.' },
                { value: 'bottom-left' as WatermarkCorner, label: 'Inf. Esq.' },
                { value: 'bottom-right' as WatermarkCorner, label: 'Inf. Dir.' },
              ]}
              value={settings.watermark.corner}
              onChange={(corner) =>
                onSettingsChange({ watermark: { ...settings.watermark, corner } })
              }
              columns={2}
              size="xs"
            />
            <StudioSlider
              label="Opacidade"
              value={settings.watermark.opacity}
              min={10}
              max={100}
              unit="%"
              compact
              onChange={(opacity) =>
                onSettingsChange({ watermark: { ...settings.watermark, opacity } })
              }
            />
          </div>
        )}
      </AccordionSection>
    </div>
  );
});
