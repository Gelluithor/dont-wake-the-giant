// The thief's body is drawn from joint positions. Walking and climbing place the joints,
// and when the giant blows, the same joints become a ragdoll.
import * as THREE from "three";
import { MOVE } from "../shared/config.ts";
import { worldNormal, worldSdf } from "./giant.ts";
import type { Player } from "./player.ts";

const HIP = 0, CHEST = 1, HEAD = 2, HL = 3, HR = 4, FL = 5, FR = 6;
const UP = new THREE.Vector3(0, 1, 0);
const LINKS: [number, number, number, boolean][] = [
  [HIP, CHEST, 0.36, true], [CHEST, HEAD, 0.36, true], [HIP, HEAD, 0.68, true],
  [CHEST, HL, 0.52, false], [CHEST, HR, 0.52, false], [HIP, FL, 0.5, false], [HIP, FR, 0.5, false],
];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

export class Thief {
  group = new THREE.Group();
  joints = Array.from({ length: 7 }, () => new THREE.Vector3());
  private last = Array.from({ length: 7 }, () => new THREE.Vector3());
  private up = UP.clone();
  private fwd = new THREE.Vector3(0, 0, 1);
  private phase = 0;
  private squash = 0;
  ragdoll = false;
  private body: THREE.Mesh; private head = new THREE.Group(); private sack: THREE.Mesh;
  private limbs: THREE.Mesh[] = []; private ends: THREE.Mesh[] = [];
  /** Where a heavy thing is carried. */
  hands = new THREE.Vector3();

