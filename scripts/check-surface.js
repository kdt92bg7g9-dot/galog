#!/usr/bin/env node
/* 기능이 놀지 않게(2026-11-29 대표 「단 하나라도 놀게 하면 안 돼」): 기능 도움말(help/<서비스>.js)의 모든 항목이 「어느 길로 드러나는가」(D.way)를 갖고 있는지 봅니다.
   빠진 항목 · 없는 항목을 가리키는 줄 · 모르는 길 · 이어 줄 곳이 없는 after 가 있으면 실패(배포가 멈춤). 화면: datasmith-surface.js */
global.window = {}; global.document = {};
const path = require('path'), ROOT = path.join(__dirname, '..');
const WAYS = ['always', 'due', 'sig', 'after', 'stale', 'find', 'closed'], GROUPS = ['daily', 'health', 'money', 'plan', 'stat', 'manage', 'share', 'set'];
let bad = 0, total = 0, live = 0; const sum = {};
for (const s of ['ledger', 'pet', 'baby']) {
  require(path.join(ROOT, 'help', s + '.js'));
  const D = window.DS_HELP_DATA[s], N = D.nodes || {}, W = D.way || {}, nexts = new Set();
  for (const k in N) [].concat(N[k].next || []).forEach(x => { if (String(x).indexOf(':') < 0) nexts.add(String(x)); });
  for (const k in N) {
    total++; const v = W[k];
    if (!v) { bad++; console.log(`✗ ${s}:${k} 「${N[k].t}」 — way 표에 없음(어느 길로 드러나는지 적어야 함)`); continue; }
    const [g, wy] = String(v).split('|'), w = (wy || '').split(':')[0], n = +(wy || '').split(':')[1];
    if (GROUPS.indexOf(g) < 0) { bad++; console.log(`✗ ${s}:${k} — 모르는 묶음 「${g}」`); }
    if (WAYS.indexOf(w) < 0) { bad++; console.log(`✗ ${s}:${k} — 모르는 길 「${wy}」`); continue; }
    if (w === 'stale' && !(n > 0)) { bad++; console.log(`✗ ${s}:${k} — stale 은 stale:<일> 로`); }
    if (w === 'after' && !nexts.has(k)) { bad++; console.log(`✗ ${s}:${k} 「${N[k].t}」 — after 인데 이 기능으로 이어 주는 항목(next)이 없음`); }
    const slim = [].concat(N[k].need || []).indexOf('slim') >= 0;
    if (slim && w !== 'closed') { bad++; console.log(`✗ ${s}:${k} — 닫은 기능(need slim)은 closed 로`); }
    if (w !== 'closed') { live++; if (!N[k].d) { bad++; console.log(`✗ ${s}:${k} — 한 줄 설명(d)이 없음(권함 · 둘러보기에 보임)`); } }
    sum[w] = (sum[w] || 0) + 1;
  }
  for (const k in W) if (!N[k]) { bad++; console.log(`✗ ${s}:${k} — way 표에만 있고 도움말 항목이 없음`); }
}
console.log((bad ? '✗ ' : '✓ ') + `기능이 드러나는 길: 항목 ${total}개 · 열려 있는 기능 ${live}개 모두 길이 있음 — ` + Object.keys(sum).map(k => k + ' ' + sum[k]).join(' · ') + (bad ? ` · 문제 ${bad}건` : ''));
process.exit(bad ? 1 : 0);
