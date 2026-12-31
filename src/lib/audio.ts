import type { AudioSettings, LoadedAudioTrack, TransitionSfxType } from '../types/editor';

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

export interface ClipAudioMixEntry {
  buffer: AudioBuffer;
  startAt: number; // timeline start seconds
  duration: number; // timeline play duration seconds
  sourceStart: number; // trimStart seconds in source buffer
  playbackSpeed: number;
  volume: number; // 0..1.5
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
}

function scheduleTransitionSfx(
  offline: OfflineAudioContext,
  sfxType: TransitionSfxType,
  atSec: number,
  sampleRate: number
): void {
  if (sfxType === 'none' || atSec < 0 || atSec >= offline.length / sampleRate) return;
  const master = offline.createGain();
  master.gain.value = 0.24;
  master.connect(offline.destination);

  if (sfxType === 'pop') {
    const osc = offline.createOscillator();
    const g = offline.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, atSec);
    osc.frequency.exponentialRampToValueAtTime(140, atSec + 0.11);
    g.gain.setValueAtTime(0.001, atSec);
    g.gain.linearRampToValueAtTime(0.75, atSec + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, atSec + 0.13);
    osc.connect(g);
    g.connect(master);
    osc.start(atSec);
    osc.stop(atSec + 0.15);
    return;
  }

  // Noise buffer shared for whoosh / flash / glitch
  const dur = sfxType === 'whoosh' ? 0.36 : sfxType === 'flash' ? 0.22 : 0.18;
  const frameCount = Math.max(1, Math.floor(sampleRate * dur));
  const noiseBuf = offline.createBuffer(1, frameCount, sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = offline.createBufferSource();
  src.buffer = noiseBuf;

  const filter = offline.createBiquadFilter();
  const g = offline.createGain();

  if (sfxType === 'whoosh') {
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(220, atSec);
    filter.frequency.exponentialRampToValueAtTime(1850, atSec + dur * 0.52);
    filter.frequency.exponentialRampToValueAtTime(260, atSec + dur);
    g.gain.setValueAtTime(0.001, atSec);
    g.gain.linearRampToValueAtTime(0.75, atSec + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, atSec + dur);
  } else if (sfxType === 'flash') {
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, atSec);
    g.gain.setValueAtTime(0.001, atSec);
    g.gain.linearRampToValueAtTime(0.65, atSec + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, atSec + dur);
  } else {
    // glitch
    filter.type = 'bandpass';
    filter.Q.value = 6.0;
    filter.frequency.setValueAtTime(900, atSec);
    filter.frequency.setValueAtTime(2400, atSec + 0.05);
    filter.frequency.setValueAtTime(480, atSec + 0.11);
    g.gain.setValueAtTime(0.5, atSec);
    g.gain.setValueAtTime(0.08, atSec + 0.06);
    g.gain.setValueAtTime(0.55, atSec + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, atSec + dur);
  }

  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(atSec);
}

/**
 * Renders a combined AudioBuffer containing background music (with optional auto-ducking),
 * unmuted original video-clip audio tracks, and optional synthesized transition SFX.
 */
