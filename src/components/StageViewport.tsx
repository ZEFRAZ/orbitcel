import React, { useEffect, useRef, useState } from 'react';
import { Box, Eye, FlipHorizontal2, Hand, Pause, Play, Plus, Repeat, RotateCw, SkipBack, SkipForward } from 'lucide-react';
import { MOTION_CLIP_MAP } from '../data/presets';
import {
  AudioLipSyncEnvelope,
  CameraProjectionId,
  CameraState,
  PoseEditorState,
  RenderPassId,
  StageBackdropId,
  TimelineState,
} from '../types/workbench';

export interface StageLiveRefs {
  scrubberRef: React.RefObject<HTMLInputElement>;
  frameCounterRef: React.RefObject<HTMLDivElement>;
  fpsBadgeRef: React.RefObject<HTMLSpanElement>;
  angleBadgeRef: React.RefObject<HTMLSpanElement>;
}

interface StageViewportProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  liveRefs: StageLiveRefs;
  camera: CameraState;
  timeline: TimelineState;
  poseEditor: PoseEditorState;
  backdrop: StageBackdropId;
  customBackdropDataUrl: string | null;
  backdropOpacity: number;
  renderPass: RenderPassId;
  showGridLines: boolean;
  audioEnvelope: AudioLipSyncEnvelope | null;
  onCameraChange: (patch: Partial<CameraState>) => void;
  onAnimateCameraTo: (yaw: number, pitch?: number, zoom?: number) => void;
  onTimelineChange: (patch: Partial<TimelineState>) => void;
  onPoseEditorChange: (patch: Partial<PoseEditorState>) => void;
  onStepFrame: (delta: number) => void;
  onAddKeyframeAtCurrent: () => void;
  onMoveKeyframeFrame: (id: string, nextFrame: number) => void;
}

const ANGLE_PRESETS = [
  { label: 'Depan', yaw: 0 },
  { label: '3/4', yaw: 38 },
  { label: 'Samping', yaw: 90 },
  { label: '3/4 Blk', yaw: 142 },
  { label: 'Belakang', yaw: 180 },
];

const PASS_LABELS: Record<RenderPassId, string> = {
  cel: 'CEL 2D',
  flat: 'FLAT ALBEDO',
  lineart: 'LINEART INK',
  mannequin: 'MANEKIN RIG',
  depth: 'DEPTH PASS',
};

