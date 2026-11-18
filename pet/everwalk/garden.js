/* Rainbow Meadow 「추억 꽃밭」 묶음 (2026-11-18 대표 지시: 자주 들어올 이유 · 스스로 키우는 재미 — 추천 다섯 가지 모두)
   1) 추억 꽃밭: 씨앗을 심고, 서로 다른 날 세 번 물을 주면 꽃이 핍니다. 핀 꽃을 따면 꽃과 씨앗이 다시 생깁니다(자급자족). 안 와도 시들지 않습니다.
   2) 함께 걸은 날: 연속이 아니라 쌓인 날 수. 7 · 30 · 100 · 365일에 꽃밭 자리와 등불이 늘어납니다. 하루 빠져도 끊기지 않습니다.
   3) 아이가 남긴 쪽지: 하루 한 장, 들판 어딘가에 놓입니다. 찾아 읽으면 쪽지함에 모입니다.
   4) 기념일: 보호자가 직접 넣은 아이 생일 · 별이 된 날에 꽃밭 둘레에 등불이 켜집니다.
   5) 하늘: 실제 시각(새벽 · 낮 · 노을 · 밤)과 계절(봄 꽃잎 · 가을 낙엽 · 겨울 눈)에 맞춰 달라집니다. 끌 수 있습니다.
   지는 일 · 벌칙 · 순위는 없습니다. 기록은 이 기기에만 저장합니다(서버로 보내지 않음). 별조각은 하루 모을 수 있는 양(starEarn) 안에서만 늘어납니다. */
import * as THREE from 'three';
import { std } from './pets.js';

