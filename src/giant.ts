// The giant is one signed distance function. The mesh is built from it and the thieves
// collide with it, so what you see is exactly what you can climb.
// He lies on his back along z: feet at +z, head propped up on a pillow at -z.
import * as THREE from "three";
import type { LootType } from "../shared/config.ts";

type V3 = [number, number, number];
interface Prim {
  a: V3;
  b?: V3;
  r: V3 | number;
  r2?: number;
  /** How softly it melts into the rest. */
  k: number;
  /** Below its own axis the shape goes straight down, so it never overhangs. */
  skirt?: boolean;
  carve?: boolean;
}

const E = (a: V3, r: V3 | number, k = 1, o: Partial<Prim> = {}): Prim => ({ a, r, k, ...o });
const C = (a: V3, b: V3, r: number, r2: number, k = 1, o: Partial<Prim> = {}): Prim => ({ a, b, r, r2, k, ...o });
const S = { skirt: true };

const BODY: Prim[] = [
  E([0, 4, 7], [7.6, 5.2, 6], 2, S),
  E([0, 4, -2], [9.2, 8.4, 9.5], 2.5, S),
  E([0, 3.6, -12.5], [9.6, 7.2, 8], 2.5, S),
  C([0, 6, -15], [0, 11, -24], 5, 5, 2),
  // right arm on the ground: the way up
  E([9.6, 4, -15.5], 4, 2, S),
  C([10.6, 3.6, -14], [15, 2.3, -4], 3, 2.3, 1.2, S),
  C([15, 2.3, -4], [14, 1.7, 5], 2.3, 1.6, 0.8, S),
  E([13.8, 1.4, 8], [2.4, 1.3, 2.6], 0.9, S),
  C([12.2, 1.1, 9.4], [11.6, 0.8, 12.6], 0.75, 0.65, 0.4, S),
  C([13.4, 1.2, 10], [13.2, 0.8, 13.6], 0.78, 0.65, 0.4, S),
  C([14.7, 1.2, 9.9], [15, 0.8, 13.3], 0.75, 0.65, 0.4, S),
  C([15.8, 1.1, 9], [16.7, 0.8, 11.8], 0.7, 0.6, 0.4, S),
  C([12, 1.4, 6.6], [9.9, 0.9, 8.8], 0.8, 0.7, 0.5, S),
  // left arm, hand resting on the belly
  E([-9.6, 4, -15.5], 4, 2, S),
  C([-10.6, 3.6, -14], [-14.6, 3.6, -4.5], 3, 2.4, 1.2, S),
  C([-14.6, 3.6, -4.5], [-6.6, 11.6, -2.2], 2.3, 1.6, 0.8),
  E([-4.8, 12.7, -1.8], [2.4, 1.3, 2.4], 0.8),
  C([-3.2, 12.9, -3.4], [0.2, 13, -4.4], 0.72, 0.62, 0.25),
  C([-2.8, 13.1, -2.1], [1, 13.1, -2.5], 0.76, 0.66, 0.25),
  C([-2.9, 13, -0.7], [0.6, 13, -0.5], 0.72, 0.62, 0.25),
  C([-3.5, 12.8, 0.5], [-0.5, 12.8, 1.4], 0.64, 0.56, 0.25),
  // right leg, stretched out
  C([4.4, 3.8, 9], [6, 3.6, 19], 4.2, 3.2, 1.5, S),
  C([6, 3.6, 19], [6.8, 2.4, 30], 3.1, 2.1, 1, S),
  E([7, 3.6, 32], [2, 3.9, 1.7], 1),
  E([5.5, 7.6, 32], [1, 1.1, 1.1], 0.25), E([6.9, 7.8, 32.1], 0.75, 0.25),
  E([7.9, 7.4, 32.1], 0.66, 0.25), E([8.7, 6.8, 32.1], 0.56, 0.25),
  // left leg, knee up
  C([-4.4, 4.2, 9], [-6, 9.6, 18], 4.2, 3, 1.5),
  C([-6, 9.6, 18], [-6.2, 2.6, 25.5], 2.9, 2, 1),
  E([-6.4, 1.2, 28], [2, 1.7, 4], 0.9, S),
  E([-5.2, 1.3, 32], [0.95, 0.95, 1], 0.25), E([-6.5, 1.2, 32.2], 0.75, 0.25),
  E([-7.6, 1.1, 31.8], 0.66, 0.25), E([-8.4, 1, 31.1], 0.55, 0.25),
];

