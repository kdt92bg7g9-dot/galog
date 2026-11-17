/* Everwalk 들판의 「깜짝 일」 (2026-11-17 대표 지시: 가끔 몸을 움직여 함께 하는 콘텐츠 — 아무 때나 하나씩)
   - 악몽 귀신: 들판이 어두워지고 「쫓아내기」 단추로 위쪽 막대(악몽의 힘)를 줄입니다. 곁에 다른 보호자가 있으면 「큰 악몽 귀신」이 되어 모두에게 보이고, 누구의 손길이든 같은 막대가 줄어듭니다.
   - 별똥별 줍기 · 꽃잎 받기: 떨어지는 것을 걸어가서 받습니다.
   - 달리기 시합: 깃발까지 아이와 함께 달립니다. 누가 먼저 가도 별조각을 모읍니다.
   - 뼈다귀 찾기: 아이가 냄새 맡는 쪽으로 따라가 숨은 뼈다귀를 찾습니다.
   - 나비 따라가기: 빛나는 나비 곁에 머뭅니다.
   지는 일·벌칙은 없습니다(잔잔한 들판이라 겁주지 않게). 별조각은 하루 모을 수 있는 양(starEarn) 안에서만 늘어납니다. */
import * as THREE from 'three';
import { std, ink } from './pets.js';

const SPH = new THREE.SphereGeometry(1, 20, 14), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), BOX = new THREE.BoxGeometry(1, 1, 1);
const rand = (a, b) => a + Math.random() * (b - a);
const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const CSS = `#evTop{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top));transform:translateX(-50%);width:min(320px,78vw);z-index:30;background:rgba(28,24,56,.82);color:#fff;border-radius:16px;padding:9px 14px 11px;box-shadow:0 8px 24px rgba(10,8,30,.35);font-size:13px;pointer-events:none}
#evTop b{display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px}
#evTop .bar{height:9px;border-radius:999px;background:rgba(255,255,255,.2);overflow:hidden}
#evTop .bar i{display:block;height:100%;width:100%;border-radius:999px;background:#c9a0ff;transition:width .18s}
#evTop.lite{background:rgba(255,255,255,.9);color:#26303a}#evTop.lite .bar{background:rgba(38,48,58,.12)}#evTop.lite .bar i{background:#f2b632}
#evBtn{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:31;border:0;border-radius:999px;padding:16px 30px;font:inherit;font-size:17px;font-weight:800;color:#2a2350;background:#ffe9a6;box-shadow:0 10px 26px rgba(10,8,30,.4);cursor:pointer;touch-action:manipulation}
#evBtn:active{transform:translateX(-50%) scale(.95)}
#evBtn small{display:block;font-size:11px;font-weight:600;opacity:.75;margin-top:2px}`;

