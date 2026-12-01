import { clonePose } from '../data/presets';
import { JointPose, ProportionState } from '../types/workbench';
import { P2, clamp } from './pen2d';
import { CharacterKinematics25D, solveCharacterKinematics25D } from './rig25d';

export type IKHandleId = 'head' | 'torso' | 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';

export interface IKHandlePoint {
  id: IKHandleId;
  label: string;
  pt: P2;
  radius: number;
}

export function getIKHandlesFromKinematics(kin: CharacterKinematics25D): IKHandlePoint[] {
  const u = kin.u;
  return [
    { id: 'head', label: 'Kepala', pt: [kin.cx, kin.headCenterY], radius: 22 * u },
    { id: 'torso', label: 'Tubuh', pt: [kin.cx, (kin.torsoTopY + kin.hipY) * 0.5], radius: 20 * u },
    { id: 'leftHand', label: 'Tangan Kiri', pt: kin.leftArm.p2, radius: 18 * u },
    { id: 'rightHand', label: 'Tangan Kanan', pt: kin.rightArm.p2, radius: 18 * u },
    { id: 'leftFoot', label: 'Kaki Kiri', pt: kin.leftLeg.p2, radius: 18 * u },
    { id: 'rightFoot', label: 'Kaki Kanan', pt: kin.rightLeg.p2, radius: 18 * u },
  ];
}

export function hitTestIKHandle(kin: CharacterKinematics25D, x: number, y: number): IKHandleId | null {
  const handles = getIKHandlesFromKinematics(kin);
  let best: IKHandleId | null = null;
  let bestDist = Infinity;
  for (const h of handles) {
    const d = Math.hypot(x - h.pt[0], y - h.pt[1]);
    if (d <= Math.max(h.radius * 1.45, 28) && d < bestDist) {
      bestDist = d;
      best = h.id;
    }
  }
  return best;
}

/**
 * Draws clean, non-intrusive translucent IK gizmo circles strictly on the live viewport
 * (NEVER drawn into PNG / Sprite Sheet / Turnaround / WebM exports!).
 */
export function drawIKGizmoOverlay(
  ctx: CanvasRenderingContext2D,
  kin: CharacterKinematics25D,
  activeHandle: IKHandleId | null,
  hoverHandle: IKHandleId | null
): void {
  const handles = getIKHandlesFromKinematics(kin);
  ctx.save();
  for (const h of handles) {
    const isActive = h.id === activeHandle;
    const isHover = h.id === hoverHandle;
    const r = isActive ? 14 : isHover ? 12 : 9;

    ctx.beginPath();
    ctx.arc(h.pt[0], h.pt[1], r, 0, Math.PI * 2);
    ctx.fillStyle = isActive
      ? 'rgba(232, 166, 68, 0.72)'
      : isHover
        ? 'rgba(232, 166, 68, 0.45)'
        : 'rgba(248, 240, 224, 0.36)';
    ctx.fill();

    ctx.lineWidth = isActive ? 3 : 2;
    ctx.strokeStyle = isActive || isHover ? '#d9822b' : 'rgba(64, 48, 36, 0.58)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(h.pt[0], h.pt[1], 2.8, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? '#ffffff' : 'rgba(64, 48, 36, 0.75)';
    ctx.fill();
  }
  ctx.restore();
}

export interface SolveIKDragOptions {
  handle: IKHandleId;
  targetPt: P2;
  startDesignPt: P2;
  startBasePose: JointPose;
  startEditorPose: JointPose;
  blendMode: 'additive' | 'override';
  cameraYawDeg: number;
  cameraPitchDeg: number;
  metrics: {
    legLenPx: number;
    torsoLenPx: number;
    armLenPx: number;
    shoulderHalfW: number;
    hipHalfW: number;
    headRy: number;
    u: number;
  };
  proportions: ProportionState;
}

/**
 * 360°-invariant Direct Canvas 2-Bone IK Coordinate-Descent Solver!
 * Solves joint angles directly against exact `solveCharacterKinematics25D` forward projection so
 * dragging a hand, foot, head, or torso at ANY camera yaw/pitch tracks the cursor smoothly!
 */
