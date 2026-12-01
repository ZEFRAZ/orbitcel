// Shared 2D Hand-Inked Vector Drawing Primitives (adapted directly from user's locked charEngine.ts standard)
// - Variable-width hand-inked outlines (`drawBrushInkRing`)
// - Open tapered brush ribbons (`drawTaperedBrushStroke`) & wedge eyebrows (`drawWedgeBrow`)
// - Superellipse bean contours (`blobPts`, `makeHeadBlob`)
// - 2-Bone Analytical IK (`solve2BoneIK`) for rock-solid zero-stretch arms & legs!

export type P2 = [number, number];
export type C3 = [number, number, number];

export const CHAR_W = 700;
export const CHAR_H = 1050;
export const CHAR_CX = 350;
export const CHAR_SOLE_Y = 980;

export const STUDIO_INK = '#241726';

export const rad = (d: number): number => (d * Math.PI) / 180;
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function hexToRgb(c: string): [number, number, number] {
  const s = c.replace('#', '');
  const full = s.length === 3 ? s.split('').map((ch) => ch + ch).join('') : s;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mul(c: string, m: C3): string {
  const [r, g, b] = hexToRgb(c);
  const ch = (v: number, k: number) => clamp(Math.round(v * k), 0, 255).toString(16).padStart(2, '0');
  return `#${ch(r, m[0])}${ch(g, m[1])}${ch(b, m[2])}`;
}

export function shade(c: string, k: number): string {
  return mul(c, [k, k, k]);
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const k = clamp(t, 0, 1);
  const ch = (v1: number, v2: number) =>
    clamp(Math.round(v1 * (1 - k) + v2 * k), 0, 255).toString(16).padStart(2, '0');
  return `#${ch(r1, r2)}${ch(g1, g2)}${ch(b1, b2)}`;
}

export function rnd(seed: number, k: number): number {
  const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function lerp2(a: P2, b: P2, t: number): P2 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function rotPts(pts: P2[], a: number, cx: number, cy: number): P2[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

export function curve(a: P2, k: P2, b: P2, n = 12): P2[] {
  const ctrl: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2];
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = 1 - t;
    out.push([
      s * s * a[0] + 2 * s * t * ctrl[0] + t * t * b[0],
      s * s * a[1] + 2 * s * t * ctrl[1] + t * t * b[1],
    ]);
  }
  return out;
}

export function ellPts(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0 = 0,
  a1 = 360,
  rotDeg = 0,
  n = 48
): P2[] {
  const r = rad(rotDeg);
  const cr = Math.cos(r);
  const sr = Math.sin(r);
  const pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n);
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
  }
  return pts;
}

export function rrect(x0: number, y0: number, x1: number, y1: number, r: number, n = 6): P2[] {
  const cr = Math.min(r, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2);
  const pts: P2[] = [];
  for (const [cx, cy, a] of [
    [x1 - cr, y0 + cr, -90],
    [x1 - cr, y1 - cr, 0],
    [x0 + cr, y1 - cr, 90],
    [x0 + cr, y0 + cr, 180],
  ] as const) {
    for (let i = 0; i <= n; i++) {
      pts.push([cx + cr * Math.cos(rad(a + (90 * i) / n)), cy + cr * Math.sin(rad(a + (90 * i) / n))]);
    }
  }
  return pts;
}

export type BlobParams = {
  a: number;
  b: number;
  nTop: number;
  nBot: number;
  egg: number;
  asym: number;
  rot: number;
  noise: number;
  seed: number;
};

/** Exact superellipse contour (clockwise on screen: right -> down -> left -> up). */
export function blobPts(cx: number, cy: number, B: BlobParams, n = 72): P2[] {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  const cr = Math.cos(B.rot);
  const sr = Math.sin(B.rot);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r =
      1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r;
    const y = B.b * Y * r;
    pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
  }
  return pts;
}

