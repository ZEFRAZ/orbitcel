import { StudioCostumeState, StudioHairStyle, StudioHatKind } from '../types/workbench';
import { BlobParams, P2, Pen2D, clamp, curve, lerp, rad, rrect, shade } from './pen2d';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** True when a hat has a closed dome/crown that should tame top hair spikes & high pompadours cleanly. */
export function hatCoversTopCrown(hat: StudioHatKind): boolean {
  return hat !== 'none' && hat !== 'goggles_forehead' && hat !== 'iket_merah_putih';
}

/** True when a hat has a visor or brim that casts a soft penumbra shadow onto the upper forehead. */
export function hatCastsForeheadShadow(hat: StudioHatKind): boolean {
  switch (hat) {
    case 'caping_bamboo':
    case 'straw_hat_petani':
    case 'pith_helmet_colonial':
    case 'dutch_hat_1596':
    case 'fedora_1945':
    case 'tophat_classic':
    case 'bicorne_1811':
    case 'truce_officer':
    case 'flatcap_newsboy':
    case 'baseball_cap':
    case 'topi_hansip':
    case 'deerstalker_tweed':
    case 'cap_lapangan_tare':
      return true;
    default:
      return false;
  }
}

/** True when headgear completely drapes over side ears & loose hair (e.g. modern hijab). */
export function hatCoversEarsAndNeck(hat: StudioHatKind): boolean {
  return hat === 'hijab_modern';
}

/**
 * Draws outer hair silhouettes positioned BEHIND the cranium (long drapes, curls,
 * afro halo, scientist wings, ponytail, twin braids, and konde/sanggul).
 * Continuously rotates & repositions smoothly across all 360° with ZERO angle snaps!
 */
export function drawHairBehindHead(opts: {
  p: Pen2D;
  studio: StudioCostumeState;
  cx: number;
  hc: number;
  H: BlobParams;
  u: number;
  ow: number;
  light: number;
  facingX: number;
  frontCos: number;
  springLagPx: number;
}): void {
  const { p, studio, cx, hc, H, u, ow, light, facingX, frontCos, springLagPx } = opts;
  const hs: StudioHairStyle = studio.hairStyle;
  if (hs === 'none' || hatCoversEarsAndNeck(studio.hat)) return;

  const hCol = studio.hairColor;
  const hDark = shade(hCol, 0.72);
  const covered = hatCoversTopCrown(studio.hat);
  const crown = hc - H.b;
  const sway = clamp(springLagPx * 0.65, -24 * u, 24 * u);
  const absF = Math.abs(facingX);
  const backDir = facingX >= 0 ? -1 : 1; // direction toward back of head when turned!

  // 1. Long flowing back-hair drapes — organically rounded crown-to-back shoulder flow (zero boxy top bar!)
  if (hs === 'long_straight_flow' || hs === 'hime_straight') {
    const frontShift = -facingX * H.a * 0.34;
    const hairW = H.a * lerp(covered ? 1.02 : 1.15, 0.90, absF * 0.4);
    const botY = hc + H.b * (hs === 'hime_straight' ? 1.65 : 1.96);
    const topY = covered ? hc - H.b * 0.22 : crown + 16 * u;
    const lX = cx + frontShift - hairW * (facingX < 0 ? 0.58 : 0.96);
    const rX = cx + frontShift + hairW * (facingX > 0 ? 0.58 : 0.96);
    const topArc = curve([lX + 6 * u, topY + 14 * u], [(lX + rX) * 0.5, topY - 12 * u], [rX - 6 * u, topY + 14 * u], 8);
    const pts: P2[] = [
      ...topArc,
      [rX + backDir * 8 * absF * u + sway, botY],
      [(lX + rX) * 0.5 + sway * 0.8, botY + 8 * u],
      [lX + backDir * 8 * absF * u + sway, botY],
    ];
    p.shadedFill(pts, hCol, hDark, light, hairW);
    p.brushInkRing(pts, ow * 0.92, light, studio.seed + 71, 0.04);
    return;
  }

  if (hs === 'long_wavy_flow') {
    const frontShift = -facingX * H.a * 0.32;
    const hairW = H.a * lerp(covered ? 1.04 : 1.22, 0.94, absF * 0.38);
    const topY = covered ? hc - H.b * 0.20 : crown + 14 * u;
    const botY = hc + H.b * 2.02;
    const lX = cx + frontShift - hairW * (facingX < 0 ? 0.56 : 0.92);
    const rX = cx + frontShift + hairW * (facingX > 0 ? 0.56 : 0.92);
    const topArc = curve([lX + 6 * u, topY + 16 * u], [(lX + rX) * 0.5, topY - 14 * u], [rX - 6 * u, topY + 16 * u], 8);
    const rightPts = curve([rX - 6 * u, topY + 16 * u], [rX + 14 * u, hc + H.b * 0.72], [rX + 4 * u + sway, botY], 8);
    const leftPts = curve([lX - 4 * u + sway, botY], [lX - 14 * u, hc + H.b * 0.72], [lX + 6 * u, topY + 16 * u], 8);
    const pts: P2[] = [
      ...topArc,
      ...rightPts,
      [lerp(lX, rX, 0.72) + sway, botY + 11 * u],
      [(lX + rX) * 0.5 + sway * 0.8, botY + 3 * u],
      [lerp(lX, rX, 0.28) + sway, botY + 11 * u],
      ...leftPts,
    ];
    p.shadedFill(pts, hCol, hDark, light, hairW);
    p.brushInkRing(pts, ow * 0.92, light, studio.seed + 72, 0.05);
    return;
  }

  if (hs === 'curly_bob' || hs === 'romantic_curls') {
    const puffs = hs === 'romantic_curls' ? 6 : 5;
    const puffY0 = covered ? hc - 4 * u : hc - H.b * 0.52;
    const puffY1 = hc + H.b * (hs === 'romantic_curls' ? 0.92 : 0.74);
    for (let i = 0; i < puffs; i++) {
      const t = i / (puffs - 1);
      const y = lerp(puffY0, puffY1, t);
      const rX = (13.5 + Math.sin(t * Math.PI) * 6.5) * u;
      // Show near-back curls strongly in side view, hide front-cheek curl so it doesn't poke in front of face!
      if (facingX < 0.65) {
        p.ell(cx - H.a * 0.92 - facingX * 14 * u + sway * 0.35, y, rX, rX * 0.95, hCol, ow * 0.82);
      }
      if (facingX > -0.65) {
        p.ell(cx + H.a * 0.92 - facingX * 14 * u + sway * 0.35, y, rX, rX * 0.95, hCol, ow * 0.82);
      }
    }
    if (frontCos < -0.15) {
      p.ell(cx - facingX * 12 * u + sway * 0.25, hc + H.b * 0.62, H.a * 0.94, 22 * u, hCol, ow * 0.84);
    }
    return;
  }

  if (hs === 'bob_cut_bangs') {
    const shiftX = -facingX * H.a * 0.28;
    const hairW = H.a * lerp(covered ? 1.0 : 1.12, 0.96, absF * 0.35);
    const topY = covered ? hc - H.b * 0.24 : crown + 16 * u;
    const botY = hc + H.b * 0.88;
    const lX = cx + shiftX - hairW * (facingX < 0 ? 0.56 : 0.94);
    const rX = cx + shiftX + hairW * (facingX > 0 ? 0.56 : 0.94);
    const midY = lerp(topY, botY, 0.58);
    // Soft rounded inward-curled bob silhouette (zero stiff boxy rectangle!)
    const leftSide = curve([lX + 4 * u, topY], [lX - 10 * u, midY], [lX + 6 * u + sway * 0.3, botY], 7);
    const rightSide = curve([rX - 6 * u + sway * 0.3, botY], [rX + 10 * u, midY], [rX - 4 * u, topY], 7);
    const pts: P2[] = [
      ...leftSide,
      [(lX + rX) * 0.5 + sway * 0.25, botY + 8 * u],
      ...rightSide,
    ];
    p.shadedFill(pts, hCol, hDark, light, hairW);
    p.brushInkRing(pts, ow * 0.9, light, studio.seed + 73, 0.04);
    return;
  }

  if (hs === 'afro_natural' && !covered) {
    const afroCx = cx - facingX * 12 * u;
    const afroPts = Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      const bump = 1 + 0.075 * Math.sin(i * 5 + studio.seed);
      return [afroCx + Math.cos(a) * H.a * 1.42 * bump, hc - 8 * u + Math.sin(a) * H.b * 1.36 * bump] as P2;
    });
    p.shadedFill(afroPts, hCol, hDark, light, H.a * 1.4);
    p.brushInkRing(afroPts, ow * 0.94, light, studio.seed + 74, 0.05);
    return;
  }

  if (hs === 'wild_scientist') {
    const wingTopY = covered ? hc - 8 * u : hc - H.b * 0.68;
    for (const s of [-1, 1] as const) {
      if (facingX * s > 0.65) continue;
      const pts: P2[] = [
        [cx + s * H.a * 0.58, wingTopY],
        [cx + s * (H.a * 1.36), wingTopY - 10 * u],
        [cx + s * (H.a * 1.22), hc + 10 * u],
        [cx + s * (H.a * 1.42), hc + 24 * u],
        [cx + s * (H.a * 1.04), hc + 38 * u],
        [cx + s * (H.a * 0.60), hc + 22 * u],
      ];
      p.poly(pts, hCol, ow * 0.86);
    }
    return;
  }

  if (hs === 'ponytail_high') {
    const tailDirX = Math.abs(facingX) > 0.12 ? -Math.sign(facingX) : 1;
    const extK = clamp(absF * 1.18 + 0.24, 0.24, 1.05);
    const rootX = cx - facingX * H.a * 0.80;
    const rootY = covered ? hc + 10 * u : crown + 16 * u;
    const tipX = rootX + tailDirX * 50 * extK * u + sway;
    const tipY = rootY + 70 * u;
    const midX = lerp(rootX, tipX, 0.45) + tailDirX * 16 * extK * u;
    const pts: P2[] = [
      [rootX, rootY - 8 * u],
      ...curve([rootX, rootY - 8 * u], [midX + tailDirX * 12 * u, lerp(rootY, tipY, 0.35)], [tipX, tipY], 7),
      ...curve([tipX, tipY], [midX - tailDirX * 14 * u, lerp(rootY, tipY, 0.52)], [rootX, rootY + 12 * u], 7),
    ];
    p.shadedFill(pts, hCol, hDark, light, 34 * u);
    p.brushInkRing(pts, ow * 0.9, light, studio.seed + 75, 0.04);
    p.ell(rootX, rootY + 2 * u, 8.5 * u, 7.5 * u, studio.hatAccent || '#d9534f', 2.0 * u);
    return;
  }

  if (hs === 'twin_braids_desa') {
    const startY = hc + H.b * 0.30;
    for (const s of [-1, 1] as const) {
      if (facingX * s > 0.78) continue;
      const bx = cx + s * (H.a * 0.86) - facingX * 12 * u + sway * 0.4;
      for (let i = 0; i < 4; i++) {
        p.ell(bx + s * i * 1.4 * u, startY + i * 15 * u, 9.2 * u, 10.2 * u, hCol, ow * 0.8);
      }
      const ty = startY + 56 * u;
      p.ell(bx + s * 5 * u, ty, 6.2 * u, 6.2 * u, studio.hatAccent || '#d64545', 2.0 * u);
      p.poly([[bx + s * 5 * u, ty + 3 * u], [bx + s * 11 * u, ty + 18 * u], [bx - s * 2 * u, ty + 16 * u]], hCol, ow * 0.76);
    }
    return;
  }

  if (hs === 'konde_klasik' || hs === 'sanggul_kamboja') {
    // High classic Javanese/RT-07 konde bun perched cleanly at upper-back crown with golden tusuk konde!
    const bunX = cx - facingX * H.a * (frontCos < -0.25 ? 0.18 : 0.62);
    const bunY = covered ? hc + H.b * 0.34 : lerp(crown - 10 * u, hc - 6 * u, smoothstep(-0.1, 0.85, -frontCos));
    const bunRx = (hs === 'konde_klasik' ? 24 : 23) * u;
    const bunRy = (hs === 'konde_klasik' ? 18 : 18) * u;
    p.ell(bunX, bunY, bunRx, bunRy, hCol, ow * 0.9);
    if (p.pass === 'cel') {
      p.arc(bunX, bunY - 2 * u, bunRx * 0.65, bunRy * 0.55, 200, 340, 2.8 * u, 'rgba(255,255,255,0.2)');
    }
    const pinCol = studio.hatAccent || '#f2c85b';
    p.stroke([[bunX - 30 * u, bunY - 4 * u], [bunX + 30 * u, bunY + 4 * u]], 3.6 * u, pinCol);
    p.dot(bunX + 31 * u, bunY + 4 * u, 3.8 * u, pinCol);
    if (hs === 'sanggul_kamboja') {
      const fx = bunX - 18 * u;
      const fy = bunY + 5 * u;
      p.ell(fx, fy, 9.5 * u, 9.5 * u, '#fffaf0', 2.0 * u);
      p.dot(fx, fy, 3.8 * u, '#f1c40f');
    }
  }
}

