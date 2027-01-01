// The giant in play: his mesh, how he moves (breath, rolling, sleepwalking) and everything solid.
import * as THREE from "three";
import { SPOT_TYPES } from "../shared/config.ts";
import {
  EYES, EYE_R, FWY, FWZ, HEAD, HEAD_SCALE, UPY, UPZ, blend, buildBody, partSdf, prim, smin, toWorld,
} from "./body.ts";
import type { Body, Part, Prim, V3 } from "./body.ts";

export { EYES, EYE_R, HEAD_SCALE };
export const HEAD_UP = new THREE.Vector3(0, UPY, UPZ);
export const HEAD_FWD = new THREE.Vector3(0, FWY, FWZ);
export const headToWorld = (x: number, y: number, z: number, out = new THREE.Vector3()) => out.set(...toWorld(x, y, z));

// ---- colours ----
export interface Palette {
  skin: number; blush: number; top: number; top2: number; legs: number; legs2: number;
  hair: number; hair2: number; sock: number; sock2: number; trim: number; hat: number; hat2: number;
  /** 0 stripes, 1 knitted, 2 dots, 3 stars, 4 tailored, 5 diamonds */
  pattern: number;
}
export const PALETTES: Palette[] = [
  { skin: 0xf0b48c, blush: 0xe56a54, top: 0xf3e6c8, top2: 0x2f8f8a, legs: 0x2f7f86, legs2: 0xf3e6c8, hair: 0xe2702a, hair2: 0x8f3512, sock: 0xd9483b, sock2: 0xf6dfae, trim: 0xe9b949, hat: 0, hat2: 0, pattern: 0 },
  { skin: 0xf3c6a2, blush: 0xf04a3e, top: 0x5f8f3e, top2: 0x456e2c, legs: 0x8a5b3a, legs2: 0x6e452b, hair: 0xf2cf5b, hair2: 0xb98420, sock: 0xf2e7cf, sock2: 0x7fb0c8, trim: 0xf0e2bd, hat: 0xd8443a, hat2: 0xf6e7c6, pattern: 1 },
  { skin: 0xd99a72, blush: 0xc94f45, top: 0x8a4fb0, top2: 0xf5d465, legs: 0x8a4fb0, legs2: 0xf5d465, hair: 0x3b2a2a, hair2: 0x191013, sock: 0xffffff, sock2: 0xffffff, trim: 0xf27d9b, hat: 0, hat2: 0, pattern: 2 },
  { skin: 0xe8bfa8, blush: 0xdb6f78, top: 0x32508f, top2: 0xf6e6a2, legs: 0x32508f, legs2: 0xf6e6a2, hair: 0xe9edf3, hair2: 0x8b98ae, sock: 0x9fc4d8, sock2: 0x32508f, trim: 0xf4f1ea, hat: 0x32508f, hat2: 0xf6e6a2, pattern: 3 },
  { skin: 0xf0b997, blush: 0xd9584a, top: 0xb8322c, top2: 0xf0c04a, legs: 0xe8dcc2, legs2: 0xc8b794, hair: 0x6b3d22, hair2: 0x34190d, sock: 0x2c2a33, sock2: 0x2c2a33, trim: 0xf0c04a, hat: 0, hat2: 0, pattern: 4 },
  { skin: 0xc9a58e, blush: 0xb04a52, top: 0x5b2a77, top2: 0xe9b949, legs: 0x3c2350, legs2: 0xe9b949, hair: 0xb9bcc8, hair2: 0x5f6275, sock: 0x8c1f3b, sock2: 0xe9b949, trim: 0xfaf3e6, hat: 0x8c1f3b, hat2: 0xe9b949, pattern: 5 },
];

