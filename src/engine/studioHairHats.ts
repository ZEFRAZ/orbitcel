import { StudioCostumeState, StudioHairStyle, StudioHatKind } from '../types/workbench';
import { BlobParams, P2, Pen2D, clamp, curve, lerp, rad, rrect, shade } from './pen2d';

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
 * Draws outer hair silhouettes positioned BEHIND the cranium (long hair drapes, ponytail,
 * twin braids, outer afro halo, scientist wings, shoulder curls, and buns/konde).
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
  const sideBias = -facingX * 14 * u;

  // 1. Long flowing back-hair drapes (tucked neatly inside hat rim width when wearing a hat!)
  if (hs === 'long_straight_flow' || hs === 'hime_straight') {
    const hairW = H.a * (covered ? 1.04 : frontCos < -0.25 ? 1.14 : 1.18);
    const botY = hc + H.b * (hs === 'hime_straight' ? 1.65 : 1.95);
    const topY = covered ? hc - H.b * 0.25 : crown + 16 * u;
    const pts: P2[] = [
      [cx - hairW * 0.92, topY],
      [cx + hairW * 0.92, topY],
      [cx + hairW * 1.04 + sideBias * 0.35 + sway, botY],
      [cx + sideBias * 0.25 + sway * 0.8, botY + 8 * u],
      [cx - hairW * 1.04 + sideBias * 0.35 + sway, botY],
    ];
    p.shadedFill(pts, hCol, hDark, light, hairW);
    p.brushInkRing(pts, ow * 0.94, light, studio.seed + 71, 0.04);
    return;
  }

  if (hs === 'long_wavy_flow') {
    const hairW = H.a * (covered ? 1.04 : 1.24);
    const topY = covered ? hc - H.b * 0.22 : crown + 14 * u;
    const botY = hc + H.b * 2.02;
    const leftPts = curve([cx - hairW * 0.86, topY], [cx - hairW * (covered ? 1.08 : 1.26), hc + H.b * 0.65], [cx - hairW * 0.94 + sway, botY], 8);
    const rightPts = curve([cx + hairW * 0.94 + sway, botY], [cx + hairW * (covered ? 1.08 : 1.26), hc + H.b * 0.65], [cx + hairW * 0.86, topY], 8);
    const pts: P2[] = [
      ...leftPts,
      [cx - hairW * 0.45 + sway, botY + 12 * u],
      [cx + sway * 0.8, botY + 4 * u],
      [cx + hairW * 0.45 + sway, botY + 12 * u],
      ...rightPts,
    ];
    p.shadedFill(pts, hCol, hDark, light, hairW);
    p.brushInkRing(pts, ow * 0.94, light, studio.seed + 72, 0.05);
    return;
  }

  if (hs === 'curly_bob' || hs === 'romantic_curls') {
    const puffs = hs === 'romantic_curls' ? 7 : 5;
    const puffY0 = covered ? hc - 6 * u : hc - H.b * 0.55;
    const puffY1 = hc + H.b * (hs === 'romantic_curls' ? 0.92 : 0.72);
    for (let i = 0; i < puffs; i++) {
      const t = i / (puffs - 1);
      const y = lerp(puffY0, puffY1, t);
      const rX = (14 + Math.sin(t * Math.PI) * 7) * u;
      p.ell(cx - H.a * 0.92 + sway * 0.35, y, rX, rX * 0.95, hCol, ow * 0.84);
      p.ell(cx + H.a * 0.92 + sway * 0.35, y, rX, rX * 0.95, hCol, ow * 0.84);
    }
    if (frontCos < -0.25) {
      p.ell(cx + sway * 0.25, hc + H.b * 0.65, H.a * 0.95, 22 * u, hCol, ow * 0.86);
    }
    return;
  }

  if (hs === 'bob_cut_bangs') {
    const hairW = H.a * 1.15;
    const topY = covered ? hc - H.b * 0.42 : crown + 16 * u;
    const botY = hc + H.b * 0.94;
    const pts: P2[] = [
      [cx - hairW * 0.88, topY],
      [cx + hairW * 0.88, topY],
      [cx + hairW * 1.06 + sway * 0.35, botY],
      [cx + hairW * 0.72 + sway * 0.35, botY + 7 * u],
      [cx - hairW * 0.72 + sway * 0.35, botY + 7 * u],
      [cx - hairW * 1.06 + sway * 0.35, botY],
    ];
    p.shadedFill(pts, hCol, hDark, light, hairW);
    p.brushInkRing(pts, ow * 0.92, light, studio.seed + 73, 0.04);
    return;
  }

  if (hs === 'afro_natural' && !covered) {
    const afroPts = [
      ...Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const bump = 1 + 0.08 * Math.sin(i * 5);
        return [cx + Math.cos(a) * H.a * 1.44 * bump, hc - 8 * u + Math.sin(a) * H.b * 1.38 * bump] as P2;
      }),
    ];
    p.shadedFill(afroPts, hCol, hDark, light, H.a * 1.4);
    p.brushInkRing(afroPts, ow * 0.96, light, studio.seed + 74, 0.05);
    return;
  }

  if (hs === 'wild_scientist') {
    const wingTopY = covered ? hc - 10 * u : hc - H.b * 0.72;
    for (const s of [-1, 1] as const) {
      const pts: P2[] = [
        [cx + s * H.a * 0.62, wingTopY],
        [cx + s * (H.a * 1.38), wingTopY - 10 * u],
        [cx + s * (H.a * 1.24), hc + 10 * u],
        [cx + s * (H.a * 1.44), hc + 24 * u],
        [cx + s * (H.a * 1.05), hc + 38 * u],
        [cx + s * (H.a * 0.64), hc + 22 * u],
      ];
      p.poly(pts, hCol, ow * 0.88);
    }
    return;
  }

  if (hs === 'ponytail_high') {
    // Ponytail sits behind head in front view, arches cleanly out back in 3/4 & 90° profile!
    const tailDirX = Math.abs(facingX) > 0.12 ? -Math.sign(facingX) : 1;
    const extK = clamp(Math.abs(facingX) * 1.25 + 0.28, 0.25, 1.05);
    const rootX = cx - facingX * H.a * 0.74;
    const rootY = covered ? hc + 10 * u : crown + 14 * u;
    const tipX = rootX + tailDirX * 48 * extK * u + sway;
    const tipY = rootY + 68 * u;
    const midX = lerp(rootX, tipX, 0.45) + tailDirX * 16 * extK * u;
    const pts: P2[] = [
      [rootX, rootY - 8 * u],
      ...curve([rootX, rootY - 8 * u], [midX + tailDirX * 12 * u, lerp(rootY, tipY, 0.35)], [tipX, tipY], 7),
      ...curve([tipX, tipY], [midX - tailDirX * 14 * u, lerp(rootY, tipY, 0.52)], [rootX, rootY + 12 * u], 7),
    ];
    p.shadedFill(pts, hCol, hDark, light, 34 * u);
    p.brushInkRing(pts, ow * 0.9, light, studio.seed + 75, 0.04);
    p.ell(rootX, rootY + 2 * u, 9 * u, 8 * u, studio.hatAccent || '#d9534f', 2.0 * u);
    return;
  }

  if (hs === 'twin_braids_desa') {
    const startY = hc + H.b * 0.28;
    for (const s of [-1, 1] as const) {
      const bx = cx + s * (H.a * 0.88) - facingX * 8 * u + sway * 0.4;
      for (let i = 0; i < 4; i++) {
        p.ell(bx + s * i * 1.5 * u, startY + i * 15 * u, 9.5 * u, 10.5 * u, hCol, ow * 0.82);
      }
      const ty = startY + 56 * u;
      p.ell(bx + s * 5 * u, ty, 6.5 * u, 6.5 * u, studio.hatAccent || '#d64545', 2.0 * u);
      p.poly([[bx + s * 5 * u, ty + 3 * u], [bx + s * 12 * u, ty + 18 * u], [bx - s * 2 * u, ty + 16 * u]], hCol, ow * 0.78);
    }
    return;
  }

  if (hs === 'konde_klasik' || hs === 'sanggul_kamboja') {
    const bunX = frontCos < -0.25 ? cx - facingX * 10 * u : cx - facingX * (H.a * 0.62);
    const bunY = covered ? hc + H.b * 0.32 : frontCos < -0.25 ? hc - 10 * u : crown + 16 * u;
    const bunRx = (hs === 'konde_klasik' ? 28 : 26) * u;
    const bunRy = (hs === 'konde_klasik' ? 22 : 21) * u;
    p.ell(bunX, bunY, bunRx, bunRy, hCol, ow * 0.9);
    if (p.pass === 'cel') {
      p.arc(bunX, bunY - 2 * u, bunRx * 0.65, bunRy * 0.55, 200, 340, 3.0 * u, 'rgba(255,255,255,0.2)');
    }
    const pinCol = studio.hatAccent || '#f2c85b';
    p.stroke([[bunX - 26 * u, bunY - 12 * u], [bunX + 32 * u, bunY + 12 * u]], 3.0 * u, pinCol);
    p.dot(bunX + 34 * u, bunY + 13 * u, 4.4 * u, pinCol);
    if (hs === 'sanggul_kamboja') {
      const fx = bunX - 20 * u;
      const fy = bunY + 5 * u;
      p.ell(fx, fy, 10 * u, 10 * u, '#fffaf0', 2.0 * u);
      p.dot(fx, fy, 4.0 * u, '#f1c40f');
    }
  }
}

