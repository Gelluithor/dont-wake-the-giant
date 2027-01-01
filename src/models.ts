// Loot, the 40 curios and the animals, put together from simple shapes.
import * as THREE from "three";
import type { LootType } from "../shared/config.ts";
import { CURIOS } from "../shared/curios.ts";
import { fuse } from "./fuse.ts";
import { crownMesh, glowMat, mat } from "./scene.ts";

const V = (x: number, y: number) => new THREE.Vector2(x, y);
export const gold = () => mat(0xffc53d, { roughness: 0.28, metalness: 0.6, emissive: 0x8a5000, emissiveIntensity: 0.6 });
type G = THREE.Group;
const grp = () => new THREE.Group();
const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, typeof m === "number" ? mat(m, { roughness: 0.6 }) : m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; p.add(o); return o;
};
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z), ball = (r: number, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);
const cyl = (a: number, b: number, h: number, n = 20) => new THREE.CylinderGeometry(a, b, h, n), cone = (r: number, h: number, n = 16) => new THREE.ConeGeometry(r, h, n);
const ring = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, 30, arc), lathe = (...p: [number, number][]) => new THREE.LatheGeometry(p.map(([x, y]) => V(x, y)), 26);
const pill = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 5, 12);

const buttonShape = (() => {
  const s = new THREE.Shape().absarc(0, 0, 0.62, 0, Math.PI * 2, false);
  for (const [x, y] of [[0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]]) s.holes.push(new THREE.Path().absarc(x, y, 0.1, 0, Math.PI * 2, true) as THREE.Path);
  return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 20 }).rotateX(-Math.PI / 2);
})();
const starShape = (() => {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.17 : 0.4; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2);
})();
const crumb = (() => {
  const g = new THREE.IcosahedronGeometry(0.42, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 11 + y * 6) * Math.cos(z * 10) + 0.08 * Math.sin(x * 25 + z * 21); p.setXYZ(i, x * k * 1.15, y * k * 0.8, z * k); }
  g.computeVertexNormals(); return g;
})();

