// Everything the rules know about a night, turned into things you can see.
import * as THREE from "three";
import { LOOT, PLACES, QUIRK } from "../shared/config.ts";
import { CURIOS } from "../shared/curios.ts";
import { GIANTS } from "../shared/giants.ts";
import { has, levelOf } from "../shared/economy.ts";
import type { Levels } from "../shared/economy.ts";
import type { Loot, World } from "../shared/rules.ts";
import { HEAD_FWD, LAIR, groundHeight, headToWorld, pillow, placeSpots, toNow, worldSdf } from "./giant.ts";
import type { Placed } from "./giant.ts";
import { fuse, scrap } from "./fuse.ts";
import { curioModel, dogModel, gait, gold, lootModel, ratModel, sheepModel } from "./models.ts";
import type { Animal } from "./models.ts";
import { camera, cart, crownMesh, eyes, giant, glowMat, glowTexture, halo, head, mat, porch, scene, setBurrowStage, setLid } from "./scene.ts";

const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();
const beamMat = (c: number, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const pillarGeo = (() => { const g = new THREE.CylinderGeometry(0.34, 0.16, 3.6, 10, 1, true).translate(0, 1.9, 0), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(p.getY(i) < 1 ? 1 : 0, i * 3, i * 3 + 3); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g; })();
const pillars = { loot: beamMat(0xffd97a, 0.22), gold: beamMat(0xffe27a, 0.75), curio: beamMat(0xe59aff, 0.3) }; for (const m of Object.values(pillars)) m.vertexColors = true;
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const mesh = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };

interface Piece { obj: THREE.Group; key: string; pillar: THREE.Mesh; star: THREE.Sprite; pos: THREE.Vector3; normal: THREE.Vector3 }
interface Flight { from: THREE.Vector3; to: THREE.Vector3; t: number; secs: number }

// ---------- loot ----------
let spots: Placed[] = [];
export const pieces: Piece[] = [];
const flights = new Map<number, Flight>();
let sparkle = 0;
export const posOf = (id: number) => pieces[id].pos;

/** The crown sits on his head until somebody lifts it. */
let hat: THREE.Group | null = null, hatOf = -1, hopT = 9;
/** Everything on him jumps when he hiccups. */
export const hop = () => { hopT = 0; };
function crownOn(g: number, show: boolean) {
  if (hatOf !== g) { if (hat) scrap(hat); hat = fuse(crownMesh(g)); hatOf = g; head.add(hat); headToWorld(1, 7.2, -0.6, hat.position); hat.quaternion.copy(eyes[0].g.quaternion); hat.rotateZ(-0.16); hat.scale.setScalar(1.25); hat.userData.rest = hat.position.clone(); }
  hat!.visible = show; hat!.position.copy(hat!.userData.rest);
}
const star = () => { const s = halo(0xffe08a, 1.5, 0.7); s.visible = false; return s; };

export function setNight(w: World, stolen: boolean, levels: Levels) {
  spots = placeSpots(); flights.clear();
  while (pieces.length < w.loot.length) { const pillar = new THREE.Mesh(pillarGeo, pillars.loot), s = star(); pillar.frustumCulled = true; scene.add(pillar, s); pieces.push({ obj: new THREE.Group(), key: "", pillar, star: s, pos: new THREE.Vector3(), normal: new THREE.Vector3(0, 1, 0) }); }
  w.loot.forEach((l) => model(w, l)); sparkle = levelOf(levels, "cloth");
  pillars.loot.opacity = sparkle >= 5 ? 0.3 : 0.2; pillars.gold.depthTest = sparkle < 10; pillars.curio.opacity = has(levels, "collector", 5) ? 0.75 : 0.3;
  crownOn(w.giant, !stolen);
  cart.visible = false; cart2.visible = false; for (const p of Object.values(w.perks)) { cart.visible ||= p.cart > 0; cart2.visible ||= p.cart2; }
  dog.visible = !!w.dog; squint.visible = glare.visible = !!w.peek;
}
function model(w: World, l: Loot) {
  const p = pieces[l.id], key = `${l.type}${w.giant}${l.gold}${l.curio}`;
  if (p.key === key) return;
  p.key = key; scrap(p.obj);
  p.obj = l.type === "curio" ? (l.curio >= 0 ? curioModel(l.curio) : new THREE.Group()) : lootModel(l.type, w.giant, l.gold);
  p.pillar.material = l.gold ? pillars.gold : l.type === "curio" ? pillars.curio : pillars.loot; scene.add(p.obj);
}
export function throwLoot(ids: number[], from: number[], to: number[], secs: number) { ids.forEach((id, i) => flights.set(id, { from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), t: -i * 0.05, secs })); }

