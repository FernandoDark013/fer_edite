import type { PhotoItem, ProjectSettings, SlideState, TimelineSegment } from '../types/editor';
import { DURATION_PRESETS } from './palettes';

export function getBaseHoldTime(settings: ProjectSettings): number {
  return DURATION_PRESETS[settings.durationMode].hold;
}

export function getPhotoHoldTime(photo: PhotoItem | undefined, settings: ProjectSettings): number {
  if (photo?.mediaType === 'video') {
    const srcDur = Math.max(0.3, photo.sourceDuration ?? 3);
    const start = Math.max(0, Math.min(photo.trimStart ?? 0, srcDur - 0.3));
    const rawEnd =
      typeof photo.trimEnd === 'number' && photo.trimEnd > start ? photo.trimEnd : srcDur;
    const end = Math.max(start + 0.3, Math.min(rawEnd, srcDur));
    const speed = Math.max(0.25, Math.min(5, photo.playbackSpeed ?? 1));
    return Math.max(0.3, (end - start) / speed);
  }
  const override = photo?.durationOverride;
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0.4) {
    return override;
  }
  return getBaseHoldTime(settings);
}

/**
 * Maps elapsed timeline seconds within a clip to the corresponding source video timestamp.
 */
export function getClipSourceTime(photo: PhotoItem, timeInClip: number): number {
  const srcDur = Math.max(0.3, photo.sourceDuration ?? 0.3);
  const start = Math.max(0, Math.min(photo.trimStart ?? 0, srcDur - 0.1));
  const rawEnd =
    typeof photo.trimEnd === 'number' && photo.trimEnd > start ? photo.trimEnd : srcDur;
  const end = Math.max(start + 0.1, Math.min(rawEnd, srcDur));
  const speed = Math.max(0.25, Math.min(5, photo.playbackSpeed ?? 1));
  return Math.max(start, Math.min(end - 0.02, start + Math.max(0, timeInClip) * speed));
}

export function getIntroDuration(settings: ProjectSettings): number {
  return settings.intro.enabled ? Math.max(0.3, Math.min(15, settings.intro.duration)) : 0;
}

export function getOutroDuration(settings: ProjectSettings): number {
  return settings.showOutro ? Math.max(0.5, settings.outroDuration) : 0;
}

/**
 * Builds deterministic timeline segments supporting optional Intro card,
 * per-photo hold durations, trimmed/speed-adjusted video clips, transitions, and Outro card.
 */
export function buildTimelineSegments(
  photos: PhotoItem[],
  settings: ProjectSettings
): {
  segments: TimelineSegment[];
  introDuration: number;
  mediaStart: number;
  mediaDuration: number;
  outroStart: number;
  totalDuration: number;
} {
  if (photos.length === 0) {
    return {
      segments: [],
      introDuration: 0,
      mediaStart: 0,
      mediaDuration: 0,
      outroStart: 0,
      totalDuration: 0,
    };
  }

  const introDuration = getIntroDuration(settings);
  const outroDuration = getOutroDuration(settings);
  const trans = Math.max(0.05, settings.transitionTime);
  const segments: TimelineSegment[] = [];
  let cursor = introDuration;

  for (let i = 0; i < photos.length; i++) {
    const holdDuration = getPhotoHoldTime(photos[i], settings);
    const holdStart = cursor;
    const holdEnd = cursor + holdDuration;
    const hasNext = i < photos.length - 1;
    const nextOverride = hasNext ? photos[i + 1]?.adjustments.transitionDuration : undefined;
    const clipTrans =
      typeof nextOverride === 'number' && Number.isFinite(nextOverride) && nextOverride >= 0.1
        ? Math.max(0.15, Math.min(1.5, nextOverride))
        : trans;
    const transEnd = hasNext ? holdEnd + clipTrans : holdEnd;

    segments.push({
      photoIndex: i,
      holdStart,
      holdEnd,
      transEnd,
      holdDuration,
    });

    cursor = transEnd;
  }

  const outroStart = cursor;
  const mediaDuration = outroStart - introDuration;
  return {
    segments,
    introDuration,
    mediaStart: introDuration,
    mediaDuration,
    outroStart,
    totalDuration: outroStart + outroDuration,
  };
}

export function getTotalDuration(photos: PhotoItem[], settings: ProjectSettings): number {
  return buildTimelineSegments(photos, settings).totalDuration;
}

