/* Everwalk 들판의 「깜짝 일」 (2026-11-17 대표 지시: 가끔 몸을 움직여 함께 하는 콘텐츠)
   - 악몽 귀신: 걷다 보면 아무 때나 나타납니다. 들판이 어두워지고, 화면 아래에 「쫓아내기」 단추가 생기며, 누를 때마다 위쪽 막대(악몽의 힘)가 줄어듭니다.
     다 줄면 들판이 다시 밝아지고 별조각을 모읍니다. 그냥 두어도 잠시 뒤 스스로 물러납니다(지는 일은 없음 — 잔잔한 들판이라 겁주지 않게).
   - 별똥별: 별이 들판에 떨어집니다. 사라지기 전에 걸어가서 줍습니다.
   - 내 화면에서만 일어납니다(다른 보호자에게 보이지 않음). 별조각은 하루 모을 수 있는 양(starEarn) 안에서만 늘어납니다. */
import * as THREE from 'three';
import { std, ink } from './pets.js';

const SPH = new THREE.SphereGeometry(1, 20, 14);
const rand = (a, b) => a + Math.random() * (b - a);
const CSS = `#evTop{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top));transform:translateX(-50%);width:min(320px,78vw);z-index:30;background:rgba(28,24,56,.82);color:#fff;border-radius:16px;padding:9px 14px 11px;box-shadow:0 8px 24px rgba(10,8,30,.35);font-size:13px;pointer-events:none}
#evTop b{display:flex;justify-content:space-between;font-weight:700;margin-bottom:6px}
#evTop .bar{height:9px;border-radius:999px;background:rgba(255,255,255,.2);overflow:hidden}
#evTop .bar i{display:block;height:100%;width:100%;border-radius:999px;background:#c9a0ff;transition:width .18s}
#evBtn{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:31;border:0;border-radius:999px;padding:16px 30px;font:inherit;font-size:17px;font-weight:800;color:#2a2350;background:#ffe9a6;box-shadow:0 10px 26px rgba(10,8,30,.4);cursor:pointer;touch-action:manipulation}
#evBtn:active{transform:translateX(-50%) scale(.95)}
#evBtn small{display:block;font-size:11px;font-weight:600;opacity:.75;margin-top:2px}`;

