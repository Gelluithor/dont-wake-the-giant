// A thief is a small ball on the surface of the world: walks on flat parts, climbs steep ones.
import * as THREE from "three";
import { MOVE, NOISE } from "../shared/config.ts";
import { MAP_R, SPAWN, worldNormal, worldSdf } from "./giant.ts";

export interface MoveInput { x: number; y: number; run: boolean; sneak: boolean; jump: boolean; yaw: number }

const UP = new THREE.Vector3(0, 1, 0);
const _want = new THREE.Vector3(), _q = new THREE.Quaternion(), _t = new THREE.Vector3();
const toward = (v: THREE.Vector3, target: THREE.Vector3, max: number) => {
  _t.subVectors(target, v);
  const l = _t.length();
  if (l <= max) v.copy(target); else v.addScaledVector(_t, max / l);
};

export class Player {
  pos = SPAWN.clone();
  prev = SPAWN.clone();
  vel = new THREE.Vector3();
  normal = UP.clone();
  facing = Math.PI;
  mode: "walk" | "climb" | "air" = "air";
  sneaking = false;
  running = false;
  /** For the noise rules. */
  emit = 0;
  bump = 0;
  moving = false;
  landed = 0;
  jumped = false;
  private letGo = 0;

  reset() {
    this.pos.copy(SPAWN); this.prev.copy(SPAWN); this.vel.set(0, 0, 0);
    this.normal.copy(UP); this.mode = "air"; this.letGo = 0; this.facing = Math.PI;
  }

  step(dt: number, i: MoveInput, load: { speed: number }) {
    this.prev.copy(this.pos);
    this.bump = 0; this.landed = 0; this.jumped = false;
    this.letGo = Math.max(0, this.letGo - dt);

    // Where the player wants to go, on flat ground, seen from the camera.
    const s = Math.sin(i.yaw), c = Math.cos(i.yaw);
    _want.set(-s * i.y + c * i.x, 0, -c * i.y - s * i.x);
    const push = Math.min(1, _want.length());
    if (push > 0.05) _want.normalize(); else _want.set(0, 0, 0);
    this.sneaking = i.sneak; this.running = i.run && !i.sneak && push > 0;

    if (this.mode === "air") {
      this.vel.y -= MOVE.gravity * dt;
      const speed = (this.running ? MOVE.run : MOVE.walk) * load.speed;
      if (push) {
        const vy = this.vel.y; this.vel.y = 0;
        toward(this.vel, _want.clone().multiplyScalar(speed), MOVE.airAccel * dt);
        this.vel.y = vy;
      }
    } else {
      const climbing = this.mode === "climb";
      const speed = load.speed * push * (climbing
        ? (this.sneaking ? MOVE.climbSneak : this.running ? MOVE.climbRun : MOVE.climb)
        : (this.sneaking ? MOVE.sneak : this.running ? MOVE.run : MOVE.walk));
      // Tilting "up" onto the surface turns walking at a wall into climbing it.
      _q.setFromUnitVectors(UP, this.normal);
      toward(this.vel, _want.clone().applyQuaternion(_q).multiplyScalar(speed), MOVE.accel * dt);
      if (i.jump) {
        this.vel.multiplyScalar(0.8).addScaledVector(this.normal, climbing ? 5 : 1.5);
        this.vel.y = Math.max(this.vel.y, 0) + MOVE.jump * (climbing ? 0.65 : 1);
        this.mode = "air"; this.letGo = 0.22; this.jumped = true;
        this.bump += NOISE.jump;
      }
    }
    const before = this.vel.clone();
    this.pos.addScaledVector(this.vel, dt);

    // Invisible edge of the clearing.
    const d = Math.hypot(this.pos.x, this.pos.z);
    if (d > MAP_R) { this.pos.x *= MAP_R / d; this.pos.z *= MAP_R / d; }

    this.collide(before, push > 0, dt);

    const v = this.vel.length();
    const top = this.mode === "climb"
      ? (this.sneaking ? NOISE.climbSneak : this.running ? NOISE.climbRun : NOISE.climb)
      : (this.sneaking ? NOISE.sneak : this.running ? NOISE.run : NOISE.walk);
    this.emit = this.mode !== "air" && push && v > 0.3 ? top : 0;
    // Falling with your hands off the keys is forgiven, steering is not.
    this.moving = push > 0 || this.jumped || (this.mode !== "air" && v > 1);
    if (push && v > 0.2) this.turn(this.mode === "climb" ? _t.copy(this.normal).negate() : _want, dt);
  }

  private turn(dir: THREE.Vector3, dt: number) {
    if (Math.hypot(dir.x, dir.z) < 0.15) return;
    const want = Math.atan2(dir.x, dir.z);
    const diff = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
    this.facing += diff * Math.min(1, dt * 14);
  }

  private collide(before: THREE.Vector3, pushing: boolean, dt: number) {
    const p = this.pos, r = MOVE.radius, n = this.normal;
    const wasAir = this.mode === "air";
    let touching = false;
    for (let k = 0; k < 4; k++) {
      const d = worldSdf(p.x, p.y, p.z);
      if (d >= r) break;
      worldNormal(p.x, p.y, p.z, n);
      p.addScaledVector(n, r - d + 0.001);
      touching = true;
    }
    if (!touching && !wasAir) {
      // Stay glued to the surface, unless you run off an edge.
      const d = worldSdf(p.x, p.y, p.z);
      if (d < r + 0.4) {
        const old = n.y;
        worldNormal(p.x, p.y, p.z, n);
        const edge = this.running && old > MOVE.walkable && n.y < MOVE.walkable;
        if (!edge) { p.addScaledVector(n, -(d - r)); touching = true; }
      }
    }
    if (!touching) { this.mode = "air"; return; }

    const into = before.dot(n);
    if (into < 0) this.vel.addScaledVector(n, -this.vel.dot(n));
    if (n.y < MOVE.overhang) { this.mode = "air"; this.vel.addScaledVector(n, 1); return; }

    if (wasAir) {
      if (n.y < MOVE.walkable) {
        // Grab a wall only when reaching for it, and not right after letting go.
        const reaching = pushing && _want.dot(n) < -0.15;
        if (!reaching || this.letGo > 0) return;
      } else if (this.letGo > 0.15) return;
      const hit = Math.max(0, -into);
      this.landed = hit;
      if (hit > NOISE.landSafeSpeed)
        this.bump += Math.min(NOISE.landMax, (hit - NOISE.landSafeSpeed) * NOISE.landPerSpeed);
    }
    // A little give between the two, so the edge does not flicker.
    const limit = this.mode === "climb" ? MOVE.walkable + 0.06 : MOVE.walkable - 0.03;
    this.mode = n.y >= limit ? "walk" : "climb";
    void dt;
  }
}
