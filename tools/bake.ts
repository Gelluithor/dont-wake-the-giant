// node tools/bake.ts [giant...]: turns the giants' bodies into compact meshes with baked shade.
import { mkdirSync, writeFileSync } from "node:fs";
import { HEAD, HEAD_SCALE, UPY, UPZ, FWY, FWZ, buildBody, partSdf, prim } from "../src/body.ts";
import { MeshoptSimplifier } from "meshoptimizer";
import type { Part, V3 } from "../src/body.ts";

/** How far under the ground the mesh goes on: the ones who roll and kick show their undersides. */
let FLOOR = -0.9;
function bounds(p: Part): [V3, V3] {
  const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9];
  const grow = (c: V3, r: V3) => {
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r[i]); hi[i] = Math.max(hi[i], c[i] + r[i]); }
  };
  for (const q of p.prims) {
    if (q.carve) continue;
    for (const [c, rr] of [[q.a, q.r], [q.b ?? q.a, q.b ? q.r2! : q.r]] as [V3, V3 | number][]) {
      const r: V3 = typeof rr === "number" ? [rr, rr, rr] : rr;
      if (p.head) {
        const m = Math.max(...r) * HEAD_SCALE, x = c[0] * HEAD_SCALE, y = c[1] * HEAD_SCALE, z = c[2] * HEAD_SCALE;
        grow([x, HEAD[1] + y * UPY + z * FWY, HEAD[2] + y * UPZ + z * FWZ], [m, m, m]);
      } else { grow(c, r); if (q.skirt) lo[1] = Math.min(lo[1], FLOOR); }
    }
  }
  for (let i = 0; i < 3; i++) { lo[i] -= 1; hi[i] += 1; }
  lo[1] = Math.max(lo[1], FLOOR);
  return [lo, hi];
}

function nets(p: Part) {
  const [lo, hi] = bounds(p), c = p.cell * 1.25;
  const [nx, ny, nz] = lo.map((l, i) => Math.ceil((hi[i] - l) / c) + 2);
  const f = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) {
    const d = partSdf(p, lo[0] + i * c, lo[1] + j * c, lo[2] + k * c, true);
    const skip = Math.max(1, Math.floor((Math.abs(d) * 0.35) / c));
    for (let s = 0; s < skip && i < nx; s++, i++) f[at(i, j, k)] = d;
  }
  const index = new Int32Array(f.length).fill(-1), pos: number[] = [], tri: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let cx = 0, cy = 0, cz = 0, m = 0;
    for (let ax = 0; ax < 3; ax++) for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) {
      const o = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0];
      const a = f[at(i + o[0], j + o[1], k + o[2])];
      const b = f[at(i + o[0] + +(ax === 0), j + o[1] + +(ax === 1), k + o[2] + +(ax === 2))];
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      cx += o[0] + (ax === 0 ? t : 0); cy += o[1] + (ax === 1 ? t : 0); cz += o[2] + (ax === 2 ? t : 0); m++;
    }
    if (!m) continue;
    index[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + cx / m) * c, lo[1] + (j + cy / m) * c, lo[2] + (k + cz / m) * c);
  }
  const quad = (a: number, b: number, q: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || q < 0 || d < 0) return;
    if (flip) tri.push(a, q, b, a, d, q); else tri.push(a, b, q, a, q, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[at(i, j, k)] < 0;
    if (s !== f[at(i + 1, j, k)] < 0) quad(index[at(i, j - 1, k - 1)], index[at(i, j, k - 1)], index[at(i, j, k)], index[at(i, j - 1, k)], !s);
    if (s !== f[at(i, j + 1, k)] < 0) quad(index[at(i - 1, j, k - 1)], index[at(i - 1, j, k)], index[at(i, j, k)], index[at(i, j, k - 1)], !s);
    if (s !== f[at(i, j, k + 1)] < 0) quad(index[at(i - 1, j - 1, k)], index[at(i, j - 1, k)], index[at(i, j, k)], index[at(i - 1, j, k)], !s);
  }
  return { pos, tri };
}

