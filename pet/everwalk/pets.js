/* Everwalk 반려동물 모델 — 기본 도형을 겹쳐 몸을 만들고, 털 색·무늬는 셰이더가 「반려동물 기준 좌표」로 칠합니다.
   (다리가 움직여도 무늬가 미끄러지지 않게, 각 부위가 처음 놓인 자리 기준으로 무늬를 고정) */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* 부위 번호: 셰이더가 부위마다 다른 규칙(밝은 부분·포인트 등)을 적용 */
export const PART = { BODY: 0, HEAD: 1, MUZZLE: 2, EAR: 3, LEGU: 4, LEGL: 5, PAW: 6, TAIL: 7, TIP: 8, CHEST: 9, NECK: 10, SHELL: 12 };
const PAT_ID = { solid: 0, spots: 1, patches: 2, saddle: 3, points: 4, tanpoints: 5, merle: 6, brindle: 7, tabby: 8, calico: 9, mask: 10, ticked: 11, tortie: 12, dutch: 13, stripe: 14, barred: 15 };
const SP_ID = { quad: 0, bird: 1, turtle: 2, fish: 3, rabbit: 0, rodent: 0, lizard: 0 };

const FRAG_HEAD = `
uniform vec3 uC1, uC2, uC3; uniform float uPat, uScale, uSeed, uBodyY, uFur, uPart, uSp, uSm; uniform vec4 uW, uW2, uHead;
varying vec3 vPP;
float h3(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*vn(p)+.25*vn(p*2.03+1.7)+.125*vn(p*4.01+3.1)+.0625*vn(p*8.1+5.3); }
float cellD(vec3 p){ vec3 i=floor(p), f=fract(p); float d=9.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
    vec3 g=vec3(float(x),float(y),float(z)); vec3 o=vec3(h3(i+g),h3(i+g+11.3),h3(i+g+27.1));
    float r=.55+.45*h3(i+g+5.7); d=min(d,length(g+o-f)/r); }
  return d; }
bool isP(float a){ return abs(uPart-a)<.5; }
vec3 petColor(){
  vec3 q = vPP; vec3 p = q + vec3(uSeed, uSeed*1.7, uSeed*.6);
  vec3 hq = q - uHead.xyz; float hr = uHead.w;
  vec3 c = uC1; int pat = int(uPat+.5); float mk = 0.;
  if(uSp > .5 && uSp < 1.5){            /* 새: 몸 c1 · 머리 c2 · 날개/꼬리 c3 */
    if(isP(1.)) c = uC2;
    if(isP(3.) || isP(7.)) c = uC3;
    if(pat==15 && (isP(3.) || (isP(1.) && hq.z < 0.))){ float s = sin(q.z*140.*uScale + q.y*30.); c = mix(c, isP(3.) ? uC2 : uC1, smoothstep(.2,.6,s)); }
  } else if(uSp > 1.5 && uSp < 2.5 && isP(12.)){   /* 거북 등딱지 */
    float a = abs(sin(q.x*24.*uScale + 1.3)), b = abs(sin(q.z*18.*uScale + .4*sin(q.x*20.)));
    c = mix(uC3, uC1, smoothstep(.0, .18, min(a, b)));
    c *= .85 + .3*fbm(q*30.);
  } else {
    if(uSp > 1.5 && uSp < 2.5) c = uC2;   /* 거북 피부 */
    if(pat==1){ mk = 1.-smoothstep(.42,.55,cellD(p*uScale*12.)); }
    else if(pat==2){ mk = smoothstep(.5,.54,fbm(p*uScale*2.4)); }
    else if(pat==3){ if(isP(0.)||isP(10.)||isP(7.)) mk = smoothstep(-.01,.02, q.y - uBodyY - .05 + (vn(p*9.)-.5)*.05); }
    else if(pat==4){ if(isP(2.)||isP(3.)||isP(5.)||isP(6.)||isP(7.)||isP(8.)) mk = .92; if(isP(1.)) mk = .85*smoothstep(hr*.2, hr*.9, hq.z); }
    else if(pat==5){
      if(isP(2.)||isP(5.)||isP(6.)||isP(9.)) mk = 1.;
      if(isP(1.)){ float br = length(vec2(abs(hq.x)-hr*.42, hq.y-hr*.45)); mk = max(mk, (1.-smoothstep(hr*.12,hr*.2,br))*step(0.,hq.z)); }
    }
    else if(pat==6){ mk = smoothstep(.56,.6,fbm(p*uScale*4.)); c = mix(c, mix(c,uC2,.35), smoothstep(.45,.55,fbm(p*uScale*6.+5.))); }
    else if(pat==7){ float s = sin(q.z*70.*uScale + fbm(p*5.)*7. + q.y*10.)*.5+.5; mk = smoothstep(.45,.85,s)*.85; }
    else if(pat==8){ float s; if(isP(4.)||isP(5.)||isP(7.)||isP(8.)) s = sin(q.y*55.*uScale + fbm(p*4.)*4.); else if(isP(1.)) s = sin(q.x*70.*uScale + fbm(p*3.)*2.)*step(hr*.1,hq.y); else s = sin(q.z*38.*uScale + fbm(p*3.)*5. + abs(q.x)*8.); mk = smoothstep(.25,.85,s*.5+.5)*.9; }
    else if(pat==9){ c = uC2; c = mix(c,uC1,smoothstep(.49,.53,fbm(p*uScale*2.6))); mk = smoothstep(.55,.59,fbm(p*uScale*2.6+17.)); }
    else if(pat==10){ if(isP(2.)||isP(3.)) mk = 1.; if(isP(1.)) mk = .95*smoothstep(-hr*.1, hr*.6, hq.z); }
    else if(pat==11){ mk = (1.-smoothstep(.35,.5,cellD(p*uScale*26.)))*.85; }
    else if(pat==12){ mk = smoothstep(.42,.6,fbm(p*uScale*7.)); }
    else if(pat==13){ if(isP(9.)||isP(2.)||((isP(0.)||isP(10.)) && q.z > uHead.z - .32 && q.z < uHead.z - .12)) c = uC2; if(isP(1.)) mk = step(hr*.18, abs(hq.x)); }
    else if(pat==14){ if(isP(0.)||isP(1.)) mk = (1.-smoothstep(.01,.025,abs(q.x)))*step(uBodyY,q.y+.02); }
    c = mix(c, uC3, clamp(mk,0.,1.));
    float wh = 0.;
    if(uW.x>.5 && isP(9.)) wh = 1.;
    if(uW.x>.5 && isP(10.)) wh = max(wh, smoothstep(-.02,.02, q.z - (uHead.z - .1)) * step(q.y, uHead.y - .02));
    if(uW.y>.5 && (isP(0.)||isP(4.))) wh = max(wh, smoothstep(uBodyY-.03, uBodyY-.1, q.y + (vn(p*7.)-.5)*.05));
    if(uW.z>.5 && isP(6.)) wh = 1.; if(uW.z>1.5 && isP(5.)) wh = 1.;
    if(uW.w>.5 && isP(2.)) wh = 1.;
    if(uW2.x>.5 && isP(1.)) wh = max(wh, (1.-smoothstep(hr*.1,hr*.18,abs(hq.x)))*step(hr*.2,hq.z)*step(-hr*.25,hq.y));
    if(uW2.y>.5 && isP(8.)) wh = 1.;
    c = mix(c, uC2, clamp(wh,0.,1.));
  }
  float g = vn(vec3(q.x*180., q.y*180., q.z*60.)), g2 = vn(vec3(q.x*60., q.y*60., q.z*20.) + 3.1);
  c *= mix(1., .9 + .16*g, .3 + uFur*.25);
  c *= .96 + .06*g2;
  c *= .975 + .05*fbm(q*14.);
  c *= mix(.86, 1., smoothstep(.0, max(uBodyY,.08)*.9, q.y));
  if(uSm > .5 && isP(1.)){ float ed = length(vec3(abs(hq.x), hq.y, hq.z)/hr - vec3(.4,.08,.91)); c *= mix(.78, 1., smoothstep(.1, .42, ed)); }
  if(uSm > .5 && (isP(0.)||isP(10.)||isP(4.))) c *= .93 + .07*smoothstep(-.06, .1, q.y - uBodyY);
  return c;
}`;

