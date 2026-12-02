import { WorkbenchState } from '../types/workbench';

/**
 * Exports active Pure Animasi Studio configuration directly into a ready-to-paste `CharacterSpec`
 * object compatible with `ANIMASI_2d_3d/src/character_library/charEngine.ts`!
 */
export function buildRemotionCharacterSpec(state: WorkbenchState): Record<string, unknown> {
  const s = state.studio;

  const id =
    (state.characterName || 'character')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'orbitcel_char';

  const beardOrMoustache =
    s.beard === 'long_ulama' || s.beard === 'bushy_full'
      ? 'bushy_white_beard'
      : s.beard === 'royal_trim' || s.beard === 'van_dyke' || s.beard === 'goatee_pointed'
        ? 'royal_trim_beard'
        : s.beard === 'mutton_chops'
          ? 'sideburns_1815'
          : s.moustache === 'handlebar_curled' || s.moustache === 'walrus_thick'
            ? 'handlebar_white'
            : s.moustache !== 'none'
              ? 'curled_black'
              : 'none';

  return {
    id,
    name: state.characterName,
    subtitle: state.characterSubtitle,
    seed: s.seed,
    scale: Number(((state.proportions.legLength + state.proportions.torsoLength) * 0.5).toFixed(2)),
    headShape: s.headShape,
    bodyShape: s.bodyShape,
    skin: s.skinColor,
    ears: true,
    hairUnder: s.hairStyle,
    hairColor: s.hairColor,
    hat: s.hat,
    hatColor: s.hatColor,
    hatAccent: s.hatAccent,
    facialHair: beardOrMoustache,
    facialHairColor: s.syncFacialHairColor ? s.hairColor : s.facialHairColor,
    eyeStyle:
      state.expression.eyeShape === 'wide'
        ? 'wide_shock'
        : state.expression.eyeShape === 'happy'
          ? 'happy_arc'
          : 'lidded',
    mouthStyle:
      state.expression.mouthShape === 'smile' || state.expression.mouthShape === 'grin'
        ? 'big_grin'
        : state.expression.mouthShape === 'open-o'
          ? 'shock_O'
          : 'neutral_smirk',
    glasses: s.eyewear === 'none' ? undefined : s.eyewear,
    topColor: s.topColor,
    secondaryColor: s.secondaryColor,
    bottomColor: s.bottomColor,
    bottomKind: s.bottomKind,
    bottomPattern: s.bottomPattern,
    footwearColor: s.footwearColor,
    footwearKind: s.footwearKind,
    sleeveKind: s.sleeveKind === 'bare' ? 'bare_muscular' : s.sleeveKind,
    gloveColor: s.gloves ? s.gloveColor : undefined,
    torsoPattern: s.torsoPattern,
    vestOpen: s.vestOpen || undefined,
    doubleBreasted: s.doubleBreasted || undefined,
    epaulets: s.epaulets || undefined,
    suspendersColor: s.suspenders ? s.hatAccent : undefined,
    scarfColor: s.scarf ? '#c83434' : undefined,
    sashColor: s.waistSash ? s.hatAccent : undefined,
    ropeBelt: s.ropeBelt || undefined,
    kerisHilt: s.kerisHilt || undefined,
    pocketWatch: s.pocketWatch || undefined,
    diagonalTenunShawl: s.diagonalShawl || undefined,
    shawlColor: s.shoulderShawl ? s.secondaryColor : undefined,
    apronColor: s.apron ? (s.torsoPattern === 'daster_bunga' ? '#4aa873' : '#f2ede0') : undefined,
    furCollar: s.furCollar || undefined,
    capeColor: s.cape ? s.capeColor : undefined,
    slingBasket: s.slingBag || undefined,
    handukBahu: s.handukBahu || undefined,
    selempangHansip: s.selempangHansip || undefined,
    plesterPipi: s.plesterPipi || undefined,
    tahiLalat: s.tahiLalat || undefined,
    keriputUsia: s.keriputUsia || undefined,
    kantungMata: s.kantungMata || undefined,
    bintikStubble: s.bintikStubble || undefined,
    buluMata: s.buluMata || undefined,
    pipiGembung: s.pipiGembung || undefined,
    chestText: s.chestText?.trim() || undefined,
    hatText: s.hatText?.trim() || undefined,
    cravat: s.collarTie === 'none' ? undefined : s.collarTie,
    armPose: 'relaxed_stand',
  };
}

