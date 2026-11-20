/* Everwalk 화면 — 들판·무지개 다리·산책·대화·저장·함께 걷기 */
import * as THREE from 'three';
import { makePet, std, FUR as FURCFG, FUR_ENV, setFuzz } from './pets.js';
import { makeAvatar } from './avatar.js';
import { makeEvents } from './events.js';
import { makeGarden } from './garden.js';
import { GAMES, playGame, playing } from './games.js';

const EW = window.EW, GUARD = window.DS_GUARD;
const SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
if (window.__EW_MOVED) await new Promise(() => { });   /* 옛 주소(datasmith.co.kr)에서는 안내만 보여 주고 들판을 열지 않음(move.js) */
const LS_KEY = 'everwalk-profile-v1';

/* ---------------- 작은 도구 ---------------- */
const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const turn = (a, b, k) => a + angDiff(a, b) * Math.min(1, k);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jong = s => { if (!s) return false; const c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; };
const isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const bad = t => { try { return !!(GUARD && t && ((GUARD.hasMore ? GUARD.hasMore(t) : GUARD.hasBad(t)) || GUARD.hasCode(t))); } catch (e) { return false; } };

/* ---------------- 그리기 준비 ---------------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf3efe8, 38, 185);
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 900);
let W = 1, H = 1;
function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < H ? 60 : 48; camera.updateProjectionMatrix(); applyViewOffset(); }
addEventListener('resize', resize);

/* ---------------- 들판·다리 ---------------- */
const PLAT_Y = .5, PLAT_Z = 104, BR_Z0 = 99, BR_Z1 = 56.5, MEADOW_R = 55;
function terrain(x, z) {
  const r = Math.hypot(x, z);
  let h = .55 * Math.sin(x * .06) * Math.cos(z * .05) + .3 * Math.sin(x * .13 + z * .09) + .2 * Math.cos(z * .11 - x * .04);
  if (r > 60) h -= Math.pow(r - 60, 1.3) * .6;
  return h;
}
const T_END = terrain(0, BR_Z1);
const bridgeY = z => { const u = (BR_Z0 - z) / (BR_Z0 - BR_Z1); return lerp(PLAT_Y, T_END, u) + 9 * Math.sin(Math.PI * clamp(u, 0, 1)); };
function groundY(x, z) { if (z > BR_Z1) { if (z >= BR_Z0) return PLAT_Y; if (Math.abs(x) < 2.6) return bridgeY(z); return -3; } return terrain(x, z); }

function radialTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = radialTex([[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]);
const shadowTex = radialTex([[0, 'rgba(30,50,30,.45)'], [.6, 'rgba(30,50,30,.18)'], [1, 'rgba(30,50,30,0)']]);

const hemi = new THREE.HemisphereLight(0xfff4e6, 0x7fa86a, 1.7); scene.add(hemi);
let groundGeo = null, grassIM = null, flowerIM = null;   /* 곳(맵)을 바꿀 때 다시 칠하려고 잡아 둠 */
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(30, 60, 20); scene.add(sun);
/* 털(새 그래픽)이 장면의 빛을 그대로 받도록 해·하늘빛을 넘겨줌. 느린 기기에서는 털 겹 수를 줄임 */
function furEnv() { const k = .34; FUR_ENV.fSun.value.copy(sun.position).normalize(); FUR_ENV.fSunC.value.copy(sun.color).multiplyScalar(sun.intensity * k); FUR_ENV.fSky.value.copy(hemi.color).multiplyScalar(hemi.intensity * k); FUR_ENV.fGnd.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * k); }
/* 느리면 스스로 가볍게: 걷는 중 3초 평균이 24장 아래면 털 겹 수와 풀을 줄이고 아이들을 다시 빚음(두 번까지) */
let ftT = 0, ftN = 0, ftStep = 0;
function furTune(dt) { if (REC || ftStep >= 2 || state !== 'walk' || document.hidden) return; ftT += dt; ftN++; if (ftT < 3) return; const fps = ftN / ftT; ftT = 0; ftN = 0; if (fps >= 24) return; ftStep++;
  setFuzz(false); FURCFG.hero = ftStep === 1 ? 12 : 8; FURCFG.crowd = ftStep === 1 ? 5 : 4; FURCFG.res = 56; if (fineIM) fineIM.count = Math.floor(fineIM.count * .5);
  const seen = new Set(); scene.traverse(o => { const p = o.userData && o.userData.petRef; if (p && !seen.has(p)) seen.add(p); }); seen.forEach(p => { try { const v = p.visible; p.build(p.cfg); if (p.setVisible) p.setVisible(v); } catch (e) { } }); }
furEnv(); if (/[?&]fur=0/.test(location.search)) FURCFG.on = false; if ((navigator.hardwareConcurrency || 4) >= 8 && !/Android|iPhone|iPad/i.test(navigator.userAgent)) { FURCFG.hero = 24; FURCFG.crowd = 9; FURCFG.res = 76; }
const fill = new THREE.DirectionalLight(0xcfe2ff, .6); fill.position.set(-30, 20, -20); scene.add(fill);

const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#78b6ef') }, mid: { value: new THREE.Color('#c4e2fb') }, bot: { value: new THREE.Color('#fff0dc') } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.12 ? mix(mid,top,smoothstep(.12,.75,h)) : mix(bot,mid,smoothstep(-.06,.12,h)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'
})); scene.add(sky);
const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1c9, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false }));
sunGlow.position.set(60, 90, -250); sunGlow.scale.setScalar(130); scene.add(sunGlow);
const RB = ['#ff8b8b', '#ffb47a', '#ffe48a', '#a4e6a0', '#8fd2ff', '#9eaaff', '#cfa6ff'];
RB.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(120 - i * 2.1, 1.1, 8, 96, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .32, fog: false, depthWrite: false, toneMapped: false })); m.position.set(-10, -18, -230); scene.add(m); });