/** Where a thief holds something big, by id. */
export type Hands = (id: string) => THREE.Vector3 | null;
export function drawLoot(w: World, dt: number, t: number, hands: Hands, hide: boolean) {
  const big = new Map<string, number>(); hopT += dt; const up = hopT < 0.7 ? Math.sin((hopT / 0.7) * Math.PI) * 1.6 : 0;
  w.loot.forEach((l, i) => {
    const p = pieces[i], s = spots[i];
    model(w, l);
    const fly = flights.get(i);
    if (fly && l.state !== "air") flights.delete(i);
    if (l.at && l.state === "there") { p.pos.set(l.at[0], l.at[1], l.at[2]); p.normal.copy(UP); }
    else { if (s.fixed) p.pos.copy(s.rest); else toNow(s.rest, p.pos); p.normal.copy(s.normal); if (!s.fixed) p.normal.applyAxisAngle(_n.set(0, 0, 1), lastRoll); }
    const held = l.state === "carried" && LOOT[l.type].heavy ? hands(l.by ?? "") : null;
    const there = l.state === "there" && !hide, crown = l.type === "crown";
    p.obj.visible = (there && !crown) || !!held || l.state === "air"; p.pillar.visible = there && p.pos.distanceToSquared(camera.position) > 42;
    p.star.visible = there && !crown && (l.gold || sparkle > 0);
    if (crown && hat && there) { hat.visible = true; hat.position.copy(hat.userData.rest).addScaledVector(_v.copy(s.normal), 2.2 * (l.pry / LOOT.crown.pry)); hat.rotation.z += l.pry ? Math.sin(t * 50) * 0.004 : 0; }
    if (crown && hat && (l.state === "carried" || w.crown)) hat.visible = false;
    if (held) { const n = big.get(l.by!) ?? 0; big.set(l.by!, n + 1); p.obj.position.copy(held); p.obj.position.y += n * 0.75 + (crown ? -0.15 : 0); p.obj.quaternion.identity(); p.obj.scale.setScalar(crown ? 0.15 : 0.5); }
    else if (l.state === "air" && fly) {
      fly.t += dt; const k = Math.max(0, Math.min(1, fly.t / fly.secs)), h = 2.75 * fly.secs * fly.secs;
      p.obj.position.lerpVectors(fly.from, fly.to, k); p.obj.position.y += 4 * h * k * (1 - k); p.obj.rotation.set(k * 9, k * 7, 0); p.obj.scale.setScalar(0.8);
    } else if (there) {
      p.obj.quaternion.setFromUnitVectors(UP, p.normal); p.obj.rotateY(i * 2.4);
      const pry = LOOT[l.type].pry ? l.pry / LOOT[l.type].pry : 0, curio = l.type === "curio";
      p.obj.position.copy(p.pos).addScaledVector(p.normal, 0.05 + pry * 0.5 + (curio ? 0.15 + Math.sin(t * 2 + i) * 0.1 : 0)); if (!s.fixed) p.obj.position.y += up; if (l.type === "sack") p.obj.rotateZ(Math.sin(t * 3) * 0.12 + (Math.sin(t * 0.9) > 0.9 ? Math.sin(t * 40) * 0.12 : 0)); p.obj.scale.setScalar(curio ? 1.25 : 1); if (curio) p.obj.rotateY(t);
      if (pry) p.obj.rotateZ(Math.sin(t * 40) * 0.05);
      p.pillar.position.copy(p.pos); p.star.position.copy(p.pos).addScaledVector(p.normal, 0.6);
      const tw = Math.max(0, Math.sin(t * 2.3 + i * 1.7)); p.star.scale.setScalar(l.gold ? 1.6 + tw * 1.4 : tw * (0.5 + sparkle * 0.06)); (p.star.material as THREE.SpriteMaterial).depthTest = !(l.gold && sparkle >= 10);
    }
  });
}

