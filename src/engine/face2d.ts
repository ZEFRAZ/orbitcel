import {
  ExpressionState,
  LipSyncVisemeId,
  StudioBeardKind,
  StudioEyewearKind,
  StudioMoustacheKind,
} from '../types/workbench';
import { P2, Pen2D, clamp, curve, lerp, rad, shade } from './pen2d';

const WHITE = '#FFFFFF';
const MOUTH_DARK = '#5A1E28';
const TONGUE = '#E86E78';

/**
 * True Cylindrical 360° Ear Projector for Animasi Studio!
 * - `layer === 'behind'`: draws front/back silhouette ears behind the head outline.
 * - `layer === 'front'`: draws side-profile near ear on the cranium ear-canal (`48°..104°`).
 */
export function drawCylindricalEars(opts: {
  p: Pen2D;
  cx: number;
  cy: number;
  headRx: number;
  headRy: number;
  u: number;
  ow: number;
  yawDeg: number;
  skinColor: string;
  layer: 'behind' | 'front';
  suppressed?: boolean;
}): void {
  const { p, cx, cy, headRx, headRy, u, ow, yawDeg, skinColor, layer, suppressed } = opts;
  if (suppressed) return;

  const yawRad = rad(yawDeg);
  const frontCos = Math.cos(yawRad);
  const facingX = -Math.sin(yawRad);
  const absF = Math.abs(facingX);
  const earY = cy + 4.5 * u;
  const baseRy = 11.6 * u;
  // Smooth continuous side-profile ear zone (stays solid past ±100° even during idle head sway!)
  const isSideProfileZone = absF > 0.64 && frontCos > -0.36;

  for (const phiDeg of [90, -90] as const) {
    const rel = rad(phiDeg) - yawRad;
    const depthCos = Math.cos(rel);
    if (depthCos < -0.35) continue;

    const isFrontEar = isSideProfileZone && depthCos > 0.34;
    if ((layer === 'front' && !isFrontEar) || (layer === 'behind' && isFrontEar)) continue;

    // Front-facing (`0°`) ears protrude clearly & adorably outside head outline (like RT 07 studio style!)
    const edgeX = cx + Math.sin(rel) * headRx * 1.035;
    const canalX = cx - facingX * headRx * 0.26;
    const rawT = clamp((absF - 0.68) / 0.26, 0, 1);
    const blend = isFrontEar ? rawT * rawT * (3 - 2 * rawT) : 0;
    const ex = lerp(edgeX, canalX, blend);

    // Keep full readable ear width at 0° (`depthCos === 0`), only tapering softly as ear wraps behind head!
    const visScale = clamp((depthCos + 0.42) / 0.42, 0.45, 1.0);
    const erx = (isFrontEar ? lerp(7.8, 8.6, clamp(depthCos, 0, 1)) : 10.2 * visScale) * u;
    const ery = clamp(baseRy * (isFrontEar ? 0.90 : 1.03), headRy * 0.19, headRy * 0.28);

    p.ell(ex, earY, erx, ery, skinColor, ow * 0.80);
    if (p.pass !== 'depth') {
      if (isFrontEar) {
        const curlDir = facingX >= 0 ? -1 : 1;
        p.arc(
          ex + curlDir * erx * 0.10,
          earY + 0.8 * u,
          erx * 0.42,
          ery * 0.46,
          curlDir > 0 ? -55 : 125,
          curlDir > 0 ? 65 : 235,
          1.9 * u
        );
      } else if (depthCos > -0.15) {
        // Cute inner ear helix curve visible in front & 3/4 view (matching reference art!)
        const sideSign = Math.sign(Math.sin(rel) || (phiDeg > 0 ? 1 : -1));
        p.arc(
          ex + sideSign * erx * 0.16,
          earY + 0.5 * u,
          erx * 0.44,
          ery * 0.46,
          sideSign > 0 ? -62 : 118,
          sideSign > 0 ? 62 : 242,
          1.95 * u
        );
      }
    }
  }
}

export interface FaceDrawOptions {
  p: Pen2D;
  cx: number;
  cy: number;
  headRx: number;
  headRy: number;
  u: number;
  yawDeg: number;
  expr: ExpressionState;
  blink: number;
  talk: number;
  talkViseme?: LipSyncVisemeId;
  skinColor: string;
  eyewear?: StudioEyewearKind;
  moustache?: StudioMoustacheKind;
  beard?: StudioBeardKind;
  facialHairColor?: string;
  springLagPx?: number;
  plesterPipi?: boolean;
  tahiLalat?: boolean;
  keriputUsia?: boolean;
  kantungMata?: boolean;
  bintikStubble?: boolean;
  buluMata?: boolean;
  pipiGembung?: boolean;
}

/**
 * Draws the 360°-aware 2D cartoon face + Eyewear (7) + Beard (10) + Mouth (11+5 visemes) + Moustache (10) + Micro-FX (7).
 * Layer order guarantees beards sit on the jaw/chin BELOW the mouth and moustaches sit on the philtrum ABOVE the upper lip!
 */
