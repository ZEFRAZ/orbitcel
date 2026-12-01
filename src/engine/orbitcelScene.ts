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
  PropId,
  RenderPassId,
  StageBackdropId,
  WorkbenchState,
} from '../types/workbench';
import {
  addPose,
  evaluateCustomKeyframes,
  evaluatePresetClip,
  lerpPose,
} from './animations';
import { sampleLipSyncAtTime } from './audioLipSync';
import { IKHandleId, drawIKGizmoOverlay, hitTestIKHandle, solveIKDragStep } from './ik2d';
import { CHAR_H, CHAR_W, P2, clamp } from './pen2d';
import { CharacterKinematics25D, solveCharacterKinematics25D } from './rig25d';
import { renderStudioCharacter2D } from './studio2dRenderer';
import { getStudioBodyMetrics } from './studioWardrobe';

const BASE_ANIM_FPS = 24;

export interface EngineCallbacks {
  onFrameTick: (frame: number) => void;
  onCameraChange: (patch: Partial<CameraState>) => void;
  onPoseDrag?: (pose: JointPose) => void;
}

/**
 * ORBITCEL Three.js + Pure Animasi Studio True 2D Cel Character Engine.
 *
 * Uses Three.js (`WebGLRenderer`, `Scene`, `OrthographicCamera` / `PerspectiveCamera`,
 * 3D floor turntable compass ring & supersampled CanvasTexture Actor Card) to host
 * the 360° `Animasi Studio` (`ANIMASI_2d_3d` DNA) 2D character renderer.
 */