// ---------- the dream cookie ----------
const cookie = new THREE.Group(); { const dough = mat(0xe0a050, { emissive: 0xe0a050, emissiveIntensity: 0.25 }), chip = [0xff6fae, 0x6fd0ff, 0xffe066, 0x9ff08a, 0xc08aff]; mesh(cookie, new THREE.CylinderGeometry(0.85, 0.9, 0.24, 26).rotateX(Math.PI / 2), dough); mesh(cookie, new THREE.TorusGeometry(0.84, 0.13, 8, 28), dough);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) mesh(cookie, new THREE.SphereGeometry(0.12, 10, 8).scale(1, 1, 0.6), mat(chip[i % 5], { emissive: chip[i % 5], emissiveIntensity: 0.6 }), Math.cos(i * 2.4) * (0.15 + (i % 5) * 0.14), Math.sin(i * 2.4) * (0.15 + (i % 5) * 0.14), s * 0.13); fuse(cookie); }
const aura = halo(0xff9fe0, 5, 0.6), cookiePillar = new THREE.Mesh(pillarGeo, beamMat(0xff9fe0, 0.55)); cookiePillar.material.vertexColors = true; cookiePillar.scale.set(2, 3, 2); cookie.visible = aura.visible = cookiePillar.visible = false; scene.add(cookie, aura, cookiePillar);
export const eatCookie = () => { cookie.visible = false; };
export function drawCookie(w: World, _dt: number, t: number) {
  const c = w.cookie, on = !!c?.there; cookie.visible = aura.visible = cookiePillar.visible = on; if (!on || !spots.length) return;
  const s = spots[c!.spot], p = pieces[c!.spot].pos; if (s.fixed) p.copy(s.rest); else toNow(s.rest, p);
  cookie.position.copy(p).setY(p.y + 1.35 + Math.sin(t * 2.4) * 0.15); cookie.rotation.y = t * 2; aura.position.copy(cookie.position); aura.scale.setScalar(4.5 + Math.sin(t * 5) * 0.6); cookiePillar.position.copy(p);
}

// ---------- his face ----------
const beam = new THREE.SpotLight(0xfff0b8, 0, 130, 0.11, 0.5, 0.25); scene.add(beam, beam.target);
const coneGeo = new THREE.ConeGeometry(1, 1, 32, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
const cone = new THREE.Mesh(coneGeo, beamMat(0xffe9a0, 0)); cone.frustumCulled = false; scene.add(cone);
/** King Squint's half-open eye: what it lights is what it sees, straight down through every height. */
const squint = new THREE.SpotLight(0xff7a5a, 9, 0, Math.atan(QUIRK.peek.radius / 190), 0.12, 0); squint.visible = false; scene.add(squint, squint.target);
const glare = new THREE.Mesh(coneGeo, beamMat(0xff8a5a, 0.1)); glare.visible = false; glare.frustumCulled = false; scene.add(glare);
const gaze = LAIR.clone(), FWD = HEAD_FWD.clone(), mouthRest = headToWorld(0, -4, 9);
export const mouth = mouthRest.clone();
const look = (i: number, at: THREE.Vector3, max: number) => {
  const e = eyes[i]; e.g.getWorldPosition(_w); _v.subVectors(at, _w).normalize();
  const off = _v.angleTo(FWD); if (off > max) _v.lerpVectors(FWD, _v, Math.sin(max) / Math.max(0.3, Math.sin(Math.min(off, Math.PI / 2)))).normalize();
  e.ball.lookAt(_v.add(_w)); return _w;
};
let lastRoll = 0;
export function drawFace(w: World, dt: number, t: number, at: THREE.Vector3, roll: number) {
  lastRoll = roll; toNow(mouthRest, mouth);
  const eye = w.eye, seen = w.caught.length > 0, tremble = eye === "warn" ? Math.sin(t * 55) * 0.03 : 0;
  // While it hunts, the gaze sweeps; once you have moved, it finds you. A sheep is more interesting.
  if (w.sheep) _v.set(w.sheep.x, w.sheep.y, w.sheep.z); else { _v.copy(at); if (!seen) { _v.x += Math.sin(t * 2.1) * 9; _v.z += Math.cos(t * 1.7) * 6; } }
  gaze.lerp(_v, 1 - Math.exp(-dt * (seen ? 12 : 4)));
  eyes.forEach((e, i) => {
    const half = w.peek && i === 1 ? 0.42 : 0, want = eye === "open" ? (i === 0 ? 1 : half || 0.9) : eye === "warn" && i === 0 ? 0.24 : half;
    setLid(i, e.open + (want - e.open) * (1 - Math.exp(-dt * (eye === "open" ? 22 : 9))) + (i ? 0 : tremble));
    look(i, half && eye !== "open" ? _n.set(w.peek!.x, 6, w.peek!.z) : gaze, 0.42);
  });
  const o = eyes[0].open > 0.4 ? eyes[0].open : 0, from = eyes[0].g.getWorldPosition(new THREE.Vector3());
  beam.position.copy(from); beam.target.position.copy(gaze); beam.intensity = o * 90;
  const len = from.distanceTo(gaze) * 1.05; cone.position.copy(from); cone.lookAt(gaze); cone.scale.set(len * 0.06, len * 0.06, len); cone.material.opacity = o * 0.1;
  if (w.peek) {
    squint.position.set(w.peek.x, 200, w.peek.z); squint.target.position.set(w.peek.x, 0, w.peek.z); squint.intensity = eye === "sleep" && !w.quirk.hush ? 9 : 0;
    let y = 30; for (let k = 0; k < 24; k++) { const d = worldSdf(w.peek.x, y, w.peek.z); if (d < 0.1) break; y -= Math.max(0.1, d * 0.8); }
    eyes[1].g.getWorldPosition(glare.position); _v.set(w.peek.x, y, w.peek.z); const l = glare.position.distanceTo(_v); glare.lookAt(_v); glare.scale.set(QUIRK.peek.radius * 0.95, QUIRK.peek.radius * 0.95, l); glare.material.opacity = squint.intensity ? 0.09 : 0;
  }
  // Z z z: big ones while he sleeps deeply, none when he is up.
  zs.forEach((z, i) => { const k = (t * 0.16 + i / zs.length) % 1, deep = eye === "sleep" ? 1 - w.noise / 130 : 0; z.position.copy(mouth).add(_v.set(3 + Math.sin(k * 6 + i) * 1.2 + k * 3, 3 + k * 11, 2)); z.scale.setScalar((1 + k * 2.6) * 1.1); z.material.opacity = Math.sin(k * Math.PI) * 0.85 * deep; });
}
const zs = (() => { const c = document.createElement("canvas"); c.width = c.height = 96; const x = c.getContext("2d")!; x.strokeStyle = "#2b1f38"; x.lineWidth = 26; x.lineJoin = "round"; const p = new Path2D("M26 26H70L26 72H72"); x.stroke(p); x.strokeStyle = "#fff4d6"; x.lineWidth = 14; x.stroke(p); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); scene.add(s); return s; }); })();

