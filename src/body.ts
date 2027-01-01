// Giant bodies as signed distance functions. tools/bake.ts turns them into meshes ahead of
// time, and the game collides with the same shapes.
// They lie along z: feet at +z, head propped up on a pillow at -z.
export type V3 = [number, number, number];
export interface Prim {
  a: V3; b?: V3; r: V3 | number; r2?: number;
  /** How softly it melts into the rest. */
  k: number;
  /** Below its own axis the shape goes straight down, so it never overhangs. */
  skirt?: boolean;
  carve?: boolean;
}
/** Materials: what the shader paints on a part. */
export const MAT = { skin: 0, top: 1, sleeve: 2, legs: 3, hair: 4, sock: 5, trim: 6, hat: 7, dark: 8 } as const;
export interface Part {
  mat: number;
  head?: boolean;
  prims: Prim[];
  cell: number;
  /** Small carved detail, only in the mesh. */
  detail?: (x: number, y: number, z: number) => number;
  /** Too fiddly to climb on: seen, not felt. */
  ghost?: boolean;
  /** Pattern coordinate handed to the shader. */
  coord?: (x: number, y: number, z: number) => number;
}
export interface Body { parts: Part[]; pillow: { c: V3; r: V3 } }

export const E = (a: V3, r: V3 | number, k = 1, o: Partial<Prim> = {}): Prim => ({ a, r, k, ...o });
export const C = (a: V3, b: V3, r: number, r2: number, k = 1, o: Partial<Prim> = {}): Prim => ({ a, b, r, r2, k, ...o });
const S = { skirt: true };
const mirror = (p: Prim): Prim => ({ ...p, a: [-p.a[0], p.a[1], p.a[2]], ...(p.b ? { b: [-p.b[0], p.b[1], p.b[2]] as V3 } : {}) });
const both = (l: Prim[]) => [...l, ...l.map(mirror)];

// ---- head space: x right, y to the top of the skull, z out of the face, scaled up ----
export const HEAD: V3 = [0, 16.6, -27.5];
export const HEAD_SCALE = 1.18;
const n = Math.hypot(0.84, 0.54);
export const UPY = 0.84 / n, UPZ = -0.54 / n; // skull direction in world
export const FWY = 0.54 / n, FWZ = 0.84 / n;  // face direction in world
export const EYES = [{ x: 2.75, y: 1.5, z: 4.9 }, { x: -2.75, y: 1.5, z: 4.9 }];
export const EYE_R = 2;
export const toWorld = (x: number, y: number, z: number): V3 => {
  x *= HEAD_SCALE; y *= HEAD_SCALE; z *= HEAD_SCALE;
  return [x, HEAD[1] + y * UPY + z * FWY, HEAD[2] + y * UPZ + z * FWZ];
};

// ---- the six ----
interface Look {
  belly: number; chest: number; limb: number;
  knee: "left" | "right" | "none";
  hand: "belly" | "side";
  nose: V3; ears: number; cheeks: number; jaw: number;
  beard: "big" | "long" | "goatee" | "sideburns" | "none";
  moustache: "walrus" | "curl" | "none";
  hair: "tufts" | "straw" | "none" | "slick" | "long";
  hat: "none" | "nightcap" | "scarf" | "collar" | "cape";
  socks: "left" | "both" | "none";
}
export const LOOKS: Look[] = [
  { belly: 1, chest: 1, limb: 1, knee: "left", hand: "belly", nose: [2.3, 1.8, 2.1], ears: 1, cheeks: 1, jaw: 1, beard: "big", moustache: "walrus", hair: "tufts", hat: "none", socks: "left" },
  { belly: 0.9, chest: 0.94, limb: 0.9, knee: "right", hand: "side", nose: [2.9, 2.5, 2.9], ears: 1.15, cheeks: 1.05, jaw: 0.95, beard: "none", moustache: "none", hair: "straw", hat: "scarf", socks: "both" },
  { belly: 1.3, chest: 1.06, limb: 1.05, knee: "none", hand: "belly", nose: [1.6, 1.3, 1.6], ears: 0.8, cheeks: 1.3, jaw: 1.2, beard: "none", moustache: "curl", hair: "none", hat: "collar", socks: "none" },
  { belly: 0.86, chest: 0.92, limb: 0.86, knee: "none", hand: "side", nose: [1.5, 2.3, 2.9], ears: 1.1, cheeks: 0.8, jaw: 0.9, beard: "long", moustache: "walrus", hair: "tufts", hat: "nightcap", socks: "both" },
  { belly: 1.1, chest: 1.12, limb: 1, knee: "left", hand: "side", nose: [1.9, 1.6, 2.2], ears: 0.9, cheeks: 1.05, jaw: 1.15, beard: "sideburns", moustache: "curl", hair: "slick", hat: "collar", socks: "none" },
  { belly: 1.16, chest: 1.16, limb: 1.1, knee: "right", hand: "belly", nose: [2.1, 2.2, 2.5], ears: 1, cheeks: 0.95, jaw: 1.1, beard: "long", moustache: "curl", hair: "long", hat: "cape", socks: "both" },
];