/** Loot lies with its flat side down: y is away from the surface. */
export function lootModel(type: LootType, giant: number, golden = false): G {
  const g = grp(), au = gold(), tone = (c: number) => (golden ? au : mat(c, { roughness: 0.5, emissive: c, emissiveIntensity: 0.16 }));
  const bright = [0xe0483c, 0x3fa06a, 0xf27d9b, 0x4f8fe0, 0xf0c04a, 0xa060d0][giant];
  switch (type) {
    case "crumb": put(g, crumb, tone([0xe0a050, 0xd9c070, 0xf0b0a0, 0xf4e6c8, 0xc98a4a, 0xb06a8a][giant]), 0, 0.2); put(g, crumb, tone(0xc98440), 0.42, 0.1, 0.2).scale.setScalar(0.42); break;
    case "button": put(g, buttonShape, tone(bright), 0, 0.03); put(g, ring(0.55, 0.07), tone(bright), 0, 0.2, 0, Math.PI / 2); break;
    case "coin": put(g, cyl(0.72, 0.72, 0.13, 32), au, 0, 0.1); put(g, ring(0.66, 0.07), au, 0, 0.17, 0, Math.PI / 2); put(g, starShape, tone(0xfff0a8), 0, 0.165); break;
    case "earring": put(g, ring(0.5, 0.1), au, 0, 0.55); put(g, ball(0.27), golden ? au : mat(0xfaf2ea, { roughness: 0.15, emissive: 0xfff0e0, emissiveIntensity: 0.25 }), 0, -0.1); break;
    case "ring": put(g, ring(0.68, 0.17), au, 0, 0.72); put(g, cyl(0.3, 0.2, 0.2, 8), au, 0, 1.45); put(g, new THREE.OctahedronGeometry(0.42), tone([0x4fc3e8, 0x6fe08a, 0xff6fae, 0xa8e4ff, 0xe0435a, 0xb06aff][giant]), 0, 1.7).scale.set(1, 0.75, 1); break;
    case "tooth": put(g, lathe([0, 1.15], [0.28, 1.2], [0.5, 1.1], [0.58, 0.85], [0.5, 0.5], [0.42, 0.3], [0, 0.25]), au); for (const x of [-0.2, 0.2]) put(g, cone(0.22, 0.65, 10), au, x, 0.05, 0, Math.PI); break;
    case "watch": {
      put(g, lathe([0, 0], [0.8, 0], [1, 0.1], [1.05, 0.2], [1, 0.32], [0.86, 0.36]), au); put(g, cyl(0.86, 0.86, 0.04, 32), golden ? au : 0xfff6dc, 0, 0.32);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(g, box(0.05, 0.02, i % 3 ? 0.09 : 0.18), 0x4a3030, Math.sin(a) * 0.7, 0.35, Math.cos(a) * 0.7, 0, a); }
      put(g, box(0.07, 0.03, 0.5), 0x2a1a22, 0.1, 0.37, -0.18, 0, -0.5); put(g, box(0.05, 0.03, 0.62), 0x2a1a22, -0.2, 0.37, 0.14, 0, -1); put(g, cyl(0.14, 0.14, 0.24, 12), au, 0, 0.2, -1.14, Math.PI / 2); put(g, ring(0.24, 0.06), au, 0, 0.2, -1.42, Math.PI / 2); break;
    }
    case "crown": { const c = crownMesh(giant); c.scale.setScalar(1.25); g.add(c); break; }
    case "sack": {
      const s = mat(0xb06ad0, { roughness: 0.9, emissive: 0xb06ad0, emissiveIntensity: 0.16 }), q = mat(0xffe08a, { emissive: 0xffe08a, emissiveIntensity: 0.5 }); put(g, ball(0.62), s, 0, 0.52).scale.set(1, 0.92, 1); put(g, cyl(0.16, 0.34, 0.3), s, 0, 1.12); put(g, cone(0.3, 0.3), s, 0, 1.36, 0, Math.PI); put(g, ring(0.2, 0.06), au, 0, 1.2, 0, Math.PI / 2);
      for (const r of [0, Math.PI]) { const f = grp(); f.rotation.y = r; g.add(f); put(f, ring(0.15, 0.05, 4.2), q, 0, 0.66, 0.6, 0, 0, -1.3); put(f, box(0.09, 0.14, 0.06), q, 0.01, 0.45, 0.62); put(f, ball(0.06), q, 0.01, 0.3, 0.6); } break;
    }
    case "curio": break;
  }
  return fuse(g);
}

