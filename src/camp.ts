// Mushroom, kite, cannon and balloon: shortcuts the crew leaves on every giant.
import * as THREE from "three";
import { CAMP } from "../shared/camp.ts";
import { MOVE } from "../shared/config.ts";
import { fuse } from "./fuse.ts";
import { worldSdf, toNow, toRest, onGiant } from "./giant.ts";
import { glowMat, halo, mat, scene } from "./scene.ts";

const mesh = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, typeof m === "number" ? mat(m) : m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const cyl = (a: number, b: number, h: number, n = 16) => new THREE.CylinderGeometry(a, b, h, n), ball = (r: number) => new THREE.SphereGeometry(r, 20, 14);
function model(i: number) {
  const g = new THREE.Group(), cap = new THREE.Group(); g.add(cap); g.userData.cap = cap;
  if (i === 0) {
    mesh(g, cyl(0.42, 0.62, 0.7), 0xfbf0d8, 0, 0.35); mesh(cap, new THREE.SphereGeometry(1.35, 28, 12, 0, 6.2832, 0, 1.5708).scale(1, 0.55, 1), 0xe0463a, 0, 0.62); mesh(cap, cyl(1.34, 1.1, 0.14, 28), 0xf3dfc0, 0, 0.58);
    for (let k = 0; k < 7; k++) mesh(cap, ball(0.2).scale(1, 0.45, 1), 0xfff4e0, Math.cos(k * 0.9) * 0.85, 1.12 - 0, Math.sin(k * 0.9) * 0.85); mesh(cap, ball(0.3).scale(1, 0.4, 1), 0xfff4e0, 0, 1.36);
  } else if (i === 1) {
    mesh(g, cyl(0.08, 0.11, 2.6, 7), 0x6b4a3c, 0, 1.3); mesh(g, cyl(0.04, 0.04, 0.9, 6), 0xd9b878, 0.35, 2.45, 0, 0, 0, 1.57);
    const k = new THREE.Shape(); k.moveTo(0, 1); k.lineTo(0.72, 0.2); k.lineTo(0, -1); k.lineTo(-0.72, 0.2); cap.position.set(0.9, 3.5, 0);
    for (const [s, c] of [[1, 0xe0584a], [0.62, 0xffe08a], [0.32, 0x3f9f97]] as const) mesh(cap, new THREE.ExtrudeGeometry(k, { depth: 0.03, bevelEnabled: false }).scale(s, s, 1), mat(c, { side: THREE.DoubleSide }), 0, 0, (1 - s) * 0.08);
    for (let n = 0; n < 5; n++) mesh(cap, new THREE.ConeGeometry(0.12, 0.3, 4), [0x3f9f97, 0xffe08a][n % 2], Math.sin(n) * 0.16, -1.25 - n * 0.33, 0, 0, 0, n);
  } else if (i === 2) {
    const wood = mat(0x8a5a34), iron = mat(0x3c4258, { roughness: 0.45 }), au = mat(0xffc53d, { roughness: 0.35 });
    for (const x of [-0.62, 0.62]) { mesh(g, new THREE.TorusGeometry(0.5, 0.12, 8, 20), wood, x, 0.55, 0, 0, Math.PI / 2); for (let n = 0; n < 4; n++) mesh(g, cyl(0.045, 0.045, 1, 6), wood, x, 0.55, 0, n * 0.785); }
    mesh(g, new THREE.BoxGeometry(0.9, 0.35, 1.7), wood, 0, 0.6, -0.1); cap.position.set(0, 0.95, 0); cap.rotation.x = 0.85; mesh(cap, cyl(0.62, 0.52, 2.1, 22), iron, 0, 0.6); for (const y of [-0.35, 0.6, 1.55]) mesh(cap, new THREE.TorusGeometry(0.62 - (y < 0 ? 0.06 : 0), 0.08, 8, 24), au, 0, y, 0, Math.PI / 2); mesh(cap, ball(0.5), iron, 0, -0.45); mesh(cap, cyl(0.5, 0.5, 0.04, 20), 0xd8443a, 0, 1.63);
    for (let n = 0; n < 5; n++) mesh(cap, ball(0.1), 0xfff4e0, Math.cos(n * 1.257) * 0.6, 1.1, Math.sin(n * 1.257) * 0.6);
  } else {
    cap.position.set(0, 3.1, 0); for (let n = 0; n < 8; n++) mesh(cap, new THREE.SphereGeometry(1.15, 5, 16, (n * Math.PI) / 4, Math.PI / 4).scale(1, 1.15, 1), n % 2 ? 0xfff0d2 : 0xe0637f); for (let n = 0; n < 4; n++) mesh(cap, cyl(0.02, 0.02, 1.6, 4), 0xd9b878, Math.cos(n * 1.571) * 0.42, -1.7, Math.sin(n * 1.571) * 0.42, Math.sin(n * 1.571) * 0.3, 0, -Math.cos(n * 1.571) * 0.3);
    mesh(cap, cyl(0.42, 0.34, 0.5, 14), 0xb98f5c, 0, -2.6); mesh(cap, new THREE.TorusGeometry(0.42, 0.06, 6, 18), 0x8a5a34, 0, -2.35, 0, Math.PI / 2); mesh(cap, ball(0.16), glowMat(0xffc45e, 1.2), 0, -1.35);
  }
  fuse(g); const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.62, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9ff0c0, transparent: true, opacity: 0.6, depthWrite: false })); ring.position.y = 0.12; g.add(ring); const h = halo(0x9ff0c0, 4, 0.22); h.position.y = 1; g.add(h); return g;
}
const pads = CAMP.map((_, i) => { const g = model(i); g.visible = false; scene.add(g); return { g, rest: new THREE.Vector3(), to: new THREE.Vector3(), rides: false, toRides: false, used: 9 }; });
let built = 0;
const drop = (x: number, z: number, out: THREE.Vector3) => { out.set(x, 34, z); for (let i = 0; i < 400; i++) { const d = worldSdf(out.x, out.y, out.z); if (d < 0.02) break; out.y -= Math.max(0.01, d * 0.6); } return out; };
export function setCamp(n: number) {
  built = n; CAMP.forEach((b, i) => { const p = pads[i]; drop(...b.from, p.rest); drop(...b.to, p.to); p.rides = onGiant(p.rest); p.toRides = onGiant(p.to); p.g.visible = i < n; p.g.rotation.y = Math.atan2(b.to[0] - b.from[0], b.to[1] - b.from[1]); if (p.rides) { toRest(p.rest, p.rest); } if (p.toRides) toRest(p.to, p.to); });
}
export const hideCamp = () => pads.forEach((p) => { p.g.visible = false; });
const _v = new THREE.Vector3(), _a = new THREE.Vector3();
export const campAt = (i: number) => pads[i].g.position;
export function drawCamp(t: number, dt: number) {
  pads.forEach((p, i) => { if (i >= built) return; p.g.visible = true; if (p.rides) toNow(p.rest, p.g.position); else p.g.position.copy(p.rest); p.used += dt; const c = p.g.userData.cap as THREE.Group, k = Math.exp(-p.used * 5) * Math.cos(p.used * 26);
    if (i === 0) c.scale.set(1 + k * 0.25, 1 - k * 0.55, 1 + k * 0.25); else if (i === 1) c.rotation.set(Math.sin(t * 1.4) * 0.15, 0, Math.sin(t * 2.1) * 0.25); else if (i === 2) c.position.y = 0.95 - k * 0.25; else c.position.y = 3.1 + Math.sin(t * 1.1) * 0.18; });
}
/** Stepping on one sends you off: where to land and how fast to leave. */
export function board(pos: THREE.Vector3): { i: number; v: THREE.Vector3; secs: number } | null {
  for (let i = 0; i < built; i++) {
    const p = pads[i]; if (p.used < 1.2 || p.g.position.distanceTo(pos) > 1.35) continue;
    p.used = 0; return { i, ...flight(i, pos) };
  }
  return null;
}
export function flight(i: number, pos: THREE.Vector3) {
  const p = pads[i], secs = CAMP[i].secs, to = p.toRides ? toNow(p.to, _v) : _v.copy(p.to);
  const v = _a.copy(to).setY(to.y + MOVE.radius + 0.5).sub(pos).divideScalar(secs).clone(); v.y += (MOVE.gravity * secs) / 2; return { v, secs };
}