export function makeEvents(api) {
  const { scene, hemi, sun, renderer, sky, player, terrain } = api;   /* api.camera: 귀신을 화면 안에 두는 데 씀 */
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  let walkT = 0, nextAt = rand(70, 130), lastKind = '';
  let ghost = null, dark = 0, base = null, fall = [], shots = [], act = null;
  const DARK = { top: new THREE.Color('#12122e'), mid: new THREE.Color('#2a2350'), bot: new THREE.Color('#4a3a6a') };
  const near = (x, z, d) => { const dx = x - player.pos.x, dz = z - player.pos.z; return dx * dx + dz * dz < d * d; };
  const spot = (r0, r1) => { const a = rand(0, Math.PI * 2), r = rand(r0, r1); let x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r; const rr = Math.hypot(x, z), lim = api.R - 3; if (rr > lim) { x *= lim / rr; z *= lim / rr; } return [x, z]; };

  /* ── 위쪽 막대 ── */
  function topBar(title, lite) { let el = document.getElementById('evTop'); if (!el) { el = document.createElement('div'); el.id = 'evTop'; document.body.appendChild(el); } el.className = lite ? 'lite' : ''; el.innerHTML = '<b><span id="evTi"></span><span id="evHp"></span></b><div class="bar"><i id="evBar"></i></div>'; document.getElementById('evTi').textContent = title; }
  function topSet(k, txt) { const b = document.getElementById('evBar'), n = document.getElementById('evHp'); if (b) b.style.width = Math.max(0, Math.min(1, k)) * 100 + '%'; if (n) n.textContent = txt || ''; }
  function topOff() { const top = document.getElementById('evTop'), btn = document.getElementById('evBtn'); if (top) top.remove(); if (btn) btn.remove(); }

  /* ── 어둡게·밝게 ── */
  function grab() { const u = sky.material.uniforms; base = { h: hemi.intensity, s: sun.intensity, e: renderer.toneMappingExposure, top: u.top.value.clone(), mid: u.mid.value.clone(), bot: u.bot.value.clone(), fog: scene.fog.color.clone() }; }
  function shade(k) {
    if (!base) return; const u = sky.material.uniforms;
    hemi.intensity = base.h * (1 - .58 * k); sun.intensity = base.s * (1 - .72 * k); renderer.toneMappingExposure = base.e * (1 - .22 * k);
    u.top.value.copy(base.top).lerp(DARK.top, k); u.mid.value.copy(base.mid).lerp(DARK.mid, k); u.bot.value.copy(base.bot).lerp(DARK.bot, k);
    scene.fog.color.copy(base.fog).lerp(DARK.mid, k); api.furEnv();
  }

  /* ── 악몽 귀신(혼자) · 큰 악몽 귀신(함께) ── */
  function ghostModel() {
    const g = new THREE.Group(), m = std('#4a3a78', .8), md = std('#33285a', .8), eye = glow(0xffe9a6);
    const add = (mat, p, s) => { const o = new THREE.Mesh(SPH, mat); o.position.set(p[0], p[1], p[2]); o.scale.set(s[0], s[1], s[2]); g.add(o); return o; };
    add(m, [0, .1, 0], [.62, .7, .56]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(md, [Math.cos(a) * .36, -.45, Math.sin(a) * .32], [.24, .3, .24]); }
    add(md, [-.52, .15, 0], [.2, .13, .13]); add(md, [.52, .15, 0], [.2, .13, .13]);
    const e1 = add(eye, [-.2, .22, .5], [.1, .13, .05]), e2 = add(eye, [.2, .22, .5], [.1, .13, .05]);
    add(md, [0, -.02, .52], [.12, .07, .05]);
    ink(g, '#33285a'); g.userData.eyes = [e1, e2];
    return g;
  }
  function startGhost(net) {
    const pet = api.pet(); if (!pet || ghost) return;
    grab();
    const others = net ? Math.max(1, net.n | 0) : api.others(), big = others > 0, hp = net ? Math.max(5, Math.min(80, net.hp | 0)) : Math.round(rand(10, 15)) + Math.min(5, others) * 9;
    const a = rand(0, Math.PI * 2), id = net ? String(net.id).slice(0, 24) : Math.random().toString(36).slice(2, 10);
    ghost = { g: ghostModel(), a, r: 4.2, hp, max: net ? Math.max(hp, Math.min(80, net.max | 0)) : hp, t: 0, hit: 0, cd: 0, out: 0, big, id, sz: big ? 1.5 : .85 };
    ghost.g.position.set(pet.pos.x + Math.cos(a) * 9, 6, pet.pos.z + Math.sin(a) * 9); scene.add(ghost.g);
    topBar(big ? '큰 악몽 귀신' : '악몽 귀신');
    const btn = document.createElement('button'); btn.id = 'evBtn'; btn.type = 'button'; btn.innerHTML = '쫓아내기<small>여러 번 누르시길 바랍니다</small>'; btn.addEventListener('click', e => { e.stopPropagation(); attack(); }); document.body.appendChild(btn);
    hpUI(); api.toast(big ? '큰 악몽 귀신이 나타났습니다. 곁에 있는 보호자들과 함께 쫓아내 주시길 바랍니다.' : '악몽 귀신이 나타났습니다. 아이 곁에서 쫓아내 주시길 바랍니다.', 4600);
    if (big && !net) api.send('boss', { id, hp, max: hp, n: others });
  }
  function hpUI() { topSet(ghost.hp / ghost.max, Math.max(0, ghost.hp) + ' / ' + ghost.max); }
  function attack() {
    if (!ghost || ghost.out || ghost.cd > 0) return; const pet = api.pet(); if (!pet) return;
    ghost.cd = .28;
    const s = new THREE.Mesh(SPH, glow(0xffe9a6)); s.scale.setScalar(.14);
    s.position.set(pet.pos.x, pet.pos.y + .5, pet.pos.z); scene.add(s); shots.push({ o: s, t: 0, from: s.position.clone() });
  }
  function landHit(remote) {
    if (!ghost || ghost.out) return;
    ghost.hp--; ghost.hit = .25; ghost.r = Math.min(6.5, ghost.r + .25); hpUI();
    if (ghost.big && !remote) api.send('bosshit', { id: ghost.id });
    if (ghost.hp <= 0) endGhost(true);
  }
  function endGhost(won) {
    if (!ghost || ghost.out) return; ghost.out = won ? 1 : 2; topOff();
    if (won) { api.starEarn(ghost.big ? 20 : 12, ghost.big ? '함께 큰 악몽 귀신을 쫓아냈습니다' : '악몽 귀신을 쫓아냈습니다'); api.petSay('이제 안 무서워. 고마워.', 6000); for (let i = 0; i < 10; i++) dropStar(ghost.g.position.x + rand(-1.5, 1.5), ghost.g.position.z + rand(-1.5, 1.5), ghost.g.position.y, true); }
    else api.toast('악몽 귀신이 스스로 물러났습니다.', 3600);
    plan();
  }
  function tickGhost(dt, t) {
    const pet = api.pet(); if (!pet) return;
    ghost.t += dt; ghost.cd = Math.max(0, ghost.cd - dt); ghost.hit = Math.max(0, ghost.hit - dt);
    const g = ghost.g;
    if (ghost.out) { dark = Math.max(0, dark - dt * .8); g.position.y += dt * 3; g.scale.multiplyScalar(Math.max(0, 1 - dt * 1.6)); shade(dark);
      if (dark <= 0) { scene.remove(g); ghost = null; api.applyMap(); base = null; } return; }
    dark = Math.min(1, dark + dt * .7); shade(dark);
    /* 늘 화면 안에 보이게: 보호자 너머(카메라 반대쪽)에서 좌우로 천천히 오감. 맞으면 조금 뒤로 밀림 */
    ghost.a += dt * .7; ghost.r += (4.2 - ghost.r) * dt * .4;
    let dx = player.pos.x - api.camera.position.x, dz = player.pos.z - api.camera.position.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const sway = Math.sin(ghost.a) * 2.2, rr = ghost.r + (ghost.big ? 1.2 : 0), tx = player.pos.x + dx * rr - dz * sway, tz = player.pos.z + dz * rr + dx * sway, ty = terrain(tx, tz) + (ghost.big ? 2.1 : 1.5) + Math.sin(t * 2.2) * .22;
    g.position.x += (tx - g.position.x) * Math.min(1, dt * 2.2); g.position.z += (tz - g.position.z) * Math.min(1, dt * 2.2); g.position.y += (ty - g.position.y) * Math.min(1, dt * 2.5);
    g.rotation.y = Math.atan2(pet.pos.x - g.position.x, pet.pos.z - g.position.z);
    const k = ghost.sz * (1 + ghost.hit * 1.4); g.scale.set(k, ghost.sz * ghost.sz / k + Math.sin(t * 3) * .04, k); g.rotation.z = Math.sin(ghost.hit * 40) * .25 * (ghost.hit > 0 ? 1 : 0);
    g.userData.eyes.forEach(e => { e.scale.y = ghost.hit > 0 ? .04 : .13; });
    if (ghost.t > (ghost.big ? 120 : 75)) endGhost(false);
  }
  function tickShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt * 4.5;
      if (!ghost || ghost.out) { scene.remove(s.o); shots.splice(i, 1); continue; }
      s.o.position.lerpVectors(s.from, ghost.g.position, Math.min(1, s.t)); s.o.position.y += Math.sin(Math.min(1, s.t) * Math.PI) * .6;
      if (s.t >= 1) { scene.remove(s.o); shots.splice(i, 1); landHit(false); } }
  }

  /* ── 떨어지는 것(별똥별 · 꽃잎 · 쫓아낸 뒤의 별) ── */
  function dropStar(x, z, y0, burst, petal) {
    const o = new THREE.Mesh(SPH, glow(petal ? 0xffb7c9 : 0xffe08a)); const sz = petal ? .13 : burst ? .12 : .2; o.scale.set(sz, petal ? sz * .35 : sz, sz);
    o.position.set(x, y0 === undefined ? 22 + rand(0, 8) : y0, z); scene.add(o);
    fall.push({ o, gy: terrain(x, z) + .28, vy: burst ? rand(2, 4) : 0, life: petal ? 7 : burst ? 9 : 26, burst: !!burst, petal: !!petal, landed: false, sz, sway: rand(0, 6) });
  }
  function tickFall(dt, t) {
    let stars = 0;
    for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i], o = f.o;
      if (!f.landed) { if (f.petal) { o.position.y -= dt * 1.5; o.position.x += Math.sin(t * 2 + f.sway) * dt * .7; o.rotation.z += dt * 2; } else { f.vy -= 14 * dt; o.position.y += f.vy * dt; } if (o.position.y <= f.gy) { o.position.y = f.gy; f.landed = true; } }
      else { f.life -= dt; if (!f.petal) { o.position.y = f.gy + Math.sin(t * 3 + i) * .06; const k = f.sz * (1 + Math.sin(t * 5 + i) * .12) * Math.min(1, f.life / 2); o.scale.setScalar(Math.max(.001, k)); } }
      const reachY = f.petal ? 2.2 : .8;
      if ((f.landed || f.petal) && o.position.y - player.pos.y < reachY && near(o.position.x, o.position.z, f.petal ? 1.0 : 1.05)) { if (f.petal) { if (act && act.kind === 'petals') act.n++; } else stars++; f.life = 0; }
      if (f.life <= 0) { scene.remove(o); fall.splice(i, 1); } }
    if (stars) api.starEarn(stars, '별똥별을 주웠습니다');
  }
  function startStars() { for (let i = 0; i < 6; i++) { const p = spot(4, 11); dropStar(p[0], p[1]); } api.toast('별똥별이 떨어졌습니다. 사라지기 전에 걸어가서 주워 보시길 바랍니다.', 4200); plan(); }

  /* ── 시간이 정해진 깜짝 일: 꽃잎 · 시합 · 뼈다귀 · 나비 ── */
  function prop(parts) { const g = new THREE.Group(); parts.forEach(([geo, mat, p, s, r]) => { const o = new THREE.Mesh(geo, mat); o.position.set(p[0], p[1], p[2]); o.scale.set(s[0], s[1], s[2]); if (r) o.rotation.set(r[0], r[1], r[2]); g.add(o); }); scene.add(g); return g; }
  function petMode(x, z, s) { const d = api.pet(); if (!d) return; d.mode = 'ev'; d.evx = x; d.evz = z; d.evs = s; d.sitting = false; }
  function petFree() { const d = api.pet(); if (d && d.mode === 'ev') d.mode = 'follow'; }
  function finish(msg, stars, why) { if (!act) return; if (act.g) scene.remove(act.g); petFree(); topOff(); act = null; if (stars > 0) api.starEarn(stars, why); else if (msg) api.toast(msg, 3600); plan(); }
  function startPetals() { act = { kind: 'petals', t: 0, dur: 28, n: 0, drop: 0 }; topBar('꽃잎 받기', true); api.toast('꽃잎이 바람에 날립니다. 떨어지는 꽃잎을 받아 보시길 바랍니다.', 4200); }
  function startRace() {
    const p = spot(14, 18), gy = terrain(p[0], p[1]);
    const g = prop([[CYL, std('#f4efe6', .7), [0, 1.1, 0], [.05, 2.2, .05]], [BOX, std('#ff7b7b', .7), [.33, 1.9, 0], [.6, .4, .03]], [SPH, glow(0xffe08a), [0, 2.35, 0], [.12, .12, .12]]]); g.position.set(p[0], gy, p[1]); ink(g, '#ff7b7b');
    act = { kind: 'race', t: 0, dur: 45, g, x: p[0], z: p[1], go: 3 }; topBar('달리기 시합', true); api.toast('달리기 시합입니다. 깃발까지 아이와 함께 달려 보시길 바랍니다.', 4200);
  }
  function startBone() {
    const p = spot(13, 18), gy = terrain(p[0], p[1]);
    const g = prop([[CYL, std('#fbf3e6', .7), [0, 0, 0], [.07, .5, .07], [0, 0, Math.PI / 2]], [SPH, std('#fbf3e6', .7), [-.27, .06, 0], [.11, .11, .11]], [SPH, std('#fbf3e6', .7), [-.27, -.06, 0], [.11, .11, .11]], [SPH, std('#fbf3e6', .7), [.27, .06, 0], [.11, .11, .11]], [SPH, std('#fbf3e6', .7), [.27, -.06, 0], [.11, .11, .11]]]);
    g.position.set(p[0], gy - .4, p[1]); g.visible = false; ink(g, '#d9c7a8');
    act = { kind: 'bone', t: 0, dur: 60, g, x: p[0], z: p[1], gy, sniff: 0, found: 0 }; topBar('뼈다귀 찾기', true); api.petSay('킁킁. 이쪽에서 좋은 냄새가 나.', 5000); api.toast('아이가 무언가 냄새를 맡았습니다. 아이를 따라가 보시길 바랍니다.', 4200);
  }
  function startFly() {
    const g = prop([[SPH, glow(0xbfe3ff), [-.12, 0, 0], [.14, .02, .1]], [SPH, glow(0xbfe3ff), [.12, 0, 0], [.14, .02, .1]], [SPH, glow(0xffffff), [0, 0, 0], [.03, .03, .09]]]);
    g.position.set(player.pos.x + 2, player.pos.y + 1.4, player.pos.z + 2);
    act = { kind: 'fly', t: 0, dur: 32, g, a: rand(0, 6), cx: player.pos.x, cz: player.pos.z, stay: 0, need: 10 }; topBar('나비 따라가기', true); api.toast('빛나는 나비가 날아왔습니다. 나비 곁을 따라 걸어 보시길 바랍니다.', 4200);
  }
  function tickAct(dt, t) {
    const a = act; a.t += dt; const left = Math.max(0, a.dur - a.t);
    if (a.kind === 'petals') {
      a.drop -= dt; if (a.drop <= 0 && left > 3) { a.drop = .28; const p = spot(0, 6); dropStar(p[0], p[1], player.pos.y + rand(4, 6), false, true); }
      topSet(left / a.dur, a.n + ''); if (left <= 0) { const n = Math.min(10, Math.round(a.n / 2)); finish('꽃잎 바람이 지나갔습니다.', n, '꽃잎을 ' + a.n + '장 받았습니다'); }
    } else if (a.kind === 'race') {
      if (a.go > 0) { a.go -= dt; petMode(player.pos.x, player.pos.z, 0); topSet(1, Math.ceil(a.go) + ''); if (a.go <= 0) petMode(a.x, a.z, 3.25); return; }
      a.g.children[1].rotation.y = Math.sin(t * 4) * .3; topSet(left / a.dur, '');
      const d = api.pet(), petIn = d && Math.hypot(d.pos.x - a.x, d.pos.z - a.z) < 1.4, meIn = near(a.x, a.z, 1.6);
      if (meIn) finish('', petIn ? 6 : 8, petIn ? '아이와 나란히 도착했습니다' : '깃발에 먼저 도착했습니다'); else if (petIn && !a.petT) { a.petT = a.t; api.petSay('내가 먼저야. 얼른 와.', 4000); } else if (a.petT && a.t - a.petT > 12 || left <= 0) finish('시합이 끝났습니다.', 4, '아이가 먼저 도착했습니다');
    } else if (a.kind === 'bone') {
      a.sniff -= dt; if (a.sniff <= 0) { a.sniff = rand(2.2, 3.6); a.walk = !a.walk; } petMode(a.x, a.z, a.walk ? 1.9 : 0); topSet(left / a.dur, '');
      if (a.found) { a.found += dt; a.g.position.y = a.gy + .3 + Math.min(.5, a.found) * 1.2; a.g.rotation.y += dt * 4; if (a.found > 1.6) finish('', a.mine ? 6 : 2, a.mine ? '숨은 뼈다귀를 찾았습니다' : '아이가 뼈다귀를 찾아냈습니다'); }
      else if (near(a.x, a.z, 1.6)) { a.found = .01; a.mine = true; a.g.visible = true; api.petSay('찾았다. 같이 찾아서 더 좋아.', 4500); } else if (left <= 0) { a.found = .01; a.mine = false; a.g.visible = true; a.dur += 3; }
    } else if (a.kind === 'fly') {
      a.a += dt * .55; const r = 5 + Math.sin(a.a * 1.7) * 2.5; let x = a.cx + Math.cos(a.a) * r, z = a.cz + Math.sin(a.a * 1.3) * r; const rr = Math.hypot(x, z), lim = api.R - 2; if (rr > lim) { x *= lim / rr; z *= lim / rr; }
      a.g.position.set(x, terrain(x, z) + 1.3 + Math.sin(t * 3) * .25, z); a.g.rotation.y = a.a; const fl = Math.sin(t * 16) * .9; a.g.children[0].rotation.z = fl; a.g.children[1].rotation.z = -fl;
      a.cx += (player.pos.x - a.cx) * dt * .12; a.cz += (player.pos.z - a.cz) * dt * .12;
      if (near(x, z, 2.6)) a.stay += dt; topSet(a.stay / a.need, Math.floor(a.stay) + ' / ' + a.need);
      if (a.stay >= a.need) finish('', 6, '나비와 함께 걸었습니다'); else if (left <= 0) finish('나비가 멀리 날아갔습니다.', a.stay >= 4 ? 2 : 0, '나비와 잠시 걸었습니다');
    }
  }

  /* ── 아무 때나 하나씩 ── */
  const KINDS = ['ghost', 'stars', 'race', 'bone', 'petals', 'fly'];
  function plan() { nextAt = walkT + rand(110, 240); }
  function fire(kind) { lastKind = kind; ({ ghost: () => startGhost(), stars: startStars, race: startRace, bone: startBone, petals: startPetals, fly: startFly })[kind](); }
  function busy() { return !!ghost || !!act; }
  window.addEventListener('keydown', e => { if (ghost && !ghost.out && (e.key === ' ' || e.key === 'f' || e.key === 'F') && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); attack(); } });

  return {
    tick(dt, t) {
      walkT += dt;
      if (ghost) tickGhost(dt, t); if (shots.length) tickShots(dt); if (act) tickAct(dt, t); if (fall.length) tickFall(dt, t);
      if (!busy() && walkT > nextAt && api.calm()) { let k; do { k = KINDS[Math.floor(Math.random() * KINDS.length)]; } while (k === lastKind); fire(k); if (busy()) nextAt = Infinity; }
    },
    /* 다른 보호자가 알린 큰 악몽 귀신 */
    net(ev, p) { if (!p) return; if (ev === 'boss') { if (!busy() && api.calm()) { startGhost(p); nextAt = Infinity; } } else if (ev === 'bosshit' && ghost && ghost.big && !ghost.out && String(p.id) === ghost.id) landHit(true); },
    /* 화면 확인·녹화용: 바로 일으키기 */
    now(kind) { if (kind === 'hit') attack(); else if (!busy() || kind === 'stars') fire(kind); },
    busy
  };
}