// ---- how he moves: the same on the CPU (collision) and in the shader ----
export interface Pose { breath: number; roll: number; legL: number; legR: number; shudder: number }
export const pose: Pose = { breath: 0, roll: 0, legL: 0, legR: 0, shudder: 0 };
const PIVOT = 2.5;
const uniforms = { uBreath: { value: 0 }, uRoll: { value: 0 }, uLeg: { value: new THREE.Vector2() }, uTime: { value: 0 } };
export const time = uniforms.uTime;
export function setPose(p: Partial<Pose>) {
  Object.assign(pose, p);
  uniforms.uBreath.value = pose.breath; uniforms.uRoll.value = pose.roll; uniforms.uLeg.value.set(pose.legL, pose.legR);
}
/** 0 = lungs empty, 1 = full. Slow in, quicker out, like a snore. */
export const breathCurve = (t: number) =>
  t < 0.55 ? 0.5 - 0.5 * Math.cos((t / 0.55) * Math.PI) : 0.5 + 0.5 * Math.cos(((t - 0.55) / 0.45) * Math.PI);

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function shift(x: number, y: number, z: number, out: THREE.Vector3) {
  const ex = x / 11, ey = (y - 6) / 12, ez = (z + 4) / 11;
  const w = Math.exp(-(ex * ex + ey * ey + ez * ez)) * pose.breath * Math.min(1, Math.max(0, y / 4));
  const leg = ss(11, 27, z) * 5 * (x > 0 ? pose.legR * ss(1, 4, x) : pose.legL * ss(1, 4, -x));
  return out.set(x * 0.05 * w, 1.15 * w + leg, 0);
}
const GLSL = `
uniform float uBreath; uniform float uRoll; uniform vec2 uLeg;
vec3 shiftOf(vec3 p){
  vec3 e=(p-vec3(0.,6.,-4.))/vec3(11.,12.,11.);
  float w=exp(-dot(e,e))*uBreath*clamp(p.y/4.,0.,1.);
  float leg=smoothstep(11.,27.,p.z)*5.*(p.x>0.?uLeg.y*smoothstep(1.,4.,p.x):uLeg.x*smoothstep(1.,4.,-p.x));
  return vec3(p.x*.05*w,1.15*w+leg,0.);
}
mat3 rollOf(){ float c=cos(uRoll),s=sin(uRoll); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }`;
const _b = new THREE.Vector3();
/** A point of the resting giant, where it is right now. */
export function toNow(rest: THREE.Vector3, out: THREE.Vector3) {
  shift(rest.x, rest.y, rest.z, _b);
  const x = rest.x + _b.x, y = rest.y + _b.y - PIVOT, z = rest.z + _b.z, c = Math.cos(pose.roll), s = Math.sin(pose.roll);
  return out.set(x * c - y * s, x * s + y * c + PIVOT, z);
}
/** The other way round (close enough for something this soft). */
export function toRest(now: THREE.Vector3, out: THREE.Vector3) {
  const c = Math.cos(pose.roll), s = Math.sin(pose.roll), y0 = now.y - PIVOT;
  const x = now.x * c + y0 * s, y = -now.x * s + y0 * c + PIVOT, z = now.z;
  out.set(x, y, z);
  for (let i = 0; i < 2; i++) { shift(out.x, out.y, out.z, _b); out.set(x - _b.x, y - _b.y, z - _b.z); }
  return out;
}

// ---- material ----
const col = (c: number) => new THREE.Color(c);
export const paint = {
  uSkin: { value: col(0) }, uBlush: { value: col(0) }, uTop: { value: col(0) }, uTop2: { value: col(0) }, uLegs: { value: col(0) }, uLegs2: { value: col(0) },
  uHair: { value: col(0) }, uHair2: { value: col(0) }, uSock: { value: col(0) }, uSock2: { value: col(0) }, uTrim: { value: col(0) }, uHat: { value: col(0) }, uHat2: { value: col(0) },
  uPattern: { value: 0 },
};
export function setPalette(p: Palette) {
  for (const k of ["skin", "blush", "top", "top2", "legs", "legs2", "hair", "hair2", "sock", "sock2", "trim", "hat", "hat2"] as const)
    (paint[("u" + k[0].toUpperCase() + k.slice(1)) as keyof typeof paint].value as THREE.Color).set(p[k]);
  paint.uPattern.value = p.pattern;
}
export const rim = { value: new THREE.Color(0x7fa0ff) };

