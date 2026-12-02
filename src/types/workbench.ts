export type InspectorTab = 'costume' | 'motion' | 'pose' | 'expression' | 'export';

export type StudioHeadShape =
  | 'bean'
  | 'round_dumpling'
  | 'square_jaw'
  | 'tall_oval'
  | 'soft_pear'
  | 'kid_round'
  | 'elder_angular'
  | 'chibi_wide'
  | 'heart_slim';

export type StudioBodyShape =
  | 'athletic'
  | 'slim_tailored'
  | 'broad_v_chest'
  | 'stout_barrel'
  | 'kebaya_sarung'
  | 'beskap_jawa'
  | 'baju_kurung'
  | 'aline_gown'
  | 'tall_gaunt'
  | 'cape_aristocrat'
  | 'hoodie_modern'
  | 'workwear_overall'
  | 'hunched_elder'
  | 'compact_kid';

export type StudioHairStyle =
  | 'none'
  | 'parted_1945'
  | 'slick_pompadour'
  | 'wavy_nusantara'
  | 'tousled_poet'
  | 'romantic_curls'
  | 'middle_part_curtain'
  | 'spiky_energetic'
  | 'buzz_military'
  | 'undercut_modern'
  | 'widows_peak'
  | 'balding_professor'
  | 'wild_scientist'
  | 'afro_natural'
  | 'short_pixie'
  | 'bob_cut_bangs'
  | 'curly_bob'
  | 'hime_straight'
  | 'long_straight_flow'
  | 'long_wavy_flow'
  | 'ponytail_high'
  | 'twin_braids_desa'
  | 'konde_klasik'
  | 'sanggul_kamboja'
  | 'mohawk_punk'
  | 'keriting_oma'
  | 'dimas_messy';

export type StudioHatKind =
  | 'none'
  | 'peci_hitam_nasional'
  | 'peci_putih_haji'
  | 'blangkon_jawa'
  | 'udeng_batik'
  | 'udeng_bali_putih'
  | 'iket_sunda'
  | 'iket_merah_putih'
  | 'sapu_sumbawa'
  | 'destar_sultanate'
  | 'passapu_pelaut'
  | 'meukeutop_aceh'
  | 'mahkota_sultan'
  | 'sorban_ulama'
  | 'kerudung_selendang'
  | 'hijab_modern'
  | 'caping_bamboo'
  | 'straw_hat_petani'
  | 'deerstalker_tweed'
  | 'flatcap_newsboy'
  | 'fedora_1945'
  | 'truce_officer'
  | 'cap_lapangan_tare'
  | 'pith_helmet_colonial'
  | 'bicorne_1811'
  | 'dutch_hat_1596'
  | 'tophat_classic'
  | 'knit_beanie'
  | 'goggles_forehead'
  | 'baseball_cap'
  | 'topi_hansip';

export type StudioMoustacheKind =
  | 'none'
  | 'thin_pencil'
  | 'chevron_bapak'
  | 'handlebar_curled'
  | 'walrus_thick'
  | 'chaplin_square'
  | 'regency_split'
  | 'dandy_twirl'
  | 'droopy_nusantara'
  | 'stubble_upper';

export type StudioBeardKind =
  | 'none'
  | 'soul_patch'
  | 'goatee_pointed'
  | 'chin_strap'
  | 'van_dyke'
  | 'royal_trim'
  | 'short_boxed'
  | 'bushy_full'
  | 'long_ulama'
  | 'mutton_chops';

export type StudioEyewearKind =
  | 'none'
  | 'round_glasses'
  | 'brass_antique'
  | 'rect_modern'
  | 'half_rim_professor'
  | 'sunglasses_dark'
  | 'gold_monocle';

export type StudioCollarTieKind =
  | 'none'
  | 'open_shirt_collar'
  | 'mandarin_koko'
  | 'safari_lapel'
  | 'kebaya_v_lapel'
  | 'tie_classic_dark'
  | 'tie_classic_red'
  | 'tie_striped_slim'
  | 'bowtie_formal'
  | 'ribbon_crosstie'
  | 'poet_cravat_white'
  | 'ascot_silk'
  | 'puritan_wide_collar'
  | 'ruff_pleated_1596';

