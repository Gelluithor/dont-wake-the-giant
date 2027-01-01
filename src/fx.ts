import * as THREE from "three";

const MAX = 900;
/** Round, soft-edged bits: dust, coins, clouds, sparks. */
export class Particles {
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 3); private size = new Float32Array(MAX); private fade = new Float32Array(MAX);
  private vel = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private full = new Float32Array(MAX); private grav = new Float32Array(MAX); private big = new Float32Array(MAX);
  private next = 0; private geo = new THREE.BufferGeometry(); private c = new THREE.Color();
  points: THREE.Points;
  constructor() {
    this.pos.fill(-999);
    for (const [n, a, s] of [["position", this.pos, 3], ["color", this.col, 3], ["size", this.size, 1], ["fade", this.fade, 1]] as const) this.geo.setAttribute(n, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(this.geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: "attribute vec3 color; attribute float size; attribute float fade; varying vec4 c; void main(){ c=vec4(color,fade); vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=size*600./max(.5,-m.z); gl_Position=projectionMatrix*m; }",
      fragmentShader: "varying vec4 c; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.34,d); if(a*c.a<.01) discard; gl_FragColor=vec4(c.rgb*(1.15-.5*gl_PointCoord.y),a*c.a);\n#include <colorspace_fragment>\n}" }));
    this.points.frustumCulled = false;
  }
  burst(at: THREE.Vector3, n: number, color: number, spread: number, dir = new THREE.Vector3(0, 3, 0), life = 0.8, gravity = 9, size = 0.2) {
    this.c.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.next = (this.next + 1) % MAX, r = () => (Math.random() - 0.5) * 2 * spread, shade = 0.85 + Math.random() * 0.3;
      at.toArray(this.pos, i * 3); this.col[i * 3] = this.c.r * shade; this.col[i * 3 + 1] = this.c.g * shade; this.col[i * 3 + 2] = this.c.b * shade;
      this.vel[i * 3] = dir.x + r(); this.vel[i * 3 + 1] = dir.y + r(); this.vel[i * 3 + 2] = dir.z + r();
      this.full[i] = this.life[i] = life * (0.5 + Math.random() * 0.5); this.grav[i] = gravity; this.big[i] = size * (0.6 + Math.random() * 0.8);
    }
  }
  /** A cloud that swells and drifts. */
  cloud(at: THREE.Vector3, n: number, color: number, size = 0.7, dir = new THREE.Vector3(0, 0.6, 0)) { this.burst(at, n, color, 1.1, dir, 0.9, -0.4, size); }
  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; this.fade[i] = 0; continue; }
      const k = this.life[i] / this.full[i];
      this.fade[i] = Math.min(1, k * 2.2); this.size[i] = this.big[i] * (this.grav[i] <= 0 ? 1.6 - k : 0.4 + 0.6 * k);
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      for (let a = 0; a < 3; a++) this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt;
    }
    for (const a of ["position", "color", "size", "fade"]) this.geo.attributes[a].needsUpdate = true;
  }
}