mkdirSync("public/giants", { recursive: true });
await MeshoptSimplifier.ready;
for (const g of process.argv.length > 2 ? process.argv.slice(2).map(Number) : [0, 1, 2, 3, 4, 5]) {
  FLOOR = g === 2 ? -4.6 : g === 3 ? -3.4 : -0.9;
  const t0 = Date.now(), { parts, pillow } = buildBody(g);
  const real = parts.filter((p) => p.mat >= 0);
  const whole = (x: number, y: number, z: number) => {
    let d = Math.min(y - Math.min(0, FLOOR + 0.9), prim({ a: pillow.c, r: pillow.r, k: 1, skirt: true }, x, y, z));
    for (const p of real) d = Math.min(d, partSdf(p, x, y, z));
    return d;
  };
  const P: number[] = [], N: number[] = [], A: number[] = [], M: number[] = [], K: number[] = [], T: number[] = [];
  for (const p of real) {
    const { pos, tri } = nets(p), e = 0.07;
    // Vertices buried well inside another part are never seen: drop their triangles.
    const hidden: boolean[] = [], base = P.length / 3;
    const map: number[] = [];
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      let bury = 1e9;
      for (const o of real) if (o !== p) bury = Math.min(bury, partSdf(o, x, y, z));
      hidden.push(bury < -0.45 || y < FLOOR + 0.4);
    }
    const used = new Set<number>(), keep: number[] = [];
    for (let i = 0; i < tri.length; i += 3) {
      const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]];
      if (hidden[a] && hidden[b] && hidden[c]) continue;
      keep.push(a, b, c); used.add(a); used.add(b); used.add(c);
    }
    let next = base;
    for (let v = 0; v < pos.length / 3; v++) {
      if (!used.has(v)) { map.push(-1); continue; }
      map.push(next++);
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const s = (a: number, b: number, c: number) => partSdf(p, x + a * e, y + b * e, z + c * e, true);
      const q1 = s(1, -1, -1), q2 = s(-1, -1, 1), q3 = s(-1, 1, -1), q4 = s(1, 1, 1);
      let nx = q1 - q2 - q3 + q4, ny = -q1 - q2 + q3 + q4, nz = -q1 + q2 - q3 + q4;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      let occ = 0;
      for (const [d, w] of [[0.5, 0.5], [1.1, 0.34], [2.4, 0.2], [5, 0.1]]) occ += w * Math.max(0, d - whole(x + nx * d, y + ny * d, z + nz * d)) / d;
      P.push(x, y, z); N.push(nx, ny, nz); A.push(Math.max(0, Math.min(1, 1 - occ * 1.15)));
      M.push(p.mat);
      if (p.head && p.coord) {
        const hy = y - HEAD[1], hz = z - HEAD[2];
        K.push(p.coord(x / HEAD_SCALE, (hy * UPY + hz * UPZ) / HEAD_SCALE, (hy * FWY + hz * FWZ) / HEAD_SCALE));
      } else K.push(p.coord ? p.coord(x, y, z) : 0);
    }
    // Flat cloth needs few triangles, curls and noses need many.
    const local = new Uint32Array(keep.map((t) => map[t] - base)), count = next - base;
    const vp = new Float32Array(P.slice(base * 3, next * 3)), at2 = new Float32Array(count * 4);
    for (let v = 0; v < count; v++) { at2[v * 4] = N[(base + v) * 3]; at2[v * 4 + 1] = N[(base + v) * 3 + 1]; at2[v * 4 + 2] = N[(base + v) * 3 + 2]; at2[v * 4 + 3] = A[base + v]; }
    const [small] = MeshoptSimplifier.simplifyWithAttributes(local, vp, 3, at2, 4, [0.35, 0.35, 0.35, 0.3], null, Math.floor(local.length * 0.3 / 3) * 3, 0.02, ["LockBorder"]);
    for (const t of small) T.push(t + base);
  }
  // Drop the vertices nothing uses any more, in the order the GPU meets them.
  const order = new Map<number, number>();
  for (let i = 0; i < T.length; i++) { const v = T[i]; if (!order.has(v)) order.set(v, order.size); T[i] = order.get(v)!; }
  const pick = (a: number[], n: number) => [...order.keys()].flatMap((v) => a.slice(v * n, v * n + n));
  const [P2, N2, A2, M2, K2] = [pick(P, 3), pick(N, 3), pick(A, 1), pick(M, 1), pick(K, 1)];
  if (order.size > 65535) throw new Error("too many vertices for 16-bit indices");
  // header: vertices, indices. Then position i16x3, mat u8, shade u8, normal i8x3 + pad, coord i16, index u16.
  const nV = P2.length / 3, buf = new ArrayBuffer(8 + nV * 14 + T.length * 2 + 4), dv = new DataView(buf);
  dv.setUint32(0, nV, true); dv.setUint32(4, T.length, true);
  let o = 8;
  for (let i = 0; i < nV; i++) { for (let a = 0; a < 3; a++, o += 2) dv.setInt16(o, Math.round(P2[i * 3 + a] * 600), true); dv.setInt16(o, Math.round(K2[i] * 500), true); o += 2; }
  for (let i = 0; i < nV; i++) { for (let a = 0; a < 3; a++) dv.setInt8(o++, Math.round(N2[i * 3 + a] * 127)); dv.setInt8(o++, 0); dv.setUint8(o++, M2[i]); dv.setUint8(o++, Math.round(A2[i] * 255)); }
  o = Math.ceil(o / 4) * 4;
  for (const t of T) { dv.setUint16(o, t, true); o += 2; }
  writeFileSync(`public/giants/${g + 1}.bin`, new Uint8Array(buf, 0, o));
  console.log(`giant ${g + 1}: ${nV} vertices, ${T.length / 3} triangles, ${(o / 1024).toFixed(0)} KB, ${Date.now() - t0} ms`);
}