function petMat(U, part, disp = 1) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .9, metalness: 0, sheen: .55, sheenRoughness: .75, sheenColor: new THREE.Color('#fff6ea') });
  const uRest = { value: new THREE.Matrix4() }, uPart = { value: part }, uDisp = { value: disp };
  m.userData.uRest = uRest;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uRest, uPart, uDisp });
    /* (v3.18.17) 이음매를 부드럽게: 부위마다 따로 놀던 빛 방향을 몸·머리 중심에서 바깥으로 향하는 방향과 섞어, 겹친 도형이 한 덩어리처럼 보이게 함.
       윤곽은 아주 조금 불규칙하게 밀어(털 길이만큼) 공·캡슐 같은 매끈한 외곽선을 없앰. 네발 동물(uSm=1)만. */
    sh.vertexShader = 'uniform mat4 uRest; uniform float uPart, uBodyY, uFur, uSm, uDisp; uniform vec4 uHead; varying vec3 vPP;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
 if (uSm > .5 && uPart < 11.5) {
   vec3 ppn = (uRest * vec4(position, 1.0)).xyz; bool hd = uPart > .5 && uPart < (uSm > 1.5 ? 2.5 : 3.5);
   vec3 cen = hd ? uHead.xyz : vec3(0., uBodyY, clamp(ppn.z, -.22, .22));
   float k = hd ? .42 : ((uPart < .5 || uPart > 8.5) ? .5 : .16);
   objectNormal = normalize(mix(objectNormal, normalize(transpose(mat3(uRest)) * normalize(ppn - cen + vec3(0., .015, 0.))), k));
 }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 vPP = (uRest * vec4(position,1.0)).xyz;
 if (uSm > .5 && uDisp > .5 && uPart < 11.5) { float nz = fract(sin(dot(floor(vPP * 110.), vec3(12.9898, 78.233, 37.719))) * 43758.5453); transformed += normalize(normal) * (nz - .5) * ((uSm < 1.5 ? .012 : 0.) + .03 * uFur); }`);
    sh.fragmentShader = FRAG_HEAD + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = petColor();')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (uSm > .5 && uSm < 1.5 && uPart < 11.5) { vec3 fq = vPP * vec3(260., 260., 90.); normal = normalize(normal + (vec3(vn(fq), vn(fq + 31.7), vn(fq + 73.1)) - .5) * (.15 + .32 * uFur)); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.4); totalEmissiveRadiance += diffuseColor.rgb * fr * (.22 + uFur*.2) + vec3(.03); }');
  };
  m.customProgramCacheKey = () => 'ewpet6';
  return m;
}

const SPH = new THREE.SphereGeometry(1, 30, 20), CONE = new THREE.ConeGeometry(1, 1, 14), HEMI = new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2);
const RING = new THREE.TorusGeometry(1, .17, 10, 28), BANDG = new THREE.TorusGeometry(1, .07, 8, 36), ARC = new THREE.TorusGeometry(1, .2, 6, 14, Math.PI);
const SPH_HI = new THREE.SphereGeometry(1, 32, 22), CAPS = new THREE.CapsuleGeometry(1, 1, 8, 16);
const DOMEG = new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, 1.38);
const BRIMG = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -1.05, 2.1);
/* 몸통: 공보다 통통한 「콩」 모양(앞뒤로 길고 끝이 둥근) — 공 세 개를 겹친 이음매가 보이지 않게 */
const BEAN = (() => { const pts = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + Math.PI * i / 24, y = Math.sin(a), r = Math.pow(Math.cos(a), .72); pts.push(new THREE.Vector2(Math.max(r, 1e-4) * (1 + .06 * y), y)); } const g = new THREE.LatheGeometry(pts, 32); g.rotateX(Math.PI / 2); return g; })();
const darkM = new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: .5 });
const stdCache = {};
export const std = (c, rough = .7, extra) => { const k = c + rough + (extra ? JSON.stringify(extra) : ''); return stdCache[k] || (stdCache[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: rough, metalness: 0 }, extra || {}))); };
const pupilM = new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: .08 });
const whiteB = new THREE.MeshBasicMaterial({ color: 0xffffff });
const tongueM = std('#e9828f', .45);
const goldM = new THREE.MeshBasicMaterial({ color: 0xffe9a6, toneMapped: false });
const blushM = new THREE.MeshBasicMaterial({ color: 0xff9fb0, transparent: true, opacity: .32, depthWrite: false }); blushM.visible = false;   /* (v3.18.9) 볼 홍조는 그리지 않음 — 실사 느낌 */
const whiskerM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 });
const finCache = {};
const finMat = c => finCache[c] || (finCache[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .4, transparent: true, opacity: .72, side: THREE.DoubleSide, depthWrite: false }));
const bubbleM = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: .05, metalness: .1, transparent: true, opacity: .16, depthWrite: false });

function set(m, p, s, r) {
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s !== undefined) (typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(s[0], s[1], s[2]));
  if (r) m.rotation.set(r[0], r[1], r[2]);
  return m;
}
function makeU(cfg) {
  const W = String(cfg.W || '');
  return {
    uC1: { value: new THREE.Color(cfg.c1 || '#c7a27c') }, uC2: { value: new THREE.Color(cfg.c2 || '#ffffff') }, uC3: { value: new THREE.Color(cfg.c3 || '#5a3a22') },
    uPat: { value: PAT_ID[cfg.P] || 0 }, uScale: { value: cfg.q || 1 }, uSeed: { value: cfg.seed || 0 }, uBodyY: { value: .5 }, uFur: { value: clamp(cfg.f || 0, 0, 1) },
    uW: { value: new THREE.Vector4(W.includes('c') ? 1 : 0, W.includes('b') ? 1 : 0, W.includes('P') ? 2 : W.includes('p') ? 1 : 0, W.includes('m') ? 1 : 0) },
    uW2: { value: new THREE.Vector4(W.includes('z') ? 1 : 0, W.includes('t') ? 1 : 0, 0, 0) },
    uHead: { value: new THREE.Vector4(0, .6, .4, .12) }, uSp: { value: 0 }, uSm: { value: 0 }
  };
}
function ctxFor(cfg) {
  const U = makeU(cfg), geos = [];
  const E = (parent, part, p, s, r) => { const m = set(new THREE.Mesh(SPH, petMat(U, part)), p, s, r); parent.add(m); return m; };
  const Cn = (parent, part, p, s, r) => { const m = set(new THREE.Mesh(CONE, petMat(U, part)), p, s, r); parent.add(m); return m; };
  const Cy = (parent, part, rt, rb, len, p, r) => { const g = new THREE.CylinderGeometry(rt, rb, len, 14); geos.push(g); const m = set(new THREE.Mesh(g, petMat(U, part, 0)), p, undefined, r); parent.add(m); return m; };
  const P = (parent, mat, geo, p, s, r) => { const m = set(new THREE.Mesh(geo || SPH, mat), p, s, r); parent.add(m); return m; };
  const G = (parent, part, geo, p, s, r) => { const m = set(new THREE.Mesh(geo, petMat(U, part)), p, s, r); parent.add(m); return m; };
  return { U, E, Cn, Cy, P, G, geos };
}
function innerEar(c1) { const c = new THREE.Color(c1).lerp(new THREE.Color('#e9a9a4'), .65); return std('#' + c.getHexString(), .8); }

/* 눈: 홍채(색) + 동공 + 반사점 */
function eyes(ctx, head, hr, dirs, er, cfg, cat) {
  const irisM = std(cfg.e || '#3b2416', .08), lidM = std('#1a1210', .3);
  dirs.forEach(([x, y, z]) => {
    const d = new THREE.Vector3(x, y, z).normalize(), pos = d.clone().multiplyScalar(hr);
    ctx.P(head, lidM, SPH, pos.toArray(), [er * 1.08, er * 1.12, er * .7]);
    ctx.P(head, irisM, SPH, pos.clone().addScaledVector(d, er * .12).toArray(), [er, er * 1.04, er * .72]);
    ctx.P(head, pupilM, SPH, pos.clone().addScaledVector(d, er * .5).toArray(), cat ? [er * .36, er * .8, er * .32] : [er * .68, er * .7, er * .36]);
    const side = -Math.sign(x);
    if (!['bird', 'turtle', 'lizard', 'fish'].includes(cfg.sp)) ctx.E(head, PART.HEAD, pos.clone().add(new THREE.Vector3(0, er * .78, -er * .18)).toArray(), [er * 1.22, er * .52, er * .78]);
    ctx.P(head, whiteB, SPH, pos.clone().addScaledVector(d, er * .8).add(new THREE.Vector3(side * er * .26, er * .3, 0)).toArray(), er * .17);
  });
}

/* 꼬리: 마디를 이어 붙여 휘고 흔들리게 */
const TAILS = {
  straight: { n: 5, seg: .06, r0: .032, r1: .018, pitch: -.7, curl: -.08, fl: .5 },
  plume: { n: 6, seg: .065, r0: .04, r1: .03, pitch: -1.0, curl: -.12, fl: 1.6 },
  otter: { n: 5, seg: .07, r0: .05, r1: .022, pitch: -1.2, curl: -.06, fl: .3 },
  curl: { n: 6, seg: .055, r0: .04, r1: .03, pitch: -.25, curl: .55, fl: 1.4 },
  bushy: { n: 6, seg: .06, r0: .055, r1: .045, pitch: -.2, curl: .5, fl: 2 },
  sickle: { n: 6, seg: .06, r0: .03, r1: .02, pitch: -.4, curl: .25, fl: .8 },
  whip: { n: 7, seg: .065, r0: .022, r1: .012, pitch: -2.3, curl: -.18, fl: .2 },
  pom: { n: 4, seg: .055, r0: .02, r1: .018, pitch: -.6, curl: -.05, fl: .1, pom: 1 },
  stub: { n: 1, seg: .04, r0: .035, r1: .035, pitch: -.6, curl: 0, fl: 1 },
  bob: { n: 1, seg: .035, r0: .04, r1: .04, pitch: -.5, curl: 0, fl: 1.4 },
  cat: { n: 9, seg: .06, r0: .028, r1: .022, pitch: -.35, curl: .11, fl: 1 },
  catfluffy: { n: 9, seg: .06, r0: .04, r1: .034, pitch: -.4, curl: .1, fl: 2.4 },
  ferret: { n: 7, seg: .06, r0: .035, r1: .015, pitch: -1.7, curl: -.05, fl: .8 },
  pig: { n: 5, seg: .025, r0: .012, r1: .01, pitch: -.9, curl: 1.0, fl: 0 },
  none: { n: 0 }
};
function tailChain(ctx, parent, type, F, pos) {
  const T = TAILS[type] || TAILS.straight; if (!T.n) return null;
  const base = new THREE.Group(); base.position.set(pos[0], pos[1], pos[2]); base.rotation.x = T.pitch; parent.add(base);
  let cur = base; const segs = [];
  for (let i = 0; i < T.n; i++) {
    const g = new THREE.Group(); g.position.y = i === 0 ? 0 : T.seg; g.rotation.x = i === 0 ? 0 : T.curl; cur.add(g);
    const r = lerp(T.r0, T.r1, T.n > 1 ? i / (T.n - 1) : 0) * (1 + (F - 1) * T.fl * 2);
    ctx.E(g, i === T.n - 1 ? PART.TIP : PART.TAIL, [0, T.seg * .5, 0], [r, T.seg * .95 + r * .8, r]);
    if (i > 0) ctx.E(g, PART.TAIL, [0, 0, 0], r * .99);   /* (v3.18.18) 마디 사이를 메워 꼬리가 한 줄로 이어져 보이게 */
    segs.push(g); cur = g;
  }
  if (T.pom) ctx.E(cur, PART.TIP, [0, T.seg + .03, 0], .07 * F);
  return { base, segs };
}

/* 장신구: 목 부분(neck) · 머리 위(top) */
function accessories(ctx, cfg, A) {
  let head = cfg.acc || 'none', neck = cfg.neck || 'collar';
  if (head === 'bandana' || head === 'bowtie') { neck = head; head = 'none'; }
  const col = cfg.collar || '#ff7b7b', cloth = cfg.cloth || 'none', cc = cfg.clothC || '#9cc7f0';
  /* 옷: 몸통 타원을 조금 크게 한 겹 */
  if (A.torso && cloth !== 'none') {
    const shine = cloth === 'raincoat', cm = std(cc, shine ? .25 : .82), dark = new THREE.Color(cc).multiplyScalar(.72), bandM = std('#' + dark.getHexString(), .8), white = std('#ffffff', .8);
    const parts = cloth === 'harness' ? [] : (cloth === 'raincoat' ? A.torso.parts : A.torso.parts.slice(0, 2));
    parts.forEach(([p, sc, g], i) => {
      ctx.P(A.torso.parent, cm, g || SPH, [p[0], p[1] + sc[1] * .04, p[2]], [sc[0] * 1.08, sc[1] * 1.07, sc[2] * (i === parts.length - 1 ? .9 : 1.02)]);
      if (cloth === 'sweater') for (let k = -1; k <= 1; k += 2) ctx.P(A.torso.parent, bandM, RING, [p[0], p[1] + sc[1] * .03, p[2] + k * sc[2] * .4], [sc[0] * 1.02, sc[1] * 1.0, .35], [0, 0, 0]);
    });
    if (cloth === 'hoodie' && A.neck) { const n = A.neck; ctx.P(n.parent, cm, SPH, [n.p[0], n.p[1] + n.r * .6, n.p[2] - n.r * .9], [n.r * 1.2, n.r * .9, n.r * .8]); ctx.P(n.parent, white, SPH, [n.p[0] - n.r * .3, n.p[1] - n.r * 1.2, n.p[2] + n.r * .7], [n.r * .08, n.r * .4, n.r * .08]); ctx.P(n.parent, white, SPH, [n.p[0] + n.r * .3, n.p[1] - n.r * 1.2, n.p[2] + n.r * .7], [n.r * .08, n.r * .4, n.r * .08]); }
    if (cloth === 'tee' || cloth === 'hoodie' || cloth === 'sweater') { const p0 = A.torso.parts[0]; ctx.P(A.torso.parent, std('#ffffff', .6), SPH, [p0[0][0], p0[0][1] + p0[1][1] * .95, p0[0][2] - p0[1][2] * .1], [p0[1][0] * .25, p0[1][1] * .08, p0[1][0] * .25]); }
    if (cloth === 'raincoat' && A.neck) { const n = A.neck; ctx.P(n.parent, cm, SPH, [n.p[0], n.p[1] + n.r * .5, n.p[2] - n.r * .8], [n.r * 1.25, n.r, n.r * .9]); }
    if (cloth === 'harness') { const p0 = A.torso.parts[0], hm = std(cc, .5); ctx.P(A.torso.parent, hm, RING, [p0[0][0], p0[0][1], p0[0][2] - p0[1][2] * .1], [p0[1][0] * 1.05, p0[1][1] * 1.05, p0[1][0] * .5]); ctx.P(A.torso.parent, hm, SPH, [p0[0][0], p0[0][1] + p0[1][1] * 1.02, p0[0][2] - p0[1][2] * .5], [p0[1][0] * .15, p0[1][1] * .06, p0[1][2] * .9]); ctx.P(A.torso.parent, goldM, RING, [p0[0][0], p0[0][1] + p0[1][1] * 1.08, p0[0][2] - p0[1][2] * .3], p0[1][0] * .12, [Math.PI / 2, 0, 0]); }
  }
  /* 목 장신구 */
  if (A.neck && cfg.sp !== 'fish' && cfg.sp !== 'turtle' && neck !== 'none') {
    const n = A.neck, nm = std(col, .5);
    if (neck === 'collar' || neck === 'bell') {
      ctx.P(n.parent, nm, RING, n.p, [n.r, n.r, n.r * 1.1], [n.rx, 0, 0]);
      if (neck === 'bell') ctx.P(n.parent, std('#f2c94c', .25, { metalness: .6 }), SPH, [n.p[0], n.p[1] - n.r * .95, n.p[2] + n.r * .55], n.r * .32);
      else ctx.P(n.parent, goldM, SPH, [n.p[0], n.p[1] - n.r * .9, n.p[2] + n.r * .55], n.r * .22);
    } else if (neck === 'bandana') {
      const bm = std(col, .75);
      ctx.P(n.parent, bm, RING, n.p, [n.r * 1.02, n.r * 1.02, n.r * 1.4], [n.rx, 0, 0]);
      ctx.P(n.parent, bm, CONE, [n.p[0], n.p[1] - n.r * 1.05, n.p[2] + n.r * .65], [n.r * .8, n.r * 1.3, n.r * .18], [Math.PI + .35, 0, 0]);
    } else if (neck === 'scarf') {
      const sm = std(col, .85);
      ctx.P(n.parent, sm, RING, n.p, [n.r * 1.08, n.r * 1.08, n.r * 2.2], [n.rx, 0, 0]);
      ctx.P(n.parent, sm, SPH, [n.p[0] + n.r * .5, n.p[1] - n.r * 1.2, n.p[2] + n.r * .6], [n.r * .22, n.r * .6, n.r * .1], [0, 0, .2]);
    } else if (neck === 'bowtie') {
      const bm = std(col, .5);
      ctx.P(n.parent, nm, RING, n.p, [n.r, n.r, n.r * .8], [n.rx, 0, 0]);
      ctx.P(n.parent, bm, CONE, [n.p[0] - n.r * .35, n.p[1] - n.r * .75, n.p[2] + n.r * .7], [n.r * .3, n.r * .5, n.r * .15], [0, 0, Math.PI / 2]);
      ctx.P(n.parent, bm, CONE, [n.p[0] + n.r * .35, n.p[1] - n.r * .75, n.p[2] + n.r * .7], [n.r * .3, n.r * .5, n.r * .15], [0, 0, -Math.PI / 2]);
      ctx.P(n.parent, bm, SPH, [n.p[0], n.p[1] - n.r * .75, n.p[2] + n.r * .75], n.r * .14);
    }
  }
  /* 머리 장신구: 머리 곡면에 붙여 앉히기 (t.y = 머리 꼭대기, t.r = 머리 반지름) */
  let halo = null;
  const t = A.top; if (!t) return null;
  const r = t.r, hy = t.y - r * .92;   /* 머리 중심 높이 */
  const bow = (g, m, md, k) => {
    for (const s of [-1, 1]) {
      ctx.P(g, m, SPH, [s * k * .55, 0, 0], [k * .55, k * .38, k * .2], [0, 0, s * .35]);
      ctx.P(g, md, SPH, [s * k * .3, 0, k * .08], [k * .2, k * .2, k * .12], [0, 0, s * .35]);
      ctx.P(g, m, CAPS, [s * k * .2, -k * .45, 0], [k * .11, k * .22, k * .07], [0, 0, s * .45]);
    }
    ctx.P(g, md, SPH, [0, 0, k * .05], [k * .2, k * .22, k * .18]);
  };
  const flower = (g, k, petal, mid) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ctx.P(g, std(petal, .6), SPH, [Math.cos(a) * k * .55, Math.sin(a) * k * .55, 0], [k * .45, k * .45, k * .16]); } ctx.P(g, std(mid, .55), SPH, [0, 0, k * .1], k * .32); };
  const xs = cfg.x || [];
  if (head === 'ribbon') {
    const g = new THREE.Group(); t.parent.add(g);
    if (xs.includes('topknot')) { g.position.set(0, hy + r * 1.3, r * .3); g.rotation.set(-.3, 0, 0); }
    else { g.position.set(-r * .45, hy + r * .9, r * .2); g.rotation.set(-.2, -.35, .45); }
    bow(g, std('#ff86a8', .5), std('#e8668c', .5), r * .5);
  } else if (head === 'flower') {
    const g = new THREE.Group(); g.position.set(-r * .6, hy + r * .72, r * .32); g.rotation.set(-.3, -.6, 0); t.parent.add(g);
    flower(g, r * .26, '#ffc2d6', '#ffe27a');
    const l = new THREE.Group(); l.position.set(-r * .68, hy + r * .58, r * .2); l.rotation.set(0, -.6, .8); t.parent.add(l); ctx.P(l, std('#8fca73', .7), SPH, [0, 0, 0], [r * .16, r * .07, r * .04]);
  } else if (head === 'crown') {
    const g = new THREE.Group(); g.position.set(0, hy + r * .62, -r * .05); g.rotation.x = -.28; t.parent.add(g);
    const rr = r * .8;
    ctx.P(g, std('#8fca73', .75), BANDG, [0, 0, 0], [rr, rr, rr * .9], [Math.PI / 2, 0, 0]);
    const fc = ['#ffd1dc', '#fff2a8', '#d6c8ff', '#bfe6ff', '#ffffff', '#ffc9a8', '#ffd1dc', '#fff2a8'];
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, f = new THREE.Group(); f.position.set(Math.sin(a) * rr, r * .02, Math.cos(a) * rr); f.rotation.set(-.9, a, 0); g.add(f); flower(f, r * .17, fc[i], '#ffe27a'); }
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU + .2; ctx.P(g, std('#7dbb67', .7), SPH, [Math.sin(a) * rr * 1.02, 0, Math.cos(a) * rr * 1.02], [r * .09, r * .04, r * .05], [0, a, .3]); }
  } else if (head === 'leaf') {
    ctx.P(t.parent, std('#7cc060', .7), SPH, [r * .1, hy + r * 1.0, r * .12], [r * .32, r * .05, r * .17], [0, .5, .22]);
    ctx.P(t.parent, std('#5f9e4b', .7), SPH, [-r * .16, hy + r * .98, r * .02], [r * .08, r * .03, r * .03], [0, .5, .22]);
  } else if (head === 'starpin') {
    const g = new THREE.Group(); g.position.set(-r * .6, hy + r * .72, r * .32); g.rotation.set(-.3, -.6, 0); t.parent.add(g);
    flower(g, r * .24, '#ffd24a', '#fff6c8');
  } else if (head === 'partyhat') {
    const g = new THREE.Group(); g.position.set(0, hy + r * .9, -r * .05); g.rotation.x = -.2; t.parent.add(g);
    ctx.P(g, std('#ff9fc0', .6), CONE, [0, r * .45, 0], [r * .4, r * .95, r * .4]);
    ctx.P(g, std('#fff2a8', .6), SPH, [0, r * .95, 0], r * .12);
    ctx.P(g, std('#ffffff', .7), BANDG, [0, 0, 0], [r * .4, r * .4, r * .7], [Math.PI / 2, 0, 0]);
  } else if (head === 'strawhat') {
    const g = new THREE.Group(); g.position.set(0, hy + r * .78, -r * .05); g.rotation.x = -.25; t.parent.add(g);
    const sm = std('#e8c98a', .85);
    ctx.P(g, sm, SPH, [0, 0, 0], [r * 1.25, r * .06, r * 1.25]);
    ctx.P(g, sm, DOMEG, [0, 0, 0], [r * .68, r * .6, r * .68]);
    ctx.P(g, std('#d9665a', .7), BANDG, [0, r * .1, 0], [r * .68, r * .68, r * .9], [Math.PI / 2, 0, 0]);
  } else if (head === 'tiara') {
    const g = new THREE.Group(); g.position.set(0, hy + r * .84, -r * .02); g.rotation.x = -.28; t.parent.add(g);
    const gm = std('#f2c94c', .3, { metalness: .6 });
    ctx.P(g, gm, BANDG, [0, 0, 0], [r * .5, r * .5, r * 1.2], [Math.PI / 2, 0, 0]);
    for (let i = -2; i <= 2; i++) { const a = i * .5; ctx.P(g, gm, CONE, [Math.sin(a) * r * .5, r * .17, Math.cos(a) * r * .5], [r * .09, r * (.32 - Math.abs(i) * .06), r * .09]); }
    ctx.P(g, std('#ff6b8a', .2), SPH, [0, r * .05, r * .52], r * .07);
  } else if (head === 'clover') {
    const g = new THREE.Group(); g.position.set(-r * .6, hy + r * .72, r * .32); g.rotation.set(-.3, -.6, 0); t.parent.add(g);
    const k = r * .26, cm = std('#6fbf5a', .65);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; ctx.P(g, cm, SPH, [Math.cos(a) * k * .55, Math.sin(a) * k * .55, 0], [k * .52, k * .52, k * .16]); }
    ctx.P(g, std('#4f8a3f', .7), SPH, [0, 0, k * .08], k * .16);
  } else if (head === 'sunflower') {
    const g = new THREE.Group(); g.position.set(-r * .6, hy + r * .72, r * .32); g.rotation.set(-.3, -.6, 0); t.parent.add(g);
    const k = r * .3, pm = std('#ffc93a', .6);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ctx.P(g, pm, SPH, [Math.cos(a) * k * .62, Math.sin(a) * k * .62, 0], [k * .34, k * .2, k * .1], [0, 0, a]); }
    ctx.P(g, std('#8a5a2a', .8), SPH, [0, 0, k * .08], [k * .42, k * .42, k * .2]);
  } else if (head === 'butterfly') {
    const g = new THREE.Group(); g.position.set(-r * .58, hy + r * .76, r * .3); g.rotation.set(-.4, -.55, .2); t.parent.add(g);
    const k = r * .3, w1 = std('#9ec9ff', .5), w2 = std('#c9b6ff', .5);
    for (const sgn of [-1, 1]) { ctx.P(g, w1, SPH, [sgn * k * .5, k * .22, 0], [k * .5, k * .55, k * .07], [0, sgn * -.35, sgn * -.3]); ctx.P(g, w2, SPH, [sgn * k * .38, -k * .38, 0], [k * .34, k * .36, k * .06], [0, sgn * -.35, sgn * .3]); }
    ctx.P(g, std('#5a4a6a', .6), SPH, [0, 0, k * .04], [k * .09, k * .6, k * .09]);
  } else if (head === 'beret') {
    const g = new THREE.Group(); g.position.set(r * .1, hy + r * .84, -r * .05); g.rotation.set(-.22, 0, -.22); t.parent.add(g);
    ctx.P(g, std('#d9665a', .85), SPH, [0, r * .06, 0], [r * .78, r * .24, r * .78]);
    ctx.P(g, std('#b84a44', .85), SPH, [0, -r * .04, 0], [r * .56, r * .1, r * .56]);
    ctx.P(g, std('#b84a44', .85), SPH, [0, r * .32, 0], [r * .05, r * .1, r * .05]);
  } else if (head === 'pomhat') {
    const g = new THREE.Group(); g.position.set(0, hy + r * .66, -r * .05); g.rotation.x = -.22; t.parent.add(g);
    ctx.P(g, std('#e0605a', .9), DOMEG, [0, 0, 0], [r * .74, r * .8, r * .74]);
    ctx.P(g, std('#ffffff', .95), RING, [0, r * .1, 0], [r * .72, r * .72, r * .8], [Math.PI / 2, 0, 0]);
    ctx.P(g, std('#ffffff', .95), SPH, [0, r * .86, 0], r * .2);
  } else if (head === 'bunnyband') {
    const g = new THREE.Group(); g.position.set(0, hy + r * .8, -r * .02); g.rotation.x = -.18; t.parent.add(g);
    const wm = std('#ffffff', .85), pm = std('#ffc2d6', .8);
    for (const sgn of [-1, 1]) { ctx.P(g, wm, SPH, [sgn * r * .34, r * .6, 0], [r * .15, r * .5, r * .09], [0, 0, sgn * -.2]); ctx.P(g, pm, SPH, [sgn * r * .34, r * .58, r * .06], [r * .07, r * .36, r * .04], [0, 0, sgn * -.2]); }
    for (let i = -3; i <= 3; i++) { const a = i * .34; ctx.P(g, std('#f2a6c0', .7), SPH, [Math.sin(a) * r * .86, Math.cos(a) * r * .86 - r * .66, 0], r * .1); }
  } else if (head === 'rainbowband') {
    const g = new THREE.Group(); g.position.set(0, hy, r * .08); g.rotation.x = -.2; t.parent.add(g);
    const rc = ['#ff8b8b', '#ffb47a', '#ffe48a', '#a4e6a0', '#8fd2ff', '#9eaaff', '#cfa6ff'];
    for (let i = 0; i < 7; i++) { const a = -1.05 + i * .35; ctx.P(g, std(rc[i], .6), SPH, [Math.sin(a) * r * 1.0, Math.cos(a) * r * 1.0, 0], r * .15); }
  } else if (head === 'cloud') {
    const g = new THREE.Group(); g.position.set(0, t.y + r * .62, -r * .05); t.parent.add(g);
    const cm = std('#ffffff', .95);
    ctx.P(g, cm, SPH, [0, 0, 0], [r * .34, r * .24, r * .26]); ctx.P(g, cm, SPH, [-r * .3, -r * .04, 0], [r * .24, r * .18, r * .2]); ctx.P(g, cm, SPH, [r * .3, -r * .04, 0], [r * .26, r * .19, r * .2]); ctx.P(g, cm, SPH, [r * .08, r * .14, 0], [r * .22, r * .18, r * .18]);
    g.userData.y0 = g.position.y; halo = g;
  } else if (head === 'halo') {
    halo = ctx.P(t.parent, goldM, RING, [0, t.y + r * .55, -r * .1], [r * .55, r * .55, r * .55], [Math.PI / 2, 0, 0]);
    halo.userData.y0 = halo.position.y;
  } else if (head === 'beanie' || head === 'cap') {
    const bc = cfg.clothC || col, bm = std(bc, head === 'cap' ? .7 : .88), bd = std('#' + new THREE.Color(bc).multiplyScalar(.82).getHexString(), .9);
    const g = new THREE.Group(); g.position.set(0, hy + r * (cfg.sp === 'bird' ? .32 : .06), -r * .04); g.rotation.x = head === 'cap' ? -.12 : -.32; t.parent.add(g);
    const R1 = r * 1.06, ry = Math.cos(1.38) * R1, rr = Math.sin(1.38) * R1;
    ctx.P(g, bm, DOMEG, [0, 0, 0], [R1, head === 'cap' ? R1 * .92 : R1 * 1.05, R1]);
    if (head === 'beanie') {
      ctx.P(g, bd, BANDG, [0, ry + r * .03, 0], [rr * 1.04, rr * 1.04, rr * 1.9], [Math.PI / 2, 0, 0]);
      ctx.P(g, std('#ffffff', .95), SPH, [0, R1 * 1.07, 0], r * .2);
    } else {
      ctx.P(g, bd, BRIMG, [0, ry + r * .02, r * .22], [r * 1.25, r * .07, r * 1.25], [.16, 0, 0]);
      ctx.P(g, bd, SPH, [0, R1 * .93, 0], r * .07);
    }
  }
  return halo;
}

/* ---------- 네 발 동물 (강아지·고양이·페럿·미니피그) ---------- */
function buildQuad(cfg0, ctx, root) {
  /* (v3.18.9) 실제 아이에 가까운 비율: 머리는 조금만 크게, 다리·주둥이는 품종 그대로, 눈은 작고 차분하게 (대표 지시: 부드럽고 입체적인 실사 느낌) */
  const cfg = Object.assign({}, cfg0, { h: (cfg0.h || 1) * 1.12, l: (cfg0.l || .3) * .84, b: (cfg0.b || 1) * 1.0, m: (cfg0.m || 0) * .95, L: (cfg0.L || 1) * 1.0, y: (cfg0.y || 1) * .92, z: (cfg0.z || 1) * 1.0 });
  const sp = cfg.sp, isCat = sp === 'cat', isPig = sp === 'pig', isFerret = sp === 'ferret';
  const L = cfg.l, BL = cfg.b, BW = cfg.w, H = cfg.h, F = 1 + (cfg.f || 0) * .3, Fh = 1 + (cfg.f || 0) * .12, MZ = cfg.m || 0, MW = cfg.k || 1, ES = cfg.z || 1, LT = cfg.L || 1;
  const x = cfg.x || [];
  const bodyY = L + .19;
  const body = new THREE.Group(); root.add(body);
  const { E, Cn, Cy, P } = ctx;
  const TORSO = [[[0, bodyY + .01, .01 * BL], [.142 * BW * F, .162 * F, .4 * BL * F], BEAN]];   /* (v3.18.16) 덜 부풀게 */
  TORSO.forEach(([p, sc, g]) => ctx.G(body, PART.BODY, g, p, sc));
  E(body, PART.CHEST, [0, bodyY - .03, .3 * BL], [.11 * BW * F, .135 * F, .12 * F]);
  if ((cfg.f || 0) > .4) for (const s of [-1, 0, 1]) E(body, PART.CHEST, [s * .045, bodyY - .1 - Math.abs(s) * .01, .36 * BL], [.05 * F, .07 * F, .045 * F], [.3, 0, s * .3]);
  if ((cfg.f || 0) > .55) E(body, PART.BODY, [0, bodyY - .1, 0], [.13 * BW * F, .08 * F, .27 * BL * F]);
  const neckZ = .36 * BL, neckY = bodyY + .12;
  E(body, PART.NECK, [0, neckY, neckZ], [.08 * BW * F * (isCat ? .85 : 1), .14 * F, .09 * F], [-.55, 0, 0]);
  if (x.includes('mane')) E(body, PART.NECK, [0, neckY - .02, neckZ - .01], [.2 * F, .2 * F, .17 * F]);

  const hr = .12 * H * (isCat ? 1.05 : 1);
  const hc = [0, bodyY + .22 + hr * .35 - (isPig ? .07 : 0) - (isFerret ? .06 : 0), .42 * BL + .03];
  const head = new THREE.Group(); head.position.set(hc[0], hc[1], hc[2]); body.add(head);
  E(head, PART.HEAD, [0, 0, 0], [hr * Fh, hr * .92 * Fh, hr * 1.04 * Fh]);
  E(head, PART.HEAD, [0, -hr * .3, hr * .32], [hr * .8 * Fh, hr * .6, hr * .62]);
  if (x.includes('bighead')) E(head, PART.HEAD, [0, hr * .12, -hr * .32], [hr * 1.3, hr * 1.2, hr * 1.1]);
  if (x.includes('topknot')) E(head, PART.HEAD, [0, hr * .82, -hr * .05], [hr * .72, hr * .58, hr * .72]);

  // 주둥이
  let mouth = new THREE.Object3D(), tongue = null, noseMesh = null;
  const noseM = std(cfg.n || '#2b2220', .32);
  if (x.includes('snout')) {
    const mg = new THREE.Group(); mg.position.set(0, -hr * .25, hr * .7); head.add(mg);
    Cy(mg, PART.MUZZLE, hr * .42 * MW, hr * .48 * MW, MZ + .04, [0, 0, (MZ + .04) / 2], [Math.PI / 2, 0, 0]);
    noseMesh = P(mg, noseM, SPH, [0, 0, MZ + .045], [hr * .4 * MW, hr * .34 * MW, hr * .08]);
    for (const s of [-1, 1]) P(mg, pupilM, SPH, [s * hr * .14, 0, MZ + .05], [hr * .07, hr * .1, hr * .04]);
    mouth.position.set(0, -hr * .4, MZ + .05); mg.add(mouth);
  } else if (MZ > .03) {
    const mg = new THREE.Group(); mg.position.set(0, -hr * .32, hr * .55); mg.rotation.x = .1; head.add(mg);
    const rt = hr * .36 * MW, rb = hr * .5 * MW, len = MZ;
    Cy(mg, PART.MUZZLE, rt, rb, len, [0, 0, len / 2], [Math.PI / 2, 0, 0]);
    E(mg, PART.MUZZLE, [0, 0, len], [rt, rt * .9, rt * .8]);
    E(mg, PART.HEAD, [0, rb * .55, -len * .1], [rb * .82, rb * .62, len * .75 + rb * .5], [-.42, 0, 0]);   /* 이마에서 주둥이로 이어지는 콧등 */
    for (const s2 of [-1, 1]) E(mg, PART.MUZZLE, [s2 * rb * .5, -rb * .18, len * .25], [rb * .5, rb * .52, len * .6 + rb * .3]);   /* 볼살 */
    E(mg, PART.MUZZLE, [0, -rt * .75, len * .55], [rt * .85, rt * .42, len * .5 + rt * .2]);
    noseMesh = P(mg, noseM, SPH, [0, rt * .38, len + rt * .72], [rt * .62, rt * .45, rt * .4]);
    P(mg, whiteB, SPH, [-rt * .18, rt * .58, len + rt * 1.0], rt * .1);
    for (const s of [-1, 1]) P(mg, darkM, ARC, [s * rt * .2, -rt * .12, len + rt * .78], rt * .2, [-.3, 0, Math.PI]);
    if (x.includes('beard')) E(mg, PART.MUZZLE, [0, -rt * 1.1, len * .6], [rt * 1.25, rt * 1.05, len * .55 + rt * .3]);
    if (!isCat) { tongue = P(mg, tongueM, SPH, [0, -rt * .95, len * .8], [rt * .45, rt * .14, rt * .8], [.4, 0, 0]); tongue.visible = false; }
    mouth.position.set(0, -rt * .9, len + rt * .3); mg.add(mouth);
  } else {
    for (const s of [-1, 1]) E(head, PART.MUZZLE, [s * hr * .2, -hr * .32, hr * .84], hr * .27);
    E(head, PART.MUZZLE, [0, -hr * .52, hr * .72], [hr * .24, hr * .16, hr * .2]);
    noseM.color && (noseMesh = P(head, noseM, SPH, [0, -hr * .14, hr * 1.0], [hr * .15, hr * .1, hr * .08]));
    for (const s of [-1, 1]) P(head, darkM, ARC, [s * hr * .085, -hr * .3, hr * .99], hr * .08, [-.25, 0, Math.PI]);
    if (x.includes('beard')) E(head, PART.MUZZLE, [0, -hr * .6, hr * .75], [hr * .45, hr * .35, hr * .3]);
    if (!isCat) { tongue = P(head, tongueM, SPH, [0, -hr * .58, hr * .88], [hr * .14, hr * .04, hr * .2], [.4, 0, 0]); tongue.visible = false; }
    mouth.position.set(0, -hr * .55, hr * 1.05); head.add(mouth);
  }
  if (isCat) {
    const pts = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) pts.push(s * hr * .3, -hr * .38, hr * .95, s * hr * 1.3, -hr * (.25 + i * .12), hr * (1.05 - i * .06));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); ctx.geos.push(g);
    head.add(new THREE.LineSegments(g, whiskerM));
  }
  if ((cfg.f || 0) > .5) for (const s of [-1, 1]) E(head, PART.HEAD, [s * hr * .72, -hr * .38, hr * .18], [hr * .34, hr * .36, hr * .4], [0, 0, s * .4]);
  // 눈
  const er = hr * .13 * (cfg.y || 1) * (isCat ? 1.15 : 1);
  eyes(ctx, head, hr * Fh * .97, [[-.4, .08, .91], [.4, .08, .91]], er, cfg, isCat);
  for (const s of [-1, 1]) {
    P(head, blushM, SPH, [s * hr * .62, -hr * .28, hr * .66], [hr * .2, hr * .12, hr * .06]);
    if (x.includes('brows')) E(head, PART.HEAD, [s * hr * .42, hr * .42, hr * .8], [hr * .24, hr * .13, hr * .16]);
  }
  // 귀
  const ears = [], inner = innerEar(cfg.c1 || '#c7a27c');
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); head.add(g); let k = ES;
    switch (cfg.E) {
      case 'bigprick': k *= 1.45; // falls through
      case 'prick':
        g.position.set(s * hr * .5, hr * .7, -hr * .12); g.rotation.set(-.12, 0, -s * (cfg.E === 'bigprick' ? .38 : .22));
        Cn(g, PART.EAR, [0, hr * .5 * k, 0], [hr * .4 * k, hr * .95 * k, hr * .14 * k]);
        P(g, inner, CONE, [0, hr * .42 * k, hr * .06 * k], [hr * .24 * k, hr * .7 * k, hr * .06 * k]); break;
      case 'cat': case 'catcurl':
        g.position.set(s * hr * .55, hr * .66, -hr * .05); g.rotation.set(cfg.E === 'catcurl' ? -.75 : -.05, 0, -s * .32);
        Cn(g, PART.EAR, [0, hr * .32 * k, 0], [hr * .46 * k, hr * .66 * k, hr * .14 * k]);
        P(g, inner, CONE, [0, hr * .28 * k, hr * .06 * k], [hr * .3 * k, hr * .5 * k, hr * .06 * k]); break;
      case 'catfold':
        g.position.set(s * hr * .48, hr * .74, hr * .02); g.rotation.set(1.35, 0, -s * .25);
        Cn(g, PART.EAR, [0, hr * .16, 0], [hr * .36, hr * .34, hr * .12]); break;
      case 'fold': {
        g.position.set(s * hr * .5, hr * .72, -hr * .05); g.rotation.set(0, 0, -s * .25);
        Cn(g, PART.EAR, [0, hr * .22 * k, 0], [hr * .36 * k, hr * .45 * k, hr * .13 * k]);
        const tip = new THREE.Group(); tip.position.y = hr * .4 * k; tip.rotation.x = 1.4; g.add(tip);
        Cn(tip, PART.EAR, [0, hr * .1 * k, 0], [hr * .22 * k, hr * .26 * k, hr * .1 * k]); break; }
      case 'button':
        g.position.set(s * hr * .55, hr * .62, hr * .05); g.rotation.set(1.2, 0, -s * .45);
        E(g, PART.EAR, [0, hr * .2 * k, 0], [hr * .32 * k, hr * .36 * k, hr * .08]); break;
      case 'rose':
        g.position.set(s * hr * .62, hr * .56, -hr * .25); g.rotation.set(-.6, s * .5, -s * .9);
        E(g, PART.EAR, [0, hr * .2 * k, 0], [hr * .3 * k, hr * .38 * k, hr * .08]); break;
      case 'round':
        g.position.set(s * hr * .6, hr * .6, -hr * .1); g.rotation.z = -s * .3;
        E(g, PART.EAR, [0, hr * .15 * k, 0], [hr * .3 * k, hr * .3 * k, hr * .1]);
        P(g, inner, SPH, [0, hr * .14 * k, hr * .05], [hr * .2 * k, hr * .2 * k, hr * .05]); break;
      case 'longflop': k *= 1.45; // falls through
      default: // flop
        g.position.set(s * hr * .82, hr * .45, -hr * .12); g.rotation.set(0, 0, s * .22);
        E(g, PART.EAR, [s * hr * .06, -hr * .5 * k, 0], [hr * .14 * Fh, hr * .68 * k * Fh, hr * .44 * Math.min(k, 1.3) * Fh]);
    }
    g.userData.bx = g.rotation.x; ears.push(g);
  }
  // 다리
  const legs = [], D = bodyY - .035, Fl = 1 + (cfg.f || 0) * .15;
  for (const [sx, sz, back] of [[-1, 1, 0], [1, 1, 0], [-1, -1, 1], [1, -1, 1]]) {
    const hip = new THREE.Group(); hip.position.set(sx * .095 * BW * F, bodyY - .02, (back ? -.22 : .25) * BL); body.add(hip);
    if (back) E(hip, PART.LEGU, [0, -D * .2, .015], [.064 * LT * F, D * .34, .084 * LT * F]);
    else E(hip, PART.LEGU, [0, -D * .2, 0], [.054 * LT * F, D * .36, .064 * LT * F]);
    if (!back && (cfg.f || 0) > .55) E(hip, PART.LEGU, [0, -D * .45, -.03], [.042 * F, D * .25, .05 * F]);
    const knee = new THREE.Group(); knee.position.set(0, -D * .42, back ? -.02 : 0); knee.rotation.x = back ? .28 : 0; hip.add(knee);
    const len = D * .58, lr = .036 * LT * Fl;
    ctx.G(knee, PART.LEGL, CAPS, [0, -len / 2 + lr * .3, 0], [lr, Math.max(.001, len - lr * 1.4), lr * 1.05]);
    E(knee, PART.PAW, [0, -len + .02, .016], [.043 * LT * Fl, .034, .056 * LT * Fl]);
    legs.push({ hip, knee, back, k0: knee.rotation.x, off: (sx > 0) !== !!back ? Math.PI : 0 });
  }
  const tail = tailChain(ctx, body, cfg.T, F, [0, bodyY + .08, -.36 * BL * F]);
  ctx.U.uBodyY.value = bodyY; ctx.U.uSm.value = 1;
  ctx.U.uHead.value.set(hc[0], hc[1], hc[2], hr);
  const A = { torso: { parent: body, parts: TORSO }, neck: { parent: body, p: [0, neckY - .03, neckZ + .03], r: .086 * BW * F * (isCat ? .85 : 1), rx: -1.0 }, top: { parent: head, y: hr * .9 * Fh, r: hr * (x.includes('bighead') ? 1.25 : 1) } };
  const halo = accessories(ctx, cfg, A);
  const st = { ph: Math.random() * 10 };
  const update = (dt, spd, t, o, size) => {
    const run = clamp(spd / (2.2 * size + .8), 0, 1), sit = o.sit || 0;
    st.ph += dt * (3 + spd / size * 2.4);
    for (const lg of legs) {
      const a = Math.sin(st.ph + lg.off) * .72 * run;
      lg.hip.rotation.x = a + (lg.back ? -.95 * sit : .38 * sit);
      lg.knee.rotation.x = lg.back ? lg.k0 + Math.max(0, Math.sin(st.ph + lg.off + 1.2)) * .6 * run + 1.25 * sit : -Math.max(0, Math.sin(st.ph + lg.off + 1.6)) * .75 * run;
    }
    const paw = o.paw || 0, down = o.down || 0, sleep = o.sleep || 0;
    if (paw > .01) { legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, -1.3 + Math.sin(t * 6) * .1, paw); legs[1].knee.rotation.x = lerp(legs[1].knee.rotation.x, -.5, paw); }
    if (down > .01) legs.forEach(lg => { lg.hip.rotation.x = lerp(lg.hip.rotation.x, -1.35, down); lg.knee.rotation.x = lerp(lg.knee.rotation.x, lg.back ? .2 : 0, down); });
    body.position.y = Math.abs(Math.cos(st.ph)) * .045 * run + (o.jump || 0) / size - .07 * sit * (1 - down) - (L + .03) * down;
    body.rotation.x = -.38 * sit * (1 - down) - (o.jump > .01 ? .18 : 0);
    body.rotation.z = Math.sin(st.ph) * .03 * run;
    body.scale.y = 1 + Math.sin(t * (sleep > .5 ? 1.4 : 2.6)) * (sleep > .5 ? .02 : .008);
    head.rotation.x = Math.sin(st.ph * 2) * .05 * run + .3 * sit * (1 - down) + (o.look || 0) + .45 * sleep;
    head.rotation.z = Math.sin(t * .8 + st.ph * .05) * .1 * (1 - run) + (o.tilt || 0);
    if (tail) {
      const w = isCat ? 2.2 : (o.happy ? 20 : 9), amp = isCat ? .25 : (o.happy ? .7 : .42);
      tail.base.rotation.z = Math.sin(t * w) * amp;
      tail.segs.forEach((s, i) => { s.rotation.z = Math.sin(t * w - i * .6) * amp * .22; });
    }
    ears.forEach((e, i) => { e.rotation.x = e.userData.bx + Math.sin(st.ph * 2 + i) * .22 * run; });
    if (tongue) tongue.visible = run > .45 || !!o.happy;
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .01;
  };
  return { update, mouth, labelH: hc[1] + hr * 1.6 };
}

/* ---------- 토끼 ---------- */
function buildRabbit(cfg, ctx, root) {
  const { E, P } = ctx, W = cfg.w || 1, H = cfg.h || 1, F = 1 + (cfg.f || 0) * .35, ES = cfg.z || 1, x = cfg.x || [];
  const body = new THREE.Group(); root.add(body);
  E(body, PART.BODY, [0, .2, -.06], [.17 * W * F, .17 * F, .2 * F]);
  E(body, PART.BODY, [0, .19, .08], [.13 * W * F, .14 * F, .14 * F]);
  E(body, PART.CHEST, [0, .15, .16], [.09 * W * F, .1 * F, .07 * F]);
  if (x.includes('mane')) E(body, PART.NECK, [0, .28, .14], [.14 * F, .13 * F, .12 * F]);
  const head = new THREE.Group(); head.position.set(0, .34, .2); body.add(head);
  const hr = .1 * H;
  E(head, PART.HEAD, [0, 0, 0], [hr * F, hr * .95 * F, hr * 1.1 * F]);
  for (const s of [-1, 1]) E(head, PART.HEAD, [s * hr * .5, -hr * .3, hr * .4], hr * .62);
  E(head, PART.MUZZLE, [0, -hr * .32, hr * .85], [hr * .5, hr * .4, hr * .38]);
  const nose = P(head, std(cfg.n || '#e8a0a8', .4), SPH, [0, -hr * .12, hr * 1.15], [hr * .14, hr * .1, hr * .08]);
  eyes(ctx, head, hr * F * .98, [[-.62, .22, .72], [.62, .22, .72]], hr * .27 * (cfg.y || 1), cfg, false);
  const ears = [], inner = innerEar(cfg.c1);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); head.add(g);
    const lop = cfg.E === 'lop' || (cfg.E === 'half' && s > 0);
    if (lop) { g.position.set(s * hr * .62, hr * .55, -hr * .05); g.rotation.set(.15, 0, -s * 2.75); }
    else { g.position.set(s * hr * .32, hr * .8, -hr * .15); g.rotation.set(-.15, 0, -s * .12); }
    E(g, PART.EAR, [0, hr * 1.1 * ES, 0], [hr * .3, hr * 1.15 * ES, hr * .14]);
    P(g, inner, SPH, [0, hr * 1.1 * ES, hr * .07], [hr * .18, hr * .95 * ES, hr * .06]);
    g.userData.bz = g.rotation.z; ears.push(g);
  }
  const front = [], back = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(s * .05, .1, .14); body.add(f);
    E(f, PART.LEGL, [0, -.04, 0], [.026, .06, .03]); E(f, PART.PAW, [0, -.09, .02], [.026, .016, .036]); front.push(f);
    const b = new THREE.Group(); b.position.set(s * .1, .12, -.1); body.add(b);
    E(b, PART.LEGU, [0, 0, 0], [.06 * F, .095 * F, .11 * F]); E(b, PART.PAW, [0, -.1, .05], [.035, .022, .1]); back.push(b);
  }
  E(body, PART.TIP, [0, .23, -.26], .05 * F);
  ctx.U.uSm.value = 1; ctx.U.uBodyY.value = .2; ctx.U.uHead.value.set(0, .34, .2, hr);
  const A = { torso: { parent: body, parts: [[[0, .2, -.06], [.17 * W * F, .17 * F, .2 * F]], [[0, .19, .08], [.13 * W * F, .14 * F, .14 * F]]] }, neck: { parent: body, p: [0, .27, .15], r: .085 * W, rx: -.7 }, top: { parent: head, y: hr * .9 * F, r: hr * F } };
  const halo = accessories(ctx, cfg, A);
  const mouth = new THREE.Object3D(); mouth.position.set(0, -hr * .6, hr * 1.1); head.add(mouth);
  const st = { ph: 0 };
  const update = (dt, spd, t, o, size) => {
    const run = clamp(spd / (1.8 * size + .6), 0, 1);
    st.ph += dt * (4 + spd / size * 2.2);
    const hop = Math.max(0, Math.sin(st.ph)) * run;
    body.position.y = hop * .12 + (o.jump || 0) / size - .04 * (o.down || 0);
    head.rotation.x = (o.look || 0) * .6 + .3 * (o.sleep || 0);
    body.rotation.x = -Math.cos(st.ph) * .15 * run;
    back.forEach(b => b.rotation.x = -Math.cos(st.ph) * .5 * run);
    front.forEach(f => f.rotation.x = Math.sin(st.ph) * .5 * run);
    nose.scale.y = hr * .1 * (1 + Math.max(0, Math.sin(t * 14)) * .25);
    ears.forEach((e, i) => e.rotation.z = e.userData.bz + Math.sin(t * 1.5 + i) * .05 + Math.sin(st.ph) * .1 * run);
    head.rotation.z = Math.sin(t * .7) * .08 * (1 - run);
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .008;
  };
  return { update, mouth, labelH: .34 + hr + hr * 2.2 * ES };
}

/* ---------- 햄스터·기니피그·친칠라·고슴도치 ---------- */
function buildRodent(cfg, ctx, root) {
  const { E, P } = ctx, B = cfg.b || 1, W = cfg.w || 1, H = cfg.h || 1, F = 1 + (cfg.f || 0) * .35, ES = cfg.z || 1, sp = cfg.sp, x = cfg.x || [];
  const body = new THREE.Group(); root.add(body);
  const bodyY = .12;
  E(body, PART.BODY, [0, bodyY, 0], [.12 * W * F, .105 * F, .14 * B * F]);
  E(body, PART.BODY, [0, bodyY - .005, -.06 * B], [.115 * W * F, .1 * F, .1 * B * F]);
  E(body, PART.CHEST, [0, bodyY - .02, .08 * B], [.09 * W, .08, .07]);
  const head = new THREE.Group(); head.position.set(0, bodyY + .03, .13 * B); body.add(head);
  const hr = .085 * H, hp = sp === 'hedgehog' ? PART.CHEST : PART.HEAD;
  E(head, hp, [0, 0, 0], [hr * F, hr * .94 * F, hr * F]);
  if (sp === 'hamster') for (const s of [-1, 1]) E(head, hp, [s * hr * .58, -hr * .3, hr * .32], hr * .58 * F);
  E(head, sp === 'hedgehog' ? PART.CHEST : PART.MUZZLE, [0, -hr * .2, hr * .85], [hr * .45, hr * .38, hr * .42]);
  const nose = P(head, std(cfg.n || '#e8a0a8', .4), SPH, [0, -hr * .05, hr * 1.25], hr * .13);
  eyes(ctx, head, hr * F * .97, [[-.55, .25, .78], [.55, .25, .78]], hr * .22 * (cfg.y || 1), cfg, false);
  const inner = innerEar(cfg.c1), ears = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); head.add(g);
    if (cfg.E === 'petal') { g.position.set(s * hr * .7, hr * .45, -hr * .2); g.rotation.set(0, 0, s * .9); E(g, PART.EAR, [0, hr * .25 * ES, 0], [hr * .32 * ES, hr * .3 * ES, hr * .08]); }
    else { const k = cfg.E === 'biground' ? 1.7 * ES : ES; g.position.set(s * hr * .55, hr * .7, -hr * .1); g.rotation.z = -s * .35;
      E(g, PART.EAR, [0, hr * .3 * k, 0], [hr * .32 * k, hr * .34 * k, hr * .08]);
      P(g, inner, SPH, [0, hr * .3 * k, hr * .04], [hr * .22 * k, hr * .24 * k, hr * .05]); }
    ears.push(g);
  }
  const feet = [], footM = std('#f0c4c0', .6);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const f = P(body, footM, SPH, [sx * .065 * W, .016, sz * .07 * B], [.022, .013, .03]); f.userData.z0 = f.position.z; feet.push(f); }
  let tail = null;
  if (cfg.T && cfg.T !== 'none') tail = tailChain(ctx, body, cfg.T, F, [0, bodyY + .02, -.15 * B * F]);
  if (x.includes('spines')) {
    const N = 190, g = new THREE.ConeGeometry(.012, .07, 5); g.translate(0, .035, 0); ctx.geos.push(g);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), c1 = new THREE.Color(cfg.c1), c2 = new THREE.Color(cfg.c2 || '#ffffff');
    let i = 0;
    while (i < N) {
      const d = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.2 - .2, Math.random() * 2 - 1.15); if (d.lengthSq() > 1 || d.lengthSq() < .1) continue; d.normalize();
      if (d.y < -.15 || d.z > .55) continue;
      const pos = new THREE.Vector3(d.x * .12 * W * .98, bodyY + d.y * .105 * .98, d.z * .14 * B * .98 - .02);
      const dir = d.clone().add(new THREE.Vector3(0, .15, -.6)).normalize();
      q.setFromUnitVectors(up, dir); m4.compose(pos, q, new THREE.Vector3(1, .8 + Math.random() * .5, 1));
      im.setMatrixAt(i, m4); im.setColorAt(i, c.copy(c1).lerp(c2, Math.random() < .35 ? .7 : 0)); i++;
    }
    body.add(im);
  }
  ctx.U.uSm.value = 1; ctx.U.uBodyY.value = bodyY; ctx.U.uHead.value.set(0, bodyY + .03, .13 * B, hr);
  const A = { torso: { parent: body, parts: [[[0, bodyY, 0], [.12 * W * F, .105 * F, .14 * B * F]]] }, neck: { parent: body, p: [0, bodyY + .02, .1 * B], r: .075 * W, rx: -.6 }, top: { parent: head, y: hr * .9, r: hr } };
  const halo = accessories(ctx, cfg, A);
  const mouth = new THREE.Object3D(); mouth.position.set(0, -hr * .45, hr * 1.2); head.add(mouth);
  const st = { ph: 0 };
  const update = (dt, spd, t, o, size) => {
    const run = clamp(spd / (1.2 * size + .4), 0, 1); st.ph += dt * (6 + spd / size * 4);
    feet.forEach((f, i) => f.position.z = f.userData.z0 + Math.sin(st.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * .025 * run);
    body.position.y = Math.abs(Math.sin(st.ph)) * .012 * run + (o.jump || 0) / size - .02 * (o.down || 0);
    head.rotation.x = (o.look || 0) * .5 + .25 * (o.sleep || 0);
    body.rotation.z = Math.sin(st.ph) * .04 * run;
    nose.scale.setScalar(hr * .13 * (1 + Math.max(0, Math.sin(t * 16)) * .2));
    head.rotation.y = Math.sin(t * .9) * .25 * (1 - run);
    ears.forEach((e, i) => e.rotation.x = Math.sin(t * 2 + i) * .05);
    if (tail) tail.base.rotation.z = Math.sin(t * 3) * .2;
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .006;
  };
  return { update, mouth, labelH: bodyY + .03 + hr * 2.4 };
}

/* ---------- 새 ---------- */
function buildBird(cfg, ctx, root) {
  const { E, Cn, P } = ctx, W = cfg.w || 1, H = cfg.h || 1, x = cfg.x || [];
  const body = new THREE.Group(); root.add(body);
  E(body, PART.BODY, [0, .2, 0], [.1 * W, .13, .11 * W], [-.45, 0, 0]);
  E(body, PART.CHEST, [0, .22, .06], [.085 * W, .1, .07]);
  const head = new THREE.Group(); head.position.set(0, .35, .07); body.add(head);
  const hr = .08 * H;
  E(head, PART.HEAD, [0, 0, 0], [hr, hr * .98, hr * 1.02]);
  const beakM = std(cfg.n || '#e8a040', .35);
  if (x.includes('hook')) { P(head, beakM, CONE, [0, -hr * .2, hr * 1.02], [hr * .38, hr * .7, hr * .38], [Math.PI / 2 + .55, 0, 0]); }
  else P(head, beakM, CONE, [0, -hr * .08, hr * 1.1], [hr * .26, hr * .6, hr * .26], [Math.PI / 2, 0, 0]);
  eyes(ctx, head, hr * .97, [[-.65, .25, .6], [.65, .25, .6]], hr * .2 * (cfg.y || 1), cfg, false);
  if (cfg.c4) for (const s of [-1, 1]) P(head, std(cfg.c4, .6), SPH, [s * hr * .72, -hr * .22, hr * .5], [hr * .12, hr * .28, hr * .3]);
  if (x.includes('crest')) for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.position.set(0, hr * .85, hr * (.15 - i * .12)); g.rotation.x = -.35 - i * .22; head.add(g); E(g, PART.HEAD, [0, hr * .5, 0], [hr * .1, hr * .55, hr * .07]); }
  const wings = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * .085 * W, .26, .01); body.add(g);
    E(g, PART.EAR, [s * .012, -.07, -.06], [.028, .075, .12], [.5, 0, 0]); wings.push(g);
  }
  const tg = new THREE.Group(); tg.position.set(0, .12, -.1); tg.rotation.x = -.6; body.add(tg);
  E(tg, PART.TAIL, [0, 0, -.1], [.045, .012, .14]);
  const legM = std('#c8a8a0', .6);
  for (const s of [-1, 1]) { P(body, legM, SPH, [s * .035, .05, .02], [.009, .05, .009]); P(body, legM, SPH, [s * .035, .006, .04], [.012, .006, .03]); }
  ctx.U.uSm.value = 2; ctx.U.uBodyY.value = .2; ctx.U.uHead.value.set(0, .35, .07, hr); ctx.U.uSp.value = 1;
  const A = { neck: null, top: { parent: head, y: hr * .9, r: hr } };
  const halo = accessories(ctx, cfg, A);
  const mouth = new THREE.Object3D(); mouth.position.set(0, -hr * .2, hr * 1.3); head.add(mouth);
  const st = { ph: 0 };
  const update = (dt, spd, t, o, size) => {
    const fly = o.fly || 0, run = clamp(spd / 1.5, 0, 1);
    st.ph += dt * (6 + spd * 3);
    wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * lerp(0, .25 + Math.sin(t * 30) * .95, fly); w.rotation.x = lerp(0, -.2, fly); });
    body.rotation.x = -fly * .45;
    body.position.y = Math.max(0, Math.sin(st.ph * 1.4)) * .05 * run * (1 - fly) + (o.jump || 0) / size;
    head.rotation.y = Math.sin(t * 1.3) * .5 * (1 - run);
    head.position.z = .07 + Math.sin(t * 6) * .006 * (1 - fly);
    tg.rotation.x = -.6 + Math.sin(t * 3) * .1;
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .006;
  };
  return { update, mouth, labelH: .55, bird: true };
}

/* ---------- 거북이 ---------- */
function buildTurtle(cfg, ctx, root) {
  const { E, Cy, P } = ctx, W = cfg.w || 1, H = cfg.h || 1;
  const body = new THREE.Group(); root.add(body);
  P(body, petMat(ctx.U, PART.SHELL), HEMI, [0, .1, 0], [.22 * W, .15, .27]);
  E(body, PART.SHELL, [0, .1, 0], [.226 * W, .028, .276]);
  E(body, PART.CHEST, [0, .085, 0], [.2 * W, .035, .25]);
  const head = new THREE.Group(); head.position.set(0, .11, .27); body.add(head);
  Cy(head, PART.NECK, .042, .048, .1, [0, 0, -.02], [Math.PI / 2, 0, 0]);
  const hr = .055 * H;
  E(head, PART.HEAD, [0, .015, .05], [hr * .95, hr * .82, hr * 1.2]);
  eyes(ctx, head, hr * .95, [[-.7, .35, .55], [.7, .35, .55]].map(([a, b, c]) => [a, b + .2, c + 1]), hr * .17 * (cfg.y || 1), cfg, false);
  if (cfg.c4) for (const s of [-1, 1]) P(head, std(cfg.c4, .6), SPH, [s * hr * .8, .02, .02], [hr * .1, hr * .2, hr * .35]);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const g = new THREE.Group(); g.position.set(sx * .16 * W, .08, sz * .16); body.add(g); E(g, PART.LEGL, [sx * .02, -.04, 0], [.045, .05, .055]); legs.push(g); }
  E(body, PART.TAIL, [0, .08, -.28], [.02, .02, .05]);
  ctx.U.uSm.value = 2; ctx.U.uBodyY.value = .1; ctx.U.uHead.value.set(0, .11, .32, hr); ctx.U.uSp.value = 2;
  const halo = accessories(ctx, cfg, { neck: null, top: { parent: body, y: .26, r: .1 } });
  const mouth = new THREE.Object3D(); mouth.position.set(0, -.01, .12); head.add(mouth);
  const st = { ph: 0 };
  const update = (dt, spd, t, o, size) => {
    const run = clamp(spd / .5, 0, 1); st.ph += dt * (2 + spd * 5);
    legs.forEach((l, i) => l.rotation.x = Math.sin(st.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .5 * run);
    head.position.z = .27 + Math.sin(t * .8) * .015; head.rotation.y = Math.sin(t * .5) * .3 * (1 - run);
    body.position.y = (o.jump || 0) / size * .3;
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .01;
  };
  return { update, mouth, labelH: .45 };
}

/* ---------- 도마뱀 ---------- */
function buildLizard(cfg, ctx, root) {
  const { E, Cn, Cy } = ctx, W = cfg.w || 1, B = cfg.b || 1, H = cfg.h || 1, x = cfg.x || [];
  const body = new THREE.Group(); root.add(body);
  E(body, PART.BODY, [0, .08, 0], [.085 * W, .055, .2 * B]);
  E(body, PART.CHEST, [0, .062, .02], [.075 * W, .04, .18 * B]);
  E(body, PART.NECK, [0, .085, .17 * B], [.062, .048, .07]);
  if (x.includes('spikes')) for (let i = 0; i < 7; i++) for (const s of [-1, 1]) Cn(body, PART.BODY, [s * .085 * W, .085, -.12 + i * .045], [.01, .03, .01], [0, 0, -s * 1.2]);
  const head = new THREE.Group(); head.position.set(0, .09, .25 * B); body.add(head);
  const hr = .065 * H;
  E(head, PART.HEAD, [0, 0, .02], [hr * 1.05, hr * .7, hr * 1.25]);
  E(head, PART.MUZZLE, [0, -.008, hr * 1.15], [hr * .75, hr * .45, hr * .6]);
  eyes(ctx, head, hr * .9, [[-.8, .35, .35], [.8, .35, .35]], hr * .3 * (cfg.y || 1), cfg, true);
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const g = new THREE.Group(); g.position.set(sx * .07 * W, .07, sz * .12 * B); g.rotation.z = -sx * 1.1; body.add(g);
    Cy(g, PART.LEGU, .02, .016, .07, [0, -.035, 0]);
    const k = new THREE.Group(); k.position.y = -.07; k.rotation.z = sx * 1.25; g.add(k);
    Cy(k, PART.LEGL, .015, .012, .05, [0, -.025, 0]); E(k, PART.PAW, [0, -.05, .01], [.02, .006, .025]);
    legs.push(g);
  }
  const tail = tailChain(ctx, body, 'straight', 1, [0, .075, -.19 * B]);
  if (tail) { tail.base.rotation.x = -Math.PI / 2 - .05; tail.segs.forEach((s, i) => { s.scale.setScalar(1.9 - i * .15); s.rotation.x = .02; }); }
  ctx.U.uSm.value = 2; ctx.U.uBodyY.value = .08; ctx.U.uHead.value.set(0, .09, .25 * B, hr);
  const halo = accessories(ctx, cfg, { neck: null, top: { parent: head, y: hr * .7, r: hr } });
  const mouth = new THREE.Object3D(); mouth.position.set(0, -.02, hr * 1.6); head.add(mouth);
  const st = { ph: 0 };
  const update = (dt, spd, t, o, size) => {
    const run = clamp(spd / 1, 0, 1); st.ph += dt * (3 + spd * 6);
    body.rotation.y = Math.sin(st.ph) * .15 * run;
    legs.forEach((l, i) => l.rotation.y = Math.sin(st.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .6 * run);
    if (tail) tail.segs.forEach((s, i) => s.rotation.z = Math.sin(st.ph - i * .5) * .18 * (run + .2));
    head.rotation.y = Math.sin(t * .6) * .25 * (1 - run);
    body.position.y = (o.jump || 0) / size * .4;
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .006;
  };
  return { update, mouth, labelH: .3 };
}

/* ---------- 물고기 (비눗방울 안에서 떠다님) ---------- */
function buildFish(cfg, ctx, root) {
  const { E, P } = ctx, W = cfg.w || 1, H = cfg.h || 1, x = cfg.x || [], long = x.includes('longfin');
  const body = new THREE.Group(); root.add(body);
  E(body, PART.BODY, [0, 0, 0], [.065 * W, .095, .14]);
  E(body, PART.HEAD, [0, .005, .09], [.062 * W * H, .082 * H, .075]);
  if (x.includes('wen')) E(body, PART.HEAD, [0, .07, .1], [.055, .035, .055]);
  eyes(ctx, body, .062, [[-.85, .2, 1.4], [.85, .2, 1.4]].map(([a, b, c]) => [a, b + .05, c + .1]), .02 * (cfg.y || 1), cfg, false);
  const fm = finMat(cfg.c2 || '#fbe0c0');
  const tail = new THREE.Group(); tail.position.set(0, 0, -.13); body.add(tail);
  const tl = long ? 1.9 : 1;
  P(tail, fm, SPH, [0, .05 * tl, -.08 * tl], [.005, .085 * tl, .1 * tl], [.5, 0, 0]);
  P(tail, fm, SPH, [0, -.05 * tl, -.08 * tl], [.005, .085 * tl, .1 * tl], [-.5, 0, 0]);
  const dorsal = P(body, fm, SPH, [0, .1, -.02], [.004, .06 * tl, .08 * tl], [-.3, 0, 0]);
  const fins = [];
  for (const s of [-1, 1]) fins.push(P(body, fm, SPH, [s * .06, -.04, .05], [.004, .035, .05], [.3, 0, s * .6]));
  if (long) P(body, fm, SPH, [0, -.1, -.03], [.004, .07, .09], [.4, 0, 0]);
  const bubble = P(root, bubbleM, SPH, [0, 0, 0], .28);
  ctx.U.uSm.value = 2; ctx.U.uBodyY.value = 0; ctx.U.uHead.value.set(0, 0, .1, .06); ctx.U.uSp.value = 3;
  const halo = accessories(ctx, cfg, { neck: null, top: { parent: body, y: .09, r: .06 } });
  const mouth = new THREE.Object3D(); mouth.position.set(0, -.01, .17); body.add(mouth);
  const update = (dt, spd, t, o, size) => {
    const k = 8 + spd * 4;
    tail.rotation.y = Math.sin(t * k) * (.45 + spd * .1);
    body.rotation.y = Math.sin(t * k + 1) * .08;
    fins.forEach((f, i) => f.rotation.y = Math.sin(t * 6 + i) * .4);
    dorsal.rotation.z = Math.sin(t * 3) * .1;
    bubble.scale.setScalar(.28 + Math.sin(t * 2) * .005);
    if (halo) halo.position.y = halo.userData.y0 + Math.sin(t * 2) * .006;
  };
  return { update, mouth, labelH: .45, hover: .55 };
}

const BUILDERS = { quad: buildQuad, rabbit: buildRabbit, rodent: buildRodent, bird: buildBird, turtle: buildTurtle, lizard: buildLizard, fish: buildFish };

/* 반려동물 하나 만들기 → { root, update, mouth, size, labelH, dispose } */
export function makePet(cfg, kind) {
  const ctx = ctxFor(cfg), root = new THREE.Group();
  const res = (BUILDERS[kind] || buildQuad)(cfg, ctx, root);
  root.updateMatrixWorld(true);
  root.traverse(o => { if (o.material && o.material.userData && o.material.userData.uRest) o.material.userData.uRest.value.copy(o.matrixWorld); });
  /* (v3.18.9) 실제 사람 모형 옆에서 자연스러운 크기로 조금 줄임 */
  const size = clamp((cfg.s || .8) * (cfg.size || 1) * .84, .08, 2);
  root.scale.setScalar(size);
  return {
    root, size, mouth: res.mouth, labelH: res.labelH * size, hover: (res.hover || 0), bird: !!res.bird,
    update: (dt, spd, t, o) => res.update(dt, spd, t, o, size),
    dispose() { root.traverse(o => { if (o.material && o.material.userData && o.material.userData.uRest) o.material.dispose(); }); ctx.geos.forEach(g => g.dispose()); }
  };
}
