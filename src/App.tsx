import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ExportModal } from './components/ExportModal';
import { decodeAudioFile, detectAudioBeatTimestamps } from './lib/audio';
import {
  downloadEditedImage,
  downloadSnapshotPng,
  exportVideo,
  isMp4ExportSupported,
} from './lib/exporter';
import {
  createDemoPhotos,
  duplicatePhotoItem,
  exportProjectJson,
  fileToDataUrl,
  importProjectJson,
  loadImageElement,
  processMediaFile,
  revokePhotoUrls,
  splitMediaItemAtLocalTime,
} from './lib/media';
import { DEFAULT_SETTINGS } from './lib/palettes';
import { clearLastProject, loadLastProject, saveLastProject } from './lib/projectStorage';
import { getClipTimeRange, getTotalDuration } from './lib/timeline';
import {
  DEFAULT_PRO_EFFECTS,
  type ExportConfig,
  type ExportProgress,
  type ImageExportFormat,
  type LoadedAudioTrack,
  type PhotoAdjustments,
  type PhotoItem,
  type ProjectSettings,
  type ResolutionPreset,
} from './types/editor';

const STORAGE_KEY = 'ursinho-arts-settings-v5';

interface HistorySnapshot {
  settings: ProjectSettings;
  photos: PhotoItem[];
}

