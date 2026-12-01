import { HandGestureId } from '../types/workbench';
import { P2, Pen2D, shade } from './pen2d';

export interface DrawHandOptions {
  p: Pen2D;
  elbow: P2;
  wrist: P2;
  side: 'left' | 'right';
  gesture: HandGestureId;
  u: number;
  fillCol: string;
  outlineW?: number;
  frontCos?: number;
  wristPitchDeg?: number;
}

/**
 * Modular 2D Cartoon Hand Renderer (6 gestures: relaxed, fist, open, point, grip, peace).
 * Orients naturally along forearm direction (`elbow -> wrist`) + wrist articulation pitch.
 */
export function drawHand2D(opts: DrawHandOptions): void {
  const { p, elbow, wrist, side, gesture, u, fillCol, outlineW, frontCos = 1, wristPitchDeg = 0 } = opts;
  const g = p.g;
  const ow = outlineW ?? 2.6 * u;
  const dx = wrist[0] - elbow[0];
  const dy = wrist[1] - elbow[1];
  const len = Math.hypot(dx, dy);
  const baseAng = len > 2 ? Math.atan2(dy, dx) : Math.PI * 0.5;
  const sFlip = (side === 'left' ? -1 : 1) * (frontCos >= 0 ? 1 : -1);
  const ang = baseAng + (wristPitchDeg * Math.PI) / 180 * sFlip;

  const hr = 8.4 * u;
  const darkCol = shade(fillCol, 0.88);

  g.save();
  g.translate(wrist[0], wrist[1]);
  g.rotate(ang);
  g.scale(1, sFlip);

  switch (gesture) {
    case 'fist': {
      // Compact clenched fist + wrapped thumb bar + knuckle crease
      p.poly(
        [
          [-hr * 0.68, -hr * 0.82],
          [hr * 0.92, -hr * 0.78],
          [hr * 1.06, 0],
          [hr * 0.92, hr * 0.78],
          [-hr * 0.68, hr * 0.82],
          [-hr * 0.85, 0],
        ],
        fillCol,
        ow
      );
      p.stroke([[hr * 0.28, -hr * 0.42], [hr * 0.28, hr * 0.42]], 1.8 * u);
      p.ell(-hr * 0.08, -hr * 0.78, hr * 0.52, hr * 0.34, fillCol, ow * 0.86);
      break;
    }

    case 'open': {
      // Expressive splayed palm + 4 fingers + inward thumb
      p.ell(-hr * 0.05, 0, hr * 0.78, hr * 0.82, fillCol, ow);
      const angles = [-0.46, -0.15, 0.17, 0.48];
      const lengths = [1.38, 1.56, 1.44, 1.18];
      for (let i = 0; i < angles.length; i++) {
        const fx = Math.cos(angles[i]) * hr * lengths[i];
        const fy = Math.sin(angles[i]) * hr * lengths[i];
        p.shapedLimbSeg([hr * 0.2, Math.sin(angles[i]) * hr * 0.45], [fx, fy], 4.2 * u, 3.2 * u, fillCol, u * 0.82);
      }
      // Thumb
      p.shapedLimbSeg([-hr * 0.1, -hr * 0.5], [hr * 0.42, -hr * 1.18], 4.6 * u, 3.4 * u, fillCol, u * 0.84);
      // Center palm re-fill to blend finger roots seamlessly
      p.ell(0, 0, hr * 0.66, hr * 0.66, fillCol, 0);
      break;
    }

    case 'point': {
      // Extended index finger forward + curled palm fingers + thumb
      p.shapedLimbSeg([hr * 0.15, -hr * 0.34], [hr * 1.82, -hr * 0.38], 4.8 * u, 3.4 * u, fillCol, u * 0.86);
      p.ell(-hr * 0.05, hr * 0.12, hr * 0.78, hr * 0.72, fillCol, ow);
      p.ell(hr * 0.36, hr * 0.28, hr * 0.44, hr * 0.42, darkCol, ow * 0.76);
      p.ell(-hr * 0.05, -hr * 0.74, hr * 0.50, hr * 0.34, fillCol, ow * 0.85);
      break;
    }

    case 'grip': {
      // Curled wrap fingers around prop handle + thumb lock bar
      p.ell(0, 0, hr * 0.88, hr * 0.86, fillCol, ow);
      for (const fy of [-0.34, 0.04, 0.42]) {
        p.ell(hr * 0.36, fy * hr, hr * 0.42, hr * 0.24, darkCol, ow * 0.72);
      }
      p.ell(-hr * 0.06, -hr * 0.78, hr * 0.58, hr * 0.36, fillCol, ow * 0.88);
      break;
    }

    case 'peace': {
      // Extended V-sign (index + middle) + folded ring/pinky
      p.shapedLimbSeg([hr * 0.15, -hr * 0.26], [hr * 1.72, -hr * 0.68], 4.5 * u, 3.2 * u, fillCol, u * 0.84);
      p.shapedLimbSeg([hr * 0.15, hr * 0.04], [hr * 1.78, hr * 0.18], 4.5 * u, 3.2 * u, fillCol, u * 0.84);
      p.ell(-hr * 0.08, hr * 0.15, hr * 0.74, hr * 0.72, fillCol, ow);
      p.ell(hr * 0.32, hr * 0.46, hr * 0.42, hr * 0.36, darkCol, ow * 0.74);
      p.ell(-hr * 0.04, -hr * 0.72, hr * 0.48, hr * 0.34, fillCol, ow * 0.85);
      break;
    }

    case 'relaxed':
    default: {
      // Iconic Episode 6 rounded cartoon hand + tucked inner thumb
      p.ell(hr * 0.10, 0, hr * 0.92, hr * 0.86, fillCol, ow);
      p.ell(hr * 0.12, -hr * 0.68, hr * 0.45, hr * 0.36, fillCol, ow * 0.82);
      break;
    }
  }

  g.restore();
}
