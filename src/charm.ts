// What makes the meadow a storybook: his bedside things, the bubble on his nose, and everybody who lives on him.
import * as THREE from "three";
import { fuse, scrap } from "./fuse.ts";
import { HEAD_FWD, PALETTES, ROCKS, headToWorld, setPose, pose, toNow, worldNormal, worldSdf } from "./giant.ts";
import { glowMat, halo, head, mat, scene, shown } from "./scene.ts";

type G = THREE.Group;
const V = (x: number, y: number) => new THREE.Vector2(x, y);
const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(g, typeof m === "number" ? mat(m) : m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o;
};
const ball = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 22, 16).scale(x, y, z), cyl = (a: number, b: number, h: number, n = 24) => new THREE.CylinderGeometry(a, b, h, n), ring = (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 9, 30, arc);

// ---------- beside his bed: the same places as the rocks that are solid ----------
function teddy(): G {
  const g = new THREE.Group(), fur = mat(0xb9793f, { roughness: 1 }), pale = mat(0xf0cf9c, { roughness: 1 }), ink = mat(0x2a1a18, { roughness: 0.3 }), bow = mat(0xd8443a);
  put(g, ball(1.35, 1, 1.08, 0.95), fur, 0, 1.25); put(g, ball(0.95, 1, 1.05, 0.5), pale, 0, 1.25, 0.92);
  put(g, ball(1.05, 1.08, 0.98, 0.98), fur, 0, 3.15, 0.1); put(g, ball(0.48, 1.1, 0.8, 0.8), pale, 0, 2.9, 1);
  put(g, ball(0.17, 1.3, 0.9, 0.9), ink, 0, 3.08, 1.38); for (const s of [-1, 1]) {
    put(g, ball(0.42, 1, 1, 0.55), fur, s * 0.85, 3.95, 0); put(g, ball(0.26, 1, 1, 0.5), pale, s * 0.85, 3.95, 0.16); put(g, ball(0.13), ink, s * 0.4, 3.35, 1.02);
    put(g, ball(0.5, 0.85, 1.5, 0.85), fur, s * 1.35, 1.75, 0.35, -0.3, 0, s * 0.7); put(g, ball(0.58, 1, 1, 1.5), fur, s * 0.95, 0.5, 1.15, 0, s * 0.35); put(g, ball(0.4, 1, 1, 0.3), pale, s * 1.24, 0.55, 1.98, 0, s * 0.35);
    put(g, ball(0.32, 1.3, 0.8, 0.5), bow, s * 0.36, 2.3, 1.08, 0, 0, s * 0.3);
  }
  put(g, ball(0.16), bow, 0, 2.3, 1.2); put(g, ring(0.12, 0.03, Math.PI), ink, 0, 2.84, 1.38, 0, 0, Math.PI);
  put(g, new THREE.BoxGeometry(0.5, 0.5, 0.06), 0x3b8f97, 0.35, 1.15, 1.38, -0.05, 0.25, 0.2); return g;
}
function cocoa(): G {
  const g = new THREE.Group(), cup = mat(0x3f86a0, { roughness: 0.45 }), cream = mat(0xfff3dc);
  put(g, new THREE.LatheGeometry([V(0, 0.05), V(1.8, 0.05), V(2.1, 0.4), V(2.25, 2.6), V(2.1, 2.66), V(1.98, 2.3), V(0, 2.3)], 36), cup); put(g, ring(0.85, 0.24), cup, 2.55, 1.35);
  for (const y of [0.55, 2.35]) put(g, ring(2.13 + y * 0.045, 0.07), cream, 0, y, 0, Math.PI / 2);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; put(g, ball(0.24, 1, 1, 0.35), cream, Math.sin(a) * 2.18, 1.4, Math.cos(a) * 2.18, 0, a); }
  put(g, cyl(1.98, 1.98, 0.05, 32), mat(0x6b3a22, { roughness: 0.35 }), 0, 2.36); for (const [x, z, r] of [[0.5, 0.4, 0.3], [-0.6, 0.2, 1.1], [0, -0.7, 2]]) put(g, new THREE.BoxGeometry(0.7, 0.55, 0.7), cream, x, 2.5, z, 0.2, r, 0.15);
  return g;
}
function books(): G {
  const g = new THREE.Group(), page = mat(0xf6ead0); let y = 0;
  for (const [c, w, d, h, r] of [[0x9c3a3a, 5.4, 4, 0.8, 0.1], [0x3a7f6a, 5, 3.7, 0.7, -0.12], [0x4a5fa8, 4.5, 3.4, 0.62, 0.2], [0xd99a3a, 3.8, 3, 0.5, -0.05]] as const) {
    const b = new THREE.Group(); b.position.y = y; b.rotation.y = r; g.add(b); y += h; const m = mat(c);
    put(b, new THREE.BoxGeometry(w, 0.1, d), m, 0, 0.05); put(b, new THREE.BoxGeometry(w, 0.1, d), m, 0, h - 0.05); put(b, new THREE.BoxGeometry(w - 0.25, h - 0.2, d - 0.25), page, 0.02, h / 2); put(b, cyl(h / 2, h / 2, d, 14), m, -w / 2, h / 2, 0, Math.PI / 2);
    for (const z of [-0.8, 0.8]) put(b, cyl(h / 2 + 0.02, h / 2 + 0.02, 0.14, 14), 0xf0c04a, -w / 2, h / 2, z, Math.PI / 2);
  }
  // a candle stub on top, burning low
  put(g, cyl(0.85, 0.95, 0.12), 0xd9a441, 0.3, y + 0.06); put(g, cyl(0.38, 0.42, 1), 0xfff3dc, 0.3, y + 0.55); put(g, ball(0.12), 0xfff3dc, 0.66, y + 0.75, 0.1); return g;
}
function yarn(c: number): G {
  const g = new THREE.Group(), m = mat(c, { roughness: 1 }), d = mat(new THREE.Color(c).multiplyScalar(0.72).getHex(), { roughness: 1 }); put(g, ball(1.72), d, 0, 1.6);
  for (let i = 0; i < 22; i++) { const o = put(g, ring(1.7 - (i % 4) * 0.05, 0.13), i % 3 ? m : d, 0, 1.6); o.rotation.set(i * 1.3, i * 0.7, i * 2.1); }
  for (let i = 0; i < 12; i++) put(g, new THREE.CapsuleGeometry(0.12, 0.62, 4, 8), m, 1.5 + i * 0.5, 0.13, 1 + Math.sin(i * 0.9) * 0.7, Math.PI / 2, 0, 1.57 + Math.cos(i * 0.9) * 0.9);
  for (const s of [-1, 1]) { put(g, cyl(0.09, 0.09, 4.6, 8), 0xd9b27a, s * 0.3, 2.4, 0, 0.25, 0, s * 0.55); put(g, ball(0.24), 0xe0584a, s * -0.95, 4.35, 0.55); } return g;
}
let bedside: G | null = null, flame: THREE.Sprite | null = null, steam: THREE.Sprite[] = [];
const wisp = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