function loadSavedSettings(): ProjectSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ProjectSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      styleOptions: { ...DEFAULT_SETTINGS.styleOptions, ...(parsed.styleOptions ?? {}) },
      proEffects: { ...DEFAULT_PRO_EFFECTS, ...(parsed.proEffects ?? {}) },
      captionStyle: { ...DEFAULT_SETTINGS.captionStyle, ...(parsed.captionStyle ?? {}) },
      intro: { ...DEFAULT_SETTINGS.intro, ...(parsed.intro ?? {}) },
      background: { ...DEFAULT_SETTINGS.background, ...(parsed.background ?? {}) },
      watermark: { ...DEFAULT_SETTINGS.watermark, ...(parsed.watermark ?? {}) },
      audio: { ...DEFAULT_SETTINGS.audio, ...(parsed.audio ?? {}) },
      overlays: Array.isArray(parsed.overlays) ? parsed.overlays : [],
      effects: Array.isArray(parsed.effects) ? parsed.effects : DEFAULT_SETTINGS.effects,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<ProjectSettings>(loadSavedSettings);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isImporting, setIsImporting] = useState(false);

  const [audioTrack, setAudioTrack] = useState<LoadedAudioTrack | null>(null);
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [watermarkImage, setWatermarkImage] = useState<HTMLImageElement | null>(null);
  const [introImage, setIntroImage] = useState<HTMLImageElement | null>(null);
  const [outroImage, setOutroImage] = useState<HTMLImageElement | null>(null);

  const [past, setPast] = useState<HistorySnapshot[]>([]);
  const [future, setFuture] = useState<HistorySnapshot[]>([]);
  const autosaveReadyRef = useRef(false);
  const autosaveTimerRef = useRef<number | null>(null);

  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' | 'ok' } | null>(
    null
  );
  const [exportOpen, setExportOpen] = useState(false);
  const [exportConfig, setExportConfig] = useState<ExportConfig>({
    format: isMp4ExportSupported() ? 'mp4' : 'webm',
    resolution: '720p',
    fps: 24,
    quality: 'standard',
    includeAudio: true,
  });
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    status: 'idle',
    currentFrame: 0,
    totalFrames: 0,
    percent: 0,
    message: '',
  });

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const settingsSaveTimerRef = useRef<number | null>(null);
  const photosRef = useRef<PhotoItem[]>([]);
  photosRef.current = photos;
  const settingsRef = useRef<ProjectSettings>(settings);
  settingsRef.current = settings;
  const lastHistoryPushRef = useRef(0);
  const currentTimeRef = useRef(0);

  const showToast = useCallback((message: string, tone: 'info' | 'error' | 'ok' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const pushHistory = useCallback(
    (snapSettings: ProjectSettings, snapPhotos: PhotoItem[]) => {
      const now = Date.now();
      if (now - lastHistoryPushRef.current < 350) return;
      lastHistoryPushRef.current = now;
      setPast((prev) => [...prev.slice(-19), { settings: snapSettings, photos: snapPhotos }]);
      setFuture([]);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setFuture((f) => [{ settings: settingsRef.current, photos: photosRef.current }, ...f.slice(0, 19)]);
      setSettings(last.settings);
      setPhotos(last.photos);
      setSelectedIndex((idx) => Math.max(0, Math.min(idx, Math.max(0, last.photos.length - 1))));
      showToast('Ação desfeita.', 'info');
      return prev.slice(0, -1);
    });
  }, [showToast]);

  const handleRedo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPast((p) => [...p.slice(-19), { settings: settingsRef.current, photos: photosRef.current }]);
      setSettings(next.settings);
      setPhotos(next.photos);
      setSelectedIndex((idx) => Math.max(0, Math.min(idx, Math.max(0, next.photos.length - 1))));
      showToast('Ação refeita.', 'info');
      return prev.slice(1);
    });
  }, [showToast]);

  // Debounced persistence of user preferences (avoids synchronous JSON/disk writes during slider drags)
  useEffect(() => {
    if (settingsSaveTimerRef.current !== null) window.clearTimeout(settingsSaveTimerRef.current);
    settingsSaveTimerRef.current = window.setTimeout(() => {
      try {
        const slim: ProjectSettings = {
          ...settings,
          intro: { ...settings.intro, imageUrl: undefined },
          outroImageUrl: undefined,
          background: { ...settings.background, imageUrl: undefined },
          watermark: { ...settings.watermark, imageUrl: undefined },
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      } catch {
        // Ignore quota errors
      }
    }, 400);
    return () => {
      if (settingsSaveTimerRef.current !== null) window.clearTimeout(settingsSaveTimerRef.current);
    };
  }, [settings]);

  // Keep decoded background/watermark/intro/outro HTMLImageElements in sync
  useEffect(() => {
    if (!settings.background.imageUrl) {
      setBgImage(null);
      return;
    }
    loadImageElement(settings.background.imageUrl, 'fundo')
      .then(setBgImage)
      .catch(() => setBgImage(null));
  }, [settings.background.imageUrl]);

  useEffect(() => {
    if (!settings.watermark.imageUrl) {
      setWatermarkImage(null);
      return;
    }
    loadImageElement(settings.watermark.imageUrl, 'logo')
      .then(setWatermarkImage)
      .catch(() => setWatermarkImage(null));
  }, [settings.watermark.imageUrl]);

  useEffect(() => {
    if (!settings.intro.imageUrl) {
      setIntroImage(null);
      return;
    }
    loadImageElement(settings.intro.imageUrl, 'intro')
      .then(setIntroImage)
      .catch(() => setIntroImage(null));
  }, [settings.intro.imageUrl]);

  useEffect(() => {
    if (!settings.outroImageUrl) {
      setOutroImage(null);
      return;
    }
    loadImageElement(settings.outroImageUrl, 'outro')
      .then(setOutroImage)
      .catch(() => setOutroImage(null));
  }, [settings.outroImageUrl]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (settingsSaveTimerRef.current !== null) window.clearTimeout(settingsSaveTimerRef.current);
      photosRef.current.forEach(revokePhotoUrls);
    };
  }, []);

  // Automatically restore the last saved project (photos, edits, intro/outro images, settings) on startup
  useEffect(() => {
    let active = true;
    loadLastProject()
      .then((restored) => {
        if (!active) return;
        if (restored && restored.photos.length > 0 && photosRef.current.length === 0) {
          setPhotos(restored.photos);
          setSelectedIndex(restored.selectedIndex);
          if (restored.settings) {
            setSettings((prev) => ({
              ...prev,
              ...restored.settings,
              styleOptions: { ...prev.styleOptions, ...(restored.settings.styleOptions ?? {}) },
              proEffects: { ...DEFAULT_PRO_EFFECTS, ...(restored.settings.proEffects ?? {}) },
              captionStyle: { ...prev.captionStyle, ...(restored.settings.captionStyle ?? {}) },
              intro: { ...prev.intro, ...(restored.settings.intro ?? {}) },
              background: { ...prev.background, ...(restored.settings.background ?? {}) },
              watermark: { ...prev.watermark, ...(restored.settings.watermark ?? {}) },
              audio: { ...prev.audio, ...(restored.settings.audio ?? {}) },
            }));
          }
          showToast(`Último projeto restaurado (${restored.photos.length} mídia(s)).`, 'ok');
        }
      })
      .finally(() => {
        if (active) autosaveReadyRef.current = true;
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Debounced autosave of the full last project into IndexedDB (100% local/client-side)
  useEffect(() => {
    if (!autosaveReadyRef.current || photos.length === 0) return;
    if (autosaveTimerRef.current !== null) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      void saveLastProject(photos, settings, selectedIndex);
    }, 1000);
    return () => {
      if (autosaveTimerRef.current !== null) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [photos, settings, selectedIndex]);

  const renderAssets = useMemo(
    () => ({ bgImage, watermarkImage, introImage, outroImage, audioTrack }),
    [bgImage, watermarkImage, introImage, outroImage, audioTrack]
  );

  const handleSettingsChange = useCallback(
    (patch: Partial<ProjectSettings>) => {
      pushHistory(settingsRef.current, photosRef.current);
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [pushHistory]
  );

  const handleTimeChange = useCallback((t: number) => {
    currentTimeRef.current = t;
  }, []);

  const handleImportFiles = useCallback(
    async (files: File[], replace = false) => {
      setIsImporting(true);
      const loaded: PhotoItem[] = [];
      let failed = 0;
      for (const file of files) {
        try {
          loaded.push(await processMediaFile(file));
        } catch (err) {
          failed++;
          console.warn('Falha ao importar:', file.name, err);
        }
      }
      setIsImporting(false);
      if (loaded.length === 0) {
        showToast('Nenhuma imagem ou vídeo válido foi carregado.', 'error');
        return;
      }
      pushHistory(settings, photos);
      setPhotos((prev) => (replace ? loaded : [...prev, ...loaded]));
      if (replace) setSelectedIndex(0);
      showToast(
        failed > 0
          ? `${loaded.length} clipe(s) adicionado(s) · ${failed} falhou.`
          : `${loaded.length} clipe(s) adicionado(s).`,
        failed > 0 ? 'info' : 'ok'
      );
    },
    [pushHistory, settings, photos, showToast]
  );

  const handleLoadDemo = useCallback(async () => {
    setIsImporting(true);
    try {
      const demo = await createDemoPhotos();
      pushHistory(settings, photos);
      setPhotos(demo);
      setSelectedIndex(0);
      showToast('4 artes de exemplo carregadas.', 'ok');
    } catch {
      showToast('Falha ao gerar galeria de exemplo.', 'error');
    } finally {
      setIsImporting(false);
    }
  }, [pushHistory, settings, photos, showToast]);

  const handleUpdatePhotoCaption = useCallback(
    (index: number, caption: string) => {
      setPhotos((prev) =>
        prev.map((item, i) => (i === index ? { ...item, caption: caption.slice(0, 120) } : item))
      );
    },
    []
  );

  const handleUpdatePhotoDuration = useCallback(
    (index: number, durationOverride: number | undefined) => {
      pushHistory(settingsRef.current, photosRef.current);
      setPhotos((prev) => {
        const firstPhotoIndex = prev.findIndex((item) => item.mediaType !== 'video');
        const target = prev[index];
        const syncAllPhotos =
          target &&
          target.mediaType !== 'video' &&
          firstPhotoIndex !== -1 &&
          index === firstPhotoIndex;

        return prev.map((item, i) => {
          if (syncAllPhotos && item.mediaType !== 'video') {
            return { ...item, durationOverride };
          }
          return i === index ? { ...item, durationOverride } : item;
        });
      });
    },
    [pushHistory]
  );

  const handleUpdatePhotoAdjustments = useCallback(
    (index: number, patch: Partial<PhotoAdjustments>) => {
      pushHistory(settingsRef.current, photosRef.current);
      setPhotos((prev) =>
        prev.map((item, i) =>
          i === index ? { ...item, adjustments: { ...item.adjustments, ...patch } } : item
        )
      );
    },
    [pushHistory]
  );

  const handleUpdateClipProps = useCallback(
    (index: number, patch: Partial<PhotoItem>) => {
      pushHistory(settingsRef.current, photosRef.current);
      setPhotos((prev) =>
        prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
      );
    },
    [pushHistory]
  );

  const handleSplitClipAtTime = useCallback(
    async (timeSec: number) => {
      if (photos.length === 0) return;
      const target = photos[selectedIndex];
      const range = getClipTimeRange(selectedIndex, photos, settings);
      if (!target || !range) return;

      const minDur = target.mediaType === 'video' ? 0.6 : 0.8;
      if (range.holdDuration < minDur) {
        showToast('Este clipe é curto demais para dividir.', 'error');
        return;
      }

      const rawLocal = timeSec - range.holdStart;
      const localSplit =
        rawLocal > 0.3 && rawLocal < range.holdDuration - 0.3
          ? rawLocal
          : range.holdDuration / 2;

      try {
        const [partA, partB] = await splitMediaItemAtLocalTime(target, localSplit, range.holdDuration);
        pushHistory(settings, photos);
        setPhotos((prev) => {
          const next = [...prev];
          next.splice(selectedIndex, 1, partA, partB);
          return next;
        });
        setSelectedIndex(selectedIndex + 1);
        showToast('Clipe dividido em 2 partes.', 'ok');
      } catch {
        showToast('Falha ao dividir clipe.', 'error');
      }
    },
    [photos, selectedIndex, settings, pushHistory, showToast]
  );

  const handleDuplicatePhoto = useCallback(
    async (index: number) => {
      const source = photosRef.current[index];
      if (!source) return;
      try {
        const copy = await duplicatePhotoItem(source);
        pushHistory(settingsRef.current, photosRef.current);
        setPhotos((prev) => {
          const next = [...prev];
          next.splice(index + 1, 0, copy);
          return next;
        });
        setSelectedIndex(index + 1);
        showToast('Clipe duplicado.', 'ok');
      } catch {
        showToast('Falha ao duplicar clipe.', 'error');
      }
    },
    [pushHistory, showToast]
  );

  const handleRemovePhoto = useCallback(
    (index: number) => {
      pushHistory(settingsRef.current, photosRef.current);
      setPhotos((prev) => {
        const next = prev.filter((_, i) => i !== index);
        setSelectedIndex((curr) => {
          if (next.length === 0) return 0;
          if (curr >= next.length) return next.length - 1;
          if (curr > index) return curr - 1;
          return curr;
        });
        return next;
      });
      showToast('Foto removida.', 'info');
    },
    [pushHistory, showToast]
  );

  const handleReorderPhotos = useCallback(
    (from: number, to: number) => {
      const len = photosRef.current.length;
      if (from < 0 || to < 0 || from >= len || to >= len || from === to) return;
      pushHistory(settingsRef.current, photosRef.current);
      setPhotos((prev) => {
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
      setSelectedIndex((curr) => {
        if (curr === from) return to;
        if (from < curr && to >= curr) return curr - 1;
        if (from > curr && to <= curr) return curr + 1;
        return curr;
      });
    },
    [pushHistory]
  );

  const handleApplyColorToAll = useCallback(
    (index: number) => {
      const list = photosRef.current;
      const src = list[index];
      if (!src || list.length < 2) return;
      const adj = src.adjustments;
      pushHistory(settingsRef.current, list);
      setPhotos((prev) =>
        prev.map((item) => ({
          ...item,
          adjustments: {
            ...item.adjustments,
            filter: adj.filter,
            filterIntensity: adj.filterIntensity ?? 100,
            brightness: adj.brightness,
            contrast: adj.contrast,
            saturation: adj.saturation,
            vibrance: adj.vibrance ?? 0,
            exposure: adj.exposure ?? 0,
            shadows: adj.shadows ?? 0,
            highlights: adj.highlights ?? 0,
            sharpen: adj.sharpen ?? 0,
            temperature: adj.temperature ?? 0,
            sepia: adj.sepia ?? 0,
            hueRotate: adj.hueRotate ?? 0,
            blur: adj.blur ?? 0,
            opacity: adj.opacity ?? 100,
            gradeShadowsTint: adj.gradeShadowsTint ?? 0,
            gradeMidtonesWarmth: adj.gradeMidtonesWarmth ?? 0,
            gradeHighlightsTint: adj.gradeHighlightsTint ?? 0,
            motionPreset: adj.motionPreset ?? 'auto',
          },
        }))
      );
      showToast('Ajustes de cor aplicados a todos os clipes.', 'ok');
    },
    [pushHistory, showToast]
  );

  const handleApplyFitToAll = useCallback(
    (index: number) => {
      const list = photosRef.current;
      const src = list[index];
      if (!src || list.length < 2) return;
      const { fitMode, focalPoint } = src.adjustments;
      pushHistory(settingsRef.current, list);
      setPhotos((prev) =>
        prev.map((item) => ({
          ...item,
          adjustments: {
            ...item.adjustments,
            fitMode,
            focalPoint,
          },
        }))
      );
      showToast(
        fitMode === 'blur-bg'
          ? 'Enquadramento "Inteira (blur)" aplicado a todos os clipes.'
          : 'Enquadramento "Preencher" aplicado a todos os clipes.',
        'ok'
      );
    },
    [pushHistory, showToast]
  );

  const handleApplyTransitionToAll = useCallback(
    (index: number) => {
      const list = photosRef.current;
      const src = list[index];
      if (!src || list.length < 2) return;
      const tr = src.adjustments.transitionIn;
      const trDur = src.adjustments.transitionDuration;
      pushHistory(settingsRef.current, list);
      setPhotos((prev) =>
        prev.map((item) => ({
          ...item,
          adjustments: {
            ...item.adjustments,
            transitionIn: tr,
            transitionDuration: trDur,
          },
        }))
      );
      showToast('Transição aplicada a todos os clipes.', 'ok');
    },
    [pushHistory, showToast]
  );

  const handleReverseTimeline = useCallback(() => {
    const list = photosRef.current;
    if (list.length < 2) return;
    pushHistory(settingsRef.current, list);
    setPhotos((prev) => [...prev].reverse());
    setSelectedIndex((curr) => list.length - 1 - curr);
    showToast('Ordem dos clipes invertida.', 'ok');
  }, [pushHistory, showToast]);

  const handleClearAll = useCallback(() => {
    pushHistory(settingsRef.current, photosRef.current);
    setPhotos([]);
    setSelectedIndex(0);
    void clearLastProject();
    showToast('Timeline limpa e projeto salvo removido.', 'info');
  }, [pushHistory, showToast]);

  const handleUploadBgImage = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await fileToDataUrl(file, 1440);
        const cur = settingsRef.current;
        handleSettingsChange({ background: { ...cur.background, mode: 'image', imageUrl: dataUrl } });
        showToast('Fundo personalizado aplicado.', 'ok');
      } catch {
        showToast('Falha ao carregar imagem de fundo.', 'error');
      }
    },
    [handleSettingsChange, showToast]
  );

  const handleUploadWatermark = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await fileToDataUrl(file, 640);
        const cur = settingsRef.current;
        handleSettingsChange({ watermark: { ...cur.watermark, enabled: true, imageUrl: dataUrl } });
        showToast('Logo PNG aplicada.', 'ok');
      } catch {
        showToast('Falha ao carregar logo.', 'error');
      }
    },
    [handleSettingsChange, showToast]
  );

  const handleUploadIntroImage = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await fileToDataUrl(file, 1440);
        const cur = settingsRef.current;
        handleSettingsChange({
          intro: {
            ...cur.intro,
            enabled: true,
            imageUrl: dataUrl,
            imageFit: cur.intro.imageFit ?? 'cover',
            imageOpacity: cur.intro.imageOpacity ?? 100,
            showTextOverImage: cur.intro.showTextOverImage ?? true,
          },
        });
        showToast('Imagem da intro aplicada.', 'ok');
      } catch {
        showToast('Falha ao carregar imagem da intro.', 'error');
      }
    },
    [handleSettingsChange, showToast]
  );

  const handleUploadOutroImage = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await fileToDataUrl(file, 1440);
        const cur = settingsRef.current;
        handleSettingsChange({
          showOutro: true,
          outroImageUrl: dataUrl,
          outroImageFit: cur.outroImageFit ?? 'cover',
          outroImageOpacity: cur.outroImageOpacity ?? 100,
          outroShowTextOverImage: cur.outroShowTextOverImage ?? true,
        });
        showToast('Imagem final aplicada.', 'ok');
      } catch {
        showToast('Falha ao carregar imagem final.', 'error');
      }
    },
    [handleSettingsChange, showToast]
  );

  const handleUploadAudio = useCallback(
    async (file: File) => {
      try {
        const track = await decodeAudioFile(file);
        setAudioTrack(track);
        setSettings((prev) => ({
          ...prev,
          audio: {
            ...prev.audio,
            enabled: true,
            name: track.name,
            trimStart: 0,
            trimEnd: 0,
          },
        }));
        showToast(`Áudio carregado: ${track.name}`, 'ok');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Formato de áudio inválido.';
        showToast(msg, 'error');
      }
    },
    [showToast]
  );

  const handleRemoveAudio = useCallback(() => {
    setAudioTrack(null);
    setSettings((prev) => ({ ...prev, audio: { ...prev.audio, name: '' } }));
    showToast('Trilha sonora removida.', 'info');
  }, [showToast]);

  const handleSyncPhotosToAudio = useCallback(() => {
    if (!audioTrack || photos.length === 0) return;
    const trimStart = Math.max(0, Math.min(settings.audio.trimStart, audioTrack.duration - 0.1));
    const trimEnd =
      settings.audio.trimEnd > trimStart
        ? Math.min(settings.audio.trimEnd, audioTrack.duration)
        : audioTrack.duration;
    const audioLen = Math.max(1, trimEnd - trimStart);
    const introDur = settings.intro.enabled ? settings.intro.duration : 0;
    const outroDur = settings.showOutro ? settings.outroDuration : 0;
    const transTotal = Math.max(0, photos.length - 1) * settings.transitionTime;
    const available = Math.max(photos.length * 0.8, audioLen - introDur - outroDur - transTotal);
    const perPhoto = Math.max(0.8, Math.round((available / photos.length) * 10) / 10);

    pushHistory(settings, photos);
    setPhotos((prev) => prev.map((p) => ({ ...p, durationOverride: perPhoto })));
    showToast(`Cada foto ajustada para ${perPhoto.toFixed(1)}s.`, 'ok');
  }, [audioTrack, photos, settings, pushHistory, showToast]);

  const handleSyncPhotosToBeats = useCallback(() => {
    if (!audioTrack || photos.length === 0) {
      showToast('Importe uma música e pelo menos uma foto antes de sincronizar.', 'error');
      return;
    }
    const trimStart = Math.max(0, Math.min(settings.audio.trimStart, audioTrack.duration - 0.1));
    const trimEnd =
      settings.audio.trimEnd > trimStart
        ? Math.min(settings.audio.trimEnd, audioTrack.duration)
        : audioTrack.duration;
    const beats = detectAudioBeatTimestamps(audioTrack, trimStart, trimEnd, 0.65);

    if (beats.length < 2) {
      showToast('Poucas batidas nítidas detectadas — use a distribuição igual.', 'info');
      return;
    }

    const introDur = settings.intro.enabled ? settings.intro.duration : 0;
    const trTime = settings.transitionTime;
    const cutPoints = beats.filter((b) => b >= introDur + 0.45);
    const usable = cutPoints.length >= 2 ? cutPoints : beats;

    pushHistory(settings, photos);
    setPhotos((prev) =>
      prev.map((p, i) => {
        const startT = i === 0 ? 0 : usable[(i - 1) % usable.length];
        const endT = usable[i % usable.length];
        let rawDur = endT > startT ? endT - startT : 1.8;
        if (i === 0 && introDur > 0 && rawDur > introDur + 0.5) rawDur -= introDur;
        const clamped = Math.max(0.4, Math.min(8, Math.round((rawDur + (i > 0 ? trTime : 0)) * 10) / 10));
        return { ...p, durationOverride: clamped };
      })
    );
    showToast(`Cortes sincronizados com ${usable.length} batida(s) da música.`, 'ok');
  }, [audioTrack, photos, settings, pushHistory, showToast]);

  const handleSaveProject = useCallback(() => {
    if (photos.length === 0) return;
    try {
      exportProjectJson(photos, settings);
      showToast('Projeto salvo em arquivo .ursinho.json.', 'ok');
    } catch {
      showToast('Falha ao salvar projeto.', 'error');
    }
  }, [photos, settings, showToast]);

  const handleOpenProject = useCallback(
    async (file: File) => {
      setIsImporting(true);
      try {
        const loaded = await importProjectJson(file);
        pushHistory(settings, photos);
        setPhotos(loaded.photos);
        setSettings((prev) => ({
          ...prev,
          ...loaded.settings,
          styleOptions: { ...prev.styleOptions, ...(loaded.settings.styleOptions ?? {}) },
          proEffects: { ...DEFAULT_PRO_EFFECTS, ...(loaded.settings.proEffects ?? {}) },
          captionStyle: { ...prev.captionStyle, ...(loaded.settings.captionStyle ?? {}) },
          intro: { ...prev.intro, ...(loaded.settings.intro ?? {}) },
          background: { ...prev.background, ...(loaded.settings.background ?? {}) },
          watermark: { ...prev.watermark, ...(loaded.settings.watermark ?? {}) },
          audio: { ...prev.audio, ...(loaded.settings.audio ?? {}) },
        }));
        setSelectedIndex(0);
        showToast(`Projeto aberto (${loaded.photos.length} fotos).`, 'ok');
      } catch {
        showToast('Arquivo de projeto inválido.', 'error');
      } finally {
        setIsImporting(false);
      }
    },
    [pushHistory, settings, photos, showToast]
  );

  const handleCaptureSnapshot = useCallback(
    (timeSec: number) => {
      if (photos.length === 0) return;
      downloadSnapshotPng(photos, settings, renderAssets, timeSec, '1080p');
      showToast('Capa PNG baixada em alta resolução.', 'ok');
    },
    [photos, settings, renderAssets, showToast]
  );

  const handleExportImage = useCallback(
    (opts: { format: ImageExportFormat; resolution: ResolutionPreset; quality: number }) => {
      if (photos.length === 0) return;
      downloadEditedImage(photos, settings, renderAssets, currentTimeRef.current, opts);
      showToast(
        `Foto salva em ${opts.format === 'jpeg' ? `JPG (${Math.round(opts.quality * 100)}%)` : 'PNG'} (${opts.resolution}).`,
        'ok'
      );
    },
    [photos, settings, renderAssets, showToast]
  );

  const handleOpenExport = () => {
    if (photos.length === 0) {
      showToast('Importe fotos antes de exportar.', 'error');
      return;
    }
    setExportProgress({
      status: 'idle',
      currentFrame: 0,
      totalFrames: 0,
      percent: 0,
      message: '',
    });
    setExportOpen(true);
  };

  const handleStartExport = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await exportVideo(photos, settings, renderAssets, exportConfig, setExportProgress, controller.signal);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao exportar vídeo.';
      setExportProgress({
        status: 'error',
        currentFrame: 0,
        totalFrames: 0,
        percent: 0,
        message: msg,
      });
    } finally {
      abortRef.current = null;
    }
  };

  const totalDuration = getTotalDuration(photos, settings);
  const hasAnyAudio =
    Boolean(audioTrack) ||
    photos.some(
      (p) =>
        p.mediaType === 'video' &&
        Boolean(p.audioBuffer) &&
        (p.keepOriginalAudio ?? true) &&
        !p.clipMuted &&
        (p.clipVolume ?? 100) > 0
    );

  return (
    <div className="flex h-full flex-col bg-[#0B0D12] text-[#E6E9F0]">
      <header className="flex h-12 shrink-0 items-center justify-between gap-6 border-b border-[#1F2431] bg-[#0B0D12] px-4">
        <a
          href="#editor"
          onClick={(e) => e.preventDefault()}
          className="font-display text-lg font-semibold italic tracking-tight text-white whitespace-nowrap shrink-0"
        >
          UrsinhO_ArTs
        </a>

        <div className="hidden min-w-0 items-center text-xs text-[#8B95A7] sm:flex">
          <span className="truncate">{settings.projectName || 'Sem título'}</span>
        </div>

        <div className="flex items-center shrink-0">
          <button
            onClick={handleOpenExport}
            disabled={photos.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar
          </button>
        </div>
      </header>

      <EditorWorkspace
        photos={photos}
        selectedIndex={selectedIndex}
        onSelectIndex={setSelectedIndex}
        settings={settings}
        onSettingsChange={handleSettingsChange}
        renderAssets={renderAssets}
        audioTrack={audioTrack}
        onImportFiles={handleImportFiles}
        onLoadDemo={handleLoadDemo}
        onUpdatePhotoCaption={handleUpdatePhotoCaption}
        onUpdatePhotoDuration={handleUpdatePhotoDuration}
        onUpdatePhotoAdjustments={handleUpdatePhotoAdjustments}
        onUpdateClipProps={handleUpdateClipProps}
        onApplyColorToAll={handleApplyColorToAll}
        onApplyFitToAll={handleApplyFitToAll}
        onApplyTransitionToAll={handleApplyTransitionToAll}
        onSplitClipAtTime={handleSplitClipAtTime}
        onDuplicatePhoto={handleDuplicatePhoto}
        onRemovePhoto={handleRemovePhoto}
        onReorderPhotos={handleReorderPhotos}
        onReverseTimeline={handleReverseTimeline}
        onClearAll={handleClearAll}
        onUploadBgImage={handleUploadBgImage}
        onUploadWatermark={handleUploadWatermark}
        onUploadIntroImage={handleUploadIntroImage}
        onUploadOutroImage={handleUploadOutroImage}
        onUploadAudio={handleUploadAudio}
        onRemoveAudio={handleRemoveAudio}
        onSyncPhotosToAudio={handleSyncPhotosToAudio}
        onSyncPhotosToBeats={handleSyncPhotosToBeats}
        onTimeChange={handleTimeChange}
        onSaveProject={handleSaveProject}
        onOpenProject={handleOpenProject}
        onCaptureSnapshot={handleCaptureSnapshot}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        isImporting={isImporting}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        aspectRatio={settings.aspectRatio}
        durationSec={totalDuration}
        photoCount={photos.length}
        hasAudioTrack={hasAnyAudio}
        config={exportConfig}
        onConfigChange={setExportConfig}
        progress={exportProgress}
        onStartExport={handleStartExport}
        onCancelExport={() => abortRef.current?.abort()}
        onExportImage={handleExportImage}
      />

      {toast && (
        <div
          role="status"
          className={`fixed top-16 right-4 z-40 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl ${
            toast.tone === 'error'
              ? 'border-rose-500/40 bg-[#1B1217] text-rose-200'
              : toast.tone === 'ok'
                ? 'border-emerald-500/40 bg-[#101B17] text-emerald-200'
                : 'border-[#2C3446] bg-[#141822] text-[#E6E9F0]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