export function giantMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, paint, { uRim: rim });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${GLSL}\nattribute float mat; attribute float shade; attribute float coord;
        varying vec3 vRest; varying float vShade; varying float vCoord; flat varying int vMat; varying vec3 vRestN;`)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = rollOf()*objectNormal;")
      .replace("#include <begin_vertex>", `vRest=position; vRestN=normal; vShade=shade; vCoord=coord; vMat=int(mat+.5);
        vec3 transformed = rollOf()*(position+shiftOf(position)-vec3(0.,${PIVOT.toFixed(1)},0.))+vec3(0.,${PIVOT.toFixed(1)},0.);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vRest; varying float vShade; varying float vCoord; flat varying int vMat; varying vec3 vRestN;
        uniform vec3 uSkin,uBlush,uTop,uTop2,uLegs,uLegs2,uHair,uHair2,uSock,uSock2,uTrim,uHat,uHat2,uRim; uniform float uPattern;
        float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
        float line(float x,float w){ float d=fwidth(x)*.9+.0001; return smoothstep(w+d,w-d,abs(fract(x)-.5)); }
        float aa(){ return length(fwidth(vRest))*.3+.002; }
        float disc(vec2 p,float r){ float d=length(p),a=aa(); return smoothstep(r+a,r-a,d); }
        float star(vec2 p,float r){ float a=atan(p.y,p.x),d=length(p)*(1.+.32*cos(a*5.)); float w=aa(); return smoothstep(r+w,r-w,d); }
        vec3 weave(vec3 c,vec2 p,float s){ return c*(1.-.05*s+.1*s*vn(p*9.)); }
        vec3 cloth(vec3 a,vec3 b,bool sleeve){
          vec2 p=abs(vRestN.y)>.6||sleeve?vRest.xz:(abs(vRestN.x)>abs(vRestN.z)?vRest.zy:vRest.xy);
          float c=vCoord; vec3 q=a;
          if(uPattern<.5) q=mix(a,b,max(line(c*.42,.2),line(c*.42+.5,.035)));
          else if(uPattern<1.5){ vec2 g=vec2(p.x*1.5+(sleeve?0.:0.),p.y*1.1); float v=abs(fract(g.x)-.5); q=mix(a,b,.75*smoothstep(.06,.3,abs(fract(g.y+v*1.1)-.5))); }
          else if(uPattern<2.5){ vec2 g=p*.36; g.x+=.5*mod(floor(g.y),2.); q=mix(a,b,disc(fract(g)-.5,.25)); }
          else if(uPattern<3.5){ vec2 g=p*.3; vec2 i=floor(g); float r=h21(i); q=mix(a,b,r>.35?star(fract(g)-.5+(.25*(vec2(r,h21(i+7.))-.5)),.1+.1*r):0.); }
          else if(uPattern<4.5){ q=a*(.94+.1*vn(p*3.)); if(!sleeve){ q=mix(q,b,line(abs(vRest.x)*.25-.18,.05)*step(abs(vRest.x),4.)); } }
          else { vec2 g=vec2(p.x+p.y,p.x-p.y)*.24; vec2 f=abs(fract(g)-.5); float e=max(line(g.x+.5,.03),line(g.y+.5,.03)); q=mix(a,b,max(e,disc(fract(g)-.5,.09))); q=mix(q,a*.72,step(.5,mod(floor(g.x)+floor(g.y),2.))*(1.-e)*.5); }
          return weave(q,p,1.);
        }`)
      .replace("#include <color_fragment>", `
        vec3 base=uSkin; float soft=0.;
        if(vMat==0){ base=mix(uSkin,uBlush,clamp(vCoord,0.,1.)*.5); base*=.96+.07*vn(vRest.xz*1.7+vRest.y); { vec2 g=vRest.xz*1.25+vRest.y*.4; vec2 i=floor(g); base=mix(base,uBlush*.7,.4*disc(fract(g)-.5+(vec2(h21(i),h21(i+4.))-.5)*.5,.13)*step(.45,h21(i+9.))*smoothstep(.1,.35,vCoord)*smoothstep(.2,.5,vRestN.z+.3)); } soft=1.; }
        else if(vMat==1) base=cloth(uTop,uTop2,false);
        else if(vMat==2) base=cloth(uTop,uTop2,true);
        else if(vMat==3){ vec2 p=abs(vRestN.y)>.5?vRest.xz:(abs(vRestN.x)>.6?vRest.zy:vRest.xy);
          if(uPattern>1.5&&uPattern<2.5){ vec2 g=p*.36; g.x+=.5*mod(floor(g.y),2.); base=mix(uLegs,uLegs2,disc(fract(g)-.5,.25)); }
          else if(uPattern>2.5&&uPattern<3.5){ vec2 g=p*.3; vec2 i=floor(g); base=mix(uLegs,uLegs2,h21(i)>.35?star(fract(g)-.5,.16):0.); }
          else { base=uLegs*(.9+.18*vn(p*2.));
            // a patch on the knee, stitched on
            vec2 k=vec2(vRest.x-(uPattern<.5||uPattern>4.5?6.2:-6.2),vRest.z-16.5); vec2 a=abs(k); float in1=step(max(a.x,a.y),1.9)*step(.3,vRestN.y);
            float st=step(1.5,max(a.x,a.y))*step(max(a.x,a.y),1.68)*step(.45,fract((a.x>a.y?k.y:k.x)*1.6));
            base=mix(base,mix(uLegs2,uTrim,.25),in1*(1.-st)); }
          if(uPattern<1.5||uPattern>3.5){ float s1=line(p.x*.3,.09),s2=line(p.y*.3,.09); base*=1.-.16*(s1+s2); base=mix(base,uLegs2,.3*max(line(p.x*.3+.28,.014),line(p.y*.3+.28,.014))*(1.-step(max(abs(vRest.x-6.2),abs(vRest.z-16.5)),1.9))); }
          base=weave(base,p,1.); }
        else if(vMat==4){ float st=.5+.5*sin(vCoord*7.+1.5*sin(vCoord*2.3)); base=mix(uHair2,uHair,.45+.55*st); base=mix(base,uHair*1.18,.35*smoothstep(.8,1.,vRestN.y)); }
        else if(vMat==5) base=weave(mix(uSock,uSock2,line(vCoord*.5,.25)),vRest.xz,1.5);
        else if(vMat==6) base=weave(uTrim,vRest.xz,1.);
        else if(vMat==7) base=weave(mix(uHat,uHat2,line(vCoord*.42,.22)),vRest.xz*.8,1.6);
        else base=vec3(.10,.02,.03);
        float ao=vShade; vec3 shadeTint=mix(vec3(.46,.40,.62),vec3(1.),smoothstep(0.,1.,ao)); shadeTint=mix(shadeTint,mix(vec3(.72,.33,.34),vec3(1.),smoothstep(0.,1.,ao)),soft*.75);
        diffuseColor.rgb=base*shadeTint*mix(.55,1.,ao);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.2); totalEmissiveRadiance+=uRim*fr*.42*vShade+base*soft*.13; }`);
  };
  m.customProgramCacheKey = () => "giant-5";
  return m;
}
export function giantDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${GLSL}`)
      .replace("#include <begin_vertex>", `vec3 transformed = rollOf()*(position+shiftOf(position)-vec3(0.,${PIVOT.toFixed(1)},0.))+vec3(0.,${PIVOT.toFixed(1)},0.);`);
  };
  m.customProgramCacheKey = () => "giant-depth-2";
  return m;
}