export type StudioTorsoPattern =
  | 'none'
  | 'lurik_stripes'
  | 'sailor_stripes'
  | 'pinstripe_suit'
  | 'plaid_flannel'
  | 'tweed_herringbone'
  | 'batik_parang'
  | 'batik_kawung'
  | 'batik_megamendung'
  | 'tenun_ikat'
  | 'songket_gold'
  | 'aceh_embroidery'
  | 'floral_kebaya'
  | 'military_safari'
  | 'knit_sweater'
  | 'patchwork_folk'
  | 'koko_bordir'
  | 'daster_bunga'
  | 'kaos_petir'
  | 'jaket_wartawan'
  | 'cardigan_nenek';

export type StudioBottomKind =
  | 'trousers'
  | 'shorts'
  | 'sarung_panjang'
  | 'sarung_setengah'
  | 'rok_aline'
  | 'rok_span';

export type StudioBottomPattern =
  | 'none'
  | 'tenun_ikat'
  | 'saput_poleng'
  | 'batik_parang'
  | 'batik_kawung'
  | 'songket_emas'
  | 'lurik_vertikal'
  | 'pinstripe'
  | 'plaid_tartan'
  | 'sarung_kotak_rt';

export type StudioSleeveKind =
  | 'clothed'
  | 'rolled_cuff'
  | 'short_sleeve'
  | 'puffed_regency'
  | 'bare';

export type StudioFootwearKind =
  | 'pantofel'
  | 'boots_tall'
  | 'boots_ankle'
  | 'sandals_strap'
  | 'sandal_jepit'
  | 'clogs_kayu'
  | 'barefoot';

export type PropId =
  | 'auto'
  | 'none'
  | 'bambu_runcing'
  | 'bendera_indonesia'
  | 'naskah_proklamasi'
  | 'keris_hunus'
  | 'sword'
  | 'staff'
  | 'tombak_nusantara'
  | 'magnifying_glass'
  | 'spyglass_brass'
  | 'lantern_oil'
  | 'kitab_tua'
  | 'notebook'
  | 'scroll_perkamen'
  | 'crate'
  | 'tea_tray'
  | 'bottle'
  | 'phone'
  | 'laptop'
  | 'senter_ronda'
  | 'tongkat_kakek'
  | 'amplop_tebal'
  | 'rengginang';

export type StudioPresetId =
  | 'soekarno_1945'
  | 'hatta_1945'
  | 'sayuti_melik'
  | 'bm_diah_1945'
  | 'fatmawati_1945'
  | 'pejuang_bambu'
  | 'prof_arka'
  | 'ibu_kartika'
  | 'raden_wijaya_jawa'
  | 'teuku_aceh'
  | 'ulama_nusantara'
  | 'damar_sumbawa'
  | 'petani_desa'
  | 'pedagang_pasar'
  | 'senopati_jaya'
  | 'kapten_cornelis'
  | 'gubernur_1811'
  | 'prajurit_1914'
  | 'sutradara_modern'
  | 'siswi_kreatif'
  | 'mbah_karto'
  | 'pak_haji_rt'
  | 'ibu_warung_rt'
  | 'pak_hansip'
  | 'kevin_bising'
  | 'oma_lily'
  | 'dimas_wartawan'
  | 'ibu_gamis_hijab';

export interface StudioCostumeState {
  presetId: StudioPresetId;
  headShape: StudioHeadShape;
  bodyShape: StudioBodyShape;
  hairStyle: StudioHairStyle;
  hat: StudioHatKind;
  skinColor: string;
  hairColor: string;
  facialHairColor: string;
  syncFacialHairColor: boolean;
  topColor: string;
  secondaryColor: string;
  bottomColor: string;
  footwearColor: string;
  hatColor: string;
  hatAccent: string;
  torsoPattern: StudioTorsoPattern;
  bottomKind: StudioBottomKind;
  bottomPattern: StudioBottomPattern;
  collarTie: StudioCollarTieKind;
  sleeveKind: StudioSleeveKind;
  footwearKind: StudioFootwearKind;
  eyewear: StudioEyewearKind;
  moustache: StudioMoustacheKind;
  beard: StudioBeardKind;
  gloves: boolean;
  gloveColor: string;
  vestOpen: boolean;
  doubleBreasted: boolean;
  epaulets: boolean;
  chestPocket: boolean;
  suspenders: boolean;
  waistSash: boolean;
  ropeBelt: boolean;
  kerisHilt: boolean;
  pocketWatch: boolean;
  diagonalShawl: boolean;
  shoulderShawl: boolean;
  scarf: boolean;
  furCollar: boolean;
  apron: boolean;
  cape: boolean;
  slingBag: boolean;
  handukBahu?: boolean;
  selempangHansip?: boolean;
  plesterPipi?: boolean;
  tahiLalat?: boolean;
  keriputUsia?: boolean;
  kantungMata?: boolean;
  bintikStubble?: boolean;
  buluMata?: boolean;
  pipiGembung?: boolean;
  chestText?: string;
  hatText?: string;
  capeColor: string;
  prop: PropId;
  mannequinMode: boolean;
  seed: number;
}

