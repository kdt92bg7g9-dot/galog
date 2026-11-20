/* Everwalk 보호자 캐릭터 — 얼굴·머리카락·옷·신발을 부드러운 곡면으로 만듭니다.
   (v3.18.16) 팔다리·몸을 가늘게, 소매·바짓단 고리 없앰(부풀어 보이지 않게). (v3.18.11) 아이들의 실사에 가까운 그림체와 어울리게: 머리는 작게(0.8배), 몸·다리는 길게(1.16배), 눈은 작고 차분하게, 볼 홍조는 옅게.
   arms[i] 는 어깨 축(Group)이고 arms[i].children[1] 이 손입니다(놀이에서 손 위치를 씁니다). */
import * as THREE from 'three';
import { std, fuzz, ink, STORY, ROUND } from './pets.js';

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
const blushM = new THREE.MeshBasicMaterial({ color: 0xff8fa6, transparent: true, opacity: ROUND ? .5 : (STORY ? .3 : .16), depthWrite: false });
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

export function makeAvatar(L) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const coat = std(L.coat, .82), coatD = std(shade(L.coat, .82), .85), coatL = std(tint(L.coat, '#ffffff', .55), .8);
  const sk = std(L.skin, .6, { emissive: '#' + new THREE.Color(L.skin).multiplyScalar(.16).getHexString() }), skD = std(shade(L.skin, .88), .65, { emissive: '#' + new THREE.Color(L.skin).multiplyScalar(.1).getHexString() }), hr = std(L.hairC, .5), hrD = std(shade(L.hairC, .78), .55);
  const pm = std(L.pants, .86), pmD = std(shade(L.pants, .8), .86), hm = std(L.hat, .85), hmD = std(shade(L.hat, .86), .9);
  const shoeM = std(L.shoes || shade(L.pants, .7), .55);
  const legs = [], arms = [];

  /* 다리·신발 */
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * .082, .33, 0); body.add(p);
    add(p, CAP, pm, [0, -.12, 0], [.052, .105, .054]);
    const shoe = new THREE.Group(); shoe.position.set(0, -.27, .02); p.add(shoe);
    add(shoe, SPH, shoeM, [0, .005, .014], [.056, .042, .088]);
    add(shoe, SPH, soleM, [0, -.026, .016], [.058, .016, .09]);
    legs.push(p);
  }
  /* 엉덩이·몸통·옷 장식 */
  add(body, HIPS, pm, [0, .33, 0], [.86, 1, .74]);
  const torso = add(body, TORSO, coat, [0, .36, 0], [.86, 1, .72]);
  add(body, TOR, coatL, [0, .672, 0], [.06, .052, .06], [Math.PI / 2 - .12, 0, 0]);
  /* 윗옷 모양(2026-11-17 대표 지시: 보호자 꾸미기 늘리기) — 외투(단추) · 후드 · 줄무늬 · 조끼 */
  const top = L.top || 'coat';
  if (top === 'hoodie') { add(body, SPH, coat, [0, .69, -.085], [.125, .1, .1]); add(body, SPH, coatD, [0, .45, .118], [.07, .04, .012]); }
  else if (top === 'stripe') { for (const y of [.44, .52]) add(body, BAND, coatL, [0, y, 0], [.152, .128, .34], [Math.PI / 2, 0, 0]); }
  else { if (top === 'vest') {   /* 조끼: 앞이 열린 두 자락 + 등판(예전에는 몸통을 통째로 덮어 앞치마처럼 보였음 — 2026-11-17 고침) */
      for (const sx of [-1, 1]) add(body, SPH, hm, [sx * .088, .5, .052], [.082, .165, .092], [0, 0, sx * -.06]);
      add(body, SPH, hm, [0, .5, -.05], [.148, .165, .09]); }
    add(body, SPH, coatL, [0, .55, .118], [.016, .016, .008]); add(body, SPH, coatL, [0, .47, .121], [.016, .016, .008]); }
  if (L.scarf === 'scarf') { add(body, TOR, hm, [0, .688, 0], [.076, .068, .1], [Math.PI / 2 - .1, 0, 0]); add(body, CAP, hm, [.058, .6, .112], [.022, .05, .014], [.1, 0, -.15]); }
  if (L.bag === 'backpack') { add(body, SPH, hmD, [0, .52, -.135], [.1, .13, .062]); add(body, SPH, hm, [0, .47, -.19], [.06, .05, .02]); }
  else if (L.bag === 'cross') { add(body, CAP, hmD, [0, .55, .1], [.008, .2, .008], [0, 0, .72]); add(body, SPH, hmD, [.15, .4, .05], [.05, .045, .032]); }
  add(body, CAP, sk, [0, .7, 0], [.045, .03, .045]);
  torso.userData.keep = 1;
  /* 팔: 소매 + 손(두 번째 자식) */
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * .142, .615, 0); a.rotation.z = s * .1; body.add(a);
    add(a, CAP, coat, [0, -.09, 0], [.038, .105, .04]);
    add(a, SPH, sk, [0, -.208, .004], [.032, .042, .03]);
    arms.push(a);
  }

  /* 머리 */
  const HY = 1.0, R = .29, head = new THREE.Group(); head.position.y = HY; body.add(head);
  const SX = 1.05, SY = .97, SZ = .98;
  add(head, SPH, sk, [0, 0, 0], [R * SX, R * SY, R * SZ]);
  add(head, SPH, sk, [0, -R * .3, R * .18], [R * .86, R * .62, R * .78]);
  /* 얼굴 표면 위의 자리 */
  const surf = (x, y, out = 0) => { const u = x / (R * SX), v = y / (R * SY); const z = R * SZ * Math.sqrt(Math.max(0, 1 - u * u - v * v)); return [x, y, z + out]; };
  const face = (x, y) => [-Math.asin(clamp(y / R, -1, 1)) * .9, Math.asin(clamp(x / R, -1, 1)) * .9, 0];
  for (const s of [-1, 1]) {
    add(head, SPH, sk, [s * R * SX * .97, -R * .1, -R * .02], [.042, .058, .032]);
    add(head, SPH, skD, [s * R * SX * 1.0, -R * .1, -R * .0], [.022, .032, .02]);
  }
  /* 눈: 세로로 긴 까만 눈 + 큰 반사점·작은 반사점 */
  const EX = .098, EY = -.04;
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(...surf(s * EX, EY, -.006)); e.rotation.set(...face(s * EX, EY)); head.add(e);
    add(e, SPH, eyeM, [0, 0, 0], ROUND ? [.03, .034, .016] : [.027, .036, .016]);
    add(e, SPH, shineM, [s * -.008 + .005, .012, .014], .008);
    /* 속눈썹 한 줄 */
    if (!ROUND) add(e, ARC, hrD, [0, .006, .004], [.037, .045, .02], [0, 0, 0]);
    const b = new THREE.Group(); b.position.set(...surf(s * (EX + .006), EY + .085, -.003)); b.rotation.set(...face(s * EX, EY + .085)); head.add(b);
    add(b, CAP, hrD, [0, 0, 0], [.009, .022, .008], [0, 0, Math.PI / 2 + s * .18]);
    const c = new THREE.Group(); c.position.set(...surf(s * .165, -.1, .002)); c.rotation.set(...face(s * .165, -.1)); head.add(c);
    add(c, SPH, blushM, [0, 0, 0], ROUND ? [.05, .032, .006] : [.042, .026, .006]);
  }
  /* 코·입 */
  add(head, SPH, skD, surf(0, -.085, -.004), [.02, .015, .016]);
  const mo = new THREE.Group(); mo.position.set(...surf(0, -.135, -.004)); mo.rotation.set(...face(0, -.135)); head.add(mo);
  add(mo, ARC, mouthM, [0, .012, 0], [.024, .02, .03], [0, 0, Math.PI]);

  /* 머리카락 */
  const hat = L.hatT !== 'none';
  const capG = new THREE.Group(); capG.rotation.x = -.42; head.add(capG);
  if (L.hair === 'buzz') add(capG, BUZZCAP, hr, [0, 0, 0], [R * SX * 1.02, R * 1.0, R * 1.02]);
  else add(capG, HAIRCAP, hr, [0, 0, 0], [R * SX * 1.06, R * 1.06, R * 1.06]);
  const onCap = (polar, az, k = 1.04) => { const v = new THREE.Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az)).multiplyScalar(R * k); v.x *= SX; return v.toArray(); };
  /* 앞머리: 머리 곡면에 붙여 얇게 */
  const Z = new THREE.Vector3(0, 0, 1);
  const lock = (polar, az, w, h, roll, k = 1.0, mat = hr) => { const p = new THREE.Vector3(...onCap(polar, az, k)), n = p.clone().normalize(); const m = add(capG, SPH, mat, p.toArray(), [w, h, .03]); m.quaternion.setFromUnitVectors(Z, n); m.rotateZ(roll); return m; };
  if (!hat) {
    if (L.hair === 'short') { for (let i = 0; i < 4; i++) lock(1.2 + i * .04, -.5 + i * .3, .075, .055, -.7); }
    else if (L.hair === 'bob' || L.hair === 'long') { for (let i = -2; i <= 2; i++) lock(1.26, i * .26, .06, .07, i * .08); }
    else if (L.hair === 'pony' || L.hair === 'bun' || L.hair === 'twin') { lock(1.2, -.35, .12, .06, -.5); lock(1.22, .3, .1, .055, .45); }
    else if (L.hair === 'curly') { for (let i = -2; i <= 2; i++) lock(1.22, i * .3, .055, .055, 0, 1.03); }
  }
  /* 옆·뒤 머리 */
  if (L.hair === 'bob' || L.hair === 'long') {
    const long = L.hair === 'long';
    for (const s of [-1, 1]) {
      add(head, SPH, hr, [s * R * .98, -R * (long ? .25 : .32), -R * .12], [.07, long ? .22 : .2, .2], [0, 0, s * .1]);
      if (long) add(head, CAP, hr, [s * R * .84, -R * .95, -R * .2], [.06, .2, .07], [.15, 0, s * -.12]);
    }
    add(head, SPH, hr, [0, -R * (long ? .55 : .35), -R * .62], [R * .98, long ? R * 1.0 : R * .6, R * .48]);
    if (long) add(head, CAP, hr, [0, -R * 1.25, -R * .55], [R * .7, .14, .07], [.1, 0, 0]);
  } else if (L.hair === 'short' || L.hair === 'curly' || L.hair === 'pony' || L.hair === 'bun' || L.hair === 'twin') {
    for (const s of [-1, 1]) add(head, SPH, hr, [s * R * .97, -R * .02, -R * .2], [.05, .1, .14]);
    add(head, SPH, hr, [0, -R * .32, -R * .66], [R * .82, R * .42, R * .38]);
  }
  if (L.hair === 'pony') {
    const g = new THREE.Group(); g.position.set(0, R * .25, -R * 1.0); head.add(g);
    add(g, TOR, std(L.hat, .6), [0, 0, 0], [.04, .04, .05], [.2, 0, 0]);
    add(g, CAP, hr, [0, -.12, -.045], [.055, .12, .055], [.35, 0, 0]);
    add(g, SPH, hr, [0, -.26, -.07], [.045, .06, .045]);
  }
  if (L.hair === 'twin') { for (const s of [-1, 1]) { add(head, CAP, hr, [s * R * 1.06, -R * .55, -R * .1], [.05, .11, .05], [0, 0, s * .25]); add(head, SPH, hr, [s * R * 1.14, -R * 1.02, -R * .1], [.046, .06, .046]); add(head, SPH, std(L.hat, .6), [s * R * 1.0, -R * .2, -R * .1], .03); } }
  if (L.hair === 'bun' && !hat) {
    add(head, SPH, hr, [0, R * 1.02, -R * .32], .105);
    add(head, TOR, std(L.hat, .6), [0, R * .9, -R * .26], [.07, .07, .06], [Math.PI / 2 - .4, 0, 0]);
  }
  if (L.hair === 'curly') {
    for (let i = 0; i < 16; i++) { const p = .35 + (i % 4) * .35, az = (i / 16) * TAU * 1.0 + (i % 2) * .4; if (hat && p < 1.2) continue; if (Math.cos(az) > .55 && p > .9) continue; add(capG, SPH, hr, onCap(p, az, 1.06), .075); }
  }

  /* 모자 */
  if (L.hatT === 'beanie') {
    const g = new THREE.Group(); g.rotation.x = -.3; g.position.y = R * .02; head.add(g);
    add(g, DOME, hm, [0, 0, 0], [R * SX * 1.11, R * 1.12, R * 1.11]);
    const ry = R * 1.12 * Math.cos(1.42), rr = R * 1.11 * Math.sin(1.42);
    add(g, BAND, hmD, [0, ry + .012, 0], [rr * SX * 1.02, rr * 1.02, rr * 1.6], [Math.PI / 2, 0, 0]);
    add(g, SPH, std(tint(L.hat, '#ffffff', .7), .95), [0, R * 1.17, -R * .02], .068);
  } else if (L.hatT === 'cap') {
    const g = new THREE.Group(); g.rotation.x = -.22; g.position.y = R * .02; head.add(g);
    add(g, CAPDOME, hm, [0, 0, 0], [R * SX * 1.13, R * 1.04, R * 1.13]);
    add(g, SPH, hmD, [0, R * 1.0, 0], .022);
    add(g, BRIM, hmD, [0, R * 1.0 * Math.cos(1.5) + .004, R * .2], [R * 1.32, .014, R * 1.32], [.14, 0, 0]);
  } else if (L.hatT === 'straw') {
    const g = new THREE.Group(); g.rotation.x = -.2; g.position.y = R * .02; head.add(g);
    add(g, CAPDOME, hm, [0, 0, 0], [R * SX * 1.1, R * 1.02, R * 1.1]);
    add(g, SPH, hm, [0, R * .3, 0], [R * 1.75, .018, R * 1.75]);
    add(g, BAND, hmD, [0, R * .36, 0], [R * SX * 1.05, R * 1.05, R * 1.4], [Math.PI / 2, 0, 0]);
  } else if (L.hatT === 'beret') {
    const g = new THREE.Group(); g.rotation.set(-.25, 0, -.18); head.add(g);
    add(g, SPH, hm, [R * .06, R * .93, 0], [R * .98, R * .3, R * .98]);
    add(g, SPH, hmD, [R * .06, R * 1.22, 0], .018);
  } else if (L.hatT === 'band') {
    const g = new THREE.Group(); g.rotation.x = -.55; head.add(g);
    add(g, BAND, hm, [0, R * .42, 0], [R * SX * .99, R * .97, R * 1.8], [Math.PI / 2, 0, 0]);
  } else if (L.hatT === 'ribbon') {
    const g = new THREE.Group(); g.position.set(R * .62, R * .72, -R * .05); g.rotation.set(0, .5, -.45); head.add(g);
    for (const s of [-1, 1]) {
      add(g, SPH, hm, [s * .055, 0, 0], [.058, .04, .022], [0, 0, s * .35]);
      add(g, SPH, hmD, [s * .03, 0, .006], [.022, .02, .014], [0, 0, s * .35]);
      add(g, CAP, hm, [s * .022, -.05, 0], [.012, .025, .008], [0, 0, s * .45]);
    }
    add(g, SPH, hmD, [0, 0, .004], [.022, .024, .018]);
  }
  /* 안경 */
  if (L.glasses) {
    const gm = std('#3a302c', .35);
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(...surf(s * EX, EY, .016)); e.rotation.set(...face(s * EX, EY)); head.add(e);
      if (L.shade) add(e, SPH, gm, [0, 0, .004], [.052, .042, .012]); else add(e, TOR, gm, [0, 0, 0], [.056, .052, .05]);
    }
    add(head, ARC, gm, [0, EY + .018, surf(0, EY)[2] + .016], [.024, .016, .02]);
  }

  if (L.beard) { add(head, SPH, hr, surf(0, -.2, -.02), [.105, .07, .05]); for (const s of [-1, 1]) add(head, SPH, hr, surf(s * .1, -.165, -.02), [.06, .06, .04]); }
  /* 비율 다듬기: 몸·다리는 위아래로 길게, 머리는 작게 (만든 뒤 한 번에 적용) */
  /* 그림책 그림체: 머리는 크게, 몸은 짧게(귀여운 비율) */
  const BODY_K = ROUND ? .94 : (STORY ? 1.08 : 1.16), HEAD_K = ROUND ? .98 : (STORY ? .82 : .72);
  body.children.forEach(c => { if (c === head) return; c.position.y *= BODY_K; c.scale.y *= BODY_K; });
  head.scale.setScalar(HEAD_K); head.position.y = ROUND ? .955 : (STORY ? 1.02 : 1.05);
  /* 옷·모자·머리카락에 얇은 보송한 겉을 입혀 털 있는 아이들과 어울리게(2026-11-17) */
  fuzz(root, m => [coat, coatD, coatL, hm, hmD].includes(m.material), .012, 4, 720); fuzz(root, m => m.material === hr, .016, 4, 620);
  root.scale.setScalar(L.build === 's' ? .92 : L.build === 'l' ? 1.08 : 1);
  ink(root);
  let ph = 0;
  return {
    root, arms,
    update(dt, spd, t) {
      const run = clamp(spd / 3, 0, 1); ph += dt * (2.4 + spd * 3);
      const sw = Math.sin(ph) * .7 * run;
      legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
      arms[0].rotation.x = -sw * .8; arms[1].rotation.x = sw * .8;
      body.position.y = Math.abs(Math.sin(ph)) * .045 * run + Math.sin(t * 1.6) * .005;
      body.rotation.z = Math.sin(ph) * .035 * run;
      head.rotation.z = Math.sin(t * .9) * .035 * (1 - run);
      head.rotation.x = Math.sin(ph * 2) * .03 * run;
    }
  };
}
