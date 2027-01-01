// The thief's body is drawn from joint positions. Walking and climbing place the joints,
// and when the giant blows, the same joints become a ragdoll. Upgrades are worn, not just owned.
import * as THREE from "three";
import { MOVE } from "../shared/config.ts";
import { has, levelOf } from "../shared/economy.ts";
import type { Levels } from "../shared/economy.ts";
import { worldNormal, worldSdf } from "./giant.ts";
import { halo, mat } from "./scene.ts";
import { gold } from "./models.ts";
import { fuse } from "./fuse.ts";

export const COLORS = [0xe2572f, 0x2f9f8f, 0xe0a92c, 0x8a5fd0, 0xe0608f, 0x4a86d8];
const HIP = 0, CHEST = 1, HEAD = 2, HL = 3, HR = 4, FL = 5, FR = 6;
const UP = new THREE.Vector3(0, 1, 0);
const LINKS: [number, number, number, boolean][] = [
  [HIP, CHEST, 0.34, true], [CHEST, HEAD, 0.4, true], [HIP, HEAD, 0.7, true],
  [CHEST, HL, 0.52, false], [CHEST, HR, 0.52, false], [HIP, FL, 0.46, false], [HIP, FR, 0.46, false],
];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Matrix4();

/** What poses a thief: our own player, or one that came over the network. */
export interface Moves { mode: "walk" | "climb" | "air"; normal: THREE.Vector3; facing: number; vel: THREE.Vector3; sneaking: boolean; running: boolean; gliding: boolean; landed: number }

const frame = (o: THREE.Object3D, up: THREE.Vector3, fwd: THREE.Vector3) => {
  _r.crossVectors(up, fwd); if (_r.lengthSq() < 1e-5) return;
  _r.normalize(); const f = new THREE.Vector3().crossVectors(_r, up).normalize(); o.quaternion.setFromRotationMatrix(_m.makeBasis(_r, up, f));
};

export class Thief {
  group = new THREE.Group();
  joints = Array.from({ length: 7 }, () => new THREE.Vector3());
  private last = Array.from({ length: 7 }, () => new THREE.Vector3());
  private up = UP.clone();
  private fwd = new THREE.Vector3(0, 0, 1);
  private phase = 0; private squash = 0; private time = 0; private blink = 2;
  ragdoll = false;
  private torso = new THREE.Group(); private head = new THREE.Group(); private sack = new THREE.Group();
  private limbs: THREE.Mesh[] = []; private ends: THREE.Group[] = []; private lids: THREE.Mesh[] = [];
  private cape: THREE.Mesh | null = null; private tails: THREE.Mesh[] = []; private napkin: THREE.Mesh;
  private worn = "";
  private color: number;
  hands = new THREE.Vector3();

