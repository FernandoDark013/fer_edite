import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Image as ImageIcon, Loader2, Film, X } from 'lucide-react';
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

  if (!open) return null;

  const mp4Ok = isMp4ExportSupported();
  const webmOk = isWebmFallbackSupported();
  const dims = getCanvasDimensions(aspectRatio, config.resolution);
  const estFrames = Math.max(1, Math.ceil(durationSec * config.fps));
  const estSizeMb = estimateExportSizeMb(
    dims.width,
    dims.height,
    config,
    durationSec,
    hasAudioTrack && config.includeAudio
  );
  const isBusy =
    progress.status === 'preparing' ||
    progress.status === 'rendering' ||
    progress.status === 'finalizing';

  const handleFormat = (format: ExportFormat) => {
    onConfigChange({ ...config, format });
  };

  const handleResolution = (resolution: ResolutionPreset) => {
    onConfigChange({ ...config, resolution });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#282F3E] bg-[#12151D] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="export-modal-title" className="text-lg font-semibold text-white">
              Exportar vídeo
            </h2>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#8B95A7]">
              {photoCount} clipe{photoCount === 1 ? '' : 's'} · {durationSec.toFixed(1)}s · {dims.width}×{dims.height}
            </p>
          </div>
          {!isBusy && (
            <button
              onClick={onClose}
              aria-label="Fechar janela de exportação"
              className="rounded-lg p-1.5 text-[#8B95A7] transition-colors hover:bg-[#1E2433] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {!isBusy && progress.status !== 'done' && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
            <button
              onClick={() => setExportTab('video')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
                exportTab === 'video' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Vídeo (MP4/WebM)
            </button>
            <button
              onClick={() => setExportTab('image')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
                exportTab === 'image' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Foto (PNG/JPG)
            </button>
          </div>
        )}

        {!isBusy && progress.status !== 'done' && exportTab === 'image' && (
          <div className="mt-5 space-y-5">
            <div>
              <label className="text-xs font-medium text-[#9DA7B8]">Formato da imagem</label>
              <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B0D12] p-1">
                <button
                  onClick={() => setImgFormat('png')}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                    imgFormat === 'png' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  PNG (Sem perda)
                </button>
                <button
                  onClick={() => setImgFormat('jpeg')}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                    imgFormat === 'jpeg' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  JPG (Compacto)
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[#9DA7B8]">Resolução</label>
              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B0D12] p-1">
                <button
                  onClick={() => setImgRes('720p')}
                  className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    imgRes === '720p' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  720p
                </button>
                <button
                  onClick={() => setImgRes('1080p')}
                  className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    imgRes === '1080p' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  1080p HD
                </button>
                <button
                  onClick={() => setImgRes('4k')}
                  className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    imgRes === '4k' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  4K
                </button>
              </div>
            </div>

            {imgFormat === 'jpeg' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#9DA7B8]">Qualidade JPG</span>
                  <span className="font-mono tabular-nums text-white">{imgQuality}%</span>
                </div>
                <input
                  type="range"
                  className="studio-slider w-full"
                  min={20}
                  max={100}
                  value={imgQuality}
                  onChange={(e) => setImgQuality(parseInt(e.target.value, 10))}
                />
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={onClose}
                className="flex-1 rounded-lg bg-[#1A1F2B] px-4 py-2.5 text-sm font-medium text-[#C6CEDB] transition-colors hover:bg-[#242B3B]"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  onExportImage({
                    format: imgFormat,
                    resolution: imgRes,
                    quality: imgQuality / 100,
                  });
                  onClose();
                }}
                disabled={photoCount === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-45"
              >
                <Download className="h-4 w-4" />
                Baixar {imgFormat === 'jpeg' ? 'JPG' : 'PNG'}
              </button>
            </div>
          </div>
        )}

        {!isBusy && progress.status !== 'done' && exportTab === 'video' && (
          <div className="mt-5 space-y-5">
            <div>
              <label className="text-xs font-medium text-[#9DA7B8]">Formato de arquivo</label>
              <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B0D12] p-1">
                <button
                  onClick={() => handleFormat('mp4')}
                  disabled={!mp4Ok}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                    config.format === 'mp4'
                      ? 'bg-[#222838] text-white'
                      : 'text-[#8B95A7] hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
                  }`}
                >
                  MP4 (H.264)
                </button>
                <button
                  onClick={() => handleFormat('webm')}
                  disabled={!webmOk}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                    config.format === 'webm'
                      ? 'bg-[#222838] text-white'
                      : 'text-[#8B95A7] hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
                  }`}
                >
                  WebM (Fallback)
                </button>
              </div>
              {!mp4Ok && (
                <p className="mt-2 text-xs text-amber-400">
                  WebCodecs H.264 indisponível. Usando WebM automaticamente.
                </p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-[#9DA7B8]">Resolução</label>
              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B0D12] p-1">
                <button
                  onClick={() => handleResolution('720p')}
                  className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    config.resolution === '720p' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  720p
                </button>
                <button
                  onClick={() => handleResolution('1080p')}
                  className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    config.resolution === '1080p' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  1080p HD
                </button>
                <button
                  onClick={() => handleResolution('4k')}
                  className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                    config.resolution === '4k' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  4K Ultra
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[#9DA7B8]">Taxa de quadros</label>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
                  {([24, 30, 60] as const).map((fps) => (
                    <button
                      key={fps}
                      onClick={() => onConfigChange({ ...config, fps })}
                      className={`rounded-md px-1.5 py-2 font-mono text-xs tabular-nums transition-colors ${
                        config.fps === fps ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                      }`}
                    >
                      {fps}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#9DA7B8]">Qualidade</label>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-[#0B0D12] p-1">
                  <button
                    onClick={() => onConfigChange({ ...config, quality: 'standard' })}
                    className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                      config.quality === 'standard' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                    }`}
                  >
                    Padrão
                  </button>
                  <button
                    onClick={() => onConfigChange({ ...config, quality: 'high' })}
                    className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                      config.quality === 'high' ? 'bg-[#222838] text-white' : 'text-[#8B95A7] hover:text-white'
                    }`}
                  >
                    Alta
                  </button>
                </div>
              </div>
            </div>

            {hasAudioTrack && (
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#232938] bg-[#0F1219] px-3 py-2.5 text-xs text-[#D8DEE9]">
                <span>Incluir áudio no vídeo</span>
                <input
                  type="checkbox"
                  checked={config.includeAudio}
                  onChange={(e) => onConfigChange({ ...config, includeAudio: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            )}

            {progress.status === 'error' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{progress.message}</span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#222734] pt-4 text-xs text-[#8B95A7]">
              <span className="font-mono tabular-nums">
                {estFrames} quadros · ~{estSizeMb.toFixed(1)} MB
              </span>
              <span>Processamento local</span>
            </div>

            <div className="flex gap-2.5">
              <button
                onClick={onClose}
                className="flex-1 rounded-lg bg-[#1A1F2B] px-4 py-2.5 text-sm font-medium text-[#C6CEDB] transition-colors hover:bg-[#242B3B]"
              >
                Cancelar
              </button>
              <button
                onClick={onStartExport}
                disabled={photoCount === 0 || (!mp4Ok && !webmOk)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Download className="h-4 w-4" />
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
