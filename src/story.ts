// What happens when a crown comes off: the giant turns out to be a coin in somebody's pocket.
import * as THREE from "three";
import { GIANTS } from "../shared/giants.ts";
import { present } from "./paint.ts";
import { PALETTES, headToWorld, setPose, toNow, breathCurve, worldSdf } from "./giant.ts";
import { pieces } from "./stage.ts";
import { lootModel, gold } from "./models.ts";
import { aimMoon, camera, eyes, followHead, mat, renderer, scene, setLid, showGiant } from "./scene.ts";
import { Thief } from "./thief.ts";
import type { Sound } from "./audio.ts";
import { esc } from "./ui.ts";

const el = (id: string) => document.getElementById(id)!;
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const WIDE = 1.45; // how much of the last picture the coin's face holds, as a tangent
export function wipe(r: number) { const w = el("wipe"); w.hidden = r >= 1; w.style.background = `radial-gradient(circle at 50% 50%, transparent ${(r * 75).toFixed(2)}vmax, #120b24 ${(r * 75 + 0.15).toFixed(2)}vmax)`; }

export class Story {
  private t = 0; private step = 0; private from = new THREE.Vector3(); private look = new THREE.Vector3(); private coinScene: THREE.Scene | null = null;
  private rt: THREE.WebGLRenderTarget | null = null; private cam = new THREE.PerspectiveCamera(50, 1, 0.05, 400); private ready = false; private hero: Thief | null = null;
  done = false; failed = false;
  private g: number; private sound: Sound; private color: number;
  /** g: the giant who just lost his crown, 0-5. */
  constructor(g: number, look: THREE.Vector3, sound: Sound, color: number) {
    this.g = g; this.sound = sound; this.color = color; this.from.copy(camera.position); this.look.copy(look);
    camera.clearViewOffset(); el("story").hidden = false; this.say(`You stole ${GIANTS[g].name}'s crown!`); sound.fanfare();
  }
  private say(a: string, b = "") { const e = el("storyText"); e.style.opacity = "0"; setTimeout(() => { e.innerHTML = a ? `${esc(a)}${b ? `<small>${esc(b)}</small>` : ""}` : ""; e.style.opacity = "1"; }, 220); }
  private get last() { return this.g === 5; }

