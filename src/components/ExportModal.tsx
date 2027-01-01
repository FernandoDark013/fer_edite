import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  ExportConfig,
  ExportFormat,
  ExportProgress,
  ImageExportFormat,
  ResolutionPreset,
} from '../types/editor';
import { getCanvasDimensions } from '../lib/palettes';
import {
  estimateExportSizeMb,
  isMp4ExportSupported,
  isWebmFallbackSupported,
} from '../lib/exporter';
import { SegmentedControl, StudioSlider, ToggleRow } from './panels/InspectorControls';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  aspectRatio: AspectRatio;
  durationSec: number;
  photoCount: number;
  hasAudioTrack: boolean;
  config: ExportConfig;
  onConfigChange: (next: ExportConfig) => void;
  progress: ExportProgress;
  onStartExport: () => void;
  onCancelExport: () => void;
  onExportImage: (opts: {
    format: ImageExportFormat;
    resolution: ResolutionPreset;
    quality: number;
  }) => void;
}

export function ExportModal({
  open,
  onClose,
  aspectRatio,
  durationSec,
  photoCount,
  hasAudioTrack,
  config,
  onConfigChange,
  progress,
  onStartExport,
  onCancelExport,
  onExportImage,
}: ExportModalProps) {
  const [exportTab, setExportTab] = useState<'video' | 'image'>('video');
  const [imgFormat, setImgFormat] = useState<ImageExportFormat>('png');
  const [imgRes, setImgRes] = useState<ResolutionPreset>('1080p');
  const [imgQuality, setImgQuality] = useState(92);

  const isBusy =
    progress.status === 'preparing' ||
    progress.status === 'rendering' ||
    progress.status === 'finalizing';

  useEffect(() => {
    if (!open || isBusy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isBusy, onClose]);

  const mp4Ok = useMemo(() => (open ? isMp4ExportSupported() : false), [open]);
  const webmOk = useMemo(() => (open ? isWebmFallbackSupported() : false), [open]);

  if (!open) return null;

  const activeRes = exportTab === 'image' ? imgRes : config.resolution;
  const dims = getCanvasDimensions(aspectRatio, activeRes);
  const estFrames = Math.max(1, Math.ceil(durationSec * config.fps));
  const estSizeMb = estimateExportSizeMb(
    dims.width,
    dims.height,
    config,
    durationSec,
    hasAudioTrack && config.includeAudio
  );

  const handleFormat = (format: ExportFormat) => {
    if (format === 'mp4' && !mp4Ok) return;
    if (format === 'webm' && !webmOk) return;
    onConfigChange({ ...config, format });
  };

  return (
    <div
      onClick={() => {
        if (!isBusy) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-[#282F3E] bg-[#12151D] p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="export-modal-title" className="text-lg font-semibold text-white">
              {exportTab === 'image' ? 'Exportar foto' : 'Exportar vídeo'}
            </h2>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#8B95A7]">
              {photoCount} clipe{photoCount === 1 ? '' : 's'} · {durationSec.toFixed(1)}s ·{' '}
              {dims.width}×{dims.height}
            </p>
          </div>
          {!isBusy && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de exportação"
              className="rounded-lg p-1.5 text-[#8B95A7] transition-colors hover:bg-[#1E2433] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {!isBusy && progress.status !== 'done' && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
            <button
              type="button"
              onClick={() => setExportTab('video')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                exportTab === 'video'
                  ? 'bg-[#222838] text-white'
                  : 'text-[#8B95A7] hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5 shrink-0" />
              Vídeo (MP4/WebM)
            </button>
            <button
              type="button"
              onClick={() => setExportTab('image')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                exportTab === 'image'
                  ? 'bg-[#222838] text-white'
                  : 'text-[#8B95A7] hover:text-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              Foto (PNG/JPG)
            </button>
          </div>
        )}

        {!isBusy && progress.status !== 'done' && exportTab === 'image' && (
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#9DA7B8]">
                Formato da imagem
              </span>
              <SegmentedControl
                options={[
                  { value: 'png' as ImageExportFormat, label: 'PNG (Sem perda)' },
                  { value: 'jpeg' as ImageExportFormat, label: 'JPG (Compacto)' },
                ]}
                value={imgFormat}
                onChange={setImgFormat}
                columns={2}
                ariaLabel="Formato da imagem"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#9DA7B8]">Resolução</span>
              <SegmentedControl
                options={[
                  { value: '720p' as ResolutionPreset, label: '720p' },
                  { value: '1080p' as ResolutionPreset, label: '1080p HD' },
                  { value: '4k' as ResolutionPreset, label: '4K' },
                ]}
                value={imgRes}
                onChange={setImgRes}
                columns={3}
                ariaLabel="Resolução da imagem"
              />
            </div>

            {imgFormat === 'jpeg' && (
              <StudioSlider
                label="Qualidade JPG"
                value={imgQuality}
                defaultValue={92}
                min={20}
                max={100}
                unit="%"
                onChange={setImgQuality}
              />
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg bg-[#1A1F2B] px-4 py-2.5 text-sm font-medium text-[#C6CEDB] transition-colors hover:bg-[#242B3B]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportImage({
                    format: imgFormat,
                    resolution: imgRes,
                    quality: imgQuality / 100,
                  });
                  onClose();
                }}
                disabled={photoCount === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-rose-500 disabled:opacity-45"
              >
                <Download className="h-4 w-4 shrink-0" />
                Baixar {imgFormat === 'jpeg' ? 'JPG' : 'PNG'}
              </button>
            </div>
          </div>
        )}

        {!isBusy && progress.status !== 'done' && exportTab === 'video' && (
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#9DA7B8]">
                Formato de arquivo
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
                <button
                  type="button"
                  onClick={() => handleFormat('mp4')}
                  disabled={!mp4Ok}
                  className={`rounded-md px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    config.format === 'mp4'
                      ? 'bg-[#22293A] text-white'
                      : 'text-[#8B95A7] hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
                  }`}
                >
                  MP4 (H.264)
                </button>
                <button
                  type="button"
                  onClick={() => handleFormat('webm')}
                  disabled={!webmOk}
                  className={`rounded-md px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    config.format === 'webm'
                      ? 'bg-[#22293A] text-white'
                      : 'text-[#8B95A7] hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
                  }`}
                >
                  WebM (Fallback)
                </button>
              </div>
              {!mp4Ok && (
                <p className="text-xs text-amber-400">
                  WebCodecs H.264 indisponível. Usando WebM automaticamente.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#9DA7B8]">Resolução</span>
              <SegmentedControl
                options={[
                  { value: '720p' as ResolutionPreset, label: '720p' },
                  { value: '1080p' as ResolutionPreset, label: '1080p HD' },
                  { value: '4k' as ResolutionPreset, label: '4K Ultra' },
                ]}
                value={config.resolution}
                onChange={(resolution) => onConfigChange({ ...config, resolution })}
                columns={3}
                ariaLabel="Resolução do vídeo"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#9DA7B8]">
                  Taxa de quadros
                </span>
                <SegmentedControl
                  options={[
                    { value: 24 as 24 | 30 | 60, label: '24' },
                    { value: 30 as 24 | 30 | 60, label: '30' },
                    { value: 60 as 24 | 30 | 60, label: '60' },
                  ]}
                  value={config.fps}
                  onChange={(fps) => onConfigChange({ ...config, fps })}
                  columns={3}
                  mono
                  ariaLabel="Taxa de quadros"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#9DA7B8]">Qualidade</span>
                <SegmentedControl
                  options={[
                    { value: 'standard' as 'standard' | 'high', label: 'Padrão' },
                    { value: 'high' as 'standard' | 'high', label: 'Alta' },
                  ]}
                  value={config.quality}
                  onChange={(quality) => onConfigChange({ ...config, quality })}
                  columns={2}
                  ariaLabel="Qualidade de exportação"
                />
              </div>
            </div>

            {hasAudioTrack && (
              <div className="rounded-lg border border-[#232938] bg-[#0F1219] px-3 py-2.5">
                <ToggleRow
                  label="Incluir áudio no vídeo"
                  checked={config.includeAudio}
                  onChange={(includeAudio) => onConfigChange({ ...config, includeAudio })}
                />
              </div>
            )}

            {progress.status === 'error' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{progress.message}</span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#222734] pt-3.5 text-xs text-[#8B95A7]">
              <span className="font-mono tabular-nums">
                {estFrames} quadros · ~{estSizeMb.toFixed(1)} MB
              </span>
              <span>Processamento local</span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg bg-[#1A1F2B] px-4 py-2.5 text-sm font-medium text-[#C6CEDB] transition-colors hover:bg-[#242B3B]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onStartExport}
                disabled={photoCount === 0 || (!mp4Ok && !webmOk)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Download className="h-4 w-4 shrink-0" />
                Iniciar
              </button>
            </div>
          </div>
        )}

        {isBusy && (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-2.5 text-sm text-[#D8DEE9]">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
              <span>{progress.message}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E2433]">
              <div
                className="h-full bg-cyan-400 transition-[width] duration-150"
                style={{ width: `${Math.max(2, Math.min(100, progress.percent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-xs tabular-nums text-[#8B95A7]">
              <span>
                {progress.currentFrame} / {progress.totalFrames} quadros
              </span>
              <span>{progress.percent}%</span>
            </div>
            <button
              type="button"
              onClick={onCancelExport}
              className="mt-2 w-full rounded-lg border border-[#30384B] bg-[#1A1F2B] px-4 py-2.5 text-sm font-medium text-[#D8DEE9] transition-colors hover:bg-[#252C3E]"
            >
              Cancelar exportação
            </button>
          </div>
        )}

        {progress.status === 'done' && (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="font-medium text-white">Download iniciado</p>
                <p className="mt-1 font-mono text-xs tabular-nums text-emerald-200/90">
                  {progress.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-[#222838] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2C3448]"
            >
              Concluir
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
