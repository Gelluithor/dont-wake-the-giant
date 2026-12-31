import * as THREE from "three";

const MAX = 500;
export class Particles {
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private grav = new Float32Array(MAX);
  private next = 0;
  private geo = new THREE.BufferGeometry();
  points: THREE.Points;
  constructor() {
    this.pos.fill(-999);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
    this.points.frustumCulled = false;
  }
  burst(at: THREE.Vector3, n: number, color: number, spread: number, dir = new THREE.Vector3(0, 3, 0), life = 0.8, gravity = 9) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.next = (this.next + 1) % MAX;
      const r = () => (Math.random() - 0.5) * 2 * spread;
      at.toArray(this.pos, i * 3); c.toArray(this.col, i * 3);
      this.vel[i * 3] = dir.x + r(); this.vel[i * 3 + 1] = dir.y + r(); this.vel[i * 3 + 2] = dir.z + r();
      this.life[i] = life * (0.5 + Math.random() * 0.5); this.grav[i] = gravity;
    }
  }
  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      for (let a = 0; a < 3; a++) this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}