/** 2-Bone Analytical Inverse Kinematics (`root -> joint -> end`, zero bone stretch!) */
export function solve2BoneIK(
  root: P2,
  target: P2,
  L1: number,
  L2: number,
  bendSign: 1 | -1
): { joint: P2; end: P2 } {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const rawD = Math.hypot(dx, dy) || 1e-4;
  const minD = Math.abs(L1 - L2) + 0.5;
  const maxD = (L1 + L2) * 0.992;
  const d = clamp(rawD, minD, maxD);
  const ux = dx / rawD;
  const uy = dy / rawD;
  const end: P2 = rawD > maxD ? [root[0] + ux * maxD, root[1] + uy * maxD] : [target[0], target[1]];
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const angBase = Math.atan2(dy, dx);
  const ang1 = angBase + bendSign * Math.acos(cosA);
  const joint: P2 = [root[0] + Math.cos(ang1) * L1, root[1] + Math.sin(ang1) * L1];
  return { joint, end };
}

export type PassMode = 'cel' | 'flat' | 'lineart' | 'mannequin' | 'depth';

/**
 * Vector Pen supporting Cel Shading, Flat, Lineart (white-occluded crisp ink),
 * Mannequin, and Depth Pass modes uniformly across BOTH Knight and Animasi Studio!
 */
export class Pen2D {
  public readonly g: CanvasRenderingContext2D;
  public ink: string;
  public olScale: number;
  public celContrast: number;
  public pass: PassMode;
  public depthGray = '#d0d0d0';

  constructor(
    g: CanvasRenderingContext2D,
    opts?: { ink?: string; olScale?: number; celContrast?: number; pass?: PassMode }
  ) {
    this.g = g;
    this.ink = opts?.ink ?? STUDIO_INK;
    this.olScale = opts?.olScale ?? 1.0;
    this.celContrast = opts?.celContrast ?? 1.0;
    this.pass = opts?.pass ?? 'cel';
  }

  public setDepth(zNorm01: number): void {
    const v = Math.round(lerp(48, 244, clamp(zNorm01, 0, 1)));
    this.depthGray = `rgb(${v},${v},${v})`;
  }

