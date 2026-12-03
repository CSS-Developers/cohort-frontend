/*
 * Kobi's world: a small 3D world for the landing and sign-in pages (three.js, everything built in
 * code: no model files). Six floating islands, each its own terrain, joined by stepping stones:
 *   0 gate      meadow      the start, Kobi waves under the gate
 *   1 phone     pine forest a giant phone in a clearing; the question answers itself when he arrives
 *   2 terminal  tech field  a monitor on a glowing grid; the command types itself when he arrives
 *   3 streak    volcano     braziers along the path light one by one as he walks past, then the bonfire
 *   4 league    snow        a metal podium; the trophy spins once when he arrives
 *   5 cert      highlands   a stone castle; the certificate gets stamped VERIFIED when he arrives
 *   6 camp      meadow, at night: the sky darkens and the stars come out on the way there; Kobi rests
 *               by a campfire next to a tent, and a signpost points to every track
 * Rendering: physically based materials lit by sun and sky, soft sun shadows, ACES tone mapping.
 * Kept lean so it appears fast on laptop GPUs: no environment map, no post passes, and at most
 * two real point lights (see poolLights).
 * Kobi is his sticker art made solid: a lit front with a normal map built from the art, layers of
 * thickness behind it, a real cast shadow, and a slight turn as he walks.
 * The camera and Kobi move only with scrolling (setProgress); fire, lava and snow animate because
 * that is what they do. Reduced motion freezes them and snaps the camera.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Pose = "hello" | "ready" | "thinking" | "coding" | "streak" | "well-done" | "resting";
type Terrain = "meadow" | "forest" | "tech" | "volcano" | "snow" | "highland";

type Station = { key: string; x: number; z: number; pose: Pose; terrain: Terrain; keep: [number, number, number, number] };
export const STATIONS: Station[] = [
  { key: "gate", x: 0, z: 0, pose: "hello", terrain: "meadow", keep: [-2.5, 2.5, -1.3, 0.2] },
  { key: "phone", x: 9, z: -7, pose: "thinking", terrain: "forest", keep: [0.6, 3.6, -1.6, 0.4] },
  { key: "terminal", x: 18, z: 0, pose: "coding", terrain: "tech", keep: [0.2, 4.4, -2.2, 0.3] },
  { key: "streak", x: 27, z: -7, pose: "streak", terrain: "volcano", keep: [0.8, 3.2, -1.5, 0.7] },
  { key: "league", x: 36, z: 0, pose: "well-done", terrain: "snow", keep: [0.2, 4.1, -1.8, 0.1] },
  { key: "cert", x: 45, z: -7, pose: "well-done", terrain: "highland", keep: [-0.1, 5.5, -2.6, 0.9] },
  { key: "camp", x: 54, z: 0, pose: "resting", terrain: "meadow", keep: [0.3, 4.6, -3, 1.1] },
];

const CAM = { x: 4, y: 7.2, z: 15.5 }; // camera offset from what it looks at
const TOP = 0.3; // island surface height
const R = 4.2; // island radius
const HOLD = 0.42; // share of each scroll segment Kobi stands still at a station
const HORIZON = new THREE.Color(0xdde7fa);
const NIGHT = new THREE.Color(0x141a38);
const SUN = new THREE.Color(0xfff1dc);
const MOON = new THREE.Color(0x9fb4ff);

/* ---------------- noise and small helpers ---------------- */

/** A flat normal map, so Kobi's material keeps one shader program before and after his art loads. */
const FLAT_NORMAL = (() => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
})();

function rng(seed: number) {
  let s = Math.floor(Math.abs(seed * 9973)) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const noise = (() => {
  const r = rng(1337);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
  }
  const p = new Uint8Array(512);
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255]!;
  const h = (x: number, y: number, z: number) => p[(p[(p[x & 255]! + y) & 255]! + z) & 255]! / 255;
  const f = (t: number) => t * t * (3 - 2 * t);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const n3 = (x: number, y: number, z: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const u = f(x - X), v = f(y - Y), w = f(z - Z);
    return lerp(
      lerp(lerp(h(X, Y, Z), h(X + 1, Y, Z), u), lerp(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v),
      lerp(lerp(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), lerp(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v),
      w,
    );
  };
  const fbm = (x: number, y: number, z: number, oct = 4) => {
    let a = 0, amp = 0.5, fr = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      a += n3(x * fr, y * fr, z * fr) * amp;
      norm += amp;
      amp *= 0.5;
      fr *= 2.03;
    }
    return a / norm;
  };
  return { n3, fbm };
})();

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const col = (c: number | string) => new THREE.Color(c);

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  draw(g);
  const tex = new THREE.CanvasTexture(cv);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, g, redraw: (d: (g: CanvasRenderingContext2D) => void) => (d(g), (tex.needsUpdate = true)) };
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

const M = (x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/**
 * Prepares a primitive for merging into one model: non-indexed, displaced by noise (a function of
 * position, so shared corners stay together), coloured per vertex.
 */
function part(geo: THREE.BufferGeometry, color: THREE.Color | ((y: number) => THREE.Color), o: { m?: THREE.Matrix4; jitter?: number; seed?: number } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g.clearGroups();
  if (o.m) g.applyMatrix4(o.m);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const s = o.seed ?? 0;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (o.jitter) {
      const bx = x, by = y, bz = z;
      x += (noise.n3(bx * 3.1 + s, by * 3.1, bz * 3.1) - 0.5) * o.jitter;
      y += (noise.n3(bx * 3.1, by * 3.1 + s, bz * 3.1 + 7) - 0.5) * o.jitter;
      z += (noise.n3(bx * 3.1 + 13, by * 3.1, bz * 3.1 + s) - 0.5) * o.jitter;
      pos.setXYZ(i, x, y, z);
    }
    const c = typeof color === "function" ? color(y) : color;
    const v = 0.88 + noise.n3(x * 5 + s, y * 5, z * 5) * 0.24;
    cols[i * 3] = c.r * v;
    cols[i * 3 + 1] = c.g * v;
    cols[i * 3 + 2] = c.b * v;
  }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return g;
}