{ // 땅
  const g = new THREE.PlaneGeometry(150, 150, 150, 150); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, cols = [], a = new THREE.Color('#86c665'), b = new THREE.Color('#b2dc86'), y = new THREE.Color('#d6e698'), e = new THREE.Color('#eef4dc'), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, terrain(x, z));
    const n = .5 + .5 * Math.sin(x * .17 + Math.cos(z * .13) * 2) * Math.cos(z * .09 - x * .05);
    t.copy(a).lerp(b, n); if (n > .85) t.lerp(y, (n - .85) * 4); const r = Math.hypot(x, z); if (r > 57) t.lerp(e, clamp((r - 57) / 6, 0, 1));
    cols.push(t.r, t.g, t.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }))); groundGeo = g;
}
const timeU = { value: 0 };
{ // 풀
  const N = 6000, geo = new THREE.ConeGeometry(.04, .26, 3); geo.translate(0, .13, 0);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = timeU; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 wp = instanceMatrix*vec4(0.,0.,0.,1.); float hh = position.y; transformed.x += sin(uTime*1.8 + wp.x*.35 + wp.z*.25)*.14*hh; transformed.z += cos(uTime*1.4 + wp.x*.2)*.07*hh;'); };
  const im = new THREE.InstancedMesh(geo, mat, N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), gr = ['#6fae55', '#86c060', '#9ccf6c', '#5f9e4b', '#a9d77a'];
  for (let i = 0; i < N; i++) { const r = Math.sqrt(Math.random()) * 57, a = Math.random() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * TAU); const s = rand(.7, 1.4); m4.compose(new THREE.Vector3(x, terrain(x, z) - .02, z), q, new THREE.Vector3(s, s * rand(.7, 1.2), s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(pick(gr))); }
  scene.add(im); grassIM = im;
}
/* 가는 풀(새 그래픽, 2026-11-17): 보는 곳 둘레 17m 를 따라다니는 풀밭. 풀잎 자리는 한 장의 바둑판을 되풀이해 쓰므로 어디를 걸어도 이어져 보입니다. 땅 높이는 terrain() 과 같은 식. */
let fineIM = null; const fineU = { uC: { value: new THREE.Vector3() }, uT: timeU };
{ const big = (navigator.hardwareConcurrency || 4) >= 8 && !/Android|iPhone|iPad/i.test(navigator.userAgent), N = big ? 150000 : 64000, S = 28;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.4, .35, 0, .4, .35, 0, -.25, .68, 0, .25, .68, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]); geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(7).fill([0, 1, 0]).flat(), 3));
  const off = new Float32Array(N * 4); for (let i = 0; i < N; i++) { off[i * 4] = Math.random() * S; off[i * 4 + 1] = Math.random() * S; off[i * 4 + 2] = Math.random(); off[i * 4 + 3] = rand(.06, .15) * (Math.random() < .04 ? 1.8 : 1); }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, fineU);
    sh.vertexShader = 'attribute vec4 aOff; uniform vec3 uC; uniform float uT; varying float vGH;\nfloat terr(vec2 p){ return .55*sin(p.x*.06)*cos(p.y*.05) + .3*sin(p.x*.13+p.y*.09) + .2*cos(p.y*.11-p.x*.04); }\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec2 gp = mod(aOff.xy - uC.xz + ${(S / 2).toFixed(1)}, ${S.toFixed(1)}) - ${(S / 2).toFixed(1)} + uC.xz; float gd = length(gp - uC.xz), gr = length(gp);
      float gk = smoothstep(${(S / 2).toFixed(1)}, ${(S / 2 - 4).toFixed(1)}, gd) * smoothstep(58., 55., gr); float ga = aOff.z * 6.2832, gt = position.y; vGH = gt;
      vec3 bl = vec3(position.x * ${big ? '.014' : '.02'}, gt * aOff.w * gk, 0.); bl.x += gt * gt * (.05 * sin(aOff.z * 40.) + .025 * sin(uT * 1.7 + gp.x * .4 + gp.y * .3)); bl.z += gt * gt * .04 * cos(aOff.z * 23.);
      vec3 transformed = vec3(bl.x * cos(ga) - bl.z * sin(ga) + gp.x, bl.y + terr(gp) - .01, bl.x * sin(ga) + bl.z * cos(ga) + gp.y);`);
    sh.fragmentShader = 'varying float vGH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.7, 1.1, vGH);'); };
  fineIM = new THREE.InstancedMesh(geo, mat, N); fineIM.frustumCulled = false; const c = new THREE.Color(); for (let i = 0; i < N; i++) fineIM.setColorAt(i, c.set('#86c060')); scene.add(fineIM); grassIM.visible = false; }
{ // 꽃
  const N = 1300, im = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 6, 4), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 }), N), m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), fc = ['#ffffff', '#fff3a8', '#ffc4d6', '#d9c8ff', '#bfe3ff', '#ffd2a8', '#ffffff'];
  let i = 0;
  while (i < N) { const cx = rand(-52, 52), cz = rand(-52, 52); if (Math.hypot(cx, cz) > 55) continue; const col = pick(fc), k = Math.floor(rand(6, 16)); for (let j = 0; j < k && i < N; j++, i++) { const x = cx + rand(-1.6, 1.6), z = cz + rand(-1.6, 1.6); m4.compose(new THREE.Vector3(x, terrain(x, z) + rand(.1, .2), z), q, new THREE.Vector3(1, .7, 1).multiplyScalar(rand(.8, 1.3))); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(col)); } }
  scene.add(im); flowerIM = im;
}
{ // 나무
  const trunk = std('#8a6a50', .9), leafs = ['#8fca73', '#a3d686', '#7dbb67', '#b8e09a'], blossom = ['#ffd3df', '#ffc2d3', '#ffe2ea'], SPH = (() => { const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + .15 * Math.sin(x * 5 + 1) * Math.sin(y * 6 + 2) * Math.sin(z * 5.5) + .09 * Math.sin(x * 12 + y * 9) * Math.sin(z * 11 + y * 7) + .05 * Math.sin(x * 23) * Math.sin(y * 21) * Math.sin(z * 19); p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); return g; })(), leafMat = {}, leafM = c => leafMat[c] || (leafMat[c] = (() => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .95 }); m.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vLW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vLW = (modelMatrix * vec4(transformed, 1.)).xyz;'); sh.fragmentShader = 'varying vec3 vLW;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 q = floor(vLW * 7.); float h = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453), h2 = fract(sin(dot(floor(vLW * 19.), vec3(39.3, 11.1, 83.2))) * 24634.63); diffuseColor.rgb *= (.8 + .3 * h) * (.9 + .16 * h2) * mix(.72, 1.08, smoothstep(1.8, 4.2, vLW.y)); }'); }; return m; })()), CYL = new THREE.CylinderGeometry(.14, .2, 2.2, 10);
  let n = 0, tries = 0;
  while (n < 26 && tries < 500) {
    tries++; const a = Math.random() * TAU, r = rand(36, 54), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 28 && Math.abs(x) < 16) continue;
    const g = new THREE.Group(); g.position.set(x, terrain(x, z) - .1, z); g.scale.setScalar(rand(.9, 1.5));
    const pal = Math.random() < .32 ? blossom : leafs; const t = new THREE.Mesh(CYL, trunk); t.position.y = 1.1; g.add(t);
    for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(SPH, leafM(pick(pal))); m.position.set(rand(-.7, .7), rand(2.3, 3.3), rand(-.7, .7)); m.rotation.set(rand(0, 6), rand(0, 6), 0); m.scale.setScalar(rand(.85, 1.35)); g.add(m); }
    scene.add(g); n++;
  }
}
const puffMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xeef2fb, emissiveIntensity: .5 }), puffGeo = new THREE.SphereGeometry(1, 14, 10);
function puffs(list) { const im = new THREE.InstancedMesh(puffGeo, puffMat, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); list.forEach((p, i) => { m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(p[3], p[3] * p[4], p[3])); im.setMatrixAt(i, m4); }); scene.add(im); return im; }
{
  const L = [];
  for (let i = 0; i < 300; i++) { const a = Math.random() * TAU, r = rand(62, 140); L.push([Math.cos(a) * r, rand(-7, -2.5), Math.sin(a) * r, rand(4, 11), .5]); }
  for (let z = 58; z < 102; z += 2.2) for (const sx of [-1, 1]) L.push([sx * rand(3, 12), rand(-5, -2), z + rand(-1, 1), rand(3, 6), .55]);
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; L.push([Math.cos(a) * 6.2, PLAT_Y - .9, PLAT_Z + Math.sin(a) * 6.2, rand(1.4, 2.4), .7]); }
  L.push([0, PLAT_Y - 1.15, PLAT_Z, 6.6, .18]); puffs(L);
}
const skyClouds = [];
{ const L = []; for (let c = 0; c < 16; c++) { const cx = rand(-180, 180), cy = rand(30, 55), cz = rand(-200, 60), parts = []; for (let k = 0; k < 6; k++) { const p = [rand(-7, 7), rand(-1.5, 2), rand(-3, 3), rand(3, 6.5), .62]; parts.push(p); L.push([cx + p[0], cy + p[1], cz + p[2], p[3], p[4]]); } skyClouds.push({ cx, cy, cz, parts, v: rand(.6, 1.4) }); } skyClouds.im = puffs(L); }
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3();
function tickSkyClouds(dt) { let i = 0; for (const c of skyClouds) { c.cx += c.v * dt; if (c.cx > 200) c.cx = -200; for (const p of c.parts) { _m4.compose(_v3.set(c.cx + p[0], c.cy + p[1], c.cz + p[2]), _q, _s3.set(p[3], p[3] * p[4], p[3])); skyClouds.im.setMatrixAt(i++, _m4); } } skyClouds.im.instanceMatrix.needsUpdate = true; }
let bridgeSpark;
{ // 무지개 다리
  const Wb = .56, N = 110;
  RB.forEach((col, b) => {
    const x0 = (b - 3.5) * Wb, x1 = x0 + Wb, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const z = lerp(BR_Z0 + 1, BR_Z1 - 1.2, i / N), y = bridgeY(z) + .04; pos.push(x0, y, z, x1, y, z); if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: .93, toneMapped: false })));
    const g2 = g.clone(); g2.translate(0, -.22, 0); scene.add(new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: .35, depthWrite: false, toneMapped: false })));
  });
  const sp = []; for (let z = BR_Z1; z < BR_Z0; z += .7) for (const sx of [-1, 1]) sp.push(sx * 2.05, bridgeY(z) + rand(.1, .6), z);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  bridgeSpark = new THREE.Points(sg, new THREE.PointsMaterial({ map: glowTex, size: .45, color: 0xfff6d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); scene.add(bridgeSpark);
}
const motes = (() => { const N = 380, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const r = Math.sqrt(Math.random()) * 60, a = Math.random() * TAU; p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = rand(0, 14); p[i * 3 + 2] = Math.sin(a) * r + 10; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, size: .32, color: 0xfff3c4, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); scene.add(pts); return pts; })();
const butterflies = [];
{ const wing = new THREE.PlaneGeometry(.16, .12); wing.translate(.08, 0, 0); const cols = ['#ffffff', '#ffe58a', '#ffc2d6', '#cdbbff', '#a8dcff'];
  for (let i = 0; i < 16; i++) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: pick(cols), side: THREE.DoubleSide }); const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m); r.scale.x = -1; g.add(l, r); scene.add(g); butterflies.push({ g, l, r, cx: rand(-40, 40), cz: rand(-40, 45), ph: rand(0, 10), sp: rand(.25, .5), rad: rand(2, 6) }); } }
function tickButterflies(t) { for (const b of butterflies) { const a = t * b.sp + b.ph, x = b.cx + Math.cos(a) * b.rad, z = b.cz + Math.sin(a * 1.3) * b.rad; b.g.position.set(x, terrain(x, z) + .9 + Math.sin(t * 2 + b.ph) * .35, z); b.g.rotation.y = -a; const f = Math.sin(t * 18 + b.ph) * 1.1; b.l.rotation.y = f; b.r.rotation.y = -f; } }
const shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
function makeShadow(s) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.scale.setScalar(s); m.renderOrder = 1; scene.add(m); return m; }

/* ---------------- 반려동물 ---------------- */
class Pet {
  constructor(cfg, hero) { this.hero = !!hero; this.pos = new THREE.Vector3(); this.head = 0; this.spd = 0; this.t = Math.random() * 10; this.sitA = 0; this.sitting = false; this.jumpV = 0; this.jumpY = 0; this.happy = 0; this.mode = 'idle'; this.timer = 0; this.fly = 0; this.paw = this.down = this.sleep = false; this.pawA = this.downA = this.sleepA = 0; this.look = 0; this.tilt = 0; this.build(cfg); }
  build(cfg) {
    if (this.m) { scene.remove(this.m.root); this.m.dispose(); }
    this.cfg = cfg; const S = EW.SPECIES[cfg.sp] || EW.SPECIES.dog;
    this.m = makePet(cfg, S.b, { hero: this.hero }); scene.add(this.m.root); this.m.root.userData.petRef = this;
    if (!this.shadow) this.shadow = makeShadow(1);
    this.shadow.scale.setScalar(this.m.size * (S.b === 'fish' ? .5 : 1.1) * ((cfg.b || 1) * .5 + .5));
    this.maxS = (2.6 + this.m.size * 3.6) * S.speed; this.visible = true;
  }
  setVisible(v) { this.visible = v; this.m.root.visible = v; this.shadow.visible = v; }
  steer(tx, tz, maxS, dt, stop = .3) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    const want = d > stop ? Math.min(maxS, (d - stop) * 2.4 + .4) : 0;
    if (want > .05) this.head = turn(this.head, Math.atan2(dx, dz), dt * (4 + maxS));
    this.spd += (want - this.spd) * Math.min(1, dt * 4);
    this.pos.x += Math.sin(this.head) * this.spd * dt; this.pos.z += Math.cos(this.head) * this.spd * dt;
    return d;
  }
  face(x, z, dt) { this.head = turn(this.head, Math.atan2(x - this.pos.x, z - this.pos.z), dt * 5); }
  hop(v = 3) { if (this.jumpY <= .001) this.jumpV = v; }
  tick(dt) {
    this.t += dt;
    if (this.jumpV !== 0 || this.jumpY > 0) { this.jumpY += this.jumpV * dt; this.jumpV -= 13 * dt; if (this.jumpY <= 0) { this.jumpY = 0; this.jumpV = 0; } }
    if (this.spd > .6) this.sitting = false;
    this.sitA += ((this.sitting ? 1 : 0) - this.sitA) * Math.min(1, dt * 5);
    if (this.happy > 0) this.happy -= dt;
    const gy = groundY(this.pos.x, this.pos.z); this.pos.y = gy;
    let hover = this.m.hover ? this.m.hover + Math.sin(this.t * 1.6) * .06 : 0;
    if (this.m.bird) { this.fly += ((this.spd > 1.3 ? 1 : 0) - this.fly) * Math.min(1, dt * 3); hover = this.fly * (.9 + Math.sin(this.t * 2) * .1); }
    if (this.forcePos) this.m.root.position.copy(this.forcePos); else this.m.root.position.set(this.pos.x, gy + hover, this.pos.z); this.m.root.rotation.y = this.head;
    const k6 = Math.min(1, dt * 6); this.pawA += ((this.paw ? 1 : 0) - this.pawA) * k6; this.downA += ((this.down ? 1 : 0) - this.downA) * Math.min(1, dt * 4); this.sleepA += ((this.sleep ? 1 : 0) - this.sleepA) * Math.min(1, dt * 2);
    this.m.update(dt, this.spd, this.t, { sit: this.sitA, jump: this.jumpY, happy: this.happy > 0, fly: this.fly, paw: this.pawA, down: this.downA, sleep: this.sleepA, look: this.look, tilt: this.tilt });
    this.shadow.position.set(this.pos.x, gy + .03, this.pos.z);
  }
  remove() { scene.remove(this.m.root); this.m.dispose(); scene.remove(this.shadow); }
}

/* 보호자 캐릭터 (모양은 avatar.js) */
const SPH = new THREE.SphereGeometry(1, 20, 14);
function add(parent, geo, mat, p, s, r) { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (s !== undefined) (typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(...s)); if (r) m.rotation.set(...r); parent.add(m); return m; }
/* 보호자 캐릭터: 둥근 머리·작은 몸(2등신 반) + 머리 모양·색·피부·옷·모자·안경 */
const HAIR_STYLES = [['short', '짧은 머리'], ['bob', '단발'], ['long', '긴 머리'], ['pony', '묶은 머리'], ['twin', '양갈래'], ['bun', '올림 머리'], ['curly', '곱슬'], ['buzz', '아주 짧게']];
const HAIR_COLS = ['#2e2622', '#4a3426', '#7a5236', '#b5834f', '#d9b27a', '#8a8a8a', '#e8e2d8', '#a8423a', '#f2b6c6', '#9fc3e8'];
const SKINS = ['#fbe8d8', '#f8dcc6', '#f3d3bb', '#e8bf9f', '#d6a47e', '#b47f5a', '#8a5a3c', '#6e4630'];
const PANTS = ['#47526e', '#2e3442', '#6a5a4a', '#c8b89a', '#e8e2d8', '#7a8a6a', '#a85a5a'];
const HAT_TYPES = [['beanie', '털모자'], ['cap', '야구 모자'], ['straw', '밀짚모자'], ['beret', '베레모'], ['band', '머리띠'], ['ribbon', '리본'], ['none', '없음']];
/* 보호자 꾸미기 더하기(2026-11-17 대표 지시): 윗옷 모양 · 목도리 · 가방 · 신발 색 · 키 · 선글라스 · 수염 */
const TOPS = [['coat', '외투'], ['hoodie', '후드'], ['stripe', '줄무늬'], ['vest', '조끼']], SCARFS = [['none', '없음'], ['scarf', '목도리']], BAGS = [['none', '없음'], ['backpack', '배낭'], ['cross', '작은 가방']], BUILDS = [['s', '작게'], ['m', '보통'], ['l', '크게']];
const SHOES = ['#f4efe6', '#2e3442', '#6a5a4a', '#e05a4a', '#f2c94c', '#9cc7f0', '#f4a6a0', '#7a8a6a'];
function defaultLook(o) { return Object.assign({ coat: pick(COATS), hat: pick(HATS), hair: pick(['short', 'bob', 'long', 'pony']), hairC: pick(HAIR_COLS.slice(0, 4)), skin: SKINS[2], pants: PANTS[0], hatT: 'beanie', glasses: false }, o || {}); }
function cleanLook(o) {
  o = o || {}; const d = defaultLook();
  return { coat: isHex(o.coat) ? o.coat : d.coat, hat: isHex(o.hat) ? o.hat : d.hat, hair: HAIR_STYLES.some(h => h[0] === o.hair) ? o.hair : 'short', hairC: isHex(o.hairC) ? o.hairC : HAIR_COLS[1],
    skin: isHex(o.skin) ? o.skin : SKINS[2], pants: isHex(o.pants) ? o.pants : PANTS[0], hatT: HAT_TYPES.some(h => h[0] === o.hatT) ? o.hatT : 'beanie', glasses: !!o.glasses, shade: !!o.shade && !!o.glasses, beard: !!o.beard,
    top: TOPS.some(h => h[0] === o.top) ? o.top : 'coat', scarf: o.scarf === 'scarf' ? 'scarf' : 'none', bag: BAGS.some(h => h[0] === o.bag) ? o.bag : 'none', build: BUILDS.some(h => h[0] === o.build) ? o.build : 'm', shoes: isHex(o.shoes) ? o.shoes : null };
}
class Person {
  constructor(a, b) { this.pos = new THREE.Vector3(); this.head = Math.PI; this.spd = 0; this.t = 0; this.look = typeof a === 'object' ? cleanLook(a) : cleanLook({ coat: a, hat: b }); this.shadow = makeShadow(.85); this.build(); }
  build() { if (this.m) scene.remove(this.m.root); this.m = makeAvatar(cleanLook(this.look)); scene.add(this.m.root); }
  setVisible(v) { this.m.root.visible = v; this.shadow.visible = v; }
  tick(dt) { this.t += dt; const gy = groundY(this.pos.x, this.pos.z); this.pos.y = gy; this.m.root.position.set(this.pos.x, gy, this.pos.z); this.m.root.rotation.y = this.head; this.m.update(dt, this.spd, this.t); this.shadow.position.set(this.pos.x, gy + .03, this.pos.z); }
  remove() { scene.remove(this.m.root); scene.remove(this.shadow); }
}

/* ---------------- 이름표·하트·자막 ---------------- */
const labelLayer = $('#labels'), fxLayer = $('#fx');
function mkLabel() { const d = document.createElement('div'); d.className = 'lbl'; d.style.display = 'none'; labelLayer.appendChild(d); return d; }
const _v = new THREE.Vector3();
function place(el, x, y, z) {
  _v.set(x, y, z).project(camera);
  if (_v.z > 1 || Math.abs(_v.x) > 1.3 || Math.abs(_v.y) > 1.3) { el.style.display = 'none'; return; }
  el.style.display = ''; el.style.transform = `translate(${(_v.x * .5 + .5) * W}px,${(-_v.y * .5 + .5) * H}px) translate(-50%,-100%)`;
}
const HEART_COLS = ['#ff9aa8', '#ffd27a', '#ffb3c8', '#ffffff'];
function heart(x, y, z) {
  _v.set(x, y, z).project(camera); if (_v.z > 1) return;
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.setAttribute('viewBox', '0 0 24 24'); d.setAttribute('class', 'heart');
  d.innerHTML = `<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="${pick(HEART_COLS)}" stroke="rgba(0,0,0,.08)"/>`;
  d.style.setProperty('--p', `translate(${(_v.x * .5 + .5) * W + rand(-26, 26)}px,${(-_v.y * .5 + .5) * H}px)`);
  fxLayer.appendChild(d); setTimeout(() => d.remove(), 1700);
}
let capT = 0; function caption(txt, ms = 3200) { const c = $('#caption'); c.textContent = txt; c.classList.add('on'); clearTimeout(capT); capT = setTimeout(() => c.classList.remove('on'), ms); }
let toastT = 0; function toast(txt, ms = 3200) { const c = $('#toast'); c.textContent = txt; c.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => c.classList.remove('on'), ms); }
const fade = on => $('#fade').classList.toggle('on', on);
function dialog(title, html, buttons) {
  return new Promise(res => {
    $('#dlgT').textContent = title; $('#dlgB').innerHTML = html; const r = $('#dlgR'); r.innerHTML = '';
    buttons.forEach(([label, val, primary]) => { const b = document.createElement('button'); b.className = 'btn' + (primary ? ' primary' : ''); b.type = 'button'; b.textContent = label; b.onclick = () => { $('#dialog').classList.add('hidden'); res(val); }; r.appendChild(b); });
    $('#dialog').classList.remove('hidden');
  });
}

/* 등불 */
const lanterns = [];
function releaseLantern(x, y, z, col) {
  const g = new THREE.Group(), core = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: col || 0xffe3a0, transparent: true, toneMapped: false })); core.scale.set(.14, .18, .14); g.add(core);
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col || 0xffd98a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); gl.scale.setScalar(1.6); g.add(gl);
  g.position.set(x, y, z); scene.add(g); lanterns.push({ g, core, gl, t: 0, ph: Math.random() * 10 });
}
function tickLanterns(dt) { for (let i = lanterns.length - 1; i >= 0; i--) { const L = lanterns[i]; L.t += dt; L.g.position.y += dt * (.7 + L.t * .03); L.g.position.x += Math.sin(L.t * .8 + L.ph) * dt * .3; const o = L.t < 22 ? 1 : Math.max(0, 1 - (L.t - 22) / 4); L.core.material.opacity = o; L.gl.material.opacity = o; if (o <= 0) { scene.remove(L.g); lanterns.splice(i, 1); } } }

/* ---------------- 소리 ---------------- */
const Snd = {
  ctx: null, on: true, master: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination);
      this.master.gain.linearRampToValueAtTime(this.on ? .7 : 0, this.ctx.currentTime + 3);
      this.lp = this.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1100; this.lp.connect(this.master);
      this.ci = 0; this.chord(); setInterval(() => this.chord(), 8000);
      const bells = () => { this.bell(pick([523.3, 587.3, 659.3, 784, 880, 1046.5]), .03); setTimeout(bells, rand(2500, 6000)); }; setTimeout(bells, 2000);
      const birds = () => { this.chirp(); setTimeout(birds, rand(6000, 14000)); }; setTimeout(birds, 4000);
    } catch (e) { this.ctx = null; }
  },
  chord() {
    const C = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 392]][this.ci++ % 4], t = this.ctx.currentTime;
    C.forEach(fq => { for (const det of [-4, 4]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = fq / 2; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.02, t + 2.5); g.gain.linearRampToValueAtTime(.016, t + 7); g.gain.linearRampToValueAtTime(0, t + 10.5); o.connect(g); g.connect(this.lp); o.start(t); o.stop(t + 11); } });
  },
  bell(fq, v = .05) { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [m, vv] of [[1, 1], [2.01, .3]]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = fq * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vv, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 2.7); } },
  chirp() { if (!this.ctx) return; let t = this.ctx.currentTime; for (let i = 0; i < Math.floor(rand(2, 5)); i++) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; const f0 = rand(2800, 3600); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * rand(1.2, 1.5), t + .08); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.01, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .12); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .14); t += rand(.12, .2); } },
  /* 행동 효과음 (v3.18.21) — 녹음 파일 없이 소리를 만들어 냅니다. 소리 단추를 끄면 함께 꺼집니다. */
  tone(f0, f1, dur, v = .04, type = 'sine', delay = 0) { if (!this.ctx) return; const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, dur * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .03); },
  noise(dur, f0, f1, v = .06, delay = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay; if (!this.nb) { this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.nb; n.loop = true; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur); n.connect(f); f.connect(g); g.connect(this.master); n.start(t, Math.random() * .5); n.stop(t + dur + .03); },
  fx(k) {
    if (!this.ctx || !this.on) return;
    const T = (...a) => this.tone(...a), N = (...a) => this.noise(...a);
    switch (k) {
      case 'throw': N(.3, 500, 2600, .1); break;
      case 'disc': N(.5, 900, 2000, .07); T(520, 760, .45, .012); break;
      case 'bounce': T(230, 90, .13, .09); break;
      case 'catch': T(520, 940, .08, .06); break;
      case 'pet': T(523.3, 0, .6, .028); T(659.3, 0, .7, .028, 'sine', .14); for (let i = 0; i < 9; i++) T(74, 62, .07, .05, 'triangle', .1 + i * .09); break;
      case 'call': T(1400, 2100, .16, .05); T(1700, 2500, .22, .05, 'sine', .2); break;
      case 'eat': for (let i = 0; i < 5; i++) N(.07, 1900, 1100, .09, i * .17); break;
      case 'brush': for (let i = 0; i < 5; i++) N(.2, 2400, 4200, .035, i * .32); break;
      case 'trick': T(784, 0, .16, .05); T(1046.5, 0, .3, .05, 'sine', .11); break;
      case 'spin': T(380, 1250, .55, .035, 'triangle'); break;
      case 'nap': [523.3, 440, 349.2].forEach((f, i) => T(f, 0, 1.1, .03, 'sine', i * .38)); break;
      case 'photo': N(.035, 3200, 0, .14); N(.06, 1500, 0, .12, .1); break;
      case 'water': [700, 900, 760, 1000].forEach((f, i) => T(f, f * 1.8, .07, .045, 'sine', i * .2)); break;
      case 'chase': for (let i = 0; i < 6; i++) T(1500 + Math.random() * 900, 0, .06, .02, 'sine', i * .09); break;
      case 'hunt': N(.1, 1300, 900, .07); N(.1, 1300, 900, .07, .18); N(.14, 1200, 800, .07, .36); break;
      case 'tag': for (let i = 0; i < 4; i++) T(320, 190, .05, .06, 'sine', i * .11); break;
      case 'tug': T(180, 260, .25, .05, 'triangle'); T(260, 180, .25, .05, 'triangle', .25); break;
      case 'hop': T(330, 660, .12, .04); break;
      case 'place': N(.7, 350, 1700, .05); this.bell(784, .03); break;
      case 'tap': T(880, 0, .06, .025); break;
      default: T(620, 930, .09, .045); T(930, 1240, .12, .04, 'sine', .09);
    }
  },
  sparkle() { [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => this.bell(f, .04), i * 90)); },
  toggle() { this.on = !this.on; if (this.master) this.master.gain.linearRampToValueAtTime(this.on ? .7 : 0, this.ctx.currentTime + .4); $('#sndWave').style.opacity = this.on ? 1 : .15; }
};
addEventListener('pointerdown', () => Snd.init(), { passive: true });

/* ---------------- 프로필 ---------------- */
const FUR = ['#ffffff', '#fbf8f2', '#f3e3c3', '#efe4cf', '#e8c890', '#e2ad62', '#d98a3d', '#c98a55', '#c8743a', '#a8693a', '#7a3c1c', '#5a3422', '#3a2a22', '#1f1f1f', '#8a8a8a', '#6f7783', '#9aa0a8', '#f2c0b8', '#7ec850', '#6aaee0', '#f8dc4a', '#f07a2a'];
const EYES = ['#3b2416', '#5a3a1e', '#8a5a2a', '#c9a83a', '#e0b030', '#7fbf6a', '#4a90e0', '#8fc0e8', '#d05050', '#111111'];
const NOSES = ['#2b2220', '#5a3a2a', '#8a5a4a', '#e8a0a8', '#e89aa0', '#7a7f8a', '#d9b08a', '#e8a040', '#2a2a2a'];
const COLLARS = ['#ff7b7b', '#ffb36b', '#ffd966', '#7fd68f', '#6fb7ff', '#a98bff', '#ff9ec9', '#ffffff', '#0F4A3F'];
const COATS = ['#f4a6a0', '#ffd28a', '#a8d8b0', '#9cc7f0', '#c7b3f0', '#f6f2ea', '#56628a', '#e2b48c', '#e05a4a', '#2e3442', '#7a8a6a', '#f2c94c'];
const HATS = ['#ffe9a8', '#ffffff', '#ffc9d6', '#cfe6ff', '#d8f0c8'];
const ADJ = ['다정한', '포근한', '느긋한', '반짝이는', '따뜻한', '조용한', '산뜻한', '말랑한'], NOUN = ['산책러', '구름', '들꽃', '햇살', '바람', '보리', '솜사탕'];
const NUM_KEYS = { s: [.1, 2], l: [.08, .7], b: [.6, 2], w: [.6, 1.6], h: [.7, 1.6], m: [0, .3], k: [.6, 1.7], z: [.4, 2], f: [0, 1], q: [.3, 2.4], y: [.6, 1.6], L: [.6, 1.4], size: [.7, 1.35], seed: [0, 100] };
const ACC_KEYS = EW.ACCS.map(a => a[0]), PAT_KEYS = EW.PATS.map(a => a[0]), EAR_KEYS = [].concat(...Object.values(EW.EARS).map(l => l.map(a => a[0]))), TAIL_KEYS = EW.TAILS.map(a => a[0]), X_KEYS = ['beard', 'brows', 'topknot', 'mane', 'bighead', 'snout', 'crest', 'hook', 'wen', 'longfin', 'spines', 'spikes'];
function cleanPet(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const sp = EW.SPECIES[raw.sp] ? raw.sp : 'dog';
  const o = EW.resolve(sp, String(raw.br || ''), raw);
  for (const k in NUM_KEYS) if (raw[k] !== undefined && isFinite(+raw[k])) o[k] = clamp(+raw[k], NUM_KEYS[k][0], NUM_KEYS[k][1]);
  for (const k of ['c1', 'c2', 'c3', 'e', 'n', 'c4', 'collar']) if (isHex(raw[k])) o[k] = raw[k];
  if (raw.c4 === null) o.c4 = null;
  if (PAT_KEYS.includes(raw.P)) o.P = raw.P;
  if (EAR_KEYS.includes(raw.E)) o.E = raw.E;
  if (TAIL_KEYS.includes(raw.T)) o.T = raw.T;
  if (typeof raw.W === 'string') o.W = raw.W.replace(/[^cbpPmzt]/g, '').slice(0, 8);
  if (Array.isArray(raw.x)) o.x = raw.x.filter(v => X_KEYS.includes(v)).slice(0, 8);
  o.acc = ACC_KEYS.includes(raw.acc) ? raw.acc : 'none';
  o.neck = EW.NECKS.some(a => a[0] === raw.neck) ? raw.neck : (raw.acc === 'bandana' || raw.acc === 'bowtie' ? raw.acc : 'collar');
  o.cloth = EW.CLOTHES.some(a => a[0] === raw.cloth) ? raw.cloth : 'none';
  o.clothC = isHex(raw.clothC) ? raw.clothC : '#9cc7f0';
  o.collar = isHex(raw.collar) ? raw.collar : '#ff7b7b';
  o.size = clamp(+raw.size || 1, .7, 1.35); o.seed = isFinite(+raw.seed) ? +raw.seed : 0;
  o.name = String(raw.name || '').trim().slice(0, 10);
  if (raw.br && typeof raw.br === 'string') o.br = raw.br.slice(0, 40);
  const c = raw.card && typeof raw.card === 'object' ? raw.card : {}, dte = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  o.card = { g: ['m', 'f', 'u'].includes(c.g) ? c.g : '', b: dte(c.b), f: dte(c.f), r: dte(c.r), ps: Array.isArray(c.ps) ? c.ps.filter(x => EW.PERSONA.includes(x)).slice(0, 6) : [], lk: String(c.lk || '').slice(0, 40), in: String(c.in || '').slice(0, 100) };
  if (typeof raw.photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(raw.photo) && raw.photo.length < 90000) o.photo = raw.photo;
  o.hasPhoto = !!(o.photo || raw.hasPhoto);
  return o;
}
const stripPhoto = c => { const o = Object.assign({}, c); delete o.photo; return o; };
function defaultPet() { const o = EW.resolve('dog', '믹스견 (중형)'); o.acc = 'halo'; o.collar = '#ff7b7b'; o.size = 1; o.seed = Math.round(rand(0, 99)); o.name = '콩이'; return o; }
const MAX_PETS = 5;
let P = { pets: null, cur: 0, pet: defaultPet(), me: Object.assign({ nick: pick(ADJ) + pick(NOUN) + Math.floor(rand(10, 99)) }, defaultLook()), talk: { call: '엄마', snack: '', play: '' } };
let hasLocal = false;
if (!P.pets) { P.pets = [P.pet]; P.cur = 0; }
try {
  const s = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
  if (s && (s.pet || s.pets)) { P = applyProfile(s); hasLocal = true; }
} catch (e) { }
function petsFrom(s) {
  let list = Array.isArray(s.pets) && s.pets.length ? s.pets : [s.pet].concat(s.pet && Array.isArray(s.pet.more) ? s.pet.more : []);
  return list.filter(Boolean).slice(0, MAX_PETS).map(cleanPet);
}
function applyProfile(s) {
  const me = s.me || {}, talk = s.talk || {}, pets = petsFrom(s), cur = clamp(+s.cur || 0, 0, pets.length - 1);
  return {
    pets, cur, pet: pets[cur], isPublic: !!s.isPublic, pid: typeof s.pid === 'string' && /^[0-9a-f-]{36}$/.test(s.pid) ? s.pid : null,
    me: Object.assign({ nick: String(me.nick || '보호자').slice(0, 14) }, cleanLook(me)),
    talk: { call: String(talk.call || '엄마').slice(0, 10), snack: String(talk.snack || '').slice(0, 12), play: String(talk.play || '').slice(0, 12) }
  };
}
function packP() { return { pets: P.pets, cur: P.cur, me: P.me, talk: P.talk, isPublic: !!P.isPublic, pid: P.pid || null }; }
function saveLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(packP())); } catch (e) { } updateSaveBar(); }
const profKey = () => JSON.stringify(packP());

/* ---------------- 계정 저장 (DATASMITH 로그인) ---------------- */
let sb = null, session = null, savedKey = null, hiddenByAdmin = false, settings = { open: true, notice: '', together: true };
try { sb = window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { sb = null; }
const params = new URLSearchParams(location.search);
/* (v3.18.15) 촬영용 화면: 주소 끝에 ?rec=1 — 위쪽 단추·저장/로그인 안내·알림·자막·안내 글을 숨기고, 걷기 원과 놀이 단추는 투명하게(누르면 그대로 작동). 아이 이름표·말풍선은 그대로. 저장 데이터는 바꾸지 않음 */
const REC = params.get('rec') === '1';
if (REC) document.documentElement.classList.add('rec');
async function loadSettings() {
  if (!sb) return;
  try { const { data } = await sb.from('everwalk_settings').select('key,value'); (data || []).forEach(r => { settings[r.key] = r.value; }); } catch (e) { }
}
/* 2단계 인증을 켠 계정: 이번 로그인에서 코드를 넣기 전에는 서버가 저장을 막습니다(MFA_REQUIRED). 여기서 코드를 받습니다. */
async function needMfa() {
  try {
    const r = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); const d = r && r.data;
    if (d && d.currentLevel === 'aal2') return false;
    const f = await sb.auth.mfa.listFactors(); const l = ((f && f.data && f.data.totp) || []).filter(x => x.status === 'verified');
    return l.length > 0;
  } catch (e) { return false; }
}
const isMfaErr = e => !!e && (e.code === 'PT403' || /MFA_REQUIRED/.test(String(e.message || '') + String(e.details || '') + String(e.hint || '')) || e.status === 403);
async function ensureMfa(force) {
  if (!sb || !session) return true;
  if (!force && !(await needMfa())) return true;
  try { const f = await sb.auth.mfa.listFactors(); if (!((f && f.data && f.data.totp) || []).some(x => x.status === 'verified')) return true; } catch (e) { }
  for (let tries = 0; tries < 5; tries++) {
    const html = '<p style="margin:0 0 10px">이 계정은 2단계 인증이 켜져 있습니다. 저장하려면 인증 앱에 표시된 6자리 숫자를 입력해 주시길 바랍니다.</p><input id="mfaCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" style="letter-spacing:.4em;text-align:center;font-size:22px" aria-label="인증 코드 6자리">' + (tries ? '<p style="margin:8px 0 0;color:#c0392b">코드가 맞지 않습니다. 다시 입력해 주시길 바랍니다.</p>' : '');
    const pr = dialog('2단계 인증', html, [['나중에', null], ['확인', 'ok', true]]);
    setTimeout(() => { const i = document.getElementById('mfaCode'); if (i) { i.focus(); i.onkeydown = e => { if (e.key === 'Enter') { const b = [...document.querySelectorAll('#dlgR button')].pop(); b && b.click(); } }; } }, 50);
    const code = await new Promise(res => { const b = [...document.querySelectorAll('#dlgR button')].pop(); b.addEventListener('click', () => res((document.getElementById('mfaCode') || {}).value || ''), { once: true }); pr.then(v => { if (v !== 'ok') res(null); }); });
    if (code === null) return false;
    try {
      const f = await sb.auth.mfa.listFactors(), l = ((f && f.data && f.data.totp) || []).filter(x => x.status === 'verified');
      if (!l.length) return true;
      const ch = await sb.auth.mfa.challenge({ factorId: l[0].id }); if (ch.error) continue;
      const v = await sb.auth.mfa.verify({ factorId: l[0].id, challengeId: ch.data.id, code: String(code).replace(/\D/g, '') });
      if (!v.error) { try { await sb.auth.refreshSession(); } catch (e) { } const s2 = await sb.auth.getSession(); session = (s2.data && s2.data.session) || session; toast('인증했습니다'); return true; }
    } catch (e) { }
  }
  return false;
}
let loadNote = '';
async function loadAccount() {
  if (!sb) return;
  try { const { data } = await sb.auth.getSession(); session = data && data.session; } catch (e) { session = null; }
  if (!session) return;
  if (!(await ensureMfa())) { mfaPending = true; return; }
  if (params.get('save') === '1' && hasLocal) { await saveToAccount(true); history.replaceState(null, '', location.pathname); return; }
  try {
    const q = () => sb.from('everwalk_profiles').select('nickname,owner_call,look,pet,memory,hidden,is_public,pub_id,photos').eq('user_id', session.user.id).maybeSingle();
    let { data, error } = await q();
    if (error && isMfaErr(error) && await ensureMfa(true)) ({ data, error } = await q());
    const wantLoad = params.get('load') === '1';
    if (wantLoad) history.replaceState(null, '', location.pathname);
    if (!error && !data && wantLoad) loadNote = '이 계정에 저장한 프로필이 없습니다. 지금 프로필을 「저장하기」로 저장할 수 있습니다.';
    if (!error && data) {
      if (hasLocal) { try { const cur = localStorage.getItem(LS_KEY); if (cur) localStorage.setItem(LS_KEY + '-device-copy', cur); } catch (e) { } }
      if (wantLoad) loadNote = '계정에 저장한 프로필을 불러왔습니다';
      const ph = Array.isArray(data.photos) ? data.photos : [], pl = [data.pet].concat(data.pet && Array.isArray(data.pet.more) ? data.pet.more : []).map((x, i) => Object.assign({}, x, ph[i] ? { photo: ph[i] } : {}));
      P = applyProfile({ pets: pl, isPublic: data.is_public, pid: data.pub_id, cur: data.pet && data.pet.cur, me: Object.assign({}, data.look || {}, { nick: data.nickname }), talk: { call: data.owner_call, snack: data.memory && data.memory.snack, play: data.memory && data.memory.play } });
      hiddenByAdmin = !!data.hidden; hasLocal = true; savedKey = profKey();
      try { localStorage.setItem(LS_KEY, JSON.stringify(packP())); } catch (e) { }
    }
  } catch (e) { }
}
let mfaPending = false;
/* 자동 저장(2026-11-17 대표 지시): 로그인해 있는 동안 「저장하기」를 누르지 않아도 바뀐 내용을 계정에 저장합니다.
   처음 한 번 무엇이 저장되는지 알리고 고르게 합니다(켜기 / 이 기기에만 두기). 고른 값은 이 기기에 기억합니다. */
const AUTO_KEY = 'everwalk-autosave-v1';
const autoMode = () => { try { return localStorage.getItem(AUTO_KEY) || ''; } catch (e) { return 'off'; } };
let autoT = 0, autoAsking = false, autoBusy = false;
async function autoSaveTick() {
  if (!sb || !session || !hasLocal || savedKey === profKey() || autoBusy) return;
  let stNow = 'intro'; try { stNow = state; } catch (e) { }
  if (autoMode() === '') {
    if (autoAsking || stNow === 'cross') return;
    if (!$('#dialog').classList.contains('hidden')) { clearTimeout(autoT); autoT = setTimeout(autoSaveTick, 4000); return; }   /* 다른 안내 창이 떠 있으면 기다림 */
    autoAsking = true;
    const ok = await dialog('자동 저장', '<p style="margin:0">로그인해 있는 동안 프로필이 계정에 자동으로 저장됩니다. 아이 이름과 모습, 들판에서 보일 내 이름, 부르던 말, 좋아하던 간식·놀이가 저장되며 대화 내용은 저장하지 않습니다.</p><p style="margin:8px 0 0">원하지 않으면 이 기기에만 둘 수 있습니다. 그때는 「저장하기」를 눌렀을 때만 저장합니다.</p>', [['이 기기에만 두기', false], ['자동 저장 켜기', true, true]]);
    try { localStorage.setItem(AUTO_KEY, ok ? 'on' : 'off'); } catch (e) { }
    autoAsking = false; updateSaveBar(); if (!ok) return;
  }
  if (autoMode() !== 'on') return;
  autoBusy = true; try { await saveToAccount(true, true); } finally { autoBusy = false; }
  if (savedKey !== profKey()) { clearTimeout(autoT); autoT = setTimeout(autoSaveTick, 20000); }   /* 저장하지 못했으면 조금 뒤에 다시 */
}
async function saveToAccount(silentOk, quiet) {
  if (!sb || !session) return false;
  if (!(await ensureMfa())) { if (!quiet) toast('2단계 인증을 마쳐야 저장할 수 있습니다.', 3800); return false; }
  mfaPending = false;
  if (quiet && (bad(P.me.nick) || P.pets.some(x => bad(x.name) || (x.card && (bad(x.card.lk) || bad(x.card.in)))))) return false;   /* 자동 저장은 조용히 건너뜀 — 「저장하기」를 누르면 이유를 알려 줌 */
  if (bad(P.me.nick) || P.pets.some(x => bad(x.name))) { toast('이름에 쓸 수 없는 말이 있습니다. 고친 뒤 다시 눌러 주시길 바랍니다.', 4200); return false; }
  if (P.pets.some(x => x.card && (bad(x.card.lk) || bad(x.card.in)))) { toast('프로필의 「좋아하던 것」이나 「소개 한마디」에 쓸 수 없는 말이 있습니다. 고친 뒤 다시 눌러 주시길 바랍니다.', 4600); return false; }
  const row = { user_id: session.user.id, nickname: P.me.nick || '보호자', owner_call: P.talk.call || null, look: cleanLook(P.me), pet: Object.assign(stripPhoto(P.pets[0]), { more: P.pets.slice(1).map(stripPhoto), cur: P.cur }), memory: { snack: P.talk.snack, play: P.talk.play }, is_public: !!P.isPublic, photos: P.pets.map(x => x.photo || null) };
  let { error } = await sb.from('everwalk_profiles').upsert(row, { onConflict: 'user_id' });
  if (error && isMfaErr(error)) { if (await ensureMfa(true)) { ({ error } = await sb.from('everwalk_profiles').upsert(row, { onConflict: 'user_id' })); } }
  if (!error) { try { const r = await sb.from('everwalk_profiles').select('pub_id').eq('user_id', session.user.id).maybeSingle(); if (r.data) { P.pid = r.data.pub_id; try { localStorage.setItem(LS_KEY, JSON.stringify(packP())); } catch (e) { } } } catch (e) { } loadPublic(); }
  if (error && quiet) { console.warn('everwalk autosave', error); return false; }
  if (error) { console.warn('everwalk save', error); if (error.code === 'PT403' || /MFA_REQUIRED/.test(error.message || '')) { toast('2단계 인증을 마쳐야 저장할 수 있습니다. 다시 눌러 주시길 바랍니다.', 4200); return false; } toast('저장하지 못했습니다. 연결을 확인하고 다시 눌러 주시길 바랍니다.', 4200); return false; }
  savedKey = profKey(); justSaved = quiet ? 0 : Date.now(); updateSaveBar(); if (!quiet) toast('계정에 저장했습니다'); socialInit(); if (chanReady) trackMe(); return true;
}
$('#delBtn').addEventListener('click', async () => {
  const a = await dialog('저장한 프로필 지우기', '<p style="margin:0">계정에 저장한 Everwalk 프로필을 지웁니다. 지우면 되돌릴 수 없습니다. 이 기기에 있는 프로필은 그대로 남습니다.</p>', [['취소', false], ['다음', true, true]]);
  if (!a) return;
  const b = await dialog('한 번 더 확인합니다', '<p style="margin:0">정말 지울까요? 복원할 수 없습니다.</p>', [['취소', false], ['지우기', true, true]]);
  if (!b || !sb || !session) return;
  const { error } = await sb.from('everwalk_profiles').delete().eq('user_id', session.user.id);
  if (error) { toast('지우지 못했습니다. 연결을 확인하고 다시 눌러 주시길 바랍니다.', 4200); return; }
  savedKey = null; updateSaveBar(); toast('계정에서 지웠습니다');
});
/* 계정에 저장된 뒤 바뀐 것이 없으면 위쪽 알림을 숨김(저장 직후에만 「계정에 저장됨」을 잠깐 보여 줌) */
let justSaved = 0, saveBarT = 0;
function updateSaveBar() {
  $('#delBtn').classList.toggle('hidden', !(session && savedKey));
  const bar = $('#savebar'), ll = $('#loadLink');
  queueMicrotask(() => document.body.classList.toggle('sbOn', !bar.classList.contains('hidden')));   /* 저장 안내가 보이면 위쪽 단추들을 그 아래로 */
  let stNow = 'intro'; try { stNow = state; } catch (e) { }
  ll.classList.toggle('hidden', !!session || stNow === 'walk' || stNow === 'cross');
  $('#savebar .in').classList.toggle('hidden', !hasLocal);
  if (!hasLocal && (session || ll.classList.contains('hidden'))) { bar.classList.add('hidden'); return; }
  clearTimeout(saveBarT);
  if (hasLocal && session && savedKey === profKey()) {
    const left = 2600 - (Date.now() - justSaved);
    if (left <= 0) { bar.classList.add('hidden'); return; }
    saveBarT = setTimeout(updateSaveBar, left);
  }
  bar.classList.remove('hidden');
  const st = $('#saveState'), btn = $('#saveBtn');
  if (!session) { st.innerHTML = '<b>저장하지 않은 프로필</b> · 이 기기에만 있습니다'; btn.textContent = '저장하기'; btn.disabled = false; }
  else if (savedKey === profKey()) { st.innerHTML = '<b>계정에 저장됨</b>'; btn.textContent = '저장하기'; btn.disabled = true; }
  else if (autoMode() === 'on') { bar.classList.add('hidden'); clearTimeout(autoT); autoT = setTimeout(autoSaveTick, 1500); queueMicrotask(() => document.body.classList.toggle('sbOn', false)); return; }   /* 자동 저장: 안내 줄 없이 잠시 뒤 저장 */
  else { st.innerHTML = '<b>바뀐 내용이 있습니다</b>'; btn.textContent = '저장하기'; btn.disabled = false; if (autoMode() === '') { clearTimeout(autoT); autoT = setTimeout(autoSaveTick, 1200); } }
}
const SAVE_NOTE = '<p style="margin:0">저장하면 아이 이름과 모습, 들판에서 보일 내 이름, 부르던 말, 좋아하던 간식·놀이가 DATASMITH 계정에 저장됩니다. 대화 내용은 저장하지 않습니다.</p><p style="margin:8px 0 0">함께 걷는 동안에는 내 이름과 아이의 이름·모습, 띄운 등불의 글이 같은 들판에 있는 다른 사람에게 보입니다. <a href="/pet/everwalk/privacy.html" target="_blank" rel="noopener">자세히</a></p>';
$('#loadLink').addEventListener('click', async () => {
  const keep = hasLocal ? '<p style="margin:8px 0 0">지금 이 기기에 있는 프로필은 지우지 않고 따로 보관해 둡니다. 계정에 저장한 프로필이 없으면 지금 프로필을 그대로 씁니다.</p>' : '';
  const go = await dialog('저장한 프로필 불러오기', '<p style="margin:0">DATASMITH 로그인 화면으로 이동합니다. 로그인하면 그 계정에 저장해 둔 아이들을 불러옵니다.</p>' + keep, [['취소', false], ['로그인하고 불러오기', true, true]]);
  if (!go) return;
  if (hasLocal) saveLocal();
  location.href = '/login.html?next=' + encodeURIComponent('/pet/everwalk/?load=1');
});
$('#saveBtn').addEventListener('click', async () => {
  if (session) { await saveToAccount(); return; }
  const go = await dialog('계정에 저장', SAVE_NOTE + '<p style="margin:8px 0 0">DATASMITH 로그인 화면으로 이동합니다. 로그인하면 이 프로필이 바로 저장됩니다.</p>', [['취소', false], ['로그인하고 저장', true, true]]);
  if (!go) return;
  saveLocal(); location.href = '/login.html?next=' + encodeURIComponent('/pet/everwalk/?save=1');
});

/* ---------------- 상태 ---------------- */
let state = 'intro', stT = 0, crossed = false, EVT = null, GDN = null;
/* 어느 단계에 있는지 이름만 알림(everwalk.app 트래픽 집계용, sql/1195) — 계정·내용은 담지 않음 */
function ewSt(s) { try { document.documentElement.setAttribute('data-ew-st', s); window.dispatchEvent(new CustomEvent('ew:evt', { detail: { name: 'st_' + s } })); } catch (e) { } }
const npcs = [];
const player = new Person(P.me); player.setVisible(false);
let myPet = null, preview = null, myPets = [];
const compLabels = [];
const myLabel = mkLabel(), myPetLabel = mkLabel(), myBubble = mkLabel(), petBubble = mkLabel();
myLabel.style.pointerEvents = 'auto'; myLabel.style.cursor = 'pointer'; myLabel.title = '이름 바꾸기';
myLabel.addEventListener('click', async () => {
  const pr = dialog('내 이름 바꾸기', '<p style="margin:0 0 8px">들판에서 다른 사람에게 보이는 이름입니다.</p><input id="nickEdit" type="text" maxlength="14" autocomplete="off">', [['취소', false], ['바꾸기', true, true]]);
  setTimeout(() => { const i = document.getElementById('nickEdit'); if (i) { i.value = P.me.nick; i.focus(); } }, 30);
  const v0 = await new Promise(res => { const b = [...document.querySelectorAll('#dlgR button')].pop(); b.addEventListener('click', () => res((document.getElementById('nickEdit') || {}).value || ''), { once: true }); pr.then(v => { if (!v) res(null); }); });
  if (v0 === null) return; const v = v0.trim().slice(0, 14); if (!v) return;
  if (bad(v)) { toast('그 이름은 쓸 수 없습니다. 다른 이름을 적어 주시길 바랍니다.', 3800); return; }
  P.me.nick = v; saveLocal(); if (chanReady) trackMe(); toast('이름을 바꿨습니다. 계정에 남기려면 위의 「저장하기」를 눌러 주시길 바랍니다.', 4200);
});
let myMsg = null, myMsgT = 0, petMsg = null, petMsgT = 0, petTyped = '', lastMsg = null, lastSay = null;

/* 처음에 달려오는 아이들: 강아지 위주 + 고양이·토끼·새 */
const NPC_DOGS = ['말티즈', '토이 푸들', '포메라니안', '비숑 프리제', '시바견', '진돗개', '골든 리트리버', '웰시코기 펨브로크', '비글', '닥스훈트', '시베리안 허스키', '치와와', '보더콜리', '미니어처 슈나우저', '시츄', '사모예드', '프렌치 불도그', '래브라도 리트리버', '달마시안', '저먼 셰퍼드', '요크셔테리어', '퍼그', '백구', '버니즈 마운틴 독', '바둑이', '오스트레일리안 셰퍼드'];
const npcList = [...NPC_DOGS].sort(() => Math.random() - .5).slice(0, 12).map(b => ['dog', b])
  .concat([['cat', pick(EW.LIST.cat).name], ['cat', pick(EW.LIST.cat).name], ['rabbit', pick(EW.LIST.rabbit).name], ['dog', '믹스견 (소형)']]);
npcList.forEach(([sp, br]) => {
  const o = EW.resolve(sp, br); o.size = rand(.93, 1.07); o.seed = rand(0, 99); o.collar = pick(COLLARS); o.acc = Math.random() < .2 ? pick(['ribbon', 'crown', 'halo', 'bandana']) : 'none';
  npcs.push(new Pet(o));
});
function setupIntro() {
  const cz = 53.2, tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), rows = [[3.2, 3], [4.7, 4], [6.4, 4], [8.4, 5]];
  const sh = [...npcs].sort(() => Math.random() - .5); let k = 0;
  rows.forEach(([dist, n], ri) => {
    const hw = Math.min(dist * tanH * camera.aspect * .78, 4.5);
    for (let j = 0; j < n && k < sh.length; j++, k++) {
      const d = sh[k], fx = n === 1 ? 0 : lerp(-hw, hw, j / (n - 1)) + rand(-.15, .15);
      d.slot = { x: fx, z: cz - dist + rand(-.3, .3) }; d.pos.set(fx * 4 + rand(-6, 6), 0, rand(-2, 18)); d.head = 0; d.mode = 'intro'; d.delay = rand(0, 1.3) + .3 - ri * .15; d.introS = Math.min(d.maxS * 1.15, rand(6, 7.5));
    }
  });
}
function npcThink(d, dt) {
  d.timer -= dt;
  if (d.mode === 'intro') {
    if (d.delay > 0) { d.delay -= dt; d.steer(d.pos.x, d.pos.z, 0, dt); return; }
    const dist = d.steer(d.slot.x, d.slot.z, d.introS, dt, .12);
    if (dist < .35) { d.face(camera.position.x, camera.position.z, dt); d.sitting = true; if (!d.arrived) { d.arrived = true; d.hop(2.4); d.happy = 3; } }
    return;
  }
  if (d.mode === 'idle') { d.steer(d.pos.x, d.pos.z, 0, dt); if (d.timer < 0) newWander(d); }
  else if (d.mode === 'go') { const dist = d.steer(d.tx, d.tz, d.ts, dt, .3); if (dist < .6 || d.timer < 0) { d.mode = 'idle'; d.timer = rand(2, 6); d.sitting = Math.random() < .5; } }
  else if (d.mode === 'chase') { d.steer(d.other.pos.x, d.other.pos.z, d.ts, dt, .9); if (d.timer < 0) { d.mode = 'idle'; d.timer = rand(1, 3); } }
  else if (d.mode === 'greet') {
    const tx = player.pos.x + Math.sin(d.greetA) * 1.5, tz = player.pos.z + Math.cos(d.greetA) * 1.5, dist = d.steer(tx, tz, d.maxS, dt, .2);
    if (dist < .5) { d.face(player.pos.x, player.pos.z, dt); d.sitting = true; d.happy = .5; if (Math.random() < dt * .6) d.hop(2.2); }
    if (d.timer < 0) newWander(d);
  }
  const r = Math.hypot(d.pos.x, d.pos.z); if (r > MEADOW_R) { d.pos.x *= MEADOW_R / r; d.pos.z *= MEADOW_R / r; }
}
function newWander(d) {
  d.sitting = false; const r = Math.random();
  if (r < .22) { d.mode = 'chase'; d.other = pick(npcs.filter(o => o !== d)); d.ts = d.maxS * .85; d.timer = rand(3, 6); if (d.other.mode !== 'chase' && Math.random() < .6) { const a = Math.random() * TAU; Object.assign(d.other, { mode: 'go', tx: clamp(d.other.pos.x + Math.cos(a) * 14, -40, 40), tz: clamp(d.other.pos.z + Math.sin(a) * 14, -40, 40), ts: d.other.maxS * .8, timer: 5 }); } return; }
  if (r < .32 && state === 'walk' && Math.hypot(player.pos.x - d.pos.x, player.pos.z - d.pos.z) < 18) { d.mode = 'greet'; d.greetA = Math.random() * TAU; d.timer = rand(5, 9); return; }
  let tx, tz, tries = 0; do { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * 48; tx = Math.cos(a) * rr; tz = Math.sin(a) * rr; tries++; } while (tries < 10 && Math.hypot(tx, tz - 46) < 6);
  Object.assign(d, { mode: 'go', tx, tz, ts: Math.random() < .25 ? d.maxS : rand(1.1, 2.6) * (d.maxS / 6), timer: 14 });
}

/* ---------------- 우리 아이 ---------------- */
const ball = { mesh: null, held: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), idle: 0 };
ball.mesh = add(scene, SPH, std('#e9f25a', .5), [0, -10, 0], .11); ball.mesh.visible = false;
const discMesh = add(scene, new THREE.CylinderGeometry(.16, .16, .03, 24), std('#ff8fa8', .45), [0, -10, 0]); discMesh.visible = false; ball.kind = 'ball';
let petT = 0, idleT = 0, nextZoom = rand(10, 18), nextTalk = 14;
function fillT(t, snack) {
  const me = P.talk.call || '엄마';
  const J = { '이': ['이', '가'], '가': ['이', '가'], '은': ['은', '는'], '는': ['은', '는'], '을': ['을', '를'], '를': ['을', '를'], '랑': ['이랑', '랑'], '와': ['과', '와'], '과': ['과', '와'] };
  return t.replace(/\{me(이|가|은|는|을|를|랑|와|과)?\}/g, (m, j) => j ? me + (jong(me) ? J[j][0] : J[j][1]) : me)
    .replace(/\{name\}/g, P.pet.name || '나').replace(/\{snack\}/g, snack || P.talk.snack || '간식').replace(/\{play\}/g, P.talk.play || '공놀이')
    .replace(/\{word\}/g, (EW.SPECIES[P.pet.sp] || EW.SPECIES.dog).word);
}
const lastIdx = {};
function pickLine(key, arr, snack) { let i = Math.floor(Math.random() * arr.length); if (arr.length > 1 && i === lastIdx[key]) i = (i + 1) % arr.length; lastIdx[key] = i; return fillT(arr[i], snack); }
function petSay(text, ms = 6500) { petMsg = text; petTyped = ''; petMsgT = performance.now() + ms; lastSay = { s: text, st: Date.now() }; nextTalk = rand(30, 55); }
function petReply(userText) {
  const t = userText.replace(/\s+/g, ' ');
  for (const it of EW.TALK) if (it.re.test(t) || (it.en && it.en.test(t))) return pickLine(it.re.source, it.a);   /* en = 영어로 건넨 말(영어판·everwalk.app)도 같은 답으로 잇기 */
  if (/[?？]\s*$/.test(t) || /^(what|why|how|when|where|who|which|do|does|did|are|is|am|can|could|will|would|should|have|has)\b/i.test(t.trim())) return pickLine('fbq', EW.FALLBACK_Q);
  if (t.trim().length >= 28) return pickLine('fbl', EW.FALLBACK_LONG);
  return pickLine('fb', EW.FALLBACK);
}
function companionThink(d, i, dt) {
  const px = player.pos.x, pz = player.pos.z, h = player.head;
  if (d.mode === 'wait') { d.steer(d.pos.x, d.pos.z, 0, dt); d.sitting = true; d.face(px, pz, dt); return; }
  if (d.mode === 'reunion') { const dd = d.steer(px, pz, d.maxS, dt, 1.4 + i * .3); if (dd < 1.8 + i * .3) { d.mode = 'follow'; d.hop(3); d.happy = 3; } return; }
  const side = i % 2 ? -1 : 1, back = 1.2 + Math.floor(i / 2) * .9;
  const tx = px - Math.sin(h + Math.PI / 2) * .9 * side - Math.sin(h) * back, tz = pz - Math.cos(h + Math.PI / 2) * .9 * side - Math.cos(h) * back;
  const dd = Math.hypot(tx - d.pos.x, tz - d.pos.z);
  d.steer(tx, tz, Math.max(player.spd * 1.25, dd > 3 ? d.maxS : Math.min(2.2, d.maxS)), dt, .4);
  if (player.spd < .1 && d.spd < .2) { d.sitting = true; d.face(px, pz, dt); }
  if (myPet && myPet.mode === 'joy' && Math.random() < dt * 1.5) { d.hop(2.4); d.happy = 1; }
  const r = Math.hypot(d.pos.x, d.pos.z); if (state === 'walk' && r > MEADOW_R + 1) { d.pos.x *= (MEADOW_R + 1) / r; d.pos.z *= (MEADOW_R + 1) / r; }
}
function myPetThink(dt) {
  myPets.forEach((d, i) => { if (d !== myPet) companionThink(d, myPets.indexOf(d) - (myPets.indexOf(d) > myPets.indexOf(myPet) ? 1 : 0), dt); });
  const d = myPet; if (!d) return;
  d.timer -= dt;
  const px = player.pos.x, pz = player.pos.z;
  switch (d.mode) {
    case 'ev': d.steer(d.evx, d.evz, d.evs || 0, dt, .25); if (!(d.evs > 0)) d.face(px, pz, dt); break;   /* 깜짝 일(events.js)이 아이를 이끎: 시합 · 뼈다귀 찾기 */
    case 'wait': d.steer(d.pos.x, d.pos.z, 0, dt); d.sitting = true; d.face(px, pz, dt); break;
    case 'reunion': { const dd = d.steer(px, pz, d.maxS * 1.1, dt, 1.0); if (dd < 1.3) { d.mode = 'joy'; d.timer = 3.2; Snd.sparkle(); petSay(pickLine('re', EW.EVENTS.reunion), 4200); setTimeout(() => petSay(pickLine('af', EW.EVENTS.after), 5500), 4600); } break; }
    case 'joy': d.face(px, pz, dt); d.steer(d.pos.x, d.pos.z, 0, dt); d.happy = 1; if (d.jumpY <= 0) d.hop(3.2); if (Math.random() < dt * 6) heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z); if (d.timer < 0) d.mode = 'follow'; break;
    case 'follow': {
      const h = player.head, tx = px + Math.sin(h + Math.PI / 2) * .9 - Math.sin(h) * 1.1, tz = pz + Math.cos(h + Math.PI / 2) * .9 - Math.cos(h) * 1.1;
      const dd = Math.hypot(tx - d.pos.x, tz - d.pos.z);
      d.steer(tx, tz, Math.max(player.spd * 1.25, dd > 3 ? d.maxS : Math.min(2.2, d.maxS)), dt, .35);
      if (player.spd < .1) { idleT += dt; if (idleT > 2.5 && d.spd < .2) { d.sitting = true; d.face(px, pz, dt); } } else idleT = 0;
      nextZoom -= dt; nextTalk -= dt;
      if (nextZoom < 0 && player.spd < .1) { d.mode = 'zoom'; d.timer = rand(3, 4.5); d.za = Math.atan2(d.pos.x - px, d.pos.z - pz); nextZoom = rand(14, 26); }
      if (nextTalk < 0 && $('#chat').classList.contains('hidden')) { petSay(pickLine('amb', EW.AMBIENT.filter(l => P.talk.snack || !l.includes('{snack}')))); }
      break;
    }
    case 'zoom': { d.za += dt * 1.9; d.steer(px + Math.sin(d.za) * 2.6, pz + Math.cos(d.za) * 2.6, d.maxS, dt, .1); d.happy = .3; if (d.timer < 0) d.mode = 'follow'; break; }
    case 'fetch': { const dd = d.steer(ball.pos.x, ball.pos.z, d.maxS * 1.05, dt, .15), hh = ball.pos.y - groundY(ball.pos.x, ball.pos.z); if (ball.kind === 'disc' && dd < 1.2 && hh < 1.5 && hh > .5) d.hop(3.6); if (dd < .6 && hh < .6 + (d.m.hover || 0) + d.jumpY) { ball.held = true; d.mode = 'return'; Snd.fx('catch'); } break; }
    case 'return': { const dd = d.steer(px + Math.sin(player.head) * .9, pz + Math.cos(player.head) * .9, d.maxS * .9, dt, .2); if (dd < .5) { ball.held = false; d.m.mouth.getWorldPosition(ball.pos); ball.vel.set(0, 1, 0); ball.idle = 0; d.mode = 'joy'; d.timer = 1.6; Snd.bell(880, .05); petSay(pickLine('ball', ball.kind === 'disc' ? EW.EVENTS.disc : EW.EVENTS.ball), 3500); setBusy(false); } break; }
    case 'come': { const dd = d.steer(px + Math.sin(player.head) * 1.0, pz + Math.cos(player.head) * 1.0, d.maxS * 1.1, dt, .2); if (dd < .5) arrive(d); break; }
    case 'pet': { d.steer(d.pos.x, d.pos.z, 0, dt); d.sitting = true; d.face(px, pz, dt); player.head = turn(player.head, Math.atan2(d.pos.x - px, d.pos.z - pz), dt * 6); d.happy = .5; petT -= dt; player.m.arms[1].rotation.x = -1.1 + Math.sin(player.t * 8) * .2; if (Math.random() < dt * 4) heart(d.pos.x, d.pos.y + d.m.labelH * .8, d.pos.z); if (petT < 0) { d.mode = 'follow'; setBusy(false); } break; }
    case 'eat': case 'trick': case 'nap': case 'brush': case 'tug': case 'sniff': case 'drinkGo': case 'drink': case 'chase': actThink(d, dt, px, pz); break;
    case 'play': playThink(d, dt, px, pz); break;
    case 'listen': { d.steer(d.pos.x, d.pos.z, 0, dt); d.sitting = true; d.face(px, pz, dt); player.head = turn(player.head, Math.atan2(d.pos.x - px, d.pos.z - pz), dt * 4); if ($('#chat').classList.contains('hidden')) d.mode = 'follow'; break; }
  }
  const r = Math.hypot(d.pos.x, d.pos.z); if (state === 'walk' && r > MEADOW_R + 1) { d.pos.x *= (MEADOW_R + 1) / r; d.pos.z *= (MEADOW_R + 1) / r; }
}
function tickBall(dt) {
  if (!ball.mesh.visible) return;
  if (ball.held && myPet) myPet.m.mouth.getWorldPosition(ball.pos);
  else {
    ball.vel.y -= (ball.kind === 'disc' ? 4.5 : 14) * dt; if (ball.kind === 'disc') { ball.vel.x *= 1 - dt * .25; ball.vel.z *= 1 - dt * .25; } ball.pos.addScaledVector(ball.vel, dt);
    const g = groundY(ball.pos.x, ball.pos.z) + .1;
    if (ball.pos.y < g) { ball.pos.y = g; if (Math.abs(ball.vel.y) > 1.2) { ball.vel.y *= -.42; Snd.fx('bounce'); } else ball.vel.y = 0; ball.vel.x *= .72; ball.vel.z *= .72; }
    const r = Math.hypot(ball.pos.x, ball.pos.z); if (r > MEADOW_R) { ball.pos.x *= MEADOW_R / r; ball.pos.z *= MEADOW_R / r; ball.vel.x *= -.5; ball.vel.z *= -.5; }
    if (myPet && myPet.mode !== 'fetch' && myPet.mode !== 'return') { ball.idle += dt; if (ball.idle > 3) ball.mesh.visible = false; }
  }
  ball.mesh.position.copy(ball.pos); discMesh.position.copy(ball.pos); discMesh.visible = ball.mesh.visible && ball.kind === 'disc'; if (discMesh.visible) { ball.mesh.visible = true; ball.mesh.scale.setScalar(.0001); discMesh.rotation.y += .3; } else ball.mesh.scale.setScalar(.11);
}

/* ---------------- 걷는 방법 안내 (처음 한 번, v3.21.1) ----------------
   컴퓨터: 방향키(또는 W·A·S·D) · 왼쪽 원을 마우스로 끌기 · 화면 끌어 둘러보기 · 휠. 휴대폰: 왼쪽 원 밀기 · 화면 밀어 둘러보기.
   실제로 되는 조작만 적습니다. 걷기 시작하면 잠시 뒤 스스로 사라집니다. */
const HOWTO_KEY = 'everwalk-howto-v1';
let howtoEl = null, howtoT = 0;
const isTouch = () => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
function howtoClose() { if (!howtoEl) return; const el = howtoEl; howtoEl = null; clearTimeout(howtoT); try { localStorage.setItem(HOWTO_KEY, '1'); } catch (e) { } el.classList.add('out'); setTimeout(() => el.remove(), 500); }
function howtoMoved() { if (howtoEl && !howtoT) howtoT = setTimeout(howtoClose, 2600); }
function howtoShow() {
  if (REC || howtoEl) return; const touch = isTouch();
  if (!touch) $('#hint').textContent = '방향키로 함께 걷습니다 · Enter 로 모두에게 말하기';
  try { if (localStorage.getItem(HOWTO_KEY)) return; } catch (e) { }
  const item = (pic, txt) => `<div class="hwItem"><div class="hwPic" aria-hidden="true">${pic}</div><span>${txt}</span></div>`;
  const keys = '<div class="hwKeys"><i class="k1">↑</i><i class="k2">←</i><i class="k3">↓</i><i class="k4">→</i></div>', joyP = '<div class="hwJoy"><i></i></div>', dragP = '<div class="hwDrag"><i></i></div>';
  const el = document.createElement('div'); el.id = 'howto'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '걷는 방법');
  el.innerHTML = '<b>이렇게 걷습니다</b><div class="hwRow">'
    + (touch ? item(joyP, '왼쪽 아래 원을 밀면 그쪽으로 걷습니다') + item(dragP, '화면을 밀면 둘레를 둘러봅니다')
      : item(keys, '방향키(또는 W·A·S·D)로 걷습니다') + item(joyP, '왼쪽 아래 원을 마우스로 끌어도 걷습니다') + item(dragP, '화면을 끌면 둘러보고, 휠을 굴리면 가까이·멀리 봅니다'))
    + '</div><button type="button" class="btn primary">알겠습니다</button>';
  el.querySelector('button').onclick = e => { e.stopPropagation(); howtoClose(); };
  $('#hud').appendChild(el); howtoEl = el; $('#hint').style.opacity = 0;
}

/* ---------------- 홈 화면에 추가 · 즐겨찾기 안내 ----------------
   기기를 읽어 알맞은 방법만 보여 줍니다: 안드로이드(바로 추가 또는 메뉴) · 아이폰(공유 → 홈 화면에 추가) · 컴퓨터(Ctrl+D / ⌘+D) · 앱 안 브라우저(먼저 다른 브라우저로 열기).
   위쪽 ＋ 단추로 언제든 열고, 스스로 뜨는 것은 이 기기에서 한 번뿐입니다. 이미 홈 화면에서 연 경우에는 보이지 않습니다. */
const A2_KEY = 'everwalk-a2hs-v1'; let a2Prompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); a2Prompt = e; });
addEventListener('appinstalled', () => { try { localStorage.setItem(A2_KEY, 'done'); } catch (e) { } a2Hide(); });
const a2 = (() => {
  const ua = navigator.userAgent || '', ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  let standalone = false; try { standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { }
  return { ios, android, mac: /Macintosh|Mac OS X/.test(ua) && !ios, inapp: /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|NAVER\(inapp|DaumApps|BAND\//i.test(ua), mobile: ios || android || isTouch(), standalone };
})();
const a2Word = a2.mobile ? '홈 화면에 추가' : '즐겨찾기에 추가';
function a2Hide() { const b = $('#a2Btn'), l = $('#a2Intro'); if (b) b.remove(); if (l) { const p = l.previousSibling; if (p && p.nodeType === 3) p.remove(); l.remove(); } }
function openA2hs() {
  const ico = '/pet/everwalk/icons/icon-192.png', step = (...a) => '<div class="a2How" aria-hidden="true">' + a.join('<em>›</em>') + '</div>';
  const shareI = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/></svg>', done = `<span><img src="${ico}" alt="">Everwalk</span>`;
  let how, txt, btns = [['닫기', null]];
  if (a2.inapp) { how = step('<span>⋮ 메뉴</span>', '<span class="go">다른 브라우저로 열기</span>', '<span>홈 화면에 추가</span>'); txt = '지금은 다른 앱 안의 화면으로 보고 계셔서 바로 추가할 수 없습니다. 오른쪽 위 메뉴에서 다른 브라우저로 연 뒤, 그 화면에서 다시 이 단추를 누르시길 바랍니다.'; }
  else if (a2.android && a2Prompt) { how = step('<span class="go">홈 화면에 추가</span>', done); txt = '아래 단추를 누르면 홈 화면에 Everwalk 아이콘이 생깁니다. 아이콘을 누르면 바로 들판이 열립니다.'; btns = [['닫기', null], ['홈 화면에 추가', 'add', true]]; }
  else if (a2.android) { how = step('<span>⋮ 메뉴</span>', '<span class="go">홈 화면에 추가</span>', done); txt = '브라우저 오른쪽 위의 메뉴를 누른 뒤 「홈 화면에 추가」를 고르시길 바랍니다.'; }
  else if (a2.ios) { how = step(`<span>${shareI} 공유</span>`, '<span class="go">홈 화면에 추가</span>', done); txt = '화면 아래(또는 위)의 공유 단추를 누른 뒤 「홈 화면에 추가」를 고르시길 바랍니다.'; }
  else { how = step(`<span class="k">${a2.mac ? '⌘' : 'Ctrl'}</span> + <span class="k k2">D</span>`, '<span>즐겨찾기</span>'); txt = '키보드에서 ' + (a2.mac ? '⌘(Cmd)' : 'Ctrl') + ' 과 D 를 함께 누르면 지금 화면이 즐겨찾기에 추가됩니다.'; if (a2Prompt) { txt += ' 「앱처럼 설치」를 누르면 바탕 화면에서 바로 열 수도 있습니다.'; btns = [['닫기', null], ['앱처럼 설치', 'add', true]]; } }
  dialog(a2Word, `<div id="a2Box"><img class="a2I" src="${ico}" alt="Everwalk 아이콘"><p><b>Rainbow Meadow by Everwalk</b></p>${how}<p class="gnote">${txt}</p></div>`, btns).then(v => {
    if (v !== 'add' || !a2Prompt) return; const p = a2Prompt; a2Prompt = null; try { p.prompt(); } catch (e) { }
  });
  try { if (!localStorage.getItem(A2_KEY)) localStorage.setItem(A2_KEY, 'shown'); } catch (e) { }
}
function a2Auto() {
  if (REC || a2.standalone || state !== 'walk') return; try { if (localStorage.getItem(A2_KEY)) return; } catch (e) { return; }
  if (!$('#dialog').classList.contains('hidden') || playing() || howtoEl) { setTimeout(a2Auto, 20000); return; }
  openA2hs();
}
if (a2.standalone) a2Hide(); else { const b = $('#a2Btn'), l = $('#a2Intro'); if (b) { b.setAttribute('aria-label', a2Word); b.title = a2Word; b.onclick = e => { e.stopPropagation(); openA2hs(); }; } if (l) { l.textContent = a2Word; l.onclick = e => { e.preventDefault(); openA2hs(); }; } }

/* ---------------- 행동 단추 ---------------- */
function setBusy(b) { document.querySelectorAll('#actions button').forEach(x => { if (x.dataset.a !== 'talk') x.disabled = b; }); }
function act(a) {
  if (state !== 'walk' || !myPet) return; Snd.init();
  warmAdd(a === 'call' ? 1 : a === 'ball' || a === 'pet' ? 2 : 0);
  if (a === 'ball') {
    const fx = Math.sin(player.head), fz = Math.cos(player.head), p = rand(8, 10.5);
    ball.pos.set(player.pos.x + fx * .4, player.pos.y + 1.4, player.pos.z + fz * .4); ball.vel.set(fx * p, 5.8, fz * p); ball.held = false; ball.idle = 0; ball.mesh.visible = true; ball.kind = 'ball';
    myPet.mode = 'fetch'; myPet.sitting = false; player.m.arms[1].rotation.x = -2.2; setBusy(true); Snd.fx('throw');
  } else if (a === 'pet') { myPet.sitting = false; myPet.after = 'pet'; myPet.mode = 'come'; setBusy(true); }
  else if (a === 'call') { const n = P.pet.name || '아가'; showMyMsg(n + (jong(n) ? '아' : '야') + '~', 3500); myPet.after = null; myPet.mode = 'come'; myPet.sitting = false; myPet.hop(2.6); Snd.fx('call'); setTimeout(() => petSay(pickLine('call', EW.EVENTS.call), 3200), 900); }
  else if (a === 'talk') openChat();
  else if (a === 'play') openPlay();
}
document.querySelectorAll('#actions button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); act(b.dataset.a); }));
function showMyMsg(t, ms = 8000) { myMsg = t; myMsgT = performance.now() + ms; }

/* ---------------- 함께 하기 ---------------- */
const ACT_ICON = {
  snack: '<path d="M7 9a2 2 0 1 1 2-3l6 6a2 2 0 1 1 3 2 2 2 0 1 1-2 3l-6-6a2 2 0 1 1-3-2z"/>',
  hunt: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  tug: '<path d="M3 12c3-3 6 3 9 0s6 3 9 0"/><circle cx="3" cy="12" r="1.5"/><circle cx="21" cy="12" r="1.5"/>',
  disc: '<ellipse cx="12" cy="12" rx="8" ry="3.5"/><ellipse cx="12" cy="12" rx="3" ry="1.2"/>',
  call: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9l3-2M17 12h4M17 15l3 2"/>',
  sit: '<path d="M7 20v-5l3-3V7a3 3 0 0 1 6 0v6l2 2v5"/>',
  paw: '<circle cx="7.5" cy="9" r="1.7"/><circle cx="12" cy="6.5" r="1.7"/><circle cx="16.5" cy="9" r="1.7"/><path d="M8.5 16c0-2.5 1.6-4 3.5-4s3.5 1.5 3.5 4-1.6 2.5-3.5 2.5-3.5 0-3.5-2.5z"/>',
  down: '<path d="M3 18h18M5 18c0-3 3-5 6-5h5l3 3"/>',
  spin: '<path d="M20 12a8 8 0 1 1-3-6.2M20 4v4h-4"/>',
  nap: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  water: '<path d="M4 13h16l-2 6H6z"/><path d="M12 3c2 3 3 4 3 5a3 3 0 0 1-6 0c0-1 1-2 3-5z"/>',
  chase: '<path d="M12 12c-3-6-8-6-8-2s4 5 8 2zM12 12c3-6 8-6 8-2s-4 5-8 2z"/><path d="M12 8v10"/>',
  brush: '<path d="M4 20l7-7M10 6l8 8-3 3-8-8z"/>',
  photo: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l2-3h4l2 3"/>',
  tag: '<circle cx="8" cy="6" r="2"/><path d="M8 8l-2 6 3 2-1 5M8 8l3 4 3-1"/><circle cx="17" cy="9" r="1.6"/><path d="M17 11l-1 5 2 4"/>',
  belly: '<path d="M4 15c2-4 6-6 8-6s6 2 8 6"/><path d="M9 13c1 1 5 1 6 0"/>',
  wand: '<path d="M4 20L16 6"/><path d="M16 6c2 0 3 2 3 4-2 0-3-1-3-4z"/>',
  laser: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  box: '<path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v9"/>',
  tunnel: '<ellipse cx="6" cy="12" rx="3" ry="5"/><path d="M6 7h12a3 5 0 0 1 0 10H6"/>',
  binky: '<path d="M4 18c3-8 13-8 16 0"/><path d="M12 4v4M10 6h4"/>',
  wheel: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  dustbath: '<path d="M3 17c3-2 6 2 9 0s6 2 9 0"/><circle cx="8" cy="10" r="1"/><circle cx="13" cy="8" r="1"/><circle cx="17" cy="11" r="1"/>',
  dance: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>',
  perch: '<path d="M4 16h10l4-3"/><circle cx="10" cy="9" r="3"/><path d="M13 8l3-1"/>',
  sing: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>',
  flyaround: '<path d="M3 12c4-6 8-6 9 0 1-6 5-6 9 0"/><circle cx="12" cy="12" r="1"/>',
  bask: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M5 19l2-2"/>',
  finger: '<path d="M9 21v-8l-2-3a1.5 1.5 0 0 1 2.5-1.5L11 10V4a1.5 1.5 0 0 1 3 0v6"/><path d="M14 10h2a2 2 0 0 1 2 2v4c0 3-2 5-5 5"/>',
  bubbles: '<circle cx="8" cy="15" r="3"/><circle cx="15" cy="9" r="2.5"/><circle cx="17" cy="16" r="1.5"/>'
};
const ACTS = [['snack', '간식 주기'], ['hunt', '간식 찾기'], ['tug', '터그 놀이'], ['disc', '원반 던지기'], ['call', '이름 부르기'], ['sit', '앉아'], ['paw', '손'], ['down', '엎드려'], ['spin', '돌아'], ['nap', '낮잠'], ['water', '물 마시기'], ['chase', '나비 쫓기'], ['brush', '빗질'], ['photo', '사진 찍기']];
$('#playClose').addEventListener('click', () => $('#playSheet').classList.add('hidden'));
function buildPlayGrid() {
  const g = $('#playGrid'); g.innerHTML = '';
  playList().forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ACT_ICON[k] || ACT_ICON.paw}</svg>${esc(EW.PLAY_NAME[k])}`; b.onclick = () => doAct(k); g.appendChild(b); });
}
function openPlay() { buildPlayGrid(); $('#chat').classList.add('hidden'); $('#snackBox').classList.add('hidden'); $('#playGrid').classList.remove('hidden'); $('#playTitle').textContent = (P.pet.name || '우리 아이') + (jong(P.pet.name || '이') ? '과' : '와') + ' 무엇을 할까요?'; $('#playSheet').classList.remove('hidden'); }
const closePlay = () => $('#playSheet').classList.add('hidden');
const petReady = () => myPet && !['fetch', 'return', 'tug', 'eat', 'sniff', 'play'].includes(myPet.mode);
let snapNow = false, tug = null, hunt = null, bowl = null, zzT = 0, held = null;
function clearPose(d) { d.paw = d.down = d.sleep = false; d.look = 0; d.tilt = 0; d.sitting = false; }
function backToFollow(d) { clearPose(d); d.mode = 'follow'; setBusy(false); }
function comeFor(after) { const d = myPet; clearPose(d); d.after = after; d.mode = 'come'; setBusy(true); }
function doAct(k) {
  if (state !== 'walk' || !myPet) return; Snd.init();
  if (k === 'snack') { showSnacks(); return; }
  closePlay(); if (k !== 'call') warmAdd(2);
  if (k === 'photo') { snapNow = true; Snd.fx('photo'); setTimeout(() => petSay(pickLine('ph', EW.EVENTS.photo), 3500), 600); return; }
  if (!petReady() && k !== 'call') { toast('지금 하고 있는 놀이가 끝나면 다시 눌러 주시길 바랍니다.'); return; }
  if (k === 'call') { act('call'); return; }
  if (k === 'disc') {
    const fx = Math.sin(player.head), fz = Math.cos(player.head), p = rand(10, 12.5);
    ball.pos.set(player.pos.x + fx * .4, player.pos.y + 1.2, player.pos.z + fz * .4); ball.vel.set(fx * p, 3, fz * p); ball.held = false; ball.idle = 0; ball.mesh.visible = true; ball.kind = 'disc';
    clearPose(myPet); myPet.mode = 'fetch'; player.m.arms[1].rotation.x = -1.6; setBusy(true); Snd.fx('disc'); return;
  }
  if (k === 'hunt') { Snd.fx('hunt'); startHunt(); return; }
  if (PLAYS[k]) { Snd.fx(k); if (k === 'belly') { PLAYS.belly(); return; } PLAYS[k](); return; }
  if (k === 'water') { Snd.fx('water'); placeBowl(); return; }
  if (k === 'chase') { const b = butterflies.slice().sort((a, c) => a.g.position.distanceTo(myPet.pos) - c.g.position.distanceTo(myPet.pos))[0]; Snd.fx('chase'); clearPose(myPet); Object.assign(myPet, { mode: 'chase', target: b, timer: 5.5 }); petSay(pickLine('ch', EW.EVENTS.chase), 3000); return; }
  if (['sit', 'paw', 'down', 'spin'].includes(k)) { myPet.trick = k; comeFor('trick'); return; }
  comeFor(k);   // tug · nap · brush
}
function snackList() { const sp = P.pet.sp; const l = (EW.SNACKS[sp] || EW.SNACKS.dog).slice(); const fav = (P.talk.snack || '').trim(); return { fav, list: fav ? l.filter(x => x !== fav) : l }; }
function showSnacks() {
  const { fav, list } = snackList(), box = $('#snackChips'); box.innerHTML = '';
  $('#playGrid').classList.add('hidden'); $('#snackBox').classList.remove('hidden'); $('#playTitle').textContent = '간식 주기';
  const addChip = (name, isFav) => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = isFav ? '좋아하던 ' + name : name; if (isFav) b.setAttribute('aria-pressed', 'true'); b.onclick = () => { closePlay(); giveSnack(name, isFav); }; box.appendChild(b); };
  if (fav) addChip(fav, true); list.forEach(n => addChip(n, false));
}
function snackMesh(name) {
  const col = EW.SNACK_COL[name] || '#d9a35a', g = new THREE.Group(), m = std(col, .55);
  add(g, SPH, m, [0, 0, 0], [.07, .05, .1]); add(g, SPH, m, [0, 0, .08], .05); add(g, SPH, m, [0, 0, -.08], .05);
  scene.add(g); return g;
}
function giveSnack(name, fav) {
  if (!petReady()) { toast('지금 하고 있는 놀이가 끝나면 다시 눌러 주시길 바랍니다.'); return; }
  warmAdd(2); if (held) scene.remove(held); held = snackMesh(name); held.userData = { name, fav: fav || name === P.talk.snack };
  comeFor('eat');
}
function arrive(d) {
  const a = d.after;
  if (a === 'pet') { Snd.fx('pet'); stat('pet'); d.mode = 'pet'; petT = 2.8; petSay(pickLine('pet', EW.EVENTS.pet), 3500); }
  else if (a === 'talk') d.mode = 'listen';
  else if (a === 'eat') { Snd.fx('eat'); d.mode = 'eat'; d.timer = 2.6; }
  else if (a === 'trick') { Snd.fx(d.trick === 'spin' ? 'spin' : 'trick'); d.mode = 'trick'; d.timer = d.trick === 'spin' ? 1.4 : 2.8; d.sitting = d.trick === 'sit' || d.trick === 'paw'; d.paw = d.trick === 'paw'; d.down = d.trick === 'down'; if (d.trick !== 'spin') petSay(pickLine('tr' + d.trick, EW.EVENTS[d.trick]), 3200); if (d.trick === 'paw' && kind() !== 'quad') d.hop(2.4); }
  else if (a === 'nap') { Snd.fx('nap'); d.mode = 'nap'; d.timer = 9; d.down = true; d.sleep = true; petSay(pickLine('nap', EW.EVENTS.nap), 3500); }
  else if (a === 'brush') { Snd.fx('brush'); d.mode = 'brush'; d.timer = 3.4; d.sitting = true; petSay(pickLine('br', EW.EVENTS.brush), 3500); }
  else if (a === 'tug') { Snd.fx('tug'); startTug(d); }
  else { d.mode = 'joy'; d.timer = 1.8; setBusy(false); }
}
function actThink(d, dt, px, pz) {
  d.timer -= dt;
  const faceP = () => { d.steer(d.pos.x, d.pos.z, 0, dt); d.face(px, pz, dt); player.head = turn(player.head, Math.atan2(d.pos.x - px, d.pos.z - pz), dt * 5); };
  switch (d.mode) {
    case 'eat': {
      faceP(); d.sitting = true; d.happy = .5; d.look = .25 + Math.max(0, Math.sin(d.t * 9)) * .25;
      if (held) { const m = new THREE.Vector3(); d.m.mouth.getWorldPosition(m); held.position.lerp(m, .2); held.scale.setScalar(Math.max(.05, d.timer / 2.6)); }
      if (Math.random() < dt * 3) heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z);
      if (d.timer < 0) { const h = held; held = null; if (h) scene.remove(h); const nm = h ? h.userData.name : '간식'; petSay(h && h.userData.fav ? pickLine('fav', EW.EVENTS.fav, nm) : pickLine('sn', EW.EVENTS.snack, nm), 4200); Snd.sparkle(); d.hop(2.4); backToFollow(d); }
      break; }
    case 'trick': {
      faceP();
      if (d.trick === 'spin') { d.head += dt * 7; if (d.timer < 0) { d.head = Math.atan2(px - d.pos.x, pz - d.pos.z); petSay(pickLine('trspin', EW.EVENTS.spin), 3000); heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z); backToFollow(d); } break; }
      if (d.timer < 0) { heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z); d.happy = 1.5; backToFollow(d); }
      break; }
    case 'nap': {
      d.steer(d.pos.x, d.pos.z, 0, dt); zzT -= dt;
      if (zzT < 0) { zzT = 1.1; _v.set(d.pos.x, d.pos.y + d.m.labelH * .8, d.pos.z).project(camera); if (_v.z < 1) { const z = document.createElement('div'); z.className = 'zz'; z.textContent = 'z'; z.style.setProperty('--p', `translate(${(_v.x * .5 + .5) * W + rand(0, 20)}px,${(-_v.y * .5 + .5) * H}px)`); fxLayer.appendChild(z); setTimeout(() => z.remove(), 2100); } }
      if (d.timer < 0 || player.spd > .6) { petSay(pickLine('wk', EW.EVENTS.wake), 3500); backToFollow(d); }
      break; }
    case 'brush': {
      faceP(); d.happy = .5; player.m.arms[1].rotation.x = -1.0 + Math.sin(player.t * 9) * .4;
      if (Math.random() < dt * 5) heart(d.pos.x + rand(-.2, .2), d.pos.y + d.m.labelH * .7, d.pos.z + rand(-.2, .2));
      if (d.timer < 0) backToFollow(d);
      break; }
    case 'tug': tugThink(d, dt, px, pz); break;
    case 'sniff': huntThink(d, dt); break;
    case 'drinkGo': { const dd = d.steer(bowl.position.x, bowl.position.z, d.maxS * .8, dt, .3 + d.m.size * .35); if (dd < .45 + d.m.size * .35) { d.mode = 'drink'; d.timer = 3.2; } break; }
    case 'drink': {
      d.steer(d.pos.x, d.pos.z, 0, dt); d.face(bowl.position.x, bowl.position.z, dt); d.look = .7 + Math.sin(d.t * 12) * .08;
      if (d.timer < 0) { petSay(pickLine('wa', EW.EVENTS.water), 3200); const b = bowl; setTimeout(() => scene.remove(b), 1500); bowl = null; backToFollow(d); }
      break; }
    case 'chase': {
      const b = d.target; const dd = d.steer(b.g.position.x, b.g.position.z, d.maxS, dt, .2); if (dd < 1.2 && Math.random() < dt * 3) d.hop(3.2); d.happy = .3;
      if (d.timer < 0) { petSay(pickLine('ch2', EW.EVENTS.chase), 3000); backToFollow(d); }
      break; }
  }
}
/* 터그 놀이 */
let rope = null;
function endTug() { if (rope) { scene.remove(rope); rope = null; } tug = null; $('#tugUI').classList.add('hidden'); }
function startTug(d) {
  tug = { p: .5, t: 9 }; d.mode = 'tug';
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  rope = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xd9653a })); scene.add(rope);
  $('#tugUI').classList.remove('hidden');
}
$('#tugBtn').addEventListener('click', () => { if (tug) { tug.p = Math.min(1, tug.p + .075); myPet && (myPet.tilt = .3); Snd.bell(440 + tug.p * 400, .015); } });
function tugThink(d, dt, px, pz) {
  tug.t -= dt; tug.p = Math.max(0, tug.p - dt * .1);
  const h = player.head, dist = 1.2 + (.5 - tug.p) * .6, tx = px + Math.sin(h) * dist, tz = pz + Math.cos(h) * dist;
  d.pos.x = lerp(d.pos.x, tx, Math.min(1, dt * 6)); d.pos.z = lerp(d.pos.z, tz, Math.min(1, dt * 6)); d.spd = 0;
  d.face(px, pz, dt); d.look = .15; d.tilt = Math.sin(d.t * 16) * .25; d.happy = .5;
  player.m.arms[1].rotation.x = -1.3; player.m.arms[0].rotation.x = -1.1;
  $('#tugFill').style.width = (tug.p * 100).toFixed(0) + '%';
  const a = new THREE.Vector3(), b = new THREE.Vector3(); player.m.arms[1].children[1].getWorldPosition(a); d.m.mouth.getWorldPosition(b);
  rope.geometry.setFromPoints([a, b]);
  if (tug.p >= 1 || tug.p <= 0 || tug.t < 0) {
    const win = tug.p < .5; endTug();
    petSay(pickLine(win ? 'tw' : 'tl', win ? EW.EVENTS.tugWin : EW.EVENTS.tugLose), 3800); Snd.sparkle(); d.mode = 'joy'; d.timer = 1.8; clearPose(d); setBusy(false);
  }
}
/* 간식 찾기 */
function startHunt() {
  if (hunt) hunt.items.forEach(i => scene.remove(i.g));
  const name = (P.talk.snack || '').trim() || snackList().list[0], items = [];
  for (let i = 0; i < 5; i++) {
    let x, z, tries = 0; do { const a = Math.random() * TAU, r = rand(5, 16); x = player.pos.x + Math.cos(a) * r; z = player.pos.z + Math.sin(a) * r; tries++; } while (tries < 20 && Math.hypot(x, z) > MEADOW_R - 2);
    const g = snackMesh(name); g.position.set(x, terrain(x, z) + .08, z);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0b0, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); gl.scale.setScalar(.7); g.add(gl);
    items.push({ g, found: false });
  }
  hunt = { items, name, n: 0 };
  $('#treatN').textContent = '0'; $('#treatT').textContent = items.length; $('#treatPill').classList.remove('hidden');
  clearPose(myPet); myPet.mode = 'sniff'; petSay(pickLine('hu', EW.EVENTS.hunt), 3200); toast('들판에 숨은 ' + name + ' 5개를 찾아 주시길 바랍니다. 아이가 냄새로 알려 줍니다.', 4200);
}
function huntThink(d, dt) {
  const left = hunt.items.filter(i => !i.found); if (!left.length) return;
  const t = left.sort((a, b) => a.g.position.distanceTo(player.pos) - b.g.position.distanceTo(player.pos))[0];
  const dd = d.steer(t.g.position.x, t.g.position.z, d.maxS * .7, dt, .7);
  d.look = dd < 1.2 ? .35 : .2;
  if (dd < 1) { d.sitting = true; d.face(t.g.position.x, t.g.position.z, dt); if (Math.random() < dt * .8) d.hop(2.2); }
}
function placeBowl() {
  if (!petReady()) return;
  const fx = Math.sin(player.head), fz = Math.cos(player.head), x = player.pos.x + fx * 1.3, z = player.pos.z + fz * 1.3;
  if (bowl) scene.remove(bowl);
  bowl = new THREE.Group(); add(bowl, new THREE.CylinderGeometry(.17, .13, .08, 24), std('#9cc7f0', .4), [0, .04, 0]); add(bowl, new THREE.CylinderGeometry(.15, .15, .01, 24), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: .05, transparent: true, opacity: .8 }), [0, .075, 0]);
  bowl.position.set(x, terrain(x, z), z); scene.add(bowl);
  clearPose(myPet); myPet.mode = 'drinkGo'; setBusy(true);
}
function tickActs(dt) {
  if (hunt) {
    let got = 0;
    hunt.items.forEach(i => { if (i.found) { got++; return; } i.g.rotation.y += dt * 1.5; i.g.position.y = terrain(i.g.position.x, i.g.position.z) + .1 + Math.sin(elapsed * 3 + i.g.position.x) * .03;
      if (Math.hypot(i.g.position.x - player.pos.x, i.g.position.z - player.pos.z) < 1.3) { i.found = true; scene.remove(i.g); got++; Snd.bell(988, .04); heart(player.pos.x, player.pos.y + 1.6, player.pos.z); toast(hunt.name + (jong(hunt.name) ? '을' : '를') + ' 찾았습니다 (' + got + '/' + hunt.items.length + ')'); } });
    $('#treatN').textContent = got;
    if (got === hunt.items.length) {
      const name = hunt.name; hunt = null; setTimeout(() => $('#treatPill').classList.add('hidden'), 2500); starEarn(10, '간식 찾기'); stat('hunt');
      petSay(pickLine('hd', EW.EVENTS.huntDone), 3200); clearPose(myPet); myPet.mode = 'follow';
      setTimeout(() => { if (petReady()) giveSnack(name, name === P.talk.snack); }, 2600);
    }
  }
}
function takePhoto() {
  let url = ''; try { url = canvas.toDataURL('image/jpeg', .92); } catch (e) { }
  if (!url) { toast('사진을 만들지 못했습니다. 다시 눌러 주시길 바랍니다.'); return; }
  dialog('오늘의 사진', `<img id="photoImg" alt="들판에서 찍은 사진" src="${url}"><p style="margin:8px 0 0">사진을 길게 누르면 휴대폰에 저장할 수 있습니다. 사진은 어디에도 올라가지 않습니다.</p>`, [['닫기', true, true]]);
}