export function generateRemotionCharacterSpecCode(
  state: WorkbenchState,
  spriteBaseName?: string
): string {
  const spec = buildRemotionCharacterSpec(state);
  const clean = Object.fromEntries(Object.entries(spec).filter(([, v]) => v !== undefined));
  const id = String(spec.id).toUpperCase();
  const spriteSection = spriteBaseName
    ? `\nexport const ${id}_SPRITE = {\n  sheetSrc: 'orbitcel/${spriteBaseName}.png',\n  manifestSrc: 'orbitcel/${spriteBaseName}.json',\n  columns: ${state.exportSettings.spriteCols},\n  frameCount: ${state.exportSettings.spriteFrames},\n  fps: ${state.exportSettings.videoFps},\n} as const;\n`
    : '';
  return `// Diekspor otomatis dari ORBITCEL v6.1 → siap dipakai di ANIMASI_2d_3d\nexport const ${id}_SPEC = ${JSON.stringify(
    clean,
    null,
    2
  )} as const;\n${spriteSection}`;
}

/**
 * Generates a drop-in 60 FPS Remotion Component (`OrbitcelActor.tsx`) that plays ORBITCEL Sprite Sheets
 * cleanly inside BOTH 2D Remotion Compositions AND 3D Three.js / React-Three-Fiber scenes!
 */
export function generateRemotionOrbitcelActorCode(exampleBaseName = 'orbitcel_karakter_walk_16f'): string {
  return `import React from 'react';
import { staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

export interface OrbitcelActorProps {
  /** Path relatif di dalam folder public/, misal: "orbitcel/${exampleBaseName}.png" */
  sheetSrc: string;
  /** Jumlah kolom pada grid sprite sheet (cek file .json hasil ekspor) */
  columns: number;
  /** Jumlah total frame dalam sprite sheet */
  frameCount: number;
  /** FPS playback animasi sprite (default 24 atau 60 FPS agar sinkron dengan komposisi) */
  animFps?: number;
  /** Ukuran lebar/tinggi tampilan karakter (px) */
  size?: number;
  /** Posisi X/Y & flip horizontal */
  x?: number;
  y?: number;
  flipX?: boolean;
  scale?: number;
  loop?: boolean;
}

/**
 * Drop-in Remotion 60 FPS 2D Actor untuk Sprite Sheet hasil ORBITCEL v5.0!
 * Contoh pakai di scene video ANIMASI_2d_3d:
 *
 *   <OrbitcelActor
 *     sheetSrc="orbitcel/${exampleBaseName}.png"
 *     columns={4}
 *     frameCount={16}
 *     animFps={24}
 *     size={420}
 *     x={320}
 *     y={540}
 *   />
 */
export const OrbitcelActor: React.FC<OrbitcelActorProps> = ({
  sheetSrc,
  columns,
  frameCount,
  animFps = 24,
  size = 420,
  x = 0,
  y = 0,
  flipX = false,
  scale = 1,
  loop = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const rows = Math.max(1, Math.ceil(frameCount / Math.max(1, columns)));
  const rawIdx = Math.floor((frame / Math.max(1, fps)) * animFps);
  const idx = loop
    ? ((rawIdx % frameCount) + frameCount) % frameCount
    : Math.min(frameCount - 1, Math.max(0, rawIdx));

  const col = idx % columns;
  const row = Math.floor(idx / columns);

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        transform: \`translate(-50%, -100%) scale(\${flipX ? -scale : scale}, \${scale})\`,
        backgroundImage: \`url(\${staticFile(sheetSrc)})\`,
        backgroundSize: \`\${columns * 100}% \${rows * 100}%\`,
        backgroundPosition: \`\${columns > 1 ? (col / (columns - 1)) * 100 : 0}% \${
          rows > 1 ? (row / (rows - 1)) * 100 : 0
        }%\`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'auto',
        pointerEvents: 'none',
      }}
    />
  );
};
`;
}

/**
 * Generates a drop-in Remotion 6-Viseme Lip-Sync Actor (`OrbitcelLipSyncActor.tsx`)
 * that swaps cleanly between M / A / I / U / E / O mouth frames in dialogue scenes!
 */
