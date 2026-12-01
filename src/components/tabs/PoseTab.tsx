import React from 'react';
import { Eye, FlipHorizontal2, Hand, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { HAND_GESTURE_OPTIONS, STATIC_POSE_PRESETS, createSampleCustomKeyframes, createZeroPose } from '../../data/presets';
import { HandGestureId, InterpolationMode, JointPose, PhysicsState, PoseEditorState, TimelineState } from '../../types/workbench';

interface PoseTabProps {
  poseEditor: PoseEditorState;
  timeline: TimelineState;
  physics: PhysicsState;
  onPoseEditorChange: (patch: Partial<PoseEditorState>) => void;
  onTimelineChange: (patch: Partial<TimelineState>) => void;
  onPhysicsChange: (patch: Partial<PhysicsState>) => void;
  onAddKeyframe: (opts?: { includeCamera?: boolean; easing?: InterpolationMode }) => void;
  onDeleteKeyframe: (id: string) => void;
  onSelectKeyframe: (id: string) => void;
}

export const PoseTab: React.FC<PoseTabProps> = ({
  poseEditor,
  timeline,
  physics,
  onPoseEditorChange,
  onTimelineChange,
  onPhysicsChange,
  onAddKeyframe,
  onDeleteKeyframe,
  onSelectKeyframe,
}) => {
  const { pose } = poseEditor;

  const updatePose = (updater: (prev: JointPose) => JointPose) => {
    onPoseEditorChange({ pose: updater(pose) });
  };

  const mirrorLeftToRight = () => {
    updatePose((p) => ({
      ...p,
      rightShoulder: { x: p.leftShoulder.x, y: -p.leftShoulder.y, z: -p.leftShoulder.z },
      rightElbow: p.leftElbow,
      rightElbowRoll: -(p.leftElbowRoll ?? 0),
      rightWrist: p.leftWrist ?? 0,
      rightHip: { x: p.leftHip.x, y: -p.leftHip.y, z: -p.leftHip.z },
      rightKnee: p.leftKnee,
      rightAnkle: p.leftAnkle ?? 0,
    }));
  };

  const renderSlider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    onChange: (val: number) => void
  ) => (
    <div className="slider-row">
      <div className="slider-meta">
        <span>{label}</span>
        <span className="tabular">
          {step < 1 ? value.toFixed(2) : Math.round(value)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        className="studio-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );

  const sortedKeyframes = [...timeline.keyframes].sort((a, b) => a.frame - b.frame);

  return (
    <>
      <div className="section-block">
        <div className="section-heading">
          <span>Mode Layer Pose</span>
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={mirrorLeftToRight}
              title="Salin pose lengan & kaki kiri ke kanan"
            >
              <FlipHorizontal2 size={12} />
              Simetri
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onPoseEditorChange({ pose: createZeroPose() })}
              title="Reset seluruh sendi manual"
            >
              <RotateCcw size={12} />
              Reset
            </button>
          </div>
        </div>
        <div className="control-grid-2">
          <button
            type="button"
            className={`choice-chip ${poseEditor.blendMode === 'additive' ? 'active' : ''}`}
            onClick={() => onPoseEditorChange({ blendMode: 'additive' })}
          >
            Additive (+ Animasi)
          </button>
          <button
            type="button"
            className={`choice-chip ${poseEditor.blendMode === 'override' ? 'active' : ''}`}
            onClick={() => {
              onPoseEditorChange({ blendMode: 'override' });
              onTimelineChange({ playing: false });
            }}
          >
            Pose Manual Penuh
          </button>
        </div>
        <div className="control-grid-2">
          <button
            type="button"
            className={`choice-chip ${poseEditor.ikDragEnabled ? 'active' : ''}`}
            onClick={() => onPoseEditorChange({ ikDragEnabled: !poseEditor.ikDragEnabled })}
          >
            <Hand size={12} /> Rig 11-Titik IK
          </button>
          <button
            type="button"
            className={`choice-chip ${poseEditor.showRigSkeleton ? 'active' : ''}`}
            onClick={() => onPoseEditorChange({ showRigSkeleton: !poseEditor.showRigSkeleton })}
          >
            <Sparkles size={12} /> Garis Tulang Rig
          </button>
        </div>
        <div className="control-grid-2">
          <button
            type="button"
            className={`choice-chip ${poseEditor.onionSkin ? 'active' : ''}`}
            onClick={() => onPoseEditorChange({ onionSkin: !poseEditor.onionSkin })}
          >
            <Eye size={12} /> Onion Skin
          </button>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '0 4px' }}>
            ◆ Biru = Siku & Lutut · ● Emas = Tangan & Kaki
          </div>
        </div>
      </div>

      {/* HAND GESTURES KIRI & KANAN */}
      <div className="joint-group">
        <div className="joint-group-title">Gestur Tangan 2D (6 Bentuk)</div>
        <div className="control-grid-2">
          <div>
            <div className="field-label">
              <span>Tangan Kiri</span>
            </div>
            <select
              className="studio-select"
              style={{ height: 30, fontSize: 11.5 }}
              value={poseEditor.handGestures.left}
              onChange={(e) =>
                onPoseEditorChange({
                  handGestures: { ...poseEditor.handGestures, left: e.target.value as HandGestureId },
                })
              }
            >
              {HAND_GESTURE_OPTIONS.map((hg) => (
                <option key={hg.id} value={hg.id}>
                  {hg.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="field-label">
              <span>Tangan Kanan</span>
            </div>
            <select
              className="studio-select"
              style={{ height: 30, fontSize: 11.5 }}
              value={poseEditor.handGestures.right}
              onChange={(e) =>
                onPoseEditorChange({
                  handGestures: { ...poseEditor.handGestures, right: e.target.value as HandGestureId },
                })
              }
            >
              {HAND_GESTURE_OPTIONS.map((hg) => (
                <option key={hg.id} value={hg.id}>
                  {hg.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* SQUASH-STRETCH & SECONDARY SPRING */}
      <div className="joint-group">
        <div className="joint-group-title">Fisika Animasi 2D (Luwes & Spring)</div>
        {renderSlider('Squash & Stretch', physics.squashStretch, 0, 1, 0.05, '×', (v) =>
          onPhysicsChange({ squashStretch: v })
        )}
        {renderSlider('Ayunan Kain & Rambut (Spring)', physics.secondarySpring, 0, 1, 0.05, '×', (v) =>
          onPhysicsChange({ secondarySpring: v })
        )}
      </div>

      <div className="section-block">
        <div className="section-heading">Preset Pose Cepat</div>
        <div className="chip-wrap">
          {STATIC_POSE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="choice-chip"
              onClick={() => {
                onPoseEditorChange({
                  blendMode: 'override',
                  pose: JSON.parse(JSON.stringify(preset.pose)),
                });
                onTimelineChange({ playing: false });
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* KEYFRAME STUDIO SECTION */}
      <div className="joint-group">
        <div className="joint-group-title">
          <span>Keyframe Animasi Kustom</span>
          <button
            type="button"
            className={`btn btn-sm ${timeline.mode === 'custom' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() =>
              onTimelineChange({
                mode: timeline.mode === 'custom' ? 'preset' : 'custom',
                currentFrame: 0,
              })
            }
          >
            {timeline.mode === 'custom' ? 'Aktif' : 'Aktifkan'}
          </button>
        </div>

        <div className="control-grid-2">
          <div>
            <div className="field-label">
              <span>Total Frame</span>
              <span className="tabular">{timeline.customTotalFrames}f</span>
            </div>
            <input
              type="range"
              className="studio-range"
              min={24}
              max={120}
              step={6}
              value={timeline.customTotalFrames}
              onChange={(e) => onTimelineChange({ customTotalFrames: Number(e.target.value) })}
            />
          </div>
          <div>
            <div className="field-label">
              <span>Kurva Gerak</span>
            </div>
            <select
              className="studio-select"
              style={{ height: 30, fontSize: 11.5 }}
              value={timeline.interpolation}
              onChange={(e) =>
                onTimelineChange({ interpolation: e.target.value as InterpolationMode })
              }
            >
              <option value="smooth">Halus (Smooth)</option>
              <option value="easeOutBurst">Ease-Out Burst (Cepat)</option>
              <option value="overshoot">Overshoot (Membal 2D)</option>
              <option value="linear">Linear</option>
              <option value="stepped">Stepped (Blocking 2D)</option>
            </select>
          </div>
        </div>

        <div className="control-grid-2">
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onAddKeyframe({ includeCamera: true })}>
            <Plus size={13} />
            Key F{Math.floor(timeline.currentFrame) + 1} (+Kamera)
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onTimelineChange({
                mode: 'custom',
                keyframes: createSampleCustomKeyframes(),
                customTotalFrames: 60,
                currentFrame: 0,
                playing: true,
              });
              onPoseEditorChange({ blendMode: 'additive', pose: createZeroPose() });
            }}
          >
            <Sparkles size={12} />
            Muat Contoh
          </button>
        </div>

        {sortedKeyframes.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
            {sortedKeyframes.map((kf) => (
              <div
                key={kf.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '5px 8px',
                  borderRadius: 6,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 11.5,
                }}
              >
                <button
                  type="button"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: 0,
                  }}
                  onClick={() => onSelectKeyframe(kf.id)}
                >
                  <span className="tabular" style={{ color: 'var(--accent-bright)' }}>
                    F{kf.frame + 1}
                  </span>
                  <span>{kf.label}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost btn-danger"
                  style={{ height: 22, padding: '0 6px' }}
                  onClick={() => onDeleteKeyframe(kf.id)}
                  aria-label={`Hapus keyframe ${kf.label}`}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* JOINT SLIDERS */}
      <div className="joint-group">
        <div className="joint-group-title">Pinggul, Badan & Kepala</div>
        {renderSlider('Tinggi Lompat / Jongkok', pose.rootY, -0.35, 0.55, 0.01, '', (v) =>
          updatePose((p) => ({ ...p, rootY: v }))
        )}
        {renderSlider('Pinggul Putar (Y)', pose.hips.y, -60, 60, 1, '°', (v) =>
          updatePose((p) => ({ ...p, hips: { ...p.hips, y: v } }))
        )}
        {renderSlider('Badan Bungkuk (X)', pose.torso.x, -40, 45, 1, '°', (v) =>
          updatePose((p) => ({ ...p, torso: { ...p.torso, x: v } }))
        )}
        {renderSlider('Badan Putar (Y)', pose.torso.y, -50, 50, 1, '°', (v) =>
          updatePose((p) => ({ ...p, torso: { ...p.torso, y: v } }))
        )}
        {renderSlider('Kepala Angguk (X)', pose.head.x, -38, 38, 1, '°', (v) =>
          updatePose((p) => ({ ...p, head: { ...p.head, x: v } }))
        )}
        {renderSlider('Kepala Geleng (Y)', pose.head.y, -55, 55, 1, '°', (v) =>
          updatePose((p) => ({ ...p, head: { ...p.head, y: v } }))
        )}
        {renderSlider('Kepala Miring (Z)', pose.head.z, -35, 35, 1, '°', (v) =>
          updatePose((p) => ({ ...p, head: { ...p.head, z: v } }))
        )}
      </div>

      <div className="joint-group">
        <div className="joint-group-title">Lengan Kiri (Bahu, Siku & Pergelangan)</div>
        {renderSlider('Bahu Depan/Belakang (X)', pose.leftShoulder.x, -160, 90, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftShoulder: { ...p.leftShoulder, x: v } }))
        )}
        {renderSlider('Bahu Angkat Samping (Z)', pose.leftShoulder.z, -20, 155, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftShoulder: { ...p.leftShoulder, z: v } }))
        )}
        {renderSlider('Tekuk Siku Kiri', pose.leftElbow, 0, 148, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftElbow: v }))
        )}
        {renderSlider('Putar Siku Kiri (Roll)', pose.leftElbowRoll ?? 0, -85, 85, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftElbowRoll: v }))
        )}
        {renderSlider('Pergelangan Kiri (Wrist)', pose.leftWrist ?? 0, -55, 55, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftWrist: v }))
        )}
      </div>

      <div className="joint-group">
        <div className="joint-group-title">Lengan Kanan (Bahu, Siku & Pergelangan)</div>
        {renderSlider('Bahu Depan/Belakang (X)', pose.rightShoulder.x, -160, 90, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightShoulder: { ...p.rightShoulder, x: v } }))
        )}
        {renderSlider('Bahu Angkat Samping (Z)', pose.rightShoulder.z, -155, 20, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightShoulder: { ...p.rightShoulder, z: v } }))
        )}
        {renderSlider('Tekuk Siku Kanan', pose.rightElbow, 0, 148, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightElbow: v }))
        )}
        {renderSlider('Putar Siku Kanan (Roll)', pose.rightElbowRoll ?? 0, -85, 85, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightElbowRoll: v }))
        )}
        {renderSlider('Pergelangan Kanan (Wrist)', pose.rightWrist ?? 0, -55, 55, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightWrist: v }))
        )}
      </div>

      <div className="joint-group">
        <div className="joint-group-title">Kaki Kiri & Kanan (Paha, Lutut & Tumit)</div>
        {renderSlider('Paha Kiri (X)', pose.leftHip.x, -110, 75, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftHip: { ...p.leftHip, x: v } }))
        )}
        {renderSlider('Lutut Kiri', pose.leftKnee, 0, 142, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftKnee: v }))
        )}
        {renderSlider('Tumit / Ankle Kiri', pose.leftAnkle ?? 0, -45, 45, 1, '°', (v) =>
          updatePose((p) => ({ ...p, leftAnkle: v }))
        )}
        {renderSlider('Paha Kanan (X)', pose.rightHip.x, -110, 75, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightHip: { ...p.rightHip, x: v } }))
        )}
        {renderSlider('Lutut Kanan', pose.rightKnee, 0, 142, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightKnee: v }))
        )}
        {renderSlider('Tumit / Ankle Kanan', pose.rightAnkle ?? 0, -45, 45, 1, '°', (v) =>
          updatePose((p) => ({ ...p, rightAnkle: v }))
        )}
      </div>
    </>
  );
};