/* ---------------- 프로필 카드 · 누르기 · 쓰다듬기 ---------------- */
const SPN = k => (EW.SPECIES[k] || EW.SPECIES.dog).n;
const GENDER = { m: '남아', f: '여아', u: '모름' };
function fmtD(d) { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+y}년 ${+m}월 ${+dd}일`; }
function yearsBetween(a, b) { if (!a || !b) return null; const x = new Date(a), y = new Date(b); const n = (y - x) / (365.25 * 864e5); return n > 0 ? n : null; }
function cardHTML(c, owner, photoUrl) {
  const k = c.card || {}, tags = (k.ps || []).map(t => `<span>${esc(t)}</span>`).join('');
  const meta = [SPN(c.sp), c.br && c.br !== SPN(c.sp) ? c.br : '', GENDER[k.g] || ''].filter(Boolean).map(esc).join(' · ');
  const lines = [];
  if (k.b) lines.push('태어난 날 ' + fmtD(k.b));
  if (k.f) lines.push('가족이 된 날 ' + fmtD(k.f));
  if (k.r) lines.push('무지개 다리를 건넌 날 ' + fmtD(k.r));
  lines.push(...ageLines(c));
  const yrs = yearsBetween(k.f || k.b, k.r); if (yrs) lines.push('함께한 시간 약 ' + (yrs >= 1 ? Math.round(yrs) + '년' : Math.max(1, Math.round(yrs * 12)) + '개월'));
  return `<div class="pcard">${photoUrl ? `<img class="ph" alt="${esc(c.name || '')} 사진" src="${photoUrl}">` : `<div class="ph" id="cardPh" style="display:${c.hasPhoto ? 'block' : 'none'}"></div>`}
    <div><div class="nm">${esc(c.name || '이름 없는 아이')}</div><div class="meta">${meta}${owner ? ' · 보호자 ' + esc(owner) : ''}</div></div>
    ${lines.length ? `<div class="meta">${lines.map(esc).join('<br>')}</div>` : ''}
    ${tags ? `<div class="tags">${tags}</div>` : ''}
    ${k.lk ? `<div class="meta">좋아하던 것 · ${esc(k.lk)}</div>` : ''}
    ${k.in ? `<div class="intro">${esc(k.in)}</div>` : ''}</div>`;
}
async function showCard(pet) {
  const o = pet.owner || { kind: 'npc' };
  const c = o.kind === 'npc' ? Object.assign({}, pet.cfg, { name: '들판 친구', card: { in: '먼저 무지개 다리를 건너 이 들판에 와 있는 아이입니다.' } }) : pet.cfg;
  const isMine = o.kind === 'mine', pub = o.kind === 'remote' ? o.fp : o.kind === 'public' ? o.pid : null, fr = pub ? friendOf(pub) : null;
  const btns = [['닫기', 'close']];
  if (social.ready && pub && pub !== myFp()) btns.push(fr && fr.status === 'accepted' ? ['선물하기', 'gift'] : fr && fr.mine ? ['친구 요청 보냄', 'close'] : [fr ? '친구 수락' : '보호자와 친구 맺기', 'friend']);
  btns.push([isMine ? '쓰다듬기' : '쓰다듬어 주기', 'pat', true]);
  const p = dialog(isMine ? '우리 아이' : o.kind === 'cg' ? '함께 돌보는 아이' : '아이 프로필', cardHTML(c, isMine ? '' : o.nick, isMine ? c.photo : null), btns);
  if (!isMine && c.hasPhoto && o.pid && sb) {
    sb.rpc('everwalk_public_photo', { p_pid: o.pid, p_idx: o.idx || 0 }).then(({ data }) => { const el = document.getElementById('cardPh'); if (el && typeof data === 'string' && data.startsWith('data:image/jpeg;base64,')) { const im = document.createElement('img'); im.className = 'ph'; im.alt = (c.name || '') + ' 사진'; im.src = data; el.replaceWith(im); } }).catch(() => { });
  }
  const v = await p;
  if (v === 'pat') patPet(pet);
  if (v === 'friend') { if (fr && !fr.mine) respondFriend(fr, true); else addFriend(pub, o.nick || '보호자'); }
  if (v === 'gift') openGift(fr, o.idx || 0);
}
function patPet(pet) {
  if (state !== 'walk') return;
  const o = pet.owner || { kind: 'npc' };
  if (o.kind === 'mine') { if (pet !== myPet) switchPet(myPets.indexOf(pet)); act('pet'); return; }
  if (o.kind === 'cg' && Math.hypot(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z) > 5) { pet.mode = 'follow'; }
  const dd = Math.hypot(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z);
  if (dd > 5) { toast('조금 더 가까이 가서 쓰다듬어 주시길 바랍니다.'); return; }
  warmAdd(1);
  player.head = Math.atan2(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z); player.m.arms[1].rotation.x = -1.2;
  pet.face(player.pos.x, player.pos.z, 1); pet.sitting = true; pet.happy = 3; pet.hop(2.4);
  for (let i = 0; i < 5; i++) setTimeout(() => heart(pet.pos.x, pet.pos.y + pet.m.labelH, pet.pos.z), i * 180);
  floatLine(pet, pickLine('pat', EW.EVENTS.patted)); Snd.bell(880, .03);
  if (pet.mode === 'go' || pet.mode === 'idle' || pet.mode === 'greet') { pet.mode = 'greet'; pet.greetA = Math.atan2(pet.pos.x - player.pos.x, pet.pos.z - player.pos.z); pet.timer = 5; }
  if (o.kind === 'remote' && chanReady) chan.send({ type: 'broadcast', event: 'pat', payload: { id: myId, to: o.rid, pi: o.idx || 0, n: P.me.nick } }).catch(() => { });
}
function floatLine(pet, text) {
  const el = mkLabel(); el.innerHTML = `<div class="bubble pet">${esc(text)}</div>`; const until = performance.now() + 4500;
  floaters.push({ el, pet, until });
}
const floaters = [];
function tickFloaters(now) { for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; if (now > f.until || !f.pet.visible) { f.el.remove(); floaters.splice(i, 1); continue; } place(f.el, f.pet.pos.x, f.pet.pos.y + f.pet.m.labelH + .5, f.pet.pos.z); } }
/* 누르기: 끌기가 아니라 짧게 누르면 아이를 찾음 */
const raycaster = new THREE.Raycaster(), _ndc = new THREE.Vector2();
let tapStart = null;
canvas.addEventListener('pointerdown', e => { tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!tapStart || state !== 'walk') return; const moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y), dt = performance.now() - tapStart.t; tapStart = null;
  if (moved > 10 || dt > 450) return;
  const all = [...myPets, ...cgPets, ...publicPets, ...npcs]; for (const r of remotes.values()) all.push(...r.pets);
  const roots = all.filter(d => d.visible !== false && d.m.root.visible).map(d => d.m.root);
  for (const r of remotes.values()) if (r.person && r.person.m.root.visible) roots.push(r.person.m.root);
  for (const L of skyLan) roots.push(L.g);
  _ndc.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); raycaster.setFromCamera(_ndc, camera);
  const hit = raycaster.intersectObjects(roots, true)[0]; if (!hit) return;
  let o = hit.object; while (o && !(o.userData && (o.userData.petRef || o.userData.remoteRef || o.userData.lanRef))) o = o.parent;
  if (o && o.userData.lanRef) { showLantern(o.userData.lanRef); return; }
  if (o && o.userData.remoteRef) showPerson(o.userData.remoteRef); else if (o) showCard(o.userData.petRef);
});
/* 프로필 카드 입력 */
function buildCardUI() {
  const c = P.pet.card || (P.pet.card = { g: '', b: '', f: '', r: '', ps: [], lk: '', in: '' });
  chips($('#gender'), [['m', '남아'], ['f', '여아'], ['u', '모름']], v => c.g === v, v => { c.g = v; saveLocal(); });
  chips($('#persona'), EW.PERSONA.map(x => [x, x]), v => (c.ps || []).includes(v), v => { const set = new Set(c.ps || []); set.has(v) ? set.delete(v) : set.size < 6 && set.add(v); c.ps = [...set]; saveLocal(); }, true);
  $('#dBirth').value = c.b || ''; $('#dFamily').value = c.f || ''; $('#dRainbow').value = c.r || ''; setTimeout(updAgeLine, 0); $('#likes').value = c.lk || ''; $('#intro').value = c.in || '';
  const pv = $('#photoPrev'); if (P.pet.photo) { pv.src = P.pet.photo; pv.classList.remove('hidden'); $('#photoDel').classList.remove('hidden'); } else { pv.classList.add('hidden'); pv.removeAttribute('src'); $('#photoDel').classList.add('hidden'); }
  $('#isPublic').checked = !!P.isPublic;
}
[['#dBirth', 'b'], ['#dFamily', 'f'], ['#dRainbow', 'r']].forEach(([id, k]) => $(id).addEventListener('change', () => setTimeout(updAgeLine, 0)));
[['#dBirth', 'b'], ['#dFamily', 'f'], ['#dRainbow', 'r']].forEach(([id, k]) => $(id).addEventListener('change', e => { P.pet.card = P.pet.card || {}; P.pet.card[k] = /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) ? e.target.value : ''; saveLocal(); }));
$('#likes').addEventListener('input', e => { P.pet.card = P.pet.card || {}; P.pet.card.lk = e.target.value.slice(0, 40); saveLocal(); });
$('#intro').addEventListener('input', e => { P.pet.card = P.pet.card || {}; P.pet.card.in = e.target.value.slice(0, 100); saveLocal(); });
$('#isPublic').addEventListener('change', e => { P.isPublic = e.target.checked; saveLocal(); if (P.isPublic && !session) toast('「저장하기」로 계정에 저장해야 들판에 늘 보입니다.', 4200); });
$('#photoDel').addEventListener('click', () => { delete P.pet.photo; P.pet.hasPhoto = false; buildCardUI(); saveLocal(); });
$('#photoIn').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\//.test(f.type)) { toast('사진 파일을 골라 주시길 바랍니다.'); return; }
  try {
    const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode();
    const S = 360, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
    const m = Math.min(im.naturalWidth, im.naturalHeight), sx = (im.naturalWidth - m) / 2, sy = (im.naturalHeight - m) / 2;
    g.drawImage(im, sx, sy, m, m, 0, 0, S, S); URL.revokeObjectURL(url);
    let q = .8, out = cv.toDataURL('image/jpeg', q); while (out.length > 80000 && q > .4) { q -= .1; out = cv.toDataURL('image/jpeg', q); }
    P.pet.photo = out; P.pet.hasPhoto = true; buildCardUI(); saveLocal(); toast('사진을 넣었습니다. 기기에서 작게 줄였습니다.');
  } catch (err) { toast('사진을 열지 못했습니다. 다른 사진을 골라 주시길 바랍니다.'); }
});

/* ---------------- 들판에 늘 있는 아이들 (보호자가 켠 경우만) ---------------- */
const publicPets = [], publicLabels = [];
async function loadPublic() {
  if (!sb) return;
  let rows = [];
  try { const { data } = await sb.rpc('everwalk_public_pets', { p_limit: 30 }); rows = Array.isArray(data) ? data : []; } catch (e) { return; }
  publicPets.splice(0).forEach(d => d.remove()); publicLabels.splice(0).forEach(l => l.remove());
  let n = 0;
  for (const r of rows) {
    if (P.pid && r.pid === P.pid) continue; if (bad(r.nickname)) continue;
    const list = [r.pet].concat(r.pet && Array.isArray(r.pet.more) ? r.pet.more : []).slice(0, MAX_PETS);
    list.forEach((raw, i) => {
      if (n >= 24) return; const c = cleanPet(raw); if (bad(c.name)) return; if (c.card) { if (bad(c.card.lk)) c.card.lk = ''; if (bad(c.card.in)) c.card.in = ''; } c.hasPhoto = i < (r.photo_n || 0) && !!(raw && raw.hasPhoto !== false);
      const d = new Pet(c); d.owner = { kind: 'public', nick: String(r.nickname || '').slice(0, 14), pid: r.pid, idx: i };
      const a = Math.random() * TAU, rr = rand(12, 46); d.pos.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); d.mode = 'idle'; d.timer = rand(0, 3);
      publicPets.push(d); const l = mkLabel(); publicLabels.push(l); if (c.name) l.innerHTML = `<span class="ptag" style="opacity:.75">${esc(c.name)}</span>`; n++;
    });
  }
}
function tickPublic(dt) {
  const onlinePids = new Set(); for (const r of remotes.values()) if (r.pid) onlinePids.add(r.pid);
  publicPets.forEach((d, i) => {
    const off = onlinePids.has(d.owner.pid); d.setVisible(!off); if (off) { publicLabels[i].style.display = 'none'; return; }
    npcThink(d, dt); d.tick(dt);
    const far = Math.hypot(d.pos.x - camera.position.x, d.pos.z - camera.position.z) > 22;
    if (far || !(state === 'walk' || state === 'cross')) publicLabels[i].style.display = 'none'; else place(publicLabels[i], d.pos.x, d.pos.y + d.m.labelH + (d.m.hover || 0) + .1, d.pos.z);
  });
}

/* ---------------- 종류별 놀이 ---------------- */
const props = [];
function addProp(o) { scene.add(o); props.push(o); return o; }
function clearProps() { props.splice(0).forEach(o => scene.remove(o)); }
function aheadPoint(dist) { const fx = Math.sin(player.head), fz = Math.cos(player.head); const x = player.pos.x + fx * dist, z = player.pos.z + fz * dist; return new THREE.Vector3(x, terrain(x, z), z); }
function notes(d, txt) { _v.set(d.pos.x, d.pos.y + d.m.labelH, d.pos.z).project(camera); if (_v.z > 1) return; const z = document.createElement('div'); z.className = 'zz'; z.textContent = txt; z.style.setProperty('--p', `translate(${(_v.x * .5 + .5) * W + rand(-20, 20)}px,${(-_v.y * .5 + .5) * H}px)`); fxLayer.appendChild(z); setTimeout(() => z.remove(), 2100); }
function startPlay(k, dur, step, end) {
  const d = myPet; clearPose(d); d.mode = 'play'; d.play = { k, t: dur, step, end, n: 0 }; setBusy(true);
  const lines = EW.EVENTS[k]; if (lines) petSay(pickLine('pl' + k, lines), 3200);
}
function playThink(d, dt, px, pz) {
  const pl = d.play; pl.t -= dt; pl.n += dt;
  pl.step(d, dt, px, pz, pl);
  if (pl.t < 0) { pl.end && pl.end(d, pl); d.forcePos = null; clearProps(); $('#tagPill').classList.add('hidden'); d.happy = 1.2; backToFollow(d); heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z); }
}
const PLAYS = {
  tag() {
    let phase = 'run';
    startPlay('tag', 22, (d, dt, px, pz, pl) => {
      const dx = d.pos.x - px, dz = d.pos.z - pz, dist = Math.hypot(dx, dz) || 1;
      if (phase === 'run') {
        let tx = d.pos.x + dx / dist * 4 + Math.sin(pl.n * 1.3) * 2, tz = d.pos.z + dz / dist * 4 + Math.cos(pl.n * 1.1) * 2; const r = Math.hypot(tx, tz); if (r > MEADOW_R - 3) { tx *= (MEADOW_R - 3) / r; tz *= (MEADOW_R - 3) / r; tx += -tz * .3; tz += tx * .3; }
        d.steer(tx, tz, Math.min(d.maxS * .8, 3.1), dt, .1); d.happy = .3;
        if (dist < 1.0) { phase = 'chase'; petSay(pickLine('tc', EW.EVENTS.tagCaught), 3000); d.hop(3); Snd.bell(988, .04); }
      } else { d.steer(px, pz, Math.min(d.maxS, 3.3), dt, .5); if (dist < .9) { pl.t = 0; } }
      $('#tagPill').textContent = (phase === 'run' ? '아이를 잡아 보세요' : '아이가 잡으러 옵니다') + ' · ' + Math.max(0, Math.ceil(pl.t)) + '초'; $('#tagPill').classList.remove('hidden');
    }, () => { petSay(pickLine('te', EW.EVENTS.tagEnd), 3200); starEarn(8, '잡기 놀이'); });
  },
  belly() { startPlay('belly', 4, (d, dt, px, pz) => { const dd = d.steer(px + Math.sin(player.head) * .9, pz + Math.cos(player.head) * .9, d.maxS, dt, .2); if (dd < .5) { d.down = true; d.sleep = Math.random() < .5 ? d.sleep : d.sleep; d.tilt = .5; d.face(px, pz, dt); d.happy = .5; player.m.arms[1].rotation.x = -.9 + Math.sin(player.t * 9) * .3; if (Math.random() < dt * 4) heart(d.pos.x, d.pos.y + d.m.labelH * .6, d.pos.z); } }); },
  wand() {
    const feather = addProp(new THREE.Group()); add(feather, SPH, std('#ff8fb8', .6), [0, 0, 0], [.05, .09, .05]); add(feather, SPH, std('#ffd27a', .6), [0, .06, 0], .03);
    const line = addProp(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x999999 })));
    startPlay('wand', 7, (d, dt, px, pz, pl) => {
      const f = aheadPoint(1.5); f.x += Math.sin(pl.n * 2.3) * .9 * Math.cos(player.head); f.z -= Math.sin(pl.n * 2.3) * .9 * Math.sin(player.head); f.y += .15 + Math.abs(Math.sin(pl.n * 3.1)) * .5;
      feather.position.copy(f); const hand = new THREE.Vector3(); player.m.arms[1].children[1].getWorldPosition(hand); line.geometry.setFromPoints([hand, f]); player.m.arms[1].rotation.x = -1.5;
      const dd = d.steer(f.x, f.z, d.maxS, dt, .25); if (dd < .7 && Math.random() < dt * 2.5) d.hop(2.8 + Math.random()); d.look = -.2;
    });
  },
  laser() {
    const dot = addProp(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3b3b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); dot.scale.setScalar(.35);
    startPlay('laser', 7, (d, dt, px, pz, pl) => { const a = pl.n * 1.7, r = 2 + Math.sin(pl.n * .9) * 1.4; const x = px + Math.cos(a) * r, z = pz + Math.sin(a * 1.3) * r; dot.position.set(x, terrain(x, z) + .05, z); const dd = d.steer(x, z, d.maxS, dt, .1); if (dd < .5 && Math.random() < dt * 2) d.hop(2.6); });
  },
  box() {
    const at = aheadPoint(1.5), b = addProp(new THREE.Group()); const bm = std('#c9a171', .9);
    add(b, new THREE.BoxGeometry(.6, .02, .6), bm, [0, .01, 0]); [[0, .14, .3, .6, .28, .02], [0, .14, -.3, .6, .28, .02], [.3, .14, 0, .02, .28, .6], [-.3, .14, 0, .02, .28, .6]].forEach(([x, y, z, sx, sy, sz]) => add(b, new THREE.BoxGeometry(sx, sy, sz), bm, [x, y, z]));
    b.position.copy(at);
    startPlay('box', 7, (d, dt, px, pz) => { const dd = d.steer(at.x, at.z, d.maxS * .7, dt, .05); if (dd < .2) { d.down = true; d.face(px, pz, dt); d.pos.x = at.x; d.pos.z = at.z; } });
  },
  tunnel() {
    const at = aheadPoint(2.2), side = new THREE.Vector3(Math.cos(player.head), 0, -Math.sin(player.head)), t = addProp(new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 2, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x8fc6e8, roughness: .7, side: THREE.DoubleSide })));
    t.position.set(at.x, at.y + .3, at.z); t.rotation.z = Math.PI / 2; t.rotation.y = player.head;
    const A = at.clone().addScaledVector(side, -1.4), B = at.clone().addScaledVector(side, 1.4); let toB = true, laps = 0;
    startPlay('tunnel', 9, (d, dt, px, pz, pl) => { const T = toB ? B : A; const dd = d.steer(T.x, T.z, d.maxS * .8, dt, .1); if (dd < .3) { toB = !toB; laps++; d.hop(2); if (laps >= 4) pl.t = 0; } });
  },
  binky() { startPlay('binky', 3.4, (d, dt, px, pz, pl) => { d.steer(d.pos.x, d.pos.z, 0, dt); if (d.jumpY <= 0 && pl.n % 1.1 < dt * 1.5) d.hop(4.2); if (d.jumpY > 0) d.head += dt * 9; }); },
  wheel() {
    const at = aheadPoint(1.6), w = addProp(new THREE.Group()), r = .28 + myPet.m.size * .25; w.position.set(at.x, at.y + r + .04, at.z); w.rotation.y = player.head + Math.PI / 2;
    add(w, new THREE.TorusGeometry(r, .02, 8, 40), std('#9cc7f0', .4)); for (let i = 0; i < 8; i++) add(w, new THREE.CylinderGeometry(.008, .008, r * 2, 6), std('#c8d8e8', .4), [0, 0, 0], undefined, [0, 0, i / 8 * Math.PI]);
    startPlay('wheel', 7, (d, dt, px, pz, pl) => { const dd = Math.hypot(at.x - d.pos.x, at.z - d.pos.z); if (dd > .15 && pl.n < 3) { d.steer(at.x, at.z, d.maxS, dt, .05); } else { d.pos.x = at.x; d.pos.z = at.z; d.head = player.head + Math.PI / 2; d.spd = 3.2; w.rotation.z -= dt * 9; } });
  },
  dustbath() { startPlay('dustbath', 4.5, (d, dt, px, pz, pl) => { d.steer(d.pos.x, d.pos.z, 0, dt); d.down = true; d.head += dt * 4; d.tilt = Math.sin(pl.n * 8) * .5; if (Math.random() < dt * 6) notes(d, '·'); }); },
  dance() { startPlay('dance', 4.5, (d, dt, px, pz, pl) => { d.face(px, pz, dt); const sx = Math.sin(pl.n * 5) * dt * 1.5; d.pos.x += Math.cos(player.head) * sx; d.pos.z -= Math.sin(player.head) * sx; if (d.jumpY <= 0) d.hop(2.4); d.tilt = Math.sin(pl.n * 10) * .4; d.happy = 1; }); },
  perch() { startPlay('perch', 7, (d, dt, px, pz) => { const h = new THREE.Vector3(); player.m.arms[1].rotation.x = -1.3; player.m.arms[1].children[1].getWorldPosition(h); h.y += .05; const dd = Math.hypot(h.x - d.pos.x, h.z - d.pos.z); if (dd > .3 && !d.forcePos) { d.steer(h.x, h.z, Math.max(2, d.maxS), dt, .05); } else { d.forcePos = h; d.pos.x = h.x; d.pos.z = h.z; d.head = player.head; d.spd = 0; } }); },
  sing() { startPlay('sing', 4.5, (d, dt, px, pz, pl) => { d.face(px, pz, dt); d.steer(d.pos.x, d.pos.z, 0, dt); if (pl.n % .7 < dt * 1.2) { notes(d, '♪'); Snd.chirp(); d.hop(1.6); } }); },
  flyaround() { startPlay('flyaround', 6, (d, dt, px, pz, pl) => { const a = pl.n * 1.6; d.steer(px + Math.cos(a) * 3, pz + Math.sin(a) * 3, Math.max(3, d.maxS), dt, .05); }); },
  bask() {
    const glow = addProp(new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe7a0, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); glow.scale.setScalar(1.6);
    startPlay('bask', 7, (d, dt) => { d.steer(d.pos.x, d.pos.z, 0, dt); d.down = true; d.sleep = true; glow.position.set(d.pos.x, d.pos.y + .5, d.pos.z); });
  },
  finger() { startPlay('finger', 7, (d, dt, px, pz, pl) => { const f = aheadPoint(1.1); f.x += Math.sin(pl.n * 1.8) * .7 * Math.cos(player.head); f.z -= Math.sin(pl.n * 1.8) * .7 * Math.sin(player.head); player.m.arms[1].rotation.x = -1.4; d.steer(f.x, f.z, Math.max(1.6, d.maxS), dt, .1); }); },
  bubbles() { startPlay('bubbles', 5, (d, dt, px, pz, pl) => { d.steer(d.pos.x, d.pos.z, 0, dt); d.face(px, pz, dt); if (pl.n % .35 < dt * 1.2) { const b = new THREE.Mesh(SPH, new THREE.MeshStandardMaterial({ color: 0xe6f6ff, transparent: true, opacity: .35, roughness: .05 })); b.scale.setScalar(rand(.03, .07)); b.position.set(d.pos.x + rand(-.2, .2), d.pos.y + (d.m.hover || 0) + .2, d.pos.z + rand(-.2, .2)); scene.add(b); const t0 = performance.now(); const up = () => { const k = (performance.now() - t0) / 2000; b.position.y += .01; if (k < 1) requestAnimationFrame(up); else scene.remove(b); }; requestAnimationFrame(up); } }); }
};
function playList() {
  const sp = P.pet.sp, k = kind(), own = EW.PLAYS[sp] || EW.PLAYS.dog;
  const tail = sp === 'fish' ? ['call', 'photo'] : ['call', 'water', 'nap', 'photo'];
  return [...new Set(['snack', ...own, ...tail])].filter(x => EW.PLAY_NAME[x]);
}

/* ---------------- 대화 ---------------- */
const chatLog = $('#chatLog');
/* 대화 창은 하나(2026-11-16 대표 지시): 나·아이·함께 걷는 사람의 말이 한 줄기로 쌓이고, 말마다 누가 했는지 이름을 붙입니다. 「들판의 모두에게도 보이기」를 켠 말만 다른 사람에게 갑니다(기본 꺼짐). */
function logLine(text, who, name) { const d = document.createElement('div'); d.className = 'msg ' + who; if (name) { const b = document.createElement('b'); b.className = 'who'; b.textContent = name; d.appendChild(b); } const t = document.createElement('span'); t.textContent = text; d.appendChild(t); d._t = t; chatLog.appendChild(d); chatLog.scrollTop = chatLog.scrollHeight; return d; }
const petNm = () => P.pet.name || '우리 아이', myNm = () => (P.me && P.me.nick) || '나';
let lastUserText = '';
function openChat() {
  closePlay(); if (tug) { endTug(); setBusy(false); } $('#chat').classList.remove('hidden'); $('#chatTitle').textContent = (P.pet.name || '우리 아이') + '와 이야기하기';
  if (!chatLog.children.length) logLine(fillT('{me}, 나한테 하고 싶은 말 있어?'), 'pet', petNm());
  if (myPet && myPet.mode !== 'fetch' && myPet.mode !== 'return') { myPet.after = 'talk'; myPet.mode = 'come'; myPet.sitting = false; }
}
let chatTo = 'pet';
function setChatTo(to) { chatTo = to; $('#chatAll').checked = to === 'all'; $('#quick').classList.toggle('hidden', chatTo !== 'pet'); $('#chatIn').placeholder = chatTo === 'pet' ? '하고 싶은 말을 적어 주시길 바랍니다' : '들판에 있는 모두에게 보낼 말'; }
$('#chatAll').addEventListener('change', e => { setChatTo(e.target.checked ? 'all' : 'pet'); try { $('#chatIn').focus(); } catch (err) { } });
/* Enter 한 번으로 들판의 모두에게 말하기(2026-11-16 대표 지시): 걷는 중에 Enter 를 누르면 대화 창이 「모두에게」로 열리고 바로 적을 수 있습니다. 적는 칸이 비어 있을 때 Enter·Esc 는 창을 닫습니다. */
addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || state !== 'walk') return;
  const t = e.target, tag = t && t.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
  if ([...document.querySelectorAll('[role="dialog"], #howto')].some(el => !el.closest('#chat') && el.getClientRects().length)) return;   /* 다른 창이 떠 있으면 그 창이 먼저 */
  e.preventDefault(); if ($('#chat').classList.contains('hidden')) openChat(); setChatTo('all'); setTimeout(() => { try { $('#chatIn').focus(); } catch (err) { } }, 30);
});
function sendChat(text) {
  text = String(text || '').trim().slice(0, 80); if (!text) return;
  if (bad(text)) { toast('들판을 함께 걷는 분들을 위해 욕설·야한 말·비방은 보낼 수 없습니다. 다른 말로 적어 주시길 바랍니다.', 4200); return; }
  if (chatTo === 'all') { $('#chatIn').value = ''; logLine(text, 'me', myNm() + ' · 모두에게'); showMyMsg(text, 7000); if (chanReady && remotes.size) chan.send({ type: 'broadcast', event: 'talk', payload: { id: myId, t: text } }).catch(() => { }); else toast('지금 들판에 함께 있는 사람이 없습니다. 말풍선은 내 화면에만 보입니다.', 3800); return; }
  $('#chatIn').value = ''; lastUserText = text; warmAdd(1);
  logLine(text, 'me', myNm()); showMyMsg(text, 6000);
  const typing = logLine('…', 'pet typing', petNm());
  const reply = petReply(text);
  setTimeout(() => { typing.classList.remove('typing'); typing._t.textContent = reply; chatLog.scrollTop = chatLog.scrollHeight; petSay(reply, 7000); if (myPet) { myPet.happy = 2; myPet.hop(1.8); } Snd.bell(880, .025); }, 900 + Math.min(1500, reply.length * 25));
}
EW.QUICK.forEach(q => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = q; b.onclick = () => sendChat(q); $('#quick').appendChild(b); });
$('#chatSend').addEventListener('click', () => sendChat($('#chatIn').value));
$('#chatIn').addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'Escape' || (e.key === 'Enter' && !$('#chatIn').value.trim())) { $('#chat').classList.add('hidden'); $('#chatIn').blur(); return; } if (e.key === 'Enter') sendChat($('#chatIn').value); });
$('#chatClose').addEventListener('click', () => $('#chat').classList.add('hidden'));
$('#lanternBtn').addEventListener('click', () => {
  const t = lastUserText || $('#chatIn').value.trim(); if (!t) { toast('먼저 하고 싶은 말을 보내 주시길 바랍니다.'); return; }
  if (bad(t)) return;
  lastMsg = { s: t.slice(0, 60), st: Date.now() }; showMyMsg(t, 10000);
  releaseLantern(player.pos.x, player.pos.y + 1.8, player.pos.z, lanCol()); Snd.sparkle(); stat('lan'); broadcastSay(); skyLantern(t, false);
});
$('#sndBtn').addEventListener('click', () => { Snd.init(); Snd.toggle(); });
$('#editBtn').addEventListener('click', () => toSetup());

/* ---------------- 조작 ---------------- */
const keys = {};
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
const joy = { x: 0, y: 0, id: null };
{
  const el = $('#joy'), knob = $('#knob');
  const upd = e => { const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const m = Math.hypot(dx, dy), R = r.width / 2 - 10; if (m > R) { dx *= R / m; dy *= R / m; } knob.style.transform = `translate(${dx}px,${dy}px)`; joy.x = dx / R; joy.y = -dy / R; };
  el.addEventListener('pointerdown', e => { joy.id = e.pointerId; el.setPointerCapture(e.pointerId); upd(e); e.stopPropagation(); });
  el.addEventListener('pointermove', e => { if (e.pointerId === joy.id) upd(e); });
  const end = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
let camYaw = 0, camDist = 6.5, previewYaw = .5, drag = null;
canvas.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX }; canvas.setPointerCapture(e.pointerId); if (state === 'intro') skipIntro(); });
canvas.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; drag.x = e.clientX; if (state === 'walk') camYaw -= dx * .006; else if (state === 'setup') previewYaw -= dx * .01; });
canvas.addEventListener('pointerup', () => drag = null); canvas.addEventListener('pointercancel', () => drag = null);
canvas.addEventListener('wheel', e => { if (state === 'walk') camDist = clamp(camDist + e.deltaY * .005, 3, 12); }, { passive: true });

/* ---------------- 프로필 만들기 화면 ---------------- */
function chips(el, list, isOn, onPick, multi) {
  el.innerHTML = '';
  list.forEach(([v, label]) => {
    const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', !!isOn(v));
    b.onclick = () => { onPick(v); if (multi) b.setAttribute('aria-pressed', !!isOn(v)); else el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    el.appendChild(b);
  });
}
function swatches(el, list, get, set) {
  el.innerHTML = ''; const cur = get(), all = list.includes(cur) || !cur ? list : [cur, ...list];
  all.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', c); b.setAttribute('aria-pressed', get() === c); b.onclick = () => { set(c); el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }; el.appendChild(b); });
  const inp = document.createElement('input'); inp.type = 'color'; inp.value = isHex(cur) ? cur : '#888888'; inp.setAttribute('aria-label', '직접 고르기');
  inp.oninput = () => { set(inp.value); el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); }; el.appendChild(inp);
}
let rebuildT = 0;
function changed() { clearTimeout(rebuildT); rebuildT = setTimeout(() => { if (preview) preview.build({ ...P.pet }); saveLocal(); }, 60); }
const SLIDERS = [
  ['size', '크기', .7, 1.35, ['quad', 'rabbit', 'rodent', 'bird', 'turtle', 'lizard', 'fish']],
  ['l', '다리 길이', .1, .62, ['quad']], ['b', '몸 길이', .7, 1.8, ['quad', 'rodent', 'lizard']], ['w', '통통함', .7, 1.45, ['quad', 'rabbit', 'rodent', 'bird', 'turtle', 'lizard', 'fish']],
  ['h', '머리 크기', .8, 1.4, ['quad', 'rabbit', 'rodent', 'bird', 'turtle', 'lizard', 'fish']], ['m', '주둥이 길이', 0, .28, ['quad']], ['k', '주둥이 폭', .7, 1.6, ['quad']],
  ['f', '털 풍성함', 0, 1, ['quad', 'rabbit', 'rodent']], ['z', '귀 크기', .5, 1.8, ['quad', 'rabbit', 'rodent']], ['y', '눈 크기', .7, 1.5, ['quad', 'rabbit', 'rodent', 'bird', 'turtle', 'lizard', 'fish']]];
function kind() { return (EW.SPECIES[P.pet.sp] || EW.SPECIES.dog).b; }
function buildSetupUI() {
  buildPetPick(); buildCardUI();
  $('#petName').value = P.pet.name || ''; $('#nick').value = P.me.nick; $('#snack').value = P.talk.snack; $('#play').value = P.talk.play;
  $('#callIn').value = EW.CALLS.includes(P.talk.call) ? '' : P.talk.call;
  chips($('#species'), EW.ORDER.map(k => [k, EW.SPECIES[k].n]), v => P.pet.sp === v, v => { const keep = { name: P.pet.name, acc: P.pet.acc, collar: P.pet.collar, seed: P.pet.seed, neck: P.pet.neck, cloth: P.pet.cloth, clothC: P.pet.clothC, card: P.pet.card, photo: P.pet.photo, hasPhoto: P.pet.hasPhoto }; P.pet = Object.assign(EW.resolve(v, EW.LIST[v][0].name), keep, { size: 1 }); P.pets[P.cur] = P.pet; $('#bsearch').value = ''; buildBreeds(); buildLookUI(); buildCoatUI(); changed(); });
  buildBreeds(); buildLookUI(); buildCoatUI();
  chips($('#calls'), EW.CALLS.map(c => [c, c]), v => P.talk.call === v, v => { P.talk.call = v; $('#callIn').value = ''; saveLocal(); });
  const meSet = (k2, v) => { P.me[k2] = v; saveLocal(); player.look = cleanLook(P.me); player.build(); player.setVisible(setupFocus === 'me'); };
  swatches($('#coat'), COATS, () => P.me.coat, v => meSet('coat', v));
  chips($('#hair'), HAIR_STYLES, v => P.me.hair === v, v => meSet('hair', v));
  swatches($('#hairC'), HAIR_COLS, () => P.me.hairC, v => meSet('hairC', v));
  swatches($('#skin'), SKINS, () => P.me.skin, v => meSet('skin', v));
  swatches($('#pants'), PANTS, () => P.me.pants, v => meSet('pants', v));
  chips($('#hatT'), HAT_TYPES, v => P.me.hatT === v, v => meSet('hatT', v));
  swatches($('#hatC'), HATS.concat(['#f4a6a0', '#9cc7f0', '#56628a', '#e05a4a']), () => P.me.hat, v => meSet('hat', v));
  chips($('#glasses'), [['n', '없음'], ['y', '안경'], ['s', '선글라스']], v => (P.me.glasses ? (P.me.shade ? 's' : 'y') : 'n') === v, v => { P.me.shade = v === 's'; meSet('glasses', v !== 'n'); });
  chips($('#topT'), TOPS, v => (P.me.top || 'coat') === v, v => meSet('top', v));
  chips($('#scarf'), SCARFS, v => (P.me.scarf || 'none') === v, v => meSet('scarf', v));
  chips($('#bag'), BAGS, v => (P.me.bag || 'none') === v, v => meSet('bag', v));
  chips($('#build'), BUILDS, v => (P.me.build || 'm') === v, v => meSet('build', v));
  chips($('#beard'), [['n', '없음'], ['y', '수염']], v => (P.me.beard ? 'y' : 'n') === v, v => meSet('beard', v === 'y'));
  swatches($('#shoes'), SHOES, () => P.me.shoes, v => meSet('shoes', v));
}
function buildPetPick() {
  const box = $('#petPick'); box.innerHTML = '';
  P.pets.forEach((c, i) => { const b = document.createElement('button'); b.className = 'chip'; b.type = 'button'; b.textContent = c.name || ('아이 ' + (i + 1)); b.setAttribute('aria-pressed', i === P.cur); b.onclick = () => selectPetForEdit(i); box.appendChild(b); });
  $('#petCount').textContent = P.pets.length + '/' + MAX_PETS;
  $('#petAdd').disabled = P.pets.length >= MAX_PETS; $('#petDel').disabled = P.pets.length < 2;
}
function selectPetForEdit(i) { P.cur = i; P.pet = P.pets[i]; buildSetupUI(); if (preview) preview.build({ ...P.pet }); saveLocal(); }
$('#petAdd').addEventListener('click', () => {
  if (P.pets.length >= MAX_PETS) return;
  const o = EW.resolve('dog', '믹스견 (중형)'); Object.assign(o, { acc: 'none', collar: pick(COLLARS), size: 1, seed: Math.round(rand(0, 99)), name: '' });
  P.pets.push(o); selectPetForEdit(P.pets.length - 1); setTimeout(() => $('#petName').focus(), 50);
});
$('#petDel').addEventListener('click', async () => {
  if (P.pets.length < 2) return;
  const nm = P.pet.name || '이 아이';
  const ok = await dialog('목록에서 빼기', '<p style="margin:0">' + esc(nm) + (jong(nm) ? '을' : '를') + ' 목록에서 뺍니다. 계정에 저장한 프로필은 「저장하기」를 눌러야 바뀝니다.</p>', [['취소', false], ['빼기', true, true]]);
  if (!ok) return;
  P.pets.splice(P.cur, 1); selectPetForEdit(Math.max(0, P.cur - 1));
});
function buildPetSwitch() {
  const box = $('#petSwitch'); box.innerHTML = '';
  if (myPets.length < 2) { box.classList.add('hidden'); return; }
  myPets.forEach((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.cfg.name || ('아이 ' + (i + 1)); b.setAttribute('aria-pressed', d === myPet); b.onclick = () => switchPet(i); box.appendChild(b); });
  box.classList.toggle('hidden', !(state === 'walk' || state === 'cross'));
}
function switchPet(i) {
  if (!myPets[i] || myPets[i] === myPet) return;
  if (tug) endTug();
  const old = myPet; if (['fetch', 'return', 'eat', 'sniff', 'drinkGo', 'drink'].includes(old.mode)) { toast('지금 하고 있는 놀이가 끝나면 바꿀 수 있습니다.'); return; }
  clearPose(old); old.mode = 'follow'; setBusy(false);
  myPet = myPets[i]; P.cur = i; P.pet = P.pets[i]; myPet.mode = 'follow';
  petMsg = null; myPetLabel.dataset.n = ''; buildPetSwitch(); saveLocal();
  const n = P.pet.name; toast(n + (jong(n) ? '과' : '와') + ' 함께 합니다'); myPet.hop(2.6); myPet.happy = 1.5;
}
function buildBreeds() {
  const norm = x => String(x).toLowerCase().replace(/[\s\-'’.()]+/g, ''), q = norm($('#bsearch').value), all = EW.LIST[P.pet.sp] || [];   /* 대소문자·띄어쓰기·붙임표를 가리지 않고 찾음(영어판에서 maltese 로 찾아도 나오게) */
  const list = all.filter(b => !q || norm(b.name).includes(q));
  $('#bcount').textContent = all.length + '개 품종';
  chips($('#breeds'), list.map(b => [b.name, b.name]), v => P.pet.br === v, v => { const keep = { name: P.pet.name, acc: P.pet.acc, collar: P.pet.collar, seed: P.pet.seed, size: P.pet.size, neck: P.pet.neck, cloth: P.pet.cloth, clothC: P.pet.clothC, card: P.pet.card, photo: P.pet.photo, hasPhoto: P.pet.hasPhoto }; P.pet = Object.assign(EW.resolve(P.pet.sp, v), keep); P.pets[P.cur] = P.pet; buildLookUI(); buildCoatUI(); changed(); });
}
function buildLookUI() {
  const k = kind(), box = $('#sliders'); box.innerHTML = '';
  SLIDERS.filter(s => s[4].includes(k)).forEach(([key, label, mn, mx]) => {
    const f = document.createElement('div'); f.className = 'field';
    const id = 'sl-' + key; f.innerHTML = `<label for="${id}">${esc(label)}</label><input id="${id}" type="range" min="${mn}" max="${mx}" step=".01">`;
    const inp = f.querySelector('input'); inp.value = P.pet[key] !== undefined ? P.pet[key] : (key === 'size' ? 1 : mn);
    inp.oninput = () => { P.pet[key] = +inp.value; changed(); }; box.appendChild(f);
  });
  const ears = k === 'quad' ? EW.EARS.quad : k === 'rabbit' ? EW.EARS.rabbit : k === 'rodent' ? EW.EARS.rodent : null;
  $('#earWrap').classList.toggle('hidden', !ears); if (ears) chips($('#ears'), ears, v => P.pet.E === v, v => { P.pet.E = v; changed(); });
  $('#tailWrap').classList.toggle('hidden', k !== 'quad' && k !== 'rodent'); chips($('#tails'), EW.TAILS, v => P.pet.T === v, v => { P.pet.T = v; changed(); });
  $('#extraWrap').classList.toggle('hidden', k !== 'quad'); chips($('#extras'), EW.EXTRAS, v => (P.pet.x || []).includes(v), v => { const x = new Set(P.pet.x || []); x.has(v) ? x.delete(v) : x.add(v); P.pet.x = [...x]; changed(); }, true);
  chips($('#acc'), EW.ACCS.filter(x => !x[2] || owns(x[0])), v => P.pet.acc === v, v => { P.pet.acc = v; changed(); });
  const noNeck = k === 'fish' || k === 'turtle', noCloth = noNeck || k === 'bird' || k === 'lizard';
  $('#neckWrap').classList.toggle('hidden', noNeck || k === 'bird'); $('#collarWrap').classList.toggle('hidden', noNeck || k === 'bird');
  $('#clothWrap').classList.toggle('hidden', noCloth);
  chips($('#neck'), EW.NECKS, v => (P.pet.neck || 'collar') === v, v => { P.pet.neck = v; changed(); });
  chips($('#cloth'), EW.CLOTHES, v => (P.pet.cloth || 'none') === v, v => { P.pet.cloth = v; changed(); });
  swatches($('#clothC'), ['#9cc7f0', '#f4a6a0', '#ffd28a', '#a8d8b0', '#c7b3f0', '#ffffff', '#56628a', '#e05a4a', '#f2c94c', '#2e3442'], () => P.pet.clothC || '#9cc7f0', v => { P.pet.clothC = v; changed(); });
  swatches($('#collar'), COLLARS, () => P.pet.collar, v => { P.pet.collar = v; changed(); });
}
function buildCoatUI() {
  const k = kind();
  chips($('#pats'), EW.PATS, v => P.pet.P === v, v => { P.pet.P = v; changed(); });
  swatches($('#c1'), FUR, () => P.pet.c1, v => { P.pet.c1 = v; changed(); });
  swatches($('#c2'), FUR, () => P.pet.c2, v => { P.pet.c2 = v; changed(); });
  swatches($('#c3'), FUR, () => P.pet.c3, v => { P.pet.c3 = v; changed(); });
  $('#c2lab').textContent = k === 'bird' ? '얼굴 색' : k === 'turtle' ? '피부 색' : k === 'fish' ? '지느러미 색' : '밝은 부분 색';
  $('#c3lab').textContent = k === 'bird' ? '날개 색' : k === 'turtle' ? '등딱지 줄 색' : '무늬 색';
  $('#noselab').textContent = k === 'bird' ? '부리 색' : '코 색';
  $('#whiteWrap').classList.toggle('hidden', k === 'bird' || k === 'turtle');
  chips($('#whites'), EW.WHITES, v => (P.pet.W || '').includes(v), v => { const W = P.pet.W || ''; P.pet.W = W.includes(v) ? W.replace(v, '') : W + v; changed(); }, true);
  $('#pscale').value = P.pet.q || 1;
  swatches($('#eye'), EYES, () => P.pet.e, v => { P.pet.e = v; changed(); });
  swatches($('#nose'), NOSES, () => P.pet.n, v => { P.pet.n = v; changed(); });
}
$('#pscale').addEventListener('input', e => { P.pet.q = +e.target.value; changed(); });
$('#reseed').addEventListener('click', () => { P.pet.seed = Math.round(rand(0, 99)); changed(); });
$('#bsearch').addEventListener('input', buildBreeds);
$('#petName').addEventListener('input', e => { P.pet.name = e.target.value.trim().slice(0, 10); const b = $('#petPick').children[P.cur]; if (b) b.textContent = P.pet.name || ('아이 ' + (P.cur + 1)); saveLocal(); });
$('#nick').addEventListener('input', e => { P.me.nick = e.target.value.trim().slice(0, 14) || '보호자'; saveLocal(); });
$('#snack').addEventListener('input', e => { P.talk.snack = e.target.value.trim().slice(0, 12); saveLocal(); });
$('#play').addEventListener('input', e => { P.talk.play = e.target.value.trim().slice(0, 12); saveLocal(); });
$('#callIn').addEventListener('input', e => { const v = e.target.value.trim().slice(0, 10); if (v) { P.talk.call = v; $('#calls').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); saveLocal(); } });
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('.sheet section').forEach(s => s.classList.toggle('hidden', s.dataset.p !== b.dataset.t));
  setupFocus = b.dataset.t === 'me' ? 'me' : 'pet';
  if (state === 'setup') { player.look = cleanLook(P.me); player.build(); player.setVisible(setupFocus === 'me'); preview && preview.setVisible(setupFocus !== 'me'); if (setupFocus === 'me') { player.pos.set(PREV.x, 0, PREV.z); player.head = .3; } }
}));
let setupFocus = 'pet';

/* ---------------- 화면 전환 ---------------- */
const PREV = { x: 0, z: 46.5 };
function applyViewOffset() { if (state === 'setup') { if (W < H || W < 820) camera.setViewOffset(W, H, 0, H * .27, W, H); else camera.setViewOffset(W, H, W * .17, 0, W, H); } else camera.clearViewOffset(); }
let titleShown = false;
function showIntroTitle() { if (titleShown) return; titleShown = true; $('#intro').classList.add('show'); $('#skipHint').style.opacity = 0; }
function skipIntro() { if (state !== 'intro') return; if (stT < 4) stT = 4; showIntroTitle(); }
function toSetup() {
  fade(true);
  setTimeout(() => {
    state = 'setup'; stT = 0; ewSt('setup');
    ['#intro', '#hud', '#chat'].forEach(s => $(s).classList.add('hidden')); $('#setup').classList.remove('hidden');
    npcs.forEach(d => { if (d.mode === 'intro' || Math.hypot(d.pos.x - PREV.x, d.pos.z - PREV.z) < 7) { const a = rand(-2.6, -.5); Object.assign(d, { mode: 'go', tx: Math.cos(a) * rand(15, 40), tz: Math.sin(a) * rand(15, 40), ts: rand(2, 4), timer: 12, sitting: false }); } });
    if (!preview) preview = new Pet({ ...P.pet }, true); else preview.build({ ...P.pet });
    preview.setVisible(true); preview.pos.set(PREV.x, 0, PREV.z); preview.head = 0;
    myPets.forEach(x => x.setVisible(false)); compLabels.forEach(l => l.style.display = 'none'); $('#petSwitch').classList.add('hidden');
    player.setVisible(false);
    [myLabel, myPetLabel, myBubble, petBubble].forEach(l => l.style.display = 'none');
    hasLocal = true; saveLocal();
    setupFocus = 'pet'; document.querySelectorAll('.tabs button').forEach((x, i) => x.setAttribute('aria-selected', i === 0)); document.querySelectorAll('.sheet section').forEach(sc => sc.classList.toggle('hidden', sc.dataset.p !== 'kind'));
    buildSetupUI(); applyViewOffset(); fade(false);
  }, 800);
}
function toWalk() {
  if (bad(P.me.nick) || P.pets.some(x => bad(x.name))) { toast('이름에 쓸 수 없는 말이 있습니다. 고친 뒤 다시 눌러 주시길 바랍니다.', 4200); return; }
  P.pets.forEach((x, i) => { if (!x.name) x.name = i ? '우리 아이 ' + (i + 1) : '우리 아이'; });
  saveLocal(); fade(true);
  setTimeout(() => {
    preview.setVisible(false); $('#setup').classList.add('hidden');
    player.look = cleanLook(P.me); player.build(); player.setVisible(true);
    while (myPets.length > P.pets.length) { myPets.pop().remove(); }
    P.pets.forEach((c, i) => { if (!myPets[i]) myPets[i] = new Pet({ ...c }, true); else myPets[i].build({ ...c }); myPets[i].setVisible(true); myPets[i].owner = { kind: 'mine' }; });
    while (compLabels.length < myPets.length) compLabels.push(mkLabel());
    myPet = myPets[P.cur] || myPets[0]; buildPetSwitch();
    state = crossed ? 'walk' : 'cross'; stT = 0; applyViewOffset();
    if (!crossed) {
      player.pos.set(0, 0, BR_Z0 + 2); player.head = Math.PI;
      myPets.forEach((x, i) => { x.pos.set(.5 + (i - (myPets.length - 1) / 2) * 1.1, 0, 36 - Math.abs(i - P.cur) * .4); x.head = 0; x.mode = 'wait'; x.sitting = true; }); myPet.saidWait = false;
      camera.position.set(1.5, PLAT_Y + 2.6, BR_Z0 + 8);
      setTimeout(() => caption('무지개 다리를 건너는 중입니다', 3200), 600);
    } else { myPets.forEach((x, i) => { x.pos.set(player.pos.x + 1 + i * .5, 0, player.pos.z + 1); x.mode = 'follow'; }); enterWalkHUD(); }
    joinTogether(); if (chanReady) trackMe(); fade(false);
  }, 800);
}
function enterWalkHUD() { state = 'walk'; ewSt('walk'); updateSaveBar(); updStarPill(); applyEquip(); growSync(false); warmVisit(); updWarmPill(); loadSky(); loadLanterns(); $('#hud').classList.remove('hidden'); buildPetSwitch(); setBusy(false); setTimeout(flushGifts, 1500); spawnCg(); $('#hint').style.opacity = 1; setTimeout(() => $('#hint').style.opacity = 0, 6000); statDay(); statMap(curMap); howtoShow(); setTimeout(welcomeGift, 3000); setTimeout(a2Auto, (+wal.stat.days || 1) >= 2 ? 45000 : 180000); }
$('#goSetup').addEventListener('click', e => { e.stopPropagation(); Snd.init(); toSetup(); });
$('#goWalk').addEventListener('click', () => { Snd.init(); toWalk(); });
$('#friendBtn').addEventListener('click', () => openFriends());
$('#warmPill').addEventListener('click', () => openSky());
$('#starPill').addEventListener('click', () => { $('#starPill').classList.remove('guide'); openPlayroom(); });
$('#placeBtn').addEventListener('click', () => openMaps());
$('#placePill').addEventListener('click', () => openMaps());

/* ---------------- 함께 걷기 (실시간) ---------------- */
let chan = null, chanReady = false, myId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)).slice(0, 18), lastSent = 0;
const remotes = new Map();
function joinTogether() {
  if (chan || !sb || settings.together === false || hiddenByAdmin) return;
  try {
    chan = sb.channel('everwalk-meadow', { config: { presence: { key: myId }, broadcast: { self: false } } });
    chan.on('presence', { event: 'sync' }, syncPresence);
    chan.on('broadcast', { event: 'pos' }, ({ payload }) => { const r = remotes.get(String(payload && payload.id)); if (r) r.setPos(payload.p, payload.q); });
    chan.on('broadcast', { event: 'pat' }, ({ payload }) => { if (!payload || payload.to !== myId) return; const d = myPets[clamp(+payload.pi || 0, 0, myPets.length - 1)]; if (!d) return; const who = String(payload.n || '누군가').slice(0, 14); if (bad(who)) return; d.hop(2.6); d.happy = 3; for (let i = 0; i < 5; i++) setTimeout(() => heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z), i * 160); const n = d.cfg.name || '우리 아이'; toast(who + '님이 ' + n + (jong(n) ? '을' : '를') + ' 쓰다듬어 주었습니다'); });
    chan.on('broadcast', { event: 'talk' }, ({ payload }) => { const r = remotes.get(String(payload && payload.id)); if (!r || !payload.t) return; const t = String(payload.t).slice(0, 80); if (bad(t)) return; r.say({ o: t }); logLine(t, 'other', r.nick || '함께 걷는 사람'); if ($('#chat').classList.contains('hidden')) toast((r.nick || '누군가') + ': ' + t.slice(0, 30)); });
    chan.on('broadcast', { event: 'say' }, ({ payload }) => { const r = remotes.get(String(payload && payload.id)); if (r) r.say(payload); });
    chan.on('broadcast', { event: 'friend' }, ({ payload }) => { if (!payload || !myFp() || payload.to !== myFp()) return; const who = String(payload.n || '누군가').slice(0, 14); if (bad(who)) return; toast(payload.w === 'accepted' ? who + '님과 친구가 되었습니다' : who + '님이 친구 요청을 보냈습니다. 위쪽 친구 단추에서 수락할 수 있습니다.', 4600); refreshFriends(); });
    chan.on('broadcast', { event: 'boss' }, ({ payload }) => { if (EVT && state === 'walk') EVT.net('boss', payload); });
    chan.on('broadcast', { event: 'bosshit' }, ({ payload }) => { if (EVT) EVT.net('bosshit', payload); });
    chan.on('broadcast', { event: 'game' }, ({ payload }) => gameInvite(payload));
    chan.on('broadcast', { event: 'gscore' }, ({ payload }) => gameScore(payload));
    chan.on('broadcast', { event: 'gift' }, ({ payload }) => { if (!payload || !myFp() || payload.to !== myFp()) return; checkGifts(); });
    chan.subscribe(st => { chanReady = st === 'SUBSCRIBED'; if (chanReady) trackMe(); });
  } catch (e) { chan = null; }
}
function trackMe() { if (!chan || !chanReady) return; chan.track({ n: P.me.nick, c: P.me.coat, h: P.me.hat, lk: cleanLook(P.me), pet: stripPhoto(P.pets[0]), pets: P.pets.map(stripPhoto), pid: P.isPublic && savedKey ? P.pid : null, fp: myFp(), map: curMap }).catch(() => { }); }
const r2 = v => Math.round(v * 100) / 100;
function sendPos(now) {
  if (!chanReady || now - lastSent < 160) return; lastSent = now;
  chan.send({ type: 'broadcast', event: 'pos', payload: { id: myId, p: [r2(player.pos.x), r2(player.pos.z), r2(player.head)], q: myPets.map(d => [r2(d.pos.x), r2(d.pos.z), r2(d.head), r2(d.jumpY), d.sitting ? 1 : 0, d.happy > 0 ? 1 : 0]) } }).catch(() => { });
}
function broadcastSay() { if (!chanReady) return; chan.send({ type: 'broadcast', event: 'say', payload: { id: myId, o: myMsg ? String(myMsg).slice(0, 80) : null, ps: lastSay ? lastSay.s : null, pi: myPets.indexOf(myPet), lt: lastMsg ? lastMsg.st : null } }).catch(() => { }); }
class Remote {
  constructor() { this.person = null; this.pets = []; this.plbls = []; this.lbl = mkLabel(); this.bub = mkLabel(); this.pbub = mkLabel(); this.key = ''; this.tp = null; this.tq = []; this.prev = new THREE.Vector3(); this.dprev = new THREE.Vector3(); this.lt = 0; this.pi = 0; }
  apply(pr) {
    const nick = String(pr.n || '산책하는 사람').slice(0, 14), coat = isHex(pr.c) ? pr.c : '#c7b3f0', hat = isHex(pr.h) ? pr.h : '#ffffff';
    const pets = (Array.isArray(pr.pets) && pr.pets.length ? pr.pets : [pr.pet]).filter(Boolean).slice(0, MAX_PETS).map(cleanPet);
    if (bad(nick) || pets.some(x => bad(x.name))) return false;
    pets.forEach(x => { if (x.card) { if (bad(x.card.lk)) x.card.lk = ''; if (bad(x.card.in)) x.card.in = ''; } });
    const look = cleanLook(pr.lk && typeof pr.lk === 'object' ? pr.lk : { coat, hat }); const k = JSON.stringify([look, pets]);
    if (k !== this.key) {
      this.key = k;
      if (!this.person) this.person = new Person(look); else { this.person.look = look; this.person.build(); }
      while (this.pets.length > pets.length) { this.pets.pop().remove(); this.plbls.pop().remove(); }
      pets.forEach((c, i) => { if (!this.pets[i]) { this.pets[i] = new Pet(c); this.plbls[i] = mkLabel(); } else this.pets[i].build(c); const l = this.plbls[i]; l.innerHTML = ''; if (c.name) { const t = document.createElement('span'); t.className = 'ptag'; t.textContent = c.name; l.appendChild(t); } });
      this.placed = false;
    }
    this.pid = typeof pr.pid === 'string' && /^[0-9a-f-]{36}$/.test(pr.pid) ? pr.pid : null;
    this.fp = typeof pr.fp === 'string' && /^[0-9a-f-]{36}$/.test(pr.fp) ? pr.fp : null;
    if (this.person) this.person.m.root.userData.remoteRef = this;
    this.pets.forEach((d, i) => { d.owner = { kind: 'remote', nick, rid: this.rid, idx: i, pid: this.pid, fp: this.fp }; });
    if (this.nick !== nick) { this.nick = nick; this.lbl.innerHTML = ''; const t = document.createElement('span'); t.className = 'tag plain'; t.textContent = nick; this.lbl.appendChild(t); }
    return true;
  }
  setPos(p, q) {
    if (!Array.isArray(p)) return; this.tp = p.map(Number);
    if (Array.isArray(q)) this.tq = Array.isArray(q[0]) ? q.slice(0, MAX_PETS).map(a => Array.isArray(a) ? a.map(Number) : null) : [q.map(Number)];
  }
  say(m) {
    const now = performance.now();
    if (m.o && !bad(m.o)) { this.bub.innerHTML = ''; const b = document.createElement('div'); b.className = 'bubble'; b.textContent = String(m.o).slice(0, 80); this.bub.appendChild(b); this.bubUntil = now + 8000; }
    if (m.ps && !bad(m.ps)) { this.pi = clamp(+m.pi || 0, 0, MAX_PETS - 1); this.pbub.innerHTML = ''; const b = document.createElement('div'); b.className = 'bubble pet'; b.textContent = String(m.ps).slice(0, 80); this.pbub.appendChild(b); this.pbubUntil = now + 6500; }
    if (m.lt && m.lt !== this.lt && Date.now() - m.lt < 12000 && this.person) { this.lt = m.lt; releaseLantern(this.person.pos.x, this.person.pos.y + 1.8, this.person.pos.z); }
  }
  hideAll() { [this.lbl, this.bub, this.pbub, ...this.plbls].forEach(l => l.style.display = 'none'); if (this.person) this.person.setVisible(false); this.pets.forEach(d => d.setVisible(false)); }
  tick(dt, now) {
    if (!this.person || !this.tp) { this.hideAll(); return; }
    this.person.setVisible(true); this.pets.forEach(d => d.setVisible(true));
    const Pp = this.person, k = 1 - Math.exp(-dt * 6);
    if (!this.placed) { this.placed = true; Pp.pos.set(this.tp[0], 0, this.tp[1]); this.pets.forEach((d, i) => { const q = this.tq[i]; if (q) d.pos.set(q[0], 0, q[1]); else d.pos.set(this.tp[0] + .8 + i * .4, 0, this.tp[1] + .8); }); }
    this.prev.copy(Pp.pos); Pp.pos.x = lerp(Pp.pos.x, this.tp[0], k); Pp.pos.z = lerp(Pp.pos.z, this.tp[1], k); Pp.head = turn(Pp.head, this.tp[2] || 0, k);
    Pp.spd = lerp(Pp.spd, Math.hypot(Pp.pos.x - this.prev.x, Pp.pos.z - this.prev.z) / Math.max(dt, 1e-3), .2); Pp.tick(dt);
    this.pets.forEach((D, i) => {
      const q = this.tq[i]; this.dprev.copy(D.pos);
      if (q) { D.pos.x = lerp(D.pos.x, q[0], k); D.pos.z = lerp(D.pos.z, q[1], k); D.head = turn(D.head, q[2] || 0, k); if (q[3] > .05 && D.jumpY <= 0) D.hop(3); D.sitting = !!q[4]; D.happy = q[5] ? .3 : 0; }
      D.spd = lerp(D.spd, Math.hypot(D.pos.x - this.dprev.x, D.pos.z - this.dprev.z) / Math.max(dt, 1e-3), .2); D.tick(dt);
      place(this.plbls[i], D.pos.x, D.pos.y + D.m.labelH + .12 + (D.m.hover || 0), D.pos.z);
    });
    const SP = this.pets[this.pi] || this.pets[0];
    if (SP && now < (this.pbubUntil || 0)) place(this.pbub, SP.pos.x, SP.pos.y + SP.m.labelH + .5, SP.pos.z); else this.pbub.style.display = 'none';
    place(this.lbl, Pp.pos.x, Pp.pos.y + 2.0, Pp.pos.z);
    if (now < (this.bubUntil || 0)) place(this.bub, Pp.pos.x, Pp.pos.y + 2.45, Pp.pos.z); else this.bub.style.display = 'none';
  }
  dispose() { if (this.person) this.person.remove(); this.pets.forEach(d => d.remove()); [this.lbl, this.bub, this.pbub, ...this.plbls].forEach(l => l.remove()); }
}
function syncPresence() {
  if (!chan) return; const st = chan.presenceState(), seen = new Set();
  for (const k in mapCount) delete mapCount[k];
  mapCount[curMap] = 1;
  for (const id in st) {
    if (id === myId) continue; const pr = (st[id] || [])[0]; if (!pr) continue;
    const mk = MAPS.some(m => m.k === pr.map) ? pr.map : 'meadow'; mapCount[mk] = (mapCount[mk] || 0) + 1;
    if (mk !== curMap) continue;   /* 다른 곳에 있는 사람은 보이지 않음 */
    let r = remotes.get(id), isNew = !r; if (!r) { r = new Remote(); r.rid = id; remotes.set(id, r); }
    if (r.apply(pr)) { seen.add(id); if (isNew && state === 'walk') toast(String(pr.n || '누군가').slice(0, 14) + '님이 함께 걷기 시작했습니다'); }
  }
  for (const [id, r] of remotes) if (!seen.has(id)) { r.dispose(); remotes.delete(id); }
  $('#peopleN').textContent = remotes.size + 1;
}


/* ---------------- 친구 · 선물 · 공동 보호자 (SQL 1145) ----------------
   친구·선물은 「저장하기」로 계정에 저장한 사람끼리만. 상대는 공개 번호(pub_id)로만 찾고, 계정 번호·이메일은 쓰지 않습니다.
   공동 보호자: 내 계정 「함께 쓰기」에서 두 사람이 모두 「무지개 산책」을 켜면 상대의 아이들도 내 들판에서 함께 걷습니다(보기·걷기만, 고치기는 각자). */
const UUID_RE = /^[0-9a-f-]{36}$/;
const social = { ok: false, ready: false, list: [], cg: [], timer: 0, gifts: [], cgOn: new Set() };
/* 서버 준비 확인(SQL 1145): 함수가 없으면 친구·선물·공동 보호자 단추를 아예 보이지 않습니다 */
async function socialProbe() {
  if (!sb) return false;
  try { const { error } = await sb.rpc('everwalk_friend_list'); social.ready = !error || !(error.code === 'PGRST202' || /schema cache|does not exist|Could not find/i.test(String(error.message || ''))); } catch (e) { social.ready = false; }
  $('#friendBtn').classList.toggle('hidden', !social.ready); return social.ready;
}
const cgPets = [], cgLabels = [];
function myFp() { return session && savedKey && P.pid && UUID_RE.test(String(P.pid)) ? P.pid : null; }
const friendOf = pub => social.list.find(f => f.pub === pub) || null;
function onlineBy(pub) { for (const r of remotes.values()) if (r.fp && r.fp === pub) return r; return null; }
function agoText(ts) {
  if (!ts) return '접속 기록이 없습니다';
  const m = Math.max(0, (Date.now() - new Date(ts).getTime()) / 6e4);
  if (m < 3) return '방금 전에 들어왔습니다'; if (m < 60) return Math.round(m) + '분 전에 들어왔습니다';
  const h = m / 60; if (h < 24) return Math.round(h) + '시간 전에 들어왔습니다';
  const d = h / 24; if (d < 30) return Math.round(d) + '일 전에 들어왔습니다';
  return new Date(ts).toLocaleDateString('ko-KR') + '에 들어왔습니다';
}
async function socialInit() {
  if (!social.ready && !(await socialProbe())) return;
  if (!sb || !myFp()) { social.ok = false; updFriendDot(); return; }
  try { const r = await sb.rpc('everwalk_touch'); if (r.error) { social.ok = false; updFriendDot(); return; } } catch (e) { return; }
  social.ok = true;
  await Promise.all([refreshFriends(), refreshCg()]);
  await loadGifts(); if (state === 'walk') { flushGifts(); spawnCg(); }
  warmSync(); walInit(); setTimeout(() => askNotify(false), 60000);
  clearInterval(social.timer);
  social.timer = setInterval(() => { if (document.visibilityState === 'visible' && social.ok) sb.rpc('everwalk_touch').then(() => { }, () => { }); }, 240000);
}
async function refreshFriends() {
  if (!social.ok) return;
  try { const { data, error } = await sb.rpc('everwalk_friend_list'); if (!error && Array.isArray(data)) social.list = data.filter(f => f && UUID_RE.test(String(f.pub)) && !bad(f.nick)).map(f => Object.assign(f, { pets: (Array.isArray(f.pets) ? f.pets : []).filter(x => x && !bad(x.name)).slice(0, MAX_PETS) })); } catch (e) { }
  updFriendDot();
}
async function refreshCg() {
  if (!social.ok) return;
  try { const { data, error } = await sb.rpc('everwalk_coguard_pets'); if (!error && Array.isArray(data)) social.cg = data.filter(x => x && UUID_RE.test(String(x.pub)) && !bad(x.nick)); } catch (e) { }
}
function updFriendDot() { const n = social.list.filter(f => f.status === 'pending' && !f.mine).length + social.gifts.length; const el = $('#friendDot'); if (el) el.classList.toggle('hidden', !n); }

async function addFriend(pub, nick) {
  if (!sb || !pub) return;
  if (!myFp()) { await dialog('친구 맺기', '<p style="margin:0">친구를 맺으려면 먼저 위쪽 「저장하기」로 DATASMITH 계정에 저장해 주시길 바랍니다. 상대도 저장한 경우에만 친구가 됩니다.</p>', [['확인', true, true]]); return; }
  if (!social.ok) await socialInit();
  if (!social.ok) { toast('친구 기능을 아직 쓸 수 없습니다. 잠시 뒤 다시 눌러 주시길 바랍니다.'); return; }
  let res = null;
  try { const { data, error } = await sb.rpc('everwalk_friend_request', { p_pub: pub }); if (error) { toast(isMfaErr(error) ? '2단계 인증을 마쳐야 친구를 맺을 수 있습니다.' : '친구 요청을 보내지 못했습니다. 다시 눌러 주시길 바랍니다.', 4200); return; } res = data || {}; } catch (e) { return; }
  const n = String(nick || '상대').slice(0, 14), w = res.why;
  const msg = { sent: n + '님에게 친구 요청을 보냈습니다. 상대가 수락하면 친구가 됩니다.', accepted: n + '님과 친구가 되었습니다.', already: '이미 친구입니다.', pending: '이미 친구 요청을 보냈습니다. 상대의 수락을 기다리는 중입니다.', need_save: '먼저 「저장하기」로 계정에 저장해 주시길 바랍니다.', none: '상대가 아직 계정에 저장하지 않아 친구를 맺을 수 없습니다.', self: '내 계정입니다.', limit: '오늘 보낼 수 있는 친구 요청 수를 넘었습니다. 내일 다시 해 주시길 바랍니다.' }[w] || '친구 요청을 보내지 못했습니다.';
  toast(msg, 4400); Snd.bell(880, .02); if (w === 'sent' || w === 'accepted') setTimeout(() => askNotify(false), 4600);
  if (chanReady && (w === 'sent' || w === 'accepted')) chan.send({ type: 'broadcast', event: 'friend', payload: { to: pub, n: P.me.nick, w } }).catch(() => { });
  refreshFriends();
}
async function respondFriend(f, accept) {
  try { const { error } = await sb.rpc('everwalk_friend_respond', { p_pub: f.pub, p_accept: !!accept }); if (error) { toast('처리하지 못했습니다. 다시 눌러 주시길 바랍니다.'); return; } } catch (e) { return; }
  toast(accept ? f.nick + '님과 친구가 되었습니다' : '요청을 거절했습니다');
  if (accept && chanReady) chan.send({ type: 'broadcast', event: 'friend', payload: { to: f.pub, n: P.me.nick, w: 'accepted' } }).catch(() => { });
  await refreshFriends();
}
async function removeFriend(f) {
  try { const { error } = await sb.rpc('everwalk_friend_remove', { p_pub: f.pub }); if (error) { toast('처리하지 못했습니다. 다시 눌러 주시길 바랍니다.'); return; } } catch (e) { return; }
  toast(f.status === 'accepted' ? '친구를 끊었습니다' : '요청을 취소했습니다'); await refreshFriends();
}

async function showPerson(r) {
  const f = r.fp ? friendOf(r.fp) : null, names = r.pets.map(d => d.cfg.name).filter(Boolean);
  const html = `<div class="pcard"><div><div class="nm">${esc(r.nick || '함께 걷는 사람')}</div>${names.length ? `<div class="meta">함께 걷는 아이 · ${names.map(esc).join(', ')}</div>` : ''}</div>`
    + (f && f.status === 'accepted' ? '<div class="meta">친구입니다</div>' : '')
    + (!r.fp ? '<div class="meta">아직 계정에 저장하지 않은 분이라 친구를 맺을 수 없습니다.</div>' : '') + '</div>';
  const btns = [['닫기', 'close']];
  if (social.ready && r.fp && r.fp !== myFp()) btns.push(f && f.status === 'accepted' ? ['선물하기', 'gift', true] : f && f.mine ? ['친구 요청 보냄', 'close'] : [f ? '친구 수락' : '친구 맺기', 'add', true]);
  const v = await dialog('함께 걷는 사람', html, btns);
  if (v === 'add') { if (f && !f.mine) respondFriend(f, true); else addFriend(r.fp, r.nick); }
  if (v === 'gift') openGift(f, 0);
}

/* 선물 */
function giftChips(list, kind) { return list.map(x => `<button class="chip" type="button" data-g="${esc(x)}" data-k="${kind}">${esc(x)}</button>`).join(''); }
function openGift(f, pi) {
  if (!f || f.status !== 'accepted') { toast('친구에게만 선물할 수 있습니다.'); return; }
  const pets = f.pets.length ? f.pets : [{ name: '', sp: 'dog', lk: '' }];
  let sel = clamp(+pi || 0, 0, pets.length - 1);
  const body = () => {
    const p = pets[sel], sp = EW.SPECIES[p.sp] ? p.sp : 'dog';
    const likes = p.lk && !bad(p.lk) ? [String(p.lk).slice(0, 30)] : [];
    return (pets.length > 1 ? `<div class="glab">받을 아이</div><div class="chips" id="gPets">${pets.map((x, i) => `<button class="chip" type="button" data-i="${i}" aria-pressed="${i === sel}">${esc(x.name || '아이 ' + (i + 1))}</button>`).join('')}</div>` : `<p style="margin:0 0 6px">${esc(p.name || '친구의 아이')}에게 보낼 선물을 고르시길 바랍니다.</p>`)
      + (likes.length ? `<div class="glab">좋아하던 것</div><div class="chips">${giftChips(likes, 'like')}</div>` : '')
      + `<div class="glab">간식</div><div class="chips">${giftChips((EW.SNACKS[sp] || EW.SNACKS.dog).slice(0, 10), 'snack')}</div>`
      + `<div class="glab">장난감·쉴 곳</div><div class="chips">${giftChips(EW.GIFT_TOYS[sp] || EW.GIFT_TOYS.dog, 'toy')}</div>`
      + '<p class="gnote">선물은 친구가 다음에 들판에 들어오면 아이에게 전해집니다.</p>';
  };
  dialog(f.nick + '님의 아이에게 선물하기', body(), [['닫기', null]]);
  const bind = () => {
    const B = $('#dlgB');
    B.querySelectorAll('#gPets [data-i]').forEach(b => b.onclick = () => { sel = +b.dataset.i; B.innerHTML = body(); bind(); });
    B.querySelectorAll('[data-g]').forEach(b => b.onclick = async () => { B.querySelectorAll('[data-g]').forEach(x => x.disabled = true); const ok = await sendGift(f, sel, b.dataset.g, b.dataset.k); if (ok) { const c = $('#dlgR button'); c && c.click(); } else B.querySelectorAll('[data-g]').forEach(x => x.disabled = false); });
  };
  bind();
}
async function sendGift(f, pi, item, kind) {
  if (bad(item)) return false;
  let d = null;
  try { const r = await sb.rpc('everwalk_gift_send', { p_pub: f.pub, p_pet: pi, p_item: item, p_kind: kind }); if (r.error) { toast('선물을 보내지 못했습니다. 다시 눌러 주시길 바랍니다.'); return false; } d = r.data || {}; } catch (e) { return false; }
  if (!d.ok) { toast(d.why === 'limit' ? '오늘 보낼 수 있는 선물 수를 넘었습니다. 내일 다시 보내 주시길 바랍니다.' : d.why === 'not_friend' ? '친구에게만 선물할 수 있습니다.' : '선물을 보내지 못했습니다. 다시 눌러 주시길 바랍니다.', 4200); return false; }
  const pn = (f.pets[pi] && f.pets[pi].name) || '친구의 아이';
  toast(pn + '에게 「' + item + '」 선물을 보냈습니다', 3600); Snd.sparkle(); warmAdd(3); askNotify(false);
  const r = onlineBy(f.pub), dd = r && r.pets[pi];
  if (dd) { dd.hop(2.4); dd.happy = 3; for (let i = 0; i < 5; i++) setTimeout(() => heart(dd.pos.x, dd.pos.y + dd.m.labelH, dd.pos.z), i * 160); }
  if (chanReady) chan.send({ type: 'broadcast', event: 'gift', payload: { to: f.pub } }).catch(() => { });
  return true;
}
let giftBusy = false;
async function loadGifts() {
  if (!social.ok || giftBusy) return; giftBusy = true;
  try {
    const { data, error } = await sb.rpc('everwalk_gift_inbox');
    if (!error && Array.isArray(data)) data.forEach(g => { if (g && UUID_RE.test(String(g.id)) && !social.gifts.some(x => x.id === g.id)) social.gifts.push(g); });
  } catch (e) { } finally { giftBusy = false; }
  updFriendDot();
}
async function checkGifts() { await loadGifts(); if (state === 'walk') flushGifts(); }
function flushGifts() {
  if (state !== 'walk' || !social.gifts.length) return;
  const list = social.gifts.splice(0), ids = list.map(g => g.id); updFriendDot();
  sb.rpc('everwalk_gift_seen', { p_ids: ids }).then(() => { }, () => { });
  let k = 0;
  list.forEach(g => { if (bad(g.from) || bad(g.item)) return; setTimeout(() => showGift(g), 400 + (k++) * 4200); });
}
function showGift(g) {
  const d = myPets[clamp(+g.pi || 0, 0, myPets.length - 1)] || myPet; if (!d) return;
  const n = d.cfg.name || '우리 아이', from = String(g.from || '친구').slice(0, 14), item = String(g.item || '').slice(0, 30);
  caption(from + '님이 ' + n + '에게 「' + item + '」 선물을 보냈습니다', 3800);
  d.hop(2.8); d.happy = 3; for (let i = 0; i < 6; i++) setTimeout(() => heart(d.pos.x, d.pos.y + d.m.labelH, d.pos.z), i * 150);
  const line = pick(EW.GIFT_THANKS || ['선물 받았어. {item}.']).replace(/\{from\}/g, from).replace(/\{item\}/g, item);
  if (d === myPet) petSay(line, 6000); else floatLine(d, line);
  Snd.bell(990, .03);
}

/* 공동 보호자의 아이들 — 내 들판에서 함께 걷기(이번 산책에서만, 저장하지 않음) */
function spawnCg() {
  if (state !== 'walk') return;
  const want = [];
  social.cg.forEach(x => { if (!social.cgOn.has(x.pub)) return; const pl = [x.pet].concat(x.pet && Array.isArray(x.pet.more) ? x.pet.more : []).filter(Boolean).slice(0, MAX_PETS); pl.forEach((raw, i) => { const c = cleanPet(raw); if (bad(c.name)) return; if (c.card) { if (bad(c.card.lk)) c.card.lk = ''; if (bad(c.card.in)) c.card.in = ''; } want.push({ c, nick: String(x.nick || '').slice(0, 14), pub: x.pub, i }); }); });
  cgPets.splice(0).forEach(d => d.remove()); cgLabels.splice(0).forEach(l => l.remove());
  want.slice(0, 6).forEach(w => { const d = new Pet(w.c); d.owner = { kind: 'cg', nick: w.nick, pid: w.pub, idx: w.i }; d.pos.set(player.pos.x + rand(-2, 2), 0, player.pos.z + rand(1, 3)); d.mode = 'reunion'; cgPets.push(d); const l = mkLabel(); if (w.c.name) l.innerHTML = `<span class="ptag" style="opacity:.8">${esc(w.c.name)}</span>`; cgLabels.push(l); });
}
function tickCg(dt) {
  const base = myPets.length - 1;
  cgPets.forEach((d, i) => { companionThink(d, base + i, dt); d.tick(dt); const l = cgLabels[i]; if (l) place(l, d.pos.x, d.pos.y + d.m.labelH + (d.m.hover || 0) + .1, d.pos.z); });
}

/* 친구 목록 */
async function openFriends() {
  if (!myFp()) {
    const v = await dialog('친구', '<p style="margin:0 0 8px">친구를 맺고 선물을 주고받으려면 위쪽 「저장하기」로 DATASMITH 계정에 저장해 주시길 바랍니다.</p><p style="margin:0">함께 돌보던 가족은 내 계정의 「함께 쓰기」에서 공동 보호자로 연결할 수 있습니다.</p>', [['닫기', null], ['공동 보호자 연결하기', 'cg', true]]);
    if (v === 'cg') location.href = '/account.html#share'; return;
  }
  if (!social.ok) await socialInit();
  await Promise.all([refreshFriends(), refreshCg()]);
  const inc = social.list.filter(f => f.status === 'pending' && !f.mine), out = social.list.filter(f => f.status === 'pending' && f.mine), ok = social.list.filter(f => f.status === 'accepted');
  const petTxt = f => f.pets.map(x => x.name).filter(Boolean).map(esc).join(', ');
  const row = (f, sub, btns) => `<div class="frow"><div class="fi"><b>${esc(f.nick)}</b><span>${sub}</span></div><div class="fb">${btns}</div></div>`;
  const html = '<div id="fList">'
    + (inc.length ? '<div class="glab">받은 친구 요청</div>' + inc.map(f => row(f, petTxt(f) || '&nbsp;', `<button class="btn mini" type="button" data-rej="${f.pub}">거절</button><button class="btn mini primary" type="button" data-acc="${f.pub}">수락</button>`)).join('') : '')
    + `<div class="glab">친구 ${ok.length}명</div>`
    + (ok.length ? ok.map(f => { const on = onlineBy(f.pub); return row(f, (on ? '<i class="on"></i>지금 들판에 있습니다' : esc(agoText(f.seen))) + (petTxt(f) ? ' · ' + petTxt(f) : ''), `<button class="btn mini" type="button" data-del="${f.pub}" aria-label="${esc(f.nick)} 친구 끊기">끊기</button><button class="btn mini primary" type="button" data-gift="${f.pub}">선물하기</button>`); }).join('')
      : '<p class="gnote">들판에서 다른 사람이나 그 아이를 누르면 친구를 맺을 수 있습니다.</p>')
    + (out.length ? '<div class="glab">보낸 요청</div>' + out.map(f => row(f, '상대의 수락을 기다리는 중입니다', `<button class="btn mini" type="button" data-del="${f.pub}">요청 취소</button>`)).join('') : '')
    + '<div class="glab">공동 보호자</div>'
    + (social.cg.length ? social.cg.map(x => { const pl = [x.pet].concat(x.pet && Array.isArray(x.pet.more) ? x.pet.more : []).filter(Boolean).map(y => y.name).filter(n => n && !bad(n)); const on = social.cgOn.has(x.pub); return `<div class="frow"><div class="fi"><b>${esc(x.nick)}</b><span>${pl.map(esc).join(', ') || '&nbsp;'}</span></div><div class="fb"><button class="btn mini${on ? '' : ' primary'}" type="button" data-cg="${x.pub}">${on ? '그만 걷기' : '함께 걷기'}</button></div></div>`; }).join('')
      : '<p class="gnote">함께 돌보던 가족과 내 계정 「함께 쓰기」에서 연결하고 「무지개 산책」을 서로 켜면, 그 가족의 아이들도 이 들판에서 함께 걸을 수 있습니다.</p>')
    + '<a class="btn mini" style="margin-top:10px;width:100%" href="/account.html#share">공동 보호자 연결하기 (내 계정 · 함께 쓰기)</a></div>';
  dialog('친구와 공동 보호자', html, [['닫기', null]]);
  const L = $('#fList'), by = pub => social.list.find(f => f.pub === pub);
  L.querySelectorAll('[data-acc]').forEach(b => b.onclick = async () => { b.disabled = true; await respondFriend(by(b.dataset.acc), true); reopen(); });
  L.querySelectorAll('[data-rej]').forEach(b => b.onclick = async () => { b.disabled = true; await respondFriend(by(b.dataset.rej), false); reopen(); });
  L.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const f = by(b.dataset.del); if (f.status === 'accepted' && !confirm(f.nick + '님과 친구를 끊으시겠습니까?')) return; b.disabled = true; await removeFriend(f); reopen(); });
  L.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => { const f = by(b.dataset.gift); const c = $('#dlgR button'); c && c.click(); openGift(f, 0); });
  L.querySelectorAll('[data-cg]').forEach(b => b.onclick = () => { const k = b.dataset.cg; social.cgOn.has(k) ? social.cgOn.delete(k) : social.cgOn.add(k); spawnCg(); reopen(); });
  function reopen() { const c = $('#dlgR button'); c && c.click(); setTimeout(openFriends, 60); }
}


/* ---------------- 나이 · 사람 나이 (대략) ---------------- */
function monthsBetween(a, b) { const x = new Date(a + 'T00:00:00'), y = b ? new Date(b + 'T00:00:00') : new Date(); let m = (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()); if (y.getDate() < x.getDate()) m--; return m; }
function ageWord(m) { const y = Math.floor(m / 12), r = m % 12; if (y < 1) return Math.max(1, m) + '개월'; return y < 3 && r ? `${y}살 ${r}개월` : `${y}살`; }
/* 강아지·고양이에 흔히 쓰는 환산: 첫 해 15살, 둘째 해 24살, 그 뒤로 해마다 고양이 4살 · 강아지는 몸 크기에 따라 4·5·6살 */
function humanAge(c, m) {
  if (!['dog', 'cat'].includes(c.sp) || m < 1) return null;
  const y = m / 12; let k = 4;
  if (c.sp === 'dog') { const z = (+c.s || .85) * (+c.size || 1); k = z < .75 ? 4 : z < 1 ? 5 : 6; }
  return Math.max(1, Math.round(y <= 1 ? 15 * y : y <= 2 ? 15 + 9 * (y - 1) : 24 + k * (y - 2)));
}
function ageLines(c) {
  const k = c.card || {}; if (!k.b) return [];
  const out = [], hn = m => { const h = humanAge(c, m); return h ? ` · 사람 나이로 약 ${h}살` : ''; };
  if (k.r && k.r >= k.b) { const m1 = monthsBetween(k.b, k.r), m2 = monthsBetween(k.b); if (m1 >= 0) out.push(`무지개 다리를 건널 때 ${ageWord(m1)}${hn(m1)}`); if (m2 > m1 + 11) out.push(`지금이었다면 ${ageWord(m2)}${hn(m2)}`); }
  else { const m = monthsBetween(k.b); if (m >= 0) out.push(`지금 ${ageWord(m)}${hn(m)}`); }
  return out;
}
function updAgeLine() {
  const el = $('#ageLine'); if (!el) return;
  const l = ageLines(P.pet); el.classList.toggle('hidden', !l.length);
  el.innerHTML = l.map(esc).join('<br>') + (['dog', 'cat'].includes(P.pet.sp) && l.length ? '<br><span style="opacity:.8">사람 나이는 강아지·고양이에 흔히 쓰는 환산 기준으로 낸 대략의 값입니다(강아지는 몸 크기에 따라 다릅니다).</span>' : '');
}

/* ---------------- 온기 — 레벨·순위 없이, 아이와 함께한 행동마다 조금씩 쌓입니다 ----------------
   쓰다듬기·공·간식·함께 하기 2 · 이름 부르기·말 걸기·다른 아이 쓰다듬기 1 · 걷기 40걸음쯤마다 1 · 선물 3 · 마음 등불 5 · 그날 처음 들어오면 5 (하루 300까지)
   저장한 사람은 서버(sql/1146)에도 쌓여 「모두의 하늘」에 함께 모입니다. 저장하지 않은 사람은 이 기기에만 쌓입니다. */
const WARM_KEY = 'everwalk-warm-v1';
const warm = (() => { try { const v = JSON.parse(localStorage.getItem(WARM_KEY) || 'null'); if (v && typeof v === 'object') return { total: +v.total || 0, pets: v.pets && typeof v.pets === 'object' ? v.pets : {}, day: String(v.day || ''), today: +v.today || 0, first: String(v.first || '') }; } catch (e) { } return { total: 0, pets: {}, day: '', today: 0, first: '' }; })();
const warmPend = {}; let warmWalk = 0, warmOff = false;
const kstDay = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const WARM_MS = [10, 30, 50, 100, 150, 200, 300, 500, 700, 1000];
const isMissingFn = e => !!e && (e.code === 'PGRST202' || /schema cache|does not exist|Could not find/i.test(String(e.message || '')));
function warmSave() { try { localStorage.setItem(WARM_KEY, JSON.stringify(warm)); } catch (e) { } }
function petWarm(i) { return Math.max(0, +warm.pets[i] || 0); }
function nextMs(v) { for (const m of WARM_MS) if (m > v) return m; return Math.floor(v / 500) * 500 + 500; }
function warmAdd(n) {
  if (state !== 'walk' || !myPet || !(n > 0)) return;
  const d = kstDay(); if (warm.day !== d) { warm.day = d; warm.today = 0; }
  if (warm.today >= 300) return;
  n = Math.min(n, 300 - warm.today);
  const i = clamp(P.cur || 0, 0, 4), before = petWarm(i), ms = nextMs(before);
  warm.total += n; warm.today += n; warm.pets[i] = before + n; warmSave();
  warmPend[i] = (warmPend[i] || 0) + n;
  updWarmPill(true);
  if (before + n >= ms) warmMilestone(ms);
  growSync(true);
}
function warmVisit() { const d = kstDay(); if (warm.first !== d) { warm.first = d; warmSave(); setTimeout(() => warmAdd(5), 2500); } }
function warmMilestone(ms) {
  const n = P.pet.name || '우리 아이';
  setTimeout(() => {
    caption(`${n}${jong(n) ? '과' : '와'} 나눈 온기가 ${ms.toLocaleString('ko-KR')}이 되었습니다`, 3800);
    if (myPet) { myPet.hop(2.6); myPet.happy = 3; for (let k = 0; k < 5; k++) setTimeout(() => heart(myPet.pos.x, myPet.pos.y + myPet.m.labelH, myPet.pos.z), k * 140); }
    petSay(pick(EW.WARM_LINES || ['고마워.']), 6000); Snd.sparkle();
  }, 700);
}
/* 유대 단계(2026-11-17 대표 지시: 온기 숫자만으로는 뜻을 알기 어려움 — 단계와 다음 목표를 보여 줌). 순위는 없고, 아이마다 따로 오름 */
const BOND = [[0, '첫 인사'], [20, '눈맞춤'], [60, '산책 친구'], [120, '단짝'], [200, '마음 친구'], [350, '한마음'], [500, '별빛 단짝'], [800, '늘 곁에'], [1200, '영원한 단짝']];
function bondOf(v) { let i = 0; while (i + 1 < BOND.length && v >= BOND[i + 1][0]) i++; const nx = BOND[i + 1] || null; return { lv: i + 1, name: BOND[i][1], next: nx, pct: nx ? Math.round((v - BOND[i][0]) / (nx[0] - BOND[i][0]) * 100) : 100 }; }
function updWarmPill(bump) {
  const el = $('#warmN'); if (!el) return;
  { const wv = petWarm(clamp(P.cur || 0, 0, 4)); el.textContent = 'Lv.' + bondOf(wv).lv + ' · ' + wv.toLocaleString('ko-KR'); }
  if (bump) { const p = $('#warmPill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
}
async function warmFlush() {
  if (warmOff || !sb || !myFp()) return;
  const k = Object.keys(warmPend).find(x => warmPend[x] > 0); if (k === undefined) return;
  const n = Math.min(warmPend[k], 30);
  try {
    const { data, error } = await sb.rpc('everwalk_warm_add', { p_n: n, p_pet: +k });
    if (error) { if (isMissingFn(error)) warmOff = true; return; }
    warmPend[k] = Math.max(0, warmPend[k] - n);
    if (data && data.sky) setSky(data.sky);
  } catch (e) { }
}
setInterval(warmFlush, 7000);
async function warmSync() {
  if (warmOff || !sb || !myFp()) return;
  try {
    const { data, error } = await sb.rpc('everwalk_warm_get');
    if (error) { if (isMissingFn(error)) warmOff = true; return; }
    if (data && +data.total > warm.total) { warm.total = +data.total; for (const k in (data.pets || {})) warm.pets[k] = Math.max(petWarm(k), +data.pets[k] || 0); warmSave(); updWarmPill(); growSync(false); }
  } catch (e) { }
}


/* ---------------- 들판의 모습 — 온기가 쌓일수록 들판에 새 모습이 하나씩 생깁니다 (내 들판에만, 저장 없이 온기 합계로 정함) ----------------
   말은 「생겼습니다·피었습니다」처럼 있는 그대로만 씁니다(좋아졌다·나아졌다 같은 비교 표현은 쓰지 않음 — 대표 지시). */
const GROW = [
  [20, 'dandelion', '들판에 민들레가 피었습니다', '민들레'],
  [60, 'butterfly', '나비가 더 날아왔습니다', '나비'],
  [120, 'wildflower', '들꽃이 곳곳에 피었습니다', '들꽃'],
  [200, 'petals', '꽃잎이 바람에 날립니다', '꽃잎 바람'],
  [350, 'sunflower', '해바라기가 자랐습니다', '해바라기'],
  [500, 'firefly', '반딧불이 나타났습니다', '반딧불'],
  [700, 'pond', '작은 연못이 생겼습니다', '작은 연못'],
  [1000, 'ring', '무지개 꽃길이 생겼습니다', '무지개 꽃길'],
  [1500, 'stars', '하늘에 별똥별이 지나갑니다', '별똥별'],
  [2000, 'shelter', '아이의 쉼터가 생겼습니다', '아이의 쉼터']
];
const grown = new Set(), growFx = { petals: null, fireflies: null, star: null, starT: 6 };
function growStage(v) { return GROW.filter(g => v >= g[0]); }
function placeFlowers(list, cols, r0, r1) {
  const N = list.length, head = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a1a1a }), N);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(.012, .016, 1, 5), new THREE.MeshLambertMaterial({ color: 0x6fae55 }), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  list.forEach(([x, z], i) => { const y = terrain(x, z), h = rand(.16, .34), r = rand(r0, r1); m4.compose(_v3.set(x, y + h / 2, z), q, _s3.set(1, h, 1)); stem.setMatrixAt(i, m4); m4.compose(_v3.set(x, y + h + r * .4, z), q, _s3.set(r, r * .7, r)); head.setMatrixAt(i, m4); head.setColorAt(i, c.set(pick(cols))); });
  scene.add(stem, head);
}
function spotsAround(cx, cz, n, rad) { const a = []; while (a.length < n) { const x = cx + rand(-rad, rad), z = cz + rand(-rad, rad); if (Math.hypot(x - cx, z - cz) > rad || Math.hypot(x, z) > 53) continue; a.push([x, z]); } return a; }
function buildGrow(key) {
  if (grown.has(key)) return; grown.add(key);
  if (key === 'dandelion') { for (const [cx, cz] of [[-6, 40], [7, 36], [-3, 26], [10, 46]]) placeFlowers(spotsAround(cx, cz, 34, 3.2), ['#ffd83a', '#ffe36a', '#ffffff', '#fff6d8'], .06, .1); }
  else if (key === 'butterfly') {
    const wing = new THREE.PlaneGeometry(.16, .12); wing.translate(.08, 0, 0); const cols = ['#ffffff', '#ffe58a', '#ffc2d6', '#cdbbff', '#a8dcff', '#ffb38a'];
    for (let i = 0; i < 12; i++) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: pick(cols), side: THREE.DoubleSide }); const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m); r.scale.x = -1; g.add(l, r); scene.add(g); butterflies.push({ g, l, r, cx: rand(-20, 20), cz: rand(10, 48), ph: rand(0, 10), sp: rand(.12, .3), rad: rand(2, 6) }); }
  }
  else if (key === 'wildflower') { const L = []; for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, r = rand(8, 48); L.push(...spotsAround(Math.cos(a) * r, Math.sin(a) * r, 18, 2.4)); } placeFlowers(L, ['#ff9fc0', '#ffffff', '#c9b6ff', '#ffb38a', '#9fd8ff', '#fff19a'], .05, .085); }
  else if (key === 'petals') {
    const N = 260, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = rand(-30, 30); pos[i * 3 + 1] = rand(0, 9); pos[i * 3 + 2] = rand(0, 55); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    growFx.petals = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc7d8, size: .16, map: glowTex, transparent: true, depthWrite: false, opacity: .9 })); scene.add(growFx.petals);
  }
  else if (key === 'sunflower') {
    const stemM = std('#6fa64e', .8), petalM = std('#ffcf3a', .7), coreM = std('#6a4426', .9), leafM = std('#7cb85a', .8);
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1, x = side * rand(4.5, 6.5), z = 30 + Math.floor(i / 2) * 3.2 + rand(-.5, .5), h = rand(1.1, 1.5), g = new THREE.Group(); g.position.set(x, terrain(x, z), z); g.rotation.y = side > 0 ? -1.2 : 1.2;
      add(g, new THREE.CylinderGeometry(.03, .04, h, 6), stemM, [0, h / 2, 0]);
      for (const s of [-1, 1]) add(g, SPH, leafM, [s * .12, h * .45, 0], [.14, .03, .07], [0, 0, s * .5]);
      const hd = new THREE.Group(); hd.position.set(0, h, .04); hd.rotation.x = .35; g.add(hd);
      for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; add(hd, SPH, petalM, [Math.cos(a) * .16, Math.sin(a) * .16, 0], [.075, .035, .02], [0, 0, a]); }
      add(hd, SPH, coreM, [0, 0, .02], [.11, .11, .04]);
      scene.add(g);
    }
  }
  else if (key === 'firefly') {
    const N = 90, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 30; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = rand(.3, 1.8); pos[i * 3 + 2] = Math.sin(a) * r + 18; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.userData.base = pos.slice();
    growFx.fireflies = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xeaff9a, size: .28, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); scene.add(growFx.fireflies);
  }
  else if (key === 'pond') {
    const cx = -15, cz = 24, y = terrain(cx, cz) + .03, g = new THREE.Group(); g.position.set(cx, y, cz);
    const w = new THREE.Mesh(new THREE.CircleGeometry(3, 40), new THREE.MeshStandardMaterial({ color: '#8ccfe8', roughness: .08, metalness: .15, transparent: true, opacity: .92 })); w.rotation.x = -Math.PI / 2; g.add(w);
    const stoneM = std('#c9c4b8', .9);
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + rand(-.05, .05); add(g, SPH, stoneM, [Math.cos(a) * 3.1, .02, Math.sin(a) * 3.1], [rand(.18, .3), rand(.08, .14), rand(.16, .26)]); }
    const padM = std('#6fb35a', .7), lotus = std('#ffc6d8', .6);
    for (let i = 0; i < 7; i++) { const a = rand(0, TAU), r = rand(.6, 2.3), x = Math.cos(a) * r, z = Math.sin(a) * r; add(g, new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, 5.6), padM, [x, .02, z], [.32, .01, .32], [0, rand(0, TAU), 0]); if (i % 2 === 0) add(g, SPH, lotus, [x, .1, z], [.1, .08, .1]); }
    scene.add(g);
  }
  else if (key === 'ring') { const L = [], cx = 11, cz = 20; RB.forEach((col, b) => { for (let k = 0; k < 18; k++) { const a = k / 18 * TAU + b * .12, r = 2.2 + b * .32; L.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, col]); } });
    const N = L.length, head = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a1a1a }), N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    L.forEach(([x, z, col], i) => { m4.compose(_v3.set(x, terrain(x, z) + .2, z), q, _s3.set(.11, .08, .11)); head.setMatrixAt(i, m4); head.setColorAt(i, c.set(col)); }); scene.add(head); }
  else if (key === 'stars') { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6d8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); sp.scale.set(14, .5, 1); sp.visible = false; scene.add(sp); growFx.star = sp; }
  else if (key === 'shelter') {
    const cx = 15, cz = 33, g = new THREE.Group(); g.position.set(cx, terrain(cx, cz), cz); g.rotation.y = -.7;
    const wood = std('#b08460', .85), cush = std('#f6dcc8', .95), blos = std('#ffd3df', .95), trunk = std('#8a6a50', .9);
    add(g, new THREE.BoxGeometry(1.6, .08, .5), wood, [0, .42, 0]);
    for (const sx of [-.7, .7]) for (const sz of [-.18, .18]) add(g, new THREE.BoxGeometry(.07, .42, .07), wood, [sx, .21, sz]);
    add(g, new THREE.BoxGeometry(1.6, .32, .06), wood, [0, .7, -.24]);
    add(g, new THREE.CylinderGeometry(.42, .46, .14, 24), cush, [1.6, .07, .2]);
    add(g, new THREE.CylinderGeometry(.14, .2, 2.2, 10), trunk, [-1.2, 1.1, -1.1]);
    for (let k = 0; k < 5; k++) add(g, SPH, blos, [-1.2 + rand(-.7, .7), rand(2.3, 3.2), -1.1 + rand(-.7, .7)], rand(.8, 1.2));
    scene.add(g);
  }
}
function growSync(announce) {
  for (const [v, key, msg] of growStage(warm.total)) {
    if (grown.has(key)) continue; buildGrow(key);
    if (announce && state === 'walk') setTimeout(() => { caption(msg, 4200); Snd.sparkle(); }, 1800);
  }
}
function tickGrow(dt, t) {
  if (growFx.petals) { const a = growFx.petals.geometry.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * .35; p[i] += Math.sin(t * .8 + i) * dt * .3 + dt * .2; if (p[i + 1] < 0) { p[i + 1] = rand(6, 9); p[i] = rand(-30, 30); } } a.needsUpdate = true; }
  if (growFx.fireflies) { const g = growFx.fireflies.geometry, a = g.attributes.position, p = a.array, b = g.userData.base; for (let i = 0; i < p.length; i += 3) { p[i] = b[i] + Math.sin(t * .5 + i) * .6; p[i + 1] = b[i + 1] + Math.sin(t * .9 + i * .7) * .25; p[i + 2] = b[i + 2] + Math.cos(t * .45 + i) * .6; } a.needsUpdate = true; growFx.fireflies.material.opacity = .55 + Math.sin(t * 2.3) * .35; }
  if (growFx.star) { growFx.starT -= dt; const s = growFx.star; if (growFx.starT <= 0 && !s.visible) { s.visible = true; s.userData = { x: rand(-120, 0), y: rand(70, 95), z: rand(-200, -120), k: 0 }; } if (s.visible) { const u = s.userData; u.k += dt; s.position.set(u.x + u.k * 90, u.y - u.k * 30, u.z); s.material.opacity = Math.sin(Math.min(1, u.k / 1.2) * Math.PI); s.material.rotation = -.32; if (u.k > 1.2) { s.visible = false; growFx.starT = rand(14, 30); } } }
}
function nextGrow() { return GROW.find(g => warm.total < g[0]) || null; }

/* ---------------- 모두의 하늘 — 경쟁 없이, 모든 보호자의 온기가 한 하늘에 모입니다 ---------------- */
const skyS = { total: 0, goal: 3000, people: 0, lit: false, lanterns: 0, ok: false };
let skyOff = false, lanOff = false, skyLanList = [];
const skyLan = [];
const starBow = (() => {
  const N = 1100, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color(), w = new THREE.Color('#ffffff');
  for (let i = 0; i < N; i++) { const band = i % 7, a = Math.random() * Math.PI, r = 113 - band * 2.3 + (Math.random() - .5) * 1.4; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r; pos[i * 3 + 2] = (Math.random() - .5) * 2; c.set(RB[band]).lerp(w, .4); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: 2.4, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, opacity: .9 });
  const p = new THREE.Points(g, m); p.position.set(-10, -18, -226); p.visible = false; scene.add(p); return p;
})();
function setSky(s) {
  if (!s || typeof s !== 'object') return;
  Object.assign(skyS, { total: Math.max(0, +s.total || 0), goal: Math.max(1, +s.goal || 3000), people: Math.max(0, +s.people || 0), lit: !!s.lit, ok: true });
  if (s.lanterns !== undefined) skyS.lanterns = +s.lanterns || 0;
  if (skyS.lit && !starBow.visible) { starBow.visible = true; if (state === 'walk') caption('모두의 온기로 하늘에 별빛 무지개가 떴습니다', 4200); }
}
async function loadSky() {
  if (!sb || skyOff) return;
  try { const { data, error } = await sb.rpc('everwalk_sky_today'); if (error) { if (isMissingFn(error)) skyOff = true; return; } setSky(data); } catch (e) { }
}
setInterval(() => { if (state === 'walk' && document.visibilityState === 'visible') loadSky(); }, 90000);
function mkSkyLantern() {
  const g = new THREE.Group(), core = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: .95, toneMapped: false })); core.scale.set(.32, .4, .32); g.add(core);
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd98a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); gl.scale.setScalar(3.2); g.add(gl);
  return g;
}
async function loadLanterns() {
  if (!sb || lanOff) return;
  try {
    const { data, error } = await sb.rpc('everwalk_lanterns_recent', { p_limit: 40 });
    if (error) { if (isMissingFn(error)) lanOff = true; return; }
    skyLanList = (Array.isArray(data) ? data : []).filter(l => l && UUID_RE.test(String(l.id)) && typeof l.msg === 'string' && !bad(l.msg) && !bad(l.pet)).map(l => ({ id: l.id, pet: String(l.pet || '').slice(0, 10), msg: l.msg.slice(0, 40), hearts: Math.max(0, +l.hearts || 0), hearted: !!l.hearted, mine: !!l.mine, at: l.at }));
    buildSkyLan();
  } catch (e) { }
}
function buildSkyLan() {
  skyLan.splice(0).forEach(L => scene.remove(L.g));
  skyLanList.slice(0, 30).forEach((l, i) => {
    const a = i * 2.39996, r = 9 + (i * 7.3) % 36, g = mkSkyLantern();
    g.position.set(Math.cos(a) * r, 8 + (i * 3.7) % 8, Math.sin(a) * r); g.userData.lanRef = l; scene.add(g);
    skyLan.push({ g, ph: Math.random() * 6, y0: g.position.y });
  });
}
function tickSkyLan(t) { for (const L of skyLan) { L.g.position.y = L.y0 + Math.sin(t * .45 + L.ph) * .7; } starBow.material.opacity = .72 + Math.sin(t * 1.7) * .2; }
const heartSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="vertical-align:-2px"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.2 5 6.6 5c2 0 3.6 1.1 4.4 2.6h2C13.8 6.1 15.4 5 17.4 5 20.8 5 23 8.3 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg>';
async function heartLantern(l) {
  if (!myFp()) { toast('마음을 보태려면 먼저 「저장하기」로 계정에 저장해 주시길 바랍니다.'); return false; }
  try { const { data, error } = await sb.rpc('everwalk_lantern_mark', { p_id: l.id, p_kind: 'heart' }); if (error || !data || !data.ok) return false; l.hearts = +data.hearts || 0; l.hearted = !!data.hearted; if (l.hearted) { warmAdd(1); Snd.bell(988, .02); } return true; } catch (e) { return false; }
}
async function showLantern(l) {
  const when = l.at ? agoText(l.at).replace('에 들어왔습니다', '').replace(' 전에 들어왔습니다', ' 전').replace('방금 전에 들어왔습니다', '방금') : '';
  const btns = [['닫기', null]];
  if (myFp() && !l.mine) btns.push(['신고', 'report']);
  btns.push([(l.hearted ? '마음 보탬 ' : '마음 보태기 ') + l.hearts, 'heart', true]);
  const v = await dialog(l.pet ? l.pet + '에게 띄운 등불' : '마음 등불', `<p style="margin:0 0 6px;font-size:16px;line-height:1.6">${esc(l.msg)}</p><p class="gnote">${esc(when)} · 하늘에 7일 동안 떠 있습니다</p>`, btns);
  if (v === 'heart') { if (await heartLantern(l)) toast(l.hearted ? '마음을 보탰습니다' : '마음 보태기를 거두었습니다'); }
  if (v === 'report') {
    if (!confirm('이 등불을 신고하시겠습니까? 여러 분이 신고하면 하늘에서 내려갑니다.')) return;
    try { await sb.rpc('everwalk_lantern_mark', { p_id: l.id, p_kind: 'report' }); toast('신고했습니다. 살펴보겠습니다.'); } catch (e) { }
  }
}
async function skyLantern(text, fromPanel) {
  const t = String(text || '').trim().slice(0, 40);
  if (!t || bad(t)) return false;
  if (!sb || lanOff || !myFp()) { toast(fromPanel ? '등불을 모두의 하늘에 띄우려면 먼저 「저장하기」로 계정에 저장해 주시길 바랍니다.' : '등불을 띄웠습니다. 계정에 저장하면 다른 보호자들의 하늘에도 7일 동안 떠 있습니다.', 4400); if (!fromPanel) warmAdd(2); return false; }
  try {
    const { data, error } = await sb.rpc('everwalk_lantern_add', { p_pet: P.pet.name || '', p_msg: t });
    if (error) { if (isMissingFn(error)) { lanOff = true; toast('등불을 띄웠습니다'); } return false; }
    if (!data || !data.ok) { toast(data && data.why === 'limit' ? '등불은 하루에 3개까지 띄울 수 있습니다. 내일 다시 띄워 주시길 바랍니다.' : '등불을 띄우지 못했습니다. 다시 눌러 주시길 바랍니다.', 4200); return false; }
  } catch (e) { return false; }
  if (fromPanel) { releaseLantern(player.pos.x, player.pos.y + 1.8, player.pos.z, lanCol()); Snd.sparkle(); stat('lan'); }
  toast('등불을 띄웠습니다. 7일 동안 모든 보호자의 하늘에 떠 있습니다.', 4200); warmAdd(5);
  setTimeout(loadLanterns, 1500);
  return true;
}
async function openSky() {
  await Promise.all([loadSky(), loadLanterns()]);
  const fmtN = v => Math.round(v).toLocaleString('ko-KR');
  const rows = P.pets.map((c, i) => { const v = petWarm(i), b = bondOf(v);
    return '<div class="bond"><div class="bh"><b>' + esc(c.name || '아이 ' + (i + 1)) + '</b><span class="blv">Lv.' + b.lv + ' · ' + esc(b.name) + '</span></div><div class="bbar" role="img" aria-label="' + b.pct + '%"><i style="width:' + b.pct + '%"></i></div><div class="bn">' + '온기 ' + fmtN(v) + (b.next ? ' · 다음 단계까지 ' + fmtN(b.next[0] - v) : ' · 가장 높은 단계입니다') + '</div></div>'; }).join('');
  const pct = skyS.goal ? Math.min(100, Math.round(skyS.total / skyS.goal * 100)) : 0;
  const sky = skyS.ok ? `<div class="glab">오늘 모두의 하늘</div><div class="skybar" role="img" aria-label="오늘 모은 온기 ${pct}퍼센트"><i style="width:${pct}%"></i></div>`
    + `<p class="gnote">보호자 ${fmtN(skyS.people)}명이 함께 모은 온기 ${fmtN(skyS.total)} / ${fmtN(skyS.goal)}<br>${skyS.lit ? '오늘은 모두의 온기로 하늘에 별빛 무지개가 떴습니다.' : '다 채우면 오늘 하루 들판 하늘에 별빛 무지개가 뜹니다.'}</p>`
    + (myFp() ? '' : '<p class="gnote">계정에 저장하면 내 온기도 모두의 하늘에 함께 모입니다.</p>') : '';
  const lanHead = !lanOff ? `<div class="glab">마음 등불 · 하늘에 7일 동안 떠 있습니다</div>`
    + (myFp() ? `<div class="lanrow"><input id="lanIn" type="text" maxlength="40" placeholder="${esc((P.pet.name || '우리 아이') + '에게 한마디')}" autocomplete="off" aria-label="등불에 적을 한마디"><button class="btn mini primary" id="lanSend" type="button">띄우기</button></div>` : '')
    + (skyLanList.length ? skyLanList.slice(0, 20).map(l => `<div class="frow"><div class="fi"><b>${l.pet ? esc(l.pet) + '에게' : '마음 등불'}</b><span style="white-space:normal">${esc(l.msg)}</span></div><div class="fb"><button class="btn mini${l.hearted ? ' primary' : ''}" type="button" data-heart="${l.id}" aria-pressed="${l.hearted}" aria-label="마음 보태기 ${l.hearts}">${heartSvg} ${l.hearts}</button></div></div>`).join('') : '<p class="gnote">아직 띄운 등불이 없습니다. 처음으로 띄워 보시길 바랍니다.</p>') : '';
  const html = '<div id="skyBox"><p class="gnote" style="margin:0 0 6px">온기는 아이와 함께 걷고, 놀고, 쓰다듬고, 이야기할 때 쌓입니다. 온기가 쌓이면 유대 단계가 오르고 들판에 새 모습이 생깁니다. 순위는 없습니다.</p>'
    + '<div class="glab">아이와의 유대</div>' + rows
    + (() => { const got = growStage(warm.total), nx = nextGrow(), prev = got.length ? got[got.length - 1][0] : 0, pct = nx ? Math.round((warm.total - prev) / (nx[0] - prev) * 100) : 100;
      return '<div class="glab">내 들판 · Lv.' + (got.length + 1) + '</div><div class="bond"><div class="bbar g" role="img" aria-label="' + pct + '%"><i style="width:' + pct + '%"></i></div><div class="bn">' + (nx ? '온기 ' + fmtN(warm.total) + ' / ' + fmtN(nx[0]) + ' · 다음에 생기는 것: ' + esc(nx[3]) : '들판의 모든 모습이 생겼습니다') + '</div>'
        + '<div class="gchips">' + GROW.map(g => '<span class="' + (warm.total >= g[0] ? 'on' : nx && g === nx ? 'nx' : '') + '">' + esc(g[3]) + '</span>').join('') + '</div></div>'; })()
    + sky + lanHead + '</div>';
  dialog('온기와 모두의 하늘', html, [['닫기', null]]);
  const B = $('#skyBox');
  B.querySelectorAll('[data-heart]').forEach(b => b.onclick = async () => { const l = skyLanList.find(x => x.id === b.dataset.heart); if (!l) return; b.disabled = true; if (await heartLantern(l)) { b.innerHTML = heartSvg + ' ' + l.hearts; b.classList.toggle('primary', l.hearted); b.setAttribute('aria-pressed', String(l.hearted)); } b.disabled = false; });
  const send = $('#lanSend');
  if (send) send.onclick = async () => { const v = $('#lanIn').value.trim(); if (!v) { toast('등불에 적을 한마디를 써 주시길 바랍니다.'); return; } if (bad(v)) { toast('들판을 함께 걷는 분들을 위해 욕설·야한 말·비방은 띄울 수 없습니다.', 4200); return; } send.disabled = true; if (await skyLantern(v, true)) { const c = $('#dlgR button'); c && c.click(); } send.disabled = false; };
}


/* ---------------- 별조각 · 미니게임 · 꾸미기 가게 (v3.18.19, sql/1147) ----------------
   별조각은 놀이로만 모읍니다(결제 없음). 순위는 없고, 「함께」 한 사람이 있으면 서로 덤을 받습니다.
   저장하지 않은 사람은 이 기기에, 저장한 사람은 계정에 쌓입니다(처음 한 번 기기 것을 옮김). 공·발자취·등불·이름표 색은 내 화면에만, 머리 장식은 아이 모습이라 다른 사람에게도 보입니다. */
const WAL_KEY = 'everwalk-wallet-v1';
const wal = (() => { try { const v = JSON.parse(localStorage.getItem(WAL_KEY) || 'null'); if (v && typeof v === 'object') return { stars: Math.max(0, +v.stars || 0), items: Array.isArray(v.items) ? v.items.filter(x => typeof x === 'string') : [], equip: v.equip && typeof v.equip === 'object' ? v.equip : {}, day: String(v.day || ''), today: +v.today || 0, gifts: Array.isArray(v.gifts) ? v.gifts.filter(x => typeof x === 'string') : [], stat: v.stat && typeof v.stat === 'object' ? v.stat : {}, welcomed: !!v.welcomed }; } catch (e) { } return { stars: 0, items: [], equip: {}, day: '', today: 0, gifts: [], stat: {}, welcomed: false }; })();
let walOff = false, walSrv = false;
function owns(k) { return wal.items.includes(k) || wal.gifts.includes(k); }
/* 선물·목표로 받는 꾸미기 (v3.19.5, sql/1148) — 별조각 없이 받습니다. 받은 것은 이 기기에 적어 두고, 저장한 사람은 계정에도 보냅니다. */
function grantSrv(k) { if (walSrv && !walOff) sb.rpc('everwalk_wallet_grant', { p_item: k }).then(() => { }, () => { }); }
function grant(k) { if (!shopItem(k) || owns(k)) return false; wal.gifts.push(k); walSave(); grantSrv(k); return true; }
function statVal(k) { return k === 'warm' ? Math.floor(warm.total) : k === 'maps' ? (Array.isArray(wal.stat.maps) ? wal.stat.maps.length : 0) : (+wal.stat[k] || 0); }
function goalOf(it) { return it && it[4] ? EW.GOALS[it[4]] : null; }
function goalProg(it) { const g = goalOf(it); return g ? Math.min(statVal(g[1]), g[2]) + '/' + g[2] : ''; }
function goalCheck() {
  if (state !== 'walk' || REC) return;
  for (const c of EW.SHOP) for (const it of c[2]) { const g = goalOf(it); if (!g || owns(it[0]) || statVal(g[1]) < g[2]) continue;
    if (grant(it[0])) { Snd.sparkle(); toast('목표를 이뤘습니다 · 「' + it[1] + '」' + (jong(it[1]) ? '을' : '를') + ' 받았습니다. 꾸미기 가게에서 쓸 수 있습니다.', 5600); const p = $('#starPill'); p && p.classList.add('guide'); return; } }
}
function stat(k, n = 1) { wal.stat[k] = (+wal.stat[k] || 0) + n; walSave(); goalCheck(); }
function statMap(k) { const m = Array.isArray(wal.stat.maps) ? wal.stat.maps : (wal.stat.maps = []); if (!m.includes(k)) { m.push(k); walSave(); } goalCheck(); }
function statDay() { const d = kstDay(); if (wal.stat.lastDay !== d) { wal.stat.lastDay = d; wal.stat.days = (+wal.stat.days || 0) + 1; walSave(); } }
setInterval(goalCheck, 8000);
function welcomeGift() {
  if (REC || wal.welcomed || state !== 'walk') return;
  if (!$('#dialog').classList.contains('hidden') || playing() || howtoEl) { setTimeout(welcomeGift, 4000); return; }
  const k = ['trail_heart', 'ball_pink', 'lan_pink'].find(x => !owns(x)); wal.welcomed = true; walSave(); if (!k) return;
  const it = shopItem(k), kind = EW.SHOP.find(c => c[2].includes(it))[0];
  grant(k); equipSet(kind, k); Snd.sparkle(); $('#starPill').classList.add('guide');
  dialog('첫 선물', `<div id="giftBox"><div class="gfI">${shopIcon(kind, it)}</div><p style="margin:0;text-align:center"><b>「${esc(it[1])}${kind === 'trail' ? ' 발자취' : ''}」</b>${kind === 'trail' ? '를' : '을'} 드렸습니다. 지금 바로 쓰고 있습니다.</p>`
    + `<div class="gfHow" aria-hidden="true"><span class="gfPill">${STAR_SVG}<b>0</b><i class="gfTap"></i></span><span class="gfArrow">›</span><span class="gfShop">꾸미기 가게</span></div>`
    + `<p class="gnote" style="text-align:center">화면 위쪽의 별 단추를 누르면 「꾸미기 가게」가 열립니다. 별조각은 놀이를 하면 모이고, 목표를 이루면 받는 것도 있습니다.</p></div>`, [['나중에', null], ['가게 보기', 'shop', true]]).then(v => { if (v === 'shop') setTimeout(openShop, 60); });
}
function walSave() { try { const { map, ...eq } = wal.equip || {}; localStorage.setItem(WAL_KEY, JSON.stringify({ ...wal, equip: eq })); } catch (e) { } }   /* 걸은 곳(map)은 기기에 적지 않음 */
function updStarPill(bump) { const el = $('#starN'); if (!el) return; el.textContent = wal.stars.toLocaleString('ko-KR'); if (bump) { const p = $('#starPill'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } }
function shopItem(key) { if (!key) return null; for (const c of EW.SHOP) for (const it of c[2]) if (it[0] === key) return it; return null; }
function lanCol() { const it = shopItem(wal.equip.lan); return it && owns(it[0]) ? new THREE.Color(it[3] === 'rb' ? pick(RB) : it[3]).getHex() : undefined; }
const RB_CSS = 'linear-gradient(90deg,#e86a6a,#e89a4a,#c9a52a,#4fae6a,#3f8fd0,#8a6ad6)';
function tagCss() { const it = shopItem(wal.equip.tag); return it && owns(it[0]) ? ` style="background:${it[3] === 'rb' ? RB_CSS : it[3]}"` : ''; }
function applyEquip() {
  const b = shopItem(wal.equip.ball), bo = b && owns(b[0]); ball.mesh.material = bo && b[3] === 'rb' ? rbBallM : std(bo ? b[3] : '#e9f25a', .5);
  try { myPetLabel.dataset.n = ''; } catch (e) { }
}
async function walInit() {
  if (walOff || !sb || !myFp()) return;
  try {
    const { data, error } = await sb.rpc('everwalk_wallet_get', { p_init: { stars: wal.stars, items: wal.items } });
    if (error) { if (isMissingFn(error)) walOff = true; return; }
    if (!data) return;
    wal.stars = Math.max(0, +data.stars || 0); wal.items = Array.isArray(data.items) ? data.items : [];
    if (data.equip && typeof data.equip === 'object' && Object.keys(data.equip).length) wal.equip = data.equip;
    if (walLastMap === null) walLastMap = (data.equip && typeof data.equip.map === 'string') ? data.equip.map : '';
    walSrv = true; wal.gifts.filter(k => !wal.items.includes(k)).forEach(grantSrv); walSave(); updStarPill(); applyEquip();
  } catch (e) { }
}
function starEarn(n, why) {
  n = Math.round(n); if (!(n > 0)) return 0;
  const d = kstDay(); if (wal.day !== d) { wal.day = d; wal.today = 0; }
  n = Math.min(n, Math.max(0, 400 - wal.today)); if (n <= 0) { toast('오늘 모을 수 있는 별조각을 모두 모았습니다. 내일 다시 모을 수 있습니다.', 4200); return 0; }
  wal.stars += n; wal.today += n; walSave(); updStarPill(true);
  if (why) toast(why + ' · 별조각 ' + n + '개를 모았습니다', 3400);
  if (walSrv) sb.rpc('everwalk_wallet_earn', { p_n: Math.min(n, 40) }).then(r => { if (r.data && typeof r.data.stars === 'number') { wal.stars = r.data.stars; walSave(); updStarPill(); } }, () => { });
  return n;
}
async function shopBuy(key, price) {
  if (owns(key)) return true;
  if (wal.stars < price) { toast('별조각이 모자랍니다. 놀이를 하면 더 모을 수 있습니다.', 3800); return false; }
  if (walSrv) {
    try { const { data, error } = await sb.rpc('everwalk_wallet_buy', { p_item: key, p_price: price }); if (error || !data || !data.ok) { toast(data && data.why === 'stars' ? '별조각이 모자랍니다.' : '바꾸지 못했습니다. 다시 눌러 주시길 바랍니다.'); return false; } wal.stars = Math.max(0, +data.stars || 0); wal.items = Array.isArray(data.items) ? data.items : wal.items; } catch (e) { return false; }
  } else { wal.stars -= price; wal.items.push(key); }
  walSave(); updStarPill(); Snd.sparkle(); return true;
}
function equipSet(kind, key) {
  if (kind === 'acc') {
    P.pet.acc = key || 'none'; saveLocal();
    if (myPet) { const pos = myPet.pos.clone(); myPet.build({ ...P.pet }); myPet.pos.copy(pos); myPet.setVisible(true); myPet.owner = { kind: 'mine' }; }
    updateSaveBar(); if (chanReady) trackMe();
  } else {
    if (key) wal.equip[kind] = key; else delete wal.equip[kind];
    walSave(); if (walSrv) sb.rpc('everwalk_wallet_equip', { p_equip: wal.equip }).then(() => { }, () => { });
  }
  applyEquip();
}
/* 발자취 · 발밑 빛 · 무지개 공 */
let trailT = 0, trailN = 0; const trailLast = new THREE.Vector3();
const rbBallM = new THREE.MeshStandardMaterial({ color: '#ff9fc0', roughness: .5 }), _rbC = new THREE.Color();
const glowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
glowDisc.rotation.x = -Math.PI / 2; glowDisc.visible = false; glowDisc.renderOrder = 2; scene.add(glowDisc);
function tickGlow() {
  const t = performance.now() / 1000;
  if (ball.mesh.material === rbBallM) rbBallM.color.setHSL((t * .25) % 1, .85, .68);
  const g = shopItem(wal.equip.glow), on = !!(g && owns(g[0]) && myPet && state === 'walk');
  glowDisc.visible = on; if (!on) return;
  if (g[3] === 'rb') glowDisc.material.color.copy(_rbC.setHSL((t * .12) % 1, .8, .62)); else glowDisc.material.color.set(g[3]);
  const k = 1.5 + (myPet.m.size || .5) * 1.6; glowDisc.scale.set(k, k, 1); glowDisc.material.opacity = .5 + Math.sin(t * 2.2) * .12;
  glowDisc.position.set(myPet.pos.x, groundY(myPet.pos.x, myPet.pos.z) + .06, myPet.pos.z);
}
const TRAIL_SVG = {
  trail_heart: c => `<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="${c}"/>`,
  trail_petal: c => `<ellipse cx="12" cy="12" rx="5" ry="9" transform="rotate(32 12 12)" fill="${c}"/>`,
  trail_star: c => `<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="${c}"/>`,
  trail_note: c => `<g fill="${c}"><circle cx="8" cy="17" r="3.2"/><rect x="9.6" y="5" width="1.8" height="12"/><path d="M9.6 5l8-2v4l-8 2z"/></g>`,
  trail_paw: c => `<g fill="${c}"><ellipse cx="12" cy="15.5" rx="5" ry="4.2"/><circle cx="5.6" cy="10.2" r="2.2"/><circle cx="9.6" cy="6.6" r="2.3"/><circle cx="14.4" cy="6.6" r="2.3"/><circle cx="18.4" cy="10.2" r="2.2"/></g>`,
  trail_clover: c => `<g fill="${c}"><circle cx="8.6" cy="8.6" r="4"/><circle cx="15.4" cy="8.6" r="4"/><circle cx="8.6" cy="15.4" r="4"/><circle cx="15.4" cy="15.4" r="4"/></g>`,
  trail_snow: c => `<g stroke="${c}" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/></g>`,
  trail_bfly: c => `<g fill="${c}"><ellipse cx="7.5" cy="9" rx="5" ry="6" transform="rotate(-20 7.5 9)"/><ellipse cx="16.5" cy="9" rx="5" ry="6" transform="rotate(20 16.5 9)"/><ellipse cx="8.5" cy="17" rx="3.4" ry="3.8"/><ellipse cx="15.5" cy="17" rx="3.4" ry="3.8"/></g>`,
  trail_moon: c => `<path d="M16.5 3.5a9 9 0 1 0 4 12.6A7.4 7.4 0 0 1 16.5 3.5z" fill="${c}"/>`,
  trail_drop: c => `<path d="M12 3c3.6 5 6 8 6 11.2a6 6 0 0 1-12 0C6 11 8.4 8 12 3z" fill="${c}"/>`,
  trail_leaf: c => `<path d="M4 20C4 10 11 4 21 4c0 10-5 17-15 17z" fill="${c}"/>`,
  trail_bone: c => `<g fill="${c}" stroke="#d9c8a8" stroke-width=".8"><rect x="7" y="10" width="10" height="4" rx="1"/><circle cx="6" cy="9.500" r="2.800"/><circle cx="6" cy="14.500" r="2.800"/><circle cx="18" cy="9.500" r="2.800"/><circle cx="18" cy="14.500" r="2.800"/></g>`,
  trail_duo: c => `<g fill="${c}"><path d="M8 3l1.800 3.700 4.100.600-3 2.900.700 4.100L8 12.400l-3.600 1.900.700-4.100-3-2.900 4.100-.600z"/><path d="M16.500 10l1.500 3.100 3.400.500-2.500 2.400.600 3.400-3-1.600-3 1.600.600-3.400-2.500-2.400 3.400-.500z"/></g>`,
  trail_spark: c => `<path d="M12 2c1 5.4 3.6 8 9 10-5.4 2-8 4.600-9 10-1-5.400-3.600-8-9-10 5.400-2 8-4.600 9-10z" fill="${c}"/>`
};
function tickTrail(dt) {
  tickGlow();
  const k = wal.equip.trail; if (!k || !owns(k) || !myPet || state !== 'walk') return;
  trailT -= dt; if (trailT > 0 || myPet.pos.distanceTo(trailLast) < .4) return;
  trailT = .26; trailLast.copy(myPet.pos);
  _v.set(myPet.pos.x, myPet.pos.y + .15, myPet.pos.z).project(camera); if (_v.z > 1) return;
  const it = shopItem(k), col = k === 'trail_rainbow' ? RB[trailN++ % RB.length] : it[3], d = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  d.setAttribute('viewBox', '0 0 24 24'); d.setAttribute('class', 'heart'); d.innerHTML = (TRAIL_SVG[k] || TRAIL_SVG.trail_heart)(col);
  d.style.setProperty('--p', `translate(${(_v.x * .5 + .5) * W + rand(-8, 8)}px,${(-_v.y * .5 + .5) * H}px)`);
  fxLayer.appendChild(d); setTimeout(() => d.remove(), 1700);
}
/* 미니게임 */
let lastGame = null;
const gameName = k => (GAMES.find(g => g[0] === k) || [0, '놀이'])[1];
const closeDlg = () => { const c = $('#dlgR button'); c && c.click(); };
async function runGame(key, seed, together) {
  if (playing() || state !== 'walk') return;
  const score = await playGame(key, seed);
  const n = starEarn(score / 5);
  lastGame = { seed, at: Date.now(), bonus: 0, together: !!together };
  if (together && chanReady) chan.send({ type: 'broadcast', event: 'gscore', payload: { id: myId, n: P.me.nick, seed } }).catch(() => { });
  if (score > 0) { warmAdd(1); stat('games'); }
  const v = await dialog(gameName(key), `<p style="margin:0">${score > 0 ? '별조각 ' + n + '개를 모았습니다.' : '놀이를 그만두었습니다.'}</p>` + (together ? '<p class="gnote">함께한 분이 놀이를 마치면 별조각 5개를 덤으로 받습니다.</p>' : ''), [['닫기', null], ['한 번 더', 'again', true]]);
  if (v === 'again') runGame(key, (Math.random() * 1e9) | 0, false);
}
function gameInvite(p) {
  if (!p || !remotes.has(String(p.id))) return;   /* 같은 곳에 있는 사람의 초대만 */
  if (state !== 'walk' || playing() || !$('#dialog').classList.contains('hidden') || String(p.id) === String(myId)) return;
  const key = String(p.g || ''), seed = +p.seed | 0, who = String(p.n || '누군가').slice(0, 14);
  if (!GAMES.some(g => g[0] === key) || !seed || bad(who)) return;
  dialog('함께 놀이', `<p style="margin:0">${esc(who)}님이 「${esc(gameName(key))}」 놀이를 함께 하자고 합니다.</p><p class="gnote">같은 판으로 각자 화면에서 합니다. 순위는 없습니다.</p>`, [['나중에', false], ['함께 하기', true, true]]).then(ok => { if (ok) runGame(key, seed, true); });
}
function gameScore(p) {
  if (!p || !lastGame || !lastGame.together || (+p.seed | 0) !== lastGame.seed || String(p.id) === String(myId) || Date.now() - lastGame.at > 300000 || lastGame.bonus >= 3) return;
  const who = String(p.n || '누군가').slice(0, 14); if (bad(who)) return;
  lastGame.bonus++; starEarn(5); stat('with'); toast(who + '님도 함께했습니다. 별조각 5개를 덤으로 받았습니다.', 4200);
}
function openPlayroom() {
  if (state !== 'walk') return;
  const row = (k, name, desc, both) => `<div class="frow"><div class="fi"><b>${name}</b><span>${desc}</span></div><div class="fb"><button class="btn mini" type="button" data-solo="${k}">혼자</button>${both ? `<button class="btn mini primary" type="button" data-with="${k}">함께</button>` : ''}</div></div>`;
  const games = GAMES.map(g => row(g[0], g[1], g[2], true)).join('') + row('hunt', '간식 찾기', '들판에 숨은 간식을 아이와 찾습니다', false) + (playList().includes('tag') ? row('tag', '잡기 놀이', '아이와 번갈아 잡으러 다닙니다', false) : '');
  const total = EW.SHOP.reduce((n, c) => n + c[2].length, 0), mine = EW.SHOP.reduce((n, c) => n + c[2].filter(it => owns(it[0])).length, 0);
  const html = `<div id="playBox"><p class="gnote" style="margin:0">가진 별조각 <b>${wal.stars.toLocaleString('ko-KR')}</b>개. 별조각은 놀이로만 모으며, 돈으로 사거나 돈을 내는 것은 없습니다.</p>`
    + `<div class="glab">미니게임</div>${games}<p class="gnote">「함께」를 누르면 지금 들판에 있는 분들에게 같은 놀이를 하자고 알립니다(지금 ${remotes.size}명). 순위는 없고, 함께한 분이 있으면 서로 별조각을 덤으로 받습니다.</p>`
    + `<button class="shopGo" type="button" id="shopGo" data-ds-new="2026-11-14"><span class="sgI">${STAR_SVG}</span><span class="sgT"><b>꾸미기 가게</b><span>머리 장식 · 공 · 발자취 · 등불 · 이름표 · 발밑 빛 — ${total}가지 중 ${mine}가지를 가졌습니다</span></span><span class="sgA" aria-hidden="true">›</span></button>`
    + (myFp() ? '' : '<p class="gnote">「저장하기」로 계정에 저장하면 별조각과 꾸미기도 계정에 함께 보관합니다.</p>') + '</div>';
  dialog('놀이와 꾸미기', html, [['닫기', null]]);
  const B = $('#playBox');
  $('#shopGo').onclick = () => { closeDlg(); setTimeout(() => openShop(), 60); };
  B.querySelectorAll('[data-solo]').forEach(b => b.onclick = () => { const k = b.dataset.solo; closeDlg(); if (k === 'hunt') doAct('hunt'); else if (k === 'tag') doAct('tag'); else runGame(k, (Math.random() * 1e9) | 0, false); });
  B.querySelectorAll('[data-with]').forEach(b => b.onclick = () => {
    const k = b.dataset.with, seed = ((Math.random() * 1e9) | 0) || 1; closeDlg();
    if (chanReady && remotes.size) { chan.send({ type: 'broadcast', event: 'game', payload: { id: myId, n: P.me.nick, g: k, seed } }).catch(() => { }); toast('들판에 있는 분들에게 함께 하자고 알렸습니다', 3200); }
    else toast('지금 들판에 다른 분이 없어 혼자 시작합니다', 3200);
    runGame(k, seed, true);
  });
}

/* 꾸미기 가게 (v3.18.21) — 그림이 있는 진열대. 눌러서 고른 뒤 아래 단추로 바꾸거나 씁니다. */
const STAR_SVG = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.900z"/></svg>';
const SHOP_NOTE = { acc: '아이 머리에 씁니다. 함께 걷는 분들에게도 보입니다.', ball: '공 던지기를 할 때 이 공을 던집니다.', trail: '아이가 걸어간 자리에 잠깐 남습니다.', lan: '마음 등불을 띄울 때 이 빛으로 올라갑니다.', tag: '아이 이름표의 바탕색이 바뀝니다.', glow: '아이 발밑에 은은한 빛이 따라다닙니다.' };
const ACC_ICO = {
  leaf: '<path d="M10 36C10 18 22 10 40 10c0 18-8 30-26 30z" fill="#7cc060"/><path d="M12 38L34 16" stroke="#4f8a3f" stroke-width="2" stroke-linecap="round"/>',
  starpin: '<path d="M24 5l5.500 11.400 12.500 1.700-9.100 8.700 2.300 12.400L24 33.300l-11.200 5.900 2.300-12.400L6 18.100l12.500-1.700z" fill="#ffd24a" stroke="#e8b020" stroke-width="1.500" stroke-linejoin="round"/>',
  partyhat: '<path d="M24 8l13 30H11z" fill="#ff9fc0"/><path d="M17.500 23h13M14.500 30h19" stroke="#fff" stroke-width="2.500"/><circle cx="24" cy="7" r="4" fill="#fff2a8"/><rect x="9" y="36" width="30" height="5" rx="2.500" fill="#fff" stroke="#f0c8d6"/>',
  strawhat: '<ellipse cx="24" cy="32" rx="21" ry="6" fill="#e8c98a"/><path d="M11 32c0-12 5-19 13-19s13 7 13 19z" fill="#f0d49a"/><path d="M11.300 28h25.400v4H11z" fill="#d9665a"/>',
  tiara: '<path d="M7 36l-2-20 9 9 10-15 10 15 9-9-2 20z" fill="#f2c94c" stroke="#d9a520" stroke-width="1.500" stroke-linejoin="round"/><circle cx="24" cy="29" r="3" fill="#ff6b8a"/><circle cx="13" cy="31" r="2" fill="#8fd2ff"/><circle cx="35" cy="31" r="2" fill="#8fd2ff"/>',
  beret: '<ellipse cx="24" cy="27" rx="19" ry="11" fill="#d9665a" transform="rotate(-10 24 27)"/><ellipse cx="22" cy="36" rx="13" ry="3.500" fill="#b84a44"/><path d="M27 15l3-6" stroke="#b84a44" stroke-width="3" stroke-linecap="round"/>',
  sunflower: '<g fill="#ffc93a">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<ellipse cx="24" cy="9" rx="4.500" ry="8" transform="rotate(${i * 36} 24 24)"/>`).join('') + '</g><circle cx="24" cy="24" r="8" fill="#8a5a2a"/>',
  butterfly: '<ellipse cx="14" cy="18" rx="10" ry="11" fill="#9ec9ff" transform="rotate(-18 14 18)"/><ellipse cx="34" cy="18" rx="10" ry="11" fill="#9ec9ff" transform="rotate(18 34 18)"/><ellipse cx="16" cy="33" rx="7" ry="7.500" fill="#c9b6ff"/><ellipse cx="32" cy="33" rx="7" ry="7.500" fill="#c9b6ff"/><rect x="22.500" y="10" width="3" height="30" rx="1.500" fill="#5a4a6a"/>',
  clover: '<g fill="#6fbf5a"><circle cx="17" cy="15" r="8.500"/><circle cx="31" cy="15" r="8.500"/><circle cx="17" cy="29" r="8.500"/><circle cx="31" cy="29" r="8.500"/></g><path d="M24 24c0 8 2 14 7 19" stroke="#4f8a3f" stroke-width="3" fill="none" stroke-linecap="round"/>',
  pomhat: '<path d="M9 34c0-14 6-22 15-22s15 8 15 22z" fill="#e0605a"/><rect x="6" y="32" width="36" height="9" rx="4.500" fill="#fff" stroke="#e6dcdc"/><circle cx="24" cy="10" r="6" fill="#fff" stroke="#e6dcdc"/>',
  bunnyband: '<path d="M6 40c2-14 10-20 18-20s16 6 18 20" fill="none" stroke="#f2a6c0" stroke-width="4" stroke-linecap="round"/><ellipse cx="16" cy="14" rx="5" ry="12" fill="#fff" stroke="#e6dcdc" transform="rotate(-12 16 14)"/><ellipse cx="32" cy="14" rx="5" ry="12" fill="#fff" stroke="#e6dcdc" transform="rotate(12 32 14)"/><ellipse cx="16" cy="15" rx="2.200" ry="8" fill="#ffc2d6" transform="rotate(-12 16 15)"/><ellipse cx="32" cy="15" rx="2.200" ry="8" fill="#ffc2d6" transform="rotate(12 32 15)"/>',
  rainbowband: ['#ff8b8b', '#ffb47a', '#ffe48a', '#a4e6a0', '#8fd2ff', '#cfa6ff'].map((c, i) => `<path d="M${6 + i * 3} 40a${18 - i * 3} ${18 - i * 3} 0 0 1 ${36 - i * 6} 0" fill="none" stroke="${c}" stroke-width="3.200"/>`).join(''),
  cloud: '<g fill="#fff" stroke="#bcd6ee" stroke-width="1.500"><path d="M13 34a8 8 0 0 1 1-16 10 10 0 0 1 19-2 8.500 8.500 0 0 1 2 18z"/></g>'
};
function shopIcon(kind, it) {
  const c = it[3], rb = c === 'rb' || (kind === 'trail' && !c), id = 'g' + it[0];
  const grad = rb ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${RB.map((x, i) => `<stop offset="${i / (RB.length - 1)}" stop-color="${x}"/>`).join('')}</linearGradient></defs>` : '', fill = rb ? `url(#${id})` : c;
  let body = '';
  if (kind === 'acc') body = ACC_ICO[it[0]] || '<circle cx="24" cy="24" r="14" fill="#ffd24a"/>';
  else if (kind === 'ball') body = `<circle cx="24" cy="25" r="16" fill="${fill}" stroke="rgba(38,48,58,.16)"/><ellipse cx="18" cy="18" rx="6" ry="4" fill="#fff" opacity=".55" transform="rotate(-30 18 18)"/><ellipse cx="24" cy="44" rx="11" ry="2" fill="rgba(38,48,58,.12)"/>`;
  else if (kind === 'trail') { const f = TRAIL_SVG[it[0]] || TRAIL_SVG.trail_heart; body = `<g transform="translate(17 3) scale(1.2)">${f(rb ? RB[4] : c)}</g><g transform="translate(5 19) scale(.85)" opacity=".8">${f(rb ? RB[1] : c)}</g><g transform="translate(22 30) scale(.6)" opacity=".6">${f(rb ? RB[0] : c)}</g>`; }
  else if (kind === 'lan') body = `<circle cx="24" cy="24" r="21" fill="${fill}" opacity=".22"/><rect x="14" y="12" width="20" height="25" rx="8" fill="${fill}" stroke="rgba(38,48,58,.14)"/><rect x="18" y="8" width="12" height="4" rx="2" fill="#b89a6a"/><rect x="18" y="37" width="12" height="4" rx="2" fill="#b89a6a"/><ellipse cx="24" cy="26" rx="4" ry="7" fill="#fff" opacity=".7"/>`;
  else if (kind === 'tag') body = `<rect x="4" y="15" width="40" height="18" rx="9" fill="${fill}"/><text x="24" y="28.500" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">이름</text>`;
  else if (kind === 'glow') body = `<defs><radialGradient id="r${id}"><stop offset="0" stop-color="${rb ? '#fff' : c}" stop-opacity=".95"/><stop offset="1" stop-color="${rb ? RB[5] : c}" stop-opacity="0"/></radialGradient></defs><ellipse cx="24" cy="33" rx="22" ry="10" fill="${rb ? `url(#${id})` : c}" opacity=".35"/><ellipse cx="24" cy="33" rx="20" ry="9" fill="url(#r${id})"/><g fill="#8a6a4a"><ellipse cx="24" cy="24" rx="5" ry="4.200"/><circle cx="17.500" cy="18.500" r="2.200"/><circle cx="21.700" cy="15" r="2.300"/><circle cx="26.300" cy="15" r="2.300"/><circle cx="30.500" cy="18.500" r="2.200"/></g>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${grad}${body}</svg>`;
}
let shopCat = 'acc', shopSel = null;
function openShop() {
  if (state !== 'walk') return;
  dialog('꾸미기 가게', '<div id="shopBox"></div>', [['놀이하러 가기', 'play'], ['닫기', null, true]]).then(v => { if (v === 'play') setTimeout(openPlayroom, 60); });
  const B = $('#shopBox');
  const isOn = (kind, k) => kind === 'acc' ? P.pet.acc === k : wal.equip[kind] === k;
  const render = () => {
    const cat = EW.SHOP.find(c => c[0] === shopCat) || EW.SHOP[0]; shopCat = cat[0];
    if (!shopSel || !cat[2].some(it => it[0] === shopSel)) shopSel = (cat[2].find(it => isOn(cat[0], it[0])) || cat[2][0])[0];
    const sel = cat[2].find(it => it[0] === shopSel), own = owns(sel[0]), on = own && isOn(cat[0], sel[0]), lack = sel[2] - wal.stars, goal = goalOf(sel);
    B.innerHTML = `<div class="shopTop"><span class="bal">${STAR_SVG}<b>${wal.stars.toLocaleString('ko-KR')}</b></span><span>별조각은 놀이로만 모읍니다. 돈을 내는 것은 없습니다.</span></div>`
      + `<div class="shopTabs" role="tablist">${EW.SHOP.map(c => `<button type="button" role="tab" aria-selected="${c[0] === shopCat}" data-cat="${c[0]}">${c[1]}<i>${c[2].filter(it => owns(it[0])).length}/${c[2].length}</i></button>`).join('')}</div>`
      + `<div class="shopGrid">${cat[2].map(it => { const o = owns(it[0]), u = o && isOn(cat[0], it[0]); return `<button type="button" class="scard${o ? ' own' : ''}${u ? ' use' : ''}" data-k="${it[0]}" aria-pressed="${it[0] === shopSel}" aria-label="${esc(it[1])} · ${u ? '쓰는 중' : o ? '가진 것' : it[4] ? '목표 ' + goalProg(it) : '별조각 ' + it[2] + '개'}"><span class="sico">${shopIcon(cat[0], it)}</span><span class="snm">${esc(it[1])}</span><span class="spr${!o && it[4] ? ' goal' : ''}">${u ? '쓰는 중' : o ? '가진 것' : it[4] ? '목표 ' + goalProg(it) : STAR_SVG + it[2]}</span></button>`; }).join('')}</div>`
      + `<div class="shopSel"><span class="sico big">${shopIcon(cat[0], sel)}</span><div class="ssT"><b>${esc(sel[1])}</b><span>${SHOP_NOTE[cat[0]] || ''}</span>${!own && goal ? `<span class="ssG">목표: ${goal[0]} (${goalProg(sel)})</span>` : ''}</div><button type="button" class="btn mini primary" id="shopAct"${!own && (goal || lack > 0) ? ' disabled' : ''}>${own ? (on ? '빼기' : '쓰기') : goal ? '목표를 이루면 자동으로 받습니다' : lack > 0 ? '별조각 ' + lack + '개가 더 필요합니다' : '별조각 ' + sel[2] + '개로 바꾸기'}</button></div>`;
    B.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { shopCat = b.dataset.cat; shopSel = null; Snd.fx('tap'); render(); });
    B.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { shopSel = b.dataset.k; Snd.fx('tap'); render(); });
    $('#shopAct').onclick = async e => {
      if (!own) { e.currentTarget.disabled = true; if (!(await shopBuy(sel[0], sel[2]))) { render(); return; } equipSet(cat[0], sel[0]); toast('「' + sel[1] + '」' + (jong(sel[1]) ? '을' : '를') + ' 바로 썼습니다', 3000); }
      else { equipSet(cat[0], on ? null : sel[0]); Snd.fx('tap'); }
      if ($('#shopBox')) render();
    };
  };
  render();
}