/**
 * TRUE VOLUMETRIC 360° RISING HAIR ENGINE (`v5.2`):
 * - Hair rises PROUDLY UP & OUTSIDE the head contour (NEVER glued flat or cutting into the skull!).
 * - Drawn AFTER head outline with its own crisp outer ink contour + cel highlights.
 * - Includes 27 styles including `mohawk_punk`, `keriting_oma`, and `dimas_messy`!
 * - Smooth 3D cylindrical 360° side-wrap (`sin(93° - yaw)`) with zero angle pops.
 */
export function drawHairClippedOnCranium(opts: {
  p: Pen2D;
  studio: StudioCostumeState;
  headPts: P2[];
  cx: number;
  hc: number;
  H: BlobParams;
  u: number;
  ow?: number;
  light?: number;
  facingX: number;
  frontCos: number;
}): void {
  const { p, studio, headPts, cx, hc, H, u, facingX, frontCos } = opts;
  const ow = opts.ow ?? 4.6 * u;
  const light = opts.light ?? rad(-40);
  const hs: StudioHairStyle = studio.hairStyle;
  if (hs === 'none' || hatCoversEarsAndNeck(studio.hat)) return;

  const hCol = studio.hairColor;
  const hShad = shade(hCol, 0.76);
  const covered = hatCoversTopCrown(studio.hat);
  const hatRimY = hc - H.b + 24 * u;
  const crownTop = hc - H.b;

  const absF = Math.abs(facingX);
  const faceDir = facingX >= 0 ? 1 : -1;
  const backDir = -faceDir;
  const absYawRad = Math.atan2(absF, frontCos);
  const sideCover = smoothstep(rad(14), rad(86), absYawRad);
  const backBlend = smoothstep(rad(96), rad(150), absYawRad);
  const isFadeCut = hs === 'buzz_military' || hs === 'undercut_modern';
  const napeY = isFadeCut ? hc + H.b * 0.54 : hs === 'short_pixie' ? hc + H.b * 0.64 : hc + H.b * 0.76;

  // Exact 3D cylindrical hairline projection (`0° -> edge`, `38° -> clear temple`, `90° -> right beside ear`, `180° -> full back`)
  const templeProj = Math.sin(rad(93) - absYawRad);
  const earCanalX = cx + backDir * H.a * Math.sin(rad(100) - absYawRad);

  // Volumetric crown lift & side fullness per style (tucks smoothly under hat rim when wearing a closed hat!)
  const baseLift =
    hs === 'buzz_military'
      ? 5.5
      : hs === 'dimas_messy'
        ? 18
        : hs === 'keriting_oma'
          ? 19
          : hs === 'mohawk_punk'
            ? 9
            : hs === 'spiky_energetic' || hs === 'tousled_poet' || hs === 'wavy_nusantara' || hs === 'romantic_curls' || hs === 'curly_bob'
              ? 14
              : hs === 'afro_natural'
                ? 16
                : 11.5;

  const basePad =
    hs === 'buzz_military'
      ? 3.5
      : hs === 'dimas_messy' || hs === 'keriting_oma'
        ? 11
        : hs === 'mohawk_punk'
          ? 6
          : hs === 'romantic_curls' || hs === 'curly_bob'
            ? 9
            : 5.5;

  const liftPx = (covered ? 2.5 : baseLift) * u;
  const padPx = (covered ? 4.5 : basePad) * u;

  // Helper: smooth volumetric outer crown arc anchored FLUSH at the temples (zero overhanging gap!)
  // and swelling organically OUTWARD & UPWARD above the skull contour!
  const outerCrownArc = (xLeft: number, yLeft: number, xRight: number, yRight: number, lift = liftPx, steps = 14): P2[] => {
    const pts: P2[] = [];
    const rx = (xRight - xLeft) * 0.5;
    const midX = (xLeft + xRight) * 0.5;
    const baseY = (yLeft + yRight) * 0.5;
    const topY = covered ? hatRimY - 4 * u : crownTop - lift;
    const ry = Math.max(12 * u, baseY - topY);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = Math.PI + t * Math.PI; // π (left) -> 3π/2 (top) -> 2π (right)
      const swell = Math.pow(Math.sin(t * Math.PI), 0.72) * padPx;
      pts.push([midX + Math.cos(a) * (rx + swell), baseY + Math.sin(a) * ry]);
    }
    return pts;
  };

  // ============================================================================
  // SPECIAL VOLUMETRIC HAIRSTYLE A: BALDING PROFESSOR
  // ============================================================================
  if (hs === 'balding_professor') {
    const topFringeY = hc - H.b * 0.14;
    if (absYawRad > rad(42)) {
      p.clip(headPts, () => {
        const wrapStartX = cx + backDir * H.a * clamp(templeProj, -1.35, 1.15);
        const startX = lerp(wrapStartX, cx + faceDir * H.a * 1.35, backBlend);
        const endX = cx + backDir * H.a * 1.35;
        p.poly([[startX, topFringeY], [endX, topFringeY], [endX, napeY], [startX, napeY - 4 * u]], hCol, 0);
        p.stroke([[startX, topFringeY], [endX, topFringeY]], 2.8 * u);
      });
    }
    if (backBlend < 0.85) {
      for (const s of [-1, 1] as const) {
        if (facingX * s > 0.72) continue;
        const tx = lerp(cx + s * (H.a + 3 * u), earCanalX + backDir * 8 * u, s === backDir ? sideCover * 0.85 : 0);
        p.ell(tx, hc - 8 * u, 16 * u, 19 * u, hCol, ow * 0.8);
      }
    }
    return;
  }

  // ============================================================================
  // SPECIAL VOLUMETRIC HAIRSTYLE B: KERITING OMA (FLUFFY CLOUD CURLS + TOP BUN!)
  // ============================================================================
  if (hs === 'keriting_oma' && !covered) {
    // Organic curved side-and-back wrap inside lower head (no straight vertical seam at 90°!)
    if (absYawRad > rad(24)) {
      p.clip(headPts, () => {
        const rawT = cx + backDir * H.a * templeProj;
        const templeX = lerp(rawT, cx + faceDir * H.a * 1.38, backBlend);
        const sbTipX = lerp(rawT + faceDir * 2 * u, cx + faceDir * H.a * 1.38, backBlend);
        const sbTipY = hc + 8 * u;
        const earBackX = lerp(rawT + backDir * 15 * u, cx + faceDir * H.a * 1.38, backBlend);
        const napeFrontX = lerp(rawT + backDir * 24 * u, cx + faceDir * H.a * 1.38, backBlend);
        const earCurve = curve([sbTipX, sbTipY], [earBackX, hc + 18 * u], [napeFrontX, napeY], 6);
        const backPts: P2[] = [
          [cx + backDir * H.a * 1.38, crownTop - 16 * u],
          [templeX, crownTop - 16 * u],
          [templeX, hc - 10 * u],
          [sbTipX, sbTipY],
          ...earCurve,
          [cx + backDir * H.a * 1.38, napeY],
        ];
        p.poly(backPts, hCol, 0);
        p.stroke([[templeX, hc - 10 * u], [sbTipX, sbTipY], ...earCurve, [cx + backDir * H.a * 1.18, napeY]], 2.6 * u);
      });
    }
    // Cute top bun (cepol) perched at top of cloud curls!
    const bunX = cx - facingX * 14 * u;
    const bunY = crownTop - 24 * u;
    p.ell(bunX, bunY, 22 * u, 17 * u, hCol, ow * 0.92);

    // Fluffy scalloped cloud curls puffing proudly OUTSIDE & ABOVE the entire top & sides of head!
    const curlCount = 9;
    const puffCenters: P2[] = [];
    for (let i = 0; i < curlCount; i++) {
      const t = i / (curlCount - 1);
      const ang = rad(lerp(195, 345, t));
      const px = cx + Math.cos(ang) * (H.a + 7 * u);
      const py = hc - 2 * u + Math.sin(ang) * (H.b + 9 * u);
      puffCenters.push([px, py]);
    }
    for (const [px, py] of puffCenters) {
      p.ell(px, py, 19 * u, 18 * u, hCol, ow * 0.86);
    }
    const cloudCore = outerCrownArc(cx - H.a * 0.98, hc - 6 * u, cx + H.a * 0.98, hc - 6 * u, 16 * u, 12);
    p.poly([...cloudCore, [cx + H.a * 0.82, hc - 26 * u], [cx, hc - H.b * 0.56], [cx - H.a * 0.82, hc - 26 * u]], hCol, 0);
    if (p.pass !== 'depth') {
      const swirlCol = shade(hCol, 0.72);
      for (let i = 1; i < curlCount - 1; i++) {
        const [px, py] = puffCenters[i];
        p.arc(px, py + 2 * u, 7.5 * u, 6.5 * u, 180, 360, 2.2 * u, swirlCol);
      }
      if (backBlend < 0.7) {
        p.stroke([[cx - H.a * 0.86, hc - 22 * u], [cx - H.a * 0.4, hc - H.b * 0.62], [cx + H.a * 0.4, hc - H.b * 0.62], [cx + H.a * 0.86, hc - 22 * u]], 2.8 * u);
      }
    }
    return;
  }

  // ============================================================================
  // 1. SLEEK SIDE-TEMPLE HAIR UNDER CLOSED HAT (e.g., Mbah Karto & Pak Haji!)
  // ============================================================================
  if (covered) {
    // Sleek rounded temple tufts hugging the skull cleanly below peci rim (ZERO sticking-out square tabs!)
    if (absF < 0.68 && backBlend < 0.5) {
      const templeTopY = hatRimY + 1 * u;
      const earTopY = hc - 6 * u;
      for (const s of [-1, 1] as const) {
        if (facingX * s > 0.52) continue;
        const rimX = cx + s * (H.a * 0.93);
        const midOutX = cx + s * (H.a * 1.015);
        const inX = cx + s * (H.a * 0.78);
        const tuft: P2[] = [
          [inX, templeTopY],
          [rimX, templeTopY + 1 * u],
          [midOutX, lerp(templeTopY, earTopY, 0.58)],
          [cx + s * (H.a * 0.96), earTopY],
          [inX + s * 6 * u, earTopY - 2 * u],
        ];
        p.poly(tuft, hCol, ow * 0.72);
      }
    }
    // Seamless cylindrical back-of-head hair under hat (using our exact 3D sin(93° - yaw) formula!)
    if (absYawRad > rad(10)) {
      p.clip(headPts, () => {
        const rawTempleX = cx + backDir * H.a * templeProj;
        const templeX = lerp(rawTempleX, cx + faceDir * H.a * 1.38, backBlend);
        const sbTipX = lerp(rawTempleX + faceDir * 2.5 * u, cx + faceDir * H.a * 1.38, backBlend);
        const sbTipY = hc + (isFadeCut ? 6 * u : 13 * u);
        const earArchY = hc - 14 * u;
        const earBackX = lerp(rawTempleX + backDir * 14 * u, cx + faceDir * H.a * 1.38, backBlend);
        const napeFrontX = lerp(rawTempleX + backDir * 22 * u, cx + faceDir * H.a * 1.38, backBlend);
        const earWrapCurve = curve([sbTipX, sbTipY], [earBackX, hc + 18 * u], [napeFrontX, napeY], 6);

        const backHairPts: P2[] = [
          [cx + backDir * H.a * 1.38, crownTop - 16 * u],
          [templeX, crownTop - 16 * u],
          [templeX, earArchY],
          [sbTipX, sbTipY],
          ...earWrapCurve,
          [cx + backDir * H.a * 1.38, napeY],
        ];
        p.poly(backHairPts, hCol, 0);
        p.stroke([[templeX, earArchY], [sbTipX, sbTipY], ...earWrapCurve, [cx + backDir * H.a * 1.18, napeY]], 2.7 * u);
      });
    }
    return;
  }

  // ============================================================================
  // 2. TRUE VOLUMETRIC UNCOVERED 360° HAIR (RISES PROUDLY ABOVE & OUTSIDE SKULL!)
  // ============================================================================
  // A. First draw cylindrical back-of-head nape wrap inside lower cranium so side & back views are 100% seamless!
  if (absYawRad > rad(10)) {
    p.clip(headPts, () => {
      const rawTempleX = cx + backDir * H.a * templeProj;
      const templeX = lerp(rawTempleX, cx + faceDir * H.a * 1.38, backBlend);
      const sbTipX = lerp(rawTempleX + faceDir * 2.5 * u, cx + faceDir * H.a * 1.38, backBlend);
      const sbTipY = hc + (isFadeCut ? 6 * u : 13 * u);
      const earArchY = hc - 14 * u;
      const earBackX = lerp(rawTempleX + backDir * 14 * u, cx + faceDir * H.a * 1.38, backBlend);
      const napeFrontX = lerp(rawTempleX + backDir * 22 * u, cx + faceDir * H.a * 1.38, backBlend);
      const earWrapCurve = curve([sbTipX, sbTipY], [earBackX, hc + 18 * u], [napeFrontX, napeY], 6);

      const backHairPts: P2[] = [
        [cx + backDir * H.a * 1.38, crownTop - 10 * u],
        [templeX, crownTop - 10 * u],
        [templeX, earArchY],
        [sbTipX, sbTipY],
        ...earWrapCurve,
        [cx + backDir * H.a * 1.38, napeY],
      ];
      p.poly(backHairPts, hCol, 0);
      if (isFadeCut && p.pass !== 'depth') {
        p.poly([[cx + backDir * H.a * 1.36, napeY - 14 * u], [napeFrontX, napeY - 14 * u], [napeFrontX, napeY], [cx + backDir * H.a * 1.36, napeY]], hShad, 0);
      }
      p.stroke([[templeX, earArchY], [sbTipX, sbTipY], ...earWrapCurve, [cx + backDir * H.a * 1.18, napeY]], 2.7 * u);
    });
  }

  // B. Volumetric Rising Outer Crown Cap (anchored flush at temples — ZERO gap/eaves — rising proudly ABOVE skull!)
  const leftOuterX = cx - H.a * 0.99;
  const rightOuterX = cx + H.a * 0.99;
  const templeBaseY = hc - 6 * u;
  const fShift = facingX * H.a * 0.44;
  const sideColor = hs === 'mohawk_punk' ? (studio.hatColor && studio.hatColor !== '#19171E' ? studio.hatColor : shade(hCol, 1.55)) : hCol;

  // Shared sculpted Dimas messy crown silhouette so 0°..180° rotates smoothly without shape pop!
  const buildDimasOuter = (): P2[] => {
    const topY = crownTop - 18 * u;
    const sh = facingX * 5 * u;
    return [
      [leftOuterX, templeBaseY + 2 * u],
      [cx - H.a * 1.07, hc - H.b * 0.46],
      [cx - H.a * 0.98, hc - H.b * 0.80],
      [cx - H.a * 0.68, topY + 7 * u],
      [cx - H.a * 0.34 + sh, topY - 4 * u],
      [cx - H.a * 0.08 + sh, topY + 3 * u],
      [cx + H.a * 0.22 + sh, topY - 6 * u],
      [cx + H.a * 0.56 + sh, topY + 4 * u],
      [cx + H.a * 0.88, topY + 12 * u],
      [cx + H.a * 1.07, hc - H.b * 0.46],
      [rightOuterX, templeBaseY + 2 * u],
    ];
  };

  // Build volumetric upper dome rising ABOVE headPts, seamlessly connecting to forehead bangs (or full back dome when backBlend -> 1!)
  const drawVolumetricCap = (outerPts: P2[], bottomBangsLeftToRight: P2[], capFill = sideColor) => {
    const polyPts: P2[] = [...outerPts, ...[...bottomBangsLeftToRight].reverse()];
    p.shadedFill(polyPts, capFill, shade(capFill, 0.78), light, H.a + padPx);
    // Crisp bold outer silhouette stroke + clean bangs hairline stroke!
    p.stroke(outerPts, ow * 0.96);
    p.stroke(bottomBangsLeftToRight, 3.0 * u);
  };

  if (backBlend >= 0.85) {
    // Full back view (`145°..180°`): rich volumetric rising back dome covering upper skull cleanly!
    const dome =
      hs === 'dimas_messy'
        ? buildDimasOuter()
        : outerCrownArc(leftOuterX, hc + 4 * u, rightOuterX, hc + 4 * u, liftPx, 16);
    const fullBackPts: P2[] = [
      ...dome,
      [cx + H.a * 0.98, napeY - 4 * u],
      [cx, napeY + 4 * u],
      [cx - H.a * 0.98, napeY - 4 * u],
    ];
    p.shadedFill(fullBackPts, sideColor, shade(sideColor, 0.76), light, H.a + padPx);
    p.stroke(dome, ow * 0.98);
    if (p.pass === 'cel') {
      p.arc(cx, hc - H.b * 0.28, H.a * 0.56, H.b * 0.36, 205, 335, 4.4 * u, 'rgba(255,255,255,0.16)');
    }
  } else {
    // Front -> 3/4 -> Side Profile (`0°..140°`): volumetric rising dome + styled upper-forehead hairline!
    const rawTempleX = cx + backDir * H.a * templeProj;
    // Connect bangs cleanly to flush skull edges (zero gap/eaves!)
    const joinBackX = absYawRad > rad(18) ? lerp(rawTempleX, cx + backDir * H.a * 0.99, 0.22) : cx + backDir * H.a * 0.99;
    const frontSideX = cx + faceDir * H.a * 0.99;

    // Helper mapping front-to-back bangs cleanly into left-to-right order
    const toLR = (ptsFaceToBack: P2[]): P2[] => {
      // If looking right (faceDir > 0), face is on right -> reverse to get left-to-right!
      return faceDir > 0 ? [...ptsFaceToBack].reverse() : ptsFaceToBack;
    };

    const hairlineY = hc - H.b * 0.56; // sits comfortably ABOVE brows so face stays open & cute!

    if (hs === 'dimas_messy') {
      // DIMAS SIGNATURE VOLUMETRIC MESSY SPIKY CROWN (hugs temples cleanly, rises organically above skull!)
      const topY = crownTop - 18 * u;
      const messyOuter = buildDimasOuter();
      const bY = hc - H.b * 0.52;
      const messyBangs = toLR([
        [frontSideX, templeBaseY + 2 * u],
        [cx + fShift + faceDir * 24 * u, bY + 12 * u],
        [cx + fShift + faceDir * 10 * u, bY + 1 * u],
        [cx + fShift - faceDir * 2 * u, bY + 13 * u],
        [cx + fShift + backDir * 16 * u, bY + 2 * u],
        [cx + fShift + backDir * 30 * u, bY + 12 * u],
        [joinBackX, templeBaseY + 2 * u],
      ]);
      drawVolumetricCap(messyOuter, messyBangs, hCol);
      if (p.pass === 'cel') {
        // 3 iconic subtle diagonal dark-grey sheen slashes like Dimas in Image 8!
        p.stroke([[cx - 20 * u, topY + 20 * u], [cx - 12 * u, topY + 9 * u]], 2.6 * u, 'rgba(255,255,255,0.16)');
        p.stroke([[cx + 4 * u, topY + 18 * u], [cx + 12 * u, topY + 7 * u]], 2.6 * u, 'rgba(255,255,255,0.16)');
        p.stroke([[cx + 26 * u, topY + 23 * u], [cx + 32 * u, topY + 13 * u]], 2.4 * u, 'rgba(255,255,255,0.14)');
      }
    } else if (hs === 'bob_cut_bangs' || hs === 'hime_straight') {
      const dome = outerCrownArc(leftOuterX, templeBaseY + 4 * u, rightOuterX, templeBaseY + 4 * u, liftPx, 14);
      const by = hc - H.b * 0.42;
      const bangs = toLR([
        [frontSideX, by + 10 * u],
        [cx + fShift + faceDir * 22 * u, by],
        [cx + fShift, by + 3 * u],
        [cx + fShift + backDir * 22 * u, by + 2 * u],
        [joinBackX, templeBaseY + 6 * u],
      ]);
      drawVolumetricCap(dome, bangs, hCol);
    } else if (hs === 'middle_part_curtain' || hs === 'twin_braids_desa' || hs === 'long_straight_flow') {
      const dome = outerCrownArc(leftOuterX, templeBaseY + 4 * u, rightOuterX, templeBaseY + 4 * u, liftPx, 14);
      const partX = cx + fShift;
      const bangs = toLR([
        [frontSideX, hairlineY + 16 * u],
        [lerp(frontSideX, partX, 0.52), hairlineY + 8 * u],
        [partX, hairlineY - 12 * u],
        [lerp(partX, joinBackX, 0.55), hairlineY + 6 * u],
        [joinBackX, templeBaseY + 6 * u],
      ]);
      drawVolumetricCap(dome, bangs, hCol);
    } else if (hs === 'spiky_energetic' || hs === 'tousled_poet' || hs === 'wild_scientist') {
      const dome = outerCrownArc(leftOuterX, templeBaseY, rightOuterX, templeBaseY, liftPx, 14);
      const drop = hs === 'spiky_energetic' ? 20 * u : 15 * u;
      const baseY = hairlineY - 2 * u;
      const fMid = cx + fShift;
      const bangs = toLR([
        [frontSideX, baseY + 6 * u],
        [fMid + faceDir * 20 * u, baseY + drop * 0.8],
        [fMid + faceDir * 8 * u, baseY - 4 * u],
        [fMid, baseY + drop],
        [fMid + backDir * 14 * u, baseY - 4 * u],
        [fMid + backDir * 26 * u, baseY + drop * 0.6],
        [joinBackX, templeBaseY + 4 * u],
      ]);
      drawVolumetricCap(dome, bangs, hCol);
    } else if (hs === 'romantic_curls' || hs === 'curly_bob' || hs === 'afro_natural' || hs === 'long_wavy_flow' || hs === 'wavy_nusantara') {
      const dome = outerCrownArc(leftOuterX, templeBaseY + 2 * u, rightOuterX, templeBaseY + 2 * u, liftPx, 14);
      const scY = hairlineY;
      const fMid = cx + fShift;
      const bangs = toLR([
        [frontSideX, scY + 6 * u],
        [fMid + faceDir * 22 * u, scY + 12 * u],
        [fMid + faceDir * 6 * u, scY - 2 * u],
        [fMid + backDir * 8 * u, scY + 13 * u],
        [fMid + backDir * 22 * u, scY - 1 * u],
        [joinBackX, templeBaseY + 4 * u],
      ]);
      drawVolumetricCap(dome, bangs, hCol);
    } else if (hs === 'widows_peak') {
      const dome = outerCrownArc(leftOuterX, templeBaseY, rightOuterX, templeBaseY, liftPx, 14);
      const peakX = cx + fShift;
      const bangs = toLR([
        [frontSideX, hairlineY + 4 * u],
        [lerp(frontSideX, peakX, 0.5), hairlineY - 2 * u],
        [peakX, hairlineY + 20 * u],
        [lerp(peakX, joinBackX, 0.55), hairlineY - 2 * u],
        [joinBackX, templeBaseY + 4 * u],
      ]);
      drawVolumetricCap(dome, bangs, hCol);
    } else {
      // parted_1945, slick_pompadour, undercut_modern, buzz_military, mohawk_punk side cap, short_pixie, ponytail_high, konde, sanggul
      const dome = outerCrownArc(leftOuterX, templeBaseY, rightOuterX, templeBaseY, liftPx, 14);
      const partX = clamp(cx - 10 * u + facingX * 28 * u, cx - H.a * 0.68, cx + H.a * 0.68);
      const liftK = hs === 'buzz_military' || hs === 'mohawk_punk' ? -6 * u : hs === 'slick_pompadour' ? -8 * u : 0;
      const bangs = toLR([
        [frontSideX, hairlineY + 12 * u + liftK],
        [lerp(frontSideX, partX, 0.55), hairlineY + 2 * u + liftK],
        [partX, hairlineY - 9 * u + liftK],
        [lerp(partX, joinBackX, 0.52), hairlineY + 4 * u + liftK],
        [joinBackX, templeBaseY + 4 * u],
      ]);
      drawVolumetricCap(dome, bangs, sideColor);
    }

    if (p.pass === 'cel' && hs !== 'dimas_messy' && hs !== 'mohawk_punk') {
      p.arc(cx + facingX * 8 * u, crownTop - liftPx * 0.25 + 14 * u, H.a * 0.48, 12 * u, 205, 335, 3.8 * u, 'rgba(255,255,255,0.18)');
    }
  }

  // ============================================================================
  // 3. EXTRA HIGH VOLUMETRIC CRESTS (MOHAWK PUNK, POMPADOUR, SPIKY, WAVY!)
  // ============================================================================
  if (hs === 'mohawk_punk') {
    // KEVIN'S TALL BOLD SPIKY MOHAWK WITH BRIGHT YELLOW ACCENT TIPS (rotates wide in 90° side profile!)
    const finHalfW = lerp(24, 44, absF) * u;
    const finShift = facingX * 8 * u;
    const baseY = crownTop - 2 * u;
    const tipCol = studio.hatAccent || '#f2cc38';
    const spikes: Array<[number, number]> = [
      [cx + finShift - finHalfW * 0.85, baseY - 22 * u],
      [cx + finShift - finHalfW * 0.28, baseY - 36 * u],
      [cx + finShift + finHalfW * 0.30, baseY - 34 * u],
      [cx + finShift + finHalfW * 0.85, baseY - 20 * u],
    ];
    const mohawkPts: P2[] = [
      [cx + finShift - finHalfW, baseY + 10 * u],
      spikes[0],
      [cx + finShift - finHalfW * 0.55, baseY - 12 * u],
      spikes[1],
      [cx + finShift, baseY - 16 * u],
      spikes[2],
      [cx + finShift + finHalfW * 0.55, baseY - 12 * u],
      spikes[3],
      [cx + finShift + finHalfW, baseY + 10 * u],
      [cx + finShift, baseY + 16 * u],
    ];
    p.poly(mohawkPts, hCol, ow * 0.92);
    // Yellow punk tip triangles matching Kevin in Image 5!
    if (p.pass !== 'depth') {
      for (const [sx, sy] of spikes) {
        p.poly(
          [
            [sx, sy],
            [sx - 6.5 * u, sy + 11 * u],
            [sx + 6.5 * u, sy + 11 * u],
          ],
          tipCol,
          2.0 * u
        );
      }
    }
  } else if (hs === 'slick_pompadour') {
    const dir = absF < 0.15 ? 1 : faceDir;
    const tipX = cx + facingX * H.a * 0.92 + (absF < 0.15 ? 20 * u : 0);
    const backX = cx - facingX * H.a * 0.54 - (absF < 0.15 ? 26 * u : 0);
    const baseY = crownTop - 2 * u;
    const crestY = crownTop - 32 * u;
    const topArc = curve([backX, baseY + 2 * u], [lerp(backX, tipX, 0.55) + dir * 10 * u, crestY - 8 * u], [tipX + dir * 9 * absF * u, crestY + 12 * u], 10);
    const frontCurl = curve([tipX + dir * 9 * absF * u, crestY + 12 * u], [tipX + dir * 13 * absF * u, baseY + 4 * u], [lerp(backX, tipX, 0.72), baseY + 8 * u], 6);
    p.poly([...topArc, ...frontCurl, [backX, baseY + 6 * u]], hCol, 0);
    p.stroke([...topArc, ...frontCurl], ow * 0.92);
    if (p.pass === 'cel') {
      p.stroke(curve([lerp(backX, tipX, 0.24), crestY + 12 * u], [lerp(backX, tipX, 0.56), crestY + 3 * u], [lerp(backX, tipX, 0.84), crestY + 12 * u], 6), 2.8 * u, 'rgba(255,255,255,0.22)');
    }
  } else if (hs === 'spiky_energetic') {
    const cyCrown = crownTop - 6 * u;
    const sweep = -facingX * 16 * u;
    const spikeOutline: P2[] = [
      [cx - 34 * u, cyCrown + 6 * u],
      [cx - 26 * u + sweep, cyCrown - 24 * u],
      [cx - 8 * u + sweep * 0.5, cyCrown - 5 * u],
      [cx + 6 * u + sweep, cyCrown - 30 * u],
      [cx + 20 * u + sweep * 0.4, cyCrown - 4 * u],
      [cx + 36 * u + sweep * 0.8, cyCrown - 20 * u],
      [cx + 34 * u, cyCrown + 8 * u],
    ];
    p.poly([...spikeOutline, [cx, cyCrown + 16 * u]], hCol, 0);
    p.stroke(spikeOutline, ow * 0.92);
  } else if (hs === 'wavy_nusantara' || hs === 'tousled_poet') {
    const dir = absF < 0.15 ? 1 : faceDir;
    const baseY = crownTop - 6 * u;
    const startX = cx - dir * 20 * u;
    const tipX = cx + dir * 26 * u;
    const waveTop = curve([startX, baseY + 4 * u], [cx + dir * 4 * u, baseY - 22 * u], [tipX, baseY - 10 * u], 8);
    const waveBot = curve([tipX, baseY - 10 * u], [cx + dir * 18 * u, baseY - 1 * u], [cx + dir * 8 * u, baseY + 8 * u], 5);
    p.poly([...waveTop, ...waveBot, [startX, baseY + 8 * u]], hCol, 0);
    p.stroke([...waveTop, ...waveBot], ow * 0.88);
  }
}

