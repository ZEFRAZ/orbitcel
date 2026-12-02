import {
  ExpressionState,
  HandGestureId,
  JointPose,
  LipSyncVisemeId,
  PhysicsState,
  PropCustomizationState,
  PropId,
  ProportionState,
  RenderPassId,
  StudioCostumeState,
  StudioHeadShape,
  StyleState,
} from '../types/workbench';
import { drawCylindricalEars, drawDynamic2DFace } from './face2d';
import {
  BlobParams,
  CHAR_CX,
  CHAR_SOLE_Y,
  P2,
  Pen2D,
  blobPts,
  clamp,
  lerp,
  mul,
  rad,
  shade,
} from './pen2d';
import {
  CharacterKinematics25D,
  FALLBACK_PHYSICS,
  FALLBACK_PROPORTIONS,
  solveCharacterKinematics25D,
} from './rig25d';
import {
  drawHairBehindHead,
  drawHairClippedOnCranium,
  drawHatBehindHead,
  drawHatForeheadShadow,
  drawStudioHat360,
  hatCoversEarsAndNeck,
} from './studioHairHats';
import { drawPropGripClasp, drawStudioProp2D } from './studioProps';
import {
  drawStudioArm,
  drawStudioBottomGarment,
  drawStudioLeg,
  drawStudioTorsoFull,
  getStudioBodyMetrics,
} from './studioWardrobe';

export interface StudioRenderParams {
  ctx: CanvasRenderingContext2D;
  pose: JointPose;
  studio: StudioCostumeState;
  style: StyleState;
  expression: ExpressionState;
  activeProp: Exclude<PropId, 'auto'>;
  renderPass: RenderPassId;
  cameraYawDeg: number;
  cameraPitchDeg: number;
  phaseTime: number;
  blinkAmount: number;
  talkAmount: number;
  talkViseme?: LipSyncVisemeId;
  proportions?: ProportionState;
  physics?: PhysicsState;
  springLagPx?: number;
  handGestures?: { left: HandGestureId; right: HandGestureId };
  propCustom?: PropCustomizationState;
  customPropImage?: CanvasImageSource | null;
  skipProp2D?: boolean;
}

/** 9 Exact Head Superellipses with refined organic side-profile sculpting! */
function getStudioHeadBlob(shape: StudioHeadShape, seed: number, baseA: number, facingX: number): BlobParams {
  const s = seed % 2 === 0 ? 1 : -1;
  const absF = Math.abs(facingX);
  const profK = clamp((absF - 0.35) / 0.65, 0, 1);
  // In side profile, slightly slim width & soften lower jaw superellipse exponent so profile looks charming & organic!
  const profSlim = 1 - profK * 0.065;
  const asymShift = facingX * 0.075;
  switch (shape) {
    case 'round_dumpling':
      return { a: baseA * 1.07 * profSlim, b: baseA * 0.97, nTop: 2.02, nBot: lerp(2.52, 2.22, profK), egg: 0.14 * (1 - profK * 0.35), asym: asymShift, rot: rad(s * -2.2), noise: 0.005, seed };
    case 'square_jaw':
      return { a: baseA * 1.02 * profSlim, b: baseA * 0.99, nTop: 2.18, nBot: lerp(3.05, 2.38, profK), egg: 0.15 * (1 - profK * 0.45), asym: asymShift, rot: rad(s * 1.5), noise: 0.005, seed };
    case 'tall_oval':
      return { a: baseA * 0.89 * profSlim, b: baseA * 1.08, nTop: 1.94, nBot: 2.24, egg: -0.08 * (1 - profK * 0.4), asym: asymShift, rot: rad(s * 2.0), noise: 0.005, seed };
    case 'soft_pear':
      return { a: baseA * 1.02 * profSlim, b: baseA * 0.98, nTop: 1.82, nBot: lerp(2.55, 2.24, profK), egg: 0.17 * (1 - profK * 0.4), asym: asymShift, rot: rad(s * 2.2), noise: 0.005, seed };
    case 'kid_round':
      return { a: baseA * 1.09 * profSlim, b: baseA * 0.99, nTop: 1.98, nBot: 2.24, egg: 0.08, asym: asymShift, rot: rad(s * -2.5), noise: 0.005, seed };
    case 'elder_angular':
      return { a: baseA * 0.95 * profSlim, b: baseA * 0.97, nTop: 1.96, nBot: lerp(2.52, 2.28, profK), egg: -0.11 * (1 - profK * 0.35), asym: asymShift, rot: rad(s * 2.4), noise: 0.006, seed };
    case 'chibi_wide':
      return { a: baseA * 1.15 * profSlim, b: baseA * 0.92, nTop: 2.12, nBot: 2.34, egg: 0.11, asym: asymShift, rot: rad(s * -1.8), noise: 0.005, seed };
    case 'heart_slim':
      return { a: baseA * 0.94 * profSlim, b: baseA * 1.02, nTop: 2.12, nBot: 2.04, egg: -0.14 * (1 - profK * 0.35), asym: asymShift, rot: rad(s * 1.6), noise: 0.005, seed };
    case 'bean':
    default:
      return { a: baseA * profSlim, b: baseA * 0.97, nTop: 1.88, nBot: lerp(2.44, 2.20, profK), egg: 0.10 * (1 - profK * 0.4), asym: asymShift, rot: rad(s * -2.2), noise: 0.006, seed };
  }
}

