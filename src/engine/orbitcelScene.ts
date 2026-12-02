import * as THREE from 'three';
import { MOTION_CLIP_MAP, clonePose } from '../data/presets';
import {
  AudioLipSyncEnvelope,
  CameraState,
  ExportSettings,
  ExpressionState,
  HandGestureId,
  JointPose,
  LipSyncVisemeId,
  PerformanceQualityMode,
  PropId,
  RenderPassId,
  StageBackdropId,
  WorkbenchState,
} from '../types/workbench';
import {
  addPose,
  applyAutoPropPose,
  evaluateCustomKeyframes,
  evaluatePresetClip,
  lerpPose,
} from './animations';
import { sampleLipSyncAtTime } from './audioLipSync';
import { IKHandleId, drawIKGizmoOverlay, hitTestIKHandle, solveIKDragStep } from './ik2d';
import { CHAR_H, CHAR_W, P2, clamp } from './pen2d';
import { Props3DManager } from './props3d';
import { CharacterKinematics25D, solveCharacterKinematics25D } from './rig25d';
import { renderStudioCharacter2D } from './studio2dRenderer';
import { getStudioBodyMetrics } from './studioWardrobe';

const BASE_ANIM_FPS = 24;

export interface EngineCallbacks {
  onFrameTick: (frame: number) => void;
  onLiveTick?: (frameFloat: number, totalFrames: number, fps: number, liveYawDeg: number, livePitchDeg: number) => void;
  onCameraChange: (patch: Partial<CameraState>) => void;
  onPoseDrag?: (pose: JointPose) => void;
}

export interface SpriteSheetArtifactBundle {
  pngBlob: Blob;
  manifestJson: string;
  baseName: string;
  manifest: Record<string, unknown>;
}