const paper = 0xf3ead2, wood = 0xa97142;
/** Every shape fits a ball of radius 0.6 standing on y = 0. */
export function curioModel(id: number): G {
  const { shape, color: c } = CURIOS[id], g = grp(), m = mat(c, { roughness: 0.5, emissive: c, emissiveIntensity: 0.12 }), glass = new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.32, roughness: 0.05 }), au = gold();
  const dark = 0x2a2030;
  switch (shape) {
    case "brush": put(g, pill(0.09, 1), m, 0, 0.6, 0, 0, 0, 0.5); for (let i = 0; i < 4; i++) put(g, box(0.07, 0.22, 0.14), 0xffffff, -0.14 - i * 0.065, 0.96 + i * 0.1 + 0.02, 0, 0, 0, 0.5); break;
    case "comb": put(g, box(1, 0.3, 0.12), m, 0, 0.75); for (const x of [-0.42, -0.1, 0.35]) put(g, box(0.1, 0.55, 0.1), m, x, 0.35); break;
    case "snail": put(g, pill(0.15, 0.8), 0xf0d8a8, 0, 0.15, 0, 0, 0, Math.PI / 2); put(g, ring(0.25, 0.14), m, -0.05, 0.5); put(g, ball(0.16), m, -0.05, 0.5); for (const z of [-0.08, 0.08]) { put(g, cyl(0.025, 0.025, 0.35, 6), 0xf0d8a8, 0.5, 0.4, z); put(g, ball(0.06), dark, 0.5, 0.6, z); } break;
    case "ladder": for (const x of [-0.25, 0.25]) put(g, box(0.09, 1.3, 0.09), m, x, 0.64, 0, 0.16); for (let i = 0; i < 5; i++) put(g, box(0.5, 0.07, 0.07), m, 0, 0.18 + i * 0.24, -0.07 + i * 0.04); break;
    case "biscuit": put(g, new THREE.CylinderGeometry(0.6, 0.6, 0.2, 24, 1, false, 0, Math.PI), m, 0, 0.15, 0, Math.PI / 2 - 0.2, 0, 0); for (const [x, y] of [[0.2, 0.3], [-0.25, 0.35], [0, 0.15], [0.35, 0.12]]) put(g, ball(0.07), 0x5a3020, x, y + 0.05, 0.1); break;
    case "book": put(g, box(0.8, 1, 0.24), m, 0, 0.5); put(g, box(0.74, 0.92, 0.2), paper, 0.05, 0.5); put(g, box(0.5, 0.2, 0.26), au, 0, 0.66); break;
    case "bottle": put(g, pill(0.36, 0.5), glass, 0, 0.42, 0, 0, 0, Math.PI / 2); put(g, cyl(0.13, 0.16, 0.3), glass, 0.72, 0.42, 0, 0, 0, Math.PI / 2); put(g, cyl(0.12, 0.12, 0.14), wood, 0.9, 0.42, 0, 0, 0, Math.PI / 2); put(g, box(0.5, 0.12, 0.18), 0x8a4a2a, 0, 0.25); put(g, cone(0.22, 0.42, 3), m, 0, 0.55); break;
    case "cloth": for (let i = 0; i < 6; i++) put(g, cone(0.28, 0.8, 7), m, Math.cos(i) * 0.2, 0.35, Math.sin(i) * 0.2, Math.sin(i) * 0.5, 0, -Math.cos(i) * 0.5); break;
    case "mill": put(g, lathe([0, 0], [0.34, 0], [0.34, 0.14], [0.2, 0.35], [0.26, 0.6], [0.16, 0.78], [0, 0.8]), m); put(g, ball(0.2), m, 0, 0.92); put(g, ball(0.07), au, 0, 1.13); break;
    case "gem": put(g, new THREE.OctahedronGeometry(0.55, c === 0xe0435a ? 2 : 0), mat(c, { roughness: 0.1, emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 }), 0, 0.58); break;
    case "hat": put(g, cyl(0.62, 0.66, 0.06, 24), m, 0, 0.1); put(g, lathe([0.36, 0], [0.32, 0.35], [0.2, 0.55], [0, 0.5]), m, 0, 0.1); put(g, ring(0.35, 0.05), 0xc0392b, 0, 0.18, 0, Math.PI / 2); break;
    case "acorn": put(g, ball(0.36).scale(1, 1.25, 1), m, 0, 0.45); put(g, new THREE.SphereGeometry(0.42, 18, 9, 0, 6.3, 0, 1.45), 0x6b4528, 0, 0.6); put(g, cyl(0.05, 0.05, 0.25, 6), 0x6b4528, 0, 1.08); break;
    case "flute": put(g, cyl(0.1, 0.13, 1.2), m, 0, 0.58, 0, 0, 0, 0.35); for (let i = 0; i < 5; i++) put(g, ball(0.035, 8, 6), dark, 0.16 - i * 0.065, 0.28 + i * 0.16, 0.115); put(g, box(0.16, 0.12, 0.2), 0xc0392b, -0.2, 1.12, 0, 0, 0, 0.35); break;
    case "turnip": put(g, ball(0.42), au, 0, 0.55); put(g, cone(0.14, 0.45), au, 0, 0.05, 0, Math.PI); for (let i = 0; i < 4; i++) put(g, cone(0.09, 0.5, 6), 0x5fa040, Math.cos(i * 1.6) * 0.1, 1.1, Math.sin(i * 1.6) * 0.1, Math.sin(i * 1.6) * 0.4, 0, -Math.cos(i * 1.6) * 0.4); break;
    case "ball": put(g, ball(0.5, 28, 20), m, 0, 0.5); if (c === 0x4f8fe0) put(g, ring(0.3, 0.05, 4), 0xffffff, 0, 0.5, 0, 0.6); if (c === 0x7fbf4a) { put(g, ring(0.5, 0.03), 0xffffff, 0, 0.5, 0, 0.7); put(g, ring(0.5, 0.03), 0xffffff, 0, 0.5, 0, 2.4); } put(g, ball(0.08), 0xffffff, -0.2, 0.78, 0.34); break;
    case "horn": put(g, lathe([0.5, 0], [0.3, 0.12], [0.1, 0.4], [0.07, 1]), m, 0.1, 0.5, 0, 0, 0, 1.45); put(g, ring(0.22, 0.05), m, -0.4, 0.42).scale.set(1, 0.6, 1); for (let i = 0; i < 3; i++) put(g, cyl(0.05, 0.05, 0.25, 8), m, -0.25 - i * 0.13, 0.75); break;
    case "pin": put(g, lathe([0, 0], [0.18, 0], [0.3, 0.3], [0.22, 0.65], [0.1, 0.85], [0.12, 0.95], [0, 1]), m); put(g, ball(0.17), m, 0, 1.08); put(g, ring(0.13, 0.05), c === 0x3a2a4a ? au : 0xffffff, 0, 0.86, 0, Math.PI / 2); if (c === 0x3a2a4a) for (let i = 0; i < 5; i++) put(g, cone(0.05, 0.16, 5), au, Math.cos(i * 1.26) * 0.12, 1.25, Math.sin(i * 1.26) * 0.12); break;
    case "duck": put(g, ball(0.4).scale(1.2, 0.8, 1), m, 0, 0.35); put(g, ball(0.26), m, 0.28, 0.82); put(g, cone(0.1, 0.24, 8), 0xf07a2a, 0.6, 0.78, 0, 0, 0, -Math.PI / 2); put(g, cone(0.16, 0.3, 8), m, -0.5, 0.52, 0, 0, 0, 0.9); for (const z of [-0.15, 0.15]) put(g, ball(0.045), dark, 0.47, 0.9, z); break;
    case "mouse": put(g, ball(0.34).scale(1.4, 0.9, 1), m, 0, 0.34); for (const z of [-0.18, 0.18]) { put(g, cyl(0.16, 0.16, 0.05), 0xf0a0b0, 0.2, 0.68, z, Math.PI / 2); put(g, ball(0.045), dark, 0.42, 0.44, z * 0.6); } put(g, ring(0.14, 0.04), au, -0.05, 0.82); put(g, cyl(0.02, 0.03, 0.6, 6), 0xf0a0b0, -0.7, 0.3, 0, 0, 0, 1.3); break;
    case "mitten": put(g, pill(0.3, 0.35), m, 0, 0.62); put(g, pill(0.11, 0.2), m, 0.36, 0.55, 0, 0, 0, -0.6); put(g, cyl(0.27, 0.3, 0.22), 0xffffff, 0, 0.14); break;
    case "globe": put(g, cyl(0.4, 0.5, 0.25), wood, 0, 0.12); put(g, ball(0.48, 24, 18), glass, 0, 0.66); put(g, new THREE.SphereGeometry(0.4, 18, 6, 0, 6.3, 2, 1.2), 0xffffff, 0, 0.62); put(g, cone(0.14, 0.34, 8), 0x3d7a5c, -0.1, 0.65); put(g, pill(0.05, 0.06), 0xd9643a, 0.14, 0.58); break;
    case "scroll": put(g, box(0.85, 0.75, 0.04), m, 0, 0.55); for (const y of [0.16, 0.95]) put(g, cyl(0.08, 0.08, 1.05), wood, 0, y, 0, 0, 0, Math.PI / 2); for (const [x, y] of [[-0.25, 0.7], [-0.05, 0.55], [0.15, 0.62]]) put(g, ball(0.04), 0xc0392b, x, y, 0.03); put(g, box(0.16, 0.04, 0.06), 0xc0392b, 0.28, 0.4, 0.02, 0, 0, 0.8); put(g, box(0.16, 0.04, 0.06), 0xc0392b, 0.28, 0.4, 0.02, 0, 0, -0.8); break;
    case "candle": put(g, cyl(0.42, 0.48, 0.1), au, 0, 0.05); put(g, cyl(0.17, 0.19, 0.75), m, 0, 0.45); put(g, cone(0.09, 0.28, 10), glowMat(0xffc04a, 1.2), 0, 0.98); break;
    case "sheep": g.add(sheepModel()); g.children[0].scale.setScalar(0.62); break;
    case "moon": put(g, ball(0.5, 24, 18), mat(c, { emissive: c, emissiveIntensity: 0.5 }), 0, 0.5); for (const [x, y, z] of [[0.2, 0.7, 0.38], [-0.2, 0.45, 0.43], [0.1, 0.25, 0.4]]) put(g, ring(0.09, 0.025), 0xd9c68a, x, y, z); break;
    case "shoe": put(g, pill(0.24, 0.5), m, 0.05, 0.2, 0, 0, 0, Math.PI / 2); put(g, lathe([0.24, 0], [0.26, 0.3], [0.22, 0.34]), m, -0.25, 0.22); put(g, ball(0.13), 0xf0e0d0, 0.38, 0.42); break;
    case "medal": for (const x of [-0.16, 0.16]) put(g, box(0.2, 0.6, 0.04), x < 0 ? 0xc0392b : 0x2f6f9f, x, 0.95, -0.03, 0, 0, x * 1.4); put(g, cyl(0.38, 0.38, 0.1, 28), c === 0xffc53d ? au : m, 0, 0.42, 0, Math.PI / 2); put(g, starShape, au, 0, 0.42, 0.05, Math.PI / 2).scale.setScalar(0.65); break;
    case "bone": put(g, cyl(0.12, 0.12, 0.75), m, 0, 0.45, 0, 0, 0, 1.1); for (const s of [-1, 1]) for (const q of [-0.12, 0.12]) put(g, ball(0.17), m, s * 0.36 - q * 0.4, 0.45 - s * 0.18 + q, 0); break;
    case "spoon": put(g, ball(0.24).scale(1, 1.3, 0.35), m, 0, 0.95); put(g, cyl(0.045, 0.07, 0.75, 8), m, 0, 0.36); break;
    case "picture": put(g, box(1, 0.9, 0.08), au, 0, 0.5); put(g, box(0.82, 0.72, 0.1), 0x3a5a4a, 0, 0.5); put(g, ball(0.22).scale(1.25, 0.9, 0.3), m, -0.05, 0.5, 0.06); put(g, cyl(0.05, 0.05, 0.22, 8), paper, 0.28, 0.6, 0.08, 0, 0, -1); break;
    case "eye": put(g, ball(0.5, 28, 20), 0xfff8ea, 0, 0.5); put(g, new THREE.SphereGeometry(0.51, 24, 8, 0, 6.3, 0, 0.55), m, 0, 0.5, 0, Math.PI / 2); put(g, new THREE.SphereGeometry(0.52, 20, 6, 0, 6.3, 0, 0.28), dark, 0, 0.5, 0, Math.PI / 2); break;
    case "key": put(g, ring(0.2, 0.07), m, 0, 0.95); put(g, cyl(0.06, 0.06, 0.75, 10), m, 0, 0.4); for (const y of [0.1, 0.27]) put(g, box(0.25, 0.09, 0.08), m, 0.14, y); break;
    case "bell": put(g, lathe([0, 0.9], [0.15, 0.86], [0.25, 0.5], [0.45, 0.18], [0.42, 0.14]), m); put(g, ball(0.12), dark, 0, 0.16); put(g, ring(0.1, 0.035), m, 0, 0.98); break;
    case "giant": put(g, pill(0.2, 0.5), 0x2f8f8a, 0, 0.24, 0, 0, 0, Math.PI / 2); put(g, ball(0.2), m, 0.5, 0.34); put(g, ball(0.09), 0xe56a54, 0.55, 0.46, 0.12); put(g, ball(0.15).scale(1.3, 0.8, 1), 0xe2702a, 0.38, 0.28, 0.06); put(g, box(1.3, 0.08, 0.6), 0xc8453f, 0, 0.04); break;
  }
  return fuse(g);
}