// Head space: x right, y towards the top of the skull, z out of the face.
export const HEAD = new THREE.Vector3(0, 15, -26.5);
export const HEAD_UP = new THREE.Vector3(0, 0.86, -0.51).normalize();
export const HEAD_FWD = new THREE.Vector3(0, 0.51, 0.86).normalize();
export const EYES = [{ x: 2.8, y: 1.7, z: 4.9 }, { x: -2.8, y: 1.7, z: 4.9 }];
export const EYE_R = 2;

const FACE: Prim[] = [
  E([0, 0.4, 0], [6.8, 7.2, 6.8], 1),
  E([0, -3.2, 1.4], [6.4, 4.4, 5.8], 1.5),
  E([2.9, 3.9, 5.6], [2.6, 0.8, 1.3], 0.7), E([-2.9, 3.9, 5.6], [2.6, 0.8, 1.3], 0.7), // brows
  E([0, 0.6, 6.7], [1.3, 2.4, 1.6], 0.8),            // nose bridge
  E([0, -1, 7.9], [2.3, 1.8, 2], 0.6),               // nose
  E([1.7, -1.4, 7.1], [1.1, 1, 1.2], 0.4), E([-1.7, -1.4, 7.1], [1.1, 1, 1.2], 0.4),
  E([4.2, -1.8, 4.8], [2, 1.8, 1.7], 0.8), E([-4.2, -1.8, 4.8], [2, 1.8, 1.7], 0.8), // cheeks
  E([7.1, 0, 0], [1, 2.4, 1.7], 0.5), E([-7.1, 0, 0], [1, 2.4, 1.7], 0.5),           // ears
  E([0, -4, 7.4], [2.7, 1, 1.7], 0.4, { carve: true }),   // open mouth
  E([0, -5.5, 6.5], [2.7, 0.7, 1.1], 0.4),           // lower lip
  E([0, -7, 5.6], [5, 2.6, 3], 0.7),             // beard
  E([3.3, -6.6, 4.4], [2.8, 2.6, 2.6], 0.5), E([-3.3, -6.6, 4.4], [2.8, 2.6, 2.6], 0.5),
  E([1.9, -9, 6.2], [2, 2.2, 2], 0.4), E([-1.9, -9, 6.2], [2, 2.2, 2], 0.4), E([0, -10.4, 6.6], [1.7, 2, 1.7], 0.4),
];
const EYEBALLS: Prim[] = EYES.map((e) => E([e.x, e.y, e.z], EYE_R * 1.06, 0.3));

function prim(p: Prim, x: number, y: number, z: number): number {
  const [ax, ay, az] = p.a;
  if (p.b) {
    const bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az;
    let t = ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - ax - bx * t, dz = z - az - bz * t;
    let dy = y - ay - by * t;
    if (p.skirt && dy < 0) dy = 0;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - ((p.r as number) + (p.r2! - (p.r as number)) * t);
  }
  const dx = x - ax, dz = z - az;
  let dy = y - ay;
  if (p.skirt && dy < 0) dy = 0;
  if (typeof p.r === "number") return Math.sqrt(dx * dx + dy * dy + dz * dz) - p.r;
  const [rx, ry, rz] = p.r;
  const k0 = Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2);
  const k1 = Math.sqrt((dx / (rx * rx)) ** 2 + (dy / (ry * ry)) ** 2 + (dz / (rz * rz)) ** 2);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function blend(list: Prim[], x: number, y: number, z: number, d: number) {
  for (const p of list) {
    const q = prim(p, x, y, z);
    d = p.carve ? -smin(-d, q, p.k) : smin(d, q, p.k);
  }
  return d;
}

/** Distance to the giant at rest. */
function restSdf(x: number, y: number, z: number, eyeballs: boolean): number {
  let d = blend(BODY, x, y, z, 1e3);
  const hy = y - HEAD.y, hz = z - HEAD.z;
  const far = Math.sqrt(x * x + hy * hy + hz * hz) - 14;
  if (far > 3) return Math.min(d, far);
  const ly = hy * HEAD_UP.y + hz * HEAD_UP.z, lz = hy * HEAD_FWD.y + hz * HEAD_FWD.z;
  let h = blend(FACE, x, ly, lz, 1e3);
  if (eyeballs) h = blend(EYEBALLS, x, ly, lz, h);
  return smin(d, h, 1.2);
}