/**
 * Pure Animasi Studio v4.0 360° Renderer!
 * Combines 24 independent hairstyles × 30 hats, 10 moustaches × 10 beards (jaw/lip calibrated),
 * 7 eyewear, 14 body silhouettes, 14 collars/ties, 16 torso patterns, 6×9 bottom garments,
 * 5 sleeves, 6 footwear, 16 accessories, 20 props (+ grip clasp!), and Ricks Clips cel finishes.
 */
export function renderStudioCharacter2D(params: StudioRenderParams): void {
  const {
    ctx,
    pose,
    studio,
    style,
    expression,
    activeProp,
    renderPass,
    cameraYawDeg,
    cameraPitchDeg,
    phaseTime,
    blinkAmount,
    talkAmount,
    talkViseme,
    proportions = FALLBACK_PROPORTIONS,
    physics = FALLBACK_PHYSICS,
    springLagPx = 0,
    handGestures = { left: 'relaxed', right: 'relaxed' },
    propCustom,
    customPropImage,
    skipProp2D = false,
  } = params;

  const p = new Pen2D(ctx, {
    ink: style.outlineColor,
    olScale: style.outlineThickness,
    celContrast: style.celContrast,
    pass: renderPass,
  });

  const isMannequin = studio.mannequinMode || renderPass === 'mannequin';
  const light = rad(style.sceneLightAngleDeg);
  const m = getStudioBodyMetrics(studio.bodyShape, 1.92);
  const u = 1.92 * m.scale;
  const ow = 4.9 * u;

  const baseHeadA = (studio.bodyShape === 'compact_kid' ? 54 : 50) * u * proportions.headScale;
  const headProbe = getStudioHeadBlob(studio.headShape, studio.seed, baseHeadA, 0);

  const kin = solveCharacterKinematics25D({
    pose,
    cameraYawDeg,
    cameraPitchDeg,
    legLenPx: m.legLen,
    torsoLenPx: m.torsoLen,
    armLenPx: m.armLen,
    shoulderHalfW: m.shW,
    hipHalfW: m.hipW * 0.64,
    headRy: headProbe.b,
    u,
    proportions,
    physics,
    springLagPx,
  });

  const bodyYawRad = rad(kin.bodyYawDeg);
  const bodyFrontCos = Math.cos(bodyYawRad);
  const bodyFacingX = -Math.sin(bodyYawRad);

  // 1. Contact ground shadow
  if (style.showFloorShadow && renderPass !== 'lineart' && renderPass !== 'depth') {
    const liftK = clamp(1 - Math.max(0, pose.rootY) * 0.85, 0.45, 1.1);
    ctx.save();
    ctx.fillStyle = `rgba(38, 30, 44, ${(0.24 * liftK).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(CHAR_CX, CHAR_SOLE_Y + 4 * u, 64 * u * liftK, 14 * u * liftK, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const layers: Array<{ z: number; draw: () => void }> = [];

  // Optional flowing cloak/cape
  let capeSortZ = -999;
  if (!isMannequin && (studio.bodyShape === 'cape_aristocrat' || studio.cape)) {
    capeSortZ = kin.capeDepthZ + (bodyFrontCos < -0.15 ? 42 : -42);
    const cBase = studio.cape ? studio.capeColor || shade(studio.topColor, 0.78) : shade(studio.topColor, 0.78);
    layers.push({
      z: capeSortZ,
      draw: () => {
        p.setDepth(clamp((kin.capeDepthZ + 110) / 220, 0.1, 0.95));
        const sway = Math.sin(phaseTime * Math.PI * 2) * 7 * u + kin.springLagPx * 0.9;
        const topY = kin.torsoTopY + 10 * u;
        const botY = kin.hipY + 56 * u;
        const hw = m.shW * proportions.shoulderWidth * 1.45;
        const cPts: P2[] = [
          [kin.cx - m.shW * proportions.shoulderWidth * 0.9, topY],
          [kin.cx + m.shW * proportions.shoulderWidth * 0.9, topY],
          [kin.cx + hw - bodyFacingX * 26 * u + sway, botY],
          [kin.cx - bodyFacingX * 24 * u + sway * 0.7, botY - 8 * u],
          [kin.cx - hw - bodyFacingX * 26 * u + sway, botY],
        ];
        p.shadedFill(cPts, cBase, shade(cBase, 0.65), light, hw);
        p.brushInkRing(cPts, ow * 0.92, light, studio.seed + 31, 0.04);
      },
    });
  }

  const hasSkirtOrSarung = !isMannequin && studio.bottomKind !== 'trousers' && studio.bottomKind !== 'shorts';

  // Legs + Footwear (360° depth sorted; ALWAYS stay strictly beneath cloth skirt/sarung so legs NEVER stab through fabric!)
  for (const side of ['left', 'right'] as const) {
    const leg = side === 'left' ? kin.leftLeg : kin.rightLeg;
    layers.push({
      z: hasSkirtOrSarung ? leg.z - 120 : leg.z - 42,
      draw: () => {
        p.setDepth(clamp((leg.z + 110) / 220, 0.15, 0.95));
        drawStudioLeg(p, leg, u, studio, isMannequin, kin.hipsYawDeg, kin.limbThickness);
      },
    });
  }

  // Dynamic Multi-Bone Cloth Sarung / Skirt Rig over upper legs (cleanly wraps around knees & stride with zero collision!)
  if (hasSkirtOrSarung) {
    layers.push({
      z: -8,
      draw: () => {
        p.setDepth(0.49);
        drawStudioBottomGarment({
          p,
          kin,
          m,
          studio,
          light,
          ow,
          bodyYawRad,
          facingX: bodyFacingX,
        });
      },
    });
  }

  // Main Torso + Patterns + Collars + 16 Accessories
  layers.push({
    z: 0,
    draw: () => {
      p.setDepth(0.54);
      drawStudioTorsoFull(p, kin, m, studio, isMannequin, light, ow, bodyYawRad, bodyFrontCos, bodyFacingX, proportions);
    },
  });

  // Head + 27 Hairstyles (behind + volumetric rising) + 31 Hats + 16D Face & Micro-FX
  const headZ = Math.max(26, capeSortZ > -900 && bodyFrontCos < -0.15 ? capeSortZ + 20 : 26);

  // Arms + 5 Sleeves + 6 Hand Gestures (smart 3D hand-vs-head depth sorting!)
  for (const side of ['left', 'right'] as const) {
    const arm = side === 'left' ? kin.leftArm : kin.rightArm;
    const gesture = side === 'left' ? handGestures.left : handGestures.right;
    const nearHeadY = arm.p2[1] < kin.chinY + 34 * u;
    let armSortZ = arm.z + 10;
    if (nearHeadY) {
      // Hand forward of face plane (whisper-lean, phone-call, pointing toward viewer) renders IN FRONT of chin/mouth;
      // Hand beside/behind head plane (scratch-head behind ear) stays cleanly BEHIND skull!
      armSortZ = arm.z2 > 18 ? Math.max(headZ + 6, arm.z2 + 12) : Math.min(headZ - 6, armSortZ);
    } else if (arm.z2 > 22) {
      armSortZ = Math.max(armSortZ, arm.z2 * 0.65 + 10);
    }
    layers.push({
      z: armSortZ,
      draw: () => {
        p.setDepth(clamp((arm.z + 110) / 220, 0.2, 0.98));
        drawStudioArm(p, arm, side, m.armW, u, studio, isMannequin, bodyFrontCos, kin.limbThickness, gesture);
      },
    });
  }

  layers.push({
    z: headZ,
    draw: () => {
      p.setDepth(0.76);
      drawStudioHeadFull(
        p,
        kin,
        baseHeadA,
        studio,
        expression,
        isMannequin,
        light,
        ow,
        blinkAmount,
        talkAmount,
        talkViseme,
        proportions
      );
    },
  });

  // Props + Ricks Clips Wrapped Grip Clasp (skipped when Real 3D Three.js Prop handles rendering!)
  const hasCustomImg = Boolean(propCustom?.customImageDataUrl && customPropImage);
  if (!skipProp2D && (activeProp !== 'none' || hasCustomImg)) {
    const propType: Exclude<PropId, 'auto' | 'none'> = activeProp === 'none' ? 'bambu_runcing' : activeProp;
    const basePropZ = bodyFrontCos * 72 + (propType === 'laptop' ? 18 : 24);
    const propFrontZ =
      propCustom?.layerOrder === 'front'
        ? 140
        : propCustom?.layerOrder === 'back'
          ? -140
          : basePropZ;
    layers.push({
      z: propFrontZ,
      draw: () => {
        p.setDepth(clamp((propFrontZ + 110) / 220, 0.2, 1.0));
        drawStudioProp2D({
          p,
          prop: propType,
          kin,
          accentColor: studio.hatAccent,
          phaseTime,
          propCustom,
          customImage: customPropImage,
        });
        if (!isMannequin) {
          drawPropGripClasp({
            p,
            prop: propType,
            kin,
            handColor: studio.gloves ? studio.gloveColor : studio.skinColor,
            propCustom,
            hasCustomImage: hasCustomImg,
          });
        }
      },
    });
  }

  layers.sort((a, b) => a.z - b.z);
  for (const l of layers) l.draw();
}

function drawStudioHeadFull(
  p: Pen2D,
  kin: CharacterKinematics25D,
  baseHeadA: number,
  studio: StudioCostumeState,
  expression: ExpressionState,
  isMannequin: boolean,
  light: number,
  ow: number,
  blinkAmount: number,
  talkAmount: number,
  talkViseme: LipSyncVisemeId | undefined,
  proportions: ProportionState
): void {
  const u = kin.u;
  const g = p.g;
  const cx = kin.cx;
  const chinY = kin.chinY;
  const hc = kin.headCenterY;
  const yawRad = rad(kin.headYawDeg);
  const frontCos = Math.cos(yawRad);
  const facingX = -Math.sin(yawRad);

  g.save();
  if (Math.abs(kin.bodyTiltDeg) > 0.05) {
    g.translate(cx, kin.hipY);
    g.rotate(rad(kin.bodyTiltDeg));
    g.translate(-cx, -kin.hipY);
  }
  if (Math.abs(kin.headTiltDeg) > 0.05) {
    g.translate(cx, chinY);
    g.rotate(rad(kin.headTiltDeg));
    g.translate(-cx, -chinY);
  }

  const rawH = getStudioHeadBlob(studio.headShape, studio.seed, baseHeadA, facingX);
  const H: BlobParams = { ...rawH, a: rawH.a * kin.squashX, b: rawH.b * kin.stretchY };
  const headPts = blobPts(cx, hc, H, 72);
  const skinCol = isMannequin ? '#e8dccb' : studio.skinColor;
  const neckW = 14 * u * clamp(0.6 + proportions.limbThickness * 0.4, 0.78, 1.25);

  // Grounded neck column
  p.shapedLimbSeg([cx, kin.torsoTopY + 8 * u], [cx, hc + H.b * 0.72], neckW, neckW * 0.93, isMannequin ? '#c98261' : skinCol, u);

  // Trailing headgear silhouettes BEHIND head/ears (sorban tail, hijab hood, kerudung back drape!)
  if (!isMannequin) {
    drawHatBehindHead({ p, studio, cx, hc, H, u, ow, light, facingX, frontCos });
  }

  // Outer hair silhouettes BEHIND cranium (when in front/side OR back long drape)
  if (!isMannequin && (frontCos >= -0.25 || studio.hairStyle === 'long_straight_flow' || studio.hairStyle === 'long_wavy_flow' || studio.hairStyle === 'hime_straight' || studio.hairStyle === 'twin_braids_desa' || studio.hairStyle === 'curly_bob' || studio.hairStyle === 'romantic_curls' || studio.hairStyle === 'afro_natural' || studio.hairStyle === 'wild_scientist' || studio.hairStyle === 'bob_cut_bangs')) {
    drawHairBehindHead({ p, studio, cx, hc, H, u, ow, light, facingX, frontCos, springLagPx: kin.springLagPx });
  }

  // Behind-head cylindrical ears
  drawCylindricalEars({
    p,
    cx,
    cy: hc,
    headRx: H.a,
    headRy: H.b,
    u,
    ow,
    yawDeg: kin.headYawDeg,
    skinColor: skinCol,
    layer: 'behind',
    suppressed: !isMannequin && hatCoversEarsAndNeck(studio.hat),
  });

  // Head skin base + cel crescent + Ricks Clips lit-edge rim highlight + optional dread shadow
  p.shadedFill(headPts, skinCol, mul(skinCol, [0.89, 0.82, 0.85]), light, H.a, 0.42, 0.98, 1.24);
  if (p.pass === 'cel' && !isMannequin) {
    p.clip(headPts, () => {
      g.save();
      g.strokeStyle = 'rgba(255, 250, 238, 0.22)';
      g.lineWidth = 4.2 * u;
      g.beginPath();
      g.arc(cx + Math.cos(light) * 4 * u, hc + Math.sin(light) * 4 * u, H.a * 0.92, light - 0.85, light + 0.85);
      g.stroke();
      if (expression.fx.gloomLines || expression.preset === 'jaw_drop' || expression.preset === 'nervous') {
        const dreadGrad = g.createLinearGradient(0, hc - H.b, 0, hc);
        dreadGrad.addColorStop(0, 'rgba(38, 30, 56, 0.24)');
        dreadGrad.addColorStop(1, 'rgba(38, 30, 56, 0)');
        g.fillStyle = dreadGrad;
        g.fillRect(cx - H.a * 1.2, hc - H.b, H.a * 2.4, H.b);
      }
      g.restore();
    });
  }

  // Variable-width plum head outline (drawn BEFORE volumetric hair so hair rises proudly ABOVE & OUTSIDE skull!)
  p.brushInkRing(headPts, ow * 1.06, light, studio.seed + 3, 0.06);

  // TRUE VOLUMETRIC 360° HAIR (Rises ABOVE & OUTSIDE head outline instead of flatly slicing into skull!)
  if (!isMannequin) {
    drawHairClippedOnCranium({ p, studio, headPts, cx, hc, H, u, ow, light, facingX, frontCos });
    drawHatForeheadShadow({ p, hat: studio.hat, headPts, cx, hc, H, u, light, frontCos });
  }

  // Face or Mannequin crosshairs
  if (isMannequin) {
    if (frontCos > -0.2 && p.pass !== 'depth') {
      const fx = cx + facingX * H.a * 0.65;
      p.stroke([[fx, hc - H.b * 0.88], [fx, hc + H.b * 0.88]], 2.2 * u, 'rgba(65,52,44,0.68)');
      p.stroke([[cx - H.a * 0.88, hc + 2 * u], [cx + H.a * 0.88, hc + 2 * u]], 2.2 * u, 'rgba(65,52,44,0.68)');
    }
  } else {
    const fCol = studio.syncFacialHairColor ? studio.hairColor : studio.facialHairColor;
    drawDynamic2DFace({
      p,
      cx,
      cy: hc,
      headRx: H.a,
      headRy: H.b,
      u,
      yawDeg: kin.headYawDeg,
      expr: expression,
      blink: blinkAmount,
      talk: talkAmount,
      talkViseme,
      skinColor: skinCol,
      eyewear: studio.eyewear,
      moustache: studio.moustache,
      beard: studio.beard,
      facialHairColor: fCol,
      springLagPx: kin.springLagPx,
      plesterPipi: studio.plesterPipi,
      tahiLalat: studio.tahiLalat,
      keriputUsia: studio.keriputUsia,
      kantungMata: studio.kantungMata,
      bintikStubble: studio.bintikStubble,
      buluMata: studio.buluMata,
      pipiGembung: studio.pipiGembung,
    });
  }

  // Front-layer cylindrical near ear (visible in 3/4 -> 90° profile)
  drawCylindricalEars({
    p,
    cx,
    cy: hc,
    headRx: H.a,
    headRy: H.b,
    u,
    ow,
    yawDeg: kin.headYawDeg,
    skinColor: skinCol,
    layer: 'front',
    suppressed: !isMannequin && hatCoversEarsAndNeck(studio.hat),
  });

  // Back-view ponytails / buns / braids sit IN FRONT of cranium when turned `115°..180°`!
  if (
    !isMannequin &&
    frontCos < -0.25 &&
    (studio.hairStyle === 'ponytail_high' || studio.hairStyle === 'konde_klasik' || studio.hairStyle === 'sanggul_kamboja')
  ) {
    drawHairBehindHead({ p, studio, cx, hc, H, u, ow, light, facingX, frontCos, springLagPx: kin.springLagPx });
  }

  // 30 Independent Hats (cleanly layered on crown!)
  if (!isMannequin) {
    drawStudioHat360({ p, studio, cx, hc, H, u, ow, light, facingX, frontCos });
  }

  g.restore();
}
