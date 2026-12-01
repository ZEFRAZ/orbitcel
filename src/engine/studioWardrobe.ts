import {
  HandGestureId,
  ProportionState,
  StudioBodyShape,
  StudioBottomKind,
  StudioBottomPattern,
  StudioCollarTieKind,
  StudioCostumeState,
  StudioFootwearKind,
  StudioTorsoPattern,
} from '../types/workbench';
import { drawHand2D } from './hands2d';
import { P2, Pen2D, blobPts, clamp, curve, lerp, mul, rad, rrect, shade } from './pen2d';
import { CharacterKinematics25D, LimbSample25D } from './rig25d';

export interface StudioBodyMetrics {
  shW: number;
  hipW: number;
  torsoLen: number;
  legLen: number;
  armLen: number;
  armW: number;
  scale: number;
}

/** Shared body silhouette metrics used 1:1 by both renderer and Three.js IK solver! */
export function getStudioBodyMetrics(shape: StudioBodyShape, u = 1.92): StudioBodyMetrics {
  switch (shape) {
    case 'broad_v_chest':
      return { shW: 44 * u, hipW: 28 * u, torsoLen: 122 * u, legLen: 126 * u, armLen: 118 * u, armW: 13.0 * u, scale: 1.03 };
    case 'slim_tailored':
      return { shW: 34 * u, hipW: 24 * u, torsoLen: 128 * u, legLen: 134 * u, armLen: 120 * u, armW: 10.6 * u, scale: 1.01 };
    case 'stout_barrel':
      return { shW: 54 * u, hipW: 46 * u, torsoLen: 132 * u, legLen: 118 * u, armLen: 114 * u, armW: 12.2 * u, scale: 1.02 };
    case 'kebaya_sarung':
      return { shW: 34 * u, hipW: 36 * u, torsoLen: 132 * u, legLen: 104 * u, armLen: 110 * u, armW: 10.2 * u, scale: 0.96 };
    case 'beskap_jawa':
      return { shW: 40 * u, hipW: 30 * u, torsoLen: 124 * u, legLen: 120 * u, armLen: 114 * u, armW: 11.4 * u, scale: 1.0 };
    case 'baju_kurung':
      return { shW: 36 * u, hipW: 34 * u, torsoLen: 136 * u, legLen: 112 * u, armLen: 112 * u, armW: 10.5 * u, scale: 0.98 };
    case 'aline_gown':
      return { shW: 35 * u, hipW: 38 * u, torsoLen: 128 * u, legLen: 120 * u, armLen: 112 * u, armW: 10.2 * u, scale: 0.98 };
    case 'tall_gaunt':
      return { shW: 35 * u, hipW: 26 * u, torsoLen: 140 * u, legLen: 134 * u, armLen: 122 * u, armW: 9.8 * u, scale: 1.02 };
    case 'cape_aristocrat':
      return { shW: 40 * u, hipW: 30 * u, torsoLen: 126 * u, legLen: 126 * u, armLen: 118 * u, armW: 11.2 * u, scale: 1.02 };
    case 'hoodie_modern':
      return { shW: 43 * u, hipW: 33 * u, torsoLen: 124 * u, legLen: 126 * u, armLen: 116 * u, armW: 12.6 * u, scale: 1.0 };
    case 'workwear_overall':
      return { shW: 41 * u, hipW: 31 * u, torsoLen: 122 * u, legLen: 124 * u, armLen: 116 * u, armW: 12.0 * u, scale: 1.0 };
    case 'hunched_elder':
      return { shW: 39 * u, hipW: 31 * u, torsoLen: 114 * u, legLen: 114 * u, armLen: 112 * u, armW: 10.2 * u, scale: 0.96 };
    case 'compact_kid':
      return { shW: 32 * u, hipW: 25 * u, torsoLen: 92 * u, legLen: 94 * u, armLen: 88 * u, armW: 9.4 * u, scale: 0.84 };
    case 'athletic':
    default:
      return { shW: 38 * u, hipW: 28 * u, torsoLen: 122 * u, legLen: 126 * u, armLen: 116 * u, armW: 11.0 * u, scale: 1.0 };
  }
}

export function buildStudioTorsoPts(
  shape: StudioBodyShape,
  cx: number,
  topY: number,
  botY: number,
  shW: number,
  hipW: number,
  facingX: number,
  seed: number
): P2[] {
  const cy = (topY + botY) * 0.5;
  const b = (botY - topY) * 0.52;
  const sideSlim = lerp(1.0, 0.78, Math.abs(facingX));

  if (shape === 'stout_barrel') {
    return blobPts(cx, cy, { a: shW * 1.14 * sideSlim, b: b * 1.04, nTop: 2.1, nBot: 3.1, egg: 0.12, asym: 0, rot: 0, noise: 0.005, seed }, 56);
  }
  if (shape === 'broad_v_chest') {
    return blobPts(cx, cy, { a: shW * 1.02 * sideSlim, b, nTop: 2.5, nBot: 3.5, egg: -0.09, asym: 0, rot: 0, noise: 0.005, seed }, 56);
  }
  if (shape === 'tall_gaunt') {
    return blobPts(cx, cy, { a: ((shW + hipW) * 0.52) * sideSlim, b: b * 1.03, nTop: 2.2, nBot: 3.2, egg: 0.02, asym: 0, rot: 0, noise: 0.005, seed }, 56);
  }
  if (shape === 'hunched_elder') {
    const leanX = facingX * 10;
    return blobPts(cx + leanX * 0.35, cy + 4, { a: shW * 0.96 * sideSlim, b: b * 0.98, nTop: 1.9, nBot: 3.0, egg: 0.14, asym: facingX * 0.08, rot: rad(facingX * 5), noise: 0.006, seed }, 56);
  }
  if (shape === 'beskap_jawa') {
    // Classic Javanese Beskap with crisp diagonal front hem cutout!
    const wTop = shW * 0.98 * sideSlim;
    const wBot = hipW * 1.15 * sideSlim;
    const cutDir = facingX >= 0 ? 1 : -1;
    return [
      [cx - wTop, topY + 6],
      [cx, topY],
      [cx + wTop, topY + 6],
      [cx + wBot, botY - (cutDir > 0 ? 14 : 0)],
      [cx, botY + 4],
      [cx - wBot, botY - (cutDir < 0 ? 14 : 0)],
    ];
  }
  if (shape === 'kebaya_sarung' || shape === 'baju_kurung' || shape === 'aline_gown') {
    const wTop = shW * 0.95 * sideSlim;
    const wMid = shW * (shape === 'baju_kurung' ? 0.96 : 0.78) * sideSlim;
    const wBot = hipW * (shape === 'aline_gown' ? 1.24 : 1.12) * sideSlim;
    const midY = lerp(topY, botY, 0.48);
    return [
      [cx - wTop, topY + 6],
      [cx, topY],
      [cx + wTop, topY + 6],
      [cx + wMid, midY],
      [cx + wBot, botY],
      [cx, botY + 8],
      [cx - wBot, botY],
      [cx - wMid, midY],
    ];
  }
  return blobPts(
    cx,
    cy,
    {
      a: ((shW + hipW) * 0.58) * sideSlim,
      b,
      nTop: shape === 'hoodie_modern' ? 2.5 : 2.3,
      nBot: 3.4,
      egg: shape === 'slim_tailored' ? 0.04 : 0.08,
      asym: 0,
      rot: 0,
      noise: 0.005,
      seed,
    },
    56
  );
}

