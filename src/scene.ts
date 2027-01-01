// Everything you look at that is not a thief: sky, meadow, bed, burrow, the giant and his face.
import * as THREE from "three";
import { setPlain, strokes } from "./paint.ts";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import {
  EYES, EYE_R, HEAD_FWD, HEAD_SCALE, HEAD_UP, LAIR, LAIR_R, MOUND, PALETTES, ROCKS, CART,
  giantDepth, giantMaterial, giantSdf, groundHeight, headToWorld, loadGiantGeometry, pillow, pose, rim, setBody, setPalette, time, toNow,
} from "./giant.ts";

interface Theme {
  top: number; mid: number; low: number; fog: number; moon: number; key: number; sky: number; bounce: number; rim: number;
  ground: number; ground2: number; grass: number; tip: number; flower: number; leaf: number; leaf2: number; quilt: [number, number, number, number]; pillow: [number, number];
  tree: "pine" | "round" | "bare" | "mushroom"; snow?: boolean;
}
const THEMES: Theme[] = [
  { top: 0x141a4a, mid: 0x3c3f8f, low: 0xf0a06a, fog: 0x6a5f96, moon: 0xfff0c9, key: 0xffdcae, sky: 0x8f9df0, bounce: 0x6b5a3c, rim: 0x8fa8ff, ground: 0x3f7046, ground2: 0x2c5344, grass: 0x2f6b45, tip: 0xa9c95a, flower: 0xffc7e0, leaf: 0x2f6a52, leaf2: 0x6f9f55, quilt: [0xc8453f, 0xf0c56a, 0x3b7f97, 0xf3e3c4], pillow: [0xf5ecd9, 0xc8453f], tree: "round" },
  { top: 0x2a1538, mid: 0x7d3b5a, low: 0xffb25e, fog: 0x8f5a62, moon: 0xffe2a8, key: 0xffcf94, sky: 0xd79ab0, bounce: 0x7c5230, rim: 0xffa58f, ground: 0x8a6a34, ground2: 0x6a4a2c, grass: 0x8a5f2a, tip: 0xf0b04a, flower: 0xff7a4a, leaf: 0xb5502a, leaf2: 0xf0a23c, quilt: [0x3f7f78, 0xf0dcae, 0xd06a32, 0x7a4562], pillow: [0xbfd9dc, 0xf7f0e0], tree: "round" },
  { top: 0x0d2547, mid: 0x1f6f88, low: 0xa8f0c0, fog: 0x3b7f8c, moon: 0xe2fff2, key: 0xf7ecc2, sky: 0x7fd6dc, bounce: 0x3b5b52, rim: 0x8ff5e0, ground: 0x2f7a62, ground2: 0x205a58, grass: 0x1f6f5d, tip: 0x8fe08a, flower: 0xffe066, leaf: 0xd25f86, leaf2: 0xf7b3a8, quilt: [0xf2a03f, 0xf7ecd0, 0x2f8f8a, 0xe0637f], pillow: [0xfbe08f, 0xe0637f], tree: "mushroom" },
  { top: 0x0c1438, mid: 0x3a5a9c, low: 0xcfe4ff, fog: 0x8ba6cf, moon: 0xffffff, key: 0xffe7c8, sky: 0xa9c6ff, bounce: 0x8a93b0, rim: 0xbfdcff, ground: 0xdfe9f7, ground2: 0xa9bfe0, grass: 0x8fa9c8, tip: 0xf4f9ff, flower: 0x9fe0ff, leaf: 0x3d6a7c, leaf2: 0xf2f7ff, quilt: [0xb23a4a, 0xf3ead6, 0x2f6a5a, 0xe0b060], pillow: [0xd24a55, 0xf7f0e6], tree: "pine", snow: true },
  { top: 0x10222c, mid: 0x2f5f5a, low: 0xe8d27a, fog: 0x55765f, moon: 0xfff4c0, key: 0xffe6a6, sky: 0xa6cfae, bounce: 0x5c5430, rim: 0xe8f0a0, ground: 0x47703a, ground2: 0x33552f, grass: 0x3a6530, tip: 0xc6cf62, flower: 0xf7f2e0, leaf: 0x27523c, leaf2: 0x4f8048, quilt: [0x274a63, 0xe9dcc0, 0x7d2f35, 0xc89a4a], pillow: [0x6f2c38, 0xe5bc5a], tree: "pine" },
  { top: 0x0f0820, mid: 0x46205e, low: 0xff6a5a, fog: 0x5a2d5f, moon: 0xffc9b8, key: 0xffcaa4, sky: 0xa98ae0, bounce: 0x5b2f3a, rim: 0xff8fc0, ground: 0x4f3b5e, ground2: 0x372848, grass: 0x503a68, tip: 0xd07ac0, flower: 0x8ff0ff, leaf: 0x3d2b52, leaf2: 0x7c4f88, quilt: [0xe0b04a, 0x3a2152, 0xa02a4a, 0xf0e2c8], pillow: [0x8c1f3b, 0xf0c04a], tree: "bare" },
];

const canvas = document.getElementById("view") as HTMLCanvasElement;
export const quality = () => (window as { patch?: { quality?: string } }).patch?.quality ?? (matchMedia("(pointer: coarse)").matches ? "medium" : "high");
let sharp = 1;
/** What goes first when a computer cannot keep up: pixels, then ink and glow, then shadows, then the grass. */
const STEPS = [{ sharp: 1 }, { sharp: 0.83 }, { sharp: 0.66 }, { sharp: 0.66, plain: true }, { sharp: 0.5, plain: true, bare: true }, { sharp: 0.4, plain: true, bare: true, mown: true }] as { sharp: number; plain?: boolean; bare?: boolean; mown?: boolean }[];
let slow = 0, quick = 0, rung = 0, tries = 0;
export const rungNow = () => rung;
function climb(to: number) {
  rung = Math.max(0, Math.min(STEPS.length - 1, to)); slow = quick = 0; const s = STEPS[rung]; sharp = s.sharp; setPlain(!!s.plain); applyQuality();
}
/** No graphics card at work (acceleration is off, or a bare virtual machine): begin with the lightest picture. */
export function startLight() {
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)) climb(STEPS.length - 1);
}
/** Called once a frame. One long hitch is nothing; a second and a half of slow frames is a step down. */
export function keepUp(ms: number) {
  if (ms > 1500 || document.hidden) return; // the tab was away
  const t = Math.min(ms, 250);
  slow = ms > 21 ? slow + t : Math.max(0, slow - ms * 0.5); quick = ms < 17.5 ? quick + ms : 0;
  if (slow > 1500 && rung < STEPS.length - 1) climb(rung + (ms > 90 ? 3 : ms > 45 ? 2 : 1));
  else if (quick > 25000 && rung > 0 && rung < 3 && tries < 2) { tries++; climb(rung - 1); }
}
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.02;
export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0, 50, 190);
export const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);

const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.25);
export const moon = new THREE.DirectionalLight(0xffffff, 2.45);
moon.castShadow = true;
moon.shadow.camera.near = 1; moon.shadow.camera.far = 130;
moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.07;
scene.add(hemi, moon, moon.target);
const MOON_DIR = new THREE.Vector3(0.5, 0.72, 0.5).normalize();
export function aimMoon(at: THREE.Vector3, reach: number) {
  const c = moon.shadow.camera;
  if (c.right !== reach) { c.left = c.bottom = -reach; c.right = c.top = reach; c.updateProjectionMatrix(); }
  // Snapped to whole texels so shadow edges do not crawl while you walk.
  const t = (reach * 2) / moon.shadow.mapSize.x * 4;
  moon.target.position.set(Math.round(at.x / t) * t, Math.round(at.y / t) * t, Math.round(at.z / t) * t);
  moon.position.copy(moon.target.position).addScaledVector(MOON_DIR, 64);
}