const wave = (x: number, y: number, z: number, f: number) =>
  Math.sin(x * f + Math.sin(z * f * 0.6) * 1.3) * Math.sin(z * f * 0.9 + y * f * 0.7);

export function buildBody(g: number): Body {
  const L = LOOKS[g], parts: Part[] = [];
  const b = L.belly, c = L.chest, m = L.limb;
  const kneeX = L.knee === "left" ? -1 : 1;
  const bellyTop = 4 + 8.4 * b;

  // torso
  parts.push({
    mat: MAT.top, cell: 0.34,
    prims: [
      E([0, 4, 4], [7.9 * b, 5.6 * b, 6.5], 2, S),
      E([0, 4, -2], [9.3 * b, 8.4 * b, 9.6], 2.5, S),
      E([0, 3.8, -12.5], [9.8 * c, 7.3 * c, 8.2], 2.5, S),
      ...both([E([9.4 * c, 4.2, -15.3], 4.1 * c, 2, S)]),
      C([0, 6, -16], [0, 11, -23], 6, 5.6, 2),
    ],
    detail: (x, y, z) => 0.1 * wave(x, y, z, 0.8) + 0.05 * wave(z, x, y, 1.9),
    coord: (x, y) => Math.atan2(x, Math.max(0.5, y - 1)) * 9,
  });
  // arms. Right one lies on the ground: the easy way up.
  const along = (a: V3, e: V3, w: V3) => (x: number, y: number, z: number) => {
    const d1 = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
    const t = (p: V3, q: V3) => ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1]) + (z - p[2]) * (q[2] - p[2])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2);
    const t1 = t(a, e), t2 = t(e, w), d2 = Math.hypot(w[0] - e[0], w[1] - e[1], w[2] - e[2]);
    return t1 < 1 ? t1 * d1 : d1 + Math.max(0, t2) * d2;
  };
  const arm = (a: V3, e: V3, w: V3, skirt: boolean) => {
    parts.push({
      mat: MAT.sleeve, cell: 0.3, coord: along(a, e, w),
      prims: [C(a, e, 3.2 * m, 2.5 * m, 1.2, S), C(e, w, 2.5 * m, 1.9 * m, 0.9, skirt ? S : {})],
      detail: (x, y, z) => 0.09 * wave(x, y, z, 1.3),
    });
    const d: V3 = [w[0] - e[0], w[1] - e[1], w[2] - e[2]], l = Math.hypot(...d);
    const u: V3 = [d[0] / l, d[1] / l, d[2] / l];
    parts.push({ mat: MAT.trim, cell: 0.24, prims: [C([w[0] - u[0] * 0.7, w[1] - u[1] * 0.7, w[2] - u[2] * 0.7], [w[0] + u[0] * 0.15, w[1] + u[1] * 0.15, w[2] + u[2] * 0.15], 2.15 * m, 2.2 * m, 0.3, skirt ? S : {})] });
  };
  const hand = (w: V3, skirt: boolean, flip: number): Prim[] => {
    const o = skirt ? S : {}, [x, y, z] = w;
    return [
      E([x - 0.1 * flip, y, z + 2.6], [2.5, 1.35, 2.9], 0.9, o),
      C([x - 1.6, y - 0.2, z + 4.6], [x - 2.3, y - 0.5, z + 8], 0.85, 0.72, 0.35, o),
      C([x - 0.4, y - 0.1, z + 5], [x - 0.5, y - 0.5, z + 9], 0.9, 0.74, 0.35, o),
      C([x + 0.9, y - 0.2, z + 4.8], [x + 1.3, y - 0.5, z + 8.5], 0.85, 0.72, 0.35, o),
      C([x + 1.9, y - 0.3, z + 4], [x + 2.9, y - 0.5, z + 6.9], 0.75, 0.62, 0.35, o),
      C([x - 1.8 * flip, y, z + 1.4], [x - 4 * flip, y - 0.3, z + 3.9], 0.95, 0.78, 0.5, o),
    ];
  };
  const rw: V3 = [14.2, 1.9, 4.6];
  arm([10.4 * c, 3.9, -14], [15.2, 2.6, -4], rw, true);
  const hands: Prim[] = hand(rw, true, 1);
  if (L.hand === "belly") {
    const top = bellyTop + 0.55;
    const lw: V3 = [-7.4, top - 1.5, -2.6];
    arm([-10.4 * c, 3.9, -14], [-15 * Math.max(1, b * 0.97), 4, -4.6], lw, false);
    hands.push(
      E([-5, top, -2.4], [2.7, 1.25, 2.4], 0.9),
      C([-3.4, top + 0.1, -4], [0.1, top - 0.1, -5], 0.84, 0.7, 0.3), C([-2.9, top + 0.3, -2.8], [1, top + 0.1, -3.2], 0.88, 0.74, 0.3),
      C([-3, top + 0.2, -1.5], [0.7, top, -1.3], 0.84, 0.7, 0.3), C([-3.6, top, -0.4], [-0.4, top - 0.2, 0.6], 0.74, 0.62, 0.3),
      C([-6, top, -4], [-4.3, top + 0.1, -6.2], 0.9, 0.74, 0.5),
    );
  } else {
    const lw: V3 = [-14.4, 1.9, 4.2];
    arm([-10.4 * c, 3.9, -14], [-15.4, 2.6, -4.4], lw, true);
    hands.push(...hand(lw, true, -1));
  }
  parts.push({ mat: MAT.skin, cell: 0.24, prims: hands });

  // legs
  const legs: Prim[] = [E([0, 4, 7.2], [7.5 * b, 5.3, 5.4], 2, S)];
  const cuffs: Prim[] = [], bare: Prim[] = [], socks: Prim[] = [];
  for (const s of [1, -1]) {
    const up = L.knee !== "none" && s === kneeX;
    const sock = L.socks === "both" || (L.socks === "left" && s < 0);
    const foot = sock ? socks : bare, toes = bare;
    if (up) {
      legs.push(C([4.4 * s, 4.4, 9], [6 * s, 10, 18.4], 4.3 * m, 3.3 * m, 1.5), C([6 * s, 10, 18.4], [6.2 * s, 4.4, 24.4], 3.2 * m, 2.5 * m, 1.1, S));
      cuffs.push(C([6.2 * s, 4.7, 24], [6.25 * s, 3.9, 25], 2.7 * m, 2.75 * m, 0.3, S));
      foot.push(C([6.2 * s, 4, 24.6], [6.3 * s, 2, 27], 2, 2, 1, S), E([6.4 * s, 1.5, 29.4], [2.3, 2, 4.2], 1, S));
      toes.push(E([5.1 * s, 1.5, 33.5], [1.15, 1.15, 1.3], 0.25, S), E([6.7 * s, 1.3, 33.6], 0.86, 0.25, S), E([7.9 * s, 1.2, 33], 0.74, 0.25, S), E([8.8 * s, 1.1, 32.2], 0.62, 0.25, S));
    } else {
      legs.push(C([4.4 * s, 4, 9], [6 * s, 3.9, 19], 4.4 * m, 3.5 * m, 1.5, S), C([6 * s, 3.9, 19], [6.8 * s, 2.9, 28], 3.4 * m, 2.7 * m, 1, S));
      cuffs.push(C([6.75 * s, 2.95, 27.5], [6.85 * s, 2.85, 28.6], 2.95 * m, 3 * m, 0.3, S));
      foot.push(C([6.8 * s, 2.7, 28], [7 * s, 2.6, 31], 2.1, 2.1, 1, S), E([7.1 * s, 4.6, 32.4], [2.4, 4.6, 1.9], 1, S));
      toes.push(E([5.4 * s, 9.4, 32.4], [1.25, 1.4, 1.2], 0.25), E([7.1 * s, 9.6, 32.5], 0.92, 0.25), E([8.4 * s, 9, 32.5], 0.8, 0.25), E([9.3 * s, 8.2, 32.5], 0.66, 0.25));
    }
  }
  parts.push({ mat: MAT.legs, cell: 0.34, prims: legs, detail: (x, y, z) => 0.09 * wave(x, y, z, 0.9), coord: (_x, _y, z) => z });
  parts.push({ mat: MAT.trim, cell: 0.28, prims: cuffs });
  if (socks.length) parts.push({ mat: MAT.sock, cell: 0.26, prims: socks, coord: (_x, y, z) => z + y * 0.6 });
  parts.push({ mat: MAT.skin, cell: 0.26, prims: bare });

  // ---- face ----
  const j = L.jaw, k = L.cheeks, N = L.nose;
  const blush = (x: number, y: number, z: number) => {
    const at = (px: number, py: number, pz: number, r: number) => Math.exp(-((Math.abs(x) - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) / (r * r));
    return Math.min(1, at(0, -1, 6.4 + N[2] * 0.8, 1.9 + N[0] * 0.25) * 1.1 + at(4.2, -1.7, 5.4, 2.1) * 0.9 + at(7.4, 0, 0, 1.7) * 0.8);
  };
  parts.push({
    mat: MAT.skin, head: true, cell: 0.2, coord: blush,
    prims: [
      E([0, 0.6, 0], [6.8, 7, 6.9], 1), E([0, -3.2, 1.2], [6.3 * j, 4.3, 5.7], 1.6),
      ...both([E([3, 3.3, 5.1], [2.7, 0.9, 1.4], 1)]),
      E([0, 1, 6.3], [1.15, 2.4, 1.6], 0.9), E([0, -0.9, 7.3], N, 0.6),
      ...both([E([N[0] * 0.75, -1.3, 6.9], [N[0] * 0.48, N[1] * 0.52, N[2] * 0.56], 0.4), E([4.1, -1.9, 4.5], [2.1 * k, 1.9 * k, 1.8 * k], 0.9)]),
      ...both([E([7, 0, -0.2], [1, 2.5 * L.ears, 1.9 * L.ears], 0.5), E([7.5, 0.1, 0.5], [0.7, 1.5 * L.ears, 1 * L.ears], 0.35, { carve: true }), E([7.1, -2 * L.ears, 0.3], [0.7, 0.9, 0.8], 0.4)]),
      E([0, -4.7, 6.9], [2.7, 0.95, 2], 0.45, { carve: true }),
      E([0, -6, 5.9], [2.7, 0.72, 1.3], 0.45), E([0, -7.1, 4.9], [2.6 * j, 1.5, 1.7], 1),
    ],
  });
  parts.push({ mat: MAT.dark, head: true, cell: 0.22, prims: [E([0, -4.7, 5.1], [2.5, 0.95, 1.2], 0.2)], ghost: true });

  // ---- hair: sculpted locks ----
  const locks: Prim[] = [], wlocks: Prim[] = [], feelBeard: Prim[] = [];
  locks.push(...both([C([1.2, 4.1, 6.6], [3.3, 4.7, 6], 0.72, 0.8, 0.4), C([3.3, 4.7, 6], [5.3, 3.9, 4.4], 0.8, 0.35, 0.3)]));
  if (L.moustache === "walrus") locks.push(...both([C([0.4, -3.1, 8], [2.4, -3.8, 7.9], 0.95, 1, 0.3), C([2.4, -3.8, 7.9], [4.6, -5.6, 6.6], 1, 0.35, 0.3), C([0.9, -3.3, 8.3], [3, -5, 7.8], 0.6, 0.3, 0.15)]));
  if (L.moustache === "curl") locks.push(...both([C([0.3, -3.2, 8], [2.8, -3.6, 7.8], 0.7, 0.75, 0.3), C([2.8, -3.6, 7.8], [5, -2.9, 6.9], 0.75, 0.45, 0.3), C([5, -2.9, 6.9], [5.9, -1.5, 6.6], 0.45, 0.22, 0.2), C([5.9, -1.5, 6.6], [5.1, -0.9, 7], 0.25, 0.14, 0.1)]));
  if (L.beard === "sideburns") locks.push(...both([C([6.3, 0.5, 2.6], [6, -3.4, 3.6], 1, 1.5, 0.5), C([6, -3.4, 3.6], [4.3, -6, 5], 1.5, 0.7, 0.4), C([6.6, -2, 2.6], [6.9, -5, 3.4], 0.9, 0.3, 0.25)]));
  if (L.hair === "tufts") for (let i = 0; i < 5; i++) locks.push(...both([C([6, 2.6 - i * 0.9, -1.6 - i * 0.2], [8.6 - i * 0.15, 3.9 - i * 1.7, -3 - (i % 2) * 0.9], 1.25, 0.3, 0.3)]));
  if (L.hair === "straw") for (let i = 0; i < 13; i++) {
    const a = (i / 12 - 0.5) * 2.7, s = Math.sin(a), u = Math.cos(a);
    locks.push(C([s * 5.4, 4.6 * u + 1.7, 1.6], [s * 8.6, 7.8 * u + 1.6 + (i % 2) * 0.9, 3.4 + (i % 3) * 0.9], 1.35, 0.25, 0.25));
  }
  if (L.hair === "slick") for (let i = -3; i <= 3; i++) locks.push(C([i * 1.6, 6.1 - Math.abs(i) * 0.5, 3.6], [i * 2, 5.6 - Math.abs(i) * 0.7, -4.6], 1.15, 1, 0.35));
  if (L.hair === "long") for (let i = 0; i < 6; i++) locks.push(...both([C([5.2 + (i % 2) * 0.6, 4.4 - i * 0.9, 0.8 - i * 0.7], [8.4 - (i % 2), -4.2 - i * 0.35, -0.6 - i * 0.8], 1.3, 0.45, 0.35)]));
  const ridge = (x: number, y: number, z: number) => 0.07 * Math.sin(x * 5.2 + Math.sin(y * 1.3 + z) * 1.2);
  parts.push({ mat: MAT.hair, head: true, cell: 0.18, prims: locks, ghost: true, detail: ridge, coord: (x, y, z) => x * 1.7 + y * 0.35 + z * 0.3 });
  if (L.beard === "big" || L.beard === "long") {
    const long = L.beard === "long", len = long ? 6.5 : 0;
    const cy = (z: number) => Math.max(4 + 7.3 * c * Math.sqrt(Math.max(0, 1 - ((z + 12.5) / 8.2) ** 2)), 4 + 8.4 * b * Math.sqrt(Math.max(0, 1 - ((z + 2) / 9.6) ** 2)));
    const wide = long ? 3 : 4;
    for (let i = -wide; i <= wide; i++) {
      const f = Math.abs(i) / wide, x = i * 1.35;
      const z2 = -14.2 - f * 1.4, z3 = -9.4 - f * f * 3 + len * (1 - f * 0.8) + (i % 2) * 0.9;
      wlocks.push(C([x, 14.6 - f * 0.6, -20.4 - f * 0.8], [x * 1.3, cy(z2) + 1.3, z2], 1.6, 1.5, 0.35), C([x * 1.3, cy(z2) + 1.3, z2], [x * (long ? 0.9 : 1.55), cy(z3) + 0.5, z3], 1.5, 0.35, 0.3));
    }
    wlocks.push(...both([C([5.9, 15.2, -22.6], [6.6, 12.2, -18.6], 1.5, 0.9, 0.5)]));
    feelBeard.push(C([0, 13, -19.5], [0, cy(-13) + 0.4, -13], 3.4, 1.9, 1.2));
    // The locks at the jaw can be climbed: the way up to the cheek, the ear and the crown.
    if (long) feelBeard.push(...both([C([5.6, 15.4, -22.2], [6.3, 11.4, -17.4], 1.4, 1, 1)]));
    parts.push({ mat: MAT.hair, cell: 0.22, prims: wlocks, ghost: true, detail: (x, y, z) => ridge(x * 0.8, z * 0.8, y), coord: (x, _y, z) => x * 1.5 + z * 0.3 });
  }

  // ---- what makes him him ----
  if (L.hat === "nightcap") {
    parts.push({ mat: MAT.hat, head: true, cell: 0.28, prims: [E([0, 4.6, -1], [6.9, 4, 6.9], 0.6), C([0, 7.6, -2], [3.8, 10.4, -3.4], 3.6, 2.2, 1.4), C([3.8, 10.4, -3.4], [8.6, 8.2, -3.4], 2.2, 1.1, 1), C([8.6, 8.2, -3.4], [10, 4.6, -2.4], 1.1, 0.7, 0.8)], coord: (x, y) => y + x * 0.5 });
    parts.push({ mat: MAT.trim, head: true, cell: 0.26, prims: [E([0, 3.4, -0.8], [7.5, 1.15, 7.5], 0.3), E([10.2, 3.4, -2], 1.5, 0.3)], detail: (x, y, z) => 0.12 * wave(x, y, z, 2.6) });
  }
  if (L.hat === "scarf") {
    const ring: Prim[] = [];
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * Math.PI, q = ((i + 1) / 8 - 0.5) * Math.PI; if (i < 8) ring.push(C([Math.sin(a) * 7.4, 11.4 - Math.abs(Math.sin(a)) * 1.6, -19.8 + Math.cos(a) * 3.4 - 2], [Math.sin(q) * 7.4, 11.4 - Math.abs(Math.sin(q)) * 1.6, -19.8 + Math.cos(q) * 3.4 - 2], 1.9, 1.9, 0.5)); }
    ring.push(C([3.2, 11.9, -17.6], [5.6, 11.3, -11.4], 1.7, 1.9, 0.5), C([5.6, 11.3, -11.4], [6.6, 10.9, -6.6], 1.9, 1.8, 0.4));
    parts.push({ mat: MAT.hat, cell: 0.26, prims: ring, detail: (x, y, z) => 0.06 * wave(x, y, z, 3), coord: (x, _y, z) => x + z });
  }
  if (L.hat === "collar") parts.push({ mat: MAT.trim, cell: 0.26, prims: both([C([0.9, 12.4, -17.6], [5.6, 11.6, -18.6], 1.4, 1.5, 0.3), C([5.6, 11.6, -18.6], [7.4, 9.9, -21.4], 1.5, 1.3, 0.5)]) });
  if (L.hat === "cape") parts.push({
    mat: MAT.trim, cell: 0.32, detail: (x, y, z) => 0.22 * wave(x, y, z, 1.7),
    prims: both([C([0.8, 12.9, -17.8], [6.6, 12.4, -18.6], 2, 2.3, 0.6), C([6.6, 12.4, -18.6], [11.6, 8.6, -18.4], 2.3, 2.1, 0.8), C([11.6, 8.6, -18.4], [14.6, 2, -17.6], 2.1, 1.8, 0.8, S)]),
  });
  if (feelBeard.length) parts.push({ mat: -1, cell: 1, prims: feelBeard });
  return { parts, pillow: { c: [0, 3, -32.5], r: [16, 9.4, 10.5] } };
}