export function solveIKDragStep(opts: SolveIKDragOptions): JointPose {
  const {
    handle,
    targetPt,
    startDesignPt,
    startBasePose,
    startEditorPose,
    blendMode,
    cameraYawDeg,
    cameraPitchDeg,
    metrics,
    proportions,
  } = opts;

  const evalFullPose = (editorPose: JointPose): JointPose => {
    if (blendMode === 'override') return editorPose;
    return {
      rootY: startBasePose.rootY + editorPose.rootY,
      hips: {
        x: startBasePose.hips.x + editorPose.hips.x,
        y: startBasePose.hips.y + editorPose.hips.y,
        z: startBasePose.hips.z + editorPose.hips.z,
      },
      torso: {
        x: startBasePose.torso.x + editorPose.torso.x,
        y: startBasePose.torso.y + editorPose.torso.y,
        z: startBasePose.torso.z + editorPose.torso.z,
      },
      head: {
        x: startBasePose.head.x + editorPose.head.x,
        y: startBasePose.head.y + editorPose.head.y,
        z: startBasePose.head.z + editorPose.head.z,
      },
      leftShoulder: {
        x: startBasePose.leftShoulder.x + editorPose.leftShoulder.x,
        y: startBasePose.leftShoulder.y + editorPose.leftShoulder.y,
        z: startBasePose.leftShoulder.z + editorPose.leftShoulder.z,
      },
      leftElbow: clamp(startBasePose.leftElbow + editorPose.leftElbow, 0, 150),
      rightShoulder: {
        x: startBasePose.rightShoulder.x + editorPose.rightShoulder.x,
        y: startBasePose.rightShoulder.y + editorPose.rightShoulder.y,
        z: startBasePose.rightShoulder.z + editorPose.rightShoulder.z,
      },
      rightElbow: clamp(startBasePose.rightElbow + editorPose.rightElbow, 0, 150),
      leftHip: {
        x: startBasePose.leftHip.x + editorPose.leftHip.x,
        y: startBasePose.leftHip.y + editorPose.leftHip.y,
        z: startBasePose.leftHip.z + editorPose.leftHip.z,
      },
      leftKnee: clamp(startBasePose.leftKnee + editorPose.leftKnee, 0, 140),
      rightHip: {
        x: startBasePose.rightHip.x + editorPose.rightHip.x,
        y: startBasePose.rightHip.y + editorPose.rightHip.y,
        z: startBasePose.rightHip.z + editorPose.rightHip.z,
      },
      rightKnee: clamp(startBasePose.rightKnee + editorPose.rightKnee, 0, 140),
    };
  };

  const out = clonePose(startEditorPose);
  const dx = targetPt[0] - startDesignPt[0];
  const dy = targetPt[1] - startDesignPt[1];

  if (handle === 'head') {
    out.head.z = clamp(startEditorPose.head.z + dx * 0.25, -45, 45);
    out.head.y = clamp(startEditorPose.head.y - dx * 0.28, -60, 60);
    out.head.x = clamp(startEditorPose.head.x + dy * 0.25, -35, 35);
    return out;
  }

  if (handle === 'torso') {
    out.torso.z = clamp(startEditorPose.torso.z + dx * 0.22, -45, 45);
    out.rootY = clamp(startEditorPose.rootY - dy / 260, -0.35, 0.55);
    return out;
  }

  const probeEnd = (candidate: JointPose): P2 => {
    const kin = solveCharacterKinematics25D({
      pose: evalFullPose(candidate),
      cameraYawDeg,
      cameraPitchDeg,
      ...metrics,
      proportions,
    });
    if (handle === 'leftHand') return kin.leftArm.p2;
    if (handle === 'rightHand') return kin.rightArm.p2;
    if (handle === 'leftFoot') return kin.leftLeg.p2;
    return kin.rightLeg.p2;
  };

  const getErr = (candidate: JointPose): number => {
    const pt = probeEnd(candidate);
    return Math.hypot(pt[0] - targetPt[0], pt[1] - targetPt[1]);
  };

  type AxisAccessor = {
    get: (p: JointPose) => number;
    set: (p: JointPose, v: number) => void;
    min: number;
    max: number;
  };

  const axes: AxisAccessor[] =
    handle === 'leftHand'
      ? [
          { get: (p) => p.leftShoulder.z, set: (p, v) => { p.leftShoulder.z = v; }, min: -165, max: 165 },
          { get: (p) => p.leftShoulder.x, set: (p, v) => { p.leftShoulder.x = v; }, min: -165, max: 165 },
          { get: (p) => p.leftElbow, set: (p, v) => { p.leftElbow = v; }, min: 0, max: 145 },
          { get: (p) => p.leftShoulder.y, set: (p, v) => { p.leftShoulder.y = v; }, min: -90, max: 90 },
        ]
      : handle === 'rightHand'
        ? [
            { get: (p) => p.rightShoulder.z, set: (p, v) => { p.rightShoulder.z = v; }, min: -165, max: 165 },
            { get: (p) => p.rightShoulder.x, set: (p, v) => { p.rightShoulder.x = v; }, min: -165, max: 165 },
            { get: (p) => p.rightElbow, set: (p, v) => { p.rightElbow = v; }, min: 0, max: 145 },
            { get: (p) => p.rightShoulder.y, set: (p, v) => { p.rightShoulder.y = v; }, min: -90, max: 90 },
          ]
        : handle === 'leftFoot'
          ? [
              { get: (p) => p.leftHip.x, set: (p, v) => { p.leftHip.x = v; }, min: -115, max: 90 },
              { get: (p) => p.leftHip.z, set: (p, v) => { p.leftHip.z = v; }, min: -60, max: 60 },
              { get: (p) => p.leftKnee, set: (p, v) => { p.leftKnee = v; }, min: 0, max: 140 },
            ]
          : [
              { get: (p) => p.rightHip.x, set: (p, v) => { p.rightHip.x = v; }, min: -115, max: 90 },
              { get: (p) => p.rightHip.z, set: (p, v) => { p.rightHip.z = v; }, min: -60, max: 60 },
              { get: (p) => p.rightKnee, set: (p, v) => { p.rightKnee = v; }, min: 0, max: 140 },
            ];

  let bestErr = getErr(out);
  const steps = [24, 10, 4, 1.5];
  for (const step of steps) {
    const iters = step >= 20 ? 6 : 3;
    for (let iter = 0; iter < iters; iter++) {
      for (const ax of axes) {
        let bestVal = ax.get(out);
        for (const dir of [-1, 1] as const) {
          const nextVal = clamp(bestVal + dir * step, ax.min, ax.max);
          if (nextVal === bestVal) continue;
          ax.set(out, nextVal);
          const err = getErr(out);
          if (err < bestErr) {
            bestErr = err;
            bestVal = nextVal;
          } else {
            ax.set(out, bestVal);
          }
        }
      }
    }
  }

  return out;
}
