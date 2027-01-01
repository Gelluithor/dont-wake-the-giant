import * as THREE from "three";
import { EYE, LOOT, MOVE } from "../shared/config.ts";
import type { LootType } from "../shared/config.ts";
import { canTake, createWorld, grab, loadOf, sell, step } from "../shared/rules.ts";
import type { GameEvent, Report, World } from "../shared/rules.ts";
import {
  EYES, EYE_R, HEAD_FWD, HEAD_UP, LAIR, LAIR_R, MOUND, PILLOW, ROCKS, SPOTS,
  breathCurve, breathe, breathing, buildGiantGeometry, groundHeight, headToWorld, placeSpots, setBreath, worldSdf,
} from "./giant.ts";
import { Particles } from "./fx.ts";
import { Hud } from "./hud.ts";
import { Input } from "./input.ts";
import { Player } from "./player.ts";
import { loadSettings, saveSettings } from "./settings.ts";
import { Sound } from "./audio.ts";
import { Thief } from "./thief.ts";

const ME = "me";
const STEP = 1 / 60;
const canvas = document.getElementById("view") as HTMLCanvasElement;
const settings = loadSettings();
const input = new Input(canvas);
const hud = new Hud();
const sound = new Sound();
sound.volume = settings.volume;
input.onTouch = () => sound.start();

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x27304f);
scene.fog = new THREE.Fog(0x27304f, 60, 150);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xaebcf0, 0x5a4a44, 1.5));
const moon = new THREE.DirectionalLight(0xffe2b8, 2.4);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.08;
scene.add(moon, moon.target);

const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = scene) => { parent.add(o); return o; };
const grey = (c: number, flat = true) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: flat });

const ground = new THREE.PlaneGeometry(240, 240, 90, 90).rotateX(-Math.PI / 2);
const gp = ground.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, groundHeight(gp.getX(i), gp.getZ(i)));
ground.computeVertexNormals();
add(new THREE.Mesh(ground, grey(0x5d6470))).receiveShadow = true;

const giant = add(new THREE.Mesh(buildGiantGeometry(), breathing(grey(0xb0aca6))));
giant.castShadow = giant.receiveShadow = true;
giant.customDepthMaterial = breathing(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
giant.frustumCulled = false;

const blob = (b: { c: number[]; r: number[] }, c: number) => {
  const m = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), grey(c)));
  m.position.set(b.c[0], b.c[1], b.c[2]); m.scale.set(b.r[0], b.r[1], b.r[2]);
  m.castShadow = m.receiveShadow = true;
};
blob(PILLOW, 0x8d93a3); blob(MOUND, 0x6d6a62); ROCKS.forEach((r) => blob(r, 0x777b84));
const door = add(new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), new THREE.MeshBasicMaterial({ color: 0xffb84d })));
door.position.set(LAIR.x + 0.75, 1.15, LAIR.z + 0.95); door.lookAt(LAIR.x - 3, 1.4, LAIR.z - 4.2);
const rug = add(new THREE.Mesh(new THREE.RingGeometry(LAIR_R - 0.25, LAIR_R, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83d })));
rug.position.set(LAIR.x, 0.06, LAIR.z);
const lamp = add(new THREE.PointLight(0xffa94d, 60, 22, 1.8)); lamp.position.set(LAIR.x - 0.5, 2.6, LAIR.z - 0.5);

// Trees only as tall as his feet: they show how big he is.
{
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 5.5, 6), grey(0x4a545c), 130);
  const m = new THREE.Matrix4(); let n = 0;
  for (let i = 0; n < 130; i++) {
    const a = i * 2.39996, r = 50 + ((i * 7.3) % 45), x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.7 + ((i * 13) % 10) / 9;
    m.makeScale(s, s, s).setPosition(x, groundHeight(x, z) + 2.6 * s, z);
    trees.setMatrixAt(n++, m);
  }
  add(trees);
}