/* ---------------- 곳(맵) — 무지개 다리 너머의 여러 풍경 (v3.18.20) ----------------
   같은 땅 모양에 하늘·빛·땅·풀·꽃 색과 날리는 것(눈·꽃잎·낙엽), 별·달·오로라·물을 바꿔 다른 곳으로 보이게 합니다.
   함께 걷는 사람은 같은 곳에 있는 사람만 보이고, 곳마다 지금 있는 사람 수로 「원활·보통·혼잡」을 보여 줍니다(한 연결 안에서 곳 이름으로 나눔). */
const MAPS = [
  { k: 'meadow', n: '무지개 들판', d: '꽃이 핀 푸른 들판', sky: ['#78b6ef', '#c4e2fb', '#fff0dc'], fog: '#f3efe8', g: ['#86c665', '#b2dc86', '#d6e698', '#eef4dc'], grass: ['#6fae55', '#86c060', '#9ccf6c', '#5f9e4b', '#a9d77a'], fl: ['#ffffff', '#fff3a8', '#ffc4d6', '#d9c8ff', '#bfe3ff', '#ffd2a8'], hemi: [0xfff4e6, 0x7fa86a, 1.7], sun: [0xfff0d8, 2.4], exp: 1.05 },
  { k: 'sunset', n: '노을 언덕', d: '해 질 무렵의 따뜻한 언덕', sky: ['#6a6fc0', '#f6a57a', '#ffd9a8'], fog: '#f6cfae', g: ['#8fb05e', '#b8c474', '#e0cf8a', '#f4e2c0'], grass: ['#7a9e4e', '#96b25a', '#b0bf68', '#6a8e44'], fl: ['#ffd9a8', '#ffb48a', '#fff0c8', '#ff9f9f'], hemi: [0xffd9b8, 0x8a7a5a, 1.5], sun: [0xffb070, 2.2], exp: 1 },
  { k: 'night', n: '별빛 초원', d: '별이 가득한 밤의 초원', sky: ['#0d1433', '#27376e', '#5a6aa0'], fog: '#2a3560', g: ['#3f6a52', '#4f7d5e', '#6a9470', '#8aa7a0'], grass: ['#356048', '#43725a', '#52846a'], fl: ['#cfe0ff', '#fff6c8', '#d9c8ff'], hemi: [0x9fb4ff, 0x23324a, 1.15], sun: [0xbfd0ff, .9], exp: .95, stars: 1, moon: 1, fire: 1 },
  { k: 'snow', n: '눈꽃 마을', d: '함박눈이 내리는 하얀 들', sky: ['#9fc4e8', '#dcebf7', '#ffffff'], fog: '#eef4fa', g: ['#eef4fa', '#ffffff', '#e2ecf6', '#ffffff'], grass: ['#dfeaf2', '#f4f8fb', '#c9dbe8'], fl: ['#ffffff', '#d6e8ff', '#ffd6e2'], hemi: [0xffffff, 0xbfd0e0, 1.8], sun: [0xffffff, 2], exp: 1, fall: ['#ffffff', .24, .9] },
  { k: 'beach', n: '파도 해변', d: '모래밭과 푸른 바다', sky: ['#4fb0e8', '#b4e4f7', '#fff4d8'], fog: '#e6f4f4', g: ['#ecd9a4', '#f4e6ba', '#fbf1d0', '#fff8e6'], grass: ['#c9c07a', '#b5c58a', '#d9cf94'], fl: ['#ffffff', '#ffd0c0', '#fff0a8', '#bfeaf2'], hemi: [0xfff8e6, 0xd9c898, 1.8], sun: [0xfff4d8, 2.6], exp: 1.05, water: '#5fc4e0' },
  { k: 'cherry', n: '벚꽃 길', d: '꽃잎이 흩날리는 봄 길', sky: ['#8fc0f0', '#f7d6e6', '#fff0f0'], fog: '#fbe6ee', g: ['#93cf78', '#bfe096', '#f4c9d8', '#fdeaf0'], grass: ['#6fae55', '#86c060', '#9ccf6c', '#a9d77a'], fl: ['#ffc2d6', '#ffd9e6', '#ffffff', '#ffb0c8'], hemi: [0xfff0f0, 0x8fb878, 1.7], sun: [0xfff0e6, 2.3], exp: 1.05, fall: ['#ffc2d6', .22, .45] },
  { k: 'autumn', n: '단풍 숲', d: '낙엽이 지는 가을 들', sky: ['#7fb0e0', '#f0dcc0', '#ffe8c8'], fog: '#f2e2c8', g: ['#c9a25a', '#d9b468', '#e08a4a', '#f0d8b0'], grass: ['#c98a3a', '#d9a84a', '#b86a30', '#e0b85a'], fl: ['#e0603a', '#f0a030', '#ffd060', '#c84a30'], hemi: [0xffe8c8, 0x9a7a4a, 1.6], sun: [0xffd8a0, 2.3], exp: 1, fall: ['#e8823a', .26, .6] },
  { k: 'cloud', n: '구름 정원', d: '구름 위의 포근한 정원', sky: ['#a8c8ff', '#e6f0ff', '#ffffff'], fog: '#f4f8ff', g: ['#f0f4ff', '#ffffff', '#e2eaff', '#ffffff'], grass: ['#e6ecff', '#f4f6ff', '#d6e0ff'], fl: ['#ffb3c0', '#ffe48a', '#a4e6a0', '#8fd2ff', '#cfa6ff'], hemi: [0xffffff, 0xd0d8f0, 1.9], sun: [0xffffff, 2], exp: 1 },
  { k: 'lavender', n: '라벤더 언덕', d: '보랏빛 꽃이 가득한 언덕', sky: ['#8a9be8', '#d6d0f7', '#ffeef4'], fog: '#ece6f6', g: ['#8fbf78', '#a8cf8a', '#b79be0', '#e6e0f4'], grass: ['#7fae68', '#9a86d0', '#b49ae0', '#8fbf78'], fl: ['#b79be0', '#c9b6ff', '#9a86d0', '#e0d0ff'], hemi: [0xf4eeff, 0x8a9a78, 1.7], sun: [0xfff0f4, 2.2], exp: 1.05 },
  { k: 'aurora', n: '오로라 호수', d: '오로라가 비치는 고요한 호숫가', sky: ['#081228', '#1c3a5a', '#3f7a7a'], fog: '#1e3a4a', g: ['#3a6a5a', '#4a7d68', '#62948a', '#86b0b0'], grass: ['#356052', '#43726a', '#4f8474'], fl: ['#bfffe0', '#d0e8ff', '#e0d0ff'], hemi: [0x9fe0d0, 0x1e3040, 1.15], sun: [0xbff0e0, .9], exp: .95, stars: 1, aurora: 1, water: '#2f6f8a' }
];
const mapCount = {};
/* 시작은 언제나 기본 곳(무지개 들판)입니다. 고른 곳을 이 기기에 적어 두면 같은 기기를 쓰는 다른 사람이 그곳에서 시작하게 되므로 적지 않습니다(대표 지시 2026-11-15).
   「지난번에 걸은 곳」은 저장한 사람의 계정에만 두고(주머니의 equip.map), 곳 목록에 표시만 합니다. */