export function makeEvents(api) {
  const { scene, hemi, sun, renderer, sky, player, terrain } = api;   /* api.camera: 귀신을 화면 안에 두는 데 씀 */
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  let walkT = 0, nextGhost = rand(80, 150), nextStars = rand(45, 90);
  let ghost = null, dark = 0, base = null, fall = [], shots = [];
  const DARK = { top: new THREE.Color('#12122e'), mid: new THREE.Color('#2a2350'), bot: new THREE.Color('#4a3a6a') };

  /* ── 어둡게·밝게 ── */
  function grab() { const u = sky.material.uniforms; base = { h: hemi.intensity, s: sun.intensity, e: renderer.toneMappingExposure, top: u.top.value.clone(), mid: u.mid.value.clone(), bot: u.bot.value.clone(), fog: scene.fog.color.clone() }; }
  function shade(k) {
    if (!base) return; const u = sky.material.uniforms;
    hemi.intensity = base.h * (1 - .58 * k); sun.intensity = base.s * (1 - .72 * k); renderer.toneMappingExposure = base.e * (1 - .22 * k);
    u.top.value.copy(base.top).lerp(DARK.top, k); u.mid.value.copy(base.mid).lerp(DARK.mid, k); u.bot.value.copy(base.bot).lerp(DARK.bot, k);
    scene.fog.color.copy(base.fog).lerp(DARK.mid, k); api.furEnv();
  }

  /* ── 악몽 귀신 ── */
  function ghostModel() {
    const g = new THREE.Group(), m = std('#4a3a78', .8), md = std('#33285a', .8), eye = new THREE.MeshBasicMaterial({ color: 0xffe9a6, toneMapped: false });
    const add = (mat, p, s) => { const o = new THREE.Mesh(SPH, mat); o.position.set(p[0], p[1], p[2]); o.scale.set(s[0], s[1], s[2]); g.add(o); return o; };
    add(m, [0, .1, 0], [.62, .7, .56]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(md, [Math.cos(a) * .36, -.45, Math.sin(a) * .32], [.24, .3, .24]); }
    add(md, [-.52, .15, 0], [.2, .13, .13]); add(md, [.52, .15, 0], [.2, .13, .13]);
    const e1 = add(eye, [-.2, .22, .5], [.1, .13, .05]), e2 = add(eye, [.2, .22, .5], [.1, .13, .05]);
    add(md, [0, -.02, .52], [.12, .07, .05]);
    ink(g, '#33285a'); g.userData.eyes = [e1, e2];
    return g;
  }
  function startGhost() {
    const pet = api.pet(); if (!pet) return;
    grab();
    const a = rand(0, Math.PI * 2), hp = Math.round(rand(10, 15));
    ghost = { g: ghostModel(), a, r: 4.2, hp, max: hp, t: 0, hit: 0, cd: 0, out: 0 };
    ghost.g.position.set(pet.pos.x + Math.cos(a) * 9, 6, pet.pos.z + Math.sin(a) * 9); scene.add(ghost.g);
    const top = document.createElement('div'); top.id = 'evTop'; top.innerHTML = '<b><span>악몽 귀신</span><span id="evHp"></span></b><div class="bar"><i id="evBar"></i></div>'; document.body.appendChild(top);
    const btn = document.createElement('button'); btn.id = 'evBtn'; btn.type = 'button'; btn.innerHTML = '쫓아내기<small>여러 번 누르시길 바랍니다</small>'; btn.addEventListener('click', e => { e.stopPropagation(); attack(); }); document.body.appendChild(btn);
    hpUI(); api.toast('악몽 귀신이 나타났습니다. 아이 곁에서 쫓아내 주시길 바랍니다.', 4200);
  }
  function hpUI() { const b = document.getElementById('evBar'), n = document.getElementById('evHp'); if (b) b.style.width = Math.max(0, ghost.hp / ghost.max * 100) + '%'; if (n) n.textContent = Math.max(0, ghost.hp) + ' / ' + ghost.max; }
  function attack() {
    if (!ghost || ghost.out || ghost.cd > 0) return; const pet = api.pet(); if (!pet) return;
    ghost.cd = .28;
    const s = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffe9a6, toneMapped: false })); s.scale.setScalar(.14);
    s.position.set(pet.pos.x, pet.pos.y + .5, pet.pos.z); scene.add(s); shots.push({ o: s, t: 0, from: s.position.clone() });
  }
  function landHit() {
    if (!ghost || ghost.out) return;
    ghost.hp--; ghost.hit = .25; ghost.r = Math.min(6.5, ghost.r + .25); hpUI();
    if (ghost.hp <= 0) endGhost(true);
  }
  function endGhost(won) {
    if (!ghost || ghost.out) return; ghost.out = won ? 1 : 2;
    const top = document.getElementById('evTop'), btn = document.getElementById('evBtn'); if (top) top.remove(); if (btn) btn.remove();
    if (won) { api.starEarn(12, '악몽 귀신을 쫓아냈습니다'); api.petSay('이제 안 무서워. 고마워.', 6000); for (let i = 0; i < 10; i++) dropStar(ghost.g.position.x + rand(-1.5, 1.5), ghost.g.position.z + rand(-1.5, 1.5), ghost.g.position.y, true); }
    else api.toast('악몽 귀신이 스스로 물러났습니다.', 3600);
    nextGhost = walkT + rand(240, 520);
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
    const sway = Math.sin(ghost.a) * 2.2, tx = player.pos.x + dx * ghost.r - dz * sway, tz = player.pos.z + dz * ghost.r + dx * sway, ty = terrain(tx, tz) + 1.5 + Math.sin(t * 2.2) * .22;
    g.position.x += (tx - g.position.x) * Math.min(1, dt * 2.2); g.position.z += (tz - g.position.z) * Math.min(1, dt * 2.2); g.position.y += (ty - g.position.y) * Math.min(1, dt * 2.5);
    g.rotation.y = Math.atan2(pet.pos.x - g.position.x, pet.pos.z - g.position.z);
    const k = .85 * (1 + ghost.hit * 1.4); g.scale.set(k, .85 * .85 / k + Math.sin(t * 3) * .04, k); g.rotation.z = Math.sin(ghost.hit * 40) * .25 * (ghost.hit > 0 ? 1 : 0);
    g.userData.eyes.forEach(e => { e.scale.y = ghost.hit > 0 ? .04 : .13; });
    if (ghost.t > 75) endGhost(false);
  }
  function tickShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.t += dt * 4.5;
      if (!ghost || ghost.out) { scene.remove(s.o); shots.splice(i, 1); continue; }
      s.o.position.lerpVectors(s.from, ghost.g.position, Math.min(1, s.t)); s.o.position.y += Math.sin(Math.min(1, s.t) * Math.PI) * .6;
      if (s.t >= 1) { scene.remove(s.o); shots.splice(i, 1); landHit(); } }
  }

  /* ── 별똥별 ── */
  function dropStar(x, z, y0, burst) {
    const o = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false })); o.scale.setScalar(burst ? .12 : .2);
    o.position.set(x, y0 === undefined ? 22 + rand(0, 8) : y0, z); scene.add(o);
    fall.push({ o, gy: terrain(x, z) + .28, vy: burst ? rand(2, 4) : 0, life: burst ? 9 : 26, burst: !!burst, landed: false });
  }
  function startStars() {
    const n = 6; for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), r = rand(4, 11); let x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r; const rr = Math.hypot(x, z); if (rr > api.R - 2) { x *= (api.R - 2) / rr; z *= (api.R - 2) / rr; } dropStar(x, z); }
    api.toast('별똥별이 떨어졌습니다. 사라지기 전에 걸어가서 주워 보시길 바랍니다.', 4200);
    nextStars = walkT + rand(150, 330);
  }
  function tickStars(dt, t) {
    let got = 0;
    for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i], o = f.o;
      if (!f.landed) { f.vy -= 14 * dt; o.position.y += f.vy * dt; if (o.position.y <= f.gy) { o.position.y = f.gy; f.landed = true; } }
      else { f.life -= dt; o.position.y = f.gy + Math.sin(t * 3 + i) * .06; const k = (f.burst ? .12 : .2) * (1 + Math.sin(t * 5 + i) * .12) * Math.min(1, f.life / 2); o.scale.setScalar(Math.max(.001, k));
        const dx = o.position.x - player.pos.x, dz = o.position.z - player.pos.z;
        if (dx * dx + dz * dz < 1.1) { got++; f.life = 0; } }
      if (f.life <= 0) { scene.remove(o); fall.splice(i, 1); } }
    if (got) api.starEarn(got, '별똥별을 주웠습니다');
  }

  window.addEventListener('keydown', e => { if (ghost && !ghost.out && (e.key === ' ' || e.key === 'f' || e.key === 'F') && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); attack(); } });

  return {
    tick(dt, t) {
      walkT += dt;
      if (ghost) tickGhost(dt, t); else if (walkT > nextGhost && api.calm()) startGhost();
      if (shots.length) tickShots(dt);
      if (fall.length) tickStars(dt, t);
      if (!ghost && walkT > nextStars && api.calm()) startStars();
    },
    /* 화면 확인·녹화용: 바로 일으키기 */
    now(kind) { if (kind === 'ghost' && !ghost) startGhost(); if (kind === 'stars') startStars(); if (kind === 'hit') attack(); },
    busy: () => !!ghost
  };
}
