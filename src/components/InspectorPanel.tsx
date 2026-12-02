import React from 'react';
import { Activity, Download, Shirt, Sliders, Smile, Sparkles } from 'lucide-react';
import {
  AudioLipSyncEnvelope,
  CameraState,
  ExportSettings,
  ExpressionPresetId,
  ExpressionState,
  InspectorTab,
  InterpolationMode,
  PhysicsState,
  PoseEditorState,
  PropCustomizationState,
  ProportionState,
  RenderPassId,
  SavedCastEntry,
  StudioCostumeState,
  StudioPresetId,
  StyleState,
  TimelineState,
  WorkbenchState,
} from '../types/workbench';
import { CostumeTab } from './tabs/CostumeTab';
import { ExportTab } from './tabs/ExportTab';
import { ExpressionTab } from './tabs/ExpressionTab';
import { MotionTab } from './tabs/MotionTab';
import { PoseTab } from './tabs/PoseTab';

interface InspectorPanelProps {
  state: WorkbenchState;
  activeTab: InspectorTab;
  videoProgress: number | null;
  audioEnvelope: AudioLipSyncEnvelope | null;
  savedCast: SavedCastEntry[];
  workspaceName: string | null;
  isSyncingWorkspace: boolean;
  onTabChange: (tab: InspectorTab) => void;
  onCharacterNameChange: (name: string) => void;
  onResetCharacter: () => void;
  onStudioChange: (patch: Partial<StudioCostumeState>) => void;
  onProportionsChange: (patch: Partial<ProportionState>) => void;
  onPropCustomChange: (patch: Partial<PropCustomizationState>) => void;
  onPhysicsChange: (patch: Partial<PhysicsState>) => void;
  onSelectStudioPreset: (presetId: StudioPresetId) => void;
  onStyleChange: (patch: Partial<StyleState>) => void;
  onTimelineChange: (patch: Partial<TimelineState>) => void;
  onCameraChange: (patch: Partial<CameraState>) => void;
  onExpressionPreset: (preset: ExpressionPresetId) => void;
  onExpressionChange: (patch: Partial<ExpressionState>) => void;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
  onPoseEditorChange: (patch: Partial<PoseEditorState>) => void;
  onAddKeyframe: (opts?: { includeCamera?: boolean; easing?: InterpolationMode }) => void;
  onDeleteKeyframe: (id: string) => void;
  onSelectKeyframe: (id: string) => void;
  onRenderPassChange: (pass: RenderPassId) => void;
  onExportSettingsChange: (patch: Partial<ExportSettings>) => void;
  onExportPng: () => void;
  onExportTurnaround: () => void;
  onExportSpriteSheet: () => void;
  onExportMultiAngleAtlas: () => void;
  onExportLipSyncSheet: () => void;
  onExportVideo: () => void;
  onSavePresetJson: () => void;
  onCopyRemotionSpec: () => void;
  onDownloadRemotionSpec: () => void;
  onCopyRemotionActorComponent: () => void;
  onConnectWorkspace: () => void;
  onSyncToWorkspace: () => void;
  onSaveToLibrary: () => void;
  onLoadFromLibrary: (id: string) => void;
  onDeleteFromLibrary: (id: string) => void;
  onExportCastBundle: () => void;
  onImportCastBundle: (file: File) => void;
}