  private mint() {
    const rt = (this.rt = new THREE.WebGLRenderTarget(1400, 1400, { samples: 4, type: THREE.HalfFloatType })), c = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(Math.atan(WIDE)) * 2, 1, 0.1, 600);
    c.position.copy(camera.position); c.quaternion.copy(camera.quaternion); c.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.render(scene, c); renderer.setRenderTarget(null);
    for (const p of pieces) p.obj.visible = p.pillar.visible = p.star.visible = false;
    const s = (this.coinScene = new THREE.Scene()), cloth = this.last ? this.color : [PALETTES[this.g + 1].legs, PALETTES[this.g + 1].top][0];
    s.background = new THREE.Color(0x1a1230); s.add(new THREE.HemisphereLight(0xcdbcff, 0x6b4a3c, 1.5)); const d = new THREE.DirectionalLight(0xffdcae, 3); d.position.set(-4, 7, 9); s.add(d);
    const coin = new THREE.Group(), au = gold(); s.add(coin);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ map: rt.texture })); coin.add(face);
    // His picture turns to gold as the coin gets smaller.
    (face.material as THREE.MeshBasicMaterial).onBeforeCompile = (m) => { m.uniforms.uGold = this.tint; m.fragmentShader = m.fragmentShader.replace("void main() {", "uniform float uGold;\nvoid main() {").replace("#include <opaque_fragment>", "float l=dot(outgoingLight,vec3(.3,.5,.2)); outgoingLight=mix(outgoingLight,mix(vec3(.28,.12,.02),vec3(1.25,.86,.34),smoothstep(0.,.75,l)),uGold);\n#include <opaque_fragment>"); };
    coin.add(new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.1, 12, 80), au)); const back = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 64).rotateX(Math.PI / 2), au); back.position.z = -0.1; coin.add(back);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, n = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.2), au); n.position.set(Math.cos(a) * 1.13, Math.sin(a) * 1.13, -0.08); n.rotation.z = a + Math.PI / 2; coin.add(n); }
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128; const x = canvas.getContext("2d")!; x.fillStyle = "#808080"; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 4) { x.fillStyle = "#0002"; x.fillRect(i, 0, 2, 128); x.fillRect(0, i, 128, 2); x.fillStyle = "#fff1"; x.fillRect(i + 2, 0, 1, 128); }
    const weave = new THREE.CanvasTexture(canvas); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; const fabric = (k: number, rep: number) => { const t = weave.clone(); t.repeat.set(rep, rep); const m = mat(0xffffff, { roughness: 1, map: t }); m.color.set(cloth).multiplyScalar(k * 1.9); return m; };
    // The pocket: its edge hides the lower part of the coin.
    const shape = new THREE.Shape(), w = 1.9, top = -0.62; shape.moveTo(-w, top); shape.quadraticCurveTo(0, top - 0.24, w, top); shape.lineTo(w * 0.94, top - 2.6); shape.quadraticCurveTo(0, top - 3.9, -w * 0.94, top - 2.6); shape.closePath();
    const pocket = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 30 }), fabric(0.8, 1.5)); pocket.position.z = 0.16; s.add(pocket);
    const thread = mat(0xffe9b8); for (const p of shape.getSpacedPoints(74)) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 3, 6), thread), k = 0.93; q.position.set(p.x * k, (p.y + 2) * k - 2, 0.34); q.rotation.z = p.y > top - 0.35 ? Math.PI / 2 : Math.abs(p.x) > w * 0.9 ? 0 : Math.PI / 2; s.add(q); }
    if (this.last) {
      const h = (this.hero = new Thief(this.color)); h.group.scale.setScalar(13); s.add(h.group);
      const light = new THREE.DirectionalLight(0xffe7c8, 1.5); light.position.set(6, 14, 20); s.add(light); s.background = new THREE.Color(0x2b2a62);
      const moon = new THREE.Mesh(new THREE.CircleGeometry(17, 60), new THREE.MeshBasicMaterial({ color: 0xffeeb8 })); moon.position.set(2, 12, -60); s.add(moon);
      const hill = new THREE.Mesh(new THREE.SphereGeometry(60, 60, 30), mat(0x3f7046)); hill.position.set(0, -73.4, -12); s.add(hill);
      const dots = new Float32Array(360); for (let i = 0; i < 120; i++) dots.set([(Math.random() - 0.5) * 190, -14 + Math.random() * 80, -75], i * 3); const sky = new THREE.BufferGeometry(); sky.setAttribute("position", new THREE.BufferAttribute(dots, 3)); s.add(new THREE.Points(sky, new THREE.PointsMaterial({ color: 0xfff4d6, size: 0.5 })));
    } else {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(40, 30, 60, 40), fabric(0.62, 14)), a = sheet.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 0.9 + a.getY(i) * 0.4) * 0.16 + Math.sin(a.getY(i) * 1.7) * 0.07); sheet.geometry.computeVertexNormals(); sheet.position.z = -1.05; s.add(sheet);
      for (const [k, px, py, r] of [[0, -1.05, -0.2, 0.5], [3, 1.3, -0.3, -0.4]]) { const o = lootModel(k ? "button" : "coin", this.g + 1); o.scale.setScalar(k ? 0.75 : 0.95); o.position.set(px, py, -0.62); o.rotation.set(Math.PI / 2 - 0.06, r, 0); s.add(o); }
    }
  }
  private tint = { value: 0 };

  update(dt: number) {
    const t = (this.t += Math.min(dt, 0.05));
    if (this.step === 0) {
      const k = ease(t / 3.2); camera.position.lerpVectors(this.from, _v.set(6, 54, 46), k); camera.position.y += Math.sin(k * Math.PI) * 4; camera.lookAt(_w.copy(this.look).lerp(_x.set(0, 6, 0), ease(t / 2))); camera.updateMatrixWorld();
      aimMoon(_x.set(0, 6, 0), 46); present(renderer, scene, camera);
      if (t > 3.3) { this.mint(); this.step = 1; this.t = 0; this.say(""); this.sound.whoosh(); if (!this.last) void showGiant(this.g + 1).then(() => { this.ready = true; }, () => { this.failed = true; this.done = true; }); }
      return;
    }
    if (this.step === 1) {
      // Starts exactly where the last picture ended, so nobody sees the cut.
      const c = this.cam; c.fov = camera.fov; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix();
      const far = this.last ? 34 : 7.5, k = ease(t / (this.last ? 7 : 4.2)), d = 1 / WIDE * (far * WIDE) ** k; this.tint.value = ease((t - 0.3) / 1.6);
      c.position.set(Math.sin(k * 2.2) * d * 0.12, d * 0.06 * k + (this.last ? k * 1.5 : -0.5 * k), d); c.lookAt(0, (this.last ? -1.5 : -0.5) * k, 0);
      if (this.hero) { const h = this.hero; h.pose({ mode: "walk", normal: UP, facing: 0, vel: ZERO, sneaking: false, running: false, gliding: false, landed: 0 }, _v.set(0, 0.45, 0), dt, false, false, t > 5 ? 1 : 0); h.draw(3, dt); h.group.position.set(0.9, -8.2, -3.75); }
      present(renderer, this.coinScene!, c);
      if (t > 1.5 && t - dt <= 1.5) { this.say(this.last ? "And the last giant of all..." : "All that time, he was only a coin..."); this.sound.omen(); }
      if (this.last) { if (t > 5.2 && t - dt <= 5.2) { this.say("...was in your own pocket.", "The night never has to end now. Endless raids are open."); this.sound.fanfare(); } if (t > 11) this.end(); return; }
      if (t > 4.4) wipe(1 - ease((t - 4.4) / 0.5));
      if (t > 5 && this.ready) { this.step = 2; this.t = 0; this.say(`...in the pocket of ${GIANTS[this.g + 1].name}.`, GIANTS[this.g + 1].tip); this.sound.omen(); }
      return;
    }
    // Out of the pocket, and back until all of him fits.
    setPose({ breath: breathCurve((t / 5) % 1), roll: 0, legL: 0, legR: 0, shudder: 0 }); followHead(); eyes.forEach((_e, i) => setLid(i, 0));
    const hip = toNow(_x.set(7.5, 9, 4), _v).clone(); for (let i = 0; i < 20; i++) { const q = worldSdf(hip.x, hip.y, hip.z); if (Math.abs(q) < 0.1) break; hip.y -= q; }
    const k = ease(t / 4.6); camera.position.lerpVectors(_v.copy(hip).add(_w.set(1.6, 2, 2.4)), _x.set(40, 25, 40), k * k); camera.lookAt(_w.copy(hip).lerp(_x.set(0, 7, -4), k)); aimMoon(_w.set(0, 6, 0), 46); headToWorld(0, 0, 0, _w);
    wipe(ease(t / 0.9)); present(renderer, scene, camera); if (t > 6.4) this.end();
  }
  private end() { this.done = true; }
  skip() { this.done = true; }
  async close() {
    if (!this.last && !this.failed) await showGiant(this.g + 1);
    el("story").hidden = true; el("storyText").innerHTML = ""; wipe(1); this.rt?.dispose(); this.coinScene?.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
