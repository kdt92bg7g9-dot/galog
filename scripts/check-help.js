/* 기능 도움말(help/*.js) 점검 — 배포 전 `node scripts/check-help.js`
   1) 항목끼리의 연결(next · links · prev · needGo)이 실제 항목을 가리키는가
   2) 바로가기(go)와 ⓘ 자리(at)가 쓰는 단추 값 · 요소 이름이 그 서비스 코드에 실제로 있는가(없는 화면 · 단추로 보내지 않게)
   3) 누르는 즉시 저장 · 삭제 · 내려받기가 되는 단추를 바로가기로 누르지 않는가
   4) 서비스에 있는 주요 기능(장부 기록 창 · 관리 칩, 돌봄 메뉴, 육아 기록 단추 · 관리 칩)마다 도움말 항목이 있는가
   하나라도 어긋나면 실패(종료 코드 1). 새 기능을 만들면 help/<서비스>.js 에 항목을 더하고 이 점검을 통과시킵니다. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SRC = {
  ledger: ['ledger/app.js', 'ledger/index.html', 'datasmith-qa.js', 'account.html'],
  pet: ['pet/index.html', 'datasmith-unify.js', 'datasmith-qa.js', 'account.html', 'datasmith-insight.js'].concat(fs.readdirSync(path.join(ROOT, 'pet/js')).filter((f) => /\.js$/.test(f)).map((f) => 'pet/js/' + f)),
  baby: ['baby/app.js', 'baby/index.html', 'datasmith-qa.js', 'account.html']
};
const code = {}; for (const s in SRC) code[s] = SRC[s].filter((f) => fs.existsSync(path.join(ROOT, f))).map(rd).join('\n');
/* 누르면 바로 저장 · 삭제 · 내려받기 · 형제 단추를 함께 바꾸는 값 — 바로가기 b 로 누르지 않음 */
const DANGER = {
  ledger: /^data-(save|pay|psp|dir|aspace|iprate|goalk|dodispose|aseldel|bkgo|spdel|famdel|famsave|goalsave|goaldel|spsave|nsend|ndel|pigo|shgo|shto|repeat|market|task)$/,
  pet: /^(walk-start|walk-stop|walk-del|del-.*|export|sync-.*|reset-.*|delete-account|account-del.*|save-.*|chip-save|quick-save|wn-quick|add-act|pet-del|visits-del.*|undo-log|logout.*|rotate-code|publish-advice|like-post|post-del)$/,
  baby: /^data-(save|del|delkid|export|syncgo|syncoff|saveplan|savekid|saveborn|bulkput|pbgo|bookmake|bookprint|kickend|calchk|task|unplan|useplan)$/
};
const BABY_SAVE_Q = ['sleep'];   /* 누르면 바로 잠 시작 */