export async function loadGiantGeometry(g: number): Promise<THREE.BufferGeometry> {
  const r = await fetch(`./giants/${g + 1}.bin`);
  if (!r.ok) throw new Error(`giant ${g + 1}: ${r.status}`);
  const buf = await r.arrayBuffer(), dv = new DataView(buf);
  const nV = dv.getUint32(0, true), nI = dv.getUint32(4, true);
  const a = new Int16Array(buf, 8, nV * 4), pos = new Float32Array(nV * 3), coord = new Float32Array(nV);
  for (let i = 0; i < nV; i++) { pos[i * 3] = a[i * 4] / 600; pos[i * 3 + 1] = a[i * 4 + 1] / 600; pos[i * 3 + 2] = a[i * 4 + 2] / 600; coord[i] = a[i * 4 + 3] / 500; }
  let o = 8 + nV * 8;
  const nor = new Float32Array(nV * 3), mat = new Float32Array(nV), shade = new Float32Array(nV), b = new Int8Array(buf, o, nV * 6), u = new Uint8Array(buf, o, nV * 6);
  for (let i = 0; i < nV; i++) { nor[i * 3] = b[i * 6] / 127; nor[i * 3 + 1] = b[i * 6 + 1] / 127; nor[i * 3 + 2] = b[i * 6 + 2] / 127; mat[i] = u[i * 6 + 4]; shade[i] = u[i * 6 + 5] / 255; }
  o = Math.ceil((o + nV * 6) / 4) * 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("coord", new THREE.BufferAttribute(coord, 1)); geo.setAttribute("mat", new THREE.BufferAttribute(mat, 1)); geo.setAttribute("shade", new THREE.BufferAttribute(shade, 1));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o, nI), 1));
  return geo;
}