  constructor(color: number) {
    this.color = color;
    this.group.add(this.torso, this.head, this.sack);
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); this.ends.push(g); this.group.add(g); }
    const np = new THREE.PlaneGeometry(2.1, 2.1, 8, 8).rotateX(-Math.PI / 2), p = np.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, -0.32 * (p.getX(i) ** 2 + p.getZ(i) ** 2)); np.computeVertexNormals();
    this.napkin = new THREE.Mesh(np, mat(0xfff4e4, { side: THREE.DoubleSide })); this.napkin.castShadow = true; this.napkin.visible = false; this.group.add(this.napkin);
    this.wear({});
  }

  wear(l: Levels) {
    const key = JSON.stringify(Object.keys(l).sort().map((k) => [k, Math.floor(levelOf(l, k) / 5), levelOf(l, k) > 0]));
    if (key === this.worn) return;
    this.worn = key;
    for (const g of [this.torso, this.head, this.sack, ...this.ends]) { g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); g.clear(); }
    for (const o of [...this.limbs, ...this.tails]) { this.group.remove(o); o.geometry.dispose(); }
    if (this.cape) { this.group.remove(this.cape); this.cape.geometry.dispose(); this.cape = null; }
    this.limbs = []; this.tails = []; this.lids = [];
    const at = (id: string, n: number) => has(l, id, n), au = gold(), all = at("touch", 20);
    const cloth = all ? au : mat(this.color, { roughness: 0.9 }), deep = all ? au : mat(new THREE.Color(this.color).multiplyScalar(0.62).getHex(), { roughness: 0.95 });
    const dark = mat(0x2a2638), skin = mat(0xf2bf98, { roughness: 0.75 }), hood = at("touch", 15) ? au : cloth;
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
    const sph = (r: number, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

    // body: pear shaped, with a belt
    const T = this.torso;
    add(T, new THREE.LatheGeometry([[0, -0.27], [0.15, -0.25], [0.24, -0.13], [0.245, 0], [0.2, 0.16], [0.13, 0.27], [0, 0.29]].map(([x, y]) => new THREE.Vector2(x, y)), 20), cloth);
    add(T, new THREE.TorusGeometry(0.243, 0.032, 8, 24), dark, 0, -0.07, 0, Math.PI / 2); add(T, new THREE.BoxGeometry(0.1, 0.09, 0.04), au, 0, -0.07, 0.25);
    if (at("padding", 15)) for (let i = 0; i < 3; i++) add(T, new THREE.TorusGeometry(0.235 - i * 0.025, 0.04, 8, 22), mat(0xe8dcc0), 0, 0.02 + i * 0.075, 0, Math.PI / 2);
    if (at("lullaby", 10)) { add(T, new THREE.BoxGeometry(0.13, 0.12, 0.09), mat(0x8a5fb0), 0.24, -0.1, 0.06); add(T, new THREE.CylinderGeometry(0.015, 0.015, 0.1, 6), au, 0.32, -0.06, 0.06, 0, 0, 1.2); }
    if (at("crowbar", 10)) { add(T, new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8), mat(0xd8302a, { roughness: 0.4 }), 0, 0.1, -0.22, 0, 0, 0.8); add(T, new THREE.TorusGeometry(0.07, 0.025, 6, 10, 2.4), mat(0xd8302a), 0.26, 0.31, -0.22); }
    // scarf
    const scarf = at("cloth", 20) ? au : mat(0xfbe6b8);
    add(T, new THREE.TorusGeometry(0.15, 0.065, 8, 20), scarf, 0, 0.25, 0, Math.PI / 2);
    for (let i = 0; i < 2; i++) { const t = add(this.group, new THREE.BoxGeometry(0.11, 0.34, 0.035).translate(0, -0.17, 0), scarf); this.tails.push(t); }

    // head
    const H = this.head;
    add(H, sph(0.25, 20, 16), skin, 0, 0, 0.02);
    add(H, new THREE.SphereGeometry(0.295, 22, 14, 0, Math.PI * 2, 0, 1.85), hood, 0, 0.015, -0.03, -0.62);
    add(H, new THREE.TorusGeometry(0.247, 0.045, 8, 26), hood, 0, 0.045, 0.085, -0.28);
    // round mouse ears on the hood
    for (const x of [-0.215, 0.215]) { add(H, sph(0.125, 16, 12).scale(1, 1.08, 0.42), hood, x, 0.265, -0.05, -0.12, x * 1.2, x * -0.8); add(H, sph(0.082, 14, 10).scale(1, 1.08, 0.3), mat(0xffb9b0), x * 1.01, 0.268, -0.008, -0.12, x * 1.2, x * -0.8); }
    add(H, sph(0.256, 20, 8).scale(1, 0.3, 1), dark, 0, 0.075, 0.028);
    add(H, sph(0.034).scale(1.2, 0.9, 1), mat(0xe8705f), 0, -0.045, 0.275); add(H, new THREE.TorusGeometry(0.045, 0.011, 6, 14, Math.PI), mat(0x7a2a2a), 0, -0.095, 0.255, 0.25, 0, Math.PI);
    for (const x of [-0.16, 0.16]) add(H, sph(0.05, 12, 8).scale(1, 0.72, 0.4), mat(0xff8f86), x, -0.07, 0.205, 0.2, x * 3.6);
    for (const x of [-0.095, 0.095]) {
      add(H, sph(0.088, 16, 12).scale(1, 1.18, 0.5), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), x, 0.06, 0.245); add(H, sph(0.055, 14, 10).scale(1, 1.2, 0.5), new THREE.MeshBasicMaterial({ color: 0x1a1018 }), x * 0.9, 0.055, 0.272);
      add(H, sph(0.02, 8, 6).scale(1, 1, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff }), x * 0.9 + 0.02, 0.085, 0.297); this.lids.push(add(H, sph(0.093, 12, 8).scale(1, 1.18, 0.6), dark, x, 0.06, 0.25));
    }
    if (at("pocket", 10)) for (let i = 0; i < 4; i++) add(H, sph(0.045, 8, 6).scale(1, 1, 0.4), mat(0x4fb85a, { emissive: 0x1f6a2a, emissiveIntensity: 0.4 }), -0.23 + Math.cos(i * 1.57) * 0.045, 0.16 + Math.sin(i * 1.57) * 0.045, 0.14);
    if (at("appraiser", 15)) { add(H, new THREE.TorusGeometry(0.095, 0.016, 8, 20), au, 0.095, 0.055, 0.3); add(H, new THREE.CylinderGeometry(0.006, 0.006, 0.24, 4), au, 0.18, -0.06, 0.27); }
    if (at("chance", 5)) { const f = add(H, new THREE.ConeGeometry(0.06, 0.42, 6).scale(1, 1, 0.3), at("chance", 15) ? au : mat(0x6fd0f0), 0.22, 0.28, -0.06, -0.4, 0, -0.5); f.castShadow = false; }
    if (at("nerves", 10)) H.add(halo(0x7fc8ff, 1.2, 0.22));

    // bag
    const bag = at("bag", 20) ? au : mat(at("bag", 15) ? 0x8c2f5a : at("cloth", 15) ? 0xd9b26a : 0xb98f5c, { roughness: at("cloth", 15) ? 0.35 : 1 });
    add(this.sack, sph(0.27, 18, 14).scale(1, 1.05, 0.95), bag); add(this.sack, new THREE.CylinderGeometry(0.07, 0.13, 0.14, 12), bag, 0, 0.3); add(this.sack, new THREE.TorusGeometry(0.08, 0.025, 6, 14), at("bag", 15) ? au : mat(0x6a4a2a), 0, 0.3, 0, Math.PI / 2);
    if (levelOf(l, "bag") >= 5) { add(this.sack, new THREE.BoxGeometry(0.17, 0.15, 0.02), mat(0xd8443a), 0.07, 0.02, -0.27, 0.05, 0.2, 0.2); add(this.sack, new THREE.BoxGeometry(0.13, 0.13, 0.02), mat(0x3f8fa8), -0.11, -0.09, -0.245, -0.2, -0.35, -0.3); }

    // arms, legs, gloves, boots
    const sleeve = at("arms", 5) ? stripes(this.color, 0xfff4e0) : cloth, thick = at("arms", 15) ? 1.45 : 1;
    for (let i = 0; i < 4; i++) this.limbs.push(add(this.group, i < 2 ? new THREE.CylinderGeometry(0.062 * thick, 0.07 * thick, 1, 10) : new THREE.CylinderGeometry(0.085, 0.07, 1, 10), i < 2 ? sleeve : at("feet", 10) ? mat(0xe03a30) : deep));
    const glove = at("touch", 5) ? au : at("gloves", 20) ? mat(0x6fe0ff, { emissive: 0x3fc0ff, emissiveIntensity: 0.9 }) : mat([0x3a344c, 0x8a5a34, 0x5c6470, 0xb03a48][Math.min(3, Math.floor(levelOf(l, "gloves") / 5))] ?? 0x3a344c);
    for (let i = 0; i < 2; i++) { const e = this.ends[i]; add(e, sph(0.085), glove); add(e, new THREE.CylinderGeometry(0.085, 0.075, 0.07, 12), glove, 0, 0.055); add(e, sph(0.04), glove, i ? -0.06 : 0.06, 0, 0.05); if (at("gloves", 10)) for (let k = -1; k < 2; k++) add(e, new THREE.ConeGeometry(0.02, 0.09, 6), mat(0xdfe6ee, { roughness: 0.2 }), k * 0.045, 0.01, 0.1, 1.5); }
    const bl = levelOf(l, "boots"), boot = bl >= 15 ? mat(0xffd0dc, { roughness: 1 }) : mat(bl >= 10 ? 0x6fa0b8 : bl >= 5 ? 0x7a8f5a : 0x4a3040);
    for (let i = 2; i < 4; i++) {
      const e = this.ends[i]; add(e, sph(0.11).scale(0.95, 0.75, 1.45), boot, 0, -0.005, 0.05); add(e, new THREE.CylinderGeometry(0.095, 0.1, 0.12, 12), boot, 0, 0.07, -0.02);
      if (bl >= 15) for (const x of [-0.04, 0.04]) add(e, sph(0.03).scale(0.9, 2.6, 0.6), boot, x, 0.14, 0.08, -0.5);
      if (bl >= 20) e.add(halo(0xffffff, 0.5, 0.35));
      if (at("feet", 20)) for (const x of [-1, 1]) add(e, new THREE.ConeGeometry(0.05, 0.24, 5).scale(1, 1, 0.35), mat(0xffffff), x * 0.11, 0.1, -0.1, -0.9, 0, x * -0.5);
    }
    if (at("cloak", 5)) {
      const g = new THREE.PlaneGeometry(0.62, 0.86, 6, 8).translate(0, -0.43, 0);
      this.cape = add(this.group, g, at("cloak", 15) ? starry() : mat(0x2b2144, { side: THREE.DoubleSide })) as THREE.Mesh;
    }
    // A touch of light of their own, so the smallest one in the picture is never lost in the dark.
    for (const g of [T, H, this.sack, ...this.ends, ...this.limbs, ...this.tails]) g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial && !m.emissive.getHex()) { m.emissive.copy(m.map ? new THREE.Color(0xffffff) : m.color); m.emissiveMap = m.map; m.emissiveIntensity = 0.17; } });
    for (const g of [T, H, this.sack, ...this.ends]) fuse(g, this.lids);
    (this.napkin.material as THREE.MeshStandardMaterial).map = at("glider", 10) ? checks() : null; (this.napkin.material as THREE.MeshStandardMaterial).needsUpdate = true;
  }

  pose(p: Moves, at: THREE.Vector3, dt: number, heavy: boolean, prying: boolean, cheer = 0) {
    const climb = p.mode === "climb";
    this.time += dt;
    const k = 1 - Math.exp(-dt * 16);
    if (climb) {
      this.up.lerp(_a.copy(UP).addScaledVector(p.normal, -UP.dot(p.normal)).normalize(), k).normalize();
      this.fwd.lerp(_a.copy(p.normal).negate(), k);
    } else {
      this.up.lerp(_a.copy(UP).addScaledVector(p.mode === "walk" ? p.normal : UP, 0.4).normalize(), k).normalize();
      this.fwd.lerp(_a.set(Math.sin(p.facing), 0, Math.cos(p.facing)), k);
    }
    this.fwd.addScaledVector(this.up, -this.fwd.dot(this.up)).normalize();
    const right = _b.crossVectors(this.up, this.fwd), speed = p.vel.length();
    this.phase += speed * dt * (climb ? 3.2 : 2.6);
    this.squash = Math.max(this.squash - dt * 5, Math.min(1, p.landed / 14));

    const amp = Math.min(1, speed / 3), s = Math.sin(this.phase), c = Math.cos(this.phase);
    const idle = (1 - amp) * Math.sin(this.time * 2.2) * 0.012;
    const low = (p.sneaking && !climb ? 0.13 : 0) + this.squash * 0.2;
    const lean = p.running ? 0.17 : p.sneaking ? 0.15 : 0.03;
    const bob = Math.abs(c) * 0.06 * amp + idle + Math.abs(Math.sin(this.time * 9)) * 0.12 * cheer;
    const base = _a.copy(at).addScaledVector(climb ? p.normal : this.up, climb ? -0.1 : -MOVE.radius);
    if (climb) base.addScaledVector(this.up, -0.45);
    const set = (i: number, x: number, y: number, z: number) =>
      this.joints[i].copy(base).addScaledVector(right, x).addScaledVector(this.up, y).addScaledVector(this.fwd, z);
    set(HIP, s * 0.02 * amp, 0.42 - low + bob, -lean * 0.3);
    set(CHEST, 0, 0.74 - low * 1.3 + bob, lean * 0.6);
    set(HEAD, -s * 0.015 * amp, 1.19 - low * 1.5 + bob * 1.2, lean + 0.03);
    if (climb) {
      set(HL, -0.28, 1.06 + s * 0.24 * amp, 0.3); set(HR, 0.28, 1.06 - s * 0.24 * amp, 0.3);
      set(FL, -0.18, 0.08 - s * 0.17 * amp, 0.26); set(FR, 0.18, 0.08 + s * 0.17 * amp, 0.26);
    } else if (p.mode === "air") {
      const f = p.gliding ? 0.42 : 0.1 * Math.sin(this.time * 22);
      set(HL, -0.45, 1.05 + f, 0.05); set(HR, 0.45, 1.05 + f, 0.05);
      set(FL, -0.15, 0.1, 0.16); set(FR, 0.15, 0, -0.14);
    } else {
      const swing = 0.32 * amp;
      set(FL, -0.14, 0.085 + Math.max(0, c) * 0.17 * amp, s * swing);
      set(FR, 0.14, 0.085 + Math.max(0, -c) * 0.17 * amp, -s * swing);
      if (heavy) { set(HL, -0.24, 1.42 - low + bob, 0.04); set(HR, 0.24, 1.42 - low + bob, 0.04); }
      else if (cheer) { set(HL, -0.34, 1.3 + bob, 0.05); set(HR, 0.34, 1.3 + bob, 0.05); }
      else if (prying) { const w = Math.sin(this.time * 20) * 0.07; set(HL, -0.12, 0.6 + w, 0.42); set(HR, 0.12, 0.66 + w, 0.42); }
      else if (p.sneaking) { set(HL, -0.21, 0.78 - low + s * 0.05, 0.3); set(HR, 0.21, 0.78 - low - s * 0.05, 0.3); }
      else { set(HL, -0.31, 0.5 + Math.abs(s) * 0.05, -s * swing); set(HR, 0.31, 0.5 + Math.abs(s) * 0.05, s * swing); }
    }
    this.hands.copy(this.joints[HEAD]).addScaledVector(this.up, 0.56).addScaledVector(this.fwd, climb ? -0.45 : 0);
    this.napkin.visible = p.gliding; if (p.gliding) this.napkin.position.copy(this.joints[HEAD]).addScaledVector(UP, 1.15 + Math.sin(this.time * 6) * 0.04);
  }

  launch(v: THREE.Vector3) {
    this.ragdoll = true; this.napkin.visible = false;
    this.joints.forEach((j, i) => {
      _a.copy(v).add(_n.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(i === HEAD ? 9 : 6));
      this.last[i].copy(j).addScaledVector(_a, -1 / 60);
    });
  }

  /** Fixed 60 Hz. */
  tumble() {
    this.joints.forEach((j, i) => {
      _a.subVectors(j, this.last[i]).multiplyScalar(0.994);
      this.last[i].copy(j); j.add(_a); j.y -= 20 / 3600;
    });
    for (let k = 0; k < 4; k++) for (const [a, b, len, rigid] of LINKS) {
      const A = this.joints[a], B = this.joints[b];
      _a.subVectors(B, A);
      const l = _a.length() || 1e-4;
      if (!rigid && l < len) continue;
      _a.multiplyScalar(((l - len) / l) * 0.5); A.add(_a); B.sub(_a);
    }
    this.joints.forEach((j, i) => {
      const d = worldSdf(j.x, j.y, j.z);
      if (d >= 0.14) return;
      worldNormal(j.x, j.y, j.z, _n); j.addScaledVector(_n, 0.14 - d); this.last[i].lerp(j, 0.12);
    });
  }

  draw(items: number, dt = 1 / 60, scared = false) {
    const j = this.joints, axis = _a.subVectors(j[CHEST], j[HIP]).normalize().clone();
    const f = _b.copy(this.fwd).clone();
    if (this.ragdoll) f.crossVectors(axis, _n.set(1, 0.2, 0)).normalize();
    this.torso.position.lerpVectors(j[HIP], j[CHEST], 0.5); frame(this.torso, axis, f);
    this.head.position.copy(j[HEAD]); frame(this.head, _n.subVectors(j[HEAD], j[CHEST]).normalize().clone(), f);
    // Wide eyes when he looks, a blink now and then.
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3;
    for (const l of this.lids) l.visible = !scared && this.blink < 0;
    this.head.scale.setScalar(scared ? 1.4 : 1.32);
    const size = items ? 0.85 + Math.min(1.25, items * 0.14) : 0.5;
    this.sack.scale.setScalar(size); this.sack.position.copy(j[CHEST]).addScaledVector(f, -0.16 - 0.19 * size).addScaledVector(axis, -0.08 - 0.06 * size); frame(this.sack, axis, f);
    this.tails.forEach((t, i) => {
      const sway = Math.sin(this.time * 7 + i) * 0.08 + Math.min(1.1, this.phaseSpeed(dt) * 0.13);
      t.position.copy(j[CHEST]).addScaledVector(axis, 0.13).addScaledVector(f, -0.13).addScaledVector(_r.crossVectors(axis, f), i ? 0.1 : 0.02); frame(t, axis, f); t.rotateX(0.35 + sway + i * 0.15); t.rotateZ(i ? -0.25 : 0.1);
    });
    if (this.cape) {
      const p = this.cape.geometry.attributes.position, flow = Math.min(1.1, this.phaseSpeed(0) * 0.14);
      for (let i = 0; i < p.count; i++) { const q = Math.floor(i / 7) / 8, x = (i % 7) / 6 - 0.5; p.setXYZ(i, x * (0.36 + q * 0.5), -q * 0.86 * Math.cos(flow * q), -0.2 - q * 0.1 - q * 0.86 * Math.sin(flow) * q + Math.cos(x * 3) * 0.06 + Math.sin(this.time * 6 + q * 4 + x * 3) * 0.05 * q); }
      p.needsUpdate = true; this.cape.geometry.computeVertexNormals(); this.cape.position.copy(j[CHEST]).addScaledVector(axis, 0.14); frame(this.cape, axis, f);
    }
    [HL, HR, FL, FR].forEach((e, i) => {
      const side = _r.crossVectors(axis, f).multiplyScalar((i % 2 ? 1 : -1) * (i < 2 ? 0.16 : 0.1));
      const from = _n.copy(i < 2 ? j[CHEST] : j[HIP]).add(side).addScaledVector(axis, i < 2 ? 0.08 : -0.1), limb = this.limbs[i];
      limb.position.lerpVectors(from, j[e], 0.5);
      const v = from.subVectors(j[e], from);
      limb.scale.set(1, Math.max(0.05, v.length()), 1); const dir = v.normalize().clone(); limb.quaternion.setFromUnitVectors(UP, dir);
      this.ends[i].position.copy(j[e]); if (i < 2) frame(this.ends[i], dir.negate(), f); else frame(this.ends[i], this.ragdoll ? dir.negate() : this.up, f);
    });
  }
  private was = new THREE.Vector3(); private pace = 0;
  private phaseSpeed(dt: number) { if (dt) { this.pace += (this.was.distanceTo(this.joints[CHEST]) / Math.max(dt, 1e-3) - this.pace) * Math.min(1, dt * 8); this.was.copy(this.joints[CHEST]); } return Math.min(9, this.pace); }
}
const paintTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
function stripes(a: number, b: number) { const t = paintTexture(4, 32, (c) => { c.fillStyle = hex(a); c.fillRect(0, 0, 4, 32); c.fillStyle = hex(b); c.fillRect(0, 0, 4, 16); }); t.repeat.set(1, 4); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); }
let _checks: THREE.Texture | null = null;
function checks() { return (_checks ??= (() => { const t = paintTexture(64, 64, (c) => { c.fillStyle = "#fff6ea"; c.fillRect(0, 0, 64, 64); c.fillStyle = "#d8443a88"; c.fillRect(0, 0, 32, 64); c.fillRect(0, 0, 64, 32); }); t.repeat.set(5, 5); return t; })()); }
function starry() { return new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.5, emissiveMap: paintTexture(64, 96, (c) => { c.fillStyle = "#000"; c.fillRect(0, 0, 64, 96); c.fillStyle = "#ffe9a0"; for (let i = 0; i < 22; i++) c.fillRect((i * 29) % 62, (i * 41) % 94, 2, 2); }), color: 0x2b2144 }); }