/**
 * Draws the cranium-clipped hairstyle (`0.000px` outside head outline!).
 * Handles Front, 3/4, Side-profile temple sideburns, and full 180° Back views for all 24 models!
 */
export function drawHairClippedOnCranium(opts: {
  p: Pen2D;
  studio: StudioCostumeState;
  headPts: P2[];
  cx: number;
  hc: number;
  H: BlobParams;
  u: number;
  facingX: number;
  frontCos: number;
}): void {
  const { p, studio, headPts, cx, hc, H, u, facingX, frontCos } = opts;
  const hs: StudioHairStyle = studio.hairStyle;
  if (hs === 'none' || hatCoversEarsAndNeck(studio.hat)) return;

  const hCol = studio.hairColor;
  const hShad = shade(hCol, 0.78);
  const covered = hatCoversTopCrown(studio.hat);
  const hatRimY = hc - H.b + 24 * u;

  p.clip(headPts, () => {
    // BACK VIEW (110°..180°): Full cohesive back-of-head hair styling
    if (frontCos < -0.32) {
      if (hs === 'balding_professor') {
        // Horseshoe side + back fringe leaving bald dome exposed!
        const horseshoeY = hc - H.b * 0.14;
        const pts: P2[] = [
          [cx - H.a * 1.25, horseshoeY],
          [cx + H.a * 1.25, horseshoeY],
          [cx + H.a * 1.25, hc + H.b * 0.72],
          [cx, hc + H.b * 0.82],
          [cx - H.a * 1.25, hc + H.b * 0.72],
        ];
        p.poly(pts, hCol, 0);
        p.stroke([[cx - H.a * 1.1, horseshoeY], [cx + H.a * 1.1, horseshoeY]], 3.0 * u);
        return;
      }

      const isFadeCut = hs === 'buzz_military' || hs === 'undercut_modern';
      const napeY = isFadeCut ? hc + H.b * 0.56 : hs === 'short_pixie' ? hc + H.b * 0.64 : hc + H.b * 0.76;
      const topFillY = covered ? Math.max(hc - H.b * 1.2, hatRimY - 6 * u) : hc - H.b * 1.35;

      p.poly(
        [
          [cx - H.a * 1.35, topFillY],
          [cx + H.a * 1.35, topFillY],
          [cx + H.a * 1.35, napeY],
          [cx, napeY + 8 * u],
          [cx - H.a * 1.35, napeY],
        ],
        hCol,
        0
      );
      if (isFadeCut && p.pass !== 'depth') {
        p.poly(
          [
            [cx - H.a * 1.2, napeY - 12 * u],
            [cx + H.a * 1.2, napeY - 12 * u],
            [cx + H.a * 1.2, napeY],
            [cx, napeY + 8 * u],
            [cx - H.a * 1.2, napeY],
          ],
          hShad,
          0
        );
      }
      p.stroke([[cx - H.a * 1.1, napeY], [cx, napeY + 8 * u], [cx + H.a * 1.1, napeY]], 3.0 * u);
      if (hs === 'twin_braids_desa') {
        p.stroke([[cx - facingX * 6 * u, hc - H.b * 0.7], [cx - facingX * 4 * u, napeY + 6 * u]], 2.2 * u);
      }
      if (p.pass === 'cel' && !covered) {
        p.arc(cx, hc - H.b * 0.18, H.a * 0.62, H.b * 0.44, 205, 335, 5.0 * u, 'rgba(255,255,255,0.16)');
      }
      return;
    }

    // FRONT / 3-4 / SIDE PROFILE VIEW
    const sideBurnExtend = Math.abs(facingX) > 0.30 ? clamp((Math.abs(facingX) - 0.30) / 0.55, 0, 1) * H.b * 0.56 : 0;
    const leftLow = hc + (facingX > 0.30 ? sideBurnExtend : -4 * u);
    const rightLow = hc + (facingX < -0.30 ? sideBurnExtend : -4 * u);
    const crownTop = hc - H.b * 1.35;

    // Clamping forehead drop slightly under hat rim so bangs never swallow eyebrows
    const rimCap = covered ? hatRimY + 12 * u : hc - H.b * 0.25;

    if (hs === 'balding_professor') {
      // Side temple hair tufts only — bald top!
      for (const s of [-1, 1] as const) {
        const tx = cx + s * H.a * 0.88;
        p.ell(tx, hc - 6 * u, 22 * u, 26 * u, hCol, 2.4 * u);
      }
      return;
    }

    if (hs === 'buzz_military') {
      const lineY = covered ? hatRimY + 2 * u : hc - H.b * 0.44;
      const pts: P2[] = [
        [cx - H.a * 1.35, crownTop],
        [cx + H.a * 1.35, crownTop],
        [cx + H.a * 1.35, rightLow - 12 * u],
        [cx + H.a * 0.72, lineY],
        [cx, lineY + 3 * u],
        [cx - H.a * 0.72, lineY],
        [cx - H.a * 1.35, leftLow - 12 * u],
      ];
      p.poly(pts, hCol, 0);
      p.stroke(pts.slice(2), 3.0 * u);
      return;
    }

    if (hs === 'bob_cut_bangs' || hs === 'hime_straight') {
      const bangY = covered ? Math.max(hatRimY + 8 * u, hc - H.b * 0.28) : hc - H.b * 0.26;
      const pts: P2[] = [
        [cx - H.a * 1.35, crownTop],
        [cx + H.a * 1.35, crownTop],
        [cx + H.a * 1.35, hc + H.b * 0.45],
        [cx + H.a * 0.76, bangY + 18 * u],
        [cx + H.a * 0.62, bangY],
        [cx, bangY + 4 * u],
        [cx - H.a * 0.62, bangY],
        [cx - H.a * 0.76, bangY + 18 * u],
        [cx - H.a * 1.35, hc + H.b * 0.45],
      ];
      p.poly(pts, hCol, 0);
      p.stroke(pts.slice(2), 3.2 * u);
      if (p.pass === 'cel' && !covered) {
        p.arc(cx, bangY - 12 * u, H.a * 0.56, 12 * u, 200, 340, 4.0 * u, 'rgba(255,255,255,0.2)');
      }
      return;
    }

    if (hs === 'middle_part_curtain' || hs === 'twin_braids_desa' || hs === 'long_straight_flow') {
      const partX = cx + facingX * 22 * u;
      const peakY = covered ? rimCap - 14 * u : hc - H.b * 0.46;
      const dipY = hc - H.b * 0.14;
      const pts: P2[] = [
        [cx - H.a * 1.35, crownTop],
        [cx + H.a * 1.35, crownTop],
        [cx + H.a * 1.35, rightLow + 8 * u],
        [cx + H.a * 0.78, dipY],
        [partX, peakY],
        [cx - H.a * 0.78, dipY],
        [cx - H.a * 1.35, leftLow + 8 * u],
      ];
      p.poly(pts, hCol, 0);
      p.stroke(pts.slice(2), 3.2 * u);
      return;
    }

    if (hs === 'spiky_energetic' || hs === 'tousled_poet' || hs === 'wild_scientist') {
      const drop = hs === 'spiky_energetic' ? 28 * u : 22 * u;
      const baseLineY = covered ? rimCap - 4 * u : hc - H.b * 0.34;
      const fx = facingX * 18 * u;
      const pts: P2[] = [
        [cx - H.a * 1.35, crownTop],
        [cx + H.a * 1.35, crownTop],
        [cx + H.a * 1.35, rightLow],
        [cx + H.a * 0.78, baseLineY],
        [cx + fx + 24 * u, baseLineY + drop * 0.65],
        [cx + fx + 10 * u, baseLineY - 8 * u],
        [cx + fx - 2 * u, baseLineY + drop],
        [cx + fx - 14 * u, baseLineY - 6 * u],
        [cx + fx - 32 * u, baseLineY + drop * 0.55],
        [cx - H.a * 0.78, baseLineY],
        [cx - H.a * 1.35, leftLow],
      ];
      p.poly(pts, hCol, 0);
      p.stroke(pts.slice(2), 3.1 * u);
      return;
    }

    if (hs === 'romantic_curls' || hs === 'curly_bob' || hs === 'afro_natural' || hs === 'long_wavy_flow' || hs === 'wavy_nusantara') {
      const scallopY = covered ? rimCap - 4 * u : hc - H.b * 0.30;
      const fx = facingX * 16 * u;
      const pts: P2[] = [
        [cx - H.a * 1.35, crownTop],
        [cx + H.a * 1.35, crownTop],
        [cx + H.a * 1.35, rightLow + 4 * u],
        [cx + H.a * 0.8, scallopY],
        [cx + fx + 26 * u, scallopY + 14 * u],
        [cx + fx + 10 * u, scallopY - 2 * u],
        [cx + fx - 6 * u, scallopY + 16 * u],
        [cx + fx - 22 * u, scallopY - 2 * u],
        [cx + fx - 38 * u, scallopY + 12 * u],
        [cx - H.a * 0.8, scallopY],
        [cx - H.a * 1.35, leftLow + 4 * u],
      ];
      p.poly(pts, hCol, 0);
      p.stroke(pts.slice(2), 3.2 * u);
      if (p.pass === 'cel' && !covered) {
        p.arc(cx + fx * 0.5, hc - H.b * 0.36, H.a * 0.55, H.b * 0.34, 210, 330, 4.2 * u, 'rgba(255,255,255,0.18)');
      }
      return;
    }

    if (hs === 'widows_peak') {
      const fx = facingX * 22 * u;
      const lineY = covered ? rimCap - 6 * u : hc - H.b * 0.42;
      const pts: P2[] = [
        [cx - H.a * 1.35, crownTop],
        [cx + H.a * 1.35, crownTop],
        [cx + H.a * 1.35, rightLow],
        [cx + H.a * 0.65, lineY],
        [cx + fx, lineY + 26 * u],
        [cx - H.a * 0.65, lineY],
        [cx - H.a * 1.35, leftLow],
      ];
      p.poly(pts, hCol, 0);
      p.stroke(pts.slice(2), 3.2 * u);
      return;
    }

    // parted_1945, slick_pompadour, undercut_modern, short_pixie, ponytails, konde, sanggul
    const partX = clamp(-14 * u + facingX * 26 * u, -H.a * 0.65, H.a * 0.65);
    const waveLift = hs === 'slick_pompadour' ? -10 * u : hs === 'short_pixie' ? 6 * u : 0;
    const hPts: P2[] = [
      [cx - H.a * 1.35, crownTop],
      [cx + H.a * 1.35, crownTop],
      [cx + H.a * 1.35, rightLow],
      [cx + H.a * 0.84, hc - 22 * u + waveLift],
      [cx + partX + 18 * u, hc - 36 * u + waveLift],
      [cx + partX, hc - 46 * u + waveLift],
      [cx + partX - 18 * u, hc - 34 * u + waveLift],
      [cx - H.a * 0.84, hc - 22 * u + waveLift],
      [cx - H.a * 1.35, leftLow],
    ];
    p.poly(hPts, hCol, 0);
    p.stroke(hPts.slice(2), 3.3 * u);
    if (p.pass === 'cel' && !covered) {
      p.arc(cx + facingX * 8 * u, hc - H.b * 0.34, H.a * 0.56, H.b * 0.36, 210, 330, 4.4 * u, 'rgba(255,255,255,0.18)');
    }
  });

  // Top external crown volume ONLY when hat does NOT cover the crown!
  if (!covered) {
    if (hs === 'slick_pompadour') {
      const px = cx + facingX * 14 * u;
      const pomPts: P2[] = [
        [cx - H.a * 0.62, hc - H.b * 0.88],
        [px - 10 * u, hc - H.b * 1.32],
        [px + 26 * u, hc - H.b * 1.24],
        [cx + H.a * 0.68, hc - H.b * 0.82],
      ];
      p.poly(pomPts, hCol, 3.0 * u);
    } else if (hs === 'spiky_energetic') {
      const cyCrown = hc - H.b * 0.94;
      p.poly(
        [
          [cx - 32 * u, cyCrown + 6 * u],
          [cx - 22 * u, cyCrown - 24 * u],
          [cx - 8 * u, cyCrown - 4 * u],
          [cx + 6 * u, cyCrown - 28 * u],
          [cx + 18 * u, cyCrown - 2 * u],
          [cx + 34 * u, cyCrown - 18 * u],
          [cx + 32 * u, cyCrown + 8 * u],
        ],
        hCol,
        3.0 * u
      );
    }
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
    // Hanging tail sits behind the shoulder cleanly (never covers front face!)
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
    const wScale = studio.hat === 'hijab_modern' ? 1.18 : 1.12;
    const dropScale = studio.hat === 'hijab_modern' ? 1.32 : 1.05;
    const backHood: P2[] = [
      [cx - H.a * wScale, hc - 6 * u],
      [cx - H.a * 1.04, yb - 20 * u],
      [cx, yb - 36 * u],
      [cx + H.a * 1.04, yb - 20 * u],
      [cx + H.a * wScale, hc - 6 * u],
      [cx + H.a * (wScale + 0.08), hc + H.b * dropScale],
      [cx, hc + H.b * (dropScale + 0.08)],
      [cx - H.a * (wScale + 0.08), hc + H.b * dropScale],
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
  const sideW = lerp(1.0, 0.9, Math.abs(facingX));

  switch (studio.hat) {
    case 'peci_hitam_nasional':
    case 'peci_putih_haji': {
      const fillCol = studio.hat === 'peci_putih_haji' ? '#f4f0e6' : hMain;
      const pc: P2[] = [
        [cx - 46 * sideW * u, yb + 4 * u],
        [cx - 43 * sideW * u, yb - 35 * u],
        [cx + 43 * sideW * u, yb - 35 * u],
        [cx + 46 * sideW * u, yb + 4 * u],
      ];
      p.shadedFill(pc, fillCol, shade(fillCol, 0.68), light, 46 * u);
      p.poly(pc, null, ow * 0.92);
      if (p.pass === 'cel') {
        const lineCol = studio.hat === 'peci_putih_haji' ? 'rgba(60,50,40,0.16)' : 'rgba(255,255,255,0.22)';
        p.stroke([[cx - 32 * sideW * u, yb - 28 * u], [cx + 32 * sideW * u, yb - 28 * u]], 2.2 * u, lineCol);
        p.stroke([[cx - 42 * sideW * u, yb + 1 * u], [cx + 42 * sideW * u, yb + 1 * u]], 2.0 * u, lineCol);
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
        // Diagonal batik parang lines wrapping cylinder
        for (let bx = -44; bx <= 44; bx += 14) {
          p.stroke([[cx + bx * u, yb - 34 * u], [cx + (bx + 22) * u, yb + 6 * u]], 2.4 * u, hAcc);
        }
        p.stroke([[cx - 46 * u, yb - 3 * u], [cx + 46 * u, yb - 3 * u]], 3.0 * u, shade(hMain, 0.65));
      });
      p.poly(dome, null, ow * 0.9);
      // Iconic round Javanese *mondolan* at the back of the head (visible in side/back 360°!)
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
        // Upright Bali kancut crest in center front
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
      // Trailing knot tails on side/back
      const tailX = cx - facingX * 34 * u + 22 * u;
      p.poly([[tailX, yb - 6 * u], [tailX + 20 * u, yb + 12 * u], [tailX + 8 * u, yb + 18 * u]], hMain, ow * 0.78);
      break;
    }

    case 'iket_merah_putih': {
      // Fighter headband leaving hair on top visible!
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
      // Bugis-Makassar stiff pointed horn passapu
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
      // Inner kopiah dome
      p.ell(cx, yb - 26 * u, 38 * sideW * u, 26 * u, shade(turColor, 0.92), ow * 0.85);
      // Wrapped turban coils
      p.band([[cx - 50 * u, yb - 16 * u], [cx + 50 * u, yb - 6 * u]], turColor, 18 * u, 2.2 * u, 'round');
      p.band([[cx - 49 * u, yb - 4 * u], [cx + 49 * u, yb - 15 * u]], shade(turColor, 0.95), 17 * u, 2.2 * u, 'round');
      p.band([[cx - 46 * u, yb + 2 * u], [cx + 46 * u, yb + 2 * u]], hAcc, 6 * u, 1.4 * u, 'round');
      break;
    }

    case 'kerudung_selendang': {
      // Draped Indonesian kerudung crown + side frames (outer hood behind face was already drawn cleanly!)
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
        // Forehead veil rim + left/right ear side-drapes (100% open over eyes, nose & mouth!)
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
      const shCol = hMain === '#19171E' ? '#2c4c5e' : hMain;
      if (frontCos < -0.25) {
        const backPts: P2[] = [
          [cx - H.a * 1.1, yb - 16 * u],
          [cx, yb - 34 * u],
          [cx + H.a * 1.1, yb - 16 * u],
          [cx + H.a * 1.2, hc + H.b * 1.32],
          [cx, hc + H.b * 1.42],
          [cx - H.a * 1.2, hc + H.b * 1.32],
        ];
        p.shadedFill(backPts, shCol, shade(shCol, 0.74), light, H.a * 1.1);
        p.brushInkRing(backPts, ow * 0.92, light, studio.seed + 88, 0.04);
      } else {
        // Upper forehead inner cap + open face border + chin/chest collar drape (ZERO face overlap!)
        const topCap: P2[] = [
          [cx - H.a * 1.08, yb + 4 * u],
          [cx - H.a * 1.02, yb - 22 * u],
          [cx, yb - 34 * u],
          [cx + H.a * 1.02, yb - 22 * u],
          [cx + H.a * 1.08, yb + 4 * u],
          [cx + H.a * 0.65, yb - 4 * u],
          [cx, yb - 8 * u],
          [cx - H.a * 0.65, yb - 4 * u],
        ];
        p.shadedFill(topCap, shCol, shade(shCol, 0.78), light, H.a);
        p.poly(topCap, null, ow * 0.88);
        // Side cheek borders (leave center face 100% open!)
        if (facingX < 0.78) {
          p.band([[cx - H.a * 1.02, yb + 2 * u], [cx - H.a * 0.92, hc + H.b * 0.84]], shCol, 15 * u, 2.0 * u, 'round');
        }
        if (facingX > -0.78) {
          p.band([[cx + H.a * 1.02, yb + 2 * u], [cx + H.a * 0.92, hc + H.b * 0.84]], shCol, 15 * u, 2.0 * u, 'round');
        }
        // Draped chin & neck chest triangle below chin
        const neckDrape: P2[] = [
          [cx - H.a * 0.88, hc + H.b * 0.72],
          [cx, hc + H.b * 0.96],
          [cx + H.a * 0.88, hc + H.b * 0.72],
          [cx + H.a * 0.98, hc + H.b * 1.32],
          [cx, hc + H.b * 1.48],
          [cx - H.a * 0.98, hc + H.b * 1.32],
        ];
        p.shadedFill(neckDrape, shade(shCol, 0.94), shade(shCol, 0.74), light, H.a * 0.9);
        p.poly(neckDrape, null, ow * 0.86);
        p.ell(cx + facingX * 14 * u, hc + H.b * 1.12, 4.5 * u, 4.5 * u, hAcc, 1.6 * u);
      }
      break;
    }

    case 'caping_bamboo':
    case 'straw_hat_petani': {
      const isCaping = studio.hat === 'caping_bamboo';
      if (isCaping) {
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
      // Field cap + iconic 3-panel hanging cloth neck flaps (tare) at side & back!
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
      // Gold braid trim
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
      // Forehead strap + brass lenses leaving top hair crown 100% uncovered!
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
      p.shadedFill(dome, hMain, shade(hMain, 0.72), light, 46 * u);
      p.poly(dome, null, ow * 0.9);
      p.ell(cx, yb - 38 * u, 4 * u, 3 * u, hAcc, 1.4 * u);
      if (frontCos > -0.3) {
        p.ell(cx + facingX * 34 * u, yb + 5 * u, lerp(39, 30, Math.abs(facingX)) * u, 8 * u, hAcc || shade(hMain, 0.78), ow * 0.85);
      } else {
        // Back snapback strap & cutout!
        p.ell(cx - facingX * 4 * u, yb - 4 * u, 14 * u, 7 * u, '#444444', 1.8 * u);
      }
      break;
    }

    default:
      break;
  }
}