// ---------- animals ----------
const dog = dogModel(); dog.visible = false; scene.add(dog);
let sheep: Animal | null = null, sheepLevel = -1, dogPhase = 0;
export function drawAnimals(w: World, dt: number, t: number, level: number) {
  if (w.dog) {
    const d = w.dog, hush = w.quirk.hush > 0, sp = dog.position.distanceTo(_v.set(d.x, dog.position.y, d.z)) / Math.max(dt, 1e-3);
    dogPhase += Math.min(9, sp) * dt * 2.2; dog.position.x += (d.x - dog.position.x) * Math.min(1, dt * 14); dog.position.z += (d.z - dog.position.z) * Math.min(1, dt * 14); dog.position.y = groundHeight(d.x, d.z) + Math.abs(Math.sin(dogPhase)) * 0.12 - (hush ? 0.7 : 0);
    const turn = Math.atan2(Math.sin(d.dir - dog.rotation.y), Math.cos(d.dir - dog.rotation.y)); dog.rotation.y += turn * Math.min(1, dt * 8); gait(dog, dogPhase, Math.min(1, sp / 2.5)); if (d.alert > 0.8) dog.userData.head.rotation.x = Math.sin(t * 22) * 0.16 - 0.15; else if (sp < 1 || hush) dog.userData.head.rotation.x = 0.35;
  }
  if (sheep && (!w.sheep || sheepLevel !== level)) { scrap(sheep); sheep = null; }
  if (w.sheep) { if (!sheep) { sheep = sheepModel(level); sheepLevel = level; scene.add(sheep); } sheep.position.set(w.sheep.x, w.sheep.y + Math.abs(Math.sin(t * 5)) * 0.35, w.sheep.z); sheep.rotation.y = Math.sin(t * 1.3) * 1.5; gait(sheep, t * 10, 0.7); }
}

