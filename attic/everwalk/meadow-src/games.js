/* Everwalk 미니게임 (v3.18.19) — 화면 위에 뜨는 작은 놀이 6가지. 혼자서도, 들판의 다른 보호자와 같은 판(같은 씨앗값)으로도 합니다.
   playGame(key, seed) → 0~100 점수(그만두면 0). 순위는 없고, 점수는 별조각으로만 바뀝니다. 글은 합니다체, 이모지 없음. */
const SYM = {
  paw: '<circle cx="7" cy="9" r="2.2"/><circle cx="12" cy="6.5" r="2.2"/><circle cx="17" cy="9" r="2.2"/><path d="M7.5 17c0-3 2-5 4.5-5s4.5 2 4.5 5-2 3-4.5 3-4.5 0-4.5-3z"/>',
  bone: '<path d="M6 8a2.5 2.5 0 1 1 3.5-2.3l5 5A2.5 2.5 0 1 1 18 14a2.5 2.5 0 1 1-3.5 2.3l-5-5A2.5 2.5 0 1 1 6 8z"/>',
  star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>',
  heart: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/>',
  ball: '<circle cx="12" cy="12" r="9"/>',
  fish: '<path d="M3 12c3-5 9-6 13-2l4-3v10l-4-3c-4 4-10 3-13-2z"/>',
  leaf: '<path d="M4 20C4 9 10 4 20 4c0 10-5 16-16 16z"/>'
};
const COL = { paw: '#8a6a50', bone: '#d9a35a', star: '#f2b632', heart: '#f0728c', ball: '#5aa9e6', fish: '#f08a4a', leaf: '#6fae55' };
const svg = (k, s = 34, c) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${c || COL[k]}" aria-hidden="true">${SYM[k]}</svg>`;
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const GAMES = [
  ['pair', '짝 맞추기', '같은 그림 두 장을 찾습니다'],
  ['follow', '발자국 따라가기', '불이 켜진 순서대로 누릅니다'],
  ['catch', '간식 받기', '떨어지는 간식을 그릇으로 받습니다'],
  ['timing', '공 받기', '공이 가운데에 올 때 누릅니다'],
  ['cups', '간식은 어디에', '간식이 든 그릇을 눈으로 따라갑니다'],
  ['stars', '별 잡기', '나타나는 별을 빨리 누릅니다']
];
const CSS = `#gameBox{position:fixed;inset:0;z-index:60;background:rgba(30,40,60,.45);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit}
#gameBox .gb{width:100%;max-width:400px;background:#fffdf8;color:#26303a;border-radius:22px;padding:16px;box-shadow:0 20px 50px rgba(30,40,60,.3)}
#gameBox .gh{display:flex;align-items:center;gap:8px;margin-bottom:12px}#gameBox .gh b{font-size:16px}#gameBox .gh span{flex:1;text-align:right;font-size:13px;color:#5b6570}
#gameBox .gx{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(38,48,58,.18);background:#fff;font:600 13px inherit;color:#26303a}
#gameBox #gS{position:relative;height:340px;border-radius:16px;background:#f1f6ea;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
#gameBox .grid{display:grid;gap:8px;padding:12px;height:100%;box-sizing:border-box}
#gameBox .gc{border-radius:14px;border:1px solid rgba(38,48,58,.12);background:#fff;display:grid;place-items:center;min-height:44px;transition:transform .12s,background .15s}
#gameBox .gc:active{transform:scale(.96)}#gameBox .gc.off{background:var(--acc,#0f4a3f)}#gameBox .gc.off svg{opacity:0}#gameBox .gc.ok{background:#e7f3dc}
#gameBox .pad{border-radius:18px;border:0;opacity:.45;transition:opacity .12s,transform .12s}#gameBox .pad.lit{opacity:1;transform:scale(1.04)}
#gameBox .msg{position:absolute;left:0;right:0;top:12px;text-align:center;font-size:14px;font-weight:600;color:#3d4a40;pointer-events:none}
#gameBox .bar{position:absolute;left:20px;right:20px;top:150px;height:26px;border-radius:13px;background:#dfe8d2}
#gameBox .zone{position:absolute;left:44%;width:12%;top:0;bottom:0;background:#9ccf6c;border-radius:13px}
#gameBox .mk{position:absolute;top:-9px;width:44px;height:44px;margin-left:-22px;display:grid;place-items:center}
#gameBox .tap{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);min-width:150px;min-height:56px;border-radius:18px;border:0;background:var(--acc,#0f4a3f);color:#fff;font:700 16px inherit}
#gameBox .cup{position:absolute;top:140px;width:26%;height:110px;border:0;background:none;transition:left .3s ease;padding:0}
#gameBox .cup .cp{position:absolute;left:8%;right:8%;top:0;height:84px;border-radius:14px 14px 44px 44px;background:#c98a5a;transition:transform .25s;z-index:1}
#gameBox .cup .tr{position:absolute;left:0;right:0;top:42px;display:grid;place-items:center}
#gameBox .cup.up .cp{transform:translateY(-74px)}
#gameBox .bk{position:absolute;bottom:10px;width:84px;height:30px;margin-left:-42px;border-radius:8px 8px 22px 22px;background:#c98a5a}
#gameBox .fl{position:absolute;margin:-17px 0 0 -17px;pointer-events:none}`;
let active = null;
export const playing = () => !!active;

