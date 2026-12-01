import { PropCustomizationState, PropId } from '../types/workbench';
import { P2, Pen2D, clamp, lerp, rad, rrect, shade } from './pen2d';
import { CharacterKinematics25D } from './rig25d';

function isHandShaftProp(prop: Exclude<PropId, 'auto' | 'none'>): boolean {
  switch (prop) {
    case 'bambu_runcing':
    case 'bendera_indonesia':
    case 'keris_hunus':
    case 'sword':
    case 'tombak_nusantara':
    case 'magnifying_glass':
    case 'spyglass_brass':
    case 'lantern_oil':
    case 'bottle':
    case 'senter_ronda':
    case 'tongkat_kakek':
      return true;
    default:
      return false;
  }
}

/**
 * Ricks Clips Wrapped Grip Clasp: draws 3 curled finger beads over the prop handle so hands
 * visibly clasp *around* shafts (`bambu_runcing`, `keris_hunus`, `sword`, `bendera_indonesia`, etc.)!
 */
export function drawPropGripClasp(opts: {
  p: Pen2D;
  prop: Exclude<PropId, 'auto' | 'none'>;
  kin: CharacterKinematics25D;
  handColor: string;
  propCustom?: PropCustomizationState;
  hasCustomImage?: boolean;
}): void {
  const { p, prop, kin, handColor, propCustom, hasCustomImage } = opts;
  if (hasCustomImage || !isHandShaftProp(prop)) return;
  const slot = propCustom?.attachSlot ?? 'rightHand';
  if (slot !== 'rightHand' && slot !== 'leftHand') return;
  if (propCustom && (Math.abs(propCustom.offsetX) > 12 || Math.abs(propCustom.offsetY) > 12)) return;

  const u = kin.u;
  const hand = slot === 'leftHand' ? kin.leftArm.p2 : kin.rightArm.p2;
  const elbow = slot === 'leftHand' ? kin.leftArm.p1 : kin.rightArm.p1;
  const dx = hand[0] - elbow[0];
  const dy = hand[1] - elbow[1];
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;

  for (const offset of [-4, 0, 4]) {
    p.ell(hand[0] + ux * offset * u, hand[1] + uy * offset * u, 4.4 * u, 3.0 * u, handColor, 1.9 * u);
  }
}

/**
 * Draws all 20 Studio 2D Props (Nusantara, 1945, Historical, Academic & Everyday Props)
 * plus custom uploaded PNG/SVG sprites with full attach-slot & transform support!
 */