// ---------- what the upgrades build at home ----------
const cart2 = cart.clone(); cart2.position.set(PLACES.cart2.x, 0, PLACES.cart2.z); cart2.rotation.y = 0.6; cart2.visible = false; scene.add(cart2);
const home = new THREE.Group(); porch.add(home);
interface Rat { a: Animal; at: THREE.Vector3; to: THREE.Vector3; wait: number; phase: number }
let rats: Rat[] = [], built = "";
const shelf = new THREE.Group(); shelf.position.set(7.4, 0, 2.6); shelf.rotation.y = -0.55; porch.add(shelf);
export function furnish(l: Levels, curios: number[]) {
  const key = JSON.stringify([["fence", "rats", "king", "return", "market", "warning", "collector"].map((k) => Math.floor(levelOf(l, k) / 5)), levelOf(l, "rats") > 0, curios.length]);
  if (key === built) return; built = key;
  setBurrowStage(Math.floor(levelOf(l, "fence") / 5));
  for (const g of [...home.children]) scrap(g); for (const r of rats) scrap(r.a); rats = [];
  const wood = mat(0x8a5a34), dark = mat(0x4a2f22), au = gold(), G = () => { const g = new THREE.Group(); home.add(g); return g; };
  if (has(l, "return", 5)) { const g = G(); g.position.set(-1.9, 0, 4.2); g.rotation.y = 0.5; mesh(g, box(1.7, 0.85, 1), mat(0xe0b54a, { roughness: 1 }), 0, 0.42, 0); for (const x of [-0.45, 0.45]) mesh(g, box(0.07, 0.89, 1.04), mat(0xa9473a), x, 0.42, 0); }
  if (has(l, "return", 15)) { const g = G(); g.position.set(0, 0.1, 2); for (let i = 0; i < 4; i++) mesh(g, new THREE.TorusGeometry(0.5, 0.05, 6, 20).rotateX(Math.PI / 2), mat(0x9fb0c0, { metalness: 0.6, roughness: 0.3 }), 0, 0.06 + i * 0.1, 0); mesh(g, new THREE.CylinderGeometry(0.62, 0.62, 0.07, 20), mat(0xd8493f), 0, 0.47, 0); }
  if (has(l, "market", 10)) { const g = G(); g.position.set(-4.9, 0, 1.2); g.rotation.y = 0.5; mesh(g, box(3.3, 0.08, 2), mat(0x2b2144), 0, 2.78, 0.1).rotation.x = 0.28; }
  if (has(l, "market", 15)) { const g = G(); g.position.set(-4.9, 3.5, 1.4); g.rotation.y = 0.5; const m = glowMat(0xff5fb0, 1.3); mesh(g, new THREE.TorusGeometry(0.55, 0.06, 8, 30), m); mesh(g, new THREE.TorusGeometry(0.24, 0.05, 8, 20), glowMat(0x6ff0ff, 1.3)); g.add(halo(0xff5fb0, 3, 0.4)); }
  if (has(l, "warning", 5)) { const g = G(); g.position.set(1.7, 3.1, 0.9); mesh(g, box(0.1, 0.1, 0.9), dark, 0, 0.55, -0.3); const b = curioModel(38); b.scale.setScalar(0.85); b.position.y = -0.4; g.add(b); }
  const king = Math.floor(levelOf(l, "king") / 5);
  if (king >= 3) { const g = G(); g.position.set(2.6, 0, 3.4); g.rotation.y = -0.35; mesh(g, box(1.3, 0.5, 1), au, 0, 0.25, 0); mesh(g, box(1.3, 1.9, 0.2), au, 0, 0.95, -0.45); mesh(g, box(1, 0.14, 0.8), mat(0xb02a48), 0, 0.55, 0.05); mesh(g, box(0.95, 1.2, 0.08), mat(0xb02a48), 0, 1.1, -0.33); for (const x of [-0.6, 0, 0.6]) mesh(g, new THREE.SphereGeometry(0.15, 12, 8), au, x, 2, -0.45); }
  const n = levelOf(l, "rats") ? 1 + Math.floor(levelOf(l, "rats") / 5) : 0;
  for (let i = 0; i < n; i++) addRat(ratModel({ gold: i === 4, cape: king >= 2, crown: king >= 4 }), i);
  if (king >= 1) { const a = ratModel({ king: true }); addRat(a, 9); if (king >= 3) { rats.at(-1)!.at.set(2.6, 0.62, 3.5); rats.at(-1)!.wait = 1e9; } }
  for (const g of home.children) fuse(g);

  // The collection: five boards of eight, with a gap for every piece that is missing.
  for (const c of [...shelf.children]) scrap(c);
  if (curios.length) {
    const g = new THREE.Group(), m = has(l, "collector", 20) ? au : wood; shelf.add(g);
    mesh(g, box(6.6, 4.9, 0.12), has(l, "collector", 20) ? mat(0x8c2f5a) : dark, 0, 2.45, -0.34); for (const x of [-3.3, 3.3]) mesh(g, box(0.16, 5, 0.9), m, x, 2.5, 0); for (let i = 0; i < 6; i++) mesh(g, box(6.6, 0.12, 0.9), m, 0, 0.1 + i * 0.94, 0); fuse(g);
    for (const id of curios) { const o = curioModel(id); o.scale.setScalar(0.52); o.position.set(-2.9 + (id % 8) * 0.83, 0.17 + (4 - Math.floor(id / 8)) * 0.94, 0.05); o.traverse((k) => { k.castShadow = false; }); shelf.add(o); }
    const lamp = new THREE.PointLight(0xffc987, 16, 9, 1.6); lamp.position.set(0, 4.4, 3); shelf.add(lamp);
  }
}
const ratSpot = (out: THREE.Vector3) => out.set((Math.random() - 0.5) * 9, 0, 1.9 + Math.random() * 4);
function addRat(a: Animal, i: number) { porch.add(a); rats.push({ a, at: ratSpot(new THREE.Vector3()), to: ratSpot(new THREE.Vector3()), wait: i * 0.4, phase: i }); }
/** Rats at home, and up to two of them under somebody's heavy load. */
export function drawRats(dt: number, t: number, help: { n: number; at: THREE.Vector3; dir: number; speed: number }) {
  rats.forEach((r, i) => {
    if (i < help.n && r.wait < 1e8) { const s = i ? -1 : 1; porch.worldToLocal(r.at.set(help.at.x + Math.cos(help.dir) * 0.7 * s, help.at.y - 0.42, help.at.z - Math.sin(help.dir) * 0.7 * s)); r.a.position.copy(r.at); r.a.rotation.y = help.dir - porch.rotation.y; r.phase += help.speed * dt * 4; gait(r.a, r.phase, Math.min(1, help.speed)); r.wait = 0; return; }
    if (r.at.y > 0.01 && r.wait < 1e8) r.at.y = 0; if (Math.abs(r.at.x) > 9 || Math.abs(r.at.z) > 9) ratSpot(r.at);
    r.wait -= dt; const d = _v.subVectors(r.to, r.at).length();
    if (r.wait < 0 && d > 0.15) { r.at.addScaledVector(_v, Math.min(1, (2.6 * dt) / d)); r.phase += dt * 17; const want = Math.atan2(_v.x, _v.z), q = want - r.a.rotation.y; r.a.rotation.y += Math.atan2(Math.sin(q), Math.cos(q)) * Math.min(1, dt * 10); gait(r.a, r.phase, 1); }
    else { gait(r.a, t * 2, 0.04); r.a.userData.head.rotation.x = Math.sin(t * 9 + i) * 0.08; if (r.wait < 0) { r.wait = 0.5 + Math.random() * 3; ratSpot(r.to); } }
    r.a.position.copy(r.at);
  });
}