// ---- breathing: the same bulge on the CPU (collision) and in the shader ----
const BELLY = { x: 0, y: 6, z: -4, sx: 11, sy: 12, sz: 11 };
/** 0 = lungs empty, 1 = full. Slow in, quicker out, like a snore. */
export const breathCurve = (t: number) =>
  t < 0.55 ? 0.5 - 0.5 * Math.cos((t / 0.55) * Math.PI) : 0.5 + 0.5 * Math.cos(((t - 0.55) / 0.45) * Math.PI);

function bulge(x: number, y: number, z: number, b: number, out: THREE.Vector3) {
  const ex = (x - BELLY.x) / BELLY.sx, ey = (y - BELLY.y) / BELLY.sy, ez = (z - BELLY.z) / BELLY.sz;
  const w = Math.exp(-(ex * ex + ey * ey + ez * ez)) * b * Math.min(1, Math.max(0, y / 4));
  return out.set(x * 0.05 * w, 1.1 * w, 0);
}
const BULGE_GLSL = `
uniform float uBreath;
vec3 bulge(vec3 p){
  vec3 e=(p-vec3(${BELLY.x.toFixed(1)},${BELLY.y.toFixed(1)},${BELLY.z.toFixed(1)}))/vec3(${BELLY.sx.toFixed(1)},${BELLY.sy.toFixed(1)},${BELLY.sz.toFixed(1)});
  float w=exp(-dot(e,e))*uBreath*clamp(p.y/4.,0.,1.);
  return vec3(p.x*.05*w,1.1*w,0.);
}`;