// ---------- animals: they look along +z, feet at y = 0 ----------
const legs = (g: G, c: THREE.Material | number, x: number, z: number, h: number, r: number) => [[x, z], [-x, z], [x, -z], [-x, -z]].map(([a, b]) => { const p = grp(); p.position.set(a, h, b); g.add(p); put(p, pill(r, h - r), c, 0, -h / 2, 0); return p; });
export interface Animal extends THREE.Group { userData: { legs: THREE.Group[]; head: THREE.Group; tail: THREE.Object3D } }
const animal = (g: G, l: THREE.Group[], head: THREE.Group, tail: THREE.Object3D) => { g.userData = { legs: l, head, tail }; fuse(g, [tail]); return g as unknown as Animal; };
export function ratModel(o: { gold?: boolean; cape?: boolean; crown?: boolean; king?: boolean } = {}): Animal {
  const g = grp(), fur = o.gold ? gold() : mat(o.king ? 0x6a5a78 : 0x9a8f92), pink = 0xf0a0a8;
  put(g, ball(0.24).scale(0.85, 0.85, 1.35), fur, 0, 0.3, -0.05); const l = legs(g, pink, 0.12, 0.16, 0.16, 0.045), head = grp(); head.position.set(0, 0.42, 0.3); g.add(head);
  put(head, ball(0.17).scale(0.9, 0.9, 1.25), fur); put(head, ball(0.05), pink, 0, -0.02, 0.22);
  for (const x of [-0.12, 0.12]) { put(head, ball(0.1).scale(1, 1, 0.35), pink, x, 0.15, -0.05); put(head, ball(0.035), 0x181018, x * 0.65, 0.06, 0.15); }
  const tail = grp(); tail.position.set(0, 0.28, -0.35); g.add(tail); put(tail, cyl(0.015, 0.035, 0.6, 6), pink, 0, 0.05, -0.28, -1.35);
  if (o.cape || o.king) put(g, cone(0.3, 0.55, 12), 0xb02a48, 0, 0.36, -0.18, 1.2).scale.set(1, 1, 0.5);
  if (o.crown || o.king) { put(head, cyl(0.1, 0.09, 0.07, 12), gold(), 0, 0.19); for (let i = 0; i < 5; i++) put(head, cone(0.03, 0.1, 5), gold(), Math.cos(i * 1.26) * 0.085, 0.27, Math.sin(i * 1.26) * 0.085); }
  if (o.king) g.scale.setScalar(1.9);
  return animal(g, l, head, tail);
}
export function dogModel(): Animal {
  const g = grp(), fur = mat(0xd9a05a), white = mat(0xfff2dc), brown = mat(0x8a5230);
  put(g, pill(0.62, 1.1), fur, 0, 1.45, 0, Math.PI / 2); put(g, ball(0.55).scale(1, 1.1, 0.8), white, 0, 1.35, 0.75); put(g, ball(0.4).scale(1, 0.5, 1), brown, 0.2, 2, -0.3);
  const l = legs(g, fur, 0.36, 0.62, 1.05, 0.19); for (const p of l) put(p, ball(0.23).scale(1, 0.7, 1.25), white, 0, -0.95, 0.07);
  const head = grp(); head.position.set(0, 2.25, 1.1); g.add(head);
  put(head, ball(0.55), fur); put(head, ball(0.34).scale(1, 0.8, 1.15), white, 0, -0.16, 0.46); put(head, ball(0.13), 0x201418, 0, -0.02, 0.84); put(head, ball(0.19).scale(1, 0.25, 1.5), 0xe8607a, 0, -0.36, 0.62);
  for (const x of [-0.5, 0.5]) { put(head, pill(0.17, 0.5), brown, x, -0.05, -0.02, 0, 0, x * 0.5); put(head, ball(0.1), 0x181018, x * 0.42, 0.16, 0.45); put(head, ball(0.03), 0xffffff, x * 0.42 + 0.03, 0.2, 0.54); }
  put(g, ring(0.48, 0.09), 0xc0392b, 0, 1.85, 0.88, 0.9); put(g, cyl(0.16, 0.16, 0.06), gold(), 0, 1.5, 1.28, Math.PI / 2 - 0.3);
  const tail = grp(); tail.position.set(0, 1.75, -1); g.add(tail); put(tail, pill(0.12, 0.7), fur, 0, 0.35, -0.2, -0.5); put(tail, ball(0.16), white, 0, 0.75, -0.42);
  return animal(g, l, head, tail);
}
export function sheepModel(level = 1): Animal {
  const g = grp(), wool = level >= 20 ? gold() : mat(0xfaf6ee, { roughness: 1 }), dark = mat(0x3a303c);
  put(g, ball(0.42).scale(1, 0.95, 1.25), wool, 0, 0.72); for (let i = 0; i < 16; i++) { const a = i * 2.4, y = -0.7 + (i / 15) * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y * 0.8)); put(g, ball(0.19, 10, 8), wool, Math.cos(a) * 0.36 * r, 0.74 + y * 0.34, Math.sin(a) * 0.46 * r); }
  const l = legs(g, dark, 0.2, 0.28, 0.42, 0.07), head = grp(); head.position.set(0, 0.98, 0.58); g.add(head);
  put(head, ball(0.2).scale(0.9, 1.1, 1.15), dark); put(head, ball(0.17, 10, 8), wool, 0, 0.19, -0.06); for (const x of [-0.2, 0.2]) { put(head, ball(0.1).scale(1.4, 0.5, 0.7), dark, x * 1.1, 0.06, -0.05); put(head, ball(0.065), 0xffffff, x * 0.45, 0.06, 0.17); put(head, ball(0.032), 0x101010, x * 0.45, 0.06, 0.225); }
  if (level >= 5) put(g, ball(0.09), gold(), 0, 0.66, 0.72); if (level >= 10) for (const x of [-0.1, 0.1]) put(g, cone(0.09, 0.2, 4), 0xd8443a, x, 0.78, 0.7, 0, 0, x > 0 ? 1.57 : -1.57);
  const tail = put(g, ball(0.11), wool, 0, 0.8, -0.6); return animal(g, l, head, tail);
}
export function gait(a: Animal, phase: number, amount: number) {
  a.userData.legs.forEach((p, i) => { p.rotation.x = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.75 * amount; });
  a.userData.head.rotation.x = Math.sin(phase * 2) * 0.07 * amount; a.userData.tail.rotation.y = Math.sin(phase * 1.7 + 1) * 0.5;
}