// ---- the rest of the world ----
export const LAIR = new THREE.Vector3(20, 0, 31);
export const LAIR_R = 3.4;
export const SPAWN = new THREE.Vector3(17.8, 0.6, 25.4);
export const CART = new THREE.Vector3(20.5, 0, 2);
export const MAP_R = 62;
interface Blob { c: V3; r: V3 }
export const ROCKS: Blob[] = [
  { c: [14, 0, -24], r: [3, 2.6, 2.6] }, { c: [-20, 0, 8], r: [2.5, 3.6, 2.5] }, { c: [27, 0, 19], r: [1.8, 1.4, 1.5] },
  { c: [30, 0, 10], r: [3.6, 2.9, 2.7] }, { c: [-16, 0, 24], r: [2.3, 1.8, 1.9] },
];
export const MOUND: Blob = { c: [LAIR.x + 4, -0.6, LAIR.z + 6], r: [5.6, 5.2, 4.2] };
export const groundHeight = (x: number, z: number) => {
  const far = Math.min(2.2, Math.max(0, Math.hypot(x, z) - 44) / 20);
  return far * far * (2.6 + 1.3 * Math.sin(x * 0.13) * Math.cos(z * 0.11));
};

let body: Body = buildBody(0);
let bodyPrims: Prim[] = [], facePrims: Prim[] = [], blobs: Prim[] = [];
export let pillow = body.pillow;
export function setBody(g: number) {
  body = buildBody(g); pillow = body.pillow;
  const solid = body.parts.filter((p: Part) => !p.ghost);
  const soft = (p: Prim): Prim => ({ ...p, k: Math.min(p.k, 0.9) });
  bodyPrims = solid.filter((p) => !p.head).flatMap((p) => p.prims).map(soft);
  facePrims = [...solid.filter((p) => p.head).flatMap((p) => p.prims).map(soft), ...EYES.map((e): Prim => ({ a: [e.x, e.y, e.z], r: EYE_R * 1.06, k: 0.3 }))];
  // Carving comes last, or the next lump would fill it in again.
  facePrims.sort((a, b) => +(a.carve ?? false) - +(b.carve ?? false));
  blobs = [pillow, MOUND, ...ROCKS].map((b): Prim => ({ a: b.c, r: b.r, k: 0.5, skirt: true }));
}
setBody(0);

