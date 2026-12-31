import type {
  PhotoItem,
  ProjectSettings,
  SavedProjectPayload,
} from '../types/editor';
import { DEFAULT_PHOTO_ADJUSTMENTS } from '../types/editor';

const MAX_DIM = 1600;
const THUMB_SIZE = 160;

function createId(): string {
  return `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadImageElement(src: string, label = 'imagem'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Tempo esgotado ao carregar "${label}".`));
    }, 15000);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error(`Dimensões inválidas em "${label}".`));
        return;
      }
      resolve(img);
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Formato não suportado: "${label}".`));
    };

    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao gerar imagem otimizada.'));
      },
      mime,
      quality
    );
  });
}

export async function fileToDataUrl(file: File, maxDim = 1280): Promise<string> {
  const tempUrl = URL.createObjectURL(file);
  try {
    const rawImg = await loadImageElement(tempUrl, file.name);
    const w = rawImg.naturalWidth;
    const h = rawImg.naturalHeight;
    const scale = Math.max(w, h) > maxDim ? maxDim / Math.max(w, h) : 1;
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexto Canvas 2D indisponível.');
    ctx.drawImage(rawImg, 0, 0, cw, ch);
    const isAlpha = file.type === 'image/png' || file.type === 'image/webp';
    return canvas.toDataURL(isAlpha ? 'image/png' : 'image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

export function isVideoFile(file: File): boolean {
  return (
    file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)
  );
}

function createVideoElement(src: string, label: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Tempo esgotado ao carregar vídeo "${label}".`));
    }, 20000);

    const onReady = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration) || video.duration <= 0) {
        reject(new Error(`Vídeo inválido ou vazio: "${label}".`));
        return;
      }
      resolve(video);
    };

    video.onloadeddata = onReady;
    video.onloadedmetadata = () => {
      if (video.readyState >= 2) onReady();
    };
    video.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Formato de vídeo não suportado: "${label}".`));
    };

    video.src = src;
    video.load();
  });
}

function seekVideoElement(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const clamped = Math.max(0, Math.min(timeSec, Math.max(0, (video.duration || 0) - 0.02)));
    if (Math.abs(video.currentTime - clamped) < 0.02 && video.readyState >= 2) {
      resolve();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, 2500);
    video.addEventListener('seeked', () => {
      window.clearTimeout(timer);
      finish();
    }, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      window.clearTimeout(timer);
      finish();
    }
  });
}

async function captureVideoSnapshot(
  video: HTMLVideoElement,
  timeSec: number,
  maxDim = 1080
): Promise<{ imageUrl: string; thumbUrl: string; image: HTMLImageElement }> {
  await seekVideoElement(video, timeSec);
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 360;
  const scale = Math.max(vw, vh) > maxDim ? maxDim / Math.max(vw, vh) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(vw * scale));
  canvas.height = Math.max(1, Math.round(vh * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexto Canvas 2D indisponível.');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const mainBlob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
  const imageUrl = URL.createObjectURL(mainBlob);
  const image = await loadImageElement(imageUrl, 'frame');

  const thumbScale = THUMB_SIZE / Math.min(vw, vh);
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(vw * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(vh * thumbScale));
  const tCtx = thumbCanvas.getContext('2d');
  let thumbUrl = imageUrl;
  if (tCtx) {
    tCtx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const tBlob = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.78);
    thumbUrl = URL.createObjectURL(tBlob);
  }
  return { imageUrl, thumbUrl, image };
}

async function tryDecodeVideoAudio(file: File): Promise<AudioBuffer | undefined> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return undefined;
    const arrayBuffer = await file.arrayBuffer();
    const ctx = new AudioCtx();
    try {
      return await ctx.decodeAudioData(arrayBuffer);
    } finally {
      await ctx.close().catch(() => undefined);
    }
  } catch {
    return undefined;
  }
}

export async function processVideoFile(file: File): Promise<PhotoItem> {
  const videoUrl = URL.createObjectURL(file);
  try {
    const videoEl = await createVideoElement(videoUrl, file.name);
    const duration = Math.max(0.4, videoEl.duration);
    const snapTime = Math.min(0.25, duration * 0.1);
    const { imageUrl, thumbUrl, image } = await captureVideoSnapshot(videoEl, snapTime);
    const audioBuffer = await tryDecodeVideoAudio(file);
    const baseName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Vídeo';

    return {
      id: createId(),
      name: baseName,
      caption: '',
      thumbUrl,
      imageUrl,
      image,
      naturalWidth: videoEl.videoWidth,
      naturalHeight: videoEl.videoHeight,
      adjustments: { ...DEFAULT_PHOTO_ADJUSTMENTS },
      mediaType: 'video',
      videoUrl,
      videoEl,
      sourceDuration: duration,
      trimStart: 0,
      trimEnd: duration,
      playbackSpeed: 1,
      clipVolume: 100,
      clipMuted: false,
      keepOriginalAudio: true,
      audioBuffer,
    };
  } catch (err) {
    URL.revokeObjectURL(videoUrl);
    throw err;
  }
}

export async function processMediaFile(file: File): Promise<PhotoItem> {
  if (isVideoFile(file)) {
    return processVideoFile(file);
  }
  return processImageFile(file);
}

export async function processImageFile(file: File): Promise<PhotoItem> {
  const tempUrl = URL.createObjectURL(file);
  try {
    const rawImg = await loadImageElement(tempUrl, file.name);
    const w = rawImg.naturalWidth;
    const h = rawImg.naturalHeight;

    const scale = Math.max(w, h) > MAX_DIM ? MAX_DIM / Math.max(w, h) : 1;
    const mainW = Math.max(1, Math.round(w * scale));
    const mainH = Math.max(1, Math.round(h * scale));
    const isLossless = file.type === 'image/png' || file.type === 'image/webp';

    const mainCanvas = document.createElement('canvas');
    mainCanvas.width = mainW;
    mainCanvas.height = mainH;
    const mainCtx = mainCanvas.getContext('2d');
    if (!mainCtx) throw new Error('Contexto Canvas 2D indisponível.');
    mainCtx.drawImage(rawImg, 0, 0, mainW, mainH);

    const mainBlob = await canvasToBlob(mainCanvas, isLossless ? file.type : 'image/jpeg', 0.9);
    const imageUrl = URL.createObjectURL(mainBlob);
    const optimizedImg = await loadImageElement(imageUrl, file.name);

    const thumbScale = THUMB_SIZE / Math.min(w, h);
    const thumbW = Math.max(1, Math.round(w * thumbScale));
    const thumbH = Math.max(1, Math.round(h * thumbScale));
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = thumbW;
    thumbCanvas.height = thumbH;
    const thumbCtx = thumbCanvas.getContext('2d');
    let thumbUrl = imageUrl;
    if (thumbCtx) {
      thumbCtx.drawImage(rawImg, 0, 0, thumbW, thumbH);
      const thumbBlob = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.78);
      thumbUrl = URL.createObjectURL(thumbBlob);
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Foto';
    return {
      id: createId(),
      name: baseName,
      caption: '',
      thumbUrl,
      imageUrl,
      image: optimizedImg,
      naturalWidth: optimizedImg.naturalWidth,
      naturalHeight: optimizedImg.naturalHeight,
      adjustments: { ...DEFAULT_PHOTO_ADJUSTMENTS },
      mediaType: 'image',
    };
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

export async function duplicatePhotoItem(photo: PhotoItem): Promise<PhotoItem> {
  const resp = await fetch(photo.imageUrl);
  const blob = await resp.blob();
  const imageUrl = URL.createObjectURL(blob);
  const image = await loadImageElement(imageUrl, photo.name);

  let thumbUrl = imageUrl;
  if (photo.thumbUrl && photo.thumbUrl !== photo.imageUrl) {
    const tResp = await fetch(photo.thumbUrl);
    const tBlob = await tResp.blob();
    thumbUrl = URL.createObjectURL(tBlob);
  }

  let videoUrl: string | undefined;
  let videoEl: HTMLVideoElement | undefined;
  if (photo.mediaType === 'video' && photo.videoUrl) {
    const vResp = await fetch(photo.videoUrl);
    const vBlob = await vResp.blob();
    videoUrl = URL.createObjectURL(vBlob);
    videoEl = await createVideoElement(videoUrl, photo.name);
  }

  return {
    ...photo,
    id: createId(),
    name: `${photo.name} (cópia)`,
    imageUrl,
    thumbUrl,
    image,
    videoUrl,
    videoEl,
    adjustments: { ...photo.adjustments },
  };
}

/**
 * Splits either a video clip (by source trim range) or a photo (by hold duration)
 * at the given elapsed local timeline seconds.
 */
export async function splitMediaItemAtLocalTime(
  item: PhotoItem,
  localTimeSec: number,
  currentHoldDuration: number
): Promise<[PhotoItem, PhotoItem]> {
  if (item.mediaType === 'video' && item.videoUrl) {
    const srcDur = Math.max(0.6, item.sourceDuration ?? 0.6);
    const trimStart = Math.max(0, Math.min(item.trimStart ?? 0, srcDur - 0.6));
    const trimEnd = Math.max(trimStart + 0.6, Math.min(item.trimEnd ?? srcDur, srcDur));
    const speed = Math.max(0.25, Math.min(5, item.playbackSpeed ?? 1));
    const splitSrc = Math.max(trimStart + 0.3, Math.min(trimEnd - 0.3, trimStart + localTimeSec * speed));

    const second = await duplicatePhotoItem(item);
    let secondSnap: { imageUrl: string; thumbUrl: string; image: HTMLImageElement } | null = null;
    if (second.videoEl) {
      try {
        secondSnap = await captureVideoSnapshot(second.videoEl, splitSrc);
      } catch {
        secondSnap = null;
      }
    }

    const partA: PhotoItem = {
      ...item,
      trimStart,
      trimEnd: splitSrc,
      adjustments: { ...item.adjustments },
    };
    const partB: PhotoItem = {
      ...second,
      name: `${item.name.replace(/ \(parte \d+\)$/i, '')} (parte 2)`,
      trimStart: splitSrc,
      trimEnd,
      ...(secondSnap ? secondSnap : {}),
      adjustments: { ...item.adjustments },
    };
    return [partA, partB];
  }

  const clampedSplit = Math.max(0.4, Math.min(currentHoldDuration - 0.4, localTimeSec));
  const durA = Math.round(clampedSplit * 10) / 10;
  const durB = Math.max(0.4, Math.round((currentHoldDuration - clampedSplit) * 10) / 10);
  const copy = await duplicatePhotoItem(item);

  return [
    { ...item, durationOverride: durA, adjustments: { ...item.adjustments } },
    {
      ...copy,
      name: `${item.name.replace(/ \(parte \d+\)$/i, '')} (parte 2)`,
      durationOverride: durB,
      adjustments: { ...item.adjustments },
    },
  ];
}

export function revokePhotoUrls(photo: PhotoItem): void {
  if (photo.videoEl) {
    try {
      photo.videoEl.pause();
      photo.videoEl.removeAttribute('src');
      photo.videoEl.load();
    } catch {
      // Ignore cleanup errors
    }
  }
  if (photo.videoUrl) {
    URL.revokeObjectURL(photo.videoUrl);
  }
  if (photo.thumbUrl && photo.thumbUrl !== photo.imageUrl) {
    URL.revokeObjectURL(photo.thumbUrl);
  }
  if (photo.imageUrl) {
    URL.revokeObjectURL(photo.imageUrl);
  }
}

export function imageToCompactDataUrl(img: HTMLImageElement, maxDim = 1080): string {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const scale = Math.max(w, h) > maxDim ? maxDim / Math.max(w, h) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function exportProjectJson(photos: PhotoItem[], settings: ProjectSettings): void {
  const payload: SavedProjectPayload = {
    version: 2,
    savedAt: new Date().toISOString(),
    settings,
    photos: photos.map((p) => ({
      id: p.id,
      name: p.name,
      caption: p.caption,
      dataUrl: imageToCompactDataUrl(p.image, 1080),
      durationOverride: p.durationOverride,
      adjustments: p.adjustments,
    })),
  };

  const json = JSON.stringify(payload);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (settings.projectName || 'projeto')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug || 'ursinho'}.ursinho.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function importProjectJson(
  file: File
): Promise<{ photos: PhotoItem[]; settings: Partial<ProjectSettings> }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as SavedProjectPayload;
  if (!parsed || !Array.isArray(parsed.photos)) {
    throw new Error('Arquivo de projeto inválido.');
  }

  const photos: PhotoItem[] = [];
  for (const item of parsed.photos) {
    if (!item.dataUrl) continue;
    const resp = await fetch(item.dataUrl);
    const blob = await resp.blob();
    const imageUrl = URL.createObjectURL(blob);
    const image = await loadImageElement(imageUrl, item.name || 'Foto');

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 140;
    thumbCanvas.height = 140;
    const tCtx = thumbCanvas.getContext('2d');
    let thumbUrl = imageUrl;
    if (tCtx) {
      const iw = image.naturalWidth;
      const ih = image.naturalHeight;
      const side = Math.min(iw, ih);
      tCtx.drawImage(image, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, 140, 140);
      const tBlob = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.78);
      thumbUrl = URL.createObjectURL(tBlob);
    }

    photos.push({
      id: item.id || createId(),
      name: item.name || 'Foto',
      caption: item.caption || '',
      thumbUrl,
      imageUrl,
      image,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      durationOverride: item.durationOverride,
      adjustments: { ...DEFAULT_PHOTO_ADJUSTMENTS, ...(item.adjustments ?? {}) },
    });
  }

  return {
    photos,
    settings: parsed.settings || {},
  };
}

export async function createDemoPhotos(): Promise<PhotoItem[]> {
  const specs = [
    {
      name: 'Noite Urbana',
      caption: 'Luzes que acendem quando o dia termina',
      bg: ['#0d112b', '#4c1d95', '#be185d'],
      accent: '#22d3ee',
      motif: 'rings' as const,
    },
    {
      name: 'Horizonte Dourado',
      caption: 'Cada quadro guarda uma nova atmosfera',
      bg: ['#1f1024', '#9a3412', '#d97706'],
      accent: '#fef08a',
      motif: 'sun' as const,
    },
    {
      name: 'Brisa Atlântica',
      caption: 'Movimento suave entre cenas e legendas',
      bg: ['#042f2e', '#0369a1', '#1e3a8a'],
      accent: '#34d399',
      motif: 'waves' as const,
    },
    {
      name: 'Estúdio Criativo',
      caption: 'Pronto para exportar em 9:16, 1:1 ou 16:9',
      bg: ['#111827', '#312e81', '#0f766e'],
      accent: '#f472b6',
      motif: 'grid' as const,
    },
  ];

  const items: PhotoItem[] = [];
  for (let idx = 0; idx < specs.length; idx++) {
    const spec = specs[idx];
    const w = 900;
    const h = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, spec.bg[0]);
    grad.addColorStop(0.55, spec.bg[1]);
    grad.addColorStop(1, spec.bg[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (spec.motif === 'rings') {
      for (let r = 1; r <= 5; r++) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.44, r * 72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.45 - r * 0.06})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.44, 68, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
    } else if (spec.motif === 'sun') {
      const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, 280);
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      sunGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.42)');
      sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(15, 10, 22, 0.65)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.lineTo(w * 0.34, h * 0.55);
      ctx.lineTo(w * 0.66, h * 0.64);
      ctx.lineTo(w, h * 0.48);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    } else if (spec.motif === 'waves') {
      for (let row = 0; row < 6; row++) {
        ctx.beginPath();
        const baseY = h * 0.36 + row * 85;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 40) {
          const y = baseY + Math.sin(x * 0.01 + row * 0.9) * 34;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = `rgba(52, 211, 153, ${0.08 + row * 0.035})`;
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      for (let x = 90; x < w; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 90; y < h; y += 90) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
      ctx.fillRect(180, 360, 540, 450);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = spec.accent;
    ctx.font = "600 28px 'JetBrains Mono', monospace";
    ctx.fillText(`0${idx + 1}`, w / 2, h * 0.78);

    ctx.fillStyle = '#ffffff';
    ctx.font = "italic 700 58px Fraunces, Georgia, serif";
    ctx.fillText(spec.name, w / 2, h * 0.84);

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
    const imageUrl = URL.createObjectURL(blob);
    const image = await loadImageElement(imageUrl, spec.name);

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 120;
    thumbCanvas.height = 160;
    const tCtx = thumbCanvas.getContext('2d');
    let thumbUrl = imageUrl;
    if (tCtx) {
      tCtx.drawImage(canvas, 0, 0, 120, 160);
      const tBlob = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.8);
      thumbUrl = URL.createObjectURL(tBlob);
    }

    items.push({
      id: createId(),
      name: spec.name,
      caption: spec.caption,
      thumbUrl,
      imageUrl,
      image,
      naturalWidth: w,
      naturalHeight: h,
      adjustments: { ...DEFAULT_PHOTO_ADJUSTMENTS },
    });
  }

  return items;
}