const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = scene) => { parent.add(o); return o; };
export const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
export const glowMat = (c: number, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
};
/** A soft round glow, drawn once. */
export const glowTexture = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${((1 - i / 12) ** 3).toFixed(3)})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export const halo = (c: number, size: number, opacity = 0.6) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: c, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size); return s;
};

// ---------- sky ----------
const skyU = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uMoon: { value: new THREE.Color() }, uTime: time, uDir: { value: new THREE.Vector3(-0.42, 0.34, -0.84).normalize() }, uS: { value: strokes } };
const sky = add(new THREE.Mesh(new THREE.SphereGeometry(450, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: `varying vec3 d; uniform vec3 uTop,uMid,uLow,uMoon,uDir; uniform float uTime; uniform sampler2D uS;
    float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h(vec3(i,1.)),b=h(vec3(i+vec2(1,0),1.)),c=h(vec3(i+vec2(0,1),1.)),e=h(vec3(i+1.,1.)); return mix(mix(a,b,f.x),mix(c,e,f.x),f.y); }
    float cap(vec2 p,vec2 a,vec2 b,float r){ vec2 e=b-a; return length(p-a-e*clamp(dot(p-a,e)/dot(e,e),0.,1.))-r; }
    void main(){ vec3 v=normalize(d); float y=v.y;
      vec3 rt=normalize(cross(uDir,vec3(0,1,0))),uu=cross(rt,uDir); float r=acos(clamp(dot(v,uDir),-1.,1.)); vec2 m=vec2(dot(v,rt),dot(v,uu)); float an=atan(m.y,m.x);
      // Strokes run round the moon and lie flat far from it.
      float sw=exp(-r*1.5); vec2 ring=vec2(an*1.9099+r*1.6-uTime*.004,r*5.2), lay=vec2(atan(v.x,-v.z)*1.9099+uTime*.0015,y*4.2+.12*sin(atan(v.x,-v.z)*4.));
      vec3 b1=texture2D(uS,ring).rgb-.5,b2=texture2D(uS,lay).rgb-.5; vec3 br=mix(b2,b1,smoothstep(.12,.45,sw));
      float yy=y+br.z*.11; vec3 c=mix(uLow,uMid,smoothstep(-.02,.27,yy)); c=mix(c,uTop,smoothstep(.2,.75,yy));
      c*=1.+br.z*.34; c=mix(c,c*vec3(1.18,1.,.88),max(0.,br.x));
      float wave=sin(r*46.+br.x*3.5-uTime*.12+sin(an*3.)*.9); c+=uMoon*(.11*smoothstep(.35,1.,wave)*exp(-r*3.)*smoothstep(.13,.2,r));
      vec2 w=v.xz/(.25+max(y,0.))*1.5+vec2(uTime*.006,0.); float cl=n2(w*1.4)*.6+n2(w*3.1)*.3+n2(w*6.3)*.1+br.y*.16;
      vec3 puff=mix(uMid*1.35,uLow*1.05,smoothstep(.5,.85,cl)); c=mix(c,puff,smoothstep(.5,.6,cl)*.62*smoothstep(.02,.2,y)*smoothstep(.95,.45,y)*smoothstep(.14,.3,r));
      // Stars with four points, each its own size.
      vec2 sp=vec2(atan(v.x,-v.z)*9.5,y*12.); vec2 si=floor(sp),sf=fract(sp)-.5; float sr=h(vec3(si,3.)); vec2 so=sf-(vec2(h(vec3(si,5.)),h(vec3(si,8.)))-.5)*.6; float tw=.55+.45*sin(uTime*(1.+sr*3.)+sr*40.);
      float sz=.05+.13*pow(h(vec3(si,11.)),4.); vec2 sa=abs(so)*vec2(sqrt(max(.1,1.-y*y))*1.2,1.); float st=smoothstep(sz,0.,sa.x+sa.y*.0+sqrt(sa.x*sa.y)*3.+max(sa.x,sa.y)*.55);
      c+=vec3(1.,.93,.75)*st*step(.5,sr)*tw*1.25*smoothstep(.08,.3,y)*smoothstep(.16,.24,r);
      // The moon sleeps too.
      vec2 q=m/.112; float disc=smoothstep(1.02,.98,length(q)); float sh=smoothstep(-.2,1.1,length(q-vec2(-.38,.34))); vec3 mc=uMoon*mix(1.04,.74,sh)*(1.+br.z*.2); vec3 mk=uMoon*vec3(.52,.36,.4);
      for(int i=0;i<2;i++){ float sx=i==0?-.36:.36; vec2 e=q-vec2(sx,.1); float arc=abs(length(e*vec2(1.,1.15))-.17)-.028; mc=mix(mc,mk,smoothstep(.02,-.02,max(arc,e.y+.02)));
        for(int k=0;k<3;k++){ float aa=-1.57+(float(k)-1.)*.62; vec2 dir=vec2(cos(aa),sin(aa)); mc=mix(mc,mk,smoothstep(.02,-.02,cap(e,dir*.16,dir*.27,.018))); }
        mc=mix(mc,uMoon*vec3(1.,.62,.55),.55*smoothstep(.2,.02,length((q-vec2(sx*1.55,-.2))*vec2(1.,1.3)))); }
      float sm=abs(length((q-vec2(0.,-.2))*vec2(1.,1.1))-.17)-.026; mc=mix(mc,mk,smoothstep(.02,-.02,max(sm,q.y+.27)));
      c=mix(c,mc,disc); c+=uMoon*(.3*exp(-max(r-.11,0.)*9.)+.12*exp(-r*2.6))*(1.-disc);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
})));
sky.frustumCulled = false; sky.renderOrder = -10;

// ---------- far hills ----------
const hills = [0, 1].map((k) => {
  const g = new THREE.BufferGeometry(), p: number[] = [], ix: number[] = [], N = 120, R = 150 + k * 60;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, h = 13 + k * 13 + 7 * Math.sin(a * 5 + k) + 5 * Math.sin(a * 11 + 2 * k) + 2.5 * Math.sin(a * 23);
    p.push(Math.cos(a) * R, -12, Math.sin(a) * R, Math.cos(a) * R, h, Math.sin(a) * R);
    if (i < N) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }))); m.frustumCulled = false; m.renderOrder = -9 + (1 - k) * 0.5;
  return m;
});

// ---------- ground ----------
const groundU = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uDirt: { value: new THREE.Color(0xb98d58) }, uLair: { value: new THREE.Vector2(LAIR.x, LAIR.z) } };
const ground = (() => {
  const g = new THREE.PlaneGeometry(300, 300, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position;
  // Finer where you walk.
  for (let i = 0; i < p.count; i++) {
    const s = (v: number) => Math.sign(v) * (Math.abs(v) / 150) ** 1.7 * 150;
    const x = s(p.getX(i)), z = s(p.getZ(i)); p.setXYZ(i, x, groundHeight(x, z), z);
  }
  g.computeVertexNormals(); g.setAttribute("dark", new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1));
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, groundU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float dark; varying float vD; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvD=dark; vW=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying float vD; varying vec3 vW; uniform vec3 uA,uB,uDirt; uniform vec2 uLair;
      float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`)
      .replace("#include <color_fragment>", `float a1=n1(vW.xz*.09)*.6+n1(vW.xz*.34)*.4; vec3 gc=mix(uB,uA,smoothstep(.25,.7,a1)); gc*=.9+.2*n1(vW.xz*2.2);
        vec2 pd=vW.xz-uLair; float path=min(length(pd)-3.6, max(abs(pd.x+1.6+sin(pd.y*.35)*.7)-1.1, max(pd.y,-pd.y-13.)));
        gc=mix(gc,uDirt*(.8+.3*n1(vW.xz*3.)),smoothstep(1.2,-.5,path+n1(vW.xz*1.4)*1.6-.6)*.85);
        diffuseColor.rgb=gc*mix(vec3(.3,.27,.45),vec3(1.),vD);`);
  };
  const o = add(new THREE.Mesh(g, m)); o.receiveShadow = true; return o;
})();
function shadeGround() {
  const p = ground.geometry.attributes.position, d = ground.geometry.attributes.dark as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    d.setX(i, Math.hypot(x, z) > 52 ? 1 : 0.25 + 0.75 * THREE.MathUtils.smoothstep(giantSdf(x, 0.6, z), -0.5, 4.5));
  }
  d.needsUpdate = true;
}

