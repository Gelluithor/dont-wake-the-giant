// A thief is a small ball on the surface of the world: walks on flat parts, climbs steep ones.
import * as THREE from "three";
import { MOVE, NOISE } from "../shared/config.ts";
import { NO_PERKS } from "../shared/perks.ts";
import type { Perks } from "../shared/perks.ts";
import { MAP_R, SPAWN, onGiant, toNow, toRest, worldNormal, worldSdf } from "./giant.ts";

export interface MoveInput { x: number; y: number; run: boolean; sneak: boolean; jump: boolean; yaw: number; hold?: boolean }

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
  /** Standing on him, not on the ground. */
  riding = false;
  gliding = false;
  airJumped = 0;
  hooked: THREE.Vector3 | null = null;
  perks: Perks = NO_PERKS;
  private letGo = 0;
  private air = 0;
  private burst = 0;
  private rest = new THREE.Vector3();
  private hookT = 0;
  /** Seconds left of a ride through the air (mushroom, kite, cannon, balloon): nothing to hit, nothing to steer. */
  aloft = 0;
  /** Tonight's own rules for moving. */
  night = { speed: 1, gravity: 1 };

  /** Pulled along the rope to a spot on a surface. */
  hook(to: THREE.Vector3) { this.hooked = to.clone(); this.hookT = 0; this.mode = "air"; this.riding = false; if (!this.perks.hookSilent) this.bump += 3; }
  /** Thrown off by a sneeze, a kick or a spring. */
  fling(v: THREE.Vector3, letGo = 0.35) { this.vel.copy(v); this.mode = "air"; this.letGo = letGo; this.riding = false; this.hooked = null; }

  ride(v: THREE.Vector3, secs: number) { this.fling(v, 0); this.aloft = secs; }

  reset() {
    this.aloft = 0;
    this.riding = false; this.gliding = false; this.hooked = null; this.airJumped = 0; this.bump = 0;
    this.pos.copy(SPAWN); this.prev.copy(SPAWN); this.vel.set(0, 0, 0);
    this.normal.copy(UP); this.mode = "air"; this.letGo = 0; this.facing = Math.PI;
  }

  step(dt: number, i: MoveInput, load: { speed: number }) {
    const p = this.perks;
    this.prev.copy(this.pos);
    this.bump = 0; this.landed = 0; this.jumped = false; this.gliding = false;
    this.letGo = Math.max(0, this.letGo - dt); this.burst = Math.max(0, this.burst - dt);
    // He moved since the last step: whoever stands on him moves along.
    if (this.riding) toNow(this.rest, this.pos);

    // Where the player wants to go, on flat ground, seen from the camera.
    const s = Math.sin(i.yaw), c = Math.cos(i.yaw);
    _want.set(-s * i.y + c * i.x, 0, -c * i.y - s * i.x);
    const push = Math.min(1, _want.length());
    if (push > 0.05) _want.normalize(); else _want.set(0, 0, 0);
    this.sneaking = i.sneak; this.running = i.run && !i.sneak && push > 0;
    if (push && this.vel.lengthSq() < 0.04 && p.burst) this.burst = 0.7;
    const quick = p.speed * this.night.speed * (this.burst > 0 ? 1.25 : 1);

    if (this.aloft > 0) {
      this.aloft -= dt; this.vel.y -= MOVE.gravity * dt; this.pos.addScaledVector(this.vel, dt); this.facing = Math.atan2(this.vel.x, this.vel.z);
      this.emit = 0; this.moving = false; this.running = false; this.riding = false; this.mode = "air"; this.air = 0; this.airJumped = 0;
      if (this.aloft <= 0) this.vel.set(0, -3, 0);
      return;
    }
    if (this.hooked) {
      this.hookT += dt;
      _t.subVectors(this.hooked, this.pos);
      const far = _t.length();
      this.vel.copy(_t.multiplyScalar(26 / Math.max(far, 0.01)));
      if (far < 1.1 || this.hookT > 1.6) { this.hooked = null; this.vel.multiplyScalar(0.15); this.letGo = 0; }
    } else if (this.mode === "air") {
      this.air += dt;
      this.gliding = !!p.glide && !!i.hold && this.vel.y < 0 && this.air > 0.25;
      if (this.gliding && p.updraft && this.airJumped < 9) { this.airJumped = 9; this.vel.y = 6; }
      this.vel.y -= MOVE.gravity * this.night.gravity * dt;
      if (this.gliding) this.vel.y = Math.max(this.vel.y, -p.glide);
      if (i.jump && this.airJumped < p.airJumps) {
        this.airJumped++; this.jumped = true; this.air = 0;
        this.vel.y = Math.max(this.vel.y, 0) * 0.3 + MOVE.jump * p.airJump;
        if (!p.airSilent) this.bump += NOISE.jump * 0.6 * p.jumpNoise;
      }
      const speed = (this.running || this.gliding ? MOVE.run : MOVE.walk) * load.speed * p.speed * this.night.speed;
      if (push) {
        const vy = this.vel.y; this.vel.y = 0;
        toward(this.vel, _want.clone().multiplyScalar(speed), MOVE.airAccel * p.airControl * (this.gliding ? p.glideTurn : 1) * dt);
        this.vel.y = vy;
      }
    } else {
      this.air = 0; this.airJumped = 0;
      const climbing = this.mode === "climb";
      const speed = load.speed * push * (this.sneaking ? p.sneak : 1) * (climbing ? p.climb : quick) * (climbing
        ? (this.sneaking ? MOVE.climbSneak : this.running ? MOVE.climbRun : MOVE.climb)
        : (this.sneaking ? MOVE.sneak : this.running ? MOVE.run : MOVE.walk));
      // Tilting "up" onto the surface turns walking at a wall into climbing it.
      _q.setFromUnitVectors(UP, this.normal);
      toward(this.vel, _want.clone().applyQuaternion(_q).multiplyScalar(speed), MOVE.accel * dt);
      if (i.jump) {
        this.vel.multiplyScalar(0.8).addScaledVector(this.normal, climbing ? 5 * p.leap : 1.5);
        this.vel.y = Math.max(this.vel.y, 0) + MOVE.jump * p.jump * (climbing ? 0.65 * p.leap : 1);
        this.mode = "air"; this.letGo = 0.22; this.jumped = true;
        this.bump += NOISE.jump * p.jumpNoise;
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
    this.emit = this.mode !== "air" && push && v > 0.3 ? top * (this.mode === "climb" ? p.climbNoise : p.steps) : 0;
    this.riding = this.mode !== "air" && onGiant(this.pos);
    if (this.riding) toRest(this.pos, this.rest);
    // Falling with your hands off the keys is forgiven, steering is not.
    this.moving = push > 0 || this.jumped || !!this.hooked || (this.mode !== "air" && v > 1);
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
    for (let k = 0; k < 8; k++) {
      const d = worldSdf(p.x, p.y, p.z);
      if (d >= r) break;
      worldNormal(p.x, p.y, p.z, n);
      p.addScaledVector(n, r - d + 0.001);
      touching = true;
    }
    // A crease too narrow for him, or one that closes as the giant moves: back out, or up.
    if (touching && worldSdf(p.x, p.y, p.z) < r * 0.6) {
      if (worldSdf(this.prev.x, this.prev.y, this.prev.z) >= r * 0.6) p.copy(this.prev);
      else for (let h = 0.1; h < 12; h += 0.1) if (worldSdf(p.x, p.y + h, p.z) >= r) { p.y += h; break; }
      this.vel.set(0, 0, 0); before.set(0, 0, 0); worldNormal(p.x, p.y, p.z, n);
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
        const reaching = !!this.hooked || (pushing && _want.dot(n) < -0.15);
        if (!reaching || this.letGo > 0) return;
      } else if (this.letGo > 0.15) return;
      const hit = Math.max(0, -into);
      this.landed = hit; this.hooked = null;
      if (hit > NOISE.landSafeSpeed && !(this.perks.glideSoft && this.gliding))
        this.bump += this.perks.landing * Math.min(NOISE.landMax, (hit - NOISE.landSafeSpeed) * NOISE.landPerSpeed);
    }
    // A little give between the two, so the edge does not flicker.
    const limit = this.mode === "climb" ? MOVE.walkable + 0.06 : MOVE.walkable - 0.03;
    this.mode = n.y >= limit ? "walk" : "climb";
    void dt;
  }
}