const TABS: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
  { id: 'costume', label: 'Studio', icon: <Shirt size={14} /> },
  { id: 'motion', label: 'Gerak', icon: <Activity size={14} /> },
  { id: 'pose', label: 'Pose', icon: <Sliders size={14} /> },
  { id: 'expression', label: 'Wajah', icon: <Smile size={14} /> },
  { id: 'export', label: 'Ekspor', icon: <Download size={14} /> },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = React.memo(({
  state,
  activeTab,
  videoProgress,
  audioEnvelope,
  savedCast,
  workspaceName,
  isSyncingWorkspace,
  onTabChange,
  onCharacterNameChange,
  onResetCharacter,
  onStudioChange,
  onProportionsChange,
  onPropCustomChange,
  onPhysicsChange,
  onSelectStudioPreset,
  onStyleChange,
  onTimelineChange,
  onCameraChange,
  onExpressionPreset,
  onExpressionChange,
  onUploadAudio,
  onClearAudio,
  onPoseEditorChange,
  onAddKeyframe,
  onDeleteKeyframe,
  onSelectKeyframe,
  onRenderPassChange,
  onExportSettingsChange,
  onExportPng,
  onExportTurnaround,
  onExportSpriteSheet,
  onExportMultiAngleAtlas,
  onExportLipSyncSheet,
  onExportVideo,
  onSavePresetJson,
  onCopyRemotionSpec,
  onDownloadRemotionSpec,
  onCopyRemotionActorComponent,
  onConnectWorkspace,
  onSyncToWorkspace,
  onSaveToLibrary,
  onLoadFromLibrary,
  onDeleteFromLibrary,
  onExportCastBundle,
  onImportCastBundle,
}) => {
  return (
    <aside className="inspector-card" aria-label="Panel Kontrol Karakter Animasi Studio">
      <div className="inspector-header" style={{ flexDirection: 'column', gap: 8 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            padding: '4px 8px',
            borderRadius: 7,
            background: 'var(--accent-dim)',
            border: '1px solid rgba(217, 168, 93, 0.28)',
            fontSize: 11,
            fontWeight: 600,
            color: 'var(--accent-bright)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Sparkles size={12} />
            ANIMASI STUDIO v6.1 · 60 FPS + 3D PROP
          </span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            style={{ height: 22, padding: '0 7px', fontSize: 10.5 }}
            onClick={onResetCharacter}
          >
            Reset Preset
          </button>
        </div>

        <div style={{ width: '100%' }}>
          <input
            type="text"
            className="char-name-input"
            value={state.characterName}
            onChange={(e) => onCharacterNameChange(e.target.value)}
            aria-label="Nama karakter"
          />
          <div className="char-sub">{state.characterSubtitle}</div>
        </div>
      </div>

      <nav className="inspector-tabs" aria-label="Tab kontrol karakter">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      <div className="inspector-scroll">
        {activeTab === 'costume' && (
          <CostumeTab
            studio={state.studio}
            proportions={state.proportions}
            propCustom={state.propCustom}
            style={state.style}
            savedCast={savedCast}
            onStudioChange={onStudioChange}
            onProportionsChange={onProportionsChange}
            onPropCustomChange={onPropCustomChange}
            onSelectStudioPreset={onSelectStudioPreset}
            onStyleChange={onStyleChange}
            onSaveToLibrary={onSaveToLibrary}
            onLoadFromLibrary={onLoadFromLibrary}
            onDeleteFromLibrary={onDeleteFromLibrary}
            onExportCastBundle={onExportCastBundle}
            onImportCastBundle={onImportCastBundle}
          />
        )}

        {activeTab === 'motion' && (
          <MotionTab
            timeline={state.timeline}
            camera={state.camera}
            expression={state.expression}
            studio={state.studio}
            onTimelineChange={onTimelineChange}
            onCameraChange={onCameraChange}
            onExpressionPreset={onExpressionPreset}
            onStudioChange={onStudioChange}
          />
        )}

        {activeTab === 'pose' && (
          <PoseTab
            poseEditor={state.poseEditor}
            timeline={state.timeline}
            physics={state.physics}
            onPoseEditorChange={onPoseEditorChange}
            onTimelineChange={onTimelineChange}
            onPhysicsChange={onPhysicsChange}
            onAddKeyframe={onAddKeyframe}
            onDeleteKeyframe={onDeleteKeyframe}
            onSelectKeyframe={onSelectKeyframe}
          />
        )}

        {activeTab === 'expression' && (
          <ExpressionTab
            expression={state.expression}
            audioEnvelope={audioEnvelope}
            onExpressionPreset={onExpressionPreset}
            onExpressionChange={onExpressionChange}
            onUploadAudio={onUploadAudio}
            onClearAudio={onClearAudio}
          />
        )}

        {activeTab === 'export' && (
          <ExportTab
            settings={state.exportSettings}
            renderPass={state.renderPass}
            videoProgress={videoProgress}
            savedCast={savedCast}
            workspaceName={workspaceName}
            isSyncingWorkspace={isSyncingWorkspace}
            onSettingsChange={onExportSettingsChange}
            onRenderPassChange={onRenderPassChange}
            onExportPng={onExportPng}
            onExportTurnaround={onExportTurnaround}
            onExportSpriteSheet={onExportSpriteSheet}
            onExportMultiAngleAtlas={onExportMultiAngleAtlas}
            onExportLipSyncSheet={onExportLipSyncSheet}
            onExportVideo={onExportVideo}
            onSavePresetJson={onSavePresetJson}
            onCopyRemotionSpec={onCopyRemotionSpec}
            onDownloadRemotionSpec={onDownloadRemotionSpec}
            onCopyRemotionActorComponent={onCopyRemotionActorComponent}
            onConnectWorkspace={onConnectWorkspace}
            onSyncToWorkspace={onSyncToWorkspace}
            onSaveToLibrary={onSaveToLibrary}
            onLoadFromLibrary={onLoadFromLibrary}
            onDeleteFromLibrary={onDeleteFromLibrary}
          />
        )}
      </div>
    </aside>
  );
});