// ---------- quilt under him ----------
const quiltU = { q0: { value: new THREE.Color() }, q1: { value: new THREE.Color() }, q2: { value: new THREE.Color() }, q3: { value: new THREE.Color() } };
{
  const g = new THREE.PlaneGeometry(42, 66, 42, 66).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), ex = 21 - Math.abs(x), ez = 33 - Math.abs(z), e = Math.min(ex, ez);
    const c = Math.hypot(Math.max(0, 5 - ex), Math.max(0, 5 - ez)); // round the corners
    const k = c > 5 ? 5 / c : 1, px = ex < 5 ? Math.sign(x) * (16 + (5 - ex) * k) : x, pz = ez < 5 ? Math.sign(z) * (28 + (5 - ez) * k) : z;
    p.setXYZ(i, px + Math.sin(z * 0.5) * 0.5 * +(e < 1), 0.1 + (e < 1 ? 0 : 0.1 + 0.07 * Math.sin(x * 1.7) * Math.sin(z * 1.5)), pz - 1 + Math.sin(x * 0.6) * 0.5 * +(e < 1));
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, quiltU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; uniform vec3 q0,q1,q2,q3; float hq(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`)
      .replace("#include <color_fragment>", `vec2 g=vW.xz/3.6; vec2 i=floor(g),f=fract(g)-.5; float r=hq(i+3.);
        vec3 a=r<.25?q0:r<.5?q1:r<.75?q2:q3; vec3 b=r<.25?q1:r<.5?q2:r<.75?q3:q0; float kind=fract(r*7.3); float w=fwidth(g.x)+.002; float t=0.;
        if(kind<.25) t=smoothstep(.27+w,.27-w,abs(f.x)+abs(f.y)); else if(kind<.5) t=smoothstep(w,-w,abs(fract(f.x*3.)-.5)-.22); else if(kind<.7){ vec2 h=fract(f*3.)-.5; t=smoothstep(.24+w*3.,.24-w*3.,length(h)); } else if(kind<.85) t=step(f.x,f.y);
        vec3 c=mix(a,b,t); vec2 e=.5-abs(f); float ed=min(e.x,e.y); float st=step(.04,ed)*step(ed,.062)*step(.4,fract((e.x<e.y?f.y:f.x)*12.)); c=mix(c,q3,st*.8); c*=mix(.6,1.,smoothstep(0.,.05,ed));
        vec2 B=abs(vW.xz+vec2(0.,1.)); if(max(B.x-19.9,B.y-31.9)>0.) c=q0*.9; diffuseColor.rgb=c;`);
  };
  add(new THREE.Mesh(g, m)).receiveShadow = true;
}

// ---------- pillow ----------
const pillowU = { uC: { value: new THREE.Color() }, uS: { value: new THREE.Color() } };
const pillowMesh = (() => {
  const g = new THREE.SphereGeometry(1, 64, 40), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.abs(x) ** 3 * Math.abs(z) ** 3; // tug the corners out
    const k = 1 + Math.min(0.2, a * 2.2) * (1 - Math.abs(y)); x *= k; z *= k;
    p.setXYZ(i, x, y * (1 + 0.015 * Math.sin(x * 14) * Math.sin(z * 12)), z);
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, pillowU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; uniform vec3 uC,uS; float ln(float x,float w){ float d=fwidth(x)+.0001; return smoothstep(w+d,w-d,abs(fract(x)-.5)); }")
      .replace("#include <color_fragment>", "float t=max(ln(vW.x*4.,.12),ln(vW.x*4.+.28,.025)); vec3 c=mix(uC,uS,t); c=mix(c,uS,smoothstep(.07,.05,abs(vW.y+.02))); diffuseColor.rgb=c*mix(.55,1.,smoothstep(-.4,.5,vW.y));");
  };
  const o = add(new THREE.Mesh(g, m)); o.castShadow = o.receiveShadow = true; return o;
})();

// ---------- meadow ----------
const windU = { uTime: time, uG: { value: new THREE.Color() }, uT: { value: new THREE.Color() }, uMe: { value: new THREE.Vector3() } };
export const grassMe = windU.uMe.value;
const GRASS = 15000;
const grass = (() => {
  const p: number[] = [], ix: number[] = [];
  for (let b = 0; b < 4; b++) {
    const a = b * 1.7 + 0.4, r = 0.13 * b, cx = Math.cos(a * 2.3) * r, cz = Math.sin(a * 2.3) * r, dx = Math.cos(a), dz = Math.sin(a), h = 0.55 + (b % 3) * 0.17, o = p.length / 3;
    p.push(cx - dx * 0.07, 0, cz - dz * 0.07, cx + dx * 0.07, 0, cz + dz * 0.07, cx - dx * 0.045 + dz * 0.07, h * 0.55, cz - dz * 0.045 - dx * 0.07, cx + dx * 0.045 + dz * 0.07, h * 0.55, cz + dz * 0.045 - dx * 0.07, cx + dz * 0.25, h, cz - dx * 0.25);
    ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, windU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; uniform vec3 uMe; varying float vH; varying float vR;")
      .replace("#include <begin_vertex>", `vec3 transformed=position; vec3 root=instanceMatrix[3].xyz; vH=position.y; vR=fract(sin(dot(root.xz,vec2(12.9,78.2)))*43758.5);
        float w=sin(uTime*1.3+root.x*.35+root.z*.22)+.4*sin(uTime*2.9+root.x*1.1); transformed.x+=w*.09*position.y*position.y*1.6;
        vec3 aw=root-uMe; float near=smoothstep(1.3,.2,length(aw)); vec3 lay=transpose(mat3(instanceMatrix))*vec3(aw.x,0.,aw.z); transformed.xz+=normalize(lay.xz+.001)*near*.5*position.y; transformed.y*=1.-near*.65;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uG,uT; varying float vH; varying float vR;")
      .replace("#include <color_fragment>", "diffuseColor.rgb=mix(uG*.7,mix(uT,uT*.72,vR),smoothstep(0.,.8,vH));")
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);").replace("#include <opaque_fragment>", "gl_FragColor=vec4(outgoingLight,0.);");
  };
  const o = add(new THREE.InstancedMesh(g, m, GRASS)); o.receiveShadow = true; o.frustumCulled = false; return o;
})();

