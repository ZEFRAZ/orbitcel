import { JointPose, PhysicsState, ProportionState } from '../types/workbench';
import { CHAR_CX, CHAR_SOLE_Y, P2, clamp, rad } from './pen2d';

export const FALLBACK_PROPORTIONS: ProportionState = {
  headScale: 1.0,
  neckLength: 1.0,
  shoulderWidth: 1.0,
  torsoLength: 1.0,
  armLength: 1.0,
  legLength: 1.0,
  limbThickness: 1.0,
};

export const FALLBACK_PHYSICS: PhysicsState = {
  squashStretch: 0.45,
  secondarySpring: 0.65,
};

export interface LimbSample25D {
  p0: P2; // shoulder or hip
  p1: P2; // elbow or knee
  p2: P2; // hand or ankle
  z: number; // positive = closer to camera, negative = farther from camera
  z0: number;
  z1: number;
  z2: number;
  p0Local3D: [number, number, number];
  p1Local3D: [number, number, number];
  p2Local3D: [number, number, number];
  anklePitchDeg?: number;
  wristPitchDeg?: number;
  footTip?: P2;
  footDirX?: number;
}

export interface CharacterKinematics25D {
  u: number;
  cx: number;
  soleY: number;
  hipY: number;
  torsoTopY: number;
  chinY: number;
  headCenterY: number;
  headRxHint: number;
  headRyHint: number;
  bodyTiltDeg: number;
  headTiltDeg: number;
  bodyYawDeg: number;
  headYawDeg: number;
  hipsYawDeg: number;
  camYawRad: number;
  pitchRad: number;
  leftArm: LimbSample25D;
  rightArm: LimbSample25D;
  leftLeg: LimbSample25D;
  rightLeg: LimbSample25D;
  capeDepthZ: number;
  scabbardTop: P2;
  scabbardBot: P2;
  scabbardZ: number;
  rootBouncePx: number;
  stretchY: number;
  squashX: number;
  limbThickness: number;
  springLagPx: number;
  projectLocal: (lx: number, ly: number, lz: number, originX?: number, originY?: number) => { pt: P2; z: number };
}