const KEY = 'everwalk-garden-v1';
const SPH = new THREE.SphereGeometry(1, 14, 10), CYL = new THREE.CylinderGeometry(1, 1, 1, 8), BOX = new THREE.BoxGeometry(1, 1, 1);
const glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null });
const FL = [['daisy', '데이지', '#ffffff', '#ffd95a'], ['tulip', '튤립', '#ff9db5', '#ffe1ea'], ['sun', '해바라기', '#ffc93a', '#8a5a2a'], ['hyd', '수국', '#8fb8ff', '#eaf1ff'], ['lav', '라벤더', '#b79cf0', '#efe8ff']];
const flOf = k => FL.find(f => f[0] === k) || FL[0];
const STAGE = ['씨앗', '새싹', '꽃봉오리', '활짝 핀 꽃'];
const MS = [7, 30, 100, 365];
const NOTES = [
  '오늘도 와 줬네. 발소리만 들어도 알아.',
  '여기는 다리가 하나도 안 아파. 그러니까 걱정은 조금만 해.',
  '내 밥그릇 치울 때 울었지. 나 다 봤어. 괜찮아.',
  '같이 걷던 그 길, 나는 지금도 매일 걸어.',
  '이름 불러 줄 때가 제일 좋았어. 지금도 그래.',
  '현관 앞에서 기다리던 거, 하나도 지루하지 않았어.',
  '미안해하지 마. 나는 받은 것만 기억해.',
  '네 무릎이 세상에서 제일 따뜻한 자리였어.',
  '비 오는 날 산책 못 가서 삐졌던 거, 사실 금방 풀렸어.',
  '잘 자고, 잘 먹어. 그게 내 부탁이야.',
  '내가 좋아하던 간식, 가끔 생각나면 웃어 줘.',
  '여기 꽃 냄새가 참 좋아. 다음에 같이 맡자.',
  '네가 웃으면 여기까지 환해져.',
  '나를 고른 날, 나도 너를 골랐어.',
  '사진 보면서 울어도 돼. 그래도 끝에는 웃어 줘.',
  '천천히 와. 나는 여기서 잘 놀고 있을게.',
  '오늘 하루도 수고했어. 나는 다 알아.',
  '네 냄새가 나는 담요, 아직도 내 보물이야.',
  '마지막 날에도 곁에 있어 줘서 고마웠어.',
  '새 친구가 생겨도 괜찮아. 나는 서운하지 않아.',
  '창밖을 같이 보던 오후가 가끔 그리워.',
  '내가 짖어서 놀랐던 날들, 미안하고 고마워.',
  '우리 집이 내 세상의 전부였어. 참 좋은 세상이었어.',
  '오늘은 바람이 좋아. 네 쪽으로 불어 가면 좋겠다.',
  '아프지 마. 내가 대신 아플 수는 없으니까.',
  '손 내밀어 주던 거, 그게 내 하루의 시작이었어.',
  '네가 지어 준 이름, 여기서도 그대로 써.',
  '문 여는 소리에 꼬리가 먼저 나갔었지.',
  '같이 늙어 줘서 고마웠어.',
  '내일도 올 거지. 안 와도 괜찮아. 그래도 기다릴게.',
  '울다가 잠든 밤에, 나 옆에 있었어.',
  '다시 만나는 날, 제일 먼저 달려갈게.'
];
const CSS = `#gdPill{position:fixed;left:12px;top:calc(164px + env(safe-area-inset-top));z-index:20;border:0;border-radius:999px;padding:8px 13px;font:inherit;font-size:12.5px;font-weight:700;color:#26303a;background:rgba(255,255,255,.9);box-shadow:0 4px 14px rgba(38,48,58,.16);cursor:pointer}
#gdPill.on{background:#ffe9a6}
#gdBtn{position:fixed;left:50%;bottom:calc(176px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:29;border:0;border-radius:999px;padding:13px 24px;font:inherit;font-size:15.5px;font-weight:800;color:#2a2350;background:#fff;box-shadow:0 10px 26px rgba(10,8,30,.3);cursor:pointer;touch-action:manipulation;animation:gdIn .3s cubic-bezier(.2,1.4,.4,1)}
#gdBtn:active{transform:translateX(-50%) scale(.95)}
@keyframes gdIn{0%{transform:translateX(-50%) scale(.6);opacity:0}100%{transform:translateX(-50%);opacity:1}}
#dialog .gdDots{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0 2px}#dialog .gdDots i{width:14px;height:14px;border-radius:50%;background:rgba(38,48,58,.12)}#dialog .gdDots i.on{background:#f2b632}
#dialog .gdBig{font-size:26px;font-weight:800;margin:2px 0}#dialog .gdBig small{font-size:13px;font-weight:600;opacity:.7;margin-left:4px}
#dialog .gdNote{padding:9px 12px;border-radius:14px;background:rgba(255,233,166,.45);font-size:13.5px;line-height:1.55;margin:6px 0 0}
#dialog .gdSel{display:flex;gap:6px;align-items:center}#dialog .gdSel select{font:inherit;font-size:14px;padding:6px 8px;border-radius:10px;border:1px solid rgba(38,48,58,.2);background:#fff}
#dialog .gdSeed{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}
@media (prefers-reduced-motion:reduce){#gdBtn{animation:none}}`;

