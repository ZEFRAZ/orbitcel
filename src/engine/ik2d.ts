import { clonePose } from '../data/presets';
import { JointPose, ProportionState } from '../types/workbench';
import { P2, clamp } from './pen2d';
import { CharacterKinematics25D, solveCharacterKinematics25D } from './rig25d';

export type IKHandleId =
  | 'head'
  | 'torso'
  | 'hips'
  | 'leftElbow'
  | 'rightElbow'
  | 'leftHand'
  | 'rightHand'
  | 'leftKnee'
  | 'rightKnee'
  | 'leftFoot'
  | 'rightFoot';

export type IKHandleCategory = 'core' | 'mid' | 'end';

export interface IKHandlePoint {
  id: IKHandleId;
  label: string;
  pt: P2;
  radius: number;
  depthZ: number;
  category: IKHandleCategory;
}

export function getIKHandlesFromKinematics(kin: CharacterKinematics25D): IKHandlePoint[] {
  const u = kin.u;
  // Place Head control handle cleanly at the top crown above skull/hat line (never obstructing face/ear!)
  const headCrownY = kin.headCenterY - kin.headRyHint * 1.02;
  const chestY = kin.torsoTopY + (kin.hipY - kin.torsoTopY) * 0.42;

  return [
    { id: 'head', label: 'Kepala', pt: [kin.cx, headCrownY], radius: 17 * u, depthZ: 8, category: 'core' },
    { id: 'torso', label: 'Dada / Badan', pt: [kin.cx, chestY], radius: 16 * u, depthZ: 4, category: 'core' },
    { id: 'hips', label: 'Pinggul (Root)', pt: [kin.cx, kin.hipY], radius: 17 * u, depthZ: 6, category: 'core' },
    { id: 'leftElbow', label: 'Siku Kiri', pt: kin.leftArm.p1, radius: 15 * u, depthZ: kin.leftArm.z1, category: 'mid' },
    { id: 'rightElbow', label: 'Siku Kanan', pt: kin.rightArm.p1, radius: 15 * u, depthZ: kin.rightArm.z1, category: 'mid' },
    { id: 'leftHand', label: 'Tangan Kiri', pt: kin.leftArm.p2, radius: 17 * u, depthZ: kin.leftArm.z2 + 5, category: 'end' },
    { id: 'rightHand', label: 'Tangan Kanan', pt: kin.rightArm.p2, radius: 17 * u, depthZ: kin.rightArm.z2 + 5, category: 'end' },
    { id: 'leftKnee', label: 'Lutut Kiri', pt: kin.leftLeg.p1, radius: 15 * u, depthZ: kin.leftLeg.z1, category: 'mid' },
    { id: 'rightKnee', label: 'Lutut Kanan', pt: kin.rightLeg.p1, radius: 15 * u, depthZ: kin.rightLeg.z1, category: 'mid' },
    { id: 'leftFoot', label: 'Kaki Kiri', pt: kin.leftLeg.p2, radius: 17 * u, depthZ: kin.leftLeg.z2 + 5, category: 'end' },
    { id: 'rightFoot', label: 'Kaki Kanan', pt: kin.rightLeg.p2, radius: 17 * u, depthZ: kin.rightLeg.z2 + 5, category: 'end' },
  ];
}

export function hitTestIKHandle(kin: CharacterKinematics25D, x: number, y: number): IKHandleId | null {
  const handles = getIKHandlesFromKinematics(kin);
  let best: IKHandlePoint | null = null;
  let bestScore = Infinity;

  for (const h of handles) {
    const d = Math.hypot(x - h.pt[0], y - h.pt[1]);
    const hitR = Math.max(h.radius * 1.45, 24);
    if (d <= hitR) {
      // Favor closer cursor distance, and when two joints overlap in side view, favor front-facing Z!
      const score = d - clamp(h.depthZ * 0.08, -8, 8);
      if (score < bestScore) {
        bestScore = score;
        best = h;
      }
    }
  }
  return best ? best.id : null;
}