  constructor(color: number) {
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b2d38, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.8 });
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.group) => {
      const o = new THREE.Mesh(g, m); o.castShadow = true; parent.add(o); return o;
    };
    this.body = mesh(new THREE.CapsuleGeometry(0.2, 0.22, 4, 10), cloth);
    mesh(new THREE.SphereGeometry(0.23, 14, 10), skin, this.head);
    const hood = mesh(new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, 1.75), cloth, this.head);
    hood.rotation.x = -0.5;
    const tip = mesh(new THREE.ConeGeometry(0.15, 0.34, 8), cloth, this.head);
    tip.position.set(0, 0.2, -0.2); tip.rotation.x = -1.1;
    const mask = mesh(new THREE.TorusGeometry(0.2, 0.055, 6, 16, Math.PI), dark, this.head);
    mask.rotation.x = Math.PI / 2; mask.position.set(0, 0.03, 0.03);
    for (const x of [-0.08, 0.08]) {
      const e = mesh(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.head);
      e.position.set(x, 0.04, 0.235);
    }
    this.group.add(this.head);
    this.sack = mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshStandardMaterial({ color: 0xa98a5c, roughness: 1 }));
    for (let i = 0; i < 4; i++) {
      this.limbs.push(mesh(new THREE.CylinderGeometry(0.065, 0.055, 1, 6), i < 2 ? cloth : dark));
      this.ends.push(mesh(new THREE.SphereGeometry(i < 2 ? 0.08 : 0.1, 8, 6), i < 2 ? skin : dark));
    }
  }

  pose(p: Player, at: THREE.Vector3, dt: number, heavy: boolean, prying: boolean) {
    const climb = p.mode === "climb";
    const k = 1 - Math.exp(-dt * 16);
    if (climb) {
      this.up.lerp(_a.copy(UP).addScaledVector(p.normal, -UP.dot(p.normal)).normalize(), k).normalize();
      this.fwd.lerp(_a.copy(p.normal).negate(), k);
    } else {
      this.up.lerp(_a.copy(UP).addScaledVector(p.mode === "walk" ? p.normal : UP, 0.4).normalize(), k).normalize();
      this.fwd.lerp(_a.set(Math.sin(p.facing), 0, Math.cos(p.facing)), k);
    }
    this.fwd.addScaledVector(this.up, -this.fwd.dot(this.up)).normalize();
    const right = _b.crossVectors(this.up, this.fwd);
    const speed = p.vel.length();
    this.phase += speed * dt * (climb ? 3.2 : 2.6);
    this.squash = Math.max(this.squash - dt * 5, Math.min(1, p.landed / 14));

    const amp = Math.min(1, speed / 3);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const low = (p.sneaking && !climb ? 0.13 : 0) + this.squash * 0.2;
    const lean = p.running ? 0.16 : p.sneaking ? 0.14 : 0.04;
    const bob = Math.abs(c) * 0.05 * amp;
    const base = _a.copy(at).addScaledVector(climb ? p.normal : this.up, climb ? -0.1 : -MOVE.radius);
    if (climb) base.addScaledVector(this.up, -0.45);
    const set = (i: number, x: number, y: number, z: number) =>
      this.joints[i].copy(base).addScaledVector(right, x).addScaledVector(this.up, y).addScaledVector(this.fwd, z);
    set(HIP, 0, 0.46 - low + bob, -lean * 0.3);
    set(CHEST, 0, 0.8 - low * 1.3 + bob, lean * 0.6);
    set(HEAD, 0, 1.13 - low * 1.5 + bob, lean + 0.04);
    if (climb) {
      set(HL, -0.26, 1.02 + s * 0.24 * amp, 0.3); set(HR, 0.26, 1.02 - s * 0.24 * amp, 0.3);
      set(FL, -0.17, 0.1 - s * 0.17 * amp, 0.26); set(FR, 0.17, 0.1 + s * 0.17 * amp, 0.26);
    } else if (p.mode === "air") {
      set(HL, -0.45, 1.05, 0.1); set(HR, 0.45, 1.05, 0.1);
      set(FL, -0.16, 0.12, 0.16); set(FR, 0.16, 0.02, -0.14);
    } else {
      const swing = 0.3 * amp;
      set(FL, -0.13, 0.08 + Math.max(0, c) * 0.16 * amp, s * swing);
      set(FR, 0.13, 0.08 + Math.max(0, -c) * 0.16 * amp, -s * swing);
      if (heavy) { set(HL, -0.22, 1.36 - low, 0.05); set(HR, 0.22, 1.36 - low, 0.05); }
      else if (prying) {
        const w = Math.sin(performance.now() * 0.02) * 0.07;
        set(HL, -0.12, 0.6 + w, 0.42); set(HR, 0.12, 0.66 + w, 0.42);
      } else if (p.sneaking) { set(HL, -0.2, 0.78 - low + s * 0.05, 0.3); set(HR, 0.2, 0.78 - low - s * 0.05, 0.3); }
      else { set(HL, -0.3, 0.55, -s * swing); set(HR, 0.3, 0.55, s * swing); }
    }
    this.hands.copy(this.joints[HEAD]).addScaledVector(this.up, 0.55)
      .addScaledVector(this.fwd, climb ? -0.3 : 0);
  }

  launch(v: THREE.Vector3) {
    this.ragdoll = true;
    this.joints.forEach((j, i) => {
      _a.copy(v).add(_n.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(i === HEAD ? 9 : 6));
      this.last[i].copy(j).addScaledVector(_a, -1 / 60);
    });
  }

  /** Fixed 60 Hz. */
  tumble() {
    this.joints.forEach((j, i) => {
      _a.subVectors(j, this.last[i]).multiplyScalar(0.994);
      this.last[i].copy(j);
      j.add(_a); j.y -= 20 / 3600;
    });
    for (let k = 0; k < 4; k++) {
      for (const [a, b, len, rigid] of LINKS) {
        const A = this.joints[a], B = this.joints[b];
        _a.subVectors(B, A);
        const l = _a.length() || 1e-4;
        if (!rigid && l < len) continue;
        _a.multiplyScalar(((l - len) / l) * 0.5);
        A.add(_a); B.sub(_a);
      }
    }
    this.joints.forEach((j, i) => {
      const d = worldSdf(j.x, j.y, j.z);
      if (d >= 0.14) return;
      worldNormal(j.x, j.y, j.z, _n);
      j.addScaledVector(_n, 0.14 - d);
      this.last[i].lerp(j, 0.12); // friction
    });
  }

  draw(items: number) {
    const j = this.joints;
    const axis = _a.subVectors(j[CHEST], j[HIP]).normalize();
    this.body.position.lerpVectors(j[HIP], j[CHEST], 0.5);
    this.body.quaternion.setFromUnitVectors(UP, axis);
    const f = _b.copy(this.fwd);
    if (this.ragdoll) f.crossVectors(axis, _n.set(1, 0.2, 0)).normalize();
    this.head.position.copy(j[HEAD]);
    this.head.up.copy(axis);
    this.head.lookAt(_n.copy(j[HEAD]).add(f));
    const size = items ? 0.7 + Math.min(1.1, items * 0.14) : 0.001;
    this.sack.visible = items > 0;
    this.sack.scale.setScalar(size);
    this.sack.position.copy(j[CHEST]).addScaledVector(f, -0.16 - 0.2 * size);
    [HL, HR, FL, FR].forEach((e, i) => {
      const from = _n.copy(i < 2 ? j[CHEST] : j[HIP]);
      const limb = this.limbs[i];
      limb.position.lerpVectors(from, j[e], 0.5);
      const v = from.subVectors(j[e], from);
      limb.scale.set(1, Math.max(0.05, v.length()), 1);
      limb.quaternion.setFromUnitVectors(UP, v.normalize());
      this.ends[i].position.copy(j[e]);
    });
  }
}
