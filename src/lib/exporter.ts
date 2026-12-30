import {
  AudioBufferSource,
  BufferTarget,
  canEncodeAudio,
  CanvasSource,
  Mp4OutputFormat,
  Output,
} from 'mediabunny';
import type {
  ExportConfig,
  ExportProgress,
  ImageExportFormat,
  PhotoItem,
  ProjectSettings,
} from '../types/editor';
import { type ClipAudioMixEntry, renderMixedProjectAudio } from './audio';
import { getCanvasDimensions } from './palettes';
import { type RenderAssets, renderFrameAtTime } from './renderer';
import { buildTimelineSegments, getClipSourceTime, getSlideState, getTotalDuration } from './timeline';

function seekVideoForFrame(video: HTMLVideoElement, targetSec: number): Promise<void> {
  return new Promise((resolve) => {
    const dur = video.duration || 0;
    const clamped = Math.max(0, Math.min(targetSec, Math.max(0, dur - 0.02)));
    if (Math.abs(video.currentTime - clamped) < 0.025 && video.readyState >= 2) {
      resolve();
      return;
    }
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };
    const timer = window.setTimeout(done, 450);
    video.addEventListener(
      'seeked',
      () => {
        window.clearTimeout(timer);
        done();
      },
      { once: true }
    );
    try {
      video.pause();
      video.currentTime = clamped;
    } catch {
      window.clearTimeout(timer);
      done();
    }
  });
}

async function syncVideosAtTime(
  photos: PhotoItem[],
  settings: ProjectSettings,
  t: number
): Promise<void> {
  const hasAnyVideo = photos.some((p) => p.mediaType === 'video' && p.videoEl);
  if (!hasAnyVideo) return;
  const state = getSlideState(t, photos, settings);
  if (state.isIntro || state.isOutro) return;

  const jobs: Promise<void>[] = [];
  const active = photos[state.currentPhotoIndex];
  if (active?.mediaType === 'video' && active.videoEl) {
    jobs.push(seekVideoForFrame(active.videoEl, getClipSourceTime(active, state.timeInPhoto)));
  }
  if (state.inTransition) {
    const fromClip = photos[state.fromIndex];
    if (fromClip?.mediaType === 'video' && fromClip.videoEl && state.fromIndex !== state.currentPhotoIndex) {
      const endLocal = getClipSourceTime(fromClip, Math.max(0, fromClip.sourceDuration ?? 0));
      jobs.push(seekVideoForFrame(fromClip.videoEl, endLocal));
    }
    const toClip = photos[state.toIndex];
    if (toClip?.mediaType === 'video' && toClip.videoEl && state.toIndex !== state.currentPhotoIndex) {
      jobs.push(seekVideoForFrame(toClip.videoEl, getClipSourceTime(toClip, 0)));
    }
  }
  if (jobs.length > 0) await Promise.all(jobs);
}

function buildClipAudioEntries(photos: PhotoItem[], settings: ProjectSettings): ClipAudioMixEntry[] {
  const { segments } = buildTimelineSegments(photos, settings);
  const entries: ClipAudioMixEntry[] = [];
  for (const seg of segments) {
    const clip = photos[seg.photoIndex];
    if (
      clip?.mediaType === 'video' &&
      clip.audioBuffer &&
      (clip.keepOriginalAudio ?? true) &&
      !clip.clipMuted &&
      (clip.clipVolume ?? 100) > 0
    ) {
      entries.push({
        buffer: clip.audioBuffer,
        startAt: seg.holdStart,
        duration: seg.holdDuration,
        sourceStart: clip.trimStart ?? 0,
        playbackSpeed: clip.playbackSpeed ?? 1,
        volume: Math.max(0, Math.min(1.5, (clip.clipVolume ?? 100) / 100)),
        fadeIn: clip.audioFadeIn ?? 0.04,
        fadeOut: clip.audioFadeOut ?? 0.04,
      });
    }
  }
  return entries;
}

export function isMp4ExportSupported(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

export function isWebmFallbackSupported(): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  );
}