export type HandGestureId = 'relaxed' | 'fist' | 'open' | 'point' | 'grip' | 'peace';

export type PropAttachSlot = 'rightHand' | 'leftHand' | 'head' | 'torso' | 'back';

export interface ProportionState {
  headScale: number; // 0.75 to 1.35
  neckLength: number; // 0.60 to 1.45
  shoulderWidth: number; // 0.75 to 1.35
  torsoLength: number; // 0.80 to 1.30
  armLength: number; // 0.80 to 1.30
  legLength: number; // 0.75 to 1.35
  limbThickness: number; // 0.75 to 1.35
}

export type PropRenderMode = '3d' | '2d';

export interface PropCustomizationState {
  renderMode: PropRenderMode;
  attachSlot: PropAttachSlot;
  offsetX: number; // -120 to 120 px
  offsetY: number; // -120 to 120 px
  offsetZ: number; // -120 to 120 px (3D depth offset)
  rotationDeg: number; // -180 to 180 (Z roll)
  rotXDeg: number; // -180 to 180 (3D pitch)
  rotYDeg: number; // -180 to 180 (3D yaw)
  scale: number; // 0.4 to 2.2
  flipX: boolean;
  layerOrder: 'auto' | 'front' | 'back';
  autoPropPose?: boolean;
  tintColor?: string | null;
  customImageDataUrl: string | null;
  customImageName: string | null;
  customGlbUrl: string | null;
  customGlbName: string | null;
}

export interface PhysicsState {
  squashStretch: number; // 0 to 1
  secondarySpring: number; // 0 to 1
}

export type LipSyncVisemeId = 'closed' | 'flat' | 'open-o' | 'smile' | 'shout';

export interface AudioLipSyncEnvelope {
  fileName: string;
  durationSec: number;
  sampleRateHz: number;
  rms: number[];
  zeroCross: number[];
}

export type MotionClipId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'wave'
  | 'hold-bottle'
  | 'carry-crate'
  | 'staff-stance'
  | 'typing'
  | 'phone-call'
  | 'writing'
  | 'sword-slash'
  | 'jump'
  | 'point-accuse'
  | 'shock-recoil'
  | 'scratch-head'
  | 'hands-on-hips'
  | 'whisper-lean'
  | 'laugh-hard';

export type ExpressionPresetId =
  | 'neutral'
  | 'smile'
  | 'focus'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'sleepy'
  | 'cheerful'
  | 'skeptical'
  | 'nervous'
  | 'jaw_drop'
  | 'furious'
  | 'dizzy'
  | 'smug'
  | 'relieved'
  | 'deadpan';

export type EyeShapeId = 'normal' | 'lidded' | 'happy' | 'wide' | 'sharp' | 'half' | 'closed' | 'sparkle' | 'squeeze' | 'spiral';
export type BrowShapeId = 'neutral' | 'raised' | 'furrowed' | 'sad' | 'smirk';
export type MouthShapeId = 'neutral' | 'smile' | 'grin' | 'laugh' | 'open-o' | 'shout' | 'frown' | 'flat' | 'cat' | 'teeth' | 'wave';

export interface MicroFXState {
  sweatDrop: boolean;
  angerVein: boolean;
  tearDrop: boolean;
  gloomLines: boolean;
  sparkleStars: boolean;
  breathPuff: boolean;
  exclamation: boolean;
}

export type RenderPassId = 'cel' | 'flat' | 'lineart' | 'mannequin' | 'depth';

export type StageBackdropId = 'paper' | 'dark' | 'transparent' | 'chroma' | 'custom-3d';

export type CameraProjectionId = 'ortho' | 'persp';

export type InterpolationMode = 'smooth' | 'easeOutBurst' | 'overshoot' | 'linear' | 'stepped';

export type AnimationCadence = 12 | 24 | 60;

export interface Vec3Angles {
  x: number; // degrees
  y: number; // degrees
  z: number; // degrees
}

