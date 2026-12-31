import type { PhotoItem, ProjectSettings } from '../types/editor';
import { DEFAULT_PHOTO_ADJUSTMENTS } from '../types/editor';
import { imageToCompactDataUrl, loadImageElement } from './media';

const DB_NAME = 'ursinho-arts-db';
const DB_VERSION = 1;
const STORE_NAME = 'autosave';
const LAST_PROJECT_KEY = 'last-project';
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB safety cap for video blobs

interface StoredClipRecord {
  id: string;
  name: string;
  caption: string;
  mediaType: 'image' | 'video';
  imageDataUrl: string;
  videoBlob?: Blob;
  sourceDuration?: number;
  trimStart?: number;
  trimEnd?: number;
  playbackSpeed?: number;
  keepOriginalAudio?: boolean;
  clipMuted?: boolean;
  clipVolume?: number;
  durationOverride?: number;
  adjustments: PhotoItem['adjustments'];
}

export interface StoredProjectSnapshot {
  version: 1;
  savedAt: string;
  selectedIndex: number;
  settings: ProjectSettings;
  clips: StoredClipRecord[];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao abrir IndexedDB'));
  });
}

async function createThumbFromImage(img: HTMLImageElement, fallbackUrl: string): Promise<string> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 140;
    canvas.height = 140;
    const ctx = canvas.getContext('2d');
    if (!ctx) return fallbackUrl;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const side = Math.min(iw, ih);
    ctx.drawImage(img, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, 140, 140);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.78));
    return blob ? URL.createObjectURL(blob) : fallbackUrl;
  } catch {
    return fallbackUrl;
  }
}

export async function saveLastProject(
  photos: PhotoItem[],
  settings: ProjectSettings,
  selectedIndex: number
): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const clips: StoredClipRecord[] = [];
    for (const p of photos) {
      let videoBlob: Blob | undefined;
      if (p.mediaType === 'video' && p.videoUrl) {
        try {
          const resp = await fetch(p.videoUrl);
          const blob = await resp.blob();
          if (blob.size <= MAX_VIDEO_BYTES) {
            videoBlob = blob;
          }
        } catch {
          videoBlob = undefined;
        }
      }
      clips.push({
        id: p.id,
        name: p.name,
        caption: p.caption,
        mediaType: p.mediaType === 'video' ? 'video' : 'image',
        imageDataUrl: imageToCompactDataUrl(p.image, 1080),
        videoBlob,
        sourceDuration: p.sourceDuration,
        trimStart: p.trimStart,
        trimEnd: p.trimEnd,
        playbackSpeed: p.playbackSpeed,
        keepOriginalAudio: p.keepOriginalAudio,
        clipMuted: p.clipMuted,
        clipVolume: p.clipVolume,
        durationOverride: p.durationOverride,
        adjustments: p.adjustments,
      });
    }

    const snapshot: StoredProjectSnapshot = {
      version: 1,
      savedAt: new Date().toISOString(),
      selectedIndex,
      settings,
      clips,
    };

    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, LAST_PROJECT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Falha ao salvar projeto'));
    });
    db.close();
  } catch {
    // Silent fallback when IndexedDB is unavailable or quota exceeded
  }
}

export async function loadLastProject(): Promise<{
  photos: PhotoItem[];
  settings: Partial<ProjectSettings>;
  selectedIndex: number;
} | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return null;
  try {
    const db = await openDb();
    const snapshot = await new Promise<StoredProjectSnapshot | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(LAST_PROJECT_KEY);
      req.onsuccess = () => resolve(req.result as StoredProjectSnapshot | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (!snapshot || !Array.isArray(snapshot.clips)) return null;

    const photos: PhotoItem[] = [];
    for (const c of snapshot.clips) {
      if (!c.imageDataUrl) continue;
      const resp = await fetch(c.imageDataUrl);
      const imgBlob = await resp.blob();
      const imageUrl = URL.createObjectURL(imgBlob);
      const image = await loadImageElement(imageUrl, c.name || 'Mídia');
      const thumbUrl = await createThumbFromImage(image, imageUrl);

      let videoUrl: string | undefined;
      let videoEl: HTMLVideoElement | undefined;
      if (c.mediaType === 'video' && c.videoBlob) {
        videoUrl = URL.createObjectURL(c.videoBlob);
        videoEl = document.createElement('video');
        videoEl.src = videoUrl;
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.preload = 'auto';
        videoEl.load();
      }

      photos.push({
        id: c.id,
        name: c.name || 'Mídia',
        caption: c.caption || '',
        thumbUrl,
        imageUrl,
        image,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        mediaType: videoEl ? 'video' : 'image',
        videoUrl,
        videoEl,
        sourceDuration: videoEl ? c.sourceDuration : undefined,
        trimStart: videoEl ? c.trimStart : undefined,
        trimEnd: videoEl ? c.trimEnd : undefined,
        playbackSpeed: videoEl ? c.playbackSpeed ?? 1 : undefined,
        keepOriginalAudio: videoEl ? c.keepOriginalAudio ?? true : undefined,
        clipMuted: videoEl ? c.clipMuted ?? false : undefined,
        clipVolume: videoEl ? c.clipVolume ?? 100 : undefined,
        durationOverride: c.durationOverride,
        adjustments: { ...DEFAULT_PHOTO_ADJUSTMENTS, ...(c.adjustments ?? {}) },
      });
    }

    return {
      photos,
      settings: snapshot.settings || {},
      selectedIndex: Math.max(0, Math.min(snapshot.selectedIndex ?? 0, Math.max(0, photos.length - 1))),
    };
  } catch {
    return null;
  }
}

export async function clearLastProject(): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(LAST_PROJECT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}