// ---------- on him ----------
interface Rider { o: THREE.Object3D; rest: THREE.Vector3; n: THREE.Vector3; turn: number; tick?: (o: THREE.Object3D, t: number, awake: boolean) => void }
let riders: Rider[] = [];
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const on = (x: number, z: number, o: THREE.Object3D, turn = 0, size = 1, tick?: Rider["tick"]) => {
  const p = new THREE.Vector3(x, 34, z); for (let i = 0; i < 300; i++) { const d = worldSdf(p.x, p.y, p.z); if (d < 0.02) break; p.y -= d * 0.6; }
  o.scale.setScalar(size); scene.add(o); riders.push({ o, rest: p, n: worldNormal(p.x, p.y, p.z, new THREE.Vector3()), turn, tick });
};
function bird(c: number): G {
  const g = new THREE.Group(), b = new THREE.Group(), m = mat(c); put(g, ring(0.62, 0.2), 0x8a6238, 0, 0.16, 0, Math.PI / 2); put(g, ring(0.52, 0.16), 0xb08a52, 0, 0.3, 0, Math.PI / 2, 0.2); for (let i = 0; i < 16; i++) put(g, cyl(0.02, 0.02, 0.6, 4), i % 2 ? 0xc9a468 : 0x7a5632, Math.cos(i * 0.4) * 0.66, 0.22 + (i % 3) * 0.06, Math.sin(i * 0.4) * 0.66, 1.4, -i * 0.4, 0.3);
  put(b, ball(0.42, 1, 0.9, 1.1), m, 0, 0.5); put(b, ball(0.28), m, 0, 0.92, 0.24); put(b, ball(0.3, 1, 0.8, 0.7), 0xfff0d2, 0, 0.46, 0.22); put(b, new THREE.ConeGeometry(0.07, 0.2, 8), 0xf0a030, 0, 0.9, 0.56, Math.PI / 2);
  for (const s of [-1, 1]) { put(b, ring(0.05, 0.014, Math.PI), 0x2a1a18, s * 0.12, 0.96, 0.49, 0, s * 0.4, Math.PI); put(b, ball(0.25, 0.3, 0.7, 1), mat(new THREE.Color(c).multiplyScalar(0.75).getHex()), s * 0.4, 0.55, -0.05); }
  put(b, new THREE.ConeGeometry(0.16, 0.5, 8).scale(1, 1, 0.3), m, 0, 0.6, -0.55, -1.9); fuse(b); g.add(b); g.userData.b = b; return g;
}
function sprout(c: number, kind: number): G {
  const g = new THREE.Group();
  if (kind) for (const [x, z, s] of [[0, 0, 1], [0.42, 0.2, 0.62], [-0.3, 0.34, 0.5], [0.1, -0.4, 0.7]]) { put(g, cyl(0.1 * s, 0.14 * s, 0.6 * s, 9), 0xf6ead0, x, 0.28 * s, z); put(g, new THREE.SphereGeometry(0.36 * s, 18, 9, 0, Math.PI * 2, 0, 1.65), c, x, 0.5 * s, z); for (let i = 0; i < 5; i++) put(g, ball(0.05 * s, 1, 0.5, 1), 0xfff4e0, x + Math.cos(i * 1.3) * 0.22 * s, (0.75 - (i % 2) * 0.05) * s, z + Math.sin(i * 1.3) * 0.22 * s); }
  else for (let k = 0; k < 6; k++) { const x = Math.cos(k * 2.4) * k * 0.13, z = Math.sin(k * 2.4) * k * 0.13, h = 0.45 + (k % 3) * 0.14; put(g, cyl(0.022, 0.03, h, 5), 0x5d9a4a, x, h / 2, z); put(g, ball(0.085, 1, 0.7, 1), 0xffd65a, x, h, z); for (let i = 0; i < 6; i++) put(g, ball(0.09, 1, 0.35, 1.5), c, x + Math.sin(i * 1.05) * 0.14, h, z + Math.cos(i * 1.05) * 0.14, 0, i * 1.05); put(g, ball(0.12, 1.5, 0.3, 0.8), 0x5d9a4a, x + 0.1, 0.1, z); }
  return g;
}
function ladybird(): G { const g = new THREE.Group(); put(g, ball(0.3, 1, 0.7, 1.15), 0xe0362c, 0, 0.16); put(g, ball(0.17), 0x2a1a22, 0, 0.16, 0.32); put(g, new THREE.BoxGeometry(0.025, 0.3, 0.62), 0x2a1a22, 0, 0.24, 0); for (const [x, z] of [[0.15, 0.1], [-0.15, 0.1], [0.14, -0.14], [-0.14, -0.14]]) put(g, ball(0.06, 1, 0.6, 1), 0x2a1a22, x, 0.32, z); return g; }
const wing = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.15, 0.55, 0.62, 0.55, 0.52, 0.12); s.bezierCurveTo(0.7, -0.1, 0.35, -0.5, 0, -0.06); return new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2); })();
const butterflies = Array.from({ length: 9 }, (_, i) => {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: [0xffb347, 0x7fd0ff, 0xff8fc0][i % 3], emissive: [0xffb347, 0x7fd0ff, 0xff8fc0][i % 3], emissiveIntensity: 0.35, side: THREE.DoubleSide }), a = new THREE.Mesh(wing, m), b = new THREE.Mesh(wing, m); b.scale.x = -1; g.add(a, b); put(g, ball(0.04, 1, 1, 5), 0x2a1a22); g.scale.setScalar(0.75); scene.add(g);
  return { g, a, b, c: new THREE.Vector3([9, -9, 19, 4, -14, 12, -4, 21, 0][i], [9, 11, 2.5, 17, 4, 5, 13, 3, 19][i], [12, 8, 14, -4, 20, -14, 22, 24, -12][i]), s: i * 1.7 };
});