export const breathUniform = { value: 0 };
export function breathing<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBreath = breathUniform;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${BULGE_GLSL}`)
      .replace("#include <begin_vertex>", "vec3 transformed = position + bulge(position);");
  };
  m.customProgramCacheKey = () => "breathing";
  return m;
}

// ---- the rest of the world ----
export const LAIR = new THREE.Vector3(19, 0, 31);
export const LAIR_R = 3.4;
export const SPAWN = new THREE.Vector3(18.4, 0.6, 27.5);
export const MAP_R = 62;

interface Blob { c: V3; r: V3 }
export const PILLOW: Blob = { c: [0, 2.5, -31], r: [15, 8.5, 9.5] };
export const ROCKS: Blob[] = [
  { c: [13, 0, -21], r: [3.2, 2.6, 2.6] },
  { c: [-19, 0, 6], r: [3, 2.2, 3.6] },
  { c: [14, -0.2, 20], r: [1.7, 1.3, 1.5] },
  { c: [27, 0, 9], r: [4, 3.4, 3] },
  { c: [-15, 0, 22], r: [2.4, 1.9, 2] },
];
export const MOUND: Blob = { c: [LAIR.x + 2.6, -0.4, LAIR.z + 3.6], r: [5, 4.4, 3.8] };
const BLOBS = [PILLOW, MOUND, ...ROCKS];
const blobPrims: Prim[] = BLOBS.map((b) => E(b.c, b.r, 0.5, S));

export const groundHeight = (x: number, z: number) => {
  const far = Math.min(2.2, Math.max(0, Math.hypot(x, z) - 42) / 20);
  return far * far * (2.6 + 1.3 * Math.sin(x * 0.13) * Math.cos(z * 0.11));
};

const _b = new THREE.Vector3();
export let breath = 0;
export function setBreath(b: number) { breath = b; breathUniform.value = b; }

export function giantSdf(x: number, y: number, z: number): number {
  bulge(x, y, z, breath, _b);
  return restSdf(x - _b.x, y - _b.y, z - _b.z, true);
}
/** Everything solid. */
export function worldSdf(x: number, y: number, z: number): number {
  let d = giantSdf(x, y, z);
  for (const p of blobPrims) d = Math.min(d, prim(p, x, y, z));
  return smin(d, y - groundHeight(x, z), 0.6);
}
export function worldNormal(x: number, y: number, z: number, out: THREE.Vector3, e = 0.12) {
  const a = worldSdf(x + e, y - e, z - e), b = worldSdf(x - e, y - e, z + e);
  const c = worldSdf(x - e, y + e, z - e), d = worldSdf(x + e, y + e, z + e);
  out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
  return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize();
}
/** Moves a point that belongs to the resting giant along with his breath. */
export function breathe(rest: THREE.Vector3, out: THREE.Vector3) {
  bulge(rest.x, rest.y, rest.z, breath, _b);
  return out.copy(rest).add(_b);
}
export const headToWorld = (x: number, y: number, z: number, out = new THREE.Vector3()) =>
  out.copy(HEAD).addScaledVector(HEAD_UP, y).addScaledVector(HEAD_FWD, z).setX(x);

// ---- loot spots ----
interface Spot { type: LootType; from: V3; dir: V3; head?: boolean }
const down = (type: LootType, x: number, z: number): Spot => ({ type, from: [x, 30, z], dir: [0, -1, 0] });
const face = (type: LootType, x: number, y: number, dx = 0, dy = 0): Spot =>
  ({ type, from: [x, y, 16], dir: [dx, dy, -1], head: true });
export const SPOTS: Spot[] = [
  // The first crumb lies a few steps in front of a new thief.
  down("crumb", 17.2, 22),
  face("crumb", 0.4, -10.4), face("crumb", 3.6, -7), face("crumb", -3.6, -7), face("crumb", -1.4, -7.8),
  down("crumb", 4, -13), down("crumb", -3, -15),
  down("button", 0, 5.5), down("button", 0.4, -7.5), down("button", 0, -12.5),
  down("coin", 13.8, 8), down("coin", 6, 13), down("coin", -6, 18), down("coin", -16, 14),
  { type: "earring", from: [16, 1.3, 0.6], dir: [-1, 0, 0], head: true },
  down("ring", -1, -2),
  { type: "tooth", from: [0.9, -4.2, 16], dir: [0, 0, -1], head: true },
  down("watch", 7.4, 0.5),
];

export interface Placed { pos: THREE.Vector3; normal: THREE.Vector3 }
export function placeSpots(): Placed[] {
  const keep = breath;
  setBreath(0);
  const out = SPOTS.map((s) => {
    const p = s.head ? headToWorld(...s.from) : new THREE.Vector3(...s.from);
    const d = s.head
      ? new THREE.Vector3(s.dir[0], 0, 0).addScaledVector(HEAD_UP, s.dir[1]).addScaledVector(HEAD_FWD, s.dir[2])
      : new THREE.Vector3(...s.dir);
    d.normalize();
    for (let i = 0; i < 200; i++) {
      const q = worldSdf(p.x, p.y, p.z);
      if (q < 0.02) break;
      p.addScaledVector(d, q * 0.7);
    }
    return { pos: p, normal: worldNormal(p.x, p.y, p.z, new THREE.Vector3()) };
  });
  setBreath(keep);
  return out;
}

// ---- mesh: naive surface nets ----
export function buildGiantGeometry(cell = 0.5): THREE.BufferGeometry {
  const lo = [-20, -0.8, -37], hi = [20, 23, 35];
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1);
  const [nx, ny, nz] = n;
  const f = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) {
    const d = restSdf(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, false);
    // Far from the surface: the next few samples cannot cross it either.
    const skip = Math.max(1, Math.floor((Math.abs(d) * 0.4) / cell));
    for (let s = 0; s < skip && i < nx; s++, i++) f[at(i, j, k)] = d;
  }
  const index = new Int32Array(f.length).fill(-1);
  const pos: number[] = [], tri: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let cx = 0, cy = 0, cz = 0, c = 0;
    const edge = (x0: number, y0: number, z0: number, ax: number) => {
      const a = f[at(i + x0, j + y0, k + z0)];
      const b = f[at(i + x0 + +(ax === 0), j + y0 + +(ax === 1), k + z0 + +(ax === 2))];
      if (a < 0 === b < 0) return;
      const t = a / (a - b);
      cx += x0 + (ax === 0 ? t : 0); cy += y0 + (ax === 1 ? t : 0); cz += z0 + (ax === 2 ? t : 0); c++;
    };
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { edge(0, u, v, 0); edge(u, 0, v, 1); edge(u, v, 0, 2); }
    if (!c) continue;
    index[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + cx / c) * cell, lo[1] + (j + cy / c) * cell, lo[2] + (k + cz / c) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[at(i, j, k)] < 0;
    if (s !== f[at(i + 1, j, k)] < 0)
      quad(index[at(i, j - 1, k - 1)], index[at(i, j, k - 1)], index[at(i, j, k)], index[at(i, j - 1, k)], !s);
    if (s !== f[at(i, j + 1, k)] < 0)
      quad(index[at(i - 1, j, k - 1)], index[at(i - 1, j, k)], index[at(i, j, k)], index[at(i, j, k - 1)], !s);
    if (s !== f[at(i, j, k + 1)] < 0)
      quad(index[at(i - 1, j - 1, k)], index[at(i, j - 1, k)], index[at(i, j, k)], index[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