// ---- distance functions ----
export function prim(p: Prim, x: number, y: number, z: number): number {
  const ax = p.a[0], ay = p.a[1], az = p.a[2];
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
  const rx = p.r[0], ry = p.r[1], rz = p.r[2];
  const k0 = Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2);
  const k1 = Math.sqrt((dx / (rx * rx)) ** 2 + (dy / (ry * ry)) ** 2 + (dz / (rz * rz)) ** 2);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
export function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function blend(list: Prim[], x: number, y: number, z: number, d: number) {
  for (const p of list) {
    const q = prim(p, x, y, z);
    d = p.carve ? -smin(-d, q, p.k) : smin(d, q, p.k);
  }
  return d;
}
export function partSdf(p: Part, x: number, y: number, z: number, detail = false) {
  if (p.head) {
    const hy = y - HEAD[1], hz = z - HEAD[2];
    const ly = (hy * UPY + hz * UPZ) / HEAD_SCALE, lz = (hy * FWY + hz * FWZ) / HEAD_SCALE, lx = x / HEAD_SCALE;
    return (blend(p.prims, lx, ly, lz, 1e3) + (detail && p.detail ? p.detail(lx, ly, lz) : 0)) * HEAD_SCALE;
  }
  return blend(p.prims, x, y, z, 1e3) + (detail && p.detail ? p.detail(x, y, z) : 0);
}