/**
 * Draws clean articulated 2.5D bone skeleton + color-coded 11-handle IK gizmo overlay strictly on live viewport
 * (NEVER drawn into PNG / Sprite Sheet / Turnaround / WebM exports!).
 */
export function drawIKGizmoOverlay(
  ctx: CanvasRenderingContext2D,
  kin: CharacterKinematics25D,
  activeHandle: IKHandleId | null,
  hoverHandle: IKHandleId | null,
  showSkeleton = true
): void {
  const handles = getIKHandlesFromKinematics(kin);
  const byId = new Map<IKHandleId, IKHandlePoint>();
  for (const h of handles) byId.set(h.id, h);

  ctx.save();

  // 1. Optional subtle bone skeleton line overlay showing shoulder->elbow->hand, hip->knee->foot & spine!
  if (showSkeleton) {
    const drawBone = (a: P2, b: P2, color: string, width = 2.6) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.strokeStyle = 'rgba(26, 20, 18, 0.45)';
      ctx.lineWidth = width + 2;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    };

    const hipsPt = byId.get('hips')!.pt;
    const torsoPt = byId.get('torso')!.pt;
    const headPt = byId.get('head')!.pt;

    // Spine
    drawBone(hipsPt, torsoPt, 'rgba(248, 232, 200, 0.65)', 2.4);
    drawBone(torsoPt, [kin.cx, kin.chinY], 'rgba(248, 232, 200, 0.55)', 2.0);
    // Tiny subtle dashed tether to top-crown head handle
    ctx.save();
    ctx.setLineDash([4, 4]);
    drawBone([kin.cx, kin.headCenterY - kin.headRyHint * 0.62], headPt, 'rgba(248, 232, 200, 0.50)', 1.5);
    ctx.restore();

    // Limbs sorted back-to-front by Z so depth clarity is instant
    const limbChains: Array<{ limb: CharacterKinematics25D['leftArm']; color: string; isArm: boolean }> = [
      { limb: kin.leftLeg, color: 'rgba(84, 214, 236, 0.62)', isArm: false },
      { limb: kin.rightLeg, color: 'rgba(242, 184, 92, 0.62)', isArm: false },
      { limb: kin.leftArm, color: 'rgba(84, 214, 236, 0.68)', isArm: true },
      { limb: kin.rightArm, color: 'rgba(242, 184, 92, 0.68)', isArm: true },
    ].sort((a, b) => a.limb.z - b.limb.z);

    for (const c of limbChains) {
      drawBone(c.limb.p0, c.limb.p1, c.color, 2.6);
      drawBone(c.limb.p1, c.limb.p2, c.color, 2.3);
      // Small shoulder/hip pivot dot
      ctx.beginPath();
      ctx.arc(c.limb.p0[0], c.limb.p0[1], 3.8, 0, Math.PI * 2);
      ctx.fillStyle = c.color;
      ctx.fill();
    }
  }

  // 2. Render handles sorted back-to-front so front joints cleanly sit on top
  const sortedHandles = [...handles].sort((a, b) => a.depthZ - b.depthZ);
  for (const h of sortedHandles) {
    const isActive = h.id === activeHandle;
    const isHover = h.id === hoverHandle;
    const baseR = h.category === 'mid' ? 7.5 : h.category === 'core' ? 8.5 : 9;
    const r = isActive ? baseR + 5 : isHover ? baseR + 3 : baseR;

    const palette =
      h.category === 'mid'
        ? {
            fill: isActive ? 'rgba(60, 196, 220, 0.85)' : isHover ? 'rgba(60, 196, 220, 0.55)' : 'rgba(130, 224, 240, 0.36)',
            stroke: isActive || isHover ? '#1ea5c4' : 'rgba(26, 78, 92, 0.72)',
          }
        : h.category === 'end'
          ? {
              fill: isActive ? 'rgba(236, 166, 66, 0.86)' : isHover ? 'rgba(236, 166, 66, 0.55)' : 'rgba(248, 222, 174, 0.42)',
              stroke: isActive || isHover ? '#d9822b' : 'rgba(78, 52, 28, 0.68)',
            }
          : {
              fill: isActive ? 'rgba(246, 234, 206, 0.88)' : isHover ? 'rgba(246, 234, 206, 0.60)' : 'rgba(248, 242, 230, 0.40)',
              stroke: isActive || isHover ? '#d9822b' : 'rgba(64, 48, 36, 0.64)',
            };

    ctx.beginPath();
    if (h.category === 'mid') {
      // Diamond pin for Elbow & Knee handles (instantly distinct from circle hands/feet!)
      ctx.moveTo(h.pt[0], h.pt[1] - r);
      ctx.lineTo(h.pt[0] + r, h.pt[1]);
      ctx.lineTo(h.pt[0], h.pt[1] + r);
      ctx.lineTo(h.pt[0] - r, h.pt[1]);
      ctx.closePath();
    } else {
      ctx.arc(h.pt[0], h.pt[1], r, 0, Math.PI * 2);
    }
    ctx.fillStyle = palette.fill;
    ctx.fill();

    ctx.lineWidth = isActive ? 3 : 2;
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(h.pt[0], h.pt[1], 2.5, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? '#ffffff' : 'rgba(42, 32, 26, 0.8)';
    ctx.fill();
  }

  // 3. Crisp floating label pill for hovered or dragged joint
  const focusId = activeHandle ?? hoverHandle;
  if (focusId) {
    const h = byId.get(focusId);
    if (h) {
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(h.label).width;
      const pw = tw + 16;
      const ph = 24;
      const px = clamp(h.pt[0] + 16, 12, 700 - pw - 12);
      const py = clamp(h.pt[1] - ph - 10, 12, 1050 - ph - 12);

      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 7);
      ctx.fillStyle = 'rgba(24, 21, 18, 0.88)';
      ctx.fill();
      ctx.strokeStyle = activeHandle ? '#e8a644' : '#58cce0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#f8f2e7';
      ctx.textBaseline = 'middle';
      ctx.fillText(h.label, px + 8, py + ph / 2);
    }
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
 * 360°-invariant Direct Canvas Articulated 11-Handle IK Coordinate-Descent Solver!
 * Directly drives elbows, knees, hands, feet, hips, chest torso, and crown head at ANY 360° angle!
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
      leftElbowRoll: clamp((startBasePose.leftElbowRoll ?? 0) + (editorPose.leftElbowRoll ?? 0), -90, 90),
      leftWrist: clamp((startBasePose.leftWrist ?? 0) + (editorPose.leftWrist ?? 0), -60, 60),
      rightShoulder: {
        x: startBasePose.rightShoulder.x + editorPose.rightShoulder.x,
        y: startBasePose.rightShoulder.y + editorPose.rightShoulder.y,
        z: startBasePose.rightShoulder.z + editorPose.rightShoulder.z,
      },
      rightElbow: clamp(startBasePose.rightElbow + editorPose.rightElbow, 0, 150),
      rightElbowRoll: clamp((startBasePose.rightElbowRoll ?? 0) + (editorPose.rightElbowRoll ?? 0), -90, 90),
      rightWrist: clamp((startBasePose.rightWrist ?? 0) + (editorPose.rightWrist ?? 0), -60, 60),
      leftHip: {
        x: startBasePose.leftHip.x + editorPose.leftHip.x,
        y: startBasePose.leftHip.y + editorPose.leftHip.y,
        z: startBasePose.leftHip.z + editorPose.leftHip.z,
      },
      leftKnee: clamp(startBasePose.leftKnee + editorPose.leftKnee, 0, 145),
      leftAnkle: clamp((startBasePose.leftAnkle ?? 0) + (editorPose.leftAnkle ?? 0), -50, 50),
      rightHip: {
        x: startBasePose.rightHip.x + editorPose.rightHip.x,
        y: startBasePose.rightHip.y + editorPose.rightHip.y,
        z: startBasePose.rightHip.z + editorPose.rightHip.z,
      },
      rightKnee: clamp(startBasePose.rightKnee + editorPose.rightKnee, 0, 145),
      rightAnkle: clamp((startBasePose.rightAnkle ?? 0) + (editorPose.rightAnkle ?? 0), -50, 50),
    };
  };

  const out = clonePose(startEditorPose);
  const dx = targetPt[0] - startDesignPt[0];
  const dy = targetPt[1] - startDesignPt[1];

  if (handle === 'head') {
    out.head.z = clamp(startEditorPose.head.z + dx * 0.26, -45, 45);
    out.head.y = clamp(startEditorPose.head.y - dx * 0.25, -60, 60);
    out.head.x = clamp(startEditorPose.head.x + dy * 0.26, -38, 38);
    return out;
  }

  if (handle === 'torso') {
    out.torso.z = clamp(startEditorPose.torso.z + dx * 0.24, -45, 45);
    out.torso.x = clamp(startEditorPose.torso.x + dy * 0.24, -40, 48);
    return out;
  }

  if (handle === 'hips') {
    const nextRootY = clamp(startEditorPose.rootY - dy / 260, -0.35, 0.55);
    out.rootY = nextRootY;
    out.hips.z = clamp(startEditorPose.hips.z + dx * 0.20, -35, 35);
    out.hips.y = clamp(startEditorPose.hips.y - dx * 0.22, -60, 60);

    // AUTO-KNEEL FOOT PINNING: when pulling hips down into a crouch (nextRootY < 0),
    // automatically flex knees, thighs, and ankles so BOTH feet stay naturally planted on the ground!
    if (nextRootY < -0.01) {
      const crouchK = clamp(-nextRootY / 0.30, 0, 1);
      const kneeAdd = crouchK * 98;
      const hipAdd = -crouchK * 54;
      const ankleAdd = -crouchK * 14;
      out.leftKnee = clamp(startEditorPose.leftKnee + kneeAdd, 0, 142);
      out.rightKnee = clamp(startEditorPose.rightKnee + kneeAdd, 0, 142);
      out.leftHip.x = clamp(startEditorPose.leftHip.x + hipAdd, -110, 80);
      out.rightHip.x = clamp(startEditorPose.rightHip.x + hipAdd, -110, 80);
      out.leftAnkle = clamp((startEditorPose.leftAnkle ?? 0) + ankleAdd, -45, 45);
      out.rightAnkle = clamp((startEditorPose.rightAnkle ?? 0) + ankleAdd, -45, 45);
      // Natural forward torso balance during crouch
      out.torso.x = clamp(startEditorPose.torso.x + crouchK * 16, -40, 48);
    }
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
    switch (handle) {
      case 'leftElbow':
        return kin.leftArm.p1;
      case 'rightElbow':
        return kin.rightArm.p1;
      case 'leftHand':
        return kin.leftArm.p2;
      case 'rightHand':
        return kin.rightArm.p2;
      case 'leftKnee':
        return kin.leftLeg.p1;
      case 'rightKnee':
        return kin.rightLeg.p1;
      case 'leftFoot':
        return kin.leftLeg.p2;
      case 'rightFoot':
      default:
        return kin.rightLeg.p2;
    }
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

  let axes: AxisAccessor[];
  switch (handle) {
    case 'leftElbow':
      axes = [
        { get: (p) => p.leftShoulder.z, set: (p, v) => { p.leftShoulder.z = v; }, min: -165, max: 165 },
        { get: (p) => p.leftShoulder.x, set: (p, v) => { p.leftShoulder.x = v; }, min: -165, max: 165 },
        { get: (p) => p.leftShoulder.y, set: (p, v) => { p.leftShoulder.y = v; }, min: -90, max: 90 },
      ];
      break;
    case 'rightElbow':
      axes = [
        { get: (p) => p.rightShoulder.z, set: (p, v) => { p.rightShoulder.z = v; }, min: -165, max: 165 },
        { get: (p) => p.rightShoulder.x, set: (p, v) => { p.rightShoulder.x = v; }, min: -165, max: 165 },
        { get: (p) => p.rightShoulder.y, set: (p, v) => { p.rightShoulder.y = v; }, min: -90, max: 90 },
      ];
      break;
    case 'leftHand':
      axes = [
        { get: (p) => p.leftShoulder.z, set: (p, v) => { p.leftShoulder.z = v; }, min: -165, max: 165 },
        { get: (p) => p.leftShoulder.x, set: (p, v) => { p.leftShoulder.x = v; }, min: -165, max: 165 },
        { get: (p) => p.leftElbow, set: (p, v) => { p.leftElbow = v; }, min: 0, max: 148 },
        { get: (p) => p.leftElbowRoll ?? 0, set: (p, v) => { p.leftElbowRoll = v; }, min: -85, max: 85 },
        { get: (p) => p.leftShoulder.y, set: (p, v) => { p.leftShoulder.y = v; }, min: -90, max: 90 },
      ];
      break;
    case 'rightHand':
      axes = [
        { get: (p) => p.rightShoulder.z, set: (p, v) => { p.rightShoulder.z = v; }, min: -165, max: 165 },
        { get: (p) => p.rightShoulder.x, set: (p, v) => { p.rightShoulder.x = v; }, min: -165, max: 165 },
        { get: (p) => p.rightElbow, set: (p, v) => { p.rightElbow = v; }, min: 0, max: 148 },
        { get: (p) => p.rightElbowRoll ?? 0, set: (p, v) => { p.rightElbowRoll = v; }, min: -85, max: 85 },
        { get: (p) => p.rightShoulder.y, set: (p, v) => { p.rightShoulder.y = v; }, min: -90, max: 90 },
      ];
      break;
    case 'leftKnee':
      axes = [
        { get: (p) => p.leftHip.x, set: (p, v) => { p.leftHip.x = v; }, min: -120, max: 90 },
        { get: (p) => p.leftHip.z, set: (p, v) => { p.leftHip.z = v; }, min: -65, max: 65 },
        { get: (p) => p.leftHip.y, set: (p, v) => { p.leftHip.y = v; }, min: -55, max: 55 },
      ];
      break;
    case 'rightKnee':
      axes = [
        { get: (p) => p.rightHip.x, set: (p, v) => { p.rightHip.x = v; }, min: -120, max: 90 },
        { get: (p) => p.rightHip.z, set: (p, v) => { p.rightHip.z = v; }, min: -65, max: 65 },
        { get: (p) => p.rightHip.y, set: (p, v) => { p.rightHip.y = v; }, min: -55, max: 55 },
      ];
      break;
    case 'leftFoot':
      axes = [
        { get: (p) => p.leftHip.x, set: (p, v) => { p.leftHip.x = v; }, min: -120, max: 90 },
        { get: (p) => p.leftHip.z, set: (p, v) => { p.leftHip.z = v; }, min: -65, max: 65 },
        { get: (p) => p.leftKnee, set: (p, v) => { p.leftKnee = v; }, min: 0, max: 142 },
      ];
      break;
    case 'rightFoot':
    default:
      axes = [
        { get: (p) => p.rightHip.x, set: (p, v) => { p.rightHip.x = v; }, min: -120, max: 90 },
        { get: (p) => p.rightHip.z, set: (p, v) => { p.rightHip.z = v; }, min: -65, max: 65 },
        { get: (p) => p.rightKnee, set: (p, v) => { p.rightKnee = v; }, min: 0, max: 142 },
      ];
      break;
  }

  let bestErr = getErr(out);
  const steps = [22, 9, 3.5, 1.2];
  for (const step of steps) {
    const iters = step >= 20 ? 5 : 3;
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