export function getClipTimeRange(
  index: number,
  photos: PhotoItem[],
  settings: ProjectSettings
): TimelineSegment | null {
  const { segments } = buildTimelineSegments(photos, settings);
  if (index < 0 || index >= segments.length) return null;
  return segments[index];
}

export function getPhotoStartTime(
  index: number,
  photos: PhotoItem[],
  settings: ProjectSettings
): number {
  const { segments } = buildTimelineSegments(photos, settings);
  if (segments.length === 0) return 0;
  const clamped = Math.max(0, Math.min(index, segments.length - 1));
  return segments[clamped].holdStart;
}

function easeInOutSmooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function getSlideState(
  rawTime: number,
  photos: PhotoItem[],
  settings: ProjectSettings
): SlideState {
  if (photos.length === 0) {
    return {
      effectiveIndex: 0,
      currentPhotoIndex: 0,
      fromIndex: 0,
      toIndex: 0,
      isPaused: true,
      timeInPhoto: 0,
      photoDuration: 2,
      inTransition: false,
      transitionProgress: 1,
      easedProgress: 1,
      isIntro: false,
      introProgress: 0,
      isOutro: false,
      outroAlpha: 0,
    };
  }

  const { segments, introDuration, outroStart, totalDuration } = buildTimelineSegments(
    photos,
    settings
  );
  const t = Math.max(0, Math.min(rawTime, totalDuration));

  if (introDuration > 0 && t < introDuration) {
    return {
      effectiveIndex: 0,
      currentPhotoIndex: 0,
      fromIndex: 0,
      toIndex: 0,
      isPaused: true,
      timeInPhoto: 0,
      photoDuration: segments[0].holdDuration,
      inTransition: false,
      transitionProgress: 1,
      easedProgress: 1,
      isIntro: true,
      introProgress: t / Math.max(0.01, introDuration),
      isOutro: false,
      outroAlpha: 0,
    };
  }

  if (settings.showOutro && t >= outroStart) {
    const outroLocal = t - outroStart;
    const fadeIn = Math.min(1, outroLocal / 0.35);
    const lastIdx = photos.length - 1;
    const lastSeg = segments[lastIdx];
    return {
      effectiveIndex: lastIdx,
      currentPhotoIndex: lastIdx,
      fromIndex: lastIdx,
      toIndex: lastIdx,
      isPaused: true,
      timeInPhoto: lastSeg.holdDuration,
      photoDuration: lastSeg.holdDuration,
      inTransition: false,
      transitionProgress: 1,
      easedProgress: 1,
      isIntro: false,
      introProgress: 1,
      isOutro: true,
      outroAlpha: fadeIn,
    };
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (t < seg.holdEnd || i === segments.length - 1) {
      return {
        effectiveIndex: i,
        currentPhotoIndex: i,
        fromIndex: i,
        toIndex: i,
        isPaused: true,
        timeInPhoto: Math.max(0, Math.min(t - seg.holdStart, seg.holdDuration)),
        photoDuration: seg.holdDuration,
        inTransition: false,
        transitionProgress: 1,
        easedProgress: 1,
        isIntro: false,
        introProgress: 1,
        isOutro: false,
        outroAlpha: 0,
      };
    }

    if (t < seg.transEnd) {
      const transDur = Math.max(0.0001, seg.transEnd - seg.holdEnd);
      const progress = (t - seg.holdEnd) / transDur;
      const eased = easeInOutSmooth(progress);
      return {
        effectiveIndex: i + eased,
        currentPhotoIndex: progress < 0.5 ? i : i + 1,
        fromIndex: i,
        toIndex: i + 1,
        isPaused: false,
        timeInPhoto: 0,
        photoDuration: segments[i + 1].holdDuration,
        inTransition: true,
        transitionProgress: progress,
        easedProgress: eased,
        isIntro: false,
        introProgress: 1,
        isOutro: false,
        outroAlpha: 0,
      };
    }
  }

  const last = segments[segments.length - 1];
  return {
    effectiveIndex: last.photoIndex,
    currentPhotoIndex: last.photoIndex,
    fromIndex: last.photoIndex,
    toIndex: last.photoIndex,
    isPaused: true,
    timeInPhoto: last.holdDuration,
    photoDuration: last.holdDuration,
    inTransition: false,
    transitionProgress: 1,
    easedProgress: 1,
    isIntro: false,
    introProgress: 1,
    isOutro: false,
    outroAlpha: 0,
  };
}