// ---------- rope, aim and the one behind the hills ----------
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, 0.5, 0), mat(0xd9b878)); rope.visible = false; rope.frustumCulled = false; scene.add(rope);
const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), gold()); tip.visible = false; scene.add(tip);
export function drawRope(from: THREE.Vector3 | null, to: THREE.Vector3 | null, golden: boolean) {
  rope.visible = tip.visible = !!from && !!to; if (!from || !to) return;
  rope.position.copy(from); _v.subVectors(to, from); const l = _v.length(); rope.scale.set(1, l, 1); rope.quaternion.setFromUnitVectors(UP, _v.normalize()); tip.position.copy(to); (rope.material as THREE.MeshStandardMaterial).color.set(golden ? 0xffc53d : 0xd9b878);
}
const shade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, fog: false, depthWrite: false })); shade.frustumCulled = false; shade.visible = false; shade.renderOrder = -1; scene.add(shade);
/** Somebody far bigger sleeps behind the hills. k: how clearly you can make him out. */
export function drawOmen(k: number, t: number) {
  shade.visible = k > 0.01; if (!shade.visible) return;
  shade.geometry = giant.geometry; shade.material.color.copy((scene.fog as THREE.Fog).color).multiplyScalar(0.45); shade.material.opacity = k * 0.85;
  shade.position.set(-60, -12 + Math.sin(t * 0.9) * 5, -235); shade.scale.set(5.6, 5.6 + Math.sin(t * 0.9) * 0.2, 2.4); shade.rotation.y = 0.5;
}
export { glowTexture, pillow, GIANTS, CURIOS, cart2 };
