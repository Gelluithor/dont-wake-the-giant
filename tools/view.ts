// A turntable for looking at the giants while building them. Not part of the game.
import * as THREE from "three";
import * as S from "../src/scene.ts";
import { headToWorld, pose, setPose, time } from "../src/giant.ts";
Object.assign(window, { shoot: async (g: number, from: number[], to: number[], o: { breath?: number; roll?: number; open?: number; stage?: number } = {}) => {
  await S.showGiant(g); S.resize(); S.setBurrowStage(o.stage ?? 0); time.value = 3; setPose({ breath: o.breath ?? 0.5, roll: o.roll ?? 0, legL: 0, legR: 0 });
  S.followHead(); S.aimMoon(new THREE.Vector3(0, 6, 0), 42);
  S.eyes.forEach((_e, i) => S.setLid(i, i ? 0 : o.open ?? 0));
  S.head.children.filter((c) => c.name === "crown").forEach((c) => S.head.remove(c));
  const c = S.crownMesh(g); c.name = "crown"; S.head.add(c); headToWorld(1, 7.2, -0.6, c.position); c.quaternion.copy(S.eyes[0].g.quaternion); c.rotateZ(-0.16); c.scale.setScalar(1.25);
  S.camera.position.set(from[0], from[1], from[2]); S.camera.lookAt(to[0], to[1], to[2]); void pose;
  S.renderer.render(S.scene, S.camera); return S.renderer.info.render.triangles;
} });
import { CURIOS } from "../shared/curios.ts";
import { COLORS, Thief } from "../src/thief.ts";
import { curioModel, dogModel, lootModel, ratModel, sheepModel } from "../src/models.ts";
import type { LootType } from "../shared/config.ts";
import { UPGRADES } from "../shared/economy.ts";
Object.assign(window, { models: (what: string) => {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x4a5a90); s.add(new THREE.HemisphereLight(0xaab4ff, 0x6b5a3c, 1.4)); const d = new THREE.DirectionalLight(0xffdcae, 2.9); d.position.set(3, 6, 6); s.add(d);
  S.resize(); const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
  const put = (o: THREE.Object3D, x: number, y: number, z = 0) => { o.position.set(x, y, z); s.add(o); };
  if (what === "curios") { CURIOS.forEach((_c, i) => put(curioModel(i), (i % 10) * 1.7 - 7.6, 3 - Math.floor(i / 10) * 1.75)); cam.position.set(0, 3, 17); cam.lookAt(0, 1, 0); }
  if (what === "loot") { (["crumb", "button", "coin", "earring", "ring", "tooth", "watch", "crown"] as LootType[]).forEach((t, i) => { const a = lootModel(t, 0), b = lootModel(t, 3, true); a.rotation.x = b.rotation.x = 0.6; put(a, i * 2.1 - 7.4, 2.5); put(b, i * 2.1 - 7.4, -0.6); });
    [ratModel(), ratModel({ gold: true }), ratModel({ cape: true, crown: true }), ratModel({ king: true }), sheepModel(1), sheepModel(15), dogModel()].forEach((a, i) => { a.rotation.y = 0.7; put(a, i * 2 - 6, -4); }); cam.position.set(0, 1, 19); cam.lookAt(0, -0.6, 0); }
  if (what === "thieves") { const lv = (n: number) => Object.fromEntries(UPGRADES.map((u) => [u.id, n]));
    [0, 5, 10, 15, 20].forEach((n, i) => [0, 1].forEach((back) => { const t = new Thief(COLORS[i % 6]), at = new THREE.Vector3(i * 1.25 - 2.5, 0.45, back * 0), p = { mode: "walk" as const, normal: new THREE.Vector3(0, 1, 0), facing: back ? Math.PI - 0.5 : 0.35, vel: new THREE.Vector3(back ? 4 : 0, 0, 0), sneaking: false, running: false, gliding: false, landed: 0 }; t.wear(lv(n)); for (let k = 0; k < 40; k++) t.pose(p, at, 0.05, false, false); for (let k = 0; k < 20; k++) t.draw(n ? 4 : 1, 0.05); t.group.position.y = back ? -1.7 : 0; s.add(t.group); }));
    cam.position.set(0, -0.1, 7.6); cam.lookAt(0, -0.15, 0); }
  S.renderer.render(s, cam);
} });