function restSdf(x: number, y: number, z: number): number {
  let d = blend(bodyPrims, x, y, z, 1e3);
  const hy = y - HEAD[1], hz = z - HEAD[2];
  const far = Math.sqrt(x * x + hy * hy + hz * hz) - 15;
  if (far > 3) return Math.min(d, far);
  const lx = x / HEAD_SCALE, ly = (hy * UPY + hz * UPZ) / HEAD_SCALE, lz = (hy * FWY + hz * FWZ) / HEAD_SCALE;
  d = smin(d, blend(facePrims, lx, ly, lz, 1e3) * HEAD_SCALE, 1.2);
  return d;
}
const _p = new THREE.Vector3(), _r = new THREE.Vector3();
export const giantSdf = (x: number, y: number, z: number) => { toRest(_p.set(x, y, z), _r); return restSdf(_r.x, _r.y, _r.z); };
/** Everything solid. */
export function worldSdf(x: number, y: number, z: number): number {
  let d = giantSdf(x, y, z);
  for (const p of blobs) d = Math.min(d, prim(p, x, y, z));
  return smin(d, y - groundHeight(x, z), 0.6);
}
export function worldNormal(x: number, y: number, z: number, out: THREE.Vector3, e = 0.12) {
  const a = worldSdf(x + e, y - e, z - e), b = worldSdf(x - e, y - e, z + e);
  const c = worldSdf(x - e, y + e, z - e), d = worldSdf(x + e, y + e, z + e);
  out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
  return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize();
}
/** Is this spot on the giant rather than on the ground? */
export const onGiant = (p: THREE.Vector3) => giantSdf(p.x, p.y, p.z) < 0.9;

// ---- where loot can lie. Same order as SPOT_TYPES in shared/config.ts ----
interface Spot { from: V3; dir: V3; head?: boolean }
const down = (x: number, z: number): Spot => ({ from: [x, 34, z], dir: [0, -1, 0] });
const face = (x: number, y: number): Spot => ({ from: [x, y, 16], dir: [0, 0, -1], head: true });
const SPOTS: Spot[] = [
  down(16.9, 20.6), // the first crumb: a few steps in front of a new thief
  down(0.2, -14.5), down(3.2, -13.4), down(-3.2, -13.8), down(-1.6, -11), down(5, -9.5), down(-5.4, -9), down(8, -15.6), down(-8.4, -15.4), down(2.2, 2.6), down(6.2, 15.5), down(15, -3), down(17.6, 8),
  down(0, 6.4), down(0.2, -6.6), down(0, -9.8), down(6.8, 24.5),
  down(13.6, 9.4), down(5.6, 9), down(-6, 18.4), down(-14.6, 15), down(26, 2), down(-4, 4.4),
  { from: [16, 1.5, 0.6], dir: [-1, 0, 0], head: true }, { from: [-16, 1.5, 0.6], dir: [1, 0, 0], head: true },
  down(-2.4, -2.6), down(14.4, 7.6),
  { from: [1, -5.6, 16], dir: [0, 0, -1], head: true },
  down(7.6, -1), down(-7.4, 8),
  { from: [1.2, 16, -0.6], dir: [0, -1, 0], head: true },
  // curios: odd corners worth a detour
  face(0, 3.9), down(-6.6, 27.4), down(3, -33), down(-17, -14), down(23, -12), down(-21, 24),
];
if (SPOTS.length !== SPOT_TYPES.length) throw new Error(`spots ${SPOTS.length} != ${SPOT_TYPES.length}`);

export interface Placed { rest: THREE.Vector3; normal: THREE.Vector3; fixed: boolean }
export function placeSpots(): Placed[] {
  const keep = { ...pose };
  setPose({ breath: 0, roll: 0, legL: 0, legR: 0 });
  const out = SPOTS.map((s) => {
    const p = s.head ? headToWorld(...s.from) : new THREE.Vector3(...s.from);
    const d = s.head ? new THREE.Vector3(s.dir[0], 0, 0).addScaledVector(HEAD_UP, s.dir[1]).addScaledVector(HEAD_FWD, s.dir[2]) : new THREE.Vector3(...s.dir);
    d.normalize();
    for (let i = 0; i < 300; i++) { const q = worldSdf(p.x, p.y, p.z); if (q < 0.02) break; p.addScaledVector(d, Math.min(q, 4) * 0.6); }
    return { rest: p, normal: worldNormal(p.x, p.y, p.z, new THREE.Vector3()), fixed: !onGiant(p) };
  });
  setPose(keep);
  return out;
}
export { partSdf };
