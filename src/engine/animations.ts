import * as THREE from 'three';
import { createZeroPose } from '../data/presets';
import {
  CustomKeyframe,
  ExpressionState,
  HandGestureId,
  InterpolationMode,
  JointPose,
  MotionClipId,
  PropId,
  Vec3Angles,
} from '../types/workbench';

const TAU = Math.PI * 2;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerpVec3(a: Vec3Angles, b: Vec3Angles, t: number): Vec3Angles {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function lerpPose(a: JointPose, b: JointPose, t: number): JointPose {
  return {
    rootY: lerp(a.rootY, b.rootY, t),
    hips: lerpVec3(a.hips, b.hips, t),
    torso: lerpVec3(a.torso, b.torso, t),
    head: lerpVec3(a.head, b.head, t),
    leftShoulder: lerpVec3(a.leftShoulder, b.leftShoulder, t),
    leftElbow: lerp(a.leftElbow, b.leftElbow, t),
    leftElbowRoll: lerp(a.leftElbowRoll ?? 0, b.leftElbowRoll ?? 0, t),
    leftWrist: lerp(a.leftWrist ?? 0, b.leftWrist ?? 0, t),
    rightShoulder: lerpVec3(a.rightShoulder, b.rightShoulder, t),
    rightElbow: lerp(a.rightElbow, b.rightElbow, t),
    rightElbowRoll: lerp(a.rightElbowRoll ?? 0, b.rightElbowRoll ?? 0, t),
    rightWrist: lerp(a.rightWrist ?? 0, b.rightWrist ?? 0, t),
    leftHip: lerpVec3(a.leftHip, b.leftHip, t),
    leftKnee: lerp(a.leftKnee, b.leftKnee, t),
    leftAnkle: lerp(a.leftAnkle ?? 0, b.leftAnkle ?? 0, t),
    rightHip: lerpVec3(a.rightHip, b.rightHip, t),
    rightKnee: lerp(a.rightKnee, b.rightKnee, t),
    rightAnkle: lerp(a.rightAnkle ?? 0, b.rightAnkle ?? 0, t),
  };
}

export function addPose(base: JointPose, delta: JointPose): JointPose {
  return {
    rootY: base.rootY + delta.rootY,
    hips: { x: base.hips.x + delta.hips.x, y: base.hips.y + delta.hips.y, z: base.hips.z + delta.hips.z },
    torso: { x: base.torso.x + delta.torso.x, y: base.torso.y + delta.torso.y, z: base.torso.z + delta.torso.z },
    head: { x: base.head.x + delta.head.x, y: base.head.y + delta.head.y, z: base.head.z + delta.head.z },
    leftShoulder: {
      x: base.leftShoulder.x + delta.leftShoulder.x,
      y: base.leftShoulder.y + delta.leftShoulder.y,
      z: base.leftShoulder.z + delta.leftShoulder.z,
    },
    leftElbow: THREE.MathUtils.clamp(base.leftElbow + delta.leftElbow, 0, 150),
    leftElbowRoll: THREE.MathUtils.clamp((base.leftElbowRoll ?? 0) + (delta.leftElbowRoll ?? 0), -90, 90),
    leftWrist: THREE.MathUtils.clamp((base.leftWrist ?? 0) + (delta.leftWrist ?? 0), -65, 65),
    rightShoulder: {
      x: base.rightShoulder.x + delta.rightShoulder.x,
      y: base.rightShoulder.y + delta.rightShoulder.y,
      z: base.rightShoulder.z + delta.rightShoulder.z,
    },
    rightElbow: THREE.MathUtils.clamp(base.rightElbow + delta.rightElbow, 0, 150),
    rightElbowRoll: THREE.MathUtils.clamp((base.rightElbowRoll ?? 0) + (delta.rightElbowRoll ?? 0), -90, 90),
    rightWrist: THREE.MathUtils.clamp((base.rightWrist ?? 0) + (delta.rightWrist ?? 0), -65, 65),
    leftHip: {
      x: base.leftHip.x + delta.leftHip.x,
      y: base.leftHip.y + delta.leftHip.y,
      z: base.leftHip.z + delta.leftHip.z,
    },
    leftKnee: THREE.MathUtils.clamp(base.leftKnee + delta.leftKnee, 0, 145),
    leftAnkle: THREE.MathUtils.clamp((base.leftAnkle ?? 0) + (delta.leftAnkle ?? 0), -45, 45),
    rightHip: {
      x: base.rightHip.x + delta.rightHip.x,
      y: base.rightHip.y + delta.rightHip.y,
      z: base.rightHip.z + delta.rightHip.z,
    },
    rightKnee: THREE.MathUtils.clamp(base.rightKnee + delta.rightKnee, 0, 145),
    rightAnkle: THREE.MathUtils.clamp((base.rightAnkle ?? 0) + (delta.rightAnkle ?? 0), -45, 45),
  };
}

/**
 * Biomechanically accurate forward stride helper (Richard Williams Walk/Run standard!).
 * Convention in rig25d.ts:
 * - hipX < 0 => thigh swings FORWARD (+Z)
 * - hipX > 0 => thigh pushes BACKWARD (-Z)
 * - knee > 0 => shin bends BACKWARD (-Z)
 *
 * Therefore:
 * - During SWING-FORWARD (hipX moving + -> -, i.e., cos(ang) > 0): knee MUST bend HIGH to clear the floor!
 * - During STANCE PUSH-OFF (hipX moving - -> +, i.e., cos(ang) < 0): leg stays STRAIGHT/planted, with a tiny soft squash right after contact!
 */
function sampleForwardLegStride(
  phase01: number,
  strideDeg: number,
  swingKneePeak: number,
  contactSquashKnee: number,
  forwardBiasDeg: number
): { hipX: number; knee: number; ankle: number } {
  const ang = phase01 * TAU;
  // Hip sweeps smoothly: at ang=0 passing forward, ang=PI/2 front contact (-stride), ang=PI passing stance, ang=3PI/2 rear push-off (+stride)
  const hipX = -Math.sin(ang) * strideDeg - forwardBiasDeg;

  // High knee bend peaks slightly BEFORE vertical passing (ang ≈ -0.25 rad .. 0.35 rad) while leg travels FORWARD!
  const swingLift = Math.pow(Math.max(0, Math.cos(ang + 0.18)), 1.35);
  // Small impact cushioning knee bend right after front heel-strike (ang ≈ 1.85 rad)
  const contactCushion = Math.pow(Math.max(0, Math.sin(ang - 0.35)), 4) * contactSquashKnee;
  const knee = 5 + swingLift * swingKneePeak + contactCushion;

  // Foot pitch: toe lifts slightly on front heel-strike (ang ≈ PI/2 -> negative pitch), drops/pushes off at rear (ang ≈ 3PI/2 -> positive pitch)
  const ankle = -Math.sin(ang - 0.2) * 18 - swingLift * 10;

  return { hipX, knee, ankle };
}

/**
 * Evaluates all 12 handcrafted 60fps-fluid biomechanically accurate 2D animation clips at phase t in [0, 1).
 */
export function evaluatePresetClip(clip: MotionClipId, t: number): JointPose {
  const p = createZeroPose();
  const ph = ((t % 1) + 1) % 1;
  const s1 = Math.sin(ph * TAU);
  const c1 = Math.cos(ph * TAU);
  const s2 = Math.sin(ph * TAU * 2);
  const c2 = Math.cos(ph * TAU * 2);

  switch (clip) {
    case 'idle': {
      // Natural breathing, subtle weight shift & overlapping head follow-through
      const breath = Math.sin(ph * TAU);
      const breathLag = Math.sin(ph * TAU - 0.55);
      p.rootY = breath * 0.016;
      p.hips.z = breath * 1.8;
      p.hips.y = Math.sin(ph * TAU) * 3.0;
      p.torso.x = 2.5 + Math.cos(ph * TAU) * 2.0;
      p.torso.z = -breath * 1.5;
      p.head.x = -2.0 + breathLag * 2.6;
      p.head.y = Math.sin(ph * TAU - 0.3) * 3.5;
      p.head.z = Math.cos(ph * TAU - 0.4) * 2.2;

      p.leftShoulder = { x: 2 + breathLag * 3.5, y: 0, z: 14 + Math.cos(ph * TAU) * 2.5 };
      p.leftElbow = 14 + Math.cos(ph * TAU - 0.4) * 4;
      p.rightShoulder = { x: 2 - breathLag * 3.5, y: 0, z: -14 - Math.cos(ph * TAU) * 2.5 };
      p.rightElbow = 14 + Math.cos(ph * TAU - 0.4) * 4;

      p.leftHip = { x: -3, y: 4, z: 3 };
      p.leftKnee = 5 - breath * 2;
      p.rightHip = { x: 3, y: -4, z: -3 };
      p.rightKnee = 5 + breath * 2;
      break;
    }

    case 'walk': {
      // 100% TRUE FORWARD WALK CYCLE (Contact -> Down -> Passing -> Up!)
      const leftLeg = sampleForwardLegStride(ph, 33, 52, 12, 2);
      const rightLeg = sampleForwardLegStride((ph + 0.5) % 1, 33, 52, 12, 2);

      // Vertical bounce peaks at Passing/Up (ph ≈ 0.0, 0.5) and drops lowest at Down (ph ≈ 0.30, 0.80)
      const verticalWave = Math.cos((ph - 0.05) * TAU * 2);
      p.rootY = verticalWave * 0.042 - 0.012;

      // Pelvis & Torso counter-rotation (pelvis advances with forward leg; chest counters with forward arm!)
      p.hips.y = s1 * 10;
      p.hips.z = -c1 * 3.8;
      p.torso.x = 6 + Math.max(0, -verticalWave) * 2.5;
      p.torso.y = -s1 * 12;
      p.torso.z = c1 * 2.8;

      // Stabilized head with subtle overlapping drag
      p.head.x = -4 - Math.cos((ph - 0.14) * TAU * 2) * 2.2;
      p.head.y = s1 * 3.5;
      p.head.z = -c1 * 2.2;

      // True forward-striding legs + heel/toe ankle articulation
      p.leftHip = { x: leftLeg.hipX, y: 3, z: 2.5 };
      p.leftKnee = leftLeg.knee;
      p.leftAnkle = leftLeg.ankle;

      p.rightHip = { x: rightLeg.hipX, y: -3, z: -2.5 };
      p.rightKnee = rightLeg.knee;
      p.rightAnkle = rightLeg.ankle;

      // Opposite arm swing + realistic 20°-delayed forearm bend (more bend as arm swings forward!)
      const armLagL = Math.sin(ph * TAU - 0.32);
      const armLagR = -armLagL;
      p.leftShoulder = { x: s1 * 30, y: 0, z: 14 };
      p.leftElbow = 16 + Math.max(0, -armLagL) * 28;
      p.rightShoulder = { x: -s1 * 30, y: 0, z: -14 };
      p.rightElbow = 16 + Math.max(0, -armLagR) * 28;
      break;
    }

    case 'run': {
      // 100% TRUE FORWARD ATHLETIC RUN CYCLE (Push-off -> Flight -> Front Strike -> Drive!)
      const leftLeg = sampleForwardLegStride(ph, 54, 88, 22, 8);
      const rightLeg = sampleForwardLegStride((ph + 0.5) % 1, 54, 88, 22, 8);

      // Flight peaks right after push-off (ph ≈ 0.04, 0.54)
      const flightWave = Math.cos((ph - 0.06) * TAU * 2);
      p.rootY = flightWave * 0.095 + 0.02;

      p.hips.x = 9;
      p.hips.y = s1 * 16;
      p.hips.z = -c1 * 5.0;
      p.torso.x = 18 + Math.max(0, -flightWave) * 4;
      p.torso.y = -s1 * 20;
      p.torso.z = c1 * 4.2;

      p.head.x = -14 - Math.cos((ph - 0.16) * TAU * 2) * 3.0;
      p.head.y = s1 * 5;
      p.head.z = -c1 * 3.0;

      p.leftHip = { x: leftLeg.hipX, y: 4, z: 3.5 };
      p.leftKnee = leftLeg.knee;
      p.leftAnkle = leftLeg.ankle * 1.25;

      p.rightHip = { x: rightLeg.hipX, y: -4, z: -3.5 };
      p.rightKnee = rightLeg.knee;
      p.rightAnkle = rightLeg.ankle * 1.25;

      // Energetic pumping bent arms with authentic overlap
      const pumpL = Math.sin(ph * TAU - 0.25);
      p.leftShoulder = { x: s1 * 56 - 6, y: 8, z: 18 };
      p.leftElbow = 80 + Math.max(0, -pumpL) * 28;
      p.rightShoulder = { x: -s1 * 56 - 6, y: -8, z: -18 };
      p.rightElbow = 80 + Math.max(0, pumpL) * 28;
      break;
    }

    case 'jump': {
      // 4-phase anticipation -> explosive launch -> apex -> landing squash & recovery
      if (ph < 0.22) {
        const k = smoothstep(ph / 0.22);
        p.rootY = lerp(0, -0.16, k);
        p.torso.x = lerp(2, 20, k);
        p.head.x = lerp(0, -10, k);
        p.leftShoulder = { x: lerp(0, 42, k), y: 0, z: lerp(14, 24, k) };
        p.rightShoulder = { x: lerp(0, 42, k), y: 0, z: lerp(-14, -24, k) };
        p.leftElbow = lerp(12, 52, k);
        p.rightElbow = lerp(12, 52, k);
        p.leftHip = { x: lerp(0, -42, k), y: 4, z: 6 };
        p.rightHip = { x: lerp(0, -42, k), y: -4, z: -6 };
        p.leftKnee = lerp(4, 76, k);
        p.rightKnee = lerp(4, 76, k);
      } else if (ph < 0.72) {
        const airT = (ph - 0.22) / 0.5;
        const arc = Math.sin(airT * Math.PI);
        p.rootY = -0.05 + arc * 0.48;
        p.torso.x = lerp(12, -8, arc);
        p.head.x = lerp(-6, -12, arc);
        p.head.z = Math.sin(airT * Math.PI) * 5;
        p.leftShoulder = { x: lerp(20, -135, arc), y: 10, z: lerp(22, 42, arc) };
        p.rightShoulder = { x: lerp(20, -135, arc), y: -10, z: lerp(-22, -42, arc) };
        p.leftElbow = lerp(35, 18, arc);
        p.rightElbow = lerp(35, 18, arc);
        p.leftHip = { x: lerp(-18, -56, arc), y: 6, z: 10 };
        p.rightHip = { x: lerp(-18, -32, arc), y: -6, z: -10 };
        p.leftKnee = lerp(24, 96, arc);
        p.rightKnee = lerp(24, 68, arc);
        p.leftAnkle = arc * 22;
        p.rightAnkle = arc * 22;
      } else {
        const landT = (ph - 0.72) / 0.28;
        const squash = Math.sin(landT * Math.PI);
        p.rootY = -squash * 0.14;
        p.torso.x = 2 + squash * 15;
        p.head.x = -2 - squash * 6;
        p.leftShoulder = { x: squash * 24, y: 0, z: 14 + squash * 18 };
        p.rightShoulder = { x: squash * 24, y: 0, z: -14 - squash * 18 };
        p.leftElbow = 12 + squash * 36;
        p.rightElbow = 12 + squash * 36;
        p.leftHip = { x: -squash * 34, y: 4, z: 4 };
        p.rightHip = { x: -squash * 34, y: -4, z: -4 };
        p.leftKnee = 4 + squash * 66;
        p.rightKnee = 4 + squash * 66;
      }
      break;
    }

    case 'wave': {
      const waveOsc = Math.sin(ph * TAU * 3);
      const waveLag = Math.sin(ph * TAU * 3 - 0.6);
      p.rootY = s1 * 0.02;
      p.hips.z = 5 + s1 * 2;
      p.torso.z = -7 - s1 * 2;
      p.torso.y = -6;
      p.head.z = 8 + waveLag * 3;
      p.head.y = 6;
      p.head.x = -3;

      p.leftShoulder = { x: 4, y: 12, z: 38 };
      p.leftElbow = 76;

      p.rightShoulder = { x: -24, y: -12, z: -136 + waveOsc * 14 };
      p.rightElbow = 42 + waveLag * 24;
      p.rightWrist = waveLag * 26;

      p.leftHip = { x: -4, y: 6, z: 6 };
      p.leftKnee = 8;
      p.rightHip = { x: 4, y: -6, z: -4 };
      p.rightKnee = 6;
      break;
    }

    case 'hold-bottle': {
      const inspect = Math.sin(ph * TAU);
      const wristLag = Math.sin(ph * TAU - 0.55);
      p.rootY = inspect * 0.018;
      p.hips.y = 7 + inspect * 2;
      p.torso.y = -7 - inspect * 2;
      p.torso.x = 3 + c1 * 2;
      p.head.x = 4 + inspect * 3;
      p.head.y = -9 + inspect * 4;
      p.head.z = -4 + wristLag * 2;

      p.leftShoulder = { x: -12, y: 10, z: 20 };
      p.leftElbow = 38 + c1 * 4;

      p.rightShoulder = { x: -58 + inspect * 8, y: 16, z: -18 };
      p.rightElbow = 74 + c1 * 10;
      p.rightElbowRoll = wristLag * 14;
      p.rightWrist = -12 + wristLag * 14;

      p.leftHip = { x: -3, y: 4, z: 4 };
      p.leftKnee = 6;
      p.rightHip = { x: 3, y: -4, z: -4 };
      p.rightKnee = 6;
      break;
    }

    case 'carry-crate': {
      // Fixed forward stride carrying wooden crate with both arms!
      const leftLeg = sampleForwardLegStride(ph, 24, 38, 12, 2);
      const rightLeg = sampleForwardLegStride((ph + 0.5) % 1, 24, 38, 12, 2);
      const bounce = Math.cos((ph - 0.05) * TAU * 2);

      p.rootY = bounce * 0.032 - 0.025;
      p.hips.y = s1 * 7;
      p.hips.z = -c1 * 4.0;
      p.torso.x = -6 + Math.max(0, -bounce) * 2.5;
      p.torso.y = -s1 * 5;
      p.torso.z = c1 * 3.0;
      p.head.x = 5 - bounce * 2;
      p.head.z = -c1 * 3.5;

      p.leftShoulder = { x: -56 + bounce * 3, y: -22, z: 8 };
      p.leftElbow = 64;
      p.rightShoulder = { x: -56 + bounce * 3, y: 22, z: -8 };
      p.rightElbow = 64;

      p.leftHip = { x: leftLeg.hipX, y: 4, z: 5 };
      p.leftKnee = leftLeg.knee + 6;
      p.leftAnkle = leftLeg.ankle;
      p.rightHip = { x: rightLeg.hipX, y: -4, z: -5 };
      p.rightKnee = rightLeg.knee + 6;
      p.rightAnkle = rightLeg.ankle;
      break;
    }

    case 'phone-call': {
      const talkNod = Math.sin(ph * TAU * 3);
      const gesture = Math.sin(ph * TAU * 2);
      const gestureLag = Math.sin(ph * TAU * 2 - 0.5);
      p.rootY = s1 * 0.015;
      p.hips.y = 8 + s1 * 5;
      p.hips.z = -3 + s1 * 2;
      p.torso.y = -6 - s1 * 4;
      p.torso.z = 3 - s1 * 1.5;
      p.head.z = -11 + talkNod * 4;
      p.head.x = 2 + Math.sin(ph * TAU * 4) * 3.5;
      p.head.y = -4 + s1 * 6;

      p.rightShoulder = { x: -78 + s1 * 3, y: -14, z: -22 };
      p.rightElbow = 118 + talkNod * 4;
      p.rightWrist = 12;

      p.leftShoulder = { x: -36 + gesture * 16, y: -10, z: 22 + c1 * 10 };
      p.leftElbow = 64 + Math.cos(ph * TAU * 2) * 20;
      p.leftElbowRoll = gestureLag * 16;
      p.leftWrist = gestureLag * 20;

      p.leftHip = { x: -4, y: 6, z: 5 };
      p.leftKnee = 8;
      p.rightHip = { x: 6, y: -6, z: -5 };
      p.rightKnee = 10;
      break;
    }

    case 'typing': {
      const tapL = Math.sin(ph * TAU * 8);
      const tapR = Math.sin(ph * TAU * 8 + Math.PI);
      p.rootY = -0.055 + s2 * 0.012;
      p.hips.x = -5;
      p.torso.x = 13 + s1 * 2.5;
      p.torso.z = s1 * 2.0;
      p.head.x = 11 + Math.sin(ph * TAU * 2) * 3.5;
      p.head.y = Math.sin(ph * TAU) * 6;

      p.leftShoulder = { x: -54 + tapL * 4, y: -18, z: 6 };
      p.leftElbow = 76 + tapL * 10;
      p.leftWrist = -10 + tapL * 14;
      p.rightShoulder = { x: -54 + tapR * 4, y: 18, z: -6 };
      p.rightElbow = 76 + tapR * 10;
      p.rightWrist = -10 + tapR * 14;

      p.leftHip = { x: -16, y: 6, z: 6 };
      p.leftKnee = 22;
      p.rightHip = { x: -16, y: -6, z: -6 };
      p.rightKnee = 22;
      break;
    }

    case 'writing': {
      const scribbleX = Math.sin(ph * TAU * 6);
      const scribbleY = Math.cos(ph * TAU * 4);
      p.rootY = s1 * 0.014;
      p.hips.y = -6;
      p.torso.x = 11 + s1 * 1.8;
      p.torso.y = 6;
      p.head.x = 15 + scribbleY * 2.5;
      p.head.y = 4 + scribbleX * 2.5;
      p.head.z = -5;

      p.leftShoulder = { x: -54, y: -24, z: 8 };
      p.leftElbow = 82;
      p.leftWrist = -8;

      p.rightShoulder = { x: -58 + scribbleY * 6, y: 22 + scribbleX * 9, z: -8 };
      p.rightElbow = 86 + scribbleX * 11;
      p.rightElbowRoll = scribbleX * 14;
      p.rightWrist = -14 + scribbleY * 18;

      p.leftHip = { x: -4, y: 5, z: 4 };
      p.leftKnee = 8;
      p.rightHip = { x: 4, y: -5, z: -4 };
      p.rightKnee = 8;
      break;
    }

    case 'staff-stance': {
      const guard = Math.sin(ph * TAU * 2);
      const flourish = ph > 0.45 && ph < 0.78 ? Math.sin(((ph - 0.45) / 0.33) * Math.PI) : 0;

      p.rootY = -0.078 + guard * 0.022 + flourish * 0.042;
      p.hips.y = -24 + flourish * 20;
      p.hips.x = 6;
      p.torso.y = 18 - flourish * 16;
      p.torso.x = 10 + guard * 2;
      p.head.y = 8 - flourish * 4;
      p.head.x = -6;
      p.head.z = -3;

      p.rightShoulder = { x: -48 - flourish * 28, y: -18 + flourish * 22, z: -22 };
      p.rightElbow = 68 + flourish * 20;
      p.rightElbowRoll = flourish * 28;
      p.rightWrist = -10 + flourish * 22;

      p.leftShoulder = { x: -64 - flourish * 20, y: 34 - flourish * 18, z: 18 };
      p.leftElbow = 84 - flourish * 16;

      p.leftHip = { x: -24, y: 12, z: 14 };
      p.leftKnee = 36 - guard * 4;
      p.leftAnkle = -8;
      p.rightHip = { x: 20, y: -14, z: -14 };
      p.rightKnee = 28 - guard * 4;
      p.rightAnkle = 6;
      break;
    }

    case 'sword-slash': {
      if (ph < 0.28) {
        const k = smoothstep(ph / 0.28);
        p.rootY = lerp(0, -0.095, k);
        p.hips.y = lerp(-10, -38, k);
        p.torso.y = lerp(6, -28, k);
        p.torso.x = lerp(4, -10, k);
        p.head.y = lerp(4, 36, k);
        p.rightShoulder = { x: lerp(-30, -154, k), y: lerp(-10, -28, k), z: lerp(-20, -40, k) };
        p.rightElbow = lerp(40, 22, k);
        p.rightElbowRoll = lerp(0, -26, k);
        p.rightWrist = lerp(0, -24, k);
        p.leftShoulder = { x: lerp(-10, -48, k), y: 22, z: 26 };
        p.leftElbow = lerp(24, 70, k);
        p.leftHip = { x: -22, y: 10, z: 12 };
        p.leftKnee = 32;
        p.rightHip = { x: 20, y: -10, z: -12 };
        p.rightKnee = 26;
      } else if (ph < 0.46) {
        const k = smoothstep((ph - 0.28) / 0.18);
        p.rootY = lerp(-0.095, -0.125, k);
        p.hips.y = lerp(-38, 42, k);
        p.torso.y = lerp(-28, 40, k);
        p.torso.x = lerp(-10, 24, k);
        p.head.y = lerp(36, -28, k);
        p.head.x = lerp(-4, -14, k);
        p.rightShoulder = { x: lerp(-154, -14, k), y: lerp(-28, 60, k), z: lerp(-40, 22, k) };
        p.rightElbow = lerp(22, 16, k);
        p.rightElbowRoll = lerp(-26, 38, k);
        p.rightWrist = lerp(-24, 34, k);
        p.leftShoulder = { x: lerp(-48, 38, k), y: 10, z: lerp(26, 52, k) };
        p.leftElbow = lerp(70, 32, k);
        p.leftHip = { x: lerp(-22, -38, k), y: 12, z: 14 };
        p.leftKnee = lerp(32, 54, k);
        p.leftAnkle = -10;
        p.rightHip = { x: lerp(20, 28, k), y: -12, z: -14 };
        p.rightKnee = lerp(26, 22, k);
        p.rightAnkle = 14;
      } else if (ph < 0.74) {
        const settle = Math.sin(((ph - 0.46) / 0.28) * Math.PI) * 3.5;
        p.rootY = -0.12;
        p.rightWrist = 26 - settle * 2;
        p.rightElbowRoll = 30;
        p.hips.y = 38 + settle;
        p.torso.y = 36 + settle;
        p.torso.x = 22;
        p.head.y = -26;
        p.head.x = -12;
        p.rightShoulder = { x: -18, y: 56 + settle, z: 18 };
        p.rightElbow = 18;
        p.leftShoulder = { x: 36, y: 10, z: 48 };
        p.leftElbow = 34;
        p.leftHip = { x: -32, y: 12, z: 14 };
        p.leftKnee = 46;
        p.rightHip = { x: 26, y: -12, z: -14 };
        p.rightKnee = 22;
      } else {
        const k = smoothstep((ph - 0.74) / 0.26);
        p.rootY = lerp(-0.11, 0, k);
        p.hips.y = lerp(38, -10, k);
        p.torso.y = lerp(36, 6, k);
        p.torso.x = lerp(22, 4, k);
        p.head.y = lerp(-26, 4, k);
        p.head.x = lerp(-12, 0, k);
        p.rightShoulder = { x: lerp(-18, -30, k), y: lerp(56, -10, k), z: lerp(18, -20, k) };
        p.rightElbow = lerp(18, 40, k);
        p.leftShoulder = { x: lerp(36, -10, k), y: lerp(10, 20, k), z: lerp(48, 24, k) };
        p.leftElbow = lerp(34, 24, k);
        p.leftHip = { x: lerp(-32, -20, k), y: 10, z: 12 };
        p.leftKnee = lerp(46, 28, k);
        p.rightHip = { x: lerp(26, 18, k), y: -10, z: -12 };
        p.rightKnee = lerp(22, 24, k);
      }
      break;
    }

    // =========================================================================
    // ACTING & COMEDY DIALOG PACK (6 EXPRESSIVE STUDIO STORYTELLING CLIPS!)
    // =========================================================================
    case 'point-accuse': {
      // Dramatic RT 07 accusation jab: lean forward, point sharply + double-jab emphasis!
      const jab = Math.pow(Math.max(0, Math.sin(ph * TAU * 2)), 2);
      p.rootY = -0.025 - jab * 0.02;
      p.hips.y = -14;
      p.torso.x = 12 + jab * 5;
      p.torso.y = -10 - jab * 6;
      p.head.x = -8 - jab * 4;
      p.head.y = 18 + jab * 4;
      p.head.z = -3;
      // Right arm thrust forward & slightly out pointing accusingly!
      p.rightShoulder = { x: -92 - jab * 8, y: 16, z: -26 - jab * 6 };
      p.rightElbow = 10 - jab * 4;
      p.rightWrist = -8;
      // Left hand braced firmly on hip
      p.leftShoulder = { x: 10, y: 12, z: 38 };
      p.leftElbow = 96;
      p.leftElbowRoll = -28;
      p.leftHip = { x: -12, y: 6, z: 7 };
      p.leftKnee = 16 + jab * 6;
      p.rightHip = { x: 10, y: -6, z: -7 };
      p.rightKnee = 10;
      break;
    }

    case 'shock-recoil': {
      // Comedic surprise jump-back + jitter tremor!
      const shockWave = Math.sin(ph * Math.PI);
      const jitter = Math.sin(ph * TAU * 5) * 4.5 * shockWave;
      p.rootY = Math.sin(Math.min(1, ph * 2.2) * Math.PI) * 0.085 - 0.015;
      p.hips.x = -10 * shockWave;
      p.torso.x = -16 * shockWave;
      p.torso.z = jitter * 0.45;
      p.head.x = -12 * shockWave;
      p.head.z = jitter * 0.65;
      p.leftShoulder = { x: -68 * shockWave - 10, y: 16, z: 48 * shockWave + 14 + jitter };
      p.leftElbow = 72 * shockWave + 14;
      p.rightShoulder = { x: -68 * shockWave - 10, y: -16, z: -48 * shockWave - 14 - jitter };
      p.rightElbow = 72 * shockWave + 14;
      p.leftHip = { x: -16 * shockWave, y: 8, z: 9 };
      p.leftKnee = 26 * shockWave + 6;
      p.rightHip = { x: 10 * shockWave, y: -8, z: -9 };
      p.rightKnee = 18 * shockWave + 6;
      break;
    }

    case 'scratch-head': {
      // Iconic Kevin Punk sheepish head-scratch + hand on hip!
      const scratch = Math.sin(ph * TAU * 3);
      p.rootY = Math.sin(ph * TAU) * 0.012;
      p.hips.z = 3.5 + s1 * 1.5;
      p.torso.x = 3;
      p.torso.z = -3.5;
      p.head.x = 4 + Math.sin(ph * TAU) * 2;
      p.head.y = -6 + s1 * 4;
      p.head.z = 9 + scratch * 2.2;
      // Right elbow raised out & hand bent UP beside ear/head scratching sheepishly (exact Kevin Punk pose!)
      p.rightShoulder = { x: -124 + scratch * 5, y: 0, z: 46 + scratch * 4 };
      p.rightElbow = 84 + scratch * 8;
      p.rightElbowRoll = -76;
      p.rightWrist = 12 + scratch * 10;
      // Left hand propped casually on waist
      p.leftShoulder = { x: 8, y: 12, z: 36 };
      p.leftElbow = 94;
      p.leftElbowRoll = -26;
      p.leftHip = { x: -4, y: 5, z: 5 };
      p.leftKnee = 7;
      p.rightHip = { x: 4, y: -5, z: -4 };
      p.rightKnee = 6;
      break;
    }

    case 'hands-on-hips': {
      // Iconic Ibu Warung scolding / confident stance (both elbows flared, hands on waist!)
      const breath = Math.sin(ph * TAU);
      const sassy = Math.sin(ph * TAU * 2);
      p.rootY = breath * 0.014;
      p.hips.z = breath * 4.2;
      p.hips.y = breath * 5;
      p.torso.x = -3 + Math.cos(ph * TAU) * 2;
      p.torso.z = -breath * 3.5;
      p.head.x = -3 + sassy * 2.5;
      p.head.y = -breath * 6;
      p.head.z = breath * 3.5;
      p.leftShoulder = { x: 10, y: 14, z: 40 + breath * 2.5 };
      p.leftElbow = 96;
      p.leftElbowRoll = -30;
      p.rightShoulder = { x: 10, y: -14, z: -40 - breath * 2.5 };
      p.rightElbow = 96;
      p.rightElbowRoll = 30;
      p.leftHip = { x: -3, y: 6, z: 7 };
      p.leftKnee = 6;
      p.rightHip = { x: 3, y: -6, z: -7 };
      p.rightKnee = 6;
      break;
    }

    case 'whisper-lean': {
      // Stealthy gossip / conspiracy lean with hand cupped near mouth & shifty glance!
      const glance = Math.sin(ph * TAU);
      p.rootY = -0.025 + Math.cos(ph * TAU * 2) * 0.008;
      p.hips.y = 10;
      p.torso.x = 16;
      p.torso.y = 12;
      p.torso.z = -4;
      p.head.x = -10;
      p.head.y = glance * 18 - 8;
      p.head.z = -5 + glance * 3;
      // Right hand cupped closely beside mouth!
      p.rightShoulder = { x: -72, y: 26, z: -18 };
      p.rightElbow = 114 + Math.sin(ph * TAU * 2) * 4;
      p.rightElbowRoll = 14;
      p.rightWrist = 16;
      // Left arm tucked low keeping watch
      p.leftShoulder = { x: 14, y: 10, z: 24 };
      p.leftElbow = 52;
      p.leftHip = { x: -12, y: 5, z: 6 };
      p.leftKnee = 18;
      p.rightHip = { x: 8, y: -5, z: -6 };
      p.rightKnee = 14;
      break;
    }

    case 'laugh-hard': {
      // Energetic bouncy cartoon belly-laugh!
      const ha = Math.abs(Math.sin(ph * TAU * 3));
      p.rootY = -0.03 + ha * 0.035;
      p.hips.x = -4;
      p.torso.x = -10 - ha * 10;
      p.torso.z = s1 * 5;
      p.head.x = -12 - ha * 10;
      p.head.z = s1 * 7;
      // Right hand clutching belly laughing!
      p.rightShoulder = { x: -34 + ha * 8, y: 28, z: -16 };
      p.rightElbow = 98 + ha * 8;
      p.rightElbowRoll = 12;
      // Left arm swinging outward joyfully
      p.leftShoulder = { x: -24 - ha * 18, y: 12, z: 34 + ha * 16 };
      p.leftElbow = 48 - ha * 12;
      p.leftHip = { x: -10, y: 7, z: 8 };
      p.leftKnee = 16 + ha * 8;
      p.rightHip = { x: -6, y: -7, z: -8 };
      p.rightKnee = 14 + ha * 8;
      break;
    }
  }

  return p;
}

/**
 * Automatically poses the character's hand(s) naturally for the active held prop during `idle`
 * so props like `senter_ronda`, `tongkat_kakek`, `amplop_tebal`, `rengginang`, and `notebook`
 * immediately look held in character without manual posing!
 */
export function applyAutoPropPose(
  basePose: JointPose,
  activeProp: Exclude<PropId, 'auto'>,
  clip: MotionClipId,
  phase: number
): JointPose {
  if (clip !== 'idle' || activeProp === 'none') return basePose;
  const p: JointPose = {
    ...basePose,
    hips: { ...basePose.hips },
    torso: { ...basePose.torso },
    head: { ...basePose.head },
    leftShoulder: { ...basePose.leftShoulder },
    rightShoulder: { ...basePose.rightShoulder },
    leftHip: { ...basePose.leftHip },
    rightHip: { ...basePose.rightHip },
  };
  const sway = Math.sin(phase * TAU);

  switch (activeProp) {
    case 'senter_ronda':
      // Pak Hansip holding patrol flashlight up & forward!
      p.rightShoulder = { x: -56 + sway * 4, y: -6, z: -18 };
      p.rightElbow = 74 + sway * 4;
      p.rightWrist = 10;
      break;
    case 'tongkat_kakek':
      // Mbah Karto resting hand naturally on wooden cane handle!
      p.rightShoulder = { x: -16 + sway * 2, y: 4, z: -22 };
      p.rightElbow = 26;
      p.rightWrist = 8;
      break;
    case 'amplop_tebal':
      // Pak Haji cradling thick envelope across chest!
      p.rightShoulder = { x: -34 + sway * 2, y: 24, z: -18 };
      p.rightElbow = 92;
      p.leftShoulder = { x: 8, y: 12, z: 32 };
      p.leftElbow = 84;
      p.leftElbowRoll = -22;
      break;
    case 'rengginang':
      // Ibu Warung / Oma Lily raising crispy rengginang outward!
      p.rightShoulder = { x: -32 + sway * 3, y: -12, z: -38 };
      p.rightElbow = 64 + sway * 4;
      p.leftShoulder = { x: 8, y: 12, z: 34 };
      p.leftElbow = 88;
      p.leftElbowRoll = -24;
      break;
    case 'notebook':
    case 'kitab_tua':
      // Dimas Wartawan holding notebook cleanly at chest (2-handed ready pose!)
      p.leftShoulder = { x: -42 + sway * 2, y: -22, z: 16 };
      p.leftElbow = 88;
      p.rightShoulder = { x: -36 + sway * 3, y: 18, z: -16 };
      p.rightElbow = 84;
      break;
    case 'phone':
      p.rightShoulder = { x: -50 + sway * 2, y: 14, z: -16 };
      p.rightElbow = 94;
      break;
    case 'bottle':
    case 'lantern_oil':
    case 'magnifying_glass':
    case 'spyglass_brass':
      p.rightShoulder = { x: -52 + sway * 3, y: -4, z: -16 };
      p.rightElbow = 68;
      break;
    default:
      break;
  }
  return p;
}

function applyEasing(t: number, mode: InterpolationMode): number {
  const c = Math.max(0, Math.min(1, t));
  switch (mode) {
    case 'stepped':
      return 0;
    case 'linear':
      return c;
    case 'easeOutBurst':
      return 1 - Math.pow(1 - c, 3.2);
    case 'overshoot': {
      const s = 1.45;
      const p = c - 1;
      return 1 + (s + 1) * Math.pow(p, 3) + s * Math.pow(p, 2);
    }
    case 'smooth':
    default:
      return smoothstep(c);
  }
}

function lerpYawDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  let out = a + diff * t;
  while (out > 180) out -= 360;
  while (out < -180) out += 360;
  return out;
}