export function makeGarden(api) {
  const { scene, player, terrain } = api;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ewEvt = n => { try { window.dispatchEvent(new CustomEvent('ew:evt', { detail: { name: n } })); } catch (e) { } };   /* 횟수만 세는 신호(sql/1195) */
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const md = () => { const d = new Date(); return (d.getMonth() + 1) + '-' + d.getDate(); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const jong = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const nm = () => api.petName() || '아이';

  let G = { plots: [], seeds: { daisy: 3 }, fl: {}, bed: [], days: [], notes: [], noteDay: '', ann: { b: '', p: '' }, annSeen: '', sky: 1, ms: 0 };
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') G = Object.assign(G, o); } catch (e) { }
  ['plots', 'bed', 'days', 'notes'].forEach(k => { if (!Array.isArray(G[k])) G[k] = []; }); ['seeds', 'fl', 'ann'].forEach(k => { if (!G[k] || typeof G[k] !== 'object') G[k] = {}; });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { } };
  const nPlots = () => 3 + MS.slice(0, 3).filter(m => G.days.length >= m).length;
  const stage = p => Math.min(3, (p.w || []).length);
  const sum = o => Object.keys(o).reduce((a, k) => a + (o[k] || 0), 0);

  /* ── 꽃밭(3D) ── */
  const C = { x: 9, z: 40 };   /* 무지개 다리에서 들어와 오른쪽 앞 — 나무가 서지 않는 자리 */
  const root = new THREE.Group(); scene.add(root);
  const soilM = std('#8a6248', .95), stemM = std('#5fa04e', .8), leafM = std('#7cc163', .8), woodM = std('#9a7658', .9);
  const spotOf = i => { const x = C.x + (i - 2.5) * 1.25, z = C.z + (i % 2 ? .9 : -.3); return [x, z, terrain(x, z)]; };
  function flower(k, s, sc) {
    const f = flOf(k), g = new THREE.Group(), add = (geo, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); g.add(o); return o; };
    if (s === 0) { add(SPH, leafM, 0, .08, 0, .05); }
    else {
      const h = [0, .28, .5, .72][s]; add(CYL, stemM, 0, h / 2, 0, .028, h, .028);
      add(SPH, leafM, .1, h * .45, 0, .11, .03, .06); add(SPH, leafM, -.1, h * .6, 0, .11, .03, .06);
      if (s === 2) add(SPH, std(f[2], .7), 0, h + .05, 0, .075, .1, .075);
      if (s === 3) { const pm = std(f[2], .6), cm = std(f[3], .7); add(SPH, cm, 0, h + .04, 0, .075, .05, .075); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(SPH, pm, Math.cos(a) * .12, h + .03, Math.sin(a) * .12, .085, .03, .06).rotation.y = -a; } }
    }
    g.scale.setScalar(sc || 1); g.userData.sway = Math.random() * 6; return g;
  }
  let plotG = [], bedG = null, lampG = null, annG = null, sign = null, pillar = null;
  function build() {
    plotG.forEach(g => root.remove(g)); plotG = [];
    for (let i = 0; i < nPlots(); i++) {
      const [x, z, y] = spotOf(i), g = new THREE.Group(); g.position.set(x, y, z);
      const s = new THREE.Mesh(SPH, soilM); s.scale.set(.56, .12, .56); s.position.y = .02; g.add(s);
      const p = G.plots[i]; if (p) { const f = flower(p.k, stage(p), 1.9); f.position.y = .08; g.add(f); g.userData.f = f; }
      root.add(g); plotG.push(g);
    }
    if (bedG) root.remove(bedG); bedG = new THREE.Group(); root.add(bedG);
    G.bed.slice(0, 60).forEach((k, i) => { let sd = (i + 1) * 9301 + 49297; const r1 = (sd % 233280) / 233280; sd = sd * 9301 + 49297; const r2 = (sd % 233280) / 233280; const a = r1 * Math.PI * 2, r = 2.6 + r2 * 3.2, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r * .8; const f = flower(k, 3, 1.25 + r2 * .4); f.position.set(x, terrain(x, z), z); bedG.add(f); });
    if (lampG) root.remove(lampG); lampG = new THREE.Group(); root.add(lampG);
    const lamps = MS.filter(m => G.days.length >= m).length;
    for (let i = 0; i < lamps; i++) { const x = C.x + (i % 2 ? 4.4 : -4.4), z = C.z + (i < 2 ? -1.6 : 2.2); lampG.add(lamp(x, z, 1.5, '#ffe9a6')); }
    if (!sign) {
      sign = new THREE.Group(); const [sx, sz] = [C.x - 4.2, C.z + .6]; sign.position.set(sx, terrain(sx, sz), sz);
      const post = new THREE.Mesh(CYL, woodM); post.scale.set(.05, 1, .05); post.position.y = .5; sign.add(post);
      const bd = new THREE.Mesh(BOX, woodM); bd.scale.set(.7, .36, .05); bd.position.y = 1.05; sign.add(bd);
      const fl = flower('tulip', 3, 1.6); fl.position.set(0, .86, .05); fl.rotation.x = Math.PI / 2; sign.add(fl); root.add(sign);
      pillar = new THREE.Mesh(CYL, glow('#fff3c4', .2)); pillar.scale.set(.5, 14, .5); pillar.position.set(C.x, terrain(C.x, C.z) + 7, C.z); root.add(pillar);
    }
  }
  function lamp(x, z, h, col) { const g = new THREE.Group(); g.position.set(x, terrain(x, z), z); const p = new THREE.Mesh(CYL, woodM); p.scale.set(.04, h, .04); p.position.y = h / 2; g.add(p); const b = new THREE.Mesh(SPH, glow(col)); b.scale.setScalar(.17); b.position.y = h + .12; g.add(b); const ha = new THREE.Mesh(SPH, glow(col, .22)); ha.scale.setScalar(.42); ha.position.y = h + .12; g.add(ha); g.userData.b = ha; return g; }
  function annOn(col) { if (annG) root.remove(annG); annG = new THREE.Group(); root.add(annG); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = C.x + Math.cos(a) * 6.2, z = C.z + Math.sin(a) * 5; annG.add(lamp(x, z, .9, col)); } }

  /* ── 꽃밭에서 하는 일(가까이 가면 단추) ── */
  const need = () => { const t = today(); for (let i = 0; i < nPlots(); i++) { const p = G.plots[i]; if (p && stage(p) >= 3) return ['pick', '꽃 따기']; } for (let i = 0; i < nPlots(); i++) { const p = G.plots[i]; if (p && (p.w || []).indexOf(t) < 0) return ['water', '물 주기']; } for (let i = 0; i < nPlots(); i++) if (!G.plots[i] && sum(G.seeds) > 0) return ['plant', '씨앗 심기']; return null; };
  function doAct(k) {
    const t = today();
    if (k === 'pick') {
      let n = 0; const got = [];
      for (let i = 0; i < nPlots(); i++) { const p = G.plots[i]; if (!p || stage(p) < 3) continue; G.fl[p.k] = (G.fl[p.k] || 0) + 1; G.seeds[p.k] = (G.seeds[p.k] || 0) + 1; got.push(flOf(p.k)[1]); if (Math.random() < .5) { const o = FL[Math.floor(Math.random() * FL.length)][0]; G.seeds[o] = (G.seeds[o] || 0) + 1; } G.plots[i] = null; n++; }
      if (n) { ewEvt('gd_bloom'); api.fx('place'); api.starEarn(5 * n, '꽃을 땄습니다 · ' + got.join(' · ')); api.petSay('예쁘다. 우리가 같이 키운 거야.', 4200); }
    } else if (k === 'water') {
      let n = 0, bloom = 0; for (let i = 0; i < nPlots(); i++) { const p = G.plots[i]; if (!p) continue; p.w = p.w || []; if (p.w.indexOf(t) < 0 && p.w.length < 3) { p.w.push(t); n++; if (p.w.length >= 3) bloom++; } }
      if (n) { ewEvt('gd_water'); api.fx('water'); api.toast(bloom ? '꽃이 활짝 피었습니다. 꽃을 따 보시길 바랍니다.' : '물을 주었습니다. 다른 날 다시 오면 더 자랍니다.', 3600); api.warmAdd(1); }
    } else if (k === 'plant') { seedPick(); return; }
    save(); build(); pill();
  }
  function seedPick() {
    const ks = FL.filter(f => (G.seeds[f[0]] || 0) > 0);
    api.dialog('어떤 씨앗을 심을까요', '<p class="gnote" style="margin:0 0 6px">심은 뒤 서로 다른 날 세 번 물을 주면 꽃이 핍니다. 오지 못한 날이 있어도 시들지 않습니다.</p><div class="gdSeed">' + ks.map(f => '<button class="btn mini primary" type="button" data-seed="' + f[0] + '">' + f[1] + ' · ' + G.seeds[f[0]] + '개</button>').join('') + '</div>', [['닫기', null]]);
    document.querySelectorAll('#dlgB [data-seed]').forEach(b => b.onclick = () => { const k = b.dataset.seed; for (let i = 0; i < nPlots(); i++) if (!G.plots[i]) { G.plots[i] = { k, w: [] }; G.seeds[k]--; break; } ewEvt('gd_plant'); api.fx('place'); api.closeDlg(); save(); build(); pill(); api.toast(flOf(k)[1] + ' 씨앗을 심었습니다. 물을 주시길 바랍니다.', 3400); });
  }
  function btn() {
    let el = document.getElementById('gdBtn'); const nearG = Math.hypot(player.pos.x - C.x, player.pos.z - C.z) < 5.2, nd = nearG && api.calm() && !document.getElementById('evBtn') ? need() : null;
    if (!nd) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('button'); el.id = 'gdBtn'; el.type = 'button'; el.addEventListener('click', e => { e.stopPropagation(); doAct(el.dataset.k); }); document.body.appendChild(el); }
    if (el.dataset.k !== nd[0]) { el.dataset.k = nd[0]; el.textContent = nd[1]; }
  }

  /* ── 쪽지 ── */
  let note = null, noteT = 6;
  function noteSpawn() {
    const a = Math.random() * Math.PI * 2, r = 14 + Math.random() * 10; let x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r; const rr = Math.hypot(x, z), lim = api.R - 4; if (rr > lim) { x *= lim / rr; z *= lim / rr; }
    const g = new THREE.Group(); g.position.set(x, terrain(x, z), z);
    const env = new THREE.Mesh(BOX, glow('#fffdf4')); env.scale.set(.8, .54, .06); env.position.y = 1.15; env.rotation.z = .12; g.add(env);
    const h = new THREE.Mesh(SPH, glow('#ff8fa8')); h.scale.setScalar(.12); h.position.set(0, 1.15, .06); g.add(h);
    const pl = new THREE.Mesh(CYL, glow('#ffb8cc', .34)); pl.scale.set(.45, 13, .45); pl.position.y = 6.5; g.add(pl);
    scene.add(g); note = { g, env, h, x, z }; api.toast('들판 어딘가에 ' + nm() + (jong(nm()) ? '이' : '가') + ' 남긴 쪽지가 있습니다. 분홍빛 기둥을 찾아가 보시길 바랍니다.', 5200);
  }
  function noteRead() {
    scene.remove(note.g); note = null; const used = G.notes; let pool = NOTES.map((_, i) => i).filter(i => used.indexOf(i) < 0); if (!pool.length) pool = NOTES.map((_, i) => i);
    const i = pool[Math.floor(Math.random() * pool.length)]; if (used.indexOf(i) < 0) used.push(i); G.noteDay = today(); save(); pill(); ewEvt('note_read'); api.fx('place');
    api.dialog(nm() + (jong(nm()) ? '이' : '가') + ' 남긴 쪽지', '<div class="gdNote">' + esc(NOTES[i]) + '</div><p class="gnote">쪽지는 하루에 한 장 놓입니다. 읽은 쪽지는 추억 꽃밭의 쪽지함에 모입니다.</p>', [['간직하기', null, true]]);
    api.starEarn(5, '쪽지를 찾았습니다');
  }

  /* ── 함께 걸은 날 · 기념일 ── */
  let inited = false;
  function init() {
    inited = true; const t = today();
    if (G.days.indexOf(t) < 0) { G.days.push(t); if (G.days.length > 800) G.days = G.days.slice(-800); ewEvt('stamp_day'); const n = G.days.length, hit = MS.indexOf(n);
      if (hit >= 0) { const o = FL[(hit + 1) % FL.length][0]; G.seeds[o] = (G.seeds[o] || 0) + 2; ewEvt('stamp_ms'); setTimeout(() => { api.starEarn(20, '함께 걸은 날이 ' + n + '일이 되었습니다 · 씨앗 2개와 꽃밭 등불이 생겼습니다'); }, 4000); }
      save(); }
    const m = md();
    if (G.ann.b === m || G.ann.p === m) {
      const b = G.ann.b === m; annOn(b ? '#ffd0dc' : '#fff3c4');
      if (G.annSeen !== t) { G.annSeen = t; save(); ewEvt('anniv'); setTimeout(() => { api.toast(b ? '오늘은 ' + nm() + '의 생일입니다. 꽃밭 둘레에 등불이 켜졌습니다.' : '오늘은 ' + nm() + (jong(nm()) ? '이' : '가') + ' 별이 된 날입니다. 꽃밭 둘레에 등불이 켜졌습니다.', 6000); api.petSay(b ? '내 생일 기억해 줬구나. 고마워.' : '오늘 와 줘서 고마워. 나 잘 지내고 있어.', 6500); }, 2500); }
    }
    build(); pill(); skyTick(true);
  }

  /* ── 하늘: 실제 시각 · 계절 ── */
  const TINT = { dawn: ['#7f9be0', '#f6c8d6', '#ffe8d2', '#f6dfe0', .4], dusk: ['#5a5fb0', '#f09a78', '#ffd2a0', '#f2c4a4', .6], night: ['#0d1433', '#27376e', '#5a6aa0', '#2a3560', .86] };
  const phase = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 17 ? 'day' : h >= 17 && h < 19.5 ? 'dusk' : 'night'; };
  const season = () => { const m = new Date().getMonth() + 1; return m >= 3 && m <= 5 ? ['#ffc2d6', .2, .5] : m >= 9 && m <= 11 ? ['#e0903a', .22, .6] : m === 12 || m <= 2 ? ['#ffffff', .22, .5] : null; };
  let lastPh = '', skyAt = 0;
  function sky() {   /* applyMap 이 기본 하늘을 칠한 바로 뒤에 덧칠합니다 */
    const m = api.map(), fx = api.mapFx, u = api.sky.material.uniforms; lastPh = phase();
    if (!G.sky) return;
    if (m.k === 'meadow' && !m.fall) { const s = season(); if (s) { fx.fall.visible = true; fx.fall.material.color.set(s[0]); fx.fall.material.size = s[1]; fx.speed = s[2]; } }
    const ph = lastPh; if (ph === 'day' || m.stars || (ph === 'dusk' && m.k === 'sunset')) return;
    const t = TINT[ph], k = t[4], c = new THREE.Color();
    u.top.value.lerp(c.set(t[0]), k); u.mid.value.lerp(c.set(t[1]), k); u.bot.value.lerp(c.set(t[2]), k); scene.fog.color.lerp(c.set(t[3]), k);
    if (ph === 'night') { api.hemi.intensity *= .38; api.sun.intensity *= .28; api.renderer.toneMappingExposure *= .68; fx.stars.visible = true; fx.moon.visible = true; fx.fire.visible = true; api.sunGlow.visible = false; }
    else if (ph === 'dusk') { api.hemi.intensity *= .86; api.sun.intensity *= .8; api.sun.color.lerp(c.set('#ffb070'), .5); fx.fire.visible = true; }
    else { api.hemi.intensity *= .9; api.sun.color.lerp(c.set('#ffd0c0'), .4); }
    api.furEnv();
  }
  function skyTick(force) { const now = Date.now(); if (!force && now - skyAt < 60000) return; skyAt = now; if (force || phase() !== lastPh) api.applyMap(); }

  /* ── 알약 단추 · 창 ── */
  function pill() { let el = document.getElementById('gdPill'); if (!el) { el = document.createElement('button'); el.id = 'gdPill'; el.type = 'button'; el.textContent = '추억 꽃밭'; el.addEventListener('click', e => { e.stopPropagation(); open(); }); document.body.appendChild(el); } el.classList.toggle('on', !!need() || G.noteDay !== today()); }
  function open() {
    const t = today(), n = G.days.length, nx = MS.find(m => m > n), bar = (v, mx) => '<div class="bbar"><i style="width:' + Math.min(100, Math.round(v / mx * 100)) + '%"></i></div>';
    let h = '<p class="gnote" style="margin:0 0 6px">꽃을 키우고, 함께 걸은 날을 쌓고, ' + esc(nm()) + (jong(nm()) ? '이' : '가') + ' 남긴 쪽지를 모으는 곳입니다. 이 기록은 이 기기에만 저장됩니다.</p>';
    h += '<div class="glab">추억 꽃밭</div><p class="gnote">무지개 다리에서 들어와 오른쪽, 빛기둥이 선 곳에 있습니다. 가까이 가면 단추가 나옵니다. 서로 다른 날 세 번 물을 주면 꽃이 피고, 오지 못해도 시들지 않습니다.</p>';
    for (let i = 0; i < nPlots(); i++) { const p = G.plots[i]; h += '<div class="bond"><div class="bh"><b>' + (i + 1) + '번 자리' + (p ? ' · ' + flOf(p.k)[1] : '') + '</b><span class="blv">' + (p ? STAGE[stage(p)] + (stage(p) < 3 ? ' · 물 준 날 ' + stage(p) + ' / 3' + ((p.w || []).indexOf(t) < 0 ? '' : ' · 오늘 줌') : '') : '비어 있음') + '</span></div>' + (p ? bar(stage(p), 3) : '') + '</div>'; }
    h += '<p class="gnote">씨앗 · ' + (FL.filter(f => G.seeds[f[0]] > 0).map(f => f[1] + ' ' + G.seeds[f[0]]).join(' · ') || '없음') + '</p><p class="gnote">모은 꽃 · ' + (FL.filter(f => G.fl[f[0]] > 0).map(f => f[1] + ' ' + G.fl[f[0]]).join(' · ') || '없음') + ' · 꽃밭에 심어 둔 꽃 ' + G.bed.length + '송이</p>';
    if (sum(G.fl) > 0 && G.bed.length < 60) h += '<div class="gdSeed"><button class="btn mini primary" type="button" id="gdBed">모은 꽃을 꽃밭에 심어 두기</button></div>';
    h += '<div class="glab" style="margin-top:14px">함께 걸은 날</div><div class="gdBig">' + n + '<small>일</small></div>' + (nx ? bar(n, nx) + '<p class="gnote">' + nx + '일이 되면 꽃밭 등불' + (nx <= 100 ? '과 꽃 심을 자리가' : '이') + ' 하나 늘어납니다. 연속이 아니어도 됩니다.</p>' : '<p class="gnote">긴 시간을 함께 걸어 주셨습니다.</p>');
    const dots = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); dots.push('<i class="' + (G.days.indexOf(k) >= 0 ? 'on' : '') + '"></i>'); }
    h += '<div class="gdDots" aria-label="지난 14일">' + dots.join('') + '</div><p class="gnote">지난 14일</p>';
    h += '<div class="glab" style="margin-top:14px">쪽지함 · ' + G.notes.length + '장</div>' + (G.noteDay === t ? '<p class="gnote">오늘의 쪽지는 읽었습니다. 내일 새 쪽지가 놓입니다.</p>' : '<p class="gnote">오늘의 쪽지가 들판 어딘가에 놓여 있습니다.</p>');
    G.notes.slice(-40).reverse().forEach(i => { if (NOTES[i]) h += '<div class="gdNote">' + esc(NOTES[i]) + '</div>'; });
    const sel = (id, v, mx) => { let o = '<option value="">-</option>'; for (let i = 1; i <= mx; i++) o += '<option value="' + i + '"' + (+v === i ? ' selected' : '') + '>' + i + '</option>'; return '<select id="' + id + '">' + o + '</select>'; }, pm = s => (s || '').split('-');
    h += '<div class="glab" style="margin-top:14px">기념일</div><p class="gnote">넣어 둔 날에 들어오면 꽃밭 둘레에 등불이 켜집니다. 넣지 않아도 됩니다.</p>';
    h += '<div class="frow"><div class="fi"><b>' + esc(nm()) + '의 생일</b></div><div class="gdSel">' + sel('gdBm', pm(G.ann.b)[0], 12) + '월 ' + sel('gdBd', pm(G.ann.b)[1], 31) + '일</div></div>';
    h += '<div class="frow"><div class="fi"><b>별이 된 날</b></div><div class="gdSel">' + sel('gdPm', pm(G.ann.p)[0], 12) + '월 ' + sel('gdPd', pm(G.ann.p)[1], 31) + '일</div></div>';
    h += '<div class="glab" style="margin-top:14px">하늘</div><div class="frow"><div class="fi"><b>실제 시각과 계절 따라가기</b><span>새벽 · 낮 · 노을 · 밤, 그리고 계절에 맞춰 들판이 달라집니다.</span></div><div class="fb"><button class="btn mini' + (G.sky ? ' primary' : '') + '" type="button" id="gdSky">' + (G.sky ? '켜짐' : '꺼짐') + '</button></div></div>';
    api.dialog('추억 꽃밭', h, [['닫기', null]]);
    const q = id => document.getElementById(id), ann = () => { const mk = (a, b) => (a.value && b.value ? a.value + '-' + b.value : ''); G.ann.b = mk(q('gdBm'), q('gdBd')); G.ann.p = mk(q('gdPm'), q('gdPd')); save(); };
    ['gdBm', 'gdBd', 'gdPm', 'gdPd'].forEach(id => { if (q(id)) q(id).onchange = ann; });
    if (q('gdBed')) q('gdBed').onclick = () => { FL.forEach(f => { for (let i = 0; i < (G.fl[f[0]] || 0) && G.bed.length < 60; i++) G.bed.push(f[0]); G.fl[f[0]] = 0; }); save(); build(); api.closeDlg(); api.toast('꽃밭에 꽃을 심어 두었습니다. 이 꽃은 계속 피어 있습니다.', 3600); };
    if (q('gdSky')) q('gdSky').onclick = () => { G.sky = G.sky ? 0 : 1; save(); api.applyMap(); api.closeDlg(); api.toast(G.sky ? '하늘이 실제 시각과 계절을 따라갑니다.' : '하늘을 늘 같은 모습으로 둡니다.', 3200); };
  }

  let bT = 0;
  return {
    tick(dt, t) {
      if (!inited) init();
      bT += dt; if (bT > .25) { bT = 0; btn(); skyTick(false); }
      plotG.forEach((g, i) => { const f = g.userData.f; if (f) f.rotation.z = Math.sin(t * 1.3 + f.userData.sway) * .06; });
      if (bedG) bedG.children.forEach(f => { f.rotation.z = Math.sin(t * 1.1 + f.userData.sway) * .07; });
      if (pillar) pillar.material.opacity = (need() ? .2 : .08) + Math.sin(t * 1.6) * .04;
      [lampG, annG].forEach(gp => { if (gp) gp.children.forEach((l, i) => { l.userData.b.scale.setScalar(.42 + Math.sin(t * 2 + i) * .05); }); });
      if (!note && G.noteDay !== today() && api.calm()) { noteT -= dt; if (noteT < 0) noteSpawn(); }
      if (note) { note.env.position.y = 1.15 + Math.sin(t * 2) * .1; note.h.position.y = note.env.position.y; note.env.rotation.y = t * .8; if (Math.hypot(player.pos.x - note.x, player.pos.z - note.z) < 2.2 && api.calm()) noteRead(); }
    },
    sky, open,
    /* 화면 확인 · 녹화용 */
    dbg(fn) { fn(G); save(); build(); pill(); }, state: () => G, spot: () => C, note: () => note
  };
}