// ---------- the bubble on his nose ----------
const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: "varying vec3 n,v; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }",
  fragmentShader: "varying vec3 n,v; void main(){ float f=1.-abs(dot(normalize(n),v)); vec3 c=mix(vec3(.55,.85,1.),vec3(1.,.7,.95),.5+.5*sin(n.y*4.+n.x*3.)); float s=smoothstep(.9,.96,dot(normalize(n),normalize(vec3(-.45,.6,.66))))+.6*smoothstep(.965,.985,dot(normalize(n),normalize(vec3(.5,-.35,.8)))); gl_FragColor=vec4(c*(.7+.6*f)+s,.12+.72*pow(f,2.2)+s*.8); }" }));
head.add(bubble); const nostril = headToWorld(1.1, -1.2, 9.4); let size = 0.2, popped = 0;
const plaster = new THREE.Group(); { const p = mat(0xf7cfa0), q = mat(0xe0a878); for (const r of [0.75, -0.75]) { put(plaster, new THREE.CapsuleGeometry(0.34, 1.5, 4, 12).scale(1, 1, 0.3), p, 0, 0, 0, 0, 0, r); } put(plaster, new THREE.BoxGeometry(0.6, 0.6, 0.24), q, 0, 0, 0.02, 0, 0, 0.75); fuse(plaster); head.add(plaster); }