function sanitizeFileName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'ursinho-arts';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 120000);
}

function computeBitrate(
  width: number,
  height: number,
  quality: ExportConfig['quality'],
  fps: ExportConfig['fps'] = 30
): number {
  const pixels = width * height;
  const base = pixels >= 1920 * 1080 ? 6_000_000 : pixels >= 1080 * 1080 ? 4_200_000 : 2_800_000;
  const fpsMul = fps === 60 ? 1.25 : fps === 24 ? 0.92 : 1;
  const qMul = quality === 'high' ? 1.45 : 1;
  return Math.round(base * qMul * fpsMul);
}

export function estimateExportSizeMb(
  width: number,
  height: number,
  config: ExportConfig,
  durationSec: number,
  includeAudio: boolean
): number {
  if (durationSec <= 0) return 0;
  const videoBps = computeBitrate(width, height, config.quality, config.fps);
  const audioBps = includeAudio ? 128_000 : 0;
  const containerOverhead = 1.04;
  return ((videoBps + audioBps) * durationSec * containerOverhead) / (8 * 1024 * 1024);
}

export function downloadEditedImage(
  photos: PhotoItem[],
  settings: ProjectSettings,
  assets: RenderAssets,
  timeSec: number,
  options: {
    format: ImageExportFormat;
    resolution: '720p' | '1080p' | '4k';
    quality: number; // 0.1..1
  }
): void {
  const { width, height } = getCanvasDimensions(settings.aspectRatio, options.resolution);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  renderFrameAtTime(ctx, width, height, timeSec, photos, settings, assets);
  const mime = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = options.format === 'jpeg' ? 'jpg' : 'png';
  const q = Math.max(0.1, Math.min(1, options.quality));
  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      const slug = sanitizeFileName(settings.projectName || settings.brandTitle);
      triggerDownload(blob, `${slug}-editado-${settings.aspectRatio.replace(':', 'x')}.${ext}`);
    },
    mime,
    options.format === 'jpeg' ? q : undefined
  );
}

export function downloadSnapshotPng(
  photos: PhotoItem[],
  settings: ProjectSettings,
  assets: RenderAssets,
  timeSec: number,
  resolution: '720p' | '1080p' = '1080p'
): void {
  downloadEditedImage(photos, settings, assets, timeSec, {
    format: 'png',
    resolution,
    quality: 1,
  });
}

export async function exportVideo(
  photos: PhotoItem[],
  settings: ProjectSettings,
  assets: RenderAssets,
  config: ExportConfig,
  onProgress: (progress: ExportProgress) => void,
  signal: AbortSignal
): Promise<void> {
  if (photos.length === 0) {
    throw new Error('Importe pelo menos uma foto antes de exportar.');
  }

  const duration = getTotalDuration(photos, settings);
  const { width, height } = getCanvasDimensions(settings.aspectRatio, config.resolution);
  const fps = config.fps;
  const totalFrames = Math.max(1, Math.ceil(duration * fps));
  const bitrate = computeBitrate(width, height, config.quality, fps);
  const baseName = `${sanitizeFileName(settings.projectName || settings.brandTitle)}-${settings.visualStyle}-${settings.aspectRatio.replace(':', 'x')}`;
  const clipAudioEntries = buildClipAudioEntries(photos, settings);
  const hasSfx = (settings.audio.transitionSfx ?? 'none') !== 'none' && photos.length >= 2;
  const hasAudio =
    config.includeAudio &&
    ((Boolean(assets.audioTrack) && settings.audio.enabled && !settings.audio.muted) ||
      clipAudioEntries.length > 0 ||
      hasSfx);

  if (config.format === 'mp4' && isMp4ExportSupported()) {
    await exportMp4WithMediabunny({
      photos,
      settings,
      assets,
      hasAudio,
      width,
      height,
      fps,
      totalFrames,
      duration,
      bitrate,
      filename: `${baseName}.mp4`,
      onProgress,
      signal,
    });
    return;
  }

  if (isWebmFallbackSupported()) {
    await exportWebmWithMediaRecorder({
      photos,
      settings,
      assets,
      hasAudio,
      width,
      height,
      fps,
      totalFrames,
      duration,
      bitrate,
      filename: `${baseName}.webm`,
      onProgress,
      signal,
    });
    return;
  }

  throw new Error(
    'Seu navegador não suporta exportação MP4 (WebCodecs) nem WebM (MediaRecorder). Use Chrome, Edge ou Safari recente.'
  );
}