let curMap = 'meadow', walLastMap = null;
try { localStorage.removeItem('everwalk-map'); } catch (e) { }
const mapOf = k => MAPS.find(m => m.k === k) || MAPS[0];
const mapFx = (() => {
  const mk = (N, f) => { const p = new Float32Array(N * 3); for (let i = 0; i < N; i++) f(p, i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; };
  const stars = new THREE.Points(mk(520, (p, i) => { const a = Math.random() * TAU, h = Math.random() * .95 + .04, r = Math.sqrt(1 - h * h); p[i] = Math.cos(a) * r * 370; p[i + 1] = h * 370; p[i + 2] = Math.sin(a) * r * 370; }), new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, map: glowTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6d8, transparent: true, depthWrite: false, fog: false, toneMapped: false })); moon.position.set(-90, 130, -250); moon.scale.setScalar(46);
  const fall = new THREE.Points(mk(700, (p, i) => { p[i] = rand(-48, 48); p[i + 1] = rand(0, 13); p[i + 2] = rand(-48, 62); }), new THREE.PointsMaterial({ color: 0xffffff, size: .2, map: glowTex, transparent: true, depthWrite: false, opacity: .95 }));
  const fire = new THREE.Points(mk(140, (p, i) => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 45; p[i] = Math.cos(a) * r; p[i + 1] = rand(.3, 2.2); p[i + 2] = Math.sin(a) * r + 8; }), new THREE.PointsMaterial({ color: 0xeaff9a, size: .3, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  fire.geometry.userData.base = fire.geometry.attributes.position.array.slice();
  const aurora = new THREE.Group(); ['#7dffb0', '#8fd0ff', '#c9a0ff', '#7dffd0'].forEach((c, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: .4, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending })); sp.position.set(-150 + i * 100, 120 + (i % 2) * 22, -300); sp.scale.set(230, 70, 1); aurora.add(sp); });
  const water = new THREE.Mesh(new THREE.CircleGeometry(420, 48), new THREE.MeshStandardMaterial({ color: '#5fc4e0', roughness: .12, metalness: .1, transparent: true, opacity: .94 })); water.rotation.x = -Math.PI / 2; water.position.y = -1.5;
  [stars, moon, fall, fire, aurora, water].forEach(o => { o.visible = false; scene.add(o); });
  return { stars, moon, fall, fire, aurora, water, speed: .5 };
})();
function applyMap() {
  const m = mapOf(curMap), u = sky.material.uniforms, c = new THREE.Color(), c2 = new THREE.Color();
  u.top.value.set(m.sky[0]); u.mid.value.set(m.sky[1]); u.bot.value.set(m.sky[2]);
  scene.fog.color.set(m.fog); hemi.color.setHex(m.hemi[0]); hemi.groundColor.setHex(m.hemi[1]); hemi.intensity = m.hemi[2];
  sun.color.setHex(m.sun[0]); sun.intensity = m.sun[1]; renderer.toneMappingExposure = m.exp || 1.05; furEnv();
  if (groundGeo) {
    const p = groundGeo.attributes.position, col = groundGeo.attributes.color, A = new THREE.Color(m.g[0]), B = new THREE.Color(m.g[1]), Y = new THREE.Color(m.g[2]), E = new THREE.Color(m.g[3]);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = .5 + .5 * Math.sin(x * .17 + Math.cos(z * .13) * 2) * Math.cos(z * .09 - x * .05); c.copy(A).lerp(B, n); if (n > .85) c.lerp(Y, (n - .85) * 4); const r = Math.hypot(x, z); if (r > 57) c.lerp(E, clamp((r - 57) / 6, 0, 1)); col.setXYZ(i, c.r, c.g, c.b); }
    col.needsUpdate = true;
  }
  if (grassIM) { for (let i = 0; i < grassIM.count; i++) grassIM.setColorAt(i, c2.set(m.grass[i % m.grass.length])); grassIM.instanceColor.needsUpdate = true; }
  if (fineIM) { for (let i = 0; i < fineIM.count; i++) { c2.set(m.grass[(i * 7) % m.grass.length]); c2.offsetHSL(((i * 13) % 17 - 8) * .0025, 0, ((i * 29) % 23 - 11) * .006); fineIM.setColorAt(i, c2); } fineIM.instanceColor.needsUpdate = true; }
  if (flowerIM) { for (let i = 0; i < flowerIM.count; i++) flowerIM.setColorAt(i, c2.set(m.fl[Math.floor(i / 9) % m.fl.length])); flowerIM.instanceColor.needsUpdate = true; }
  const night = !!m.stars;
  mapFx.stars.visible = night; mapFx.moon.visible = !!m.moon; mapFx.fire.visible = !!m.fire; mapFx.aurora.visible = !!m.aurora;
  mapFx.water.visible = !!m.water; if (m.water) mapFx.water.material.color.set(m.water);
  mapFx.fall.visible = !!m.fall; if (m.fall) { mapFx.fall.material.color.set(m.fall[0]); mapFx.fall.material.size = m.fall[1]; mapFx.speed = m.fall[2]; }
  sunGlow.visible = !night;
  const pp = $('#placePill'); if (pp) pp.innerHTML = '<i class="dot"></i>' + esc(m.n);
  if (GDN) GDN.sky();   /* 실제 시각 · 계절 덧칠(garden.js) */
}
function tickMap(dt, t) {
  if (mapFx.fall.visible) { const a = mapFx.fall.geometry.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * mapFx.speed * (1 + (i % 7) * .08); p[i] += Math.sin(t * .7 + i) * dt * .35; if (p[i + 1] < 0) { p[i + 1] = 13; p[i] = rand(-48, 48); } } a.needsUpdate = true; }
  if (mapFx.fire.visible) { const g = mapFx.fire.geometry, a = g.attributes.position, p = a.array, b = g.userData.base; for (let i = 0; i < p.length; i += 3) { p[i] = b[i] + Math.sin(t * .5 + i) * .7; p[i + 1] = b[i + 1] + Math.sin(t * .9 + i * .7) * .3; } a.needsUpdate = true; mapFx.fire.material.opacity = .55 + Math.sin(t * 2.1) * .35; }
  if (mapFx.aurora.visible) mapFx.aurora.children.forEach((sp, i) => { sp.material.opacity = .28 + .2 * Math.sin(t * .35 + i * 1.7); sp.position.x = -150 + i * 100 + Math.sin(t * .12 + i) * 30; });
  if (mapFx.stars.visible) mapFx.stars.material.opacity = .8 + Math.sin(t * 1.3) * .15;
}
function crowdOf(n) { return n >= 20 ? ['혼잡', '#e0603a'] : n >= 8 ? ['보통', '#e0a83a'] : ['원활', '#4fae6a']; }
function setMap(k) {
  if (!MAPS.some(m => m.k === k) || k === curMap) return;
  curMap = k; if (walSrv && !walOff) { wal.equip.map = k; sb.rpc('everwalk_wallet_equip', { p_equip: wal.equip }).then(() => { }, () => { }); }
  applyMap(); if (chanReady) trackMe(); syncPresence(); statMap(k);
  const m = mapOf(k); caption(m.n + (jong(m.n) ? '으로' : '로') + ' 왔습니다', 3400); Snd.fx('place');
}
function openMaps() {
  if (state !== 'walk') return;
  syncPresence();
  const rows = MAPS.map(m => { const n = mapCount[m.k] || 0, [lab, col] = crowdOf(n), here = m.k === curMap;
    return `<div class="frow"><div class="fi"><b>${m.n}</b><span>${m.d}</span>${!here && m.k === walLastMap ? '<span class="gnote" style="margin:0">지난번에 걸은 곳</span>' : ''}<span><i class="on" style="background:${col}"></i>${lab} · 지금 ${n}명</span></div><div class="fb">${here ? '<span class="gnote" style="margin:0">지금 여기</span>' : `<button class="btn mini primary" type="button" data-map="${m.k}" aria-label="${m.n}${jong(m.n) ? '으로' : '로'} 가기">가기</button>`}</div></div>`; }).join('');
  dialog('어디로 갈까요', `<div id="mapBox"><p class="gnote" style="margin:0 0 4px">무지개 다리 너머의 여러 곳입니다. 같은 곳에 있는 분들과 함께 걷습니다.</p>${rows}</div>`, [['닫기', null]]);
  $('#mapBox').querySelectorAll('[data-map]').forEach(b => b.onclick = () => { closeDlg(); setMap(b.dataset.map); });
}
applyMap();