const tinted = (g: THREE.BufferGeometry, c: number, c2 = c, y0 = 0, y1 = 1) => {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, a = new Float32Array(p.count * 3), A = new THREE.Color(c), B = new THREE.Color(c2), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) q.lerpColors(A, B, THREE.MathUtils.clamp((p.getY(i) - y0) / (y1 - y0), 0, 1)).toArray(a, i * 3);
  n.setAttribute("color", new THREE.BufferAttribute(a, 3)); n.deleteAttribute("uv"); return n;
};
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const lumpy = (raw: THREE.BufferGeometry, k: number) => {
  raw.deleteAttribute("uv"); raw.deleteAttribute("normal"); const g = mergeVertices(raw, 1e-3);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + k * Math.sin(v.x * 5.1 + v.y * 3) * Math.sin(v.z * 4.3 + v.y * 2.1)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
};
/** A clump of painted leaves; trees and bushes are balls of these. */
const leafMap = (() => {
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!, r = rand(33);
  for (let i = 0; i < 62; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 84, px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d, v = 168 + r() * 87, l = 22 + r() * 17;
    x.save(); x.translate(px, py); x.rotate(a + (r() - 0.5) * 1.3); x.fillStyle = `rgb(${v},${v},${v * 0.94})`; x.beginPath(); x.moveTo(-l * 0.4, 0); x.quadraticCurveTo(l * 0.3, -l * 0.62, l * 1.1, 0); x.quadraticCurveTo(l * 0.3, l * 0.62, -l * 0.4, 0); x.fill();
    x.strokeStyle = `rgba(90,90,90,.35)`; x.lineWidth = 2; x.beginPath(); x.moveTo(-l * 0.3, 0); x.lineTo(l * 0.9, 0); x.stroke(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
type Ball = [number, number, number, number, number?];
function leaves(balls: Ball[], c: number, c2: number, y0: number, y1: number, density: number, size: number, seed = 3) {
  const r = rand(seed), p: number[] = [], n: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [], A = new THREE.Color(c), B = new THREE.Color(c2), q = new THREE.Color();
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3();
  for (const [bx, by, bz, R, flat = 1] of balls) for (let i = 0, N = Math.round(density * R * R); i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, g = i * 2.39996, k = Math.sqrt(1 - y * y); v.set(Math.cos(g) * k, y, Math.sin(g) * k);
    up.set(r() - 0.5, r() - 0.5, r() - 0.5).addScaledVector(v, 0.9).normalize(); a.crossVectors(up, Math.abs(up.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(); b.crossVectors(up, a);
    const w = size * (0.75 + r() * 0.5), t = r() * 6.3, ca = Math.cos(t) * w, sa = Math.sin(t) * w, o = p.length / 3, d = R * (0.86 + r() * 0.16), shade = 0.84 + r() * 0.3;
    for (const [s, u] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const e = s * ca - u * sa, f = s * sa + u * ca, X = bx + v.x * d + a.x * e + b.x * f, Y = by + (v.y * d + a.y * e + b.y * f) * flat, Z = bz + v.z * d + a.z * e + b.z * f;
      p.push(X, Y, Z); n.push(v.x, v.y * 0.9 + 0.2, v.z); uv.push((s + 1) / 2, (u + 1) / 2); q.lerpColors(A, B, THREE.MathUtils.clamp((Y - y0) / (y1 - y0) * 0.75 + v.y * 0.25, 0, 1)).multiplyScalar(shade); col.push(q.r, q.g, q.b);
    }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
function leafMat() {
  const m = new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{ float w=uTime*1.4+position.x*1.3+position.y; transformed+=vec3(sin(w),cos(w*1.3)*.5,cos(w*.8))*.045*smoothstep(.2,2.5,position.y); }");
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal=normalize(vNormal);").replace("#include <opaque_fragment>", "gl_FragColor=vec4(outgoingLight,.25);");
  };
  return m;
}
const PUFFS: Ball[] = [[0, 3.7, 0, 1.75], [1.25, 3.1, 0.4, 1.2], [-1.15, 3.2, -0.5, 1.25], [0.1, 4.9, -0.2, 1.2], [0.2, 3, 1.1, 1.05]];
function crownOfLeaves(t: Theme): THREE.BufferGeometry | null {
  if (t.tree === "round") return leaves(PUFFS, t.leaf, t.leaf2, 2, 5.8, 30, 0.62);
  if (t.tree === "pine") return leaves([0, 1, 2, 3, 4].map((i): Ball => [0, 1.9 + i * 1.02, 0, 1.95 - i * 0.36, 0.5]), t.leaf, t.leaf2, t.snow ? 0.5 : 1.4, t.snow ? 4.6 : 7, 26, 0.5);
  if (t.tree === "bare") return leaves([[1.2, 4.4, 0.3, 0.55], [-1, 4.9, -0.6, 0.5], [0.2, 5.6, 0.2, 0.45]], 0x8c2f6a, 0xff7ab8, 3.5, 6, 30, 0.42);
  return null;
}
function treeGeometry(t: Theme) {
  const core = (b: Ball[], c: number) => b.map(([x, y, z, r, f = 1]) => tinted(new THREE.IcosahedronGeometry(r * 0.84, 2).scale(1, f, 1).translate(x, y, z), c));
  const dark = new THREE.Color(t.leaf).multiplyScalar(0.55).getHex(), root = (i: number) => tinted(new THREE.ConeGeometry(0.16, 0.9, 6).rotateZ(1.15).translate(0.4, 0.16, 0).rotateY(i * 1.26), 0x3d2a2e, 0x6b4a3c, 0, 1);
  const trunk = [tinted(new THREE.CylinderGeometry(0.2, 0.42, 2.6, 9, 4).translate(0, 1.3, 0), 0x3d2a2e, 0x7a5644, 0, 2.6), ...[0, 1, 2, 3, 4].map(root)];
  if (t.tree === "pine") return mergeGeometries([...trunk, ...[0, 1, 2, 3, 4].map((i) => tinted(new THREE.ConeGeometry(1.75 - i * 0.32, 1.5, 10).translate(0, 2.1 + i * 1.02, 0), dark))]);
  if (t.tree === "mushroom") return mergeGeometries([tinted(new THREE.LatheGeometry([[0.85, 0], [0.62, 0.5], [0.42, 1.6], [0.44, 2.8], [0.6, 3.5]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0xa9967c, 0xfbf0d8, 0, 3.4), tinted(new THREE.TorusGeometry(0.55, 0.13, 8, 18).rotateX(Math.PI / 2).translate(0, 2.5, 0), 0xf3e3c8),
    tinted(new THREE.SphereGeometry(2.3, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.82, 1).translate(0, 3.25, 0), t.leaf, t.leaf2, 3, 5.4), tinted(new THREE.ConeGeometry(2.28, 0.5, 26, 1, true).rotateX(Math.PI).translate(0, 3.02, 0), 0xe8cfae),
    ...[[1, 4.75, 0.9, 0.36], [-1.1, 4.65, 0.7, 0.3], [0.2, 4.95, -0.9, 0.34], [-0.3, 4.55, 1.5, 0.27], [1.7, 4, -0.5, 0.3], [-1.8, 3.95, -0.3, 0.25], [0.9, 3.9, 1.8, 0.22]].map(([x, y, z, r]) => tinted(new THREE.SphereGeometry(r, 10, 7).scale(1, 0.55, 1).translate(x, y - 0.1, z), 0xfff4e0))]);
  if (t.tree === "bare") return mergeGeometries([tinted(new THREE.CylinderGeometry(0.16, 0.5, 4.2, 9, 5).translate(0, 2.1, 0), t.leaf, t.leaf2, 0, 6), ...[0, 1, 2, 3, 4, 5, 6].map((i) => tinted(new THREE.CylinderGeometry(0.03, 0.16, 2.5, 6).translate(0, 1.25, 0).rotateZ(0.7 + (i % 3) * 0.24).rotateY(i * 1.3).translate(0, 1.9 + i * 0.36, 0), t.leaf, t.leaf2, 2, 6))]);
  return mergeGeometries([...trunk, ...core(PUFFS, dark)]);
}
/** A tiny house in a toadstool, a signpost, a lantern, a fence: somebody small lives in this meadow. */
function props(t: Theme) {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, rz = 0) => tinted(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c);
  const glow = (g: THREE.BufferGeometry, c: number) => tinted(g, c), cap = t.quilt[0], lit = 0xffc45e;
  const house = [tinted(new THREE.LatheGeometry([[0.95, 0], [1.02, 0.5], [0.85, 1.3], [0.72, 1.9]].map(([x, y]) => new THREE.Vector2(x, y)), 18), 0xcbb794, 0xfff3dc, 0, 1.6), tinted(new THREE.SphereGeometry(1.75, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.95, 1).translate(0, 1.75, 0), cap, new THREE.Color(cap).lerp(new THREE.Color(0xffffff), 0.25).getHex(), 1.7, 3.4), tinted(new THREE.ConeGeometry(1.74, 0.4, 26, 1, true).rotateX(Math.PI).translate(0, 1.56, 0), 0xe8cfae),
    ...[[0.8, 2.9, 0.9, 0.24], [-0.7, 3, 0.8, 0.2], [0.1, 3.2, -0.7, 0.26], [0.1, 2.45, 1.52, 0.22], [1.45, 2.3, -0.2, 0.2], [-1.4, 2.35, 0.1, 0.24]].map(([x, y, z, r]) => tinted(new THREE.SphereGeometry(r, 10, 6).translate(x, y, z), 0xfff4e0)),
    tinted(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 18).rotateX(Math.PI / 2).translate(0, 0.52, 0.98), 0x7a4a2c), box(0.72, 0.5, 0.12, 0, 0.26, 0.98, 0x7a4a2c), tinted(new THREE.TorusGeometry(0.38, 0.06, 7, 18, Math.PI).translate(0, 0.52, 1), 0x4a2c1c), box(0.16, 0.7, 0.16, 0.75, 3.15, 0, 0x8a6a5a, -0.1), box(0.26, 0.1, 0.26, 0.78, 3.5, 0, 0x5c4438)];
  const lights = [glow(new THREE.CylinderGeometry(0.21, 0.21, 0.1, 16).rotateX(Math.PI / 2).translate(0.56, 1.15, 0.74).rotateY(0.1), lit), glow(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 16).rotateX(Math.PI / 2).translate(-0.56, 1.2, 0.74).rotateY(-0.1), lit)];
  const post = [tinted(new THREE.CylinderGeometry(0.06, 0.1, 2.3, 7).translate(0, 1.15, 0), 0x3d2a2e, 0x6b4a3c, 0, 2), box(0.7, 0.07, 0.07, 0.25, 2.2, 0, 0x5c3a26), tinted(new THREE.ConeGeometry(0.24, 0.2, 6).translate(0.5, 2.12, 0), 0x3d2a2e)], bulb = [glow(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.25, 1).translate(0.5, 1.87, 0), 0xffb84a)];
  const fence = [0, 1, 2, 3, 4].flatMap((i) => [tinted(new THREE.BoxGeometry(0.24, 1.05, 0.09).rotateZ(Math.sin(i * 7) * 0.1).translate(i * 0.55 - 1.1, 0.52, 0), 0x8a7458, 0xe8d8b8, 0, 1), tinted(new THREE.ConeGeometry(0.17, 0.2, 4).rotateY(0.78).scale(1, 1, 0.5).rotateZ(Math.sin(i * 7) * 0.1).translate(i * 0.55 - 1.1 - Math.sin(i * 7) * 0.1, 1.13, 0), 0xe8d8b8)]).concat([box(2.8, 0.13, 0.07, 0, 0.75, -0.07, 0xb09a78, 0.03), box(2.8, 0.13, 0.07, 0, 0.32, -0.07, 0xb09a78, -0.02)]);
  return { house: mergeGeometries(house), lights: mergeGeometries(lights), post: mergeGeometries(post), bulb: mergeGeometries(bulb), fence: mergeGeometries(fence) };
}
let dressing: THREE.Object3D[] = [];
function plant(t: Theme, seed: number) {
  for (const o of dressing) { scene.remove(o); o.traverse((m) => { if (m instanceof THREE.Mesh) { m.geometry.dispose(); m.customDepthMaterial?.dispose(); (m.material as THREE.Material).dispose(); } }); }
  dressing = [];
  const r = rand(seed * 911 + 7), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const free = (x: number, z: number, d: number) => giantSdf(x, 0.3, z) > d && Math.hypot(x - LAIR.x, z - LAIR.z) > 4.2 && Math.hypot(x - MOUND.c[0], z - MOUND.c[2]) > 6 && !(Math.abs(x) < 20.6 && Math.abs(z + 1) < 32.6) && ROCKS.every((k) => Math.hypot(x - k.c[0], z - k.c[2]) > k.r[0] * 0.9);
  const want = quality() === "high" ? GRASS : quality() === "medium" ? GRASS / 2 : GRASS / 5;
  let n = 0;
  for (let i = 0; i < GRASS * 3 && n < want; i++) {
    const a = r() * Math.PI * 2, d = 4 + 58 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const path = Math.abs(x - LAIR.x + 1.6) < 1.7 && z < LAIR.z && z > LAIR.z - 13;
    if (path || !free(x, z, 0.3)) continue;
    q.setFromAxisAngle(up, r() * 7); const k = (0.7 + r() * 0.9) * (t.snow ? 0.7 : 1);
    grass.setMatrixAt(n++, m.compose(v.set(x, groundHeight(x, z) - 0.03, z), q, s.set(k * 1.25, k, k * 1.25)));
  }
  grass.count = n; grass.instanceMatrix.needsUpdate = true;

  const many = (g: THREE.BufferGeometry, count: number, near: number, far: number, size: [number, number], clear: number, shadow: boolean, emissive = 0) => {
    const o = add(new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: emissive ? t.flower : 0, emissiveIntensity: emissive }), count));
    let k = 0;
    for (let i = 0; i < count * 12 && k < count; i++) {
      const a = r() * Math.PI * 2, d = near + (far - near) * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, clear)) continue;
      const u = size[0] + (size[1] - size[0]) * r(); q.setFromAxisAngle(up, r() * 7);
      o.setMatrixAt(k++, m.compose(v.set(x, groundHeight(x, z) - 0.1 * u, z), q, s.set(u, u * (0.85 + r() * 0.3), u)));
    }
    o.count = k; o.castShadow = shadow; o.receiveShadow = true; dressing.push(o);
  };
  const trees = (count: number, near: number, far: number, size: [number, number], clear: number, shadow: boolean) => {
    const from = dressing.length, crown = crownOfLeaves(t); many(treeGeometry(t), count, near, far, size, clear, shadow);
    if (!crown) return;
    const wood = dressing[from] as THREE.InstancedMesh, o = add(new THREE.InstancedMesh(crown, leafMat(), wood.count)); o.instanceMatrix.copy(wood.instanceMatrix); o.count = wood.count; o.castShadow = shadow; o.receiveShadow = false; dressing.push(o);
    if (shadow) o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: 0.45, side: THREE.DoubleSide });
  };
  trees(95, 50, 118, [0.9, 2.1], 3, false);
  trees(13, 31, 47, [0.6, 0.95], 6, true);
  // Bushes, houses, lanterns and bits of fence.
  const bush = add(new THREE.InstancedMesh(leaves([[0, 0.5, 0, 0.8, 0.8], [0.7, 0.35, 0.2, 0.55, 0.8], [-0.6, 0.35, -0.2, 0.6, 0.8]], t.leaf, t.leaf2, 0, 1.4, 42, 0.42, 9), leafMat(), 34)); let nb = 0;
  for (let i = 0; i < 300 && nb < 34; i++) { const a = r() * Math.PI * 2, d = 27 + r() * 28, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 1.6)) continue; q.setFromAxisAngle(up, r() * 7); const u = 0.7 + r() * 0.8; bush.setMatrixAt(nb++, m.compose(v.set(x, groundHeight(x, z) - 0.1, z), q, s.set(u, u, u))); }
  bush.count = nb; bush.receiveShadow = true; dressing.push(bush);
  const P = props(t), solid = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), shine = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0xffffff });
  const put = (g: THREE.BufferGeometry, at: [number, number, number, number][], mt: THREE.Material, shadow: boolean) => { const o = add(new THREE.InstancedMesh(g, mt, at.length)); at.forEach(([x, z, k, turn], i) => o.setMatrixAt(i, m.compose(v.set(x, groundHeight(x, z) - 0.03, z), q.setFromAxisAngle(up, turn), s.set(k, k, k)))); o.castShadow = shadow; o.receiveShadow = shadow; o.frustumCulled = false; dressing.push(o); };
  const look = (x: number, z: number) => Math.atan2(-x, -z), houses = ([[-31, 20, 1.25], [-35.5, 15, 0.85], [-27.500, 27, 0.8], [34, -6, 1.3], [38, -12, 0.9], [-29, -25, 1.1], [25, -33, 1.2], [8, 44, 1.15], [1.500, 46.500, 0.85], [44, 30, 1.5]] as [number, number, number][]).map(([x, z, k]): [number, number, number, number] => [x, z, k, look(x, z)]);
  put(P.house, houses, solid(), true); put(P.lights, houses, shine(), false);
  const posts: [number, number, number, number][] = [[-25, 21, 1, 1], [27, -3, 1, 2], [-24, -18, 1, 0], [11, 38, 1, 2.6], [30, 25.500, 1, 3], [25, 12.500, 1, 2]]; put(P.post, posts, solid(), true); put(P.bulb, posts, shine(), false);
  for (const [x, z, , turn] of posts) { const g = halo(0xffa84a, 3.2, 0.5); g.position.set(x + Math.cos(turn) * 0.5, groundHeight(x, z) + 1.85, z - Math.sin(turn) * 0.5); scene.add(g); dressing.push(g); }
  put(P.fence, [[-27, 23.5, 1, 0.9], [-29.2, 25.6, 1, 0.7], [31, -2.500, 1, -1.2], [32, -9, 1, -1.5], [6, 40.500, 1, 0.1], [3, 40.700, 1, -0.05], [33, 28, 1, -2.2], [34.8, 25.8, 1, -2.3]], solid(), true);
  const petal = [0, 1, 2, 3, 4].map((i) => tinted(new THREE.SphereGeometry(0.09, 6, 4).scale(1, 0.4, 1.5).translate(0, 0, 0.14).rotateY(i * 1.257).translate(0, 0.52, 0), t.flower));
  many(mergeGeometries([tinted(new THREE.CylinderGeometry(0.018, 0.025, 0.52, 4).translate(0, 0.26, 0), t.grass), tinted(new THREE.SphereGeometry(0.075, 6, 5).translate(0, 0.55, 0), 0xffd65a), ...petal]), 420, 12, 55, [0.8, 2.4], 0.6, false, 0.12);
  many(mergeGeometries([tinted(new THREE.CylinderGeometry(0.1, 0.16, 0.5, 7).translate(0, 0.25, 0), 0xe8dcc0), tinted(new THREE.SphereGeometry(0.36, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, 0.42, 0), t.quilt[0], t.flower, 0.4, 0.9)]), 46, 16, 48, [0.8, 2], 0.8, true);
  const stone = t.snow ? 0x9fb0cc : 0x8b8a99;
  for (const b of [ROCKS[2]]) { // the others are his bedside things, see charm.ts
    const o = mesh(tinted(lumpy(new THREE.IcosahedronGeometry(1, 5), 0.05), 0x4d4a5c, stone, -0.2, 0.8), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), scene, ...b.c);
    o.scale.set(...b.r); dressing.push(o);
  }
}
const flies = (() => {
  const N = 90, p = new Float32Array(N * 3), r = rand(77);
  for (let i = 0; i < N; i++) { const a = r() * 7, d = 14 + r() * 34; p.set([Math.cos(a) * d, 0.7 + r() * 5, Math.sin(a) * d], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const o = add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: `uniform float uTime; varying float a; void main(){ vec3 p=position; float s=p.x*3.1+p.z; p+=vec3(sin(uTime*.5+s),sin(uTime*.8+s*2.)*.5,cos(uTime*.4+s))*1.3; a=.25+.75*pow(.5+.5*sin(uTime*1.7+s*5.),2.); vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=130./-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: "varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.87,.45,1.)*smoothstep(.5,0.,d)*smoothstep(.5,0.,d)*a; }" }))); o.frustumCulled = false; return o;
})();

// ---------- burrow ----------
export const burrow = new THREE.Group(); scene.add(burrow);
/** The front of the burrow: x along the wall, z towards the giant. */
export const porch = new THREE.Group();
const wood = mat(0x8a5a34), darkWood = mat(0x5c3a26), goldM = mat(0xffc53d, { roughness: 0.3, metalness: 0.55, emissive: 0x7a4600, emissiveIntensity: 0.55 });
const stages: THREE.Object3D[][] = [[], [], [], []];
export let lampLight: THREE.PointLight;
{
  const hill = mesh(tinted(lumpy(new THREE.IcosahedronGeometry(1, 6), 0.02), 0x3c5a34, 0x86a84e, -0.1, 0.9), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), burrow, ...MOUND.c); hill.scale.set(...MOUND.r);
  const front = porch; burrow.add(front);
  front.position.set(LAIR.x + 1.36, 0, LAIR.z + 2.04); front.rotation.y = Math.atan2(-2.8, -4.2);
  const inside = mesh(new THREE.CircleGeometry(1.45, 28), glowMat(0xffb04a, 1.1), front, 0, 1.45, 0.12, false); inside.receiveShadow = false;
  mesh(new THREE.TorusGeometry(1.55, 0.24, 10, 30), wood, front, 0, 1.45, 0.15);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; mesh(new THREE.BoxGeometry(0.2, 0.5, 0.34), darkWood, front, Math.cos(a) * 1.55, 1.45 + Math.sin(a) * 1.55, 0.17).rotation.z = a - Math.PI / 2; }
  const door = new THREE.Group(); front.add(door); door.position.set(-1.45, 1.45, 0.25); door.rotation.y = -1.95;
  mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.16, 28).rotateX(Math.PI / 2), mat(0x3b8f83), door, 1.42, 0, 0);
  for (const x of [0.75, 1.42, 2.1]) mesh(new THREE.BoxGeometry(0.06, 2.5 - Math.abs(x - 1.42) * 0.9, 0.2), mat(0x2b6a62), door, x, 0, 0);
  mesh(new THREE.SphereGeometry(0.11, 10, 8), goldM, door, 2.45, 0, 0.14);
  const step = mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.1, 24), mat(0xa9977c), front, 0, 0.05, 0.9); step.castShadow = false;
  mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.6, 9), mat(0xa0705a), burrow, MOUND.c[0] + 1.6, 4.9, MOUND.c[2] - 0.4);
  const win = mesh(new THREE.CircleGeometry(0.5, 18), glowMat(0xffc76a, 1.05), front, 2.95, 2, -0.55, false); win.rotation.y = 0.5;
  mesh(new THREE.TorusGeometry(0.53, 0.1, 8, 20), wood, front, 2.95, 2, -0.53).rotation.y = 0.5;
  const post = new THREE.Group(); front.add(post); post.position.set(-2.5, 0, 1.6);
  mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.5, 7), darkWood, post, 0, 1.25, 0); mesh(new THREE.BoxGeometry(0.9, 0.09, 0.09), darkWood, post, 0.35, 2.45, 0);
  mesh(new THREE.BoxGeometry(0.34, 0.46, 0.34), glowMat(0xffd083, 1.25), post, 0.7, 2.05, 0, false); mesh(new THREE.ConeGeometry(0.32, 0.24, 4).rotateY(0.78), darkWood, post, 0.7, 2.4, 0);
  const hl = halo(0xffa53d, 3.4, 0.5); hl.position.set(0.7, 2.05, 0); post.add(hl);
  lampLight = new THREE.PointLight(0xffb36a, 12, 16, 1.7); lampLight.position.set(LAIR.x - 0.9, 2.7, LAIR.z - 0.9); scene.add(lampLight);
  // sell ring
  const ring = mesh(new THREE.RingGeometry(LAIR_R - 0.16, LAIR_R, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.75, depthWrite: false }), burrow, LAIR.x, 0.09, LAIR.z, false); ring.receiveShadow = false;

  // 5: lantern string
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = -3.4 + t * 6.8, y = 3.9 - Math.sin(t * Math.PI) * 0.9, g = new THREE.Group(); g.position.set(x, y, 1); front.add(g); stages[0].push(g);
    mesh(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.25, 1), glowMat([0xff8a5a, 0xffd25a, 0x8fe0c0][i % 3], 1.15), g, 0, 0, 0, false);
    if (i < 8) { const c = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 4), darkWood, g, 0.42, 0.2 - (Math.cos(t * Math.PI + 0.2) * 0.14), 0, false); c.rotation.z = Math.PI / 2 - Math.cos(t * Math.PI + 0.2) * -0.35; }
  }
  for (const x of [-3.45, 3.45]) { const o = mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.1, 6), darkWood, front, x, 2.05, 1); stages[0].push(o); }
  // 10: market stall
  const stall = new THREE.Group(); front.add(stall); stall.position.set(-4.9, 0, 1.2); stall.rotation.y = 0.5; stages[1].push(stall);
  mesh(new THREE.BoxGeometry(2.6, 0.9, 1), wood, stall, 0, 0.45, 0); mesh(new THREE.BoxGeometry(2.8, 0.12, 1.2), darkWood, stall, 0, 0.95, 0);
  for (const x of [-1.25, 1.25]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), darkWood, stall, x, 1.25, -0.4);
  for (let i = 0; i < 7; i++) { const o = mesh(new THREE.BoxGeometry(0.42, 0.08, 1.7), mat(i % 2 ? 0xf6ecd6 : 0xd8493f), stall, -1.26 + i * 0.42, 2.5, 0.1); o.rotation.x = 0.28; }
  mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 16), goldM, stall, -0.6, 1.05, 0.1); mesh(new THREE.DodecahedronGeometry(0.2), mat(0xe0a35a), stall, 0.5, 1.15, 0);
  // 15: treasure heap
  const heap = new THREE.Group(); front.add(heap); heap.position.set(3.9, 0, 2); stages[2].push(heap);
  mesh(lumpy(new THREE.ConeGeometry(1.5, 1.15, 18, 6), 0.08), goldM, heap, 0, 0.5, 0);
  const coin = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), rr = rand(5);
  for (let i = 0; i < 26; i++) { const a = rr() * 7, d = rr() * 1.7, o = mesh(coin, goldM, heap, Math.cos(a) * d, Math.max(0.05, 0.95 - d * 0.62), Math.sin(a) * d); o.rotation.set(rr() * 1.2, rr() * 3, rr() * 1.2); }
  for (const [c, x, y, z] of [[0xe0435a, 0.4, 1, 0.5], [0x4fc3e8, -0.5, 0.85, 0.6], [0x6fe08a, 0.1, 1.2, -0.1]]) mesh(new THREE.OctahedronGeometry(0.22), mat(c, { emissive: c, emissiveIntensity: 0.5, roughness: 0.2 }), heap, x, y, z);
  // 20: golden burrow
  const crownArch = mesh(new THREE.TorusGeometry(1.84, 0.16, 10, 34), goldM, front, 0, 1.45, 0.2); stages[3].push(crownArch);
  for (let i = -2; i <= 2; i++) { const o = mesh(new THREE.ConeGeometry(0.2, 0.7 - Math.abs(i) * 0.1, 5), goldM, front, i * 0.55, 3.45 - Math.abs(i) * 0.14, 0.25); o.rotation.z = -i * 0.22; stages[3].push(o); }
  const hl2 = halo(0xffd25a, 7, 0.35); hl2.position.set(0, 2, 0.8); front.add(hl2); stages[3].push(hl2);
}
export function setBurrowStage(n: number) { stages.forEach((s, i) => s.forEach((o) => { o.visible = i < n; })); }
export const cart = new THREE.Group(); scene.add(cart);
{
  cart.position.copy(CART); cart.rotation.y = -0.5;
  mesh(new THREE.BoxGeometry(2, 0.7, 1.3), wood, cart, 0, 0.9, 0); mesh(new THREE.BoxGeometry(1.8, 0.3, 1.1), goldM, cart, 0, 1.2, 0);
  for (const x of [-0.6, 0.6]) for (const z of [-0.75, 0.75]) mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 18), darkWood, cart, x, 0.45, z);
  const r2 = mesh(new THREE.RingGeometry(2.3, 2.45, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.7, depthWrite: false }), cart, 0, 0.09, 0, false); r2.receiveShadow = false;
  cart.visible = false;
}

// ---------- the giant ----------
const giantMat = giantMaterial();
export const giant = add(new THREE.Mesh(new THREE.BufferGeometry(), giantMat));
giant.castShadow = giant.receiveShadow = true; giant.frustumCulled = false; giant.customDepthMaterial = giantDepth();
/** Follows his head: eyes, crown and anything else worn there. */
export const head = new THREE.Group(); scene.add(head);
const HEAD_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), HEAD_UP, HEAD_FWD));
const lidMat = mat(0xffffff, { roughness: 0.8 }), lashMat = mat(0x3a2020), irisMat = new THREE.MeshBasicMaterial();
export const eyes = EYES.map((e) => {
  const g = new THREE.Group(); head.add(g); const R = EYE_R * HEAD_SCALE;
  headToWorld(e.x, e.y, e.z, g.position); g.quaternion.copy(HEAD_Q);
  const ball = new THREE.Group(); g.add(ball);
  mesh(new THREE.SphereGeometry(R, 32, 24), mat(0xfff8ea, { roughness: 0.25, emissive: 0xfff0cf, emissiveIntensity: 0.4 }), ball, 0, 0, 0, false);
  const disc = (r: number, m: THREE.Material, k: number) => mesh(new THREE.SphereGeometry(R * k, 30, 8, 0, Math.PI * 2, 0, Math.asin(r / EYE_R)).rotateX(Math.PI / 2), m, ball, 0, 0, 0, false);
  disc(1.12, new THREE.MeshBasicMaterial({ color: 0x3a1a10 }), 1.003); disc(1.02, irisMat, 1.008); disc(0.52, new THREE.MeshBasicMaterial({ color: 0x0c0709 }), 1.013);
  const shine = mesh(new THREE.CircleGeometry(0.3, 18), glowMat(0xffffff, 1), ball, 0, 0, 0, false); shine.position.set(-0.2, 0.26, 0.94).normalize().multiplyScalar(R * 1.02); shine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), shine.position.clone().normalize());
  const lid = (len: number, k: number) => mesh(new THREE.SphereGeometry(R * k, 34, 20, 0, Math.PI * 2, 0, len), lidMat, g, 0, 0, 0);
  const upper = lid(Math.PI * 0.62, 1.075), lower = lid(Math.PI * 0.5, 1.06);
  // Lashes ride on the rim of the upper lid.
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.24, t = Math.PI * 0.62, v = new THREE.Vector3(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)).multiplyScalar(R * 1.1);
    const l = mesh(new THREE.ConeGeometry(0.1, 0.85, 5).translate(0, 0.4, 0), lashMat, upper, v.x, v.y, v.z);
    l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(v.x * 1.1, v.y - 1.2, v.z * 0.6).normalize());
  }
  const edge = mesh(new THREE.TorusGeometry(R * 1.075 * Math.sin(Math.PI * 0.62), 0.085, 6, 30, Math.PI), lashMat, upper, 0, R * 1.075 * Math.cos(Math.PI * 0.62), 0); edge.rotation.x = Math.PI / 2;
  return { g, ball, upper, lower, open: 0 };
});
/** 0 shut, 1 wide open. */
export function setLid(i: number, open: number) {
  const e = eyes[i]; e.open = open;
  e.upper.rotation.x = Math.PI * (0.02 - open * 0.36); e.lower.rotation.x = Math.PI * (0.97 + open * 0.24);
}
export function crownMesh(g: number) {
  const o = new THREE.Group(), gem = [0xe0435a, 0x6fe08a, 0xf58ad0, 0x7fd0ff, 0x6fe0a0, 0xb06aff][g];
  const pts = [[2.9, 0], [3.15, 0], [3.2, 0.35], [3.05, 0.6], [3.15, 0.9], [3.1, 1.5], [2.95, 1.5], [2.9, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(pts, 40), goldM, o);
  const n = 5 + (g % 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = new THREE.Group(); s.rotation.y = a; o.add(s);
    mesh(new THREE.ConeGeometry(0.75, 2.1 + (g > 3 ? 0.5 : 0), 4).scale(1, 1, 0.3), goldM, s, 0, 2.4, 3.02);
    mesh(new THREE.SphereGeometry(0.3, 12, 10), goldM, s, 0, 3.55 + (g > 3 ? 0.3 : 0), 3.02);
    mesh(new THREE.OctahedronGeometry(0.42).scale(1, 1, 0.5), mat(gem, { emissive: gem, emissiveIntensity: 0.55, roughness: 0.15 }), s, 0, 0.78, 3.12);
  }
  mesh(new THREE.SphereGeometry(2.85, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), mat([0x8c2f3a, 0x35694a, 0x55307a, 0x2b4a86, 0x7a1f2a, 0x46205e][g], { roughness: 1 }), o, 0, 0.3, 0);
  return o;
}

// ---------- pouring it all together ----------
let current = -1;
/** Whose body is on the quilt, and in whose colours. */
export const shown = { giant: -1 };
export async function showGiant(g: number, look = g) {
  const key = g * 10 + look;
  if (current === key) return;
  const geo = await loadGiantGeometry(g);
  current = key;
  giant.geometry.dispose(); giant.geometry = geo;
  const t = THEMES[look], p = PALETTES[look];
  setBody(g); setPalette(p); shown.giant = g;
  lidMat.color.set(p.skin).lerp(new THREE.Color(p.blush), 0.16);
  irisMat.color.set([0xe0872c, 0x4fa35a, 0xd45a8a, 0x4f9fe0, 0xc9a02c, 0xe0402c][look]);
  skyU.uTop.value.set(t.top); skyU.uMid.value.set(t.mid); skyU.uLow.value.set(t.low); skyU.uMoon.value.set(t.moon);
  (scene.fog as THREE.Fog).color.set(t.fog);
  hills.forEach((h, i) => (h.material as THREE.MeshBasicMaterial).color.set(t.fog).lerp(new THREE.Color(i ? t.low : t.mid), i ? 0.3 : 0.15).multiplyScalar(i ? 0.9 : 0.8));
  hemi.color.set(t.sky); hemi.groundColor.set(t.bounce); moon.color.set(t.key); rim.value.set(t.rim);
  groundU.uA.value.set(t.ground); groundU.uB.value.set(t.ground2); windU.uG.value.set(t.grass); windU.uT.value.set(t.tip);
  [quiltU.q0, quiltU.q1, quiltU.q2, quiltU.q3].forEach((q, i) => q.value.set(t.quilt[i]));
  pillowU.uC.value.set(t.pillow[0]); pillowU.uS.value.set(t.pillow[1]);
  pillowMesh.position.set(...pillow.c); pillowMesh.scale.set(...pillow.r);
  shadeGround(); plant(t, look + 1);
  flies.visible = !t.snow;
}
export function applyQuality() {
  const q = quality(), size = q === "high" ? 2048 : 1024;
  renderer.shadowMap.enabled = q !== "low" && !STEPS[rung].bare;
  if (moon.shadow.mapSize.x !== size) { moon.shadow.mapSize.set(size, size); moon.shadow.map?.dispose(); moon.shadow.map = null; }
  moon.castShadow = renderer.shadowMap.enabled; grass.visible = !STEPS[rung].mown;
}
/** Moves his head's extras along with the pose. */
const _h0 = headToWorld(0, 0, 0), _h = new THREE.Vector3();
export function followHead() {
  toNow(_h0, _h);
  head.position.copy(_h).sub(_h0.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), pose.roll)); head.rotation.z = pose.roll;
}
export function resize() {
  const w = innerWidth, h = innerHeight, r = Math.max(0.4, Math.min(devicePixelRatio, quality() === "high" ? 2 : quality() === "medium" ? 1.25 : 0.85) * sharp);
  if (canvas.width === Math.floor(w * r) && canvas.height === Math.floor(h * r)) return;
  renderer.setPixelRatio(r); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