export function generateRemotionLipSyncActorCode(exampleBaseName = 'orbitcel_karakter_lipsync_6viseme_0deg'): string {
  return `import React from 'react';
import { staticFile } from 'remotion';

export type OrbitcelVisemeCode = 'M' | 'A' | 'I' | 'U' | 'E' | 'O';
const VISEME_INDEX: Record<OrbitcelVisemeCode, number> = { M: 0, A: 1, I: 2, U: 3, E: 4, O: 5 };

export interface OrbitcelLipSyncActorProps {
  /** Path relatif di public/, misal: "orbitcel/${exampleBaseName}.png" */
  sheetSrc: string;
  /** Kode viseme aktif ("M" | "A" | "I" | "U" | "E" | "O") atau indeks 0..5 */
  viseme: OrbitcelVisemeCode | number;
  size?: number;
  x?: number;
  y?: number;
  flipX?: boolean;
  scale?: number;
}

export const OrbitcelLipSyncActor: React.FC<OrbitcelLipSyncActorProps> = ({
  sheetSrc,
  viseme,
  size = 420,
  x = 0,
  y = 0,
  flipX = false,
  scale = 1,
}) => {
  const idx = typeof viseme === 'number' ? Math.max(0, Math.min(5, Math.floor(viseme))) : (VISEME_INDEX[viseme] ?? 0);
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        transform: \`translate(-50%, -100%) scale(\${flipX ? -scale : scale}, \${scale})\`,
        backgroundImage: \`url(\${staticFile(sheetSrc)})\`,
        backgroundSize: '600% 100%',
        backgroundPosition: \`\${(idx / 5) * 100}% 0%\`,
        backgroundRepeat: 'no-repeat',
        pointerEvents: 'none',
      }}
    />
  );
};
`;
}

/**
 * Generates a drop-in Three.js 360° Multi-Angle Billboard helper (`OrbitcelBillboard3D.ts`)
 * for 3D Three.js scenes inside `ANIMASI_2d_3d`! Automatically swaps sprite atlas row (`0..7`)
 * according to the live 3D camera angle around the character at 60 FPS!
 */
export function generateOrbitcelBillboard3DCode(exampleAtlasBase = 'orbitcel_karakter_walk_360atlas_8x12'): string {
  return `import * as THREE from 'three';

export interface OrbitcelBillboard3DOptions {
  /** URL / staticFile path ke atlas 8-sudut, misal staticFile('orbitcel/${exampleAtlasBase}.png') */
  atlasUrl: string;
  /** Jumlah kolom animasi per sudut (default 8–16, cek file .json hasil ekspor) */
  columns: number;
  /** Jumlah baris sudut (default 8 sudut: 0°, 45°, 90°, 135°, 180°, -135°, -90°, -45°) */
  angleRows?: number;
  /** Tinggi karakter di dunia Three.js (meter/unit, default 2.2) */
  height?: number;
  /** Arah hadap karakter di dunia 3D (radian, 0 = menghadap +Z) */
  facingYawRad?: number;
}

export interface OrbitcelBillboard3DHandle {
  mesh: THREE.Mesh;
  texture: THREE.Texture;
  /** Panggil tiap frame (60 FPS) dengan posisi kamera 3D aktif & waktu/frame animasi! */
  update: (camera: THREE.Camera, animFrameIndex: number, actorFacingYawRad?: number) => void;
  dispose: () => void;
}

/**
 * Drop-in Three.js 360° 2.5D Cel Character Billboard untuk scene 3D di ANIMASI_2d_3d!
 * Kamera 3D bebas berputar 360° mengelilingi karakter — baris sudut otomatis berganti mulus!
 */
export function createOrbitcelBillboard3D(opts: OrbitcelBillboard3DOptions): OrbitcelBillboard3DHandle {
  const cols = Math.max(1, opts.columns);
  const rows = opts.angleRows ?? 8;
  const height = opts.height ?? 2.2;
  let facingYaw = opts.facingYawRad ?? 0;

  const loader = new THREE.TextureLoader();
  const texture = loader.load(opts.atlasUrl);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.repeat.set(1 / cols, 1 / rows);

  const geo = new THREE.PlaneGeometry(height, height);
  geo.translate(0, height * 0.5, 0);

  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.02,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  const camPos = new THREE.Vector3();
  const actorPos = new THREE.Vector3();

  return {
    mesh,
    texture,
    update(camera: THREE.Camera, animFrameIndex: number, actorFacingYawRad?: number) {
      if (actorFacingYawRad !== undefined) facingYaw = actorFacingYawRad;
      camera.getWorldPosition(camPos);
      mesh.getWorldPosition(actorPos);

      // Cylindrical billboard menghadap kamera di sumbu Y
      const dx = camPos.x - actorPos.x;
      const dz = camPos.z - actorPos.z;
      const viewYaw = Math.atan2(dx, dz);
      mesh.rotation.set(0, viewYaw, 0);

      // Pilih baris sudut 0..7 berdasarkan sudut relatif kamera vs hadap karakter
      let relDeg = THREE.MathUtils.radToDeg(viewYaw - facingYaw);
      relDeg = ((relDeg % 360) + 360) % 360; // 0..360
      const rowIdx = Math.round(relDeg / (360 / rows)) % rows;
      const colIdx = ((Math.floor(animFrameIndex) % cols) + cols) % cols;

      texture.offset.set(colIdx / cols, 1 - (rowIdx + 1) / rows);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      texture.dispose();
    },
  };
}
`;
}