interface InternalExportArgs {
  photos: PhotoItem[];
  settings: ProjectSettings;
  assets: RenderAssets;
  hasAudio: boolean;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  duration: number;
  bitrate: number;
  filename: string;
  onProgress: (progress: ExportProgress) => void;
  signal: AbortSignal;
}

async function exportMp4WithMediabunny(args: InternalExportArgs): Promise<void> {
  const { photos, settings, assets, hasAudio, width, height, fps, totalFrames, duration, bitrate, filename, onProgress, signal } = args;

  onProgress({
    status: 'preparing',
    currentFrame: 0,
    totalFrames,
    percent: 0,
    message: `Preparando codificador H.264 (${width}×${height} · ${fps} fps)...`,
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Falha ao criar canvas de exportação.');

  const output = new Output({
    format: new Mp4OutputFormat(),
    target: new BufferTarget(),
  });

  const videoSource = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate,
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource);

  let audioSource: AudioBufferSource | null = null;
  let mixedAudio: AudioBuffer | null = null;
  const clipAudioEntries = hasAudio ? buildClipAudioEntries(photos, settings) : [];
  if (hasAudio) {
    try {
      const aacOk = await canEncodeAudio('aac');
      if (aacOk) {
        const transTimes = buildTimelineSegments(photos, settings)
          .segments.slice(0, -1)
          .map((s) => s.holdEnd);
        mixedAudio = await renderMixedProjectAudio(
          assets.audioTrack ?? null,
          settings.audio,
          clipAudioEntries,
          duration,
          transTimes
        );
        if (mixedAudio) {
          audioSource = new AudioBufferSource({ codec: 'aac', bitrate: 128_000 });
          output.addAudioTrack(audioSource);
        }
      }
    } catch (err) {
      console.warn('Áudio AAC indisponível neste navegador, exportando sem áudio:', err);
    }
  }

  await output.start();

  try {
    if (audioSource && mixedAudio) {
      await audioSource.add(mixedAudio);
    }

    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal.aborted) {
        await output.cancel();
        onProgress({
          status: 'cancelled',
          currentFrame: frame,
          totalFrames,
          percent: Math.round((frame / totalFrames) * 100),
          message: 'Exportação cancelada.',
        });
        return;
      }

      const t = frame / fps;
      await syncVideosAtTime(photos, settings, t);
      renderFrameAtTime(ctx, width, height, t, photos, settings, assets);
      await videoSource.add(t, 1 / fps);

      if (frame % 2 === 0 || frame === totalFrames - 1) {
        onProgress({
          status: 'rendering',
          currentFrame: frame + 1,
          totalFrames,
          percent: Math.round(((frame + 1) / totalFrames) * 95),
          message: `Renderizando quadro ${frame + 1} de ${totalFrames}`,
        });
        await new Promise((r) => window.setTimeout(r, 0));
      }
    }

    onProgress({
      status: 'finalizing',
      currentFrame: totalFrames,
      totalFrames,
      percent: 97,
      message: 'Empacotando arquivo MP4...',
    });

    await output.finalize();
    const buffer = output.target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('O arquivo MP4 gerado está vazio.');
    }

    const blob = new Blob([buffer], { type: 'video/mp4' });
    const fileSizeMB = (blob.size / (1024 * 1024)).toFixed(2);
    triggerDownload(blob, filename);

    onProgress({
      status: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      message: `MP4 pronto (${fileSizeMB} MB · ${duration.toFixed(1)}s${mixedAudio ? ' · com áudio' : ''}).`,
      fileSizeMB,
      durationSec: duration,
    });
  } catch (err) {
    try {
      await output.cancel();
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }
}

