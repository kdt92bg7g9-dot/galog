/* v2.34.1: 초대코드는 항상 DS- 접두사 — 예전 MOA- 값(캐시·입력)은 DS- 로 변환 */
function dsCode(c) { return String(c || '').replace(/^\s*MOA-/i, 'DS-'); }
/* Pet · 상태·라우팅·뷰·이벤트 */
/* ---------------- state ---------------- */
const KEY = 'pet.v1';
const DS_PET_DEVICE = (function () {
  try {
    let d = localStorage.getItem('pet.device.id');
    if (!d) { d = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pet.device.id', d); }
    return d;
  } catch (e) { return 'd' + Math.random().toString(36).slice(2); }
})();
let S = emptyState();
try { if (!Object.getOwnPropertyDescriptor(window, 'S')) Object.defineProperty(window, 'S', { get: function () { return S; }, configurable: true }); } catch (e) {}
let PREVIEW = false;
function emptyState() {
  return {
    pet: { name: '', species: 'dog', breed: '', birth: '', weight: null, targetWeight: null, allergies: [], custom: [], conditions: [], careOff: [], walkSpeed: 4.2 },
    user: { name: '나' }, prefs: { shareLive: true, shareAlert: true, alertOn: true, weeklyReport: true, communityPublic: true },
    logs: [], walks: [], acts: [], poops: [], pees: [], utests: [], vax: [], weights: [], posts: [], members: [], checks: {}, visits: [], deletedVisitKeys: [], deletedLogKeys: [],
    care: {}, scans: [], pets: [], activePetId: null, store: {}, foods: [], waters: [], behaviors: [],
    route: 'today', onboarded: false
  };
}
function loadState(id){
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY + '.' + id)); } catch (e) {}
  const s = Object.assign(emptyState(), raw || {});
  s.care = s.care || {}; s.scans = s.scans || []; s.store = s.store || {};
  s.pets = Array.isArray(s.pets) ? s.pets : []; s.members = s.members || [];
  return s;
}
/* 진행 중인 산책 표시(이 기기에만): 다른 화면·서비스로 넘어가도 아래에 「산책 진행 중」 띠를 보여 주기 위해 시작 시각만 따로 적어 둡니다(datasmith-live.js) */
function liveMark() { try { if (S && S.walkActive && S.walkActive.start) localStorage.setItem('ds-live-pet', JSON.stringify({ start: S.walkActive.start, gps: !!S.walkActive.gps, bg: !!(window.DS_WALK_BG && window.DS_WALK_BG()) })); else localStorage.removeItem('ds-live-pet'); } catch (e) {} }
function liveMarkAct() { try { if (S && S.actActive && S.actActive.start) localStorage.setItem('ds-live-pet-act', JSON.stringify({ start: S.actActive.start, type: S.actActive.type })); else localStorage.removeItem('ds-live-pet-act'); } catch (e) {} }
try { window.addEventListener('load', function () { setTimeout(function () { try { if (!PREVIEW) { liveMark(); liveMarkAct(); } } catch (e) {} }, 1500); }); } catch (e) {}
/* 산책을 위치 기록으로 시작할 때 한 번: 코스는 이 화면을 열어 둔 동안만 기록된다는 점을 분명히 알립니다(2026-11-12 대표 지시).
   위치 좌표를 서버로 보내지 않기 때문에(개인정보 보호) 다른 브라우저나 다른 앱을 쓰는 동안에는 이어서 기록할 수 없습니다. */
function walkKeepNotice() {
  if (window.DS_WALK_BG && window.DS_WALK_BG()) return;   /* 앱 1.1(2026-11-25)은 다른 앱으로 옮겨도 코스를 이어서 기록 — 이 안내가 맞지 않음 */
  openModal(`<div class="m-head"><div><h3>산책 코스 기록 안내</h3><div class="s">시작하기 전에 한 번만 확인해 주시길 바랍니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="alert a"><span class="ai">!</span><div><b>이 화면을 열어 둔 동안에만 코스가 기록됩니다.</b><br>다른 브라우저로 옮기거나, 다른 앱을 쓰거나, 이 페이지를 나가면 그 동안의 코스는 기록되지 않습니다.</div></div>
      <ul style="margin:12px 0 0;padding-left:18px;font-size:13px;line-height:1.8;color:var(--ink-2,inherit)">
        <li>걸은 <b>시간과 거리 숫자</b>는 다른 브라우저·기기에서도 이어집니다.</li>
        <li><b>코스 그림</b>은 산책을 끝낸 화면에서 기록한 구간만 남습니다.</li>
        <li>이유: 지나간 위치(좌표)는 개인정보 보호를 위해 이 기기에만 두고 서버로 보내지 않기 때문입니다.</li>
      ${window.DS_WALK_BG_SOON && window.DS_WALK_BG_SOON() ? '<li><b>2026년 12월 16일부터</b>는 가록 앱에서 위치를 「항상 허용」하시면 다른 앱으로 옮기거나 화면이 꺼져도 코스를 이어서 기록합니다(개인정보 처리방침 개정 · 경로는 그대로 이 기기에만).</li>' : ''}
      </ul>
    </div>
    <div class="m-foot"><button class="btn btn-primary" style="flex:1" data-act="close-modal">확인했습니다</button></div>`, true);
}
/* 같은 Pet 안의 다른 화면에서도 「산책 진행 중」 띠를 보여 주고, 누르면 산책 화면으로 바꿉니다(페이지 이동 없음) */
window.DS_LIVE_LOCAL = function () {
  try {
    if (PREVIEW || !S) return [];
    const out = [];
    /* 외부 활동도 산책처럼 끝낼 때까지 아래 띠로(2026-11-22 대표 지시) */
    if (S.actActive && S.actActive.start && !(S.route === 'activity' && actTab === 'out')) out.push({ k: 'pet-act', label: S.actActive.type + ' 중', note: '', since: Date.parse(S.actActive.start), color: '#E8B26A', go: function () { actTab = 'out'; S.route = 'activity'; render(); try { window.scrollTo(0, 0); } catch (e) {} }, endLabel: '끝내기', endFn: function () { actTab = 'out'; S.route = 'activity'; render(); setTimeout(function () { var b = document.querySelector('[data-act="act-stop"]'); if (b) b.click(); }, 120); } });
    if (!S.walkActive || !S.walkActive.start) return out;
    if (S.route === 'activity' && actTab === 'walk') return out;
    return out.concat([{ k: 'pet', label: '산책 진행 중', note: (S.walkActive.gps && !(window.DS_WALK_BG && window.DS_WALK_BG())) ? '산책 화면을 열어 둔 동안만 코스가 기록됩니다' : '', since: Date.parse(S.walkActive.start), color: '#7FD1B9', go: function () { actTab = 'walk'; S.route = 'activity'; render(); try { window.scrollTo(0, 0); } catch (e) {} }, endFn: function () { actTab = 'walk'; S.route = 'activity'; render(); setTimeout(function () { var b = document.querySelector('[data-act="walk-stop"]'); if (b) b.click(); }, 120); } }]);   /* 아래 띠의 「산책 종료」(2026-11-27 대표) — 누른 것이 이용자의 확인, 저장 뒤 메모 창은 그대로 */
  } catch (e) { return []; }
};
const save = () => {
  if (PREVIEW) { if (!window.__pvToast) { window.__pvToast = 1; toast('예시 화면입니다 · 저장되지 않습니다'); } return; }
  S.lastSavedAt = Date.now(); S.dirty = true;
  liveMark(); liveMarkAct();
  try { if (S.activePetId) capturePet(); hhStamp(); localStorage.setItem(KEY + '.' + (S.accountId || 'guest'), JSON.stringify(S)); } catch (e) {}
  if (window.Cloud) Cloud.schedule(S);
};
try { window.save = save; } catch (e) {}   /* 따로 떨어진 기능 파일(검진 · 훈련)이 자기 save 이름과 겹쳐도 저장을 부를 수 있게 */

const sp = () => SPECIES[S.pet.species] || SPECIES.other;
const petAllergens = () => [...(S.pet.allergies || []), ...(S.pet.custom || [])];

/* ---------- 알러지 민감도 (%) ----------
   선택 여부는 기존대로 문자열 배열로 두고, 강도만 이름→% 로 따로 보관합니다. */
const ALLERGY_CLASS = { 0: 0, 1: 15, 2: 30, 3: 45, 4: 60, 5: 80, 6: 95 };
function allergyWeight(name) {
  const m = (S && S.pet && S.pet.allergyPct) || {};
  const v = m[name];
  return (typeof v === 'number' && isFinite(v)) ? Math.max(0, Math.min(100, v)) / 100 : 1;
}
function allergyPct(name) {
  const m = (S && S.pet && S.pet.allergyPct) || {};
  const v = m[name];
  return (typeof v === 'number' && isFinite(v)) ? Math.round(v) : 100;
}
function setAllergyPct(name, pct) {
  S.pet.allergyPct = S.pet.allergyPct || {};
  S.pet.allergyPct[name] = Math.max(0, Math.min(100, Math.round(pct)));
}
/* ---------- 알러지 검사 판(2026-11-22 대표 지시 「검사를 새로 하면 이전 것은 버전으로 남기고, 새 버전 기준으로 분석」) ----------
   지금 판 = S.pet.allergies · custom · allergyPct(모든 분석 · 표시는 이것만 봄) + S.pet.allergyAt(검사한 날).
   새 검사를 등록하면 지금 판을 S.pet.allergyHist 맨 앞에 그대로 보관(지우지 않음)하고 새 판을 시작합니다. */
function allergySnap() { return { at: S.pet.allergyAt || '', allergies: (S.pet.allergies || []).slice(), custom: (S.pet.custom || []).slice(), pct: Object.assign({}, S.pet.allergyPct || {}), savedAt: new Date().toISOString() }; }
function allergyDiff(older, newer) {
  const names = o => [...(o.allergies || []), ...(o.custom || [])], pv = (o, n) => { const v = (o.pct || {})[n]; return typeof v === 'number' ? Math.round(v) : 100; };
  const a = names(older), b = names(newer), out = { add: [], gone: [], up: [], down: [] };
  b.forEach(n => { if (a.indexOf(n) < 0) out.add.push(n); else { const d = pv(newer, n) - pv(older, n); if (d >= 10) out.up.push([n, pv(older, n), pv(newer, n)]); else if (d <= -10) out.down.push([n, pv(older, n), pv(newer, n)]); } });
  a.forEach(n => { if (b.indexOf(n) < 0) out.gone.push(n); });
  return out;
}
function allergyDayLabel(d) { return d ? d.replace(/-/g, '.') + ' 검사' : '검사일 미입력'; }
function allergyVerRow() {
  const h = S.pet.allergyHist || [], has = petAllergens().length;
  if (!has && !h.length) return '';
  return `<div class="pal-ver">
    <span class="pal-k">지금 기준 · ${esc(allergyDayLabel(S.pet.allergyAt))}</span>
    <button class="btn btn-line btn-sm" data-act="allergy-newver">새 검사 결과 등록</button>
    ${h.length ? `<button class="btn btn-line btn-sm" data-act="allergy-hist">지난 검사 ${h.length}회 보기</button>` : ''}
  </div>`;
}
function allergyNewVerModal() {
  const t = new Date(), td = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  openModal(`
    <div class="m-head"><div><h3>새 검사 결과 등록</h3><div class="s">지금 목록은 「지난 검사」로 그대로 남고, 분석은 새 결과로 합니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label for="alvDate">검사한 날</label><input class="input" type="date" id="alvDate" value="${td}" max="${td}"></div>
      ${S.pet.allergyAt ? '' : `<div class="field" style="margin-top:12px"><label for="alvPrev">지금 목록은 언제 검사한 결과입니까? (선택)</label><input class="input" type="date" id="alvPrev" max="${td}"></div>`}
      <div class="field" style="margin-top:12px"><label>새 목록 시작</label>
        <div class="chip-wrap" role="group" aria-label="새 목록 시작">
          <button class="chip on" aria-pressed="true" data-act="allergy-newver-mode" data-v="empty">비우고 새로 입력</button>
          <button class="chip" aria-pressed="false" data-act="allergy-newver-mode" data-v="copy">지금 목록에서 고쳐 쓰기</button>
        </div></div>
      <div class="tiny muted" style="margin-top:10px">급여 · 산책 기록은 그대로 둡니다. 지난 검사 결과는 「지난 검사 보기」에서 언제든 견주어 볼 수 있습니다.</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-line" data-act="allergy-newver-save" data-v="paste">검사지 붙여넣기로</button>
      <button class="btn btn-primary" style="flex:1" data-act="allergy-newver-save" data-v="">시작하기</button></div>`, true);
}
function allergyNewVerSave(then) {
  const d = ($('#alvDate') && $('#alvDate').value) || '', prev = ($('#alvPrev') && $('#alvPrev').value) || '';
  if (!d) { toast('검사한 날을 골라 주시길 바랍니다'); return; }
  const mode = (document.querySelector('[data-act="allergy-newver-mode"].on') || {}).getAttribute ? document.querySelector('[data-act="allergy-newver-mode"].on').getAttribute('data-v') : 'empty';
  syncProfileForm();
  if (petAllergens().length) { const snap = allergySnap(); if (!snap.at && prev) snap.at = prev; S.pet.allergyHist = [snap].concat(S.pet.allergyHist || []).slice(0, 30); }
  if (mode !== 'copy') { S.pet.allergies = []; S.pet.custom = []; S.pet.allergyPct = {}; }
  S.pet.allergyAt = d;
  closeModal(); save(); render();
  toast(d.replace(/-/g, '.') + ' 검사 기준으로 바꿨습니다. 지난 결과는 「지난 검사」에 남겼습니다');
  if (then === 'paste') allergyBulkModal();
}
function allergyHistModal() {
  const h = S.pet.allergyHist || [], cur = { at: S.pet.allergyAt || '', allergies: S.pet.allergies || [], custom: S.pet.custom || [], pct: S.pet.allergyPct || {} };
  const vers = [cur].concat(h);
  const top = o => [...(o.allergies || []), ...(o.custom || [])].map(n => [n, typeof (o.pct || {})[n] === 'number' ? Math.round(o.pct[n]) : 100]).sort((a, b) => b[1] - a[1]);
  const line = (lab, arr, f) => arr.length ? `<div class="tiny" style="margin-top:4px"><b>${lab}</b> ${arr.map(f).join(', ')}</div>` : '';
  const card = (o, i) => {
    const t = top(o), df = vers[i + 1] ? allergyDiff(vers[i + 1], o) : null;
    return `<div class="card card-pad" style="margin-bottom:10px;${i === 0 ? 'border-color:var(--signal)' : ''}">
      <div class="row" style="justify-content:space-between"><b>${esc(allergyDayLabel(o.at))}</b><span class="tag ${i === 0 ? 'sig' : 'n'}" style="${i === 0 ? 'color:var(--signal)' : ''}">${i === 0 ? '지금 기준' : '지난 결과'}</span></div>
      <div class="tiny muted" style="margin-top:4px">${t.length}개 등록${t.filter(x => x[1] > 0).length ? ' · 반응 있음 ' + t.filter(x => x[1] > 0).length + '개' : ''}</div>
      ${t.length ? `<div class="chip-wrap" style="margin-top:8px">${t.slice(0, 8).map(x => `<span class="tag n">${esc(x[0])} ${x[1]}%</span>`).join('')}${t.length > 8 ? `<span class="tiny muted">외 ${t.length - 8}개</span>` : ''}</div>` : '<div class="tiny muted" style="margin-top:6px">아직 입력한 항목이 없습니다.</div>'}
      ${df ? `<div style="margin-top:8px;border-top:1px dashed var(--line);padding-top:8px"><div class="tiny muted">바로 앞 검사와 견주면</div>
        ${line('새로 생김', df.add, esc)}${line('없어짐', df.gone, esc)}
        ${line('높아짐', df.up, x => esc(x[0]) + ' ' + x[1] + '→' + x[2] + '%')}${line('낮아짐', df.down, x => esc(x[0]) + ' ' + x[1] + '→' + x[2] + '%')}
        ${!df.add.length && !df.gone.length && !df.up.length && !df.down.length ? '<div class="tiny" style="margin-top:4px">크게 달라진 항목이 없습니다(10%p 이상 차이 기준).</div>' : ''}</div>` : ''}
      ${i > 0 ? `<button class="btn btn-line btn-sm" style="margin-top:10px" data-act="allergy-usever" data-i="${i - 1}">이 결과를 지금 기준으로</button>` : ''}
    </div>`;
  };
  openModal(`
    <div class="m-head"><div><h3>알러지 검사 기록</h3><div class="s">새 결과가 「지금 기준」이고, 분석 · 급여 안내는 이 결과로 합니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">${vers.map(card).join('')}
      <div class="tiny muted">검사 결과 비교는 기록을 정리해 보여 드리는 참고용이며 진단이 아닙니다. 해석은 동물병원과 상의하시길 바랍니다.</div></div>
    <div class="m-foot"><button class="btn btn-primary" style="flex:1" data-act="close-modal">닫기</button></div>`, true);
}
/* ---------- 선택 인기도 (많이 고른 항목을 위로) ---------- */
const POP_KEY = 'pet.popularity.v1';
function popData() {
  try { return JSON.parse(localStorage.getItem(POP_KEY)) || { species: {}, breed: {} }; }
  catch (e) { return { species: {}, breed: {} }; }
}
function popCount(kind, v) {
  const d = popData();
  return (d[kind] && d[kind][v]) || 0;
}
function bumpPop(kind, v) {
  if (!v) return;
  const d = popData();
  d[kind] = d[kind] || {};
  d[kind][v] = (d[kind][v] || 0) + 1;
  try { localStorage.setItem(POP_KEY, JSON.stringify(d)); } catch (e) {}
}
function rankByPop(kind, list) {
  return (list || []).map((v, i) => ({ v: v, i: i, c: popCount(kind, v) }))
    .sort((a, b) => (b.c - a.c) || (a.i - b.i))
    .map(x => x.v);
}

/* 받침에 맞춘 「과/와」 — 성분 이름 뒤 조사(2026-11-19: 「땅콩와」로 보이던 것) */
function gwa(w) { if (/^en/i.test(document.documentElement.lang || '')) return ''; const c = String(w || '').trim().slice(-1).charCodeAt(0); return String.fromCharCode(c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? 0xACFC : 0xC640); }

function pctTag(name) {
  const v = allergyPct(name);
  return `<span class="pct ${v >= 70 ? 'hi' : v >= 40 ? 'md' : 'lo'}">${v}%</span>`;
}

/* 프로필의 알러지 목록: 민감도 높은 순으로 위 6개만 막대로 보이고, 나머지는 접어 둡니다(많은 아이도 한눈에). 표시만 바꾸며 기록은 그대로입니다. */
function allergyBoard() {
  const list = petAllergens().map(n => ({ n, v: Number(allergyPct(n)) || 0 })).sort((a, b) => b.v - a.v);
  if (!list.length) return '';
  const lv = v => v >= 70 ? 'hi' : v >= 40 ? 'md' : v > 0 ? 'lo' : 'zero';
  const top = list.filter(x => x.v > 0).slice(0, 6), rest = list.filter(x => top.indexOf(x) < 0), zero = rest.filter(x => x.v === 0).length;
  const row = x => `<button type="button" class="alb-r ${lv(x.v)}" data-ae="focus" data-v="${esc(x.n)}" style="width:100%;background:none;border:0;padding:2px 0;margin:0;font:inherit;color:inherit;text-align:left;cursor:pointer"><span class="alb-n">${esc(x.n)}</span><i><u style="width:${Math.max(4, Math.min(100, x.v))}%"></u></i><b>${x.v}%</b></button>`;
  return `<div class="alb">
    <div class="alb-h"><b>알러지 민감도</b><button type="button" class="linkbtn" data-ae="open" data-ds-new="2026-11-26" style="margin-left:auto;font-size:12.5px">추가 · 수정 ›</button><span style="flex-basis:100%">${S.pet.allergyAt ? esc(S.pet.allergyAt.replace(/-/g, '.')) + ' 검사 기준 · ' : ''}${list.length}개 등록${top.length ? ' · 높은 순' : ''}</span></div>
    ${top.length ? `<div class="alb-g">${top.map(row).join('')}</div>` : ''}
    ${rest.length ? `<details class="alb-d"${top.length ? '' : ' open'}><summary>나머지 ${rest.length}개${zero ? ` <small>0% ${zero}개</small>` : ''}</summary><div class="alb-c">${rest.map(x => `<span class="${lv(x.v)}">${esc(x.n)}<em>${x.v}%</em></span>`).join('')}</div></details>` : ''}
  </div>`;
}

/* ---------- 멀티 프로필 ---------- */
const PET_KEYS = ['logs','walks','acts','poops','pees','utests','vax','weights','posts','members','checks','care','scans','visits','waters','behaviors','meds','medLogs','grooms','signs','checkups','trains'];
function ensurePets() {
  if (!Array.isArray(S.pets)) S.pets = [];
  if (!S.pets.length) {
    const id = (S.pet && S.pet.id) || 'p1';
    S.pets = [Object.assign({ id: id }, S.pet || {})];
    S.activePetId = id;
    S.store = S.store || {};
  }
  if (!S.activePetId || !S.pets.some(p => p.id === S.activePetId)) S.activePetId = S.pets[0].id;
  S.store = S.store || {};
  S.pet = S.pets.find(p => p.id === S.activePetId) || S.pets[0];
  PET_KEYS.forEach(k => {
    if (k === 'care') S.care = S.care || {};
    else if (!Array.isArray(S[k])) S[k] = [];
  });
  return S.pets;
}
function capturePet() {
  if (!S.activePetId) return;
  S.store = S.store || {};
  const b = {};
  PET_KEYS.forEach(k => { b[k] = S[k]; });
  b.onboarded = S.onboarded;
  S.store[S.activePetId] = b;
}
function switchPet(id) {
  ensurePets();
  if (id === S.activePetId) return;
  capturePet();
  S.activePetId = id;
  S.pet = S.pets.find(p => p.id === id) || S.pets[0];
  const b = S.store[id] || {};
  PET_KEYS.forEach(k => { S[k] = b[k] !== undefined ? b[k] : (k === 'care' ? {} : []); });
  S.onboarded = true;
  S.route = 'today';
  render(); paintScan();
  toast((S.pet.name || '프로필') + ' 기록으로 바꿨습니다');
}
function addPet(name, species) {
  ensurePets(); capturePet();
  const id = 'p' + Date.now().toString(36);
  const pet = { id: id, name: name, species: species, breed: '', birth: '', weight: null, targetWeight: null,
    allergies: [], custom: [], conditions: [], careOff: [], walkSpeed: 4.2 };
  if (S.tomb) delete S.tomb['petk:' + hhPetKey(pet)];
  S.pets.push(pet);
  S.store[id] = {};
  S.activePetId = id; S.pet = pet;
  PET_KEYS.forEach(k => { S[k] = (k === 'care' ? {} : []); });
  S.route = 'profile'; S.onboarded = true;
  render(); paintScan(); toast(name + ' 프로필을 만들었습니다');
}
/* 프로필 켜고 끄기(2026-11-12): 함께 관리로 여러 아이가 보일 때, 내 화면에 보일 프로필만 고릅니다.
   끈 프로필은 지우지 않고 숨기기만 합니다(기록·함께 관리는 그대로). 설정은 내 계정에만 저장되고 상대에게는 영향이 없습니다. */
function petOn(p) { return !(S.petOff && p && S.petOff[p.id]); }
function visPets() { ensurePets(); const v = S.pets.filter(petOn); return v.length ? v : S.pets.slice(0, 1); }
window.PetVis = { on: petOn, list: visPets }; window.PetCare = { items: () => careItems() };
function petPicker() {
  ensurePets();
  const vis = visPets(), multi = S.pets.length > 1;
  openModal('<div class="pp">' +
    '<div class="pp-head"><div class="eyebrow">Profiles</div><h2>프로필 선택</h2>' +
    '<p>프로필마다 기록·알러지·접종이 따로 쌓입니다.</p></div>' +
    '<div class="pp-grid">' +
    vis.map(p =>
      '<button class="pp-card ' + (p.id === S.activePetId ? 'on' : '') + '" data-act="pet-switch" data-v="' + p.id + '">' +
        (p.id === S.activePetId ? '<span class="pp-badge">현재</span>' : '') +
        '<span class="pp-av">' + (ICON[p.species] || ICON.other) + '</span>' +
        '<span class="pp-nm">' + esc(p.name || '이름 없음') + '</span>' +
        '<span class="pp-mt">' + esc((SPECIES[p.species] || SPECIES.other).label) + (p.breed ? ' · ' + esc(p.breed) : '') + '</span>' +
      '</button>').join('') +
    '<button class="pp-card add" data-act="pet-add"><span class="pp-av">＋</span><span class="pp-nm">반려동물 추가</span><span class="pp-mt">새 프로필 만들기</span></button>' +
    '</div>' +
    (multi ? '<div class="pp-vis"><div class="pp-vis-h"><b>화면에 보이는 프로필</b><span>끄면 내 화면에서 숨기고, 그 아이의 투약 · 그루밍 알림도 받지 않습니다. 기록은 지워지지 않고, 함께 관리하는 분의 화면도 그대로입니다.</span></div>' +
      S.pets.map(p => { const on = petOn(p); return '<button type="button" class="pp-sw' + (on ? ' on' : '') + '" data-act="pet-vis" data-v="' + p.id + '" role="switch" aria-checked="' + on + '"><span class="pp-sw-n">' + esc(p.name || '이름 없음') + '</span><i aria-hidden="true"></i><em>' + (on ? '켬' : '끔') + '</em></button>'; }).join('') + '</div>' : '') +
    (S.pets.length > 1 ? '<div class="pp-foot"><button class="btn btn-line btn-sm" data-act="pet-del">‘' + esc(S.pet.name || '') + '’ 프로필 삭제</button></div>' : '') +
  '</div>');
}
function petAddForm() {
  openModal('<div class="pp"><div class="pp-head"><div class="eyebrow">New profile</div><h2>새 반려동물</h2><p>이름과 종류만 정하면 바로 시작할 수 있습니다.</p></div>' +
    '<div class="field"><label>이름</label><input class="input" id="npName" placeholder="예: ○○" maxlength="24"></div>' +
    '<div class="field" style="margin-top:12px"><label>종류</label><select class="select" id="npSpecies">' +
      rankByPop('species', Object.keys(SPECIES)).map(k => '<option value="' + k + '">' + SPECIES[k].label + '</option>').join('') +
    '</select></div>' +
    '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:20px">' +
      '<button class="btn btn-line" data-act="pet-picker">취소</button>' +
      '<button class="btn btn-primary" data-act="pet-add-save">만들기</button></div></div>', true);
}

/* ---------------- ui helpers ---------------- */
function toastBox() {   /* 알림 칸이 다른 스크립트로 비워졌을 때도 오류 없이(2026-11-28 운영 오류 기록) */
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.id = 'toast'; document.body.appendChild(t); }
  let x = $('#toastTx'); if (!x) { t.innerHTML = '<span class="dot"></span><span id="toastTx"></span>'; x = $('#toastTx'); }
  return [t, x];
}
function toast(msg, type = '') {
  const [t, x] = toastBox();
  x.textContent = msg;
  t.className = 'toast on ' + type;
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.className = 'toast ' + type, 2600);
}
/* 커뮤니티 정책 시행: 욕설·비방·위협은 등록 차단, 개인정보는 가려서 저장 (datasmith-guard.js) */
function guardText(texts) {
  if (!window.DS_GUARD) return { ok: true, values: texts, message: '' };
  const r = DS_GUARD.screen(texts);
  if (!r.ok) toast(r.message, 'warn');
  return r;
}
let _syncToastAt = 0;
function syncOkToast() {
  if (Date.now() - _syncToastAt < 2500) return;
  _syncToastAt = Date.now();
  /* v2.53: 저장 성공 안내는 띄우지 않습니다 — 실패했을 때만 안내(datasmith-saveguard.js) */
}
/* 저장 실패 안내(2026-11-29 대표 화면 지적 「실시간 저장에 실패했습니다 · Load failed」가 입력 중 화면 가운데를 가림):
   · 한 번 끊긴 것(다른 앱에 다녀오면 보내던 요청이 끊겨 「Load failed」)은 알리지 않고 다음 저장을 기다림 — 기록은 이 기기에 남아 있음.
   · 8초 넘게 사이를 두고 두 번 이어서 실패했을 때만 아래쪽에 한 줄 카드로. 통신 오류의 영어 원문은 보여 주지 않음 */
let _syncFailN = 0, _syncFailAt = 0;
function syncFailBanner(msg) {
  const now = Date.now(), net = /load failed|failed to fetch|networkerror|network request|aborted|timeout|offline/i.test(String(msg || ''));
  if (!_syncFailN || now - _syncFailAt > 8000) { _syncFailN++; _syncFailAt = now; }
  if (_syncFailN < 2) return;
  let el = $('#syncFail');
  if (!el) {
    el = document.createElement('div');
    el.id = 'syncFail';
    el.className = 'sync-fail';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.innerHTML = '<div class="sf-txt"><b>아직 서버에 저장하지 못했습니다</b>' +
    '<span>기록은 이 기기에 남아 있습니다. 연결되면 자동으로 저장합니다.</span>' +
    (msg && !net ? '<i>' + esc(String(msg)).slice(0, 120) + '</i>' : '') + '</div>' +
    '<div class="sf-btns"><button class="btn btn-sm sf-btn" data-act="sync-download">백업 파일 내려받기</button>' +
    '<button class="btn btn-sm sf-btn sf-ghost" data-act="sync-upload">백업 파일 불러오기</button></div>' +
    '<button type="button" class="sf-x" data-act="sync-fail-x" aria-label="닫기">✕</button>';
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), 15000);
}
function syncFailHide() {
  _syncFailN = 0;
  const el = $('#syncFail');
  if (el) el.classList.remove('on');
}
/* 백업(JSON) 구성: 계정에 쌓이는 모든 기록(S) + 이 기기에만 있는 데이터(산책 경로·위치 설정·인기 통계) + 산책 파티 사본.
   새 기능이 데이터를 쌓게 되면 여기에 반드시 추가합니다(운영 원칙 9). */
function buildBackup() {
  const out = Object.assign({}, S);
  try { if (window.WalkGps) { out.walkRoutes = window.WalkGps.exportRoutes(); out.walkImages = window.WalkGps.exportImages(); } } catch (e) {}
  try { out.deviceSettings = { walkGpsPref: window.WalkGps ? window.WalkGps.getPref() : null, pop: localStorage.getItem(POP_KEY) }; } catch (e) {}
  out.exportMeta = { app: 'Pet', version: window.DATASMITH_VERSION || '', at: new Date().toISOString() };
  const wp = (window.WalkParty && window.WalkParty.exportData) ? Promise.race([window.WalkParty.exportData(), new Promise(r => setTimeout(() => r(null), 6000))]).catch(() => null) : Promise.resolve(null);
  return wp.then(d => { if (d) out.walkPartyCopy = d; return out; });
}
function restoreDeviceExtras(obj) {
  try {
    if (obj.walkRoutes && window.WalkGps) window.WalkGps.importRoutes(obj.walkRoutes);
    if (obj.walkImages && window.WalkGps) window.WalkGps.importImages(obj.walkImages);
    const ds = obj.deviceSettings || {};
    if (window.WalkGps && (ds.walkGpsPref === 'on' || ds.walkGpsPref === 'off')) window.WalkGps.setPref(ds.walkGpsPref);
    if (typeof ds.pop === 'string' && ds.pop.length < 200000) { try { JSON.parse(ds.pop); localStorage.setItem(POP_KEY, ds.pop); } catch (e) {} }
  } catch (e) {}
  ['walkRoutes', 'walkImages', 'deviceSettings', 'exportMeta', 'walkPartyCopy'].forEach(k => { delete obj[k]; });
}
function importBackupJSON(file) {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const obj = JSON.parse(String(rd.result || ''));
        const keys = Object.keys(obj || {});
        if (!obj || typeof obj !== 'object' || Array.isArray(obj) || keys.length < 2) {
          toast('Pet 백업 파일이 아닙니다.'); return;
        }
        if (!confirm('불러온 내용으로 지금 기록을 덮어씁니다. 계속하시겠습니까?')) return;
        const keep = { accountId: S.accountId, user: S.user };
        restoreDeviceExtras(obj);
        S = obj; S.accountId = keep.accountId; S.user = keep.user;
        save();
        location.reload();
      } catch (e) { toast('파일을 읽지 못했어요: ' + ((e && e.message) || '')); }
    };
    rd.readAsText(file);
  }
  function downloadBackupJSON() {
  buildBackup().then(obj => {
    const d = new Date();
    const name = 'datasmith-pet-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
    try { localStorage.setItem('pet.bk.last', String(Date.now())); } catch (e) {}
    toast('백업 파일을 내려받았습니다');
  }).catch(() => toast('백업 파일을 내려받지 못했습니다'));
}
window.addEventListener('datasmith:pet-sync', function (e) {
  const d = (e && e.detail) || {};
  if (d.ok) { syncFailHide(); syncOkToast(); } else { syncFailBanner(d.error); }
});

/* 지금 이용자가 뭔가 입력·편집 중인지 — 열린 창, 포커스된 입력칸, 최근 10초 안의 입력 */
let _lastInputAt = 0;
['input', 'keydown', 'change', 'paste'].forEach(ev => document.addEventListener(ev, () => { _lastInputAt = Date.now(); }, true));
function userIsEditing() {
  try {
    const m = $('#modal'), sh = $('#sheet');
    if ((m && m.classList.contains('on')) || (sh && sh.classList.contains('on'))) return true;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    if (Date.now() - _lastInputAt < 10000) return true;
  } catch (e) {}
  return false;
}

/* 창에서 다른 창으로 갔다가 돌아오기(2026-11-25 대표 「타고>타고 들어가면 타고<타고로」): 창 안의 단추로 다른 창을 열면 지금 창을 노드째 쌓아 두고,
   그 창을 저장하거나 닫으면 쌓아 둔 창으로 돌아옵니다. 저장 · 닫기 · 삭제 · 이동 단추는 쌓지 않습니다. */
let _mStk = [], _mRet = false;
document.addEventListener('click', function (e) {
  const b = e.target && e.target.closest && e.target.closest('#modalIn [data-act]');
  _mRet = !!(b && (b.hasAttribute('data-ret') || !/close|save|del|remove|ok|done|confirm|commit|apply|route|step|next|prev|back|tab|toggle|pick|period|chip|sel|copy|clear|reset|undo|more|fold|sort|filter|page|share|dl|export|import|run|start|stop|end|finish|send/i.test(b.getAttribute('data-act') || '')));
  if (b) setTimeout(function () { _mRet = false; }, 0);
}, true);
function openModal(html, wide) {
  { const sh0 = $('#sheet'); if (sh0) sh0.className = 'sheet'; }   /* 아래에서 올라온 시트가 열려 있으면 먼저 닫아요(두 창이 겹쳐 보이지 않게) */
  const mi = $('#modalIn'), open = $('#modal').classList.contains('on');
  if (!open) _mStk = [];
  else if (_mRet) { const fr = document.createDocumentFragment(); while (mi.firstChild) fr.appendChild(mi.firstChild); _mStk.push({ fr: fr, wide: $('#modal').classList.contains('wide'), y: mi.scrollTop }); }
  _mRet = false;
  mi.innerHTML = html;
  $('#modal').className = 'modal on' + (wide ? ' wide' : '');
  $('#overlay').className = 'overlay on';
  document.body.style.overflow = 'hidden';
}
function closeModal(all) {
  const st = !all && _mStk.length ? _mStk.pop() : null;
  if (all) _mStk = [];
  if (st) { const mi = $('#modalIn'); mi.innerHTML = ''; mi.appendChild(st.fr); $('#modal').className = 'modal on' + (st.wide ? ' wide' : ''); mi.scrollTop = st.y || 0; return; }
  $('#modal').className = 'modal' + ($('#modal').classList.contains('wide') ? ' wide' : '');
  $('#overlay').className = 'overlay';
  document.body.style.overflow = '';
}
function openSheet(html) {
  { const m0 = $('#modal'); if (m0) m0.className = 'modal'; }
  $('#sheetIn').innerHTML = html;
  $('#sheet').className = 'sheet on';
  $('#overlay').className = 'overlay on';
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  $('#sheet').className = 'sheet';
  $('#overlay').className = 'overlay';
  document.body.style.overflow = '';
}

const NAV = [
  { k: 'today', label: '오늘', en: 'TODAY' },
  { k: 'health', label: '건강 기록', en: 'HEALTH' },
  { k: 'excreta', label: '배변 기록', en: 'POTTY' },
  { k: 'report', label: '건강 보고서', en: 'REPORT' },
  { k: 'visits', label: '내원 기록', en: 'VISITS' },
  { k: 'activity', label: '산책·활동', en: 'ACTIVITY' },
  { k: 'log', label: '급여', en: 'FEED' },
  { k: 'behavior', label: '행동', en: 'BEHAVIOR' },
  { k: 'scan', label: '성분 분석', en: 'SCAN' },
  { k: 'community', label: '커뮤니티', en: 'COMMUNITY' },
  { k: 'party', label: '산책 파티', en: 'PARTY' },
  { k: 'share', label: '함께 관리', en: 'SHARE' },
  { k: 'profile', label: '반려동물', en: 'PET' },
  { k: 'water', label: '음수량', en: 'WATER' },
  { k: 'meds', label: '투약', en: 'MEDS' },
  { k: 'groom', label: '그루밍', en: 'GROOM' },
  { k: 'train', label: '훈련', en: 'TRAIN' },
  { k: 'food', label: '급여·칼로리', en: 'FOOD' },
  { k: 'bulk', label: '일괄 관리', en: 'BULK' }
];

function renderRail() {
  S.logs = cleanLogs(S.logs, S.deletedLogKeys);
  const todayLogs = S.logs.filter(l => dkey(new Date(l.ts)) === dkey()).length;
  const due = (S.vax || []).filter(v => { try { return vaxStatus(v).state !== 'ok'; } catch (e) { return false; } }).length;
  const unread = (S.posts || []).filter(p => p.mine && !p.answers.length).length;
  const badge = {
    today: todayLogs || '',
    health: ((S.vax || []).length + (S.weights || []).length) || '',
    report: ((S.poops || []).length + (S.pees || []).length + (S.utests || []).length) || '',
    activity: (S.walks || []).length || '',
    log: cleanLogs(S.logs, S.deletedLogKeys).length, scan: (S.scans || []).length || '', community: unread || '',
    share: (S.members || []).length || '', profile: '',
    visits: (S.visits || []).length || ''
  };
  const NAV_IC = {"today": "M3 10.5 10 4l7 6.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1z", "health": "M3 10h3l2-4 3 8 2-4h4", "visits": "M4 4h12v12H4zM10 7v6M7 10h6", "excreta": "M10 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z", "activity": "M3 14l4-5 3 3 4-6 3 4", "log": "M3 10h14a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM7 6c0-1 1-1 1-2M12 6c0-1 1-1 1-2", "behavior": "M10 16.500c-3 0-5-1.700-5-3.800 0-2 2.200-3.700 5-3.700s5 1.700 5 3.700c0 2.100-2 3.800-5 3.800zM5.500 7.500a1.300 1.600 0 1 0 0-3.200 1.300 1.600 0 0 0 0 3.200zM14.500 7.500a1.300 1.600 0 1 0 0-3.200 1.300 1.600 0 0 0 0 3.200zM8.500 5a1.300 1.600 0 1 0 0-3.200A1.300 1.600 0 0 0 8.500 5zM11.500 5a1.300 1.600 0 1 0 0-3.200 1.300 1.600 0 0 0 0 3.200z", "water": "M10 3s5 5.5 5 9a5 5 0 0 1-10 0c0-3.5 5-9 5-9z", "meds": "M5.5 14.5l9-9a3 3 0 0 1 4.2 4.2l-9 9a3 3 0 0 1-4.2-4.2zM9.8 10.2l4.2 4.2", "train": "M10 2.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5L2.8 7.7l5-.6z", "groom": "M3 4h9a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 12 10H3a1.5 1.5 0 0 1-1.5-1.5v-3A1.5 1.5 0 0 1 3 4zM3.5 10v2M6 10v2M8.5 10v2M11 10v2M12.5 9l4.5 7.5", "report": "M4 16v-6m6 6V4m6 12v-4", "scan": "M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM13.5 13.5 17 17", "food": "M10 3c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1 1 2 2 2 0-2-1-3 0-6z", "community": "M4 5h12v8H9l-3 3v-3H4z", "party": "M6 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM14 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM1.5 16c0-2.8 2-4.5 4.5-4.5s4.5 1.7 4.5 4.5M9.5 16c0-2.8 2-4.5 4.5-4.5s4.5 1.7 4.5 4.5", "share": "M7.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 16c0-3 2.2-4.5 5-4.5s5 1.5 5 4.5M14 8.5a2 2 0 1 0 0-4M14.5 11.8c2 .3 3 1.6 3 4.2", "profile": "M10 16s-6-3.6-6-8a3.2 3.2 0 0 1 6-1.5A3.2 3.2 0 0 1 16 8c0 4.4-6 8-6 8z", "bulk": "M10 3l7 3.5-7 3.5-7-3.5zM3 10l7 3.5 7-3.5M3 13.5 10 17l7-3.5"};
  const navIcon = k => `<svg class="nav-ic" width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="${NAV_IC[k] || ''}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const NAV_GROUPS = [
    ['Overview', ['today']],
    ['Records', ['health', 'excreta', 'visits', 'activity', 'log', 'behavior', 'water', 'meds', 'groom', 'train']],
    ['Insight', ['report', 'scan', 'food']],
    ['Sharing', ['share']],   /* 2026-11-19 대표 지시: 커뮤니티 기능을 모두 내림(기록은 그대로 보관) — 커뮤니티 · 산책 파티 메뉴를 뺌, 함께 관리는 그대로 */
    ['System', ['profile', 'bulk']]
  ].filter(g => !(window.EW_CARE_LITE && g[0] === 'Sharing'));   /* 영어판 everwalk.app/care 에만 해당(EW_CARE_LITE) — 한국어판은 2026-11-17 대표 지시로 Pet 과 같은 항목을 모두 넣음. 예전: everwalk.app/care 에는 커뮤니티·산책 파티·함께 관리를 넣지 않음(2026-11-16 대표 지시) */
  const navBtn = n => `
    <button class="nav-item ${S.route === n.k ? 'on' : ''}" data-act="route" data-v="${n.k}">
      ${navIcon(n.k)}${n.label}
      ${(badge[n.k] || '') !== '' && badge[n.k] !== 0 ? `<span class="cnt">${badge[n.k]}</span>` : ''}
    </button>`;
  $('#railNav').innerHTML = NAV_GROUPS.map(([label, keys]) =>
    `<div class="nav-label">${label}</div>` + keys.map(k => NAV.find(n => n.k === k)).filter(Boolean).map(navBtn).join('')
  ).join('');
  const p = S.pet;
  $('#railPet').innerHTML = `
    <button class="pet-mini-btn" data-act="pet-picker" title="프로필 전환">
      <span class="av">${ICON[p.species] || ICON.other}</span>
      <span class="pm-txt"><span class="nm">${esc(p.name)}</span><span class="mt">${esc(sp().label)} · ${visPets().length}마리</span></span>
      <span class="pm-sw">⇄</span>
    </button>`;
  $('#mobileNav').innerHTML = ['today', 'health', 'activity', 'log', 'meds'].map(k => {
    const n = NAV.find(x => x.k === k);
    return `<button class="${S.route === k ? 'on' : ''}" data-act="route" data-v="${k}">
      <span style="font-size:11px;letter-spacing:-.02em">${n.label}</span><span class="dot"></span></button>`;
  }).join('');
}

function renderTopbar() {
  const n = NAV.find(x => x.k === S.route) || NAV[0];
  $('#tbTitle').innerHTML = `<span>${n.label}</span><span class="sep"></span><span class="sm">${n.en}</span>`;
  const d = new Date();
  $('#tbRight').innerHTML = `
    <button class="tb-btn tb-primary" data-act="scan-shortcut" title="성분 빠른 분석"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/></svg><span class="tb-lbl">성분 빠른 분석</span></button>
    <span class="tb-btn" style="pointer-events:none;font-family:var(--mono);font-size:11px">${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${DOW[d.getDay()]}</span>
    <button class="tb-avatar" data-act="pet-picker" title="프로필 전환">${esc((S.pet.name || 'P').slice(0, 1))}</button>`;
}

let lastRenderRoute = null;
/* 가족 건강 수첩 · 가족 소식(2026-11-27 대표 지시): 지금 고른 아이의 다가오는 접종(접종 이름 · 예정일)과 프로필 사진 작은 그림을 이 기기 안 요약(DS_CROSS)에 남깁니다.
   홈(/datasmith-family.js)이 읽습니다. 서버로 보내지 않습니다. 진료 내용 · 증상 · 약 이름은 넣지 않습니다. */
function petFamSnap() {
  if (!window.DS_CROSS || !DS_CROSS.hb || PREVIEW || !S || !S.pet) return;
  const id = S.activePetId || S.pet.id || 'p';
  /* 2026-11-28 대표 「왜 뜰 때도 있고 안 뜰 때도 있어」: 지금 고른 아이만 남기던 것을 모든 아이(다른 아이는 S.store 의 접종)로 — 어느 아이를 보고 나왔든 「오늘」에 같은 목록 */
  const one = (vax) => { const L = []; (vax || []).forEach(v => { try { const st = vaxStatus(v); if (st.days >= -30 && st.days <= 400) { const n = st.next, z = x => String(x).padStart(2, '0'); L.push({ d: n.getFullYear() + '-' + z(n.getMonth() + 1) + '-' + z(n.getDate()), k: 'vax', t: (v.name || '접종') }); } } catch (e) {} }); return L.sort((a, b) => a.d < b.d ? -1 : 1); };
  const pets = Array.isArray(S.pets) && S.pets.length ? S.pets : [S.pet];
  pets.forEach(p => { if (!p || !String(p.name || '').trim()) return; if (window.PetVis && !window.PetVis.on(p)) return; const pid = p.id || id; DS_CROSS.hb('pet', pid, one(pid === id ? S.vax : ((S.store || {})[pid] || {}).vax), p.name); });
  DS_CROSS.pics('pet', id, { pic: S.pet.photo || '' });
}
/* 홈 화면 위젯 요약(2026-11-25, datasmith-widget.js — 앱 안에서만): 지금 고른 아이의 오늘 밥 · 산책 · 대변 횟수와 다가오는 접종. 숫자 · 날짜 · 아이 이름 · 접종 이름만 */
function petWidgetSnap() {
  if (!window.DS_WIDGET) { if (!petWidgetSnap.w) { petWidgetSnap.w = 1; setTimeout(petWidgetSnap, 2000); } return; }
  if (!DS_WIDGET.on() || PREVIEW || !S || !S.onboarded || !S.pet) return;
  const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const today = x => { const d = new Date(x); return !isNaN(d) && d >= t0; };
  const meal = (S.logs || []).filter(l => today(l.ts) && /^(사료|습식|수제)$/.test(l.type || '사료')).length;
  const walk = (S.walks || []).filter(w => today(w.start || w.ts)).length;
  const poop = (S.poops || []).filter(p => today(p.ts)).length;
  const up = [];
  (S.vax || []).forEach(v => { try { const st = vaxStatus(v); if (st.days <= 60) up.push({ dd: st.days, t: (S.pet.name ? S.pet.name + ' ' : '') + v.name + ' 접종', go: 'pet' }); } catch (e) {} });
  up.sort((a, b) => a.dd - b.dd);
  const walkMin = Math.round((S.walks || []).filter(w => today(w.start || w.ts)).reduce((t, w) => t + (+w.durationMin || 0), 0));
  const n = ['logs', 'walks', 'poops', 'pees', 'waters', 'weights', 'grooms', 'medLogs'].reduce((t, k) => t + (S[k] || []).filter(x => today(x.ts || x.start || x.date)).length, 0);
  DS_WIDGET.put('pet', { name: S.pet.name || '', id: S.activePetId || '', meal, walk, poop, walkMin, n, up: up.slice(0, 3) });
}
function render() {
  try { if (window.PetDups) PetDups.later(); } catch (e) {}   /* 중복으로 보이는 기록 묻기(하루 한 번 · js/dups.js) */
  try { ensurePets(); } catch (e) {}
  const keepY = window.scrollY || 0, sameRoute = lastRenderRoute === S.route; lastRenderRoute = S.route;   // 저장·불러오기 뒤 다시 그려도 보던 자리를 지켜요(화면을 옮길 때만 맨 위로)
  try {
  if (['community', 'party'].indexOf(S.route) >= 0 || (window.EW_CARE_LITE && S.route === 'share')) S.route = 'today';   /* 2026-11-19 대표 지시: 커뮤니티 기능을 모두 내림(기록은 그대로 보관) */
  renderRail(); renderTopbar();
  const v = $('#view');
  if (S.route === 'today') v.innerHTML = petWg(viewToday());
  else if (S.route === 'health') v.innerHTML = (window.PetSoft && PetSoft.grToday ? PetSoft.grToday() : '') + viewHealth();   /* 2026-11-25 리디자인: 기록 탭 첫 화면 맨 위에 오늘 요약 · 타임라인 */
  else if (S.route === 'excreta') v.innerHTML = window.DS_PET_HEALTH ? window.DS_PET_HEALTH.viewExcreta() : '';
  else if (S.route === 'report') v.innerHTML = (window.PetSoft && PetSoft.grReport ? PetSoft.grReport() : '') + (window.PetCheckup ? PetCheckup.card() : '') + (window.DS_PET_HEALTH ? window.DS_PET_HEALTH.viewReport() : '') + (window.DS_PET_MEDS ? window.DS_PET_MEDS.reportHtml(30) : '');
  else if (S.route === 'visits') v.innerHTML = viewVisits();
  else if (S.route === 'activity') v.innerHTML = viewActivity();
  else if (S.route === 'share') v.innerHTML = viewShare();
  else if (S.route === 'log') v.innerHTML = viewLog();
  else if (S.route === 'behavior') v.innerHTML = viewBehavior();
  else if (S.route === 'scan') v.innerHTML = viewScan();
  else if (S.route === 'bulk') v.innerHTML = (window.DS_PET_BULK ? window.DS_PET_BULK.view() : '');
  else if (S.route === 'water') v.innerHTML = (window.DS_PET_INTAKE ? window.DS_PET_INTAKE.viewWater() : '');
  else if (S.route === 'meds') v.innerHTML = (window.DS_PET_MEDS ? window.DS_PET_MEDS.view() : '');
  else if (S.route === 'groom') v.innerHTML = (window.DS_PET_GROOM ? window.DS_PET_GROOM.view() : '');
  else if (S.route === 'train') v.innerHTML = (window.PetTrain ? window.PetTrain.view() : '');
  else if (S.route === 'food') v.innerHTML = (window.DS_PET_INTAKE ? window.DS_PET_INTAKE.viewFood() : '');
  else if (S.route === 'community') v.innerHTML = viewCommunity();
  else if (S.route === 'party') v.innerHTML = (window.WalkParty ? window.WalkParty.view() : '');
  else v.innerHTML = (window.PetSoft && PetSoft.grSet ? PetSoft.grSet() : '') + viewProfile() + (window.PetTrash ? PetTrash.card() : '');   /* 휴지통(2026-11-26) — 지운 기록이 있을 때만 */   /* 2026-11-25 리디자인: 설정 맨 위 그림 카드 */
  v.classList.remove('fade-in'); void v.offsetWidth; v.classList.add('fade-in');
  window.scrollTo({ top: sameRoute ? keepY : 0, behavior: 'instant' });
  try { petWidgetSnap(); } catch (e) {} try { petFamSnap(); } catch (e) {}
  if (window.WalkParty && document.getElementById('wpFeed')) window.WalkParty.mountFeed();
  if (window.WalkGps) window.WalkGps.tick();
  save();
  } catch (err) {
    const v = $('#view');
    if (v) v.innerHTML = '<div class="card card-pad" style="margin:20px 0"><h2 style="margin-bottom:8px">화면을 불러오지 못했습니다</h2><p class="tiny muted">' + esc(err && err.message ? err.message : String(err)) + '</p><button class="btn btn-primary btn-sm" style="margin-top:12px" data-act="reset-soft">화면 새로고침</button></div>';
    try { console.error(err); } catch (e) {}
  }
}

/* =========================================================
   VIEW · 오늘
   ========================================================= */
const logsOfDay = k => S.logs.filter(l => dkey(new Date(l.ts)) === k).sort((a, b) => new Date(b.ts) - new Date(a.ts));
const logTopLabel = l => { try { const r = analyzeIngredients(logIng(l) || l.name || ''); return r.hits[0] ? r.hits[0].label : null; } catch (e) { return null; } };

function exposedList(logs) {
  const m = {};
  (logs || []).forEach(l => {
    let an = null;
    try { an = analyzeIngredients(logIng(l) || l.name || ''); } catch (e) { return; }
    (an.hits || []).forEach(h => {
      const nm = h.petLabel || h.name;
      if (!nm) return;
      const r = m[nm] || (m[nm] = { name: nm, pct: 0, n: 0 });
      r.pct = Math.max(r.pct, h.pct);
      r.n++;
    });
  });
  return Object.values(m).sort((a, b) => b.pct - a.pct);
}

function heroHeadline() {
  const today = logsOfDay(dkey());
  const risky = today.filter(l => logRisk(l) >= 40);
  const name = esc(S.pet.name);
  if (!today.length) return `${name} · 오늘 <span class="hl">첫 끼니 전</span>`;
  const ex = exposedList(today);
  if (ex.length) {
    const names = ex.slice(0, 4).map(e => `<button class="hl sig hl-btn" data-act="scan-focus" data-v="${esc(e.name)}">${esc(e.name)}</button> ${e.n}회`).join(', ')
      + (ex.length > 4 ? ` 외 ${ex.length - 4}종` : '');
    return `${name} · 오늘 ${names}`;
  }
  return `${name} · 오늘 ${today.length}끼 · <span class="hl">알러지 성분 없음</span>`;
}

function careCard() {
  const k = dkey();
  const state = S.care[k] || {};
  const items = sp().care || [];
  const done = items.filter(i => state[i.k]).length;
  return `
  <div class="card">
    <div class="card-head">
      <h3>오늘의 케어</h3>
      <span class="tag g" style="margin-left:2px">${esc(sp().label)} 맞춤</span>
      <span class="side">${done}/${items.length}</span>
    </div>
    <div class="card-pad" style="padding-top:4px;padding-bottom:8px">
      ${items.map(i => `
        <div class="care-item ${state[i.k] ? 'done' : ''}" data-act="toggle-care" data-k="${i.k}" role="button" tabindex="0">
          <span class="cb ${state[i.k] ? 'on' : ''}"><svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.2 4.7 9 10 3"/></svg></span>
          <span class="cl">${esc(i.label)}</span>
          <span class="cm">${esc(i.hint || '')}</span>
        </div>`).join('')}
      ${sp().careNote ? `<div class="tiny" style="color:var(--ink-3);border-top:1px solid var(--line);margin-top:6px;padding-top:10px">${esc(sp().careNote)}</div>` : ''}
    </div>
  </div>`;
}

function chart7() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = daysAgo(i);
    const ls = logsOfDay(dkey(d));
    days.push({ d, n: ls.length, r: ls.filter(l => logRisk(l) >= 40).length });
  }
  const max = Math.max(3, ...days.map(x => x.n));
  return `
  <div class="card">
    <div class="card-head"><h3>최근 7일</h3><span class="side">급여 / 노출</span></div>
    <div class="card-pad" style="padding-bottom:14px">
      <div class="chart">
        ${days.map(x => `
          <div class="c">
            <div class="v">${x.n || ''}</div>
            <div class="bar" style="height:${Math.max(3, Math.round((x.n / max) * 62))}px">
              ${x.r ? `<i style="height:${Math.round((x.r / Math.max(1, x.n)) * 100)}%"></i>` : ''}
            </div>
            <div class="lbl">${DOW[x.d.getDay()]}</div>
          </div>`).join('')}
      </div>
      <div class="row" style="justify-content:space-between;margin-top:10px;font-size:10.5px;color:var(--ink-3)">
        <span class="row" style="gap:5px"><i style="width:8px;height:8px;background:var(--mint);border-radius:1px;display:inline-block"></i>급여</span>
        <span class="row" style="gap:5px"><i style="width:8px;height:8px;background:var(--signal);border-radius:1px;display:inline-block"></i>알러지 노출</span>
      </div>
    </div>
  </div>`;
}

/* 대시보드 위젯 칸(2026-11-28 대표 「대시보드 안 구성들 다 위젯화 · 큼직한 버튼 위주 · 반려동물은 너무 많아서 뭘 봐야 할지 모르겠다」):
   그린 화면 글에서 오늘 기록 · 오늘 할 일 · 최근 기록 · 살펴볼 것 · 알러지 · 분석을 떼어 두 칸씩 큰 단추로(datasmith-wg.js). 누르면 그 줄 아래에 원래 내용이 그대로 */
function petWg(h) {
  if (!window.DS_WG) return h;
  if (!petWg.on) { petWg.on = 1; DS_WG.on('pet', () => { if (S.route === 'today') render(); }); }
  const txt = (e, s) => { const x = e && (s ? e.querySelector(s) : e); return x ? String(x.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
  try {
    return DS_WG.fromHtml('pet', h, [
      { k: 'today', sel: 'section.sf-sum, div.sf-rows', one: false, t: '오늘 기록', i: 'paw', c: '#3C5A73', v: (L) => txt(L[0], '.sf-sb') || '0건', s: (L) => { const r = L[1] ? [].map.call(L[1].querySelectorAll('.sf-row'), b => String(b.getAttribute('aria-label') || '').split(' · ')[0]).filter(Boolean).slice(0, 3) : []; return r.join(' · '); } },
      { k: 'todo', sel: 'section.sf-todo', t: '오늘 할 일', i: 'note', c: '#5F6E1E', v: (L) => txt(L[0], 'h3 small'), s: () => '투약 · 밥 · 산책 체크' },
      { k: 'alerts', sel: '.pa-list, .alert.r', one: false, t: '살펴볼 것', i: 'spark', c: '#A8432F', hot: true, v: (L) => L.reduce((a, e) => a + (e.classList.contains('pa-list') ? e.querySelectorAll('.pa-row').length : 1), 0) + '건', s: (L) => txt(L[0], '.pa-tx b') || txt(L[0], 'b') },
      { k: 'recent', sel: 'section.sf-recent', t: '최근 기록', i: 'chart', c: '#8A6416', v: (L) => txt(L[0], 'h3 small') || '', s: () => '최근 3일 · 누르면 수정' },
      { k: 'al', sel: '.sf-chips', t: '알러지 주의', i: 'heart', c: '#8C4A5E', v: (L) => (txt(L[0], 'summary').match(/(\d+)개/) || ['', ''])[1] + '개', s: () => '민감도 높은 순' },
      { k: 'cost', sel: '.dsw-card', t: '이번 달 비용', i: 'card', c: '#A8432F', v: (L) => txt(L[0], '.dsw-tx b'), s: () => '이 아이를 위한 지출' },
      { k: 'groom', sel: 'section.sf-hero', drop: (L) => !String(L[0].textContent || '').trim(), t: '그루밍', i: 'spark', c: '#4F7A6A', v: (L) => (txt(L[0], '.tiny') ? '지남' : '확인'), s: (L) => txt(L[0], '.sf-med-h span') },
      { k: 'more', sel: 'details.sf-dmore', inner: true, t: '분석 · 체중 · 접종', i: 'chart', c: '#3F4F86', v: () => '보기', s: () => '7일 흐름 · 케어 · 투약' }
    ]);
  } catch (e) { return h; }
}
function viewToday() {
  const today = logsOfDay(dkey());
  const risky = today.filter(l => logRisk(l) >= 40);
  const al = petAllergens();
  const week = S.logs.filter(l => new Date(l.ts) >= daysAgo(7));
  const weekRisk = week.filter(l => logRisk(l) >= 40).length;
  const treatPct = week.length ? Math.round(week.filter(l => l.type === '간식').length / week.length * 100) : 0;
  const wToday = (S.walks || []).filter(w => dkey(new Date(w.start)) === dkey());
  const kmToday = wToday.reduce((s, w) => s + (w.distanceKm || 0), 0);
  const wWeek = (S.walks || []).filter(w => new Date(w.start) >= daysAgo(7));
  const kmWeek = wWeek.reduce((s, w) => s + (w.distanceKm || 0), 0);
  const vaxCare = [];
  (S.vax || []).forEach(v => {
    const h = (Date.now() - dparse(v.date).getTime()) / 36e5;
    if (h >= 0 && h < 48 && !vaxCare.some(o => o.title.indexOf(v.name) >= 0)) {
      vaxCare.push({ t: 'a', title: `오늘 ${v.name} 접종`, body: '접종 후 24시간은 격한 산책과 목욕을 피하고, 평소 사료량의 80% 정도로 나눠서 주시길 바랍니다.', route: 'health' });
    }
  });
  const ws = (S.weights || []).slice().sort((a, b) => dparse(b.date) - dparse(a.date));
  const curW = ws[0];
  const nx = vaxNext();
  const alerts = careAlerts();
  if (Array.isArray(alerts)) vaxCare.forEach(o => alerts.push(o));
  const vaxLabel = nx ? (nx.st.state === 'overdue' ? `+${-nx.st.days}일` : `${nx.st.days}일`) : '—';
  const actToday = (S.acts || []).filter(a => dkey(new Date(a.ts)) === dkey());

  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">${new Date().getFullYear()}.${pad(new Date().getMonth() + 1)}.${pad(new Date().getDate())} ${DOW[new Date().getDay()]}요일 · ${esc(S.pet.name)}</div>
      <h1>${heroHeadline()}</h1>
    </div>
    <div class="ph-right">
      <button class="btn btn-line" data-act="quick-menu">빠른 등록</button>
      <button class="btn btn-primary" data-act="quick-add">＋ 급여 기록</button>
    </div>
  </div>

  <div id="ds-qa-slot" data-ds-new="2026-11-19"></div>
  ${window.PetSoft ? window.PetSoft.guide() : ''}
  ${window.PetSoft ? window.PetSoft.hero() : ''}
  ${risky.length ? `<div class="alert r" style="margin-top:12px">
    <span class="ai">▲</span>
    <div><b>오늘 알러지 노출 ${risky.length}건.</b> ${exposedList(today).map(e => esc(e.name)).join(', ') || '위험 성분'}이(가) 든 기록이 있습니다.
    <span class="linkbtn" style="margin-left:4px" data-act="route" data-v="log">일지에서 보기</span></div>
  </div>` : ''}

  ${alerts.length ? `<div class="pa-list" role="list" aria-label="확인할 일">${alerts.map(a => `<button type="button" class="pa-row ${a.t}" role="listitem" data-act="route" data-v="${a.route}">
    <span class="pa-ic" aria-hidden="true">${a.t === 'r' ? '!' : 'i'}</span>
    <span class="pa-tx"><b>${esc(a.title)}</b><small>${a.body}</small></span><span class="pa-go" aria-hidden="true">›</span></button>`).join('')}</div>` : ''}
  ${(() => { const h = (window.DS_PET_HEALTH && window.DS_PET_HEALTH.homeCard()) || ''; return /class="alert r"/.test(h) ? h : ''; })()}
  ${(() => { /* 2026-11-23 UX 점검(「첫 화면은 핵심만 · 필요할 때 단계적으로」): 아래 분석 카드는 한 번에 접어 둡니다. 확인을 기다리는 알림은 위에 그대로 */ let o = false; try { o = localStorage.getItem('pet.fold.more') === '1'; } catch (e) {} return `<details class="sf-dmore" data-fold="more"${o ? ' open' : ''}><summary><span>분석 · 투약 · 칼로리 더 보기</span><i class="sf-chev" aria-hidden="true"></i></summary>`; })()}
  ${impactCard()}
  ${visitInsightCard()}
  ${(window.DS_PET_MEDS && window.DS_PET_MEDS.homeCard()) || ''}
  ${(() => { const h = (window.DS_PET_HEALTH && window.DS_PET_HEALTH.homeCard()) || ''; return /class="alert r"/.test(h) ? '' : h; })()}
  ${(window.DS_PET_INTAKE ? window.DS_PET_INTAKE.homeCards() : '')}

  <div class="hero">
    <div class="hero-main">
      <div class="eyebrow">오늘 상태</div>
      <div class="row wrap" style="margin-top:10px;gap:6px">
        ${(() => {   /* 알러지를 0%까지 전부 늘어놓아 칸 밖으로 넘치던 것(2026-11-20 대표 지적 「이거 뭔데」): 민감도 높은 순 5개만, 나머지는 개수만 — 전체는 프로필에서 */
          if (!al.length) return `<span class="tag n">등록된 알러지 없음</span>`;
          const top = al.map(a => ({ a, v: Number(allergyPct(a)) || 0 })).filter(x => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 5);
          const more = al.length - top.length;
          return top.map(x => `<button class="tag r tag-btn" data-act="scan-focus" data-v="${esc(x.a)}">${esc(x.a)} ${pctTag(x.a)}</button>`).join('')
            + (more > 0 ? `<button class="tag n tag-btn" data-act="route" data-v="profile">${top.length ? '기타 알러지 ' + more + '개' : '알러지 ' + more + '개 등록'}</button>` : '');
        })()}
        ${nx && nx.st.state !== 'overdue' ? `<span class="tag g">${esc(nx.v.name)} D-${nx.st.days}</span>` : ''}
      </div>
      <p class="lede">${risky.length
        ? (() => { const ex = exposedList(today); const nm = ex.map(e => esc(e.name)).join(', ') || '위험 성분'; return `오늘 기록에서 <b>${nm}</b>이(가) 있습니다. 48시간 동안 피부·배변을 지켜봐 주시길 바랍니다.`; })()
        : (() => {
            const ex2 = exposedList(today);
            if (ex2.length) {
              const nm = ex2.slice(0, 5).map(e => `<b>${esc(e.name)} ${e.n}회</b>`).join(', ');
              return `오늘 기록에서 ${nm}가 나왔습니다. 위험도는 낮게 나왔지만 48시간 동안 피부·배변을 지켜봐 주시길 바랍니다.`;
            }
            return `오늘 기록된 ${today.length}건 모두 등록한 알러지 성분과 겹치지 않습니다. 먹인 뒤 2시간 안에 가려워하거나 토하면 바로 기록해 주시길 바랍니다.`;
          })()}</p>
      <div class="row wrap" style="margin-top:12px;gap:8px">
        <button class="linkbtn" data-act="log-advice">내 기록 점검</button>
      </div>
    </div>
    <div class="hero-side">
      <div class="statline"><span class="k">최근 내원</span><span class="v">${(() => { const vs = visitStats(); return vs.last ? (vs.daysSince === 0 ? '오늘' : vs.daysSince + '일 전') : '—';   /* 「D-78」은 남은 날로 읽혀 지난 날을 「78일 전」으로(2026-11-20) */ })()}<small>${(() => { const vs = visitStats(); return vs.last ? esc(vs.last.hospital || '') : ''; })()}</small></span></div>
      <div class="statline"><span class="k">오늘 급여</span><span class="v">${today.length}<small>회</small></span></div>
      <div class="statline"><span class="k">오늘 산책</span><span class="v">${kmToday.toFixed(1)}<small>km</small></span></div>
      <div class="statline"><span class="k">현재 체중</span><span class="v">${curW ? curW.kg : '—'}<small>kg</small></span></div>
      ${nx && nx.st.state === 'overdue' ? '' : `<div class="statline"><span class="k">다음 접종</span><span class="v">${vaxLabel}</span></div>`}
      <div style="margin-top:6px;padding-top:10px">
        <div class="tiny" style="color:var(--ink-3);line-height:1.5">${esc(S.pet.name)} · ${esc(sp().label)} · ${esc(S.pet.breed || '품종 미입력')} · ${esc(String(S.pet.weight || '—'))}kg</div>
      </div>
    </div>
  </div>


  ${window.PetBehavior ? window.PetBehavior.homeCard() : ''}
  ${window.PetCorrelate ? window.PetCorrelate.card() : ''}
  ${window.DS_PET_TIMELINE ? window.DS_PET_TIMELINE.card() : ''}
  ${window.DS_PET_BREED ? window.DS_PET_BREED.card() : ''}

  <div class="dash-grid">
    <div>
      <div class="sec-head"><h2>오늘의 급여</h2><span class="rule"></span><span class="side"><b>${today.length}</b>건</span></div>
      <div class="card">
        ${today.length ? `<div class="ledger">${today.map(l => ledRow(l)).join('')}</div>` : `
          <div class="empty"><div class="ic">＋</div><p>아직 오늘 기록이 없습니다.<br>먹일 때마다 바로 남기면 알러지 패턴이 보입니다.</p>
            <button class="btn btn-primary btn-sm" style="margin-top:12px" data-act="quick-add">한 끼 기록</button></div>`}
        ${today.length ? `<div style="padding:10px 20px;border-top:1px solid var(--line)"><button class="linkbtn" data-act="quick-add">＋ 급여 추가</button></div>` : ''}
      </div>

      <div class="sec-head"><h2>오늘의 산책 · 외출</h2><span class="rule"></span><span class="side"><b>${kmToday.toFixed(1)}</b>km</span></div>
      <div class="card">
        ${(wToday.length || actToday.length) ? `<div style="padding:4px 18px">
          ${wToday.map(w => { const d = new Date(w.start); return `<div class="act-row" data-act="walk-open" data-v="${esc(w.id)}" role="button" tabindex="0" style="cursor:pointer">
            <div class="act-ic">${petIc('walk')}</div>
            <div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(w.place || '산책')}</div>
              <div class="tiny" style="color:var(--ink-3)">${hhmm(d)} · ${esc(w.by || '나')} · ${w.durationMin}분</div></div>
            <div class="mono" style="font-size:12.5px;font-weight:600">${w.distanceKm}km</div></div>`; }).join('')}
          ${actToday.map(a => `<div class="act-row" data-act="edit-act" data-v="${esc(a.id)}" role="button" tabindex="0" style="cursor:pointer">
            <div class="act-ic">${petIc(a.type)}</div>
            <div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(a.title)}</div>
              <div class="tiny" style="color:var(--ink-3)">${esc(a.place || '')}</div></div>
            <div class="mono" style="font-size:11px;color:var(--ink-3)">${a.durationMin}분</div></div>`).join('')}
        </div>` : `<div class="empty" style="padding:26px 20px"><p>오늘은 아직 산책 기록이 없습니다.<br>이번 주 ${wWeek.length}회 · ${kmWeek.toFixed(1)}km</p>
          <div class="row" style="justify-content:center;gap:6px;margin-top:10px"><button class="btn btn-primary btn-sm" data-act="walk-start">산책 시작</button>
          <button class="btn btn-line btn-sm" data-act="route" data-v="activity">전체 보기</button></div></div>`}
      </div>

      <div class="sec-head"><h2>오늘의 케어</h2><span class="rule"></span><span class="side">${esc(sp().en)}</span></div>
      ${careCard()}
    </div>
    <div>
      ${vaxMini()}
      <div style="height:12px"></div>
      ${weightMini()}
      <div class="sec-head"><h2>최근 7일</h2><span class="rule"></span></div>
      ${chart7()}
      <div style="height:12px"></div>
      ${shareMini()}
    </div>
  </div>
  </details>`;
}

function ledRow(l) {
  const d = new Date(l.ts);
  const hit = logIng(l) ? analyzeIngredients(logIng(l)) : null;
  const h = hit && hit.hits[0];
  return `
  <div class="led" data-act="toggle-led">
    <div class="t"><b>${hhmm(d)}</b></div>
    <div class="body">
      <div class="nm">${esc(l.name)}
        <span class="tag ${logRisk(l) >= 70 ? 'r' : logRisk(l) >= 40 ? 'a' : 'n'}">${l.type}</span>
        ${h ? `<span class="tag r" style="font-weight:500">${esc(h.label)} ${h.pct}%</span>` : ''}
      </div>
      <div class="meta">${l.brand ? `<span>${esc(l.brand)}</span><span class="d">/</span>` : ''}<span>${l.amount}${esc(l.unit)}</span>
      ${(l.reaction || []).length ? `<span class="d">/</span><span style="color:var(--signal);font-weight:500">반응 ${l.reaction.map(esc).join('·')}</span>` : ''}</div>
      ${l.note ? `<div class="note">${esc(l.note)}</div>` : ''}
      <div class="led-detail" style="display:none;margin-top:8px">
        ${l.ingredients ? `<div class="tiny" style="color:var(--ink-3);font-size:11px;line-height:1.7"><b style="color:var(--ink-2)">성분</b> · ${esc(l.ingredients)}</div>` : '<div class="tiny muted">성분 미입력</div>'}
        <div class="row" style="margin-top:8px;gap:6px">
          <button class="btn btn-line btn-sm" data-act="edit-log" data-id="${l.id}">수정</button>
          ${!l.foodId && !(S.foods || []).some(f => String(f.name || '').trim() === String(l.name || '').trim()) ? `<button class="btn btn-line btn-sm" data-iact="f-fromlog" data-v="${l.id}" data-ds-new="2026-11-23">사료/간식 등록</button>` : ''}
          <button class="btn btn-line btn-sm" data-act="del-log" data-id="${l.id}" style="color:var(--signal);border-color:#EFC9CD">삭제</button>
        </div>
      </div>
    </div>
    <div class="right">
      <span class="amt">${l.amount}${esc(l.unit)}</span>
      <span class="acts"><button class="icon-btn" data-act="edit-log" data-id="${l.id}" title="수정">✎</button></span>
    </div>
  </div>`;
}

/* =========================================================
   VIEW · 급여 일지
   ========================================================= */
let selDay = dkey();
let filterType = '전체';
let lastSavedId = null;

function dayStrip() {
  let h = '<div class="daystrip">';
  for (let i = 6; i >= 0; i--) {
    const d = daysAgo(i), k = dkey(d);
    const n = logsOfDay(k).length;
    h += `<button class="day ${k === selDay ? 'on' : ''} ${n ? 'has' : ''}" data-act="sel-day" data-k="${k}">
      <div class="dw">${DOW[d.getDay()]}</div><div class="dn">${d.getDate()}</div><div class="dt"></div></button>`;
  }
  return h + '</div>';
}

/* 행동 기록 화면 — 급여와 따로 둡니다(2026-11-13 대표 지시: 「급여·행동」을 둘로 나눔) */
function viewBehavior() {
  const B = window.PetBehavior; if (!B) return '';
  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Behavior · ${(S.behaviors || []).length} records</div>
      <h1>긁거나 핥는 모습을 본 그때 바로.</h1>
      <p class="ph-sub">단추 한 번으로 시각을 남기고, 부위와 정도를 고릅니다. 급여 기록과 함께 보아 의심되는 성분을 참고로 알려 드립니다.</p>
    </div>
  </div>
  ${B.quickRow()}
  ${B.homeCard()}
  <div class="row" style="gap:10px;margin-top:14px;flex-wrap:wrap"><button class="btn btn-line" data-bh="history">전체 기록 보기 ›</button></div>`;
}
function viewLog() {
  const all = logsOfDay(selDay);
  const list = filterType === '전체' ? all : all.filter(l => l.type === filterType);
  const week = S.logs.filter(l => new Date(l.ts) >= daysAgo(7));
  const treatPct = week.length ? Math.round(week.filter(l => l.type === '간식').length / week.length * 100) : 0;
  const riskN = week.filter(l => logRisk(l) >= 40).length;
  const types = ['전체', '사료', '간식', '습식', '수제', '영양제', '약'];
  const recent = [];
  S.logs.slice().sort((a, b) => new Date(b.ts) - new Date(a.ts)).forEach(l => {
    if (!recent.find(r => r.name === l.name) && recent.length < 5) recent.push(l);
  });
  const dd = new Date(selDay);

  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Feeding log · ${S.logs.length} records</div>
      <h1>먹인 건 그때그때 바로.</h1>
      <p class="ph-sub">한 끼에 두 번만 누르면 됩니다. 반응과 성분은 상세 입력에 남겨 두시길 바랍니다.</p>
    </div>
    <div class="ph-right"><button class="btn btn-primary" data-act="quick-add">＋ 한 끼 기록</button></div>
  </div>

  <div class="stat-tiles st3" style="margin-bottom:14px">
    <div class="tile"><div class="k">최근 7일 급여</div><div class="v">${week.length}<small>건</small></div><div class="d">하루 평균 ${(week.length / 7).toFixed(1)}건</div></div>
    <div class="tile"><div class="k">간식 비중</div><div class="v" style="color:${treatPct > 20 ? 'var(--amber)' : 'var(--ink)'}">${treatPct}<small>%</small></div><div class="d">10% 이하 권장</div></div>
    <div class="tile"><div class="k">알러지 노출</div><div class="v" style="color:${riskN ? 'var(--signal)' : 'var(--ok)'}">${riskN}<small>건</small></div><div class="d">최근 7일</div></div>
  </div>

  <div class="card card-pad" style="padding:16px 18px 14px;margin-bottom:16px">
    <div class="row" style="gap:8px;flex-wrap:nowrap">
      <input class="input" id="quickInput" placeholder="급여한 음식 이름 · Enter로 기록" style="height:42px;flex:1 1 auto;min-width:0" enterkeyhint="done">
      <details class="dsq" style="align-self:center"><summary aria-label="설명 보기">?</summary><div>전에 기록한 이름이면 그때의 종류·양·브랜드로 바로 기록하고, 처음 기록하는 이름이면 종류와 양을 고르는 창이 열립니다.</div></details>
      <button class="btn btn-primary" style="height:42px;flex:none;white-space:nowrap" data-act="quick-save">기록</button>
    </div>

    <div class="quick-chips" style="margin-top:10px">
      <span class="tiny muted" style="white-space:nowrap;padding-top:6px">자주 급여한 음식</span>
      ${recent.map(l => `<button class="qc" data-act="chip-save" data-id="${l.id}">
        ${logRisk(l) >= 40 ? '<span class="r"></span>' : ''}${esc(l.name)}</button>`).join('')}
      <button class="qc" data-act="quick-add" style="border-style:dashed">＋ 직접 입력</button>
    </div>
  </div>

  <div class="row" style="justify-content:space-between;margin-bottom:10px;gap:12px;flex-wrap:wrap">
    ${dayStrip()}
  </div>

  <div class="card">
    <div class="card-head">
      <h3>${dd.getMonth() + 1}월 ${dd.getDate()}일 ${DOW[dd.getDay()]}요일</h3>
      <span class="side">${all.length}건 · ${all.reduce((s, l) => s + (l.type === '간식' ? 0 : 1), 0)}끼</span>
    </div>
    <div style="padding:10px 16px;border-bottom:1px solid var(--line)" class="row wrap">
      ${types.map(t => `<button class="chip sm ${filterType === t ? 'on' : ''}" data-act="filter" data-v="${t}">${t}</button>`).join('')}
    </div>
    ${list.length ? `<div class="ledger">${list.map(l => ledRow(l)).join('')}</div>` : `
      <div class="empty"><div class="ic">＋</div><p>${filterType === '전체' ? '이 날의 기록이 없습니다.' : esc(filterType) + ' 기록이 없습니다.'}<br>급여하자마자 기록해 두면 패턴이 보입니다.</p>
      <button class="btn btn-line btn-sm" style="margin-top:12px" data-act="quick-add">기록 추가</button></div>`}
  </div>

  <div style="margin-top:14px" class="row" style="gap:8px">
    <button class="btn btn-line btn-sm" data-act="log-advice">내 기록 점검</button>
    <button class="btn btn-line btn-sm" data-act="export">기록 내보내기</button>
  </div>`;
}

/* ---------------- 로그 입력 시트 ---------------- */
let sheetType = '사료';
function logSheet(preset) {
  const p = preset || {};
  /* 최근에 준 목록(2026-11-27 대표 「아직도 한 번 더 눌러야 등록한 것들이 뜬다」): 기록을 불러오는 중에 창이 열렸으면, 불러온 뒤 저절로 다시 그림(4초까지) */
  if (!p.edit) { let n = 0; const t = setInterval(() => { const rc = $('#ql-recent'); if (!rc || ++n > 16) return clearInterval(t); const h = recentFeedHtml(sheetType); if (rc.innerHTML !== h) rc.innerHTML = h; }, 250); }
  const edit = p.edit || null;
  sheetType = p.type || (edit ? edit.type : '사료');
  /* 양 · 단위는 같은 종류로 마지막에 준 것부터(2026-11-28 — 약 「1」이 사료 양으로 들어가던 문제), 없으면 마지막 기록 */
  const nowL = Date.now() + 60000, logsT = S.logs.filter(l => !(new Date(l.ts) > nowL)).sort((a, b) => new Date(b.ts) - new Date(a.ts)), lastLog = logsT.find(l => (l.type || '사료') === sheetType && l.amount != null) || logsT[0];
  const amt = p.amount != null ? p.amount : (edit ? edit.amount : (lastLog ? lastLog.amount : 40));
  const unit = p.unit || (edit ? edit.unit : (lastLog ? lastLog.unit : 'g'));
  const nm = p.name || (edit ? edit.name : '');
  const rvals = p.reaction || (edit ? edit.reaction : []);

  openSheet(`
  <div class="sheet-grab"></div>
  <div class="sheet-head">
    <div class="t">${edit ? '기록 수정' : '급여 기록'}</div>
    <span class="now">${hhmm()}</span>
    <button class="icon-btn" style="margin-left:2px" data-act="close-sheet">✕</button>
  </div>
  <div class="sheet-body">
    ${!edit ? `<div id="ql-recent" style="margin-bottom:12px">${recentFeedHtml(sheetType)}</div>` : ''}
    <input type="hidden" id="ql-edit" value="${edit ? edit.id : ''}">
    <input type="hidden" id="ql-type-val" value="${esc(sheetType)}">
    <div class="field">
      <label>급여 항목</label>
      <input class="input" id="ql-name" placeholder="예: ○○사료 알러지 케어" value="${esc(nm)}" autocomplete="off">
    </div>
    <div class="field" style="margin-top:12px">
      <label>종류</label>
      <div class="seg" id="ql-seg" style="flex-wrap:wrap">
        ${['사료', '간식', '습식', '수제', '영양제', '약'].map(t => `<button class="${t === sheetType ? 'on' : ''}" data-act="set-type" data-v="${t}">${t}</button>`).join('')}
      </div>
    </div>
    <div class="grid2" style="margin-top:12px">
      <div class="field">
        <label>양</label>
        <div class="row" style="gap:6px">
          <div class="stepper">
            <button data-act="step" data-d="-1">−</button>
            <input id="ql-amt" value="${amt}" inputmode="decimal"${p.amount == null && !edit ? ' data-auto="1"' : ''} oninput="this.removeAttribute('data-auto')">
            <button data-act="step" data-d="1">＋</button>
          </div>
          <select class="select" id="ql-unit" style="width:78px;padding-left:10px">
            ${['g', 'ml', '개', '스푼', '캡슐'].map(u => `<option ${u === unit ? 'selected' : ''}>${u}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field">
        <label>날짜 · 시간</label>
        <input class="input" type="datetime-local" id="ql-time" value="${edit ? dtLocal(new Date(edit.ts)) : dtLocal(new Date())}" style="font-family:var(--mono)">
      </div>
    </div>

    <button class="linkbtn" style="margin-top:14px;display:inline-block" data-act="toggle-detail">＋ 상세 입력 (브랜드 · 성분 · 반응)</button>
    ${!edit ? `<button class="linkbtn" style="margin-top:10px;display:block" data-act="feed-ai-toggle" data-ds-new="2026-11-24">＋ AI 명령어로 사료 · 간식 등록</button>
    <div id="ql-ai" style="display:none;margin-top:10px;padding:14px;border:1px solid var(--line);border-radius:14px">
      <p class="tiny" style="margin:0 0 10px;color:var(--ink-2);line-height:1.6">봉투 · 성분표 사진과 명령어를 AI 도구에 넣고, 돌려받은 결과를 붙여 넣습니다.</p>
      <div class="chip-wrap"><button class="chip" data-act="feed-ai-copy">명령어 복사</button></div>
      <textarea class="textarea" id="ql-ai-paste" placeholder='AI가 돌려준 결과를 여기에 붙여 넣습니다' style="min-height:80px;margin-top:10px;font-family:var(--mono);font-size:12px"></textarea>
      <button class="btn btn-line btn-sm" style="margin-top:8px" data-act="feed-ai-read">결과 읽기</button>
      <div id="ql-ai-prev"></div>
      <p class="tiny" style="margin:10px 0 0;color:var(--ink-3);line-height:1.6">복사한 명령어와 올린 자료는 가록이 아니라 내가 고른 AI 서비스로 보내지며, 그 서비스의 정책을 따릅니다.</p>
    </div>` : ''}
    <div id="ql-detail" style="display:${edit || p.ingredients ? 'block' : 'none'};margin-top:12px">
      <div class="grid2">
        <div class="field"><label>브랜드</label><input class="input" id="ql-brand" placeholder="예: ○○사료" value="${esc(edit ? edit.brand : (p.brand || ''))}"></div>
        <div class="field"><label>반응</label>
          <div class="chip-wrap" style="gap:5px">
            ${['없음', '가려움', '구토', '설사', '발진'].map(r => `<button class="chip sm rchip ${rvals.includes(r) ? 'on' : ''}" data-v="${r}">${r}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="field" style="margin-top:12px">
        <label>성분 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 붙여넣으면 알러지를 자동으로 확인합니다</span></label>
        <textarea class="textarea" id="ql-ing" placeholder="옥수수전분,가수분해닭고기(닭간),피칸껍질..." style="min-height:70px;font-family:var(--mono);font-size:12px">${esc(edit ? edit.ingredients : (p.ingredients || ''))}</textarea>
      </div>
      <div class="field" style="margin-top:12px">
        <label>메모</label>
        <input class="input" id="ql-note" placeholder="예: 산책 후 급여, 귀 뒤 발진" value="${esc(edit ? edit.note : '')}">
      </div>
    </div>
  </div>
  <div class="sheet-foot">
    <button class="btn btn-line" data-act="close-sheet">취소</button>
    <button class="btn btn-primary" style="flex:1" data-act="save-log">${edit ? '수정 저장' : '기록하기'}</button>
  </div>`);
  setTimeout(() => { const el = $('#ql-name'); if (el && !nm) el.focus(); }, 260);
}

/* 급여 기록 창 — 「최근 준 ○○」(2026-11-23 대표 지적 「최근 급여한 간식 목록이 없네」): 고른 종류의 최근 기록 이름을 8개까지, 종류를 바꾸면 함께 바뀜 */
function recentFeedHtml(type) {
  const seen = {}, list = [];
  const nowT = Date.now() + 60000;
  (S.logs || []).slice().sort((a, b) => new Date(b.ts) - new Date(a.ts)).forEach(l => {
    if ((l.type || '사료') !== type || !l.name || new Date(l.ts) > nowT) return;   /* 앞으로의 시각으로 적은 기록은 「최근에 준」에서 뺌(2026-11-28) */
    const k = String(l.name).trim(); if (seen[k] || list.length >= 8) return; seen[k] = 1; list.push(l);
  });
  /* 등록한 사료 · 간식(2026-11-24): 아직 준 적 없는 것도 바로 고르게 — 같은 종류만, 이미 최근 목록에 있는 이름은 뺌 */
  const ft = feedToFood(type), reg = (S.foods || []).filter(f => f.name && f.type === ft && !seen[String(f.name).trim()]).slice(0, 8);
  const regHtml = reg.length ? `<div class="tiny" style="color:var(--ink-3);margin:${list.length ? 10 : 0}px 0 6px">등록한 ${esc(type)}</div><div class="quick-chips">` + reg.map(f => `<button class="qc" data-act="fill-food" data-v="${esc(f.id)}">${esc(f.name)}</button>`).join('') + '</div>' : '';
  if (!list.length) return regHtml || `<div class="tiny" style="color:var(--ink-3)">최근에 준 ${esc(type)} 기록이 아직 없습니다. 한 번 기록하면 여기에서 바로 고를 수 있습니다.</div>`;
  return `<div class="tiny" style="color:var(--ink-3);margin-bottom:6px">최근에 준 ${esc(type)}</div><div class="quick-chips">`
    + list.map(l => `<button class="qc" data-act="fill" data-id="${l.id}">${logRisk(l) >= 40 ? '<span class="r"></span>' : ''}${esc(l.name)}</button>`).join('') + '</div>' + regHtml;
}

/* 급여 기록 창 — AI 명령어로 사료 · 간식 등록(2026-11-23 대표 지시 「새로 등록하기 위해서 AI 명령어로 등록」, 2026-11-24 대표 「이거 AI 명령어로 사료 등록 아니야?」로 급여 기록 → 사료 정보 등록으로 바꿈).
   봉투 · 성분표 사진에서 사료 정보(이름 · 제조사 · 종류 · 원재료 · 총중량 · 칼로리)를 받아 미리 보기로 보여 주고, 이용자가 「등록」을 눌러야 「사료 정보」(S.foods)에 더함.
   이미 같은 이름이 있으면 더하지 않고(고치지도 않음), 등록 뒤에는 첫 사료를 이 창에 채워 급여량만 넣고 「기록하기」를 누르면 되게 함. 급여 기록은 저절로 만들지 않음. */
const FEED_TYPES = ['사료', '간식', '습식', '수제', '영양제', '약'], FEED_UNITS = ['g', 'ml', '개', '스푼', '캡슐'];
const feedToFood = t => t === '습식' ? '습식' : (t === '간식' || t === '수제') ? '간식' : t === '사료' ? '건식' : '기타';
const foodToFeed = (t, cur) => t === '건식' ? '사료' : t === '습식' ? '습식' : t === '간식' ? '간식' : cur;
let feedAiRows = [];
function feedAiPrompt(type) {
  return [
    '반려동물 사료 · 간식의 포장 정보를 정리해 주시길 바랍니다.',
    '함께 올린 사진 · 성분표 · 상품 페이지에 적힌 것만 옮기고, 적혀 있지 않은 칸은 짐작하지 말고 비워 두시길 바랍니다.',
    '',
    '[출력] 설명 없이 JSON 배열 하나만 출력합니다. 상품 하나가 한 줄입니다.',
    '[칸]',
    '- 이름: 상품 이름 (필수. 포장에 적힌 그대로)',
    '- 종류: 건식 / 습식 / 간식 / 기타 가운데 하나 (모르면 「' + feedToFood(type) + '」)',
    '- 제조사: 포장에 적힌 회사 · 브랜드 이름 (없으면 비움)',
    '- 원재료: 원재료명을 적힌 순서 그대로 쉼표로 이어서 (괄호 속 함량 표기도 그대로, 없으면 비움)',
    '- 총중량: 포장 전체 무게, g 숫자만 (kg이면 g으로 바꿔서, 없으면 비움)',
    '- 칼로리: 1kg당 칼로리, kcal/kg 숫자만 (100g당이면 10을 곱해서, 없으면 비움)',
    '- 수분: 수분 함량 %, 숫자만 (없으면 비움)',
    '',
    '[예시] [{"이름":"(예시) 닭고기 사료","종류":"건식","제조사":"","원재료":"닭고기, 현미, 귀리","총중량":2000,"칼로리":3800,"수분":10}]',
    '',
    '[주의] 이름 · 전화번호 · 주소 같은 개인정보는 넣지 않습니다.'
  ].join('\n');
}
function feedAiRead() {
  const txt = ($('#ql-ai-paste') || {}).value || '';
  const B = window.DS_PET_BULK;
  const parsed = B && B.parseInput ? B.parseInput(txt) : { objects: [] };
  const pick = (o, ks) => { for (const k of ks) if (o[k] != null && String(o[k]).trim() !== '') return String(o[k]).trim(); return ''; };
  const num = v => { const x = Number(String(v || '').replace(/[^\d.]/g, '')); return x > 0 ? x : 0; };
  const seen = {};
  feedAiRows = (parsed.objects || []).map(o => {
    const name = pick(o, ['이름', '상품명', '사료명', '급여항목', 'name']);
    if (!name || seen[name]) return null; seen[name] = 1;
    let type = pick(o, ['종류', 'type']); if (['건식', '습식', '간식', '기타'].indexOf(type) < 0) type = FEED_TYPES.indexOf(type) >= 0 ? feedToFood(type) : feedToFood(sheetType);
    const tg = num(pick(o, ['총중량', 'totalG', '중량'])), kk = num(pick(o, ['칼로리', 'kcal', 'kcal/kg'])), mo = pick(o, ['수분', 'moisture']).replace(/[^\d.]/g, '');
    const pg = kk ? Math.round(kk / 1000 * 100) / 100 : 0;   /* 칼로리는 1kg당 — 총중량이 비어 있어도 1g당 칼로리는 셈(2026-11-29) */
    return { name, maker: pick(o, ['제조사', '브랜드', 'brand', 'maker']), type, ingredients: pick(o, ['원재료', '원재료명', '성분', 'ingredients']), totalG: tg, totalKcal: tg && kk ? Math.round(tg * kk / 1000) : 0, perG: pg, moisture: mo !== '' && Number(mo) <= 100 ? Number(mo) : null,
      _have: (S.foods || []).some(f => String(f.name || '').trim() === name) };
  }).filter(Boolean);
  const box = $('#ql-ai-prev'); if (!box) return;
  if (!feedAiRows.length) { box.innerHTML = '<p class="tiny" style="margin:10px 0 0;color:var(--warn,var(--ink-2))">읽을 수 있는 사료 정보가 없습니다. AI가 돌려준 결과를 그대로 붙여 넣었는지 확인해 주시길 바랍니다.</p>'; return; }
  const n = feedAiRows.filter(r => r.perG && !r._have).length;
  box.innerHTML = '<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px">'
    + feedAiRows.map((r, i) => `<label style="display:flex;gap:10px;align-items:flex-start;padding:6px 0;font-size:13px;line-height:1.5"><input type="checkbox" data-fa="${i}" ${r.perG && !r._have ? 'checked' : 'disabled'} style="margin-top:3px;accent-color:var(--ink)"><span><b>${esc(r.name)}</b> · ${esc(r.type)}${r.maker ? ' · ' + esc(r.maker) : ''}`
      + `<br><span style="font-size:12px;color:var(--ink-3)">${r._have ? '이미 등록한 사료입니다' : r.perG ? '1g당 ' + r.perG + 'kcal' + (r.totalG ? ' · 총 ' + Number(r.totalG).toLocaleString('ko-KR') + 'g' : '') : '칼로리가 없어 등록하지 않습니다'}</span>`
      + (r.ingredients ? feedAiHits(r.ingredients) : '') + '</span></label>').join('')
    + `<button class="btn btn-primary" style="width:100%;margin-top:10px" data-act="feed-ai-save">${n ? '등록하고 이 창에 채우기 (' + n + '개)' : '이 창에 채우기'}</button></div>`;
}
function feedAiHits(ing) {
  let an = null; try { an = analyzeIngredients(ing); } catch (e) { return ''; }
  if (!an || !an.hits || !an.hits.length) return '<br><span style="font-size:12px;color:var(--ink-2)">알러지 목록과 겹치는 원재료가 없습니다</span>';
  return '<br><span style="font-size:12px;color:var(--warn,var(--ink))"><b>알러지 목록과 겹침</b> · ' + an.hits.slice(0, 4).map(h => esc(h.label)).join(' · ') + (an.hits.length > 4 ? ' 외 ' + (an.hits.length - 4) + '개' : '') + '</span>';
}
function feedAiSave() {
  if (!feedAiRows.length) return;
  const picks = $$('#ql-ai-prev [data-fa]').filter(b => b.checked && !b.disabled).map(b => feedAiRows[+b.dataset.fa]).filter(Boolean);
  let nf = 0; S.foods = S.foods || [];
  picks.forEach(r => { if (S.foods.some(f => String(f.name || '').trim() === r.name)) return; const f = Object.assign({ id: uid() }, r); delete f._have; f.memo = ''; S.foods.push(f); nf++; });
  const first = picks[0] || feedAiRows[0];
  if (nf) save();
  /* 첫 사료를 이 창에 채움 — 급여 기록은 이용자가 양을 넣고 「기록하기」를 눌러야 저장 */
  logSheet({ name: first.name, type: foodToFeed(first.type, sheetType), brand: first.maker, ingredients: first.ingredients, unit: 'g' });
  feedAiRows = [];
  toast(nf ? '사료 정보 ' + nf + '개를 등록했습니다. 양을 넣고 「기록하기」를 누르시길 바랍니다' : '이 창에 채웠습니다. 양을 넣고 「기록하기」를 누르시길 바랍니다');
}

function humanError(m) {
  const s = String(m || '');
  if (/invalid_code/.test(s)) return '없는 코드입니다. 다시 확인해 주시길 바랍니다.';
  if (/own_code/.test(s)) return '내 계정 코드입니다.';
  if (/no_pet/.test(s)) return '상대 계정에 등록된 반려동물이 없습니다. 상대가 앱에서 반려동물을 만든 뒤 다시 시도해 주시길 바랍니다.';
  if (/no_selection/.test(s)) return '선택한 반려동물이 없습니다. 1마리 이상 골라 주시길 바랍니다.';
  if (/not_authenticated/.test(s)) return '로그인 시간이 지났습니다. 다시 로그인해 주시길 바랍니다.';
  if (/Failed to fetch|NetworkError/.test(s)) return '연결이 불안정합니다. 네트워크 상태를 확인해 주시길 바랍니다.';
  return '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.';
}

function dtLocal(d){const p=function(n){return String(n).padStart(2,'0')};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());}

function saveLogFromSheet() {
  const name = ($('#ql-name').value || '').trim();
  if (!name) { toast('급여한 음식을 먼저 입력해 주시길 바랍니다'); $('#ql-name').focus(); return; }
  const type = $('#ql-type-val').value || '사료';
  const amount = Number($('#ql-amt').value) || 0;
  const unit = $('#ql-unit').value;
  const brand = ($('#ql-brand') ? $('#ql-brand').value : '').trim();
  const ingredients = ($('#ql-ing') ? $('#ql-ing').value : '').trim();
  const note = ($('#ql-note') ? $('#ql-note').value : '').trim();
  const reaction = $$('.rchip.on').map(b => b.dataset.v).filter(r => r !== '없음');
  const reactionFinal = reaction.length ? reaction : ($('.rchip.on') ? ['없음'] : []);
  const tv = ($('#ql-time').value || '').trim();
  let d;
  const dm = tv.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (dm) d = new Date(+dm[1], +dm[2] - 1, +dm[3], +dm[4], +dm[5], 0, 0);
  else { const t2 = hhmm().split(':').map(Number); d = new Date(); d.setHours(t2[0] || 0, t2[1] || 0, 0, 0); }
  const editId = $('#ql-edit').value;
  let ingredients2 = ingredients, brand2 = brand;
  if (!editId && !ingredients) { const kn = knownIng(name); if (kn) { ingredients2 = kn.ingredients; brand2 = brand || kn.brand; } }
  const an = analyzeIngredients(ingredients2 || name);
  const risk = ingredients2 ? an.pct : Math.round(an.pct * 0.9);

  if (editId) {
    const l = S.logs.find(x => x.id === editId);
    if (l) Object.assign(l, { name, type, amount, unit, brand, ingredients, note, reaction: reactionFinal, risk, ts: d.toISOString() });
  } else {
    const rec = { id: uid(), ts: d.toISOString(), type, name, brand: brand2, amount, unit, ingredients: ingredients2, note, reaction: reactionFinal, risk };
    try { if (window.DS_PET_INTAKE) window.DS_PET_INTAKE.linkLog(rec); } catch (eLnk) {}
    S.logs.push(rec); lastSavedId = rec.id;
  }
  closeSheet(); render();
  if (risk >= 40) {
    const lab = an.hits[0] ? an.hits[0].label : '알러지 성분';
    toastUndo(`기록했습니다 · ${lab} ${risk}% 노출 가능`, true);
  } else {
    toastUndo(`기록했습니다 · ${name} ${amount}${unit}`, false);
  }
}

function toastUndo(msg, risky) {
  const [t, x] = toastBox();
  x.innerHTML = `<span class="tm">${esc(msg)}</span>${lastSavedId ? '<button type="button" class="tu" data-act="undo-log">되돌리기</button>' : ''}`;
  t.className = 'toast on' + (risky ? ' sig' : '');
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.className = 'toast' + (risky ? ' sig' : ''), 3200);
}

/* 한 번 넣은 원재료는 다시 묻지 않음(2026-11-23 대표 「처음 먹이는 사료만 한 번 입력」): 같은 이름의 가장 최근 기록 · 사료 정보에 원재료가 있으면 그대로 씀 */
function knownIng(name) {
  const k = String(name || '').trim(); if (!k) return null;
  const f = (S.foods || []).filter(x => String(x.name || '').trim() === k && x.ingredients)[0];   /* 사료 목록의 성분이 기준 */
  if (f) return { ingredients: f.ingredients, brand: f.maker || '' };
  const l = (S.logs || []).filter(x => String(x.name || '').trim() === k && x.ingredients).sort((a, b) => new Date(b.ts) - new Date(a.ts))[0];
  return l ? { ingredients: l.ingredients, brand: l.brand || '' } : null;
}
/* 2026-11-26 대표 「사료 목록에 입력한 성분이 모든 기록의 성분 기준」: 기록의 성분은 연결된 사료(foodId) → 같은 이름의 사료 → 그 기록에 적은 성분 순으로 봅니다.
   위험도도 저장된 값이 아니라 지금 알러지 목록 · 사료 성분으로 그때그때 셉니다(기록 자체는 바꾸지 않음 — 알러지 · 성분을 고치면 지난 기록 표시도 같이 맞춰짐). */
function foodOf(l) {
  if (!l) return null; const fs = S.foods || [];
  return (l.foodId && fs.find(f => f.id === l.foodId && String(f.ingredients || '').trim())) || fs.find(f => String(f.name || '').trim() === String(l.name || '').trim() && String(f.ingredients || '').trim()) || null;
}
function logIng(l) { const f = foodOf(l); return f ? f.ingredients : (l && l.ingredients) || ''; }
let _riskSig = '', _riskMemo = {};
function logRisk(l) {
  if (!l) return 0;
  const sig = JSON.stringify([petAllergens(), S.pet && S.pet.allergyPct || {}]);
  if (sig !== _riskSig) { _riskSig = sig; _riskMemo = {}; }
  const ing = logIng(l), key = (ing ? 'i:' + ing : 'n:' + (l.name || ''));
  if (_riskMemo[key] == null) { try { const an = analyzeIngredients(ing || l.name || ''); _riskMemo[key] = ing ? an.pct : Math.round(an.pct * 0.9); } catch (e) { _riskMemo[key] = Number(l.risk) || 0; } }
  return _riskMemo[key];
}
function quickSave(name, type, amount, unit, ingredients, brand) {
  if (!ingredients) { const kn = knownIng(name); if (kn) { ingredients = kn.ingredients; brand = brand || kn.brand; } }
  const an = analyzeIngredients(ingredients || name);
  const rec = {
    id: uid(), ts: new Date().toISOString(), type: type || '사료', name,
    brand: brand || '', amount: amount || 0, unit: unit || 'g',
    ingredients: ingredients || '', reaction: [], note: '',
    risk: ingredients ? an.pct : Math.round(an.pct * 0.9)
  };
  S.logs.push(rec); lastSavedId = rec.id; render();
  if (rec.risk >= 40) toastUndo(`기록 · ${an.hits[0] ? an.hits[0].label : '알러지'} ${rec.risk}%`, true);
  else toastUndo(`기록했습니다 · ${name}`, false);
}

/* =========================================================
   VIEW · 성분 분석
   ========================================================= */
const SAMPLE = '옥수수전분,가수분해닭고기(닭간),가수분해닭고기,피칸껍질,분말셀룰로오스,아마씨,건조사탕무박,천연착향료(가수분해닭고기향),대두유,건조감귤박,제이인산칼슘,젖산,코코넛오일,어유,탄산칼슘,크랜베리,글리세릴모노스테아레이트,DL-메치오닌,염화칼륨,가공소금,비타민류합제(비타민E,비타민C),L-트립토판,염화콜린,미량광물질류합제(황산제일철,산화아연),산화마그네슘,d-토코페롤(혼합형),천연착향료,베타카로틴';
let scanState = null;
let scanText = SAMPLE;
let scanFoodId = null;   /* 저장한 사료를 눌러 분석한 경우 그 사료(2026-11-26 대표 「어떤 사료 기준인지 안 보인다 · 저장한 사료를 눌러 분석」) */
/* 2026-11-28 대표 「사료뿐 아니라 간식 등 먹일 것은 다 볼 수 있게」: 등록한 사료 + 급여 기록에 남은 간식 · 습식 · 수제 · 영양제 · 약(이름별 하나, 최근 원재료 우선). 기록은 바꾸지 않음 */
function scanFoods() {
  const L = (S.foods || []).filter(f => f && String(f.name || '').trim()), seen = {};
  L.forEach(f => { seen[String(f.name).trim()] = 1; });
  const logs = (S.logs || []).filter(l => l && l.name && l.type && l.type !== '물').slice().sort((a, b) => (String(b.ts) > String(a.ts) ? 1 : -1));
  logs.forEach(l => { const nm = String(l.name).trim(); if (!nm || seen[nm]) { const ex = L.find(x => x._log && x.name === nm); if (ex && !ex.ingredients && l.ingredients) ex.ingredients = l.ingredients; return; } seen[nm] = 1;
    L.push({ id: 'log:' + nm, name: nm, type: l.type, ingredients: l.ingredients || '', _log: 1 }); });
  return L;
}
function scanSrcLabel() {
  const t0 = String(scanText || '').trim();
  const f = (scanFoodId && scanFoods().find(x => x.id === scanFoodId && String(x.ingredients || '').trim() === t0)) || (t0 && scanFoods().find(x => String(x.ingredients || '').trim() === t0));
  if (f) return { food: f, t: f.name };
  return { food: null, t: String(scanText || '').trim() === SAMPLE.trim() ? '예시 성분표' : '직접 넣은 성분표' };
}
function scanFoodsHTML() {
  const fs = scanFoods(); if (!fs.length) return '';
  const cur = scanSrcLabel().food;
  /* 2026-11-26 대표 「%를 미리 볼 수 있게 시각화」: 사료마다 위험도를 미리 계산해 막대 + 숫자로(누르면 자세히) — 높은 순 */
  const rows = fs.map(f => { const ing = String(f.ingredients || '').trim(); let r = null; if (ing) { try { r = analyzeIngredients(ing); } catch (e) {} } return { f, r }; })
    .sort((a, b) => (b.r ? b.r.pct : -1) - (a.r ? a.r.pct : -1));
  return `<div class="scan-foods"><div class="scf-h"><b>먹인 것으로 분석</b><span>사료 · 간식 · 영양제 · ${esc(S.pet.name)}의 알러지 기준 · 누르면 자세히</span></div><div class="scf-l">`
    + rows.map(({ f, r }) => {
      const on = cur && cur.id === f.id, pct = r ? r.pct : 0, col = r ? r.lv.color : 'var(--line-2,var(--line))';
      return '<button type="button" class="scf-c' + (on ? ' on' : '') + (r ? '' : ' no') + '" data-act="scan-food" data-v="' + esc(f.id) + '" style="--c:' + col + '">'
        + '<span class="scf-n">' + (f._log || f.type ? '<small style="font-size:11px;font-weight:700;opacity:.7;margin-right:6px">' + esc(f._log ? f.type : ({ 건식: '사료', 습식: '습식', 간식: '간식', 기타: '기타' }[f.type] || '사료')) + '</small>' : '') + esc(f.name) + '</span>'
        + (r ? '<span class="scf-p"><b>' + pct + '</b>%</span><span class="scf-bar" aria-hidden="true"><i style="width:' + Math.max(pct, 2) + '%"></i></span><small class="scf-lv">' + esc(r.lv.label) + (r.hits.length ? ' · 겹치는 성분 ' + r.hits.length + '개' : '') + '</small>'
          : '<small class="scf-lv">원재료 없음 · 누르면 붙여 넣기</small>') + '</button>';
    }).join('')
    + '</div></div>';
}

let SCAN_FOCUS = null;
function focusAliases(name) {
  const set = new Set([name]);
  const key = MEMBER_KEY[name];
  if (key && ALLERGENS[key]) {
    (ALLERGENS[key].keys || []).forEach(k => set.add(k));
    if (ALLERGENS[key].label) set.add(ALLERGENS[key].label);
  }
  return [...set].filter(Boolean).sort((a, b) => b.length - a.length);
}
function highlightTerms(text, aliases) {
  let out = esc(String(text || ''));
  aliases.forEach(a => {
    const safe = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try { out = out.replace(new RegExp('(' + safe + ')', 'gi'), '<mark>$1</mark>'); } catch (e) {}
  });
  return out;
}
function scanFocusHTML() {
  if (!SCAN_FOCUS) return '';
  const aliases = focusAliases(SCAN_FOCUS);
  const lines = String(scanText || '').split(/\n/).filter(l => l.trim());
  const hitLines = lines.filter(l => aliases.some(a => l.toLowerCase().includes(a.toLowerCase())));
  const total = lines.length;
  return `<div class="focus-box" id="scanFocusBox">
    <div class="focus-head">
      <span class="focus-k">검색</span>
      <b>${esc(SCAN_FOCUS)}</b>
      <span class="focus-c">${hitLines.length ? hitLines.length + '개 항목 일치' : '일치 항목 없음'}</span>
      <button class="focus-x" data-act="scan-focus-clear" title="닫기">✕</button>
    </div>
    ${hitLines.length
      ? `<div class="focus-body">${hitLines.map(l => `<div class="focus-line">${highlightTerms(l, aliases)}</div>`).join('')}</div>`
      : `<div class="focus-body"><p class="focus-empty">${total ? '붙여넣은 성분표에 이 단어(또는 비슷한 표기)가 없습니다.' : '성분표를 붙여넣으면 ‘' + esc(SCAN_FOCUS) + '’ 관련 항목을 보여 드립니다.'}</p></div>`}
    <div class="focus-foot">인식 표기 · ${aliases.slice(0, 6).map(a => `<span class="focus-alias">${esc(a)}</span>`).join('')}</div>
  </div>`;
}

function viewScan() {
  const al = petAllergens();
  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Ingredient scan</div>
      <h1>성분표를 붙여넣으면,<br>내 아이 기준으로 읽어 드립니다.</h1>
    </div>
    <div class="ph-right"><span class="tag line">${esc(S.pet.name)} 기준</span></div>
  </div>

  <div class="scan-grid">
    <div>
      ${scanFoodsHTML() ? '<div class="card card-pad" style="padding:16px;margin-bottom:14px">' + scanFoodsHTML() + '</div>' : ''}
      <div class="card card-pad" style="padding:16px">
        <div class="scf-h scn-h"><b>새 성분표 분석</b><span>등록하지 않은 사료 · 간식을 붙여 넣어 봅니다</span></div>
        <details class="scan-guide">
          <summary class="sg-h" style="cursor:pointer;list-style:none"><b>사진으로 성분표 읽기 ›</b><span>3단계</span></summary>
          <ol class="sg-steps">
            <li><i>1</i><span>사료 봉투의 <b>원재료 목록</b>을 사진으로 찍습니다.</span></li>
            <li><i>2</i><span>AI 도구에 사진을 올리고 <b>아래 문구</b>를 그대로 보냅니다.</span></li>
            <li><i>3</i><span>나온 답변을 <b>성분표 칸에 붙여넣고</b> 분석합니다.</span></li>
          </ol>
          <div class="sg-prompt">
            <textarea id="scanAiPrompt" readonly rows="3">첨부한 사료 봉투 사진에서 원재료명만 순서대로 뽑아 주시길 바랍니다.
설명, 인사말, 번호 없이 쉼표로 구분한 한 줄로만 출력해 주시길 바랍니다.
예: 닭고기, 옥수수, 밀, 대두박, 닭지방, 비타민E</textarea>
            <button class="btn btn-line btn-sm" data-act="copy-scan-prompt">문구 복사</button>
          </div>
        </details>
        <div class="paste-box">
          <textarea class="textarea" id="ingText" spellcheck="false" placeholder="사료 봉투 원재료명 입력 · 쉼표·줄바꿈 모두 인식">${esc(scanText)}</textarea>
          <div class="paste-foot">
            <span class="mono" id="ingCount">${scanText.length}자</span>
            <span class="mono" style="color:var(--line-2)">|</span>
            <span class="mono" id="ingItems">${scanText.split(/[,，、\n]/).filter(s => s.trim()).length}개 항목</span>
            <div style="margin-left:auto;display:flex;gap:6px">
              <button class="btn btn-line btn-sm" data-act="sample">예시</button>
              <button class="btn btn-line btn-sm" data-act="clear">삭제</button>
              <button class="btn btn-primary btn-sm" data-act="analyze">분석하기</button>
            </div>
          </div>
        </div>
      </div>
      ${scanFocusHTML()}
      <div id="scanResult" style="margin-top:14px"></div>
    </div>

    <div>
      <div class="card">
        ${(() => { const pos = al.map(a => ({ n: a, v: allergyPct(a) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v), neg = al.length - pos.length;
          return `<div class="card-head"><h3>분석 기준 <details class="dsq"><summary aria-label="설명 보기">?</summary><div>등록된 알러지와 일치하는 성분, 교차 반응이 알려진 성분, 가수분해 · 정제 유지 같은 가공 형태를 함께 계산합니다. 0%(검사 음성)인 항목은 분석에서 뺍니다.<br>계산 순서: ① 원료명을 쉼표 · 괄호 단위로 나눔 ② 알러지 사전(동의어 60여 개)과 대조 ③ 표기 순서 · 가공 형태 · 교차 반응 가중 ④ 성분별 확률을 더해 종합 위험도 산출</div></details></h3><span class="side">반응 있음 ${pos.length}개${neg ? ' · 음성 ' + neg + '개 제외' : ''}</span></div>
        <div class="card-pad" style="padding:14px 16px">
          <div class="chip-wrap">
            ${pos.length ? pos.slice(0, 8).map(x => `<button class="tag r tag-btn" data-ae="focus" data-v="${esc(x.n)}">${esc(x.n)} ${x.v}%</button>`).join('') + (pos.length > 8 ? `<button class="tag n tag-btn" data-ae="open">외 ${pos.length - 8}개 ›</button>` : '') : `<span class="tag n">${al.length ? '반응 있는 알러지가 없습니다' : '등록한 알러지가 없습니다'}</span>`}
          </div>
          <button class="btn btn-primary btn-sm btn-block" data-ae="open" style="margin-top:12px" data-ds-new="2026-11-26">알러지 추가 · 수정</button>`; })()}
        </div>
      </div>
      <div class="alert a" style="margin-top:12px">
        <span class="ai">!</span>
        <div>이 결과는 <b>참고용 추정치</b>입니다. 진단과 처방은 수의사와 상담해 주시길 바랍니다.</div>
      </div>
    </div>
  </div>`;
}

/* 가수분해 원료 안내 — 알러지 일치 성분 중 「가수분해」 표기가 있으면 단백질별로 설명합니다 */
function hydroCard(res) {
  const m = new Map();
  (res.hits || []).forEach(h => {
    if (!h.hydro) return;
    const k = (h.key || h.label) + '|' + h.kind;
    const cur = m.get(k);
    if (!cur || h.pct > cur.pct) m.set(k, h);
  });
  if (!m.size) return '';
  const rows = [...m.values()].sort((a, b) => b.pct - a.pct).map(h => {
    const lv = hydroLevel(h.kind);
    const raw = Math.min(98, Math.round(h.pct / (h.formF || 1)));
    const note = (typeof HYDRO_NOTES !== 'undefined' && HYDRO_NOTES[h.key]) || `${h.label} 단백질을 잘게 쪼갠 원료입니다.`;
    /* 2026-11-26 시안 정리: 문장 대신 「가수분해 전 → 반영」 막대 두 줄, 설명은 「자세히」 안으로 */
    const bar = (v, c) => `<i style="flex:1;height:8px;border-radius:8px;background:var(--line);overflow:hidden;display:block"><u style="display:block;height:100%;width:${Math.max(3, Math.min(100, v))}%;background:${c};border-radius:8px"></u></i>`;
    return `<div style="padding:12px 0;border-top:1px solid var(--line)">
      <div class="row" style="justify-content:space-between;gap:8px;align-items:center">
        <div style="font-size:13px;font-weight:600">가수분해 ${esc(h.label)} <span class="tiny muted">· ${esc(h.raw)}</span></div>
        <span class="tag a" style="font-size:10px;white-space:nowrap">${lv.label}</span>
      </div>
      <div class="hyb"><span>가수분해 전</span>${bar(raw, 'var(--ink-3)')}<b>${raw}%</b></div>
      <div class="hyb"><span>반영</span>${bar(h.pct, 'var(--signal)')}<b style="color:var(--signal)">${h.pct}%</b></div>
      <details class="hyd"><summary>자세히</summary><div class="tiny" style="line-height:1.65;color:var(--ink-2)"><b>위험도</b> — ${esc(lv.text)}<br><b>이 원료는</b> — ${esc(note)}</div></details></div>`;
  }).join('');
  return `<div style="padding:0 22px 14px">
    <div class="eyebrow" style="margin-bottom:6px;display:flex;align-items:center;gap:6px">가수분해 원료 안내 <details class="dsq"><summary aria-label="설명 보기">?</summary><div>가수분해 원료는 단백질을 효소 등으로 아주 잘게 쪼갠 것(보통 1만 달톤 이하)이라 면역계가 알러지 원인으로 알아보기 어려워 <b>반응할 가능성이 낮아집니다.</b> 다만 분해 정도가 제품마다 달라 <b>완전히 막지는 못하고</b>, 아주 민감한 아이는 반응할 수 있습니다. 또 삼투압이 높아져 <b>일시적으로 구토·설사</b>가 날 수 있고, 같은 사료의 다른 원료(탄수화물·첨가물)가 원인일 수도 있어서 전체 성분표를 함께 확인해 주시길 바랍니다.</div></details></div>
    ${rows}
    <div class="tiny muted" style="margin-top:6px">참고용 안내입니다. 수의사의 진단·처방을 대신하지 않습니다.</div>
  </div>`;
}

function scanResultHTML(res, text) {
  const lv = res.lv;
  const hitN = res.hits.length;
  const gmap = new Map();
  res.hits.forEach(h => {
    const k = (h.key || h.label) + '|' + h.kind;
    if (!gmap.has(k)) gmap.set(k, Object.assign({}, h, { nums: [h.num], count: 1, maxPct: h.pct }));
    else { const g = gmap.get(k); g.nums.push(h.num); g.count++; g.maxPct = Math.max(g.maxPct, h.pct); }
  });
  const groups = [...gmap.values()].sort((a, b) => b.maxPct - a.maxPct);
  /* 2026-11-26: 문장은 겹친 종류(같은 성분 · 비슷한 성분)를 세어 고릅니다 — 예전엔 위험도 %만 보고 「같은 성분은 없지만」이라고 해 아래 「일치 성분」 목록과 어긋났음 */
  const dirN = groups.filter(g => g.kind !== 'cross').length, crsN = groups.filter(g => g.kind === 'cross').length;
  const sentence = dirN
    ? `등록한 알러지와 같은 성분이 <b>${dirN}개</b>${crsN ? `, 비슷하게 반응할 수 있는 성분이 <b>${crsN}개</b>` : ''} 있습니다. ${res.pct >= 40 ? '먹이기 전에 <b>수의사와 상의해 보시길 바랍니다.</b>' : '민감도가 낮은 항목이라 위험도는 낮게 계산됩니다. 먹인 뒤 잘 지켜봐 주시길 바랍니다.'}`
    : crsN
      ? `같은 성분은 없지만 비슷하게 반응할 수 있는 성분이 <b>${crsN}개</b> 있습니다. 먹인 뒤 잘 지켜봐 주시길 바랍니다.`
      : `등록한 알러지와 겹치는 성분은 없습니다. 다만 처음 먹는 단백질은 조금씩 먹여 보시길 바랍니다.`;

  return `
  <div class="card fade-in" style="overflow:hidden">
    <div style="padding:20px 22px 18px;border-bottom:1px solid var(--line)">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div><div class="eyebrow">분석 결과 · ${res.total}개 항목</div><div class="scan-src">${scanSrcLabel().food ? '사료 ' : ''}<b>${esc(scanSrcLabel().t)}</b> 기준</div></div>
        <div class="row" style="gap:6px">
          <span class="tag ${res.pct >= 70 ? 'r' : res.pct >= 40 ? 'a' : res.pct >= 15 ? 'a' : 'g'}">${lv.label}</span>
        </div>
      </div>
      <div class="score-row" style="margin-top:12px">
        <div class="score-big" style="color:${lv.color}">${res.pct}<small>%</small></div>
        <div class="score-meta">
          <div style="font-size:13px;font-weight:600;letter-spacing:-.02em;line-height:1.5;max-width:34ch">${sentence}</div>
          <div class="tiny" style="color:var(--ink-3)">${esc(petI(S.pet.name))}의 등록 알러지 ${petAllergens().length}개 기준</div>
        </div>
      </div>
      <div class="gauge">
        <div class="fill" style="width:${res.pct}%;background:${lv.color}"></div>
        <div class="ticks"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="pin" style="left:${res.pct}%"></div>
      </div>
      <div class="gauge-scale"><span>0 없음</span><span>15 비슷함</span><span>40 겹침</span><span>70 같은 성분</span><span>100</span></div>
    </div>

    <div style="padding:18px 22px">
      <div class="row" style="justify-content:space-between;margin-bottom:10px">
        <div class="eyebrow">원료 표기</div>
        <div class="tiny muted">형광 표시 = 내 알러지 연관 · 성분을 누르면 알러지 추가 · 수정</div>
      </div>
      <div class="label-sheet">
        <div class="ls-head"><span class="t">Ingredient list</span><span class="t">${res.total} items</span></div>
        <div class="items">${res.tokens.map((t, i) => t.hit
          ? `<button type="button" class="ing hit tap ${t.hit.pct >= 70 ? 'hi' : ''}" data-ae="focus" data-v="${esc(t.hit.petLabel)}" title="${esc(t.hit.petLabel)} 민감도 바꾸기">${esc(t.raw)}<sup>${t.hit.num}</sup></button>`
          : `<button type="button" class="ing safe tap" data-ae="scanadd" data-v="${esc(String(t.raw).replace(/[0-9.]+\s*%/g, '').trim())}" title="알러지로 추가">${esc(t.raw)}</button>`).join(', ')}</div>
        <div class="foot">家.LOG · SCAN ENGINE v1 · REFERENCE ONLY</div>
      </div>
      <div class="row wrap" style="gap:14px;margin-top:9px;font-size:10.5px;color:var(--ink-3)">
        <span class="row" style="gap:5px"><i style="width:16px;height:9px;background:#FBC9CD;display:inline-block;border-radius:1px"></i>같은 성분 · 위험도 70% 이상</span>
        <span class="row" style="gap:5px"><i style="width:16px;height:9px;background:var(--highlight);display:inline-block;border-radius:1px"></i>그 외 연관 성분</span>
      </div>
    </div>

    ${hydroCard(res)}
    ${res.hits.length ? `
    <div style="padding:0 22px 18px">
      <div class="eyebrow" style="margin-bottom:4px">일치 성분 ${groups.length}개</div>
      <div class="match-list">
        ${groups.map(g => `
          <div class="match">
            <div class="idx">${String(g.nums[0]).padStart(2, '0') + (g.nums.length > 1 ? '<small class="idx-more">+' + (g.nums.length - 1) + '</small>' : '')}</div>
            <div>
              <div class="what">${esc(g.label)}
                ${g.kind === 'cross' ? `<span class="tag a" style="margin-left:4px;font-size:9.5px">비슷한 반응</span>` : ''}
                ${g.maxPct >= 70 ? `<span class="tag r" style="margin-left:4px;font-size:9.5px">같은 성분</span>` : ''}
                ${g.hydro ? `<span class="tag g" style="margin-left:4px;font-size:9.5px">가수분해</span>` : ''}
                ${g.count > 1 ? `<span class="mono" style="margin-left:6px;font-size:10px;color:var(--ink-3);font-weight:400">${g.count}회 표기</span>` : ''}
              </div>
              <div class="why">
                ${g.kind === 'cross'
                  ? `등록한 알러지 <b>${esc(g.petLabel)}</b>${gwa(g.petLabel)} 비슷하게 반응할 수 있는 <b>${esc(g.label)}</b> 성분입니다.`
                  : `등록한 알러지 <b>${esc(g.petLabel)}</b>${gwa(g.petLabel)} 같습니다.`}
                ${g.formNote ? ' · ' + esc(g.formNote) : ''}
              </div>
              <div class="bar-mini"><i style="width:${g.maxPct}%"></i></div>
            </div>
            <div class="pct">${g.maxPct}<small>%</small><button type="button" class="linkbtn" data-ae="focus" data-v="${esc(g.petLabel)}" style="display:block;font-size:11px;margin-top:4px">민감도 ${allergyPct(g.petLabel)}% ›</button></div>
          </div>`).join('')}
      </div>
      ${res.unknown ? `<div class="tiny" style="color:var(--ink-3);margin-top:10px">나머지 ${res.unknown}개 성분은 등록한 알러지와 관련이 낮습니다.</div>` : ''}
    </div>` : ''}

    <div style="padding:14px 22px;border-top:1px solid var(--line);background:#FAFBF7;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      ${!scanSrcLabel().food && String(scanText || '').trim() !== SAMPLE.trim() ? '<button class="btn btn-primary btn-sm" data-act="scan-newfood">사료로 등록하기</button><button class="btn btn-line btn-sm" data-act="use-scan">급여 기록만</button>' : '<button class="btn btn-primary btn-sm" data-act="use-scan">이 성분표로 급여 기록</button>'}
      <span class="tiny muted" style="margin-left:auto">${new Date().toLocaleDateString('ko-KR').replace(/\. /g, '.').replace(/\.$/, '')} 분석</span>
    </div>
  </div>`;
}

function runScan(text, silent) {
  const src = (text != null ? text : ($('#ingText') ? $('#ingText').value : scanText) || '').trim();
  if (!src) { toast('성분표를 먼저 붙여넣어 주시길 바랍니다'); return; }
  if (!petAllergens().length) { toast('먼저 반려동물의 알러지를 등록해 주시길 바랍니다'); }
  scanText = src;
  const res = analyzeIngredients(src);
  scanState = res;
  const box = $('#scanResult');
  if (box) box.innerHTML = scanResultHTML(res, src);
  S.scans.push({ ts: new Date().toISOString(), pct: res.pct, hits: res.hits.length, food: scanSrcLabel().food ? scanSrcLabel().t : '', title: (scanSrcLabel().food ? scanSrcLabel().t + ' · ' : '') + (res.hits.length ? res.hits[0].label + ' 외 ' + (res.hits.length - 1) + '개' : '일치 없음') });
  S.scans = S.scans.slice(-8);
  save(); renderRail();
  if (!silent) toast(res.pct >= 40 ? `위험도 ${res.pct}%(참고용) · 먹이기 전에 수의사와 상의해 보시길 바랍니다` : `성분표를 확인했습니다 · 위험도 ${res.pct}%`, res.pct >= 40 ? 'sig' : '');
}

/* =========================================================
   VIEW · 커뮤니티
   ========================================================= */
let commTab = '전체';
const COMM_TABS = ['전체', '같은 종 아이', '질문', '후기'];

function computeSnapshot() {
  const week = S.logs.filter(l => new Date(l.ts) >= daysAgo(7));
  const food = week.filter(l => l.type !== '간식');
  const avgPortion = food.length ? Math.round(food.reduce((s, l) => s + (Number(l.amount) || 0), 0) / food.length) : 0;
  const treatPct = week.length ? Math.round(week.filter(l => l.type === '간식').length / week.length * 100) : 0;
  const prots = new Set();
  week.forEach(l => {
    const r = analyzeIngredients(logIng(l) || l.name);
    r.hits.forEach(h => { if (['단백질'].includes(ALLERGENS[h.key] ? ALLERGENS[h.key].group : '') || h.kind === 'direct') prots.add(h.label); });
  });
  const first = S.logs.length ? Math.min(...S.logs.map(l => new Date(l.ts).getTime())) : Date.now();
  return {
    mealsPerDay: +(week.length / 7).toFixed(1),
    portionG: avgPortion || 40,
    treatPct: treatPct || 0,
    proteinCount: Math.max(1, Math.min(6, prots.size || 2)),
    exposureWeek: week.filter(l => logRisk(l) >= 40).length,
    observeDays: Math.max(7, Math.round((Date.now() - first) / 86400000))
  };
}

function fmtField(f, v) {
  if (v == null || isNaN(v)) return '—';
  const n = Math.round(v * 10) / 10;
  return `${n}${f.unit === '%' ? '' : f.unit}`;
}

function diffTable(plan, snap, compact) {
  const rows = PLAN_FIELDS.filter(f => plan[f.k] != null).map(f => {
    const from = snap[f.k] == null ? 0 : snap[f.k];
    const to = plan[f.k];
    const d = Math.round((to - from) * 10) / 10;
    const good = d === 0 ? 'flat' : (f.better === 'down' ? (d < 0 ? 'up' : 'down') : f.better === 'up' ? (d > 0 ? 'up' : 'down') : 'flat');
    const unit = f.unit === '%' ? '%p' : f.unit;
    return `<tr>
      <td class="k">${f.label}</td>
      <td class="n from">${fmtField(f, from)}</td>
      <td class="n to">${fmtField(f, to)}</td>
      <td class="n delta"><span class="delta-badge ${good}">${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}${d === 0 ? '' : unit}</span></td>
    </tr>`;
  }).join('');
  return `<table class="diff-table">
    <thead><tr><th>항목</th><th>기존</th><th>변경</th><th style="text-align:right">차이</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

function snapBlock(snapshot) {
  return `<div class="snap">
    ${PLAN_FIELDS.slice(0, 6).map(f => `<div class="s"><div class="k">${f.label}</div>
      <div class="v">${snapshot[f.k] != null ? snapshot[f.k] : '—'}<small>${f.unit === '%' ? '%' : f.unit}</small></div></div>`).join('')}
  </div>`;
}

function viewCommunity() {
  let posts = S.posts.slice().sort((a, b) => new Date(b.ts) - new Date(a.ts));
  if (commTab === '같은 종 아이') posts = posts.filter(p => p.species === S.pet.species);
  if (commTab === '질문') posts = posts.filter(p => p.title.includes('?') || p.body.includes('?'));
  if (commTab === '후기') posts = posts.filter(p => !p.title.includes('?'));
  const snap = computeSnapshot();
  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Community · ${S.posts.length} threads</div>
      <h1>같은 알러지를 겪는 보호자들의 기록</h1>
      <p class="ph-sub">내 기록을 그대로 올리면, 답변하는 분이 같은 양식에 숫자를 넣어 개선 방법을 제안해 줍니다.</p>
      <p class="tiny muted" style="margin-top:6px">글을 올리기 전 <a href="/policies/community.html" target="_blank" rel="noopener" style="text-decoration:underline">커뮤니티 이용 정책</a>을 확인해 주시길 바랍니다. 부적절한 글은 <a href="mailto:hello@galog.kr?subject=%5BPet%20%EC%BB%A4%EB%AE%A4%EB%8B%88%ED%8B%B0%20%EC%8B%A0%EA%B3%A0%5D" style="text-decoration:underline">hello@galog.kr</a>로 신고할 수 있습니다.</p>
    </div>
  </div>

  <div class="card adv-card" style="padding:16px 18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
    <div style="flex:1;min-width:220px">
      <div class="row" style="gap:6px"><span class="tag g">내 기록</span><span class="tiny muted">최근 7일 자동 요약</span></div>
      <div style="font-size:14.5px;font-weight:700;margin-top:8px;letter-spacing:-.02em;color:var(--ink)">내 기록으로 조언을 구해 보시길 바랍니다</div>
      <div class="tiny" style="color:var(--ink-2,var(--ink-3));margin-top:4px;line-height:1.6">급여 ${snap.mealsPerDay}회/일 · 간식 ${snap.treatPct}% · 알러지 노출 ${snap.exposureWeek}회/주</div>
    </div>
    <button class="btn btn-primary btn-sm" data-act="ask-advice">기록으로 질문 만들기</button>
  </div>

  <div class="sec-head">
    <h2>글 목록</h2><span class="rule"></span>
    <div class="row" style="gap:4px">${COMM_TABS.map(t => `<button class="chip sm ${commTab === t ? 'on' : ''}" data-act="comm-tab" data-v="${t}">${t}</button>`).join('')}</div>
  </div>

  <div class="card">
    ${posts.length ? posts.map(p => `
      <div class="post" data-act="open-post" data-id="${p.id}">
        <div class="post-top">
          <span class="av">${esc(p.author.slice(0, 1))}</span>
          <span class="who">${esc(p.author)}</span>
          <span class="tag n" style="height:18px;font-size:10px">${esc(SPECIES[p.species] ? SPECIES[p.species].label : '기타')} · ${esc(p.petName)}</span>
          <span class="when">${rel(p.ts)}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.body)}</p>
        <div class="post-tags">
          ${p.snapshot ? `<span class="tag line">급여 ${p.snapshot.mealsPerDay}회/일</span><span class="tag line">간식 ${p.snapshot.treatPct}%</span><span class="tag line">노출 ${p.snapshot.exposureWeek}회/주</span>` : ''}
        </div>
        <div class="post-foot"><span><svg viewBox="0 0 24 24" aria-hidden="true" style="width:1.1em;height:1.1em;vertical-align:-.18em;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg> ${p.likes}</span><span class="a">답변 ${p.answers.length}</span>${p.answers.length ? `<span>제안 플랜 ${p.answers.filter(a => a.plan).length}</span>` : ''}${p.mine ? `<span class="post-own" data-act="post-edit" data-id="${p.id}">수정</span><span class="post-own del" data-act="post-del" data-id="${p.id}">삭제</span>` : ''}</div>
      </div>`).join('') : `<div class="empty"><div class="ic">◌</div><p>이 조건의 글이 아직 없습니다.</p></div>`}
  </div>`;
}

function accountEmailModal() {
  openModal(`
    <div class="m-head"><div><h3>보호자 이메일 변경</h3><div class="s">새 주소로 확인 메일을 보내 드립니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>현재 이메일</label><input class="input" value="${esc((S.user && S.user.email) || '')}" readonly style="background:var(--paper)"></div>
      <div class="field" style="margin-top:12px"><label>새 이메일</label><input class="input" id="acctEmail" type="email" placeholder="new@example.com" autocomplete="email"></div>
      <div class="tiny muted" style="margin-top:10px;line-height:1.6">메일함의 확인 링크를 눌러야 변경이 끝납니다.</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="account-email-save">변경</button></div>`, true);
}
function accountPwModal() {
  openModal(`
    <div class="m-head"><div><h3>비밀번호 변경</h3><div class="s">바꾸면 모든 기기에서 다시 로그인해야 합니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>새 비밀번호</label><input class="input" id="acctPw" type="password" autocomplete="new-password" placeholder="6자 이상"></div>
      <div class="field" style="margin-top:12px"><label>새 비밀번호 확인</label><input class="input" id="acctPw2" type="password" autocomplete="new-password" placeholder="한 번 더 입력"></div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="account-pw-save">변경</button></div>`, true);
}
function accountDeleteModal() {
  openModal(`
    <div class="m-head"><div><h3>회원 탈퇴</h3><div class="s">되돌릴 수 없습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="alert r" style="margin:0"><span class="ai">!</span><div>계정과 함께 <b>급여·산책·접종·알러지·커뮤니티 글</b>이 모두 삭제됩니다. 함께 쓰기로 연결된 보호자에게서도 기록이 빠집니다.</div></div>
      <div class="field" style="margin-top:14px"><label>확인을 위해 <b>탈퇴</b>를 입력해 주시길 바랍니다</label>
        <input class="input" id="acctDelWord" placeholder="탈퇴" autocomplete="off"></div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn" style="flex:1;background:#B4483A;border-color:#B4483A" data-act="account-del-confirm">탈퇴</button></div>`, true);
}

function postEditModal(id) {
  const p = (S.posts || []).find(x => x.id === id);
  if (!p) { toast('글을 찾을 수 없습니다'); return; }
  openModal(`
    <div class="m-head"><div><h3>글 수정</h3><div class="s">제목과 내용을 고칠 수 있습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>제목</label><input class="input" id="peTitle" value="${esc(p.title)}" maxlength="120"></div>
      <div class="field" style="margin-top:12px"><label>내용</label>
        <textarea class="input" id="peBody" rows="8" style="height:auto;font-family:inherit;line-height:1.7;padding:12px">${esc(p.body)}</textarea>
      </div>
      <div class="tiny muted" style="margin-top:8px">고쳐도 답변은 그대로 남습니다.</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="post-del" data-id="${p.id}">삭제</button>
      <button class="btn btn-primary" style="flex:1" data-act="post-edit-save" data-id="${p.id}">저장</button></div>`, true);
}

function openPostModal(id) {
  const p = S.posts.find(x => x.id === id);
  if (!p) return;
  const spx = SPECIES[p.species] || SPECIES.other;
  openModal(`
    <div class="m-head">
      <div>
        <div class="row" style="gap:6px;margin-bottom:4px">
          <span class="tag n">${esc(spx.label)} · ${esc(p.petName)}</span>
          <span class="mono" style="font-size:10px;color:var(--ink-4)">${rel(p.ts)}</span>
        </div>
        <h3 style="max-width:44ch">${esc(p.title)}</h3>
        <div class="s">${esc(p.author)}</div>
      </div>
      <button class="icon-btn x" data-act="close-modal">✕</button>
    </div>
    <div class="m-body">
      <p style="font-size:13.5px;line-height:1.8;color:var(--ink-2)">${esc(p.body)}</p>

      <div style="margin-top:16px">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <span class="eyebrow">질문자 기록 양식</span>
          ${p.mine ? `<span class="tag g" style="font-size:9.5px">내 기록 자동 입력</span>` : ''}
        </div>
        ${snapBlock(p.snapshot)}
        <div class="tiny" style="color:var(--ink-4);margin-top:6px">답변하는 분이 이 수치를 보고 개선 방법을 제안합니다.</div>
      </div>

      <div class="sec-head" style="margin:22px 0 6px"><h2>답변 ${p.answers.length}</h2><span class="rule"></span></div>
      ${p.answers.length ? p.answers.map(a => `
        <div class="answer">
          <div class="ah">
            <span class="av" style="width:22px;height:22px;border-radius:50%;background:var(--mint);display:grid;place-items:center;font-family:var(--mono);font-size:9px;font-weight:600;color:var(--green)">${esc(a.author.slice(0, 1))}</span>
            <span class="nm">${esc(a.author)}</span>
            <span class="role">${esc(a.role || '보호자')}</span>
            <span class="t">${rel(a.ts)}</span>
          </div>
          <p class="txt">${esc(a.text)}</p>
          ${a.plan ? `<div class="plan">
            <div class="ph">제안 플랜 · 기존 → 변경</div>
            <div class="pb">${diffTable(a.plan, p.snapshot)}</div>
          </div>` : ''}
        </div>`).join('') : `<div class="tiny muted" style="padding:14px 0">아직 답변이 없습니다. 첫 답변을 남겨 주시길 바랍니다.</div>`}

      <div style="margin-top:18px">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <span class="eyebrow">나도 답변 달기</span>
          <span class="tiny muted">질문한 분과 같은 양식으로 적습니다</span>
        </div>
        <div class="plan-form">
          <div class="pf-head">
            <span class="t">${esc(petI(p.petName))}에게 제안할 수치</span>
            <span class="h">기존값은 고정</span>
          </div>
          <div class="pf-body">
            ${PLAN_FIELDS.map(f => `<div class="pf-row">
              <div class="lb"><b>${f.label}</b><small>${f.unit} 단위</small></div>
              <input class="cur" value="${p.snapshot[f.k]}" readonly tabindex="-1">
              <div class="to">→</div>
              <input class="plan-in" data-k="${f.k}" data-unit="${f.unit}" value="${p.snapshot[f.k]}" inputmode="decimal">
            </div>`).join('')}
          </div>
          <div style="padding:0 14px 10px">
            <div class="eyebrow" style="margin:6px 0 4px">미리보기</div>
            <div id="planPreview">${diffTable(p.snapshot, p.snapshot)}</div>
          </div>
        </div>
        <textarea class="textarea" id="ansText" placeholder="답변 입력 · (예: 8주 단백질 고정 후 재도전)" style="margin-top:10px;min-height:78px;font-size:13px"></textarea>
        <div class="row" style="margin-top:10px;gap:8px">
          <button class="btn btn-primary btn-sm" data-act="submit-answer" data-id="${p.id}">답변 등록</button>
          <button class="btn btn-line btn-sm" data-act="like-post" data-id="${p.id}"><svg viewBox="0 0 24 24" aria-hidden="true" style="width:1.1em;height:1.1em;vertical-align:-.18em;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg> ${p.likes}</button>${p.mine ? `<button class="btn btn-line btn-sm" data-act="post-edit" data-id="${p.id}">수정</button><button class="btn btn-line btn-sm" data-act="post-del" data-id="${p.id}" style="color:#B4483A;border-color:#E3BDB6">삭제</button>` : ''}
          <span class="tiny muted" style="margin-left:auto">의학적 조언이 아니라 경험을 나눈 제안입니다</span>
        </div>
      </div>
    </div>`);
  document.body.style.overflow = 'hidden';
}

function readPlan() {
  const out = {};
  $$('.plan-in').forEach(inp => { out[inp.dataset.k] = Number(inp.value) || 0; });
  return out;
}

function askAdvice() {
  const snap = computeSnapshot();
  const pet = S.pet;
  openModal(`
    <div class="m-head">
      <div><h3>내 기록으로 질문 만들기</h3><div class="s">최근 7일 기록이 자동으로 붙습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button>
    </div>
    <div class="m-body">
      <div class="field"><label>제목</label>
        <input class="input" id="askTitle" value="${esc(petI(pet.name))}의 알러지 관리, 이대로 괜찮겠습니까?">
      </div>
      <div class="field" style="margin-top:12px"><label>상황</label>
        <textarea class="textarea" id="askBody" style="min-height:92px;font-size:13px">최근 7일 기록을 보면 간식 비중이 ${snap.treatPct}%이고 알러지 노출이 ${snap.exposureWeek}회 있었습니다. ${petAllergens().join(', ')} 알러지가 있는데 어떤 부분을 먼저 바꿔야 하시겠습니까?</textarea>
      </div>
      <div style="margin-top:14px"><div class="eyebrow" style="margin-bottom:8px">함께 올라갈 기록</div>${snapBlock(snap)}</div>
    </div>
    <div class="m-foot">
      <button class="btn btn-line btn-sm" data-act="close-modal">취소</button>
      <button class="btn btn-primary btn-sm" style="flex:1" data-act="publish-advice">커뮤니티에 올리기</button>
    </div>`);
}

/* =========================================================
   VIEW · 반려동물 프로필
   ========================================================= */
/* ---------- 알러지 민감도 입력 ---------- */
/* 알러지 민감도 도넛 — 등록한 알러지의 %를 비중 그래프로(올리면 말풍선, 누르면 상세) */
function allergyDonutCard() {
  if (!window.DS_VIZ) return '';
  const all = petAllergens();
  if (all.length < 2) return '';
  const hot = all.filter(a => allergyPct(a) > 0), zero = all.filter(a => allergyPct(a) === 0);
  if (!hot.length) return '';
  const items = hot.map(a => ({ k: a, label: a, v: allergyPct(a), tip: '민감도 ' + allergyPct(a) + '%' }));
  const chart = DS_VIZ.donut(items, { act: 'allergen-detail', unit: '%', center: [hot.length + '종', '반응 있음'], aria: '알러지 민감도 비중', max: 8 });
  return `<div class="sec-head"><h2>알러지 민감도 한눈에</h2><span class="rule"></span><span class="side">${hot.length}종</span></div>
    <div class="card card-pad" style="margin-bottom:16px">
      <p class="tiny" style="color:var(--ink-3);margin:0 0 10px">민감도 %가 있는 항목끼리 비중을 비교합니다. 조각에 올리면 수치가, 누르면 자세한 내용이 나옵니다.</p>
      ${chart}
      ${zero.length ? `<p class="tiny" style="color:var(--ink-3);margin:12px 0 0">반응 없음(0%) ${zero.length}개 · ${zero.map(esc).join(', ')}</p>` : ''}
    </div>`;
}
function allergenDetailModal(name) {
  const k = (typeof MEMBER_KEY !== 'undefined' && MEMBER_KEY[name]) || null, a = k && ALLERGENS[k];
  const v = allergyPct(name), tot = petAllergens().reduce((t, x) => t + allergyPct(x), 0) || 1;
  const lv = v >= 70 ? '높음' : v >= 40 ? '보통' : v > 0 ? '낮음' : '반응 없음';
  const keys = a ? a.keys.filter(x => !/^[a-z]/i.test(x)).slice(0, 18) : [];
  const used = (S.logs || []).filter(l => (l.name || '').includes(name)).length;
  openModal(`
    <div class="m-head"><div><h3>${esc(name)}</h3><div class="s">${a ? esc(a.group) + ' · ' : ''}민감도 ${v}% (${lv})</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="apct-v" style="margin-bottom:10px"><b style="font-size:28px">${v}%</b><span class="tiny" style="margin-left:8px;color:var(--ink-3)">등록한 알러지 중 비중 ${Math.round(v / tot * 100)}%</span></div>
      ${keys.length ? `<div class="tiny" style="color:var(--ink-3);margin:12px 0 6px">원료명에 이런 이름으로 적혀 있을 수 있습니다</div><div class="chip-wrap">${keys.map(x => '<span class="tag n">' + esc(x) + '</span>').join('')}</div>` : ''}
      <p class="tiny" style="color:var(--ink-3);margin-top:12px">${used ? `최근 급여 기록 중 이름에 「${esc(name)}」이 들어간 기록이 ${used}건 있습니다.` : `급여 기록에서 「${esc(name)}」이 들어간 기록은 아직 없습니다.`}</p>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">닫기</button>
      <button class="btn btn-primary" style="flex:1" data-act="allergen-edit" data-v="${esc(name)}">민감도 수정</button></div>`, true);
}
function allergyPctModal(name) {
  const v = allergyPct(name);
  openModal(`
    <div class="m-head"><div><h3>${esc(name)} · 민감도</h3><div class="s">검사 결과의 등급이나 정도를 %로 입력해 주시길 바랍니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="apct">
        <div class="apct-v"><input type="number" id="apPct" min="0" max="100" step="5" value="${v}"><span>%</span></div>
        <input type="range" id="apRange" min="0" max="100" step="5" value="${v}" oninput="document.getElementById('apPct').value=this.value">
      </div>
      <div class="chip-wrap" style="margin-top:14px">
        ${[25, 50, 75, 100].map(x => `<button class="chip" data-act="allergy-pct-quick" data-v="${x}">${x}%</button>`).join('')}
      </div>
      <div class="apct-guide">
        <b>기준</b>
        <p>100% = 검사에서 확정된 알러지 · 70% 이상은 먹이지 않기 · 40~69%는 주의 · 40% 미만은 조금씩 지켜보기입니다.</p>
        <p>검사 등급만 있다면 <b>0급 0% · 1급 15% · 2급 30% · 3급 45% · 4급 60% · 5급 80% · 6급 95%</b>로 넣으면 됩니다.</p>
      </div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="allergy-remove" data-nm="${esc(name)}">목록에서 제거</button>
      <button class="btn btn-primary" style="flex:1" data-act="allergy-pct-save" data-nm="${esc(name)}">저장</button></div>`, true);
  setTimeout(() => {
    const r = $('#apRange'), n = $('#apPct');
    if (r && n) r.addEventListener('input', () => { n.value = r.value; });
    if (n && r) n.addEventListener('input', () => { r.value = n.value; });
  }, 30);
}

/* ---------- 검사지 일괄 입력 ---------- */
const AI_PROMPT = "첨부한 알러지 검사 결과지를 분석해서 알러젠과 수치만 정리해줘.\n표나 설명, 인사말 없이 한 줄에 하나씩 아래 형식으로만 출력해.\n\n닭고기 3\n소고기 1\n유제품 2\n\n수치는 검사지에 적힌 등급(0~6) 또는 %를 그대로 써줘. 항목이 많으면 전부 빠짐없이.";

const EN2KO = {
  chicken: '닭고기', beef: '소고기', pork: '돼지고기', lamb: '양고기', duck: '오리고기', turkey: '칠면조',
  fish: '생선', salmon: '연어', tuna: '참치', shrimp: '새우', crab: '게', shellfish: '조개',
  milk: '유제품', dairy: '유제품', cheese: '치즈', egg: '계란', wheat: '밀', gluten: '글루텐',
  corn: '옥수수', soy: '대두', soybean: '대두', rice: '쌀', potato: '감자', sweet: '고구마',
  beef_: '소고기', venison: '사슴고기', rabbit: '토끼고기', yeast: '효모', tomato: '토마토',
  carrot: '당근', peanut: '땅콩', nut: '견과류', barley: '보리', oat: '귀리'
};
function normAllergen(t) {
  return String(t || '').toLowerCase().replace(/[()\[\]{}·・,./\\_-]/g, ' ').replace(/\s+/g, ' ').trim();
}
function knownAllergens() {
  const set = new Set();
  Object.keys(SPECIES).forEach(k => (SPECIES[k].members || []).forEach(m => set.add(m)));
  ['닭고기', '소고기', '돼지고기', '양고기', '오리고기', '칠면조', '생선', '연어', '참치', '새우', '게', '조개',
   '유제품', '치즈', '계란', '밀', '글루텐', '옥수수', '대두', '쌀', '감자', '고구마', '효모', '토마토',
   '당근', '땅콩', '견과류', '보리', '귀리', '사슴고기', '토끼고기'].forEach(m => set.add(m));
  return [...set];
}
function resolveAllergen(raw) {
  const t = normAllergen(raw);
  if (!t) return '';
  const list = knownAllergens();
  let best = '';
  list.forEach(c => {
    const n = normAllergen(c);
    if (!n) return;
    if (t === n) { best = c; return; }
    if ((t.includes(n) || n.includes(t)) && n.length > normAllergen(best).length) best = c;
  });
  if (best) return best;
  for (const en in EN2KO) {
    if (t.includes(en)) return EN2KO[en];
  }
  return String(raw).replace(/^[\-\u2022*·\s]+/, '').replace(/\s{2,}/g, ' ').trim();
}
function parseAllergyText(txt) {
  const lines = String(txt || '').replace(/\r/g, '').split('\n');
  const rows = [];
  lines.forEach(line => {
    const ln = line.replace(/[\t|;]+/g, ' ').trim();
    if (!ln) return;
    if (/^(알러젠|항목|검사|결과|allergen|item|test|class|등급|no\.?|순번)/i.test(ln) && !/\d+\s*%?\s*$/.test(ln)) return;
    const m = ln.match(/^(.*?)[\s:：]*([<>]?\s*\d+(?:[.,]\d+)?)\s*(%|급|class)?\s*$/i);
    if (!m) {
      const plus = ln.match(/^(.*?)[\s:：]*(\++|양성|음성|positive|negative)\s*$/i);
      if (plus) {
        const raw = plus[1].trim();
        const t = plus[2].toLowerCase();
        const pct = /음성|negative/.test(t) ? 0 : Math.min(95, 40 + (plus[2].length - 1) * 20);
        rows.push({ raw: raw, pct: pct, hasPct: true });
      }
      return;
    }
    const raw = m[1].replace(/^[\-\u2022*·\s]+|[\s:：]+$/g, '').trim();
    const val = parseFloat(String(m[2]).replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!raw || isNaN(val)) return;
    rows.push({ raw: raw, val: val, hasPct: m[3] === '%' });
  });
  if (!rows.length) return [];
  const anyPct = rows.some(r => r.hasPct || (r.val !== undefined && r.val > 6));
  return rows.map(r => {
    let pct = r.pct;
    if (pct === undefined) pct = anyPct ? Math.round(r.val) : (ALLERGY_CLASS[Math.min(6, Math.round(r.val))] !== undefined ? ALLERGY_CLASS[Math.min(6, Math.round(r.val))] : 50);
    return { name: resolveAllergen(r.raw), raw: r.raw, pct: Math.max(0, Math.min(100, Math.round(pct))) };
  }).filter(x => x.name);
}
function allergyBulkModal() {
  openModal(`
    <div class="m-head"><div><h3>검사지 일괄 입력</h3><div class="s">AI가 정리한 알러지 표를 그대로 붙여넣어 주시길 바랍니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="apct-guide" style="margin-top:0">
        <b>이렇게 하시길 바랍니다</b>
        <p>1. 동물병원 알러지 검사 결과지를 캡처하거나 PDF로 저장하시길 바랍니다.</p>
        <p>2. AI 도구에 사진을 올리고 아래 문구를 그대로 보내시길 바랍니다.</p>
        <p>3. 나온 답변을 통째로 복사해서 아래 칸에 붙여넣으시길 바랍니다.</p>
      </div>
      <div class="field" style="margin-top:12px">
        <label>AI에 보낼 요청 문구</label>
        <textarea class="input" id="aiPrompt" rows="6" readonly style="font-size:12px;background:var(--paper)">${esc(AI_PROMPT)}</textarea>
        <button class="btn btn-line btn-sm" style="margin-top:8px" data-act="copy-ai-prompt">문구 복사</button>
      </div>
      <div class="field" style="margin-top:14px">
        <label>붙여넣기 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 한 줄에 하나 · 이름과 등급/%</span></label>
        <textarea class="input" id="bulkAllergy" rows="7" style="font-family:var(--mono);font-size:12.5px" placeholder="닭고기 3
소고기 1
유제품 2
연어 80%"></textarea>
      </div>
      <div class="tiny muted" style="margin-top:8px">등급(0~6)으로 입력하면 자동으로 %로 바꿔 드립니다. 이름은 한글·영문 모두 알아봅니다.</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="allergy-bulk-apply">인식해서 등록</button></div>`, true);
}
function applyAllergyBulk() {
  const txt = $('#bulkAllergy') ? $('#bulkAllergy').value : '';
  const rows = parseAllergyText(txt);
  if (!rows.length) { toast('읽은 항목이 없습니다. 이름과 수치를 한 줄에 하나씩 입력해 주시길 바랍니다'); return; }
  syncProfileForm();
  S.pet.allergies = S.pet.allergies || [];
  S.pet.custom = S.pet.custom || [];
  const applied = [], skipped = [];
  rows.forEach(r => {
    const known = knownAllergens().includes(r.name);
    if (!known && S.pet.custom.includes(r.name)) { skipped.push(r); return; }
    if (known && !S.pet.allergies.includes(r.name)) S.pet.allergies.push(r.name);
    if (!known && !S.pet.custom.includes(r.name)) S.pet.custom.push(r.name);
    setAllergyPct(r.name, r.pct);
    applied.push(r);
  });
  closeModal(); save(); render();
  const list = applied.map(r => `<div class="bulk-row"><span>${esc(r.name)}</span>${pctTag(r.name)}</div>`).join('');
  openModal(`
    <div class="m-head"><div><h3>${applied.length}개 등록했습니다</h3><div class="s">민감도는 프로필에서 언제든 고칠 수 있습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body"><div class="bulk-list">${list || '<p class="tiny muted">새로 추가한 항목이 없습니다.</p>'}</div>
      ${skipped.length ? `<div class="tiny muted" style="margin-top:10px">이미 등록한 ${skipped.length}개는 건너뛰었습니다.</div>` : ''}</div>
    <div class="m-foot"><button class="btn btn-primary" style="flex:1" data-act="close-modal">확인</button></div>`, true);
}

/* ---------- 알러지별 영향도 ---------- */
function allergyImpact(days) {
  const span = days || 7;
  S.logs = cleanLogs(S.logs, S.deletedLogKeys);
  const logs = (S.logs || []).filter(l => new Date(l.ts) >= daysAgo(span));
  const map = {};
  petAllergens().forEach(n => { map[n] = { name: n, best: 0, sum: 0, count: 0, sens: allergyPct(n) }; });
  logs.forEach(l => {
    let an = null;
    try { an = analyzeIngredients(logIng(l) || l.name || ''); } catch (e) { return; }
    (an.hits || []).forEach(h => {
      const nm = h.petLabel || h.name;
      if (!nm) return;
      const rec = map[nm] || (map[nm] = { name: nm, best: 0, sum: 0, count: 0, sens: h.sens || allergyPct(nm) });
      rec.best = Math.max(rec.best, h.pct);
      rec.sum += h.pct; rec.count++;
    });
  });
  const arr = Object.values(map).sort((a, b) => b.best - a.best || b.sens - a.sens);
  const total = arr.reduce((s, x) => s + x.best, 0);
  arr.forEach(x => { x.share = total ? Math.round(x.best / total * 100) : 0; });
  return { rows: arr, logs: logs.length, total: total, span: span };
}

function visitStats() {
  const clean = cleanVisits(S.visits, S.deletedVisitKeys);
  const list = clean.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const y = String(new Date().getFullYear());
  const thisYear = list.filter(v => String(v.date || '').startsWith(y));
  const cost = thisYear.reduce((s2, v) => s2 + (Number(v.cost) || 0), 0);
  const last = list[0] || null;
  let daysSince = null;
  if (last && last.date) daysSince = Math.max(0, Math.round((Date.now() - new Date(last.date + 'T00:00:00').getTime()) / 864e5));
  const freq = {};
  list.forEach(v => {
    String(v.reason || '').split(/[,·/]/).map(x => x.trim()).filter(Boolean).forEach(r => {
      const k = r.replace(/\s*(재진|재방문|예약)$/,'').trim();
      if (!k) return;
      freq[k] = (freq[k] || 0) + 1;
    });
  });
  const top = Object.keys(freq).map(k => ({ name: k, n: freq[k] })).sort((a, b) => b.n - a.n).slice(0, 4);
  const totalR = top.reduce((s2, x) => s2 + x.n, 0) || 1;
  top.forEach(x => x.pct = Math.round(x.n / totalR * 100));
  let gap = null;
  if (list.length > 1) {
    const dates = list.map(v => new Date(v.date + 'T00:00:00').getTime()).filter(t => !isNaN(t)).sort((a, b) => b - a);
    const diffs = [];
    for (let i = 0; i < dates.length - 1; i++) diffs.push((dates[i] - dates[i + 1]) / 864e5);
    if (diffs.length) gap = Math.round(diffs.reduce((a2, b2) => a2 + b2, 0) / diffs.length);
  }
  return { list: list, count: list.length, yearCount: thisYear.length, cost: cost, last: last, daysSince: daysSince, top: top, gap: gap };
}

function visitInsightCard() {
  const v = visitStats();
  if (!v.count) return `
  <div class="card" style="margin-top:16px">
    <div class="card-head"><h3 data-fold-label="내원 분석">내원 기록 분석</h3><span class="side">기록 없음</span></div>
    <div class="card-pad"><div class="empty" style="padding:14px 0"><p>내원 기록을 남기면 진료 패턴을 정리해 드립니다.<br>병원에 간 이유와 간격이 쌓이면 다음 검진 시기를 참고로 보여 드립니다.</p>
      <button class="btn btn-line btn-sm" style="margin-top:10px" data-act="route" data-v="visits">내원 기록 추가</button></div></div>
  </div>`;
  const last = v.last;
  const label = v.daysSince === 0 ? '오늘' : (v.daysSince !== null ? v.daysSince + '일 전' : '—');
  return `
  <div class="card" style="margin-top:16px">
    <div class="card-head">
      <h3 data-fold-label="내원 분석"><button class="vi-go" data-act="visit-filter" data-f="">내원 기록 분석</button></h3>
      <button type="button" class="tag g tag-btn" style="margin-left:2px;border:0;cursor:pointer;font:inherit" data-act="visit-filter" data-f="" aria-label="내원 기록 ${v.count}건 보기">${v.count}건 ›</button>
      <span class="side">최근 ${esc(label)}</span>
    </div>
    <div class="card-pad" style="padding-top:6px">
      <div class="vi-stats">
        <button class="vi-stat" data-act="visit-filter" data-f=""><span class="k">올해 내원</span><b>${v.yearCount}<small>회</small></b></button>
        <button class="vi-stat" data-act="visit-filter" data-f=""><span class="k">올해 진료비</span><b>${v.cost.toLocaleString()}<small>원</small></b></button>
        <button class="vi-stat" data-act="visit-filter" data-f=""><span class="k">평균 간격</span><b>${v.gap ? v.gap + '일' : '—'}</b></button>
      </div>
      <div class="vi-last" data-act="visit-filter" data-f="" role="button" tabindex="0">
        <div class="vi-last-t">${esc(last.reason || '진료')}${last.diagnosis ? ` · ${esc(last.diagnosis)}` : ''}</div>
        <div class="vi-last-s">${esc((last.date || '').replace(/-/g, '.'))} · ${esc(last.hospital || '병원')}${last.cost ? ' · ' + Number(last.cost).toLocaleString() + '원' : ''}</div>
      </div>
      ${v.top.length ? `<div class="vi-freq">
        <div class="vi-freq-h">자주 간 이유</div>
        ${v.top.map(t => `<button class="vi-frow" data-act="visit-filter" data-f="${esc(t.name)}"><span class="vi-fn">${esc(t.name)}</span><span class="vi-fbar"><i style="width:${Math.max(4, t.pct)}%"></i></span><span class="vi-fc">${t.n}회</span></button>`).join('')}
      </div>` : ''}
      <div class="vi-note">${v.daysSince !== null && v.daysSince <= 30
        ? `최근 ${v.daysSince}일 안에 진료를 받았습니다. 처방 후 어떻게 지냈는지 기록해 두면 다음 진료에 도움이 됩니다.`
        : v.gap && v.daysSince > v.gap * 1.5
          ? `평균 내원 간격(${v.gap}일)보다 ${Math.round(v.daysSince - v.gap)}일 지났습니다. 정기 검진 시기를 확인해 보시길 바랍니다.`
          : `진료 기록 간격이 일정합니다. 다음에 병원에 가면 이유와 처방을 남겨 주시길 바랍니다.`}</div>
    </div>
  </div>`;
}

function impactCard() {
  const im = allergyImpact(7);
  if (!petAllergens().length) return '';
  const rows = im.rows.filter(r => r.best > 0);
  return `
  <div class="card" style="margin-top:16px">
    <div class="card-head">
      <h3 data-fold-label="알러지 영향">알러지별 영향도</h3>
      <span class="tag g" style="margin-left:2px">최근 ${im.span}일</span>
      <span class="side">${im.logs}건 기준</span>
    </div>
    <div class="card-pad" style="padding-top:6px">
      ${rows.length ? rows.map(r => `
        <div class="imp-row">
          <div class="imp-top">
            <button class="imp-nm imp-btn" data-act="scan-focus" data-v="${esc(r.name)}">${esc(r.name)}</button>
            <span class="pct ${r.sens >= 70 ? 'hi' : r.sens >= 40 ? 'md' : 'lo'}">민감도 ${r.sens}%</span>
            <span class="imp-sh" title="전체 위험도 중 이 알러지의 비중">${r.share}%</span>
          </div>
          <div class="imp-bar"><i style="width:${Math.max(2, r.share)}%"></i></div>
          <div class="imp-sub"><b>${r.count}건</b>의 급여 기록에서 발견 · 최고 위험 ${r.best}%</div>
        </div>`).join('') : `<div class="empty" style="padding:20px 0"><p>최근 ${im.span}일 기록에서 등록한 알러지 성분이 나오지 않았습니다.<br>급여를 기록하면 항목별 영향도가 쌓입니다.</p></div>`}
      ${rows.length ? `<div class="imp-note">기여도는 이 알러지의 위험도가 전체 위험도에서 차지하는 비중입니다. 민감도가 높아도 급여 기록에 없으면 0%로 나옵니다.</div>` : ''}
    </div>
  </div>`;
}

function careItems() {
  const base = (sp().care || []).filter(i => !(S.pet.careOff || []).includes(i.k));
  return base.concat(S.pet.careCustom || []);
}

/* =========================================================
   VIEW · 내원 기록
   ========================================================= */
let VISIT_SEL = new Set();
let VISIT_FILTER = '';

function visitTokens(v) {
  return String((v && v.reason) || '').split(/[,·/]/).map(x => x.trim())
    .map(x => x.replace(/\s*(재진|재방문|예약)$/, '').trim()).filter(Boolean);
}
function visitMatches(v, f) {
  if (!f) return true;
  if (f === 'appt') return /예약/.test(String(v.reason || ''));
  return visitTokens(v).includes(f);
}
function cleanLogs(list, tombstones) {
  const dead = new Set(tombstones || []);
  return (list || []).filter(l => l && l.id && !dead.has(l.id));
}
function addLogTombstones(items) {
  S.deletedLogKeys = S.deletedLogKeys || [];
  (items || []).forEach(l => l && l.id && S.deletedLogKeys.push(l.id));
  S.deletedLogKeys = [...new Set(S.deletedLogKeys)].slice(-600);
}

function visitKeyOf(v) { return v && v.id ? 'id:' + v.id : 'k:' + visitKey(v || {}); }
function cleanVisits(list, tombstones) {
  const dead = new Set(tombstones || []);
  return (list || []).filter(v => {
    if (!v || !v.date || !v.reason) return false;
    if (/^(answering|let'?s|image\s*\d|wait|format|진료\s*$)/i.test(String(v.reason).trim())) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v.date))) return false;
    const k1 = visitKeyOf(v), k2 = 'k:' + visitKey(v);
    return !dead.has(k1) && !dead.has(k2);
  });
}
function addVisitTombstones(items) {
  S.deletedVisitKeys = S.deletedVisitKeys || [];
  (items || []).forEach(v => S.deletedVisitKeys.push(visitKeyOf(v), 'k:' + visitKey(v)));
  S.deletedVisitKeys = [...new Set(S.deletedVisitKeys)].slice(-400);
}

function mergeShared(mine, owner) {
  /* 함께 쓰기 — 주 보호자 스냅샷(owner)을 기준으로 내 기록(mine)을 id 기반 무손실 유니온 병합 */
  const LISTS = ['logs', 'walks', 'acts', 'poops', 'pees', 'utests', 'vax', 'weights', 'waters', 'foods', 'scans', 'posts', 'behaviors', 'meds', 'medLogs', 'grooms', 'signs', 'checkups', 'trains'];
  const cp = (o) => JSON.parse(JSON.stringify(o || {}));
  const next = cp(owner);
  LISTS.forEach(k => {
    const a = (owner[k] || []).slice(), b = (mine[k] || []);
    const ids = new Set(a.filter(x => x && x.id).map(x => x.id));
    next[k] = a.concat(b.filter(x => x && x.id && !ids.has(x.id)));
  });
  next.care = Object.assign({}, mine.care || {}, owner.care || {});
  next.deletedVisitKeys = [...new Set((mine.deletedVisitKeys || []).concat(owner.deletedVisitKeys || []))];
  next.deletedLogKeys = [...new Set((mine.deletedLogKeys || []).concat(owner.deletedLogKeys || []))];
  next.pets = (owner.pets && owner.pets.length) ? cp(owner.pets) : (mine.pets && mine.pets.length ? cp(mine.pets) : []);
  next.store = owner.store ? cp(owner.store) : (mine.store || {});
  /* 계정마다 따로여야 하는 것은 상대 것을 받지 않습니다(2026-11-12: 엄마 계정에서 시작한 산책·고른 아이가 내 계정에도 나타난 문제).
     함께 쓰는 것은 「기록」뿐이고, 진행 중인 산책·화면에 보이는 프로필·알림 같은 설정·보고 있던 화면은 각자 계정의 것만 씁니다. */
  ['walkActive', 'actActive', 'petOff', 'route', 'user', 'accountId', 'invite', 'members', 'bulkHistory', 'activeSession', 'dirty'].forEach(k => {
    if (mine[k] !== undefined && mine[k] !== null) next[k] = (typeof mine[k] === 'object') ? cp(mine[k]) : mine[k]; else delete next[k];
  });
  if (Array.isArray(mine.members)) next.members = cp({ m: mine.members }).m;
  next.prefs = Object.assign({}, owner.prefs || {}, mine.prefs || {});   /* 설정은 내 것이 우선(없는 항목만 채움) */
  next.onboarded = !!(mine.onboarded || owner.onboarded);
  return next;
}


/* =========================================================
   함께 쓰기 · 양방향 자동 동기화 (v2.34.39)
   - 연결된 보호자끼리 서로의 기록을 주기적으로 병합합니다. 추가한 기록은 절대 사라지지 않고,
     같은 기록을 서로 다르게 고치면 마지막에 수정한 쪽이 이깁니다. 삭제는 양쪽에 반영됩니다.
   - 기록마다 수정 시각(_u)을 남기고, 지운 기록은 삭제표시(S.tomb)로 남겨 되살아나지 않게 합니다.
   - 서버 함수(sql/990)가 없거나 연결된 보호자가 없으면 아무 일도 하지 않습니다.
   ========================================================= */
const HH_LISTS = ['logs', 'walks', 'acts', 'poops', 'pees', 'utests', 'vax', 'weights', 'posts', 'scans', 'visits', 'waters', 'behaviors', 'meds', 'medLogs', 'grooms', 'signs', 'checkups', 'trains'];
const HH_OBJS = ['care', 'checks'];
let HH_SIG = null, HH_OBJ = {}, HH_PID = {};
/* 휴지통(2026-11-26 대표 「지운 내역 30일 뒤 삭제」 — 가계부와 같게): 지울 때 기록 자체를 기억해 두었다가 pet/js/trash.js 에 넘깁니다 */
function hhObjMap() {
  HH_OBJ = {}; HH_PID = {};
  (S.pets || []).forEach(p => { if (!p || !p.id) return; const b = (S.store && S.store[p.id]) || {}; HH_LISTS.forEach(k => (b[k] || []).forEach(x => { if (x && x.id) { HH_OBJ[k + ':' + x.id] = x; HH_PID[k + ':' + x.id] = p.id; } })); });
}
const hhClone = (o) => JSON.parse(JSON.stringify(o));
function hhJson(o) {
  return JSON.stringify(o, function (k, v) { return (typeof v === 'string' && v.length > 1000) ? v.length + ':' + v.slice(0, 64) + v.slice(-64) : v; });
}
function hhStrip(o) { const r = {}; Object.keys(o || {}).forEach(k => { if (k !== '_u' && k !== '_by') r[k] = o[k]; }); return r; }
/* 함께 쓰기 권한(sql/1214): 내 계정 번호 — 내가 고친 기록에 「누가 고쳤는지」(_by)를 남겨, 권한을 막은 사람의 기록이 다른 보호자를 거쳐 들어오지 않게 합니다 */
function hhMe() {
  try {
    const s = window.Auth && Auth.session; if (!s) return '';
    if (s.user && s.user.id) return s.user.id;
    const t = String(s.access_token || '').split('.')[1]; if (!t) return '';
    return JSON.parse(atob(t.replace(/-/g, '+').replace(/_/g, '/'))).sub || '';
  } catch (e) { return ''; }
}
const HH_ALL = { add: true, edit: true, del: true };
function hhPetKey(p) { return String((p && p.name) || '').trim().toLowerCase() + '|' + String((p && p.species) || 'dog'); }
function hhBucketOf(state, pid) {
  const b = (state.store && state.store[pid]) || null;
  if (b && Object.keys(b).length) return b;
  if (pid === state.activePetId) { const o = {}; PET_KEYS.forEach(k => { o[k] = state[k]; }); return o; }
  return b || {};
}
function hhSigOf(state) {
  const cur = {};
  (state.pets || []).forEach(p => {
    if (!p || !p.id) return;
    cur['pets:' + p.id] = hhJson(hhStrip(p));
    const b = hhBucketOf(state, p.id);
    HH_LISTS.forEach(k => (b[k] || []).forEach(x => { if (x && x.id) cur[k + ':' + x.id] = hhJson(hhStrip(x)); }));
  });
  return cur;
}
function hhResetSig() {
  try { ensurePets(); capturePet(); HH_SIG = hhSigOf(S); hhObjMap(); } catch (e) { HH_SIG = null; }
}
/* save() 가 호출: 바뀐 기록에 수정 시각을 남기고, 사라진 기록은 삭제표시 */
function hhStamp() {
  if (!HH_SIG) return;
  const now = Date.now(), me = hhMe();
  S.tomb = S.tomb || {};
  const cur = {};
  (S.pets || []).forEach(p => {
    if (!p || !p.id) return;
    const touch = (key, obj) => {
      const sg = hhJson(hhStrip(obj)); cur[key] = sg;
      if (HH_SIG[key] !== sg) { obj._u = now; if (me) obj._by = me; if (S.tomb[key]) delete S.tomb[key]; }
    };
    touch('pets:' + p.id, p);
    const b = (S.store && S.store[p.id]) || {};
    HH_LISTS.forEach(k => (b[k] || []).forEach(x => { if (x && x.id) touch(k + ':' + x.id, x); }));
  });
  const gone = [];
  Object.keys(HH_SIG).forEach(key => { if (!(key in cur) && key.indexOf('pets:') !== 0) { S.tomb[key] = now; const pid = HH_PID[key]; if (HH_OBJ[key] && pid && (S.pets || []).some(p => p && p.id === pid)) gone.push([key.slice(0, key.indexOf(':')), pid, HH_OBJ[key]]); } });
  HH_SIG = cur;
  try { hhObjMap(); if (gone.length && window.PetTrash) PetTrash.put(gone); } catch (e) {}
  const ks = Object.keys(S.tomb);
  if (ks.length > 5000) ks.sort((a, b) => S.tomb[a] - S.tomb[b]).slice(0, ks.length - 5000).forEach(k => { delete S.tomb[k]; });
}
/* 상대 기록(theirs)을 내 기록에 병합. 바뀐 게 있으면 true */
function hhMerge(theirs, grant, grants, self) {
  ensurePets(); capturePet();
  let changed = false;
  /* 권한: grant = 내가 이 보호자에게 준 것, grants = 보호자별 권한(계정 번호 → 권한). 기록에 고친 사람(_by)이 적혀 있으면 그 사람의 권한을 봅니다 */
  const g0 = grant || HH_ALL, gs = grants || {}, meId = hhMe();
  const gOf = t => (t && t._by && t._by !== meId && gs[t._by]) ? gs[t._by] : g0;
  const mineTomb = Object.assign({}, S.tomb || {});
  const tomb = Object.assign({}, mineTomb);
  const tt = theirs.tomb || {};
  /* 프로필 삭제 표시(pets: · petk:)는 다른 보호자 것을 받지 않습니다(2026-11-29 리즈 사고): 계정마다 첫 프로필 번호가 같아(p1) 남의 삭제가 내 다른 아이를 지웠음 — 프로필은 지운 사람 기기에서만 지워짐 */
  if (g0.del !== false) Object.keys(tt).forEach(k => { if (!self && /^pet[sk]:/.test(k)) return; if (!tomb[k] || tomb[k] < tt[k]) tomb[k] = tt[k]; });   /* 지우기를 막은 보호자의 삭제 표시는 받지 않습니다 */
  const keyToId = {};
  S.pets.forEach(p => { if (p && String(p.name || '').trim()) keyToId[hhPetKey(p)] = p.id; });
  (theirs.pets || []).forEach(tp => {
    if (!tp || !tp.id || !String(tp.name || '').trim()) return;
    const pk = hhPetKey(tp);
    let lid = self && S.pets.some(p => p.id === tp.id) ? tp.id : keyToId[pk];   /* 내 다른 기기의 판: 같은 번호의 아이로 합침(이름을 바꿔도 둘로 갈라지지 않게) */
    if (!lid) {
      const dAt = Math.max(+mineTomb['pets:' + tp.id] || 0, +mineTomb['petk:' + pk] || 0);
      if (dAt && !(self && (+tp._u || 0) > dAt)) return;   /* 내가 삭제한 프로필은 다시 들이지 않음 — 내 계정에서 그 뒤에 다시 만들거나 되살린 것은 들임(2026-11-29) */
      if (dAt) { delete tomb['pets:' + tp.id]; delete tomb['petk:' + pk]; }
      if (gOf(tp).add === false) return;
      lid = S.pets.some(p => p.id === tp.id) ? 'p' + uid() : tp.id;
      const np = hhClone(tp); np.id = lid;
      S.pets.push(np); S.store[lid] = {}; keyToId[pk] = lid; changed = true;
    } else {
      const mp = S.pets.find(p => p.id === lid);
      if (mp && gOf(tp).edit !== false && (tp._u || 0) > (mp._u || 0) && hhJson(hhStrip(tp)) !== hhJson(hhStrip(mp))) {
        const keep = mp.id; Object.keys(mp).forEach(f => { delete mp[f]; }); Object.assign(mp, hhClone(tp), { id: keep }); changed = true;
        if (lid === S.activePetId) S.pet = mp;
      }
    }
    const mb = S.store[lid] = S.store[lid] || {};
    const tb = hhBucketOf(theirs, tp.id);
    HH_LISTS.forEach(k => {
      if (!Array.isArray(mb[k])) mb[k] = [];
      const mine = mb[k], idx = new Map();
      mine.forEach((x, i) => { if (x && x.id) idx.set(x.id, i); });
      (tb[k] || []).forEach(t => {
        if (!t || !t.id) return;
        const dt = tomb[k + ':' + t.id] || 0;
        const i = idx.get(t.id);
        const g = gOf(t);
        if (i === undefined) {
          if (g.add === false) return;
          if (dt > (t._u || 0)) return;
          mine.push(hhClone(t)); idx.set(t.id, mine.length - 1); changed = true;
        } else {
          const m = mine[i], ms = hhJson(hhStrip(m)), ts = hhJson(hhStrip(t));
          if (ms !== ts && g.edit !== false) {
            const mu = m._u || 0, tu = t._u || 0;
            if (tu > mu || (tu === mu && ts > ms)) { mine[i] = hhClone(t); changed = true; }
          }
        }
      });
    });
    HH_OBJS.forEach(k => {
      const tv = tb[k]; if (!tv || typeof tv !== 'object') return;
      const mv = mb[k] = (mb[k] && typeof mb[k] === 'object') ? mb[k] : {};
      if (g0.add !== false) Object.keys(tv).forEach(f => { if (!(f in mv)) { mv[f] = hhClone(tv[f]); changed = true; } });
    });
  });
  /* 삭제 반영: 삭제표시가 기록의 마지막 수정보다 나중이면 제거 */
  S.pets.forEach(p => {
    const b = S.store[p.id]; if (!b) return;
    HH_LISTS.forEach(k => {
      if (!Array.isArray(b[k])) return;
      const keep = b[k].filter(x => !(x && x.id && (tomb[k + ':' + x.id] || 0) > (x._u || 0)));
      if (keep.length !== b[k].length) { b[k] = keep; changed = true; }
    });
  });
  const dl = [...new Set((S.deletedLogKeys || []).concat(g0.del !== false ? (theirs.deletedLogKeys || []) : []))].slice(-600);
  const dv = [...new Set((S.deletedVisitKeys || []).concat(g0.del !== false ? (theirs.deletedVisitKeys || []) : []))].slice(-400);
  if (dl.length !== (S.deletedLogKeys || []).length || dv.length !== (S.deletedVisitKeys || []).length) {
    S.deletedLogKeys = dl; S.deletedVisitKeys = dv;
    S.pets.forEach(p => { const b = S.store[p.id]; if (!b) return; if (Array.isArray(b.logs)) b.logs = cleanLogs(b.logs, dl); if (Array.isArray(b.visits)) b.visits = cleanVisits(b.visits, dv); });
    changed = true;
  }
  S.tomb = tomb;
  if (changed) {
    const b = S.store[S.activePetId] || {};
    PET_KEYS.forEach(k => { S[k] = b[k] !== undefined ? b[k] : (k === 'care' || k === 'checks' ? {} : []); });
    S.pet = S.pets.find(p => p.id === S.activePetId) || S.pets[0];
  }
  return changed;
}
const HH_SYNC = { seen: {}, busy: false, timer: null, skip: 0 };
function hhUiBusy() {
  const m = document.getElementById('modal'), sh = document.getElementById('sheet');
  if (m && m.classList.contains('on')) return true;
  if (sh && sh.classList.contains('on')) return true;
  const a = document.activeElement;
  return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
async function hhSyncPartners(force) {
  if (PREVIEW || !window.Auth || !Auth.cloud || !Auth.partnerStates || HH_SYNC.busy) return;
  if (!force) { if (document.hidden) return; if (HH_SYNC.skip > 0) { HH_SYNC.skip--; return; } }
  HH_SYNC.busy = true;
  try {
    const rows = await Auth.partnerStates(HH_SYNC.seen);
    if (!Array.isArray(rows) || !rows.length) { HH_SYNC.skip = 2; return; }
    const gs = {}; rows.forEach(r => { if (r && r.owner_id && r.grant) gs[r.owner_id] = r.grant; });
    /* 권한이 바뀌면(계정의 함께 쓰기에서 고침) 그 보호자의 기록을 다시 받아 새 권한으로 맞춥니다 */
    const gk = JSON.stringify(gs); if (HH_SYNC.gk !== undefined && HH_SYNC.gk !== gk) { HH_SYNC.gk = gk; HH_SYNC.seen = {}; HH_SYNC.skip = 0; setTimeout(() => hhSyncPartners(true), 300); return; } HH_SYNC.gk = gk;
    hhGotLoad(false);
    const todo = rows.filter(r => r && r.payload && typeof r.payload === 'object');
    if (!todo.length) return;
    if (hhUiBusy()) return;                       /* 입력 중에는 다음 확인 때 반영 */
    let any = false;
    todo.forEach(r => {
      try { if (hhMerge(r.payload, r.grant, gs)) any = true; HH_SYNC.seen[r.owner_id] = r.updated_at; } catch (e) {}
    });
    if (any) {
      hhResetSig();
      save(); render(); paintScan();
      toast('연결된 보호자의 기록을 반영했습니다');
    }
  } catch (e) { HH_SYNC.skip = 10; }
  finally { HH_SYNC.busy = false; }
}
/* 내가 받은 권한(sql/1214 ds_share_people): 상대가 추가 · 수정 · 삭제를 막아 두었으면 함께 관리 화면에 알립니다 */
const HH_GOT = { at: 0, list: [] };
async function hhGotLoad(force) {
  if (PREVIEW || !window.Auth || !Auth.cloud || !Auth.rest) return;
  if (!force && Date.now() - HH_GOT.at < 120000) return;
  HH_GOT.at = Date.now();
  try {
    const d = await Auth.rest('/rest/v1/rpc/ds_share_people', { method: 'POST', headers: { 'Accept-Profile': 'public', 'Content-Profile': 'public' }, body: JSON.stringify({ p_svc: 'pet' }) });
    const was = JSON.stringify(HH_GOT.list);
    HH_GOT.list = Array.isArray(d) ? d : [];
    if (was !== JSON.stringify(HH_GOT.list) && S.route === 'share' && !hhUiBusy()) render();
  } catch (e) {}
}
function hhGotNote() {
  const L = (HH_GOT.list || []).filter(x => x && x.got && (x.got.view === false || x.got.add === false || x.got.edit === false || x.got.del === false));
  if (!L.length) return '';
  return `<div class="hh-perm" role="note">${L.map(x => {
    const g = x.got, off = [];
    if (g.view === false) return `<p><b>${esc(x.name)}</b> 님이 보기를 꺼 두어, 이분의 기록은 새로 받아 오지 않습니다.</p>`;
    const did = [];
    if (g.add === false) { off.push('추가'); did.push('새로 추가한 기록'); } if (g.edit === false) { off.push('수정'); did.push('수정한 내용'); } if (g.del === false) { off.push('삭제'); did.push('삭제한 기록'); }
    return `<p><b>${esc(x.name)}</b> 님이 ${off.join(' · ')} 권한을 꺼 두었습니다. 내가 ${did.join(', ')}은 이분에게 반영되지 않습니다.</p>`;
  }).join('')}<p class="s">권한은 가록 내 계정의 「함께 쓰기」에서 서로 정합니다.</p></div>`;
}
/* 실시간 반영(2026-11-13): 공동 보호자가 기록하면(datasmith-sync.js 신호) 20초를 기다리지 않고 바로 가져옵니다 */
window.addEventListener('ds:shared-changed', e => { const d = e && e.detail; if (d && d.svc === 'pet' && !d.mine && HH_SYNC.timer) hhSyncPartners(true); });
function hhStartSync() {
  clearInterval(HH_SYNC.timer);
  HH_SYNC.seen = {}; HH_SYNC.skip = 0;
  setTimeout(() => hhSyncPartners(true), 2500);
  HH_SYNC.timer = setInterval(() => hhSyncPartners(false), 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hhSyncPartners(false); });
}

function visitsSorted() {
  return (S.visits || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
function viewVisits() {
  S.visits = cleanVisits(S.visits, S.deletedVisitKeys);
  const all = visitsSorted();
  const list = all.filter(v => visitMatches(v, VISIT_FILTER));
  const y = new Date().getFullYear();
  const thisYear = all.filter(v => String(v.date || '').startsWith(String(y)));
  const cost = thisYear.reduce((s, v) => s + (Number(v.cost) || 0), 0);
  const last = all[0];
  const freq = {};
  all.forEach(v => visitTokens(v).forEach(t => { freq[t] = (freq[t] || 0) + 1; }));
  const chips = Object.keys(freq).map(k => ({ k: k, n: freq[k] })).sort((a, b) => b.n - a.n).slice(0, 8);
  const apptN = all.filter(v => /예약/.test(String(v.reason || ''))).length;
  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Hospital visits · ${list.length}건</div>
      <h1>병원에 다녀온 기록을<br>한 줄씩 남겨 두시길 바랍니다.</h1>
      <p class="ph-sub">진료 이유·처방·비용을 모아 두면 다음에 병원 갈 때 바로 보여 줄 수 있습니다.</p>
    </div>
    <div class="ph-right">
      <button class="btn btn-line" data-act="visits-bulk">검사지·기록 붙여넣기</button>
      <button class="btn btn-primary" data-act="add-visit">＋ 내원 기록</button>
    </div>
  </div>

  <div class="stat4" style="margin-bottom:16px">
    <div class="s"><div class="k">올해 내원</div><div class="v">${thisYear.length}<small>회</small></div></div>
    <div class="s"><div class="k">올해 진료비</div><div class="v">${cost.toLocaleString()}<small>원</small></div></div>
    <div class="s"><div class="k">최근 내원</div><div class="v" style="font-size:15px">${last ? esc(last.date || '—') : '—'}</div><div class="d">${last ? esc(last.hospital || '') : '기록 없음'}</div></div>
  </div>

  <div class="visit-add" data-ds-new="2026-11-23" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px">
    <button class="btn btn-primary btn-sm" data-act="add-visit">＋ 내원 기록</button>
    <button class="btn btn-line btn-sm" data-ck="add" data-ds-new="2026-11-26">＋ 종합검진 결과</button>
    <button class="btn btn-line btn-sm" data-act="visits-bulk">검사지·기록 붙여넣기</button>
  </div>
  <div class="sec-head"><h2>내원 기록</h2><span class="rule"></span><span class="side">${list.length}건${VISIT_FILTER ? ' · 필터 적용' : ''} · 최신순</span></div>
  <div class="vf-chips">
    <button class="vf-chip ${VISIT_FILTER ? '' : 'on'}" data-act="visit-filter" data-f="">전체 ${all.length}</button>
    ${chips.map(c => `<button class="vf-chip ${VISIT_FILTER === c.k ? 'on' : ''}" data-act="visit-filter" data-f="${esc(c.k)}">${esc(c.k)} ${c.n}</button>`).join('')}
    ${apptN ? `<button class="vf-chip ${VISIT_FILTER === 'appt' ? 'on' : ''}" data-act="visit-filter" data-f="appt">예약 ${apptN}</button>` : ''}
  </div>
  ${list.length ? `<div class="visit-tools">
    <button class="btn btn-line btn-sm" data-act="visits-select-all">전체 선택</button>
    <span class="vt-n">${VISIT_SEL.size}건 선택</span>
    <button class="btn btn-line btn-sm" data-act="visits-del-selected" ${VISIT_SEL.size ? '' : 'disabled style="opacity:.45"'}>선택 삭제</button>
    <button class="btn btn-line btn-sm" data-act="visits-del-all" style="color:#B4483A;border-color:#E3BDB6;margin-left:auto">전체 삭제</button>
  </div>` : ''}
  <div class="card">
    ${!list.length ? `<div class="empty" style="padding:44px 20px"><p><b>${esc(VISIT_FILTER === 'appt' ? '예약' : VISIT_FILTER)}</b> 조건에 맞는 기록이 없습니다.</p><button class="btn btn-line btn-sm" style="margin-top:10px" data-act="visit-filter" data-f="">전체 보기</button></div>` : ''}
    ${list.length ? list.map(v => `
      <div class="visit-row ${VISIT_SEL.has(v.id) ? 'sel' : ''}">
        <label class="vcheck-wrap"><input type="checkbox" class="vcheck" data-act="visit-check" data-v="${v.id}" ${VISIT_SEL.has(v.id) ? 'checked' : ''}><span></span></label>
        <div class="vr-date" data-act="edit-visit" data-v="${v.id}" style="cursor:pointer"><b>${esc((v.date || '').replace(/-/g, '.'))}</b><span>${esc(v.hospital || '병원')}</span></div>
        <div class="vr-main" data-act="edit-visit" data-v="${v.id}" style="cursor:pointer">
          <div class="vr-t">${esc(v.reason || '진료')}${v.diagnosis ? ` <span class="tag n" style="margin-left:4px">${esc(v.diagnosis)}</span>` : ''}</div>
          ${v.note ? `<div class="vr-n">${esc(v.note)}</div>` : ''}
        </div>
        <div class="vr-cost mono">${v.cost ? Number(v.cost).toLocaleString() + '원' : '—'}</div>
        <div class="visit-acts"><button class="wk-btn" data-act="edit-visit" data-v="${v.id}" aria-label="${esc(v.reason || '진료')} 열기 · 수정 · 삭제" style="min-width:40px">›</button></div>
      </div>`).join('') : `<div class="empty"><div class="ic">＋</div><p>아직 내원 기록이 없습니다.</p></div>`}
  </div>`;
}

function visitModal(id) {
  const v = id ? (S.visits || []).find(x => x.id === id) : null;
  openModal(`
    <div class="m-head"><div><h3>${v ? '내원 기록 수정' : '내원 기록'}</h3><div class="s">진료 이유와 처방을 남깁니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="grid2">
        <div class="field"><label>날짜</label><input class="input" type="date" id="viDate" value="${esc(v ? v.date : dkey())}"></div>
        <div class="field"><label>진료비 (원)</label><input class="input" type="text" inputmode="numeric" maxlength="13" data-comma id="viCost" value="${v && v.cost ? Number(v.cost).toLocaleString('ko-KR') : ''}" placeholder="예: 35,000"></div>
      </div>
      <div class="field" style="margin-top:12px"><label>병원</label><input class="input" id="viHospital" value="${esc(v ? v.hospital : '')}" placeholder="예: ○○동물병원"></div>
      <div class="field" style="margin-top:12px"><label>진료 이유 <b style="color:#C0453B;font-weight:600">필수</b></label><input class="input" id="viReason" value="${esc(v ? v.reason : '')}" placeholder="예: 예방접종, 피부 발진, 정기검진"></div>
      <div class="field" style="margin-top:12px"><label>진단 · 처치</label><input class="input" id="viDiag" value="${esc(v ? v.diagnosis : '')}" placeholder="예: 심장사상충 예방 1차"></div>
      <div class="field" style="margin-top:12px"><label>메모</label><textarea class="input" id="viNote" rows="3" style="height:auto;font-family:inherit;line-height:1.6;padding:10px" placeholder="처방약, 다음 내원일, 특이사항">${esc(v ? v.note || '' : '')}</textarea></div>
      ${v ? '' : (window.PetChain ? PetChain.block('pet.visit') : '')}
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="save-visit" data-v="${v ? v.id : ''}">저장</button></div>`, true);
}

const VISIT_PROMPT = "첨부한 동물병원 진료 기록(영수증·진료비 내역서·처방전)을 읽고 아래 형식으로만 정리해줘.\n설명이나 인사말 없이 한 줄에 한 번의 내원만.\n\n2026.07.25 | ○○동물병원 | 심장사상충 예방 | 심장사상충 예방 1차 | 32000\n\n날짜 | 병원 | 진료 사유 | 진단·처치 | 진료비(숫자만)";

function visitsBulkModal() {
  openModal(`
    <div class="m-head"><div><h3>내원 기록 일괄 입력</h3><div class="s">AI가 정리한 표를 붙여넣으면 알아서 나눠 담습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="scan-guide" style="margin-top:0">
        <div class="sg-h"><b>사진·영수증으로 정리하기</b><span>3단계</span></div>
        <ol class="sg-steps">
          <li><i>1</i><span>진료비 영수증·진료 내역서·처방전을 <b>사진으로 찍으시길 바랍니다.</b></span></li>
          <li><i>2</i><span>AI 도구에 올리고 <b>아래 요청 문구</b>를 그대로 보내시길 바랍니다.</span></li>
          <li><i>3</i><span>나온 답변을 그대로 복사해서 붙여넣으시길 바랍니다.</span></li>
        </ol>
        <div class="sg-prompt">
          <textarea id="visitPrompt" readonly rows="5">${esc(VISIT_PROMPT)}</textarea>
          <button class="btn btn-line btn-sm" data-act="copy-visit-prompt">문구 복사</button>
        </div>
      </div>
      <div class="field" style="margin-top:14px"><label>붙여넣기 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 한 줄에 한 번 · | 로 구분</span></label>
        <textarea class="input" id="visitBulk" rows="7" style="font-family:var(--mono);font-size:12px" placeholder="2026.07.25 | ○○동물병원 | 심장사상충 예방 | 심장사상충 예방 1차 | 32000"></textarea>
      </div>
      <div class="tiny muted" style="margin-top:8px">구분 기호가 없어도 날짜로 시작하면 알아봅니다. 금액은 숫자만 읽습니다.</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="visits-bulk-apply">인식해서 등록</button></div>`, true);
}

function visitKey(v) { return [v.date || '', (v.hospital || '').trim(), (v.reason || '').trim()].join('|'); }
let LAST_VISIT_BATCH = [];

function parseVisitText(txt) {
  const out = { ok: [], dup: [], fail: [] };
  const existing = new Map();
  (S.visits || []).forEach(v => existing.set(visitKey(v), v));
  const seen = new Set(existing.keys());
  String(txt || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
    if (/^(날짜|일자|병원|진료|구분|date|hospital|no\.?)/i.test(line)) return;
    if (/^[\s\-–—|]+$/.test(line)) return;
    const dm = line.match(/((?:20|19)\d{2}|\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
    if (!dm) { out.fail.push({ line: line, reason: '날짜를 찾지 못했습니다' }); return; }
    let y = dm[1]; if (y.length === 2) y = '20' + y;
    const date = y + '-' + pad(dm[2]) + '-' + pad(dm[3]);

    const parts = line.split(/\s*[|｜\t]\s*/).map(x => x.trim());
    let hospital = '', reason = '', diagnosis = '', cost = '';
    if (parts.length >= 3) {
      hospital = parts[1] || '';
      reason = parts[2] || '';
      diagnosis = parts[3] || '';
      cost = (parts[4] || '').replace(/[^\d]/g, '');
    } else {
      let rest = line.replace(dm[0], '').replace(/[|｜\t]/g, ' ').trim();
      const cm = rest.match(/([\d,]{3,})\s*원?\s*$/);
      if (cm) { cost = cm[1].replace(/[^\d]/g, ''); rest = rest.replace(cm[0], '').trim(); }
      const seg = rest.split(/\s{2,}|,\s*|\s+-\s+/).filter(Boolean);
      hospital = seg[0] || '';
      reason = seg.slice(1).join(' ') || '';
    }
    const clean = t => String(t || '').replace(/^[\-–—:]\s*/, '').replace(/\s+/g, ' ').trim();
    hospital = clean(hospital); reason = clean(reason); diagnosis = clean(diagnosis);
    if (/^[\-–—]?$/.test(hospital)) hospital = '';
    if (!hospital) { out.fail.push({ line: line, reason: '병원 이름이 없습니다' }); return; }
    if (!reason || /^[\-–—]$/.test(reason)) { out.fail.push({ line: line, reason: '진료 이유가 없습니다' }); return; }
    if (diagnosis === reason) diagnosis = '';
    if (/^\d{1,2}\.\s/.test(hospital)) hospital = hospital.replace(/^\d{1,2}\.\s*/, '');

    const rec = { id: uid(), date: date, hospital: hospital, reason: reason, diagnosis: diagnosis,
      cost: Number(cost) || 0, note: '' };
    const key = visitKey(rec);
    if (seen.has(key)) {
      out.dup.push({ rec: rec, existing: existing.get(key) || null, line: line });
      return;
    }
    seen.add(key);
    out.ok.push(rec);
  });
  return out;
}

function visitBulkResult(res) {
  const okN = res.ok.length, dupN = res.dup.length, failN = res.fail.length;
  openModal(`
    <div class="m-head"><div><h3>불러오기 결과</h3><div class="s">새 기록 ${okN}건 · 중복 ${dupN}건 · 실패 ${failN}건</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      ${okN ? `<div class="vb-sec"><div class="vb-h ok">등록됨 ${okN}건</div>
        <div class="bulk-list">${res.ok.map(r => '<div class="bulk-row"><span>' + esc((r.date || '').replace(/-/g, '.')) + ' · ' + esc(r.hospital) + '</span><span class="vb-sub">' + esc(r.reason) + '</span></div>').join('')}</div></div>` : ''}
      ${dupN ? `<div class="vb-sec"><div class="vb-h warn">중복 ${dupN}건 — 등록하지 않았습니다</div>
        <div class="bulk-list">${res.dup.map(d => `<div class="bulk-row"><span>${esc((d.rec.date || '').replace(/-/g, '.'))} · ${esc(d.rec.hospital)}</span><span class="vb-sub">${esc(d.rec.reason)}</span></div>`).join('')}</div>
        <div class="vb-note">같은 날짜·병원·이유의 기록이 이미 있습니다. 새 값으로 덮어쓰려면 아래 <b>덮어쓰기 승인</b>을 눌러 주시길 바랍니다.</div></div>` : ''}
      ${failN ? `<div class="vb-sec"><div class="vb-h bad">실패 ${failN}건</div>
        <div class="bulk-list">${res.fail.map(f => '<div class="bulk-row"><span class="vb-line">' + esc(f.line.slice(0, 44)) + '</span><span class="vb-why">' + esc(f.reason) + '</span></div>').join('')}</div></div>` : ''}
      ${!okN && !dupN && !failN ? '<p class="tiny muted">읽은 줄이 없습니다.</p>' : ''}
    </div>
    <div class="m-foot" style="flex-wrap:wrap">
      ${okN ? `<button class="btn btn-line btn-sm" data-act="visits-bulk-undo">방금 등록 ${okN}건 철회</button>` : ''}
      ${dupN ? `<button class="btn btn-line btn-sm" data-act="visits-dup-approve">중복 덮어쓰기 승인</button>` : ''}
      <button class="btn btn-primary" style="flex:1" data-act="close-modal">확인</button>
    </div>`, true);
}

/* 프로필 카드 「수정」으로 들어오면 접어 둔 「기본 정보」를 펼쳐 보여 줌(2026-11-26 시안 정리 — 설정에는 2칸 그림 카드만 먼저) */
let PS_OPEN = false, PS_KEEP = false;
document.addEventListener('toggle', (e) => { if (e.target && e.target.classList && e.target.classList.contains('ps-basic')) PS_KEEP = e.target.open; }, true);
function psOpen() { const o = PS_OPEN; PS_OPEN = false; if (o) PS_KEEP = true; if (o) setTimeout(() => { const d = document.querySelector('.ps-basic'); if (d) try { d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }, 80); return o || PS_KEEP; }
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-gpc-edit]')) PS_OPEN = true; }, true);
function viewProfile() {
  const p = S.pet, s = sp();
  const groups = {};
  (p.allergies || []).slice();
  const members = s.members.concat(['닭고기', '소고기', '유제품', '곡물', '계란', '생선', '첨가물']);
  const uniq = [...new Set(members)];
  uniq.forEach(m => {
    const key = MEMBER_KEY[m];
    const g = key && ALLERGENS[key] ? ALLERGENS[key].group : '직접 등록';
    (groups[g] = groups[g] || []).push(m);
  });
  const customAll = (p.custom || []).filter(c => !uniq.includes(c));

  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Pet profile</div>
      <h1>${esc(p.name)} 기준으로<br>모든 기록을 봅니다.</h1>
      <p class="ph-sub">종류를 바꾸면 메뉴와 알러지 체크리스트도 함께 바뀝니다.</p>
    </div>
    <div class="ph-right"><button class="btn btn-primary" data-act="save-profile">변경 저장</button></div>
  </div>

  <div class="card ps-alg" style="margin-bottom:16px">
    ${allergyBoard() || '<div class="alb"><div class="alb-h" style="margin-bottom:10px"><b>알러지</b></div><button class="btn btn-primary btn-block" data-ae="open">알러지 추가 · 수정</button></div>'}
    <div class="ps-alg-more">
<details class="allerg-all" style="margin-top:10px"><summary style="cursor:pointer;font-size:13px;font-weight:700;padding:8px 0">전체 목록에서 고르기</summary>
        ${Object.keys(groups).map(g => `
          <div class="allerg-group">
            <div class="ag-h"><span class="t">${esc(g)}</span><span class="c">${groups[g].length}</span></div>
            <div class="chip-wrap">
              ${groups[g].map(m => { const on = (p.allergies || []).includes(m); return `<button class="chip sig ${on ? 'on' : ''}" data-act="toggle-allergen" data-v="${esc(m)}">${esc(m)}${on ? ' ' + pctTag(m) : ''}</button>`; }).join('')}
            </div>
          </div>`).join('')}
        ${customAll.length ? `<div class="allerg-group"><div class="ag-h"><span class="t">직접 등록</span><span class="c">${customAll.length}</span></div>
          <div class="chip-wrap">${customAll.map(c => `<button class="chip sig on" data-act="toggle-allergen" data-v="${esc(c)}">${esc(c)} ${pctTag(c)}</button>`).join('')}</div></div>` : ''}
        <div class="pal-add">
          <input class="input" id="customAllergy" placeholder="목록에 없으면 직접 입력 (예: 오리)" aria-label="알러지 직접 입력">
          <button class="btn btn-primary btn-sm" data-act="add-allergy">추가</button>
        </div>
        <div class="pal-sub"><button class="btn btn-line btn-sm" data-act="allergy-bulk">검사지 붙여넣기</button></div>
        </details>
        ${allergyVerRow()}
    </div>
  </div>


  <div class="dash-grid">
    <div>
      <details class="card ps-basic"${psOpen() ? ' open' : ''}><summary class="ps-sum"><span class="ps-ic">${ICON[p.species] || ICON.other}</span><span class="ps-t"><b>기본 정보</b><small>${[p.name, s.label, p.breed, p.birth ? p.birth.replace(/-/g, '.') : '', p.weight ? p.weight + 'kg' : ''].filter(Boolean).map(esc).join(' · ')}</small></span><span class="ps-c" aria-hidden="true">›</span></summary>
      <div class="card-pad" style="padding-top:4px">
        <div class="field"><label>이름</label><input class="input" id="pName" value="${esc(p.name)}" placeholder="아이 이름"></div>

        <div class="field" style="margin-top:16px">
          <label>종류 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 종에 맞게 메뉴가 바뀝니다</span></label>
          <div class="species-grid">
            ${rankByPop('species', Object.keys(SPECIES)).map(k => `
              <button class="sp ${p.species === k ? 'on' : ''}" data-act="set-species" data-v="${k}">
                <span class="ic">${ICON[k]}</span>
                <span class="nm">${SPECIES[k].label}</span>
                <span class="en">${SPECIES[k].en}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="grid2" style="margin-top:14px">
          <div class="field">
            <label>품종</label>
            <input class="input" id="pBreed" list="breedList" value="${esc(p.breed || '')}" placeholder="목록에 없으면 직접 입력">
            <datalist id="breedList">${rankByPop('breed', s.breeds || []).map(b => `<option value="${esc(b)}">`).join('')}</datalist>
          </div>
          <div class="field">
            <label>생년월일</label>
            <input class="input" id="pBirth" type="date" value="${esc(p.birth || '')}" style="font-family:var(--mono)">
          </div>
        </div>

        <div class="grid2" style="margin-top:14px">
          <div class="field"><label>체중 (kg)</label><input class="input" id="pWeight" type="number" step="0.1" value="${esc(p.weight || '')}" style="font-family:var(--mono)"></div>
          <div class="field"><label>성별</label>
            <select class="select" id="pSex">${sexOptionsHtml(p)}</select>
          </div>
        </div>
        ${(() => { /* 2026-11-23 대표 「긴 설명은 ? 안으로」: 첫 문장(계수)만 보이고 근거 · 설명은 ? */ const t = sexNeuterSummary(p), i = t.indexOf('. '); const a = i > 0 ? t.slice(0, i + 1) : t, b = i > 0 ? t.slice(i + 2) : ''; return `<div class="tiny" style="color:var(--ink-3);margin-top:10px;line-height:1.55">${esc(a)} ${b ? `<details class="dsq"><summary aria-label="설명 보기">?</summary><div>${esc(b)}</div></details>` : ''}</div>`; })()}
        <div class="field" style="margin-top:14px"><label>지병 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 고르면 관련 기록의 흐름을 보고서에서 참고로 보여 드립니다(진단 아님)</span></label>
          <div class="dc-chips" style="margin:4px 0 8px">${(p.conditions || []).length ? (p.conditions || []).map(c => '<span>' + esc(c) + '</span>').join('') : '<span style="background:transparent;color:var(--ink-3);font-weight:500;padding:0">고른 지병이 없습니다</span>'}</div>
          <button class="btn btn-line btn-sm" type="button" data-pet-cond="1">지병 고르기</button></div>
        <button class="btn btn-primary btn-block" data-act="save-profile" style="margin-top:12px">저장하기</button>
      </div></details>


      <div class="sec-head"><h2>${esc(s.label)} 맞춤 케어 메뉴</h2><span class="rule"></span><span class="side">${careItems().length}개 사용</span></div>
      <div class="card card-pad" style="padding-top:6px;padding-bottom:8px">
        ${(s.care || []).map(i => `
          <div class="sw-row">
            <div style="flex:1"><div class="t">${esc(i.label)}</div><div class="d">${esc(i.hint || '')}</div></div>
            <button class="switch ${!(S.pet.careOff || []).includes(i.k) ? 'on' : ''}" data-act="toggle-caremenu" data-k="${i.k}"></button>
          </div>`).join('')}
        ${(S.pet.careCustom || []).map(i => `
          <div class="sw-row">
            <div style="flex:1"><div class="t">${esc(i.label)}</div><div class="d">직접 추가</div></div>
            <button class="switch on" data-act="del-caremenu" data-k="${i.k}"></button>
          </div>`).join('')}
        <div class="row" style="margin-top:10px;gap:6px">
          <input class="input" id="customCare" placeholder="우리 아이만의 케어 항목 추가" style="height:36px">
          <button class="btn btn-line btn-sm" style="height:36px" data-act="add-caremenu">추가</button>
        </div>
      </div>
    </div>

    <div>

      <!-- 「데이터」 카드(건수·백업 불러오기·계정·함께 쓰기)는 뺐습니다(2026-11-12 대표 지시). 백업·복원은 내 계정의 통합 백업, 함께 쓰기는 내 계정에서 합니다.
           내 기록을 직접 지우는 길은 남겨야 해서 「내 기록 초기화」만 맨 아래에 둡니다. -->
      ${window.DS_CHAIN ? DS_CHAIN.settingsHtml() : ''}
      <button class="btn btn-line btn-sm btn-block" data-act="reset-demo" style="color:var(--signal);border-color:#EFC9CD;margin-top:14px">내 기록 초기화</button>
    </div>
  </div>`;
}

/* =========================================================
   온보딩 · 가입
   ========================================================= */
let onbStep = 0;
let onbDraft = null;
function initDraft() {
  onbDraft = { name: '', species: 'dog', breed: '', birth: '', weight: '', sex: '남아', neutered: true, allergies: [], custom: [] };
}
function showOnboarding() {
  if (!onbDraft) initDraft();
  onbStep = 0;
  $('#onb').className = 'onb on';
  renderOnb();
}
function renderOnb() {
  if (!onbDraft) initDraft();
  const d = onbDraft;
  const s = SPECIES[d.species] || SPECIES.other;
  const members = [...new Set(s.members.concat(['닭고기', '소고기', '유제품', '곡물', '계란', '생선', '첨가물']))];
  let body = '';

  if (onbStep === 0) {
    body = `
      <div class="field"><label>아이 이름</label>
        <input class="input" id="onbName" value="${esc(d.name)}" placeholder="예: ○○" autocomplete="off"></div>
      <div class="field" style="margin-top:18px"><label>종류</label>
        <div class="species-grid" style="margin-top:4px">
          ${rankByPop('species', Object.keys(SPECIES)).map(k => `
            <button class="sp ${d.species === k ? 'on' : ''}" data-act="onb-species" data-v="${k}">
              <span class="ic">${ICON[k]}</span><span class="nm">${SPECIES[k].label}</span><span class="en">${SPECIES[k].en}</span>
            </button>`).join('')}
        </div>
        <div class="hint" style="margin-top:8px">종류를 고르면 품종 목록과 메뉴가 함께 바뀝니다.</div>
      </div>`;
  } else if (onbStep === 1) {
    body = `
      <div class="grid2">
        <div class="field"><label>품종</label>
          <input class="input" id="onbBreed" list="onbBreeds" value="${esc(d.breed)}" placeholder="목록에 없으면 직접 입력">
          <datalist id="onbBreeds">${rankByPop('breed', s.breeds || []).map(b => `<option value="${esc(b)}">`).join('')}</datalist>
        </div>
        <div class="field"><label>체중 (kg)</label><input class="input" id="onbWeight" type="number" step="0.1" value="${esc(d.weight)}" style="font-family:var(--mono)"></div>
      </div>
      <div class="grid2" style="margin-top:14px">
        <div class="field"><label>생년월일</label><input class="input" id="onbBirth" type="date" value="${esc(d.birth)}" style="font-family:var(--mono)"></div>
        <div class="field"><label>성별</label>
          <select class="select" id="onbSex">${sexOptionsHtml(d)}</select>
        </div>
      </div>
      <div class="alert g" style="margin-top:18px"><span class="ai">i</span><div>${esc(s.careNote || '기록이 쌓이면 알러지 패턴을 함께 살펴봐 드립니다.')}</div></div>`;
  } else {
    body = `
      <div class="field">
        <label>알러지 <span style="font-weight:400;color:var(--ink-3);font-size:11px">여러 개 선택 가능 · 나중에 언제든 수정</span></label>
        <div class="chip-wrap" style="margin-top:6px">
          ${members.map(m => `<button class="chip sig ${d.allergies.includes(m) ? 'on' : ''}" data-act="onb-allergy" data-v="${esc(m)}">${esc(m)}</button>`).join('')}
        </div>
      </div>
      ${d.custom.length ? `<div class="chip-wrap" style="margin-top:10px">${d.custom.map(c => `<button class="chip sig on" data-act="onb-allergy" data-v="${esc(c)}">${esc(c)} <span class="x">✕</span></button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:10px;gap:6px">
        <input class="input" id="onbCustom" placeholder="목록에 없으면 직접 입력" style="height:36px">
        <button class="btn btn-line btn-sm" style="height:36px" data-act="onb-add-custom">추가</button>
      </div>
      <div class="alert a" style="margin-top:16px"><span class="ai">!</span><div>체크한 알러지는 <b>성분 분석</b>과 <b>급여 기록</b>의 기준으로 저장됩니다.</div></div>
      <div class="tiny muted" style="margin-top:12px">선택 ${d.allergies.length}개 · ${esc(d.name || '이름 미입력')}</div>`;
  }

  $('#onbIn').innerHTML = `
    <div class="onb-top">
      <div class="brand" style="padding:0">
        <div class="ko">다이어리<span>.</span></div>
        <div class="en">가록 · 반려동물</div>
      </div>
    </div>
    <h1>어떤 아이와<br>함께하시나요?</h1>
    <div class="sub">이름과 종류만 알려 주시면 바로 시작합니다. 품종 · 체중 · 알러지는 프로필에서 언제든 더할 수 있습니다.</div>
    ${body}
    <div class="onb-foot">
      <button class="btn btn-primary" style="flex:1" data-act="onb-quick">시작하기</button>
    </div>`;
}

/* =========================================================
   기록 기반 조언 보고서
   ========================================================= */
function openAdviceReport() {
  const snap = computeSnapshot();
  const rec = Object.assign({}, snap);
  const notes = [];
  if (snap.treatPct > 15) {
    rec.treatPct = 10;
    notes.push(['간식 비중이 높습니다', `최근 7일 기록 중 간식이 <b>${snap.treatPct}%</b>입니다. 하루 총 급여량의 10% 이하로 줄이면 알러지 노출을 크게 줄일 수 있습니다. 훈련용 간식은 사료를 나눠 쓰는 게 안전합니다.`]);
  }
  if (snap.mealsPerDay < 3) {
    rec.mealsPerDay = S.pet.species === 'cat' ? 3 : 4;
    notes.push(['급여 횟수를 나눠 주시길 바랍니다', `하루 <b>${snap.mealsPerDay}회</b>는 공복이 길어 구토·위산 역류가 생길 수 있습니다. 1회량을 줄이고 횟수를 늘리면 소화 부담이 줍니다.`]);
  }
  if (snap.exposureWeek > 0) {
    rec.exposureWeek = 0;
    notes.push(['알러지 노출이 남아 있습니다', `최근 7일 위험 성분이 <b>${snap.exposureWeek}회</b> 기록됐습니다. 의심되는 성분을 8주간 완전히 빼야 반응 여부를 알 수 있습니다.`]);
  }
  if (snap.proteinCount > 2) {
    rec.proteinCount = 2;
    notes.push(['단백질 종류를 줄여 보시길 바랍니다', `최근 단백질이 <b>${snap.proteinCount}종</b> 기록됐습니다. 한 가지 단백질로 8주 고정하면 원인을 찾기 쉽습니다.`]);
  }
  rec.observeDays = Math.max(snap.observeDays, 28);
  if (notes.length < 2) notes.push(['기록 습관이 좋습니다', '급여와 반응을 꾸준히 남기고 있습니다. 이대로 4주 이어가면 패턴이 더 또렷해집니다.']);

  openModal(`
    <div class="m-head">
      <div><h3>내 기록 점검</h3><div class="s">최근 7일 기록 ${S.logs.filter(l => new Date(l.ts) >= daysAgo(7)).length}건 기준 · 규칙 기반 분석</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button>
    </div>
    <div class="m-body">
      <div class="row" style="gap:8px;margin-bottom:12px;flex-wrap:wrap">
        <span class="tag g">${esc(S.pet.name)}</span>
        <span class="tag line">${esc(sp().label)}</span>
        ${petAllergens().map(a => `<span class="tag r">${esc(a)}</span>`).join('')}
      </div>
      <div class="eyebrow" style="margin-bottom:8px">지금 → 권장</div>
      ${diffTable(rec, snap)}
      <div style="margin-top:18px">
        ${notes.map((n, i) => `<div style="display:flex;gap:10px;padding:11px 0;border-top:1px solid var(--line)">
          <span class="mono" style="font-size:10px;color:var(--signal);font-weight:600;padding-top:2px">${String(i + 1).padStart(2, '0')}</span>
          <div><div style="font-size:13px;font-weight:600;letter-spacing:-.01em">${n[0]}</div>
          <div class="tiny" style="color:var(--ink-3);margin-top:2px;line-height:1.7">${n[1]}</div></div>
        </div>`).join('')}
      </div>
      <div class="alert a" style="margin-top:14px"><span class="ai">!</span><div>규칙으로 정리한 요약입니다. 진단은 수의사와 먼저 상담하시길 바랍니다.</div></div>
    </div>
    <div class="m-foot">
      <button class="btn btn-primary btn-sm" style="flex:1" data-act="close-modal">확인</button>
    </div>`);   /* 「이 내용으로 질문하기」(커뮤니티로 보내던 단추)는 뺌 — 커뮤니티를 닫았음(2026-11-29 대표 「연계 기능 없애야지」) */
}

function syncProfileForm() {
  if (S.route !== 'profile') return;
  const val = id => { const e = $('#' + id); return e ? e.value : null; };
  /* v3.10.0 이용자가 바꾼 칸만 저장 — 화면에 보이는 값과 저장된 값이 같으면 손대지 않음(데이터 변형 금지, OPERATING_RULES 18) */
  const same = (k, v) => String(S.pet[k] == null ? '' : S.pet[k]) === String(v);
  if (val('pName') != null && !same('name', val('pName')) && val('pName').trim()) S.pet.name = val('pName').trim();
  if (val('pBreed') != null && !same('breed', val('pBreed'))) S.pet.breed = val('pBreed').trim();
  if (val('pBirth') != null && !same('birth', val('pBirth'))) S.pet.birth = val('pBirth');
  if (val('pWeight') != null && !same('weight', val('pWeight')) && Number(val('pWeight'))) S.pet.weight = Number(val('pWeight'));
  /* 사용자가 성별 칸을 직접 바꿨을 때만 저장(다른 항목을 눌렀다고 성별을 다시 쓰지 않음) */
  if (val('pSex') != null && val('pSex') !== 'keep' && val('pSex') !== sexCode(S.pet)) {
    const r = sexFromCode(val('pSex'));
    if (r.neutered && !S.pet.neutered) S.pet.neuteredAt = dkey();
    if (!r.neutered) S.pet.neuteredAt = null;
    S.pet.sex = r.sex; S.pet.neutered = r.neutered;
  }
}

/* 성별 선택: 남아 · 남아(중성화) · 여아 · 여아(중성화) · 기타 — 저장은 기존처럼 sex + neutered 두 값 */
const SEX_OPTS = [['m', '남아'], ['mn', '남아(중성화)'], ['f', '여아'], ['fn', '여아(중성화)'], ['o', '선택 안함']];
/* v3.10.0 저장된 성별 글자가 「여아」「없음」이 아니어도(엑셀 일괄 입력의 「여」「암컷」「여아(중성화)」「female」 등) 그대로 알아봅니다.
   예전에는 모르는 값을 모두 「남아」로 보여 줘서, 프로필 화면에서 다른 항목을 누를 때 성별이 「남아」로 바뀌어 저장되는 문제가 있었습니다. */
function sexKind(v) { const t = String(v == null ? '' : v).trim().toLowerCase(); if (!t) return ''; if (/없음|기타|모름|other|unknown/.test(t)) return 'o'; if (/여|암|female|^f$|girl/.test(t)) return 'f'; if (/남|수컷|male|^m$|boy/.test(t)) return 'm'; return '?'; }
function sexCode(p) { p = p || {}; const k = sexKind(p.sex), n = !!p.neutered || /중성화/.test(String(p.sex || '')); return k === 'o' ? 'o' : k === 'f' ? (n ? 'fn' : 'f') : k === 'm' ? (n ? 'mn' : 'm') : 'keep'; }
function sexOptionsHtml(p) { const c = sexCode(p); return (c === 'keep' ? `<option value="keep" selected>${esc(String((p && p.sex) || '선택 안 함'))} (저장된 값 그대로)</option>` : '') + SEX_OPTS.map(o => `<option value="${o[0]}" ${o[0] === c ? 'selected' : ''}>${o[1]}</option>`).join(''); }
function sexFromCode(c) { return c === 'o' ? { sex: '없음', neutered: false } : { sex: c[0] === 'f' ? '여아' : '남아', neutered: c.length === 2 }; }

/* 성별·중성화 기반 파생 분석 (참고용) */
/* 하루 권장 에너지 계수(휴식 에너지 RER × 계수) — MSD 수의학 매뉴얼 · AAHA 영양 가이드 기준 평균값. 강아지·고양이만 해당 */
function kcalFactor(p) {
  const R = window.DS_PET_REF, f = R && R.kcal[(p && p.species) || 'dog'];
  return f ? { v: p.neutered ? f.neutered : f.intact, n: f.neutered, i: f.intact, cut: Math.round((1 - f.neutered / f.intact) * 100), cutMax: R.postNeuterCutMax || 30 } : null;
}
function sexNeuterSummary(p) {
  if (p.sex === '없음') return '성별을 「선택 안함」으로 두면 성별·중성화에 따른 권장 칼로리 계수와 체중 분석은 반영하지 않습니다. 필요하면 남아·여아로 바꿔 주시길 바랍니다. 참고용입니다. 정확한 판단은 수의사와 상담하시길 바랍니다.';
  const sx = sexKind(p.sex) === 'f' ? '여아' : '남아';
  const n = p.neutered ? '중성화 완료' : '중성화 미완료';
  const f = kcalFactor(p);
  const kcal = f ? `권장 칼로리 계수 ${f.v} (${p.neutered ? '중성화' : '미중성화'} 기준, MSD 수의학 매뉴얼·AAHA 가이드)` : '이 동물은 칼로리 계수를 따로 안내하지 않습니다';
  const tail = p.neutered
    ? `중성화 후에는 성호르몬이 줄면서 쉴 때 쓰는 에너지(대사량)가 줄고 식욕은 늘어 살이 찌기 쉽습니다.${f ? ` 같은 몸무게라도 필요한 열량이 미중성화보다 평균 ${f.cut}% 정도 적습니다(계수 ${f.n} ↔ ${f.i}).` : ''}${f ? ` 일부 자료는 수술 직후 급여량을 더 크게(최대 약 ${f.cutMax}%) 줄이라고도 해서, 몸무게와 체형을 2~4주마다 보며 조절해 주시길 바랍니다.` : ' 몸무게와 체형을 2~4주마다 보며 급여량을 조절해 주시길 바랍니다.'}`
    : (sx === '여아' ? '중성화 전 여아는 발정 주기 전후로 식욕·활동이 달라질 수 있습니다.' : '중성화 전 남아는 활동량과 영역 표시 행동이 더 많을 수 있습니다.') + (f ? ` 중성화하면 필요한 열량이 평균 ${f.cut}% 정도 줄어요(계수 ${f.i} → ${f.n}).` : '');
  return `${sx} · ${n} → ${kcal}. ${tail} 평균적인 참고 값이라 개체마다 다릅니다. 정확한 판단은 수의사와 상담하시길 바랍니다.`;
}

/* 체중 증가 시 중성화 영향 메시지. 증가가 아니면 null */
function neuterWeightInsight() {
  const p = S.pet || {};
  const ws = (S.weights || []).slice().sort((a, b) => dparse(b.date) - dparse(a.date));
  if (ws.length < 2) return null;
  const cur = ws[0];
  const base = ws.find(w => dparse(w.date) <= daysAgo(30)) || ws[ws.length - 1];
  if (!base || base === cur || !base.kg) return null;
  const pct = (cur.kg - base.kg) / base.kg * 100;
  if (pct < 3) return null;
  const since = p.neuteredAt ? Math.floor((Date.now() - dparse(p.neuteredAt)) / 864e5) : null;
  const recent = p.neutered && since != null && since <= 180;
  let body;
  if (p.neutered) {
    body = `${base.kg}kg → ${cur.kg}kg (+${pct.toFixed(1)}%). 중성화 후에는 호르몬 변화로 대사량이 줄고 식욕이 늘어 체중이 늘 수 있어요${recent ? ` (중성화 ${since}일 경과)` : ''}. 급여량을 중성화 기준${kcalFactor(p) ? `(계수 ${kcalFactor(p).n})` : ''}으로 점검하고 활동량을 늘려 보시길 바랍니다.`;
  } else {
    body = `${base.kg}kg → ${cur.kg}kg (+${pct.toFixed(1)}%). ${p.sex === '없음' ? '' : '미중성화 상태 기준 '}체중이 늘고 있습니다. 급여량${kcalFactor(p) && p.sex !== '없음' ? `(계수 ${kcalFactor(p).v})` : ''}과 활동량을 점검해 주시길 바랍니다.`;
  }
  return { pct, title: p.neutered ? '체중 증가 — 중성화 영향 가능성' : '체중이 늘고 있습니다', body: body + ' (참고용, 수의사 상담 우선)' };
}
function neuterInsightCard() {
  const i = neuterWeightInsight();
  if (!i) return '';
  return `<div class="card card-pad" style="margin-bottom:14px;border-left:3px solid var(--amber)"><div style="font-weight:600;font-size:13px">${esc(i.title)}</div><div class="tiny" style="color:var(--ink-3);margin-top:5px;line-height:1.6">${esc(i.body)}</div></div>`;
}

/* =========================================================
   EVENTS
   ========================================================= */
document.addEventListener('click', (e) => {
  const rchip = e.target.closest('.rchip');
  if (rchip && !e.target.closest('[data-act]')) { rchip.classList.toggle('on'); return; }

  const el = e.target.closest('[data-act]');
  if (!el) {
    if (e.target.id === 'overlay' && !document.querySelector('#modal.on [data-wg-lock]')) { closeModal(); closeSheet(); }
    return;
  }
  const act = el.dataset.act;
  const v = el.dataset.v;

  switch (act) {
    case 'route': { S.route = v; render(); paintScan(); closeModal(true);
      /* 타일이 화면 안의 한 칸을 가리키면 그 칸까지 내려 줍니다(예: 배변 → 리포트의 대변 기록, 2026-11-13) */
      const an = el.dataset.anchor; if (an) setTimeout(() => { const t = document.getElementById(an); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
      break; }
    case 'pet-picker': petPicker(); break;
    case 'pet-switch': closeModal(); switchPet(v); break;
    case 'pet-vis': {
      ensurePets(); S.petOff = S.petOff || {};
      const tp = S.pets.find(p => p.id === v); if (!tp) break;
      if (petOn(tp)) {
        if (S.pets.filter(petOn).length < 2) { toast('프로필 하나는 켜 두어야 합니다'); break; }
        S.petOff[v] = true;
        if (v === S.activePetId) { const nx = S.pets.find(petOn); closeModal(); if (nx) switchPet(nx.id); }
      } else delete S.petOff[v];
      S.dirty = true; save(); render(); petPicker(); toast(petOn(tp) ? '‘' + (tp.name || '') + '’ 프로필을 켰습니다' : '‘' + (tp.name || '') + '’ 프로필을 껐습니다. 기록은 그대로 있습니다');
      break;
    }
    case 'pet-add': petAddForm(); break;
    case 'pet-add-save': {
      const nm = ($('#npName') && $('#npName').value || '').trim();
      const spc = ($('#npSpecies') && $('#npSpecies').value) || 'dog';
      if (!nm) { toast('이름을 입력해 주시길 바랍니다'); break; }
      closeModal(); addPet(nm, spc); break;
    }
    case 'pet-del': {
      if (S.pets.length < 2) { toast('프로필이 하나뿐이면 삭제할 수 없습니다'); break; }
      const cur = S.activePetId, nm = S.pet.name || '';
      if (!window.confirm('‘' + nm + '’ 프로필을 삭제하시겠습니까?\n\n이 아이의 모든 기록(급여·산책·건강·체중 등)이 함께 삭제되고, 삭제하면 되돌릴 수 없습니다.')) break;
      if (!window.confirm('정말 삭제하시겠습니까?\n\n‘' + nm + '’의 프로필과 모든 기록이 지워집니다. 되돌릴 수 없습니다.')) break;
      capturePet();
      S.tomb = S.tomb || {};
      S.tomb['pets:' + cur] = Date.now(); S.tomb['petk:' + hhPetKey(S.pet)] = Date.now();
      S.pets = S.pets.filter(p => p.id !== cur);
      delete S.store[cur];
      S.activePetId = S.pets[0].id; S.pet = S.pets[0];
      const b = S.store[S.activePetId] || {};
      PET_KEYS.forEach(k => { S[k] = b[k] !== undefined ? b[k] : (k === 'care' ? {} : []); });
      S.route = 'today'; closeModal(); hhResetSig(); S.dirty = true; save(); render(); toast('프로필을 삭제했습니다');
      try { if (window.Cloud && Cloud.enabled) Cloud.push(S).then(ok => { if (ok) S.dirty = false; }).catch(() => {}); } catch (e) {}
      break;
    }
    case 'reset-soft': location.reload(); break;
    case 'scan-shortcut': S.route = 'scan'; render(); paintScan(); break;
    case 'sync-download': downloadBackupJSON(); break;
        case 'sync-upload': {
          const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
          inp.onchange = () => { const fl = inp.files && inp.files[0]; if (fl) importBackupJSON(fl); };
          inp.click(); break;
        }
    case 'copy-scan-prompt': {
      const t = $('#scanAiPrompt');
      if (t && navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => toast('요청 문구를 복사했습니다'), () => toast('복사하지 못했습니다'));
      else toast('문구를 직접 선택해서 복사해 주시길 바랍니다');
      break;
    }
    case 'scan-focus': {
      SCAN_FOCUS = v;
      S.route = 'scan'; closeModal(); render(); paintScan();
      setTimeout(() => {
        const txt = scanText && scanText.trim();
        const an = document.querySelector('[data-act="analyze"]');
        if (txt && an) an.click();
        const box = $('#scanFocusBox');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const t = $('#ingText');
        if (!txt && t) t.focus();
        toast('‘' + v + '’ 관련 항목을 보여 드립니다');
      }, 80);
      break;
    }
    case 'scan-focus-clear': SCAN_FOCUS = null; render(); paintScan(); break;

    case 'quick-add': logSheet(); break;
    case 'close-sheet': closeSheet(); break;
    case 'set-type': {
      sheetType = v; const h = $('#ql-type-val'); if (h) h.value = v;
      $$('#ql-seg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
      { const rc = $('#ql-recent'); if (rc) rc.innerHTML = recentFeedHtml(v); }
      { const qa = $('#ql-amt'); if (qa && qa.hasAttribute('data-auto')) { const ll = S.logs.filter(l => (l.type || '사료') === v && l.amount != null).sort((a, b) => new Date(b.ts) - new Date(a.ts))[0]; if (ll) { qa.value = ll.amount; const qu = $('#ql-unit'); if (qu && ll.unit) qu.value = ll.unit; } } }   /* 종류를 바꾸면 그 종류의 지난번 양(직접 고친 양은 그대로) */
      break;
    }
    case 'feed-ai-toggle': { const d = $('#ql-ai'); if (d) d.style.display = d.style.display === 'none' ? 'block' : 'none'; break; }
    case 'feed-ai-copy': {
      const t = feedAiPrompt(sheetType);
      try { navigator.clipboard.writeText(t).then(() => toast('명령어를 복사했습니다. AI 도구에 붙여 넣으시길 바랍니다'), () => { const ta = $('#ql-ai-paste'); if (ta) { ta.value = t; ta.select(); } toast('복사하지 못했습니다. 칸의 글을 직접 복사해 주시길 바랍니다'); }); } catch (e) { toast('복사하지 못했습니다'); }
      break;
    }
    case 'feed-ai-read': feedAiRead(); break;
    case 'feed-ai-save': feedAiSave(); break;
    case 'step': {
      const inp = $('#ql-amt'); if (!inp) break;
      const d = Number(el.dataset.d);
      const cur = Number(inp.value) || 0;
      inp.value = Math.max(0, Math.round((cur + d) * 10) / 10);
      break;
    }
    case 'toggle-detail': {
      const d = $('#ql-detail');
      if (d) d.style.display = d.style.display === 'none' ? 'block' : 'none';
      break;
    }
    case 'fill': {
      const l = S.logs.find(x => x.id === el.dataset.id);
      if (l) logSheet({ name: l.name, type: l.type, amount: l.amount, unit: l.unit, ingredients: l.ingredients, brand: l.brand, reaction: l.reaction });
      break;
    }
    case 'fill-food': {
      const f = (S.foods || []).find(x => x.id === el.dataset.v);
      if (f) logSheet({ name: f.name, type: foodToFeed(f.type, sheetType), brand: f.maker, ingredients: f.ingredients, unit: 'g' });
      break;
    }
    case 'save-log': saveLogFromSheet(); break;
    case 'quick-save': {
      const inp = $('#quickInput');
      const name = inp ? inp.value.trim() : '';
      if (!name) { toast('급여한 음식을 먼저 입력해 주시길 바랍니다'); if (inp) inp.focus(); break; }
      /* 2026-11-12 대표 지시: 예전에는 이름만 받고 종류·양·브랜드는 「가장 최근 기록」을 따라갔습니다.
         → 전에 적은 적 있는 이름이면 그 기록의 종류·양·브랜드·성분으로 바로 기록하고,
           처음 기록하는 이름이면 종류·양·브랜드를 선택하는 창을 이름이 채워진 채로 엽니다. */
      const same = S.logs.slice().sort((a, b) => new Date(b.ts) - new Date(a.ts)).find(l => String(l.name || '').trim().toLowerCase() === name.toLowerCase());
      if (same) { quickSave(same.name, same.type, same.amount, same.unit, same.ingredients, same.brand); break; }
      if (inp) inp.value = '';
      logSheet({ name: name });
      toast('처음 적는 이름입니다. 종류와 양을 확인해 주시길 바랍니다');
      break;
    }
    case 'chip-save': {
      const l = S.logs.find(x => x.id === el.dataset.id);
      if (l) quickSave(l.name, l.type, l.amount, l.unit, l.ingredients, l.brand);
      break;
    }
    case 'undo-log': {
      if (lastSavedId) { addLogTombstones(S.logs.filter(l => l.id === lastSavedId)); S.logs = S.logs.filter(l => l.id !== lastSavedId); lastSavedId = null; render(); }
      $('#toast').className = 'toast';
      break;
    }
    case 'sel-day': selDay = el.dataset.k; render(); break;
    case 'filter': filterType = v; render(); break;
    case 'toggle-led': {
      if (e && e.target && e.target.closest && e.target.closest('[data-iact]')) break;   /* 「사료/간식 등록」 단추는 접지 않고 창만 엶 */
      const row = el.closest('.led'); if (!row) break;
      const det = row.querySelector('.led-detail'); if (!det) break;
      det.style.display = det.style.display === 'none' ? 'block' : 'none';
      break;
    }
    case 'edit-log': {
      const l = S.logs.find(x => x.id === el.dataset.id);
      if (l) logSheet({ edit: l });
      break;
    }
    case 'visit-filter': {
      VISIT_FILTER = el.getAttribute('data-f') || '';
      VISIT_SEL = new Set();
      S.route = 'visits';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'del-log': {
      const l = S.logs.find(x => x.id === el.dataset.id);
      if (l && confirm('이 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) { addLogTombstones([l]); S.logs = S.logs.filter(x => x.id !== l.id); closeSheet(); render(); toast('기록을 삭제했습니다'); }
      break;
    }
    case 'toggle-care': {
      const k = dkey();
      S.care[k] = S.care[k] || {};
      S.care[k][el.dataset.k] = !S.care[k][el.dataset.k];
      S.dirty = true; save(); render(); break;
    }
    case 'log-advice': openAdviceReport(); break;
    case 'sync-fail-x': { const sf = $('#syncFail'); if (sf) sf.classList.remove('on'); break; }

    case 'analyze': runScan(); break;
    case 'sample': {
      const t = $('#ingText'); if (t) { t.value = SAMPLE; scanText = SAMPLE; }
      scanState = null; runScan(SAMPLE);
      break;
    }
    case 'clear': {
      const t = $('#ingText'); if (t) t.value = '';
      scanText = ''; scanState = null;
      const b = $('#scanResult'); if (b) b.innerHTML = `<div class="card"><div class="empty"><div class="ic">⌫</div><p>성분표를 붙여넣고 <b>분석하기</b>를 눌러 주시길 바랍니다.</p></div></div>`;
      break;
    }
    case 'use-scan': { const sf = scanSrcLabel().food; logSheet({ ingredients: scanText, type: '사료', name: sf ? sf.name : '' }); break; }
    case 'scan-newfood': {   /* 분석한 성분표를 사료로 등록(2026-11-26 대표 지시) — 원재료를 채운 사료 등록 창, 저장은 이용자 */
      const ing = String(scanText || '').trim(); if (!ing) break;
      if (window.DS_PET_INTAKE && DS_PET_INTAKE.newFood) DS_PET_INTAKE.newFood(ing);
      break;
    }
    case 'scan-food': {
      const f = scanFoods().find(x => x.id === v); if (!f) break;
      const ing = String(f.ingredients || '').trim();
      if (!ing) { toast((f._log ? '이 기록' : '이 사료') + '에는 원재료가 저장돼 있지 않습니다. 봉투의 원재료를 붙여 넣고 분석하시길 바랍니다'); const t = $('#ingText'); if (t) { t.value = ''; scanText = ''; t.focus(); } scanFoodId = null; break; }
      scanFoodId = f.id; scanText = ing; const t = $('#ingText'); if (t) { t.value = ing; t.dispatchEvent(new Event('input', { bubbles: true })); } scanState = null;
      document.querySelectorAll('.scf-c').forEach(b => b.classList.toggle('on', b.getAttribute('data-v') === f.id));
      runScan(ing); const rb = $('#scanResult'); if (rb) rb.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'scan-advice': {
      S.route = 'community'; render(); askAdvice();
      break;
    }

    case 'ask-advice': askAdvice(); break;
    case 'advice-to-community': closeModal(); break;   /* 커뮤니티 닫음 — 예전 단추가 남아 있어도 아무 데도 보내지 않음 */
    case 'publish-advice': {
      const t = $('#askTitle'), b = $('#askBody');
      const _g = guardText([t.value, b.value]); if (!_g.ok) break;
      t.value = _g.values[0]; b.value = _g.values[1];
      const snap = computeSnapshot();
      S.posts.unshift({
        id: uid(), author: S.user.name === '보호자' ? '나' : S.user.name, petName: S.pet.name, species: S.pet.species, mine: true,
        ts: new Date().toISOString(), title: t.value.trim() || '알러지 관리 조언을 구합니다', body: b.value.trim(),
        snapshot: snap, likes: 0, answers: []
      });
      closeModal(); S.route = 'community'; commTab = '전체'; render(); toast(_g.message || '커뮤니티에 올렸습니다');
      openPostModal(S.posts[0].id);
      break;
    }
    case 'comm-tab': commTab = v; render(); break;
    case 'account-email': accountEmailModal(); break;
    case 'account-email-save': {
      const v = ($('#acctEmail') ? $('#acctEmail').value.trim() : '');
      (async () => {
        try {
          await window.Auth.updateEmail(v);
          closeModal(); toast('새 주소로 확인 메일을 보냈습니다. 받은 메일함에 없으면 스팸 메일함도 확인해 주시길 바랍니다.');
        } catch (e) { toast(e.message || '이메일을 바꾸지 못했습니다'); }
      })();
      break;
    }
    case 'account-pw': accountPwModal(); break;
    case 'account-pw-save': {
      const a = ($('#acctPw') ? $('#acctPw').value : '');
      const b = ($('#acctPw2') ? $('#acctPw2').value : '');
      if (a.length < 6) { toast('비밀번호는 6자 이상으로 입력해 주시길 바랍니다'); break; }
      if (a !== b) { toast('비밀번호가 서로 다릅니다'); break; }
      (async () => {
        try {
          await window.Auth.updatePassword(a);
          closeModal(); toast('비밀번호를 바꿨습니다. 다시 로그인해 주시길 바랍니다');
          setTimeout(() => location.reload(), 900);
        } catch (e) { toast(e.message || '비밀번호를 바꾸지 못했습니다'); }
      })();
      break;
    }
    case 'account-reset': {
      const mail = (S.user && S.user.email) || '';
      if (!mail) { toast('등록한 이메일이 없습니다'); break; }
      (async () => {
        try { await window.Auth.sendReset(mail); toast(mail + '로 재설정 메일을 보냈습니다'); }
        catch (e) { toast(e.message || '메일을 보내지 못했습니다'); }
      })();
      break;
    }
    case 'account-del': accountDeleteModal(); break;
    case 'account-del-confirm': {
      const typed = ($('#acctDelWord') ? $('#acctDelWord').value.trim() : '');
      if (typed !== '탈퇴') { toast('확인 문구를 정확히 입력해 주시길 바랍니다'); break; }
      (async () => {
        let err = '';
        try {
          // [REENTRY] 탈퇴 기록을 먼저 별도 확정 — 삭제가 실패해도 잠금은 확실히 남는다
          if (window.Auth && window.Auth.rest) await window.Auth.rest('/rest/v1/rpc/record_my_deletion', { method: 'POST', body: '{}' });
        } catch (e) { err = (e && e.message) || ''; }
        try {
          if (window.Auth && window.Auth.deleteAccount) await window.Auth.deleteAccount();
        } catch (e) { err = (e && e.message) || err; }
        try { localStorage.removeItem('pet.v1.' + ((S.user && S.user.email) || 'guest')); } catch (e) {}
        try { if (window.Cloud && Cloud.clear) Cloud.clear(); } catch (e) {}
        try { localStorage.removeItem('pet.session.v2'); localStorage.removeItem('sb-rnyfvhttbqkuaixotloc-auth-token'); } catch (e) {}
        closeModal();
        toast(err ? ('탈퇴 처리 중 문제가 생겼습니다 — ' + err + ' (이 이메일은 7일간 재가입·로그인이 차단됩니다)') : '탈퇴했습니다');
        setTimeout(() => location.reload(), 1400);
      })();
      break;
    }
    case 'open-post': openPostModal(el.dataset.id); break;
    case 'post-edit': postEditModal(el.dataset.id); break;
    case 'post-edit-save': {
      const p = (S.posts || []).find(x => x.id === el.dataset.id);
      if (!p) break;
      const t = ($('#peTitle') ? $('#peTitle').value.trim() : '');
      const b = ($('#peBody') ? $('#peBody').value.trim() : '');
      if (!t) { toast('제목을 입력해 주시길 바랍니다'); break; }
      const _g = guardText([t, b]); if (!_g.ok) break;
      p.title = _g.values[0]; p.body = _g.values[1]; p.edited = new Date().toISOString();
      closeModal(); save(); render(); toast('글을 수정했습니다');
      openPostModal(p.id);
      break;
    }
    case 'post-del': {
      const p = (S.posts || []).find(x => x.id === el.dataset.id);
      if (!p) break;
      if (!window.confirm('이 글을 삭제하시겠습니까?\n달린 답변도 함께 사라집니다.')) break;
      S.posts = (S.posts || []).filter(x => x.id !== p.id);
      closeModal(); save(); render(); toast('글을 삭제했습니다');
      break;
    }
    case 'close-modal': closeModal(); break;
    case 'like-post': {
      const p = S.posts.find(x => x.id === el.dataset.id);
      if (p) { p.likes++; openPostModal(p.id); }
      break;
    }
    case 'submit-answer': {
      const p = S.posts.find(x => x.id === el.dataset.id);
      if (!p) break;
      let text = ($('#ansText') ? $('#ansText').value : '').trim();
      const _g = guardText([text]); if (!_g.ok) break;
      text = _g.values[0];
      const plan = readPlan();
      const changed = PLAN_FIELDS.some(f => Number(plan[f.k]) !== Number(p.snapshot[f.k]));
      if (!text && !changed) { toast('조언이나 바꿀 수치를 하나 이상 입력해 주시길 바랍니다'); break; }
      p.answers.push({
        id: uid(), author: '나', role: '보호자', ts: new Date().toISOString(),
        text: text || '기록을 보고 수치를 조정해 봤습니다.', plan
      });
      openPostModal(p.id);
      toast(_g.message || '답변을 남겼습니다');
      save();
      break;
    }

    case 'save-profile': {
      syncProfileForm(); save(); render(); toast('프로필을 저장했습니다'); break;
    }
    case 'set-species': {
      syncProfileForm();
      S.pet.species = v;
      if (!(SPECIES[v].breeds || []).includes(S.pet.breed)) S.pet.breed = '';
      save(); render(); toast(`${SPECIES[v].label} 맞춤 메뉴로 바꿨습니다`);
      break;
    }
    case 'toggle-allergen': {
      syncProfileForm();
      const on = (S.pet.allergies || []).includes(v) || (S.pet.custom || []).includes(v);
      if (on) { allergyPctModal(v); break; }
      S.pet.allergies = S.pet.allergies || [];
      S.pet.allergies.push(v);
      setAllergyPct(v, 100);
      save(); render();
      allergyPctModal(v);
      break;
    }
    case 'allergen-detail': allergenDetailModal(v); break;
    case 'allergen-edit': allergyPctModal(v); break;
    case 'allergy-pct-save': {
      const nm = el.dataset.nm || '';
      const val = Number(($('#apPct') && $('#apPct').value) || 100);
      setAllergyPct(nm, val);
      closeModal(); save(); render(); toast(`'${nm}' 민감도를 ${allergyPct(nm)}%로 저장했습니다`);
      break;
    }
    case 'allergy-pct-quick': {
      const f = $('#apPct'); if (f) { f.value = v; f.dispatchEvent(new Event('input')); }
      break;
    }
    case 'allergy-remove': {
      const nm = el.dataset.nm || '';
      syncProfileForm();
      S.pet.allergies = (S.pet.allergies || []).filter(x => x !== nm);
      S.pet.custom = (S.pet.custom || []).filter(x => x !== nm);
      if (S.pet.allergyPct) delete S.pet.allergyPct[nm];
      closeModal(); save(); render(); toast(`'${nm}' 항목을 목록에서 뺐습니다`);
      break;
    }
    case 'allergy-bulk': allergyBulkModal(); break;
    case 'allergy-newver': allergyNewVerModal(); break;
    case 'allergy-newver-mode': document.querySelectorAll('[data-act="allergy-newver-mode"]').forEach(x => { const on = x === el; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); break;
    case 'allergy-newver-save': allergyNewVerSave(v); break;
    case 'allergy-hist': allergyHistModal(); break;
    case 'allergy-usever': {   /* 지난 결과를 다시 지금 기준으로(2026-11-29 대표 「알러지 검사 내역이 날아갔어」 — 「새 검사 결과 등록」으로 비워진 판을 이용자가 되돌림). 지금 판이 있으면 지난 결과로 보관 */
      if (!el._sure) { el._sure = 1; el.textContent = '한 번 더 누르면 바꿉니다'; break; }
      const hi = Number(el.getAttribute('data-i')), hs = (S.pet.allergyHist || []).slice(), v = hs[hi]; if (!v) break;
      hs.splice(hi, 1); if (petAllergens().length) hs.unshift(allergySnap());
      S.pet.allergies = (v.allergies || []).slice(); S.pet.custom = (v.custom || []).slice(); S.pet.allergyPct = Object.assign({}, v.pct || {}); S.pet.allergyAt = v.at || ''; S.pet.allergyHist = hs.slice(0, 30);
      closeModal(); save(); render(); toast(allergyDayLabel(v.at) + ' 결과를 지금 기준으로 바꿨습니다'); break;
    }
    case 'allergy-bulk-apply': applyAllergyBulk(); break;
    case 'copy-ai-prompt': {
      const txt = $('#aiPrompt') ? $('#aiPrompt').value : '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('요청 문구를 복사했습니다'), () => toast('복사하지 못했습니다'));
      else toast('아래 문구를 직접 선택해서 복사해 주시길 바랍니다');
      break;
    }
    case 'add-allergy': {
      const inp = $('#customAllergy');
      const val = inp ? inp.value.trim() : '';
      if (!val) break;
      syncProfileForm();
      S.pet.custom = S.pet.custom || [];
      if (!S.pet.custom.includes(val) && !S.pet.allergies.includes(val)) S.pet.custom.push(val);
      save(); render(); toast(`'${val}' 알러지를 등록했습니다`);
      break;
    }
    case 'toggle-caremenu': {
      syncProfileForm();
      S.pet.careOff = S.pet.careOff || [];
      const i = S.pet.careOff.indexOf(el.dataset.k);
      if (i >= 0) S.pet.careOff.splice(i, 1); else S.pet.careOff.push(el.dataset.k);
      save(); render(); break;
    }
    case 'add-caremenu': {
      const inp = $('#customCare');
      const val = inp ? inp.value.trim() : '';
      if (!val) break;
      syncProfileForm();
      S.pet.careCustom = S.pet.careCustom || [];
      S.pet.careCustom.push({ k: 'c_' + uid(), label: val, hint: '직접 추가' });
      save(); render(); break;
    }
    case 'del-caremenu': {
      S.pet.careCustom = (S.pet.careCustom || []).filter(i => i.k !== el.dataset.k);
      save(); render(); break;
    }
    case 'pref': {
      S.prefs[el.dataset.k] = !S.prefs[el.dataset.k];
      save(); render(); break;
    }
    case 'export': {
      buildBackup().then(obj => {
        const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `datasmith-pet-log-${dkey()}.json`;
        a.click(); URL.revokeObjectURL(a.href);
        try { localStorage.setItem('pet.bk.last', String(Date.now())); } catch (e) {}
        toast('내보내기를 완료했습니다');
      }).catch(() => toast('내보내지 못했습니다'));
      break;
    }
    case 'rotate-code': {
      if (!Auth.cloud) { toast('계정을 연결한 뒤에 쓸 수 있습니다'); break; }
      Auth.rotateCode().then(code => {
        if (code) { S.invite = dsCode(code); save(); render(); toast('새 코드가 만들어졌습니다'); }
      }).catch(err => toast(humanError(err.message)));
      break;
    }
    case 'delete-account': {
      if (!confirm('계정과 모든 기록을 삭제합니다. 되돌릴 수 없습니다. 계속하시겠습니까?')) break;
      Auth.deleteAccount().then(() => Auth.signOut()).then(() => { try { localStorage.clear(); } catch (e) {} location.href = location.pathname; })
        .catch(err => toast(humanError(err.message)));
      break;
    }
    case 'logout': {
      try { if (window.Cloud && Cloud.stopWatch) Cloud.stopWatch(); } catch (e) {}
      (async () => {
        try { if (window.Auth) await window.Auth.signOut(); } catch (e) {}
        location.reload();
      })();
      break;
    }
    case 'logout-old': {
      Auth.signOut().then(() => location.reload());
      break;
    }
    case 'reset-demo': {
      if (confirm('모든 기록을 지우고 처음 상태로 되돌립니다. 계속하시겠습니까?')) {
        localStorage.removeItem(KEY + '.' + (S.accountId || 'guest')); location.reload();
      }
      break;
    }
    case 'replay-onboarding': {
      onbStep = 0;
      onbDraft = {
        name: S.pet.name, species: S.pet.species, breed: S.pet.breed, birth: S.pet.birth,
        weight: S.pet.weight, sex: S.pet.sex, neutered: S.pet.neutered,
        allergies: (S.pet.allergies || []).slice(), custom: (S.pet.custom || []).slice()
      };
      $('#onb').className = 'onb on'; renderOnb();
      break;
    }

    /* onboarding */
    case 'onb-species': {
      const nm = $('#onbName'); if (nm) onbDraft.name = nm.value;
      onbDraft.species = v;
      if (!(SPECIES[v].breeds || []).includes(onbDraft.breed)) onbDraft.breed = '';
      renderOnb(); break;
    }
    case 'onb-allergy': {
      const i = onbDraft.allergies.indexOf(v);
      if (i >= 0) onbDraft.allergies.splice(i, 1); else onbDraft.allergies.push(v);
      renderOnb(); break;
    }
    case 'onb-add-custom': {
      const inp = $('#onbCustom');
      const val = inp ? inp.value.trim() : '';
      if (!val) break;
      if (!onbDraft.custom.includes(val)) onbDraft.custom.push(val);
      if (!onbDraft.allergies.includes(val)) onbDraft.allergies.push(val);
      renderOnb(); break;
    }
    case 'onb-back': onbStep = Math.max(0, onbStep - 1); renderOnb(); break;
    case 'onb-next': {
      if (onbStep === 0) {
        const nm = $('#onbName');
        if (nm) onbDraft.name = nm.value.trim();
        if (!onbDraft.name) { toast('아이 이름을 먼저 입력해 주시길 바랍니다'); if (nm) nm.focus(); break; }
        onbStep = 1;
      } else if (onbStep === 1) {
        const g = id => { const e = $('#' + id); return e ? e.value : ''; };
        onbDraft.breed = g('onbBreed').trim();
        onbDraft.weight = Number(g('onbWeight')) || '';
        onbDraft.birth = g('onbBirth');
        Object.assign(onbDraft, sexFromCode(g('onbSex') || 'm'));
        onbStep = 2;
      } else {
        ensurePets(); Object.assign(S.pet, {   /* 아이 목록(S.pets) 속 같은 프로필에 바로 저장 — 사본에 넣으면 이름 · 종류가 사라짐(2026-11-20 QA) */
          name: onbDraft.name, species: onbDraft.species, breed: onbDraft.breed,
          birth: onbDraft.birth, weight: onbDraft.weight || S.pet.weight, sex: onbDraft.sex, neutered: !!onbDraft.neutered,
          allergies: onbDraft.allergies.filter(a => !onbDraft.custom.includes(a)),
          custom: onbDraft.custom
        });
        S.onboarded = true;
        $('#onb').className = 'onb';
        render(); paintScan();
        toast(`${S.pet.name} 등록했습니다 · 알러지 ${petAllergens().length}개`);
      }
      renderOnb(); break;
    }
    case 'onb-quick': {   /* v3.51.0 가입 직후 이탈 줄이기: 이름·종류만 받고 바로 시작(품종·체중·알러지는 나중에 프로필에서) */
      const nm = $('#onbName');
      if (nm) onbDraft.name = nm.value.trim();
      if (!onbDraft.name) { toast('아이 이름을 먼저 입력해 주시길 바랍니다'); if (nm) nm.focus(); break; }
      ensurePets(); Object.assign(S.pet, { name: onbDraft.name, species: onbDraft.species });   /* 아이 목록 속 같은 프로필에 저장(2026-11-20 QA) */
      S.onboarded = true;
      $('#onb').className = 'onb';
      render(); paintScan();
      toast(`${S.pet.name} 등록했습니다 · 품종·체중·알러지는 프로필에서 언제든 더할 수 있습니다`);
      break;
    }
    case 'onb-skip': {
      S.onboarded = true;
      $('#onb').className = 'onb';
      render(); paintScan();
      break;
    }
  }
  save();
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'ingText') {
    scanText = e.target.value;
    const c = $('#ingCount');
    if (c) c.textContent = `${scanText.length}자`;
    const ci = $('#ingItems'); if (ci) ci.textContent = `${scanText.split(/[,，、\n]/).filter(s => s.trim()).length}개 항목`;
  }
  if (e.target.classList && e.target.classList.contains('plan-in')) {
    const btn = $('[data-act="submit-answer"]');
    if (!btn) return;
    const p = S.posts.find(x => x.id === btn.dataset.id);
    const box = $('#planPreview');
    if (p && box) box.innerHTML = diffTable(readPlan(), p.snapshot);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.querySelector('#modal.on [data-wg-lock]')) { closeModal(); closeSheet(); }
  if (e.key === 'Enter' && e.target.id === 'quickInput') { e.preventDefault(); $('[data-act="quick-save"]').click(); }
});

function paintScan() {
  if (S.route !== 'scan') return;
  if (!scanState) { try { scanState = analyzeIngredients(scanText); } catch (err) { return; } }
  const b = $('#scanResult');
  if (b) b.innerHTML = scanResultHTML(scanState, scanText);
}

/* 산책 거리 추정(위치 기록이 없을 때). 사람이 걷는 속도(4~5km/h)가 아니라, 냄새 맡기·배변·멈춤이 섞인 '실효 속도'를 씁니다.
   1) 같은 아이의 위치 기록 산책(10분 이상) 3회 이상이면 그 평균(중앙값)을 우선 사용  2) 없으면 몸무게별 기본값 */
function walkEstInfo() {
  const sp = (S.walks || []).filter(w => w.distSrc === 'gps' && w.durationMin >= 10 && w.distanceKm > 0).slice(-10)
    .map(w => w.distanceKm / (w.durationMin / 60)).filter(v => v >= 1 && v <= 6).sort((a, b) => a - b);
  let kmh, src;
  if (sp.length >= 3) { kmh = sp[Math.floor(sp.length / 2)]; kmh = Math.max(1.2, Math.min(5, kmh)); src = '이 아이의 위치 기록 평균'; }
  else {
    const ws = (S.weights || []).slice().sort((a, b) => dparse(b.date) - dparse(a.date));
    const kg = Number((ws[0] && ws[0].kg) || S.pet.weight) || 0;
    kmh = !kg ? 2.6 : kg < 5 ? 2.0 : kg < 10 ? 2.4 : kg < 25 ? 2.8 : 3.2;
    src = kg ? '몸무게 ' + kg + 'kg 기준 기본값' : '기본값';
  }
  return { kmh: +kmh.toFixed(1), src: src, secPerM: +(3.6 / kmh).toFixed(1) };
}
function walkEstKm(min) { return +((Math.max(0, min) / 60) * walkEstInfo().kmh).toFixed(2); }
window.__walkEstKm = walkEstKm;
window.__walkHint = function (a, mi, ki, hi) { return walkHintHtml(a, mi, ki, hi); };
/* 거리 칸 안내: 자동 계산 중이면 기준 설명, 직접 입력이면 되돌리기 버튼 */
function walkHintHtml(auto, mi, ki, hi) {
  const e = walkEstInfo();
  return auto
    ? '자동 계산 중입니다. 시간을 바꾸면 거리도 따라 바뀝니다 (' + e.src + ' · 약 ' + e.kmh + 'km/h, 냄새 맡기·배변 시간 포함 ≈ ' + e.secPerM + '초에 1m). 거리를 직접 고치면 자동 계산이 꺼집니다.'
    : '직접 입력한 거리입니다 (시간을 바꿔도 그대로입니다). <button type="button" style="background:none;border:0;padding:0;color:var(--accent,#1f6f5c);text-decoration:underline;font:inherit;cursor:pointer" onclick="window.__walkKmAuto(\'' + mi + '\',\'' + ki + '\',\'' + hi + '\')">자동 계산으로 되돌리기</button>';
}
window.__walkEstSync = function (mi, ki, hi) {
  const k = document.getElementById(ki), m = document.getElementById(mi); if (!k || !m || k.dataset.t) return;
  k.value = walkEstKm(Number(m.value) || 0).toFixed(1);
};
window.__walkKmEdit = function (ki, hi) {
  const k = document.getElementById(ki), h = document.getElementById(hi); if (!k) return;
  k.dataset.t = 1; if (h) h.innerHTML = walkHintHtml(false, h.dataset.mi, ki, hi);
};
window.__walkKmAuto = function (mi, ki, hi) {
  const k = document.getElementById(ki), h = document.getElementById(hi); if (!k) return;
  delete k.dataset.t; window.__walkEstSync(mi, ki, hi); if (h) h.innerHTML = walkHintHtml(true, mi, ki, hi);
};
/* 예전 산책 기록 정리(한 번만): 위치 기록이 없던 기록 중 '예전 자동 계산(4.2km/h)' 값이나 처음 입력칸 기본값(2.0km)인 것을 새 기준으로 다시 계산.
   원래 값은 distOrig 에 보관. 그 외 값(직접 입력·위치 기록)은 건드리지 않음. */
function migrateWalkKm() {
  let n = 0;
  (S.walks || []).forEach(w => {
    if (!w || w.distSrc) return;
    let hasRoute = false; try { hasRoute = !!localStorage.getItem('ds.walkroute.' + w.id); } catch (e) {}
    if (hasRoute) { w.distSrc = 'gps'; return; }
    const mn = Number(w.durationMin) || 0, old = Number(w.distanceKm) || 0;
    if (mn > 0 && (Math.abs(old - +((mn / 60) * 4.2).toFixed(2)) <= 0.011 || old === 2)) { w.distOrig = old; w.distanceKm = walkEstKm(mn); w.distSrc = 'est'; n++; }
    else w.distSrc = 'manual';
  });
  if (n) { setTimeout(() => { try { toast('위치 기록이 없던 산책 ' + n + '건의 거리를 새 기준으로 다시 계산했습니다'); save(); } catch (e) {} }, 1800); }
}

/* migrate demo date helper for seeded relative posts */
function ensureState() {
  if (!S.members) S.members = [];
  if (!S.pet.walkSpeed) S.pet.walkSpeed = 4.2;
  if (!S.pet.targetWeight) S.pet.targetWeight = 5.0;
  if (!S.weights) S.weights = [
    { id: uid(), date: '2026-08-10', kg: 5.4, bcs: 6, memo: '여름 이후 활동량 감소', by: '나' },
    { id: uid(), date: '2026-09-10', kg: 5.35, bcs: 6, memo: '', by: '지수' },
    { id: uid(), date: '2026-10-05', kg: 5.3, bcs: 5, memo: '사료량 조정 시작', by: '나' },
    { id: uid(), date: '2026-11-01', kg: 5.2, bcs: 5, memo: '컨디션 좋음', by: '나' }
  ];
  if (!S.walks) {
    const w = (d, h, m, min, km, place, by) => {
      const st = new Date(); st.setDate(st.getDate() - d); st.setHours(h, m, 0, 0);
      const en = new Date(st.getTime() + min * 60000);
      return { id: uid(), start: st.toISOString(), end: en.toISOString(), durationMin: min, distanceKm: km, place, intensity: '보통', with: '지수', note: '', by };
    };
    S.walks = [
      w(0, 7, 20, 32, 2.1, '아파트 단지 → 근린공원', '나'),
      w(1, 19, 10, 28, 1.8, '천변 산책로', '지수'),
      w(1, 7, 40, 35, 2.4, '근린공원', '나'),
      w(2, 8, 0, 25, 1.6, '아파트 단지', '지수'),
      w(3, 18, 40, 41, 2.9, '큰 공원', '나'),
      w(4, 7, 30, 30, 2.0, '천변 산책로', '나'),
      w(6, 9, 0, 45, 3.2, '산 둘레길', '지수')
    ];
  }
  if (!S.acts) S.acts = [
    { id: uid(), ts: new Date(Date.now() - 3 * 864e5).toISOString(), type: '미용', title: '목욕 + 발바닥 미용', place: '○○살롱', durationMin: 90, note: '귀 뒤 발진 관찰됨', by: '지수' },
    { id: uid(), ts: new Date(Date.now() - 12 * 864e5).toISOString(), type: '병원', title: '정기 검진 · 접종', place: '○○ 24시 동물병원', durationMin: 60, note: '광견병 접종', by: '나' },
    { id: uid(), ts: new Date(Date.now() - 19 * 864e5).toISOString(), type: '놀이터', title: '애견 놀이터 1시간', place: '○○ 보호소', durationMin: 60, note: '', by: '지수' }
  ];
  if (!S.vax) S.vax = [
    { id: uid(), key: 'rabies', name: '광견병', date: '2025-09-12', nextDue: '2026-09-12', hospital: '○○ 24시 동물병원', vet: '○○○', dose: 2, note: '법정 예방접종', by: '나', photo: null },
    { id: uid(), key: 'dhpp', name: '종합백신 (DHPPL)', date: '2026-03-18', nextDue: '2027-03-18', hospital: '○○ 24시 동물병원', vet: '○○○', dose: 6, note: '연간 부스터', by: '지수', photo: null },
    { id: uid(), key: 'kennel', name: '기관지염 (켄넬코프)', date: '2026-03-30', nextDue: '2027-03-30', hospital: '○○동물병원', vet: '○○○', dose: 3, note: '', by: '나', photo: null },
    { id: uid(), key: 'heartworm', name: '심장사상충 예방', date: '2026-10-25', nextDue: '2026-11-25', hospital: '○○동물병원', vet: '', dose: 4, note: '월 1회 구충', by: '지수', photo: null }
  ];
  if (!S.poops) S.poops = (() => { const mk = (ago2, h, shape, color, ex) => { const d = new Date(); d.setDate(d.getDate() - ago2); d.setHours(h, 0, 0, 0); return Object.assign({ id: uid(), ts: d.toISOString(), shape, color, mucus: false, blood: false, straining: false, diarrhea: false, photo: '', memo: '', walkId: '', by: '나' }, ex || {}); }; return [mk(0, 8, 4, '갈색(정상)'), mk(1, 8, 3, '갈색(정상)', { memo: '환절기 특이사항 없음' }), mk(2, 19, 5, '갈색(정상)'), mk(4, 9, 6, '노란색', { diarrhea: true, memo: '간식 과식 후' })]; })();
  if (!S.pees) S.pees = (() => { const mk = (ago2, h, color, status, ex) => { const d = new Date(); d.setDate(d.getDate() - ago2); d.setHours(h, 0, 0, 0); return Object.assign({ id: uid(), ts: d.toISOString(), color, status, amount: '', discomfort: false, memo: '', walkId: '', by: '나' }, ex || {}); }; return [mk(0, 8, '옅은 노란색', '정상적으로 배뇨'), mk(1, 19, '일반적인 노란색', '정상적으로 배뇨'), mk(3, 8, '진한 노란색', '정상적으로 배뇨', { memo: '장시간 산책 후' })]; })();
  if (!S.utests) S.utests = (() => { const mk = (ago2, h, phv, method, kit) => { const d = new Date(); d.setDate(d.getDate() - ago2); d.setHours(h, 0, 0, 0); return { id: uid(), ts: d.toISOString(), ph: phv, method, kit: kit || '', memo: '', by: '나' }; }; return [mk(6, 9, 6.8, '시험지', '가정 요가드 시험지'), mk(20, 9, 6.4, '시험지', '가정 요가드 시험지')]; })();
  if (!S.route) S.route = 'today';
  try { migrateWalkKm(); } catch (e) {}
}

/* 다른 기기에서 Pet을 열어 이 기기가 밀려났을 때: 자동으로 다시 들어오면(포털 로그인이 이어져 있어서) 두 기기가 서로를 계속 밀어내며
   화면이 반복해서 새로고침됩니다. 그래서 밀려난 기기는 안내만 보여 주고, 이용자가 직접 「이 기기에서 계속 쓰기」를 누를 때만 다시 시작합니다. */
function showDisplaced() {
  try { document.documentElement.classList.remove('ds-boot'); } catch (e) {}
  const host = $('#auth'); if (!host) return false;
  document.body.classList.add('locked'); host.hidden = false;
  host.innerHTML = '<div class="auth auth-setup"><section class="auth-panel" style="max-width:420px;margin:110px auto 0;padding:0 16px;text-align:center">'
    + '<h2 class="auth-h2" style="margin-bottom:8px">다른 기기에서 Pet을 쓰고 있습니다</h2>'
    + '<p class="auth-lead" style="color:var(--ink-3);max-width:none;margin-bottom:16px">한 계정은 한 번에 한 기기에서만 Pet을 쓸 수 있습니다. 저장된 기록은 그대로입니다. 여기서 계속 쓰려면 아래 버튼을 눌러 주시길 바랍니다. 그러면 다른 기기가 멈춥니다.</p>'
    + '<button type="button" class="btn btn-primary auth-submit" id="pTake" style="width:100%">이 기기에서 계속 쓰기</button></section></div>';
  const b = host.querySelector('#pTake');
  if (b) b.onclick = () => { try { localStorage.removeItem(KEY + '.displaced'); } catch (e) {} location.reload(); };
  return true;
}

/* 산책하는 동안 바로 적기: 대변·소변·행동·특이사항 (2026-11-13 대표 지시 · 2026-11-17 신발 칸을 빼고 「특이사항」을 더함). 대변·소변은 이 산책에 묶여 「산책 중」으로 남습니다. */
function walkLiveLogHtml() {
  try {
    const wa = S.walkActive; if (!wa) return '';
    if (!wa.id) { wa.id = uid(); save(); }   /* 업데이트 전에 시작한 산책 */
    const np = (S.poops || []).filter(x => x.walkId === wa.id).length, nu = (S.pees || []).filter(x => x.walkId === wa.id).length;
    const t0 = new Date(wa.start).getTime(), nb = (S.behaviors || []).filter(x => new Date(x.ts).getTime() >= t0).length;
    return `<div class="walk-live-log" style="margin-top:12px"><div class="tiny muted" style="margin-bottom:6px">산책하면서 바로 기록</div>
      <div class="chip-wrap"><button type="button" class="chip" data-act="h-live-poop">대변${np ? ' ' + np : ''}</button><button type="button" class="chip" data-act="h-live-pee">소변${nu ? ' ' + nu : ''}</button><button type="button" class="chip" data-bh="open">행동${nb ? ' ' + nb : ''}</button>${window.PetWalkSigns ? `<button type="button" class="chip" data-ws="open" data-ds-new="2026-11-17">특이사항${PetWalkSigns.count(wa.id) ? ' ' + PetWalkSigns.count(wa.id) : ''}</button>` : ''}</div></div>`;
  } catch (e) { return ''; }
}

function init() {
  const q0 = new URLSearchParams(location.search);
  if (q0.get('preview') === '1') { startPreview(); return; }
  try { localStorage.removeItem(KEY + '.displaced'); } catch (e) {}   /* 예전에 남은 「밀려남」 표시는 지웁니다 — 이용 도중·시작 때 강제로 막지 않습니다 */
  Auth.init().then(r => {
    if (r && r.setup) { Auth.showSetup(); return; }
    if (r && r.recovery) { Auth.showReset(); return; }
    if (r && r.redirect) return; // 포털 로그인으로 이동 중 — 옛 로그인 화면을 그리지 않습니다
    if (!r) { Auth.showGate('signup'); return; }
    document.documentElement.classList.remove('ds-boot');
    startSession(r);
    try { if (S.walkActive && window.DS_WAKE) DS_WAKE.keep(function () { return !!S.walkActive; }); } catch (e) {}   /* 산책 중에 화면을 다시 열었을 때도 켜 둡니다 */
  }).catch(() => Auth.showGate('signin'));
}

function startPreview() {
  document.documentElement.classList.remove('ds-boot');
  PREVIEW = true;
  S = seed();
  S.accountId = 'preview';
  S.user = { name: '나', email: '' };
  S.invite = 'DS-0000';
  S.onboarded = true;
  ensureState();
  document.body.classList.add('preview');
  document.body.classList.remove('locked');
  const gate = $('#auth'); if (gate) { gate.hidden = true; gate.innerHTML = ''; }
  const onb = $('#onb'); if (onb) onb.className = 'onb';
  render(); paintScan();
  if (!document.getElementById('previewBar')) {
    const bar = document.createElement('div');
    bar.id = 'previewBar';
    bar.className = 'preview-bar';
    bar.innerHTML = '<span>예시 화면 · 기록은 저장되지 않습니다</span><a href="' + location.pathname + '">내 계정으로 시작</a>';
    document.body.appendChild(bar);
  }
}

/* 이 기기 표식(2026-11-28 대표 「휴대폰에서 위치 기록 중인 산책을 컴퓨터에서 끝냄」): 산책을 시작한 기기를 알아, 다른 기기에서 끝내기 전에 한 번 묻습니다. 이 기기에만 저장 · 서버에는 산책 기록 속 표식으로만 */
function petDev() { try { let d = localStorage.getItem('pet.dev'); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 10); localStorage.setItem('pet.dev', d); } return d; } catch (e) { return ''; } }
function walkElsewhere() { const w = S.walkActive; return !!(w && w.gps && w.dev && w.dev !== petDev()); }
/* 산책 줄의 「+ 사진」(2026-11-28 대표 「지도 옆에 강아지 인증샷」): 이용자가 고른 사진만 줄여서(WalkMulti.shrink — 수정 창의 사진과 같음) 그 산책 기록에 붙임, 최대 2장 */
document.addEventListener('change', (e) => {
  const f = e.target && e.target.closest && e.target.closest('[data-wkphoto]'); if (!f) return;
  const id = f.getAttribute('data-wkphoto'), file = f.files && f.files[0]; f.value = '';
  if (!file || !window.WalkMulti || !WalkMulti.shrink) return;
  const w = (S.walks || []).find(x => x.id === id); if (!w) { toast('산책 기록을 찾지 못했습니다'); return; }
  if ((w.photos || []).length >= 2) { toast('사진은 최대 2장까지 붙일 수 있습니다'); return; }
  WalkMulti.shrink(file).then(d => {
    if (!d) { toast('사진을 줄이지 못했습니다'); return; }
    w.photos = (w.photos || []).concat([d]).slice(0, 2); save(); render(); toast('산책 사진을 붙였습니다');
  });
});
function startSession(acc) {
  S = loadState(acc.id || acc.email || 'guest');
  S.accountId = acc.id;
  S.user = S.user || {};
  S.user.name = acc.name || S.user.name || '나';
  S.user.email = acc.email || '';
  S.invite = dsCode(acc.code || S.invite || '');
  if (!S.members) S.members = [];
  ensureState();
  hhResetSig();
  const q = new URLSearchParams(location.search);
  if (q.get('route')) S.route = q.get('route');
  try { window.__petWant = q.get('pet') || ''; } catch (eW) {}
  try { const qp = q.get('pet'); if (qp && Array.isArray(S.pets) && S.pets.some(x => x && x.id === qp) && qp !== S.activePetId) { switchPet(qp); history.replaceState(null, '', location.pathname + location.hash); } } catch (e) {}   /* ?pet= : 「오늘」 · 육아 고르기 줄에서 이 아이로 바로(2026-11-27) */
  try { const pdo = q.get('pdo'), pw = q.get('pet');   /* ?pet=번호&pdo=del|off — 홈 가족 칸 「수정」 창의 「내 화면에서 숨기기 · 프로필 삭제」(2026-11-29 대표 「삭제 버튼은 또 어딨어」). 삭제는 여기서도 두 번 확인 */
    const pn = q.get('pn');   /* 이름도 맞아야 함(2026-11-29 리즈 사고 — 번호만 보면 다른 계정의 같은 번호 프로필과 헷갈림). 이름이 없거나 다르면 아무것도 하지 않음 */
    if ((pdo === 'del' || pdo === 'off') && pw && pn && Array.isArray(S.pets) && S.pets.some(x => x && x.id === pw && String(x.name || '') === pn)) {
      history.replaceState(null, '', location.pathname + location.hash);
      setTimeout(() => { try { if (pdo === 'del' && S.activePetId !== pw) switchPet(pw); const h = document.createElement('div'); h.hidden = true; h.innerHTML = pdo === 'del' ? '<button data-act="pet-del"></button>' : '<button data-act="pet-vis" data-v="' + esc(pw) + '"></button>'; document.body.appendChild(h); h.firstChild.click(); h.remove(); } catch (eD) {} }, 1200);
    } } catch (eP) {}
  const hasPet = !!(S.pet && String(S.pet.name || '').trim()) || (Array.isArray(S.pets) && S.pets.some(x => x && String(x.name || '').trim()));
  const hasData = hasPet || (S.logs || []).length > 0 || (S.walks || []).length > 0;
  const needOnboard = !hasPet;   /* 이름 있는 아이가 없으면 언제든 먼저 이름 · 종류를 받습니다(2026-11-20 대표 지적 — 「첫 등록 완료」 표시만 남고 빈 아이로 시작되던 것) */
  if (needOnboard && !window.Cloud) showOnboarding();
  else { S.onboarded = true; const ob = $('#onb'); if (ob) ob.className = 'onb'; }
  render();
  paintScan();
  document.body.classList.remove('locked');
  /* 홈 화면 위젯 · 바로가기(2026-11-25): ?add=food → 급여 기록 창, ?add=poop → 대변 기록 창 — 창만 열고 저장은 이용자 */
  /* 다른 화면 아래 띠의 「산책 종료」 · 「끝내기」(?walk=end · ?act=end, 2026-11-27): 산책 화면을 열고 종료 단추를 눌러 기록 */
  const qEnd = q.get('walk') === 'end' ? 'walk-stop' : q.get('act') === 'end' ? 'act-stop' : '';
  if (qEnd) { try { history.replaceState(null, '', location.pathname); } catch (e) {} if ((qEnd === 'walk-stop' && S.walkActive) || (qEnd === 'act-stop' && S.actActive)) { actTab = qEnd === 'walk-stop' ? 'walk' : 'out'; S.route = 'activity'; setTimeout(() => { render(); setTimeout(() => { const b = document.querySelector('[data-act="' + qEnd + '"]'); if (b) b.click(); }, 200); }, 300); } }
  /* 띠의 「돌아가기」(?walk=go · ?act=go, 2026-11-29 대표 「돌아가기 누르면 산책으로 안 돌아가고」): 진행 중인 산책 · 외부 활동 화면을 바로 엶(종료는 누르지 않음) */
  const qGo = q.get('walk') === 'go' ? 'walk' : q.get('act') === 'go' ? 'out' : '';
  if (qGo) { try { history.replaceState(null, '', location.pathname); } catch (e) {} if ((qGo === 'walk' && S.walkActive) || (qGo === 'out' && S.actActive)) { actTab = qGo; S.route = 'activity'; setTimeout(() => { render(); try { window.scrollTo(0, 0); } catch (e) {} }, 300); } }
  const qAdd = q.get('add');
  if (qAdd === 'pet') { try { history.replaceState(null, '', location.pathname); } catch (e) {} setTimeout(() => { try { petAddForm(); } catch (e) {} }, 400); }   /* 「누구를 돌보시나요? › 반려동물」 = 새 프로필 만들기(2026-11-29 대표 「프로필 생성이 불가」 — 화면만 열리던 것) */
  if ((qAdd === 'food' || qAdd === 'poop' || qAdd === 'visit') && hasPet) {   /* visit: 「오늘」 가족 건강 수첩 「+ 일정 추가」에서 고른 아이의 병원 기록 창(2026-11-28) */
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    setTimeout(() => { if (qAdd === 'food') logSheet(); else if (qAdd === 'visit') visitModal(); else { const b = document.createElement('button'); b.setAttribute('data-act', 'h-poop-add'); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); } }, 400);
  }
  const gate = $('#auth'); if (gate) { gate.hidden = true; gate.innerHTML = ''; }
  if (window.Cloud) {
    Cloud.init(acc.id, acc.petId);
    const adopt = (remote, ts, msg) => {
      const next = remote;
      const dead = (S.deletedVisitKeys || []).concat(next.deletedVisitKeys || []);
      next.deletedVisitKeys = [...new Set(dead)];
      next.visits = cleanVisits(next.visits, next.deletedVisitKeys);
      const deadLogs = (S.deletedLogKeys || []).concat(next.deletedLogKeys || []);
      next.deletedLogKeys = [...new Set(deadLogs)];
      next.logs = cleanLogs(next.logs, next.deletedLogKeys);
      try {
        const tb = S.tomb || {};
        next.tomb = Object.assign({}, next.tomb || {}, tb);
        if (Array.isArray(next.pets)) {
          /* 삭제 표시보다 나중에 만들거나 되살린 프로필(_u 가 더 새것)은 지우지 않습니다(2026-11-29 리즈 — 되살린 아이가 기기에 남은 옛 삭제 표시에 다시 지워지지 않게) */
          const deadAt = pp => Math.max(+tb['pets:' + pp.id] || 0, +tb['petk:' + hhPetKey(pp)] || 0);
          const keepPets = next.pets.filter(pp => pp && !(deadAt(pp) && deadAt(pp) >= (+pp._u || 0)));  /* 이 기기에서 삭제한 것만 반영 */
          keepPets.forEach(pp => { if (deadAt(pp)) { delete next.tomb['pets:' + pp.id]; delete next.tomb['petk:' + hhPetKey(pp)]; } });
          if (keepPets.length && keepPets.length !== next.pets.length) {
            next.pets.forEach(pp => { if (pp && keepPets.indexOf(pp) < 0 && next.store) delete next.store[pp.id]; });
            next.pets = keepPets;
            if (!keepPets.some(pp => pp.id === next.activePetId)) { next.activePetId = keepPets[0].id; next.pet = keepPets[0]; }
          }
        }
      } catch (e) {}
      next.accountId = acc.id;
      next.user = S.user;
      next.invite = dsCode(acc.code || next.invite || S.invite);
      next.members = (S.members && S.members.length) ? S.members : (next.members || []);
      next.lastSavedAt = ts || Date.now();
      next.dirty = false;
      next.onboarded = true;
      const want = window.__petWant || ''; window.__petWant = '';
      const keepId = (want && Array.isArray(next.pets) && next.pets.some(pp => pp && pp.id === want)) ? want : S.activePetId;   /* 2026-11-28 대표 「탄 · 비키를 눌러 들어가도 리즈 정보가 뜸」: 서버 기록을 받아도 지금 보고 있는 아이는 그대로 */
      S = next;
      ensureState();
      try {
        if (keepId && keepId !== S.activePetId && Array.isArray(S.pets) && S.pets.some(pp => pp && pp.id === keepId)) {
          capturePet();   /* 받은 기록의 펼친 칸은 서버가 고른 아이 것 → 그 아이 칸에 넣고 */
          S.activePetId = keepId; S.pet = S.pets.find(pp => pp.id === keepId);
          const kb = S.store[keepId] || {};
          PET_KEYS.forEach(k => { S[k] = kb[k] !== undefined ? kb[k] : (k === 'care' ? {} : []); });
        }
      } catch (eK) {}
      hhResetSig();
      const ob = $('#onb'); if (ob) { ob.className = 'onb'; }
      render(); paintScan();
      if (msg) toast(msg);
    };
    const adoptOwner = () => {
      if (!Auth.ownerState) return;
      Auth.ownerState().then(os => {
        const p = os && os.payload;
        if (!(p && p.pet && String(p.pet.name || '').trim())) return;
        const ownHasPet = !!(S.pet && String(S.pet.name || '').trim());
        const oTs = os.updated_at ? Date.parse(os.updated_at) : 0;
        const myTs = S.lastSavedAt || 0;
        if (ownHasPet && oTs && myTs && myTs >= oTs - 500) return;
        const merged = mergeShared(ownHasPet ? S : emptyState(), p);
        adopt(merged, Math.max(oTs, myTs) || Date.now(), ownHasPet ? '연결된 보호자의 최신 기록을 반영했습니다' : '연결된 보호자의 반려동물 기록을 불러왔습니다');
      }).catch(() => {});
    };
    Cloud.pull().then(async row => {
      const localTs = S.lastSavedAt || 0;
      const remoteTs = row && row.updated_at ? Date.parse(row.updated_at) : 0;
      const remoteHasPet = !!(row && row.payload && (
        (row.payload.pet && String(row.payload.pet.name || '').trim()) ||
        (Array.isArray(row.payload.pets) && row.payload.pets.some(x => x && String(x.name || '').trim()))
      ));
      if (row && row.payload && remoteHasPet) {
        /* 서버에 프로필이 있으면 로컬 나이·시각과 무관하게 먼저 불러온다 */
        adopt(row.payload, remoteTs || Date.now(), '저장한 프로필을 불러왔습니다');
      } else if (needOnboard) {
        showOnboarding();
      }
      adoptOwner();
      /* 계정의 최신 기록을 받은 뒤에만 알림을 만든다(오래된 기기 기록·삭제한 프로필로 알림이 생기지 않게) */
      window.__dsPetSynced = Date.now();
      /* 이 기기를 '현재 활성 기기'로 등록 → 다른 기기는 다음 확인 때 로그아웃됩니다 */
      S.activeSession = { d: DS_PET_DEVICE, at: Date.now() };
      S.dirty = true;
      try { await Cloud.push(S); S.dirty = false; } catch (e) {}
      /* 올리기 전에 합치기(2026-11-29 대표 「알러지가 왜 저장이 안 되지」): 같은 계정을 두 기기에서 열어 두면, 늦게 올린 기기가 예전 판으로 통째로 덮어써서
         다른 기기에서 고친 내용이 사라졌음. 서버에 내가 못 본 새 판이 있으면 먼저 기록마다 고친 시각(_u)으로 합친 뒤 올립니다 — 지우는 것 없음 */
      Cloud.premerge = (rp) => { try { if (rp && rp.pets && hhMerge(rp, null, {}, true)) { hhResetSig(); capturePet(); try { render(); } catch (e) {} } } catch (e) {} };
      Cloud.startWatch(() => S, (r, ts) => {
        const rp = r && r.payload;
        if (!rp || !rp.pet) return;
        /* 이용 도중에는 절대 로그아웃·새로고침하지 않아요(입력 중인 내용이 사라질 수 있어서).
           다른 기기의 기록은 입력창·입력 중인 내용이 없을 때만 조용히 반영하고, 입력 중이면 다음 확인 때로 미룹니다. */
        if (userIsEditing()) return;
        if (ts > (S.lastSavedAt || 0) + 800) adopt(rp, ts, '다른 기기의 최신 기록을 반영했습니다');
      }, 10000);
      hhStartSync();
    }).catch(() => { if (needOnboard && !(S.pet && String(S.pet.name || '').trim())) showOnboarding(); });
  }
}
window.MoaStart = startSession;
/* 지금 보고 있는 프로필이 삭제된(또는 목록에 없는) 프로필인지 — 알림 만들기 전에 확인 */
window.dsPetIsGone = function () {
  try {
    const st = window.S || S; if (!st || !st.pet) return true;
    const id = st.activePetId, tomb = st.tomb || {};
    if (id && tomb['pets:' + id]) return true;
    if (Array.isArray(st.pets) && st.pets.length && !st.pets.some(p => p && p.id === id)) return true;
    return false;
  } catch (e) { return false; }
};

/* =========================================================
   확장 · 백신 사전 / 판정 엔진
   ========================================================= */
const VAX_DB = {
  dog: [
    { key: 'dhpp', name: '종합백신 (DHPPL)', months: 12, series: 3, desc: '디스템퍼·간염·파보·파라인플루엔자', note: '1차 6~8주, 2~4주 간격 3회. 1년 부스터 후 3년 주기까지 허용(WSAVA 2024)' },
    { key: 'rabies', name: '광견병', months: 12, series: 1, desc: '3개월령 이상 · 법정 예방접종', note: '제품 라벨에 따라 1~3년. 국내는 연 1회 접종이 일반적' },
    { key: 'kennel', name: '기관지염 (켄넬코프)', months: 12, series: 1, desc: '호흡기 감염 예방', note: '다견 환경·유치원 이용 시 6개월 주기 권장' },
    { key: 'lepto', name: '렙토스피라', months: 12, series: 2, desc: '야외·물놀이 활동 시 권장', note: '야외 활동이 많은 아이는 연 1회' },
    { key: 'corona', name: '코로나장염', months: 12, series: 2, desc: '선택 접종', note: '' },
    { key: 'flu', name: '인플루엔자', months: 12, series: 2, desc: '집단 생활 시 권장', note: '' },
    { key: 'heartworm', name: '심장사상충 예방', months: 1, series: 0, desc: '백신이 아닌 월 1회 구충', note: '모기 매개 감염 · 월 1회 투약' }
  ],
  cat: [
    { key: 'fvrcp', name: '종합백신 (FVRCP)', months: 36, series: 3, desc: '허피스·칼리시·범백혈구감소증', note: '1차 8주, 3~4주 간격 3회. 1년 부스터 후 3년 주기' },
    { key: 'felv', name: '백혈병 (FeLV)', months: 12, series: 2, desc: '실외 활동·다묘 가정 권장', note: '첫 2회 접종 후 연 1회' },
    { key: 'rabies', name: '광견병', months: 12, series: 1, desc: '3개월령 이상 · 법정 예방접종', note: '연 1회 접종이 일반적' },
    { key: 'heartworm', name: '심장사상충 예방', months: 1, series: 0, desc: '월 1회 구충', note: '' }
  ],
  rabbit: [{ key: 'rhdv', name: 'RHDV (토끼 출혈병)', months: 12, series: 1, desc: '유행 지역 권장', note: '접종 가능 병원 확인 필요' }],
  bird: [], hamster: [], reptile: [], fish: [], other: []
};
const dparse = s => new Date(String(s).length <= 10 ? s + 'T00:00:00' : s);
const fmtShort = s => { if (!s) return '—'; const d = dparse(s); return `${String(d.getFullYear()).slice(2)}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };
const fmtLong = s => { if (!s) return '—'; const d = dparse(s); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };
function addMonths(d, m) { const x = new Date(d.getTime()); x.setMonth(x.getMonth() + m); return x; }
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

function vaxStatus(v) {
  const def = (VAX_DB[S.pet.species] || []).find(d => d.key === v.key);
  const months = v.months || (def ? def.months : 12);
  const next = v.nextDue ? dparse(v.nextDue) : addMonths(dparse(v.date), months);
  const days = Math.round((next.setHours(0, 0, 0, 0) - today0().getTime()) / 864e5);
  return { next: new Date(next), days, months, def, state: days < 0 ? 'overdue' : days <= 30 ? 'soon' : 'ok' };
}
/* 다음 접종 예정일을 캘린더 파일(.ics)로 내려받습니다. 기기의 캘린더 앱이 이 파일을 열어 일정을 추가합니다.
   기록은 바꾸지 않고, 서버로 보내는 것도 없습니다. */
function vaxToCalendar() {
  const nx = vaxNext();
  if (!nx) { toast('예정된 접종이 없습니다'); return; }
  const z = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate());
  const d0 = new Date(nx.st.next), d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
  const now = new Date(), stamp = now.getUTCFullYear() + z(now.getUTCMonth() + 1) + z(now.getUTCDate()) + 'T' + z(now.getUTCHours()) + z(now.getUTCMinutes()) + z(now.getUTCSeconds()) + 'Z';
  const escI = t => String(t || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const title = (S.pet.name ? S.pet.name + ' ' : '') + nx.v.name + ' 접종';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DATASMITH//Pet//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:pet-vax-' + ymd(d0) + '-' + Math.random().toString(36).slice(2, 10) + '@datasmith.co.kr', 'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + ymd(d0), 'DTEND;VALUE=DATE:' + ymd(d1), 'SUMMARY:' + escI(title),
    'DESCRIPTION:' + escI('가록 돌봄에 기록한 권장 주기 기준 예정일입니다. 정확한 일정은 병원에 확인하시길 바랍니다.'),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escI(title), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  try {
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'pet-vaccine-' + ymd(d0) + '.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('캘린더 파일을 내려받았습니다. 열면 일정이 추가됩니다');
  } catch (e) { toast('캘린더 파일을 만들지 못했습니다'); }
}
function vaxNext() {
  const list = (S.vax || []).map(v => ({ v, st: vaxStatus(v) })).sort((a, b) => a.st.next - b.st.next);
  return list[0] || null;
}
function vaxMsg(v) {
  const st = vaxStatus(v);
  const hosp = v.hospital || '병원';
  if (st.state === 'overdue') return `${esc(petI(S.pet.name))}의 ${v.name} 권장 접종일(${fmtLong(st.next)})이 <b>${-st.days}일</b> 지났습니다.<br>마지막 접종은 ${fmtLong(v.date)}입니다.<br>${hosp}에 항체가 검사나 추가 접종 일정을 문의해 보시길 바랍니다.`;
  if (st.state === 'soon') return `${esc(petI(S.pet.name))}의 ${v.name} 접종일이 <b>${st.days}일</b> 남았습니다 (${fmtLong(st.next)}).<br>${hosp} 예약이 가능한지 미리 확인해 두시길 바랍니다.`;
  return `${v.name} 접종까지 ${st.days}일 남았습니다.<br>다음 예정일은 ${fmtLong(st.next)}입니다.`;
}

/* =========================================================
   건강 · 접종
   ========================================================= */
let healthTab = 'vax';
let weightRange = 365;

/* v7: 접종 일괄 등록 — 사진(OCR) + 텍스트 붙여넣기 */
function parseVaxLines(text) {
  const items = [], bad = [];
  String(text || '').split(/\r?\n/).forEach(function (line) {
    const t = line.trim();
    if (!t) return;
    const m = t.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})\s+(.+)$/);
    if (!m) { bad.push(t); return; }
    const date = m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
    let rest = m[4].trim(), dose = 1;
    const dm = rest.match(/(\d+)\s*차/);
    if (dm) {
      dose = +dm[1];
      rest = (rest.slice(0, dm.index) + ' ' + rest.slice(dm.index + dm[0].length)).replace(/\s+/g, ' ').trim();
    }
    let name = rest, hospital = '';
    const hm = rest.match(/^(.*?)\s*([^\s]*\([^)]*\))$/);
    if (hm) { name = hm[1].trim(); hospital = hm[2].trim(); }
    if (!name) { bad.push(t); return; }
    items.push({ date: date, name: name, dose: dose, hospital: hospital });
  });
  return { items: items, bad: bad };
}

/* OCR 원문 -> "날짜 백신명 N차 병원" 줄로 정규화 */
const VAX_ALIAS = [
  ['심장사상충', '심장사상충예방'], ['종합', '종합백신'], ['DHP', '종합백신'], ['DAPP', '종합백신'],
  ['코로나', '코로나장염백신'], ['기관지', '기관지염백신'], ['켄넬', '기관지염백신'],
  ['광견병', '광견병백신'], ['인플루엔자', '신종인플루엔자백신'], ['렙토', '렙토스피라백신'],
  ['FVRCP', 'FVRCP'], ['백혈병', '고양이백혈병백신'], ['FeLV', '고양이백혈병백신']
];

function ocrTextToBulk(raw) {
  let t = String(raw || '');
  t = t.replace(/[|｜]/g, '1').replace(/·/g, '.');
  t = t.replace(/(20[0-9O]{2})\s*[.,\-년\/]\s*([0-9O]{1,2})\s*[.,\-월\/]\s*([0-9O]{1,2})/g, function (m0, a, b, c) {
    return a.replace(/O/g, '0') + '.' + b.replace(/O/g, '0') + '.' + c.replace(/O/g, '0');
  });
  const re = /(20\d{2})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})/g;
  const hits = [], seen = {};
  let m;
  while ((m = re.exec(t)) !== null) hits.push({ i: m.index, mo: +m[2], d: +m[3], y: +m[1] });
  const lines = [];
  hits.forEach(function (h, idx) {
    if (h.mo < 1 || h.mo > 12 || h.d < 1 || h.d > 31) return;
    const date = h.y + '-' + pad(h.mo) + '-' + pad(h.d);
    if (seen[date + '|' + idx]) return;
    const end = idx + 1 < hits.length ? hits[idx + 1].i : Math.min(t.length, h.i + 100);
    const block = t.slice(h.i, Math.min(end, h.i + 100)).replace(/\s+/g, ' ');
    let name = '';
    for (let k = 0; k < VAX_ALIAS.length; k++) {
      if (block.indexOf(VAX_ALIAS[k][0]) >= 0) { name = VAX_ALIAS[k][1]; break; }
    }
    if (!name) return;
    let dose = parseInt((block.match(/(\d{1,2})\s*(?:차|회)/) || [0, 1])[1], 10) || 1;
    const hm = block.match(/([가-힣A-Za-z0-9()]{2,20}동물병원\s*\(?[가-힣]{0,8}\)?)/);
    const hospital = hm ? hm[1].replace(/\s+/g, '') : '';
    lines.push(date.replace(/-/g, '.') + ' ' + name + ' ' + dose + '차' + (hospital ? ' ' + hospital : ''));
  });
  return lines;
}

function bulkVaxModal() {
  openSheet(
    '<div style="padding:4px 2px 2px">' +
      '<h2 style="margin:0 0 6px;font-size:18px">접종 일괄 등록</h2>' +
      '<p class="tiny" style="color:var(--ink-3);margin:0 0 10px;line-height:1.6">접종수첩 사진을 올리면 자동으로 채워 줍니다. 직접 붙여넣어도 됩니다.</p>' +
      '<label class="btn btn-line btn-block" style="cursor:pointer;text-align:center;display:block">' +
        '사진에서 불러오기' +
        '<input type="file" accept="image/*" style="display:none" onchange="bulkOcrFile(this)">' +
      '</label>' +
      '<div id="bulkOcrMsg" class="tiny" style="color:var(--ink-3);margin:8px 0 0;min-height:16px"></div>' +
      '<textarea id="bulkText" class="input" rows="10" style="width:100%;margin-top:10px;font-family:var(--mono);font-size:12px;line-height:1.7" placeholder="2026.07.25 심장사상충예방 1차 ○○동물병원"></textarea>' +
      '<button class="btn btn-primary btn-block" style="margin-top:12px" data-act="bulk-vax-save">등록</button>' +
      '<div class="tiny" style="color:var(--ink-3);margin-top:8px;text-align:center">이미 등록한 기록은 중복으로 등록되지 않습니다</div>' +
    '</div>'
  );
}

function bulkResultSheet(ok, fail) {
  const rows = function (arr, mark, color) {
    return arr.map(function (x) {
      const it = x.it || x;
      return '<div class="tiny" style="display:flex;gap:6px;padding:5px 0;border-bottom:1px solid var(--line)">' +
        '<b style="color:' + color + ';flex:none">' + mark + '</b>' +
        '<span style="color:var(--ink-2)">' + (it.date ? it.date.replace(/-/g, '.') + ' · ' : '') +
        esc(it.name || '') + (it.dose ? ' ' + it.dose + '차' : '') + (it.hospital ? ' · ' + esc(it.hospital) : '') + '</span>' +
        (x.why ? '<span style="margin-left:auto;color:var(--ink-3);flex:none">' + x.why + '</span>' : '') +
      '</div>';
    }).join('');
  };
  openSheet(
    '<div style="padding:4px 2px 2px">' +
      '<h2 style="margin:0 0 4px;font-size:18px">' + (fail.length ? '일부 등록 실패' : '등록했습니다') + '</h2>' +
      '<p class="tiny" style="color:var(--ink-3);margin:0 0 12px">등록 성공 ' + ok.length + '건 · 등록 실패 ' + fail.length + '건</p>' +
      (ok.length ? rows(ok, '✓', 'var(--ok)') : '') +
      (fail.length ? '<div style="margin-top:' + (ok.length ? '14px' : '0') + '">' +
        '<div class="tiny" style="font-weight:700;color:var(--ink-2);margin-bottom:4px">등록 실패</div>' +
        rows(fail, '✕', 'var(--warn)') + '</div>' : '') +
      '<button class="btn btn-primary btn-block" style="margin-top:14px" data-act="bulk-close">확인</button>' +
    '</div>'
  );
}

function bulkOcrFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const msg = document.getElementById('bulkOcrMsg');
  const set = function (t) { if (msg) msg.textContent = t; };
  set('사진을 읽고 있습니다');
  const run = function () {
    Tesseract.recognize(f, 'kor+eng', {
      logger: function (m) {
        if (m.status === 'recognizing text') set('읽는 중 · ' + Math.round((m.progress || 0) * 100) + '%');
      }
    }).then(function (res) {
      const lines = ocrTextToBulk(res.data.text);
      const ta = document.getElementById('bulkText');
      if (!lines.length) { set('날짜와 백신 이름을 찾지 못했습니다. 직접 입력해 주시길 바랍니다.'); return; }
      if (ta) {
        const pre = ta.value.trim();
        ta.value = (pre ? pre + '\n' : '') + lines.join('\n');
      }
      set(lines.length + '건을 읽었습니다. 내용을 확인한 뒤 등록해 주시길 바랍니다.');
    }).catch(function () {
      set('사진을 읽지 못했습니다. 아래에 직접 붙여넣어 주시길 바랍니다.');
    });
  };
  if (window.Tesseract) { run(); return; }
  const sc = document.createElement('script');
  sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  sc.onload = run;
  sc.onerror = function () { set('사진 읽기를 쓸 수 없습니다. 직접 입력해 주시길 바랍니다.'); };
  document.head.appendChild(sc);
}

window.bulkOcrFile = bulkOcrFile;

function vaxCardHtml(item) {
  const last = item.last;
  const st = vaxStatus(last);
  const def = st.def || { name: last.name, series: 1, desc: '', note: '' };
  /* v5: 실제 기록 수를 기준으로 단계를 만들고, 빈 자리(미방문)를 남기지 않습니다. */
  const rows = (item.rows || item.list || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const dates = rows.map(r => r.date).filter(Boolean);
  const dose = Math.max(dates.length || 0, last.dose || 0, item.count || 1);
  const badge = st.state === 'overdue' ? `<span class="tag r">지연 ${-st.days}일</span>` : st.state === 'soon' ? `<span class="tag a">D-${st.days}</span>` : `<span class="tag g">주기 안</span>`;
  const total = Math.min(Math.max(dose + 1, (def && def.series) || 1), 8);
  let steps = '';
  for (let i = 1; i <= total; i++) {
    if (i <= dose) {
      const d = dates[i - 1] || (i === dose ? last.date : '');
      steps += `<div class="vstep done"><span class="dot">✓</span><em>${i}회차</em><b>${fmtShort(d)}</b></div>`;
    } else {
      steps += `<div class="vstep next"><span class="dot"></span><em>예정</em><b>${fmtShort(st.next)}</b></div>`;
    }
  }
  return `<div class="vax-card">
    <div class="vc-head">
      <div style="flex:1;min-width:0">
        <div class="vc-name">${esc(last.name)} ${badge}</div>
        <div class="vc-meta">기록 <b>${item.count}</b>회${dose > item.count ? ' · ' + dose + '회차까지' : ''} · 다음 접종(참고) <b>${fmtLong(st.next)}</b> · ${esc(last.hospital || '병원 미입력')}</div>
      </div>
      <button class="icon-btn" data-act="open-vax" data-id="${last.id}" title="상세">⋯</button>
    </div>
    <div class="vax-steps">${steps}</div>
  </div>`;
}

/* 백신별 이력은 목록에는 이름만(2026-11-27 대표 「목록에서는 백신 이름만 · 누르면 상세 · 사용자가 직접 기록한 정보라는 사라지지 않는 안내와 함께」) */
function vaxListHtml(cards) {
  if (!cards.length) return '';
  return '<div class="card vx-list">' + cards.map(c => {
    const st = c.st, tag = st.state === 'overdue' ? '<em class="r">지연 ' + (-st.days) + '일</em>' : st.state === 'soon' ? '<em class="a">D-' + st.days + '</em>' : '';
    return '<button type="button" class="vx-row" data-act="vax-detail" data-v="' + esc(c.key) + '"><span class="vx-dot ' + (st.state === 'overdue' ? 'r' : st.state === 'soon' ? 'a' : 'g') + '" aria-hidden="true"></span><b>' + esc(c.last.name) + '</b>' + tag + '<span class="vx-chev" aria-hidden="true">›</span></button>';
  }).join('') + '</div>';
}
function vaxDetail(key) {
  const arr = (S.vax || []).filter(x => x.key === key).sort((a, b) => dparse(a.date) - dparse(b.date));
  if (!arr.length) return;
  const last = arr[arr.length - 1], item = { key, last, count: arr.length, rows: arr, st: vaxStatus(last) };
  openModal('<div class="m-head"><div><h3>' + esc(last.name) + '</h3><div class="s">기록 ' + arr.length + '회</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div><div class="m-body">'
    + '<div class="vx-own" role="note"><b>보호자가 직접 기록한 정보입니다.</b> 다음 접종일은 마지막 기록에 권장 주기를 더한 참고 날짜입니다. 접종 여부와 일정은 담당 수의사에게 확인하시길 바랍니다.</div>'
    + vaxCardHtml(item)
    + '<div class="vx-recs"><b class="vx-rh">접종 기록</b>' + arr.slice().reverse().map(x => '<button type="button" class="vx-rec" data-act="open-vax" data-id="' + esc(x.id) + '"><span><b>' + fmtLong(x.date) + '</b><small>' + [x.dose ? x.dose + '회차' : '', x.hospital || '병원 미입력', x.by ? '기록 ' + x.by : ''].filter(Boolean).map(esc).join(' · ') + '</small></span><span aria-hidden="true">›</span></button>').join('') + '</div>'
    + '</div><div class="m-foot"><button class="btn btn-line" data-act="close-modal">닫기</button><button class="btn btn-primary" style="flex:1" data-act="add-vax" data-v="' + esc(key) + '">＋ 이 백신 기록</button></div>', true);
}
function viewHealth() {
  return `
  <div class="page-head">
    <div>
      <div class="eyebrow">Health record · ${(S.vax || []).length} vaccines · ${(S.weights || []).length} weights</div>
      <h1>접종과 몸무게,<br>한 아이의 건강 기록.</h1>
      <p class="ph-sub">사진 한 장으로 접종을 기록하고,<br>권장 주기가 되면 먼저 알려 드립니다.</p>
    </div>
    <div class="ph-right">
      <button class="btn btn-line" data-act="bulk-vax">일괄 등록</button>
      <button class="btn btn-line" data-act="add-weight">체중 기록</button>
      <button class="btn btn-line" data-act="vax-show">모아 보기</button>
      <button class="btn btn-primary" data-act="add-vax">＋ 접종 기록</button>
    </div>
  </div>
  <div class="tabs">
    <button class="${healthTab === 'vax' ? 'on' : ''}" data-act="health-tab" data-v="vax">접종 <span class="c">${(S.vax || []).length}</span></button>
    <button class="${healthTab === 'weight' ? 'on' : ''}" data-act="health-tab" data-v="weight">체중 <span class="c">${(S.weights || []).length}</span></button>
  </div>
  ${healthTab === 'vax' ? healthVax() : healthWeight()}`;
}

function healthVax() {
  const byKey = {};
  (S.vax || []).forEach(v => { (byKey[v.key] = byKey[v.key] || []).push(v); });
  const cards = Object.keys(byKey).map(k => {
    const arr = byKey[k].slice().sort((a, b) => dparse(a.date) - dparse(b.date));
    return { key: k, last: arr[arr.length - 1], count: arr.length, rows: arr, st: vaxStatus(arr[arr.length - 1]) };
  }).sort((a, b) => a.st.next - b.st.next);

  const nx = vaxNext();
  const nxSt = nx ? nx.st : null;
  const missing = (VAX_DB[S.pet.species] || []).filter(d => !byKey[d.key]).slice(0, 4);

  return `
    ${recentVaxStrip()}
    ${nx ? `<div class="vax-hero">
      <div class="vh-top">
        <div class="vh-day" style="color:${nxSt.state === 'overdue' ? 'var(--signal)' : nxSt.state === 'soon' ? 'var(--amber)' : 'var(--green)'}">
          ${nxSt.state === 'overdue' ? '+' + (-nxSt.days) : nxSt.days}<small style="display:block;font-size:10px;letter-spacing:.1em;color:var(--ink-3);margin-top:4px;font-family:var(--mono)">${nxSt.state === 'overdue' ? 'DAYS OVER' : 'DAYS LEFT'}</small>
        </div>
        <div style="flex:1;min-width:200px">
          <div class="vh-t">다음 접종(참고) · ${esc(nx.v.name)}</div>
          <div class="vh-s">${vaxMsg(nx.v)}</div>
        </div>
        <div class="vh-right">
          <span class="tag ${nxSt.state === 'overdue' ? 'r' : nxSt.state === 'soon' ? 'a' : 'g'}">${nxSt.state === 'overdue' ? '접종 시기 지남' : nxSt.state === 'soon' ? '접종 임박' : '예정'}</span>
          <button class="btn btn-line btn-sm" data-act="vax-ics">캘린더에 추가</button>
          <button class="btn btn-line btn-sm" data-act="add-vax">기록 추가</button>
        </div>
      </div>
      <div style="padding:11px 20px;display:flex;gap:14px;flex-wrap:wrap;font-size:11px;color:var(--ink-3)">
        <span>권장 주기 <b class="mono" style="color:var(--ink)">${nxSt.months}개월</b></span>
        <span class="mono" style="color:var(--line-2)">|</span>
        <span>마지막 접종 <b class="mono" style="color:var(--ink)">${fmtLong(nx.v.date)}</b></span>
        <span class="mono" style="color:var(--line-2)">|</span>
        <span>${esc(nx.v.hospital || '병원 미입력')}</span>
        <span style="margin-left:auto">${esc(nxSt.def ? nxSt.def.note : '')}</span>
      </div>
    </div>` : `<div class="card card-pad" style="text-align:center"><div class="tiny" style="color:var(--ink-3)">아직 접종 기록이 없습니다. 첫 접종을 기록하면 다음 주기를 계산해 알려 드립니다.</div><button class="btn btn-primary btn-sm" style="margin-top:12px" data-act="add-vax">첫 접종 기록</button></div>`}

    <div class="sec-head"><h2>백신별 이력</h2><span class="rule"></span><span class="side">${cards.length}종</span></div>
    <div class="vax-note">보호자가 기록한 내용 기준 · 참고용 <details class="dsq"><summary aria-label="설명 보기">?</summary><div>접종일 · 백신 이름은 보호자가 직접 기록한 내용입니다. 「다음 접종」은 마지막 기록에 권장 주기(WSAVA 2024 가이드라인 · 제품 라벨 기준 참고 값)를 더한 날짜이고, 「주기 안」은 그 날짜가 아직 지나지 않았다는 뜻일 뿐 면역이 유지된다는 뜻이 아닙니다. 실제 접종 시기와 백신 종류는 동물병원에서 확인하시길 바랍니다.</div></details></div>
    ${vaxListHtml(cards)}

    ${missing.length ? `<div class="sec-head"><h2>기록 없는 권장 백신</h2><span class="rule"></span><span class="side">${esc(sp().label)} 기준</span></div>
    <div class="card card-pad" style="padding:14px 16px">
      <div class="chip-wrap">${missing.map(d => `<button class="chip sm" data-act="add-vax" data-k="${d.key}">＋ ${esc(d.name)}</button>`).join('')}</div>
      <div class="tiny" style="color:var(--ink-4);margin-top:10px">참고 값입니다. <details class="dsq"><summary aria-label="설명 보기">?</summary><div>권장 주기는 WSAVA 2024 가이드라인과 제품 라벨을 기준으로 한 참고 값입니다. 접종 여부는 담당 수의사와 상담하시길 바랍니다.</div></details></div>
    </div>` : ''}
  `;
}

function healthWeight() {
  const all = (S.weights || []).slice().sort((a, b) => dparse(b.date) - dparse(a.date));
  const cur = all[0];
  const prev = all[1];
  const delta = cur && prev ? +(cur.kg - prev.kg).toFixed(2) : 0;
  const target = S.pet.targetWeight;
  const diff = cur && target ? +(cur.kg - target).toFixed(1) : 0;

  return neuterInsightCard() + `
    <div class="card" style="margin-bottom:14px">
      <div class="wt-hero">
        <div>
          <div class="eyebrow">현재 체중</div>
          <div class="wt-num" style="margin-top:6px">${cur ? cur.kg : '—'}<small>kg</small></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;padding-bottom:5px">
          <span class="tag ${Math.abs(delta) < 0.15 ? 'n' : delta > 0 ? 'a' : 'g'}">${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)}kg · 직전 대비</span>
          <span class="tiny" style="color:var(--ink-3)">목표 ${target || '—'}kg ${target && cur ? `· ${diff > 0 ? '+' : ''}${diff}kg` : ''}</span>
        </div>
        <div style="margin-left:auto;display:flex;gap:6px;align-items:center">
          <div class="seg">${[30, 90, 365].map(r => `<button class="${weightRange === r ? 'on' : ''}" data-act="weight-range" data-v="${r}">${r === 365 ? '1년' : r + '일'}</button>`).join('')}</div>
          <button class="btn btn-primary btn-sm" data-act="add-weight">＋ 기록</button>
        </div>
      </div>
      <div class="card-pad" style="padding:16px 18px 12px">
        ${weightChart(weightRange)}
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3>측정 기록</h3><span class="side">${all.length}건</span></div>
      <div class="card-pad" style="padding:6px 18px 12px">
        <table class="wtable">
          <thead><tr><th>날짜</th><th>체중</th><th>변화</th><th>BCS</th><th>기록</th></tr></thead>
          <tbody>
            ${all.map((w, i) => {
              const n = all[i + 1];
              const d = n ? +(w.kg - n.kg).toFixed(2) : 0;
              return `<tr>
                <td>${fmtLong(w.date)} <small>${esc(w.by || '나')}</small></td>
                <td><b>${w.kg}kg</b></td>
                <td><span class="delta-badge ${d === 0 ? 'flat' : d > 0 ? 'down' : 'up'}">${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}</span></td>
                <td>${w.bcs || '—'}<small>/9</small></td>
                <td><button class="icon-btn" data-act="del-weight" data-id="${w.id}" style="width:26px;height:26px">✕</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        ${!all.length ? `<div class="empty"><div class="ic">＋</div><p>첫 체중을 기록해 주시길 바랍니다.<br>체중 변화는 건강을 알려 주는 신호입니다.</p></div>` : ''}
      </div>
    </div>
    <div class="alert g" style="margin-top:12px"><span class="ai">i</span><div>한 달에 <b>5% 이상</b> 체중이 변하면 알러지·소화기·갑상선 문제 때문일 수 있습니다. 수의사와 상담해 보시길 바랍니다.</div></div>
  `;
}

function weightChart(range) {
  const list = (S.weights || []).slice().sort((a, b) => dparse(a.date) - dparse(b.date))
    .filter(w => range >= 365 || dparse(w.date) >= daysAgo(range));
  if (list.length < 2) return `<div class="empty" style="padding:26px"><p>기록이 2개 이상이면 그래프가 그려집니다.</p></div>`;
  const W = 560, H = 160, PX = 34, PY = 22;
  const vals = list.map(w => w.kg);
  let min = Math.min(...vals), max = Math.max(...vals);
  const padV = (max - min) * 0.3 || 0.4;
  min -= padV; max += padV;
  const X = i => PX + (i * (W - PX * 2)) / (list.length - 1);
  const Y = v => H - PY - ((v - min) / (max - min)) * (H - PY * 2);
  const pts = list.map((w, i) => `${X(i).toFixed(1)},${Y(w.kg).toFixed(1)}`);
  const line = pts.join(' ');
  const area = `${PX},${H - PY} ${line} ${X(list.length - 1).toFixed(1)},${H - PY}`;
  const target = S.pet.targetWeight;
  return `<div class="wchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="체중 추이">
    <defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#B9553F" stop-opacity=".16"/><stop offset="100%" stop-color="#B9553F" stop-opacity="0"/>
    </linearGradient></defs>
    <line class="grid" x1="${PX}" y1="${Y(max)}" x2="${W - PX}" y2="${Y(max)}"/>
    <line class="grid" x1="${PX}" y1="${Y(min)}" x2="${W - PX}" y2="${Y(min)}"/>
    <text class="axis" x="0" y="${Y(max) + 3}">${max.toFixed(1)}</text>
    <text class="axis" x="0" y="${Y(min) + 3}">${min.toFixed(1)}</text>
    ${target ? `<line x1="${PX}" y1="${Y(target)}" x2="${W - PX}" y2="${Y(target)}" stroke="#C2600F" stroke-width="1" stroke-dasharray="4 4" opacity=".55"/>
      <text class="axis" x="${W - PX}" y="${Y(target) - 5}" text-anchor="end" fill="#9C6B12">목표 ${target}kg</text>` : ''}
    <polygon points="${area}" fill="url(#wg)"/>
    <polyline points="${line}" fill="none" stroke="#A8432F" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
    ${list.map((w, i) => `<circle cx="${X(i)}" cy="${Y(w.kg)}" r="${i === list.length - 1 ? 3.6 : 2.4}" fill="#fff" stroke="#A8432F" stroke-width="1.6"/>`).join('')}
    <text class="lbl" x="${X(list.length - 1)}" y="${Y(list[list.length - 1].kg) - 10}" text-anchor="end">${list[list.length - 1].kg}kg</text>
    <text class="axis" x="${PX}" y="${H - 4}">${fmtShort(list[0].date)}</text>
    <text class="axis" x="${W - PX}" y="${H - 4}" text-anchor="end">${fmtShort(list[list.length - 1].date)}</text>
  </svg></div>`;
}

/* =========================================================
   산책 · 외부 활동
   ========================================================= */
let actTab = 'walk';
const ACT_TYPES = ['미용', '병원', '놀이터', '카페', '이동', '훈련', '기타'];

function elapsedStr(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

function viewActivity() {
  const walks = (S.walks || []).slice().sort((a, b) => new Date(b.start) - new Date(a.start));
  const acts = (S.acts || []).slice().sort((a, b) => new Date(b.ts) - new Date(a.ts));
  const week = walks.filter(w => new Date(w.start) >= daysAgo(7));
  const km = week.reduce((s, w) => s + (w.distanceKm || 0), 0);
  const min = week.reduce((s, w) => s + (w.durationMin || 0), 0);
  const active = S.walkActive && S.walkActive.start;

  return `
  <div class="page-head">
    <div><div class="eyebrow">Activity · ${walks.length} walks · ${acts.length} outings</div>
      <h1>밖에서의 하루도<br>기록으로 남깁니다.</h1>
      <p class="ph-sub">산책은 실시간으로, 병원·미용·놀이터는 외부 활동으로 남겨 두시길 바랍니다.</p></div>
    <div class="ph-right"><button class="btn btn-line" data-act="${S.actActive ? 'act-stop' : 'act-pick'}">${S.actActive ? '■ ' + esc(S.actActive.type) + ' 끝내기' : '▶ 외부 활동 시작'}</button><button class="btn btn-primary" data-act="add-walk">＋ 산책 기록</button></div>
  </div>

  <div class="tabs">
    <button class="${actTab === 'walk' ? 'on' : ''}" data-act="act-tab" data-v="walk">산책 <span class="c">${walks.length}</span></button>
    <button class="${actTab === 'out' ? 'on' : ''}" data-act="act-tab" data-v="out">외부 활동 <span class="c">${acts.length}</span></button>
  </div>

  ${actTab === 'walk' ? `
    <div class="walk-timer ${active ? 'run' : ''}">
      <div>
        <div class="eyebrow">${active ? '산책 중' : '산책 타이머'}</div>
        <div class="clock" style="margin-top:6px"><span id="walkClock">${active ? elapsedStr(active) : '00:00:00'}</span>
          <small>${active ? '시작 ' + hhmm(new Date(active)) + ' · 종료를 누르면 기록됩니다' : '시작을 누르면 시간과 거리를 자동으로 계산합니다'}</small>${active && window.WalkGps ? window.WalkGps.liveHtml() : ''}${active ? walkLiveLogHtml() : ''}${active && window.WalkMulti ? window.WalkMulti.liveHtml() : ''}</div>
      </div>
      <div class="walk-ctl ${active ? 'run' : ''}">
        ${active
          ? `${walkElsewhere() ? '<div class="tiny" style="margin:0 0 8px;padding:8px 10px;border-radius:10px;background:var(--u-soft,#F3E6E1);color:var(--u-ink,#1F1B16);font-weight:600" data-ds-new="2026-11-28">다른 기기에서 위치를 기록 중인 산책입니다 · 그 기기에서 끝내시길 바랍니다</div>' : ''}<button class="btn btn-sig walk-main" data-act="walk-stop">■ 산책 종료하고 기록하기</button>
             <button class="walk-cancel" data-act="walk-cancel">산책 취소 (기록하지 않음)</button>`
          : `<button class="btn btn-primary walk-main" data-act="walk-start">▶ 산책 시작</button>
             <button class="btn btn-line" data-act="add-walk">지난 산책 직접 입력</button>${window.WalkGps && window.WalkGps.getPref() ? `<button class="walk-cancel" id="wgResetBtn" data-wg="reset" title="저장해 둔 위치 허용·거부 선택을 지우고 다음 산책부터 다시 물어봅니다">위치 허용 설정 해제</button>` : ''}`}
      </div>
    </div>
    ${'' /* 산책 전 날씨는 2026-11-28 대표 「덜어내기」로 뺌 — walkweather.js 는 그대로(다시 보이려면 되돌림) */}

    <div class="stat4" style="margin-top:12px">
      <div class="s"><div class="k">이번 주 산책</div><div class="v">${week.length}<small>회</small></div></div>
      <div class="s"><div class="k">총 거리</div><div class="v">${km.toFixed(1)}<small>km</small></div></div>
      <div class="s"><div class="k">총 시간</div><div class="v">${Math.floor(min / 60)}<small>시간 ${min % 60}분</small></div></div>
      <div class="s"><div class="k">평균 거리</div><div class="v">${week.length ? (km / week.length).toFixed(1) : '0'}<small>km</small></div></div>
    </div>

    <div class="sec-head"><h2>산책 기록</h2><span class="rule"></span><span class="side">최근 7일 <b>${km.toFixed(1)}km</b></span></div>
    <div class="card">
      ${walks.length ? walks.slice(0, 12).map(w => {
        const d = new Date(w.start);
        return `<div class="act-row" data-wrow="${w.id}" style="padding:13px 18px;cursor:pointer">
          <div class="act-ic">${petIc(w.distanceKm >= 2.5 ? 'long' : 'walk')}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13.5px;font-weight:600;letter-spacing:-.02em">${esc(w.place || '산책')} ${w.met ? `<span class="tag n" style="margin-left:4px">${esc(w.met)}</span>` : ''}${window.WalkFriends ? window.WalkFriends.tags(w) : ''}${window.PetWalkSigns ? window.PetWalkSigns.tags(w.id) : ''} ${w.distanceKm >= 2.5 ? '<span class="tag g" style="margin-left:4px">장거리</span>' : ''}</div>
            <div class="tiny" style="color:var(--ink-3);margin-top:2px">${fmtDate(d)} ${DOW[d.getDay()]} · ${hhmm(d)} · ${esc(w.by || '나')}${w.note ? ' · ' + esc(w.note) : ''}</div>
            <div class="wk-media">${window.WalkGps && window.WalkGps.thumb ? window.WalkGps.thumb(w.id) : ''}${(w.photos || []).map((d, i) => `<button type="button" class="wk-ph" data-wm="view" data-src="${d}" aria-label="산책 사진 크게 보기"><img src="${d}" alt="산책 사진 ${i + 1}"></button>`).join('')}${(w.photos || []).length < 2 ? `<label class="wk-add" data-ds-new="2026-11-28"><b>+</b>사진<input type="file" accept="image/*" data-wkphoto="${w.id}" hidden></label>` : ''}</div>
          </div>
          <div style="text-align:right">
            <div class="mono" style="font-size:13px;font-weight:600">${w.distanceKm || 0}km</div>
            <div class="mono" style="font-size:10px;color:var(--ink-3)">${w.durationMin || 0}분</div>
          </div>
          <div class="walk-acts">
            ${window.WalkGps && window.WalkGps.hasRoute(w.id) ? `<button class="wk-btn route" data-wg="route" data-id="${w.id}" title="이 산책의 코스 보기">코스 보기</button>` : ''}
            ${window.WalkGps && window.WalkGps.rowShare ? window.WalkGps.rowShare(w.id) : ''}
            <button class="wk-btn" data-act="walk-note" data-v="${w.id}" title="수정">수정</button>
            <button class="wk-btn del" data-act="walk-del" data-v="${w.id}" title="삭제">✕</button>
          </div>
        </div>`;
      }).join('') : `<div class="empty"><div class="ic">＋</div><p>아직 산책 기록이 없습니다.<br>타이머를 켜고 다녀오면 자동으로 남습니다.</p></div>`}
    </div>
    ${window.PetWalkSigns ? window.PetWalkSigns.card() : ''}
    <div id="wpFeed"></div>
  ` : `
    <div class="walk-timer ${S.actActive ? 'run' : ''}" style="margin-bottom:14px">
      <div>
        <div class="eyebrow">${S.actActive ? esc(S.actActive.type) + ' 중' : '외부 활동 타이머'}</div>
        <div class="clock" style="margin-top:6px"><span id="actClock">${S.actActive ? elapsedStr(S.actActive.start) : '00:00:00'}</span>
          <small>${S.actActive ? '시작 ' + hhmm(new Date(S.actActive.start)) + ' · 끝내기를 누르면 기록됩니다' : '종류를 누르면 바로 시간을 잽니다 · 위치를 허용하면 다녀온 코스도 그립니다'}</small>${S.actActive && S.actActive.gps && window.WalkGps ? window.WalkGps.liveHtml() : ''}</div>
      </div>
      <div class="walk-ctl ${S.actActive ? 'run' : ''}">
        ${S.actActive
          ? `<button class="btn btn-sig walk-main" data-act="act-stop">■ ${esc(S.actActive.type)} 끝내고 기록하기</button>
             <button class="walk-cancel" data-act="act-cancel">멈추기 (기록하지 않음)</button>`
          : `<div class="chip-wrap" style="justify-content:center">${ACT_TYPES.map(t => '<button class="chip" data-act="act-start" data-v="' + t + '">▶ ' + t + '</button>').join('')}</div>
             <button class="btn btn-line" data-act="add-act">지난 외부 활동 직접 입력</button>`}
      </div>
    </div>
    <div class="stat4" style="margin-bottom:14px">
      <div class="s"><div class="k">이번 달 외부 활동</div><div class="v">${acts.filter(a => new Date(a.ts) >= daysAgo(30)).length}<small>회</small></div></div>
      <div class="s"><div class="k">병원</div><div class="v">${acts.filter(a => a.type === '병원').length}<small>회</small></div></div>
      <div class="s"><div class="k">미용</div><div class="v">${acts.filter(a => a.type === '미용').length}<small>회</small></div></div>
      <div class="s"><div class="k">마지막 외출</div><div class="v" style="font-size:13px">${acts[0] ? rel(acts[0].ts) : '—'}</div></div>
    </div>
    <div class="card">
      ${acts.length ? acts.map(a => {
        const d = new Date(a.ts);
        return `<div class="act-row" style="padding:13px 18px;cursor:pointer" data-act="edit-act" data-v="${esc(a.id)}" role="button" tabindex="0">
          <div class="act-ic">${petIc(a.type)}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13.5px;font-weight:600;letter-spacing:-.02em">${esc(a.title)}</div>
            <div class="tiny" style="color:var(--ink-3);margin-top:2px">${fmtDate(d)} · ${esc(a.place || '장소 미입력')} · ${esc(a.by || '나')}${a.note ? ' · ' + esc(a.note) : ''}</div>
          </div>
          <div class="mono" style="font-size:11px;color:var(--ink-3);text-align:right">${a.durationMin || 0}분${a.distanceKm ? '<br>' + a.distanceKm + 'km' : ''}</div>
        </div>${window.WalkGps && window.WalkGps.thumb && window.WalkGps.hasRoute(a.id) ? '<div style="padding:0 18px 12px 70px">' + window.WalkGps.thumb(a.id) + '</div>' : ''}`;
      }).join('') : `<div class="empty"><div class="ic">＋</div><p>병원·미용·놀이터 같은 외부 활동을 남겨 주시길 바랍니다.</p></div>`}
    </div>
  `}`;
}

/* =========================================================
   함께 관리
   ========================================================= */
function activityFeed(n) {
  const items = [];
  (S.behaviors || []).forEach(b => items.push({ ts: b.ts, who: b.by || '나', what: '행동', detail: `${b.kind}${(b.parts || []).length ? ' · ' + b.parts.join('·') : ''}`, tab: 'behavior' }));
  (S.logs || []).forEach(l => items.push({ ts: l.ts, who: l.by || '나', what: '급여', detail: `${l.name || ''}${l.amount != null && l.amount !== '' ? ' ' + l.amount + (l.unit || '') : l.grams ? ' ' + l.grams + 'g' : ''}`, tab: 'log' }));
  (S.walks || []).forEach(w => items.push({ ts: w.start, who: w.by || '나', what: '산책', detail: [w.distanceKm ? w.distanceKm + 'km' : '', w.durationMin ? Math.round(w.durationMin) + '분' : ''].filter(Boolean).join(' · '), tab: 'activity' }));
  (S.vax || []).forEach(v => items.push({ ts: dparse(v.date).toISOString(), who: v.by || '나', what: '접종', detail: v.name, tab: 'health' }));
  (S.weights || []).forEach(w => items.push({ ts: dparse(w.date).toISOString(), who: w.by || '나', what: '체중', detail: `${w.kg}kg`, tab: 'health' }));
  (S.acts || []).forEach(a => items.push({ ts: a.ts, who: a.by || '나', what: a.type, detail: a.title, tab: 'activity' }));
  return items.sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, n);
}

function memberStats(name) {
  let n = 0;
  (S.logs || []).forEach(l => { if ((l.by || '나') === name) n++; });
  (S.walks || []).forEach(w => { if ((w.by || '나') === name) n++; });
  (S.vax || []).forEach(v => { if ((v.by || '나') === name) n++; });
  (S.weights || []).forEach(w => { if ((w.by || '나') === name) n++; });
  return n;
}

/* 함께 관리: 서버에 저장된 연결 관계(누가 내 코드로 연결했는지 / 내가 누구에게 연결했는지) */
const HH = { data: null, loading: false, at: 0 };
function loadHouseholdLinks(force) {
  if (!Auth.cloud || HH.loading) return;
  if (!force && HH.data && Date.now() - HH.at < 30000) return;
  HH.loading = true;
  Promise.resolve(Auth.householdLinks()).then(function (r) {
    HH.data = (r && typeof r === 'object') ? r : { incoming: [], outgoing: [] }; HH.at = Date.now();
  }).catch(function () { HH.data = HH.data || { incoming: [], outgoing: [], unavailable: true }; HH.at = Date.now(); })
    .then(function () { HH.loading = false; if (S.route === 'share') render(); });
}
function hhDate(v) { return v ? String(v).slice(0, 10) : ''; }
function hhLinksHtml() {
  const d = HH.data;
  if (!d) return '<div class="tiny" style="color:var(--ink-3);padding:10px 0">연결 정보를 불러오고 있습니다…</div>';
  const inc = d.incoming || [];
  const out = d.outgoing || [];
  /* 사람 줄 모양은 가계부 · 다이어리 공통(datasmith-people.js) */
  const row = (x, tagCls, tag, note) => window.DS_PEOPLE ? DS_PEOPLE.row({ name: x.name || '공동 보호자', tag: tag, tone: tagCls === 'g' ? 'ok' : 'mid', sub: (x.pets || []).join(', ') + (x.joined_at ? ' · ' + hhDate(x.joined_at) + ' 연결' : '') + note })
    : '<div class="member-row"><div class="mavatar b">' + esc(String(x.name || '?').slice(0, 1)) + '</div><div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600">' + esc(x.name || '공동 보호자') + ' <span class="tag ' + tagCls + '" style="margin-left:4px;font-size:9px">' + tag + '</span></div><div class="tiny" style="color:var(--ink-3)">' + esc((x.pets || []).join(', ')) + (x.joined_at ? ' · ' + hhDate(x.joined_at) + ' 연결' : '') + note + '</div></div></div>';
  let h = '';
  const nm = x => String(x.name || '공동 보호자');
  const both = {};
  inc.forEach(x => { out.forEach(y => { if (nm(x) === nm(y)) both[nm(x)] = { name: nm(x), pets: (x.pets || []).concat((y.pets || []).filter(q => (x.pets || []).indexOf(q) < 0)), joined_at: x.joined_at && y.joined_at ? (x.joined_at < y.joined_at ? x.joined_at : y.joined_at) : (x.joined_at || y.joined_at) }; }); });
  Object.keys(both).forEach(k => { h += row(both[k], 'g', '서로 연결됨', ' · 서로의 기록이 자동으로 함께 반영됩니다'); });
  inc.filter(x => !both[nm(x)]).forEach(x => { h += row(x, 'g', '내 코드로 연결됨', ' · 내 반려동물 기록을 함께 봅니다'); });
  out.filter(x => !both[nm(x)]).forEach(x => { h += row(x, 'n', '내가 연결함', ' · 상대 반려동물 기록을 함께 봅니다'); });
  if (!inc.length && !out.length) h = '<div class="tiny" style="color:var(--ink-3);padding:10px 0">' + (d.unavailable ? '연결 정보를 불러오지 못했습니다.' : '아직 연결된 보호자가 없습니다.') + '</div>';
  return h;
}
function viewShare() {
  loadHouseholdLinks(false);
  const members = S.members || [];
  const feed = activityFeed(7);
  const me = memberStats('나');
  return `
  <div class="page-head">
    <div><div class="eyebrow">Shared care · ${members.length + 1} guardians</div>
      <h1>한 아이를, 둘이서<br>같이 기록합니다.</h1>
      <p class="ph-sub">연결은 가록 내 계정에서 관리합니다. 연결되면 누가 기록하든 양쪽에 자동으로 반영됩니다.</p></div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="pet-hero hh-card" style="padding:20px 22px;flex-wrap:wrap;gap:12px 14px">
      <div class="avatar-stack" style="gap:0;flex:none">
        <span class="a" style="width:44px;height:44px;font-size:15px">나</span>
        ${members.map(m => `<span class="a b" style="width:44px;height:44px;font-size:15px">${esc(m.avatar || m.name.slice(0, 1))}</span>`).join('')}
      </div>
      <div style="flex:1 1 150px;min-width:0">
        <div class="nm" style="font-size:19px;word-break:keep-all">${esc(petI(S.pet.name))}를 함께 관리 중</div>
        <div class="meta">${[['나', me], ...members.map(m => [m.name, memberStats(m.name)])].map(([n, c]) => `${esc(n)} ${c}건`).join(' · ')}</div>
      </div>
      <div style="flex:1 1 100%;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <span class="tag" style="background:var(--u-soft,rgba(168,67,47,.12));color:var(--u-acc,#A8432F);font-weight:700;padding:6px 12px;border-radius:999px">${Auth.cloud ? '계정 동기화' : '기기 저장'}</span>
        <button class="btn btn-line btn-sm" data-act="pull-shared" title="연결된 기록 다시 불러오기" aria-label="연결된 기록 다시 불러오기">다시 불러오기</button>
      </div>
    </div>
  </div>
  ${hhGotNote()}

  <div class="dash-grid">
    <div>
      <div class="sec-head"><h2>함께 쓰기 설정</h2><span class="rule"></span><span class="side">내 계정에서 관리</span></div>
      <div class="card card-pad">
        <div style="font-size:14px;font-weight:600;line-height:1.5">함께 쓸 사람은 내 계정에서 정합니다 <details class="dsq"><summary aria-label="설명 보기">?</summary><div>내 계정 › 함께 쓰기에서 상대를 추가하고 돌봄 공유를 켜고 끕니다. 두 사람이 모두 켜면 서로의 반려동물 기록이 함께 반영됩니다.</div></details></div>
        <a class="btn btn-primary btn-block" href="/account.html#share" style="margin-top:12px;text-decoration:none;text-align:center">내 계정에서 설정하기</a>
      </div>

      <div class="sec-head"><h2>함께 기록한 내용</h2><span class="rule"></span><span class="side">최근 ${feed.length}건</span></div>
      <div class="card" style="padding:6px 18px">
        ${feed.map(f => `<div class="act-row">
          <div class="mavatar" style="width:26px;height:26px;font-size:10px;flex:0 0 26px">${esc(f.who.slice(0, 1))}</div>
          <div style="flex:1;min-width:0;font-size:12.5px"><b style="font-weight:600">${esc(f.who)}</b>님이 ${esc(f.what)} 기록을 남겼습니다 <span style="color:var(--ink-3)">· ${esc(f.detail)}</span></div>
          <div class="mono" style="font-size:10px;color:var(--ink-4)">${rel(f.ts)}</div>
        </div>`).join('')}
      </div>
    </div>

    <div>
      <div class="sec-head"><h2>구성원</h2><span class="rule"></span></div>
      <div class="card card-pad" style="padding:8px 16px">
        <div class="member-row">
          <div class="mavatar">나</div>
          <div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(S.user.name || '나')} <span class="tag g" style="margin-left:4px;font-size:9px">관리자</span></div>
            <div class="tiny" style="color:var(--ink-3)">${me}건 기록</div></div>
        </div>
        ${members.map(m => `<div class="member-row">
          <div class="mavatar b">${esc(m.avatar || m.name.slice(0, 1))}</div>
          <div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(m.name)} <span class="tag n" style="margin-left:4px;font-size:9px">${esc(m.role || '공동 보호자')}</span></div>
            <div class="tiny" style="color:var(--ink-3)">${memberStats(m.name)}건 기록</div></div>
        </div>`).join('')}
        ${!members.length ? `<div class="tiny" style="color:var(--ink-3);padding:10px 0">아직 연결된 보호자가 없습니다.</div>` : ''}
      </div>

      <div class="sec-head"><h2>연결된 보호자 <span class="tiny" style="font-weight:400;color:var(--ink-3)">· 누가 누구와 연결돼 있는지</span></h2><span class="rule"></span></div>
      <div class="card card-pad" style="padding:8px 16px">${hhLinksHtml()}</div>

      <div class="sec-head"><h2>공유 설정</h2><span class="rule"></span></div>
      <div class="card card-pad" style="padding:4px 16px">
        <div class="sw-row"><div style="flex:1"><div class="t">기록 실시간 공유</div><div class="d">양쪽 기기에 바로 반영</div></div>
          <button class="switch ${S.prefs.shareLive ? 'on' : ''}" data-act="pref" data-k="shareLive"></button></div>
        <div class="sw-row"><div style="flex:1"><div class="t">알림 함께 받기</div><div class="d">접종·급여 알림을 모두에게 보냅니다</div></div>
          <button class="switch ${S.prefs.shareAlert ? 'on' : ''}" data-act="pref" data-k="shareAlert"></button></div>
      </div>
    </div>
  </div>`;
}

/* =========================================================
   대시보드 보조 카드
   ========================================================= */
/* 신발 산책 + 발 핥기(2026-11-13 대표 지시): 최근 14일에 신발을 신고 산책한 날이 있고, 발을 핥거나 긁은 기록이 2번 이상이면 알려 줍니다(참고용) */
function shoePawInsight() { return null; }   /* 2026-11-17 대표 지시: 신발 칸을 화면에서 뺌 — 저장된 값은 그대로 두고 안내만 내림 */
function careAlerts() {
  const out = [];
  { const sp = shoePawInsight(); if (sp) out.push(sp); }
  (S.vax || []).forEach(v => {
    const st = vaxStatus(v);
    if (st.state === 'overdue') out.push({ t: 'r', title: `${v.name} 접종 시기가 ${-st.days}일 지났습니다`, body: vaxMsg(v), route: 'health' });
    else if (st.state === 'soon') out.push({ t: 'a', title: `${v.name} 접종이 ${st.days}일 남았습니다`, body: vaxMsg(v), route: 'health' });
  });
  const ws = (S.weights || []).slice().sort((a, b) => dparse(b.date) - dparse(a.date));
  if (ws.length >= 2) {
    const a = ws[0], b = ws.find(w => dparse(w.date) <= daysAgo(30));
    if (b) {
      const ch = (a.kg - b.kg) / b.kg * 100;
      if (ch >= 3 && neuterWeightInsight()) { const ni = neuterWeightInsight(); out.push({ t: 'a', title: ni.title, body: ni.body, route: 'health' }); }
      else if (Math.abs(ch) >= 5) out.push({ t: 'a', title: `한 달 새 체중이 ${Math.abs(ch).toFixed(1)}% ${ch > 0 ? '늘었습니다' : '줄었습니다'}`, body: `${b.kg}kg → ${a.kg}kg. 급여량과 활동량을 함께 확인하고, 계속되면 수의사와 상담해 주시길 바랍니다.`, route: 'health' });
    }
  }
  return out.slice(0, 2);
}

function vaxMini() {
  const nx = vaxNext();
  if (!nx) return `<div class="card card-pad" style="padding:15px 16px"><div class="tiny muted">접종을 기록하면 권장 주기를 계산해 알려 드립니다.</div><button class="btn btn-line btn-sm btn-block" style="margin-top:9px" data-act="add-vax">접종 추가</button></div>`;
  const st = nx.st;
  return `<div class="card">
    <div class="card-head"><h3>다음 접종</h3><span class="side">${esc(nx.v.name)}</span></div>
    <div class="card-pad" style="padding:14px 16px">
      <div class="row" style="align-items:flex-end;gap:9px">
        <div class="num" style="font-size:30px;font-weight:600;line-height:1;color:${st.state === 'overdue' ? 'var(--signal)' : st.state === 'soon' ? 'var(--amber)' : 'var(--ink)'}">${st.state === 'overdue' ? '+' + (-st.days) : st.days}</div>
        <div class="tiny" style="color:var(--ink-3);padding-bottom:3px">${st.state === 'overdue' ? '일 지남' : '일 남음'} · ${fmtShort(st.next)}</div>
      </div>
      <div class="tiny" style="color:var(--ink-3);margin-top:7px;line-height:1.55">${st.state === 'overdue' ? '권장 주기가 지났습니다. 병원에 확인해 보시길 바랍니다.' : '권장 주기 기준 예정일입니다.'}</div>
      <button class="btn btn-line btn-sm btn-block" style="margin-top:9px" data-act="vax-ics">캘린더에 추가</button>
      <button class="btn btn-line btn-sm btn-block" style="margin-top:7px" data-act="route" data-v="health">건강 기록 보기</button>
    </div></div>`;
}

function weightMini() {
  const ws = (S.weights || []).slice().sort((a, b) => dparse(b.date) - dparse(a.date));
  const cur = ws[0], prev = ws[1];
  const d = cur && prev ? +(cur.kg - prev.kg).toFixed(2) : 0;
  return `<div class="card">
    <div class="card-head"><h3>체중</h3><span class="side">${ws.length}회 측정</span></div>
    <div class="card-pad" style="padding:14px 16px">
      <div class="row" style="align-items:flex-end;gap:8px">
        <div class="num" style="font-size:30px;font-weight:600;line-height:1">${cur ? cur.kg : '—'}<small style="font-size:11px;color:var(--ink-3);font-weight:400">kg</small></div>
        <span class="tag ${d === 0 ? 'n' : d > 0 ? 'a' : 'g'}" style="margin-bottom:3px">${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}kg</span>
      </div>
      ${(() => { const i = neuterWeightInsight(); return i ? `<div class="tiny" style="color:var(--amber);margin-top:6px;line-height:1.5">${esc(i.title)}</div>` : ''; })()}
      <div class="tiny" style="color:var(--ink-3);margin-top:6px">목표 ${S.pet.targetWeight || '—'}kg · 최근 ${cur ? rel(dparse(cur.date).toISOString()) : '—'}</div>
      <button class="btn btn-line btn-sm btn-block" style="margin-top:9px" data-act="add-weight">체중 기록</button>
    </div></div>`;
}

async function pullSharedFlow() {
  if (!Auth.cloud) { toast('함께 쓰기는 계정을 연결한 뒤에 쓸 수 있습니다'); return false; }
  try {
    const os = await Auth.ownerState();
    let p = (os && os.payload) ? JSON.parse(JSON.stringify(os.payload)) : null;
    /* 백엔드 실제 pets 테이블 기준(고유값 pet_id) — 스냅샷 유무와 무관하게 반려동물 인식 */
    const realPets = ((os && os.pets) || []).map(x => ({ id: x.pet_id || x.id, name: x.name }));
    if (!p && !realPets.length) { toast('공유 기록을 불러오지 못했습니다. 잠시 후 함께 관리 화면에서 다시 해 주시길 바랍니다'); return false; }
    const pets = realPets.length ? realPets : ((p.pets && p.pets.length) ? p.pets : (p.pet ? [p.pet] : []));
    const hasPet = pets.some(x => x && String((x && x.name) || '').trim());
    if (!hasPet) { toast('연결은 됐지만 상대 계정에 아직 등록한 반려동물이 없습니다'); return false; }
    if (realPets.length && !(p && p.pet && String(p.pet.name || '').trim())) { p = p || {}; p.pets = realPets; p.pet = realPets[0]; }
    if (S.pet && String(S.pet.name || '').trim()) { toast('내 반려동물 기록이 있어서 상대 기록은 자동으로 합치지 않았습니다'); return false; }
    const next = mergeShared(S, p || {});
    next.accountId = S.accountId; next.user = S.user; next.invite = S.invite; next.members = S.members;
    next.onboarded = true; next.lastSavedAt = Date.now();
    S = next; ensureState(); save(); render();
    return true;
  } catch (err) { toast(humanError((err && err.message) || '공유 기록을 불러오지 못했습니다')); return false; }
}

function shareMini() {
  const m = S.members || [];
  return `<div class="card">
    <div class="card-head"><h3>함께 관리</h3><span class="side">${m.length + 1}명</span></div>
    <div class="card-pad" style="padding:14px 16px">
      <div class="row" style="gap:10px">
        <div class="avatar-stack"><span class="a">나</span>${m.map(x => `<span class="a b">${esc(x.avatar || x.name.slice(0, 1))}</span>`).join('')}</div>
        <div class="tiny" style="color:var(--ink-3);line-height:1.4">${m.length ? esc(m.map(x => x.name).join(', ')) + '님과 공유 중' : '아직 초대한 보호자가 없습니다'}</div>
      </div>
      <button class="btn btn-line btn-sm btn-block" style="margin-top:10px" data-act="route" data-v="share">${m.length ? '공유 관리' : '초대 코드 보기'}</button>
    </div></div>`;
}


/* =========================================================
   입력 모달 · 액션
   ========================================================= */
let vaxPhotoData = null;

function shrinkImage(file, cb) {
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 620, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      cb(c.toDataURL('image/jpeg', 0.72));
    };
    img.src = r.result;
  };
  r.readAsDataURL(file);
}

function parseVaxText(t) {
  const out = {};
  const dm = t.match(/(20\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/);
  if (dm) out.date = `${dm[1]}-${pad(+dm[2])}-${pad(+dm[3])}`;
  const alias = { '광견병': 'rabies', '종합': 'dhpp', 'DHP': 'dhpp', '켄넬': 'kennel', '기관지': 'kennel', '렙토': 'lepto', '코로나': 'corona', '인플루엔자': 'flu', '심장사상충': 'heartworm', 'FVRCP': 'fvrcp', '백혈병': 'felv', 'FeLV': 'felv' };
  for (const k in alias) { if (t.includes(k)) { out.key = alias[k]; break; } }
  const h = t.match(/([가-힣A-Za-z0-9()\s]{2,22}동물병원)/);
  if (h) out.hospital = h[1].trim();
  const d = t.match(/(\d)\s*차/);
  if (d) out.dose = +d[1];
  const v = t.match(/(김|박|이|최|정|한|윤|장|임|강)\s?수의/);
  if (v) out.vet = v[0];
  return out;
}

function vaxModal(preset) {
  const p = preset || {};
  const defs = VAX_DB[S.pet.species] || [];
  const key = p.key || (defs[0] ? defs[0].key : 'custom');
  const def = defs.find(d => d.key === key) || { key: 'custom', name: '', months: 12, note: '' };
  const date = p.date || dkey();
  const months = p.months || def.months || 12;
  const nextDue = p.nextDue || dkey(addMonths(dparse(date), months));
  vaxPhotoData = p.photo || null;
  vaxMT = false; vaxOld = !!(p.id || p.nextDue); setTimeout(() => vaxPrevPaint(true), 0);
  openModal(`
    <div class="m-head">
      <div><h3>접종 기록</h3><div class="s">사진을 붙이면 알아서 채워 줍니다 · 직접 입력도 됩니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button>
    </div>
    <div class="m-body">
      <div class="grid2">
        <div class="field"><label>백신</label>
          <select class="select" id="vaxKey">
            ${defs.map(d => `<option value="${d.key}" ${d.key === key ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
            <option value="custom" ${key === 'custom' ? 'selected' : ''}>직접 입력</option>
          </select>
        </div>
        <div class="field"><label>차수</label><input class="input" id="vaxDose" type="number" min="1" max="12" value="${p.dose || (def.series || 1)}" style="font-family:var(--mono)"></div>
      </div>
      <div class="field" id="vaxNameF" style="margin-top:10px"${key === 'custom' ? '' : ' hidden'}><label>백신 이름 (직접 입력)</label>
        <input class="input" id="vaxName" value="${esc(p.name || (key === 'custom' ? '' : def.name))}" placeholder="예: 광견병">
      </div>
      <div id="vaxPrev" class="vax-prev" hidden data-ds-new="2026-11-26"></div>

      <div class="grid2" style="margin-top:10px">
        <div class="field"><label>접종일</label><input class="input" type="date" id="vaxDate" value="${date}" style="font-family:var(--mono)"></div>
        <div class="field"><label>권장 주기</label>
          <select class="select" id="vaxMonths">
            ${[1, 3, 6, 12, 24, 36].map(m => `<option value="${m}" ${m === months ? 'selected' : ''}>${m === 1 ? '매월' : m + '개월'}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid2" style="margin-top:10px">
        <div class="field"><label>다음 접종 예정일</label><input class="input" type="date" id="vaxNext" value="${nextDue}" style="font-family:var(--mono)"></div>
        <div class="field"><label>병원</label><input class="input" id="vaxHosp" value="${esc(p.hospital || '')}" placeholder="예: ○○ 24시 동물병원"></div>
      </div>
      <div class="field" style="margin-top:10px"><label>메모</label><input class="input" id="vaxNote" value="${esc(p.note || '')}" placeholder="예: 연간 부스터, 이상 반응 없음"></div>

      <div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <span class="eyebrow">접종 증명서 사진 (선택 · 본인 보관용)</span>
          
        </div>
        <label class="photo-drop" for="vaxPhoto">
          ${vaxPhotoData ? `<img class="thumb" id="vaxThumb" src="${vaxPhotoData}" alt="접종 증명서">` : `<span class="ph" id="vaxThumb">＋</span>`}
          <div style="flex:1">
            <div style="font-size:12.5px;font-weight:600">사진 첨부 · 자동 인식</div>
            <div class="tiny" style="color:var(--ink-3)" id="vaxScanMsg">JPG/PNG · 촬영한 접종 기록을 첨부해 주시길 바랍니다</div>
          </div>
          <span class="btn btn-line btn-sm" style="pointer-events:none">파일 선택</span>
        </label>
        <input type="file" id="vaxPhoto" accept="image/*" style="display:none">
        <textarea class="textarea" id="vaxText" placeholder="접종 내역을 붙여넣어도 자동으로 채워 줍니다. 예) 2026.03.18 종합백신 6차 ○○24시동물병원" style="margin-top:8px;min-height:56px;font-size:12px"></textarea>
        <button class="linkbtn" style="margin-top:6px" data-act="vax-parse">텍스트에서 자동 입력</button>
      </div>
      ${window.PetChain ? PetChain.block('pet.vax') : ''}
    </div>
    <div class="m-foot">
      <button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="save-vax">기록 저장</button>
    </div>`);
}

function openVax(id) {
  const v = (S.vax || []).find(x => x.id === id);
  if (!v) return;
  const st = vaxStatus(v);
  openModal(`
    <div class="m-head"><div><h3>${esc(v.name)}</h3><div class="s">${fmtLong(v.date)} 접종 · ${esc(v.hospital || '병원 미입력')}</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="row" style="gap:8px;margin-bottom:12px">
        <span class="tag ${st.state === 'overdue' ? 'r' : st.state === 'soon' ? 'a' : 'g'}">${st.state === 'overdue' ? '지연 ' + (-st.days) + '일' : st.state === 'soon' ? 'D-' + st.days : '주기 안'}</span>
        <span class="tag line">${v.dose || 1}회차</span>
        <span class="tag line">주기 ${st.months}개월</span>
      </div>
      <div class="alert ${st.state === 'overdue' ? 'r' : 'g'}" style="margin-bottom:12px"><span class="ai">${st.state === 'overdue' ? '▲' : 'i'}</span><div>${vaxMsg(v)}</div></div>
      <div class="kv"><span class="k">다음 예정</span><span class="v">${fmtLong(st.next)}</span></div>
      <div class="kv"><span class="k">병원</span><span class="v">${esc(v.hospital || '—')}</span></div>
      <div class="kv"><span class="k">담당 수의사</span><span class="v">${esc(v.vet || '—')}</span></div>
      <div class="kv"><span class="k">기록자</span><span class="v">${esc(v.by || '나')}</span></div>
      ${v.note ? `<div class="kv"><span class="k">메모</span><span class="v" style="font-family:var(--sans);font-weight:400">${esc(v.note)}</span></div>` : ''}
      ${v.photo ? `<img src="${v.photo}" alt="접종 증명서" style="width:100%;border-radius:6px;border:1px solid var(--line);margin-top:12px">` : ''}
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="del-vax" data-id="${v.id}" style="color:var(--signal);border-color:#EFC9CD">삭제</button>
      <button class="btn btn-line" data-act="aftercare" data-id="${v.id}">접종 후 케어</button>
      <button class="btn btn-primary" style="flex:1" data-act="close-modal">확인</button></div>`);
}

/* BCS 자동 추정: 기준(적정) 체중 대비 ±10%마다 1점. 기준은 ① 프로필 목표 체중 ② 없으면 가장 최근 기록의 체중·BCS로 역산 */
function bcsRef() {
  const t = Number(S.pet && S.pet.targetWeight);
  if (t > 0) return t;
  const ws = (S.weights || []).filter(w => w && Number(w.kg) > 0 && Number(w.bcs) >= 1).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!ws.length) return 0;
  return Number(ws[0].kg) / (1 + 0.1 * (Number(ws[0].bcs) - 5));
}
function bcsFromKg(kg) {
  const ref = bcsRef(); if (!(kg > 0) || !(ref > 0)) return 0;
  return Math.max(1, Math.min(9, Math.round(5 + (kg / ref - 1) / 0.1)));
}
window.__bcsAuto = function () {
  const k = document.getElementById('wtKg'), sel = document.getElementById('wtBcs'), h = document.getElementById('wtBcsHint');
  if (!k || !sel || sel.dataset.manual === '1') return;
  const b = bcsFromKg(Number(k.value)); if (!b) return;
  sel.value = String(b);
  if (h) h.textContent = '체중에 맞춰 체형 점수 ' + b + '/9로 자동 입력했습니다(추정). 직접 바꿀 수도 있습니다.';
};

function weightModal() {
  openModal(`
    <div class="m-head"><div><h3>체중 기록</h3><div class="s">변화를 함께 보면 건강 신호가 보입니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="grid2">
        <div class="field"><label>날짜</label><input class="input" type="date" id="wtDate" value="${dkey()}" style="font-family:var(--mono)"></div>
        <div class="field"><label>체중 (kg)</label><input class="input" type="number" step="0.05" id="wtKg" value="${(S.weights && S.weights[0]) ? S.weights[0].kg : ''}" oninput="window.__bcsAuto()" style="font-family:var(--mono)"></div>
      </div>
      <div class="field" style="margin-top:10px"><label>BCS (체형 점수)</label>
        <select class="select" id="wtBcs" onchange="this.dataset.manual='1'">${[1,2,3,4,5,6,7,8,9].map(n => `<option value="${n}" ${n === 5 ? 'selected' : ''}>${n}/9 · ${n <= 3 ? '마름' : n <= 5 ? '적정' : '과체중'}</option>`).join('')}</select>
      </div>
      <div class="tiny" id="wtBcsHint" style="color:var(--ink-3);margin-top:4px">${bcsRef() ? '체중을 입력하면 체형 점수를 자동으로 맞춰요(추정). 직접 바꿀 수도 있습니다.' : '프로필에 목표 체중을 넣거나 BCS를 한 번 기록해 두면, 다음부터 체중만 입력해도 자동으로 맞춥니다.'}</div>
      <div class="field" style="margin-top:10px"><label>메모</label><input class="input" id="wtMemo" placeholder="예: 목욕 후 측정"></div>
      <div class="alert g" style="margin-top:12px"><span class="ai">i</span><div>같은 시간(아침 공복)에 재면 변화를 더 정확히 볼 수 있습니다.</div></div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="save-weight">저장</button></div>`);
  window.__bcsAuto();
}

function walkModal() {
  openModal(`
    <div class="m-head"><div><h3>산책 기록</h3><div class="s">타이머 없이 직접 남길 수 있습니다</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="grid2">
        <div class="field"><label>날짜</label><input class="input" type="date" id="wkDate" value="${dkey()}" style="font-family:var(--mono)"></div>
        <div class="field"><label>시작 시간</label><input class="input" type="time" id="wkTime" value="${hhmm()}" style="font-family:var(--mono)"></div>
      </div>
      <div class="grid2" style="margin-top:10px">
        <div class="field"><label>시간 (분)</label><input class="input" type="number" id="wkMin" value="30" oninput="window.__walkEstSync('wkMin','wkKm','wkHint')" style="font-family:var(--mono)"></div>
        <div class="field"><label>거리 (km)</label><input class="input" type="number" step="0.1" id="wkKm" value="${walkEstKm(30).toFixed(1)}" oninput="window.__walkKmEdit('wkKm','wkHint')" style="font-family:var(--mono)"></div>
      </div>
      <div class="tiny muted" id="wkHint" data-mi="wkMin" style="margin-top:6px">${walkHintHtml(true, 'wkMin', 'wkKm', 'wkHint')}</div>
      <div class="field" style="margin-top:10px"><label>몸무게 (kg) — 선택</label>
        <input class="input" type="number" step="0.05" id="wkWeight" value="${(S.weights || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0] ? (S.weights || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0].kg : ''}" style="font-family:var(--mono)">
        <div class="tiny muted" style="margin-top:6px">직접 쟀다면 고쳐 주시길 바랍니다. 재지 않았다면 보이는 값(이전 측정값)이 “재사용”으로 기록됩니다. 비우면 몸무게 없이 저장됩니다.</div>
      </div>
      <div class="field" style="margin-top:10px"><label>장소</label>
        <input class="input" id="wkPlace" list="walkPlaces" placeholder="예: 근린공원, 애견카페">
        <datalist id="walkPlaces">
          <option value="근린공원"><option value="천변 산책로"><option value="애견카페"><option value="애견놀이터">
          <option value="병원"><option value="미용실"><option value="아파트 단지"><option value="산책로">
        </datalist>
      </div>
      <div class="field" style="margin-top:10px"><label>누구를 만났습니까 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 선택</span></label>
        <input class="input" id="wkMet" placeholder="예: 단골 골든이, 카페 사장님">
      </div>
      ${window.WalkMulti ? window.WalkMulti.petsHtml() : ''}
      ${window.WalkMulti ? window.WalkMulti.photoHtml('walk') : ''}
      <div id="wpShare"></div>
      <div class="field" style="margin-top:10px"><label>메모</label>
        <textarea class="input" id="wkNote" rows="3" style="height:auto;font-family:inherit;line-height:1.5;padding:10px" placeholder="예: 애견카페 갔다가 소형견 3마리와 인사. 배변 1회, 물 잘 마심."></textarea>
      </div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button>
      <button class="btn btn-primary" style="flex:1" data-act="save-walk">저장</button></div>`);
  if (window.WalkMulti) window.WalkMulti.reset('walk');
  if (window.WalkParty) window.WalkParty.mountShare();
}

function walkNoteModal(id) {
  const w = (S.walks || []).find(x => x.id === id);
  if (!w) { toast('산책 기록을 찾을 수 없습니다'); return; }
  const d = new Date(w.start);
  openModal(`
    <div class="m-head"><div><h3>산책 기록 수정</h3><div class="s">${fmtDate(d)} ${DOW[d.getDay()]} ${hhmm(d)} · ${esc(w.place || '산책')}</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="grid2">
        <div class="field"><label>날짜</label><input class="input" type="date" id="wnDate" value="${dkey(d)}" style="font-family:var(--mono)"></div>
        <div class="field"><label>시작 시간</label><input class="input" type="time" id="wnTime" value="${hhmm(d)}" style="font-family:var(--mono)"></div>
      </div>
      <div class="grid2" style="margin-top:10px">
        <div class="field"><label>시간 (분)</label><input class="input" type="number" id="wnMin" value="${w.durationMin || 0}" oninput="window.__walkEstSync('wnMin','wnKm','wnHint')" style="font-family:var(--mono)"></div>
        <div class="field"><label>거리 (km)</label><input class="input" type="number" step="0.1" id="wnKm" value="${w.distanceKm || 0}" ${w.distSrc === 'est' ? '' : 'data-t="1"'} oninput="window.__walkKmEdit('wnKm','wnHint')" style="font-family:var(--mono)"></div>
      </div>
      <div class="tiny muted" id="wnHint" data-mi="wnMin" style="margin-top:6px">${walkHintHtml(w.distSrc === 'est', 'wnMin', 'wnKm', 'wnHint')}</div>
      <div class="field" style="margin-top:10px"><label>장소</label><input class="input" id="wnPlace" value="${esc(w.place || '')}" placeholder="예: 근린공원, 애견카페"></div>
      <div class="field" style="margin-top:10px"><label>누구를 만났습니까</label>
        <input class="input" id="wnMet" value="${esc(w.met || '')}" placeholder="예: 단골 골든이, 카페 사장님">
        <div class="chip-wrap" style="margin-top:8px">
          ${['혼자 산책', '단골 친구', '애견카페', '놀이터 친구', '처음 만난 아이'].map(t => `<button class="chip" data-act="wn-quick" data-v="${t}">${t}</button>`).join('')}
        </div>
      </div>
      <div class="field" style="margin-top:12px"><label>몸무게 (kg) — 선택 · 이 산책 기록의 몸무게</label>
        <input class="input" type="number" step="0.05" id="wnKg" value="${w.weightKg || ''}" style="font-family:var(--mono)" placeholder="${(S.weights || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0] ? (S.weights || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0].kg : ''}">
        <div class="tiny muted" style="margin-top:6px">${w.weightKg ? (w.weightSrc === 'carried' ? '지금 “이전 측정값 재사용”으로 기록돼 있습니다.' : '지금 “직접 측정”으로 기록돼 있습니다.') : '비워 두면 몸무게 없는 산책 기록으로 남습니다.'} 직접 잰 새 값은 체중 기록에도 자동으로 추가됩니다.</div>
      </div>
      ${window.WalkGps && window.WalkGps.courseHtml ? window.WalkGps.courseHtml(w.id) : ''}
      ${window.DS_PET_HEALTH && window.DS_PET_HEALTH.walkLogHtml ? window.DS_PET_HEALTH.walkLogHtml(w.id) : ''}
      ${window.WalkMulti ? window.WalkMulti.photoHtml('wn') : ''}
      <div class="field" style="margin-top:12px"><label>메모</label>
        <textarea class="input" id="wnNote" rows="4" style="height:auto;font-family:inherit;line-height:1.55;padding:10px" placeholder="산책 메모 입력">${esc(w.note || '')}</textarea>
      </div>
      <div class="tiny muted" style="margin-top:8px">${w.grp ? '수정한 내용은 이 아이의 기록에만 저장됩니다 (함께한 다른 아이 기록은 그대로입니다). 파티에 올린 글을 파티에서 고치면 모든 아이의 기록에 반영됩니다.' : '수정한 내용은 이 산책 기록에 저장됩니다.'}</div>
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="walk-del" data-v="${w.id}">기록 삭제</button>
      <button class="btn btn-primary" style="flex:1" data-act="save-walk-note" data-v="${w.id}">저장</button></div>`, true);
  if (window.WalkMulti) window.WalkMulti.set('wn', w.photos || []);
}

function actModal(id, after) {
  const a = id ? (S.acts || []).find(x => x.id === id) : null, ty = a ? a.type : ACT_TYPES[0];
  openModal(`
    <div class="m-head"><div><h3>${a ? (after ? '다녀온 곳 남기기' : '외부 활동 수정') : '지난 외부 활동 기록'}</h3><div class="s">${after ? esc(a.type) + ' ' + (a.durationMin || 0) + '분을 기록했습니다. 장소 · 메모는 남기지 않아도 됩니다' : '병원·미용·놀이터처럼 집 밖 일정을 남깁니다'}</div></div>
      <button class="icon-btn x" data-act="close-modal">✕</button></div>
    <div class="m-body">
      <div class="field"><label>종류</label>
        <div class="chip-wrap" id="acTypeWrap">
          ${ACT_TYPES.map(t => `<button class="chip sm ${t === ty ? 'on' : ''}" data-act="pick-act-type" data-v="${t}">${t}</button>`).join('')}
        </div>
      </div>
      <div class="field" style="margin-top:12px"><label>제목</label><input class="input" id="acTitle" placeholder="예: 목욕 + 발바닥 미용" value="${a && a.title !== a.type ? esc(a.title) : ''}"></div>
      <div class="grid2" style="margin-top:10px">
        <div class="field"><label>장소</label><input class="input" id="acPlace" placeholder="예: ○○살롱" value="${a ? esc(a.place || '') : ''}"></div>
        <div class="field"><label>날짜</label><input class="input" type="date" id="acDate" value="${a ? dkey(new Date(a.ts)) : dkey()}" style="font-family:var(--mono)"></div>
      </div>
      <div class="grid2" style="margin-top:10px">
        <div class="field"><label>소요 시간 (분)</label><input class="input" type="number" id="acMin" value="${a ? (a.durationMin || 0) : 60}" style="font-family:var(--mono)"></div>
        <div class="field"><label>메모</label><input class="input" id="acNote" value="${a ? esc(a.note || '') : ''}"></div>
      </div>
      ${a && window.WalkGps && window.WalkGps.hasRoute(a.id) ? window.WalkGps.courseHtml(a.id).replace(/산책 코스/g, '다녀온 코스') : ''}
      ${a && !after ? `<button class="btn btn-line" style="width:100%;margin-top:14px;color:var(--danger,#B3261E)" data-act="act-del" data-v="${esc(a.id)}">이 외부 활동 삭제</button>` : ''}
    </div>
    <div class="m-foot"><button class="btn btn-line" data-act="close-modal">${after ? '이대로 두기' : '취소'}</button>
      <button class="btn btn-primary" style="flex:1" data-act="save-act" data-v="${a ? esc(a.id) : ''}">저장</button></div>`);
}

/* 기록 유형 선택(2026-11-27 대표 「더 이쁘게 · 기록 탭(2번)처럼」): 기록 탭과 같은 묶음 · 색 동그라미 아이콘 알약(datasmith-fit.css .ds-ip*) */
const QM = [
  ['몸 · 건강', [
    ['data-act="h-poop-add"', '대변', '#8A5A3C', 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7'],
    ['data-act="h-pee-add"', '소변', '#2F6F8F', 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z'],
    ['data-act="add-weight"', '체중', '#4F7A6A', 'M4 6h16v14H4zM8.5 11a3.5 3.5 0 0 1 7 0M12 11l1.5-2'],
    ['data-act="route" data-v="meds"', '투약', '#8C4A5E', 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7'],
    ['data-act="add-vax"', '접종', '#A8432F', 'M18 3l3 3M16 5l3 3M14.5 6.5l3 3-9 9H5.5v-3zM9 12l3 3']]],
  ['먹고 마시기', [
    ['data-act="quick-add"', '급여', '#B7862C', 'M4 11h16a8 8 0 0 1-16 0zM9 7c0-1 1-2 2-2M13 7c0-1 1-2 2-2'],
    ['data-act="route" data-v="scan"', '성분 분석', '#7A5BA8', 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z']]],
  ['생활', [
    ['data-act="walk-start"', '산책 시작', '#5F6E1E', 'M13 3.5a1.6 1.6 0 1 0 0 .01M10 21l2-6 3 3v3M8 11l4-3 3 3 3 1M12 8l-1 5'],
    ['data-act="add-act"', '외부 활동', '#3C5A73', 'M12 21s-7-6.5-7-11a7 7 0 0 1 14 0c0 4.5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5'],
    ['data-bh="open"', '행동', '#7A5BA8', 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6'],
    ['data-act="route" data-v="groom"', '그루밍', '#4F7A6A', 'M6 7a2.5 2.5 0 1 0 0 .01M6 17a2.5 2.5 0 1 0 0 .01M8 8l12 9M8 16l12-9'],
    ['data-tr="add"', '훈련', '#B7862C', 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z']]]
];
function quickMenu() {
  const pill = (x) => '<button type="button" class="ds-ip qm-b" ' + x[0] + '><span class="ds-ipi" style="background:' + x[2] + '"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + x[3] + '"/></svg></span>' + x[1] + '</button>';
  openSheet(`
    <div class="sheet-grab"></div>
    <div class="sheet-head"><div class="t">무엇을 기록할까요</div><button class="icon-btn" style="margin-left:auto" data-act="close-sheet" aria-label="닫기">✕</button></div>
    <div class="sheet-body" style="padding-bottom:20px">
      <div class="ds-ipm qm-grid" style="margin-top:2px">${QM.map(g => '<div class="ds-ipg"><div class="ds-ipg-h"><span>' + g[0] + '</span></div><div class="ds-ipr">' + g[1].map(pill).join('') + '</div></div>').join('')}</div>
    </div>`);
}
/* 이 창의 단추가 다른 창을 열지 않고 화면만 옮기면 창을 닫음 */
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#sheet .qm-b'); if (!b) return; setTimeout(() => { const g = document.querySelector('#sheetIn .qm-grid'); if (g && $('#sheet').classList.contains('on')) closeSheet(); }, 0); });

/* ---------- 이벤트 ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, v = el.dataset.v, id = el.dataset.id;
  switch (act) {
    case 'quick-menu': quickMenu(); break;
    case 'health-tab': healthTab = v; render(); break;
    case 'act-tab': actTab = v; render(); break;
    case 'weight-range': weightRange = Number(v); render(); break;
    case 'bulk-vax': bulkVaxModal(); break;
    case 'bulk-vax-save': {
      const parsed = parseVaxLines($('#bulkText').value);
      if (!parsed.items.length) { toast('입력 형식을 확인해 주시길 바랍니다'); break; }
      const defs = VAX_DB[S.pet.species] || [];
      S.vax = S.vax || [];
      const ok = [], fail = [];
      parsed.items.forEach(function (it) {
        const d = defs.find(function (x) { return x.name === it.name; }) ||
                  defs.find(function (x) { return it.name.indexOf(x.name) >= 0 || x.name.indexOf(it.name) >= 0; });
        const months = d ? d.months : 12;
        const key = d ? d.key : 'custom-' + it.name;
        const dup = S.vax.some(function (v) {
          return v.date === it.date && (v.dose || 1) === it.dose &&
                 (v.key === key || (v.name || '').indexOf(it.name) >= 0 || it.name.indexOf(v.name || '@@') >= 0);
        });
        if (dup) { fail.push({ it: it, why: '이미 등록한 접종' }); return; }
        S.vax.push({
          id: uid(), key: key, name: it.name, date: it.date, months: months,
          nextDue: dkey(addMonths(dparse(it.date), months)),
          hospital: it.hospital || '', vet: '', dose: it.dose, note: '', by: '나', photo: ''
        });
        ok.push(it);
      });
      parsed.bad.forEach(function (b) { fail.push({ it: { name: b, date: '', dose: '' }, why: '형식을 읽지 못함' }); });
      render();
      bulkResultSheet(ok, fail);
      break;
    }
    case 'bulk-close': closeSheet(); closeModal(); render(); break;
    case 'add-vax': vaxModal({ key: v }); break;
    case 'vax-detail': vaxDetail(v); break;
    case 'vax-show': {   /* 접종 기록 보여 주기(2026-11-25 대표) — 보호자가 직접 입력한 기록임을 늘 위에 표시 */
      if (!window.DS_PROOF) break;
      const sp0 = (typeof sp === 'function' ? sp() : {}) || {};
      DS_PROOF.open({ who: S.pet.name, sub: [sp0.label, S.pet.breed].filter(Boolean).join(' · '), photo: S.pet.photo || '',
        rows: (S.vax || []).map(x => ({ name: x.name, dose: x.dose, date: x.date, place: x.hospital, photo: x.photo, recAt: x.at || null, edits: x.ec || 0, note: x.note })),
        foot: '증명이 필요하면 접종한 동물병원에서 증명서를 받으시길 바랍니다.' });
      break;
    }
    case 'vax-ics': vaxToCalendar(); break;
    case 'open-vax': openVax(id); break;
    case 'aftercare': aftercareModal(id); break;
    case 'add-weight': weightModal(); break;
    case 'add-walk': walkModal(); break;
    case 'add-visit': visitModal(); break;
    case 'visit-check': {
      if (VISIT_SEL.has(v)) VISIT_SEL.delete(v); else VISIT_SEL.add(v);
      render(); break;
    }
    case 'visits-select-all': {
      const ids = visitsSorted().map(x => x.id);
      if (VISIT_SEL.size >= ids.length) VISIT_SEL.clear();
      else ids.forEach(id => VISIT_SEL.add(id));
      render(); break;
    }
    case 'visits-del-selected': {
      if (!VISIT_SEL.size) { toast('삭제할 항목을 선택해 주시길 바랍니다'); break; }
      if (!window.confirm(VISIT_SEL.size + '건의 내원 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) break;
      const set = new Set(VISIT_SEL);
      addVisitTombstones((S.visits || []).filter(x => set.has(x.id)));
      S.visits = (S.visits || []).filter(x => !set.has(x.id));
      VISIT_SEL.clear(); save(); render(); toast(set.size + '건을 삭제했습니다'); break;
    }
    case 'visits-del-all': {
      const n = (S.visits || []).length;
      if (!n) break;
      if (!window.confirm('내원 기록 ' + n + '건을 모두 삭제하시겠습니까?\n되돌릴 수 없습니다.')) break;
      addVisitTombstones(S.visits);
      S.visits = []; VISIT_SEL.clear(); save(); render(); toast(n + '건을 모두 삭제했습니다'); break;
    }
    case 'edit-visit': visitModal(v); break;
    case 'save-visit': {
      const id = el.dataset.v || '';
      const rec = {
        id: id || uid(),
        date: ($('#viDate') ? $('#viDate').value : '') || dkey(),
        hospital: ($('#viHospital') ? $('#viHospital').value.trim() : ''),
        reason: ($('#viReason') ? $('#viReason').value.trim() : ''),
        diagnosis: ($('#viDiag') ? $('#viDiag').value.trim() : ''),
        cost: Number(String($('#viCost') ? $('#viCost').value : '').replace(/[^0-9]/g, '') || 0),
        note: ($('#viNote') ? $('#viNote').value.trim() : '')
      };
      if (!rec.reason) { toast('진료 이유를 입력해 주시길 바랍니다'); const rf = $('#viReason'); if (rf) rf.focus(); break; }
      const chV = !id && window.PetChain ? PetChain.check('pet.visit') : null;   /* 2026-11-26 한 번에 등록: 고른 곳의 빈칸 확인 */
      if (chV && chV.err) { toast(chV.err); break; }
      S.visits = S.visits || [];
      if (id) { const i = S.visits.findIndex(x => x.id === id); if (i >= 0) S.visits[i] = rec; }
      else {
        const key = visitKey(rec);
        const same = S.visits.find(x => visitKey(x) === key);
        if (same) {
          if (!window.confirm('같은 날짜·병원·이유의 기록이 이미 있습니다.\n새 내용으로 덮어쓰시겠습니까?')) { closeModal(); break; }
          S.visits = S.visits.filter(x => x.id !== same.id);
          if (chV) { chV.over = true; }   /* 덮어쓰기면 가계부 · 캘린더에 두 번 남지 않게 함께 처리하기를 건너뜀(2026-11-26 검토) */
        }
        S.visits.push(rec);
      }
      closeModal(); save(); render(); toast('내원 기록을 저장했습니다');
      if (chV && chV.over) toast('같은 기록을 고쳐 쓴 것이라 가계부 · 캘린더에는 다시 남기지 않았습니다');
      else if (chV) { try { PetChain.go('pet.visit', chV.picks, { date: rec.date, amount: rec.cost, memo: ((rec.hospital || '동물병원') + ' 진료비 · ' + ((S.pet && S.pet.name) || '')).slice(0, 60), src: '내원 기록', kgMemo: '진료 때 잰 몸무게' }); } catch (e) {} }
      else { try { if (!id && window.PetCross) window.PetCross.offerVet(rec); } catch (e) {} }   /* 함께 처리하기가 없을 때만 예전처럼 가계부에 남길지 묻기 */
      break;
    }
    case 'visit-del': {
      const vv = (S.visits || []).find(x => x.id === v);
      if (!vv) break;
      if (!window.confirm((vv.date || '') + ' ' + (vv.hospital || '') + ' 내원 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) break;
      addVisitTombstones([vv]);
      S.visits = (S.visits || []).filter(x => x.id !== v);
      save(); render(); toast('삭제했습니다'); break;
    }
    case 'visits-bulk': visitsBulkModal(); break;
    case 'copy-visit-prompt': {
      const t = $('#visitPrompt');
      if (t && navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => toast('요청 문구를 복사했습니다'), () => toast('복사하지 못했습니다'));
      break;
    }
    case 'visits-bulk-apply': {
      const res = parseVisitText($('#visitBulk') ? $('#visitBulk').value : '');
      if (!res.ok.length && !res.dup.length && !res.fail.length) { toast('읽은 내용이 없습니다'); break; }
      S.visits = S.visits || [];
      LAST_VISIT_BATCH = res.ok.map(r => r.id);
      res.ok.forEach(r => S.visits.push(r));
      window.__lastVisitDup = res.dup || [];
      closeModal(); save(); render();
      visitBulkResult(res);
      if (res.dup.length) toast('중복 ' + res.dup.length + '건은 등록하지 않았습니다');
      else if (res.ok.length) toast(res.ok.length + '건을 등록했습니다');
      break;
    }
    case 'visits-bulk-undo': {
      if (!LAST_VISIT_BATCH.length) { toast('되돌릴 기록이 없습니다'); break; }
      const set = new Set(LAST_VISIT_BATCH);
      S.visits = (S.visits || []).filter(v => !set.has(v.id));
      const n = LAST_VISIT_BATCH.length;
      LAST_VISIT_BATCH = [];
      closeModal(); save(); render(); toast(n + '건을 철회했습니다');
      break;
    }
    case 'visits-dup-approve': {
      const raw = (window.__lastVisitDup || []);
      if (!raw.length) { toast('덮어쓸 중복 항목이 없습니다'); break; }
      S.visits = S.visits || [];
      let n = 0;
      raw.forEach(d => {
        const idx = S.visits.findIndex(v => v.id === (d.existing && d.existing.id));
        if (idx >= 0) { S.visits[idx] = Object.assign({}, d.rec, { id: S.visits[idx].id }); n++; }
        else { S.visits.push(d.rec); n++; }
      });
      window.__lastVisitDup = [];
      closeModal(); save(); render(); toast('중복 ' + n + '건을 새 값으로 덮어썼습니다');
      break;
    }
    case 'walk-note': walkNoteModal(v); break;
    case 'wn-quick': {
      const f = $('#wnMet'); if (f) { f.value = v; f.focus(); }
      break;
    }
    case 'save-walk-note': {
      const w = (S.walks || []).find(x => x.id === v);
      if (!w) { toast('산책 기록을 찾을 수 없습니다'); break; }
      let oldStartWn = w.start;
      if ($('#wnDate')) {
        const dd = $('#wnDate').value || dkey(new Date(w.start));
        const tm = ($('#wnTime').value || hhmm(new Date(w.start))).split(':').map(Number);
        const st2 = new Date(dparse(dd)); st2.setHours(tm[0] || 0, tm[1] || 0, 0, 0);
        const mn = Math.max(0, Math.min(1440, Number($('#wnMin').value) || 0));
        const kEl = $('#wnKm'), autoKm = !!kEl && !kEl.dataset.t, prevKm = Number(w.distanceKm) || 0;
        const kmv = autoKm ? walkEstKm(mn) : Math.max(0, Math.min(500, Number(kEl ? kEl.value : 0) || 0));
        if (autoKm) w.distSrc = 'est'; else if (Math.abs(kmv - prevKm) > 0.001) w.distSrc = 'manual';
        oldStartWn = w.start;
        w.start = st2.toISOString(); w.durationMin = mn; w.end = new Date(st2.getTime() + mn * 60000).toISOString();
        w.distanceKm = +kmv.toFixed(2); w.place = $('#wnPlace').value.trim();
      }
      w.met = ($('#wnMet') ? $('#wnMet').value.trim() : '');
      w.note = ($('#wnNote') ? $('#wnNote').value.trim() : '');
      if (window.WalkMulti) { const ph = window.WalkMulti.photos('wn'); if (ph.length) w.photos = ph; else delete w.photos; }
      /* 한 아이의 기록을 고치거나 지워도 다른 아이(프로필)의 기록에는 반영하지 않습니다. 단, 산책 파티 글을 수정하면 연결된 모든 아이의 기록에 반영됩니다. */
      if (window.DS_PET_HEALTH) { const src = window.DS_PET_HEALTH.applyWalkWeight(w, ($('#wnKg') ? $('#wnKg').value : '').trim()); if (w.weightKg) toast('몸무게 ' + w.weightKg + 'kg' + (src === 'carried' ? ' (이전 값 재사용)' : ' (직접 측정)') + ' 반영'); }
      if (window.WalkParty && window.WalkParty.syncWalk) { if (typeof save === 'function') save(); window.WalkParty.syncWalk(w, oldStartWn); }
      closeModal(); render(); toast('산책 기록을 저장했습니다'); break;
    }
    case 'walk-del': {
      const w = (S.walks || []).find(x => x.id === v);
      if (!w) break;
      const d = new Date(w.start);
      if (!window.confirm('' + fmtDate(d) + ' ' + hhmm(d) + ' 산책 기록을 삭제하시겠습니까?\n메모와 저장한 경로도 함께 지워지고 되돌릴 수 없습니다.')) break;
      if (!window.confirm('정말 삭제하시겠습니까?\n이 산책 기록이 지워집니다. 되돌릴 수 없습니다.')) break;
      if (window.WalkGps) window.WalkGps.dropRoute(v);
      S.walks = (S.walks || []).filter(x => x.id !== v);
      closeModal(); render(); toast('산책 기록을 삭제했습니다'); break;
    }
    case 'add-act': actModal(); break;
    case 'edit-act': actModal(el.dataset.v); break;
    /* 외부 활동 시작 · 끝내기(2026-11-22 대표 지시 「산책 시작처럼 쉬웠으면」): 종류 한 번 누르면 시간을 재고, 끝내기를 누르면 그 시간으로 기록 → 장소 · 메모는 원할 때만 */
    case 'act-pick': openSheet(`<div class="sheet-grab"></div><div class="sheet-head"><div class="t">어디에 다녀오시나요?</div><button class="icon-btn" style="margin-left:auto" data-act="close-sheet">✕</button></div>
      <div class="sheet-body" style="padding-bottom:18px"><p class="tiny muted" style="margin:0 0 10px">누르면 바로 시간을 잽니다. 돌아와서 「끝내기」를 누르면 기록됩니다.</p><div class="quick-grid">${ACT_TYPES.map(t => `<button class="qbtn" data-act="act-start" data-v="${t}"><div class="t">${t}</div><div class="d">시작</div></button>`).join('')}</div>
      <button class="btn btn-line" style="width:100%;margin-top:12px" data-act="add-act">지난 외부 활동 직접 입력</button></div>`); break;
    case 'walk-open': { /* 대시보드의 오늘 산책 줄을 누르면 산책 기록 목록의 그 줄로(2026-11-22 대표 「클릭하면 상세」) */
      const wid = el.dataset.v; actTab = 'walk'; S.route = 'activity'; render();
      setTimeout(() => { const r = document.querySelector('.act-row[data-wrow="' + wid + '"]'); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('ds-saved'); } }, 60); break; }
    case 'act-open': actTab = 'out'; S.route = 'activity'; render(); try { window.scrollTo(0, 0); } catch (e) {} break;
    case 'act-start': {
      if (S.actActive) { toast('이미 ' + S.actActive.type + ' 시간을 재고 있습니다'); break; }
      /* 외부 활동도 산책처럼 다녀온 코스 그림(2026-11-23 대표 지시): 위치를 허용하면 이동선을 남김 — 경로 · 그림은 이 기기에만(지도 조각 · 계정 저장 없음) */
      const aty = el.dataset.v || '기타';
      const goA = (useGps) => {
        S.actActive = { id: uid(), type: aty, start: new Date().toISOString(), gps: !!(useGps && window.WalkGps) };
        if (S.actActive.gps) { try { window.WalkGps.start(); } catch (e) {} try { if (window.DS_WAKE) DS_WAKE.keep(function () { return !!(S.actActive && S.actActive.gps); }); } catch (e) {} }
        try { closeSheet(); closeModal(); } catch (e) {} save(); actTab = 'out'; S.route = 'activity'; render(); toast(aty + ' 시작' + (S.actActive.gps ? ' · 위치 기록 중' : '') + ' — 돌아오면 「끝내기」를 누르시길 바랍니다');
      };
      if (window.WalkGps && !(S.walkActive && S.walkActive.gps)) window.WalkGps.ask(goA, '외부 활동'); else goA(false);
      break;
    }
    case 'act-cancel': {
      if (!S.actActive) break;
      if (el.dataset.ok !== '1') { el.dataset.ok = '1'; el.textContent = '한 번 더 누르면 기록하지 않고 멈춥니다'; break; }
      if (S.actActive.gps && window.WalkGps) window.WalkGps.finish();
      S.actActive = null; save(); render(); toast('외부 활동을 멈췄습니다. 기록은 저장되지 않았습니다'); break;
    }
    case 'act-stop': {
      const aa = S.actActive; if (!aa) break;
      const ga = aa.gps && window.WalkGps ? window.WalkGps.finish(true) : null;
      const rec = { id: aa.id || uid(), ts: aa.start, type: aa.type, title: aa.type, place: '', durationMin: Math.max(1, Math.round((Date.now() - new Date(aa.start).getTime()) / 60000)), note: '', by: (S.user && S.user.name) || '나' };
      if (ga) { rec.distanceKm = ga.km; if (ga.pts && ga.pts.length >= 2) { window.WalkGps.saveRoute(rec.id, ga.pts); window.WalkGps.makeImage(rec.id, ga.pts, ok => { if (ok && S.route === 'activity') render(); }, { local: true }); } }
      S.acts = S.acts || []; S.acts.push(rec); S.actActive = null; save(); actTab = 'out'; S.route = 'activity'; render(); try { const rw = document.querySelector('.act-row[data-v="' + rec.id + '"]'); if (rw) { rw.scrollIntoView({ block: 'center' }); rw.classList.add('ds-saved'); } } catch (e) {}   /* 끝내면 외부 활동 기록 목록의 그 줄로(2026-11-22 대표 지시) */
      toast(rec.type + ' ' + rec.durationMin + '분을 기록했습니다');
      setTimeout(() => actModal(rec.id, true), 260); break;
    }
    case 'act-del': {   /* 외부 활동 삭제(2026-11-23 대표 「삭제가 없네?」) — 두 번 눌러야 */
      const ad = (S.acts || []).find(x => x.id === v); if (!ad) break;
      if (el.dataset.ok !== '1') { el.dataset.ok = '1'; el.textContent = '한 번 더 누르면 삭제합니다(되돌릴 수 없습니다)'; break; }
      if (window.WalkGps) window.WalkGps.dropRoute(v);
      S.acts = (S.acts || []).filter(x => x.id !== v);
      save(); closeModal(); render(); toast('외부 활동을 삭제했습니다'); break;
    }
    case 'pick-act-type': $$('#acTypeWrap .chip').forEach(b => b.classList.toggle('on', b === el)); break;

    case 'save-vax': {
      const key = $('#vaxKey').value;
      const defs = VAX_DB[S.pet.species] || [];
      const def = defs.find(d => d.key === key);
      const name = ($('#vaxName').value || '').trim() || (def ? def.name : '');
      if (!name) { toast('백신 이름을 입력해 주시길 바랍니다'); break; }
      const chX = window.PetChain ? PetChain.check('pet.vax') : null;
      if (chX && chX.err) { toast(chX.err); break; }
      const date = $('#vaxDate').value || dkey();
      const months = Number($('#vaxMonths').value) || 12;
      const rec = {
        id: uid(), key, name, date, months,
        nextDue: $('#vaxNext').value || dkey(addMonths(dparse(date), months)),
        hospital: $('#vaxHosp').value.trim(), vet: '', dose: Number($('#vaxDose').value) || 1,
        note: $('#vaxNote').value.trim(), by: '나', photo: vaxPhotoData, at: Date.now()
      };
      S.vax = S.vax || []; S.vax.push(rec);
      closeModal(); render(); toast(`${name} 접종을 기록했습니다`);
      if (chX) { try { PetChain.go('pet.vax', chX.picks, { date: rec.date, calDay: rec.nextDue, calTitle: '예방접종', memo: ((rec.hospital || '동물병원') + ' 예방접종 · ' + ((S.pet && S.pet.name) || '')).slice(0, 60), src: '접종 기록', kgMemo: '접종 때 잰 몸무게' }); } catch (e) {} }
      if (Math.abs(Date.now() - dparse(rec.date).getTime()) < 72 * 36e5) setTimeout(() => aftercareModal(rec.id), 320);
      break;
    }
    case 'del-vax': {
      if (confirm('이 접종 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) { S.vax = S.vax.filter(x => x.id !== id); closeModal(); render(); toast('삭제했습니다'); }
      break;
    }
    case 'vax-parse': {
      const t = $('#vaxText').value;
      const r = parseVaxText(t);
      if (!Object.keys(r).length) { toast('날짜나 백신 이름을 찾지 못했습니다'); break; }
      if (r.key) { $('#vaxKey').value = r.key; const d = (VAX_DB[S.pet.species] || []).find(x => x.key === r.key); if (d) { $('#vaxName').value = d.name; $('#vaxMonths').value = d.months; } }
      if (r.date) { $('#vaxDate').value = r.date; }
      if (r.hospital) $('#vaxHosp').value = r.hospital;
      if (r.dose) $('#vaxDose').value = r.dose;
      syncVaxNext();
      toast('입력란을 채웠습니다');
      break;
    }

    case 'save-weight': {
      const kg = Number($('#wtKg').value);
      if (!kg) { toast('체중을 입력해 주시길 바랍니다'); break; }
      S.weights = S.weights || [];
      S.weights.push({ id: uid(), date: $('#wtDate').value || dkey(), kg, bcs: Number($('#wtBcs').value), memo: $('#wtMemo').value.trim(), by: '나' });
      closeModal(); render(); toast(`${kg}kg 기록을 저장했습니다`);
      break;
    }
    case 'del-weight': {
      if (!window.confirm('이 몸무게 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) break;
      S.weights = S.weights.filter(w => w.id !== id); render(); toast('삭제했습니다'); break;
    }
    case 'save-walk': {
      const date = $('#wkDate').value || dkey();
      const [h, m] = ($('#wkTime').value || hhmm()).split(':').map(Number);
      const st = new Date(dparse(date)); st.setHours(h, m, 0, 0);
      const min = Number($('#wkMin').value) || 0;
      S.walks = S.walks || [];
      const wrec = { id: uid(), start: st.toISOString(), end: new Date(st.getTime() + min * 60000).toISOString(), durationMin: min, distanceKm: Number($('#wkKm').value) || 0, distSrc: ($('#wkKm').dataset.t ? 'manual' : 'est'), place: $('#wkPlace').value.trim(), intensity: '보통', met: ($('#wkMet') ? $('#wkMet').value.trim() : ''), note: $('#wkNote').value.trim(), by: '나' };
      const wmIds = window.WalkMulti ? window.WalkMulti.selected() : [S.activePetId];
      if (!wmIds.length) { toast('함께 산책한 반려동물을 1마리 이상 골라 주시길 바랍니다'); break; }
      if (window.WalkMulti) { const ph = window.WalkMulti.photos('walk'); if (ph.length) wrec.photos = ph; }
      if (window.DS_PET_HEALTH) window.DS_PET_HEALTH.applyWalkWeight(wrec, ($('#wkWeight') ? $('#wkWeight').value : '').trim());
      if (window.WalkMulti) window.WalkMulti.place(wrec, wmIds); else S.walks.push(wrec);
      if (window.WalkParty) window.WalkParty.shareWalk(wrec);
      closeModal(); render(); toast('산책 기록을 저장했습니다');
      try { if (window.PetCross) window.PetCross.offerWalk(wrec); } catch (e) {}   /* v3.49.0 운동에도 남길지 묻기 */
      break;
    }
    case 'walk-start': {
      const go = (useGps) => {
        S.walkActive = { id: uid(), start: new Date().toISOString(), gps: !!(useGps && window.WalkGps), dev: petDev() };   /* id: 산책 중에 적는 대변·소변 기록을 이 산책에 묶습니다 */
        try { if (window.DS_WAKE) DS_WAKE.keep(function () { return !!S.walkActive; }); } catch (e) {}
        /* 여러 마리 집: 지난번에 함께 산책한 아이들을 자동으로 고릅니다(이 기기에 기억, 진행 중에 바꿀 수 있음) */
        try { if (window.WalkMulti && WalkMulti.defaults && Array.isArray(S.pets) && S.pets.length >= 2) S.walkActive.petIds = WalkMulti.defaults(); } catch (e) {}
        const pw = window.__partyWalk; window.__partyWalk = null;
        if (pw) { S.walkActive.party = { id: pw.id, title: pw.title }; if (pw.petIds && pw.petIds.length) S.walkActive.petIds = pw.petIds; }
        if (useGps && window.WalkGps) { try { window.WalkGps.start(); } catch (e) { console.warn('walkgps', e); } }   /* 위치 쪽 오류가 나도 화면은 「산책 중」으로 바뀌게 */
        closeSheet(); S.route = 'activity'; actTab = 'walk'; render(); toast(useGps ? '산책을 시작합니다 · 위치 기록 중' : '산책을 시작합니다');
        if (useGps) setTimeout(() => { try { walkKeepNotice(); } catch (e) {} }, 600);
      };
      if (window.WalkGps && !(S.actActive && S.actActive.gps)) window.WalkGps.ask(go); else go(false);   /* 외부 활동 위치 기록 중이면 산책은 위치 없이 */
      break;
    }
    case 'walk-cancel': {
      if (!S.walkActive) break;
      if (!window.confirm('진행 중인 산책을 취소하시겠습니까?\n지금까지의 시간·거리·경로는 저장되지 않고, 되돌릴 수 없습니다.')) break;
      if (!window.confirm('정말 취소하시겠습니까?\n이 산책은 기록으로 남지 않습니다.')) break;
      if (window.WalkGps) window.WalkGps.finish();   /* 위치 추적 중지 + 임시 경로 폐기 */
      S.walkActive = null; save(); render(); toast('산책을 취소했습니다. 기록은 저장되지 않았습니다');
      break;
    }
    case 'walk-stop': {
      if (!S.walkActive) break;
      if (walkElsewhere() && !window.confirm('이 산책은 다른 기기에서 위치를 기록하고 있습니다.\n여기서 끝내면 그 기기의 코스와 거리가 저장되지 않고, 시간으로 짐작한 거리만 남습니다.\n\n산책을 시작한 기기에서 끝내시길 바랍니다. 그래도 이 기기에서 끝내시겠습니까?')) break;
      const min = Math.max(1, Math.round((Date.now() - new Date(S.walkActive.start).getTime()) / 60000));
      let km = walkEstKm(min);
      const wantGps = !!S.walkActive.gps;
      const g = window.WalkGps ? window.WalkGps.finish(wantGps) : null;   /* 위치 기록: 거리만 계정에, 경로는 이 기기에만 (앱이 중간에 닫혔어도 저장된 경로를 이어서 씀) */
      const useG = !!g;   /* 위치가 한 번이라도 잡혔으면 0m(제자리)여도 위치 기준으로 기록 */
      if (useG) km = g.km;
      const distSrc = useG ? 'gps' : 'est';
      S.walks = S.walks || [];
      const rec = { id: S.walkActive.id || uid(), start: S.walkActive.start, end: new Date().toISOString(), durationMin: min, distanceKm: km, distSrc: distSrc, place: S.walkActive.party ? ('파티 산책 · ' + S.walkActive.party.title) : (useG ? ('위치 기록 산책 · ' + (() => { const h = new Date(S.walkActive.start).getHours(); return h < 6 ? '새벽' : h < 12 ? '아침' : h < 17 ? '낮' : h < 21 ? '저녁' : '밤'; })()) : '실시간 산책'), intensity: '보통', note: '', by: '나', gps: useG || undefined };
      const pw = S.walkActive.party, ids = (S.walkActive.petIds && S.walkActive.petIds.length) ? S.walkActive.petIds : [S.activePetId];
      if (window.WalkMulti) window.WalkMulti.place(rec, ids); else S.walks.push(rec);
      if (g && g.pts && g.pts.length >= 2) { window.WalkGps.saveRoute(rec.id, g.pts); window.WalkGps.makeImage(rec.id, g.pts, ok => { if (ok) { toast('산책 코스 이미지를 저장했습니다'); if (typeof render === 'function' && S.route === 'activity') render(); } }); }
      if (pw && window.WalkParty) window.WalkParty.shareWalk(rec, pw.id);
      S.walkActive = null; render(); toast(`${min}분 · ${km}km 기록했습니다${useG ? (g.gapMin >= 2 ? ` (위치 기준 · 다른 앱을 쓰는 동안 끊긴 ${g.gapMin}분은 직선으로 이어 계산해 실제보다 짧을 수 있습니다)` : ' (위치 기준)') : (wantGps ? ' (위치가 거의 잡히지 않아 시간으로 추정한 거리 · 코스 없음)' : ' (시간으로 추정한 거리)')}`);
      if ((S.walks || []).some(x => x.id === rec.id)) setTimeout(() => { if (window.DS_PET_HEALTH) window.DS_PET_HEALTH.walkEndModal(rec.id); else walkNoteModal(rec.id); }, 260);
      try { if (window.PetCross) setTimeout(() => window.PetCross.offerWalk(rec), 700); } catch (e) {}   /* v3.49.0 산책 메모 창을 닫은 뒤 운동에도 남길지 묻기 */
      break;
    }
    case 'save-act': {
      const type = ($('#acTypeWrap .chip.on') || {}).dataset ? $('#acTypeWrap .chip.on').dataset.v : '기타';
      const title = $('#acTitle').value.trim() || type;
      S.acts = S.acts || [];
      const ex = el.dataset.v ? (S.acts || []).find(x => x.id === el.dataset.v) : null;   /* 2026-11-22: 시작 · 끝내기로 남긴 활동은 같은 줄을 고칩니다(시작 시각은 그대로) */
      if (ex) { const dd = $('#acDate').value; Object.assign(ex, { type, title, place: $('#acPlace').value.trim(), durationMin: Number($('#acMin').value) || 0, note: $('#acNote').value.trim() }); if (dd && dd !== dkey(new Date(ex.ts))) ex.ts = new Date(dparse(dd)).toISOString(); save(); closeModal(); render(); toast('외부 활동을 수정했습니다'); break; }
      S.acts.push({ id: uid(), ts: new Date(dparse($('#acDate').value || dkey())).toISOString(), type, title, place: $('#acPlace').value.trim(), durationMin: Number($('#acMin').value) || 0, note: $('#acNote').value.trim(), by: '나' });
      closeModal(); render(); toast('외부 활동을 기록했습니다');
      break;
    }
    case 'copy-code': {
      const t = dsCode(S.invite);
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('초대 코드를 복사했습니다'), () => toast(t));
      else toast(t);
      break;
    }
    case 'link-member': {
      const code = dsCode((($('#partnerCode') || {}).value || '').trim().toUpperCase());
      if (!code) { toast('상대방 코드를 입력해 주시길 바랍니다'); break; }
      if (code === dsCode(S.invite || '')) { toast('내 계정 코드입니다'); break; }
      if (!Auth.cloud) { toast('함께 쓰기는 계정을 연결한 뒤에 쓸 수 있습니다'); break; }
      if ((S.members || []).some(m => m.code === code)) { toast('이미 연결된 코드입니다'); break; }
      const btn = $('[data-act="link-member"]');
      if (btn) { btn.disabled = true; btn.textContent = '확인 중'; }
      Auth.previewHousehold(code).then(res => {
        if (btn) { btn.disabled = false; btn.textContent = '연결'; }
        const pets = (res && res.pets) || [];
        if (!pets.length) { toast('상대 계정에 등록된 반려동물이 없습니다. 상대가 앱에서 반려동물을 만든 뒤 다시 시도해 주시길 바랍니다'); return; }
        const nm = (res && res.owner_name) || '공동 보호자';
        const rows = pets.map(p => '<label style="display:flex;align-items:center;gap:10px;padding:11px 14px;border:1px solid var(--line);border-radius:10px;cursor:pointer">'
          + '<input type="checkbox" class="join-pet" value="' + esc(p.pet_id) + '" checked style="width:18px;height:18px;flex:0 0 18px;accent-color:#6E58B8">'
          + '<span style="font-weight:600;font-size:14px">' + esc(p.name) + '</span></label>').join('');
        openModal('<div class="m-head"><div><h3>연결할 반려동물 선택</h3><div class="s">' + esc(nm) + '님 계정에서 함께 관리할 아이를 골라 주시길 바랍니다</div></div><button class="icon-btn x">✕</button></div>'
          + '<div class="m-body"><div style="display:flex;flex-direction:column;gap:8px">' + rows + '</div>'
          + '<div class="tiny" style="color:var(--ink-3);margin-top:10px">연결하면 상대도 내 반려동물과 자동으로 연결돼서, 서로 기록한 내용이 양쪽에 자동으로 반영됩니다.</div>'
          + '<div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn btn-primary" data-act="join-confirm" data-code="' + esc(code) + '">연결</button></div></div>', true);
      }).catch(err => {
        if (btn) { btn.disabled = false; btn.textContent = '연결'; }
        toast(humanError(err.message));
      });
      break;
    }
    case 'join-confirm': {
      const jcode = e.target.dataset.code || '';
      const ids = Array.prototype.slice.call(document.querySelectorAll('.join-pet')).filter(c => c.checked).map(c => c.value);
      if (!ids.length) { toast('반려동물을 1마리 이상 골라 주시길 바랍니다'); break; }
      const jbtn = e.target;
      jbtn.disabled = true; jbtn.textContent = '연결하는 중';
      Auth.joinByCode(jcode, ids).then(res => {
        closeModal();
        const nm = (res && res.owner_name) || '공동 보호자';
        S.members = S.members || [];
        S.members.push({ id: uid(), name: nm, role: '공동 보호자', code: jcode, avatar: nm.slice(0, 1), joined: new Date().toISOString().slice(0, 10) });
        save(); render(); HH.at = 0;
        toast(nm + '님과 연결됐습니다');
        pullSharedFlow().then(function (ok) { if (ok) toast('연결된 보호자의 반려동물 기록을 불러왔습니다'); HH_SYNC.seen = {}; HH_SYNC.skip = 0; hhSyncPartners(true); });
      }).catch(err => {
        jbtn.disabled = false; jbtn.textContent = '연결';
        toast(humanError(err.message));
      });
      break;
    }
    case 'pull-shared': {
      pullSharedFlow().then(function (ok) { if (ok) toast('연결된 보호자의 반려동물 기록을 불러왔습니다'); });
      break;
    }
    case 'unlink-member': {
      const mid = e.target.dataset.id;
      const mem = (S.members || []).find(x => x.id === mid);
      if (!mem) break;
      if (!window.confirm('이 멤버와의 연결을 해제하시겠습니까?')) break;
      S.members = (S.members || []).filter(x => x.id !== mid);
      save(); render(); HH.at = 0; toast('연결을 해제했습니다');
      if (Auth.cloud) Auth.leaveHousehold().catch(() => {});
      break;
    }
  }
});

document.addEventListener('input', (e) => {
  if (['vaxDate', 'vaxMonths', 'vaxNext'].includes(e.target.id)) {
    if (e.target.id !== 'vaxNext') syncVaxNext();
  }
});

/* 예방약(심장사상충 · 구충 · 진드기 · 벼룩) 주기 고르기(2026-11-26 대표 「보통 한 달이지만 아이마다 다르니 선택권을」):
   이름에 그런 말이 있으면 주기 단추(매월 · 3개월 · 1년)를 보여 주고, 새 기록이고 주기를 아직 손대지 않았으면 「매월」로 짐작해 둡니다.
   이미 저장된 기록을 고칠 때는 짐작으로 바꾸지 않고 단추만 보여 줍니다. 저장은 이용자가 누를 때만. */
const VAX_PREV = /심장\s*사상충|사상충|구충|내부\s*기생충|외부\s*기생충|기생충\s*예방|진드기|벼룩/;
let vaxMT = false, vaxOld = false;
function vaxPrevPaint(guess) {
  const box = $('#vaxPrev'), nm = $('#vaxName'), m = $('#vaxMonths'); if (!box || !nm || !m) return;
  const on = VAX_PREV.test(nm.value || '');
  box.hidden = !on; if (!on) return;
  if (guess && !vaxMT && !vaxOld && m.value === '12') { m.value = '1'; syncVaxNext(); }
  const cur = m.value;
  box.innerHTML = '<span class="vp-t">예방약 주기</span>' + [['1', '매월'], ['3', '3개월'], ['12', '1년']].map(([v, t]) => `<button type="button" class="vp-b${cur === v ? ' on' : ''}" data-vaxm="${v}" aria-pressed="${cur === v}">${t}</button>`).join('') + '<span class="vp-s">보통 매월 · 아이마다 다를 수 있습니다</span>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-vaxm]'); if (!b) return;
  const m = $('#vaxMonths'); if (!m) return;
  m.value = b.getAttribute('data-vaxm'); vaxMT = true; syncVaxNext(); vaxPrevPaint(false);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'vaxName') vaxPrevPaint(true);
  if (e.target.id === 'vaxMonths') { vaxMT = true; vaxPrevPaint(false); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'vaxMonths') { vaxMT = true; vaxPrevPaint(false); } });
/* 백신을 바꾸면 이름 · 권장 주기도 그 백신으로(2026-11-29 — 고른 백신과 저장되는 이름이 달라지던 것), 이름 칸은 「직접 입력」일 때만 보임(대표 「더 정돈되게」) */
document.addEventListener('change', (e) => {
  if (e.target.id !== 'vaxKey') return;
  const k = e.target.value, d = (VAX_DB[S.pet.species] || []).find(x => x.key === k), nm = $('#vaxName'), f = $('#vaxNameF'), m = $('#vaxMonths');
  if (f) f.hidden = k !== 'custom';
  if (nm) nm.value = d ? d.name : '';
  if (d && m && !vaxMT && d.months) { m.value = String(d.months); m.dispatchEvent(new Event('change')); vaxMT = false; }
  syncVaxNext(); vaxPrevPaint(true);
  if (k === 'custom' && nm) setTimeout(() => nm.focus(), 50);
});

function syncVaxNext() {
  const d = $('#vaxDate'), m = $('#vaxMonths'), n = $('#vaxNext');
  if (!d || !m || !n) return;
  n.value = dkey(addMonths(dparse(d.value || dkey()), Number(m.value) || 12));
}

document.addEventListener('change', (e) => {
  if (e.target.id === 'vaxPhoto' && e.target.files && e.target.files[0]) {
    shrinkImage(e.target.files[0], (data) => {
      vaxPhotoData = data;
      const th = $('#vaxThumb');
      if (th.tagName === 'IMG') th.src = data;
      else { const img = document.createElement('img'); img.className = 'thumb'; img.id = 'vaxThumb'; img.src = data; th.replaceWith(img); }
      const msg = $('#vaxScanMsg');
      if (msg) msg.textContent = '사진을 첨부했습니다. 사진 자동 읽기는 지원하지 않아서 접종 정보는 직접 확인해 입력해 주시길 바랍니다';
    });
  }
});

setInterval(() => {
  const el = document.getElementById('walkClock');
  if (el && S.walkActive && S.walkActive.start) el.textContent = elapsedStr(S.walkActive.start);
  const ac = document.getElementById('actClock'); if (ac && S.actActive && S.actActive.start) ac.textContent = elapsedStr(S.actActive.start);
  document.querySelectorAll('[data-actmin]').forEach(x => { if (S.actActive) x.textContent = Math.max(0, Math.floor((Date.now() - new Date(S.actActive.start).getTime()) / 60000)) + '분째'; });
}, 1000);

/* 프로필 입력은 값을 바꾸는 즉시 자동 저장(재렌더로 선택이 사라지지 않도록) */
document.addEventListener('change', (e) => {
  const id = e.target && e.target.id;
  if (S.route !== 'profile' || !['pName', 'pBreed', 'pBirth', 'pWeight', 'pSex', 'pNeutered'].includes(id)) return;
  syncProfileForm(); save();
  if (id === 'pSex' || id === 'pNeutered') render();
  toast('자동으로 저장했습니다');
});

init();

/* ---------- 인기도 집계: 종류/품종 선택 시 ---------- */
document.addEventListener('click', function (e) {
  const el = e.target.closest && e.target.closest('[data-act="set-species"],[data-act="onb-species"]');
  if (el && el.dataset.v) bumpPop('species', el.dataset.v);
}, true);
document.addEventListener('change', function (e) {
  const t = e.target;
  if (!t) return;
  if (t.id === 'pBreed' || t.id === 'onbBreed' || t.id === 'onbBreeds') {
    bumpPop('breed', String(t.value || '').trim());
  }
}, true);