/* ---------------- 알림 받기 안내 (DATASMITH 알림과 같은 방식) ----------------
   친구 요청·선물은 서비스 알림. 별빛 무지개·오랜만 안내는 광고성이라 마케팅 정보 수신에 동의한 사람에게만, 오후 9시~오전 8시에는 보내지 않습니다. */
let notifyAsked = false;
async function askNotify(force) {
  if (REC || notifyAsked || !sb || !session || !window.DS_WEBPUSH || state !== 'walk' || !myFp()) return;
  if (!$('#dialog').classList.contains('hidden')) return;
  let last = 0; try { last = +localStorage.getItem('everwalk-notify-ask') || 0; } catch (e) { }
  if (!force && Date.now() - last < 14 * 864e5) return;
  let st = 'off'; try { st = await DS_WEBPUSH.status(); } catch (e) { return; }
  if (st !== 'off' && st !== 'stale') return;
  notifyAsked = true; try { localStorage.setItem('everwalk-notify-ask', String(Date.now())); } catch (e) { }
  const cons = (session.user && session.user.user_metadata && session.user.user_metadata.consent) || {};
  const html = '<p style="margin:0 0 8px">친구 요청이나 선물이 오면 휴대폰·컴퓨터 알림으로 알려 드립니다.</p>'
    + (cons.marketing === true ? '<p class="gnote">들판 소식(모두의 온기로 별빛 무지개가 뜬 날, 오래 오지 않았을 때)도 함께 받습니다. 오후 9시부터 오전 8시까지는 보내지 않습니다.</p>'
      : '<label class="mkchk"><input type="checkbox" id="mkAgree"><span>들판 소식도 받겠습니다(선택). 모두의 온기로 별빛 무지개가 뜬 날, 오래 오지 않았을 때 알려 드리는 광고성 정보이며, 마케팅 정보 수신에 동의하는 것입니다. 오후 9시부터 오전 8시까지는 보내지 않고, 내 계정에서 언제든 끌 수 있습니다.</span></label>');
  const p = dialog('알림을 받으시겠습니까?', html, [['나중에', false], ['알림 받기', true, true]]);
  let mkWant = false; const cb = $('#mkAgree'); if (cb) cb.addEventListener('change', () => { mkWant = cb.checked; });
  if (!(await p)) return;
  let r = null; try { r = await DS_WEBPUSH.enable(sb, session.user.id); } catch (e) { }
  if (mkWant) { try { const u = await sb.auth.getUser(); const c = Object.assign({}, (u.data && u.data.user && u.data.user.user_metadata && u.data.user.user_metadata.consent) || {}); c.marketing = true; c.marketing_at = new Date().toISOString(); await sb.auth.updateUser({ data: { consent: c } }); } catch (e) { } }
  toast(r && r.ok ? '알림을 켰습니다. 내 계정의 알림 설정에서 종류별로 끌 수 있습니다.' : (DS_WEBPUSH.hint(r && r.why === 'denied' ? 'denied' : 'unsupported') || '알림을 켜지 못했습니다.'), 5200);
}