export function wrap180(deg: number): number {
  let a = (((deg + 180) % 360) + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

/**
 * Pure, rock-solid 3D->2.5D cylindrical character kinematics in 700x1050 design space.
 * Supports full elbow roll, wrist pitch, knee articulation, ankle foot pitch, and exact 3D socket coords!
 */
export function solveCharacterKinematics25D(opts: {
  pose: JointPose;
  cameraYawDeg: number;
  cameraPitchDeg: number;
  legLenPx: number;
  torsoLenPx: number;
  armLenPx: number;
  shoulderHalfW: number;
  hipHalfW: number;
  headRy: number;
  u: number;
  proportions?: ProportionState;
  physics?: PhysicsState;
  springLagPx?: number;
}): CharacterKinematics25D {
  const {
    pose,
    cameraYawDeg,
    cameraPitchDeg,
    u,
    proportions = FALLBACK_PROPORTIONS,
    physics = FALLBACK_PHYSICS,
    springLagPx = 0,
  } = opts;

  const legLenPx = opts.legLenPx * proportions.legLength;
  const torsoLenPx = opts.torsoLenPx * proportions.torsoLength;
  const armLenPx = opts.armLenPx * proportions.armLength;
  const shoulderHalfW = opts.shoulderHalfW * proportions.shoulderWidth;
  const hipHalfW = opts.hipHalfW * clamp(0.65 + proportions.shoulderWidth * 0.35, 0.8, 1.25);
  const headRy = opts.headRy * proportions.headScale;

  const cx = CHAR_CX;
  const soleY = CHAR_SOLE_Y;
  const rootBouncePx = pose.rootY * 260;

  const stretchY = 1 + clamp(pose.rootY * 0.45, -0.14, 0.16) * physics.squashStretch;
  const squashX = 1 / Math.sqrt(stretchY);

  const hipsYawDeg = wrap180(cameraYawDeg - pose.hips.y);
  const bodyYawDeg = wrap180(cameraYawDeg - pose.hips.y - pose.torso.y * 0.7);
  const headYawDeg = wrap180(cameraYawDeg - pose.hips.y - pose.torso.y - pose.head.y);

  const camYawRad = rad(bodyYawDeg);
  const hipsYawRad = rad(hipsYawDeg);
  const pitchRad = rad(clamp(cameraPitchDeg, -25, 45));

  const bodyTiltDeg = clamp((pose.hips.z + pose.torso.z) * Math.cos(camYawRad) + pose.torso.x * 0.35 * -Math.sin(camYawRad), -28, 28);
  const headTiltDeg = clamp(pose.head.z * Math.cos(rad(headYawDeg)) + pose.head.x * 0.25 * -Math.sin(rad(headYawDeg)), -28, 28);

  const cosY = Math.cos(camYawRad);
  const sinY = Math.sin(camYawRad);
  const cosH = Math.cos(hipsYawRad);
  const sinH = Math.sin(hipsYawRad);
  const sinP = Math.sin(pitchRad);

  const hipY = soleY - legLenPx - rootBouncePx;
  const torsoTopY = hipY - torsoLenPx * stretchY;
  const neckGap = 8 * u * proportions.neckLength;
  const chinY = torsoTopY - neckGap;
  const headCenterY = chinY - headRy * 0.92 + pose.head.x * 0.45 * u;

  const projectLocal = (lx: number, ly: number, lz: number, originX = cx, originY = hipY): { pt: P2; z: number } => {
    const sx = originX + (lx * cosY - lz * sinY);
    const depth = lx * sinY + lz * cosY;
    const sy = originY - ly + depth * sinP * 0.26;
    return { pt: [sx, sy], z: depth };
  };

  const solveLimbChain = (
    originX: number,
    originY: number,
    baseLx: number,
    baseLz: number,
    seg1Len: number,
    seg2Len: number,
    rotXDeg: number,
    rotYDeg: number,
    rotZDeg: number,
    bendDeg: number,
    lowerRollDeg: number,
    bendDir: 1 | -1,
    useHipsYaw: boolean,
    anklePitchDeg?: number,
    wristPitchDeg?: number
  ): LimbSample25D => {
    const cY = useHipsYaw ? cosH : cosY;
    const sY = useHipsYaw ? sinH : sinY;

    const proj = (lx: number, ly: number, lz: number): { pt: P2; z: number } => {
      const sx = originX + (lx * cY - lz * sY);
      const depth = lx * sY + lz * cY;
      const sy = originY - ly + depth * sinP * 0.24;
      return { pt: [sx, sy], z: depth };
    };

    const rx = rad(rotXDeg);
    const ry = rad(rotYDeg);
    const rz = rad(rotZDeg);
    const lRoll = rad(lowerRollDeg);

    const rotVec = (vx: number, vy: number, vz: number, ax: number, ay: number, az: number): [number, number, number] => {
      const y1 = vy * Math.cos(ax) - vz * Math.sin(ax);
      const z1 = vy * Math.sin(ax) + vz * Math.cos(ax);
      const x1 = vx;
      const x2 = x1 * Math.cos(az) - y1 * Math.sin(az);
      const y2 = x1 * Math.sin(az) + y1 * Math.cos(az);
      const z2 = z1;
      const x3 = x2 * Math.cos(ay) + z2 * Math.sin(ay);
      const z3 = -x2 * Math.sin(ay) + z2 * Math.cos(ay);
      const y3 = y2;
      return [x3, y3, z3];
    };

    const [u1x, u1y, u1z] = rotVec(0, -seg1Len, 0, rx, ry, rz);
    const lowerRx = rx + (bendDir > 0 ? -rad(bendDeg) : rad(bendDeg));
    const [u2x, u2y, u2z] = rotVec(0, -seg2Len, 0, lowerRx, ry + lRoll, rz);

    const p0Local3D: [number, number, number] = [baseLx, 0, baseLz];
    const p1Local3D: [number, number, number] = [baseLx + u1x, u1y, baseLz + u1z];
    const p2Local3D: [number, number, number] = [baseLx + u1x + u2x, u1y + u2y, baseLz + u1z + u2z];

    const p0r = proj(p0Local3D[0], p0Local3D[1], p0Local3D[2]);
    const p1r = proj(p1Local3D[0], p1Local3D[1], p1Local3D[2]);
    const p2r = proj(p2Local3D[0], p2Local3D[1], p2Local3D[2]);

    if (useHipsYaw && pose.rootY <= 0.04) {
      if (p2r.pt[1] > soleY - 4 * u) {
        const lift = p2r.pt[1] - (soleY - 4 * u);
        p2r.pt[1] -= lift;
        p1r.pt[1] -= lift * 0.45;
      }
    }

    const avgZ = p0r.z * 0.32 + p1r.z * 0.34 + p2r.z * 0.34;

    let footTip: P2 | undefined;
    let footDirX: number | undefined;
    if (useHipsYaw) {
      const footFwd = proj(p2Local3D[0], p2Local3D[1] - 4 * u, p2Local3D[2] + 32 * u);
      footTip = [footFwd.pt[0], p2r.pt[1] + 1 * u];
      footDirX = -sY;
    }

    return {
      p0: p0r.pt,
      p1: p1r.pt,
      p2: p2r.pt,
      z: avgZ,
      z0: p0r.z,
      z1: p1r.z,
      z2: p2r.z,
      p0Local3D,
      p1Local3D,
      p2Local3D,
      anklePitchDeg,
      wristPitchDeg,
      footTip,
      footDirX,
    };
  };

  const tiltRad = rad(bodyTiltDeg);
  const shOriginX = cx + Math.sin(tiltRad) * torsoLenPx * 0.85;
  const shOriginY = torsoTopY + 18 * u;

  const leftArm = solveLimbChain(
    shOriginX, shOriginY, shoulderHalfW, 0, armLenPx * 0.51, armLenPx * 0.49,
    pose.leftShoulder.x, pose.leftShoulder.y, pose.leftShoulder.z, pose.leftElbow, pose.leftElbowRoll ?? 0, 1, false,
    undefined, pose.leftWrist ?? 0
  );
  const rightArm = solveLimbChain(
    shOriginX, shOriginY, -shoulderHalfW, 0, armLenPx * 0.51, armLenPx * 0.49,
    pose.rightShoulder.x, pose.rightShoulder.y, pose.rightShoulder.z, pose.rightElbow, pose.rightElbowRoll ?? 0, 1, false,
    undefined, pose.rightWrist ?? 0
  );
  const leftLeg = solveLimbChain(
    cx, hipY, hipHalfW, 0, legLenPx * 0.5, legLenPx * 0.5,
    pose.leftHip.x, pose.leftHip.y, pose.leftHip.z, pose.leftKnee, 0, -1, true,
    pose.leftAnkle ?? 0
  );
  const rightLeg = solveLimbChain(
    cx, hipY, -hipHalfW, 0, legLenPx * 0.5, legLenPx * 0.5,
    pose.rightHip.x, pose.rightHip.y, pose.rightHip.z, pose.rightKnee, 0, -1, true,
    pose.rightAnkle ?? 0
  );

  const capeDepthZ = -cosY * 68;
  const scTop = projectLocal(hipHalfW * 1.55, 10 * u, -8 * u, cx, hipY);
  const scBot = projectLocal(hipHalfW * 2.15, -108 * u, -48 * u, cx, hipY);

  return {
    u,
    cx,
    soleY,
    hipY,
    torsoTopY,
    chinY,
    headCenterY,
    headRxHint: headRy,
    headRyHint: headRy,
    bodyTiltDeg,
    headTiltDeg,
    bodyYawDeg,
    headYawDeg,
    hipsYawDeg,
    camYawRad,
    pitchRad,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capeDepthZ,
    scabbardTop: scTop.pt,
    scabbardBot: scBot.pt,
    scabbardZ: (scTop.z + scBot.z) * 0.5,
    rootBouncePx,
    stretchY,
    squashX,
    limbThickness: proportions.limbThickness,
    springLagPx: springLagPx * physics.secondarySpring,
    projectLocal,
  };
}