/** A height map from the sticker's alpha (plus a little of its shading), turned into a normal map. */
function normalFromArt(img: CanvasImageSource) {
  const S = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, S, S);
  const src = g.getImageData(0, 0, S, S).data;
  let h = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const a = src[i * 4 + 3]! / 255;
    const lum = (src[i * 4]! * 0.3 + src[i * 4 + 1]! * 0.59 + src[i * 4 + 2]! * 0.11) / 255;
    h[i] = a * (1 + lum * 0.08);
  }
  const blur = (r: number) => {
    for (const horiz of [true, false]) {
      const out = new Float32Array(S * S);
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          let s = 0;
          for (let k = -r; k <= r; k++) {
            const xx = horiz ? Math.min(S - 1, Math.max(0, x + k)) : x;
            const yy = horiz ? y : Math.min(S - 1, Math.max(0, y + k));
            s += h[yy * S + xx]!;
          }
          out[y * S + x] = s / (2 * r + 1);
        }
      h = out;
    }
  };
  blur(6);
  blur(4);
  const img2 = g.createImageData(S, S);
  const k = 9;
  const at = (xx: number, yy: number) => h[Math.min(S - 1, Math.max(0, yy)) * S + Math.min(S - 1, Math.max(0, xx))]!;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let nx = -(at(x + 1, y) - at(x - 1, y)) * k;
      let ny = (at(x, y + 1) - at(x, y - 1)) * k;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * S + x) * 4;
      img2.data[i] = (nx * 0.5 + 0.5) * 255;
      img2.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img2.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img2.data[i + 3] = 255;
    }
  g.putImageData(img2, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

const GLSL_NOISE = /* glsl */ `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p){ float a = 0.0, m = 0.5; for (int i = 0; i < 5; i++){ a += vnoise(p) * m; p *= 2.02; m *= 0.5; } return a; }
`;

/* ---------------- the world ---------------- */

export type WorldOptions = {
  canvas: HTMLCanvasElement;
  base: string;
  reduced: boolean;
  lowPower: boolean;
  fixedStation?: number;
  onStation?: (i: number) => void;
  /** Boards for the signpost at the camp, top to bottom. */
  signs?: { label: string; note?: string; open: boolean }[];
};

type Torch = { t: number; group: THREE.Group; uLit: { value: number }; lit: number };

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  private time = { value: 0 };
  private pixel = { value: 1 };
  private curve!: THREE.CatmullRomCurve3;
  private stationT: number[] = [];
  private pathPts: THREE.Vector3[] = [];
  private placed: { x: number; z: number; r: number }[][] = STATIONS.map(() => []);
  private mats = new Map<string, THREE.Material>();
  private sky!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private stars!: THREE.ShaderMaterial;
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private campLight!: THREE.PointLight;

  private kobi = new THREE.Group();
  private kobiFront!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private kobiDepth!: THREE.MeshDepthMaterial;
  private kobiEdge!: THREE.MeshStandardMaterial;
  private kobiShadow!: THREE.Mesh;
  private poses = new Map<Pose, THREE.Texture>();
  private normals = new Map<Pose, THREE.Texture>();
  private pose: Pose = "hello";
  private swap = 1;
  private hop = 0;
  private turn = 0.2;
  private target = 0;
  private t = 0;
  private station = -1;
  private pointer = new THREE.Vector2();
  private pointerS = new THREE.Vector2();
  private shift = 0;
  private last = 0;
  private running = false;
  private disposed = false;
  private timers: number[] = [];

  private torches: Torch[] = [];
  private torchLights: THREE.PointLight[] = [];
  private bonfire!: { group: THREE.Group; uLit: { value: number }; light: THREE.PointLight; lit: number };
  private trophy!: THREE.Group;
  private trophyY = 0;
  private trophySpin = 0;
  private phone!: ReturnType<typeof canvasTexture>;
  private term!: ReturnType<typeof canvasTexture>;
  private cert!: ReturnType<typeof canvasTexture>;
  private certBanner!: THREE.Group;
  private certJolt = 0;
  private typed = 0;

  constructor(private o: WorldOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: !o.lowPower, powerPreference: o.lowPower ? "low-power" : "high-performance" });
    const dpr = Math.min(window.devicePixelRatio || 1, o.lowPower ? 1 : 1.5);
    this.maxDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.pixel.value = dpr;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = !o.lowPower;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog(HORIZON, 34, 105);
    this.time.value = o.reduced ? 3.7 : 0;

    // No image-based environment and no bloom pass: both multiplied shader compile time on
    // integrated GPUs (the world took 10+ s to appear). The sky light carries the fill instead.

    this.lights();
    this.skyDome();
    this.path();
    STATIONS.forEach((_, i) => this.island(i));
    this.stones();
    this.gate(STATIONS[0]!);
    this.phoneStation(STATIONS[1]!);
    this.terminalStation(STATIONS[2]!);
    this.streakStation(STATIONS[3]!);
    this.leagueStation(STATIONS[4]!);
    this.certStation(STATIONS[5]!);
    this.campStation(STATIONS[6]!);
    this.decorate();
    this.clouds();
    this.kobiFigure();
    this.poolLights();


    const start = o.fixedStation !== undefined ? this.stationT[o.fixedStation]! : 0;
    this.t = this.target = start;
    this.placeKobi(0, 0);
    this.snapCamera();
    this.updatePool();
  }

  /* ----- local lights ----- */

  /**
   * Fires, lamps and screens each make a point light, but only the ones near Kobi show. Every lit
   * shader loops over every point light, and on integrated GPUs that made the first frame take
   * seconds to compile. So the scene's point lights become markers (hidden, still updated by
   * their stations) and a fixed pool of real lights copies the nearest lit ones each frame. The
   * light count never changes, so shaders compile once.
   */
  private markers: THREE.PointLight[] = [];
  private pool: THREE.PointLight[] = [];
  private poolLights() {
    this.scene.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight) this.markers.push(o as THREE.PointLight);
    });
    for (const m of this.markers) m.visible = false;
    for (let i = 0; i < (this.o.lowPower ? 1 : 2); i++) {
      const l = new THREE.PointLight(0xffffff, 0, 5, 2);
      this.scene.add(l);
      this.pool.push(l);
    }
  }
  private updatePool() {
    const at = this.kobi.position;
    const lit = this.markers
      .filter((m) => m.intensity > 0.01)
      .map((m) => ({ m, p: m.getWorldPosition(new THREE.Vector3()) }))
      .map((e) => ({ ...e, d: e.p.distanceToSquared(at) }))
      .sort((a, b) => a.d - b.d);
    this.pool.forEach((l, i) => {
      const e = lit[i];
      if (!e) {
        l.intensity = 0;
        return;
      }
      l.position.copy(e.p);
      l.color.copy(e.m.color);
      l.intensity = e.m.intensity;
      l.distance = e.m.distance;
      l.decay = e.m.decay;
    });
  }

  /* ----- public ----- */

  /**
   * Compiles every shader before the first frame. With KHR_parallel_shader_compile the driver builds
   * them side by side off the main thread, instead of one by one inside the first render.
   */
  private prepared = false;
  async prepare() {
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      /* older three or no parallel compile: the first render compiles instead */
    }
    this.prepared = true;
    if (!this.disposed) this.render();
  }

  setProgress(p: number) {
    if (this.o.fixedStation !== undefined) return;
    const n = STATIONS.length - 1;
    const k = clamp01(p) * n;
    const i = Math.min(n - 1, Math.floor(k));
    const f = k - i;
    const move = easeInOut(clamp01((f - HOLD) / (1 - HOLD)));
    this.target = THREE.MathUtils.lerp(this.stationT[i]!, this.stationT[i + 1]!, k >= n ? 1 : move);
    if (this.o.reduced) this.t = this.target;
  }

  setPointer(x: number, y: number) {
    this.pointer.set(x, y);
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.shift = w > 900 ? Math.min(3.4, (w / h) * 1.7) : 0;
    const portrait = w / h < 0.8;
    this.camera.fov = portrait ? 40 : 32;
    // tall frames: the copy sits on top, so draw the world in the lower part of the frame
    if (portrait && this.o.fixedStation === undefined) this.camera.setViewOffset(w, h, 0, -h * 0.27, w, h);
    else if (this.o.fixedStation !== undefined && w / h < 1.1) this.camera.setViewOffset(w, h, 0, -h * 0.17, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.snapCamera();
    if (!this.running && this.prepared) this.render();
  }

  start() {
    if (this.running || this.disposed || !this.prepared) return;
    this.running = true;
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  stop() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  /** Kept for the wrapper: the loop runs while the canvas is on screen. */
  poke() {}

  dispose() {
    this.disposed = true;
    this.stop();
    this.timers.forEach(clearTimeout);
    this.scene.traverse((ob) => {
      const m = ob as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
        const any = x as THREE.MeshStandardMaterial;
        any.map?.dispose();
        any.emissiveMap?.dispose();
        any.normalMap?.dispose();
        x.dispose();
      });
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  /* ----- frame ----- */

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  /** Drops (and later restores) the render resolution if frames run long, so scrolling stays smooth. */
  private maxDpr = 1;
  private slow = 0;
  private fast = 0;
  private adapt(ms: number) {
    const cur = this.renderer.getPixelRatio();
    if (ms > 22) this.slow++;
    else this.slow = Math.max(0, this.slow - 1);
    if (ms < 12) this.fast++;
    else this.fast = 0;
    let next = cur;
    if (this.slow > 20 && cur > 0.75) next = Math.max(0.75, cur - 0.25);
    else if (this.fast > 240 && cur < this.maxDpr) next = Math.min(this.maxDpr, cur + 0.25);
    if (next !== cur) {
      this.slow = this.fast = 0;
      this.renderer.setPixelRatio(next);
      this.pixel.value = next;
      const size = this.renderer.getSize(new THREE.Vector2());
      this.renderer.setSize(size.x, size.y, false);
    }
  }

  private frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.adapt(now - this.last);
    this.last = now;
    if (!this.o.reduced) this.time.value += dt;
    const prev = this.t;
    const k = this.o.reduced ? 1 : 1 - Math.exp(-dt * 12);
    this.t += (this.target - this.t) * k;
    if (Math.abs(this.target - this.t) < 1e-5) this.t = this.target;
    this.pointerS.lerp(this.pointer, this.o.reduced ? 1 : 1 - Math.exp(-dt * 5));

    this.placeKobi((this.t - prev) * this.curve.getLength(), dt);
    this.followCamera(dt);
    this.updateFire(dt);
    this.updatePool();
    this.updateNight();
    this.animateEvents(dt);
    this.render();
  }

  /* ----- Kobi ----- */

  private kobiFigure() {
    const loader = new THREE.TextureLoader();
    const poses: Pose[] = ["hello", "ready", "thinking", "coding", "streak", "well-done", "resting"];
    for (const p of poses) {
      const tex = loader.load(`${this.o.base}/${p}-512.webp`, (t) => {
        this.normals.set(p, normalFromArt(t.image as CanvasImageSource));
        if (p === this.pose) this.applyPose(p);
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      this.poses.set(p, tex);
    }
    const plane = new THREE.PlaneGeometry(2.5, 2.5);
    const hello = this.poses.get("hello")!;
    const front = new THREE.MeshStandardMaterial({ map: hello, alphaTest: 0.5, roughness: 1, metalness: 0, color: 0x4a4a4a, envMapIntensity: 0, emissive: 0xffffff, emissiveMap: hello, emissiveIntensity: 0.82, normalScale: new THREE.Vector2(1.1, 1.1), normalMap: FLAT_NORMAL });
    this.kobiFront = new THREE.Mesh(plane, front);
    this.kobiFront.castShadow = true;
    this.kobiDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: hello, alphaTest: 0.5 });
    this.kobiFront.customDepthMaterial = this.kobiDepth;
    this.kobi.add(this.kobiFront);
    // thickness: the silhouette repeated behind the front, darker, like a thick die-cut figure
    this.kobiEdge = new THREE.MeshStandardMaterial({ map: hello, color: 0x59607a, alphaTest: 0.5, roughness: 0.7, side: THREE.DoubleSide });
    for (let i = 1; i <= 7; i++) {
      const layer = new THREE.Mesh(plane, this.kobiEdge);
      layer.position.z = -0.014 * i;
      this.kobiFront.add(layer);
    }
    this.scene.add(this.kobi);

    const sh = canvasTexture(128, 128, (c) => {
      const grd = c.createRadialGradient(64, 64, 2, 64, 64, 62);
      grd.addColorStop(0, "rgba(10,14,30,0.45)");
      grd.addColorStop(1, "rgba(10,14,30,0)");
      c.fillStyle = grd;
      c.fillRect(0, 0, 128, 128);
    });
    this.kobiShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.7), new THREE.MeshBasicMaterial({ map: sh.tex, transparent: true, depthWrite: false }));
    this.kobiShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.kobiShadow);
  }

  private applyPose(p: Pose) {
    const tex = this.poses.get(p)!;
    const f = this.kobiFront.material;
    f.map = tex;
    f.emissiveMap = tex;
    f.normalMap = this.normals.get(p) ?? FLAT_NORMAL;
    f.needsUpdate = true;
    this.kobiDepth.map = tex;
    this.kobiDepth.needsUpdate = true;
    this.kobiEdge.map = tex;
    this.kobiEdge.needsUpdate = true;
  }

  private placeKobi(dist: number, dt: number) {
    const tt = clamp01(this.t);
    const p = this.curve.getPointAt(tt);
    let at = -1;
    this.stationT.forEach((st, i) => {
      if (Math.abs(st - this.t) < 0.004) at = i;
    });
    const walking = Math.abs(dist) > 0.0005;
    if (walking && !this.o.reduced) this.hop += Math.abs(dist) * 2.6;
    else this.hop = Math.round(this.hop / Math.PI) * Math.PI;
    const lift = this.o.reduced ? 0 : Math.abs(Math.sin(this.hop)) * 0.26;

    const want: Pose = at >= 0 ? STATIONS[at]!.pose : "ready";
    if (want !== this.pose) {
      this.pose = want;
      this.applyPose(want);
      this.swap = this.o.reduced ? 1 : 0;
    }
    if (at !== this.station && at >= 0) {
      this.station = at;
      this.arrive(at);
      this.o.onStation?.(at);
    }

    const sq = this.swap < 1 ? Math.sin(this.swap * Math.PI) * 0.16 : 0;
    const land = walking ? (1 - Math.abs(Math.sin(this.hop))) * 0.07 : 0;
    this.kobiFront.scale.set(1 + sq * 0.7 + land, 1 - sq - land, 1);
    this.kobi.position.set(p.x, TOP + 1.12 + lift - (sq + land) * 1.1, p.z);
    this.kobiShadow.position.set(p.x, TOP + 0.03, p.z + 0.05);
    this.kobiShadow.scale.setScalar(1 - lift * 0.9);
    // face the camera, turned a little towards where he is going so his thickness shows
    const dir = Math.sign(dist) * Math.sign(this.curve.getTangentAt(tt).x || 1);
    const goal = walking ? 0.42 * dir : 0.2;
    this.turn += (goal - this.turn) * (this.o.reduced ? 1 : Math.min(1, dt * 6));
    this.kobi.rotation.y = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z) + this.turn;
  }

  private camGoal = new THREE.Vector3();
  private lookGoal = new THREE.Vector3();
  private look = new THREE.Vector3();
  private followCamera(dt: number) {
    const p = this.curve.getPointAt(clamp01(this.t));
    const right = new THREE.Vector3(CAM.z, 0, -CAM.x).normalize();
    this.lookGoal.set(p.x + 1.3, 1.5, p.z - 1).addScaledVector(right, -this.shift);
    this.camGoal.set(this.lookGoal.x + CAM.x + this.pointerS.x * 1.2, CAM.y - this.pointerS.y * 0.8, this.lookGoal.z + CAM.z);
    const k = this.o.reduced ? 1 : 1 - Math.exp(-dt * 9);
    this.camera.position.lerp(this.camGoal, k);
    this.look.lerp(this.lookGoal, k);
    this.camera.lookAt(this.look);
    this.sun.position.set(p.x + 9, 16, p.z + 7);
    this.sun.target.position.set(p.x + 1, 0, p.z - 1);
    this.sky.position.copy(this.camera.position);
  }

  private snapCamera() {
    if (!this.curve) return;
    this.followCamera(1);
    this.camera.position.copy(this.camGoal);
    this.look.copy(this.lookGoal);
    this.camera.lookAt(this.look);
    this.sky.position.copy(this.camera.position);
  }

  /* ----- events at stations ----- */

  private arrive(i: number) {
    if (this.o.reduced) {
      this.drawPhone(true);
      this.typed = 999;
      this.drawTerm();
      this.drawCert(true);
      return;
    }
    const later = (ms: number, f: () => void) => this.timers.push(window.setTimeout(f, ms));
    if (i === 1) {
      this.drawPhone(false);
      later(650, () => this.drawPhone(true));
    }
    if (i === 2 && this.typed === 0) {
      const tick = () => {
        this.typed += 2;
        this.drawTerm();
        if (this.typed < 140) later(18, tick);
      };
      later(200, tick);
    }
    if (i === 4) this.trophySpin = 1;
    if (i === 5) later(450, () => (this.drawCert(true), (this.certJolt = 1)));
  }

  private animateEvents(dt: number) {
    if (this.swap < 1) this.swap = Math.min(1, this.swap + dt / 0.28);
    if (this.trophySpin > 0) {
      this.trophySpin = Math.max(0, this.trophySpin - dt / 0.9);
      const e = 1 - Math.pow(this.trophySpin, 3);
      this.trophy.rotation.y = e * Math.PI * 2;
      this.trophy.position.y = this.trophyY + Math.sin(e * Math.PI) * 0.6;
    }
    if (this.certJolt > 0) {
      this.certJolt = Math.max(0, this.certJolt - dt / 0.3);
      this.certBanner.rotation.z = Math.sin(this.certJolt * 30) * 0.03 * this.certJolt;
    }
  }

  /* ----- light, sky, clouds ----- */

  private lights() {
    this.hemi = new THREE.HemisphereLight(0xdfe9ff, 0x6a5a4a, 1.25);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
    this.sun.castShadow = !this.o.lowPower;
    this.sun.shadow.mapSize.set(1536, 1536);
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -11;
    s.right = s.top = 11;
    s.near = 1;
    s.far = 50;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target);
  }

  private skyDome() {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uSun: { value: new THREE.Vector3(9, 16, 7).normalize() }, uNight: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uSun; uniform float uNight; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          vec3 zen = mix(vec3(0.24, 0.42, 0.82), vec3(0.012, 0.02, 0.07), uNight);
          vec3 hor = mix(vec3(0.80, 0.86, 0.96), vec3(0.07, 0.09, 0.22), uNight);
          vec3 low = mix(vec3(0.66, 0.73, 0.88), vec3(0.03, 0.04, 0.11), uNight);
          vec3 c = d.y > 0.0 ? mix(hor, zen, pow(smoothstep(0.0, 0.75, d.y), 0.8)) : mix(hor, low, smoothstep(0.0, -0.35, d.y));
          float s = max(dot(d, uSun), 0.0);
          c += vec3(1.0, 0.86, 0.62) * (pow(s, 600.0) * 2.0 + pow(s, 12.0) * 0.15) * (1.0 - uNight);
          // the moon, low on the right where the camera can see it
          float m = max(dot(d, normalize(vec3(0.5, 0.02, -1.0))), 0.0);
          c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.99955, 0.99975, m) * 1.6 + pow(m, 60.0) * 0.18) * uNight;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.skyMat = mat;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), mat);
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    // stars, only visible at night
    const n = 1100;
    const r = rng(91);
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const y = -0.3 + r() * 1.3;
      const a = r() * Math.PI * 2;
      const h = Math.sqrt(Math.max(0, 1 - y * y));
      pos[i * 3] = Math.cos(a) * h * 250;
      pos[i * 3 + 1] = y * 250;
      pos[i * 3 + 2] = Math.sin(a) * h * 250;
      size[i] = 0.6 + Math.pow(r(), 4) * 2.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    this.stars = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { uNight: { value: 0 }, uPx: this.pixel },
      vertexShader: `attribute float aSize; uniform float uPx; varying float vS; void main(){ vS = aSize; gl_PointSize = (1.0 + aSize) * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uNight; varying float vS; void main(){ float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.15, 0.5, d)) * uNight * min(1.0, 0.35 + vS * 0.4); gl_FragColor = vec4(vec3(0.9, 0.93, 1.0), a); }`,
    });
    const pts = new THREE.Points(geo, this.stars);
    pts.frustumCulled = false;
    pts.renderOrder = -1;
    this.sky.add(pts);
  }

  private clouds() {
    const r = rng(23);
    const n = this.o.lowPower ? 14 : 26;
    const puffs: THREE.Matrix4[] = [];
    for (let i = 0; i < n; i++) {
      const cx = -20 + r() * 90;
      const cy = -10 - r() * 7;
      const cz = -34 + r() * 34;
      const k = 4 + Math.floor(r() * 4);
      for (let j = 0; j < k; j++) {
        const s = 0.8 + r() * 1.1;
        puffs.push(M(cx + (j - k / 2) * 1.4 + r(), cy + r() * 0.8, cz + r() * 1.5, s * 1.3, s * 0.8, s));
      }
    }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: 0xe4eaf6, roughness: 1, emissive: 0x8ea5d6, emissiveIntensity: 0.08 }), puffs.length);
    puffs.forEach((m, i) => im.setMatrixAt(i, m));
    this.scene.add(im);
  }

  /* ----- materials and meshes ----- */

  private std(key: string, make: () => THREE.Material) {
    let m = this.mats.get(key);
    if (!m) {
      m = make();
      this.mats.set(key, m);
    }
    return m;
  }

  private vc(flat = true, rough = 0.85) {
    return this.std(`vc-${flat}-${rough}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: flat, roughness: rough, metalness: 0 }));
  }

  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material, at: THREE.Object3D, shadows = true) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadows && !this.o.lowPower;
    m.receiveShadow = !this.o.lowPower;
    at.add(m);
    return m;
  }

  /** Several noisy primitives merged into one mesh. */
  private model(parts: THREE.BufferGeometry[], at: THREE.Object3D, flat = true, rough = 0.85) {
    const g = mergeGeometries(parts)!;
    g.computeVertexNormals();
    return this.mesh(g, this.vc(flat, rough), at);
  }

  /* ----- islands ----- */

  private edge(i: number, a: number) {
    return R * (1 + (noise.n3(Math.cos(a) * 1.4 + i * 7.3, Math.sin(a) * 1.4, i * 3.1) - 0.5) * 0.18);
  }

  private nearPath(x: number, z: number) {
    let d = Infinity;
    for (const p of this.pathPts) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2);
    return Math.sqrt(d);
  }

  private island(i: number) {
    const s = STATIONS[i]!;
    const pal = PALETTE[s.terrain];
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    this.scene.add(g);

    // top: a radial grid, gently uneven, rounding over at the rim
    const RINGS = 16, SEG = 96;
    const pos: number[] = [], uv: number[] = [], colr: number[] = [], idx: number[] = [];
    const c1 = col(pal.top[0]), c2 = col(pal.top[1]);
    for (let ring = 0; ring <= RINGS; ring++)
      for (let k = 0; k < SEG; k++) {
        const a = (k / SEG) * Math.PI * 2;
        const e = this.edge(i, a);
        const f = ring / RINGS;
        const x = Math.cos(a) * e * f, z = Math.sin(a) * e * f;
        const y = TOP + (noise.fbm(x * 0.5 + i * 10, 0, z * 0.5) - 0.5) * 0.12 * (1 - f * f) - Math.pow(f, 8) * 0.18;
        pos.push(x, y, z);
        uv.push(x / (2 * R) + 0.5, z / (2 * R) + 0.5);
        const m = noise.fbm(x * 0.7 + i * 5, 3, z * 0.7);
        const c = c1.clone().lerp(c2, clamp01((m - 0.35) * 2.2));
        colr.push(c.r, c.g, c.b);
      }
    for (let ring = 0; ring < RINGS; ring++)
      for (let k = 0; k < SEG; k++) {
        const a = ring * SEG + k, b = ring * SEG + ((k + 1) % SEG), c = (ring + 1) * SEG + k, d = (ring + 1) * SEG + ((k + 1) % SEG);
        idx.push(a, b, c, b, d, c);
      }
    const top = new THREE.BufferGeometry();
    top.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    top.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    top.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
    top.setIndex(idx);
    top.computeVertexNormals();
    const tm = this.mesh(top, this.topMaterial(s.terrain), g, false);
    tm.receiveShadow = true;

    // underside: rock tapering to a point, a soil band under the rim, chiselled
    const ROWS = 14;
    const up: number[] = [], uc: number[] = [], ui: number[] = [];
    const soil = col(pal.soil), rockA = col(pal.rock[0]), rockB = col(pal.rock[1]);
    for (let row = 0; row <= ROWS; row++)
      for (let k = 0; k < SEG; k++) {
        const a = (k / SEG) * Math.PI * 2;
        const t = row / ROWS;
        const e = this.edge(i, a);
        const bump = (noise.fbm(Math.cos(a) * 2 + i, t * 3, Math.sin(a) * 2) - 0.5) * 1.1 * Math.sqrt(t);
        const rad = Math.max(0.05, e * (1 - Math.pow(t, 1.25) * 0.94) + bump);
        const y = TOP - 0.18 - t * (pal.depth + (noise.n3(Math.cos(a) * 3, i, Math.sin(a) * 3) - 0.5) * 1.2 * t);
        up.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
        const strata = noise.fbm(a * 2, y * 2.4 + i, 1);
        const c = t < 0.1 ? soil : rockA.clone().lerp(rockB, clamp01(strata * 1.6 - 0.3));
        uc.push(c.r, c.g, c.b);
      }
    for (let row = 0; row < ROWS; row++)
      for (let k = 0; k < SEG; k++) {
        const a = row * SEG + k, b = row * SEG + ((k + 1) % SEG), c = (row + 1) * SEG + k, d = (row + 1) * SEG + ((k + 1) % SEG);
        ui.push(a, b, c, b, d, c);
      }
    let under = new THREE.BufferGeometry();
    under.setAttribute("position", new THREE.Float32BufferAttribute(up, 3));
    under.setAttribute("color", new THREE.Float32BufferAttribute(uc, 3));
    under.setIndex(ui);
    under = under.toNonIndexed();
    under.computeVertexNormals();
    this.mesh(under, this.vc(true, 0.95), g, false);

    // what hangs underneath says what the island is
    const r = rng(100 + i);
    const hang: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) {
      const a = r() * Math.PI * 2;
      const d = 0.8 + r() * 2;
      const len = 0.8 + r() * 1.6;
      const y = TOP - 0.5 - (d < 1.6 ? 1.4 : 0.4);
      if (s.terrain === "snow") hang.push(part(new THREE.ConeGeometry(0.12 + r() * 0.1, len, 6), col(0xcfe6ff), { m: M(Math.cos(a) * d, y - len / 2, Math.sin(a) * d, 1, 1, 1, 0, Math.PI) }));
      else if (s.terrain === "forest" || s.terrain === "meadow" || s.terrain === "highland")
        hang.push(part(new THREE.CylinderGeometry(0.03, 0.06, len, 5), col(0x4a3523), { m: M(Math.cos(a) * d, y - len / 2, Math.sin(a) * d, 1, 1, 1, r(), (r() - 0.5) * 0.5, (r() - 0.5) * 0.5), jitter: 0.08 }));
    }
    if (hang.length) this.model(hang, g, true, 0.6);
    if (s.terrain === "volcano") {
      const drip = new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff5a14, emissiveIntensity: 5, roughness: 0.6 });
      for (let k = 0; k < 6; k++) {
        const a = r() * Math.PI * 2;
        const d = 1 + r() * 1.8;
        const len = 0.6 + r() * 1.4;
        const m = this.mesh(new THREE.ConeGeometry(0.08, len, 6), drip, g, false);
        m.rotation.x = Math.PI;
        m.position.set(Math.cos(a) * d, TOP - 1.4 - len / 2 - (d < 1.8 ? 0.8 : 0), Math.sin(a) * d);
      }
    }
    if (s.terrain === "tech") {
      const ring = this.mesh(new THREE.TorusGeometry(1.6, 0.05, 8, 64), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x38e1ff, emissiveIntensity: 5 }), g, false);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = TOP - 1.9;
    }
  }

  private topMaterial(t: Terrain) {
    const pal = PALETTE[t];
    const detail = (seed: number, speck: string[], density = 9000, sz = 2.2) =>
      canvasTexture(1024, 1024, (c) => {
        c.fillStyle = "#ffffff";
        c.fillRect(0, 0, 1024, 1024);
        const r = rng(seed);
        for (let i = 0; i < density; i++) {
          c.fillStyle = speck[Math.floor(r() * speck.length)]!;
          c.globalAlpha = 0.12 + r() * 0.25;
          c.beginPath();
          c.ellipse(r() * 1024, r() * 1024, sz * (0.5 + r()), sz * (0.3 + r() * 0.6), r() * 3, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      }).tex;
    if (t === "tech") {
      const draw = (glow: boolean) => (c: CanvasRenderingContext2D) => {
        c.fillStyle = glow ? "#000" : "#ffffff";
        c.fillRect(0, 0, 1024, 1024);
        if (!glow) {
          c.fillStyle = "#e3e7ee";
          for (let x = 0; x < 1024; x += 64) for (let y = 0; y < 1024; y += 64) if ((x + y) % 128 === 0) c.fillRect(x + 2, y + 2, 60, 60);
        }
        c.strokeStyle = glow ? "#2a8fa0" : "#9aa6b8";
        c.lineWidth = glow ? 2 : 3;
        for (let i = 0; i <= 1024; i += 64) {
          c.beginPath();
          c.moveTo(i, 0);
          c.lineTo(i, 1024);
          c.moveTo(0, i);
          c.lineTo(1024, i);
          c.stroke();
        }
        if (glow) {
          const r = rng(5);
          c.strokeStyle = "#ffffff";
          c.lineWidth = 4;
          for (let k = 0; k < 14; k++) {
            let x = Math.floor(r() * 16) * 64, y = Math.floor(r() * 16) * 64;
            c.beginPath();
            c.moveTo(x, y);
            for (let s = 0; s < 4; s++) {
              if (r() > 0.5) x += (r() > 0.5 ? 1 : -1) * 64 * (1 + Math.floor(r() * 3));
              else y += (r() > 0.5 ? 1 : -1) * 64 * (1 + Math.floor(r() * 3));
              c.lineTo(x, y);
            }
            c.stroke();
            c.fillStyle = "#fff";
            c.fillRect(x - 6, y - 6, 12, 12);
          }
        }
      };
      return new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: canvasTexture(1024, 1024, draw(false)).tex,
        emissiveMap: canvasTexture(1024, 1024, draw(true)).tex,
        emissive: 0x2fd8ff,
        emissiveIntensity: 2.4,
        metalness: 0.7,
        roughness: 0.38,
      });
    }
    if (t === "volcano") {
      const cracks = canvasTexture(1024, 1024, (c) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, 1024, 1024);
        const r = rng(9);
        c.lineCap = "round";
        const crack = (x: number, y: number, a: number, w: number, depth: number) => {
          for (let s = 0; s < 9 && w > 0.6; s++) {
            const nx = x + Math.cos(a) * (20 + r() * 26);
            const ny = y + Math.sin(a) * (20 + r() * 26);
            c.strokeStyle = "#ffffff";
            c.shadowColor = "#ffb070";
            c.shadowBlur = 14;
            c.lineWidth = w;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(nx, ny);
            c.stroke();
            x = nx;
            y = ny;
            a += (r() - 0.5) * 0.9;
            w *= 0.9;
            if (depth < 2 && r() < 0.25) crack(x, y, a + (r() > 0.5 ? 1 : -1) * 0.9, w * 0.7, depth + 1);
          }
        };
        for (let k = 0; k < 22; k++) crack(r() * 1024, r() * 1024, r() * Math.PI * 2, 6 + r() * 5, 0);
      }).tex;
      return new THREE.MeshStandardMaterial({ vertexColors: true, map: detail(9, ["#000", "#555", "#2a1a14"], 14000, 3), emissiveMap: cracks, emissive: 0xff5a14, emissiveIntensity: 4.5, roughness: 0.92 });
    }
    if (t === "snow") return new THREE.MeshStandardMaterial({ vertexColors: true, map: detail(3, ["#9fb6d6", "#dfe9f7"], 7000, 2.6), roughness: 0.82 });
    return new THREE.MeshStandardMaterial({ vertexColors: true, map: detail(t.length * 7 + 1, pal.speck, 16000, 2), roughness: 0.95 });
  }

  /* ----- the path ----- */

  private path() {
    const pts: THREE.Vector3[] = [];
    STATIONS.forEach((s, i) => {
      pts.push(new THREE.Vector3(s.x, TOP, s.z + 1.6));
      const n = STATIONS[i + 1];
      if (n) pts.push(new THREE.Vector3((s.x + n.x) / 2 + (i % 2 ? -1 : 1), TOP, (s.z + n.z) / 2 + 1.6 + (i % 2 ? 1.2 : -1.2)));
    });
    this.curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    for (let i = 0; i <= 300; i++) this.pathPts.push(this.curve.getPointAt(i / 300));
    STATIONS.forEach((s) => {
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i <= 400; i++) {
        const p = this.curve.getPointAt(i / 400);
        const d = (p.x - s.x) ** 2 + (p.z - (s.z + 1.6)) ** 2;
        if (d < bd) {
          bd = d;
          best = i / 400;
        }
      }
      this.stationT.push(best);
    });
  }

  private onIsland(x: number, z: number, margin = 0.25) {
    return STATIONS.findIndex((s, k) => Math.hypot(x - s.x, z - s.z) < this.edge(k, Math.atan2(z - s.z, x - s.x)) - margin);
  }

  /** Stepping stones: inlaid in each island's own material, floating rocks between islands. */
  private stones() {
    const total = this.curve.getLength();
    const count = Math.floor(total / 0.78);
    const r = rng(7);
    const byStyle = new Map<Terrain, THREE.Matrix4[]>();
    const rocks: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= count; i++) {
      const p = this.curve.getPointAt(i / count);
      const x = p.x + (r() - 0.5) * 0.14, z = p.z + (r() - 0.5) * 0.14;
      const on = this.onIsland(x, z);
      if (on >= 0) {
        const t = STATIONS[on]!.terrain;
        const list = byStyle.get(t) ?? [];
        list.push(M(x, TOP + 0.02, z, 1, 1, 1, r() * 3));
        byStyle.set(t, list);
      } else {
        let near = 0;
        let nd = Infinity;
        STATIONS.forEach((s, k) => {
          const d = Math.hypot(x - s.x, z - s.z);
          if (d < nd) {
            nd = d;
            near = k;
          }
        });
        const pal = PALETTE[STATIONS[near]!.terrain];
        const topC = col(pal.top[0]);
        const rockC = col(pal.rock[0]);
        rocks.push(part(new THREE.IcosahedronGeometry(0.42, 1), (y) => (y > TOP - 0.06 ? topC : rockC), { m: M(x, TOP - 0.16, z, 1, 0.42, 1, r() * 3), jitter: 0.12, seed: i }));
      }
    }
    if (rocks.length) this.model(rocks, this.scene);
    for (const [t, ms] of byStyle) {
      const st = STONE[t];
      const im = new THREE.InstancedMesh(st.geo(), st.mat(), ms.length);
      ms.forEach((m, k) => im.setMatrixAt(k, m));
      im.receiveShadow = true;
      this.scene.add(im);
    }
  }

  /* ----- placing things on islands ----- */

  private scatter(i: number, n: number, o: { min: number; seed: number; back?: boolean; clear?: number; margin?: number }) {
    const s = STATIONS[i]!;
    const r = rng(o.seed + i * 1000);
    const out: { x: number; z: number; r: () => number }[] = [];
    let tries = 0;
    while (out.length < n && tries < n * 80) {
      tries++;
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (this.edge(i, a) - (o.margin ?? 0.45));
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (o.back && z > 0.3 && x > -2.6) continue; // tall things stay out of the camera's way
      const [x0, x1, z0, z1] = s.keep;
      if (x > x0 && x < x1 && z > z0 && z < z1) continue;
      if (this.nearPath(s.x + x, s.z + z) < (o.clear ?? 0.85)) continue;
      if (this.placed[i]!.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + o.min)) continue;
      this.placed[i]!.push({ x, z, r: o.min });
      out.push({ x, z, r });
    }
    return out;
  }

  private decorate() {
    const lp = this.o.lowPower ? 0.55 : 1;
    STATIONS.forEach((s, i) => {
      const g = new THREE.Group();
      g.position.set(s.x, TOP, s.z);
      this.scene.add(g);
      const parts: THREE.BufferGeometry[] = [];
      const t = s.terrain;
      if (t === "meadow") {
        for (const p of this.scatter(i, 4, { min: 0.9, seed: 31, back: true })) parts.push(...roundTree(p.x, p.z, 0.9 + p.r() * 0.4, [0x3f8f35, 0x5aa83c, 0x77bd4a], p.r));
        for (const p of this.scatter(i, 6, { min: 0.35, seed: 32, clear: 0.7 })) parts.push(...bush(p.x, p.z, 0.3 + p.r() * 0.2, 0x4d9a3a, p.r));
        for (const p of this.scatter(i, 3, { min: 0.4, seed: 33 })) parts.push(rock(p.x, p.z, 0.3 + p.r() * 0.2, 0x9a9184, p.r));
        this.grass(i, g, Math.floor(1400 * lp), [0x4f9a35, 0x6db244, 0x8cc552]);
        this.flowers(i, g, Math.floor(160 * lp), [0xffffff, 0xffd43b, 0xf783ac, 0xb197fc]);
      }
      if (t === "forest") {
        for (const p of this.scatter(i, 11, { min: 0.6, seed: 41, back: true })) parts.push(...pine(p.x, p.z, 1.6 + p.r() * 1.3, [0x1f4d2b, 0x2b6236, 0x3a7a40], 0x4a3322, p.r, false));
        for (const p of this.scatter(i, 5, { min: 0.45, seed: 42 })) parts.push(...mossRock(p.x, p.z, 0.3 + p.r() * 0.3, p.r));
        for (const p of this.scatter(i, 4, { min: 0.3, seed: 43, clear: 0.7 })) parts.push(...mushroom(p.x, p.z, 0.18 + p.r() * 0.1, p.r));
        const log = this.scatter(i, 1, { min: 1, seed: 44 })[0];
        if (log) parts.push(part(new THREE.CylinderGeometry(0.2, 0.22, 1.8, 9), col(0x5a3d26), { m: M(log.x, 0.18, log.z, 1, 1, 1, log.r() * 3, 0, Math.PI / 2), jitter: 0.06 }));
        this.grass(i, g, Math.floor(700 * lp), [0x2f6b2d, 0x3e7d34, 0x23552a], 0.18);
      }
      if (t === "tech") {
        for (const p of this.scatter(i, 3, { min: 0.9, seed: 51, back: true })) this.serverRack(g, p.x, p.z, p.r);
        const dish = this.scatter(i, 1, { min: 1, seed: 52, back: true })[0];
        if (dish) this.dish(g, dish.x, dish.z);
        for (const p of this.scatter(i, 5, { min: 0.3, seed: 53, clear: 0.7 })) this.beacon(g, p.x, p.z);
      }
      if (t === "volcano") {
        for (const p of this.scatter(i, 9, { min: 0.45, seed: 61, back: true })) parts.push(spike(p.x, p.z, 0.6 + p.r() * 1.3, p.r));
        for (const p of this.scatter(i, 5, { min: 0.35, seed: 62 })) parts.push(rock(p.x, p.z, 0.25 + p.r() * 0.25, 0x2b2422, p.r));
        const pool = this.scatter(i, 1, { min: 1.2, seed: 63, back: true, clear: 1.3 })[0];
        if (pool) this.lavaPool(g, pool.x, pool.z);
        this.embers(g, 0, 0, 7, 3.5, 70);
      }
      if (t === "snow") {
        for (const p of this.scatter(i, 9, { min: 0.6, seed: 71, back: true })) parts.push(...pine(p.x, p.z, 1.4 + p.r() * 1.2, [0x2d5a48, 0x37684f, 0x274f40], 0x5a4535, p.r, true));
        for (const p of this.scatter(i, 4, { min: 0.4, seed: 72 })) this.crystal(g, p.x, p.z, p.r);
        for (const p of this.scatter(i, 6, { min: 0.4, seed: 73, clear: 0.6 })) parts.push(part(new THREE.SphereGeometry(0.5, 10, 6), col(0xf4f8ff), { m: M(p.x, -0.05, p.z, 1 + p.r(), 0.32, 0.8 + p.r() * 0.6, p.r() * 3), jitter: 0.08 }));
        this.snowfall(g);
      }
      if (t === "highland") {
        for (const p of this.scatter(i, 5, { min: 0.9, seed: 81, back: true })) parts.push(...roundTree(p.x, p.z, 0.9 + p.r() * 0.4, [0xd9822b, 0xc4521f, 0xe8b23a], p.r));
        for (const p of this.scatter(i, 3, { min: 0.5, seed: 82, back: true })) parts.push(part(new RoundedBoxGeometry(0.4, 1.2 + p.r() * 0.6, 0.3, 2, 0.08), col(0x9b9284), { m: M(p.x, 0.5, p.z, 1, 1, 1, p.r() * 3, (p.r() - 0.5) * 0.2), jitter: 0.08 }));
        this.grass(i, g, Math.floor(900 * lp), [0xb8a04a, 0x9f9a46, 0xc9b25c], 0.26);
        this.flowers(i, g, Math.floor(60 * lp), [0xffffff, 0xe8590c]);
      }
      if (parts.length) this.model(parts, g);
    });
  }

  private grass(i: number, g: THREE.Group, n: number, colors: number[], h = 0.24) {
    const blade = new THREE.ConeGeometry(0.035, h, 3);
    blade.translate(0, h / 2, 0);
    const im = new THREE.InstancedMesh(blade, this.std("grass", () => new THREE.MeshStandardMaterial({ roughness: 0.9 })), n);
    const r = rng(500 + i);
    const s = STATIONS[i]!;
    const m = new THREE.Matrix4();
    let k = 0;
    for (let tries = 0; k < n && tries < n * 4; tries++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (this.edge(i, a) - 0.25);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (this.nearPath(s.x + x, s.z + z) < 0.42) continue;
      const [x0, x1, z0, z1] = s.keep;
      if (x > x0 + 0.2 && x < x1 - 0.2 && z > z0 + 0.2 && z < z1 - 0.2) continue;
      if (noise.n3(x * 0.9 + i, 0, z * 0.9) < 0.42) continue; // clumps, not an even carpet
      m.compose(new THREE.Vector3(x, -0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5)), new THREE.Vector3(1, 0.6 + r() * 0.9, 1));
      im.setMatrixAt(k, m);
      im.setColorAt(k, col(colors[Math.floor(r() * colors.length)]!).multiplyScalar(0.85 + r() * 0.3));
      k++;
    }
    im.count = k;
    im.receiveShadow = true;
    g.add(im);
  }

  private flowers(i: number, g: THREE.Group, n: number, colors: number[]) {
    const head = new THREE.IcosahedronGeometry(0.05, 0);
    head.translate(0, 0.2, 0);
    const im = new THREE.InstancedMesh(head, this.std("flower", () => new THREE.MeshStandardMaterial({ roughness: 0.6 })), n);
    const r = rng(700 + i);
    const s = STATIONS[i]!;
    const m = new THREE.Matrix4();
    let k = 0;
    for (let tries = 0; k < n && tries < n * 6; tries++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (this.edge(i, a) - 0.3);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (this.nearPath(s.x + x, s.z + z) < 0.5) continue;
      const [x0, x1, z0, z1] = s.keep;
      if (x > x0 && x < x1 && z > z0 && z < z1) continue;
      m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(1, 0.7 + r() * 0.6, 1).multiplyScalar(0.8 + r() * 0.5));
      im.setMatrixAt(k, m);
      im.setColorAt(k, col(colors[Math.floor(r() * colors.length)]!));
      k++;
    }
    im.count = k;
    g.add(im);
  }

  private metalDark() {
    return this.std("metal-dark", () => new THREE.MeshStandardMaterial({ color: 0x1d2330, metalness: 0.85, roughness: 0.35 }));
  }
  private ledCyan() {
    return this.std("led-cyan", () => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x38e1ff, emissiveIntensity: 5 }));
  }

  private serverRack(g: THREE.Group, x: number, z: number, r: () => number) {
    const h = 1.4 + r() * 0.9;
    const rack = this.mesh(new RoundedBoxGeometry(0.75, h, 0.6, 2, 0.04), this.metalDark(), g);
    rack.position.set(x, h / 2, z);
    rack.rotation.y = 0.35;
    const led2 = this.std("led-green", () => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x4ade80, emissiveIntensity: 5 }));
    for (let k = 0; k < Math.floor(h / 0.22); k++) {
      const strip = this.mesh(new THREE.BoxGeometry(0.5, 0.025, 0.02), k % 3 === 1 ? led2 : this.ledCyan(), rack, false);
      strip.position.set(0, -h / 2 + 0.2 + k * 0.22, 0.305);
    }
  }

  private dish(g: THREE.Group, x: number, z: number) {
    const metal = this.std("metal-light", () => new THREE.MeshStandardMaterial({ color: 0xd5dbe5, metalness: 0.8, roughness: 0.3 }));
    const pole = this.mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.3, 10), metal, g);
    pole.position.set(x, 0.65, z);
    const d = this.mesh(new THREE.SphereGeometry(0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3.2), new THREE.MeshStandardMaterial({ color: 0xeef2f7, metalness: 0.6, roughness: 0.25, side: THREE.DoubleSide }), g);
    d.position.set(x, 1.55, z);
    d.rotation.set(-1.1, 0.5, 0);
  }

  private beacon(g: THREE.Group, x: number, z: number) {
    const b = this.mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.35, 8), this.metalDark(), g);
    b.position.set(x, 0.17, z);
    const tip = this.mesh(new THREE.SphereGeometry(0.06, 10, 8), this.ledCyan(), g, false);
    tip.position.set(x, 0.38, z);
  }

  private crystal(g: THREE.Group, x: number, z: number, r: () => number) {
    const m = this.std("ice", () => new THREE.MeshStandardMaterial({ color: 0xbfe3ff, metalness: 0.1, roughness: 0.08, emissive: 0x3d8bd9, emissiveIntensity: 0.35, transparent: true, opacity: 0.88 }));
    for (let k = 0; k < 3; k++) {
      const h = 0.5 + r() * 0.7;
      const c = this.mesh(new THREE.OctahedronGeometry(0.18, 0), m, g);
      c.scale.set(1, h / 0.36, 1);
      c.position.set(x + (r() - 0.5) * 0.3, h / 2 - 0.05, z + (r() - 0.5) * 0.3);
      c.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
    }
  }

  private lavaPool(g: THREE.Group, x: number, z: number) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.time },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; varying vec2 vUv;
        ${GLSL_NOISE}
        void main(){
          vec2 p = vUv * 4.0;
          float n = fbm(p + vec2(uTime * 0.15, uTime * 0.08));
          float m = fbm(p * 1.7 - vec2(uTime * 0.1, 0.0) + n);
          float crust = smoothstep(0.52, 0.68, m);
          vec3 hot = mix(vec3(3.2, 0.9, 0.12), vec3(4.0, 2.3, 0.6), smoothstep(0.3, 0.6, n));
          vec3 c = mix(hot, vec3(0.06, 0.03, 0.02), crust);
          float r = length(vUv - 0.5) * 2.0;
          c = mix(c, vec3(0.05, 0.03, 0.02), smoothstep(0.82, 1.0, r));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), mat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.015, z);
    g.add(pool);
    const rim: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      rim.push(part(new THREE.IcosahedronGeometry(0.18, 0), col(0x221c1a), { m: M(x + Math.cos(a), 0.04, z + Math.sin(a), 1.2, 0.6, 1), jitter: 0.06 }));
    }
    this.model(rim, g);
    const l = new THREE.PointLight(0xff6a1a, 6, 5, 2);
    l.position.set(x, 0.6, z);
    g.add(l);
  }

  private flameMaterial(uLit: { value: number }, seed: number) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.time, uLit, uSeed: { value: seed } },
      vertexShader: `
        varying vec2 vUv;
        void main(){
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float s = length(modelMatrix[0].xyz);
          mv.xy += position.xy * s;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime, uLit, uSeed; varying vec2 vUv;
        ${GLSL_NOISE}
        void main(){
          vec2 uv = vUv;
          float n = fbm(vec2(uv.x * 3.0 + uSeed, uv.y * 2.4 - uTime * 2.6));
          float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * 0.7 * uv.y;
          float w = mix(0.95, 0.05, pow(uv.y, 0.9));
          float d = abs(x) / w;
          float body = 1.0 - smoothstep(0.55, 1.0, d + (n - 0.5) * 0.6 + uv.y * 0.25);
          body *= smoothstep(0.0, 0.1, uv.y) * (1.0 - smoothstep(0.75, 1.0, uv.y + (n - 0.5) * 0.3));
          float core = (1.0 - smoothstep(0.0, 0.55, d + uv.y * 1.1)) * body;
          vec3 c = mix(vec3(0.9, 0.12, 0.01), vec3(1.0, 0.42, 0.04), body);
          c = mix(c, vec3(1.0, 0.75, 0.3), core);
          float a = body * uLit;
          gl_FragColor = vec4(c * a * (1.4 + core * 1.2), a);
        }`,
    });
  }

  private flame(at: THREE.Object3D, uLit: { value: number }, w: number, h: number, seed: number) {
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    const f = new THREE.Mesh(geo, this.flameMaterial(uLit, seed));
    f.renderOrder = 3;
    f.frustumCulled = false;
    at.add(f);
    // a second, offset tongue makes it read as a volume
    const f2 = new THREE.Mesh(geo, this.flameMaterial(uLit, seed + 4.1));
    f2.scale.set(0.75, 0.8, 1);
    f2.position.x = w * 0.12;
    f2.renderOrder = 3;
    f2.frustumCulled = false;
    at.add(f2);
  }

  private embers(g: THREE.Object3D, x: number, z: number, radius: number, height: number, n: number, uLit?: { value: number }) {
    const r = rng(n * 13 + radius * 7);
    const seeds = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) seeds[i] = r();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.time, uR: { value: radius }, uH: { value: height }, uPx: this.pixel, uLit: uLit ?? { value: 1 } },
      vertexShader: `
        attribute vec3 aSeed; uniform float uTime, uR, uH, uPx, uLit; varying float vA;
        void main(){
          float t = fract(uTime * (0.12 + aSeed.z * 0.25) + aSeed.x * 7.0);
          vec3 p = vec3((aSeed.x - 0.5) * uR + sin(t * 5.0 + aSeed.y * 9.0) * 0.25, t * uH, (aSeed.y - 0.5) * uR);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = (1.0 - t) * smoothstep(0.0, 0.1, t) * uLit;
          gl_PointSize = (2.0 + aSeed.z * 3.0) * uPx * (12.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.2, 0.5, d)) * vA; gl_FragColor = vec4(vec3(3.0, 1.3, 0.35) * a, a); }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.position.set(x, 0, z);
    pts.frustumCulled = false;
    g.add(pts);
  }

  private snowfall(g: THREE.Group) {
    const n = this.o.lowPower ? 120 : 260;
    const r = rng(77);
    const seeds = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) seeds[i] = r();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: this.time, uPx: this.pixel },
      vertexShader: `
        attribute vec3 aSeed; uniform float uTime, uPx; varying float vA;
        void main(){
          float t = fract(uTime * (0.05 + aSeed.z * 0.05) + aSeed.y);
          vec3 p = vec3((aSeed.x - 0.5) * 10.0 + sin(t * 9.0 + aSeed.z * 20.0) * 0.3, (1.0 - t) * 7.0 - 0.2, (aSeed.z - 0.5) * 9.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.9, 1.0, t));
          gl_PointSize = (2.0 + aSeed.x * 2.5) * uPx * (12.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 1.0, 1.0, (1.0 - smoothstep(0.25, 0.5, d)) * vA * 0.9); }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    g.add(pts);
  }

  /* ----- stations ----- */

  /** The entrance: masonry pillars, a cobalt arch with gold trim, and the Cohort logo on a medallion and two banners. */
  private gate(s: Station) {
    const g = new THREE.Group();
    g.position.set(s.x, TOP, s.z - 0.6);
    const cobalt = new THREE.MeshStandardMaterial({ color: 0x2c4bc9, roughness: 0.55, metalness: 0.05 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe2ad3b, roughness: 0.32, metalness: 0.65 });
    const stone = new THREE.MeshStandardMaterial({ color: 0xbab3a7, roughness: 0.92, flatShading: true });
    const r = rng(11);
    const logo = new THREE.TextureLoader().load("/brand/cohort-mark.png");
    logo.colorSpace = THREE.SRGBColorSpace;
    logo.anisotropy = 8;
    const logoMat = new THREE.MeshStandardMaterial({ map: logo, alphaTest: 0.35, roughness: 0.6, emissive: 0xffffff, emissiveMap: logo, emissiveIntensity: 0.55 });
    const mark = (size: number, at: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size * (603 / 640), size), logoMat);
      m.position.set(x, y, z);
      at.add(m);
      return m;
    };

    // pillars: a plinth, five slightly uneven stone courses, a gold cap
    for (const x of [-2, 2]) {
      const plinth = this.mesh(new RoundedBoxGeometry(1.2, 0.42, 1.2, 2, 0.06), stone, g);
      plinth.position.set(x, 0.21, 0);
      for (let i = 0; i < 5; i++) {
        const w = 0.84 - i * 0.02 + (r() - 0.5) * 0.05;
        const b = this.mesh(new RoundedBoxGeometry(w, 0.5, w, 2, 0.05), stone, g);
        b.position.set(x + (r() - 0.5) * 0.03, 0.68 + i * 0.52, (r() - 0.5) * 0.03);
        b.rotation.y = (r() - 0.5) * 0.09;
      }
      const cap = this.mesh(new RoundedBoxGeometry(0.98, 0.16, 0.98, 2, 0.04), gold, g);
      cap.position.set(x, 3.2, 0);

      // a cobalt banner on the front of each pillar, hung from a gold rod, with the logo
      const banner = new THREE.Shape();
      banner.moveTo(-0.33, 0);
      banner.lineTo(0.33, 0);
      banner.lineTo(0.33, -1.45);
      banner.lineTo(0, -1.22);
      banner.lineTo(-0.33, -1.45);
      banner.closePath();
      const cloth = this.mesh(new THREE.ExtrudeGeometry(banner, { depth: 0.03, bevelEnabled: false }), cobalt, g);
      cloth.position.set(x, 2.95, 0.44);
      const rod = this.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.84, 10), gold, g);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(x, 2.97, 0.47);
      mark(0.46, g, x, 2.42, 0.476);
    }

    // the arch: a flattened half ring of cobalt with a gold rim, springing from the pillar caps
    const ring = (R: number, ri: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(R, 0);
      sh.absarc(0, 0, R, 0, Math.PI, false);
      sh.lineTo(-ri, 0);
      sh.absarc(0, 0, ri, Math.PI, 0, true);
      sh.closePath();
      return sh;
    };
    const archGeo = new THREE.ExtrudeGeometry(ring(2.36, 1.72), { depth: 0.66, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 40 });
    archGeo.translate(0, 0, -0.33);
    const arch = this.mesh(archGeo, cobalt, g);
    arch.position.y = 3.28;
    arch.scale.y = 0.62;
    const rimGeo = new THREE.ExtrudeGeometry(ring(2.47, 2.36), { depth: 0.78, bevelEnabled: false, curveSegments: 40 });
    rimGeo.translate(0, 0, -0.39);
    const rim = this.mesh(rimGeo, gold, g);
    rim.position.y = 3.28;
    rim.scale.y = 0.62;

    // keystone medallion with the logo
    const top = 3.28 + 2.36 * 0.62;
    const disc = this.mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.24, 48), cobalt, g);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, top - 0.12, 0.36);
    const halo = this.mesh(new THREE.TorusGeometry(0.75, 0.07, 12, 48), gold, g);
    halo.position.set(0, top - 0.12, 0.48);
    mark(1.0, g, 0, top - 0.12, 0.49);

    g.rotation.y = 0.12;
    this.scene.add(g);
  }

  private screen(tex: THREE.Texture, w: number, h: number) {
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xe2e2e2 }));
  }

  private drawPhone(answered: boolean) {
    this.phone.redraw((c) => {
      const W = 300;
      rr(c, 0, 0, W, 600, 34, "#ffffff");
      rr(c, 22, 34, 190, 12, 6, "#E7EBF5");
      rr(c, 22, 34, answered ? 150 : 110, 12, 6, "#3B5BDB");
      c.fillStyle = "#E8590C";
      c.font = "800 22px 'Geist Mono Variable', monospace";
      c.fillText(answered ? "🔥13" : "🔥12", 222, 48);
      c.fillStyle = "#3B5BDB";
      c.font = "800 18px 'Geist Mono Variable', monospace";
      c.fillText("PYTHON", 22, 104);
      c.fillStyle = "#141A2A";
      c.font = "900 30px 'Bricolage Grotesque Variable', system-ui";
      c.fillText("What does", 22, 146);
      c.fillText("this print?", 22, 182);
      rr(c, 22, 206, 256, 56, 12, "#0C141C");
      c.fillStyle = "#E2E8EE";
      c.font = "600 20px 'Geist Mono Variable', monospace";
      c.fillText('print("Hi" * 3)', 38, 241);
      ["Hi 3", "HiHiHi", "Error"].forEach((o, i) => {
        const y = 284 + i * 72;
        const right = answered && i === 1;
        rr(c, 22, y, 256, 58, 14, right ? "#16A34A" : answered ? "#F4F5F8" : "#EEF0F5");
        c.fillStyle = right ? "#ffffff" : answered ? "#A5ACBD" : "#141A2A";
        c.font = "700 22px 'Geist Mono Variable', monospace";
        c.fillText(`${String.fromCharCode(65 + i)}  ${o}`, 42, y + 37);
      });
      if (answered) {
        rr(c, 0, 512, W, 88, 0, "#16A34A");
        c.fillStyle = "#ffffff";
        c.font = "900 26px 'Bricolage Grotesque Variable', system-ui";
        c.fillText("✓ Nice one! +10 XP", 22, 566);
      }
    });
  }

  private phoneStation(s: Station) {
    const g = new THREE.Group();
    g.position.set(s.x + 2.1, TOP, s.z - 0.6);
    this.model(mossRock(0, 0.05, 0.75, rng(3)), g);
    const body = this.mesh(new RoundedBoxGeometry(2.1, 4, 0.3, 4, 0.28), new THREE.MeshStandardMaterial({ color: 0x15171d, metalness: 0.7, roughness: 0.28 }), g);
    body.position.y = 2.3;
    this.phone = canvasTexture(300, 600, () => {});
    const sc = this.screen(this.phone.tex, 1.85, 3.7);
    sc.position.set(0, 2.3, 0.155);
    g.add(sc);
    g.rotation.set(0, -0.25, 0.06);
    this.scene.add(g);
    this.drawPhone(false);
    document.fonts?.ready.then(() => this.drawPhone(this.station >= 1));
  }

  private TERM = [
    { c: 'grep "Failed" auth.log | wc -l' },
    { o: "37" },
    { c: "grep \"Failed\" auth.log | awk '{print $11}'" },
    { c: "  | sort | uniq -c | sort -rn | head -1" },
    { o: "     31 203.0.113.42" },
    { o: "✓ found who keeps knocking  +15 XP", pass: true },
  ];

  private drawTerm() {
    this.term.redraw((c) => {
      rr(c, 0, 0, 640, 420, 22, "#0C141C");
      ["#E03131", "#FFC233", "#4ADE80"].forEach((cl, i) => {
        c.fillStyle = cl;
        c.beginPath();
        c.arc(30 + i * 24, 30, 8, 0, Math.PI * 2);
        c.fill();
      });
      c.font = "600 22px 'Geist Mono Variable', monospace";
      let left = this.typed;
      let y = 84;
      for (const l of this.TERM) {
        if (left <= 0) break;
        const text = l.c !== undefined ? l.c : l.o!;
        const shown = l.c !== undefined ? text.slice(0, left) : left >= 1 ? text : "";
        left -= l.c !== undefined ? text.length : 6;
        if (l.c !== undefined && !l.c.startsWith("  ")) {
          c.fillStyle = "#FFC233";
          c.fillText("$", 24, y);
        }
        c.fillStyle = l.pass ? "#4ADE80" : l.c !== undefined ? "#E2E8EE" : "#8FA0B0";
        c.fillText(shown, 48, y);
        y += 44;
      }
      if (this.typed >= 140 || this.typed === 0) {
        c.fillStyle = "#FFC233";
        c.fillText("$", 24, y);
        c.fillStyle = "#E2E8EE";
        c.fillRect(48, y - 18, 12, 24);
      }
    });
  }

  private terminalStation(s: Station) {
    const g = new THREE.Group();
    g.position.set(s.x + 2.3, TOP, s.z - 1.2);
    const metal = new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.75, roughness: 0.3 });
    const mon = this.mesh(new RoundedBoxGeometry(3.9, 2.7, 0.22, 4, 0.12), metal, g);
    mon.position.y = 2.45;
    const neck = this.mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.95, 16), metal, g);
    neck.position.y = 0.6;
    const foot = this.mesh(new RoundedBoxGeometry(1.5, 0.12, 0.8, 2, 0.05), metal, g);
    foot.position.y = 0.06;
    this.term = canvasTexture(640, 420, () => {});
    const sc = this.screen(this.term.tex, 3.66, 2.4);
    sc.position.set(0, 2.45, 0.115);
    g.add(sc);
    const glow = new THREE.PointLight(0x7fd8ff, 4, 5, 2);
    glow.position.set(0, 2, 1.2);
    g.add(glow);
    const kb = this.mesh(new RoundedBoxGeometry(2.2, 0.1, 0.75, 2, 0.04), metal, g);
    kb.position.set(0, 0.05, 1.05);
    g.rotation.y = -0.1;
    this.scene.add(g);
    this.drawTerm();
    document.fonts?.ready.then(() => this.drawTerm());
  }

  private brazier(at: THREE.Object3D) {
    const stone = this.std("basalt", () => new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.9, flatShading: true }));
    const iron = this.std("iron2", () => new THREE.MeshStandardMaterial({ color: 0x24201e, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }));
    const base = this.mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 7), stone, at);
    base.position.y = 0.55;
    const bowl = this.mesh(new THREE.CylinderGeometry(0.3, 0.16, 0.24, 12, 1, true), iron, at);
    bowl.position.y = 1.2;
    const coal = this.mesh(new THREE.CircleGeometry(0.27, 12), this.std("coal", () => new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff4a10, emissiveIntensity: 0 })), at, false);
    coal.rotation.x = -Math.PI / 2;
    coal.position.y = 1.29;
  }

  private streakStation(s: Station) {
    const t0 = this.stationT[2]!;
    const t1 = this.stationT[3]!;
    for (let i = 0; i < 7; i++) {
      const t = t0 + ((t1 - t0) * (i + 0.6)) / 7.2;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t);
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(i % 2 ? 0.95 : -0.95);
      const g = new THREE.Group();
      g.position.set(p.x + side.x, TOP - 0.05, p.z + side.z);
      // between islands the braziers stand on their own little rock
      if (this.onIsland(g.position.x, g.position.z, 0.2) < 0) this.model([part(new THREE.IcosahedronGeometry(0.45, 1), col(0x2d2522), { m: M(0, -0.12, 0, 1, 0.45, 1), jitter: 0.1 })], g);
      this.brazier(g);
      const flame = new THREE.Group();
      flame.position.y = 1.25;
      const uLit = { value: 0 };
      this.flame(flame, uLit, 0.7, 1.25, i * 1.7);
      g.add(flame);
      this.scene.add(g);
      this.torches.push({ t, group: flame, uLit, lit: 0 });
    }
    for (let k = 0; k < (this.o.lowPower ? 1 : 2); k++) {
      const l = new THREE.PointLight(0xff7a24, 0, 6, 2);
      this.scene.add(l);
      this.torchLights.push(l);
    }
    const g = new THREE.Group();
    g.position.set(s.x + 2, TOP, s.z - 0.4);
    const logs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) logs.push(part(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 7), col(0x3b2618), { m: M(0, 0.32, 0, 1, 1, 1, (k * Math.PI * 2) / 5, 0.95), jitter: 0.05 }));
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      logs.push(part(new THREE.IcosahedronGeometry(0.17, 0), col(0x2a2422), { m: M(Math.cos(a) * 0.85, 0.06, Math.sin(a) * 0.85, 1.2, 0.7, 1), jitter: 0.05 }));
    }
    this.model(logs, g);
    const uLit = { value: 0 };
    const fl = new THREE.Group();
    fl.position.y = 0.2;
    this.flame(fl, uLit, 1.5, 2.6, 9.3);
    g.add(fl);
    this.embers(g, 0, 0, 0.8, 3.2, 40, uLit);
    const light = new THREE.PointLight(0xff7a24, 0, 9, 2);
    light.position.set(0, 1.3, 0.3);
    g.add(light);
    this.scene.add(g);
    this.bonfire = { group: fl, uLit, light, lit: 0 };
  }

  private updateFire(dt: number) {
    const tv = this.time.value;
    const flick = this.o.reduced ? 1 : 0.85 + Math.sin(tv * 13) * 0.08 + Math.sin(tv * 7.3) * 0.07;
    const lit: Torch[] = [];
    for (const tc of this.torches) {
      const want = this.t >= tc.t ? 1 : 0;
      tc.lit = this.o.reduced ? want : tc.lit + (want - tc.lit) * Math.min(1, dt * 9);
      if (Math.abs(want - tc.lit) < 0.002) tc.lit = want;
      tc.uLit.value = tc.lit;
      tc.group.scale.setScalar(Math.max(0.001, tc.lit * (1 + Math.sin(tc.lit * Math.PI) * 0.5)));
      if (tc.lit > 0.05) lit.push(tc);
    }
    this.torchLights.forEach((l, k) => {
      const tc = lit[lit.length - 1 - k * 3];
      if (!tc) {
        l.intensity = 0;
        return;
      }
      tc.group.getWorldPosition(l.position);
      l.position.y += 0.5;
      l.intensity = 9 * tc.lit * flick;
    });
    const want = this.t >= this.stationT[3]! - 0.004 ? 1 : 0;
    const b = this.bonfire;
    b.lit = this.o.reduced ? want : b.lit + (want - b.lit) * Math.min(1, dt * 6);
    b.uLit.value = b.lit;
    b.group.scale.setScalar(Math.max(0.001, b.lit * (1 + Math.sin(b.lit * Math.PI) * 0.3)));
    b.light.intensity = 22 * b.lit * flick;
    if (this.campLight) this.campLight.intensity = 16 * flick * (0.35 + 0.65 * this.night);
    const coal = this.mats.get("coal") as THREE.MeshStandardMaterial | undefined;
    if (coal) coal.emissiveIntensity = lit.length ? 2.5 : 0;
  }

  private leagueStation(s: Station) {
    const g = new THREE.Group();
    g.position.set(s.x + 2.1, TOP, s.z - 0.9);
    const steps: [number, number, number, number, string][] = [
      [-1.25, 1.0, 0xc8ced8, 0.25, "2"],
      [0, 1.55, 0xffc233, 0.22, "1"],
      [1.25, 0.7, 0xc87533, 0.3, "3"],
    ];
    for (const [x, h, c, rough, n] of steps) {
      const b = this.mesh(new RoundedBoxGeometry(1.2, h, 1.2, 3, 0.08), new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: rough }), g);
      b.position.set(x, h / 2, 0);
      const num = canvasTexture(128, 128, (cc) => {
        cc.fillStyle = "#141A2A";
        cc.font = "900 96px 'Bricolage Grotesque Variable', system-ui";
        cc.textAlign = "center";
        cc.textBaseline = "middle";
        cc.fillText(n, 64, 70);
      });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ map: num.tex, transparent: true, roughness: 0.5 }));
      pl.position.set(x, h / 2, 0.605);
      g.add(pl);
    }
    const goldM = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.22, side: THREE.DoubleSide });
    const tr = new THREE.Group();
    const cup = this.mesh(new THREE.LatheGeometry([0, 0.12, 0.2, 0.34, 0.42, 0.44].map((r, i) => new THREE.Vector2(r, i * 0.12)), 32), goldM, tr);
    cup.position.y = 0.32;
    const stem = this.mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 16), goldM, tr);
    stem.position.y = 0.17;
    const base = this.mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x1b1e26, metalness: 0.5, roughness: 0.4 }), tr);
    base.position.y = 0.03;
    const handle = new THREE.TorusGeometry(0.15, 0.035, 10, 24);
    const h1 = this.mesh(handle, goldM, tr);
    h1.position.set(-0.46, 0.66, 0);
    const h2 = this.mesh(handle, goldM, tr);
    h2.position.set(0.46, 0.66, 0);
    this.trophyY = 1.55;
    tr.position.set(0, this.trophyY, 0);
    g.add(tr);
    this.trophy = tr;
    g.rotation.y = -0.15;
    this.scene.add(g);
  }

  /* ----- night falls on the way to the camp ----- */

  private night = 0;
  private updateNight() {
    const t5 = this.stationT[5]!, t6 = this.stationT[6]!;
    const x = clamp01((this.t - t5) / (t6 - t5));
    const n = x * x * (3 - 2 * x);
    if (Math.abs(n - this.night) < 1e-4 && this.night !== 0) return;
    this.night = n;
    this.skyMat.uniforms.uNight!.value = n;
    this.stars.uniforms.uNight!.value = n;
    this.sun.intensity = THREE.MathUtils.lerp(2.4, 0.45, n);
    this.sun.color.copy(SUN).lerp(MOON, n);
    this.hemi.intensity = THREE.MathUtils.lerp(1.25, 0.4, n);
    this.hemi.color.set(0xdfe9ff).lerp(MOON, n);
    (this.scene.fog as THREE.Fog).color.copy(HORIZON).lerp(NIGHT, n);
  }

  private campStation(s: Station) {
    const g = new THREE.Group();
    g.position.set(s.x, TOP, s.z);
    this.scene.add(g);
    const wood = this.std("wood", () => new THREE.MeshStandardMaterial({ color: 0x8a6240, roughness: 0.85 }));

    // the tent, its doorway lit from inside
    const tx = 2.5, tz = -1.7;
    const tri = new THREE.Shape();
    tri.moveTo(-1.15, 0);
    tri.lineTo(1.15, 0);
    tri.lineTo(0, 1.65);
    tri.closePath();
    const tentGeo = new THREE.ExtrudeGeometry(tri, { depth: 2.3, bevelEnabled: false });
    tentGeo.translate(0, 0, -1.15);
    const tent = new THREE.Group();
    tent.position.set(tx, 0, tz);
    tent.rotation.y = -0.35;
    g.add(tent);
    this.mesh(tentGeo, new THREE.MeshStandardMaterial({ color: 0x2f4fc4, roughness: 0.75, flatShading: true }), tent);
    const door = new THREE.Shape();
    door.moveTo(-0.5, 0);
    door.lineTo(0.5, 0);
    door.lineTo(0, 1.05);
    door.closePath();
    const doorway = new THREE.Mesh(new THREE.ShapeGeometry(door), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffa94d, emissiveIntensity: 2.6 }));
    doorway.position.set(0, 0.01, 1.16);
    tent.add(doorway);
    const tentLight = new THREE.PointLight(0xffb066, 3, 4, 2);
    tentLight.position.set(0, 0.6, 1.7);
    tent.add(tentLight);
    // ridge pole ends
    for (const z of [-1.25, 1.25]) {
      const pole = this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 6), wood, tent);
      pole.position.set(0, 0.9, z);
    }

    // the campfire: a ring of stones, crossed logs, a real flame
    const fx = 1.15, fz = 0.25;
    const fire: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) fire.push(part(new THREE.CylinderGeometry(0.08, 0.1, 1.0, 7), col(0x3b2618), { m: M(fx, 0.2, fz, 1, 1, 1, (k * Math.PI) / 2 + 0.4, 1.0), jitter: 0.04 }));
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      fire.push(part(new THREE.IcosahedronGeometry(0.13, 0), col(0x8d867c), { m: M(fx + Math.cos(a) * 0.55, 0.05, fz + Math.sin(a) * 0.55, 1.2, 0.7, 1), jitter: 0.05 }));
    }
    // a log to sit on
    fire.push(part(new THREE.CylinderGeometry(0.17, 0.18, 1.3, 9), col(0x6b4a2f), { m: M(2.35, 0.17, 0.75, 1, 1, 1, 0.5, 0, Math.PI / 2), jitter: 0.05 }));
    this.model(fire, g);
    const fl = new THREE.Group();
    fl.position.set(fx, 0.12, fz);
    this.flame(fl, { value: 1 }, 0.9, 1.5, 21.7);
    g.add(fl);
    this.embers(g, fx, fz, 0.5, 2.6, 30);
    this.campLight = new THREE.PointLight(0xff8a3a, 6, 9, 2);
    this.campLight.position.set(fx, 1, fz + 0.3);
    g.add(this.campLight);

    // the signpost: one board per track
    const signs = this.o.signs ?? [];
    const sx = 3.75, sz = 0.35;
    const post = this.mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.2 + signs.length * 0.42, 8), wood, g);
    post.position.set(sx, (1.2 + signs.length * 0.42) / 2, sz);
    signs.forEach((sg, k) => {
      const draw = (c: CanvasRenderingContext2D) => {
        c.clearRect(0, 0, 512, 112);
        c.fillStyle = sg.open ? "#3354D1" : "#B48A5E";
        c.beginPath();
        if (k % 2) {
          c.moveTo(40, 6); c.lineTo(506, 6); c.lineTo(506, 106); c.lineTo(40, 106); c.lineTo(6, 56);
        } else {
          c.moveTo(6, 6); c.lineTo(472, 6); c.lineTo(506, 56); c.lineTo(472, 106); c.lineTo(6, 106);
        }
        c.closePath();
        c.fill();
        c.fillStyle = sg.open ? "#FFFFFF" : "#2B1D12";
        c.font = "900 40px 'Bricolage Grotesque Variable', system-ui, sans-serif";
        c.textBaseline = "middle";
        c.textAlign = "center";
        const label = sg.label.toUpperCase();
        const fit = Math.min(40, (400 / c.measureText(label).width) * 40);
        c.font = `900 ${fit}px 'Bricolage Grotesque Variable', system-ui, sans-serif`;
        c.fillText(label, 256, sg.note ? 44 : 58);
        if (sg.note) {
          c.font = "800 22px 'Geist Mono Variable', monospace";
          c.globalAlpha = 0.75;
          c.fillText(sg.note.toUpperCase(), 256, 84);
          c.globalAlpha = 1;
        }
      };
      const tex = canvasTexture(512, 112, draw);
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.38),
        new THREE.MeshStandardMaterial({ map: tex.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex.tex, emissiveIntensity: sg.open ? 0.55 : 0.18 }),
      );
      board.castShadow = !this.o.lowPower;
      board.position.set(sx + (k % 2 ? -0.62 : 0.62), 1.05 + (signs.length - 1 - k) * 0.42, sz + 0.1);
      board.rotation.y = (k % 2 ? 0.18 : -0.18) - 0.15;
      g.add(board);
      document.fonts?.ready.then(() => tex.redraw(draw));
    });

    this.placed[6]!.push({ x: tx, z: tz, r: 1.6 }, { x: fx, z: fz, r: 0.8 }, { x: sx, z: sz, r: 1.1 });
  }

  private drawCert(stamped: boolean) {
    this.cert.redraw((c) => {
      rr(c, 0, 0, 640, 440, 26, "#ffffff");
      c.fillStyle = "#3B5BDB";
      c.fillRect(0, 0, 640, 16);
      c.fillStyle = "#141A2A";
      c.font = "900 40px 'Bricolage Grotesque Variable', system-ui";
      c.fillText("cohort", 40, 82);
      c.fillStyle = "#3B5BDB";
      c.fillRect(162, 52, 14, 36);
      c.fillStyle = "#6B7280";
      c.font = "600 18px 'Geist Mono Variable', monospace";
      c.fillText("AWARDED TO", 40, 150);
      c.fillStyle = "#3A4152";
      c.font = "900 44px 'Bricolage Grotesque Variable', system-ui";
      c.fillText("Your name here", 40, 202);
      c.fillStyle = "#141A2A";
      c.font = "700 24px 'Geist Variable', system-ui";
      c.fillText("Cybersecurity · Fundamentals", 40, 246);
      c.fillStyle = "#6B7280";
      c.font = "600 18px 'Geist Mono Variable', monospace";
      c.fillText("CHT-SEC-2027-04821", 40, 380);
      c.fillText("SY0-701 aligned", 40, 404);
      const bits = "1111111010110111111110000010011010000011011101011101011101101110100100101110110111010110101011101100000101101010000011111111010101011111110000000011100000000";
      for (let i = 0; i < 169; i++) {
        if (bits[i % bits.length] === "1") {
          c.fillStyle = "#141A2A";
          c.fillRect(480 + (i % 13) * 9, 300 + Math.floor(i / 13) * 9, 9, 9);
        }
      }
      if (stamped) {
        c.save();
        c.translate(330, 322);
        c.rotate(-0.22);
        c.strokeStyle = "#16A34A";
        c.lineWidth = 7;
        c.beginPath();
        c.roundRect(-130, -38, 260, 76, 14);
        c.stroke();
        c.fillStyle = "#16A34A";
        c.font = "900 40px 'Bricolage Grotesque Variable', system-ui";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("✓ VERIFIED", 0, 4);
        c.restore();
      }
    });
  }

  private certStation(s: Station) {
    const g = new THREE.Group();
    g.position.set(s.x + 2.2, TOP, s.z - 1.2);
    g.scale.setScalar(0.85);
    const brick = canvasTexture(256, 256, (c) => {
      c.fillStyle = "#8f877b";
      c.fillRect(0, 0, 256, 256);
      const r = rng(4);
      for (let y = 0; y < 256; y += 32)
        for (let x = (y / 32) % 2 ? -32 : 0; x < 256; x += 64) {
          const v = 165 + Math.floor(r() * 40);
          c.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
          c.fillRect(x + 2, y + 2, 60, 28);
        }
    });
    brick.tex.wrapS = brick.tex.wrapT = THREE.RepeatWrapping;
    brick.tex.repeat.set(3, 3);
    const stone = new THREE.MeshStandardMaterial({ map: brick.tex, roughness: 0.9 });
    const slate = new THREE.MeshStandardMaterial({ color: 0x2f4fc4, roughness: 0.55, metalness: 0.1, flatShading: true });
    const iron = this.std("iron", () => new THREE.MeshStandardMaterial({ color: 0x24201e, metalness: 0.8, roughness: 0.45 }));
    for (const x of [-2.4, 2.4]) {
      const tw = this.mesh(new THREE.CylinderGeometry(0.66, 0.74, 3.6, 20), stone, g);
      tw.position.set(x, 1.8, 0);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const m = this.mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), stone, g);
        m.position.set(x + Math.cos(a) * 0.62, 3.7, Math.sin(a) * 0.62);
        m.rotation.y = -a;
      }
      const rf = this.mesh(new THREE.ConeGeometry(0.85, 1.4, 12), slate, g);
      rf.position.set(x, 4.5, 0);
      const pole = this.mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), iron, g);
      pole.position.set(x, 5.5, 0);
      const flag = this.mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshStandardMaterial({ color: 0xffc233, side: THREE.DoubleSide, roughness: 0.7 }), g);
      flag.position.set(x + 0.26, 5.7, 0);
    }
    const wall = this.mesh(new RoundedBoxGeometry(4.2, 0.5, 0.5, 2, 0.06), stone, g);
    wall.position.set(0, 3.55, 0);
    this.cert = canvasTexture(640, 440, () => {});
    const banner = new THREE.Group();
    banner.position.set(0, 3.3, 0.1);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.27), new THREE.MeshBasicMaterial({ map: this.cert.tex, transparent: true, toneMapped: false, color: 0xe6e6e6 }));
    card.position.y = -1.25;
    banner.add(card);
    g.add(banner);
    this.certBanner = banner;
    g.rotation.y = -0.1;
    this.scene.add(g);
    this.drawCert(false);
    document.fonts?.ready.then(() => this.drawCert(this.station >= 5));
  }
}

/* ---------------- terrain data ---------------- */

const PALETTE: Record<Terrain, { top: [number, number]; speck: string[]; soil: number; rock: [number, number]; depth: number }> = {
  meadow: { top: [0x4f9233, 0x6fae42], speck: ["#2f6a22", "#9fd36a", "#6a8f3a"], soil: 0x6b4a2f, rock: [0x8a7f72, 0x6e655a], depth: 3.6 },
  forest: { top: [0x2c5428, 0x416d36], speck: ["#1b3a1c", "#5d4a2e", "#6f8f4a"], soil: 0x4a3424, rock: [0x5e5c55, 0x46443f], depth: 4.2 },
  tech: { top: [0x8e98aa, 0xa4adbd], speck: ["#000"], soil: 0x2a3142, rock: [0x3a4050, 0x262a35], depth: 3.4 },
  volcano: { top: [0x2c2624, 0x3d3330], speck: ["#000"], soil: 0x3b1f14, rock: [0x2a2220, 0x1a1514], depth: 4.6 },
  snow: { top: [0xe9eff8, 0xd6e1f0], speck: ["#fff"], soil: 0xe8f0fa, rock: [0x7f8ea3, 0x5f6c80], depth: 4 },
  highland: { top: [0xa59a52, 0x8d9a4c], speck: ["#6f6a34", "#c8b46a", "#7a5a3a"], soil: 0x7a5a3a, rock: [0xa59585, 0x857565], depth: 3.8 },
};

const STONE: Record<Terrain, { geo: () => THREE.BufferGeometry; mat: () => THREE.Material }> = {
  meadow: { geo: () => new THREE.CylinderGeometry(0.34, 0.36, 0.08, 7), mat: () => new THREE.MeshStandardMaterial({ color: 0xb7b1a6, roughness: 0.9, flatShading: true }) },
  forest: { geo: () => new THREE.CylinderGeometry(0.33, 0.35, 0.1, 16), mat: () => new THREE.MeshStandardMaterial({ color: 0xa27a52, roughness: 0.85 }) },
  tech: { geo: () => new THREE.CylinderGeometry(0.36, 0.36, 0.06, 6), mat: () => new THREE.MeshStandardMaterial({ color: 0xdbe2ec, metalness: 0.9, roughness: 0.25, emissive: 0x38e1ff, emissiveIntensity: 0.35 }) },
  volcano: { geo: () => new THREE.CylinderGeometry(0.34, 0.37, 0.09, 6), mat: () => new THREE.MeshStandardMaterial({ color: 0x4a403b, roughness: 0.85, flatShading: true }) },
  snow: { geo: () => new THREE.CylinderGeometry(0.34, 0.36, 0.06, 12), mat: () => new THREE.MeshStandardMaterial({ color: 0xcfe2f5, roughness: 0.25, metalness: 0.05 }) },
  highland: { geo: () => new THREE.CylinderGeometry(0.35, 0.37, 0.08, 8), mat: () => new THREE.MeshStandardMaterial({ color: 0xc9b38a, roughness: 0.9, flatShading: true }) },
};

/* ---------------- props, as merged noisy primitives ---------------- */

function pine(x: number, z: number, h: number, greens: number[], trunk: number, r: () => number, snowy: boolean) {
  const out: THREE.BufferGeometry[] = [];
  out.push(part(new THREE.CylinderGeometry(0.06 * h, 0.1 * h, h * 0.4, 7), col(trunk), { m: M(x, h * 0.2, z), jitter: 0.03 }));
  const layers = 5;
  for (let k = 0; k < layers; k++) {
    const f = k / (layers - 1);
    const rad = (0.62 - f * 0.4) * h * 0.55;
    const ch = h * 0.42;
    const y = h * 0.28 + f * h * 0.58 + ch / 2;
    const green = col(greens[k % greens.length]!);
    const snow = col(0xf4f8ff);
    out.push(
      part(new THREE.ConeGeometry(rad, ch, 9, 2), snowy ? (yy) => (yy > y + ch * 0.05 ? snow : green) : green, {
        m: M(x, y, z, 1, 1, 1, r() * 3),
        jitter: 0.06 * h,
        seed: k + x,
      }),
    );
  }
  return out;
}

function roundTree(x: number, z: number, s: number, leaves: number[], r: () => number) {
  const out: THREE.BufferGeometry[] = [];
  out.push(part(new THREE.CylinderGeometry(0.08 * s, 0.14 * s, 1.3 * s, 7), col(0x5a3f2a), { m: M(x, 0.65 * s, z, 1, 1, 1, 0, (r() - 0.5) * 0.1), jitter: 0.04 }));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + r();
    const d = k === 0 ? 0 : 0.35 * s;
    out.push(
      part(new THREE.IcosahedronGeometry((k === 0 ? 0.62 : 0.45) * s, 1), col(leaves[k % leaves.length]!), {
        m: M(x + Math.cos(a) * d, (1.55 + (k === 0 ? 0.25 : r() * 0.3)) * s, z + Math.sin(a) * d * 0.8),
        jitter: 0.22 * s,
        seed: k * 3 + x,
      }),
    );
  }
  return out;
}

function bush(x: number, z: number, s: number, c: number, r: () => number) {
  return [0, 1, 2].map((k) => part(new THREE.IcosahedronGeometry(s * (1 - k * 0.2), 1), col(c), { m: M(x + (k - 1) * s * 0.7, s * 0.5, z + (r() - 0.5) * s), jitter: s * 0.3, seed: k + z }));
}

function rock(x: number, z: number, s: number, c: number, r: () => number) {
  return part(new THREE.IcosahedronGeometry(s, 1), col(c), { m: M(x, s * 0.25, z, 1.2, 0.7, 1, r() * 3), jitter: s * 0.35, seed: x * 3 });
}

function mossRock(x: number, z: number, s: number, r: () => number) {
  const moss = col(0x4f7a35), stone = col(0x6f6b63);
  return [part(new THREE.IcosahedronGeometry(s, 2), (y) => (y > s * 0.35 ? moss : stone), { m: M(x, s * 0.3, z, 1.25, 0.8, 1, r() * 3), jitter: s * 0.35, seed: z * 3 })];
}

function mushroom(x: number, z: number, s: number, r: () => number) {
  return [
    part(new THREE.CylinderGeometry(s * 0.25, s * 0.32, s * 1.1, 7), col(0xefe6d6), { m: M(x, s * 0.55, z) }),
    part(new THREE.SphereGeometry(s * 0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), col(0xc92a2a), { m: M(x, s * 1.05, z, 1, 0.8, 1, r() * 3) }),
  ];
}

function spike(x: number, z: number, h: number, r: () => number) {
  return part(new THREE.ConeGeometry(0.22 + h * 0.12, h, 5), col(0x1d1817), { m: M(x, h / 2 - 0.05, z, 1, 1, 1, r() * 3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3), jitter: 0.1, seed: x });
}
