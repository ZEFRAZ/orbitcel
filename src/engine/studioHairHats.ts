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
    const bunX = cx - facingX * H.a * (frontCos < -0.25 ? 0.25 : 0.78);
    const bunY = covered ? hc + H.b * 0.34 : lerp(crown + 18 * u, hc - 4 * u, smoothstep(-0.1, 0.8, -frontCos));
    const bunRx = (hs === 'konde_klasik' ? 27 : 25) * u;
    const bunRy = (hs === 'konde_klasik' ? 21 : 20) * u;
    p.ell(bunX, bunY, bunRx, bunRy, hCol, ow * 0.88);
    if (p.pass === 'cel') {
      p.arc(bunX, bunY - 2 * u, bunRx * 0.65, bunRy * 0.55, 200, 340, 3.0 * u, 'rgba(255,255,255,0.2)');
    }
    const pinCol = studio.hatAccent || '#f2c85b';
    p.stroke([[bunX - 24 * u, bunY - 11 * u], [bunX + 30 * u, bunY + 11 * u]], 2.8 * u, pinCol);
    p.dot(bunX + 32 * u, bunY + 12 * u, 4.2 * u, pinCol);
    if (hs === 'sanggul_kamboja') {
      const fx = bunX - 18 * u;
      const fy = bunY + 5 * u;
      p.ell(fx, fy, 9.5 * u, 9.5 * u, '#fffaf0', 2.0 * u);
      p.dot(fx, fy, 3.8 * u, '#f1c40f');
    }
  }
}