/** Draw all 6 360°-continuous footwear types with natural heel-strike & toe-off ankle tilt! */
export function drawFootwear360(opts: {
  p: Pen2D;
  ankle: P2;
  u: number;
  hipsYawDeg: number;
  footwearKind: StudioFootwearKind;
  bootCol: string;
  skinCol: string;
  outlineW: number;
  anklePitchDeg?: number;
}): void {
  const { p, ankle, u, hipsYawDeg, footwearKind, bootCol, skinCol, outlineW, anklePitchDeg = 0 } = opts;
  const yawRad = rad(hipsYawDeg);
  const sideDir = -Math.sin(yawRad);
  const frontCos = Math.cos(yawRad);
  const absSide = Math.abs(sideDir);
  const bx = ankle[0];
  const by = ankle[1] + 4 * u;

  // Apply natural foot pitch rotation in side/3-4 stride views (heel strike & rear push-off!)
  const tiltRad = rad(clamp(anklePitchDeg, -38, 38) * sideDir);
  const g = p.g;
  g.save();
  if (Math.abs(tiltRad) > 0.01) {
    g.translate(bx, by);
    g.rotate(tiltRad);
    g.translate(-bx, -by);
  }

  const baseHalf = 12.5 * u;
  const toeExt = sideDir * 15 * u;
  const leftX = bx - baseHalf + Math.min(0, toeExt);
  const rightX = bx + baseHalf + Math.max(0, toeExt);
  const soleY = by + 7.4 * u;
  const ankleTopY = by - 5.5 * u;
  const ankleLeft = bx - 10.5 * u;
  const ankleRight = bx + 10.5 * u;

  const toeIsRight = sideDir >= 0;
  const vampLeftY = absSide < 0.25 ? ankleTopY + 1.5 * u : toeIsRight ? ankleTopY : by + 1.5 * u;
  const vampRightY = absSide < 0.25 ? ankleTopY + 1.5 * u : toeIsRight ? by + 1.5 * u : ankleTopY;

  const bPts: P2[] = [
    [ankleLeft, ankleTopY],
    [ankleRight, ankleTopY],
    ...curve([ankleRight, ankleTopY], [rightX, vampRightY], [rightX, soleY], 6).slice(1),
    [leftX, soleY],
    ...curve([leftX, soleY], [leftX, vampLeftY], [ankleLeft, ankleTopY], 6).slice(1, -1),
  ];

  if (footwearKind === 'barefoot') {
    p.poly(bPts, skinCol, outlineW * 0.9);
    if (p.pass !== 'depth' && absSide < 0.45) {
      p.stroke([[bx - 3 * u, soleY - 4 * u], [bx - 3 * u, soleY]], 1.4 * u);
      p.stroke([[bx + 3 * u, soleY - 4 * u], [bx + 3 * u, soleY]], 1.4 * u);
    }
    g.restore();
    return;
  }

  if (footwearKind === 'sandals_strap') {
    p.poly(bPts, skinCol, outlineW * 0.85);
    p.band([[leftX + 1 * u, soleY - 1.5 * u], [rightX - 1 * u, soleY - 1.5 * u]], bootCol, 4.4 * u, 1.4 * u, 'round');
    p.band([[ankleLeft + 1 * u, ankleTopY + 2 * u], [bx + toeExt * 0.45, soleY - 3 * u]], bootCol, 3.6 * u, 1.2 * u, 'round');
    p.band([[ankleRight - 1 * u, ankleTopY + 2 * u], [bx + toeExt * 0.45, soleY - 3 * u]], bootCol, 3.6 * u, 1.2 * u, 'round');
    g.restore();
    return;
  }

  if (footwearKind === 'sandal_jepit') {
    // Classic Indonesian rubber flip-flops (white/light foam sole + crisp V-strap over bare foot!)
    p.poly(bPts, skinCol, outlineW * 0.85);
    // Flat white-trimmed rubber sole extending slightly beyond heel & toes
    p.band([[leftX - 1.5 * u, soleY - 1.2 * u], [rightX + 1.5 * u, soleY - 1.2 * u]], '#f4f2ec', 5.2 * u, 1.5 * u, 'round');
    p.band([[leftX - 0.5 * u, soleY + 0.6 * u], [rightX + 0.5 * u, soleY + 0.6 * u]], bootCol, 2.2 * u, 0, 'round');
    // Signature Y / V rubber jepit strap peaking at mid-arch!
    const peakX = bx + toeExt * 0.25;
    const peakY = ankleTopY + 3.5 * u;
    p.band([[leftX + 2 * u, soleY - 2.4 * u], [peakX, peakY]], bootCol, 3.8 * u, 1.2 * u, 'round');
    p.band([[rightX - 2 * u, soleY - 2.4 * u], [peakX, peakY]], bootCol, 3.8 * u, 1.2 * u, 'round');
    g.restore();
    return;
  }

  if (footwearKind === 'clogs_kayu') {
    const clogTipRaise = sideDir * 4.5 * u;
    const tipSideX = toeIsRight ? rightX + 3 * u : leftX - 3 * u;
    const cPts: P2[] = [
      [ankleLeft, ankleTopY],
      [ankleRight, ankleTopY],
      [toeIsRight ? tipSideX : rightX, toeIsRight ? by - Math.abs(clogTipRaise) : vampRightY],
      [rightX, soleY],
      [leftX, soleY],
      [toeIsRight ? leftX : tipSideX, toeIsRight ? vampLeftY : by - Math.abs(clogTipRaise)],
    ];
    p.poly(cPts, '#c9934b', outlineW);
    if (p.pass !== 'depth') {
      p.band([[leftX + 1.5 * u, soleY - 1.5 * u], [rightX - 1.5 * u, soleY - 1.5 * u]], '#8c5d28', 3.4 * u, 0);
    }
    g.restore();
    return;
  }

  if (footwearKind === 'boots_tall' || footwearKind === 'boots_ankle') {
    const shaftH = footwearKind === 'boots_tall' ? 38 * u : 16 * u;
    const sTopY = ankleTopY - shaftH;
    p.poly(
      [
        [ankleLeft - 1.5 * u, sTopY],
        [ankleRight + 1.5 * u, sTopY],
        [ankleRight + 1 * u, ankleTopY + 2 * u],
        [ankleLeft - 1 * u, ankleTopY + 2 * u],
      ],
      bootCol,
      outlineW * 0.92
    );
    p.poly(bPts, bootCol, outlineW);
    if (p.pass !== 'depth') {
      p.band([[ankleLeft - 2.5 * u, sTopY + 2 * u], [ankleRight + 2.5 * u, sTopY + 2 * u]], shade(bootCol, 0.72), 4.2 * u, 1.4 * u, 'round');
      p.band([[leftX + 1.5 * u, soleY - 1.4 * u], [rightX - 1.5 * u, soleY - 1.4 * u]], shade(bootCol, 0.55), 3.6 * u, 0);
    }
    g.restore();
    return;
  }

  // Default: pantofel shoes
  p.poly(bPts, bootCol, outlineW);
  if (p.pass !== 'depth') {
    p.band([[leftX + 1.5 * u, soleY - 1.4 * u], [rightX - 1.5 * u, soleY - 1.4 * u]], shade(bootCol, 0.58), 3.2 * u, 0);
  }
  if (frontCos < -0.32 && p.pass !== 'depth') {
    p.arc(bx, by + 2.5 * u, 9.5 * u, 4.5 * u, 195, 345, 2.0 * u, shade(bootCol, 0.52));
  }
  g.restore();
}

/** Draws Studio leg with optional trouser pattern (pinstripe / plaid / lurik) + continuous 360° footwear. */
export function drawStudioLeg(
  p: Pen2D,
  leg: LimbSample25D,
  u: number,
  studio: StudioCostumeState,
  isMannequin: boolean,
  hipsYawDeg: number,
  limbThickness: number
): void {
  const pantCol = isMannequin ? '#e6dac8' : studio.bottomColor;
  const th = limbThickness;

  if (!isMannequin && studio.bottomKind === 'shorts') {
    // Upper short pant leg + exposed skin lower shin!
    const kneeSkinCol = studio.skinColor;
    p.shapedLimbChain(leg.p0, leg.p1, leg.p2, 14.4 * th * u, 12.8 * th * u, 9.8 * th * u, pantCol, u, kneeSkinCol);
    // Crisp shorts hem cuff at knee
    const hemA: P2 = [lerp(leg.p0[0], leg.p1[0], 0.85), lerp(leg.p0[1], leg.p1[1], 0.85)];
    p.band([hemA, leg.p1], shade(pantCol, 0.84), 13.5 * th * u, 1.8 * u, 'round');
  } else {
    p.shapedLimbChain(leg.p0, leg.p1, leg.p2, 13.8 * th * u, 11.8 * th * u, 10.2 * th * u, pantCol, u);
  }

  if (isMannequin) {
    p.ell(leg.p0[0], leg.p0[1], 8.5 * u, 8.5 * u, '#c98261', 2.2 * u);
    p.ell(leg.p1[0], leg.p1[1], 7.5 * u, 7.5 * u, '#c98261', 2.2 * u);
  }

  drawFootwear360({
    p,
    ankle: leg.p2,
    u,
    hipsYawDeg,
    footwearKind: isMannequin ? 'pantofel' : studio.footwearKind,
    bootCol: isMannequin ? '#d9cbb7' : studio.footwearColor,
    skinCol: studio.skinColor,
    outlineW: 2.8 * u,
    anklePitchDeg: leg.anklePitchDeg ?? 0,
  });
}

/** Draws all 5 sleeve types (clothed, rolled_cuff, short_sleeve, puffed_regency, bare) + gloved/bare 6-gesture hands! */
export function drawStudioArm(
  p: Pen2D,
  arm: LimbSample25D,
  side: 'left' | 'right',
  armW: number,
  u: number,
  studio: StudioCostumeState,
  isMannequin: boolean,
  bodyFrontCos: number,
  limbThickness: number,
  gesture: HandGestureId
): void {
  const wSh = armW * 1.06 * limbThickness;
  const wEl = armW * 0.94 * limbThickness;
  const wWr = armW * 0.82 * limbThickness;

  if (isMannequin) {
    p.shapedLimbChain(arm.p0, arm.p1, arm.p2, wSh, wEl, wWr, '#e6dac8', u);
    p.ell(arm.p0[0], arm.p0[1], 8.5 * u, 8.5 * u, '#c98261', 2.2 * u);
    p.ell(arm.p1[0], arm.p1[1], 7.5 * u, 7.5 * u, '#c98261', 2.2 * u);
    drawHand2D({ p, elbow: arm.p1, wrist: arm.p2, side, gesture: 'relaxed', u, fillCol: '#e6dac8', outlineW: 2.5 * u, frontCos: bodyFrontCos });
    return;
  }

  const handCol = studio.gloves ? studio.gloveColor : studio.skinColor;
  const sk = studio.sleeveKind;

  if (sk === 'bare') {
    p.shapedLimbChain(arm.p0, arm.p1, arm.p2, wSh, wEl, wWr, studio.skinColor, u);
  } else if (sk === 'short_sleeve') {
    p.shapedLimbSeg(arm.p1, arm.p2, wEl * 0.94, wWr, studio.skinColor, u);
    p.shapedLimbSeg(arm.p0, arm.p1, wSh * 1.14, wEl * 1.06, studio.topColor, u);
  } else if (sk === 'rolled_cuff') {
    const midArm: P2 = [lerp(arm.p1[0], arm.p2[0], 0.36), lerp(arm.p1[1], arm.p2[1], 0.36)];
    p.shapedLimbSeg(midArm, arm.p2, wEl * 0.92, wWr, studio.skinColor, u);
    p.shapedLimbChain(arm.p0, arm.p1, midArm, wSh * 1.06, wEl * 1.02, wEl * 1.05, studio.topColor, u);
    const cuffPre: P2 = [lerp(arm.p1[0], arm.p2[0], 0.24), lerp(arm.p1[1], arm.p2[1], 0.24)];
    p.band([cuffPre, midArm], shade(studio.topColor, 0.86), wEl * 1.18, 2.0 * u, 'round');
  } else if (sk === 'puffed_regency') {
    p.shapedLimbSeg(arm.p1, arm.p2, wEl * 0.96, wWr, studio.topColor, u);
    p.shapedLimbSeg(arm.p0, arm.p1, wSh * 1.52, wEl * 1.18, studio.topColor, u);
    const cuffA: P2 = [lerp(arm.p1[0], arm.p2[0], 0.80), lerp(arm.p1[1], arm.p2[1], 0.80)];
    p.band([cuffA, arm.p2], '#faf5eb', wWr + 2.0 * u, 1.8 * u, 'round');
  } else {
    p.shapedLimbChain(arm.p0, arm.p1, arm.p2, wSh, wEl, wWr, studio.topColor, u);
    const cuffA: P2 = [lerp(arm.p1[0], arm.p2[0], 0.80), lerp(arm.p1[1], arm.p2[1], 0.80)];
    p.band([cuffA, arm.p2], shade(studio.topColor, 0.82), wWr + 1.8 * u, 2.0 * u, 'round');
  }

  drawHand2D({
    p,
    elbow: arm.p1,
    wrist: arm.p2,
    side,
    gesture,
    u,
    fillCol: handCol,
    outlineW: 2.6 * u,
    frontCos: bodyFrontCos,
    wristPitchDeg: arm.wristPitchDeg ?? 0,
  });
}