export function drawStudioProp2D(opts: {
  p: Pen2D;
  prop: Exclude<PropId, 'auto' | 'none'>;
  kin: CharacterKinematics25D;
  accentColor: string;
  phaseTime: number;
  propCustom?: PropCustomizationState;
  customImage?: CanvasImageSource | null;
}): void {
  const { p, prop, kin, accentColor, phaseTime, propCustom, customImage } = opts;
  const u = kin.u;
  const lHand = kin.leftArm.p2;
  const rHand = kin.rightArm.p2;

  const slot = propCustom?.attachSlot ?? 'rightHand';
  let anchor: P2 = rHand;
  if (slot === 'leftHand') anchor = lHand;
  else if (slot === 'head') anchor = [kin.cx, kin.headCenterY - 22 * u];
  else if (slot === 'torso') anchor = [kin.cx, (kin.torsoTopY + kin.hipY) * 0.5];
  else if (slot === 'back') anchor = [kin.cx - Math.sin(kin.camYawRad) * 28 * u, (kin.torsoTopY + kin.hipY) * 0.48];

  const hasCustomTransform =
    Boolean(propCustom) &&
    (propCustom!.offsetX !== 0 ||
      propCustom!.offsetY !== 0 ||
      propCustom!.rotationDeg !== 0 ||
      Math.abs(propCustom!.scale - 1) > 0.01 ||
      propCustom!.flipX ||
      slot !== 'rightHand');

  const g = p.g;
  const applyAnchorTransform = (basePt: P2) => {
    if (!propCustom) return;
    g.translate(basePt[0] + propCustom.offsetX * u * 0.6, basePt[1] + propCustom.offsetY * u * 0.6);
    if (Math.abs(propCustom.rotationDeg) > 0.1) g.rotate(rad(propCustom.rotationDeg));
    g.scale(propCustom.flipX ? -propCustom.scale : propCustom.scale, propCustom.scale);
    g.translate(-basePt[0], -basePt[1]);
  };

  if (propCustom?.customImageDataUrl && customImage) {
    g.save();
    applyAnchorTransform(anchor);
    const iw = (customImage as { width?: number }).width || 120;
    const ih = (customImage as { height?: number }).height || 120;
    const maxDim = Math.max(iw, ih, 1);
    const targetSize = 110 * u;
    const drawW = (iw / maxDim) * targetSize;
    const drawH = (ih / maxDim) * targetSize;
    if (p.pass === 'depth') {
      p.poly(rrect(anchor[0] - drawW * 0.5, anchor[1] - drawH * 0.5, anchor[0] + drawW * 0.5, anchor[1] + drawH * 0.5, 4 * u), p.depthGray, 0);
    } else {
      g.drawImage(customImage, anchor[0] - drawW * 0.5, anchor[1] - drawH * 0.5, drawW, drawH);
    }
    g.restore();
    return;
  }

  g.save();
  const isTwoHand = prop === 'crate' || prop === 'staff' || prop === 'laptop' || prop === 'tea_tray';
  if (hasCustomTransform && !isTwoHand) {
    if (slot === 'leftHand') {
      g.translate(lHand[0] - rHand[0], lHand[1] - rHand[1]);
    } else if (slot !== 'rightHand') {
      g.translate(anchor[0] - rHand[0], anchor[1] - rHand[1]);
    }
    applyAnchorTransform(rHand);
  } else if (hasCustomTransform) {
    applyAnchorTransform([(lHand[0] + rHand[0]) * 0.5, (lHand[1] + rHand[1]) * 0.5]);
  }

  const foreAng = Math.atan2(rHand[1] - kin.rightArm.p1[1], rHand[0] - kin.rightArm.p1[0]);

  if (prop === 'bambu_runcing') {
    // Classic 1945 sharpened bamboo spear + red-white ribbon fluttering at top!
    const a: P2 = [rHand[0] - 8 * u, rHand[1] + 84 * u];
    const tipBase: P2 = [rHand[0] + 10 * u, rHand[1] - 122 * u];
    const tipEnd: P2 = [rHand[0] + 14 * u, rHand[1] - 166 * u];
    p.band([a, tipBase], '#b59449', 9.5 * u, 2.3 * u, 'butt');
    for (const seg of [0.22, 0.48, 0.74]) {
      const sx = lerp(a[0], tipBase[0], seg);
      const sy = lerp(a[1], tipBase[1], seg);
      p.stroke([[sx - 6 * u, sy], [sx + 6 * u, sy]], 2.2 * u, '#6e5624');
    }
    p.poly([[tipBase[0] - 5 * u, tipBase[1]], [tipBase[0] + 5 * u, tipBase[1]], tipEnd], '#dfca8a', 2.4 * u);
    const wave = Math.sin(phaseTime * Math.PI * 4) * 5 * u;
    p.poly([[tipBase[0], tipBase[1] + 10 * u], [tipBase[0] - 34 * u, tipBase[1] + 14 * u + wave], [tipBase[0] - 28 * u, tipBase[1] + 24 * u + wave], [tipBase[0], tipBase[1] + 19 * u]], '#d92626', 1.8 * u);
    p.poly([[tipBase[0], tipBase[1] + 19 * u], [tipBase[0] - 28 * u, tipBase[1] + 24 * u + wave], [tipBase[0] - 26 * u, tipBase[1] + 32 * u + wave], [tipBase[0], tipBase[1] + 27 * u]], '#faf8f2', 1.8 * u);
    g.restore();
    return;
  }

  if (prop === 'bendera_indonesia') {
    const base: P2 = [rHand[0], rHand[1] + 76 * u];
    const top: P2 = [rHand[0] + 4 * u, rHand[1] - 164 * u];
    p.band([base, top], '#8c6240', 8 * u, 2.2 * u, 'round');
    p.dot(top[0], top[1], 5.5 * u, '#f2c84b');
    const fW = 92 * u;
    const fH = 54 * u;
    const w = Math.sin(phaseTime * Math.PI * 2) * 6 * u;
    p.poly([[top[0], top[1] + 6 * u], [top[0] - fW, top[1] + 8 * u + w], [top[0] - fW, top[1] + 6 * u + fH * 0.5 + w], [top[0], top[1] + 6 * u + fH * 0.5]], '#d62828', 2.2 * u);
    p.poly([[top[0], top[1] + 6 * u + fH * 0.5], [top[0] - fW, top[1] + 6 * u + fH * 0.5 + w], [top[0] - fW, top[1] + 8 * u + fH + w], [top[0], top[1] + 6 * u + fH]], '#faf8f2', 2.2 * u);
    g.restore();
    return;
  }

  if (prop === 'naskah_proklamasi' || prop === 'scroll_perkamen') {
    const px = rHand[0] - 12 * u;
    const py = rHand[1] - 24 * u;
    const isScroll = prop === 'scroll_perkamen';
    p.poly(
      rrect(px - 22 * u, py - 30 * u, px + 22 * u, py + 24 * u, isScroll ? 6 * u : 2 * u),
      '#f8f1dc',
      2.6 * u
    );
    for (let y = -18; y <= 14; y += 9) {
      p.stroke([[px - 14 * u, py + y * u], [px + (y === 14 ? 4 : 14) * u, py + y * u]], 2.0 * u, '#4b3f36');
    }
    if (isScroll) {
      p.ell(px, py - 30 * u, 25 * u, 5 * u, '#e8dcc0', 2.0 * u);
      p.ell(px, py + 24 * u, 25 * u, 5 * u, '#e8dcc0', 2.0 * u);
    }
    g.restore();
    return;
  }

  if (prop === 'keris_hunus') {
    const ang = foreAng - 0.35;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const nx = -uy;
    const ny = ux;
    const base: P2 = [rHand[0] - ux * 16 * u, rHand[1] - uy * 16 * u];
    const guard: P2 = [rHand[0] + ux * 14 * u, rHand[1] + uy * 14 * u];
    const bladePtsL: P2[] = [];
    const bladePtsR: P2[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const dist = 14 + t * 105;
      const luk = Math.sin(t * Math.PI * 5) * (1 - t * 0.5) * 6.5;
      const halfW = lerp(7.5, 1.5, t);
      bladePtsL.push([rHand[0] + ux * dist * u + nx * (luk + halfW) * u, rHand[1] + uy * dist * u + ny * (luk + halfW) * u]);
      bladePtsR.unshift([rHand[0] + ux * dist * u + nx * (luk - halfW) * u, rHand[1] + uy * dist * u + ny * (luk - halfW) * u]);
    }
    p.poly([...bladePtsL, ...bladePtsR], '#8a919e', 2.6 * u);
    p.band([base, guard], '#6b4228', 8.5 * u, 2.0 * u, 'round');
    p.poly([[guard[0] - nx * 16 * u, guard[1] - ny * 16 * u], [guard[0] + ux * 8 * u, guard[1] + uy * 8 * u], [guard[0] + nx * 14 * u, guard[1] + ny * 14 * u]], '#e8c060', 2.0 * u);
    g.restore();
    return;
  }

  if (prop === 'tombak_nusantara') {
    const a: P2 = [rHand[0] - 10 * u, rHand[1] + 92 * u];
    const headBase: P2 = [rHand[0] + 10 * u, rHand[1] - 118 * u];
    const headTip: P2 = [rHand[0] + 14 * u, rHand[1] - 172 * u];
    p.band([a, headBase], '#5c3c24', 9.0 * u, 2.3 * u, 'round');
    p.ell(headBase[0], headBase[1] + 10 * u, 11 * u, 8 * u, '#d62828', 1.8 * u);
    p.poly(
      [
        headBase,
        [headBase[0] - 13 * u, headBase[1] - 24 * u],
        headTip,
        [headBase[0] + 13 * u, headBase[1] - 24 * u],
      ],
      '#d5dde8',
      2.6 * u
    );
    g.restore();
    return;
  }

  if (prop === 'magnifying_glass') {
    const ang = foreAng - 0.5;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const gx = rHand[0] + ux * 38 * u;
    const gy = rHand[1] + uy * 38 * u;
    p.band([[rHand[0] - ux * 12 * u, rHand[1] - uy * 12 * u], [rHand[0] + ux * 18 * u, rHand[1] + uy * 18 * u]], '#5a3a26', 8 * u, 2.0 * u, 'round');
    p.ell(gx, gy, 21 * u, 21 * u, '#d4a64a', 2.6 * u);
    p.ell(gx, gy, 15 * u, 15 * u, p.pass === 'lineart' ? null : 'rgba(180,234,255,0.48)', 2.0 * u);
    if (p.pass === 'cel') p.arc(gx, gy, 10 * u, 10 * u, 205, 290, 2.6 * u, '#ffffff');
    g.restore();
    return;
  }

  if (prop === 'spyglass_brass') {
    const ang = foreAng - 0.15;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    for (const [s, len, w, col] of [
      [-10, 26, 9.5, '#6b4428'],
      [14, 24, 12.5, '#d6a84a'],
      [36, 22, 15.5, '#e8bf60'],
    ] as const) {
      p.band(
        [
          [rHand[0] + ux * s * u, rHand[1] + uy * s * u],
          [rHand[0] + ux * (s + len) * u, rHand[1] + uy * (s + len) * u],
        ],
        col,
        w * u,
        2.0 * u,
        'butt'
      );
    }
    g.restore();
    return;
  }

  if (prop === 'lantern_oil') {
    const lx = rHand[0];
    const ly = rHand[1] + 22 * u;
    p.arc(lx, ly - 18 * u, 12 * u, 12 * u, 180, 360, 2.4 * u);
    p.poly(rrect(lx - 14 * u, ly - 16 * u, lx + 14 * u, ly + 18 * u, 4 * u), '#fff0a8', 2.4 * u);
    p.ell(lx, ly + 1 * u, 6 * u, 9 * u, '#ff9f2e', 0);
    p.poly(rrect(lx - 16 * u, ly - 22 * u, lx + 16 * u, ly - 14 * u, 3 * u), '#464a54', 2.2 * u);
    p.poly(rrect(lx - 17 * u, ly + 16 * u, lx + 17 * u, ly + 24 * u, 3 * u), '#464a54', 2.2 * u);
    g.restore();
    return;
  }

  if (prop === 'kitab_tua') {
    const bx = rHand[0] - 4 * u;
    const by = rHand[1] - 6 * u;
    p.poly(rrect(bx - 22 * u, by - 28 * u, bx + 22 * u, by + 28 * u, 4 * u), '#2f5e42', 2.8 * u);
    p.poly(rrect(bx - 16 * u, by - 21 * u, bx + 16 * u, by + 21 * u, 2 * u), shade('#2f5e42', 0.88), 1.8 * u, );
    p.stroke([[bx - 10 * u, by], [bx + 10 * u, by]], 2.4 * u, '#f2c84b');
    p.band([[bx - 22 * u, by - 24 * u], [bx - 22 * u, by + 24 * u]], '#f2c84b', 4 * u, 1.4 * u);
    g.restore();
    return;
  }

  if (prop === 'tea_tray') {
    const midX = (lHand[0] + rHand[0]) * 0.5;
    const midY = (lHand[1] + rHand[1]) * 0.5 - 6 * u;
    const w = clamp(Math.abs(lHand[0] - rHand[0]) + 14 * u, 74 * u, 108 * u);
    p.ell(midX, midY + 4 * u, w * 0.52, 13 * u, '#8c5e3a', 2.8 * u);
    p.ell(midX - 14 * u, midY - 14 * u, 16 * u, 14 * u, '#faf7f0', 2.4 * u);
    p.poly(rrect(midX - 20 * u, midY - 30 * u, midX - 8 * u, midY - 24 * u, 2 * u), '#558b6e', 2.0 * u);
    p.poly(rrect(midX + 14 * u, midY - 12 * u, midX + 30 * u, midY + 2 * u, 3 * u), '#faf7f0', 2.2 * u);
    g.restore();
    return;
  }

  if (prop === 'crate') {
    const midX = (lHand[0] + rHand[0]) * 0.5;
    const midY = (lHand[1] + rHand[1]) * 0.5 - 10 * u;
    const w = clamp(Math.abs(lHand[0] - rHand[0]) + 10 * u, 68 * u, 96 * u);
    const h = 64 * u;
    const sideShift = -Math.sin(kin.camYawRad) * 20 * u;
    if (Math.abs(sideShift) > 4 * u) {
      const sx = sideShift > 0 ? midX - w * 0.5 : midX + w * 0.5;
      p.poly([[sx, midY - h * 0.5], [sx - sideShift, midY - h * 0.44], [sx - sideShift, midY + h * 0.44], [sx, midY + h * 0.5]], '#b88f5c', 2.8 * u);
    }
    p.poly(rrect(midX - w * 0.5, midY - h * 0.5, midX + w * 0.5, midY + h * 0.5, 6 * u), '#dcb884', 3.4 * u);
    p.stroke([[midX - w * 0.46, midY], [midX + w * 0.46, midY]], 2.2 * u);
    p.band([[midX - w * 0.4, midY + h * 0.36], [midX + w * 0.4, midY - h * 0.36]], '#c79d68', 11 * u, 2.0 * u);
    g.restore();
    return;
  }

  if (prop === 'staff') {
    const dx = lHand[0] - rHand[0];
    const dy = lHand[1] - rHand[1];
    const len = Math.hypot(dx, dy);
    const ux = len > 8 ? dx / len : 0.72;
    const uy = len > 8 ? dy / len : -0.69;
    const mid: P2 = [(lHand[0] + rHand[0]) * 0.5, (lHand[1] + rHand[1]) * 0.5];
    const half = 155 * u;
    const a: P2 = [mid[0] - ux * half, mid[1] - uy * half];
    const b: P2 = [mid[0] + ux * half, mid[1] + uy * half];
    p.band([a, b], '#8c6240', 11 * u, 2.6 * u, 'round');
    p.band([[mid[0] - ux * 36 * u, mid[1] - uy * 36 * u], [mid[0] + ux * 36 * u, mid[1] + uy * 36 * u]], '#593c29', 13 * u, 2.2 * u, 'butt');
    p.band([a, [a[0] + ux * 22 * u, a[1] + uy * 22 * u]], '#b8bec9', 13 * u, 2.4 * u, 'round');
    p.band([[b[0] - ux * 22 * u, b[1] - uy * 22 * u], b], '#b8bec9', 13 * u, 2.4 * u, 'round');
    g.restore();
    return;
  }

  if (prop === 'sword') {
    const ang = foreAng - 0.35;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const nx = -uy;
    const ny = ux;
    const tip: P2 = [rHand[0] + ux * 155 * u, rHand[1] + uy * 155 * u];
    const base: P2 = [rHand[0] - ux * 26 * u, rHand[1] - uy * 26 * u];
    const guard: P2 = [rHand[0] + ux * 16 * u, rHand[1] + uy * 16 * u];
    p.poly(
      [
        [guard[0] + nx * 9 * u, guard[1] + ny * 9 * u],
        [rHand[0] + ux * 132 * u + nx * 7 * u, rHand[1] + uy * 132 * u + ny * 7 * u],
        tip,
        [rHand[0] + ux * 132 * u - nx * 7 * u, rHand[1] + uy * 132 * u - ny * 7 * u],
        [guard[0] - nx * 9 * u, guard[1] - ny * 9 * u],
      ],
      '#cfd6e0',
      3.0 * u
    );
    p.band([base, guard], '#5d3e2b', 9 * u, 2.2 * u, 'round');
    p.dot(base[0], base[1], 7 * u, accentColor);
    p.band([[guard[0] - nx * 24 * u, guard[1] - ny * 24 * u], [guard[0] + nx * 24 * u, guard[1] + ny * 24 * u]], accentColor, 9 * u, 2.3 * u, 'round');
    g.restore();
    return;
  }

  if (prop === 'bottle') {
    const bx = rHand[0];
    const by = rHand[1] - 18 * u;
    p.ell(bx, by, 18 * u, 20 * u, '#56c7b8', 2.8 * u);
    p.dot(bx - 5 * u, by - 5 * u, 4 * u, '#e8fffb');
    p.poly(rrect(bx - 7 * u, by - 32 * u, bx + 7 * u, by - 17 * u, 3 * u), '#dce8ee', 2.4 * u);
    p.poly(rrect(bx - 5.5 * u, by - 40 * u, bx + 5.5 * u, by - 31 * u, 2 * u), '#9c6c46', 2.2 * u);
    g.restore();
    return;
  }

  if (prop === 'phone') {
    const px = rHand[0] - 4 * u;
    const py = rHand[1] - 12 * u;
    p.poly(rrect(px - 10 * u, py - 21 * u, px + 10 * u, py + 18 * u, 4 * u), '#343a47', 2.6 * u);
    p.poly(rrect(px - 7.5 * u, py - 17 * u, px + 7.5 * u, py + 13 * u, 2 * u), '#87c9e8', 0);
    g.restore();
    return;
  }

  if (prop === 'notebook') {
    const bx = lHand[0];
    const by = lHand[1] - 4 * u;
    p.poly(rrect(bx - 30 * u, by - 20 * u, bx + 30 * u, by + 20 * u, 4 * u), '#6b4935', 2.8 * u);
    p.poly(rrect(bx - 26 * u, by - 16 * u, bx + 26 * u, by + 16 * u, 2 * u), '#faf3e3', 2.0 * u);
    p.stroke([[bx, by - 16 * u], [bx, by + 16 * u]], 2.0 * u);
    const rx = rHand[0];
    const ry = rHand[1];
    p.stroke([[rx - 14 * u, ry + 12 * u], [rx + 18 * u, ry - 26 * u]], 3.2 * u);
    p.ell(rx + 18 * u, ry - 30 * u, 13 * u, 6 * u, '#faf6ee', 2.2 * u, 0, 360, -48);
    g.restore();
    return;
  }

  if (prop === 'senter_ronda') {
    const sx = rHand[0];
    const sy = rHand[1];
    p.poly(rrect(sx - 8 * u, sy - 20 * u, sx + 8 * u, sy + 18 * u, 3 * u), '#2a2e38', 2.4 * u);
    p.poly([[sx - 14 * u, sy - 34 * u], [sx + 14 * u, sy - 34 * u], [sx + 9 * u, sy - 18 * u], [sx - 9 * u, sy - 18 * u]], '#424a58', 2.4 * u);
    p.poly(rrect(sx - 12 * u, sy - 39 * u, sx + 12 * u, sy - 32 * u, 2 * u), '#ffe46b', 2.0 * u);
    g.restore();
    return;
  }

  if (prop === 'tongkat_kakek') {
    const tx = rHand[0];
    const ty = rHand[1];
    p.band([[tx, ty], [tx, kin.soleY - 2 * u]], '#7a4a24', 9.5 * u, 2.4 * u, 'round');
    p.arc(tx + 14 * u, ty + 2 * u, 14 * u, 14 * u, 180, 360, 9.5 * u, '#7a4a24');
    p.arc(tx + 14 * u, ty + 2 * u, 14 * u, 14 * u, 180, 360, 2.2 * u);
    g.restore();
    return;
  }

  if (prop === 'amplop_tebal') {
    const ex = rHand[0];
    const ey = rHand[1] - 4 * u;
    p.poly(rrect(ex - 26 * u, ey - 17 * u, ex + 26 * u, ey + 17 * u, 3 * u), '#e8c474', 2.6 * u);
    p.stroke([[ex - 25 * u, ey - 15 * u], [ex, ey + 2 * u], [ex + 25 * u, ey - 15 * u]], 2.2 * u);
    p.ell(ex, ey + 2 * u, 7.5 * u, 7.5 * u, '#c9743e', 2.0 * u);
    g.restore();
    return;
  }

  if (prop === 'rengginang') {
    const rx = rHand[0];
    const ry = rHand[1] - 12 * u;
    p.ell(rx, ry, 25 * u, 23 * u, '#dca032', 2.8 * u);
    if (p.pass !== 'depth' && p.pass !== 'lineart') {
      const pts: Array<[number, number, number]> = [
        [-11, -9, 25], [4, -12, -35], [13, -3, 15], [-13, 3, -20], [0, -1, 40],
        [9, 9, -45], [-6, 11, 30], [-2, 6, -10], [11, -11, 60],
      ];
      for (const [dx, dy, ang] of pts) {
        p.ell(rx + dx * u, ry + dy * u, 5.5 * u, 2.8 * u, '#f6e4a4', 1.1 * u, 0, 360, ang);
      }
    }
    g.restore();
    return;
  }

  if (prop === 'laptop') {
    const handsMidX = (lHand[0] + rHand[0]) * 0.5;
    const frontShiftX = -Math.sin(kin.camYawRad) * 58 * u;
    const dx = lerp(kin.cx + frontShiftX, handsMidX, 0.55);
    const deskY = Math.max(kin.hipY - 30 * u, (lHand[1] + rHand[1]) * 0.5 + 8 * u);
    const deskW = lerp(164, 118, Math.abs(Math.sin(kin.camYawRad))) * u;
    p.band([[dx - deskW * 0.42, deskY + 10 * u], [dx - deskW * 0.42, kin.soleY - 4 * u]], '#75533a', 10 * u, 2.4 * u);
    p.band([[dx + deskW * 0.42, deskY + 10 * u], [dx + deskW * 0.42, kin.soleY - 4 * u]], '#75533a', 10 * u, 2.4 * u);
    p.poly(rrect(dx - deskW * 0.5, deskY - 8 * u, dx + deskW * 0.5, deskY + 12 * u, 5 * u), '#b0845a', 3.2 * u);
    const lw = deskW * 0.56;
    p.poly(rrect(dx - lw * 0.5, deskY - 16 * u, dx + lw * 0.5, deskY - 6 * u, 3 * u), '#b5bcc7', 2.6 * u);
    p.poly(rrect(dx - lw * 0.46, deskY - 72 * u, dx + lw * 0.46, deskY - 15 * u, 5 * u), '#9aa3b2', 3.0 * u);
    if (Math.cos(kin.camYawRad) < 0.2) {
      p.poly(rrect(dx - lw * 0.4, deskY - 66 * u, dx + lw * 0.4, deskY - 21 * u, 3 * u), '#252d3c', 1.8 * u);
      p.stroke([[dx - lw * 0.28, deskY - 52 * u], [dx + lw * 0.14, deskY - 52 * u]], 3.2 * u, '#e7be7c');
      p.stroke([[dx - lw * 0.28, deskY - 40 * u], [dx + lw * 0.24, deskY - 40 * u]], 3.2 * u, '#8fc5e8');
      p.stroke([[dx - lw * 0.28, deskY - 29 * u], [dx + lw * 0.08, deskY - 29 * u]], 3.2 * u, '#9cd89a');
    } else {
      p.dot(dx, deskY - 44 * u, 6 * u, shade('#d9e0ea', 0.95));
    }
  }
  g.restore();
}