/**
 * TRUE CONTINUOUS 360° CRANIUM-CLIPPED HAIRSTYLE RENDERER (`0.000px` outside head outline!).
 * - Zero hard pop between front, 3/4, side profile (`90°`), 3/4 back (`142°`), and back (`180°`).
 * - At side profile (`90°`), wraps the ENTIRE back skull down to the nape with crisp tapered sideburns
 *   and forward-directional bangs/pompadour/spikes facing `facingX`!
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
  const crownTop = hc - H.b * 1.38;

  const absF = Math.abs(facingX);
  const faceDir = facingX >= 0 ? 1 : -1; // +1 = looking screen-right, -1 = looking screen-left
  const backDir = -faceDir;              // direction of the back of the head (occiput/nape)

  // True 3D cylindrical head yaw angle `0..π` (0° = front, 90° = exact side profile, 180° = back)
  const absYawRad = Math.atan2(absF, frontCos);
  const sideCover = smoothstep(rad(14), rad(86), absYawRad);
  const backBlend = smoothstep(rad(96), rad(150), absYawRad);
  const isFadeCut = hs === 'buzz_military' || hs === 'undercut_modern';
  const napeY = isFadeCut ? hc + H.b * 0.54 : hs === 'short_pixie' ? hc + H.b * 0.64 : hc + H.b * 0.76;

  // EXACT 3D cylindrical projection of temple hairline (alpha = 93° from nose):
  // 0° -> +1.00*H.a (outside face!), 22° -> +0.94*H.a, 38° -> +0.82*H.a (completely clear of eyes & blush!),
  // 68° -> +0.42*H.a, 90° -> +0.05*H.a (right beside front edge of ear!), 112° -> -0.33*H.a, 180° -> -1.00*H.a!
  const templeProj = Math.sin(rad(93) - absYawRad);
  const earCanalX = cx + backDir * H.a * Math.sin(rad(100) - absYawRad);

  p.clip(headPts, () => {
    // Special case: Balding Professor (horseshoe fringe smoothly orbiting from temples to full back!)
    if (hs === 'balding_professor') {
      const topFringeY = hc - H.b * 0.14;
      if (absYawRad > rad(42)) {
        const wrapStartX = cx + backDir * H.a * clamp(templeProj, -1.35, 1.15);
        const startX = lerp(wrapStartX, cx + faceDir * H.a * 1.35, backBlend);
        const endX = cx + backDir * H.a * 1.35;
        const pts: P2[] = [
          [startX, topFringeY],
          [endX, topFringeY],
          [endX, napeY],
          [(startX + endX) * 0.5, napeY + 7 * u],
          [startX, napeY - 4 * u],
        ];
        p.poly(pts, hCol, 0);
        p.stroke([[startX, topFringeY], [endX, topFringeY]], 2.8 * u);
      }
      if (backBlend < 0.85) {
        for (const s of [-1, 1] as const) {
          if (facingX * s > 0.72) continue;
          const tx = lerp(cx + s * H.a * 0.90, earCanalX + backDir * 8 * u, s === backDir ? sideCover * 0.85 : 0);
          p.ell(tx, hc - 2 * u, 21 * u, 25 * u, hCol, 2.4 * u);
        }
      }
      return;
    }

    // 1. DIRECTIONAL FRONT HAIRLINE & STYLED BANGS (Drawn BEFORE back-of-skull mass so turning past 90° naturally occludes bangs!)
    if (backBlend < 0.94) {
      const fShift = facingX * H.a * 0.48;
      const rimCap = covered ? hatRimY + 10 * u : hc - H.b * 0.28;
      const frontX = cx + faceDir * H.a * 1.35;
      const rearX = absYawRad > rad(14) ? cx + backDir * H.a * clamp(templeProj + 0.08, -1.2, 1.35) : cx + backDir * H.a * 1.35;
      const xL = Math.min(frontX, rearX);
      const xR = Math.max(frontX, rearX);

      const drawForeheadCap = (bottomContour: P2[]) => {
        const pts: P2[] = [
          [xL, crownTop],
          [xR, crownTop],
          ...bottomContour,
        ];
        p.poly(pts, hCol, 0);
        p.stroke(bottomContour, 3.1 * u);
      };

      const orderDir = (ptsFromFaceToBack: P2[]): P2[] => {
        return faceDir > 0 ? ptsFromFaceToBack : [...ptsFromFaceToBack].reverse();
      };

      if (hs === 'buzz_military') {
        const ly = covered ? hatRimY + 1 * u : hc - H.b * 0.46;
        drawForeheadCap(
          orderDir([
            [frontX, ly + 8 * u],
            [cx + faceDir * H.a * 0.64, ly],
            [cx + fShift * 0.5, ly + 3 * u],
            [rearX, ly + 10 * u],
          ])
        );
      } else if (hs === 'bob_cut_bangs' || hs === 'hime_straight') {
        const by = covered ? Math.max(hatRimY + 7 * u, hc - H.b * 0.26) : hc - H.b * 0.25;
        drawForeheadCap(
          orderDir([
            [frontX, by + 16 * u],
            [cx + fShift + faceDir * 24 * u, by],
            [cx + fShift, by + 4 * u],
            [cx + fShift + backDir * 26 * u, by + 2 * u],
            [rearX, hc + H.b * 0.34],
          ])
        );
        if (p.pass === 'cel' && !covered) {
          p.arc(cx + fShift * 0.6, by - 11 * u, H.a * 0.48, 11 * u, 200, 340, 3.8 * u, 'rgba(255,255,255,0.2)');
        }
      } else if (hs === 'middle_part_curtain' || hs === 'twin_braids_desa' || hs === 'long_straight_flow') {
        const peakY = covered ? rimCap - 12 * u : hc - H.b * 0.48;
        const dipY = hc - H.b * 0.14;
        const partX = cx + fShift;
        drawForeheadCap(
          orderDir([
            [frontX, dipY + 10 * u],
            [lerp(frontX, partX, 0.52), dipY + 4 * u],
            [partX, peakY],
            [lerp(partX, rearX, 0.58), dipY],
            [rearX, dipY + 16 * u],
          ])
        );
      } else if (hs === 'spiky_energetic' || hs === 'tousled_poet' || hs === 'wild_scientist') {
        const drop = hs === 'spiky_energetic' ? 24 * u : 19 * u;
        const baseY = covered ? rimCap - 4 * u : hc - H.b * 0.34;
        const fMid = cx + fShift;
        drawForeheadCap(
          orderDir([
            [frontX, baseY + 6 * u],
            [fMid + faceDir * 22 * u, baseY + drop * 0.85],
            [fMid + faceDir * 10 * u, baseY - 4 * u],
            [fMid, baseY + drop],
            [fMid + backDir * 14 * u, baseY - 5 * u],
            [fMid + backDir * 28 * u, baseY + drop * 0.65],
            [rearX, baseY + 14 * u],
          ])
        );
      } else if (hs === 'romantic_curls' || hs === 'curly_bob' || hs === 'afro_natural' || hs === 'long_wavy_flow' || hs === 'wavy_nusantara') {
        const scY = covered ? rimCap - 4 * u : hc - H.b * 0.31;
        const fMid = cx + fShift;
        drawForeheadCap(
          orderDir([
            [frontX, scY + 4 * u],
            [fMid + faceDir * 24 * u, scY + 13 * u],
            [fMid + faceDir * 8 * u, scY - 2 * u],
            [fMid + backDir * 6 * u, scY + 15 * u],
            [fMid + backDir * 22 * u, scY - 2 * u],
            [rearX, scY + 14 * u],
          ])
        );
        if (p.pass === 'cel' && !covered) {
          p.arc(cx + fShift * 0.5, hc - H.b * 0.36, H.a * 0.50, H.b * 0.30, 210, 330, 4.0 * u, 'rgba(255,255,255,0.18)');
        }
      } else if (hs === 'widows_peak') {
        const ly = covered ? rimCap - 6 * u : hc - H.b * 0.44;
        const peakX = cx + fShift;
        drawForeheadCap(
          orderDir([
            [frontX, ly + 4 * u],
            [lerp(frontX, peakX, 0.5), ly],
            [peakX, ly + 24 * u],
            [lerp(peakX, rearX, 0.55), ly],
            [rearX, ly + 12 * u],
          ])
        );
      } else {
        const partX = clamp(cx - 12 * u + facingX * 30 * u, cx - H.a * 0.72, cx + H.a * 0.72);
        const waveLift = hs === 'slick_pompadour' ? -10 * u : hs === 'short_pixie' ? 6 * u : 0;
        drawForeheadCap(
          orderDir([
            [frontX, hc - 20 * u + waveLift],
            [lerp(frontX, partX, 0.55), hc - 34 * u + waveLift],
            [partX, hc - 44 * u + waveLift],
            [lerp(partX, rearX, 0.5), hc - 30 * u + waveLift],
            [rearX, hc - 14 * u + waveLift],
          ])
        );
        if (p.pass === 'cel' && !covered) {
          p.arc(cx + facingX * 10 * u, hc - H.b * 0.35, H.a * 0.52, H.b * 0.32, 210, 330, 4.2 * u, 'rgba(255,255,255,0.18)');
        }
      }
    }

    // 2. TRUE 3D CYLINDRICAL BACK-OF-SKULL + CURVED SIDEBURN + EAR-WRAP MASS
    // Naturally sweeps over and cleanly occludes front bangs as head turns from 90° → 180°!
    if (absYawRad > rad(10)) {
      const rawTempleX = cx + backDir * H.a * templeProj;
      const templeX = lerp(rawTempleX, cx + faceDir * H.a * 1.38, backBlend);

      const sbTipX = lerp(rawTempleX + faceDir * 2.5 * u, cx + faceDir * H.a * 1.38, backBlend);
      const sbTipY = hc + (isFadeCut ? 6 * u : 13 * u);
      const earArchY = hc - 14 * u;
      const earBackX = lerp(rawTempleX + backDir * 14 * u, cx + faceDir * H.a * 1.38, backBlend);
      const napeFrontX = lerp(rawTempleX + backDir * 22 * u, cx + faceDir * H.a * 1.38, backBlend);

      const earWrapCurve = curve(
        [sbTipX, sbTipY],
        [earBackX, hc + 18 * u],
        [napeFrontX, napeY],
        6
      );

      const backHairPts: P2[] = [
        [cx + backDir * H.a * 1.38, crownTop],
        [templeX, crownTop],
        [templeX, earArchY],
        [sbTipX, sbTipY],
        ...earWrapCurve,
        [cx + backDir * H.a * 1.38, napeY],
      ];
      p.poly(backHairPts, hCol, 0);

      if (isFadeCut && p.pass !== 'depth') {
        p.poly(
          [
            [cx + backDir * H.a * 1.36, napeY - 14 * u],
            [napeFrontX, napeY - 14 * u],
            [napeFrontX, napeY],
            [cx + backDir * H.a * 1.36, napeY],
          ],
          hShad,
          0
        );
      }

      p.stroke(
        [
          [templeX, earArchY],
          [sbTipX, sbTipY],
          ...earWrapCurve,
          [cx + backDir * H.a * 1.18, napeY],
        ],
        2.7 * u
      );

      if (p.pass === 'cel' && backBlend > 0.35 && !covered) {
        p.arc(cx + backDir * 6 * u * (1 - backBlend), hc - H.b * 0.18, H.a * 0.58, H.b * 0.42, 205, 335, 4.6 * u, 'rgba(255,255,255,0.16)');
      }
    }
  });

  // 3. TOP EXTERNAL CROWN VOLUME (Sculpted curved silhouettes rotating smoothly with facingX!)
  if (!covered) {
    if (hs === 'slick_pompadour') {
      // Smooth curved organic Elvis/1950s pompadour crest blending seamlessly into crown (no boxy trapezoid!)
      const dir = absF < 0.15 ? 1 : faceDir;
      const tipX = cx + facingX * H.a * 0.88 + (absF < 0.15 ? 20 * u : 0);
      const backX = cx - facingX * H.a * 0.52 - (absF < 0.15 ? 26 * u : 0);
      const baseY = hc - H.b * 0.84;
      const crestY = hc - H.b * 1.24;
      const topArc = curve(
        [backX, baseY + 2 * u],
        [lerp(backX, tipX, 0.55) + dir * 10 * u, crestY - 8 * u],
        [tipX + dir * 8 * absF * u, crestY + 12 * u],
        10
      );
      const frontCurl = curve(
        [tipX + dir * 8 * absF * u, crestY + 12 * u],
        [tipX + dir * 12 * absF * u, baseY + 2 * u],
        [lerp(backX, tipX, 0.72), baseY + 6 * u],
        6
      );
      const pomPts: P2[] = [...topArc, ...frontCurl, [backX, baseY + 4 * u]];
      p.poly(pomPts, hCol, 0);
      p.stroke([...topArc, ...frontCurl], 3.0 * u);
      if (p.pass === 'cel') {
        const hiArc = curve(
          [lerp(backX, tipX, 0.22), crestY + 12 * u],
          [lerp(backX, tipX, 0.56), crestY + 2 * u],
          [lerp(backX, tipX, 0.85), crestY + 11 * u],
          6
        );
        p.stroke(hiArc, 2.8 * u, 'rgba(255,255,255,0.22)');
      }
    } else if (hs === 'spiky_energetic') {
      // Dynamic curved spikes seamlessly rooted in the crown (zero floating dark seam!)
      const cyCrown = hc - H.b * 0.88;
      const sweep = -facingX * 16 * u;
      const spikeOutline: P2[] = [
        [cx - 32 * u, cyCrown + 4 * u],
        [cx - 24 * u + sweep, cyCrown - 22 * u],
        [cx - 8 * u + sweep * 0.5, cyCrown - 4 * u],
        [cx + 6 * u + sweep, cyCrown - 28 * u],
        [cx + 18 * u + sweep * 0.4, cyCrown - 3 * u],
        [cx + 34 * u + sweep * 0.8, cyCrown - 18 * u],
        [cx + 32 * u, cyCrown + 6 * u],
      ];
      p.poly([...spikeOutline, [cx, cyCrown + 14 * u]], hCol, 0);
      p.stroke(spikeOutline, 3.0 * u);
    } else if (hs === 'wavy_nusantara' || hs === 'tousled_poet') {
      // Sculpted soft flowing crown wave rooted seamlessly into the head outline!
      const dir = absF < 0.15 ? 1 : faceDir;
      const baseY = hc - H.b * 0.84;
      const startX = cx - dir * 18 * u;
      const tipX = cx + dir * 24 * u;
      const waveTop = curve([startX, baseY + 2 * u], [cx + dir * 4 * u, baseY - 22 * u], [tipX, baseY - 10 * u], 8);
      const waveBot = curve([tipX, baseY - 10 * u], [cx + dir * 16 * u, baseY - 2 * u], [cx + dir * 8 * u, baseY + 6 * u], 5);
      p.poly([...waveTop, ...waveBot, [startX, baseY + 6 * u]], hCol, 0);
      p.stroke([...waveTop, ...waveBot], 2.7 * u);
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
  const sideW = lerp(1.0, 0.94, Math.abs(facingX));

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
        if (facingX < 0.78) {
          p.band([[cx - H.a * 1.02, yb + 2 * u], [cx - H.a * 0.92, hc + H.b * 0.84]], shCol, 15 * u, 2.0 * u, 'round');
        }
        if (facingX > -0.78) {
          p.band([[cx + H.a * 1.02, yb + 2 * u], [cx + H.a * 0.92, hc + H.b * 0.84]], shCol, 15 * u, 2.0 * u, 'round');
        }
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