export async function renderMixedProjectAudio(
  musicTrack: LoadedAudioTrack | null,
  musicSettings: AudioSettings,
  clipEntries: ClipAudioMixEntry[],
  targetDuration: number,
  transitionTimes: number[] = []
): Promise<AudioBuffer | null> {
  const sfxType: TransitionSfxType = musicSettings.transitionSfx ?? 'none';
  const hasMusic = Boolean(musicTrack) && musicSettings.enabled && !musicSettings.muted && musicSettings.volume > 0;
  const validClips = clipEntries.filter((c) => c.volume > 0.001 && c.duration > 0.05);
  const hasSfx = sfxType !== 'none' && transitionTimes.length > 0;
  if (!hasMusic && validClips.length === 0 && !hasSfx) return null;

  const sampleRate = musicTrack?.buffer.sampleRate ?? validClips[0]?.buffer.sampleRate ?? 48000;
  const channels = 2;
  const totalFrames = Math.max(1, Math.ceil(targetDuration * sampleRate));
  const offline = new OfflineAudioContext(channels, totalFrames, sampleRate);

  if (hasMusic && musicTrack) {
    const trimStart = Math.max(0, Math.min(musicSettings.trimStart, musicTrack.duration - 0.1));
    const trimEnd =
      musicSettings.trimEnd > trimStart
        ? Math.min(musicSettings.trimEnd, musicTrack.duration)
        : musicTrack.duration;
    const segmentLen = Math.max(0.1, trimEnd - trimStart);

    const gainNode = offline.createGain();
    const vol = Math.max(0, Math.min(1, musicSettings.volume / 100));
    const fadeIn = Math.max(0, Math.min(musicSettings.fadeIn, targetDuration * 0.45));
    const fadeOut = Math.max(0, Math.min(musicSettings.fadeOut, targetDuration * 0.45));

    if (fadeIn > 0.02) {
      gainNode.gain.setValueAtTime(0.0001, 0);
      gainNode.gain.linearRampToValueAtTime(vol, fadeIn);
    } else {
      gainNode.gain.setValueAtTime(vol, 0);
    }

    // Automatic ducking under original video audio clips
    if (musicSettings.autoDucking && validClips.length > 0) {
      const duckVol = Math.max(0.06, vol * 0.28);
      for (const clip of validClips) {
        const dStart = Math.max(fadeIn, clip.startAt);
        const dEnd = Math.min(targetDuration - fadeOut, clip.startAt + clip.duration);
        if (dEnd > dStart + 0.15) {
          gainNode.gain.setValueAtTime(vol, Math.max(0, dStart - 0.18));
          gainNode.gain.linearRampToValueAtTime(duckVol, dStart);
          gainNode.gain.setValueAtTime(duckVol, Math.max(dStart, dEnd - 0.15));
          gainNode.gain.linearRampToValueAtTime(vol, Math.min(targetDuration, dEnd + 0.2));
        }
      }
    }

    if (fadeOut > 0.02 && targetDuration > fadeOut) {
      gainNode.gain.setValueAtTime(vol, targetDuration - fadeOut);
      gainNode.gain.linearRampToValueAtTime(0.0001, targetDuration);
    }

    gainNode.connect(offline.destination);

    let cursor = 0;
    while (cursor < targetDuration) {
      const src = offline.createBufferSource();
      src.buffer = musicTrack.buffer;
      src.connect(gainNode);
      const playLen = Math.min(segmentLen, targetDuration - cursor);
      src.start(cursor, trimStart, playLen);
      cursor += playLen;
      if (!musicSettings.loop) break;
    }
  }

  for (const clip of validClips) {
    const src = offline.createBufferSource();
    src.buffer = clip.buffer;
    src.playbackRate.value = Math.max(0.25, Math.min(5, clip.playbackSpeed));

    const gain = offline.createGain();
    const startT = Math.max(0, Math.min(targetDuration, clip.startAt));
    const playDur = Math.max(0.05, Math.min(clip.duration, targetDuration - startT));
    const fadeIn = Math.max(0.02, Math.min(playDur * 0.45, clip.fadeIn ?? 0.04));
    const fadeOut = Math.max(0.02, Math.min(playDur * 0.45, clip.fadeOut ?? 0.04));
    gain.gain.setValueAtTime(0.0001, startT);
    gain.gain.linearRampToValueAtTime(clip.volume, startT + fadeIn);
    gain.gain.setValueAtTime(clip.volume, Math.max(startT + fadeIn, startT + playDur - fadeOut));
    gain.gain.linearRampToValueAtTime(0.0001, startT + playDur);

    src.connect(gain);
    gain.connect(offline.destination);

    const srcOffset = Math.max(0, Math.min(clip.sourceStart, Math.max(0, clip.buffer.duration - 0.05)));
    const srcDur = Math.max(0.05, Math.min(playDur * src.playbackRate.value, clip.buffer.duration - srcOffset));
    if (srcDur > 0.05) {
      src.start(startT, srcOffset, srcDur);
    }
  }

  if (hasSfx) {
    for (const ts of transitionTimes) {
      scheduleTransitionSfx(offline, sfxType, ts, sampleRate);
    }
  }

  return offline.startRendering();
}

/**
 * Analyzes an AudioBuffer to detect rhythmic beat / energy onset timestamps
 * (within [trimStart, trimEnd]) so slideshow cuts can snap cleanly to the music beat.
 */
export function detectAudioBeatTimestamps(
  track: LoadedAudioTrack,
  trimStart: number,
  trimEnd: number,
  minSpacingSec = 0.65
): number[] {
  const buf = track.buffer;
  const sr = buf.sampleRate;
  const ch = buf.getChannelData(0);
  const startSec = Math.max(0, Math.min(trimStart, track.duration - 0.5));
  const endSec = trimEnd > startSec ? Math.min(trimEnd, track.duration) : track.duration;
  const startSample = Math.floor(startSec * sr);
  const endSample = Math.min(ch.length, Math.floor(endSec * sr));

  const hopSize = Math.max(256, Math.floor(sr * 0.04)); // 40ms windows
  const energies: number[] = [];
  for (let s = startSample; s + hopSize < endSample; s += hopSize) {
    let sum = 0;
    for (let i = 0; i < hopSize; i += 4) {
      const v = ch[s + i];
      sum += v * v;
    }
    energies.push(Math.sqrt(sum / Math.max(1, hopSize / 4)));
  }

  if (energies.length < 4) return [];

  // Positive energy flux (onset curve)
  const flux: number[] = [0];
  let meanFlux = 0;
  for (let i = 1; i < energies.length; i++) {
    const diff = Math.max(0, energies[i] - energies[i - 1]);
    flux.push(diff);
    meanFlux += diff;
  }
  meanFlux /= Math.max(1, flux.length);
  const threshold = Math.max(0.015, meanFlux * 1.45);

  const beats: number[] = [];
  let lastBeat = -999;
  for (let i = 1; i < flux.length - 1; i++) {
    const val = flux[i];
    if (val > threshold && val >= flux[i - 1] && val >= flux[i + 1]) {
      const t = (i * hopSize) / sr;
      if (t - lastBeat >= minSpacingSec && t > 0.35) {
        beats.push(t);
        lastBeat = t;
      }
    }
  }
  return beats;
}