export function evaluateCustomKeyframes(
  keyframes: CustomKeyframe[],
  currentFrame: number,
  totalFrames: number,
  interpolation: InterpolationMode,
  fallbackExpression: ExpressionState
): {
  pose: JointPose;
  expression: ExpressionState;
  cameraYaw?: number;
  cameraPitch?: number;
  prop?: PropId;
  handGestures?: { left: HandGestureId; right: HandGestureId };
} {
  if (keyframes.length === 0) {
    return { pose: createZeroPose(), expression: fallbackExpression };
  }

  const sorted = [...keyframes].sort((a, b) => a.frame - b.frame);
  if (sorted.length === 1) {
    return {
      pose: sorted[0].pose,
      expression: sorted[0].expression,
      cameraYaw: sorted[0].cameraYaw,
      cameraPitch: sorted[0].cameraPitch,
      prop: sorted[0].prop,
      handGestures: sorted[0].handGestures,
    };
  }

  const f = ((currentFrame % totalFrames) + totalFrames) % totalFrames;

  let prev = sorted[sorted.length - 1];
  let next = sorted[0];
  let span = totalFrames - prev.frame + next.frame;
  let elapsed = f >= prev.frame ? f - prev.frame : totalFrames - prev.frame + f;

  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i];
    const nxt = sorted[(i + 1) % sorted.length];
    if (i < sorted.length - 1) {
      if (f >= curr.frame && f <= nxt.frame) {
        prev = curr;
        next = nxt;
        span = Math.max(0.0001, nxt.frame - curr.frame);
        elapsed = f - curr.frame;
        break;
      }
    }
  }

  const rawAlpha = span > 0 ? elapsed / span : 0;
  const activeEasing = prev.easing ?? interpolation;
  const alpha = applyEasing(rawAlpha, activeEasing);

  const pose = lerpPose(prev.pose, next.pose, alpha);
  const hold = rawAlpha < 0.5 || activeEasing === 'stepped' ? prev : next;
  const expression: ExpressionState = {
    ...hold.expression,
    fx: { ...hold.expression.fx },
    gazeX: lerp(prev.expression.gazeX, next.expression.gazeX, Math.max(0, Math.min(1, alpha))),
    gazeY: lerp(prev.expression.gazeY, next.expression.gazeY, Math.max(0, Math.min(1, alpha))),
    blush: lerp(prev.expression.blush, next.expression.blush, Math.max(0, Math.min(1, alpha))),
  };

  let cameraYaw: number | undefined;
  if (prev.cameraYaw !== undefined && next.cameraYaw !== undefined) {
    cameraYaw = lerpYawDeg(prev.cameraYaw, next.cameraYaw, alpha);
  } else {
    cameraYaw = hold.cameraYaw;
  }

  let cameraPitch: number | undefined;
  if (prev.cameraPitch !== undefined && next.cameraPitch !== undefined) {
    cameraPitch = lerp(prev.cameraPitch, next.cameraPitch, alpha);
  } else {
    cameraPitch = hold.cameraPitch;
  }

  return {
    pose,
    expression,
    cameraYaw,
    cameraPitch,
    prop: hold.prop,
    handGestures: hold.handGestures,
  };
}