// ---------- his eyes ----------
const HEAD_Q = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), HEAD_UP, HEAD_FWD));
const eyes = EYES.map((e) => {
  const g = add(new THREE.Group());
  headToWorld(e.x, e.y, e.z, g.position); g.quaternion.copy(HEAD_Q);
  const ball = add(new THREE.Group(), g);
  add(new THREE.Mesh(new THREE.SphereGeometry(EYE_R, 28, 20), new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.3, emissive: 0xfff0c8, emissiveIntensity: 0.35 })), ball);
  const disc = (r: number, c: number) => {
    const a = Math.asin(r / EYE_R);
    add(new THREE.Mesh(new THREE.SphereGeometry(EYE_R * (1.004 + (1 - r) * 0.012), 24, 8, 0, Math.PI * 2, 0, a).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })), ball);
  };
  disc(1.0, 0xe08a2c); disc(0.48, 0x140d10);
  const skin = grey(0xa39e97, false);
  const upper = add(new THREE.Mesh(new THREE.SphereGeometry(EYE_R * 1.07, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), skin), g);
  const lower = add(new THREE.Mesh(new THREE.SphereGeometry(EYE_R * 1.06, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), skin), g);
  lower.rotation.x = Math.PI * 0.86;
  return { g, ball, upper, lower, open: 0 };
});
const beam = new THREE.SpotLight(0xfff0b8, 0, 130, 0.11, 0.5, 0.25);
scene.add(beam, beam.target);
const cone = add(new THREE.Mesh(
  new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
const gaze = LAIR.clone();
const mouth = headToWorld(0, -4, 9);

// ---------- loot ----------
const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.35, metalness: 0.4, emissive: 0x8a5200, emissiveIntensity: 0.7 });
const plain = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, emissive: c, emissiveIntensity: 0.25 });
const shapes: Record<LootType, () => THREE.Object3D> = {
  crumb: () => new THREE.Mesh(new THREE.DodecahedronGeometry(0.36), plain(0xe0a35a)),
  button: () => new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.26, 18), plain(0xd8574a)),
  coin: () => new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.16, 22), gold()),
  earring: () => new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.14, 8, 22), gold()),
  ring: () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.2, 8, 22).rotateX(Math.PI / 2), gold()));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), plain(0x4fc3e8)); gem.position.set(0, 0.25, 0.8); g.add(gem);
    return g;
  },
  tooth: () => new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.6, 3, 6), gold()),
  watch: () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 24), gold()));
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.34, 24), plain(0xfff4d6)); g.add(f);
    const k = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 12).rotateX(Math.PI / 2), gold()); k.position.z = -1.2; g.add(k);
    return g;
  },
};
const placed = placeSpots();
const lootMeshes = SPOTS.map((s, i) => {
  const o = add(shapes[s.type]());
  o.traverse((m) => { m.castShadow = true; });
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), placed[i].normal);
  // A soft pillar of light so loot can be found from afar.
  const glow = add(new THREE.Mesh(new THREE.ConeGeometry(0.28, 3.2, 8, 1, true).translate(0, 2, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd97a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  return { o, glow, pos: placed[i].pos.clone() };
});

// ---------- play ----------
const player = new Player();
const thief = new Thief(0xd9643a);
add(thief.group);
const fx = new Particles(); add(fx.points);
let world: World;
let first = true;
let started = false, paused = false;
let yaw = 0.35, pitch = 0.16;
let outT = 0, shake = 0, stride = 0, pryTick = 0;
let target: { id: number; ok: boolean } | null = null;
let prying = -1;
const at = new THREE.Vector3(), camAt = new THREE.Vector3().copy(player.pos);

function newRound() {
  world = createWorld(SPOTS.map((s) => s.type), { tutorial: first });
  first = false; started = false;
  player.reset(); thief.ragdoll = false; outT = 0; prying = -1;
  yaw = 0.35; pitch = 0.16;
  hud.results(null, again);
}
newRound();
function again() { newRound(); void input.lock(); }

function startBlow() {
  const dir = new THREE.Vector3().subVectors(player.pos, mouth).setY(0).normalize();
  thief.launch(new THREE.Vector3(dir.x * 25, 15, dir.z * 25));
  outT = EYE.blownSeconds;
  sound.blow(); shake = 1;
  for (let i = 0; i < 90; i++) {
    const k = Math.random();
    fx.burst(_v.copy(mouth).lerp(player.pos, k), 1, 0xdfe8ff, 2.5, new THREE.Vector3(dir.x * 26, 4, dir.z * 26), 0.9, 0);
  }
}
const _v = new THREE.Vector3(), _look = new THREE.Vector3();
const MAX_ROLL = 0.42;

function onEvent(e: GameEvent) {
  switch (e.k) {
    case "warn": sound.warn(e.len); hud.shout("He's waking up…", "warn", e.len); break;
    case "open": sound.open(); hud.shout("FREEZE!", "open", 1.3); shake = Math.max(shake, 0.5); break;
    case "close": sound.close(); break;
    case "caught":
      if (e.safe) hud.note("He saw that! Next time, let go of everything.", 3.5);
      else { startBlow(); hud.note(e.lost ? "Blown away! Your loot is back on the giant." : "Blown away!"); }
      break;
    case "pick":
      sound.pick(e.count); fx.burst(lootMeshes[e.loot].pos, 12, 0xffd97a, 2.4); shake = Math.max(shake, 0.12);
      if (world.sold === 0 && e.count === 1) hud.note("Carry it to the glowing burrow. More loot at once pays more.", 4);
      break;
    case "sell":
      sound.sell(e.count); fx.burst(_v.copy(player.pos), 14 + e.count * 7, 0xffc83d, 3.5, new THREE.Vector3(0, 7, 0), 1.1, 14);
      shake = Math.max(shake, 0.25); hud.note(`+${e.value}${e.mult > 1 ? `  (x${+e.mult.toFixed(2)})` : ""}`, 1.8);
      break;
    case "over": sound.end(); document.exitPointerLock?.(); hud.results(world, again); break;
  }
}

function findTarget() {
  target = null;
  if (outT > 0 || inLair()) return;
  let best = MOVE.reach;
  for (const l of world.loot) {
    if (l.state !== "there") continue;
    const d = lootMeshes[l.id].pos.distanceTo(player.pos);
    if (d < best) { best = d; target = { id: l.id, ok: canTake(world, ME, l.id) }; }
  }
}
const inLair = () => Math.hypot(player.pos.x - LAIR.x, player.pos.z - LAIR.z) < LAIR_R && player.pos.y < 3;

let jumpQueued = false, grabQueued = false;
function tick() {
  if (!started) {
    if (input.x || input.y || jumpQueued) started = true;
  }
  setBreath(breathCurve(world.breath));
  const load = loadOf(world, ME);
  if (outT > 0) {
    thief.tumble();
    outT -= STEP;
    if (outT <= 0) { thief.ragdoll = false; player.reset(); }
  } else {
    player.step(STEP, { x: input.x, y: input.y, run: input.run, sneak: input.sneak, jump: jumpQueued && player.mode !== "air", yaw }, load);
    if (player.jumped) sound.jump();
    if (player.landed > 5) { sound.land(Math.min(1, player.landed / 20)); shake = Math.max(shake, Math.min(0.5, player.landed / 40)); }
    if (player.mode !== "air") {
      stride += player.vel.length() * STEP;
      if (stride > 1.35) { stride = 0; sound.step(player.sneaking ? 0 : player.running ? 1 : 0.4); }
    }
  }
  if (player.mode !== "air") jumpQueued = false;

  breatheLoot();
  findTarget();
  const events: GameEvent[] = [];
  prying = -1;
  if (target?.ok) {
    if (LOOT[world.loot[target.id].type].pry > 0) { if (input.down("KeyE")) prying = target.id; }
    else if (grabQueued) grab(world, ME, target.id, events);
  }
  // Grabbing small things under the open eye counts as moving too.
  const grabbing = grabQueued && !!target;
  grabQueued = false;
  if (prying >= 0 && (pryTick += STEP) > 0.16) { pryTick = 0; sound.pry(); fx.burst(lootMeshes[prying].pos, 2, 0xffe9a0, 2); }

  if (started) {
    if (outT <= 0 && inLair()) sell(world, ME, events);
    const report: Report = {
      id: ME, emit: player.emit, bump: player.bump, prying,
      moving: player.moving || prying >= 0 || grabbing, out: outT > 0,
    };
    step(world, STEP, [report], events);
  }
  events.forEach(onEvent);
}

function breatheLoot() {
  for (let i = 0; i < lootMeshes.length; i++) breathe(placed[i].pos, lootMeshes[i].pos);
}

// ---------- drawing ----------
function drawEyes(dt: number, t: number) {
  const eye = world.eye;
  const trembling = eye === "warn" ? Math.sin(t * 55) * 0.05 : 0;
  // While it hunts, the gaze sweeps; if you have moved, it finds you.
  const seen = world.caught.length > 0;
  _v.copy(outT > 0 ? thief.joints[0] : player.pos);
  if (!seen) { _v.x += Math.sin(t * 2.1) * 9; _v.z += Math.cos(t * 1.7) * 6; }
  gaze.lerp(_v, 1 - Math.exp(-dt * (seen ? 12 : 4)));
  eyes.forEach((e, i) => {
    const want = i === 0 ? (eye === "open" ? 1 : eye === "warn" ? 0.16 : 0) : 0;
    e.open += (want - e.open) * (1 - Math.exp(-dt * (eye === "open" ? 22 : 9)));
    e.upper.rotation.x = Math.PI * 0.46 - e.open * Math.PI * 0.78 + trembling;
    e.lower.rotation.x = Math.PI * (0.86 + e.open * 0.38);
    // The pupil follows, but never rolls out of sight behind the lids.
    _look.subVectors(gaze, e.g.position).normalize();
    const off = _look.angleTo(HEAD_FWD);
    if (off > MAX_ROLL) _look.lerpVectors(HEAD_FWD, _look, Math.sin(MAX_ROLL) / Math.max(0.3, Math.sin(Math.min(off, Math.PI / 2)))).normalize();
    e.ball.lookAt(_look.add(e.g.position));
  });
  const o = eyes[0].open > 0.4 ? eyes[0].open : 0;
  const from = eyes[0].g.position;
  beam.position.copy(from); beam.target.position.copy(gaze); beam.intensity = o * 90;
  const len = from.distanceTo(gaze) * 1.05;
  cone.position.copy(from); cone.lookAt(gaze); cone.scale.set(len * 0.06, len * 0.06, len);
  (cone.material as THREE.MeshBasicMaterial).opacity = o * 0.1; // always drawn, so its shader is ready before the first scare
}

function drawCamera(dt: number, t: number) {
  _v.copy(outT > 0 ? thief.joints[1] : at).y += 0.9;
  camAt.lerp(_v, 1 - Math.exp(-dt * (outT > 0 ? 6 : 18)));
  const cp = Math.cos(pitch);
  const dir = new THREE.Vector3(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
  // March out from the thief and stop before the camera enters something.
  const wantD = outT > 0 ? 9 : 6.6;
  let d = 0.5;
  while (d < wantD) {
    const s = worldSdf(camAt.x + dir.x * d, camAt.y + dir.y * d, camAt.z + dir.z * d) - 0.3;
    if (s < 0.05) break;
    d += Math.min(s, 0.8);
  }
  dist += (Math.min(d, wantD) - dist) * (1 - Math.exp(-dt * (d < dist ? 25 : 5)));
  camera.position.copy(camAt).addScaledVector(dir, dist);
  camera.lookAt(camAt);
  let k = shake * shake * 0.35;
  if (world.eye === "warn") k += 0.05;
  if (settings.shake) {
    camera.position.x += Math.sin(t * 61) * k; camera.position.y += Math.sin(t * 53 + 1) * k;
    camera.rotation.z += Math.sin(t * 47) * k * 0.06;
  }
  shake = Math.max(0, shake - dt * 1.8);
}
let dist = 6.6;

let pausedAt = 0;
let acc = 0, last = performance.now(), clock = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  resize();
  const sens = 0.0023 * settings.sensitivity;
  if (!paused && !world.over) {
    yaw -= input.dx * sens;
    pitch = Math.max(-1.2, Math.min(1.35, pitch + input.dy * sens));
    if (input.hit("Space")) jumpQueued = true;
    if (input.hit("KeyE")) grabQueued = true;
    if (input.hit("Escape", "KeyP")) setPaused(true);
    acc += dt;
    while (acc >= STEP) { acc -= STEP; tick(); if (world.over) break; }
    if (!input.down("Space")) jumpQueued = false;
  } else if (world.over && input.hit("Enter", "Space", "KeyE")) again();
  else if (paused && now - pausedAt > 300 && input.hit("Escape", "KeyP")) setPaused(false);
  input.endFrame();
  if (!paused) { clock += dt; draw(dt, clock); }
  renderer.render(scene, camera);
}

function draw(dt: number, t: number) {
  at.lerpVectors(player.prev, player.pos, acc / STEP);
  const load = loadOf(world, ME);
  if (!thief.ragdoll) thief.pose(player, at, dt, load.heavy, prying >= 0);
  thief.draw(load.items.length - (load.heavy ? 1 : 0));
  world.loot.forEach((l, i) => {
    const m = lootMeshes[i];
    const big = l.state === "carried" && LOOT[l.type].heavy;
    m.o.visible = l.state === "there" || big;
    m.glow.visible = l.state === "there";
    if (big) { m.o.position.copy(thief.hands); m.o.scale.setScalar(0.5); }
    else {
      m.o.position.copy(m.pos).addScaledVector(placed[i].normal, 0.12); m.o.scale.setScalar(1);
      if (l.pry > 0) m.o.position.addScaledVector(placed[i].normal, 0.35 * (l.pry / LOOT[l.type].pry));
      m.glow.position.copy(m.pos);
    }
  });
  fx.update(dt);
  drawEyes(dt, t); drawCamera(dt, t);
  moon.target.position.copy(camAt); moon.position.copy(camAt).add(_v.set(24, 42, 26));
  sound.update(dt, world.breath, world.eye === "sleep", world.eye === "open", world.noise);
  hud.update(world, ME, dt, world.eye === "open" || outT > 0 ? null : target);
}

function resize() {
  const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, 2);
  if (canvas.width === Math.floor(w * r) && canvas.height === Math.floor(h * r)) return;
  renderer.setPixelRatio(r); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---------- pause ----------
const el = (id: string) => document.getElementById(id) as HTMLInputElement;
function setPaused(on: boolean) {
  if (world.over || paused === on) return;
  paused = on; pausedAt = performance.now(); el("pause").hidden = !on; input.release(); sound.mute(on);
  if (on) document.exitPointerLock?.(); else void input.lock();
}
el("sVol").value = String(settings.volume); el("sSens").value = String(settings.sensitivity); el("sShake").checked = settings.shake;
el("sVol").oninput = () => { settings.volume = +el("sVol").value; sound.volume = settings.volume; saveSettings(settings); };
el("sSens").oninput = () => { settings.sensitivity = +el("sSens").value; saveSettings(settings); };
el("sShake").onchange = () => { settings.shake = el("sShake").checked; saveSettings(settings); };
el("resume").onclick = () => setPaused(false);
el("restart").onclick = () => { setPaused(false); newRound(); };
canvas.addEventListener("click", () => { if (!paused && !world.over) void input.lock(); });
document.addEventListener("pointerlockchange", () => {
  if (input.locked) hud.hideHelp(); else if (!world.over) setPaused(true);
});
addEventListener("blur", () => { if (started) setPaused(true); });

if (import.meta.env.DEV) Object.assign(window, { game: {
  get world() { return world; }, player, thief, camera, renderer, loot: lootMeshes, scene,
  get yaw() { return yaw; }, look(y: number, p: number) { yaw = y; pitch = p; }, put(x: number, y: number, z: number) { player.pos.set(x, y, z); player.prev.copy(player.pos); }, get out() { return outT; }, get paused() { return paused; },
} });
// Build every shader and draw once now, not in the middle of the first scare.
resize(); draw(0, 0); renderer.compile(scene, camera); renderer.render(scene, camera);
last = performance.now();
requestAnimationFrame(frame);