export function drawDynamic2DFace(opts: FaceDrawOptions): void {
  const {
    p,
    cx,
    cy,
    headRx,
    headRy,
    u,
    yawDeg,
    expr,
    blink,
    talk,
    talkViseme,
    skinColor,
    eyewear = 'none',
    moustache = 'none',
    beard = 'none',
    facialHairColor = '#2b201c',
    springLagPx = 0,
    plesterPipi = false,
    tahiLalat = false,
    keriputUsia = false,
    kantungMata = false,
    bintikStubble = false,
    buluMata = false,
    pipiGembung = false,
  } = opts;
  if (p.pass === 'depth') return;

  const yawRad = rad(yawDeg);
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  if (cosY < -0.36) return;

  const facingX = -sinY;
  const compress = clamp(cosY * 1.12 + 0.14, 0.28, 1.0);
  const faceX = cx + facingX * headRx * 0.55;
  const eyeY = cy + headRy * 0.03;
  const mouthY = cy + headRy * 0.38;
  const chinY = cy + headRy * 0.94;

  const eyeSep = 18.5 * u * compress;
  const leftEyeX = clamp(faceX - eyeSep, cx - headRx * 0.78, cx + headRx * 0.78);
  const rightEyeX = clamp(faceX + eyeSep, cx - headRx * 0.78, cx + headRx * 0.78);

  // FIXED 360° eye visibility: keep both eyes visible through 3/4 (~68°), then cleanly hide FAR eye approaching 90° profile!
  const showLeftEye = facingX > -0.935;
  const showRightEye = facingX < 0.935;
  const isLineart = p.pass === 'lineart';
  const g = p.g;
  const gx = expr.gazeX * 3.8 * u * compress;
  const gy = -expr.gazeY * 3.2 * u;

  g.save();
  // Keep full 100% solid alpha through true ±90° side profile (and idle ±8° head sway), fading smoothly from 100°..111°!
  const edgeFade = clamp((cosY + 0.36) / 0.18, 0, 1);
  g.globalAlpha *= edgeFade;

  // 1. CHEEK BLUSH + OPTIONAL PLESTER PIPI (BAND-AID) & TAHI LALAT (BEAUTY MARK)
  if (!isLineart && expr.blush > 0.02) {
    g.save();
    g.fillStyle = `rgba(232, 118, 110, ${(expr.blush * 0.42).toFixed(3)})`;
    if (showLeftEye) {
      g.beginPath();
      g.ellipse(leftEyeX - 10 * u * compress, eyeY + 13 * u, 11 * u * compress, 6 * u, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (showRightEye) {
      g.beginPath();
      g.ellipse(rightEyeX + 10 * u * compress, eyeY + 13 * u, 11 * u * compress, 6 * u, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  if (plesterPipi && showRightEye) {
    const px = rightEyeX + 7 * u * compress;
    const py = eyeY + 16 * u;
    g.save();
    g.translate(px, py);
    g.rotate(rad(-18));
    p.poly(
      [
        [-11 * u * compress, -4.5 * u],
        [11 * u * compress, -4.5 * u],
        [11 * u * compress, 4.5 * u],
        [-11 * u * compress, 4.5 * u],
      ],
      '#f2d6a6',
      2.1 * u
    );
    p.dot(-2.5 * u * compress, 0, 1.1 * u, '#8c6e4a');
    p.dot(2.5 * u * compress, 0, 1.1 * u, '#8c6e4a');
    g.restore();
  }

  if (tahiLalat && showRightEye) {
    p.dot(rightEyeX + 2.5 * u * compress, eyeY + 18 * u, 2.7 * u, p.ink);
  }

  // Optional Dimas-style tired cheek stubble dots (`bintikStubble`)
  if (bintikStubble && !isLineart) {
    const dotCol = shade(skinColor, 0.44);
    const drawCluster = (bx: number) => {
      const pts: Array<[number, number]> = [
        [-6, 17], [0, 15], [5, 19], [-3, 22], [3, 23],
      ];
      for (const [dx, dy] of pts) {
        p.dot(bx + dx * u * compress, eyeY + dy * u, 1.35 * u, dotCol);
      }
    };
    if (showLeftEye) drawCluster(leftEyeX - 5 * u * compress);
    if (showRightEye) drawCluster(rightEyeX + 5 * u * compress);
  }

  // Optional Elder crow's-feet & smile laugh lines (`keriputUsia` — Mbah Karto, Pak Haji, Oma Lily!)
  if (keriputUsia) {
    const wrCol = shade(skinColor, 0.52);
    if (showLeftEye) {
      const lx = leftEyeX - 13 * u * compress;
      p.stroke([[lx, eyeY - 1 * u], [lx - 6 * u * compress, eyeY - 3.5 * u]], 1.6 * u, wrCol);
      p.stroke([[lx, eyeY + 2 * u], [lx - 6 * u * compress, eyeY + 4.5 * u]], 1.6 * u, wrCol);
    }
    if (showRightEye) {
      const rx = rightEyeX + 13 * u * compress;
      p.stroke([[rx, eyeY - 1 * u], [rx + 6 * u * compress, eyeY - 3.5 * u]], 1.6 * u, wrCol);
      p.stroke([[rx, eyeY + 2 * u], [rx + 6 * u * compress, eyeY + 4.5 * u]], 1.6 * u, wrCol);
    }
    if (beard === 'none') {
      const mx = faceX;
      p.arc(mx - 15 * u * compress, mouthY + 1 * u, 5 * u * compress, 8 * u, 120, 240, 1.6 * u, wrCol);
      p.arc(mx + 15 * u * compress, mouthY + 1 * u, 5 * u * compress, 8 * u, -60, 60, 1.6 * u, wrCol);
    }
  }

  // Optional comedic puffed cheeks (`pipiGembung` — Pak Hansip pout!)
  if (pipiGembung) {
    const puffCol = shade(skinColor, 0.62);
    if (showLeftEye) {
      if (!isLineart) {
        g.save();
        g.fillStyle = 'rgba(232, 118, 110, 0.30)';
        g.beginPath();
        g.ellipse(leftEyeX - 9 * u * compress, mouthY - 2 * u, 11 * u * compress, 9 * u, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      p.arc(leftEyeX - 12 * u * compress, mouthY - 1 * u, 7.5 * u * compress, 9.5 * u, 110, 250, 2.3 * u, puffCol);
    }
    if (showRightEye) {
      if (!isLineart) {
        g.save();
        g.fillStyle = 'rgba(232, 118, 110, 0.30)';
        g.beginPath();
        g.ellipse(rightEyeX + 9 * u * compress, mouthY - 2 * u, 11 * u * compress, 9 * u, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      p.arc(rightEyeX + 12 * u * compress, mouthY - 1 * u, 7.5 * u * compress, 9.5 * u, -70, 70, 2.3 * u, puffCol);
    }
  }

  // 2. WHITE-SCLERA STUDIO EYES (Refined horizontal aspect in side profile so eyes stay appealing!)
  const drawEye = (ex: number, side: -1 | 1, isNear: boolean) => {
    const fScale = isNear ? clamp(compress * 1.18, 0.76, 1.0) : clamp(compress * 0.9, 0.48, 1.0);
    const kind = expr.eyeShape;
    const lw = 3.6 * u;

    if (kind === 'closed' || blink > 0.82) {
      p.arc(ex, eyeY + 1.5 * u, 9 * u * fScale, 4 * u, 15, 165, lw);
      return;
    }
    if (kind === 'happy') {
      p.arc(ex, eyeY + 4 * u, 9.5 * u * fScale, 7 * u, 200, 340, lw);
      return;
    }
    if (kind === 'squeeze') {
      const s = side;
      p.stroke(
        [
          [ex + 7 * u * s * fScale, eyeY - 6 * u],
          [ex - 6 * u * s * fScale, eyeY],
          [ex + 7 * u * s * fScale, eyeY + 6 * u],
        ],
        lw
      );
      return;
    }
    if (kind === 'spiral') {
      const pts: P2[] = [];
      for (let t = 1; t < 16; t++) {
        pts.push([ex + Math.cos(t * 0.9) * t * 0.68 * u * fScale, eyeY + Math.sin(t * 0.9) * t * 0.68 * u]);
      }
      p.stroke(pts, 2.8 * u);
      return;
    }

    const openK = Math.max(0.18, 1 - blink * 0.86);
    const rx = (kind === 'wide' ? 12.2 : 9.8) * u * fScale;
    const ry = (kind === 'wide' ? 12.6 : kind === 'half' ? 8.2 : 9.8) * u * openK;

    p.ell(ex, eyeY, rx, ry, WHITE, 2.8 * u);
    // Optional feminine outer curved eyelashes (`buluMata`)
    if (buluMata && openK > 0.45) {
      const lashX = ex + side * rx * 0.85;
      p.stroke([[lashX, eyeY - ry * 0.35], [lashX + side * 4.5 * u * fScale, eyeY - ry * 0.72]], 2.1 * u);
      p.stroke([[lashX + side * 0.5 * u, eyeY - ry * 0.02], [lashX + side * 5.0 * u * fScale, eyeY - ry * 0.25]], 1.9 * u);
    }
    // Optional Dimas-style under-eye tired bags (`kantungMata`)
    if (kantungMata) {
      p.arc(ex, eyeY + ry + 2.2 * u, rx * 0.88, 3.6 * u, 16, 164, 1.9 * u, shade(skinColor, 0.55));
    }
    const pr = (kind === 'wide' ? 3.5 : 4.8) * u;
    const px = ex + gx * fScale;
    const py = eyeY + gy;
    p.dot(px, py, pr, p.ink);

    if (!isLineart) {
      if (kind === 'sparkle') {
        p.dot(px - 2.0 * u, py - 2.2 * u, 2.1 * u, WHITE);
        p.dot(px + 2.2 * u, py + 2.0 * u, 1.3 * u, WHITE);
      } else if (kind === 'normal') {
        p.dot(px - 1.5 * u, py - 1.6 * u, 1.45 * u, WHITE);
      }
    }

    if (kind === 'lidded' || kind === 'sharp' || kind === 'half') {
      const lidY = kind === 'half' ? eyeY - 1.5 * u : eyeY - 4.2 * u;
      const tilt = kind === 'sharp' ? side * -3.5 * u : 0;
      p.clip(
        [
          [ex - rx - 3 * u, eyeY - ry - 4 * u],
          [ex + rx + 3 * u, eyeY - ry - 4 * u],
          [ex + rx + 3 * u, lidY + tilt],
          [ex - rx - 3 * u, lidY - tilt],
        ],
        () => {
          p.ell(ex, eyeY, rx + 1.5 * u, ry + 1.5 * u, skinColor, 0);
        }
      );
      p.stroke([[ex - rx - 2 * u, lidY - tilt], [ex + rx + 2 * u, lidY + tilt]], 3.4 * u);
    }
  };

  if (showLeftEye) drawEye(leftEyeX, -1, facingX > 0);
  if (showRightEye) drawEye(rightEyeX, 1, facingX < 0);

  // 3. WEDGE EYEBROWS
  const drawBrow = (bx: number, side: -1 | 1) => {
    const bw = 10.5 * u * clamp(compress * 1.1, 0.55, 1);
    const glassesLift = eyewear !== 'none' ? 3.6 * u : 0;
    const baseY = eyeY - 16.5 * u - glassesLift;
    let yIn = baseY;
    let yOut = baseY - 1.2 * u;

    switch (expr.browShape) {
      case 'raised':
        yIn -= 5.5 * u;
        yOut -= 4.5 * u;
        break;
      case 'furrowed':
        yIn += 4.2 * u;
        yOut -= 4.2 * u;
        break;
      case 'sad':
        yIn -= 4.2 * u;
        yOut += 3.8 * u;
        break;
      case 'smirk':
        if (side === 1) {
          yIn -= 6 * u;
          yOut -= 4.5 * u;
        } else {
          yIn += 2.5 * u;
          yOut -= 1 * u;
        }
        break;
      default:
        break;
    }

    const inPt: P2 = [bx - side * bw * 0.85, yIn];
    const outPt: P2 = [bx + side * bw * 0.95, yOut];
    const midPt: P2 = [(inPt[0] + outPt[0]) * 0.5, Math.min(yIn, yOut) - 2.2 * u];
    p.wedgeBrow(inPt, midPt, outPt, 5.2 * u, 4.4 * u, 2.2 * u);
  };

  if (showLeftEye) drawBrow(leftEyeX, -1);
  if (showRightEye) drawBrow(rightEyeX, 1);

  // 4. 7 EYEWEAR MODELS (with 360° side temple arms!)
  drawEyewear360({
    p,
    eyewear,
    cx,
    eyeY,
    headRx,
    u,
    compress,
    facingX,
    leftEyeX,
    rightEyeX,
    showLeftEye,
    showRightEye,
    isLineart,
  });

  // 5. TRUE 360° ANATOMICAL NOSE:
  // - 0°..60° (front & 3/4 views like ±38°, ±48°): sits SQUARELY in the middle between the two eyes (`faceX + facingX*5*u`)!
  // - 62°..90° (as far eye tucks behind nose bridge): glides smoothly onto outer cheek silhouette as a soft rounded button nose!
  const absF = Math.abs(facingX);
  const dir = Math.sign(facingX || 1);
  const rawProf = clamp((absF - 0.84) / 0.14, 0, 1);
  const profK = rawProf * rawProf * (3 - 2 * rawProf);
  const ny = eyeY + 10.5 * u;

  if (profK > 0.04 && cosY > -0.25) {
    // Smoothly interpolate nose center from midpoint-between-eyes → outer profile silhouette!
    const midNoseX = faceX + facingX * 5.2 * u;
    const edgeNoseX = cx + dir * headRx * 0.93;
    const ncx = lerp(midNoseX, edgeNoseX, profK);
    const nrx = (3.2 + 3.6 * profK) * u;
    const nry = (3.3 + 1.5 * profK) * u;
    const aStart = dir > 0 ? -76 : 104;
    const aEnd = dir > 0 ? 80 : 260;
    const bumpPts: P2[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = rad(lerp(aStart, aEnd, i / 12));
      bumpPts.push([ncx + Math.cos(a) * nrx, ny + Math.sin(a) * nry]);
    }
    if (profK > 0.35) {
      p.poly([...bumpPts, [ncx - dir * 5.2 * u, ny + nry * 0.58], [ncx - dir * 5.2 * u, ny - nry * 0.58]], skinColor, 0);
    }
    p.stroke(bumpPts, (2.2 + 0.5 * profK) * u);
  } else {
    // Crisp, charming centered nose right between the two eyes (0°..58°)!
    const ncx = faceX + facingX * 5.2 * u;
    if (absF > 0.22) {
      // Subtle directional 3/4 button-curve nose pointing toward facing side right between the eyes
      const a0 = dir > 0 ? -62 : 118;
      const a1 = dir > 0 ? 78 : 258;
      p.arc(ncx, ny, (2.6 + absF * 1.4) * u, 3.1 * u, a0, a1, 2.2 * u);
    } else {
      p.arc(ncx, ny + 0.6 * u, 2.4 * u, 1.9 * u, 18, 162, 2.0 * u);
    }
  }

  // Mouth stays cleanly centered under the nose at 0°..62°, then glides gracefully to profile edge at 90°!
  const mx = lerp(faceX + facingX * 3.2 * u, cx + dir * headRx * 0.66, profK);
  const fCol = facialHairColor;

  // 6. 10 BEARDS (Drawn BEFORE Mouth — strictly jaw/chin anchored so mouth expressions remain 100% readable!)
  if (beard !== 'none') {
    drawBeard360({
      p,
      beard,
      cx,
      cy,
      headRx,
      headRy,
      mouthX: mx,
      mouthY,
      chinY,
      u,
      facingX,
      compress,
      fCol,
      skinColor,
      springLagPx,
    });
  }

  // 7. DYNAMIC MOUTH (+ AUDIO LIP-SYNC VISEMES)
  const mk = clamp(compress * 1.1, 0.55, 1.0);
  const mw = 3.8 * u;

  const activeViseme: LipSyncVisemeId | null =
    talkViseme && talkViseme !== 'closed'
      ? talkViseme
      : talk > 0.14
        ? talk > 0.65
          ? 'shout'
          : 'open-o'
        : null;

  if (activeViseme) {
    if (activeViseme === 'flat') {
      p.poly(
        [
          [mx - 10 * u * mk, mouthY - 2 * u],
          [mx + 10 * u * mk, mouthY - 2 * u],
          [mx + 9 * u * mk, mouthY + 4 * u],
          [mx - 9 * u * mk, mouthY + 4 * u],
        ],
        MOUTH_DARK,
        2.8 * u
      );
    } else if (activeViseme === 'smile') {
      drawDMouth(p, mx, mouthY - 4 * u, 13.5 * u * mk, 9.5 * u, u, true);
    } else if (activeViseme === 'shout') {
      const ry = (8.5 + talk * 5.5) * u;
      const rx = (10 + talk * 3.5) * u * mk;
      p.ell(mx, mouthY + 2 * u, rx, ry, MOUTH_DARK, 3.0 * u);
      if (!isLineart) p.ell(mx, mouthY + 2 * u + ry * 0.48, rx * 0.6, ry * 0.36, TONGUE, 0);
    } else {
      const ry = (4.5 + talk * 7.5) * u;
      const rx = (7.2 + talk * 4.0) * u * mk;
      p.ell(mx, mouthY + 2 * u, rx, ry, MOUTH_DARK, 3.0 * u);
      if (!isLineart && talk > 0.45) {
        p.ell(mx, mouthY + 2 * u + ry * 0.45, rx * 0.58, ry * 0.36, TONGUE, 0);
      }
    }
  } else {
    switch (expr.mouthShape) {
      case 'neutral':
        p.arc(mx, mouthY - 2 * u, 7.5 * u * mk, 3.8 * u, 15, 165, mw);
        break;
      case 'smile':
        p.arc(mx, mouthY - 4 * u, 11.5 * u * mk, 6.2 * u, 15, 165, mw);
        break;
      case 'grin':
        drawDMouth(p, mx, mouthY - 4 * u, 13.5 * u * mk, 9.5 * u, u, false);
        break;
      case 'laugh':
        drawDMouth(p, mx, mouthY - 5 * u, 16.5 * u * mk, 12.5 * u, u, true);
        break;
      case 'open-o':
        p.ell(mx, mouthY + 2 * u, 7.5 * u * mk, 9.5 * u, MOUTH_DARK, 3.0 * u);
        break;
      case 'shout':
        p.ell(mx, mouthY + 3 * u, 12 * u * mk, 13.5 * u, MOUTH_DARK, 3.2 * u);
        if (!isLineart) p.ell(mx, mouthY + 9 * u, 6.5 * u * mk, 4.2 * u, TONGUE, 0);
        break;
      case 'frown':
        p.arc(mx, mouthY + 6 * u, 9.5 * u * mk, 5.2 * u, 200, 340, mw);
        break;
      case 'flat':
        p.stroke([[mx - 9 * u * mk, mouthY + 1 * u], [mx + 9 * u * mk, mouthY + 0.5 * u]], mw);
        break;
      case 'cat':
        p.arc(mx - 5.5 * u * mk, mouthY - 1 * u, 5.5 * u * mk, 4.5 * u, 10, 175, mw);
        p.arc(mx + 5.5 * u * mk, mouthY - 1 * u, 5.5 * u * mk, 4.5 * u, 5, 170, mw);
        break;
      case 'teeth': {
        const hw = 13.5 * u * mk;
        p.poly(
          [
            [mx - hw, mouthY - 5 * u],
            [mx + hw, mouthY - 5 * u],
            [mx + hw * 0.92, mouthY + 5.5 * u],
            [mx - hw * 0.92, mouthY + 5.5 * u],
          ],
          WHITE,
          3.0 * u
        );
        for (const j of [-0.5, 0, 0.5]) {
          p.stroke([[mx + j * hw, mouthY - 5 * u], [mx + j * hw, mouthY + 5.5 * u]], 1.8 * u);
        }
        break;
      }
      case 'wave': {
        const wPts: P2[] = [];
        for (let i = 0; i <= 12; i++) {
          wPts.push([mx - 10 * u * mk + i * 1.66 * u * mk, mouthY + 1.8 * u * Math.sin(i * 1.35)]);
        }
        p.stroke(wPts, 3.2 * u);
        break;
      }
    }
  }

  // 8. 10 MOUSTACHES (Drawn AFTER Mouth on philtrum ABOVE upper lip with asymmetric 360° wings!)
  if (moustache !== 'none') {
    const lipLift = activeViseme === 'shout' || expr.mouthShape === 'shout' || expr.mouthShape === 'laugh' ? 4.2 * u : 0;
    drawMoustache360({
      p,
      moustache,
      mx,
      mouthY: mouthY - lipLift,
      u,
      facingX,
      compress,
      fCol,
    });
  }

  // 9. MICRO-FX ACCENTS
  const fx = expr.fx;
  if (fx.sweatDrop) {
    const sx = cx + (facingX >= 0 ? -headRx * 0.72 : headRx * 0.72);
    const sy = cy - headRy * 0.36;
    p.poly(
      [
        [sx, sy - 11 * u],
        [sx + 6.5 * u, sy + 2 * u],
        [sx, sy + 7 * u],
        [sx - 6.5 * u, sy + 2 * u],
      ],
      '#9AD8FF',
      2.2 * u
    );
  }

  if (fx.angerVein) {
    const vx = cx + (facingX >= 0 ? -headRx * 0.52 : headRx * 0.52);
    const vy = cy - headRy * 0.45;
    const col = '#D9343A';
    p.arc(vx - 7 * u, vy - 7 * u, 6 * u, 6 * u, 0, 90, 2.8 * u, col);
    p.arc(vx + 7 * u, vy - 7 * u, 6 * u, 6 * u, 90, 180, 2.8 * u, col);
    p.arc(vx + 7 * u, vy + 7 * u, 6 * u, 6 * u, 180, 270, 2.8 * u, col);
    p.arc(vx - 7 * u, vy + 7 * u, 6 * u, 6 * u, 270, 360, 2.8 * u, col);
  }

  if (fx.tearDrop && showRightEye) {
    p.ell(rightEyeX + 8 * u * compress, eyeY + 11 * u, 3.8 * u, 6.2 * u, '#8CD8FF', 1.8 * u);
    if (showLeftEye) p.ell(leftEyeX - 8 * u * compress, eyeY + 11 * u, 3.8 * u, 6.2 * u, '#8CD8FF', 1.8 * u);
  }

  if (fx.gloomLines) {
    for (let i = -2; i <= 2; i++) {
      const lx = cx + i * 11 * u;
      p.stroke([[lx, cy - headRy * 0.72], [lx, cy - headRy * 0.44]], 2.2 * u, '#4A4E69');
    }
  }

  if (fx.sparkleStars) {
    draw4PointStar(p, cx - headRx * 1.18, cy - headRy * 0.58, 12 * u, '#FFD84D', true);
    draw4PointStar(p, cx + headRx * 1.18, cy - headRy * 0.44, 9.5 * u, '#FFD84D', true);
  }

  if (fx.breathPuff) {
    const bx = mx + (facingX >= 0 ? 18 * u : -18 * u);
    p.ell(bx, mouthY + 4 * u, 9 * u, 6.5 * u, 'rgba(248,252,255,0.88)', 2.0 * u);
  }

  if (fx.exclamation) {
    for (const s of [-1, 1] as const) {
      const ox = cx + s * headRx * 1.18;
      p.stroke([[ox, cy - headRy * 0.65], [ox + s * 14 * u, cy - headRy * 0.88]], 3.2 * u);
      p.stroke([[ox + s * 4 * u, cy - headRy * 0.32], [ox + s * 18 * u, cy - headRy * 0.40]], 3.2 * u);
    }
  }

  g.restore();
}

function drawEyewear360(opts: {
  p: Pen2D;
  eyewear: StudioEyewearKind;
  cx: number;
  eyeY: number;
  headRx: number;
  u: number;
  compress: number;
  facingX: number;
  leftEyeX: number;
  rightEyeX: number;
  showLeftEye: boolean;
  showRightEye: boolean;
  isLineart: boolean;
}): void {
  const { p, eyewear, cx, eyeY, headRx, u, compress, facingX, leftEyeX, rightEyeX, showLeftEye, showRightEye, isLineart } = opts;
  if (eyewear === 'none') return;

  const lensScale = clamp(compress * 1.05, 0.56, 1);

  if (eyewear === 'gold_monocle') {
    const monoX = showRightEye ? rightEyeX : leftEyeX;
    const r = 14.5 * u;
    p.ell(monoX, eyeY, r * lensScale, r, isLineart ? null : 'rgba(255,244,200,0.18)', 2.8 * u);
    if (!isLineart) {
      p.arc(monoX, eyeY, r * lensScale, r, 0, 360, 2.2 * u, '#d9a441');
    }
    const chainEndX = monoX + 8 * u;
    p.stroke(curve([monoX + r * lensScale * 0.72, eyeY + r * 0.6], [chainEndX + 4 * u, eyeY + 34 * u], [chainEndX - 10 * u, eyeY + 52 * u], 8), 1.8 * u, '#d9a441');
    return;
  }

  const rG = (eyewear === 'sunglasses_dark' ? 15.2 : 14.2) * u;
  const gLw = eyewear === 'half_rim_professor' ? 2.2 * u : 2.6 * u;
  const frameCol = eyewear === 'brass_antique' ? '#b8862d' : undefined;
  const fillCol = isLineart
    ? null
    : eyewear === 'sunglasses_dark'
      ? 'rgba(24,26,34,0.88)'
      : 'rgba(225,244,255,0.22)';

  const drawLens = (lx: number) => {
    const rx = rG * lensScale;
    if (eyewear === 'rect_modern' || eyewear === 'sunglasses_dark') {
      const topY = eyeY - 11.5 * u;
      const botY = eyeY + 11.5 * u;
      p.poly(
        [
          [lx - rx, topY],
          [lx + rx, topY],
          [lx + rx * 0.92, botY],
          [lx - rx * 0.92, botY],
        ],
        fillCol,
        gLw * 1.15
      );
      if (!isLineart && eyewear === 'sunglasses_dark') {
        p.stroke([[lx - rx * 0.55, topY + 3 * u], [lx - rx * 0.12, botY - 4 * u]], 2.6 * u, 'rgba(255,255,255,0.34)');
      }
    } else if (eyewear === 'half_rim_professor') {
      p.ell(lx, eyeY, rx, 12.5 * u, fillCol, 1.4 * u);
      p.band([[lx - rx * 1.06, eyeY - 12 * u], [lx + rx * 1.06, eyeY - 12 * u]], '#3a2d28', 4.4 * u, 1.0 * u, 'round');
    } else {
      p.ell(lx, eyeY, rx, rG, fillCol, gLw);
      if (frameCol && !isLineart) {
        p.arc(lx, eyeY, rx, rG, 0, 360, 2.2 * u, frameCol);
      }
    }
  };

  if (showLeftEye) drawLens(leftEyeX);
  if (showRightEye) drawLens(rightEyeX);

  if (showLeftEye && showRightEye) {
    p.stroke(
      [
        [leftEyeX + rG * 0.85 * lensScale, eyeY - 1.5 * u],
        [rightEyeX - rG * 0.85 * lensScale, eyeY - 1.5 * u],
      ],
      gLw,
      frameCol
    );
  }

  // Side temple arm reaching ear canal cleanly when turned 3/4 or 90°!
  if (Math.abs(facingX) > 0.30) {
    const nearEyeX = facingX >= 0 ? leftEyeX : rightEyeX;
    const armStartX = nearEyeX - Math.sign(facingX) * rG * lensScale * 0.92;
    const earAnchorX = cx - facingX * headRx * 0.16;
    p.stroke([[armStartX, eyeY - 2 * u], [earAnchorX, eyeY + 1 * u]], 2.4 * u, frameCol);
  }
}

function drawBeard360(opts: {
  p: Pen2D;
  beard: StudioBeardKind;
  cx: number;
  cy: number;
  headRx: number;
  headRy: number;
  mouthX: number;
  mouthY: number;
  chinY: number;
  u: number;
  facingX: number;
  compress: number;
  fCol: string;
  skinColor: string;
  springLagPx: number;
}): void {
  const { p, beard, cx, cy, headRx, headRy, mouthX, mouthY, chinY, u, facingX, compress, fCol, skinColor, springLagPx } = opts;
  const fDark = shade(fCol, 0.72);
  const fLight = shade(fCol, 1.15);
  const jutX = facingX * 6.5 * u * clamp(Math.abs(facingX), 0, 1);
  const ow = 2.4 * u;
  const sway = clamp(springLagPx * 0.3, -10 * u, 10 * u);

  // Exact spherical 360° jawline endpoints: front edge hugs jaw under cheek, back edge meets near ear canal!
  const kAbs = clamp(Math.abs(facingX), 0, 1);
  const frontChinEdge = cx + Math.sign(facingX || 1) * headRx * lerp(0.84, 0.74, kAbs);
  const earCanalEdge = cx - facingX * headRx * 0.14;
  const leftJ = kAbs < 0.15 ? cx - headRx * 0.84 : facingX < 0 ? frontChinEdge : lerp(cx - headRx * 0.84, earCanalEdge, clamp((kAbs - 0.15) / 0.72, 0, 1));
  const rightJ = kAbs < 0.15 ? cx + headRx * 0.84 : facingX > 0 ? frontChinEdge : lerp(cx + headRx * 0.84, earCanalEdge, clamp((kAbs - 0.15) / 0.72, 0, 1));
  const beardCenterX = (leftJ + rightJ) * 0.5;

  switch (beard) {
    case 'soul_patch': {
      const px = mouthX + facingX * 1.5 * u;
      p.poly(
        [
          [px - 6.5 * compress * u, mouthY + 9 * u],
          [px + 6.5 * compress * u, mouthY + 9 * u],
          [px + jutX * 0.3, mouthY + 20 * u],
        ],
        fCol,
        ow * 0.82
      );
      break;
    }

    case 'goatee_pointed':
    case 'van_dyke': {
      const px = clamp(mouthX + facingX * 2 * u, cx - headRx * 0.88, cx + headRx * 0.88);
      const w = (beard === 'van_dyke' ? 16 : 13) * compress * u;
      const topY = mouthY + 10 * u;
      const tipY = chinY + (beard === 'van_dyke' ? 18 : 14) * u;
      const pts: P2[] = [
        [clamp(px - w, cx - headRx * 0.94, cx + headRx * 0.94), topY],
        [clamp(px + w, cx - headRx * 0.94, cx + headRx * 0.94), topY],
        [clamp(px + w * 0.65 + jutX * 0.4, cx - headRx * 0.98, cx + headRx * 0.98), lerp(topY, tipY, 0.55)],
        [clamp(px + jutX * 0.65, cx - headRx * 1.02, cx + headRx * 1.02), tipY],
        [clamp(px - w * 0.65 + jutX * 0.4, cx - headRx * 0.98, cx + headRx * 0.98), lerp(topY, tipY, 0.55)],
      ];
      p.poly(pts, fCol, ow);
      if (beard === 'van_dyke') {
        const jawY = cy + headRy * 0.78;
        p.band(curve([leftJ, cy + headRy * 0.25], [px, jawY + 12 * u], [rightJ, cy + headRy * 0.25], 10), fCol, 5.2 * u, 1.4 * u, 'round');
      }
      break;
    }

    case 'chin_strap': {
      const cheekY = cy + headRy * 0.16;
      const strapPts = curve([leftJ, cheekY], [mouthX + jutX * 0.35, chinY + 3 * u], [rightJ, cheekY], 14);
      p.band(strapPts, fCol, 7.8 * u, 1.9 * u, 'round');
      break;
    }

    case 'mutton_chops': {
      // Sideburn-cheek chops sweeping cleanly below eye/cheekbone level, leaving chin center bare!
      for (const s of [-1, 1] as const) {
        if (facingX * s > 0.65) continue;
        const topX = cx + s * headRx * 0.84 - facingX * 6 * u;
        const botX = lerp(topX, mouthX + s * 13 * compress * u, 0.42);
        const pts: P2[] = [
          [topX - s * 4 * u, cy + 12 * u],
          [topX + s * 7 * u, cy + 14 * u],
          [topX + s * 8 * u, cy + headRy * 0.66],
          [botX, chinY - 4 * u],
          [botX - s * 10 * compress * u, mouthY + 4 * u],
        ];
        p.poly(pts, fCol, ow);
      }
      break;
    }

    case 'royal_trim':
    case 'short_boxed':
    case 'bushy_full':
    case 'long_ulama': {
      const drop = beard === 'long_ulama' ? 44 * u : beard === 'bushy_full' ? 21 * u : beard === 'short_boxed' ? 10 * u : 13 * u;
      const earJoinY = cy + headRy * 0.16;
      const lipAnchorY = mouthY + 2 * u;
      const clampedMouthX = clamp(mouthX, cx - headRx * 0.86, cx + headRx * 0.86);
      const tipX = clamp(lerp(beardCenterX, clampedMouthX, 0.55) + jutX * (beard === 'long_ulama' ? 0.55 : 0.7), cx - headRx * 1.04, cx + headRx * 1.04) + (beard === 'long_ulama' ? sway : 0);
      const botY = chinY + drop;

      const pts: P2[] =
        beard === 'royal_trim'
          ? [
              [leftJ, earJoinY + 8 * u],
              [lerp(leftJ, clampedMouthX, 0.52), lipAnchorY + 2 * u],
              [clampedMouthX, lipAnchorY - 2 * u],
              [lerp(rightJ, clampedMouthX, 0.52), lipAnchorY + 2 * u],
              [rightJ, earJoinY + 8 * u],
              [lerp(rightJ, tipX, 0.2), chinY + 2 * u],
              [tipX, botY],
              [lerp(leftJ, tipX, 0.2), chinY + 2 * u],
            ]
          : [
              [leftJ, earJoinY + 4 * u],
              [lerp(leftJ, clampedMouthX, 0.5), lipAnchorY],
              [clampedMouthX, lipAnchorY - 3 * u],
              [lerp(rightJ, clampedMouthX, 0.5), lipAnchorY],
              [rightJ, earJoinY + 4 * u],
              ...curve([rightJ, earJoinY + 4 * u], [lerp(rightJ, tipX, 0.28), chinY + drop * 0.72], [tipX, botY], 8).slice(1),
              ...curve([tipX, botY], [lerp(leftJ, tipX, 0.28), chinY + drop * 0.72], [leftJ, earJoinY + 4 * u], 8).slice(1, -1),
            ];

      p.shadedFill(pts, fCol, fDark, rad(-125), headRx * 0.9);
      p.poly(pts, null, ow);

      // Clean skin lip cutout window so mouth / open visemes read crisply!
      p.ell(clampedMouthX, mouthY + 1 * u, 14.5 * compress * u, 7.8 * u, skinColor, 0);

      if (p.pass === 'cel' && (beard === 'bushy_full' || beard === 'long_ulama')) {
        p.arc(tipX - facingX * 3 * u, chinY + drop * 0.30, clamp(Math.abs(rightJ - leftJ) * 0.26, 8 * u, 16 * u), 13 * u, 200, 340, 2.8 * u, fLight);
      }
      break;
    }

    case 'none':
    default:
      break;
  }
}

function drawMoustache360(opts: {
  p: Pen2D;
  moustache: StudioMoustacheKind;
  mx: number;
  mouthY: number;
  u: number;
  facingX: number;
  compress: number;
  fCol: string;
}): void {
  const { p, moustache, mx, mouthY, u, facingX, compress, fCol } = opts;
  if (moustache === 'none') return;

  const mx0 = mx + facingX * 2 * u;
  const my0 = mouthY - 7.5 * u;
  // Asymmetric spherical projection: near wing shows full width, far wing foreshortens smoothly!
  const lScale = clamp(compress * (facingX > 0 ? 1.12 : 1 - Math.abs(facingX) * 0.64), 0.15, 1.12);
  const rScale = clamp(compress * (facingX < 0 ? 1.12 : 1 - Math.abs(facingX) * 0.64), 0.15, 1.12);

  switch (moustache) {
    case 'thin_pencil':
      p.taper([mx0 - 1.5 * u, my0], [mx0 - 16 * lScale * u, my0 + 2 * u], 4.2 * u, 1.7 * u, fCol);
      p.taper([mx0 + 1.5 * u, my0], [mx0 + 16 * rScale * u, my0 + 2 * u], 4.2 * u, 1.7 * u, fCol);
      break;

    case 'chevron_bapak':
      p.poly(
        [
          [mx0 - 17 * lScale * u, my0 + 5 * u],
          [mx0 - 9 * lScale * u, my0 - 4 * u],
          [mx0, my0 - 3 * u],
          [mx0 + 9 * rScale * u, my0 - 4 * u],
          [mx0 + 17 * rScale * u, my0 + 5 * u],
          [mx0 + 10 * rScale * u, my0 + 5.5 * u],
          [mx0, my0 + 2.5 * u],
          [mx0 - 10 * lScale * u, my0 + 5.5 * u],
        ],
        fCol,
        1.8 * u
      );
      break;

    case 'handlebar_curled':
      p.taper([mx0, my0], [mx0 - 14 * lScale * u, my0 + 2 * u], 7.4 * u, 5.0 * u, fCol);
      p.taper([mx0 - 13 * lScale * u, my0 + 2 * u], [mx0 - 23 * lScale * u, my0 - 6.5 * u], 4.8 * u, 2.0 * u, fCol);
      p.taper([mx0, my0], [mx0 + 14 * rScale * u, my0 + 2 * u], 7.4 * u, 5.0 * u, fCol);
      p.taper([mx0 + 13 * rScale * u, my0 + 2 * u], [mx0 + 23 * rScale * u, my0 - 6.5 * u], 4.8 * u, 2.0 * u, fCol);
      break;

    case 'walrus_thick':
      p.ell(mx0 - 6 * lScale * u, my0 + 2 * u, 11 * lScale * u, 6.8 * u, fCol, 2.0 * u, 0, 360, -12);
      p.ell(mx0 + 6 * rScale * u, my0 + 2 * u, 11 * rScale * u, 6.8 * u, fCol, 2.0 * u, 0, 360, 12);
      break;

    case 'chaplin_square':
      p.poly(
        [
          [mx0 - 5.5 * lScale * u, my0 - 3.5 * u],
          [mx0 + 5.5 * rScale * u, my0 - 3.5 * u],
          [mx0 + 7.2 * rScale * u, my0 + 4.5 * u],
          [mx0 - 7.2 * lScale * u, my0 + 4.5 * u],
        ],
        fCol,
        1.8 * u
      );
      break;

    case 'regency_split':
      p.poly(
        [
          [mx0 - 3 * lScale * u, my0 - 1 * u],
          [mx0 - 15 * lScale * u, my0 - 3 * u],
          [mx0 - 19 * lScale * u, my0 + 4 * u],
          [mx0 - 5 * lScale * u, my0 + 3 * u],
        ],
        fCol,
        1.6 * u
      );
      p.poly(
        [
          [mx0 + 3 * rScale * u, my0 - 1 * u],
          [mx0 + 15 * rScale * u, my0 - 3 * u],
          [mx0 + 19 * rScale * u, my0 + 4 * u],
          [mx0 + 5 * rScale * u, my0 + 3 * u],
        ],
        fCol,
        1.6 * u
      );
      break;

    case 'dandy_twirl':
      p.taper([mx0, my0], [mx0 - 18 * lScale * u, my0 - 1 * u], 4.8 * u, 2.2 * u, fCol);
      p.arc(mx0 - 20 * lScale * u, my0 - 4 * u, 4.5 * lScale * u, 4.5 * u, 0, 260, 2.2 * u, fCol);
      p.taper([mx0, my0], [mx0 + 18 * rScale * u, my0 - 1 * u], 4.8 * u, 2.2 * u, fCol);
      p.arc(mx0 + 20 * rScale * u, my0 - 4 * u, 4.5 * rScale * u, 4.5 * u, 280, 540, 2.2 * u, fCol);
      break;

    case 'droopy_nusantara':
      p.taper([mx0 - 1 * u, my0 - 1 * u], [mx0 - 16 * lScale * u, my0 + 13 * u], 5.6 * u, 2.2 * u, fCol);
      p.taper([mx0 + 1 * u, my0 - 1 * u], [mx0 + 16 * rScale * u, my0 + 13 * u], 5.6 * u, 2.2 * u, fCol);
      break;

    case 'stubble_upper':
      if (p.pass !== 'lineart') {
        const g = p.g;
        g.save();
        g.globalAlpha *= 0.35;
        p.ell(mx0, my0 + 1 * u, 13 * compress * u, 4.2 * u, fCol, 0);
        g.restore();
      }
      for (const ox of [-9, -4, 0, 4, 9]) {
        const sX = ox < 0 ? lScale : rScale;
        p.dot(mx0 + ox * sX * u, my0 + (Math.abs(ox) % 2) * 1.4 * u, 1.0 * u, fCol);
      }
      break;
  }
}

function drawDMouth(
  p: Pen2D,
  mx: number,
  y: number,
  rx: number,
  ry: number,
  u: number,
  tongue: boolean
): void {
  p.ell(mx, y, rx, ry, MOUTH_DARK, 0, 0, 180);
  if (p.pass !== 'lineart') {
    p.clip(
      [
        [mx - rx, y],
        [mx + rx, y],
        [mx + rx, y + 3.6 * u],
        [mx - rx, y + 3.6 * u],
      ],
      () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180)
    );
    if (tongue) {
      p.ell(mx + 2 * u, y + 0.62 * ry, 0.44 * rx, 0.30 * ry, TONGUE, 0);
    }
  }
  p.ell(mx, y, rx, ry, null, 3.0 * u, 0, 180);
}

function draw4PointStar(p: Pen2D, cx: number, cy: number, r: number, fill: string, withOutline = false): void {
  const pts: P2[] = [];
  for (let i = 0; i < 8; i++) {
    const radLen = i % 2 === 0 ? r : r * 0.36;
    const a = (i * Math.PI) / 4;
    pts.push([cx + Math.cos(a) * radLen, cy + Math.sin(a) * radLen]);
  }
  p.poly(pts, fill, withOutline ? 2.2 : 0);
}