export function playGame(key, seed) {
  return new Promise(resolve => {
    if (active) { resolve(0); return; }
    const g = GAMES.find(x => x[0] === key); if (!g) { resolve(0); return; }
    if (!document.getElementById('gameCss')) { const s = document.createElement('style'); s.id = 'gameCss'; s.textContent = CSS; document.head.appendChild(s); }
    const box = document.createElement('div'); box.id = 'gameBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', g[1]);
    box.innerHTML = `<div class="gb"><div class="gh"><b>${g[1]}</b><span id="gI" aria-live="polite"></span><button class="gx" type="button">그만하기</button></div><div id="gS"></div></div>`;
    document.body.appendChild(box);
    const S = box.querySelector('#gS'), I = box.querySelector('#gI'), R = rng(seed || 1), timers = [];
    const st = { alive: true };
    const later = (f, ms) => { const t = setTimeout(() => { if (st.alive) f(); }, ms); timers.push(t); return t; };
    const loop = f => { let last = performance.now(); const step = now => { if (!st.alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; f(dt, now / 1000); requestAnimationFrame(step); }; requestAnimationFrame(step); };
    const finish = score => { if (!st.alive) return; st.alive = false; timers.forEach(clearTimeout); box.remove(); active = null; resolve(Math.max(0, Math.min(100, Math.round(score)))); };
    box.querySelector('.gx').onclick = () => finish(0);
    active = key;
    const info = t => { I.textContent = t; };
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    if (key === 'pair') {
      const keys = ['paw', 'bone', 'star', 'heart', 'ball', 'fish'], cards = shuffle([...keys, ...keys]);
      let first = -1, lock = false, tries = 0, done = 0;
      S.innerHTML = `<div class="grid" style="grid-template-columns:repeat(4,1fr)">${cards.map((k, i) => `<button class="gc off" type="button" data-i="${i}" aria-label="카드 ${i + 1}">${svg(k, 36)}</button>`).join('')}</div>`;
      const els = [...S.querySelectorAll('.gc')]; info('뒤집은 횟수 0');
      els.forEach((b, i) => b.onclick = () => {
        if (lock || !b.classList.contains('off')) return;
        b.classList.remove('off');
        if (first < 0) { first = i; return; }
        tries++; info('뒤집은 횟수 ' + tries); const a = first; first = -1;
        if (cards[a] === cards[i]) { els[a].classList.add('ok'); b.classList.add('ok'); done += 2; if (done === cards.length) later(() => finish(Math.max(10, 100 - (tries - 6) * 8)), 500); }
        else { lock = true; later(() => { els[a].classList.add('off'); b.classList.add('off'); lock = false; }, 700); }
      });
    } else if (key === 'follow') {
      const cols = ['#ff9fa8', '#ffd27a', '#9fe0a8', '#9fcfff'], seq = []; for (let i = 0; i < 12; i++) seq.push(Math.floor(R() * 4));
      let len = 2, idx = 0, lock = true;
      S.innerHTML = `<div class="grid" style="grid-template-columns:repeat(2,1fr)">${cols.map((c, i) => `<button class="pad" type="button" data-i="${i}" style="background:${c}" aria-label="발판 ${i + 1}">${svg('paw', 44, '#ffffff')}</button>`).join('')}</div>`;
      const pads = [...S.querySelectorAll('.pad')];
      const flash = (i, ms) => { pads[i].classList.add('lit'); later(() => pads[i].classList.remove('lit'), ms); };
      const show = () => { lock = true; idx = 0; info((len - 1) + '단계 · 잘 보시길 바랍니다'); for (let i = 0; i < len; i++) later(() => flash(seq[i], 330), 500 + i * 560); later(() => { lock = false; info((len - 1) + '단계 · 순서대로 눌러 주시길 바랍니다'); }, 500 + len * 560); };
      pads.forEach((b, i) => b.onclick = () => {
        if (lock) return; flash(i, 160);
        if (i !== seq[idx]) { lock = true; later(() => finish((len - 2) * 14), 400); return; }
        idx++; if (idx === len) { len++; lock = true; if (len > 9) later(() => finish(100), 400); else later(show, 600); }
      });
      show();
    } else if (key === 'catch') {
      const bk = document.createElement('div'); bk.className = 'bk'; S.appendChild(bk);
      let bx = 0, caught = 0, left = 30, spawn = 0; const items = [];
      const W = () => S.clientWidth, H = () => S.clientHeight; bx = W() / 2; bk.style.left = bx + 'px';
      S.onpointermove = S.onpointerdown = e => { const r = S.getBoundingClientRect(); bx = Math.max(42, Math.min(r.width - 42, e.clientX - r.left)); bk.style.left = bx + 'px'; };
      loop(dt => {
        left -= dt; spawn -= dt; info('받은 간식 ' + caught + ' · ' + Math.max(0, Math.ceil(left)) + '초');
        if (left <= 0) { finish(caught * 4); return; }
        if (spawn <= 0) { spawn = .62; const el = document.createElement('div'); el.className = 'fl'; el.innerHTML = svg(R() < .5 ? 'bone' : 'fish', 34); S.appendChild(el); items.push({ el, x: 30 + R() * (W() - 60), y: -20, v: 150 + R() * 110 }); }
        for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; it.y += it.v * dt; it.el.style.left = it.x + 'px'; it.el.style.top = it.y + 'px';
          if (it.y > H() - 48 && it.y < H() - 8 && Math.abs(it.x - bx) < 46) { caught++; it.el.remove(); items.splice(i, 1); } else if (it.y > H() + 20) { it.el.remove(); items.splice(i, 1); } }
      });
    } else if (key === 'timing') {
      S.innerHTML = `<div class="msg" id="gM">공이 초록 칸에 올 때 누릅니다</div><div class="bar"><div class="zone"></div><div class="mk" id="gK">${svg('ball', 38)}</div></div><button class="tap" type="button">지금</button>`;
      const mk = S.querySelector('#gK'), M = S.querySelector('#gM'); let p = 0, round = 0, total = 0, speed = 2.2, wait = false, ph = R() * 6;
      loop((dt, t) => { if (wait) return; ph += dt * speed; p = (Math.sin(ph) + 1) / 2; mk.style.left = (p * 100) + '%'; });
      info('1 / 5');
      S.querySelector('.tap').onclick = () => {
        if (wait) return; const d = Math.abs(p - .5), pts = d < .06 ? 20 : d < .15 ? 12 : d < .28 ? 5 : 0; total += pts; round++; wait = true;
        M.textContent = pts === 20 ? '한가운데에서 받았습니다' : pts ? '받았습니다' : '놓쳤습니다';
        later(() => { if (round >= 5) { finish(total); return; } speed += .7; ph = R() * 6; wait = false; info((round + 1) + ' / 5'); M.textContent = '공이 초록 칸에 올 때 누릅니다'; }, 750);
      };
    } else if (key === 'cups') {
      const slots = [5, 37, 69]; let round = 0, total = 0, pick = false, pos = [0, 1, 2], treat = 0;
      S.innerHTML = `<div class="msg" id="gM"></div>` + [0, 1, 2].map(i => `<button class="cup" type="button" data-i="${i}" aria-label="그릇 ${i + 1}"><span class="tr"></span><span class="cp"></span></button>`).join('');
      const cups = [...S.querySelectorAll('.cup')], M = S.querySelector('#gM');
      const place = () => cups.forEach((c, i) => { c.style.left = slots[pos[i]] + '%'; });
      const start = () => {
        pick = false; treat = Math.floor(R() * 3); pos = [0, 1, 2]; cups.forEach((c, i) => { c.classList.remove('up'); c.querySelector('.tr').innerHTML = i === treat ? svg('bone', 34) : ''; }); place();
        info((round + 1) + ' / 5'); M.textContent = '간식이 든 그릇을 잘 보시길 바랍니다';
        later(() => cups[treat].classList.add('up'), 300); later(() => cups[treat].classList.remove('up'), 1300);
        const n = 3 + round, dur = Math.max(230, 430 - round * 45); cups.forEach(c => c.style.transitionDuration = (dur - 40) + 'ms');
        for (let k = 0; k < n; k++) later(() => { const a = Math.floor(R() * 3), b = (a + 1 + Math.floor(R() * 2)) % 3; [pos[a], pos[b]] = [pos[b], pos[a]]; place(); }, 1700 + k * dur);
        later(() => { pick = true; M.textContent = '간식이 든 그릇을 골라 주시길 바랍니다'; }, 1700 + n * dur);
      };
      cups.forEach((c, i) => c.onclick = () => {
        if (!pick) return; pick = false; c.classList.add('up'); cups[treat].classList.add('up');
        if (i === treat) { total += 20; M.textContent = '찾았습니다'; } else M.textContent = '다른 그릇에 있었습니다';
        round++; later(() => { if (round >= 5) finish(total); else start(); }, 1100);
      });
      start();
    } else if (key === 'stars') {
      S.innerHTML = `<div class="grid" style="grid-template-columns:repeat(3,1fr)">${Array.from({ length: 12 }, (_, i) => `<button class="gc" type="button" data-i="${i}" aria-label="칸 ${i + 1}"></button>`).join('')}</div>`;
      const cells = [...S.querySelectorAll('.gc')]; let lit = -1, hits = 0, left = 20, next = .4, gap = .8;
      cells.forEach((c, i) => c.onpointerdown = () => { if (i !== lit) return; hits++; lit = -1; c.innerHTML = ''; c.classList.add('ok'); later(() => c.classList.remove('ok'), 200); });
      loop(dt => {
        left -= dt; next -= dt; info('잡은 별 ' + hits + ' · ' + Math.max(0, Math.ceil(left)) + '초');
        if (left <= 0) { finish(hits * 5); return; }
        if (next <= 0) { if (lit >= 0) cells[lit].innerHTML = ''; let n; do { n = Math.floor(R() * 12); } while (n === lit); lit = n; cells[n].innerHTML = svg('star', 40); gap = Math.max(.5, gap - .012); next = gap; }
      });
    }
  });
}
