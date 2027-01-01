import React, { useRef, useState } from 'react';
import { Music, Trash2, Volume2, VolumeX } from 'lucide-react';
import type {
  AudioVisualizerStyle,
  LoadedAudioTrack,
  ProjectSettings,
  TransitionSfxType,
} from '../../types/editor';
import { TRANSITION_SFX_OPTIONS } from '../../lib/palettes';
import {
  AccordionSection,
  SegmentedControl,
  ToggleRow,
} from './InspectorControls';

type AudioSectionId = 'trilha' | 'mix' | 'sync';

interface AudioPanelProps {
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
  photoCount: number;
  audioTrack: LoadedAudioTrack | null;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onSyncPhotosToAudio: () => void;
  onSyncPhotosToBeats: () => void;
}

export const AudioPanel = React.memo(function AudioPanel({
  settings,
  onSettingsChange,
  photoCount,
  audioTrack,
  onUploadAudio,
  onRemoveAudio,
  onSyncPhotosToAudio,
  onSyncPhotosToBeats,
}: AudioPanelProps) {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [openSections, setOpenSections] = useState<Record<AudioSectionId, boolean>>({
    trilha: true,
    mix: true,
    sync: true,
  });

  const toggleSection = (id: AudioSectionId) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const aud = settings.audio;

  return (
    <div>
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

      <AccordionSection
        title="Trilha sonora"
        open={openSections.trilha}
        onToggle={() => toggleSection('trilha')}
        meta={audioTrack ? `${audioTrack.duration.toFixed(1)}s` : 'Sem áudio'}
        metaActive={Boolean(audioTrack)}
      >
        <button
          type="button"
          onClick={() => audioInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#2C3446] bg-[#141822] px-3 py-3 text-xs font-medium text-[#D8DEE9] transition-colors hover:border-cyan-400"
        >
          <Music className="h-4 w-4 text-cyan-400" />
          {audioTrack ? 'Trocar música (MP3/WAV/M4A)' : 'Importar música (MP3/WAV/M4A)'}
        </button>

        {audioTrack && (
          <div className="space-y-3 rounded-lg border border-[#232938] bg-[#141822] p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-white">{audioTrack.name}</p>
                <p className="font-mono text-[11px] tabular-nums text-[#8B95A7]">
                  {audioTrack.duration.toFixed(1)}s
                </p>
              </div>
              <button
                type="button"
                onClick={onRemoveAudio}
                title="Remover música"
                aria-label="Remover música"
                className="rounded p-1 text-[#8B95A7] hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSettingsChange({ audio: { ...aud, muted: !aud.muted } })}
                aria-label={aud.muted ? 'Ativar trilha' : 'Silenciar trilha'}
                className="rounded p-1 text-[#C6CEDB] hover:bg-[#22293A]"
              >
                {aud.muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={aud.volume}
                onChange={(e) =>
                  onSettingsChange({
                    audio: { ...aud, volume: parseInt(e.target.value, 10) },
                  })
                }
                className="studio-slider flex-1"
              />
              <span className="w-9 text-right font-mono text-xs tabular-nums text-[#9DA7B8]">
                {aud.volume}%
              </span>
            </div>
          </div>
        )}
      </AccordionSection>

      {audioTrack && (
        <>
          <AccordionSection
            title="Corte, fades e mixagem"
            open={openSections.mix}
            onToggle={() => toggleSection('mix')}
            meta={aud.autoDucking ? 'Ducking' : `${aud.fadeIn}/${aud.fadeOut}s`}
            metaActive={Boolean(aud.autoDucking)}
          >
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
                    onSettingsChange({
                      audio: {
                        ...aud,
                        trimStart: Math.max(0, parseFloat(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white outline-none focus:border-cyan-400"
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
                    onSettingsChange({
                      audio: {
                        ...aud,
                        trimEnd: Math.max(0, parseFloat(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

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
                    onSettingsChange({
                      audio: {
                        ...aud,
                        fadeIn: Math.max(0, parseFloat(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white outline-none focus:border-cyan-400"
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
                    onSettingsChange({
                      audio: {
                        ...aud,
                        fadeOut: Math.max(0, parseFloat(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#252B3A] bg-[#0B0D12] px-2 py-1 font-mono text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <ToggleRow
              label="Repetir em loop"
              checked={aud.loop}
              onChange={(loop) => onSettingsChange({ audio: { ...aud, loop } })}
            />

            <ToggleRow
              label="Ducking automático"
              description="Abaixa a trilha quando houver áudio de vídeo"
              checked={Boolean(aud.autoDucking)}
              onChange={(autoDucking) =>
                onSettingsChange({ audio: { ...aud, autoDucking } })
              }
            />

            <div>
              <label className="mb-1 block text-[11px] text-[#8B95A7]">
                Som nas transições (SFX)
              </label>
              <select
                value={aud.transitionSfx ?? 'none'}
                onChange={(e) =>
                  onSettingsChange({
                    audio: {
                      ...aud,
                      transitionSfx: e.target.value as TransitionSfxType,
                    },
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
          </AccordionSection>

          <AccordionSection
            title="Visualizador e sincronia"
            open={openSections.sync}
            onToggle={() => toggleSection('sync')}
            meta={aud.visualizer !== 'none' ? aud.visualizer : undefined}
            metaActive={aud.visualizer !== 'none'}
          >
            <div className="space-y-1.5">
              <span className="block text-[11px] text-[#8B95A7]">Visualizador de áudio</span>
              <SegmentedControl
                options={[
                  { value: 'none' as AudioVisualizerStyle, label: 'Off' },
                  { value: 'bars' as AudioVisualizerStyle, label: 'Barras' },
                  { value: 'pulse' as AudioVisualizerStyle, label: 'Pulso' },
                ]}
                value={aud.visualizer}
                onChange={(visualizer) =>
                  onSettingsChange({ audio: { ...aud, visualizer } })
                }
                columns={3}
              />
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onSyncPhotosToBeats}
                disabled={photoCount === 0}
                className="w-full rounded-lg bg-cyan-500/90 py-2 text-xs font-semibold text-[#071016] transition-colors hover:bg-cyan-400 disabled:opacity-45"
              >
                Sincronizar cortes com a batida
              </button>
              <button
                type="button"
                onClick={onSyncPhotosToAudio}
                disabled={photoCount === 0}
                className="w-full rounded-lg bg-[#22293A] py-2 text-xs font-medium text-white transition-colors hover:bg-[#2C354C] disabled:opacity-45"
              >
                Distribuir fotos igualmente
              </button>
            </div>
          </AccordionSection>
        </>
      )}
    </div>
  );
});
