import React from 'react';
import { EXPRESSION_PRESETS, MOTION_CLIPS } from '../../data/presets';
import {
  AnimationCadence,
  CameraState,
  ExpressionPresetId,
  ExpressionState,
  MotionClipId,
  StudioCostumeState,
  TimelineState,
} from '../../types/workbench';

interface MotionTabProps {
  timeline: TimelineState;
  camera: CameraState;
  expression: ExpressionState;
  studio: StudioCostumeState;
  onTimelineChange: (patch: Partial<TimelineState>) => void;
  onCameraChange: (patch: Partial<CameraState>) => void;
  onExpressionPreset: (preset: ExpressionPresetId) => void;
  onStudioChange: (patch: Partial<StudioCostumeState>) => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2];
const CADENCE_OPTIONS: Array<{ fps: AnimationCadence; label: string }> = [
  { fps: 12, label: '12 FPS (2D On-2s)' },
  { fps: 24, label: '24 FPS (Anime)' },
  { fps: 60, label: '60 FPS (Halus)' },
];

export const MotionTab: React.FC<MotionTabProps> = ({
  timeline,
  camera,
  expression,
  studio,
  onTimelineChange,
  onCameraChange,
  onExpressionPreset,
  onStudioChange,
}) => {
  return (
    <>
      <div className="section-block">
        <div className="section-heading">
          <span>Sumber Animasi</span>
          <span className="tabular">{timeline.mode === 'preset' ? 'PRESET' : 'KUSTOM'}</span>
        </div>
        <div className="control-grid-2">
          <button
            type="button"
            className={`choice-chip ${timeline.mode === 'preset' ? 'active' : ''}`}
            onClick={() => onTimelineChange({ mode: 'preset', currentFrame: 0 })}
          >
            Gerakan Preset (12)
          </button>
          <button
            type="button"
            className={`choice-chip ${timeline.mode === 'custom' ? 'active' : ''}`}
            onClick={() => onTimelineChange({ mode: 'custom', currentFrame: 0 })}
          >
            Timeline Keyframe
          </button>
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Gerakan</div>
        <select
          className="studio-select"
          value={timeline.clip}
          onChange={(e) => {
            const clipId = e.target.value as MotionClipId;
            onTimelineChange({ mode: 'preset', clip: clipId, currentFrame: 0 });
          }}
        >
          {(['Dasar', 'Aktivitas', 'Aksi'] as const).map((cat) => (
            <optgroup key={cat} label={cat}>
              {MOTION_CLIPS.filter((c) => c.category === cat).map((clip) => (
                <option key={clip.id} value={clip.id}>
                  {clip.label} ({clip.totalFrames} frame)
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        <div className="chip-wrap" style={{ marginTop: 2 }}>
          {MOTION_CLIPS.map((clip) => (
            <button
              key={clip.id}
              type="button"
              className={`choice-chip ${
                timeline.mode === 'preset' && timeline.clip === clip.id ? 'active' : ''
              }`}
              onClick={() => onTimelineChange({ mode: 'preset', clip: clip.id, currentFrame: 0 })}
            >
              {clip.label.replace(' (Idle)', '')}
            </button>
          ))}
        </div>
      </div>

      <div className="control-grid-2">
        <div className="section-block">
          <div className="section-heading">Ekspresi Cepat</div>
          <select
            className="studio-select"
            value={expression.preset === 'custom' ? 'neutral' : expression.preset}
            onChange={(e) => onExpressionPreset(e.target.value as ExpressionPresetId)}
          >
            {(Object.keys(EXPRESSION_PRESETS) as ExpressionPresetId[]).map((id) => (
              <option key={id} value={id}>
                {EXPRESSION_PRESETS[id].label}
              </option>
            ))}
          </select>
        </div>

        <div className="section-block">
          <div className="section-heading">Kecepatan</div>
          <select
            className="studio-select"
            value={timeline.speed}
            onChange={(e) => onTimelineChange({ speed: Number(e.target.value) })}
          >
            {SPEED_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Irama Frame 2D (Cadence)</div>
        <div className="control-grid-3">
          {CADENCE_OPTIONS.map((opt) => (
            <button
              key={opt.fps}
              type="button"
              className={`choice-chip ${timeline.cadence === opt.fps ? 'active' : ''}`}
              onClick={() => onTimelineChange({ cadence: opt.fps })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section-block">
        <div className="section-heading">Kamera 360° & Elevasi 3D</div>
        <div className="slider-row">
          <div className="slider-meta">
            <span>Sudut Putar (Yaw)</span>
            <span className="tabular">{Math.round(camera.yaw)}°</span>
          </div>
          <input
            type="range"
            className="studio-range"
            min={-180}
            max={180}
            step={1}
            value={Math.round(camera.yaw)}
            onChange={(e) => onCameraChange({ yaw: Number(e.target.value), autoTurntable: false })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-meta">
            <span>Elevasi / Pitch (Cocokkan Latar 3D)</span>
            <span className="tabular">{Math.round(camera.pitch)}°</span>
          </div>
          <input
            type="range"
            className="studio-range"
            min={-25}
            max={45}
            step={1}
            value={Math.round(camera.pitch)}
            onChange={(e) => onCameraChange({ pitch: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-meta">
            <span>Zoom Kamera</span>
            <span className="tabular">{camera.zoom.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            className="studio-range"
            min={0.6}
            max={2.2}
            step={0.02}
            value={camera.zoom}
            onChange={(e) => onCameraChange({ zoom: Number(e.target.value) })}
          />
        </div>

        <div
          className="toggle-row"
          role="switch"
          aria-checked={camera.autoTurntable}
          tabIndex={0}
          onClick={() => onCameraChange({ autoTurntable: !camera.autoTurntable })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onCameraChange({ autoTurntable: !camera.autoTurntable });
            }
          }}
        >
          <span className="toggle-label">Putar Otomatis 360° (Turntable)</span>
          <span className={`toggle-switch ${camera.autoTurntable ? 'on' : ''}`} />
        </div>
      </div>

      <div className="section-block">
        <div
          className="toggle-row"
          role="switch"
          aria-checked={studio.mannequinMode}
          tabIndex={0}
          onClick={() => onStudioChange({ mannequinMode: !studio.mannequinMode })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onStudioChange({ mannequinMode: !studio.mannequinMode });
            }
          }}
        >
          <span className="toggle-label">Manekin tanpa kostum</span>
          <span className={`toggle-switch ${studio.mannequinMode ? 'on' : ''}`} />
        </div>
      </div>
    </>
  );
};