export class OrbitCelEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly worldScene: THREE.Scene;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private readonly perspCamera: THREE.PerspectiveCamera;
  private readonly floorGuideGroup: THREE.Group;
  private readonly actorCard: THREE.Mesh;

  // High-resolution supersampled 2D character texture (1400x2100 = 2x Retina of 700x1050 design space)
  private readonly charCanvas: HTMLCanvasElement;
  private readonly charCtx: CanvasRenderingContext2D;
  private readonly charTexture: THREE.CanvasTexture;
  private readonly onionCanvas: HTMLCanvasElement;
  private readonly onionCtx: CanvasRenderingContext2D;

  private readonly callbacks: EngineCallbacks;
  private state: WorkbenchState;
  private rafId: number | null = null;
  private lastTime = 0;
  private frameFloat = 0;
  private clockSec = 0;
  private isExporting = false;

  // Audio Lip-Sync & Secondary Physics State
  private lipSyncEnvelope: AudioLipSyncEnvelope | null = null;
  private customPropImage: HTMLImageElement | null = null;
  private customPropUrlLoaded: string | null = null;
  private prevYawDeg = 0;
  private springLagPx = 0;

  // Smooth clip crossfade
  private lastPoseRendered: JointPose | null = null;
  private blendFromPose: JointPose | null = null;
  private blendElapsed = 1;
  private readonly blendDuration = 0.16;

  // Pointer drag + 2-Bone IK raycasting state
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
  private lastNotifiedFrame = -1;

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
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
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

    // 2. Supersampled 2x Retina 2D Actor Card mounted upright inside Three.js scene!
    this.charCanvas = document.createElement('canvas');
    this.charCanvas.width = CHAR_W * 2;
    this.charCanvas.height = CHAR_H * 2;
    this.charCtx = this.charCanvas.getContext('2d')!;

    this.onionCanvas = document.createElement('canvas');
    this.onionCanvas.width = CHAR_W * 2;
    this.onionCanvas.height = CHAR_H * 2;
    this.onionCtx = this.onionCanvas.getContext('2d')!;

    this.charTexture = new THREE.CanvasTexture(this.charCanvas);
    this.charTexture.colorSpace = THREE.SRGBColorSpace;
    this.charTexture.minFilter = THREE.LinearFilter;
    this.charTexture.magFilter = THREE.LinearFilter;
    this.charTexture.generateMipmaps = false;

    const cardH = 2.68;
    const cardW = cardH * (CHAR_W / CHAR_H);
    const cardGeo = new THREE.PlaneGeometry(cardW, cardH);
    // Align soleY (980 / 1050) precisely to Three.js floor y = 0!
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

    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }

    this.bindPointerEvents();
    this.startLoop();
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

    // Front (+Z) arrow tick rotating accurately in Three.js 3D space!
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

  public setLipSyncEnvelope(env: AudioLipSyncEnvelope | null): void {
    this.lipSyncEnvelope = env;
  }

  public updateState(next: WorkbenchState): void {
    const prevClip = this.state.timeline.clip;
    const prevMode = this.state.timeline.mode;
    const prevFrame = this.state.timeline.currentFrame;

    if (next.propCustom.customImageDataUrl !== this.customPropUrlLoaded) {
      this.customPropUrlLoaded = next.propCustom.customImageDataUrl;
      if (this.customPropUrlLoaded) {
        const img = new Image();
        img.onload = () => {
          this.customPropImage = img;
        };
        img.src = this.customPropUrlLoaded;
      } else {
        this.customPropImage = null;
      }
    }

    if (next.timeline.clip !== prevClip || next.timeline.mode !== prevMode) {
      if (this.lastPoseRendered) {
        this.blendFromPose = this.lastPoseRendered;
        this.blendElapsed = 0;
      }
      this.frameFloat = next.timeline.currentFrame;
    } else if (
      Math.abs(next.timeline.currentFrame - this.lastNotifiedFrame) > 0.01 &&
      next.timeline.currentFrame !== prevFrame
    ) {
      this.frameFloat = next.timeline.currentFrame;
    }

    this.state = next;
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
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.viewWidth, this.viewHeight, false);
    this.updateCameraMatrices(this.viewWidth / this.viewHeight);
  }

  private updateCameraMatrices(aspect: number, yawOverride?: number, pitchOverride?: number): void {
    const yawDeg = yawOverride ?? this.state.camera.yaw;
    const pitchDeg = pitchOverride ?? this.state.camera.pitch;
    const zoom = this.state.camera.zoom;

    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const pitch = THREE.MathUtils.degToRad(pitchDeg);

    const targetY = 1.05;
    const dist = 5.8;

    const cosP = Math.cos(pitch);
    const camX = Math.sin(yaw) * cosP * dist;
    const camY = targetY + Math.sin(pitch) * dist;
    const camZ = Math.cos(yaw) * cosP * dist;

    const halfH = 1.48 / zoom;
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

    // Cylindrical billboard: Actor card rotates around Y to cleanly face camera while floor ring spins in 3D!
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
      basePose = evaluatePresetClip(this.state.timeline.clip, phase);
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
    }
  ): { pose: JointPose; basePose: JointPose; effYaw: number; effPitch: number } {
    const ev = this.evaluatePoseAndExpression(
      options.frameValue,
      options.timeSec,
      options.disableBlend
    );
    const effYaw = ev.cameraYawOverride ?? options.yawDeg;
    const effPitch = ev.cameraPitchOverride ?? options.pitchDeg;
    const activeProp = ev.propOverride ?? this.getActiveProp();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Fit 700x1050 design space cleanly centered inside any aspect ratio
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
    });

    ctx.restore();
    return { pose: ev.pose, basePose: ev.basePose, effYaw, effPitch };
  }

  private renderOnionGhost(frameDelta: number, tintHex: string, alpha: number): void {
    const total = this.getTotalFrames();
    const f = (((this.frameFloat + frameDelta) % total) + total) % total;
    const g = this.onionCtx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.onionCanvas.width, this.onionCanvas.height);

    this.drawCharacterOntoContext(g, this.onionCanvas.width, this.onionCanvas.height, {
      yawDeg: this.state.camera.yaw,
      pitchDeg: this.state.camera.pitch,
      frameValue: f,
      timeSec: f / BASE_ANIM_FPS,
      pass: 'flat',
      disableBlend: true,
    });

    // Tint the onion ghost uniformly cleanly using source-in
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
      yawDeg: this.state.camera.yaw,
      pitchDeg: this.state.camera.pitch,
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

    // Live IK Gizmo Handles (NEVER drawn into exports!)
    if (
      this.state.poseEditor.ikDragEnabled &&
      this.state.style.showGridLines &&
      this.state.renderPass !== 'depth' &&
      this.state.renderPass !== 'lineart'
    ) {
      const kin = this.computeKinematicsForPose(main.pose, main.effYaw, main.effPitch);
      this.charCtx.save();
      const s = this.charCanvas.width / CHAR_W;
      this.charCtx.setTransform(s, 0, 0, s, 0, 0);
      drawIKGizmoOverlay(this.charCtx, kin, this.activeIKHandle, this.hoverIKHandle);
      this.charCtx.restore();
    }

    this.charTexture.needsUpdate = true;

    this.floorGuideGroup.visible =
      this.state.style.showGridLines &&
      this.state.renderPass !== 'lineart' &&
      this.state.renderPass !== 'depth';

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
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.isExporting) return;

      this.clockSec += dt;
      this.blendElapsed += dt;

      const totalFrames = this.getTotalFrames();

      if (this.state.timeline.playing) {
        this.frameFloat += dt * BASE_ANIM_FPS * this.state.timeline.speed;
        if (this.state.timeline.loop) {
          this.frameFloat = ((this.frameFloat % totalFrames) + totalFrames) % totalFrames;
        } else if (this.frameFloat >= totalFrames - 1) {
          this.frameFloat = totalFrames - 1;
        }
        const intFrame = Math.floor(this.frameFloat);
        if (intFrame !== this.lastNotifiedFrame) {
          this.lastNotifiedFrame = intFrame;
          this.callbacks.onFrameTick(intFrame);
        }
      }

      if (this.state.camera.autoTurntable && !this.isDragging) {
        let nextYaw = this.state.camera.yaw + this.state.camera.turntableSpeed * dt;
        if (nextYaw > 180) nextYaw -= 360;
        if (nextYaw < -180) nextYaw += 360;
        this.state = {
          ...this.state,
          camera: { ...this.state.camera, yaw: nextYaw },
        };
        this.callbacks.onCameraChange({ yaw: Math.round(nextYaw) });
      }

      // Secondary Spring Follow-Through (yaw angular velocity damps smoothly into cape/hair/plume trail!)
      let yawDelta = this.state.camera.yaw - this.prevYawDeg;
      if (yawDelta > 180) yawDelta -= 360;
      if (yawDelta < -180) yawDelta += 360;
      this.prevYawDeg = this.state.camera.yaw;
      const targetSpring = clamp(yawDelta * 2.8, -32, 32);
      this.springLagPx = this.springLagPx * Math.exp(-8 * dt) + targetSpring * (1 - Math.exp(-12 * dt));

      this.updateCameraMatrices(this.viewWidth / this.viewHeight);
      this.renderLiveFrame();
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private bindPointerEvents(): void {
    const el = this.canvas;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;

      // Check direct 2-Bone IK Handle hit on Actor Card first!
      if (this.state.poseEditor.ikDragEnabled && this.callbacks.onPoseDrag) {
        const pt = this.screenToDesignPoint(e.clientX, e.clientY);
        if (pt) {
          const ev = this.evaluatePoseAndExpression(this.frameFloat, this.clockSec, true);
          const kin = this.computeKinematicsForPose(
            ev.pose,
            ev.cameraYawOverride ?? this.state.camera.yaw,
            ev.cameraPitchOverride ?? this.state.camera.pitch
          );
          const hit = hitTestIKHandle(kin, pt[0], pt[1]);
          if (hit) {
            this.activeIKHandle = hit;
            this.ikDragStartDesignPt = pt;
            this.ikStartBasePose = clonePose(ev.basePose);
            this.ikStartEditorPose = clonePose(this.state.poseEditor.pose);
            el.setPointerCapture(e.pointerId);
            return;
          }
        }
      }

      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragStartYaw = this.state.camera.yaw;
      this.dragStartPitch = this.state.camera.pitch;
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
          cameraYawDeg: this.state.camera.yaw,
          cameraPitchDeg: this.state.camera.pitch,
          metrics: this.getKinematicsMetrics(),
          proportions: this.state.proportions,
        });
        this.callbacks.onPoseDrag(nextPose);
        return;
      }

      if (!this.isDragging) {
        if (this.state.poseEditor.ikDragEnabled) {
          const pt = this.screenToDesignPoint(e.clientX, e.clientY);
          if (pt && this.lastPoseRendered) {
            const kin = this.computeKinematicsForPose(this.lastPoseRendered, this.state.camera.yaw, this.state.camera.pitch);
            const h = hitTestIKHandle(kin, pt[0], pt[1]);
            this.hoverIKHandle = h;
            el.style.cursor = h ? 'pointer' : 'grab';
          } else {
            this.hoverIKHandle = null;
            el.style.cursor = 'grab';
          }
        }
        return;
      }

      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;

      let nextYaw = this.dragStartYaw - dx * 0.65;
      while (nextYaw > 180) nextYaw -= 360;
      while (nextYaw < -180) nextYaw += 360;

      const nextPitch = THREE.MathUtils.clamp(this.dragStartPitch + dy * 0.28, -25, 45);

      this.state = {
        ...this.state,
        camera: { ...this.state.camera, yaw: nextYaw, pitch: nextPitch },
      };

      this.callbacks.onCameraChange({
        yaw: Math.round(nextYaw),
        pitch: Math.round(nextPitch),
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.activeIKHandle) {
        this.activeIKHandle = null;
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        return;
      }
      if (!this.isDragging) return;
      this.isDragging = false;
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? -0.08 : 0.08;
      const nextZoom = THREE.MathUtils.clamp(
        Math.round((this.state.camera.zoom + factor) * 100) / 100,
        0.6,
        2.2
      );
      this.state = {
        ...this.state,
        camera: { ...this.state.camera, zoom: nextZoom },
      };
      this.callbacks.onCameraChange({ zoom: nextZoom });
    };

    const onDoubleClick = () => {
      this.state = {
        ...this.state,
        camera: { ...this.state.camera, pitch: 6, zoom: 1.0 },
      };
      this.callbacks.onCameraChange({ pitch: 6, zoom: 1.0 });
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
  // PRODUCTION EXPORTERS (PNG, TURNAROUND 4/8, SPRITE SHEET + JSON, WEBM)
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

    const fg = document.createElement('canvas');
    fg.width = size;
    fg.height = size;
    const fgCtx = fg.getContext('2d')!;
    const fVal = frame ?? this.frameFloat;

    this.drawCharacterOntoContext(fgCtx, size, size, {
      yawDeg: yaw ?? this.state.camera.yaw,
      pitchDeg: pitch ?? this.state.camera.pitch,
      frameValue: fVal,
      timeSec: fVal / BASE_ANIM_FPS,
      pass: activePass,
      disableBlend: true,
    });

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
      const yawInt = Math.round(this.state.camera.yaw);
      const frameInt = Math.floor(this.frameFloat);
      this.downloadCanvasPng(out, `orbitcel_${slug}_${this.state.renderPass}_f${frameInt}_${yawInt}deg.png`);
    } finally {
      this.isExporting = false;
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
        `ORBITCEL TURNAROUND — ${this.state.characterName.toUpperCase()} (ANIMASI STUDIO)`,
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
          pitch: this.state.camera.pitch,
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
    }
  }

  public exportSpriteSheet(settings: ExportSettings): void {
    this.isExporting = true;
    try {
      const count = Math.max(2, Math.min(48, settings.spriteFrames));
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

      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
      const clipLabel = this.state.timeline.mode === 'custom' ? 'custom' : this.state.timeline.clip;
      const baseName = `orbitcel_${slug}_sprite_${clipLabel}_${count}f`;

      this.downloadCanvasPng(sheet, `${baseName}.png`);

      const manifest = {
        app: 'ORBITCEL',
        studioMode: 'animasi-studio-v4',
        character: this.state.characterName,
        clip: clipLabel,
        yaw: Math.round(this.state.camera.yaw),
        pitch: Math.round(this.state.camera.pitch),
        renderPass: this.state.renderPass,
        sheetWidth: sheet.width,
        sheetHeight: sheet.height,
        frameWidth: cell,
        frameHeight: cell,
        columns: cols,
        rows,
        fps: settings.videoFps,
        frames: framesMeta,
      };

      const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      this.isExporting = false;
    }
  }

  public async exportVideoWebM(
    settings: ExportSettings,
    onProgress: (pct: number) => void
  ): Promise<void> {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Browser Anda belum mendukung perekaman video MediaRecorder.');
    }

    this.isExporting = true;
    const size = Math.min(1024, settings.resolution);
    const fps = settings.videoFps;
    const totalAnimFrames = this.getTotalFrames();
    const durationFrames =
      settings.videoMode === 'turntable'
        ? fps * 3
        : Math.max(fps, Math.round((totalAnimFrames / BASE_ANIM_FPS) * fps));

    const recCanvas = document.createElement('canvas');
    recCanvas.width = size;
    recCanvas.height = size;
    const ctx = recCanvas.getContext('2d')!;

    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

    const stream = recCanvas.captureStream(fps);
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 6_000_000,
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start();
    const startYaw = this.state.camera.yaw;

    try {
      for (let i = 0; i < durationFrames; i++) {
        const progress = i / durationFrames;
        const sampleYaw = settings.videoMode === 'turntable' ? startYaw + progress * 360 : startYaw;
        const sampleAnimFrame =
          settings.videoMode === 'turntable'
            ? (i / fps) * BASE_ANIM_FPS * this.state.timeline.speed
            : progress * totalAnimFrames;

        const rendered = this.renderOffscreenFrame({
          size,
          transparent: settings.transparentBg && this.state.backdrop === 'transparent',
          yaw: sampleYaw,
          pitch: this.state.camera.pitch,
          frame: sampleAnimFrame,
        });

        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(rendered, 0, 0, size, size);

        onProgress(Math.round(((i + 1) / durationFrames) * 100));
        await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
      }

      recorder.stop();
      await donePromise;

      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const slug = this.state.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'character';
      const a = document.createElement('a');
      a.href = url;
      a.download = `orbitcel_${slug}_${settings.videoMode}_${fps}fps.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } finally {
      this.isExporting = false;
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
    this.charTexture.dispose();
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