/** Sun-following hat-brim penumbra shadow cast cleanly onto the upper forehead. */
export function drawHatForeheadShadow(opts: {
  p: Pen2D;
  hat: StudioHatKind;
  headPts: P2[];
  cx: number;
  hc: number;
  H: BlobParams;
  u: number;
  light: number;
  frontCos: number;
}): void {
  const { p, hat, headPts, cx, hc, H, u, light, frontCos } = opts;
  if (p.pass !== 'cel' || frontCos < -0.2 || !hatCastsForeheadShadow(hat)) return;
  const yb = hc - H.b + 24 * u;
  const shiftX = -Math.cos(light) * 5 * u;
  p.clip(headPts, () => {
    const g = p.g;
    g.save();
    g.fillStyle = 'rgba(28, 18, 36, 0.16)';
    g.beginPath();
    g.ellipse(cx + shiftX, yb + 3 * u, H.a * 1.08, 12 * u, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
}

/** Draws trailing headgear drapes behind head/ears (`sorban_ulama` cloth tail, `hijab_modern` outer silhouette, `kerudung_selendang` back drape). */
export function drawHatBehindHead(opts: {
  p: Pen2D;
  studio: StudioCostumeState;
  cx: number;
  hc: number;
  H: BlobParams;
  u: number;
  ow: number;
  light: number;
  facingX: number;
  frontCos: number;
}): void {
  const { p, studio, cx, hc, H, u, ow, light, facingX, frontCos } = opts;
  const hMain = studio.hatColor;
  const yb = hc - H.b + 24 * u;

  if (studio.hat === 'sorban_ulama') {
    const turColor = hMain === '#19171E' ? '#f5f2e9' : hMain;
    const tailX = cx - facingX * 28 * u + (frontCos >= 0 ? -36 * u : 0);
    p.poly(
      [
        [tailX - 11 * u, yb + 4 * u],
        [tailX + 11 * u, yb + 4 * u],
        [tailX + 7 * u, hc + H.b * 1.05],
        [tailX - 14 * u, hc + H.b * 1.02],
      ],
      turColor,
      ow * 0.82
    );
    return;
  }

  if (studio.hat === 'hijab_modern' || studio.hat === 'kerudung_selendang') {
    const shCol =
      studio.hat === 'hijab_modern'
        ? hMain === '#19171E'
          ? '#2c4c5e'
          : hMain
        : hMain === '#19171E'
          ? '#faf5ea'
          : hMain;
    const wScale = studio.hat === 'hijab_modern' ? 1.15 : 1.10;
    const dropScale = studio.hat === 'hijab_modern' ? 1.28 : 1.05;
    const backHood: P2[] = [
      ...curve([cx - H.a * wScale, hc - 4 * u], [cx, yb - 44 * u], [cx + H.a * wScale, hc - 4 * u], 14),
      ...curve([cx + H.a * wScale, hc - 4 * u], [cx + H.a * (wScale + 0.08), hc + H.b * 0.85], [cx + H.a * (wScale - 0.12), hc + H.b * dropScale], 6).slice(1),
      ...curve([cx + H.a * (wScale - 0.12), hc + H.b * dropScale], [cx, hc + H.b * (dropScale + 0.12)], [cx - H.a * (wScale - 0.12), hc + H.b * dropScale], 8).slice(1),
      ...curve([cx - H.a * (wScale - 0.12), hc + H.b * dropScale], [cx - H.a * (wScale + 0.08), hc + H.b * 0.85], [cx - H.a * wScale, hc - 4 * u], 6).slice(1, -1),
    ];
    p.shadedFill(backHood, shCol, shade(shCol, 0.78), light, H.a * 1.15);
    p.brushInkRing(backHood, ow * 0.9, light, studio.seed + 87, 0.04);
  }
}

/**
 * Draws all 30 separate 360°-aware Headgear & Hat models!
 * Coexists seamlessly over any of the 24 `StudioHairStyle` models.
 */
export function drawStudioHat360(opts: {
  p: Pen2D;
  studio: StudioCostumeState;
  cx: number;
  hc: number;
  H: BlobParams;
  u: number;
  ow: number;
  light: number;
  facingX: number;
  frontCos: number;
}): void {
  const { p, studio, cx, hc, H, u, ow, light, facingX, frontCos } = opts;
  if (studio.hat === 'none') return;

  const crown = hc - H.b;
  const yb = crown + 24 * u;
  const hMain = studio.hatColor;
  const hAcc = studio.hatAccent;
  const sideW = lerp(1.0, 0.94, Math.abs(facingX));

  switch (studio.hat) {
    case 'peci_hitam_nasional':
    case 'peci_putih_haji': {
      const fillCol = studio.hat === 'peci_putih_haji' ? '#f5f2ea' : hMain;
      const pc: P2[] = [
        [cx - 46 * sideW * u, yb + 4 * u],
        [cx - 42 * sideW * u, yb - 35 * u],
        [cx + 42 * sideW * u, yb - 35 * u],
        [cx + 46 * sideW * u, yb + 4 * u],
      ];
      p.shadedFill(pc, fillCol, shade(fillCol, 0.72), light, 46 * u);
      if (studio.hat === 'peci_putih_haji' && p.pass !== 'depth' && p.pass !== 'lineart') {
        // Authentic Pak Haji embroidered diamond motif row along white kopiah!
        const diaCol = hAcc && hAcc !== '#19171E' ? hAcc : '#48A88C';
        p.clip(pc, () => {
          const midY = yb - 16 * u;
          for (let dx = -34; dx <= 34; dx += 13.5) {
            const px = cx + (dx + facingX * 14) * sideW * u;
            const dw = 4.6 * sideW * u;
            const dh = 6.2 * u;
            p.poly(
              [
                [px, midY - dh],
                [px + dw, midY],
                [px, midY + dh],
                [px - dw, midY],
              ],
              diaCol,
              0
            );
          }
        });
      }
      p.poly(pc, null, ow * 0.92);
      if (p.pass === 'cel') {
        const lineCol = studio.hat === 'peci_putih_haji' ? 'rgba(60,50,40,0.16)' : 'rgba(255,255,255,0.22)';
        p.stroke([[cx - 32 * sideW * u, yb - 28 * u], [cx + 32 * sideW * u, yb - 28 * u]], 2.2 * u, lineCol);
        p.stroke([[cx - 42 * sideW * u, yb + 1 * u], [cx + 42 * sideW * u, yb + 1 * u]], 2.0 * u, lineCol);
      }
      break;
    }

    case 'topi_hansip': {
      // Classic Indonesian Hansip green field cap with visor + yellow rectangular "HANSIP" badge!
      const capCol = hMain === '#19171E' ? '#2B7E46' : hMain;
      const badgeCol = hAcc && hAcc !== '#19171E' ? hAcc : '#F5D66B';
      const dome: P2[] = [
        [cx - 48 * sideW * u, yb + 3 * u],
        [cx - 46 * sideW * u, yb - 24 * u],
        [cx - 24 * sideW * u, yb - 38 * u],
        [cx, yb - 42 * u],
        [cx + 24 * sideW * u, yb - 38 * u],
        [cx + 46 * sideW * u, yb - 24 * u],
        [cx + 48 * sideW * u, yb + 3 * u],
      ];
      const visorX = cx + facingX * 32 * u;
      const visorW = lerp(47, 34, Math.abs(facingX)) * u;
      if (frontCos <= -0.18 && Math.abs(facingX) > 0.25) {
        p.ell(visorX, yb + 4 * u, visorW * 0.88, 7.5 * u, shade(capCol, 0.78), ow * 0.86);
      }
      p.shadedFill(dome, capCol, shade(capCol, 0.72), light, 48 * u);
      if (p.pass !== 'depth' && p.pass !== 'lineart') {
        p.clip(dome, () => {
          p.stroke([[cx - 26 * sideW * u, yb - 38 * u], [cx - 34 * sideW * u, yb + 3 * u]], 1.9 * u, shade(capCol, 0.62));
          p.stroke([[cx + 26 * sideW * u, yb - 38 * u], [cx + 34 * sideW * u, yb + 3 * u]], 1.9 * u, shade(capCol, 0.62));
        });
      }
      p.poly(dome, null, ow * 0.92);
      // Top cap button
      p.ell(cx, yb - 42 * u, 4.5 * u, 3.2 * u, shade(capCol, 0.75), 1.8 * u);

      // Front visor band
      if (frontCos > -0.18) {
        const visorPts: P2[] = [
          [visorX - visorW, yb + 2 * u],
          [visorX - visorW * 0.84, yb - 6 * u],
          [visorX + visorW * 0.84, yb - 6 * u],
          [visorX + visorW, yb + 2 * u],
          [visorX, yb + 8 * u],
        ];
        p.shadedFill(visorPts, shade(capCol, 0.86), shade(capCol, 0.68), light, visorW);
        p.poly(visorPts, null, ow * 0.86);
      } else {
        p.ell(cx - facingX * 10 * u, yb - 4 * u, 13 * u, 6.2 * u, '#2a2a2e', 1.8 * u);
      }

      // Iconic yellow rectangular emblem badge on front crown (customizable via studio.hatText, defaults to "HANSIP"!)
      if (frontCos > 0.08) {
        const badgeLabel = (studio.hatText?.trim() || 'HANSIP').toUpperCase().slice(0, 8);
        const bx = cx + facingX * 30 * u;
        const by = yb - 20 * u;
        const bw = 27 * clamp(frontCos, 0.35, 1) * u;
        const bh = 9.5 * u;
        p.poly(rrect(bx - bw, by - bh, bx + bw, by + bh, 2.5 * u), badgeCol, 2.2 * u);
        if (p.pass !== 'depth' && p.pass !== 'lineart' && frontCos > 0.25) {
          const g = p.g;
          const fontPx = Math.round((badgeLabel.length > 6 ? 9.8 : 12.0) * u);
          g.save();
          g.translate(bx, by + 0.5 * u);
          g.scale(clamp(frontCos, 0.35, 1), 1);
          g.fillStyle = '#1b1820';
          g.font = `900 ${fontPx}px "Arial Black", "Segoe UI", sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(badgeLabel, 0, 0);
          g.restore();
        }
      }
      break;
    }

    case 'blangkon_jawa': {
      const dome: P2[] = [
        [cx - 46 * u, yb + 5 * u],
        [cx - 44 * u, yb - 24 * u],
        [cx, yb - 34 * u],
        [cx + 44 * u, yb - 24 * u],
        [cx + 46 * u, yb + 5 * u],
      ];
      p.shadedFill(dome, hMain, shade(hMain, 0.72), light, 46 * u);
      p.clip(dome, () => {
        for (let bx = -44; bx <= 44; bx += 14) {
          p.stroke([[cx + bx * u, yb - 34 * u], [cx + (bx + 22) * u, yb + 6 * u]], 2.4 * u, hAcc);
        }
        p.stroke([[cx - 46 * u, yb - 3 * u], [cx + 46 * u, yb - 3 * u]], 3.0 * u, shade(hMain, 0.65));
      });
      p.poly(dome, null, ow * 0.9);
      if (frontCos < 0.25 || Math.abs(facingX) > 0.35) {
        const mondX = cx - facingX * 42 * u;
        const mondY = yb - 2 * u;
        p.ell(mondX, mondY, 15 * u, 16 * u, hMain, ow * 0.85);
        p.arc(mondX, mondY, 9 * u, 9 * u, 0, 180, 2.0 * u, hAcc);
      }
      break;
    }

    case 'udeng_batik':
    case 'udeng_bali_putih': {
      const baseC = studio.hat === 'udeng_bali_putih' ? '#f6f2e8' : hMain;
      const knotX = facingX * 14 * u;
      const ud: P2[] = [
        [cx - 48 * u, yb + 4 * u],
        [cx - 50 * u, yb - 22 * u],
        [cx + knotX - 16 * u, yb - 32 * u],
        [cx + knotX + 12 * u, yb - 46 * u],
        [cx + 50 * u, yb - 22 * u],
        [cx + 48 * u, yb + 4 * u],
      ];
      p.shadedFill(ud, baseC, shade(baseC, 0.74), light, 48 * u);
      p.clip(ud, () => {
        p.stroke([[cx - 42 * u, yb - 4 * u], [cx + knotX + 14 * u, yb - 28 * u]], 2.5 * u, hAcc);
        p.stroke([[cx + knotX - 12 * u, yb - 28 * u], [cx + 42 * u, yb - 4 * u]], 2.5 * u, hAcc);
      });
      p.poly(ud, null, ow * 0.9);
      if (studio.hat === 'udeng_bali_putih' && frontCos > -0.25) {
        p.poly([[cx + facingX * 12 * u - 8 * u, yb - 24 * u], [cx + facingX * 14 * u, yb - 54 * u], [cx + facingX * 12 * u + 10 * u, yb - 24 * u]], baseC, ow * 0.8);
      }
      break;
    }

    case 'iket_sunda':
    case 'sapu_sumbawa': {
      const knotX = facingX * 18 * u;
      const pts: P2[] = [
        [cx - 48 * u, yb + 3 * u],
        [cx - 52 * u, yb - 18 * u],
        [cx + knotX - 10 * u, yb - 36 * u],
        [cx + knotX + 22 * u, yb - 42 * u],
        [cx + 52 * u, yb - 16 * u],
        [cx + 48 * u, yb + 3 * u],
      ];
      p.shadedFill(pts, hMain, shade(hMain, 0.7), light, 48 * u);
      p.band([[cx - 47 * u, yb - 4 * u], [cx + 47 * u, yb - 4 * u]], hAcc, 7 * u, 1.5 * u);
      p.poly(pts, null, ow * 0.9);
      const tailX = cx - facingX * 34 * u + 22 * u;
      p.poly([[tailX, yb - 6 * u], [tailX + 20 * u, yb + 12 * u], [tailX + 8 * u, yb + 18 * u]], hMain, ow * 0.78);
      break;
    }

    case 'iket_merah_putih': {
      p.band([[cx - 48 * u, yb - 3 * u], [cx + 48 * u, yb - 3 * u]], '#d62828', 11 * u, 2.0 * u, 'round');
      p.band([[cx - 47 * u, yb + 3 * u], [cx + 47 * u, yb + 3 * u]], '#faf8f2', 7 * u, 1.6 * u, 'round');
      const tailX = cx - facingX * 36 * u;
      p.poly([[tailX, yb], [tailX - facingX * 22 * u - 14 * u, yb + 18 * u], [tailX - facingX * 14 * u - 6 * u, yb + 22 * u]], '#d62828', 2.0 * u);
      break;
    }

    case 'destar_sultanate': {
      const crestX = facingX * 16 * u;
      const ds: P2[] = [
        [cx - 47 * u, yb + 4 * u],
        [cx - 54 * u, yb - 28 * u],
        [cx + crestX - 24 * u, yb - 54 * u],
        [cx + crestX + 16 * u, yb - 60 * u],
        [cx + 52 * u, yb - 32 * u],
        [cx + 47 * u, yb + 4 * u],
      ];
      p.shadedFill(ds, hMain, shade(hMain, 0.65), light, 52 * u);
      p.clip(ds, () => {
        for (let py = -46; py <= 0; py += 13) {
          p.stroke([[cx - 56 * u, yb + py * u], [cx + 56 * u, yb + (py + 9) * u]], 3.2 * u, hAcc);
        }
      });
      p.poly(ds, null, ow * 0.92);
      break;
    }

    case 'passapu_pelaut': {
      const dir = Math.abs(facingX) > 0.2 ? Math.sign(facingX) : 1;
      const ps: P2[] = [
        [cx - 48 * u, yb + 4 * u],
        [cx - 48 * u, yb - 22 * u],
        [cx + dir * 24 * u, yb - 56 * u],
        [cx + 48 * u, yb - 20 * u],
        [cx + 48 * u, yb + 4 * u],
      ];
      p.shadedFill(ps, hMain, shade(hMain, 0.68), light, 48 * u);
      p.poly(ps, null, ow * 0.9);
      p.band([[cx - 47 * u, yb - 2 * u], [cx + 47 * u, yb - 2 * u]], hAcc, 7 * u, 1.5 * u);
      break;
    }

    case 'meukeutop_aceh': {
      const mk: P2[] = [
        [cx - 46 * sideW * u, yb + 4 * u],
        [cx - 40 * sideW * u, yb - 42 * u],
        [cx, yb - 56 * u],
        [cx + 40 * sideW * u, yb - 42 * u],
        [cx + 46 * sideW * u, yb + 4 * u],
      ];
      p.shadedFill(mk, '#1e1d22', '#121116', light, 46 * u);
      p.clip(mk, () => {
        p.band([[cx - 50 * u, yb - 12 * u], [cx + 50 * u, yb - 12 * u]], '#c62828', 11 * u, 1.5 * u);
        p.band([[cx - 50 * u, yb - 28 * u], [cx + 50 * u, yb - 28 * u]], '#f2c84b', 9 * u, 1.5 * u);
        p.band([[cx - 50 * u, yb - 40 * u], [cx + 50 * u, yb - 40 * u]], '#1f7a4c', 8 * u, 1.5 * u);
      });
      p.poly(mk, null, ow * 0.92);
      break;
    }

    case 'mahkota_sultan': {
      const cr: P2[] = [
        [cx - 47 * u, yb + 4 * u],
        [cx - 54 * u, yb - 32 * u],
        [cx - 28 * u, yb - 20 * u],
        [cx, yb - 58 * u],
        [cx + 28 * u, yb - 20 * u],
        [cx + 54 * u, yb - 32 * u],
        [cx + 47 * u, yb + 4 * u],
      ];
      p.shadedFill(cr, '#f2c84b', '#b88a1e', light, 52 * u);
      p.poly(cr, null, ow * 0.92);
      p.band([[cx - 47 * u, yb], [cx + 47 * u, yb]], '#8e1c28', 9 * u, 2.0 * u, 'round');
      if (frontCos > -0.2) {
        p.ell(cx + facingX * 22 * u, yb - 18 * u, 8.5 * u, 11 * u, '#d62839', 2.2 * u);
      }
      break;
    }

    case 'sorban_ulama': {
      const turColor = hMain === '#19171E' ? '#f5f2e9' : hMain;
      p.ell(cx, yb - 26 * u, 38 * sideW * u, 26 * u, shade(turColor, 0.92), ow * 0.85);
      p.band([[cx - 50 * u, yb - 16 * u], [cx + 50 * u, yb - 6 * u]], turColor, 18 * u, 2.2 * u, 'round');
      p.band([[cx - 49 * u, yb - 4 * u], [cx + 49 * u, yb - 15 * u]], shade(turColor, 0.95), 17 * u, 2.2 * u, 'round');
      p.band([[cx - 46 * u, yb + 2 * u], [cx + 46 * u, yb + 2 * u]], hAcc, 6 * u, 1.4 * u, 'round');
      break;
    }

    case 'kerudung_selendang': {
      const shCol = hMain === '#19171E' ? '#faf5ea' : hMain;
      if (frontCos < -0.25) {
        const backPts: P2[] = [
          [cx - H.a * 1.06, yb - 16 * u],
          [cx, yb - 32 * u],
          [cx + H.a * 1.06, yb - 16 * u],
          [cx + H.a * 1.14, hc + H.b * 1.14],
          [cx, hc + H.b * 1.24],
          [cx - H.a * 1.14, hc + H.b * 1.14],
        ];
        p.shadedFill(backPts, shCol, shade(shCol, 0.78), light, H.a * 1.1);
        p.poly(backPts, null, ow * 0.9);
      } else {
        const crownRim: P2[] = [
          [cx - H.a * 1.08, yb + 6 * u],
          [cx - H.a * 1.02, yb - 22 * u],
          [cx, yb - 34 * u],
          [cx + H.a * 1.02, yb - 22 * u],
          [cx + H.a * 1.08, yb + 6 * u],
          [cx, yb - 6 * u],
        ];
        p.shadedFill(crownRim, shCol, shade(shCol, 0.82), light, H.a);
        p.poly(crownRim, null, ow * 0.88);
        p.stroke([[cx - H.a * 1.0, yb + 3 * u], [cx, yb - 7 * u], [cx + H.a * 1.0, yb + 3 * u]], 2.2 * u, hAcc);
        if (facingX < 0.72) {
          p.band([[cx - H.a * 1.02, yb + 2 * u], [cx - H.a * 0.88, hc + H.b * 0.92]], shCol, 14 * u, 2.0 * u, 'round');
        }
        if (facingX > -0.72) {
          p.band([[cx + H.a * 1.02, yb + 2 * u], [cx + H.a * 0.88, hc + H.b * 0.92]], shCol, 14 * u, 2.0 * u, 'round');
        }
      }
      break;
    }

    case 'hijab_modern': {
      // Smooth rounded studio hijab gracefully framing face + soft curved chin/shoulder drape (like Ibu Hijab Gamis!)
      const shCol = hMain === '#19171E' ? '#2c4c5e' : hMain;
      const topArc = curve([cx - H.a * 1.14, hc - 4 * u], [cx, yb - 44 * u], [cx + H.a * 1.14, hc - 4 * u], 14);
      if (frontCos < -0.25) {
        const backPts: P2[] = [
          ...topArc,
          ...curve([cx + H.a * 1.14, hc - 4 * u], [cx + H.a * 1.24, hc + H.b * 0.92], [cx + H.a * 1.02, hc + H.b * 1.32], 6).slice(1),
          ...curve([cx + H.a * 1.02, hc + H.b * 1.32], [cx, hc + H.b * 1.48], [cx - H.a * 1.02, hc + H.b * 1.32], 6).slice(1),
          ...curve([cx - H.a * 1.02, hc + H.b * 1.32], [cx - H.a * 1.24, hc + H.b * 0.92], [cx - H.a * 1.14, hc - 4 * u], 6).slice(1, -1),
        ];
        p.shadedFill(backPts, shCol, shade(shCol, 0.74), light, H.a * 1.15);
        p.brushInkRing(backPts, ow * 0.92, light, studio.seed + 88, 0.04);
      } else {
        // Smooth rounded forehead arch (outer dome + inner face curve)
        const innerFaceArch = curve([cx + H.a * 0.90, hc - 4 * u], [cx + facingX * 10 * u, yb - 16 * u], [cx - H.a * 0.90, hc - 4 * u], 12);
        const hoodTopPts: P2[] = [...topArc, ...innerFaceArch];
        p.shadedFill(hoodTopPts, shCol, shade(shCol, 0.78), light, H.a * 1.1);
        p.stroke(topArc, ow * 0.92);
        p.stroke(innerFaceArch, ow * 0.78);

        // Smooth curved cheek wraps hugging left & right sides
        if (facingX < 0.78) {
          const lWrap = curve([cx - H.a * 1.04, hc - 6 * u], [cx - H.a * 1.08, hc + H.b * 0.45], [cx - H.a * 0.84, hc + H.b * 0.94], 7);
          p.band(lWrap, shCol, 17 * u, 2.2 * u, 'round');
        }
        if (facingX > -0.78) {
          const rWrap = curve([cx + H.a * 1.04, hc - 6 * u], [cx + H.a * 1.08, hc + H.b * 0.45], [cx + H.a * 0.84, hc + H.b * 0.94], 7);
          p.band(rWrap, shCol, 17 * u, 2.2 * u, 'round');
        }

        // Smooth rounded chin-to-chest shawl drape with subtle fold lines
        const neckDrape: P2[] = [
          ...curve([cx - H.a * 0.94, hc + H.b * 0.76], [cx, hc + H.b * 1.02], [cx + H.a * 0.94, hc + H.b * 0.76], 8),
          ...curve([cx + H.a * 0.94, hc + H.b * 0.76], [cx + H.a * 1.06, hc + H.b * 1.12], [cx + H.a * 0.92, hc + H.b * 1.30], 5).slice(1),
          ...curve([cx + H.a * 0.92, hc + H.b * 1.30], [cx, hc + H.b * 1.48], [cx - H.a * 0.92, hc + H.b * 1.30], 8).slice(1),
          ...curve([cx - H.a * 0.92, hc + H.b * 1.30], [cx - H.a * 1.06, hc + H.b * 1.12], [cx - H.a * 0.94, hc + H.b * 0.76], 5).slice(1, -1),
        ];
        p.shadedFill(neckDrape, shade(shCol, 0.95), shade(shCol, 0.75), light, H.a);
        p.poly(neckDrape, null, ow * 0.86);
        if (p.pass !== 'depth' && p.pass !== 'lineart') {
          p.stroke(curve([cx - H.a * 0.65, hc + H.b * 1.06], [cx, hc + H.b * 1.24], [cx + H.a * 0.65, hc + H.b * 1.06], 6), 1.9 * u, shade(shCol, 0.72));
        }
        p.ell(cx + facingX * 14 * u, hc + H.b * 1.14, 4.2 * u, 4.2 * u, hAcc, 1.5 * u);
      }
      break;
    }

    case 'caping_bamboo':
    case 'straw_hat_petani': {
      if (studio.hat === 'caping_bamboo') {
        const capPts: P2[] = [
          [cx - 84 * u, yb + 8 * u],
          [cx, yb - 46 * u],
          [cx + 84 * u, yb + 8 * u],
          [cx, yb + 15 * u],
        ];
        p.shadedFill(capPts, '#d4ae6a', '#9e7a3c', light, 82 * u);
        p.clip(capPts, () => {
          for (const off of [-48, -24, 0, 24, 48]) {
            p.stroke([[cx, yb - 46 * u], [cx + off * 1.6 * u, yb + 16 * u]], 2.0 * u, '#8a6830');
          }
        });
        p.poly(capPts, null, ow * 0.92);
      } else {
        const stCol = hMain === '#19171E' ? '#e2c178' : hMain;
        const cr: P2[] = [
          [cx - 42 * u, yb + 2 * u],
          [cx - 34 * u, yb - 34 * u],
          [cx + 34 * u, yb - 34 * u],
          [cx + 42 * u, yb + 2 * u],
        ];
        p.shadedFill(cr, stCol, shade(stCol, 0.74), light, 42 * u);
        p.band([[cx - 41 * u, yb - 5 * u], [cx + 41 * u, yb - 5 * u]], hAcc || '#b23b3b', 9 * u, 1.6 * u);
        p.poly(cr, null, ow * 0.9);
        p.ell(cx, yb + 4 * u, 82 * u, 12 * u, shade(stCol, 0.92), ow * 0.92);
      }
      break;
    }

    case 'deerstalker_tweed': {
      const dome: P2[] = [
        [cx - 46 * u, yb + 2 * u],
        [cx - 42 * u, yb - 34 * u],
        [cx, yb - 46 * u],
        [cx + 42 * u, yb - 34 * u],
        [cx + 46 * u, yb + 2 * u],
      ];
      p.shadedFill(dome, hMain, shade(hMain, 0.72), light, 46 * u);
      p.clip(dome, () => {
        for (let gx = -32; gx <= 32; gx += 16) p.stroke([[cx + gx * u, yb - 48 * u], [cx + gx * u, yb + 4 * u]], 2.0 * u, shade(hMain, 0.65));
        for (let gy = -32; gy <= -8; gy += 12) p.stroke([[cx - 48 * u, yb + gy * u], [cx + 48 * u, yb + gy * u]], 2.0 * u, shade(hMain, 0.65));
      });
      p.poly(dome, null, ow * 0.9);
      p.poly([[cx - 44 * u, yb], [cx - 64 * u, yb + 8 * u], [cx - 34 * u, yb + 8 * u]], shade(hMain, 0.72), ow * 0.8);
      p.poly([[cx + 44 * u, yb], [cx + 64 * u, yb + 8 * u], [cx + 34 * u, yb + 8 * u]], shade(hMain, 0.72), ow * 0.8);
      p.ell(cx, yb - 46 * u, 8 * u, 5 * u, shade(hMain, 0.6), 2.0 * u);
      break;
    }

    case 'flatcap_newsboy': {
      const dome: P2[] = [
        [cx - 47 * u, yb + 3 * u],
        [cx - 46 * u, yb - 24 * u],
        [cx, yb - 36 * u],
        [cx + 46 * u, yb - 24 * u],
        [cx + 47 * u, yb + 3 * u],
      ];
      p.shadedFill(dome, hMain, shade(hMain, 0.72), light, 46 * u);
      p.poly(dome, null, ow * 0.9);
      const peakX = cx + facingX * 36 * u;
      p.ell(peakX, yb + 4 * u, lerp(38, 28, Math.abs(facingX)) * u, 8 * u, shade(hMain, 0.76), ow * 0.85);
      break;
    }

    case 'fedora_1945': {
      const fd: P2[] = [
        [cx - 42 * u, yb + 2 * u],
        [cx - 34 * u, yb - 38 * u],
        [cx - 10 * u, yb - 32 * u],
        [cx + 10 * u, yb - 32 * u],
        [cx + 34 * u, yb - 38 * u],
        [cx + 42 * u, yb + 2 * u],
      ];
      p.shadedFill(fd, hMain, shade(hMain, 0.68), light, 42 * u);
      p.band([[cx - 41 * u, yb - 6 * u], [cx + 41 * u, yb - 6 * u]], hAcc, 9 * u, 1.8 * u);
      p.poly(fd, null, ow * 0.9);
      p.ell(cx + facingX * 8 * u, yb + 4 * u, 68 * u, 9.5 * u, shade(hMain, 0.82), ow * 0.9);
      break;
    }

    case 'truce_officer': {
      const crownPts: P2[] = [
        [cx - 44 * u, yb + 2 * u],
        [cx - 56 * u, yb - 24 * u],
        [cx, yb - 34 * u],
        [cx + 56 * u, yb - 24 * u],
        [cx + 44 * u, yb + 2 * u],
      ];
      p.shadedFill(crownPts, hMain, shade(hMain, 0.7), light, 52 * u);
      p.band([[cx - 45 * u, yb - 4 * u], [cx + 45 * u, yb - 4 * u]], shade(hMain, 0.62), 11 * u, 1.8 * u);
      p.poly(crownPts, null, ow * 0.92);
      if (frontCos > -0.25) {
        const vx = cx + facingX * 26 * u;
        const vw = lerp(42, 32, Math.abs(facingX)) * u;
        p.ell(vx, yb + 5 * u, vw, 9 * u, '#3a2a1e', ow * 0.82);
        p.ell(cx + facingX * 22 * u, yb - 16 * u, 6.5 * Math.max(0.45, frontCos) * u, 6.5 * u, hAcc, 2.0 * u);
      } else {
        p.band([[cx - 43 * u, yb + 2 * u], [cx + 43 * u, yb + 2 * u]], '#463222', 6 * u, 1.6 * u);
      }
      break;
    }

    case 'cap_lapangan_tare': {
      const fCol = hMain === '#19171E' ? '#8c7a48' : hMain;
      if (frontCos < 0.35 || Math.abs(facingX) > 0.28) {
        const flapX = cx - facingX * 22 * u;
        p.poly(
          [
            [flapX - 42 * u, yb],
            [flapX + 42 * u, yb],
            [flapX + 46 * u, hc + H.b * 0.88],
            [flapX, hc + H.b * 0.96],
            [flapX - 46 * u, hc + H.b * 0.88],
          ],
          shade(fCol, 0.88),
          ow * 0.84
        );
      }
      const dome: P2[] = [
        [cx - 46 * u, yb + 3 * u],
        [cx - 42 * u, yb - 28 * u],
        [cx, yb - 36 * u],
        [cx + 42 * u, yb - 28 * u],
        [cx + 46 * u, yb + 3 * u],
      ];
      p.shadedFill(dome, fCol, shade(fCol, 0.72), light, 46 * u);
      p.poly(dome, null, ow * 0.9);
      if (frontCos > -0.25) {
        p.ell(cx + facingX * 30 * u, yb + 4 * u, 36 * u, 8 * u, shade(fCol, 0.74), ow * 0.84);
        p.ell(cx + facingX * 22 * u, yb - 14 * u, 5.5 * Math.max(0.45, frontCos) * u, 5.5 * u, hAcc || '#f2c84b', 1.8 * u);
      }
      break;
    }

    case 'pith_helmet_colonial': {
      const dome: P2[] = [
        [cx - 46 * u, yb + 2 * u],
        [cx - 44 * u, yb - 30 * u],
        [cx - 18 * u, yb - 48 * u],
        [cx + 18 * u, yb - 48 * u],
        [cx + 44 * u, yb - 30 * u],
        [cx + 46 * u, yb + 2 * u],
      ];
      p.shadedFill(dome, '#f5efe0', '#cfc5ac', light, 46 * u);
      p.band([[cx - 45 * u, yb - 5 * u], [cx + 45 * u, yb - 5 * u]], '#a67b48', 8.5 * u, 1.8 * u);
      p.poly(dome, null, ow * 0.9);
      p.ell(cx, yb + 4 * u, 64 * u, 8.5 * u, '#eae2ce', ow * 0.88);
      p.poly([[cx - 7 * u, yb - 48 * u], [cx, yb - 58 * u], [cx + 7 * u, yb - 48 * u]], '#e6b84c', 2.2 * u);
      break;
    }

    case 'bicorne_1811': {
      const wSide = lerp(1.18, 0.76, Math.abs(facingX));
      const bPts: P2[] = [
        [cx - 78 * wSide * u, yb - 4 * u],
        [cx - 48 * wSide * u, yb - 44 * u],
        [cx, yb - 54 * u],
        [cx + 48 * wSide * u, yb - 44 * u],
        [cx + 78 * wSide * u, yb - 4 * u],
        [cx + 44 * wSide * u, yb + 6 * u],
        [cx - 44 * wSide * u, yb + 6 * u],
      ];
      p.shadedFill(bPts, hMain, shade(hMain, 0.65), light, 74 * wSide * u);
      p.poly(bPts, null, ow * 0.92);
      p.stroke([[cx - 72 * wSide * u, yb - 5 * u], [cx, yb - 48 * u], [cx + 72 * wSide * u, yb - 5 * u]], 3.5 * u, hAcc);
      if (frontCos > -0.25) {
        p.ell(cx + facingX * 18 * u, yb - 24 * u, 9 * u, 9 * u, '#d6323a', 2.0 * u);
        p.ell(cx + facingX * 18 * u, yb - 24 * u, 4 * u, 4 * u, '#faf8f2', 1.4 * u);
      }
      break;
    }

    case 'dutch_hat_1596': {
      const cr: P2[] = [
        [cx - 38 * u, yb + 2 * u],
        [cx - 30 * u, yb - 46 * u],
        [cx + 30 * u, yb - 46 * u],
        [cx + 38 * u, yb + 2 * u],
      ];
      p.shadedFill(cr, hMain, shade(hMain, 0.68), light, 38 * u);
      p.band([[cx - 37 * u, yb - 6 * u], [cx + 37 * u, yb - 6 * u]], '#8c3424', 10 * u, 1.8 * u);
      if (frontCos > -0.2) {
        const bx = cx + facingX * 22 * u;
        p.poly(rrect(bx - 9 * u, yb - 12 * u, bx + 9 * u, yb, 2 * u), '#f2c84b', 2.0 * u);
      }
      p.poly(cr, null, ow * 0.9);
      p.ell(cx, yb + 4 * u, 74 * u, 10 * u, shade(hMain, 0.78), ow * 0.9);
      const featherRel = Math.atan2(facingX, frontCos);
      const plSide = -Math.sin(featherRel + rad(-68));
      const plX0 = cx + plSide * 28 * u;
      const plDir = plSide >= 0 ? 1 : -1;
      const plume: P2[] = [
        [plX0, yb - 10 * u],
        [plX0 + plDir * 32 * u, yb - 46 * u],
        [plX0 + plDir * 44 * u, yb - 32 * u],
        [plX0 + plDir * 16 * u, yb - 6 * u],
      ];
      p.poly(plume, hAcc, 2.3 * u);
      break;
    }

    case 'tophat_classic': {
      const body: P2[] = [
        [cx - 36 * u, yb + 2 * u],
        [cx - 41 * u, yb - 66 * u],
        [cx + 41 * u, yb - 66 * u],
        [cx + 36 * u, yb + 2 * u],
      ];
      p.shadedFill(body, '#23252e', '#14151b', light, 40 * u);
      p.band([[cx - 36 * u, yb - 7 * u], [cx + 36 * u, yb - 7 * u]], hAcc, 10 * u, 1.8 * u);
      p.poly(body, null, ow * 0.92);
      p.ell(cx, yb + 3 * u, 56 * u, 8.5 * u, '#1b1d24', ow * 0.9);
      break;
    }

    case 'knit_beanie': {
      const dome: P2[] = [
        [cx - 47 * u, yb + 2 * u],
        [cx - 44 * u, yb - 28 * u],
        [cx - 18 * u, yb - 44 * u],
        [cx + 18 * u, yb - 44 * u],
        [cx + 44 * u, yb - 28 * u],
        [cx + 47 * u, yb + 2 * u],
      ];
      p.shadedFill(dome, hMain, shade(hMain, 0.72), light, 46 * u);
      p.clip(dome, () => {
        for (let bx = -32; bx <= 32; bx += 16) {
          p.stroke([[cx + bx * u, yb - 46 * u], [cx + bx * u, yb + 4 * u]], 2.0 * u, shade(hMain, 0.65));
        }
      });
      p.poly(dome, null, ow * 0.9);
      p.band([[cx - 48 * u, yb - 3 * u], [cx + 48 * u, yb - 3 * u]], shade(hMain, 0.88), 14 * u, 2.2 * u, 'round');
      p.ell(cx, yb - 46 * u, 10 * u, 9 * u, hAcc, 2.0 * u);
      break;
    }

    case 'goggles_forehead': {
      p.band([[cx - H.a * 0.94, yb + 2 * u], [cx + H.a * 0.94, yb + 2 * u]], '#4e3525', 8.5 * u, 2.0 * u, 'round');
      if (frontCos > -0.22) {
        const fx = cx + facingX * H.a * 0.45;
        const sep = 17 * u * clamp(frontCos + 0.25, 0.4, 1);
        for (const s of [-1, 1] as const) {
          const lx = fx + s * sep;
          if (facingX * s > 0.72) continue;
          p.ell(lx, yb + 1 * u, 12.5 * clamp(frontCos + 0.2, 0.45, 1) * u, 11 * u, '#c6973c', 2.4 * u);
          p.ell(lx, yb + 1 * u, 8.5 * clamp(frontCos + 0.2, 0.45, 1) * u, 7.5 * u, '#84d6f4', 1.6 * u);
          if (p.pass === 'cel') p.dot(lx - 2.5 * u, yb - 1.5 * u, 2.4 * u, '#ffffff');
        }
      }
      break;
    }

    case 'baseball_cap': {
      const dome: P2[] = [
        [cx - 46 * u, yb + 3 * u],
        [cx - 42 * u, yb - 30 * u],
        [cx, yb - 38 * u],
        [cx + 42 * u, yb - 30 * u],
        [cx + 46 * u, yb + 3 * u],
      ];
      // When viewed from rear (>105°), draw visor poking subtly behind dome first!
      const visorX = cx + facingX * 36 * u;
      const visorW = lerp(39, 30, Math.abs(facingX)) * u;
      if (frontCos <= -0.18 && Math.abs(facingX) > 0.25) {
        p.ell(visorX, yb + 5 * u, visorW * 0.9, 7.5 * u, hAcc || shade(hMain, 0.78), ow * 0.85);
      }
      p.shadedFill(dome, hMain, shade(hMain, 0.72), light, 46 * u);
      p.poly(dome, null, ow * 0.9);
      p.ell(cx, yb - 38 * u, 4 * u, 3 * u, hAcc, 1.4 * u);
      if (frontCos > -0.18) {
        p.ell(visorX, yb + 5 * u, visorW, 8.2 * u, hAcc || shade(hMain, 0.78), ow * 0.85);
      } else {
        // Back adjustable strap cutout
        p.ell(cx - facingX * 10 * u, yb - 4 * u, 13 * u, 6.5 * u, '#3b3532', 1.8 * u);
      }
      break;
    }

    default:
      break;
  }
}