function sampleLimbPoint(leg: LimbSample25D, t: number): P2 {
  const c = clamp(t, 0, 1);
  if (c <= 0.5) {
    const k = c * 2;
    return [lerp(leg.p0[0], leg.p1[0], k), lerp(leg.p0[1], leg.p1[1], k)];
  }
  const k = (c - 0.5) * 2;
  return [lerp(leg.p1[0], leg.p2[0], k), lerp(leg.p1[1], leg.p2[1], k)];
}

/**
 * TRUE MULTI-BONE CLOTH SKIRT & SARUNG RIG (`waist -> mid-knee bone -> pleated hem bone`)!
 * Dynamically expands around knees & ankles during walk/run/crouch/kick so legs NEVER collide through fabric,
 * adds flowing secondary spring lag, vertical cloth fold ribs, under-hem shadow cavity, and sarung wiru seam!
 */
export function drawStudioBottomGarment(opts: {
  p: Pen2D;
  kin: CharacterKinematics25D;
  m: StudioBodyMetrics;
  studio: StudioCostumeState;
  light: number;
  ow: number;
  bodyYawRad: number;
  facingX: number;
}): void {
  const { p, kin, m, studio, light, ow, bodyYawRad, facingX } = opts;
  const bk: StudioBottomKind = studio.bottomKind;
  if (bk === 'trousers' || bk === 'shorts') return;

  const u = kin.u;
  const cx = kin.cx;
  const absF = Math.abs(facingX);

  const lenFrac =
    bk === 'sarung_setengah'
      ? 0.46
      : bk === 'rok_aline'
        ? 0.66
        : bk === 'rok_span'
          ? 0.74
          : 0.87; // sarung_panjang reaches gracefully just above ankles/shoes

  const topY = kin.hipY - 8 * u;
  const restDrop = Math.max(40 * u, (kin.soleY - kin.hipY) * lenFrac);
  const baseHemY = kin.hipY + restDrop;

  // Sample BOTH leg chains at mid-cloth (knee zone) and hem-cloth to build dynamic cloth-bone envelope!
  const midFrac = Math.min(0.52, lenFrac * 0.56);
  const legMidL = sampleLimbPoint(kin.leftLeg, midFrac);
  const legMidR = sampleLimbPoint(kin.rightLeg, midFrac);
  const legHemL = sampleLimbPoint(kin.leftLeg, lenFrac);
  const legHemR = sampleLimbPoint(kin.rightLeg, lenFrac);

  const legPad = 12.5 * u * kin.limbThickness;
  const sideSlim = lerp(1.0, 0.84, absF);
  const waistW = m.hipW * 1.24 * sideSlim * kin.squashX;

  const restMidW = m.hipW * (bk === 'rok_aline' ? 1.48 : bk === 'rok_span' ? 1.20 : 1.32) * sideSlim;
  const restHemW = m.hipW * (bk === 'rok_aline' ? 1.72 : bk === 'rok_span' ? 1.15 : 1.38) * sideSlim;

  // Cloth sway inertia driven by secondary spring + stride center shift
  const strideCenterShift = ((legHemL[0] + legHemR[0]) * 0.5 - cx) * 0.34;
  const springSway = clamp(kin.springLagPx * 0.78, -24 * u, 24 * u);
  const swayMid = strideCenterShift * 0.48 + springSway * 0.36;
  const swayHem = strideCenterShift + springSway * 0.82;

  // Mid-cloth bone bounds (expands smoothly around raised/forward knees so thighs NEVER poke through!)
  const maxMidSpan = m.hipW * (bk === 'rok_aline' ? 2.45 : bk === 'sarung_setengah' ? 2.25 : 2.15);
  const rawMidMinX = Math.min(cx - restMidW + swayMid, legMidL[0] - legPad, legMidR[0] - legPad, kin.leftLeg.p1[0] - legPad * 0.88, kin.rightLeg.p1[0] - legPad * 0.88);
  const rawMidMaxX = Math.max(cx + restMidW + swayMid, legMidL[0] + legPad, legMidR[0] + legPad, kin.leftLeg.p1[0] + legPad * 0.88, kin.rightLeg.p1[0] + legPad * 0.88);
  const midMinX = Math.max(cx - maxMidSpan, rawMidMinX);
  const midMaxX = Math.min(cx + maxMidSpan, rawMidMaxX);
  const midY = lerp(topY, baseHemY, 0.52);

  // Hem-cloth bone bounds (expands dynamically with stride + realistic woven fabric tension limit so sarung never tents!)
  const flareBonus = bk === 'rok_aline' ? 11 * u : bk === 'sarung_setengah' ? 5 * u : 2.5 * u;
  const maxHemSpan = m.hipW * (bk === 'rok_aline' ? 2.75 : bk === 'rok_span' ? 2.10 : 2.35);
  const rawHemMinX = Math.min(cx - restHemW + swayHem, legHemL[0] - legPad - flareBonus, legHemR[0] - legPad - flareBonus);
  const rawHemMaxX = Math.max(cx + restHemW + swayHem, legHemL[0] + legPad + flareBonus, legHemR[0] + legPad + flareBonus);
  const hemMinX = Math.max(cx - maxHemSpan, rawHemMinX);
  const hemMaxX = Math.min(cx + maxHemSpan, rawHemMaxX);

  // Dynamic cloth hem lift when a knee/foot kicks or lifts (plus higher hem lift on wide sprint so ankles/shoes peek out!)
  const strideSpread = Math.abs(legHemL[0] - legHemR[0]);
  const sprintLift = bk === 'sarung_panjang' ? clamp((strideSpread - 48 * u) * 0.24, 0, 22 * u) : 0;
  const leftEdgeLegY = legHemL[0] <= legHemR[0] ? legHemL[1] : legHemR[1];
  const rightEdgeLegY = legHemL[0] <= legHemR[0] ? legHemR[1] : legHemL[1];
  const hemLiftL = clamp((baseHemY - leftEdgeLegY) * 0.36, -6 * u, 26 * u) + sprintLift;
  const hemLiftR = clamp((baseHemY - rightEdgeLegY) * 0.36, -6 * u, 26 * u) + sprintLift;
  const hemYL = Math.min(kin.soleY - 14 * u, baseHemY - hemLiftL);
  const hemYR = Math.min(kin.soleY - 14 * u, baseHemY - hemLiftR);

  // Build smooth curved left & right cloth silhouettes
  const wL: P2 = [cx - waistW, topY];
  const wR: P2 = [cx + waistW, topY];
  const leftEdge = curve(wL, [midMinX, midY], [hemMinX, hemYL], 9);
  const rightEdge = curve([hemMaxX, hemYR], [midMaxX, midY], wR, 9);

  // Build smooth organic draped bottom hem (gentle studio curve at rest, subtle cloth ripples only during wide strides!)
  const hemPts: P2[] = [];
  const pleatCount = bk === 'rok_aline' ? 3 : 2;
  const hemSteps = 14;
  const strideRip = clamp((strideSpread - 28 * u) / (70 * u), 0, 1);
  const pleatAmp = (bk === 'rok_aline' ? lerp(0.9, 2.8, strideRip) : bk === 'rok_span' ? 0.6 : lerp(0.8, 2.2, strideRip)) * u;

  for (let i = 1; i < hemSteps; i++) {
    const t = i / hemSteps;
    const hx = lerp(hemMinX, hemMaxX, t);
    const archY = Math.sin(t * Math.PI) * (bk === 'rok_aline' ? 6.5 : 4.2) * u;
    const waveY = Math.sin(t * Math.PI * pleatCount * 2) * pleatAmp;
    const hy = lerp(hemYL, hemYR, t) + archY + waveY;
    hemPts.push([hx, hy]);
  }

  const clothPts: P2[] = [...leftEdge, ...hemPts, ...rightEdge];
  const clothCx = (hemMinX + hemMaxX) * 0.5;
  const clothHalfW = Math.max(waistW, (hemMaxX - hemMinX) * 0.5);
  const avgHemY = (hemYL + hemYR) * 0.5;

  // 1. Subtle dark interior under-hem shadow cavity (creates authentic 3D hollow skirt/sarung depth around ankles!)
  if (p.pass === 'cel' && bk !== 'rok_span') {
    const innerPts: P2[] = [
      [hemMinX + 4 * u, hemYL - 2 * u],
      ...hemPts,
      [hemMaxX - 4 * u, hemYR - 2 * u],
      [clothCx, avgHemY - 8 * u],
    ];
    p.poly(innerPts, shade(studio.bottomColor, 0.42), 0);
  }

  // 2. Main directional shaded cloth fill
  const bCol = studio.bottomColor;
  p.gradFill(clothPts, shade(bCol, 1.03), shade(bCol, 0.68), light);

  // 3. Cylindrical fabric pattern + dynamic cloth-bone fold shading + sarung wiru seam inside clipped cloth!
  drawBottomPatternCylindrical(
    p,
    clothPts,
    studio.bottomPattern,
    clothCx,
    topY,
    avgHemY + 8 * u,
    clothHalfW * 0.94,
    u,
    bodyYawRad,
    studio.hatAccent || '#f2c85b',
    studio
  );

  p.clip(clothPts, () => {
    if (p.pass === 'cel') {
      const g = p.g;
      // Dynamic cloth-bone vertical pleat fold shadows fanning from waist -> hem valleys!
      const folds = bk === 'rok_aline' ? [-0.56, -0.18, 0.22, 0.58] : [-0.45, 0.04, 0.48];
      for (const f of folds) {
        const tx = cx + f * waistW * 0.85;
        const bx = lerp(hemMinX, hemMaxX, (f + 1) * 0.5);
        const wBot = (bk === 'rok_aline' ? 9.5 : 7.0) * u;
        g.save();
        g.fillStyle = 'rgba(28, 16, 40, 0.14)';
        g.beginPath();
        g.moveTo(tx - 1.5 * u, topY + 6 * u);
        g.lineTo(tx + 2.0 * u, topY + 6 * u);
        g.lineTo(bx + wBot, avgHemY + 12 * u);
        g.lineTo(bx - wBot * 0.45, avgHemY + 12 * u);
        g.closePath();
        g.fill();
        g.restore();
      }

      // Soft highlight ridge along the forward-facing knee bulge!
      const leadLeg = kin.leftLeg.z >= kin.rightLeg.z ? kin.leftLeg : kin.rightLeg;
      const kneeX = clamp(leadLeg.p1[0], hemMinX + 10 * u, hemMaxX - 10 * u);
      g.save();
      g.fillStyle = 'rgba(255, 250, 236, 0.12)';
      g.beginPath();
      g.ellipse(kneeX, midY + 4 * u, 14 * u, (avgHemY - topY) * 0.34, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Tailored waistband fold (lipatan sarung or rok waistband)
      p.poly(
        [
          [cx - waistW * 1.15, topY - 2 * u],
          [cx + waistW * 1.15, topY - 2 * u],
          [cx + waistW * 1.15, topY + 10 * u],
          [cx - waistW * 1.15, topY + 10 * u],
        ],
        shade(bCol, 0.82),
        1.8 * u
      );
    }

    // Classic cylindrical sarung overlapping pleat seam (wiru) or rok span front slit!
    if ((bk === 'sarung_panjang' || bk === 'sarung_setengah' || bk === 'rok_span') && p.pass !== 'depth') {
      const a = rad(14) - bodyYawRad;
      if (Math.cos(a) > 0.05) {
        const sxTop = cx + waistW * 0.9 * Math.sin(a);
        const sxBot = clothCx + clothHalfW * 0.78 * Math.sin(a);
        const startY = bk === 'rok_span' ? lerp(topY, avgHemY, 0.56) : topY + 9 * u;
        p.stroke(curve([sxTop, startY], [lerp(sxTop, sxBot, 0.5) + swayMid * 0.25, midY], [sxBot, avgHemY + 10 * u], 6), 2.3 * u);
      }
    }
  });

  // 4. Variable-width cel ink outline around the flowing cloth silhouette
  p.brushInkRing(clothPts, ow * 0.92, light, studio.seed + 29, 0.045);
}

function drawBottomPatternCylindrical(
  p: Pen2D,
  clipPts: P2[],
  pat: StudioBottomPattern,
  cx: number,
  topY: number,
  botY: number,
  cylR: number,
  u: number,
  bodyYawRad: number,
  accent: string,
  studio?: StudioCostumeState
): void {
  const echoDasterBunga = pat === 'none' && studio?.torsoPattern === 'daster_bunga';
  if ((pat === 'none' && !echoDasterBunga) || p.pass === 'depth' || p.pass === 'lineart') return;

  const cyl = (phiDeg: number) => {
    const a = rad(phiDeg) - bodyYawRad;
    const c = Math.cos(a);
    return { x: cx + cylR * Math.sin(a), cos: Math.max(0.08, c), vis: c > -0.05 };
  };

  p.clip(clipPts, () => {
    if (echoDasterBunga && studio) {
      // Seamless continuation of Ibu Warung / Ibu Gamis 5-petal cartoon daisies down the flowing skirt!
      const petalCol = studio.secondaryColor || '#fff6e4';
      const centerCol = studio.topColor === '#D67B28' ? '#8c4c18' : '#f2c84b';
      let row = 0;
      for (let sy = topY + 18 * u; sy < botY + 8 * u; sy += 26 * u) {
        const phiOffset = (row % 2) * 18;
        for (let ph = -140 + phiOffset; ph <= 140; ph += 36) {
          const cp = cyl(ph);
          if (!cp.vis) continue;
          const r = 4.2 * u;
          for (let k = 0; k < 5; k++) {
            const ang = (k * Math.PI * 2) / 5 - Math.PI / 2;
            p.ell(cp.x + Math.cos(ang) * r * 1.05 * cp.cos, sy + Math.sin(ang) * r * 1.05, r * 0.72 * cp.cos, r * 0.72, petalCol, 0);
          }
          p.ell(cp.x, sy, r * 0.52 * cp.cos, r * 0.52, centerCol, 0);
        }
        row++;
      }
      return;
    }

    if (pat === 'sarung_kotak_rt') {
      // Authentic Indonesian Plaid Sarung (Mbah Karto maroon/cream & Pak Haji emerald/white checks + center tumpal panel!)
      const checkCol = studio?.bottomColor === '#1E644C' ? '#eef6f0' : '#f2dfba';
      const darkBandCol = studio ? shade(studio.bottomColor, 0.76) : 'rgba(20,14,24,0.28)';
      const tumpalCol = studio ? shade(studio.bottomColor, 0.84) : darkBandCol;

      // Subtle shaded tartan horizontal bands
      for (let sy = topY + 12 * u; sy < botY + 10 * u; sy += 26 * u) {
        p.band([[cx - cylR * 1.35, sy], [cx + cylR * 1.35, sy]], darkBandCol, 7.5 * u, 0);
      }
      // Crisp double-line horizontal cream/white threads
      for (let sy = topY + 18 * u; sy < botY + 10 * u; sy += 26 * u) {
        p.stroke([[cx - cylR * 1.35, sy], [cx + cylR * 1.35, sy]], 2.1 * u, checkCol);
        p.stroke([[cx - cylR * 1.35, sy + 5.2 * u], [cx + cylR * 1.35, sy + 5.2 * u]], 1.3 * u, 'rgba(255,250,235,0.62)');
      }
      // Crisp vertical cylindrical check lines
      for (let ph = -156; ph <= 156; ph += 22) {
        const cp = cyl(ph);
        if (!cp.vis) continue;
        p.stroke([[cp.x, topY], [cp.x, botY + 12 * u]], 2.1 * cp.cos * u, checkCol);
        const cp2 = cyl(ph + 5);
        if (cp2.vis) p.stroke([[cp2.x, topY], [cp2.x, botY + 12 * u]], 1.2 * cp2.cos * u, 'rgba(255,250,235,0.52)');
      }
      // Signature solid center vertical panel (tumpal) right down front center!
      const cf = cyl(0);
      if (cf.vis) {
        const tw = 11 * cf.cos * u;
        p.poly(
          [
            [cf.x - tw, topY + 2 * u],
            [cf.x + tw, topY + 2 * u],
            [cf.x + tw * 1.08, botY + 12 * u],
            [cf.x - tw * 1.08, botY + 12 * u],
          ],
          tumpalCol,
          1.8 * u
        );
      }
      return;
    }
    if (pat === 'saput_poleng') {
      const cellH = 14 * u;
      let rIdx = 0;
      for (let py = topY; py < botY + cellH; py += cellH) {
        let cIdx = 0;
        for (let ph = -162; ph < 162; ph += 20) {
          const a0 = rad(ph) - bodyYawRad;
          const a1 = rad(ph + 20) - bodyYawRad;
          if (Math.cos((a0 + a1) * 0.5) > 0 && (rIdx + cIdx) % 2 === 0) {
            const x0 = cx + cylR * Math.sin(clamp(a0, -Math.PI / 2, Math.PI / 2));
            const x1 = cx + cylR * Math.sin(clamp(a1, -Math.PI / 2, Math.PI / 2));
            p.poly([[x0, py], [x1, py], [x1, py + cellH], [x0, py + cellH]], '#1f1d24', 0);
          }
          cIdx++;
        }
        rIdx++;
      }
      return;
    }

    if (pat === 'tenun_ikat' || pat === 'songket_emas') {
      const col = pat === 'songket_emas' ? '#f2c84b' : '#f2d28b';
      for (let sy = topY + 14 * u; sy < botY - 4 * u; sy += 22 * u) {
        p.stroke([[cx - cylR * 1.2, sy], [cx + cylR * 1.2, sy]], 2.4 * u, col);
        for (let ph = -140; ph <= 140; ph += 30) {
          const cp = cyl(ph);
          if (!cp.vis) continue;
          const dw = 5.5 * cp.cos * u;
          p.poly([[cp.x, sy - 6 * u], [cp.x + dw, sy], [cp.x, sy + 6 * u], [cp.x - dw, sy]], col, 1.2 * u);
        }
      }
      return;
    }

    if (pat === 'batik_parang') {
      const bandCol = '#f2dcb0';
      for (let sy = topY - 40 * u; sy < botY + 40 * u; sy += 24 * u) {
        p.stroke([[cx - cylR * 1.3, sy], [cx + cylR * 1.3, sy + 56 * u]], 4.2 * u, bandCol);
        p.stroke([[cx - cylR * 1.3, sy + 9 * u], [cx + cylR * 1.3, sy + 65 * u]], 1.8 * u, accent);
      }
      return;
    }

    if (pat === 'batik_kawung') {
      for (let sy = topY + 14 * u; sy < botY; sy += 24 * u) {
        for (let ph = -140; ph <= 140; ph += 32) {
          const cp = cyl(ph);
          if (!cp.vis) continue;
          p.ell(cp.x - 4 * cp.cos * u, sy, 3.6 * cp.cos * u, 3.6 * u, '#f2d28b', 0);
          p.ell(cp.x + 4 * cp.cos * u, sy, 3.6 * cp.cos * u, 3.6 * u, '#f2d28b', 0);
          p.ell(cp.x, sy - 4 * u, 3.2 * cp.cos * u, 3.6 * u, '#f2d28b', 0);
          p.ell(cp.x, sy + 4 * u, 3.2 * cp.cos * u, 3.6 * u, '#f2d28b', 0);
        }
      }
      return;
    }

    if (pat === 'lurik_vertikal' || pat === 'pinstripe' || pat === 'plaid_tartan') {
      const col = pat === 'pinstripe' ? 'rgba(255,255,255,0.28)' : accent;
      for (let ph = -156; ph <= 156; ph += 22) {
        const cp = cyl(ph);
        if (cp.vis) p.stroke([[cp.x, topY], [cp.x, botY + 10 * u]], (pat === 'pinstripe' ? 1.5 : 2.8) * cp.cos * u, col);
      }
      if (pat === 'plaid_tartan') {
        for (let sy = topY + 16 * u; sy < botY; sy += 24 * u) {
          p.stroke([[cx - cylR * 1.3, sy], [cx + cylR * 1.3, sy]], 2.2 * u, col);
        }
      }
    }
  });
}

function drawTorsoPatternCylindrical(
  p: Pen2D,
  pat: StudioTorsoPattern,
  cx: number,
  topY: number,
  botY: number,
  cylR: number,
  u: number,
  studio: StudioCostumeState,
  cyl: (phiDeg: number, r?: number) => { x: number; cos: number; vis: boolean }
): void {
  if (pat === 'none' || p.pass === 'depth' || p.pass === 'lineart') return;

  const acc = studio.secondaryColor || '#f2c84b';
  const darkInk = shade(studio.topColor, 0.72);

  switch (pat) {
    case 'lurik_stripes':
    case 'pinstripe_suit': {
      const col = pat === 'pinstripe_suit' ? 'rgba(255,255,255,0.34)' : darkInk;
      const lw = pat === 'pinstripe_suit' ? 1.6 * u : 3.2 * u;
      for (let ph = -156; ph <= 156; ph += 20) {
        const cp = cyl(ph, cylR);
        if (cp.vis) p.stroke([[cp.x, topY], [cp.x, botY]], lw * (0.4 + 0.6 * cp.cos), col);
      }
      if (pat === 'lurik_stripes') {
        const cf = cyl(0, cylR);
        if (cf.vis) {
          p.stroke([[cf.x, topY + 4 * u], [cf.x, botY - 4 * u]], 2.1 * u);
          for (const fy of [0.30, 0.50]) {
            p.ell(cf.x + 6.5 * cf.cos * u, topY + (botY - topY) * fy, 3.0 * cf.cos * u, 3.0 * u, '#f4efe2', 1.5 * u);
          }
        }
      }
      break;
    }

    case 'sailor_stripes':
      for (let sy = topY + 14 * u; sy < botY; sy += 16 * u) {
        p.band([[cx - cylR * 1.25, sy], [cx + cylR * 1.25, sy]], acc, 5.2 * u, 0);
      }
      break;

    case 'plaid_flannel':
    case 'tweed_herringbone': {
      for (let ph = -160; ph <= 160; ph += 24) {
        const cp = cyl(ph, cylR);
        if (cp.vis) p.stroke([[cp.x, topY], [cp.x, botY]], 2.2 * (0.4 + 0.6 * cp.cos) * u, darkInk);
      }
      for (let sy = topY + 16 * u; sy < botY; sy += 20 * u) {
        p.stroke([[cx - cylR * 1.25, sy], [cx + cylR * 1.25, sy]], 2.0 * u, pat === 'tweed_herringbone' ? acc : darkInk);
      }
      break;
    }

    case 'batik_parang':
      for (let sy = topY - 40 * u; sy < botY + 40 * u; sy += 22 * u) {
        p.stroke([[cx - cylR * 1.25, sy], [cx + cylR * 1.25, sy + 52 * u]], 3.8 * u, '#f2dcb0');
      }
      break;

    case 'batik_kawung':
      for (let sy = topY + 14 * u; sy < botY; sy += 24 * u) {
        for (let ph = -135; ph <= 135; ph += 34) {
          const cp = cyl(ph, cylR);
          if (!cp.vis) continue;
          p.ell(cp.x - 4 * cp.cos * u, sy, 3.4 * cp.cos * u, 3.4 * u, '#f2d28b', 0);
          p.ell(cp.x + 4 * cp.cos * u, sy, 3.4 * cp.cos * u, 3.4 * u, '#f2d28b', 0);
          p.ell(cp.x, sy - 4 * u, 3.0 * cp.cos * u, 3.4 * u, '#f2d28b', 0);
          p.ell(cp.x, sy + 4 * u, 3.0 * cp.cos * u, 3.4 * u, '#f2d28b', 0);
        }
      }
      break;

    case 'batik_megamendung':
      for (let sy = topY + 24 * u; sy < botY - 8 * u; sy += 34 * u) {
        for (let ph = -120; ph <= 120; ph += 44) {
          const cp = cyl(ph, cylR);
          if (!cp.vis) continue;
          p.arc(cp.x, sy, 14 * cp.cos * u, 8 * u, 180, 360, 2.8 * u, acc);
          p.arc(cp.x + 8 * cp.cos * u, sy + 3 * u, 9 * cp.cos * u, 5 * u, 180, 360, 2.0 * u, '#f2dcb0');
        }
      }
      break;

    case 'tenun_ikat':
    case 'songket_gold': {
      const lineC = pat === 'songket_gold' ? '#f2c84b' : '#f2d28b';
      for (let sy = topY + 20 * u; sy < botY - 8 * u; sy += 24 * u) {
        p.stroke([[cx - cylR * 1.2, sy], [cx + cylR * 1.2, sy]], 2.4 * u, lineC);
        for (let ph = -135; ph <= 135; ph += 34) {
          const cp = cyl(ph, cylR);
          if (!cp.vis) continue;
          const dw = 5 * cp.cos * u;
          p.poly([[cp.x, sy - 5 * u], [cp.x + dw, sy], [cp.x, sy + 5 * u], [cp.x - dw, sy]], lineC, 0);
        }
      }
      break;
    }

    case 'aceh_embroidery': {
      const cf = cyl(0, cylR);
      if (cf.vis) {
        p.band([[cf.x, topY + 6 * u], [cf.x, botY - 6 * u]], '#f2c84b', 10 * cf.cos * u, 1.5 * u);
      }
      p.band([[cx - cylR * 1.2, botY - 10 * u], [cx + cylR * 1.2, botY - 10 * u]], '#f2c84b', 6 * u, 1.2 * u);
      break;
    }

    case 'floral_kebaya':
      for (let sy = topY + 26 * u; sy < botY - 12 * u; sy += 30 * u) {
        for (let ph = -120; ph <= 120; ph += 42) {
          const cp = cyl(ph, cylR);
          if (!cp.vis) continue;
          p.ell(cp.x, sy, 4.5 * cp.cos * u, 4.5 * u, acc, 0);
          p.dot(cp.x, sy, 1.8 * u, '#ffffff');
        }
      }
      break;

    case 'military_safari': {
      for (const ph of [-28, 28]) {
        const cp = cyl(ph, cylR);
        if (!cp.vis) continue;
        const pw = 18 * cp.cos * u;
        p.poly(rrect(cp.x - pw * 0.5, topY + 26 * u, cp.x + pw * 0.5, topY + 46 * u, 2 * u), shade(studio.topColor, 0.86), 1.8 * u);
        p.poly(rrect(cp.x - pw * 0.55, topY + 72 * u, cp.x + pw * 0.55, topY + 94 * u, 2 * u), shade(studio.topColor, 0.86), 1.8 * u);
      }
      break;
    }

    case 'knit_sweater':
      for (let ph = -150; ph <= 150; ph += 16) {
        const cp = cyl(ph, cylR);
        if (cp.vis) p.stroke([[cp.x, topY + 4 * u], [cp.x, botY - 6 * u]], 1.8 * u, darkInk);
      }
      p.band([[cx - cylR * 1.2, botY - 8 * u], [cx + cylR * 1.2, botY - 8 * u]], darkInk, 8 * u, 0);
      break;

    case 'patchwork_folk':
      p.poly(rrect(cx - cylR * 0.5, topY + 20 * u, cx - cylR * 0.1, topY + 52 * u, 3 * u), acc, 1.6 * u);
      p.poly(rrect(cx + cylR * 0.08, topY + 54 * u, cx + cylR * 0.48, topY + 88 * u, 3 * u), studio.hatAccent || '#d4a65a', 1.6 * u);
      break;

    case 'koko_bordir': {
      // Pak Haji white koko shirt: crisp center button placket + twin vertical rows of diamond embroidery!
      const cf = cyl(0, cylR);
      if (cf.vis) {
        const pw = 8.5 * cf.cos * u;
        const plBot = topY + (botY - topY) * 0.58;
        p.poly(rrect(cf.x - pw, topY - 2 * u, cf.x + pw, plBot, 2 * u), shade(studio.topColor, 0.96), 1.9 * u);
        for (const by of [0.16, 0.34, 0.50]) {
          p.ell(cf.x, topY + (botY - topY) * by, 3.2 * cf.cos * u, 3.2 * u, acc, 1.4 * u);
        }
        // Twin embroidered diamond columns flanking the placket!
        for (const sidePhi of [-18, 18]) {
          const cp = cyl(sidePhi, cylR);
          if (!cp.vis) continue;
          const dw = 4.6 * cp.cos * u;
          const dh = 5.4 * u;
          for (let y = topY + 12 * u; y <= topY + (botY - topY) * 0.68; y += 16 * u) {
            p.poly(
              [
                [cp.x, y - dh],
                [cp.x + dw, y],
                [cp.x, y + dh],
                [cp.x - dw, y],
              ],
              acc,
              0
            );
          }
        }
      }
      break;
    }

    case 'daster_bunga': {
      // Ibu Warung & Ibu Gamis cheerful 5-petal cartoon daisies wrapping cleanly around the torso!
      const petalCol = acc || '#fff6e4';
      const centerCol = studio.topColor === '#D67B28' ? '#8c4c18' : '#f2c84b';
      let row = 0;
      for (let sy = topY + 16 * u; sy < botY - 4 * u; sy += 26 * u) {
        const phiOffset = (row % 2) * 18;
        for (let ph = -140 + phiOffset; ph <= 140; ph += 36) {
          const cp = cyl(ph, cylR);
          if (!cp.vis) continue;
          const r = 4.4 * u;
          for (let k = 0; k < 5; k++) {
            const ang = (k * Math.PI * 2) / 5 - Math.PI / 2;
            p.ell(cp.x + Math.cos(ang) * r * 1.05 * cp.cos, sy + Math.sin(ang) * r * 1.05, r * 0.72 * cp.cos, r * 0.72, petalCol, 0);
          }
          p.ell(cp.x, sy, r * 0.52 * cp.cos, r * 0.52, centerCol, 0);
        }
        row++;
      }
      break;
    }

    case 'kaos_petir': {
      // Kevin Punk distro tee: contrast collar ring + bold yellow lightning bolt + subtle distress holes!
      const cf = cyl(0, cylR);
      if (cf.vis) {
        // Contrast crew-neck collar arc
        p.arc(cf.x, topY + 2 * u, 19 * cf.cos * u, 9 * u, 12, 168, 3.6 * u, '#9ca6b8');
        // Bold yellow lightning bolt centered on chest
        const ly = topY + (botY - topY) * 0.50;
        const w = cf.cos * u;
        const bolt: P2[] = [
          [cf.x + 4 * w, ly - 22 * u],
          [cf.x - 10 * w, ly + 2 * u],
          [cf.x + 1 * w, ly + 2 * u],
          [cf.x - 6 * w, ly + 25 * u],
          [cf.x + 11 * w, ly - 3 * u],
          [cf.x + 0 * w, ly - 3 * u],
        ];
        p.poly(bolt, acc || '#f2cc38', 1.8 * u);
        // Subtle worn punk distro dots near bottom hem
        p.ell(cf.x - 19 * w, botY - 18 * u, 4.2 * w, 2.8 * u, studio.skinColor, 1.3 * u);
        p.ell(cf.x + 17 * w, botY - 14 * u, 3.2 * w, 2.2 * u, studio.skinColor, 1.2 * u);
      }
      break;
    }

    case 'jaket_wartawan': {
      // Dimas Wartawan open olive parka revealing crisp white inner crew-neck tee + lapels + 2 lower pockets!
      const cf = cyl(0, cylR);
      if (cf.vis) {
        const teeHalfW = 16 * cf.cos * u;
        p.poly(
          [
            [cf.x - teeHalfW, topY - 4 * u],
            [cf.x + teeHalfW, topY - 4 * u],
            [cf.x + teeHalfW * 0.92, botY + 4 * u],
            [cf.x - teeHalfW * 0.92, botY + 4 * u],
          ],
          acc || '#f4f1ea',
          2.2 * u
        );
        // Inner white crew-neck rim curve
        p.arc(cf.x, topY + 5 * u, teeHalfW * 0.85, 6 * u, 15, 165, 1.8 * u, '#d4cfc4');
        // Left & right notched parka lapels
        for (const s of [-1, 1] as const) {
          const lx = cf.x + s * teeHalfW;
          p.poly(
            [
              [lx, topY + 2 * u],
              [lx + s * 15 * cf.cos * u, topY + 14 * u],
              [lx + s * 10 * cf.cos * u, topY + 42 * u],
              [lx, topY + 48 * u],
            ],
            shade(studio.topColor, 0.92),
            2.0 * u
          );
        }
        // Two lower journalist patch pockets
        for (const sidePhi of [-34, 34]) {
          const cp = cyl(sidePhi, cylR);
          if (!cp.vis) continue;
          const pw = 17 * cp.cos * u;
          p.poly(rrect(cp.x - pw * 0.5, botY - 42 * u, cp.x + pw * 0.5, botY - 12 * u, 3 * u), shade(studio.topColor, 0.86), 2.0 * u);
        }
      }
      break;
    }

    case 'cardigan_nenek': {
      // Oma Lily lavender knit cardigan: deep cream V-neck inner shirt + 2 chest daisies + 2 lower patch pockets!
      const cf = cyl(0, cylR);
      if (cf.vis) {
        const vw = 18 * cf.cos * u;
        const vBot = topY + (botY - topY) * 0.56;
        p.poly(
          [
            [cf.x - vw, topY - 4 * u],
            [cf.x + vw, topY - 4 * u],
            [cf.x, vBot],
          ],
          acc || '#f5eed8',
          2.2 * u
        );
        // Center button seam below V-neck
        p.stroke([[cf.x, vBot], [cf.x, botY + 2 * u]], 2.0 * u);
        p.ell(cf.x, vBot + 18 * u, 3.6 * cf.cos * u, 3.6 * u, '#faf7f0', 1.6 * u);
        // Two adorable tiny daisies on chest!
        for (const sidePhi of [-28, 28]) {
          const cp = cyl(sidePhi, cylR);
          if (!cp.vis) continue;
          const dy = topY + (botY - topY) * 0.42;
          const r = 3.5 * u;
          for (let k = 0; k < 5; k++) {
            const ang = (k * Math.PI * 2) / 5 - Math.PI / 2;
            p.ell(cp.x + Math.cos(ang) * r * cp.cos, dy + Math.sin(ang) * r, r * 0.72 * cp.cos, r * 0.72, '#ffffff', 0);
          }
          p.ell(cp.x, dy, r * 0.55 * cp.cos, r * 0.55, '#f2c84b', 0);
          // Lower patch pocket
          const pw = 17 * cp.cos * u;
          p.poly(rrect(cp.x - pw * 0.5, botY - 38 * u, cp.x + pw * 0.5, botY - 12 * u, 3 * u), shade(studio.topColor, 0.9), 2.0 * u);
        }
      }
      break;
    }
  }
}

function drawCollarAndTie360(
  p: Pen2D,
  kind: StudioCollarTieKind,
  cf: { x: number; cos: number; vis: boolean },
  topY: number,
  u: number,
  studio: StudioCostumeState
): void {
  if (kind === 'none') return;
  const tw = cf.cos;

  if (kind === 'ruff_pleated_1596') {
    for (let i = -3; i <= 3; i++) {
      p.ell(cf.x + i * 11 * u, topY + 6 * u, 9 * u, 7.5 * u, '#faf8f2', 2.2 * u);
    }
    return;
  }

  if (kind === 'puritan_wide_collar') {
    p.poly(
      [
        [cf.x - 36 * tw * u, topY + 2 * u],
        [cf.x - 12 * tw * u, topY - 4 * u],
        [cf.x + 12 * tw * u, topY - 4 * u],
        [cf.x + 36 * tw * u, topY + 2 * u],
        [cf.x + 28 * tw * u, topY + 24 * u],
        [cf.x, topY + 14 * u],
        [cf.x - 28 * tw * u, topY + 24 * u],
      ],
      '#faf7f0',
      2.2 * u
    );
    return;
  }

  if (kind === 'mandarin_koko' && cf.vis) {
    p.poly(rrect(cf.x - 16 * tw * u, topY - 8 * u, cf.x + 16 * tw * u, topY + 8 * u, 2 * u), shade(studio.topColor, 1.06), 2.0 * u);
    return;
  }

  if (!cf.vis) return;

  if (kind === 'open_shirt_collar' || kind === 'safari_lapel' || kind === 'kebaya_v_lapel') {
    const colC = kind === 'open_shirt_collar' ? '#faf7f0' : kind === 'kebaya_v_lapel' ? studio.secondaryColor : shade(studio.topColor, 1.05);
    const drop = kind === 'safari_lapel' ? 28 * u : kind === 'kebaya_v_lapel' ? 38 * u : 18 * u;
    p.poly([[cf.x - 16 * tw * u, topY - 2 * u], [cf.x, topY + drop], [cf.x + 16 * tw * u, topY - 2 * u]], colC, 1.8 * u);
    return;
  }

  if (kind === 'tie_classic_dark' || kind === 'tie_classic_red' || kind === 'tie_striped_slim') {
    const tieCol = kind === 'tie_classic_red' ? '#c83434' : kind === 'tie_striped_slim' ? '#2c4c6e' : '#242a3a';
    p.poly(
      [
        [cf.x - 13 * tw * u, topY - 2 * u],
        [cf.x + 13 * tw * u, topY - 2 * u],
        [cf.x, topY + 26 * u],
      ],
      '#faf7f0',
      1.8 * u
    );
    const tW = kind === 'tie_striped_slim' ? 5.6 * tw * u : 7.5 * tw * u;
    const tPts: P2[] = [
      [cf.x - 5 * tw * u, topY + 10 * u],
      [cf.x + 5 * tw * u, topY + 10 * u],
      [cf.x + tW, topY + 68 * u],
      [cf.x, topY + 80 * u],
      [cf.x - tW, topY + 68 * u],
    ];
    p.poly(tPts, tieCol, 2.0 * u);
    if (kind === 'tie_striped_slim' && p.pass !== 'lineart') {
      for (const yOff of [26, 42, 58]) {
        p.stroke([[cf.x - tW * 0.7, topY + yOff * u], [cf.x + tW * 0.7, topY + (yOff + 7) * u]], 2.0 * u, '#f2d06b');
      }
    }
    return;
  }

  if (kind === 'bowtie_formal' || kind === 'ribbon_crosstie') {
    const c = kind === 'bowtie_formal' ? '#c9353a' : '#252b3b';
    p.poly([[cf.x - 13 * tw * u, topY + 7 * u], [cf.x, topY + 14 * u], [cf.x - 13 * tw * u, topY + 21 * u]], c, 1.8 * u);
    p.poly([[cf.x + 13 * tw * u, topY + 7 * u], [cf.x, topY + 14 * u], [cf.x + 13 * tw * u, topY + 21 * u]], c, 1.8 * u);
    if (kind === 'ribbon_crosstie') {
      p.poly([[cf.x - 4 * tw * u, topY + 15 * u], [cf.x + 4 * tw * u, topY + 15 * u], [cf.x + 6 * tw * u, topY + 38 * u], [cf.x - 6 * tw * u, topY + 38 * u]], c, 1.6 * u);
    }
    return;
  }

  if (kind === 'poet_cravat_white' || kind === 'ascot_silk') {
    const cCol = kind === 'poet_cravat_white' ? '#faf7f0' : studio.hatAccent || '#b83232';
    p.poly(
      [
        [cf.x - 15 * tw * u, topY + 2 * u],
        [cf.x + 15 * tw * u, topY + 2 * u],
        [cf.x + 12 * tw * u, topY + 36 * u],
        [cf.x, topY + 46 * u],
        [cf.x - 12 * tw * u, topY + 36 * u],
      ],
      cCol,
      2.0 * u
    );
    p.ell(cf.x, topY + 14 * u, 6.5 * tw * u, 6 * u, shade(cCol, 0.9), 1.6 * u);
  }
}

/** Draws the entire Studio torso, patterns, collars, Ricks Clips cloth folds/rim finishes, and 16 modular accessories! */
export function drawStudioTorsoFull(
  p: Pen2D,
  kin: CharacterKinematics25D,
  m: StudioBodyMetrics,
  studio: StudioCostumeState,
  isMannequin: boolean,
  light: number,
  ow: number,
  bodyYawRad: number,
  frontCos: number,
  facingX: number,
  proportions: ProportionState
): void {
  const u = kin.u;
  const g = p.g;
  const cx = kin.cx;
  const topY = kin.torsoTopY;
  const botY = kin.hipY + 14 * u;
  const tH = botY - topY;
  const shW = m.shW * proportions.shoulderWidth * kin.squashX;
  const hipW = m.hipW * clamp(0.68 + proportions.shoulderWidth * 0.32, 0.8, 1.28) * kin.squashX;
  const cylR = Math.max(shW, hipW * 1.1) * lerp(1.0, 0.82, Math.abs(facingX));

  const cyl = (phiDeg: number, r = cylR) => {
    const a = rad(phiDeg) - bodyYawRad;
    const c = Math.cos(a);
    return { x: cx + r * Math.sin(a), cos: Math.max(0.08, c), rawCos: c, vis: c > -0.05 };
  };

  g.save();
  if (Math.abs(kin.bodyTiltDeg) > 0.05) {
    g.translate(cx, kin.hipY);
    g.rotate(rad(kin.bodyTiltDeg));
    g.translate(-cx, -kin.hipY);
  }

  const torsoPts = buildStudioTorsoPts(studio.bodyShape, cx, topY, botY, shW, hipW, facingX, studio.seed + 7);

  if (isMannequin) {
    p.gradFill(torsoPts, '#e8dccb', '#c6b7a4', light);
    if (p.pass !== 'depth') {
      const cf = cyl(0, cylR * 0.88);
      if (cf.vis) p.stroke([[cf.x, topY + 6 * u], [cf.x, botY - 6 * u]], 2.2 * u, 'rgba(65,52,44,0.55)');
    }
    p.brushInkRing(torsoPts, ow, light, studio.seed + 17, 0.05);
    g.restore();
    return;
  }

  p.gradFill(torsoPts, shade(studio.topColor, 1.04), mul(studio.topColor, [0.68, 0.70, 0.78]), light);

  p.clip(torsoPts, () => {
    const cFront = cyl(0, cylR);
    const cBack = cyl(180, cylR);

    // Cylindrical 16 torso fabric patterns
    drawTorsoPatternCylindrical(p, studio.torsoPattern, cx, topY, botY, cylR, u, studio, cyl);

    // Ricks Clips Studio cloth soft sheen & lit-edge rim highlight
    if (p.pass === 'cel') {
      const sheenX = cx + Math.cos(light) * cylR * 0.42;
      g.save();
      g.fillStyle = 'rgba(255, 250, 240, 0.14)';
      g.beginPath();
      g.ellipse(sheenX, (topY + botY) * 0.48, cylR * 0.24, tH * 0.36, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Subtle tapered cloth bunching fold lines at waist/armpit creases
      p.taper([cx - cylR * 0.64, botY - 28 * u], [cx - cylR * 0.22, botY - 22 * u], 3.2 * u, 1.0 * u, 'rgba(36,23,38,0.18)');
      p.taper([cx + cylR * 0.64, botY - 28 * u], [cx + cylR * 0.22, botY - 22 * u], 3.2 * u, 1.0 * u, 'rgba(36,23,38,0.18)');
    }

    // Open Outer Waistcoat / Vest
    if (studio.vestOpen) {
      const vCol = studio.secondaryColor || shade(studio.topColor, 0.75);
      if (frontCos < -0.25) {
        p.poly([[cx - cylR * 1.1, topY], [cx + cylR * 1.1, topY], [cx + cylR * 1.1, botY], [cx - cylR * 1.1, botY]], vCol, 0);
      } else if (cFront.vis) {
        p.poly([[cx - cylR * 1.1, topY], [cFront.x - 10 * cFront.cos * u, topY], [cFront.x - 8 * cFront.cos * u, botY], [cx - cylR * 1.1, botY]], vCol, 1.8 * u);
        p.poly([[cFront.x + 10 * cFront.cos * u, topY], [cx + cylR * 1.1, topY], [cx + cylR * 1.1, botY], [cFront.x + 8 * cFront.cos * u, botY]], vCol, 1.8 * u);
      }
    }

    // Custom Short Chest Text (e.g., "BISING" on Kevin Punk's distro tee, projects smoothly 360°!)
    const chestWord = studio.chestText?.trim().toUpperCase().slice(0, 10);
    if (chestWord && cFront.vis && cFront.cos > 0.24 && p.pass !== 'depth' && p.pass !== 'lineart') {
      const textY = topY + (studio.torsoPattern === 'kaos_petir' ? tH * 0.26 : tH * 0.36);
      const fontPx = Math.round((chestWord.length > 7 ? 12 : 15) * u);
      const isDarkTop =
        parseInt(studio.topColor.slice(1, 3) || '40', 16) * 0.299 +
          parseInt(studio.topColor.slice(3, 5) || '40', 16) * 0.587 +
          parseInt(studio.topColor.slice(5, 7) || '40', 16) * 0.114 <
        130;
      g.save();
      g.translate(cFront.x, textY);
      g.scale(clamp(cFront.cos, 0.3, 1), 1);
      g.font = `900 ${fontPx}px "Arial Black", "Segoe UI", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = isDarkTop ? '#f7f5f0' : '#241726';
      g.fillText(chestWord, 0, 0);
      g.restore();
    }

    // Overalls Bib / Apron — true 360° cylindrical wrap-around (front bib -> 90° side half-wrap -> back waist bow!)
    if (studio.apron) {
      const apCol = studio.torsoPattern === 'daster_bunga' ? '#4aa873' : '#f2ede0';
      const apTop = topY + (studio.torsoPattern === 'daster_bunga' ? 38 : 22) * u;
      // Waistband tie runs continuously around all 360°!
      p.band([[cx - cylR * 1.15, apTop + 3 * u], [cx + cylR * 1.15, apTop + 3 * u]], shade(apCol, 0.88), 6.5 * u, 1.8 * u);
      if (frontCos < -0.25 && cBack.vis) {
        // Back apron tie strings + bow at waist!
        p.ell(cBack.x, apTop + 3 * u, 9 * u, 6.5 * u, apCol, 1.8 * u);
        p.poly([[cBack.x - 2 * u, apTop + 6 * u], [cBack.x - 10 * u, apTop + 22 * u], [cBack.x - 3 * u, apTop + 23 * u]], apCol, 1.5 * u);
        p.poly([[cBack.x + 2 * u, apTop + 6 * u], [cBack.x + 10 * u, apTop + 22 * u], [cBack.x + 3 * u, apTop + 23 * u]], apCol, 1.5 * u);
      } else {
        // Cylindrical front-to-side wrap bounds (`-58°` .. `+58°`) so at 90° side profile the apron visibly wraps the front half!
        const leftEdge = cyl(-56, cylR * 1.04);
        const rightEdge = cyl(56, cylR * 1.04);
        const frontOuterX = cx + facingX * cylR * 1.06;
        const apMinX = Math.abs(facingX) > 0.65 ? Math.min(leftEdge.x, rightEdge.x, frontOuterX) : Math.min(leftEdge.x, rightEdge.x);
        const apMaxX = Math.abs(facingX) > 0.65 ? Math.max(leftEdge.x, rightEdge.x, frontOuterX) : Math.max(leftEdge.x, rightEdge.x);
        if (apMaxX - apMinX > 6 * u) {
          p.poly(rrect(apMinX, apTop, apMaxX, botY + 6 * u, 7 * u), apCol, 2.3 * u);
          if (cFront.vis && cFront.cos > 0.22) {
            p.poly(rrect(cFront.x - 16 * cFront.cos * u, apTop + 18 * u, cFront.x + 16 * cFront.cos * u, apTop + 42 * u, 4 * u), shade(apCol, 0.88), 2.0 * u);
          }
        }
      }
    }

    // 14 Collars & Ties
    drawCollarAndTie360(p, studio.collarTie, cFront, topY, u, studio);

    // Double-Breasted Buttons
    if (cFront.vis && studio.doubleBreasted) {
      for (const phi of [-18, 18]) {
        const cb = cyl(phi, cylR);
        if (!cb.vis) continue;
        for (const fy of [0.28, 0.48, 0.68]) {
          p.ell(cb.x, topY + fy * tH, 3.8 * cb.cos * u, 3.8 * u, studio.hatAccent, 1.8 * u);
        }
      }
    }

    // Chest Pocket + Pen Clip
    if (cFront.vis && studio.chestPocket) {
      const cp = cyl(-26, cylR);
      if (cp.vis) {
        const pw = 22 * cp.cos * u;
        p.poly(rrect(cp.x - pw * 0.5, topY + tH * 0.34, cp.x + pw * 0.5, topY + tH * 0.52, 3 * u), shade(studio.topColor, 0.92), 2.0 * u);
      }
    }

    // Gold Pocket Watch Chain
    if (cFront.vis && studio.pocketWatch) {
      const wStart = cyl(-6, cylR);
      const wEnd = cyl(30, cylR);
      if (wStart.vis && wEnd.vis) {
        p.stroke(curve([wStart.x, botY - 34 * u], [(wStart.x + wEnd.x) * 0.5, botY - 14 * u], [wEnd.x, botY - 28 * u], 10), 2.4 * u, '#f2c84b');
        p.ell(wEnd.x, botY - 28 * u, 4.5 * u, 4.5 * u, '#f2c84b', 1.5 * u);
      }
    }

    // Suspenders (Front vertical OR Back Y-back clasp!)
    if (studio.suspenders) {
      if (frontCos >= -0.1) {
        for (const phi of [-22, 22]) {
          const cp = cyl(phi, cylR);
          if (cp.vis) {
            p.band([[cp.x, topY], [cp.x, botY]], studio.hatAccent, 7.5 * cp.cos * u, 2.0 * u);
            p.ell(cp.x, topY + tH * 0.46, 3.4 * cp.cos * u, 3.4 * u, '#f2c84b', 1.4 * u);
          }
        }
      } else if (cBack.vis) {
        const lS = cyl(156, cylR);
        const rS = cyl(-156, cylR);
        p.band([[lS.x, topY + 4 * u], [cBack.x, topY + tH * 0.48]], studio.hatAccent, 7.5 * u, 2.0 * u);
        p.band([[rS.x, topY + 4 * u], [cBack.x, topY + tH * 0.48]], studio.hatAccent, 7.5 * u, 2.0 * u);
        p.band([[cBack.x, topY + tH * 0.48], [cBack.x, botY]], studio.hatAccent, 7.5 * u, 2.0 * u);
        p.poly(rrect(cBack.x - 8 * u, topY + tH * 0.42, cBack.x + 8 * u, topY + tH * 0.54, 3 * u), '#e6be5c', 2.0 * u);
      }
    }

    // Diagonal Woven Tenun Shawl
    if (studio.diagonalShawl) {
      p.band([[cx - cylR * 0.9, topY + 4 * u], [cx + cylR * 0.9, botY - 12 * u]], studio.hatAccent || '#c83e37', 16 * u, 2.2 * u, 'round');
      p.stroke([[cx - cylR * 0.9, topY + 4 * u], [cx + cylR * 0.9, botY - 12 * u]], 2.2 * u, '#f2d28b');
    }

    // Pak Hansip Reflective Blue Cross-Sash with true 360° Cylindrical Torso Wrap!
    if (studio.selempangHansip) {
      // Shoulder strap anchors at right-shoulder phi=-76° and opposite left-hip phi=+76°, curving cleanly across front OR back!
      const isBackFace = frontCos < -0.18;
      const shPt = cyl(-76, cylR * 1.02);
      const hipPt = cyl(76, cylR * 1.02);
      const midPt = cyl(isBackFace ? 180 : 0, cylR * 1.02);
      const sStart: P2 = [shPt.x, topY + 6 * u];
      const sMid: P2 = [midPt.x, lerp(topY + 6 * u, botY - 22 * u, 0.5)];
      const sEnd: P2 = [hipPt.x, botY - 22 * u];
      const sashCurve = curve(sStart, sMid, sEnd, 8);
      p.band(sashCurve, '#2f6ea8', 17 * u, 2.2 * u, 'butt');
      if (p.pass !== 'depth' && p.pass !== 'lineart') {
        p.stroke(sashCurve, 2.2 * u, '#eef4fa');
        for (let idx = 1; idx < sashCurve.length - 1; idx++) {
          const prev = sashCurve[idx - 1];
          const curr = sashCurve[idx];
          const next = sashCurve[idx + 1];
          const dx = next[0] - prev[0];
          const dy = next[1] - prev[1];
          const len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * 7.8 * u;
          const ny = (dx / len) * 7.8 * u;
          p.stroke([[curr[0] - nx, curr[1] - ny], [curr[0] + nx, curr[1] + ny]], 2.0 * u, '#eef4fa');
        }
      }
    }

    // Cross-Body Sling Bag Strap
    if (studio.slingBag) {
      p.band([[cx + cylR * 0.85, topY + 4 * u], [cx - cylR * 0.85, botY - 10 * u]], '#6b4932', 8.5 * u, 2.0 * u, 'round');
    }

    if (frontCos < -0.25 && cBack.vis) {
      p.stroke([[cBack.x, topY + 12 * u], [cBack.x, botY - 8 * u]], 2.0 * u, 'rgba(36,23,38,0.22)');
    }

    // Waist Sash / Leather Belt / Rope Belt
    if (studio.waistSash || studio.ropeBelt) {
      const by = botY - 17 * u;
      if (studio.ropeBelt) {
        p.band([[cx - cylR * 1.2, by], [cx + cylR * 1.2, by]], '#b8945e', 10 * u, 2.0 * u);
        if (cFront.vis) p.ell(cFront.x, by, 7 * cFront.cos * u, 7 * u, '#a37e49', 1.8 * u);
      } else {
        const isOfficerCoat =
          studio.hat === 'dutch_hat_1596' ||
          studio.hat === 'truce_officer' ||
          studio.hat === 'bicorne_1811' ||
          studio.hat === 'topi_hansip';
        const sashCol = studio.hat === 'topi_hansip' ? '#242024' : isOfficerCoat ? '#6b4228' : studio.hatAccent;
        p.band([[cx - cylR * 1.2, by], [cx + cylR * 1.2, by]], sashCol, 12.5 * u, 2.2 * u);
        if (isOfficerCoat && cFront.vis) {
          const bw = 15 * cFront.cos * u;
          p.poly(rrect(cFront.x - bw * 0.5, by - 7.5 * u, cFront.x + bw * 0.5, by + 7.5 * u, 2.5 * u), '#f2cc40', 2.0 * u);
        }
      }
    }
  });

  p.brushInkRing(torsoPts, ow * 1.04, light, studio.seed + 17, 0.055);

  // Pak Hansip Round Blue Shoulder Pin Clasp wrapping cylindrically with shoulder!
  if (studio.selempangHansip) {
    const pinCyl = cyl(-74, shW * 0.94);
    const pinX = pinCyl.x;
    const pinY = topY + 9 * u;
    p.ell(pinX, pinY, 12.5 * u, 8.2 * u, '#3b7fc0', 2.2 * u, 0, 360, -24 * Math.sign(frontCos || 1));
    if (p.pass !== 'depth' && p.pass !== 'lineart') {
      p.stroke([[pinX - 5.5 * u, pinY + 2.5 * u], [pinX + 5.5 * u, pinY - 2.5 * u]], 2.0 * u, '#eef4fa');
    }
  }

  // Ibu Warung Folded White Shoulder Towel — true 360° over-shoulder drape (front drop + 90° shoulder saddle wrap + back drop!)
  if (studio.handukBahu) {
    const absF = Math.abs(facingX);
    const shAnchor = cyl(-56, shW * 0.88);
    if (absF > 0.55) {
      // Side profile (`90°`): towel visibly drapes OVER top shoulder crest down both front & back!
      const sideVis = facingX < 0 || Math.abs(facingX) > 0.82;
      if (sideVis) {
        const crestX = cx;
        const frontDropX = cx + facingX * cylR * 0.52;
        const backDropX = cx - facingX * cylR * 0.52;
        const saddle: P2[] = [
          [frontDropX - 6 * u, topY + 40 * u],
          [frontDropX + 7 * u, topY + 40 * u],
          [crestX + 10 * u, topY - 4 * u],
          [crestX - 10 * u, topY - 4 * u],
          [backDropX - 7 * u, topY + 34 * u],
          [backDropX + 6 * u, topY + 34 * u],
          [crestX, topY + 8 * u],
        ];
        p.poly(saddle, '#f8f6f0', 2.2 * u);
        if (p.pass !== 'depth' && p.pass !== 'lineart') {
          p.stroke([[frontDropX - 5 * u, topY + 32 * u], [frontDropX + 6 * u, topY + 32 * u]], 2.1 * u, '#3b78b8');
          p.stroke([[backDropX - 5 * u, topY + 27 * u], [backDropX + 5 * u, topY + 27 * u]], 2.1 * u, '#3b78b8');
        }
      }
    } else {
      const twX = shAnchor.x;
      const twW = lerp(11.5, 9.2, absF) * u;
      const twTop = topY - 3 * u;
      const twBot = topY + (frontCos >= 0 ? 44 : 38) * u;
      const twPts = rrect(twX - twW, twTop, twX + twW, twBot, 3 * u);
      p.poly(twPts, '#f8f6f0', 2.3 * u);
      if (p.pass !== 'depth' && p.pass !== 'lineart') {
        p.stroke([[twX - twW * 0.85, twBot - 10 * u], [twX + twW * 0.85, twBot - 10 * u]], 2.2 * u, '#3b78b8');
        p.stroke([[twX - twW * 0.85, twBot - 5.5 * u], [twX + twW * 0.85, twBot - 5.5 * u]], 1.8 * u, '#3b78b8');
      }
    }
  }

  // Epaulets on Left & Right Shoulders
  if (studio.epaulets) {
    for (const phi of [-86, 86]) {
      const ep = cyl(phi, shW * 0.95);
      p.poly(rrect(ep.x - 10 * u, topY + 2 * u, ep.x + 10 * u, topY + 13 * u, 3 * u), '#f2c84b', 2.2 * u);
    }
  }

  // Draped Shoulder Shawl (Selendang Bahu)
  if (studio.shoulderShawl) {
    p.band([[cx - shW * 0.98, topY + 8 * u], [cx, topY + 22 * u], [cx + shW * 0.98, topY + 8 * u]], studio.secondaryColor || '#f2c85b', 16 * u, 2.2 * u, 'round');
  }

  // Fur Collar
  if (studio.furCollar) {
    for (let i = -3; i <= 3; i++) {
      p.ell(cx + i * 10 * u, topY + 6 * u, 11 * u, 9 * u, '#d8c5ae', 2.1 * u);
    }
  }

  // Warm Red / Accent Neck Scarf
  if (studio.scarf) {
    p.band([[cx - shW * 0.82, topY + 6 * u], [cx + shW * 0.82, topY + 6 * u]], '#c83434', 13 * u, 2.4 * u, 'round');
    const tailX = cx + (frontCos >= 0 ? -shW * 0.48 : shW * 0.48);
    p.poly(rrect(tailX - 8 * u, topY + 8 * u, tailX + 8 * u, topY + 46 * u, 4 * u), '#c83434', 2.4 * u);
  }

  // Sling Bag Pouch at Hip
  if (studio.slingBag) {
    const bagX = cx - cylR * 0.92;
    const bagY = botY - 2 * u;
    p.poly(rrect(bagX - 14 * u, bagY - 12 * u, bagX + 14 * u, bagY + 14 * u, 4 * u), '#8a5d3b', 2.4 * u);
    p.poly(rrect(bagX - 13 * u, bagY - 12 * u, bagX + 13 * u, bagY - 1 * u, 3 * u), '#6b462a', 2.0 * u);
  }

  // Tucked Javanese Keris at Lower-Back / Hip!
  if (studio.kerisHilt) {
    const kx = frontCos < -0.15 ? cx - facingX * 14 * u : cx - shW * 0.82;
    const ky = botY - 16 * u;
    p.band([[kx - 14 * u, ky - 14 * u], [kx + 18 * u, ky + 30 * u]], '#6e4526', 8.5 * u, 2.1 * u, 'round');
    p.poly([[kx - 20 * u, ky - 8 * u], [kx - 10 * u, ky - 22 * u], [kx - 4 * u, ky - 10 * u]], '#e8c060', 2.0 * u);
  }

  g.restore();
}
