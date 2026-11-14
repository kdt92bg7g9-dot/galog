/* Everwalk 보호자 캐릭터 — 둥근 머리(2등신 반)에 얼굴·머리카락·옷·신발을 부드러운 곡면으로 만듭니다.
   arms[i] 는 어깨 축(Group)이고 arms[i].children[1] 이 손입니다(놀이에서 손 위치를 씁니다). */
import * as THREE from 'three';
import { std } from './pets.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SPH = new THREE.SphereGeometry(1, 28, 20);
const CAP = new THREE.CapsuleGeometry(1, 1, 8, 16);
const TOR = new THREE.TorusGeometry(1, .16, 10, 36), BAND = new THREE.TorusGeometry(1, .06, 10, 40);
const ARC = new THREE.TorusGeometry(1, .22, 8, 20, Math.PI);
const HAIRCAP = new THREE.SphereGeometry(1, 36, 22, 0, TAU, 0, 1.78);
const BUZZCAP = new THREE.SphereGeometry(1, 32, 18, 0, TAU, 0, 1.62);
const DOME = new THREE.SphereGeometry(1, 36, 18, 0, TAU, 0, 1.42);
const CAPDOME = new THREE.SphereGeometry(1, 36, 18, 0, TAU, 0, 1.5);
const BRIM = new THREE.CylinderGeometry(1, 1, 1, 28, 1, false, -1.05, 2.1);
const ROD = new THREE.CylinderGeometry(1, 1, 1, 8);
/* 몸통: 어깨는 둥글고 허리는 살짝 좁은 옆모습(돌림 곡면) */
const TORSO = (() => {
  const pts = [[0, 0], [.15, .005], [.168, .04], [.172, .1], [.165, .17], [.158, .22], [.15, .26], [.128, .295], [.09, .318], [.055, .328], [0, .33]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32);
})();
const HIPS = (() => {
  const pts = [[0, -.05], [.1, -.045], [.155, -.01], [.165, .04], [.158, .08], [0, .08]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28);
})();

const eyeM = new THREE.MeshStandardMaterial({ color: 0x1d1512, roughness: .12 });
const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });
const blushM = new THREE.MeshBasicMaterial({ color: 0xff8fa6, transparent: true, opacity: .38, depthWrite: false });
const mouthM = std('#8a4a44', .6);
const soleM = std('#f4efe6', .8);

function add(parent, geo, mat, p, s, r) {
  const m = new THREE.Mesh(geo, mat);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (s !== undefined) (typeof s === 'number' ? m.scale.setScalar(s) : m.scale.set(s[0], s[1], s[2]));
  if (r) m.rotation.set(r[0], r[1], r[2]);
  parent.add(m); return m;
}
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
const tint = (hex, to, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(to), k).getHexString();

/* (v3.18.9) 보호자는 모두 같은 흰색 사람 모형입니다 — 꾸미기 없음(대표 지시). 실제 사람에 가까운 비율(약 7등신), 얼굴 표정 없이 부드러운 곡면만.
   L(예전 모습 값)은 받기만 하고 쓰지 않습니다. arms[i].children[1] 은 손(놀이에서 손 위치를 씀). */
const WHITE = std('#eeece7', .88, { emissive: '#2b2a27' });
const WHITE_D = std('#e2dfd8', .9, { emissive: '#262521' });
const MTORSO = (() => {
  const pts = [[0, 0], [.105, .004], [.118, .05], [.122, .12], [.135, .2], [.152, .27], [.158, .31], [.14, .345], [.09, .365], [.04, .372], [0, .374]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 36);
})();
const MPELVIS = (() => {
  const pts = [[0, -.07], [.08, -.065], [.122, -.03], [.128, .02], [.116, .06], [0, .07]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 30);
})();
export function makeAvatar(L) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = [], arms = [], knees = [];
  /* 캡슐: 반지름 r, 몸통 길이 len (위아래 끝이 둥근 막대). 가운데가 원점 */
  const capC = {}, cap = (r, len) => capC[r + ':' + len] || (capC[r + ':' + len] = new THREE.CapsuleGeometry(r, len, 6, 16));
  const seg = (parent, r, len, y, mat = WHITE, z = 0, sx = 1) => { const m = new THREE.Mesh(cap(r, len), mat); m.position.set(0, y, z); m.scale.x = sx; parent.add(m); return m; };
  /* 다리: 엉덩이 → 무릎 → 발 */
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * .068, .655, 0); body.add(hip);
    seg(hip, .056, .2, -.155);
    const knee = new THREE.Group(); knee.position.y = -.31; hip.add(knee);
    seg(knee, .043, .22, -.15, WHITE, -.006);
    add(knee, SPH, WHITE_D, [0, -.3, .035], [.043, .03, .095]);
    legs.push(hip); knees.push(knee);
  }
  add(body, MPELVIS, WHITE, [0, .7, 0], [1, 1, .72]);
  add(body, MTORSO, WHITE, [0, .72, 0], [1, 1, .62]);
  seg(body, .034, .04, 1.115);
  /* 팔: 어깨 → 손(두 번째 자식) */
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * .168, 1.04, 0); a.rotation.z = s * .08; body.add(a);
    seg(a, .033, .4, -.235);
    add(a, SPH, WHITE_D, [0, -.49, .006], [.028, .048, .02]);
    add(a, SPH, WHITE, [0, -.01, 0], .048);
    arms.push(a);
  }
  /* 머리: 달걀형 + 턱 + 작은 코·귀 (눈·입 없이) */
  const head = new THREE.Group(); head.position.y = 1.225; body.add(head);
  add(head, SPH, WHITE, [0, 0, 0], [.074, .092, .084]);
  add(head, SPH, WHITE, [0, -.05, .022], [.058, .05, .06]);
  add(head, SPH, WHITE_D, [0, -.012, .083], [.012, .018, .012]);
  for (const s of [-1, 1]) add(head, SPH, WHITE_D, [s * .074, -.005, -.004], [.012, .022, .014]);

  let ph = 0;
  return {
    root, arms,
    update(dt, spd, t) {
      const run = clamp(spd / 3, 0, 1); ph += dt * (2.2 + spd * 2.6);
      const sw = Math.sin(ph) * .55 * run;
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
      knees[0].rotation.x = Math.max(0, Math.sin(ph + 1.2)) * .7 * run; knees[1].rotation.x = Math.max(0, Math.sin(ph + 1.2 + Math.PI)) * .7 * run;
      arms[0].rotation.x = -sw * .7; arms[1].rotation.x = sw * .7;
      body.position.y = Math.abs(Math.sin(ph)) * .025 * run + Math.sin(t * 1.4) * .003;
      body.rotation.z = Math.sin(ph) * .02 * run;
      head.rotation.z = Math.sin(t * .8) * .025 * (1 - run);
      head.rotation.x = Math.sin(ph * 2) * .02 * run;
    }
  };
}
