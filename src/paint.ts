// The storybook look. Every solid thing is covered in brush strokes: each stroke is one flat dab that
// catches the light a little differently. Then the whole picture gets ink lines, glow and paper.
import * as THREE from "three";

let plain = false;
/** Without ink, glow and paper: for a graphics card that cannot keep up. */
export const setPlain = (on: boolean) => { plain = on; };
const low = (window as { patch?: { quality?: string } }).patch?.quality === "low";
const rnd = (() => { let s = 4711; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

/** Red and green: how the dab is tilted. Blue: how light it is. Repeats without a seam. */
export const strokes = (() => {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!;
  x.fillStyle = "rgb(128,128,128)"; x.fillRect(0, 0, S, S); x.lineCap = "round";
  for (let i = 0; i < 1500; i++) {
    const px = rnd() * S, py = rnd() * S, a = 0.7 + 0.9 * Math.sin((px / S) * Math.PI * 2) + 0.8 * Math.cos((py / S) * Math.PI * 2) + (rnd() - 0.5) * 0.7;
    const len = 20 + rnd() * 42, w = 8 + rnd() * 13, t = rnd() * 7, k = rnd() * 88, v = 128 + (rnd() - 0.5) * 165;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const X = px + ox, Y = py + oy; if (X < -70 || X > S + 70 || Y < -70 || Y > S + 70) continue;
      // Bristles: a few thin lines beside each other, each slightly off.
      for (let b = -2; b <= 2; b++) {
        const q = b * 7, sx = Math.cos(a + 1.57) * b * w * 0.22, sy = Math.sin(a + 1.57) * b * w * 0.22, l = len * (1 - Math.abs(b) * 0.1);
        x.strokeStyle = `rgba(${128 + Math.cos(t) * k + q | 0},${128 + Math.sin(t) * k + q | 0},${v + q | 0},.8)`; x.lineWidth = w * 0.34;
        x.beginPath(); x.moveTo(X + sx - Math.cos(a) * l * 0.5, Y + sy - Math.sin(a) * l * 0.5); x.quadraticCurveTo(X + sx + Math.cos(a + 1.57) * 4, Y + sy + Math.sin(a + 1.57) * 4, X + sx + Math.cos(a) * l * 0.5, Y + sy + Math.sin(a) * l * 0.5); x.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
})();

const C = THREE.ShaderChunk as unknown as Record<string, string>;
const swap = (k: string, a: string, b: string) => { if (!C[k].includes(a)) throw new Error(`three changed ${k}`); C[k] = C[k].replace(a, b); };
if (!low) {
  (THREE.ShaderLib.standard.uniforms as Record<string, THREE.IUniform>).uStrokes = { value: strokes };
  (THREE.ShaderLib.physical.uniforms as Record<string, THREE.IUniform>).uStrokes = { value: strokes };
  C.fog_pars_vertex += "\n#ifdef STANDARD\nvarying vec3 vPaint; varying vec3 vPaintN;\n#endif\n";
  // Measured on the thing itself, so the paint stays put when it moves.
  C.fog_vertex += `
#ifdef STANDARD
  vPaint = position; vPaintN = normal;
  #ifdef USE_INSTANCING
    vPaint = mat3(instanceMatrix)*position + instanceMatrix[3].xyz; vPaintN = mat3(instanceMatrix)*normal;
  #endif
  vPaint *= vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
#endif
`;
  C.fog_pars_fragment += `
#ifdef STANDARD
  varying vec3 vPaint; varying vec3 vPaintN; uniform sampler2D uStrokes;
  vec3 dab(vec3 p, vec3 w){ return texture2D(uStrokes,p.zy).rgb*w.x+texture2D(uStrokes,p.xz).rgb*w.y+texture2D(uStrokes,p.xy).rgb*w.z; }
  // Near things get finer strokes, so a stroke is about as big on a nose as on a hill.
  vec3 painted(float far){ vec3 w=pow(abs(normalize(vPaintN+1e-4)),vec3(5.)); w/=w.x+w.y+w.z; float l=clamp(-log2(max(far,.5)*.1),-3.,2.); float o=floor(l),k=smoothstep(.2,.8,l-o); vec3 p=vPaint*.16; return mix(dab(p*exp2(o),w),dab(p*exp2(o+1.)+.37,w),k); }
#endif
`;
  C.roughnessmap_fragment = `
  vec3 pnt = painted(length(vViewPosition)) - .5;
  diffuseColor.rgb *= 1. + pnt.z*.62; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*(pnt.x>0.?vec3(1.16,1.03,.84):vec3(.86,.97,1.2)), min(1.,abs(pnt.x)*2.2));
` + C.roughnessmap_fragment;
  C.normal_fragment_maps += `
#ifdef STANDARD
  { vec3 pt=normalize(cross(normal,vec3(.13,.97,.21))+1e-4); normal=normalize(normal+(pt*pnt.x+cross(normal,pt)*pnt.y)*.62); }
#endif
`;
  // Light falls in soft steps, like three mixed paints and not like plastic.
  swap("lights_physical_pars_fragment", "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", "float dotNL = saturate( dot( geometryNormal, directLight.direction ) ); dotNL = mix( dotNL, .3*smoothstep(.02,.16,dotNL)+.62*smoothstep(.3,.62,dotNL), .6 );");
}

// ---------- the finished page ----------
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const page = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tC: { value: target.texture }, tD: { value: target.depthTexture }, tS: { value: strokes }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, asp: { value: 1 }, ink: { value: 1 }, lim: { value: 1 }, dawn: { value: 0 } },
  vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: `varying vec2 u; uniform sampler2D tC,tD,tS; uniform vec2 px,nf; uniform float asp,ink,lim,dawn;
    float z(vec2 p){ float d=texture2D(tD,p).r; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
    void main(){
      vec3 st=texture2D(tS,u*vec2(asp,1.)*2.3).rgb-.5;
      vec2 q=u+st.xy*px*2.4;                         // edges drawn by hand
      vec4 c=texture2D(tC,q); float d=z(q); vec2 o=px*(1.15+st.z*1.1);
      vec2 dx=vec2(o.x,0.),dy=vec2(0.,o.y); float a=z(q+dx),b=z(q-dx),e=z(q+dy),f=z(q-dy);
      float keep=min(c.a,min(min(texture2D(tC,q+dx).a,texture2D(tC,q-dx).a),min(texture2D(tC,q+dy).a,texture2D(tC,q-dy).a)));
      float l=max(abs(a+b-2.*d),abs(e+f-2.*d))/min(d,min(min(a,b),min(e,f)));
      float line=smoothstep(.035,.13,l)*clamp(keep,0.,1.)*ink*smoothstep(150.,40.,min(d,min(a,min(b,min(e,f)))));
      vec3 col=mix(c.rgb,c.rgb*c.rgb*.3+vec3(.022,.008,.03),line*.8);
      vec3 g=vec3(0.); for(int i=0;i<4;i++){ vec2 j=vec2(i==0||i==3?1.:-1.,i<2?1.:-1.); g+=textureLod(tC,u+j*px*9.,3.5).rgb*.5+textureLod(tC,u+j*px*26.,5.).rgb*.5; }
      col+=max(g*.25-.72,0.)*.5+g*.25*.045;
      vec2 v=(u-.5)*vec2(1.,.9); col*=mix(vec3(1.),vec3(.52,.42,.66),smoothstep(.34,.8,length(v)));
      float y=dot(col,vec3(.3,.59,.11)); col=mix(vec3(y),col,1.13); col*=1.+st.z*.07;
      col=mix(col,col*vec3(1.22,1.,.82)+vec3(.05,.022,0.),dawn);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), page), flat = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
const size = new THREE.Vector2();
/** dawn: 0 night, 1 the sun is nearly up. */
export const mood = page.uniforms.dawn;
export function present(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, lines = 1) {
  if (low || plain) { r.render(scene, camera); return; }
  r.getDrawingBufferSize(size); if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
  page.uniforms.px.value.set(1 / size.x, 1 / size.y).multiplyScalar(Math.max(1, size.y / 900)); page.uniforms.nf.value.set(camera.near, camera.far); page.uniforms.asp.value = size.x / size.y; page.uniforms.ink.value = lines;
  r.setRenderTarget(target); r.render(scene, camera); r.setRenderTarget(null); r.render(flat, flatCam);
}
/** Gets every shader ready in the background, for the very target the game draws to. */
export async function warm(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  if (!low && !plain) r.setRenderTarget(target);
  const done = r.compileAsync(scene, camera); r.setRenderTarget(null);
  await Promise.race([done, new Promise((ok) => setTimeout(ok, 12000))]);
}
