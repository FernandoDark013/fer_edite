import type { AudioSettings, LoadedAudioTrack } from '../types/editor';

const WAVEFORM_BINS = 180;

export async function decodeAudioFile(file: File): Promise<LoadedAudioTrack> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Seu navegador não suporta decodificação de áudio (Web Audio API).');
  }

  const ctx = new AudioCtx();
  try {
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    const waveform = extractWaveform(buffer, WAVEFORM_BINS);
    return {
      name: file.name,
      buffer,
      duration: buffer.duration,
      waveform,
    };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

function extractWaveform(buffer: AudioBuffer, binCount: number): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / binCount));
  const bins: number[] = [];
  let maxVal = 0;

  for (let i = 0; i < binCount; i++) {
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    let sumSq = 0;
    const step = Math.max(1, Math.floor((end - start) / 64));
    let count = 0;
    for (let j = start; j < end; j += step) {
      const sample = channel[j];
      sumSq += sample * sample;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    bins.push(rms);
    if (rms > maxVal) maxVal = rms;
  }

  if (maxVal <= 0.0001) return bins.map(() => 0.15);
  return bins.map((v) => Math.max(0.06, Math.min(1, v / maxVal)));
}

/**
 * Deterministic audio energy lookup (0..1) for any video timestamp t.
 * Used identically by both real-time preview and offline MP4/WebM export.
 */
export function sampleAudioEnergy(
  track: LoadedAudioTrack | null,
  settings: AudioSettings,
  videoTime: number
): number {
  if (!track || !settings.enabled || settings.muted || track.waveform.length === 0) {
    return 0;
  }

  const trimStart = Math.max(0, Math.min(settings.trimStart, track.duration - 0.1));
  const trimEnd =
    settings.trimEnd > trimStart ? Math.min(settings.trimEnd, track.duration) : track.duration;
  const segmentLen = Math.max(0.1, trimEnd - trimStart);

  let sourceOffset = videoTime;
  if (settings.loop) {
    sourceOffset = ((videoTime % segmentLen) + segmentLen) % segmentLen;
  } else if (sourceOffset > segmentLen) {
    return 0;
  }

  const sourceTime = trimStart + sourceOffset;
  const pos = (sourceTime / Math.max(0.01, track.duration)) * (track.waveform.length - 1);
  const idx = Math.floor(pos);
  const frac = pos - idx;
  const a = track.waveform[Math.max(0, Math.min(track.waveform.length - 1, idx))];
  const b = track.waveform[Math.max(0, Math.min(track.waveform.length - 1, idx + 1))];
  return (a + (b - a) * frac) * (settings.volume / 100);
}

/**
 * Renders the exact trimmed, looped, volume-scaled and faded AudioBuffer matching
 * the video duration for muxing cleanly into MP4 or WebM exports.
 */
export async function renderMixedAudioBuffer(
  track: LoadedAudioTrack,
  settings: AudioSettings,
  targetDuration: number
): Promise<AudioBuffer> {
  const sampleRate = track.buffer.sampleRate;
  const channels = Math.min(2, track.buffer.numberOfChannels);
  const totalFrames = Math.max(1, Math.ceil(targetDuration * sampleRate));

  const offline = new OfflineAudioContext(channels, totalFrames, sampleRate);
  const trimStart = Math.max(0, Math.min(settings.trimStart, track.duration - 0.1));
  const trimEnd =
    settings.trimEnd > trimStart ? Math.min(settings.trimEnd, track.duration) : track.duration;
  const segmentLen = Math.max(0.1, trimEnd - trimStart);

  const gainNode = offline.createGain();
  const vol = settings.muted ? 0 : Math.max(0, Math.min(1, settings.volume / 100));
  const fadeIn = Math.max(0, Math.min(settings.fadeIn, targetDuration * 0.45));
  const fadeOut = Math.max(0, Math.min(settings.fadeOut, targetDuration * 0.45));

  if (fadeIn > 0.02) {
    gainNode.gain.setValueAtTime(0.0001, 0);
    gainNode.gain.linearRampToValueAtTime(vol, fadeIn);
  } else {
    gainNode.gain.setValueAtTime(vol, 0);
  }

  if (fadeOut > 0.02 && targetDuration > fadeOut) {
    gainNode.gain.setValueAtTime(vol, targetDuration - fadeOut);
    gainNode.gain.linearRampToValueAtTime(0.0001, targetDuration);
  }

  gainNode.connect(offline.destination);

  let cursor = 0;
  while (cursor < targetDuration) {
    const src = offline.createBufferSource();
    src.buffer = track.buffer;
    src.connect(gainNode);
    const playLen = Math.min(segmentLen, targetDuration - cursor);
    src.start(cursor, trimStart, playLen);
    cursor += playLen;
    if (!settings.loop) break;
  }

  return offline.startRendering();
}