/* ---------------- 매 장면 ---------------- */
const clock = new THREE.Clock(), camLook = new THREE.Vector3(0, 1, 40);
let elapsed = 0, lastSayBroadcast = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20); elapsed += dt; stT += dt; timeU.value = elapsed;
  const now = performance.now();
  furTune(dt);
  if (fineIM) { camera.getWorldDirection(fineU.uC.value); fineU.uC.value.set(camera.position.x + fineU.uC.value.x * 9, 0, camera.position.z + fineU.uC.value.z * 9); }
  tickSkyClouds(dt); tickButterflies(elapsed); tickLanterns(dt); tickSkyLan(elapsed); tickGrow(dt, elapsed); tickTrail(dt); tickMap(dt, elapsed);
  const mp = motes.geometry.attributes.position; for (let i = 0; i < mp.count; i++) { let y = mp.getY(i) + dt * .25; if (y > 14) y = 0; mp.setY(i, y); } mp.needsUpdate = true;
  bridgeSpark.material.opacity = .65 + Math.sin(elapsed * 2.4) * .3;
  for (const d of npcs) { npcThink(d, dt); d.tick(dt); }
  tickPublic(dt); tickFloaters(now);

  if (state === 'intro') {
    const g = terrain(0, 53.2);
    camera.position.set(Math.sin(elapsed * .2) * .25, g + 1.15, 54.2); camLook.set(0, g + .35, 46.5); camera.lookAt(camLook);
    if (stT > 4.6) showIntroTitle();
  } else if (state === 'setup') {
    preview.steer(preview.pos.x, preview.pos.z, 0, dt); preview.happy = .2; preview.tick(dt);
    if (setupFocus === 'me') { player.spd = 0; player.tick(dt); const R2 = 3.6; camera.position.set(PREV.x + Math.sin(previewYaw) * R2, player.pos.y + 1.05, PREV.z + Math.cos(previewYaw) * R2); camera.lookAt(PREV.x, player.pos.y + .68, PREV.z); }
    else {
    const hgt = preview.m.labelH, mid = (preview.m.hover || 0) + hgt * .5, R = .35 + Math.max(hgt, .25) * 2.5, gy = preview.pos.y;
    camera.position.set(PREV.x + Math.sin(previewYaw) * R, gy + mid + R * .32, PREV.z + Math.cos(previewYaw) * R);
    camera.lookAt(PREV.x, gy + mid, PREV.z);
    }
  } else if (state === 'cross') {
    const u = clamp(stT / 10.5, 0, 1), z = lerp(BR_Z0 + 2, BR_Z1 - 6, u);
    player.pos.x = 0; player.pos.z = z; player.head = Math.PI; player.spd = u < 1 ? 4.7 : 0; player.tick(dt);
    const gy = player.pos.y;
    camera.position.lerp(_v3.set(2.2, gy + 3.6, z + 6.8), 1 - Math.exp(-dt * 3));
    camLook.lerp(_s3.set(0, gy + .6, z - 9), 1 - Math.exp(-dt * 3)); camera.lookAt(camLook);
    if (!myPet.saidWait && u > .48) { myPet.saidWait = true; const n = P.pets.length > 1 ? '아이들' : P.pet.name; caption('저기, ' + n + (jong(n) ? '이' : '가') + ' 기다리고 있습니다', 3400); }
    if (u >= 1 && myPet.mode === 'wait') {
      crossed = true; myPets.forEach(x => { x.mode = 'reunion'; x.sitting = false; }); myPet.mode = 'reunion'; myPet.sitting = false; myPet.hop(2.8); Snd.bell(988, .05);
      [...npcs].sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos)).slice(0, 5).forEach((d, i) => Object.assign(d, { mode: 'greet', greetA: Math.PI * .3 + i * .55 - 1.2, timer: rand(6, 10) }));
      camYaw = 0; setTimeout(() => { if (state === 'cross') enterWalkHUD(); }, 3800);
    }
    myPetThink(dt); myPets.forEach(x => x.tick(dt));
  } else if (state === 'walk') {
    let ix = joy.x, iy = joy.y;
    if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1; if (keys.w || keys.arrowup) iy += 1; if (keys.s || keys.arrowdown) iy -= 1;
    const mag = Math.min(1, Math.hypot(ix, iy)), busy = myPet && myPet.mode === 'pet';
    if (mag > .08 && !busy) {
      if (howtoEl) howtoMoved();
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw), mx = rx * ix + fx * iy, mz = rz * ix + fz * iy, ml = Math.hypot(mx, mz) || 1;
      player.spd = lerp(player.spd, mag * 3.6, Math.min(1, dt * 8)); player.head = turn(player.head, Math.atan2(mx, mz), dt * 10);
      player.pos.x += mx / ml * player.spd * dt; player.pos.z += mz / ml * player.spd * dt;
    } else player.spd = lerp(player.spd, 0, Math.min(1, dt * 10));
    const r = Math.hypot(player.pos.x, player.pos.z); if (r > MEADOW_R) { player.pos.x *= MEADOW_R / r; player.pos.z *= MEADOW_R / r; }
    player.tick(dt); myPetThink(dt); myPets.forEach(x => x.tick(dt)); tickCg(dt); tickBall(dt); tickActs(dt);
    /* 깜짝 일(악몽 귀신 · 별똥별) — events.js */
    if (!EVT) EVT = makeEvents({ scene, camera, hemi, sun, renderer, sky, player, terrain, R: MEADOW_R, furEnv, applyMap, toast, starEarn, petSay, dialog, floatLine, warmAdd, warmToday: () => warm.today || 0, fx: k => { try { Snd.fx(k); } catch (e) { } }, allPets: () => { const all = [...myPets, ...cgPets, ...publicPets, ...npcs]; for (const r of remotes.values()) all.push(...r.pets); return all; }, pet: () => myPet, others: () => remotes.size, send: (ev, payload) => { if (chanReady && chan) chan.send({ type: 'broadcast', event: ev, payload }); }, calm: () => state === 'walk' && !document.getElementById('gameBox') && $('#chat').classList.contains('hidden') });
    EVT.tick(dt, now / 1000);
    /* 추억 꽃밭 · 함께 걸은 날 · 쪽지 · 기념일 · 하늘(실제 시각 · 계절) — garden.js */
    if (!GDN) GDN = makeGarden({ scene, hemi, sun, renderer, sky, player, terrain, R: MEADOW_R, furEnv, applyMap, toast, starEarn, petSay, dialog, closeDlg, warmAdd, mapFx, sunGlow, map: () => mapOf(curMap), petName: () => (P.pet && P.pet.name) || '', fx: k => { try { Snd.fx(k); } catch (e) { } }, calm: () => state === 'walk' && !document.getElementById('gameBox') && $('#chat').classList.contains('hidden') && $('#dialog').classList.contains('hidden') });
    GDN.tick(dt, now / 1000);
    if (player.spd > .5) { warmWalk += player.spd * dt; if (warmWalk >= 40) { warmWalk = 0; warmAdd(1); } }
    const gy = player.pos.y, chatOpen = !$('#chat').classList.contains('hidden'), dist = camDist;
    if (chatOpen && myPet) {
      const mx = (player.pos.x + myPet.pos.x) / 2, mz = (player.pos.z + myPet.pos.z) / 2;
      let dx = myPet.pos.x - player.pos.x, dz = myPet.pos.z - player.pos.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      let nx = dz, nz = -dx; if ((camera.position.x - mx) * nx + (camera.position.z - mz) * nz < 0) { nx = -nx; nz = -nz; }
      camera.position.lerp(_v3.set(mx + nx * 4.6, gy + 1.9, mz + nz * 4.6), 1 - Math.exp(-dt * 3));
      camLook.lerp(_s3.set(mx, gy + .9, mz), 1 - Math.exp(-dt * 4)); camera.lookAt(camLook);
      camera.setViewOffset(W, H, 0, H * .17, W, H);
    } else {
      if (camera.view && camera.view.enabled) camera.clearViewOffset();
      camera.position.lerp(_v3.set(player.pos.x + Math.sin(camYaw) * dist, gy + 1.6 + dist * .28, player.pos.z + Math.cos(camYaw) * dist), 1 - Math.exp(-dt * 4));
      camLook.lerp(_s3.set(player.pos.x, gy + 1.0, player.pos.z), 1 - Math.exp(-dt * 6)); camera.lookAt(camLook);
    }
    sendPos(now);
  }
  if (state === 'walk' || state === 'cross') {
    if (myLabel.dataset.n !== P.me.nick) { myLabel.dataset.n = P.me.nick; myLabel.innerHTML = `<span class="tag"><span class="me">나</span>${esc(P.me.nick)}</span>`; }
    if (myPetLabel.dataset.n !== P.pet.name) { myPetLabel.dataset.n = P.pet.name; myPetLabel.innerHTML = `<span class="ptag"${tagCss()}>${esc(P.pet.name)}</span>`; }
    place(myLabel, player.pos.x, player.pos.y + 2.0, player.pos.z);
    const ph = myPet.m.labelH + (myPet.m.hover || 0) + myPet.jumpY + (myPet.m.bird ? myPet.fly : 0);
    place(myPetLabel, myPet.pos.x, myPet.pos.y + ph + .12, myPet.pos.z);
    myPets.forEach((x, i) => { const l = compLabels[i]; if (!l) return; if (x === myPet) { l.style.display = 'none'; return; } const nm = x.cfg.name || ''; if (l.dataset.n !== nm) { l.dataset.n = nm; l.innerHTML = `<span class="ptag" style="opacity:.8">${esc(nm)}</span>`; } place(l, x.pos.x, x.pos.y + x.m.labelH + (x.m.hover || 0) + x.jumpY + .12, x.pos.z); });
    if (myMsg && now < myMsgT) { if (myBubble.dataset.t !== myMsg) { myBubble.dataset.t = myMsg; myBubble.innerHTML = `<div class="bubble">${esc(myMsg)}</div>`; } place(myBubble, player.pos.x, player.pos.y + 2.45, player.pos.z); } else myBubble.style.display = 'none';
    if (petMsg && now < petMsgT) {
      if (petTyped.length < petMsg.length) { petTyped = petMsg.slice(0, petTyped.length + 1); petBubble.innerHTML = `<div class="bubble pet">${esc(petTyped)}</div>`; }
      place(petBubble, myPet.pos.x, myPet.pos.y + ph + .55, myPet.pos.z);
    } else petBubble.style.display = 'none';
    const key = (myMsg || '') + '|' + (lastSay ? lastSay.st : '');
    if (key !== lastSayBroadcast) { lastSayBroadcast = key; broadcastSay(); }
  }
  const show = state === 'walk' || state === 'cross';
  for (const r of remotes.values()) { if (show) r.tick(dt, now); else r.hideAll(); }
  renderer.render(scene, camera);
  if (snapNow) { snapNow = false; takePhoto(); }
  requestAnimationFrame(frame);
}

/* ---------------- 시작 ---------------- */
(async () => {
  resize(); setupIntro(); requestAnimationFrame(frame);
  await Promise.race([Promise.all([loadSettings(), loadAccount()]), sleep(4000)]);
  if (settings.open === false) { $('#closed').classList.remove('hidden'); }
  const notice = typeof settings.notice === 'string' ? settings.notice.trim() : '';
  if (notice) { $('#notice').textContent = notice.slice(0, 200); $('#notice').classList.remove('hidden'); }
  player.look = cleanLook(P.me); player.build(); player.setVisible(false);
  updateSaveBar(); loadPublic(); socialInit(); loadSky(); loadLanterns();
  const l = $('#loading'); l.style.opacity = 0; setTimeout(() => l.remove(), 900);
  if (loadNote) setTimeout(() => toast(loadNote, 4600), 1200);
})();