const win = { DS_HELP_DATA: {} };
const ctx = vm.createContext({ window: win, document: { getElementById: () => null, querySelector: () => null }, location: { search: '' }, Date });
for (const s of ['ledger', 'pet', 'baby']) vm.runInContext(rd('help/' + s + '.js'), ctx, { filename: 'help/' + s + '.js' });
const D = win.DS_HELP_DATA;
let bad = 0, n = 0; const err = (m) => { bad++; console.log('  ✗ ' + m); };
const full = (id, s) => (String(id).indexOf(':') > 0 ? id : s + ':' + id);
const has = (fid) => { const [s, k] = fid.split(':'); return !!(D[s] && D[s].nodes && D[s].nodes[k]); };
function sels(sel) {   /* 고르는 글에서 [data-x="y"] · #id · .class 를 뽑음 */
  const out = [];
  String(sel).replace(/\[([a-z-]+)(?:="([^"]*)")?\]/g, (m, a, v) => { out.push({ attr: a, val: v }); });
  String(sel).replace(/#([A-Za-z][\w-]*)/g, (m, id) => { out.push({ id }); });
  String(sel).replace(/\.([A-Za-z][\w-]*)/g, (m, c) => { out.push({ cls: c }); });
  return out;
}
function inCode(s, p) {
  const c = code[s];
  if (p.id) return c.indexOf('id="' + p.id + '"') >= 0 || c.indexOf("id = '" + p.id + "'") >= 0 || c.indexOf("'" + p.id + "'") >= 0 || c.indexOf('"' + p.id + '"') >= 0;
  if (p.cls) return new RegExp('[\'" ]' + p.cls.replace(/-/g, '\\-') + '[\'" ]').test(c) || c.indexOf('.' + p.cls) >= 0 || c.indexOf('class="' + p.cls) >= 0;
  if (p.attr) {
    if (/^(id|role|type|hidden)$/.test(p.attr)) return true;
    if (c.indexOf(p.attr) < 0 && c.indexOf(p.attr.replace(/^data-/, '').replace(/-([a-z])/g, (m, x) => x.toUpperCase())) < 0) return false;
    if (p.val == null || p.val === '' || p.val === '1') return true;
    return c.indexOf(p.attr + '="' + p.val + '"') >= 0 || c.indexOf("'" + p.val + "'") >= 0 || c.indexOf('"' + p.val + '"') >= 0 || c.indexOf(p.val) >= 0;
  }
  return true;
}
const SHARED = /^(ds-qa|ds-qa-in|ds-qa-head|view|app|railNav|kidbar|onb|backup-card|ipBox)$|^(quick|spmode|sf-petbar|bb-quick|sf-big|sec-head|card|row|nav-item|nbub|ds-hlit)$/;
for (const s of Object.keys(D)) {
  const d = D[s], ns = d.nodes || {};
  console.log('[help] ' + s + ' — 항목 ' + Object.keys(ns).length + '개');
  for (const k of Object.keys(ns)) {
    const x = ns[k], at = s + ':' + k; n++;
    if (!x.t || !x.d) err(at + ' 이름(t) · 소개(d)가 없습니다');
    (x.next || []).forEach((y) => { if (!has(full(y, s))) err(at + ' 다음 단계 「' + y + '」 항목이 없습니다'); });
    (x.links || []).forEach((l) => { if (!has(full(l[0], s))) err(at + ' 연결 「' + l[0] + '」 항목이 없습니다'); });
    if (x.prev && !has(full(x.prev, s))) err(at + ' 앞 단계 「' + x.prev + '」 항목이 없습니다');
    if (x.needGo && !has(full(x.needGo, s))) err(at + ' 조건 안내 「' + x.needGo + '」 항목이 없습니다');
    [].concat(x.need || []).forEach((q) => { if (!d.need || !d.need[q]) err(at + ' 조건 「' + q + '」 이 정의되어 있지 않습니다'); });
    if (x.go === undefined) err(at + ' 바로가기(go)가 없습니다 — 화면 이동이 없는 안내면 go: null 과 noGo 를 적습니다');
    if (x.go === null && !x.noGo) err(at + ' go: null 이면 noGo(이유)를 적습니다');
    if (x.url && !/^\/[\w./#-]*$/.test(x.url)) err(at + ' url 이 이상합니다: ' + x.url);
    if (x.url && !fs.existsSync(path.join(ROOT, x.url.replace(/#.*$/, '').replace(/\/$/, '/index.html')))) err(at + ' url 화면이 없습니다: ' + x.url);
    (x.go || []).forEach((st) => {
      if (st.b) for (const a of Object.keys(st.b)) {
        const v = st.b[a];
        if (s === 'pet' ? (a === 'data-act' && DANGER.pet.test(v)) : DANGER[s].test(a)) err(at + ' 바로가기가 바로 저장 · 삭제되는 단추(' + a + '=' + v + ')를 누릅니다');
        if (s === 'baby' && a === 'data-q' && BABY_SAVE_Q.indexOf(v) >= 0) err(at + ' 「' + v + '」 는 누르면 바로 저장됩니다 — f(자리만 보여 주기)로 바꿉니다');
        if (!inCode(s, { attr: a, val: v })) err(at + ' 바로가기 단추 값 ' + a + '="' + v + '" 이 ' + s + ' 코드에 없습니다');
      }
      ['c', 'f'].forEach((kk) => { if (st[kk]) sels(st[kk]).forEach((p) => { if (SHARED.test(p.id || p.cls || '')) return; if (!inCode(s, p)) err(at + ' 바로가기 요소 ' + JSON.stringify(p) + ' 가 ' + s + ' 코드에 없습니다'); }); });
    });
    [].concat(x.at || []).forEach((a) => { const sel = typeof a === 'string' ? a : a.s; sels(sel).forEach((p) => { if (SHARED.test(p.id || p.cls || '')) return; if (!inCode(s, p)) err(at + ' ⓘ 자리 ' + JSON.stringify(p) + ' 가 ' + s + ' 코드에 없습니다'); }); });
  }
}
/* 4) 빠진 기능 찾기 */
const txt = (s) => rd('help/' + s + '.js');
const miss = (s, what, list, test) => { list.forEach((v) => { if (!test(v)) err(s + ' 의 ' + what + ' 「' + v + '」 에 도움말 항목이 없습니다'); }); };
{ const c = rd('ledger/app.js'), h = txt('ledger');
  const forms = [...new Set([...c.matchAll(/data-form="([a-z:]+)"/g)].map((m) => m[1]))];
  const mgo = [...new Set([...c.matchAll(/data-mgo="([a-z]+)"/g)].map((m) => m[1]))];
  const quick = ['data-give', 'data-cal', 'data-newplan', 'data-newasset', 'data-bulk', 'data-sd', 'data-goalnew', 'data-spmanage', 'data-draw', 'data-addmem', 'data-newcal', 'data-famstart', 'data-spbud', 'data-plan', 'data-vasset', 'data-ebook'];
  miss('장부', '기록 창', forms, (v) => h.indexOf("'" + v + "'") >= 0);
  miss('장부', '관리 칩', mgo.filter((v) => ['book', 'fixed', 'asset', 'cats', 'staff'].indexOf(v) >= 0 || true).filter((v) => ['people', 'give', 'biz'].indexOf(v) < 0), (v) => h.indexOf("'data-mgo': '" + v + "'") >= 0);
  miss('장부', '단추', quick.filter((a) => c.indexOf(a) >= 0), (a) => h.indexOf(a) >= 0);
}
{ const u = rd('datasmith-unify.js'), h = txt('pet');
  const m = u.match(/pet: \{\s*dash: '(\w+)', rep: '(\w+)', set: '(\w+)',\s*input: \[([\s\S]*?)\],\s*manage: \[([\s\S]*?)\]\s*\}/);
  const routes = m ? [m[1], m[2], m[3]].concat([...(m[4] + m[5]).matchAll(/\['(\w+)'/g)].map((x) => x[1])) : [];
  if (!routes.length) err('돌봄 메뉴 목록(datasmith-unify.js REG.pet)을 읽지 못했습니다');
  miss('돌봄', '메뉴', routes, (v) => h.indexOf("R('" + v + "')") >= 0);
}
{ const c = rd('baby/app.js'), h = txt('baby');
  const qs = [...new Set([...c.matchAll(/data-q="([a-z]+)"/g)].map((m) => m[1]))];
  const blocks = [...c.matchAll(/quickRow\(\[([\s\S]*?)\]\]\)/g)].map((m) => m[1]).join('\n');
  if (!blocks) err('육아 「자주 찾는」 단추 목록(quickRow)을 읽지 못했습니다');
  const qq = [...new Set([...blocks.matchAll(/\['([a-z]+)', '/g)].map((x) => x[1]))];
  const subs = [...new Set([...c.matchAll(/\['(log|health|grow|album|body|visit)'/g)].map((x) => x[1]))];
  miss('육아', '기록 단추', [...new Set(qs.concat(qq))].filter((v) => !/^(scan)$/.test(v) || true), (v) => h.indexOf("Q('" + v + "')") >= 0 || h.indexOf('data-q="' + v + '"') >= 0);
  miss('육아', '관리 칩', subs, (v) => h.indexOf("SUB('" + v + "')") >= 0);
}
/* 움직이는 그림(2026-11-23 대표 「모든 기능 + 앞으로 생길 기능에」): 그림이 없는 항목을 알려 줌 — 배포는 멈추지 않음(그림은 녹화 도구가 있는 곳에서 python3 scripts/help-clips/record.py --missing) */
{ let clips = {}; try { const t = fs.readFileSync(path.join(__dirname, '..', 'help', 'clips', 'index.js'), 'utf8'); clips = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) {}
  const all = []; for (const s of Object.keys(D)) for (const k of Object.keys(D[s].nodes || {})) all.push(s + ':' + k);
  const no = all.filter((x) => !clips[x]); console.log('[help] 움직이는 그림 ' + (all.length - no.length) + '/' + all.length + (no.length ? ' — 없는 항목: ' + no.slice(0, 12).join(', ') + (no.length > 12 ? ' 외 ' + (no.length - 12) + '개' : '') + ' (python3 scripts/help-clips/record.py --missing)' : '')); }
console.log('[help] 항목 ' + n + '개 · 문제 ' + bad + '개');
process.exit(bad ? 1 : 0);
