import React from 'react';
import type {
  LoadedAudioTrack,
  PhotoAdjustments,
  PhotoItem,
  ProjectSettings,
} from '../types/editor';
import { AudioPanel } from './panels/AudioPanel';
import { ClipPanel } from './panels/ClipPanel';
import { EffectsPanel } from './panels/EffectsPanel';
import { StylePanel } from './panels/StylePanel';
import { TextPanel } from './panels/TextPanel';

export type SidebarTab = 'estilo' | 'foto' | 'texto' | 'efeitos' | 'audio';

interface SidebarPanelsProps {
  tab: SidebarTab;
  settings: ProjectSettings;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
  selectedPhoto: PhotoItem | undefined;
  selectedIndex: number;
  photoCount: number;
  onUpdatePhotoCaption: (index: number, caption: string) => void;
  onUpdatePhotoDuration: (index: number, duration: number | undefined) => void;
  onUpdatePhotoAdjustments: (index: number, patch: Partial<PhotoAdjustments>) => void;
  onUpdateClipProps: (index: number, patch: Partial<PhotoItem>) => void;
  onApplyColorToAll: (index: number) => void;
  onApplyFitToAll: (index: number) => void;
  onApplyTransitionToAll: (index: number) => void;
  onSplitClipAtPlayhead: () => void;
  onDuplicatePhoto: (index: number) => void;
  onUploadBgImage: (file: File) => void;
  onUploadWatermark: (file: File) => void;
  onUploadIntroImage: (file: File) => void;
  onUploadOutroImage: (file: File) => void;
  audioTrack: LoadedAudioTrack | null;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onSyncPhotosToAudio: () => void;
  onSyncPhotosToBeats: () => void;
  selectedOverlayId: string | null;
  onSelectOverlayId: (id: string | null) => void;
}

export const SidebarPanels = React.memo(function SidebarPanels(props: SidebarPanelsProps) {
  switch (props.tab) {
    case 'estilo':
      return (
        <StylePanel
          settings={props.settings}
          onSettingsChange={props.onSettingsChange}
          selectedPhoto={props.selectedPhoto}
          selectedIndex={props.selectedIndex}
          onUpdatePhotoAdjustments={props.onUpdatePhotoAdjustments}
          onUploadBgImage={props.onUploadBgImage}
        />
      );

    case 'foto':
      return (
        <ClipPanel
          settings={props.settings}
          onSettingsChange={props.onSettingsChange}
          selectedPhoto={props.selectedPhoto}
          selectedIndex={props.selectedIndex}
          photoCount={props.photoCount}
          onUpdatePhotoCaption={props.onUpdatePhotoCaption}
          onUpdatePhotoDuration={props.onUpdatePhotoDuration}
          onUpdatePhotoAdjustments={props.onUpdatePhotoAdjustments}
          onUpdateClipProps={props.onUpdateClipProps}
          onApplyColorToAll={props.onApplyColorToAll}
          onApplyFitToAll={props.onApplyFitToAll}
          onApplyTransitionToAll={props.onApplyTransitionToAll}
          onSplitClipAtPlayhead={props.onSplitClipAtPlayhead}
          onDuplicatePhoto={props.onDuplicatePhoto}
        />
      );

    case 'texto':
      return (
        <TextPanel
          settings={props.settings}
          onSettingsChange={props.onSettingsChange}
          onUploadWatermark={props.onUploadWatermark}
          onUploadIntroImage={props.onUploadIntroImage}
          onUploadOutroImage={props.onUploadOutroImage}
          selectedOverlayId={props.selectedOverlayId}
          onSelectOverlayId={props.onSelectOverlayId}
        />
      );

    case 'efeitos':
      return (
        <EffectsPanel
          settings={props.settings}
          onSettingsChange={props.onSettingsChange}
        />
      );

    case 'audio':
      return (
        <AudioPanel
          settings={props.settings}
          onSettingsChange={props.onSettingsChange}
          photoCount={props.photoCount}
          audioTrack={props.audioTrack}
          onUploadAudio={props.onUploadAudio}
          onRemoveAudio={props.onRemoveAudio}
          onSyncPhotosToAudio={props.onSyncPhotosToAudio}
          onSyncPhotosToBeats={props.onSyncPhotosToBeats}
        />
      );
  }
});