export const StageViewport: React.FC<StageViewportProps> = React.memo(({
  canvasRef,
  liveRefs,
  camera,
  timeline,
  poseEditor,
  backdrop,
  customBackdropDataUrl,
  backdropOpacity,
  renderPass,
  showGridLines,
  audioEnvelope,
  onCameraChange,
  onAnimateCameraTo,
  onTimelineChange,
  onPoseEditorChange,
  onStepFrame,
  onAddKeyframeAtCurrent,
  onMoveKeyframeFrame,
}) => {
  const trackWrapRef = useRef<HTMLDivElement>(null);
  const [draggingKfId, setDraggingKfId] = useState<string | null>(null);
  const [targetYawHint, setTargetYawHint] = useState<number | null>(null);
  const [mirrorPreview, setMirrorPreview] = useState(false);

  const totalFrames =
    timeline.mode === 'custom'
      ? Math.max(8, timeline.customTotalFrames)
      : MOTION_CLIP_MAP[timeline.clip].totalFrames;

  // Keep imperative scrubber clamped cleanly when switching clips with different lengths!
  useEffect(() => {
    if (liveRefs.scrubberRef.current) {
      const clamped = Math.min(totalFrames - 1, Math.max(0, Math.floor(timeline.currentFrame)));
      liveRefs.scrubberRef.current.max = String(Math.max(1, totalFrames - 1));
      liveRefs.scrubberRef.current.value = String(clamped);
    }
    if (liveRefs.frameCounterRef.current) {
      const clamped = Math.min(totalFrames - 1, Math.max(0, Math.floor(timeline.currentFrame)));
      liveRefs.frameCounterRef.current.textContent = `${clamped + 1} / ${totalFrames}`;
    }
  }, [totalFrames, timeline.currentFrame, liveRefs]);

  useEffect(() => {
    setTargetYawHint(null);
  }, [camera.yaw]);

  const effectiveYawForHighlight = targetYawHint ?? camera.yaw;

  const isAngleActive = (targetYaw: number) => {
    const diff = Math.abs((((effectiveYawForHighlight - targetYaw) + 540) % 360) - 180);
    return diff <= 5;
  };

  const toggleProjection = () => {
    const next: CameraProjectionId = camera.projection === 'ortho' ? 'persp' : 'ortho';
    onCameraChange({ projection: next });
  };

  const handleKfPointerMove = (e: React.PointerEvent) => {
    if (!draggingKfId || !trackWrapRef.current) return;
    const rect = trackWrapRef.current.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const nextFrame = Math.round(frac * Math.max(1, totalFrames - 1));
    onMoveKeyframeFrame(draggingKfId, nextFrame);
    onTimelineChange({ currentFrame: nextFrame, playing: false });
  };

  return (
    <section className="stage-card" aria-label="Panggung Karakter 360 Derajat">
      <div className="stage-toolbar">
        <div className="stage-label-group">
          <span className="stage-title">Panggung</span>
          <div className="angle-tabs" role="group" aria-label="Preset sudut kamera">
            {ANGLE_PRESETS.map((a) => (
              <button
                key={a.label}
                type="button"
                className={`angle-btn ${isAngleActive(a.yaw) ? 'active' : ''}`}
                onClick={() => {
                  setTargetYawHint(a.yaw);
                  onCameraChange({ autoTurntable: false });
                  onAnimateCameraTo(a.yaw);
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="stage-readout-group">
          <button
            type="button"
            className={`btn btn-sm ${poseEditor.ikDragEnabled ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onPoseEditorChange({ ikDragEnabled: !poseEditor.ikDragEnabled })}
            title="Klik & seret langsung siku, lutut, pinggul, tangan, kaki & kepala di kanvas (11-Titik IK)"
          >
            <Hand size={13} />
            Rig IK
          </button>
          <button
            type="button"
            className={`btn btn-sm ${poseEditor.onionSkin ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onPoseEditorChange({ onionSkin: !poseEditor.onionSkin })}
            title="Tampilkan bayangan frame sebelum & sesudahnya (Onion Skin)"
          >
            <Eye size={13} />
            Onion
          </button>
          <button
            type="button"
            className={`btn btn-sm ${camera.autoTurntable ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => onCameraChange({ autoTurntable: !camera.autoTurntable })}
            title="Putar karakter 360° otomatis"
          >
            <RotateCw size={13} />
            360°
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mirrorPreview ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMirrorPreview((m) => !m)}
            title="Cermin horizontal (Flip Preview) untuk cek keseimbangan pose — tidak mengubah hasil ekspor"
          >
            <FlipHorizontal2 size={13} />
            Cermin
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={toggleProjection}
            title="Ganti proyeksi Orthographic (2D datar) atau Perspective (2.5D)"
          >
            <Box size={13} />
            {camera.projection === 'ortho' ? 'Ortho 2D' : 'Persp 2.5D'}
          </button>
          <span
            ref={liveRefs.angleBadgeRef}
            className="angle-badge"
            title="Klik untuk reset elevasi & zoom kamera dengan transisi halus"
            style={{ cursor: 'pointer' }}
            onClick={() => onAnimateCameraTo(camera.yaw, 6, 1.0)}
          >
            {Math.round(camera.yaw)}° · P{Math.round(camera.pitch)}°
          </span>
        </div>
      </div>

      <div
        className={`stage-canvas-wrap backdrop-${backdrop} ${showGridLines ? 'with-grid' : ''}`}
      >
        {backdrop === 'custom-3d' && customBackdropDataUrl && (
          <img
            src={customBackdropDataUrl}
            alt="Latar Scene 3D"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: backdropOpacity,
              pointerEvents: 'none',
            }}
          />
        )}
        <canvas
          ref={canvasRef}
          className="stage-canvas"
          style={{ position: 'relative', zIndex: 1, transform: mirrorPreview ? 'scaleX(-1)' : undefined }}
        />
        <div className="stage-overlay-hint">
          {poseEditor.blendMode === 'override'
            ? 'Mode Pose Manual Penuh aktif (klik Additive di tab Pose untuk putar animasi)'
            : poseEditor.ikDragEnabled
              ? 'Tarik ◆ siku/lutut atau ● tangan/kaki/pinggul/kepala · Seret kosong putar 360°'
              : 'Seret horizontal putar 360° · Vertikal ubah elevasi · Scroll zoom · Klik 2× reset'}
        </div>
        <div className="stage-pass-chip">
          {PASS_LABELS[renderPass]} ·{' '}
          <span ref={liveRefs.fpsBadgeRef} className="tabular">
            {timeline.cadence} FPS
          </span>
          {audioEnvelope ? ` · 🔊 ${audioEnvelope.fileName}` : ''}
        </div>
      </div>

      <div
        className="timeline-bar"
        onPointerMove={handleKfPointerMove}
        onPointerUp={() => setDraggingKfId(null)}
      >
        <div className="timeline-row">
          <button
            type="button"
            className="btn btn-primary"
            style={{ minWidth: 82 }}
            onClick={() => onTimelineChange({ playing: !timeline.playing })}
          >
            {timeline.playing ? <Pause size={14} /> : <Play size={14} />}
            {timeline.playing ? 'Jeda' : 'Putar'}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onStepFrame(-1)}
            title="Mundur 1 frame"
          >
            <SkipBack size={13} />
            -1
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onStepFrame(1)}
            title="Maju 1 frame"
          >
            +1
            <SkipForward size={13} />
          </button>

          <button
            type="button"
            className={`btn btn-sm ${timeline.loop ? '' : 'btn-ghost'}`}
            onClick={() => onTimelineChange({ loop: !timeline.loop })}
            title="Ulangi animasi (Loop)"
            aria-label="Toggle Loop"
          >
            <Repeat size={13} />
          </button>

          <div className="timeline-track-wrap" ref={trackWrapRef}>
            {audioEnvelope && audioEnvelope.rms.length > 0 && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: '2px 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  pointerEvents: 'none',
                  opacity: 0.32,
                }}
              >
                {Array.from({ length: 48 }).map((_, i) => {
                  const idx = Math.floor((i / 48) * audioEnvelope.rms.length);
                  const val = audioEnvelope.rms[idx] ?? 0;
                  return (
                    <span
                      key={i}
                      style={{
                        flex: 1,
                        height: `${Math.max(12, Math.round(val * 100))}%`,
                        background: 'var(--accent)',
                        borderRadius: 1,
                      }}
                    />
                  );
                })}
              </div>
            )}

            {timeline.mode === 'custom' && (
              <div className="keyframe-markers" aria-label="Penanda keyframe kustom">
                {timeline.keyframes.map((kf) => {
                  const leftPct = (kf.frame / Math.max(1, totalFrames - 1)) * 100;
                  const isNear = Math.abs(kf.frame - timeline.currentFrame) <= 0.5;
                  return (
                    <button
                      key={kf.id}
                      type="button"
                      className={`kf-diamond ${isNear ? 'active' : ''}`}
                      style={{
                        left: `${Math.min(100, Math.max(0, leftPct))}%`,
                        cursor: 'ew-resize',
                      }}
                      title={`Seret untuk geser keyframe "${kf.label}" @ frame ${kf.frame + 1}`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDraggingKfId(kf.id);
                        onTimelineChange({ currentFrame: kf.frame, playing: false });
                      }}
                    />
                  );
                })}
              </div>
            )}
            <input
              ref={liveRefs.scrubberRef}
              type="range"
              className="studio-range"
              min={0}
              max={Math.max(1, totalFrames - 1)}
              step={1}
              defaultValue={Math.min(totalFrames - 1, Math.max(0, Math.floor(timeline.currentFrame)))}
              onChange={(e) =>
                onTimelineChange({
                  currentFrame: Number(e.target.value),
                  playing: false,
                })
              }
              aria-label="Scrubber frame animasi"
            />
          </div>

          {timeline.mode === 'custom' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onAddKeyframeAtCurrent}
              title="Simpan pose & ekspresi aktif ke frame ini"
            >
              <Plus size={13} />
              Key
            </button>
          )}

          <div ref={liveRefs.frameCounterRef} className="frame-counter">
            {Math.floor(timeline.currentFrame) + 1} / {totalFrames}
          </div>
        </div>
      </div>
    </section>
  );
});