let dressed = -1;
function dress(g: number) {
  for (const r of riders) scrap(r.o); riders = []; const keep = { ...pose }; setPose({ breath: 0, roll: 0, legL: 0, legR: 0 });
  const p = PALETTES[g], flower = [0xfff4ea, 0xffb05a, 0xffe066, 0xbfe6ff, 0xf7f2e0, 0xb0f0ff][g], cap = [0xd8443a, 0xe08a3a, 0xe0637f, 0x5f8fd0, 0xc8a03a, 0x8a4fc0][g];
  on(-4.2, -7.2, bird([0x5fb0e0, 0xe0693a, 0xf0c04a, 0xf0f4ff, 0x6fae5a, 0xa070d8][g]), 0.5, 1.5, (o, t, awake) => { const b = o.userData.b as G; b.scale.y = 1 + Math.sin(t * 2.2) * 0.05; b.position.y = awake ? Math.abs(Math.sin(t * 16)) * 0.25 : 0; });
  for (const [x, z, k, s] of [[-7.8, 20.6, 0, 1.3], [8.2, 20.4, 1, 1.1], [-6.6, 2, 0, 1.1], [3.6, 11.8, 0, 1], [-12.4, 2, 1, 1], [11.2, 0.6, 0, 1.1], [-4.8, 14, 1, 1.2], [7, 29.5, 0, 1.1]]) { const o = sprout(k ? cap : flower, k); fuse(o); on(x, z, o, x * 3, s); }
  for (const [x, z] of [[6.4, 11.5], [-7, 23.6], [4.6, -0.6]]) on(x, z, fuse(ladybird()), x, 1.1, (o, t) => o.rotateY(Math.sin(t * 0.6 + x) * 1.4));
  setPose(keep);
  if (bedside) scrap(bedside); bedside = new THREE.Group(); scene.add(bedside);
  [cocoa(), teddy(), null, books(), yarn(p.legs)].forEach((o, i) => { if (!o) return; fuse(o); o.position.set(ROCKS[i].c[0], 0, ROCKS[i].c[2]); o.rotation.y = [0.5, 1.35, 0, -2.1, 0.4][i]; if (i === 1) o.scale.setScalar(1.05); bedside!.add(o); });
  flame = halo(0xffb04a, 2.6, 0.75); flame.position.set(30.2, 4.6, 10.2); bedside.add(flame); put(bedside, ball(0.16, 1, 1.9, 1), glowMat(0xffe08a, 1.3), 29.85, 4, 9.75).castShadow = false;
  steam = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wisp, transparent: true, depthWrite: false, opacity: 0.3 })); bedside!.add(s); return s; });
  plaster.visible = g === 0 || g === 4; headToWorld(4.3, 4.9, 6.2, plaster.position); { const q = plaster.position, o = worldNormal(q.x, q.y, q.z, _v); for (let i = 0; i < 60; i++) { const d = worldSdf(q.x, q.y, q.z); if (d < 0.05) break; q.addScaledVector(o, -Math.min(d, 0.4)); worldNormal(q.x, q.y, q.z, o); } plaster.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), o); }
}
/** breath 0..1, calm: how soundly he sleeps. Returns true in the moment the bubble bursts. */
export function drawCharm(t: number, dt: number, breath: number, calm: number): THREE.Vector3 | null {
  if (dressed !== shown.giant) dress(dressed = shown.giant);
  const awake = calm <= 0; let burst: THREE.Vector3 | null = null;
  if (awake && bubble.visible && size > 0.5) { burst = bubble.getWorldPosition(new THREE.Vector3()); popped = 1.5; }
  popped = Math.max(0, popped - dt); const want = popped || awake ? 0 : 0.35 + breath * 2.1; size = awake || popped ? 0 : size + (want - size) * Math.min(1, dt * 5);
  bubble.visible = size > 0.05; bubble.scale.set(size * (1 + Math.sin(t * 5) * 0.03), size * (1 + Math.cos(t * 5) * 0.03), size); bubble.position.copy(nostril).addScaledVector(HEAD_FWD, size * 0.9).addScaledVector(UP, size * 0.25);
  for (const r of riders) { toNow(r.rest, r.o.position); _v.copy(r.n).applyAxisAngle(_n.set(0, 0, 1), pose.roll); r.o.quaternion.copy(_q.setFromUnitVectors(UP, _v)); r.o.rotateY(r.turn); r.tick?.(r.o, t, awake); }
  for (const f of butterflies) { const a = t * 0.35 + f.s; f.g.position.set(f.c.x + Math.sin(a) * 4, f.c.y + Math.sin(a * 2.7) * 0.9 + Math.sin(t * 9 + f.s) * 0.08, f.c.z + Math.cos(a * 0.8) * 4); f.g.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a * 0.8)); const w = Math.sin(t * 13 + f.s) * 0.95; f.a.rotation.z = w; f.b.rotation.z = -w; }
  if (flame) flame.scale.setScalar(2.4 + Math.sin(t * 11) * 0.2 + Math.sin(t * 7.3) * 0.2);
  steam.forEach((s, i) => { const k = (t * 0.17 + i / 4) % 1; s.position.set(14 + Math.sin(k * 7 + i) * 0.7, 2.7 + k * 4, -24 + Math.cos(k * 5) * 0.4); s.scale.setScalar(1 + k * 2.4); s.material.opacity = Math.sin(k * Math.PI) * 0.28; });
  return burst;
}
const _n = new THREE.Vector3();
