import * as THREE from 'three';
import { PropCustomizationState, PropId, RenderPassId } from '../types/workbench';
import { CHAR_H, CHAR_SOLE_Y, CHAR_W } from './pen2d';
import { CharacterKinematics25D } from './rig25d';

const CARD_H = 2.68;
const CARD_W = CARD_H * (CHAR_W / CHAR_H);
const INK_HEX = 0x241726;

function createCelGradientTexture(): THREE.DataTexture {
  // 3-band crisp cel ramp matching 2D anime/studio shading
  const data = new Uint8Array([
    145, 145, 145, 255,
    225, 225, 225, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Real Three.js 3D Cel-Shaded Prop Engine with Inverted-Hull Ink Outlines + GLB/GLTF Importer!
 * Syncs smoothly to exact 2.5D character hand/head/torso/back sockets at 60 FPS across 360° angles.
 */
export class Props3DManager {
  public readonly rootGroup = new THREE.Group();
  private readonly socketGroup = new THREE.Group();
  private readonly propContainer = new THREE.Group();
  private readonly handClaspGroup = new THREE.Group();
  private readonly handClaspMat: THREE.MeshToonMaterial;

  private readonly gradientMap: THREE.DataTexture;
  private readonly outlineMat: THREE.MeshBasicMaterial;
  private readonly depthMat: THREE.MeshBasicMaterial;
  private readonly lineartFillMat: THREE.MeshBasicMaterial;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.AmbientLight;
  private readonly rimLight: THREE.DirectionalLight;

  private gltfLoaderPromise: Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader> | null = null;
  private builtCache = new Map<string, THREE.Group>();
  private activeMeshKey: string | null = null;
  private activeMeshGroup: THREE.Group | null = null;

  private customGlbUrlLoaded: string | null = null;
  private customGlbGroup: THREE.Group | null = null;
  private flagClothMesh: THREE.Mesh | null = null;
  private flagBasePositions: Float32Array | null = null;

  constructor(scene: THREE.Scene) {
    this.gradientMap = createCelGradientTexture();
    this.outlineMat = new THREE.MeshBasicMaterial({
      color: INK_HEX,
      side: THREE.BackSide,
    });
    this.depthMat = new THREE.MeshBasicMaterial({ color: 0xd0d0d0 });
    this.lineartFillMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Dedicated cel lighting for 3D props (actorCard uses MeshBasicMaterial so lights only affect 3D props!)
    this.fillLight = new THREE.AmbientLight(0xfff6e8, 0.72);
    this.keyLight = new THREE.DirectionalLight(0xfff8ec, 1.35);
    this.keyLight.position.set(2.4, 3.6, 3.2);
    this.rimLight = new THREE.DirectionalLight(0xbbe0ff, 0.42);
    this.rimLight.position.set(-2.5, 2.0, -2.5);

    this.rootGroup.add(this.fillLight);
    this.rootGroup.add(this.keyLight);
    this.rootGroup.add(this.rimLight);

    this.socketGroup.add(this.propContainer);

    // Foreground Cel-Shaded Hand-Grip Clasp (curled fingers + thumb wrapping cleanly IN FRONT of 3D handle!)
    this.handClaspMat = this.toonMat(0xebb894);
    const addFinger = (yOff: number, r: number, len: number) => {
      const geo = new THREE.CapsuleGeometry(r, len, 4, 8);
      const m = new THREE.Mesh(geo, this.handClaspMat);
      m.userData.origMaterial = this.handClaspMat;
      m.position.set(0, yOff, 0.048);
      m.rotation.z = Math.PI / 2;
      const out = new THREE.Mesh(geo, this.outlineMat);
      out.userData.isOutline = true;
      out.scale.setScalar(1.18);
      m.add(out);
      this.handClaspGroup.add(m);
    };
    addFinger(0.022, 0.017, 0.036);
    addFinger(0.002, 0.017, 0.038);
    addFinger(-0.018, 0.016, 0.034);
    // Thumb crossing gently over top
    const thumbGeo = new THREE.CapsuleGeometry(0.017, 0.030, 4, 8);
    const thumb = new THREE.Mesh(thumbGeo, this.handClaspMat);
    thumb.userData.origMaterial = this.handClaspMat;
    thumb.position.set(0.015, 0.036, 0.056);
    thumb.rotation.z = 0.55;
    const thumbOut = new THREE.Mesh(thumbGeo, this.outlineMat);
    thumbOut.userData.isOutline = true;
    thumbOut.scale.setScalar(1.18);
    thumb.add(thumbOut);
    this.handClaspGroup.add(thumb);
    this.socketGroup.add(this.handClaspGroup);

    this.rootGroup.add(this.socketGroup);
    scene.add(this.rootGroup);
  }

  public hasActive3DProp(
    activeProp: Exclude<PropId, 'auto'>,
    propCustom: PropCustomizationState,
    mannequinMode: boolean
  ): boolean {
    if (mannequinMode) return false;
    if (propCustom.renderMode !== '3d') return false;
    if (propCustom.customGlbUrl) return true;
    if (propCustom.customImageDataUrl) return false;
    return activeProp !== 'none';
  }

  public syncCustomGlb(glbUrl: string | null, onLoaded?: () => void): void {
    if (glbUrl === this.customGlbUrlLoaded) return;
    this.customGlbUrlLoaded = glbUrl;

    if (this.customGlbGroup) {
      this.disposeGroup(this.customGlbGroup);
      this.customGlbGroup = null;
    }

    if (!glbUrl) {
      if (this.activeMeshKey === 'custom-glb') {
        this.clearCurrentProp();
      }
      return;
    }

    if (!this.gltfLoaderPromise) {
      this.gltfLoaderPromise = import('three/examples/jsm/loaders/GLTFLoader.js').then(
        ({ GLTFLoader }) => new GLTFLoader()
      );
    }

    void this.gltfLoaderPromise
      .then((loader) => {
        if (this.customGlbUrlLoaded !== glbUrl) return;
        loader.load(
          glbUrl,
          (gltf) => {
            if (this.customGlbUrlLoaded !== glbUrl) return;
            const wrapper = new THREE.Group();
            const model = gltf.scene;

            // Normalize bounding box to clean character-hand scale (~0.52 world units)
            const box = new THREE.Box3().setFromObject(model);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const normScale = 0.52 / maxDim;

            model.position.set(-center.x * normScale, -center.y * normScale, -center.z * normScale);
            model.scale.setScalar(normScale);

            wrapper.add(model);
            this.customGlbGroup = wrapper;
            if (this.activeMeshKey === 'custom-glb') {
              this.activeMeshKey = null;
            }
            onLoaded?.();
          },
          undefined,
          () => {
            // Ignore corrupt/cancelled GLB loads safely
          }
        );
      })
      .catch(() => {
        // Ignore dynamic chunk failure safely
      });
  }

  private toonMat(color: number, opts?: { transparent?: boolean; opacity?: number; emissive?: number; side?: THREE.Side }): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: this.gradientMap,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts?.emissive !== undefined ? 0.35 : 0,
      side: opts?.side ?? THREE.FrontSide,
    });
  }

  private addPart(
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    color: number,
    opts?: {
      pos?: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
      outline?: number;
      transparent?: boolean;
      opacity?: number;
      emissive?: number;
      side?: THREE.Side;
      noOutline?: boolean;
    }
  ): THREE.Mesh {
    const mat = this.toonMat(color, opts);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.origMaterial = mat;
    mesh.userData.origColorHex = color;
    if (opts?.pos) mesh.position.set(...opts.pos);
    if (opts?.rot) mesh.rotation.set(...opts.rot);
    if (opts?.scale) mesh.scale.set(...opts.scale);
    parent.add(mesh);

    if (!opts?.noOutline && !opts?.transparent) {
      const thickness = opts?.outline ?? 1.075;
      const outMesh = new THREE.Mesh(geo, this.outlineMat);
      outMesh.userData.isOutline = true;
      outMesh.scale.setScalar(thickness);
      mesh.add(outMesh);
    }
    return mesh;
  }

  private buildProceduralProp(prop: Exclude<PropId, 'auto' | 'none'>): THREE.Group {
    const g = new THREE.Group();

    switch (prop) {
      case 'bottle': {
        // 3D Glowing Potion / Medicine Glass Flask
        this.addPart(g, new THREE.SphereGeometry(0.145, 16, 14), 0x3ec6b8, { pos: [0, 0.14, 0], outline: 1.09, emissive: 0x1a7f76 });
        this.addPart(g, new THREE.CylinderGeometry(0.052, 0.062, 0.12, 12), 0xdceef2, { pos: [0, 0.285, 0], outline: 1.11 });
        this.addPart(g, new THREE.TorusGeometry(0.056, 0.014, 8, 14), 0xc5dce2, { pos: [0, 0.34, 0], rot: [Math.PI / 2, 0, 0], outline: 1.12 });
        this.addPart(g, new THREE.CylinderGeometry(0.044, 0.036, 0.075, 10), 0xa86f42, { pos: [0, 0.375, 0], outline: 1.12 });
        // Gloss bead
        this.addPart(g, new THREE.SphereGeometry(0.034, 8, 8), 0xeaffff, { pos: [-0.055, 0.19, 0.11], noOutline: true });
        break;
      }

      case 'sword': {
        // 3D Cel-Shaded Hero Sword
        this.addPart(g, new THREE.CylinderGeometry(0.024, 0.026, 0.20, 10), 0x5c3a24, { pos: [0, -0.02, 0], outline: 1.15 });
        this.addPart(g, new THREE.SphereGeometry(0.042, 10, 10), 0xd9a84c, { pos: [0, -0.135, 0], outline: 1.12 });
        this.addPart(g, new THREE.BoxGeometry(0.24, 0.044, 0.055), 0xd9a84c, { pos: [0, 0.09, 0], outline: 1.1 });
        // Diamond beveled blade
        this.addPart(g, new THREE.BoxGeometry(0.075, 0.62, 0.022), 0xcbd5df, { pos: [0, 0.42, 0], outline: 1.08 });
        this.addPart(g, new THREE.ConeGeometry(0.052, 0.15, 4), 0xdbe4ed, { pos: [0, 0.80, 0], rot: [0, Math.PI / 4, 0], scale: [1.02, 1, 0.42], outline: 1.1 });
        break;
      }

      case 'bambu_runcing': {
        // 3D Bambu Runcing with bamboo nodes & red-white cloth band
        this.addPart(g, new THREE.CylinderGeometry(0.026, 0.029, 0.96, 10), 0x9c8248, { pos: [0, 0.32, 0], outline: 1.14 });
        for (const ny of [-0.06, 0.22, 0.50]) {
          this.addPart(g, new THREE.TorusGeometry(0.031, 0.008, 6, 12), 0x6e592d, { pos: [0, ny, 0], rot: [Math.PI / 2, 0, 0], outline: 1.15 });
        }
        // Sharp beveled bamboo spearhead
        this.addPart(g, new THREE.ConeGeometry(0.032, 0.24, 8), 0xd8c38a, { pos: [0, 0.91, 0], outline: 1.12 });
        // Merah-Putih tie ribbon
        this.addPart(g, new THREE.CylinderGeometry(0.036, 0.036, 0.07, 10), 0xc82b2b, { pos: [0, 0.66, 0], outline: 1.12 });
        this.addPart(g, new THREE.BoxGeometry(0.16, 0.042, 0.012), 0xc82b2b, { pos: [0.09, 0.66, 0], rot: [0, 0, -0.25], outline: 1.12 });
        this.addPart(g, new THREE.BoxGeometry(0.14, 0.038, 0.012), 0xf6f3eb, { pos: [0.08, 0.62, 0.006], rot: [0, 0, -0.35], outline: 1.12 });
        break;
      }

      case 'bendera_indonesia': {
        // 3D Flagpole + animated waving Merah Putih flag
        this.addPart(g, new THREE.CylinderGeometry(0.022, 0.024, 1.18, 10), 0x7c5434, { pos: [0, 0.44, 0], outline: 1.15 });
        this.addPart(g, new THREE.SphereGeometry(0.045, 10, 10), 0xe2b44c, { pos: [0, 1.05, 0], outline: 1.12 });

        // Flag canvas with crisp Merah-Putih split using 2 stacked planes or vertex-colored subdivided plane
        const flagGeo = new THREE.PlaneGeometry(0.64, 0.40, 12, 4);
        flagGeo.translate(0.32, 0, 0);
        const pos = flagGeo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const isRed = y >= -0.001;
          colors[i * 3] = isRed ? 0.84 : 0.97;
          colors[i * 3 + 1] = isRed ? 0.14 : 0.95;
          colors[i * 3 + 2] = isRed ? 0.14 : 0.92;
        }
        flagGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const flagMat = new THREE.MeshToonMaterial({
          vertexColors: true,
          gradientMap: this.gradientMap,
          side: THREE.DoubleSide,
        });
        const flagMesh = new THREE.Mesh(flagGeo, flagMat);
        flagMesh.userData.origMaterial = flagMat;
        flagMesh.position.set(0.015, 0.80, 0);
        g.add(flagMesh);
        this.flagClothMesh = flagMesh;
        this.flagBasePositions = new Float32Array(pos.array as Float32Array);
        break;
      }

      case 'keris_hunus': {
        // 3D Keris Nusantara with carved hilt & wavy luk blade
        this.addPart(g, new THREE.CylinderGeometry(0.032, 0.024, 0.14, 10), 0x5c361e, { pos: [0, -0.03, 0], rot: [0, 0, 0.25], outline: 1.14 });
        this.addPart(g, new THREE.CylinderGeometry(0.042, 0.032, 0.045, 10), 0xd8a846, { pos: [0.01, 0.055, 0], outline: 1.12 });
        this.addPart(g, new THREE.BoxGeometry(0.16, 0.045, 0.032), 0x4b515a, { pos: [0.02, 0.095, 0], rot: [0, 0, 0.18], outline: 1.12 });
        // Wavy luk segments
        const lukOffsets = [0, 0.026, -0.024, 0.022, -0.018, 0.012, 0];
        for (let i = 0; i < lukOffsets.length - 1; i++) {
          const y0 = 0.12 + i * 0.085;
          const x0 = lukOffsets[i];
          const x1 = lukOffsets[i + 1];
          const w = Math.max(0.026, 0.068 - i * 0.008);
          this.addPart(g, new THREE.BoxGeometry(w, 0.105, 0.016), i % 2 === 0 ? 0x626b76 : 0x9aa4af, {
            pos: [(x0 + x1) * 0.5, y0 + 0.042, 0],
            rot: [0, 0, Math.atan2(x0 - x1, 0.085)],
            outline: 1.12,
          });
        }
        this.addPart(g, new THREE.ConeGeometry(0.024, 0.11, 4), 0x9aa4af, { pos: [0, 0.68, 0], scale: [1, 1, 0.4], outline: 1.12 });
        break;
      }

      case 'tombak_nusantara': {
        this.addPart(g, new THREE.CylinderGeometry(0.022, 0.025, 1.16, 10), 0x4c2e1c, { pos: [0, 0.36, 0], outline: 1.14 });
        this.addPart(g, new THREE.CylinderGeometry(0.034, 0.034, 0.08, 10), 0xd8a846, { pos: [0, 0.92, 0], outline: 1.12 });
        this.addPart(g, new THREE.ConeGeometry(0.056, 0.28, 6), 0xcad3dc, { pos: [0, 1.09, 0], scale: [1, 1, 0.36], outline: 1.1 });
        // Red decorative tassel
        this.addPart(g, new THREE.ConeGeometry(0.05, 0.16, 10), 0xc42a2a, { pos: [0.02, 0.82, 0], rot: [0, 0, -0.15], outline: 1.12 });
        break;
      }

      case 'staff': {
        this.addPart(g, new THREE.CylinderGeometry(0.026, 0.03, 1.12, 10), 0x6c4529, { pos: [0, 0.36, 0], outline: 1.14 });
        this.addPart(g, new THREE.TorusGeometry(0.085, 0.018, 8, 16), 0xdcb04c, { pos: [0, 0.98, 0], outline: 1.12 });
        this.addPart(g, new THREE.OctahedronGeometry(0.075, 1), 0x48e0ff, { pos: [0, 0.98, 0], outline: 1.1, emissive: 0x1da8cc });
        break;
      }

      case 'crate': {
        // 3D Wooden Supply Crate
        this.addPart(g, new THREE.BoxGeometry(0.42, 0.36, 0.38), 0xa97442, { pos: [0, 0.14, 0], outline: 1.055 });
        // Corner frame battens
        this.addPart(g, new THREE.BoxGeometry(0.44, 0.05, 0.40), 0x86562d, { pos: [0, 0.30, 0], outline: 1.05 });
        this.addPart(g, new THREE.BoxGeometry(0.44, 0.05, 0.40), 0x86562d, { pos: [0, -0.02, 0], outline: 1.05 });
        // Diagonal brace on front/back
        this.addPart(g, new THREE.BoxGeometry(0.42, 0.05, 0.405), 0x7a4d26, { pos: [0, 0.14, 0], rot: [0, 0, 0.62], outline: 1.04 });
        break;
      }

      case 'phone': {
        this.addPart(g, new THREE.BoxGeometry(0.13, 0.24, 0.026), 0x2a2e38, { pos: [0, 0.10, 0], outline: 1.09 });
        this.addPart(g, new THREE.BoxGeometry(0.11, 0.20, 0.008), 0x56c6f0, { pos: [0, 0.10, 0.012], noOutline: true, emissive: 0x2a88b5 });
        break;
      }

      case 'notebook': {
        this.addPart(g, new THREE.BoxGeometry(0.24, 0.30, 0.055), 0x3b668c, { pos: [0, 0.12, 0], outline: 1.07 });
        this.addPart(g, new THREE.BoxGeometry(0.22, 0.28, 0.042), 0xf6efdf, { pos: [0.015, 0.12, 0], noOutline: true });
        this.addPart(g, new THREE.BoxGeometry(0.032, 0.31, 0.062), 0xd2463c, { pos: [-0.05, 0.12, 0], noOutline: true });
        break;
      }

      case 'laptop': {
        // Base keyboard deck
        this.addPart(g, new THREE.BoxGeometry(0.40, 0.026, 0.28), 0xb8c2cc, { pos: [0, 0.02, 0.04], outline: 1.06 });
        this.addPart(g, new THREE.BoxGeometry(0.32, 0.008, 0.16), 0x323842, { pos: [0, 0.036, 0.02], noOutline: true });
        // Angled open lid + glowing screen
        const lid = new THREE.Group();
        lid.position.set(0, 0.03, -0.095);
        lid.rotation.x = -0.32;
        this.addPart(lid, new THREE.BoxGeometry(0.40, 0.26, 0.022), 0xc4ced8, { pos: [0, 0.13, 0], outline: 1.06 });
        this.addPart(lid, new THREE.BoxGeometry(0.36, 0.22, 0.008), 0x5cc4ec, { pos: [0, 0.13, 0.01], noOutline: true, emissive: 0x2b8db8 });
        g.add(lid);
        break;
      }

      case 'lantern_oil': {
        this.addPart(g, new THREE.CylinderGeometry(0.095, 0.115, 0.08, 12), 0xb9853b, { pos: [0, -0.18, 0], outline: 1.09 });
        this.addPart(g, new THREE.CylinderGeometry(0.082, 0.088, 0.19, 12), 0xffc85c, { pos: [0, -0.05, 0], outline: 1.08, emissive: 0xff9422 });
        this.addPart(g, new THREE.ConeGeometry(0.115, 0.09, 12), 0x9c6b2d, { pos: [0, 0.085, 0], outline: 1.09 });
        this.addPart(g, new THREE.TorusGeometry(0.068, 0.012, 8, 14), 0x6b4b22, { pos: [0, 0.145, 0], outline: 1.12 });
        break;
      }

      case 'magnifying_glass': {
        this.addPart(g, new THREE.CylinderGeometry(0.022, 0.026, 0.24, 10), 0x6b4324, { pos: [0, 0.06, 0], outline: 1.14 });
        this.addPart(g, new THREE.TorusGeometry(0.125, 0.022, 10, 20), 0xd8a642, { pos: [0, 0.30, 0], outline: 1.1 });
        this.addPart(g, new THREE.CylinderGeometry(0.115, 0.115, 0.016, 18), 0x9ce2f6, {
          pos: [0, 0.30, 0],
          rot: [Math.PI / 2, 0, 0],
          transparent: true,
          opacity: 0.52,
          noOutline: true,
        });
        break;
      }

      case 'spyglass_brass': {
        this.addPart(g, new THREE.CylinderGeometry(0.032, 0.036, 0.18, 12), 0x94642a, { pos: [0, 0, 0.04], rot: [Math.PI / 2, 0, 0], outline: 1.12 });
        this.addPart(g, new THREE.CylinderGeometry(0.044, 0.048, 0.18, 12), 0xc8953e, { pos: [0, 0, 0.18], rot: [Math.PI / 2, 0, 0], outline: 1.1 });
        this.addPart(g, new THREE.CylinderGeometry(0.056, 0.058, 0.16, 12), 0xe2b454, { pos: [0, 0, 0.32], rot: [Math.PI / 2, 0, 0], outline: 1.09 });
        this.addPart(g, new THREE.CylinderGeometry(0.048, 0.048, 0.018, 12), 0x76d6f4, { pos: [0, 0, 0.40], rot: [Math.PI / 2, 0, 0], noOutline: true });
        break;
      }

      case 'kitab_tua': {
        this.addPart(g, new THREE.BoxGeometry(0.28, 0.35, 0.095), 0x6e2426, { pos: [0, 0.14, 0], outline: 1.06 });
        this.addPart(g, new THREE.BoxGeometry(0.25, 0.32, 0.074), 0xefe1be, { pos: [0.02, 0.14, 0], noOutline: true });
        this.addPart(g, new THREE.BoxGeometry(0.14, 0.14, 0.102), 0xd8a846, { pos: [0, 0.15, 0], noOutline: true });
        break;
      }

      case 'scroll_perkamen': {
        this.addPart(g, new THREE.CylinderGeometry(0.048, 0.048, 0.34, 14), 0xf0dfba, { pos: [0, 0.10, 0], rot: [0, 0, Math.PI / 2], outline: 1.09 });
        this.addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.44, 10), 0x6b4022, { pos: [0, 0.10, 0], rot: [0, 0, Math.PI / 2], outline: 1.12 });
        this.addPart(g, new THREE.CylinderGeometry(0.054, 0.054, 0.045, 12), 0xc82b2b, { pos: [0, 0.10, 0], rot: [0, 0, Math.PI / 2], outline: 1.1 });
        break;
      }

      case 'naskah_proklamasi': {
        // Cream historical sheet with inked header & lines
        this.addPart(g, new THREE.BoxGeometry(0.32, 0.40, 0.016), 0xf4ebd6, { pos: [0, 0.18, 0], outline: 1.06 });
        for (let i = 0; i < 6; i++) {
          this.addPart(g, new THREE.BoxGeometry(i === 0 ? 0.16 : 0.24, 0.014, 0.020), 0x3b332d, {
            pos: [0, 0.31 - i * 0.045, 0],
            noOutline: true,
          });
        }
        break;
      }

      case 'tea_tray': {
        this.addPart(g, new THREE.CylinderGeometry(0.26, 0.23, 0.026, 18), 0xc89a4c, { pos: [0, 0.03, 0], outline: 1.06 });
        // Porcelain teapot
        this.addPart(g, new THREE.SphereGeometry(0.095, 14, 12), 0xf2eee4, { pos: [-0.04, 0.125, 0], outline: 1.09 });
        this.addPart(g, new THREE.CylinderGeometry(0.04, 0.05, 0.035, 10), 0x4a7c8c, { pos: [-0.04, 0.22, 0], outline: 1.12 });
        // Two teacups
        this.addPart(g, new THREE.CylinderGeometry(0.042, 0.032, 0.062, 10), 0xf4f0e6, { pos: [0.11, 0.075, 0.06], outline: 1.12 });
        this.addPart(g, new THREE.CylinderGeometry(0.042, 0.032, 0.062, 10), 0xf4f0e6, { pos: [0.10, 0.075, -0.07], outline: 1.12 });
        break;
      }

      case 'senter_ronda': {
        // Pak Hansip patrol flashlight: black cylindrical grip + flared head + glowing yellow beam lens!
        this.addPart(g, new THREE.CylinderGeometry(0.042, 0.038, 0.26, 12), 0x2a2e38, { pos: [0, 0.08, 0], outline: 1.12 });
        this.addPart(g, new THREE.CylinderGeometry(0.078, 0.046, 0.10, 14), 0x3b424f, { pos: [0, 0.24, 0], outline: 1.1 });
        this.addPart(g, new THREE.CylinderGeometry(0.068, 0.068, 0.022, 14), 0xffe46b, { pos: [0, 0.295, 0], emissive: 0xffc633, noOutline: true });
        this.addPart(g, new THREE.BoxGeometry(0.028, 0.055, 0.024), 0xe64838, { pos: [0, 0.14, 0.044], outline: 1.15 });
        break;
      }

      case 'tongkat_kakek': {
        // Mbah Karto curved wooden walking cane with rubber tip!
        this.addPart(g, new THREE.CylinderGeometry(0.024, 0.021, 0.86, 10), 0x7a4a24, { pos: [0, -0.34, 0], outline: 1.15 });
        this.addPart(g, new THREE.CylinderGeometry(0.026, 0.028, 0.06, 10), 0x26242c, { pos: [0, -0.78, 0], outline: 1.14 });
        // Curved J-hook top grip
        this.addPart(g, new THREE.TorusGeometry(0.078, 0.024, 10, 18, Math.PI), 0x7a4a24, {
          pos: [0.078, 0.09, 0],
          outline: 1.14,
        });
        this.addPart(g, new THREE.SphereGeometry(0.025, 8, 8), 0x5c361a, { pos: [0.156, 0.09, 0], outline: 1.15 });
        break;
      }

      case 'amplop_tebal': {
        // Pak Haji thick kraft envelope with front V-flap & round wax seal!
        this.addPart(g, new THREE.BoxGeometry(0.32, 0.21, 0.052), 0xe8c474, { pos: [0, 0.10, 0], outline: 1.07 });
        this.addPart(g, new THREE.ConeGeometry(0.18, 0.13, 3), 0xdcb45c, {
          pos: [0, 0.14, 0.026],
          rot: [0, 0, Math.PI],
          scale: [1.0, 0.72, 0.12],
          outline: 1.08,
        });
        this.addPart(g, new THREE.CylinderGeometry(0.042, 0.042, 0.018, 14), 0xc9743e, {
          pos: [0, 0.09, 0.032],
          rot: [Math.PI / 2, 0, 0],
          outline: 1.12,
        });
        break;
      }

      case 'rengginang': {
        // Ibu Warung & Oma Lily crispy bumpy puffed-rice cracker!
        this.addPart(g, new THREE.CylinderGeometry(0.165, 0.165, 0.044, 14), 0xdca032, {
          pos: [0, 0.13, 0],
          rot: [Math.PI / 2, 0, 0],
          outline: 1.08,
        });
        const grains: Array<[number, number, number, number]> = [
          [-0.08, 0.18, 0.024, 0.4],
          [0.06, 0.21, 0.024, -0.5],
          [-0.01, 0.14, 0.026, 0.2],
          [0.09, 0.12, 0.024, 0.8],
          [-0.09, 0.08, 0.024, -0.4],
          [0.02, 0.05, 0.025, 0.6],
          [-0.12, 0.14, 0.018, 0.1],
          [0.12, 0.16, 0.018, -0.3],
          [0.0, 0.23, 0.018, 0.9],
          [-0.04, 0.03, 0.018, -0.7],
        ];
        for (const [gx, gy, gz, gr] of grains) {
          this.addPart(g, new THREE.CapsuleGeometry(0.022, 0.042, 4, 6), 0xf6e4a4, {
            pos: [gx, gy, gz],
            rot: [0, 0, gr],
            noOutline: true,
          });
          this.addPart(g, new THREE.CapsuleGeometry(0.022, 0.042, 4, 6), 0xf0d68c, {
            pos: [gx, gy, -gz],
            rot: [0, 0, -gr],
            noOutline: true,
          });
        }
        break;
      }
    }

    return g;
  }

  private ensureActiveMesh(activeProp: Exclude<PropId, 'auto'>, propCustom: PropCustomizationState): THREE.Group | null {
    if (propCustom.customGlbUrl) {
      if (!this.customGlbGroup) {
        this.clearCurrentProp();
        return null;
      }
      if (this.activeMeshKey !== 'custom-glb') {
        this.clearCurrentProp();
        this.propContainer.add(this.customGlbGroup);
        this.activeMeshGroup = this.customGlbGroup;
        this.activeMeshKey = 'custom-glb';
      }
      return this.activeMeshGroup;
    }

    if (activeProp === 'none') {
      this.clearCurrentProp();
      return null;
    }

    const key = `proc:${activeProp}`;
    if (this.activeMeshKey === key && this.activeMeshGroup) {
      return this.activeMeshGroup;
    }

    this.clearCurrentProp();
    let cached = this.builtCache.get(key);
    if (!cached) {
      cached = this.buildProceduralProp(activeProp);
      this.builtCache.set(key, cached);
    }
    this.propContainer.add(cached);
    this.activeMeshGroup = cached;
    this.activeMeshKey = key;
    return cached;
  }

  private clearCurrentProp(): void {
    if (this.activeMeshGroup) {
      this.propContainer.remove(this.activeMeshGroup);
    }
    this.activeMeshGroup = null;
    this.activeMeshKey = null;
  }

  private applyRenderPassStyling(group: THREE.Group, renderPass: RenderPassId, tintColor?: string | null): void {
    const tintObj = tintColor ? new THREE.Color(tintColor) : null;
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.isOutline) {
        obj.visible = renderPass !== 'depth' && renderPass !== 'flat';
        return;
      }
      if (renderPass === 'depth') {
        obj.material = this.depthMat;
      } else if (renderPass === 'lineart') {
        obj.material = this.lineartFillMat;
      } else if (obj.userData.origMaterial) {
        obj.material = obj.userData.origMaterial;
        const origHex = obj.userData.origColorHex as number | undefined;
        if (origHex !== undefined && obj.material instanceof THREE.MeshToonMaterial) {
          if (tintObj) {
            obj.material.color.setHex(origHex).lerp(tintObj, 0.68);
          } else {
            obj.material.color.setHex(origHex);
          }
        }
      }
    });
  }

  public syncTransform(opts: {
    kin: CharacterKinematics25D;
    activeProp: Exclude<PropId, 'auto'>;
    propCustom: PropCustomizationState;
    cameraYawDeg: number;
    renderPass: RenderPassId;
    mannequinMode: boolean;
    phaseTime: number;
    lightAngleDeg: number;
    handColorHex?: string;
  }): void {
    const {
      kin,
      activeProp,
      propCustom,
      cameraYawDeg,
      renderPass,
      mannequinMode,
      phaseTime,
      lightAngleDeg,
      handColorHex = '#ebb894',
    } = opts;

    const show = this.hasActive3DProp(activeProp, propCustom, mannequinMode);
    this.rootGroup.visible = show;
    if (!show) return;

    const meshGroup = this.ensureActiveMesh(activeProp, propCustom);
    if (!meshGroup) {
      this.rootGroup.visible = false;
      return;
    }

    const lRad = THREE.MathUtils.degToRad(lightAngleDeg);
    this.keyLight.position.set(Math.cos(lRad) * 3.5, 3.2, Math.sin(lRad) * 2.5 + 2.4);

    let anchorPt = kin.rightArm.p2;
    let socketDepthZ = kin.rightArm.z2;
    let activeArm = kin.rightArm;

    switch (propCustom.attachSlot) {
      case 'leftHand':
        anchorPt = kin.leftArm.p2;
        socketDepthZ = kin.leftArm.z2;
        activeArm = kin.leftArm;
        break;
      case 'head':
        anchorPt = [kin.cx, kin.headCenterY - kin.headRyHint * 0.95];
        socketDepthZ = 18;
        break;
      case 'torso':
        anchorPt = [kin.cx, (kin.torsoTopY + kin.hipY) * 0.52];
        socketDepthZ = 22;
        break;
      case 'back':
        anchorPt = [kin.cx, (kin.torsoTopY + kin.hipY) * 0.50];
        socketDepthZ = -35;
        break;
      case 'rightHand':
      default:
        break;
    }

    const px = anchorPt[0] + propCustom.offsetX;
    const py = anchorPt[1] + propCustom.offsetY;
    const xLocal = ((px - CHAR_W * 0.5) / CHAR_W) * CARD_W;
    const yLocal = ((CHAR_SOLE_Y - py) / CHAR_H) * CARD_H;

    const isBehind =
      propCustom.layerOrder === 'back' ||
      (propCustom.layerOrder === 'auto' && socketDepthZ < -14);

    const zBase = isBehind ? -0.22 : 0.20;
    const zLocal = zBase + (propCustom.offsetZ ?? 0) * 0.0038;

    const yawRad = THREE.MathUtils.degToRad(cameraYawDeg);
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);

    this.socketGroup.position.set(
      xLocal * cosY + zLocal * sinY,
      yLocal,
      -xLocal * sinY + zLocal * cosY
    );

    const order = isBehind ? 1 : 4;
    this.propContainer.traverse((o) => {
      if (o instanceof THREE.Mesh) o.renderOrder = order;
    });

    // True 3-Axis Forearm Orientation from rig25d's 3D local forearm vector (`p1Local3D -> p2Local3D`) + wrist pitch!
    const isHandSocket = propCustom.attachSlot === 'rightHand' || propCustom.attachSlot === 'leftHand';
    let armPitchX = 0;
    let armSwingZ = 0;
    if (isHandSocket) {
      const vx = activeArm.p2Local3D[0] - activeArm.p1Local3D[0];
      const vy = activeArm.p2Local3D[1] - activeArm.p1Local3D[1];
      const vz = activeArm.p2Local3D[2] - activeArm.p1Local3D[2];
      // Forearm hanging down is (0, -L, 0); forward raise gives +vz -> pitches prop forward naturally!
      armPitchX = Math.atan2(vz, Math.max(8, -vy)) * 0.55 + THREE.MathUtils.degToRad(activeArm.wristPitchDeg ?? 0) * 0.7;
      armSwingZ = Math.atan2(vx, Math.max(8, -vy)) * 0.42;
    }

    const rotX = THREE.MathUtils.degToRad(propCustom.rotXDeg ?? 0) + armPitchX;
    const rotY = THREE.MathUtils.degToRad(propCustom.rotYDeg ?? 0);
    const rotZ = THREE.MathUtils.degToRad(-(propCustom.rotationDeg ?? 0)) + armSwingZ;

    this.propContainer.rotation.set(rotX, rotY, rotZ);
    const s = Math.max(0.25, propCustom.scale);
    this.propContainer.scale.setScalar(s);

    // Sync Foreground Hand-Grip Clasp (wraps fingers IN FRONT of held 3D shaft/handle cleanly!)
    const showClasp =
      isHandSocket &&
      !isBehind &&
      !propCustom.customGlbUrl &&
      activeProp !== 'crate' &&
      activeProp !== 'laptop' &&
      activeProp !== 'tea_tray';
    this.handClaspGroup.visible = showClasp;
    if (showClasp) {
      this.handClaspMat.color.set(handColorHex);
      this.handClaspGroup.rotation.set(0, yawRad, rotZ * 0.5);
      this.handClaspGroup.scale.setScalar(0.85 + (s - 1) * 0.2);
      this.handClaspGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.renderOrder = 6;
      });
      this.applyRenderPassStyling(this.handClaspGroup, renderPass);
    }

    // Animate cloth vertex ripple for 3D Merah Putih flag!
    if (activeProp === 'bendera_indonesia' && this.flagClothMesh && this.flagBasePositions) {
      const posAttr = this.flagClothMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = this.flagBasePositions;
      const t = phaseTime * Math.PI * 4;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const wave = Math.sin(bx * 12 - t) * 0.045 * (bx / 0.64);
        const flutter = Math.cos(bx * 8 + by * 6 - t * 1.3) * 0.015 * (bx / 0.64);
        arr[i * 3 + 2] = base[i * 3 + 2] + wave + flutter;
      }
      posAttr.needsUpdate = true;
    }

    this.applyRenderPassStyling(meshGroup, renderPass, propCustom.tintColor);
  }

  private disposeGroup(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (obj.material && obj.material !== this.outlineMat && obj.material !== this.depthMat && obj.material !== this.lineartFillMat) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      }
    });
  }

  public dispose(): void {
    for (const g of this.builtCache.values()) {
      this.disposeGroup(g);
    }
    this.builtCache.clear();
    if (this.customGlbGroup) this.disposeGroup(this.customGlbGroup);
    this.gradientMap.dispose();
    this.outlineMat.dispose();
    this.depthMat.dispose();
    this.lineartFillMat.dispose();
  }
}