async function exportWebmWithMediaRecorder(args: InternalExportArgs): Promise<void> {
  const { photos, settings, assets, hasAudio, width, height, fps, totalFrames, duration, bitrate, filename, onProgress, signal } = args;

  onProgress({
    status: 'preparing',
    currentFrame: 0,
    totalFrames,
    percent: 0,
    message: `Gravando em WebM (${width}×${height} · ${fps} fps)...`,
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Falha ao criar canvas de exportação.');

  const canvasStream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;
  let combinedStream: MediaStream = canvasStream;

  const clipAudioEntries = hasAudio ? buildClipAudioEntries(photos, settings) : [];
  if (hasAudio) {
    try {
      const transTimes = buildTimelineSegments(photos, settings)
        .segments.slice(0, -1)
        .map((s) => s.holdEnd);
      const mixed = await renderMixedProjectAudio(
        assets.audioTrack ?? null,
        settings.audio,
        clipAudioEntries,
        duration,
        transTimes
      );
      if (mixed) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const dest = audioCtx.createMediaStreamDestination();
        audioSrc = audioCtx.createBufferSource();
        audioSrc.buffer = mixed;
        audioSrc.connect(dest);
        combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...dest.stream.getAudioTracks(),
        ]);
      }
    } catch {
      combinedStream = canvasStream;
    }
  }

  const preferredMimes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = new MediaRecorder(combinedStream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: bitrate,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('Erro durante gravação WebM.'));
  });

  recorder.start(100);
  if (audioSrc) audioSrc.start(0);
  const frameIntervalMs = 1000 / fps;
  const startTime = performance.now();

  for (let frame = 0; frame < totalFrames; frame++) {
    if (signal.aborted) {
      try { audioSrc?.stop(); } catch { /* ignore */ }
      recorder.stop();
      combinedStream.getTracks().forEach((tr) => tr.stop());
      await audioCtx?.close().catch(() => undefined);
      await stopPromise.catch(() => undefined);
      onProgress({
        status: 'cancelled',
        currentFrame: frame,
        totalFrames,
        percent: Math.round((frame / totalFrames) * 100),
        message: 'Exportação cancelada.',
      });
      return;
    }

    const t = frame / fps;
    await syncVideosAtTime(photos, settings, t);
    renderFrameAtTime(ctx, width, height, t, photos, settings, assets);
    onProgress({
      status: 'rendering',
      currentFrame: frame + 1,
      totalFrames,
      percent: Math.round(((frame + 1) / totalFrames) * 95),
      message: `Gravando em tempo real: ${t.toFixed(1)}s / ${duration.toFixed(1)}s`,
    });

    const targetMs = startTime + (frame + 1) * frameIntervalMs;
    await new Promise((r) => window.setTimeout(r, Math.max(0, targetMs - performance.now())));
  }

  onProgress({
    status: 'finalizing',
    currentFrame: totalFrames,
    totalFrames,
    percent: 98,
    message: 'Finalizando arquivo WebM...',
  });

  try { audioSrc?.stop(); } catch { /* ignore */ }
  recorder.stop();
  combinedStream.getTracks().forEach((tr) => tr.stop());
  await audioCtx?.close().catch(() => undefined);
  await stopPromise;

  const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
  if (blob.size === 0) throw new Error('O arquivo WebM gerado está vazio.');

  const fileSizeMB = (blob.size / (1024 * 1024)).toFixed(2);
  triggerDownload(blob, filename);

  onProgress({
    status: 'done',
    currentFrame: totalFrames,
    totalFrames,
    percent: 100,
    message: `WebM pronto (${fileSizeMB} MB · ${duration.toFixed(1)}s${audioSrc ? ' · com áudio' : ''}).`,
    fileSizeMB,
    durationSec: duration,
  });
}