function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  let d = ((toDeg - fromDeg + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

function wrapYawDeg(deg: number): number {
  let y = ((deg + 180) % 360 + 360) % 360 - 180;
  if (y === -180) y = 180;
  return y;
}

/**
 * ORBITCEL v5.0 Three.js + Pure Animasi Studio 60 FPS Hybrid 2D/3D Engine.
 *
 * Optimizations & Upgrades:
 * - Adaptive Performance Canvas (700x1050 1x live default -> 4x lighter GPU uploads for laptops; 1400x2100 HD option)
 * - Zero-React-Rerender 60 FPS playback via `onLiveTick` direct DOM binding
 * - Dirty-frame idle skipping (~0% CPU/GPU while paused!)
 * - Real 3D Three.js cel-shaded props (`Props3DManager`) + `.GLB/.GLTF` uploader synced to 360° sockets
 * - Shortest-arc 60 FPS damped camera angle transitions
 * - 11-handle articulated IK rig (elbows, knees, hips, hands, feet, torso, crown head)
 */
export class OrbitCelEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly worldScene: THREE.Scene;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private readonly perspCamera: THREE.PerspectiveCamera;
  private readonly floorGuideGroup: THREE.Group;
  private readonly actorCard: THREE.Mesh;
  private readonly props3D: Props3DManager;

  // Adaptive resolution 2D character texture canvas (1x Performance = 700x1050, 2x HD = 1400x2100)
  private readonly charCanvas: HTMLCanvasElement;
  private readonly charCtx: CanvasRenderingContext2D;
  private readonly charTexture: THREE.CanvasTexture;
  // Dedicated HD 2x export canvas & texture so offline exports NEVER resize or corrupt live WebGL2 texture!
  private readonly exportCharCanvas: HTMLCanvasElement;
  private readonly exportCharCtx: CanvasRenderingContext2D;
  private readonly exportCharTexture: THREE.CanvasTexture;
  private readonly onionCanvas: HTMLCanvasElement;
  private readonly onionCtx: CanvasRenderingContext2D;
  private currentQualityMode: PerformanceQualityMode;

  private readonly callbacks: EngineCallbacks;
  private state: WorkbenchState;
  private rafId: number | null = null;
  private lastTime = 0;
  private frameFloat = 0;
  private clockSec = 0;
  private isExporting = false;
  private renderDirty = true;

  // Live FPS telemetry
  private fpsSmoothed = 60;
  private lastHudPushTime = 0;

  // Smooth Camera Orbit Tweening
  private cameraTweenTarget: { yaw: number; pitch?: number; zoom?: number } | null = null;
  private liveYawDeg = 0;
  private livePitchDeg = 6;
  private liveZoom = 1.0;

  // Audio Lip-Sync & Secondary Physics State
  private lipSyncEnvelope: AudioLipSyncEnvelope | null = null;
  private audioSourceUrl: string | null = null;
  private customPropImage: HTMLImageElement | null = null;
  private customPropUrlLoaded: string | null = null;
  private prevYawDeg = 0;
  private springLagPx = 0;

  // Smooth clip crossfade
  private lastPoseRendered: JointPose | null = null;
  private blendFromPose: JointPose | null = null;
  private blendElapsed = 1;
  private readonly blendDuration = 0.16;

  // Pointer drag + 11-Handle IK raycasting state
  private readonly raycaster = new THREE.Raycaster();
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartYaw = 0;
  private dragStartPitch = 0;
  private activeIKHandle: IKHandleId | null = null;
  private hoverIKHandle: IKHandleId | null = null;
  private ikDragStartDesignPt: P2 = [0, 0];
  private ikStartBasePose: JointPose | null = null;
  private ikStartEditorPose: JointPose | null = null;
  private lastBlinkActive = false;

  private viewWidth = 800;
  private viewHeight = 600;
  private dpr = 1;
  private resizeObserver: ResizeObserver;
  private unbindEvents: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, initialState: WorkbenchState, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.state = initialState;
    this.callbacks = callbacks;
    this.frameFloat = initialState.timeline.currentFrame;
    this.liveYawDeg = initialState.camera.yaw;
    this.livePitchDeg = initialState.camera.pitch;
    this.liveZoom = initialState.camera.zoom;
    this.prevYawDeg = this.liveYawDeg;
    this.currentQualityMode = initialState.style.qualityMode ?? 'performance';

    this.dpr = this.computeTargetDpr(this.currentQualityMode);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setClearColor(0x000000, 0);

    // 1. Real Three.js 3D Studio Scene + Ortho/Persp Orbit Cameras
    this.worldScene = new THREE.Scene();
    this.orthoCamera = new THREE.OrthographicCamera(-1.8, 1.8, 1.8, -1.8, 0.1, 30);
    this.perspCamera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);

    this.floorGuideGroup = this.createFloorTurntableCompass();
    this.worldScene.add(this.floorGuideGroup);

    // 2. Adaptive-Resolution 2D Actor Card mounted upright inside Three.js scene!
    const scaleFactor = this.currentQualityMode === 'hd' ? 2 : 1;
    this.charCanvas = document.createElement('canvas');
    this.charCanvas.width = CHAR_W * scaleFactor;
    this.charCanvas.height = CHAR_H * scaleFactor;
    this.charCtx = this.charCanvas.getContext('2d')!;

    this.onionCanvas = document.createElement('canvas');
    this.onionCanvas.width = CHAR_W * scaleFactor;
    this.onionCanvas.height = CHAR_H * scaleFactor;
    this.onionCtx = this.onionCanvas.getContext('2d')!;

    this.charTexture = new THREE.CanvasTexture(this.charCanvas);
    this.charTexture.colorSpace = THREE.SRGBColorSpace;
    this.charTexture.minFilter = THREE.LinearFilter;
    this.charTexture.magFilter = THREE.LinearFilter;
    this.charTexture.generateMipmaps = false;

    this.exportCharCanvas = document.createElement('canvas');
    this.exportCharCanvas.width = CHAR_W * 2;
    this.exportCharCanvas.height = CHAR_H * 2;
    this.exportCharCtx = this.exportCharCanvas.getContext('2d')!;
    this.exportCharTexture = new THREE.CanvasTexture(this.exportCharCanvas);
    this.exportCharTexture.colorSpace = THREE.SRGBColorSpace;
    this.exportCharTexture.minFilter = THREE.LinearFilter;
    this.exportCharTexture.magFilter = THREE.LinearFilter;
    this.exportCharTexture.generateMipmaps = false;

    const cardH = 2.68;
    const cardW = cardH * (CHAR_W / CHAR_H);
    const cardGeo = new THREE.PlaneGeometry(cardW, cardH);
    cardGeo.translate(0, cardH * (980 / CHAR_H - 0.5), 0);

    const cardMat = new THREE.MeshBasicMaterial({
      map: this.charTexture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.actorCard = new THREE.Mesh(cardGeo, cardMat);
    this.actorCard.renderOrder = 2;
    this.worldScene.add(this.actorCard);

    // 3. Real 3D Three.js Cel-Shaded Props Engine + GLB/GLTF Importer!
    this.props3D = new Props3DManager(this.worldScene);
    this.props3D.syncCustomGlb(initialState.propCustom.customGlbUrl, () => {
      this.renderDirty = true;
    });

    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }

    this.bindPointerEvents();
    this.startLoop();
  }

  private computeTargetDpr(mode: PerformanceQualityMode): number {
    const raw = window.devicePixelRatio || 1;
    return mode === 'hd' ? Math.min(raw, 2) : Math.min(raw, 1.25);
  }

  private applyQualityModeIfChanged(mode: PerformanceQualityMode): void {
    if (mode === this.currentQualityMode) return;
    this.currentQualityMode = mode;
    const scaleFactor = mode === 'hd' ? 2 : 1;
    this.charCanvas.width = CHAR_W * scaleFactor;
    this.charCanvas.height = CHAR_H * scaleFactor;
    this.onionCanvas.width = CHAR_W * scaleFactor;
    this.onionCanvas.height = CHAR_H * scaleFactor;
    this.charTexture.dispose();
    this.charTexture.needsUpdate = true;

    this.dpr = this.computeTargetDpr(mode);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.viewWidth, this.viewHeight, false);
    this.renderDirty = true;
  }

  private createFloorTurntableCompass(): THREE.Group {
    const group = new THREE.Group();
    group.position.y = 0.002;

    const ringPts: THREE.Vector3[] = [];
    const r = 0.66;
    const segs = 56;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x8b7355,
      transparent: true,
      opacity: 0.28,
    });
    group.add(new THREE.Line(ringGeo, lineMat));

    const tickGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.075, 0, r + 0.02),
      new THREE.Vector3(0, 0, r + 0.14),
      new THREE.Vector3(0.075, 0, r + 0.02),
    ]);
    const tickMat = new THREE.LineBasicMaterial({
      color: 0xc48f45,
      transparent: true,
      opacity: 0.55,
    });
    group.add(new THREE.Line(tickGeo, tickMat));

    return group;
  }

  public getCurrentFrame(): number {
    return this.frameFloat;
  }

  public getCurrentCamera(): { yaw: number; pitch: number; zoom: number } {
    return { yaw: this.liveYawDeg, pitch: this.livePitchDeg, zoom: this.liveZoom };
  }

  /**
   * Smoothly animates camera yaw (shortest 360° arc) and optionally pitch/zoom at 60 FPS!
   */
  public animateCameraTo(targetYaw: number, targetPitch?: number, targetZoom?: number): void {
    this.cameraTweenTarget = {
      yaw: wrapYawDeg(targetYaw),
      pitch: targetPitch,
      zoom: targetZoom,
    };
    this.renderDirty = true;
  }

  public setLipSyncEnvelope(env: AudioLipSyncEnvelope | null): void {
    this.lipSyncEnvelope = env;
    this.renderDirty = true;
  }

  public setAudioSourceUrl(url: string | null): void {
    this.audioSourceUrl = url;
  }

  public updateState(next: WorkbenchState): void {
    const prevClip = this.state.timeline.clip;
    const prevMode = this.state.timeline.mode;
    const prevFrame = this.state.timeline.currentFrame;
    const prevPlaying = this.state.timeline.playing;

    this.applyQualityModeIfChanged(next.style.qualityMode ?? 'performance');

    if (next.propCustom.customImageDataUrl !== this.customPropUrlLoaded) {
      this.customPropUrlLoaded = next.propCustom.customImageDataUrl;
      if (this.customPropUrlLoaded) {
        const img = new Image();
        img.onload = () => {
          this.customPropImage = img;
          this.renderDirty = true;
        };
        img.src = this.customPropUrlLoaded;
      } else {
        this.customPropImage = null;
      }
    }

    this.props3D.syncCustomGlb(next.propCustom.customGlbUrl, () => {
      this.renderDirty = true;
    });

    // Keep live camera synced when external UI sliders move (unless an active tween or drag owns it)
    if (!this.isDragging && !this.cameraTweenTarget && !next.camera.autoTurntable) {
      if (next.camera.yaw !== this.state.camera.yaw) this.liveYawDeg = next.camera.yaw;
      if (next.camera.pitch !== this.state.camera.pitch) this.livePitchDeg = next.camera.pitch;
      if (next.camera.zoom !== this.state.camera.zoom) this.liveZoom = next.camera.zoom;
    } else if (next.camera.pitch !== this.state.camera.pitch && !this.isDragging) {
      this.livePitchDeg = next.camera.pitch;
    } else if (next.camera.zoom !== this.state.camera.zoom) {
      this.liveZoom = next.camera.zoom;
    }

    if (next.timeline.clip !== prevClip || next.timeline.mode !== prevMode) {
      if (this.lastPoseRendered) {
        this.blendFromPose = this.lastPoseRendered;
        this.blendElapsed = 0;
      }
      this.frameFloat = next.timeline.currentFrame;
    } else if (next.timeline.currentFrame !== prevFrame) {
      this.frameFloat = next.timeline.currentFrame;
    } else if (prevPlaying && !next.timeline.playing) {
      // User just paused: report exact paused frame back to React once
      this.callbacks.onFrameTick(Math.floor(this.frameFloat));
    }

    this.state = next;
    this.renderDirty = true;
  }

  public getTotalFrames(state = this.state): number {
    if (state.timeline.mode === 'custom') {
      return Math.max(8, state.timeline.customTotalFrames);
    }
    return MOTION_CLIP_MAP[state.timeline.clip].totalFrames;
  }

  public getActiveProp(state = this.state): Exclude<PropId, 'auto'> {
    if (state.studio.prop !== 'auto') return state.studio.prop;
    if (state.timeline.mode === 'custom') return 'none';
    return MOTION_CLIP_MAP[state.timeline.clip].defaultProp;
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    if (!parent || this.isExporting) return;
    const rect = parent.getBoundingClientRect();
    this.viewWidth = Math.max(100, Math.floor(rect.width));
    this.viewHeight = Math.max(100, Math.floor(rect.height));
    this.dpr = this.computeTargetDpr(this.currentQualityMode);

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.viewWidth, this.viewHeight, false);
    this.updateCameraMatrices(this.viewWidth / this.viewHeight);
    this.renderDirty = true;
  }

  private updateCameraMatrices(aspect: number, yawOverride?: number, pitchOverride?: number, zoomOverride?: number): void {
    const yawDeg = yawOverride ?? this.liveYawDeg;
    const pitchDeg = pitchOverride ?? this.livePitchDeg;
    const zoom = zoomOverride ?? this.liveZoom;

    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const pitch = THREE.MathUtils.degToRad(pitchDeg);

    const targetY = 1.08;
    const dist = 5.8;

    const cosP = Math.cos(pitch);
    const camX = Math.sin(yaw) * cosP * dist;
    const camY = targetY + Math.sin(pitch) * dist;
    const camZ = Math.cos(yaw) * cosP * dist;

    // Generous framing so shoes + tall hats ALWAYS remain 100% inside stage even at high pitch!
    const halfH = 1.56 / zoom;
    const halfW = halfH * aspect;
    this.orthoCamera.left = -halfW;
    this.orthoCamera.right = halfW;
    this.orthoCamera.top = halfH;
    this.orthoCamera.bottom = -halfH;
    this.orthoCamera.position.set(camX, camY, camZ);
    this.orthoCamera.lookAt(0, targetY, 0);
    this.orthoCamera.updateMatrixWorld(true);
    this.orthoCamera.updateProjectionMatrix();

    this.perspCamera.aspect = aspect;
    this.perspCamera.fov = 28 / zoom;
    this.perspCamera.position.set(camX * 1.15, camY, camZ * 1.15);
    this.perspCamera.lookAt(0, targetY, 0);
    this.perspCamera.updateMatrixWorld(true);
    this.perspCamera.updateProjectionMatrix();

    // Cylindrical billboard: Actor card rotates around Y to cleanly face camera while 3D props & floor compass spin in real 3D!
    this.actorCard.rotation.set(0, yaw, 0);
  }

  private getActiveCamera(): THREE.Camera {
    return this.state.camera.projection === 'ortho' ? this.orthoCamera : this.perspCamera;
  }

  private getKinematicsMetrics(state = this.state) {
    const bm = getStudioBodyMetrics(state.studio.bodyShape, 1.92);
    const us = 1.92 * bm.scale;
    return {
      legLenPx: bm.legLen,
      torsoLenPx: bm.torsoLen,
      armLenPx: bm.armLen,
      shoulderHalfW: bm.shW,
      hipHalfW: bm.hipW * 0.64,
      headRy: (state.studio.bodyShape === 'compact_kid' ? 54 : 50) * us,
      u: us,
    };
  }

  private evaluatePoseAndExpression(
    frameValue: number,
    timeSec: number,
    disableBlend = false
  ): {
    basePose: JointPose;
    pose: JointPose;
    expression: ExpressionState;
    phase: number;
    blinkAmount: number;
    talkAmount: number;
    talkViseme: LipSyncVisemeId;
    cameraYawOverride?: number;
    cameraPitchOverride?: number;
    propOverride?: Exclude<PropId, 'auto'>;
    handGestures: { left: HandGestureId; right: HandGestureId };
  } {
    const totalFrames = this.getTotalFrames();
    const cadence = this.state.timeline.cadence;

    let evalFrame = ((frameValue % totalFrames) + totalFrames) % totalFrames;
    if (cadence === 12) {
      evalFrame = Math.floor(evalFrame / 2) * 2;
    } else if (cadence === 24) {
      evalFrame = Math.floor(evalFrame);
    }
    // cadence === 60: keep continuous floating-point sub-frame for silky 60 FPS motion!

    const phase = totalFrames > 0 ? evalFrame / totalFrames : 0;

    let basePose: JointPose;
    let activeExpression: ExpressionState = this.state.expression;
    let cameraYawOverride: number | undefined;
    let cameraPitchOverride: number | undefined;
    let propOverride: Exclude<PropId, 'auto'> | undefined;
    let handGestures = this.state.poseEditor.handGestures;

    if (this.state.timeline.mode === 'custom') {
      const res = evaluateCustomKeyframes(
        this.state.timeline.keyframes,
        evalFrame,
        totalFrames,
        this.state.timeline.interpolation,
        this.state.expression
      );
      basePose = res.pose;
      activeExpression = res.expression;
      cameraYawOverride = res.cameraYaw;
      cameraPitchOverride = res.cameraPitch;
      if (res.prop && res.prop !== 'auto') propOverride = res.prop;
      if (res.handGestures) handGestures = res.handGestures;
    } else {
      const rawBase = evaluatePresetClip(this.state.timeline.clip, phase);
      const effProp = this.getActiveProp();
      basePose =
        this.state.propCustom.autoPropPose !== false
          ? applyAutoPropPose(rawBase, effProp, this.state.timeline.clip, phase)
          : rawBase;
      if (this.state.timeline.clip === 'point-accuse' && handGestures.right === 'relaxed') {
        handGestures = { ...handGestures, right: 'point' };
      } else if (this.state.timeline.clip === 'shock-recoil' && handGestures.left === 'relaxed' && handGestures.right === 'relaxed') {
        handGestures = { left: 'open', right: 'open' };
      }
    }

    let finalPose: JointPose =
      this.state.poseEditor.blendMode === 'override'
        ? this.state.poseEditor.pose
        : addPose(basePose, this.state.poseEditor.pose);

    if (!disableBlend && this.blendFromPose && this.blendElapsed < this.blendDuration) {
      const a = Math.min(1, this.blendElapsed / this.blendDuration);
      const smooth = a * a * (3 - 2 * a);
      finalPose = lerpPose(this.blendFromPose, finalPose, smooth);
    }

    this.lastPoseRendered = finalPose;

    let blinkAmount = 0;
    if (activeExpression.autoBlink) {
      const blinkCycle = timeSec % 3.4;
      if (blinkCycle > 3.22) {
        blinkAmount = Math.sin(((blinkCycle - 3.22) / 0.18) * Math.PI);
      }
    }

    let talkAmount = 0;
    let talkViseme: LipSyncVisemeId = 'closed';
    if (activeExpression.lipSync) {
      if (this.lipSyncEnvelope) {
        const audioTime = evalFrame / BASE_ANIM_FPS;
        const sampled = sampleLipSyncAtTime(this.lipSyncEnvelope, audioTime);
        talkAmount = sampled.talkAmount;
        talkViseme = sampled.viseme;
      } else {
        const wave =
          Math.sin(timeSec * 14.5) * 0.5 +
          Math.sin(timeSec * 23.1) * 0.3 +
          Math.sin(timeSec * 7.2) * 0.2;
        talkAmount = Math.max(0, wave * 0.85 + 0.15);
        talkViseme = talkAmount > 0.6 ? 'shout' : talkAmount > 0.15 ? 'open-o' : 'closed';
      }
    }

    return {
      basePose,
      pose: finalPose,
      expression: activeExpression,
      phase,
      blinkAmount,
      talkAmount,
      talkViseme,
      cameraYawOverride,
      cameraPitchOverride,
      propOverride,
      handGestures,
    };
  }

  private drawCharacterOntoContext(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    options: {
      yawDeg: number;
      pitchDeg: number;
      frameValue: number;
      timeSec: number;
      pass: RenderPassId;
      disableBlend?: boolean;
      springLagPx?: number;
      skipProp2D?: boolean;
    }
  ): {
    pose: JointPose;
    basePose: JointPose;
    effYaw: number;
    effPitch: number;
    activeProp: Exclude<PropId, 'auto'>;
    phase: number;
    kin: CharacterKinematics25D;
  } {
    const ev = this.evaluatePoseAndExpression(
      options.frameValue,
      options.timeSec,
      options.disableBlend
    );
    const effYaw = ev.cameraYawOverride ?? options.yawDeg;
    const effPitch = ev.cameraPitchOverride ?? options.pitchDeg;
    const activeProp = ev.propOverride ?? this.getActiveProp();
    const skipProp2D =
      options.skipProp2D ??
      this.props3D.hasActive3DProp(activeProp, this.state.propCustom, this.state.studio.mannequinMode);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const scale = Math.min(w / CHAR_W, h / CHAR_H);
    const ox = (w - CHAR_W * scale) * 0.5;
    const oy = (h - CHAR_H * scale) * 0.5;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);

    renderStudioCharacter2D({
      ctx,
      pose: ev.pose,
      studio: this.state.studio,
      style: this.state.style,
      expression: ev.expression,
      activeProp,
      renderPass: options.pass,
      cameraYawDeg: effYaw,
      cameraPitchDeg: effPitch,
      phaseTime: ev.phase,
      blinkAmount: ev.blinkAmount,
      talkAmount: ev.talkAmount,
      talkViseme: ev.talkViseme,
      proportions: this.state.proportions,
      physics: this.state.physics,
      springLagPx: options.springLagPx ?? 0,
      handGestures: ev.handGestures,
      propCustom: this.state.propCustom,
      customPropImage: this.customPropImage,
      skipProp2D,
    });

    ctx.restore();
    const kin = this.computeKinematicsForPose(ev.pose, effYaw, effPitch);
    return { pose: ev.pose, basePose: ev.basePose, effYaw, effPitch, activeProp, phase: ev.phase, kin };
  }

  private renderOnionGhost(frameDelta: number, tintHex: string, alpha: number): void {
    const total = this.getTotalFrames();
    const f = (((this.frameFloat + frameDelta) % total) + total) % total;
    const g = this.onionCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.onionCanvas.width, this.onionCanvas.height);

    this.drawCharacterOntoContext(g, this.onionCanvas.width, this.onionCanvas.height, {
      yawDeg: this.liveYawDeg,
      pitchDeg: this.livePitchDeg,
      frameValue: f,
      timeSec: f / BASE_ANIM_FPS,
      pass: 'flat',
      disableBlend: true,
      skipProp2D: true,
    });

    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = tintHex;
    g.fillRect(0, 0, this.onionCanvas.width, this.onionCanvas.height);
    g.restore();

    this.charCtx.save();
    this.charCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.charCtx.globalAlpha = alpha;
    this.charCtx.drawImage(this.onionCanvas, 0, 0);
    this.charCtx.restore();
  }

  private renderLiveFrame(): void {
    const main = this.drawCharacterOntoContext(this.charCtx, this.charCanvas.width, this.charCanvas.height, {
      yawDeg: this.liveYawDeg,
      pitchDeg: this.livePitchDeg,
      frameValue: this.frameFloat,
      timeSec: this.clockSec,
      pass: this.state.renderPass,
      springLagPx: this.springLagPx,
    });

    // Live Onion Skin ghosts (composite behind character via destination-over, NEVER exported!)
    if (this.state.poseEditor.onionSkin && this.state.renderPass !== 'depth') {
      this.charCtx.save();
      this.charCtx.setTransform(1, 0, 0, 1, 0, 0);
      this.charCtx.globalCompositeOperation = 'destination-over';
      this.renderOnionGhost(-3, '#e08a3c', 0.24);
      this.renderOnionGhost(3, '#4aa8d8', 0.22);
      this.charCtx.restore();
    }

    // Live 11-Handle Articulated IK Gizmo + Bone Skeleton (NEVER drawn into exports!)
    if (
      this.state.poseEditor.ikDragEnabled &&
      this.state.style.showGridLines &&
      this.state.renderPass !== 'depth' &&
      this.state.renderPass !== 'lineart'
    ) {
      this.charCtx.save();
      const s = this.charCanvas.width / CHAR_W;
      this.charCtx.setTransform(s, 0, 0, s, 0, 0);
      drawIKGizmoOverlay(
        this.charCtx,
        main.kin,
        this.activeIKHandle,
        this.hoverIKHandle,
        this.state.poseEditor.showRigSkeleton
      );
      this.charCtx.restore();
    }

    this.charTexture.needsUpdate = true;

    // Sync real 3D Three.js Cel-Shaded Prop to character hand/head/torso/back socket!
    this.props3D.syncTransform({
      kin: main.kin,
      activeProp: main.activeProp,
      propCustom: this.state.propCustom,
      cameraYawDeg: main.effYaw,
      renderPass: this.state.renderPass,
      mannequinMode: this.state.studio.mannequinMode,
      phaseTime: main.phase,
      lightAngleDeg: this.state.style.sceneLightAngleDeg,
      handColorHex: this.state.studio.gloves ? this.state.studio.gloveColor : this.state.studio.skinColor,
    });

    this.floorGuideGroup.visible =
      this.state.style.showGridLines &&
      this.state.renderPass !== 'lineart' &&
      this.state.renderPass !== 'depth';

    this.updateCameraMatrices(this.viewWidth / this.viewHeight, main.effYaw, main.effPitch, this.liveZoom);
    this.renderer.render(this.worldScene, this.getActiveCamera());
  }

  private computeKinematicsForPose(pose: JointPose, yawDeg: number, pitchDeg: number): CharacterKinematics25D {
    return solveCharacterKinematics25D({
      pose,
      cameraYawDeg: yawDeg,
      cameraPitchDeg: pitchDeg,
      ...this.getKinematicsMetrics(),
      proportions: this.state.proportions,
      physics: this.state.physics,
      springLagPx: this.springLagPx,
    });
  }

  private screenToDesignPoint(clientX: number, clientY: number): P2 | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.actorCard.updateMatrixWorld();
    this.raycaster.setFromCamera(ndc, this.getActiveCamera());
    const hits = this.raycaster.intersectObject(this.actorCard, false);
    if (hits.length === 0 || !hits[0].uv) return null;
    const uv = hits[0].uv;
    return [uv.x * CHAR_W, (1 - uv.y) * CHAR_H];
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
      const dt = Math.min(0.05, rawDt);
      this.lastTime = now;

      if (this.isExporting) return;

      // Smoothed real FPS calculation
      const instFps = Math.min(120, 1 / rawDt);
      this.fpsSmoothed = this.fpsSmoothed * 0.88 + instFps * 0.12;

      this.clockSec += dt;
      this.blendElapsed += dt;

      const totalFrames = this.getTotalFrames();
      let activeMotion = false;

      // 1. Timeline playback (ZERO React setState while playing!)
      if (this.state.timeline.playing) {
        activeMotion = true;
        this.frameFloat += dt * BASE_ANIM_FPS * this.state.timeline.speed;
        if (this.state.timeline.loop) {
          this.frameFloat = ((this.frameFloat % totalFrames) + totalFrames) % totalFrames;
        } else if (this.frameFloat >= totalFrames - 1) {
          this.frameFloat = totalFrames - 1;
        }
      }

      // 2. Smooth 60 FPS Camera Orbit Preset Tweening (shortest-arc 360°!)
      if (this.cameraTweenTarget && !this.isDragging) {
        activeMotion = true;
        const alpha = 1 - Math.exp(-11.5 * dt);
        const dyaw = shortestAngleDeltaDeg(this.liveYawDeg, this.cameraTweenTarget.yaw);
        this.liveYawDeg = wrapYawDeg(this.liveYawDeg + dyaw * alpha);

        let pitchDone = true;
        if (this.cameraTweenTarget.pitch !== undefined) {
          const dp = this.cameraTweenTarget.pitch - this.livePitchDeg;
          this.livePitchDeg += dp * alpha;
          pitchDone = Math.abs(dp) < 0.12;
        }
        let zoomDone = true;
        if (this.cameraTweenTarget.zoom !== undefined) {
          const dz = this.cameraTweenTarget.zoom - this.liveZoom;
          this.liveZoom += dz * alpha;
          zoomDone = Math.abs(dz) < 0.005;
        }

        if (Math.abs(dyaw) < 0.18 && pitchDone && zoomDone) {
          const done = this.cameraTweenTarget;
          this.liveYawDeg = done.yaw;
          if (done.pitch !== undefined) this.livePitchDeg = done.pitch;
          if (done.zoom !== undefined) this.liveZoom = done.zoom;
          this.cameraTweenTarget = null;
          this.callbacks.onCameraChange({
            yaw: Math.round(this.liveYawDeg),
            ...(done.pitch !== undefined ? { pitch: Math.round(this.livePitchDeg) } : {}),
            ...(done.zoom !== undefined ? { zoom: Number(this.liveZoom.toFixed(2)) } : {}),
          });
        }
      }

      // 3. Auto-Turntable 360° Spin (ZERO React setState spam!)
      if (this.state.camera.autoTurntable && !this.isDragging && !this.cameraTweenTarget) {
        activeMotion = true;
        this.liveYawDeg = wrapYawDeg(this.liveYawDeg + this.state.camera.turntableSpeed * dt);
      }

      // 4. Secondary Spring Follow-Through
      let yawDelta = shortestAngleDeltaDeg(this.prevYawDeg, this.liveYawDeg);
      this.prevYawDeg = this.liveYawDeg;
      const targetSpring = clamp(yawDelta * 2.4, -30, 30);
      this.springLagPx = this.springLagPx * Math.exp(-8 * dt) + targetSpring * (1 - Math.exp(-12 * dt));
      if (Math.abs(this.springLagPx) > 0.06) {
        activeMotion = true;
      } else {
        this.springLagPx = 0;
      }

      if (this.blendElapsed < this.blendDuration) activeMotion = true;
      if (this.state.expression.lipSync) activeMotion = true;

      // Auto-blink wake only during the 0.18s blink window every 3.4s when idle
      const blinkNow = this.state.expression.autoBlink && (this.clockSec % 3.4) > 3.22;
      if (blinkNow || blinkNow !== this.lastBlinkActive) {
        this.lastBlinkActive = blinkNow;
        activeMotion = true;
      }

      // Push lightweight DOM HUD update (direct ref update, zero React re-renders!)
      if (this.callbacks.onLiveTick && (activeMotion || this.renderDirty || now - this.lastHudPushTime > 400)) {
        this.lastHudPushTime = now;
        this.callbacks.onLiveTick(
          this.frameFloat,
          totalFrames,
          Math.round(this.fpsSmoothed),
          this.liveYawDeg,
          this.livePitchDeg
        );
      }

      // Dirty-Frame Skip: when completely idle, DO NOT re-render canvas or upload GPU texture!
      if (!activeMotion && !this.renderDirty) {
        return;
      }

      this.renderDirty = false;
      this.renderLiveFrame();
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private bindPointerEvents(): void {
    const el = this.canvas;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;

      // Check direct 11-Handle Articulated IK hit on Actor Card first!
      if (this.state.poseEditor.ikDragEnabled && this.callbacks.onPoseDrag) {
        const pt = this.screenToDesignPoint(e.clientX, e.clientY);
        if (pt) {
          const ev = this.evaluatePoseAndExpression(this.frameFloat, this.clockSec, true);
          const kin = this.computeKinematicsForPose(
            ev.pose,
            ev.cameraYawOverride ?? this.liveYawDeg,
            ev.cameraPitchOverride ?? this.livePitchDeg
          );
          const hit = hitTestIKHandle(kin, pt[0], pt[1]);
          if (hit) {
            this.activeIKHandle = hit;
            this.ikDragStartDesignPt = pt;
            this.ikStartBasePose = clonePose(ev.basePose);
            this.ikStartEditorPose = clonePose(this.state.poseEditor.pose);
            this.renderDirty = true;
            el.setPointerCapture(e.pointerId);
            return;
          }
        }
      }

      this.cameraTweenTarget = null;
      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragStartYaw = this.liveYawDeg;
      this.dragStartPitch = this.livePitchDeg;
      el.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.activeIKHandle && this.callbacks.onPoseDrag && this.ikStartBasePose && this.ikStartEditorPose) {
        const pt = this.screenToDesignPoint(e.clientX, e.clientY);
        if (!pt) return;
        const nextPose = solveIKDragStep({
          handle: this.activeIKHandle,
          targetPt: pt,
          startDesignPt: this.ikDragStartDesignPt,
          startBasePose: this.ikStartBasePose,
          startEditorPose: this.ikStartEditorPose,
          blendMode: this.state.poseEditor.blendMode,
          cameraYawDeg: this.liveYawDeg,
          cameraPitchDeg: this.livePitchDeg,
          metrics: this.getKinematicsMetrics(),
          proportions: this.state.proportions,
        });
        this.callbacks.onPoseDrag(nextPose);
        this.renderDirty = true;
        return;
      }

      if (!this.isDragging) {
        if (this.state.poseEditor.ikDragEnabled) {
          const pt = this.screenToDesignPoint(e.clientX, e.clientY);
          let nextHover: IKHandleId | null = null;
          if (pt && this.lastPoseRendered) {
            const kin = this.computeKinematicsForPose(this.lastPoseRendered, this.liveYawDeg, this.livePitchDeg);
            nextHover = hitTestIKHandle(kin, pt[0], pt[1]);
          }
          if (nextHover !== this.hoverIKHandle) {
            this.hoverIKHandle = nextHover;
            el.style.cursor = nextHover ? 'pointer' : 'grab';
            this.renderDirty = true;
          }
        }
        return;
      }

      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;

      this.liveYawDeg = wrapYawDeg(this.dragStartYaw - dx * 0.65);
      this.livePitchDeg = THREE.MathUtils.clamp(this.dragStartPitch + dy * 0.28, -25, 45);
      this.renderDirty = true;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.activeIKHandle) {
        this.activeIKHandle = null;
        this.renderDirty = true;
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        return;
      }
      if (!this.isDragging) return;
      this.isDragging = false;
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
      // Sync final dragged camera angle back to React once cleanly!
      this.callbacks.onCameraChange({
        yaw: Math.round(this.liveYawDeg),
        pitch: Math.round(this.livePitchDeg),
      });
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? -0.08 : 0.08;
      const nextZoom = THREE.MathUtils.clamp(
        Math.round((this.liveZoom + factor) * 100) / 100,
        0.6,
        2.2
      );
      this.liveZoom = nextZoom;
      this.renderDirty = true;
      this.callbacks.onCameraChange({ zoom: nextZoom });
    };

    const onDoubleClick = () => {
      this.animateCameraTo(this.liveYawDeg, 6, 1.0);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('dblclick', onDoubleClick);

    this.unbindEvents = () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('dblclick', onDoubleClick);
    };
  }

  // ---------------------------------------------------------------------------
  // PRODUCTION EXPORTERS (PNG, TURNAROUND 4/8, SPRITE SHEET + JSON, WEBM 60FPS)
  // Includes real 3D Three.js props composited seamlessly!
  // ---------------------------------------------------------------------------
  private getBackdropFillHex(backdrop: StageBackdropId): string {
    switch (backdrop) {
      case 'dark':
        return '#1c1a18';
      case 'chroma':
        return '#00b140';
      case 'paper':
      default:
        return '#f3ece0';
    }
  }

  private renderOffscreenFrame(options: {
    size: number;
    transparent: boolean;
    yaw?: number;
    pitch?: number;
    frame?: number;
    pass?: RenderPassId;
  }): HTMLCanvasElement {
    const { size, transparent, yaw, pitch, frame, pass } = options;
    const activePass = pass ?? this.state.renderPass;
    const targetYaw = yaw ?? this.liveYawDeg;
    const targetPitch = pitch ?? this.livePitchDeg;
    const fVal = frame ?? this.frameFloat;

    const activeProp = this.getActiveProp();
    const use3D = this.props3D.hasActive3DProp(activeProp, this.state.propCustom, this.state.studio.mannequinMode);

    const fg = document.createElement('canvas');
    fg.width = size;
    fg.height = size;
    const fgCtx = fg.getContext('2d')!;

    if (use3D) {
      // Composite ActorCard (using dedicated HD 2x exportCharTexture so live WebGL2 charTexture is NEVER resized/corrupted!)
      // + real Three.js 3D prop via WebGL renderer synchronously!
      const exportTexW = this.exportCharCanvas.width;
      const exportTexH = this.exportCharCanvas.height;
      const cardMat = this.actorCard.material as THREE.MeshBasicMaterial;
      const prevFloorVis = this.floorGuideGroup.visible;

      try {
        const main = this.drawCharacterOntoContext(this.exportCharCtx, exportTexW, exportTexH, {
          yawDeg: targetYaw,
          pitchDeg: targetPitch,
          frameValue: fVal,
          timeSec: fVal / BASE_ANIM_FPS,
          pass: activePass,
          disableBlend: true,
          skipProp2D: true,
        });
        this.exportCharTexture.needsUpdate = true;
        cardMat.map = this.exportCharTexture;
        cardMat.needsUpdate = true;

        this.props3D.syncTransform({
          kin: main.kin,
          activeProp: main.activeProp,
          propCustom: this.state.propCustom,
          cameraYawDeg: main.effYaw,
          renderPass: activePass,
          mannequinMode: this.state.studio.mannequinMode,
          phaseTime: main.phase,
          lightAngleDeg: this.state.style.sceneLightAngleDeg,
          handColorHex: this.state.studio.gloves ? this.state.studio.gloveColor : this.state.studio.skinColor,
        });

        this.floorGuideGroup.visible = false;
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(size, size, false);
        this.updateCameraMatrices(1, main.effYaw, main.effPitch, 1.0);
        this.renderer.render(this.worldScene, this.getActiveCamera());

        // Synchronously capture rendered WebGL framebuffer (valid even with preserveDrawingBuffer: false!)
        fgCtx.drawImage(this.renderer.domElement, 0, 0, size, size);
      } finally {
        // Always restore live actor texture & viewport sizing cleanly!
        cardMat.map = this.charTexture;
        cardMat.needsUpdate = true;
        this.floorGuideGroup.visible = prevFloorVis;
        this.renderer.setPixelRatio(this.dpr);
        this.renderer.setSize(this.viewWidth, this.viewHeight, false);
        this.updateCameraMatrices(this.viewWidth / this.viewHeight);
        this.renderDirty = true;
      }
    } else {
      this.drawCharacterOntoContext(fgCtx, size, size, {
        yawDeg: targetYaw,
        pitchDeg: targetPitch,
        frameValue: fVal,
        timeSec: fVal / BASE_ANIM_FPS,
        pass: activePass,
        disableBlend: true,
        skipProp2D: false,
      });
    }

    if (transparent) return fg;

    const out = document.createElement('canvas');
    out.width = size;
    out.height = size;
    const outCtx = out.getContext('2d')!;
    outCtx.fillStyle = this.getBackdropFillHex(this.state.backdrop);
    outCtx.fillRect(0, 0, size, size);
    outCtx.drawImage(fg, 0, 0);
    return out;
  }

  public exportSinglePng(settings: ExportSettings): void {
    this.isExporting = true;
    try {
      const out = this.renderOffscreenFrame({
        size: settings.resolution,
        transparent: settings.transparentBg,
      });
      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
      const yawInt = Math.round(this.liveYawDeg);
      const frameInt = Math.floor(this.frameFloat);
      this.downloadCanvasPng(out, `orbitcel_${slug}_${this.state.renderPass}_f${frameInt}_${yawInt}deg.png`);
    } finally {
      this.isExporting = false;
      this.renderDirty = true;
    }
  }

  public exportTurnaroundSheet(settings: ExportSettings): void {
    this.isExporting = true;
    try {
      const angles =
        settings.turnaroundAngles === 4
          ? [
              { label: 'DEPAN (0°)', yaw: 0 },
              { label: '3/4 (38°)', yaw: 38 },
              { label: 'SAMPING (90°)', yaw: 90 },
              { label: 'BELAKANG (180°)', yaw: 180 },
            ]
          : [
              { label: '0°', yaw: 0 },
              { label: '45°', yaw: 45 },
              { label: '90°', yaw: 90 },
              { label: '135°', yaw: 135 },
              { label: '180°', yaw: 180 },
              { label: '-135°', yaw: -135 },
              { label: '-90°', yaw: -90 },
              { label: '-45°', yaw: -45 },
            ];

      const cols = 4;
      const rows = Math.ceil(angles.length / cols);
      const cell = Math.min(512, Math.floor(settings.resolution / 2));
      const pad = 24;
      const headerH = 68;
      const labelH = 34;

      const sheet = document.createElement('canvas');
      sheet.width = cols * cell + (cols + 1) * pad;
      sheet.height = headerH + rows * (cell + labelH) + (rows + 1) * pad;
      const ctx = sheet.getContext('2d')!;

      if (!settings.transparentBg) {
        ctx.fillStyle = this.getBackdropFillHex(this.state.backdrop);
        ctx.fillRect(0, 0, sheet.width, sheet.height);
      }

      const isDark = this.state.backdrop === 'dark';
      ctx.fillStyle = settings.transparentBg ? '#2c2320' : isDark ? '#ece5d8' : '#2c2320';
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `ORBITCEL v6.1 TURNAROUND — ${this.state.characterName.toUpperCase()}`,
        pad,
        42
      );

      angles.forEach((a, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = pad + col * (cell + pad);
        const y = headerH + pad + row * (cell + labelH + pad);

        if (!settings.transparentBg) {
          ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(44,35,32,0.15)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, cell, cell);
        }

        const frameCanvas = this.renderOffscreenFrame({
          size: cell,
          transparent: true,
          yaw: a.yaw,
          pitch: this.livePitchDeg,
        });
        ctx.drawImage(frameCanvas, x, y, cell, cell);

        ctx.fillStyle = settings.transparentBg ? '#2c2320' : isDark ? '#d9cdb9' : '#4a3d36';
        ctx.font = '600 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(a.label, x + cell / 2, y + cell + 23);
        ctx.textAlign = 'left';
      });

      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
      this.downloadCanvasPng(sheet, `orbitcel_${slug}_turnaround_${angles.length}angles.png`);
    } finally {
      this.isExporting = false;
      this.renderDirty = true;
    }
  }

  public async buildSpriteSheetBundle(settings: ExportSettings): Promise<SpriteSheetArtifactBundle> {
    this.isExporting = true;
    try {
      const count = Math.max(2, Math.min(60, settings.spriteFrames));
      const cols = Math.max(1, Math.min(count, settings.spriteCols));
      const rows = Math.ceil(count / cols);
      const cell = Math.min(512, Math.max(256, Math.floor(settings.resolution / 2)));
      const totalFrames = this.getTotalFrames();

      const sheet = document.createElement('canvas');
      sheet.width = cols * cell;
      sheet.height = rows * cell;
      const ctx = sheet.getContext('2d')!;

      if (!settings.transparentBg) {
        ctx.fillStyle = this.getBackdropFillHex(this.state.backdrop);
        ctx.fillRect(0, 0, sheet.width, sheet.height);
      }

      const framesMeta: Array<{ index: number; sourceFrame: number; x: number; y: number; w: number; h: number }> = [];

      for (let i = 0; i < count; i++) {
        const srcFrame = (i / count) * totalFrames;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = col * cell;
        const y = row * cell;

        const frameCanvas = this.renderOffscreenFrame({
          size: cell,
          transparent: settings.transparentBg,
          frame: srcFrame,
        });
        ctx.drawImage(frameCanvas, x, y, cell, cell);
        framesMeta.push({ index: i, sourceFrame: Math.round(srcFrame * 10) / 10, x, y, w: cell, h: cell });
      }

      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'character';
      const clipLabel = this.state.timeline.mode === 'custom' ? 'custom' : this.state.timeline.clip;
      const baseName = `orbitcel_${slug}_${clipLabel}_${count}f`;

      const manifest = {
        app: 'ORBITCEL',
        studioMode: 'animasi-studio-v5',
        character: this.state.characterName,
        slug,
        clip: clipLabel,
        yaw: Math.round(this.liveYawDeg),
        pitch: Math.round(this.livePitchDeg),
        renderPass: this.state.renderPass,
        sheetWidth: sheet.width,
        sheetHeight: sheet.height,
        frameWidth: cell,
        frameHeight: cell,
        columns: cols,
        rows,
        frameCount: count,
        fps: settings.videoFps,
        frames: framesMeta,
      };

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        sheet.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat PNG sprite sheet'))), 'image/png');
      });

      return {
        pngBlob,
        manifestJson: JSON.stringify(manifest, null, 2),
        baseName,
        manifest,
      };
    } finally {
      this.isExporting = false;
      this.renderDirty = true;
    }
  }

  public async exportSpriteSheet(settings: ExportSettings): Promise<void> {
    const bundle = await this.buildSpriteSheetBundle(settings);

    const pngUrl = URL.createObjectURL(bundle.pngBlob);
    const a1 = document.createElement('a');
    a1.href = pngUrl;
    a1.download = `${bundle.baseName}.png`;
    a1.click();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 2500);

    const jsonBlob = new Blob([bundle.manifestJson], { type: 'application/json' });
    const jsonUrl = URL.createObjectURL(jsonBlob);
    const a2 = document.createElement('a');
    a2.href = jsonUrl;
    a2.download = `${bundle.baseName}.json`;
    a2.click();
    setTimeout(() => URL.revokeObjectURL(jsonUrl), 2500);
  }

  /**
   * Builds a 360° Multi-Angle Sprite Atlas (8 rows of angles `[0, 45, 90, 135, 180, -135, -90, -45]` × N frames)
   * ready for real-time 3D camera orbiting via `<OrbitcelBillboard3D />` inside `ANIMASI_2d_3d`!
   */
  public async buildMultiAngleAtlasBundle(settings: ExportSettings): Promise<SpriteSheetArtifactBundle> {
    this.isExporting = true;
    try {
      const angles = [0, 45, 90, 135, 180, -135, -90, -45];
      const framesPerAngle = Math.max(4, Math.min(16, settings.spriteFrames));
      const cols = framesPerAngle;
      const rows = angles.length;
      const cell = Math.min(384, Math.max(192, Math.floor(settings.resolution / 3)));
      const totalFrames = this.getTotalFrames();

      const sheet = document.createElement('canvas');
      sheet.width = cols * cell;
      sheet.height = rows * cell;
      const ctx = sheet.getContext('2d')!;

      if (!settings.transparentBg) {
        ctx.fillStyle = this.getBackdropFillHex(this.state.backdrop);
        ctx.fillRect(0, 0, sheet.width, sheet.height);
      }

      for (let r = 0; r < rows; r++) {
        const yaw = angles[r];
        for (let c = 0; c < cols; c++) {
          const srcFrame = (c / cols) * totalFrames;
          const frameCanvas = this.renderOffscreenFrame({
            size: cell,
            transparent: settings.transparentBg,
            yaw,
            pitch: this.livePitchDeg,
            frame: srcFrame,
          });
          ctx.drawImage(frameCanvas, c * cell, r * cell, cell, cell);
        }
      }

      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'character';
      const clipLabel = this.state.timeline.mode === 'custom' ? 'custom' : this.state.timeline.clip;
      const baseName = `orbitcel_${slug}_${clipLabel}_360atlas_8x${cols}`;

      const manifest = {
        app: 'ORBITCEL',
        type: 'multi-angle-360-atlas',
        studioMode: 'animasi-studio-v5.1',
        character: this.state.characterName,
        slug,
        clip: clipLabel,
        pitch: Math.round(this.livePitchDeg),
        angles,
        rows,
        columns: cols,
        frameCount: cols,
        frameWidth: cell,
        frameHeight: cell,
        sheetWidth: sheet.width,
        sheetHeight: sheet.height,
        fps: settings.videoFps,
      };

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        sheet.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat Atlas 360° PNG'))), 'image/png');
      });

      return {
        pngBlob,
        manifestJson: JSON.stringify(manifest, null, 2),
        baseName,
        manifest,
      };
    } finally {
      this.isExporting = false;
      this.renderDirty = true;
    }
  }

  public async exportMultiAngleAtlas(settings: ExportSettings): Promise<void> {
    const bundle = await this.buildMultiAngleAtlasBundle(settings);

    const pngUrl = URL.createObjectURL(bundle.pngBlob);
    const a1 = document.createElement('a');
    a1.href = pngUrl;
    a1.download = `${bundle.baseName}.png`;
    a1.click();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 2500);

    const jsonBlob = new Blob([bundle.manifestJson], { type: 'application/json' });
    const jsonUrl = URL.createObjectURL(jsonBlob);
    const a2 = document.createElement('a');
    a2.href = jsonUrl;
    a2.download = `${bundle.baseName}.json`;
    a2.click();
    setTimeout(() => URL.revokeObjectURL(jsonUrl), 2500);
  }

  /**
   * Builds a 6-frame Lip-Sync Viseme Sprite Sheet bundle (M / A / I / U / E / O) at the active angle
   * + matching JSON manifest for 1-click dialogue lip-sync in Remotion, CapCut, or After Effects!
   */
  public async buildLipSyncSheetBundle(settings: ExportSettings): Promise<SpriteSheetArtifactBundle> {
    this.isExporting = true;
    const prevExpr = this.state.expression;
    const visemes: Array<{ code: string; label: string; mouthShape: ExpressionState['mouthShape'] }> = [
      { code: 'M', label: 'Tertutup (M/B/P)', mouthShape: 'flat' },
      { code: 'A', label: 'Terbuka Lebar (A)', mouthShape: 'shout' },
      { code: 'I', label: 'Gigi Lebar (I/S)', mouthShape: 'teeth' },
      { code: 'U', label: 'Bulat Kecil (U/W)', mouthShape: 'open-o' },
      { code: 'E', label: 'Senyum Terbuka (E)', mouthShape: 'grin' },
      { code: 'O', label: 'Ekspresif (O/H)', mouthShape: 'laugh' },
    ];
    try {
      const cell = Math.min(512, Math.max(256, Math.floor(settings.resolution / 2)));
      const sheet = document.createElement('canvas');
      sheet.width = cell * visemes.length;
      sheet.height = cell;
      const ctx = sheet.getContext('2d')!;

      if (!settings.transparentBg) {
        ctx.fillStyle = this.getBackdropFillHex(this.state.backdrop);
        ctx.fillRect(0, 0, sheet.width, sheet.height);
      }

      const framesMeta: Array<{ index: number; code: string; label: string; mouthShape: string; x: number; y: number; w: number; h: number }> = [];

      for (let i = 0; i < visemes.length; i++) {
        const v = visemes[i];
        this.state = {
          ...this.state,
          expression: {
            ...prevExpr,
            lipSync: false,
            autoBlink: false,
            mouthShape: v.mouthShape,
          },
        };
        const frameCanvas = this.renderOffscreenFrame({
          size: cell,
          transparent: settings.transparentBg,
          yaw: this.liveYawDeg,
          pitch: this.livePitchDeg,
          frame: this.frameFloat,
        });
        ctx.drawImage(frameCanvas, i * cell, 0, cell, cell);
        framesMeta.push({
          index: i,
          code: v.code,
          label: v.label,
          mouthShape: v.mouthShape,
          x: i * cell,
          y: 0,
          w: cell,
          h: cell,
        });
      }

      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'character';
      const yawInt = Math.round(this.liveYawDeg);
      const baseName = `orbitcel_${slug}_lipsync_6viseme_${yawInt}deg`;

      const manifest = {
        app: 'ORBITCEL',
        type: 'lipsync-viseme-sheet',
        version: '6.1',
        character: this.state.characterName,
        yaw: yawInt,
        pitch: Math.round(this.livePitchDeg),
        transparent: settings.transparentBg,
        sheetWidth: sheet.width,
        sheetHeight: sheet.height,
        frameWidth: cell,
        frameHeight: cell,
        visemeCount: visemes.length,
        visemes: framesMeta,
      };

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        sheet.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat Lip-Sync Sheet PNG'))), 'image/png');
      });

      return {
        pngBlob,
        manifestJson: JSON.stringify(manifest, null, 2),
        baseName,
        manifest,
      };
    } finally {
      this.state = { ...this.state, expression: prevExpr };
      this.isExporting = false;
      this.renderDirty = true;
    }
  }

  public async exportLipSyncSheet(settings: ExportSettings): Promise<void> {
    const bundle = await this.buildLipSyncSheetBundle(settings);

    const pngUrl = URL.createObjectURL(bundle.pngBlob);
    const a1 = document.createElement('a');
    a1.href = pngUrl;
    a1.download = `${bundle.baseName}.png`;
    a1.click();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 2500);

    const jsonBlob = new Blob([bundle.manifestJson], { type: 'application/json' });
    const jsonUrl = URL.createObjectURL(jsonBlob);
    const a2 = document.createElement('a');
    a2.href = jsonUrl;
    a2.download = `${bundle.baseName}.json`;
    a2.click();
    setTimeout(() => URL.revokeObjectURL(jsonUrl), 2500);
  }

  public async exportVideoWebM(
    settings: ExportSettings,
    onProgress: (pct: number) => void
  ): Promise<void> {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Browser Anda belum mendukung perekaman video MediaRecorder.');
    }

    this.isExporting = true;
    // Clamp 60fps capture gently to 768px max on laptops for rock-solid zero-drift frame pacing!
    const size = Math.min(settings.videoFps >= 60 ? 768 : 1024, settings.resolution);
    const fps = settings.videoFps;
    const totalAnimFrames = this.getTotalFrames();
    const audioDur = this.lipSyncEnvelope?.durationSec ?? 0;
    const baseLoopSec = totalAnimFrames / BASE_ANIM_FPS / Math.max(0.25, this.state.timeline.speed);
    const targetSec =
      settings.videoMode === 'turntable'
        ? 3.0
        : audioDur > 0.25 && this.state.expression.lipSync
          ? Math.min(18, Math.max(baseLoopSec, audioDur))
          : Math.max(1.0, baseLoopSec);
    const durationFrames = Math.max(fps, Math.round(targetSec * fps));

    const recCanvas = document.createElement('canvas');
    recCanvas.width = size;
    recCanvas.height = size;
    const ctx = recCanvas.getContext('2d')!;

    // Prefer manual frame-paced captureStream(0) + track.requestFrame() to eliminate laptop drift!
    const videoStream = recCanvas.captureStream(0);
    const videoTrack = videoStream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
    const hasManualFrame = typeof videoTrack?.requestFrame === 'function';
    const captureStream = hasManualFrame ? videoStream : recCanvas.captureStream(fps);

    // Optional uploaded dialog audio muxing via Web Audio API!
    let audioCtx: AudioContext | null = null;
    let audioSourceNode: AudioBufferSourceNode | null = null;
    const tracks: MediaStreamTrack[] = [...captureStream.getVideoTracks()];
    let hasAudioTrack = false;

    if (this.audioSourceUrl && this.state.expression.lipSync) {
      try {
        const AudioCtxCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtxCtor();
        const resp = await fetch(this.audioSourceUrl);
        const arr = await resp.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arr);
        const dest = audioCtx.createMediaStreamDestination();
        audioSourceNode = audioCtx.createBufferSource();
        audioSourceNode.buffer = decoded;
        audioSourceNode.loop = true;
        audioSourceNode.playbackRate.value = this.state.timeline.speed;
        audioSourceNode.connect(dest);
        for (const t of dest.stream.getAudioTracks()) {
          tracks.push(t);
          hasAudioTrack = true;
        }
      } catch {
        audioCtx?.close().catch(() => {});
        audioCtx = null;
        audioSourceNode = null;
      }
    }

    const combinedStream = new MediaStream(tracks);
    const mimeCandidates = hasAudioTrack
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: fps >= 60 ? 9_000_000 : 6_000_000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start();
    if (audioSourceNode) {
      audioSourceNode.start(0);
    }
    const startYaw = this.liveYawDeg;
    const frameIntervalMs = 1000 / fps;
    const recStartTime = performance.now();

    try {
      for (let i = 0; i < durationFrames; i++) {
        const progress = i / durationFrames;
        const sampleYaw = settings.videoMode === 'turntable' ? startYaw + progress * 360 : startYaw;
        const sampleAnimFrame =
          settings.videoMode === 'turntable' || (hasAudioTrack && audioDur > 0.25)
            ? (i / fps) * BASE_ANIM_FPS * this.state.timeline.speed
            : progress * totalAnimFrames;

        const rendered = this.renderOffscreenFrame({
          size,
          transparent: settings.transparentBg,
          yaw: sampleYaw,
          pitch: this.livePitchDeg,
          frame: sampleAnimFrame,
        });

        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(rendered, 0, 0, size, size);
        if (hasManualFrame) {
          videoTrack.requestFrame?.();
        }

        onProgress(Math.round(((i + 1) / durationFrames) * 100));
        // Drift-compensated pacing against wall clock so final video length matches exact FPS!
        const nextDue = recStartTime + (i + 1) * frameIntervalMs;
        const waitMs = Math.max(4, nextDue - performance.now());
        await new Promise((r) => setTimeout(r, waitMs));
      }

      if (audioSourceNode) {
        try {
          audioSourceNode.stop();
        } catch {
          // already stopped
        }
      }
      recorder.stop();
      await donePromise;

      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
      const a = document.createElement('a');
      a.href = url;
      a.download = `orbitcel_${slug}_${settings.videoMode}_${fps}fps${hasAudioTrack ? '_audio' : ''}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } finally {
      audioCtx?.close().catch(() => {});
      this.isExporting = false;
      this.renderDirty = true;
    }
  }

  private downloadCanvasPng(canvas: HTMLCanvasElement, filename: string): void {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.props3D.dispose();
    this.charTexture.dispose();
    this.exportCharTexture.dispose();
    this.actorCard.geometry.dispose();
    (this.actorCard.material as THREE.Material).dispose();
    this.floorGuideGroup.traverse((o) => {
      if (o instanceof THREE.Line) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.renderer.dispose();
  }
}