  public path(pts: P2[], close: boolean): void {
    const g = this.g;
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) g.moveTo(pts[i][0], pts[i][1]);
      else g.lineTo(pts[i][0], pts[i][1]);
    }
    if (close) g.closePath();
  }

  private fillInterior(color: string): void {
    const g = this.g;
    if (this.pass === 'depth') {
      g.fillStyle = this.depthGray;
      g.fill();
      return;
    }
    if (this.pass === 'lineart') {
      // Hidden-line occlusion with 100% TRUE alpha transparency inside shapes!
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgba(0,0,0,1)';
      g.fill();
      g.restore();
      return;
    }
    g.fillStyle = color;
    g.fill();
  }

  public poly(pts: P2[], fill: string | null, ol = 0): void {
    const g = this.g;
    this.path(pts, true);
    if (fill) {
      this.fillInterior(fill);
    }
    const w = ol * this.olScale;
    if (w > 0.1 && this.pass !== 'depth') {
      this.path(pts, true);
      g.lineWidth = this.pass === 'lineart' ? w * 1.08 : w;
      g.strokeStyle = this.ink;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.stroke();
    }
  }

  public ell(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fill: string | null,
    ol = 0,
    a0 = 0,
    a1 = 360,
    rotDeg = 0
  ): void {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rotDeg), fill, ol);
  }

  public stroke(pts: P2[], w: number, col?: string): void {
    if (this.pass === 'depth') return;
    const g = this.g;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    this.path(pts, false);
    g.strokeStyle = this.pass === 'lineart' ? this.ink : (col ?? this.ink);
    g.lineWidth = w * (col && col !== this.ink ? 1 : Math.max(0.4, this.olScale));
    g.stroke();
  }

  public arc(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    a0: number,
    a1: number,
    w: number,
    col?: string
  ): void {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = rad(a0 + ((a1 - a0) * i) / 24);
      pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    this.stroke(pts, w, col);
  }

  public dot(cx: number, cy: number, r: number, col?: string): void {
    if (this.pass === 'depth') {
      this.g.beginPath();
      this.g.arc(cx, cy, r, 0, Math.PI * 2);
      this.g.fillStyle = this.depthGray;
      this.g.fill();
      return;
    }
    this.g.beginPath();
    this.g.arc(cx, cy, r, 0, Math.PI * 2);
    this.g.fillStyle = this.pass === 'lineart' ? this.ink : (col ?? this.ink);
    this.g.fill();
  }

  public clip(pts: P2[], fn: () => void): void {
    const g = this.g;
    g.save();
    this.path(pts, true);
    g.clip();
    fn();
    g.restore();
  }

  /** Flat fill + soft cel crescent away from key light (disabled cleanly in flat/lineart/depth) */
  public shadedFill(
    pts: P2[],
    base: string,
    shadow: string,
    light: number,
    R: number,
    shift = 0.42,
    r0 = 0.98,
    r1 = 1.24
  ): void {
    const g = this.g;
    this.path(pts, true);
    if (this.pass === 'depth' || this.pass === 'lineart') {
      this.fillInterior(base);
      return;
    }
    if (this.pass === 'flat' || this.celContrast <= 0.05) {
      g.fillStyle = base;
      g.fill();
      return;
    }
    const n = pts.length;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of pts) {
      cx += x / n;
      cy += y / n;
    }
    const effShadow = mix(base, shadow, clamp(this.celContrast, 0, 1.3));
    const gx = cx + Math.cos(light) * shift * R;
    const gy = cy + Math.sin(light) * shift * R;
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, Math.max(1, r1 * R));
    gr.addColorStop(0, base);
    gr.addColorStop(clamp(r0 / r1, 0.1, 0.95), base);
    gr.addColorStop(1, effShadow);
    g.fillStyle = gr;
    g.fill();
  }

  /** Broad cylindrical gradient along the light across torsos, coats, and armor plates */
  public gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.24): void {
    const g = this.g;
    this.path(pts, true);
    if (this.pass === 'depth' || this.pass === 'lineart') {
      this.fillInterior(base);
      return;
    }
    if (this.pass === 'flat' || this.celContrast <= 0.05) {
      g.fillStyle = base;
      g.fill();
      return;
    }
    const dx = Math.cos(light);
    const dy = Math.sin(light);
    const n = pts.length;
    let cx = 0;
    let cy = 0;
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, y] of pts) {
      cx += x / n;
      cy += y / n;
      const d = x * dx + y * dy;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    const dc = cx * dx + cy * dy;
    const ax = cx + dx * (hi - dc);
    const ay = cy + dy * (hi - dc);
    const bx = cx + dx * (lo - dc);
    const by = cy + dy * (lo - dc);
    const effShadow = mix(base, shadow, clamp(this.celContrast, 0, 1.3));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base);
    gr.addColorStop(flat, base);
    gr.addColorStop(1, effShadow);
    g.fillStyle = gr;
    g.fill();
  }

  /** Flat band/strap with crisp ink rim */
  public band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = 'butt'): void {
    const g = this.g;
    g.lineCap = cap;
    g.lineJoin = 'round';
    const effRim = rim * this.olScale;
    if (this.pass === 'depth') {
      this.path(pts, false);
      g.strokeStyle = this.depthGray;
      g.lineWidth = w + 2 * effRim;
      g.stroke();
      g.lineCap = 'round';
      return;
    }
    if (effRim > 0.1) {
      this.path(pts, false);
      g.strokeStyle = this.ink;
      g.lineWidth = w + 2 * effRim;
      g.stroke();
    }
    if (this.pass === 'lineart') {
      g.save();
      g.globalCompositeOperation = 'destination-out';
      this.path(pts, false);
      g.strokeStyle = 'rgba(0,0,0,1)';
      g.lineWidth = w;
      g.stroke();
      g.restore();
    } else {
      this.path(pts, false);
      g.strokeStyle = fill;
      g.lineWidth = w;
      g.stroke();
    }
    g.lineCap = 'round';
  }

  /** Tapered limb/stroke segment (supports transparent occlusion in lineart via punchOut flag) */
  public taper(a: P2, b: P2, wa: number, wb: number, col?: string, punchOut = false): void {
    const g = this.g;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const quad: P2[] = [
      [a[0] + (nx * wa) / 2, a[1] + (ny * wa) / 2],
      [b[0] + (nx * wb) / 2, b[1] + (ny * wb) / 2],
      [b[0] - (nx * wb) / 2, b[1] - (ny * wb) / 2],
      [a[0] - (nx * wa) / 2, a[1] - (ny * wa) / 2],
    ];
    if (punchOut && this.pass === 'lineart') {
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = 'rgba(0,0,0,1)';
      this.path(quad, true);
      g.fill();
      g.beginPath();
      g.arc(a[0], a[1], wa / 2, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(b[0], b[1], wb / 2, 0, Math.PI * 2);
      g.fill();
      g.restore();
      return;
    }
    const c = this.pass === 'depth' ? this.depthGray : (col ?? this.ink);
    g.fillStyle = c;
    this.path(quad, true);
    g.fill();
    g.beginPath();
    g.arc(a[0], a[1], wa / 2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(b[0], b[1], wb / 2, 0, Math.PI * 2);
    g.fill();
  }

  /** Hand-inked variable-width brush ring (weighted thicker on shadow/bottom side!) */
  public brushInkRing(pts: P2[], baseW: number, lightAngle: number, seed = 1, wobbleAmp = 0.055): void {
    if (this.pass === 'depth' || this.olScale <= 0.01) return;
    const n = pts.length;
    if (n < 3) return;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of pts) {
      cx += x / n;
      cy += y / n;
    }
    const lx = Math.cos(lightAngle);
    const ly = Math.sin(lightAngle);
    const out: P2[] = [];
    const inn: P2[] = [];
    const effBase = baseW * this.olScale * (this.pass === 'lineart' ? 1.08 : 1.0);

    for (let i = 0; i < n; i++) {
      const prev = pts[(i + n - 1) % n];
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const d1x = curr[0] - prev[0];
      const d1y = curr[1] - prev[1];
      const d2x = next[0] - curr[0];
      const d2y = next[1] - curr[1];
      const l1 = Math.hypot(d1x, d1y) || 1;
      const l2 = Math.hypot(d2x, d2y) || 1;
      let nx = next[1] - prev[1];
      let ny = prev[0] - next[0];
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      if (nx * (curr[0] - cx) + ny * (curr[1] - cy) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const nDotL = nx * lx + ny * ly;
      const downBoost = ny > 0 ? 0.14 * ny : 0;
      let f = clamp(1.04 - 0.36 * nDotL + downBoost, 0.62, 1.44);
      const turnCos = (d1x * d2x + d1y * d2y) / (l1 * l2);
      if (turnCos < 0.42) f *= 0.86;
      const uAng = (i / n) * Math.PI * 2;
      const wob =
        1 + wobbleAmp * Math.sin(uAng * 5 + seed * 1.3) + wobbleAmp * 0.5 * Math.cos(uAng * 11 - seed * 0.7);
      const w = effBase * f * wob;
      const shiftOut = 0.14 * w;
      out.push([curr[0] + nx * (0.5 * w + shiftOut), curr[1] + ny * (0.5 * w + shiftOut)]);
      inn.push([curr[0] - nx * (0.5 * w - shiftOut), curr[1] - ny * (0.5 * w - shiftOut)]);
    }

    const g = this.g;
    const trace = (r: P2[]) => {
      for (let i = 0; i < r.length; i++) {
        if (i === 0) g.moveTo(r[i][0], r[i][1]);
        else g.lineTo(r[i][0], r[i][1]);
      }
      g.closePath();
    };
    g.beginPath();
    trace(out);
    trace(inn.reverse());
    g.fillStyle = this.ink;
    g.fill('evenodd');
  }

  /** Shaped tapered arm/leg segment with shadow-weighted ink outline (Episode 6 standard!) */
  public shapedLimbSeg(a: P2, b: P2, wa: number, wb: number, fillCol: string, u: number): void {
    const inkW = 2.6 * u * this.olScale;
    if (this.pass === 'depth') {
      this.taper(a, b, wa + inkW, wb + inkW, this.depthGray);
      return;
    }
    if (inkW > 0.1) {
      this.taper([a[0] - 0.8 * u, a[1] + 1.0 * u], [b[0] - 0.8 * u, b[1] + 1.0 * u], wa + inkW * 2.0, wb + inkW * 2.0, this.ink);
      this.taper([a[0] + 0.4 * u, a[1] - 0.4 * u], [b[0] + 0.4 * u, b[1] - 0.4 * u], wa + inkW * 1.4, wb + inkW * 1.4, this.ink);
    }
    this.taper(a, b, wa, wb, fillCol, true);
  }

  /**
   * Seamless 2-Segment Bent Limb Chain (p0 -> p1 -> p2) with ZERO elbow/knee divider seams!
   * Draws unified shadow-weighted outer ink first across BOTH segments, then fills interior seamlessly.
   */
  public shapedLimbChain(
    p0: P2,
    p1: P2,
    p2: P2,
    w0: number,
    w1: number,
    w2: number,
    fillCol: string,
    u: number,
    lowerCol?: string
  ): void {
    const inkW = 2.6 * u * this.olScale;
    if (this.pass === 'depth') {
      this.taper(p0, p1, w0 + inkW, w1 + inkW, this.depthGray);
      this.taper(p1, p2, w1 + inkW, w2 + inkW, this.depthGray);
      return;
    }
    // 1. Unified outer ink contour for BOTH upper & lower segments
    if (inkW > 0.1) {
      const sh = (pt: P2, dx: number, dy: number): P2 => [pt[0] + dx * u, pt[1] + dy * u];
      this.taper(sh(p0, -0.7, 0.9), sh(p1, -0.7, 0.9), w0 + inkW * 2.0, w1 + inkW * 2.0, this.ink);
      this.taper(sh(p1, -0.7, 0.9), sh(p2, -0.7, 0.9), w1 + inkW * 2.0, w2 + inkW * 2.0, this.ink);
      this.taper(sh(p0, 0.4, -0.4), sh(p1, 0.4, -0.4), w0 + inkW * 1.45, w1 + inkW * 1.45, this.ink);
      this.taper(sh(p1, 0.4, -0.4), sh(p2, 0.4, -0.4), w1 + inkW * 1.45, w2 + inkW * 1.45, this.ink);
    }
    // 2. Seamless interior fill (or transparent destination-out punch in Lineart pass!)
    this.taper(p0, p1, w0, w1, fillCol, true);
    this.taper(p1, p2, w1, w2, lowerCol ?? fillCol, true);
  }

  /** Wedge eyebrow (blunt inner slab tapering to sharp outer tip) */
  public wedgeBrow(inPt: P2, midPt: P2, outPt: P2, innerW: number, midW: number, tipW: number): void {
    if (this.pass === 'depth') return;
    const pts = curve(inPt, midPt, outPt, 10);
    const n = pts.length;
    const top: P2[] = [];
    const bot: P2[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const w =
        t < 0.42
          ? innerW + (midW - innerW) * (t / 0.42)
          : midW + (tipW - midW) * Math.pow((t - 0.42) / 0.58, 0.85);
      const hw = 0.5 * w;
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      top.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
      bot.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
    }
    this.poly([...top, ...bot.reverse()], this.ink, 0);
    this.dot(inPt[0], inPt[1], innerW * 0.45, this.ink);
    this.dot(outPt[0], outPt[1], tipW * 0.48, this.ink);
  }
}