export interface JointPose {
  rootY: number; // vertical offset in world units (-0.35 to 0.6)
  hips: Vec3Angles;
  torso: Vec3Angles;
  head: Vec3Angles;
  leftShoulder: Vec3Angles;
  leftElbow: number; // flex degrees (0 to 150)
  leftElbowRoll?: number; // forearm twist/pole (-90 to 90)
  leftWrist?: number; // hand tilt (-65 to 65)
  rightShoulder: Vec3Angles;
  rightElbow: number; // flex degrees (0 to 150)
  rightElbowRoll?: number; // forearm twist/pole (-90 to 90)
  rightWrist?: number; // hand tilt (-65 to 65)
  leftHip: Vec3Angles;
  leftKnee: number; // flex degrees (0 to 145)
  leftAnkle?: number; // foot pitch (-45 to 45)
  rightHip: Vec3Angles;
  rightKnee: number; // flex degrees (0 to 145)
  rightAnkle?: number; // foot pitch (-45 to 45)
}

export interface ExpressionState {
  preset: ExpressionPresetId | 'custom';
  eyeShape: EyeShapeId;
  browShape: BrowShapeId;
  mouthShape: MouthShapeId;
  gazeX: number; // -1 to 1
  gazeY: number; // -1 to 1
  blush: number; // 0 to 1
  autoBlink: boolean;
  lipSync: boolean;
  fx: MicroFXState;
}

export type PerformanceQualityMode = 'performance' | 'hd';

export interface StyleState {
  outlineThickness: number; // 0 to 2.5
  outlineColor: string;
  celContrast: number; // 0.2 to 1.4
  sceneLightAngleDeg: number; // -180 to 180
  showFloorShadow: boolean;
  showGridLines: boolean;
  qualityMode: PerformanceQualityMode;
}

export interface CameraState {
  yaw: number; // -180 to 180 degrees
  pitch: number; // -25 to 45 degrees
  zoom: number; // 0.6 to 2.2
  projection: CameraProjectionId;
  autoTurntable: boolean;
  turntableSpeed: number; // deg/sec
}

export interface CustomKeyframe {
  id: string;
  frame: number;
  label: string;
  pose: JointPose;
  expression: ExpressionState;
  easing?: InterpolationMode;
  cameraYaw?: number;
  cameraPitch?: number;
  prop?: PropId;
  handGestures?: { left: HandGestureId; right: HandGestureId };
}

export interface TimelineState {
  mode: 'preset' | 'custom';
  clip: MotionClipId;
  playing: boolean;
  speed: number; // 0.25 to 2
  cadence: AnimationCadence;
  loop: boolean;
  currentFrame: number;
  customTotalFrames: number;
  interpolation: InterpolationMode;
  keyframes: CustomKeyframe[];
}

export interface PoseEditorState {
  blendMode: 'additive' | 'override';
  pose: JointPose;
  handGestures: { left: HandGestureId; right: HandGestureId };
  ikDragEnabled: boolean;
  showRigSkeleton: boolean;
  onionSkin: boolean;
}

export interface ExportSettings {
  resolution: 512 | 1024 | 2048;
  transparentBg: boolean;
  spriteFrames: number;
  spriteCols: number;
  turnaroundAngles: 4 | 8;
  videoMode: 'loop' | 'turntable';
  videoFps: 12 | 24 | 30 | 60;
}

export interface WorkbenchState {
  version: number;
  characterName: string;
  characterSubtitle: string;
  studio: StudioCostumeState;
  proportions: ProportionState;
  propCustom: PropCustomizationState;
  physics: PhysicsState;
  style: StyleState;
  camera: CameraState;
  expression: ExpressionState;
  timeline: TimelineState;
  poseEditor: PoseEditorState;
  renderPass: RenderPassId;
  backdrop: StageBackdropId;
  customBackdropDataUrl: string | null;
  backdropOpacity: number;
  exportSettings: ExportSettings;
}

export interface SavedCastEntry {
  id: string;
  name: string;
  subtitle?: string;
  savedAt: string;
  state: WorkbenchState;
}

export interface MotionClipMeta {
  id: MotionClipId;
  label: string;
  category: 'Dasar' | 'Aktivitas' | 'Aksi' | 'Akting';
  totalFrames: number;
  defaultProp: Exclude<PropId, 'auto'>;
  recommendedExpression?: ExpressionPresetId;
}
