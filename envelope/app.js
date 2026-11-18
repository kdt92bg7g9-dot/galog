/* Envelope — 경조사 장부 (보낸 경조사비 · 받은 경조사비)
   · 모든 기록은 본인 계정에만 저장되며(RLS) 다른 이용자에게 공개되지 않습니다.
   · AI·외부 API 를 자동으로 호출하지 않습니다. "AI로 변환"은 이용자가 직접 복사·붙여넣는 방식입니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var MAIL = '<a href="mailto:admin@datasmith.co.kr?subject=%5BC%2FC%20%EB%AC%B8%EC%9D%98%5D&body=C%2FC%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀</a>';
  var D = window.ENVELOPE_DATA, KO = D.KO, TABLE = 'envelope_entries', PAGE = 150;
  var S = { dy: 'all', view: (function () { try { return localStorage.getItem('envelope.view') === 'spine' ? 'spine' : 'list'; } catch (e) { return 'list'; } })(), sort: 'date_desc', gopen: {}, sb: null, uid: null, rows: [], tab: 'book', year: 'all', kind: 'all', rel: 'all', gift: 'all', att: 'all', inv: 'all', dir: 'all', q: '', selecting: false, sel: {}, limit: PAGE, missing: false, imp: null, pq: '', prep: { kind: 'wedding', relation: 'friend', person: '', attended: true }, undo: null };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { n = +n || 0; if (n >= 10000 && n % 10000 === 0) return (n / 10000).toLocaleString('ko-KR') + '만원'; return n.toLocaleString('ko-KR') + '원'; }
  function gk(r) { return r.event_date + '|' + r.kind + (r.kind === 'etc' && r.kind_label ? ':' + r.kind_label : '') + '|' + r.direction; }
  function fmtNum(n) { return (+n || 0).toLocaleString('en-US'); }
  /* 금액 칸: 숫자만 입력하면 입력하는 즉시 000,000,000 콤마를 넣어 줍니다(10만·1.5만 같은 글자 입력은 그대로 둡니다) */
  function commaInput(el) {
    var v = el.value; if (!/^[\d,]*$/.test(v)) return; var digits = v.replace(/,/g, ''); if (digits.length > 12) digits = digits.slice(0, 12);
    var caretDigits = v.slice(0, el.selectionStart == null ? v.length : el.selectionStart).replace(/,/g, '').length;
    var out = digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','); if (out === el.value) return; el.value = out;
    var pos = 0, seen = 0; while (pos < out.length && seen < caretDigits) { if (out[pos] !== ',') seen++; pos++; } try { el.setSelectionRange(pos, pos); } catch (e) {}
  }
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.tagName === 'INPUT' && (t.getAttribute('data-f') === 'amount' || t.getAttribute('data-comma') != null)) commaInput(t); });
  function wonL(n) { return (+n || 0).toLocaleString('ko-KR') + '원'; }
  function md(d) { if (d === D.UNK) return '날짜 모름'; var p = String(d).split('-'); return (+p[1]) + '.' + (+p[2]); }
  function ymL(d) { if (d === D.UNK) return '날짜 모름'; var p = String(d).split('-'); return p[0] + '년 ' + (+p[1]) + '월'; }
  function isMissing(err) { var m = String(err && (err.message || err.code) || ''); return /42P01|PGRST20[45]|does not exist|schema cache|Could not find/i.test(m); }
  function errMsg(e) { var m = String(e && (e.message || e) || ''); if (/envelope_limit_reached/.test(m)) return '기록은 5,000건까지 저장할 수 있습니다. 오래된 기록을 백업한 뒤 정리해 주시길 바랍니다.'; if (/quota_exceeded/.test(m)) return '저장 공간이 가득 찼습니다. 내 계정 > 저장 용량을 확인해 주시길 바랍니다.'; if (/download_limit/.test(m)) return '잠시 후 다시 시도해 주시길 바랍니다.'; return /[가-힣]/.test(m) ? m : '처리하지 못했습니다. 잠시 뒤에 다시 해 주시길 바랍니다'; }   /* 영어로 된 기술 오류는 그대로 보이지 않습니다(v3.48.2 전수 점검) */
  function toast(t, err, act) {
    var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.className = err ? 'err' : ''; e.innerHTML = '<span>' + esc(t) + '</span>' + (act ? '<button type="button" class="tact" data-act="' + act[0] + '">' + esc(act[1]) + '</button>' : ''); e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, act ? 12000 : (err ? 4500 : 2400));
  }
  function root() { return $('app'); }
  function draw(h) { root().innerHTML = h; }
  function download(name, text, type) { var b = new Blob([text], { type: type || 'text/plain;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function guard(list) { return window.DS_GUARD ? window.DS_GUARD.screen(list) : { ok: true, values: list, masked: [], message: '' }; }

  /* 예정: 오늘 이후 날짜의 기록(「날짜 모름」 제외). 새 컬럼 없이 날짜로만 판단합니다 */
  function isPlanned(r) { return !!r && r.event_date !== D.UNK && r.event_date > D.today(); }
  function dayDiff(d) { var a = String(d).split('-'), b = D.today().split('-'); return Math.round((Date.UTC(+a[0], +a[1] - 1, +a[2]) - Date.UTC(+b[0], +b[1] - 1, +b[2])) / 864e5); }
  function dLabel(n) { return n <= 0 ? '오늘' : 'D-' + n; }
  /* 돌려드리지 못한 경조사비(오늘 이전 기록 기준, 받은 − 보낸 > 0)를 사람별로 — 서버 답례 알림과 같은 기준 */
  function owedMap() {
    var t = D.today(), m = {}; S.rows.forEach(function (r) { if (r.event_date >= t) return; var k = D.key(r.person); m[k] = (m[k] || 0) + (r.direction === 'in' ? r.amount : -r.amount); });
    return m;
  }
  function manwon(n) { n = +n || 0; return n >= 10000 ? Math.floor(n / 10000) + '만' + (n % 10000 ? ' ' + (n % 10000).toLocaleString('ko-KR') : '') + '원' : n.toLocaleString('ko-KR') + '원'; }
  /* 다가오는 경조사: 보낼 일정 중 오늘~30일 이내 */
  function upcHtml() {
    var t = D.today(), owed = owedMap();
    var L = S.rows.filter(function (r) { return r.direction === 'out' && r.event_date !== D.UNK && r.event_date >= t && dayDiff(r.event_date) <= 30; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : a.event_date > b.event_date ? 1 : 0; });
    var n7 = L.filter(function (r) { return dayDiff(r.event_date) <= 7; }).length;
    if (!L.length) return '<div class="card upc"><h3 class="dhd">다가오는 경조사</h3><p class="sub">30일 안에 예정된 경조사가 없습니다. 청첩장을 받았다면 ＋ 단추로 날짜를 앞날로 적어 두시길 바랍니다. 7일 전·하루 전에 알려 드립니다.</p></div>';
    return '<div class="card upc"><h3 class="dhd">다가오는 경조사 <span class="muted">(7일 이내 ' + n7 + '건 · 30일 이내 ' + L.length + '건)</span></h3>'
      + L.slice(0, 5).map(function (r) {
        var ow = owed[D.key(r.person)] >= 1000 ? owed[D.key(r.person)] : 0;
        return '<button type="button" class="tp upr" data-act="ent" data-id="' + r.id + '"><span class="ud num">' + dLabel(dayDiff(r.event_date)) + '</span><b>' + esc(r.person) + ' <span class="muted">' + esc(KO.kindOf(r)) + ' · ' + md(r.event_date) + '</span></b>'
          + (ow ? '<span class="uw">답례 ' + manwon(ow) + '</span>' : '<span class="num">' + (r.amount ? won(r.amount) : '—') + '</span>') + '</button>';
      }).join('')
      + (L.length > 5 ? '<p class="sub">외 ' + (L.length - 5) + '건 — 정렬을 「예정 먼저」로 바꾸면 모두 볼 수 있습니다.</p>' : '')
      + '<p class="sub upn">알림은 내 계정 &gt; 알림 설정(Envelope)에서 켜고 끌 수 있습니다. 이메일·푸시는 직접 켜야 옵니다.</p></div>';
  }

  /* 이름 옆 라벨(불참·대체·미초대): 좁은 화면에서는 첫 라벨만 보이고 나머지는 「+N」으로 묶습니다(넓은 화면·삭제 확인창은 모두 표시) */
  function lbls(r, all) {
    var L = [];
    if (isPlanned(r)) L.push(['plan', '예정']);
    if (!r.attended) L.push(['', '불참']);
    if (!r.attended && r.gift && r.gift !== 'cash') L.push(['nrep', '대체']);
    if (r.invited === false) L.push(['ninv', '미초대']);
    if (!L.length) return '';
    var h = '<span class="nl">';
    L.forEach(function (x, i) { h += '<span class="nab ' + x[0] + (i > 0 && !all ? ' nx' : '') + '">' + x[1] + '</span>'; });
    if (L.length > 1 && !all) h += '<span class="nab nmore" aria-label="라벨 ' + (L.length - 1) + '개 더 있음">+' + (L.length - 1) + '</span>';
    return h + '</span>';
  }
  /* ---------- 모달 ---------- */
  function sheet(html, validate) {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = '<div class="sheet">' + html + '</div>';
      function vals(m) { var v = { _m: m }; ov.querySelectorAll('[data-f]').forEach(function (f) { v[f.getAttribute('data-f')] = f.type === 'checkbox' ? f.checked : (f.getAttribute('data-val') != null ? f.getAttribute('data-val') : f.value); }); return v; }
      function close(v) { document.removeEventListener('keydown', key, true); ov.remove(); res(v); }
      function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(null); } }
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return close(null);
        var sv = e.target.closest('[data-sv]'); if (sv) { var g = sv.parentNode; g.setAttribute('data-val', sv.getAttribute('data-sv')); g.querySelectorAll('[data-sv]').forEach(function (b) { b.setAttribute('aria-pressed', b === sv ? 'true' : 'false'); }); return; }
        var qa = e.target.closest('[data-qa]'); if (qa) { var a = ov.querySelector('[data-f="amount"]'); if (a) { var n = D.pAmount(a.value) || 0; a.value = fmtNum(n + (+qa.getAttribute('data-qa'))); } return; }
        var cp = e.target.closest('[data-copy]'); if (cp) { var t = ov.querySelector(cp.getAttribute('data-copy')); if (t) { t.select(); try { document.execCommand('copy'); } catch (x) {} } return; }
        var b = e.target.closest('[data-m]'); if (!b) return;
        var m = b.getAttribute('data-m'); if (m === 'cancel') return close(null);
        var v = vals(m); if (m === 'ok' && validate) { var msg = validate(v); if (msg) { var box = ov.querySelector('.fmsg'); if (box) { box.textContent = msg; box.hidden = false; } return; } }
        close(v);
      });
      document.addEventListener('keydown', key, true); document.body.appendChild(ov);
      var first = ov.querySelector('input:not([type=date]),select,textarea'); if (first && !('ontouchstart' in window)) first.focus();
    });
  }
  function confirmDlg(title, text, ok, danger, extra) { return sheet('<h2>' + esc(title) + '</h2><p>' + text + '</p>' + (extra || '') + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn ' + (danger ? 'dng' : 'pri') + '" data-m="ok">' + esc(ok || '확인') + '</button></div>').then(function (v) { return v && v._m === 'ok' ? v : null; }); }
  function seg(f, list, cur) { return '<div class="seg2" data-f="' + f + '" data-val="' + esc(cur) + '">' + list.map(function (x) { return '<button type="button" data-sv="' + x[0] + '" aria-pressed="' + (x[0] === cur) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function opts(list, cur, none) { return (none ? '<option value="">' + none + '</option>' : '') + list.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }

  /* ---------- 데이터 ---------- */
  function loadAll() {
    var all = [], from = 0;
    function page() {
      return S.sb.from(TABLE).select('*').order('event_date', { ascending: false }).order('created_at', { ascending: false }).range(from, from + 999).then(function (r) {
        if (r.error) throw r.error; all = all.concat(r.data || []);
        if ((r.data || []).length === 1000 && from < 20000) { from += 1000; return page(); }
      });
    }
    return page().then(function () { S.rows = all; sortRows(); S.missing = false;
      /* 홈 한 줄 「(이름) 고치기·지우기·보기」(2026-11-16): 그 사람의 가장 최근 기록 창을 엽니다(지우기는 그 창에서) */
      window.DS_REC_OPEN = function (op, id, qa) {
        var mine = S.rows.filter(function (x) { return qa && x.person === qa.recname; });
        if (op === 'view' && qa && qa.recname && mine.length) { try { openPerson(D.key(qa.recname)); return true; } catch (e) {} }   /* 「김민수 기록 보기」「김민수한테 얼마 받았지」: 그 사람의 주고받은 합계·내역 */
        if (!id && qa && qa.recday && !qa.recname) {   /* 이름 없이 날짜만(「어제 축의금 수정」, 2026-11-17): 그날 기록이 하나면 바로 열고, 여럿이면 장부에서 그날 것을 고르게 합니다 */
          var dd = S.rows.filter(function (x) { return x.event_date === qa.recday; });
          if (dd.length === 1) { mine = dd; } else { if (S.tab !== 'book') { S.tab = 'book'; try { render(); } catch (e) {} } toast(dd.length ? qa.recday.slice(5).replace('-', '/') + ' 기록이 ' + dd.length + '건입니다. 고칠 줄을 누르시길 바랍니다' : qa.recday.slice(5).replace('-', '/') + ' 기록이 없습니다'); return true; }
        }
        var r = (qa && qa.recday && mine.filter(function (x) { return x.event_date === qa.recday; })[0]) || byId(id) || mine[0]; if (!r) return false;
        if (S.tab !== 'book') { S.tab = 'book'; try { render(); } catch (e) {} }
        openEntry(r); return true;
      };
      /* 「형태 직접 추가」 칸(gift_label)이 서버에 있는지 한 번 확인합니다. 없으면 그 입력칸을 아예 보여 주지 않습니다. */
      if (all.length) { S.noGiftLabel = !('gift_label' in all[0]); return; }
      return S.sb.from(TABLE).select('gift_label').limit(1).then(function (x) { S.noGiftLabel = !!x.error; }, function () { S.noGiftLabel = true; });
    });
  }
  function dbFields(e) { var lab = e.kind === 'etc' ? String(e.kind_label || '').trim() : '', memo = e.memo || null; if (lab && S.noLabel && !(memo || '').startsWith('[' + lab + ']')) memo = ('[' + lab + '] ' + (memo || '')).trim().slice(0, 200);
    var o = { direction: e.direction, kind: e.kind, event_date: e.date || e.event_date, person: e.person, relation: e.relation, amount: e.amount, gift: e.gift, attended: e.attended, memo: memo };
    if (!S.noLabel) o.kind_label = lab || null;
    if (!S.noGiftLabel) o.gift_label = e.gift === 'etc' ? (String(e.gift_label || '').trim() || null) : null;
    if (!S.noInv) o.invited = e.invited !== false; else if (e.invited === false && !S.noInvTold) { S.noInvTold = 1; toast('미초대 표시는 아직 저장할 수 없습니다. 지금은 「초대」로 저장됩니다', true); }
    return o; }
  function byId(id) { for (var i = 0; i < S.rows.length; i++) if (S.rows[i].id === id) return S.rows[i]; return null; }
  function sortRows() { S.rows.sort(function (a, b) { return a.event_date < b.event_date ? 1 : a.event_date > b.event_date ? -1 : (a.created_at < b.created_at ? 1 : -1); }); }
  function people() { var m = {}; S.rows.forEach(function (r) { m[r.person] = (m[r.person] || 0) + 1; }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); }

  /* ---------- 틀 ---------- */
  /* v3.10.0 메뉴 통일: 모든 서비스와 같은 5개 탭(대시보드·입력·관리·보고서·설정). 사람·주소록·불러오기는 「관리」 안으로 */
  var TABS = [['book', '대시보드'], ['prep', '입력'], ['hub', '관리'], ['dash', '보고서'], ['set', '설정']];
  var SUBS = { people: '사람별 정리', ab: '주소록', imp: '한 번에 불러오기' };
  var SUBD = { people: '사람마다 주고받은 경조사비를 한눈에', ab: '휴대폰 연락처·CSV 로 지인 목록 관리', imp: '엑셀·CSV·AI 정리 결과를 한 번에 옮기기' };
  function head() {
    return '<div class="head"><div class="grow"><div class="tag">Envelope</div><h1>경조사 장부</h1><p class="sub">기쁜 일 슬픈 일에 주고받은 경조사비를 기록합니다</p></div></div>'
      + '<div class="tabs" role="tablist">' + TABS.map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0] || (t[0] === 'hub' && !!SUBS[S.tab])) + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + (SUBS[S.tab] ? '<div class="crumb"><button class="btn sm" data-act="tab" data-v="hub">‹ 관리</button><b>' + SUBS[S.tab] + '</b></div>' : '');
  }
  function viewHub() { return '<div class="hub">' + Object.keys(SUBS).map(function (k) { return '<button type="button" class="hubc" data-act="tab" data-v="' + k + '"><b>' + esc(SUBS[k]) + '</b><span>' + esc(SUBD[k]) + '</span><i aria-hidden="true">›</i></button>'; }).join('') + '</div>'; }
  function foot() { return '<p class="note">경조사 기록은 내 계정에만 저장되고 다른 이용자에게 공개되지 않습니다. 지인의 이름·연락처·계좌번호 같은 <b>다른 사람의 정보</b>는 경조사 용도로만 보관해 주세요(주민등록번호는 저장되지 않습니다). 「경조사비 참고」의 일반 범위는 많이 쓰는 관행을 정리한 참고값입니다. 공식 기준이나 통계는 아닙니다. 문의: ' + MAIL + '</p>'; }
  function notReady() { return '<div class="card"><h2>저장소를 준비하고 있습니다</h2><p class="sub">경조사 기록 저장소가 아직 준비되지 않았습니다. 준비가 끝나면 바로 쓸 수 있습니다. 문의: ' + MAIL + '</p></div>'; }
  function render() {
    if (S.missing) return draw(head() + notReady());
    var b = S.tab === 'ab' ? (window.ENVELOPE_CORE.ext ? window.ENVELOPE_CORE.ext.view() : '') : S.tab === 'people' ? viewPeople() : S.tab === 'dash' ? viewDash() : S.tab === 'prep' ? viewPrep() : S.tab === 'imp' ? viewImp() : S.tab === 'set' ? viewSet() : S.tab === 'hub' ? viewHub() : viewBook();
    draw(head() + b + foot());
    if (S.tab === 'book') drawList();
    if (S.tab === 'ab' && window.ENVELOPE_CORE.ext) window.ENVELOPE_CORE.ext.after();
  }

  /* ---------- 장부 (양면) ---------- */
  /* 관계·형태·참석·초대 필터 (v3.01.0) — 화면에서 고르기만 하는 조회 조건, 저장·서버 변경 없음 */
  /* 형태 빠른 고르기: 전체 · 현금 · 선물 · 화환·조화 · 기타 + 직접 적은 형태 이름들. 조회 조건일 뿐 저장하지 않습니다. */
  function giftLabels() { var seen = {}, out = []; (S.rows || []).forEach(function (r) { var l = r && r.gift === 'etc' && r.gift_label; if (l && !seen[l]) { seen[l] = 1; out.push(l); } }); return out.slice(0, 12); }
  function giftChips() {
    var list = [['all', '전체']].concat(D.GIFTS).concat(giftLabels().map(function (l) { return ['l:' + l, l]; }));
    return list.map(function (g) { return '<button type="button" data-gf="' + esc(g[0]) + '" aria-pressed="' + (S.gift === g[0]) + '">' + esc(g[1]) + '</button>'; }).join('');
  }
  function subOk(r) {
    if (S.rel !== 'all' && r.relation !== S.rel) return false;
    if (S.gift !== 'all') { if (S.gift.slice(0, 2) === 'l:') { if (!(r.gift === 'etc' && r.gift_label === S.gift.slice(2))) return false; } else if ((r.gift || 'cash') !== S.gift) return false; }
    if (S.att === 'y' && !r.attended) return false;
    if (S.att === 'n' && r.attended) return false;
    if (S.inv === 'y' && r.invited === false) return false;
    if (S.inv === 'n' && r.invited !== false) return false;
    return true;
  }
  function filtered() {
    var q = S.q.trim().toLowerCase();
    return S.rows.filter(function (r) {
      if (S.year !== 'all' && r.event_date.slice(0, 4) !== String(S.year)) return false;
      if (S.kind !== 'all' && r.kind !== S.kind) return false;
      if (!subOk(r)) return false;
      if (S.dir !== 'all' && r.direction !== S.dir) return false;
      if (q && (r.person + ' ' + (r.memo || '') + ' ' + KO.kindOf(r) + ' ' + KO.rel(r.relation)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function years() { var m = {}; S.rows.forEach(function (r) { m[r.event_date.slice(0, 4)] = 1; }); return Object.keys(m).sort().reverse(); }
  function viewBook() {
    var ys = years();
    var h = glanceLine(S.rows) + '<div id="bulkbar"></div>' + upcHtml() + '<div id="kp"></div>';   /* 한 문장 요약은 탭 바로 아래 맨 위에(전 서비스 공통, 2026-11-12) */
    h += '<div class="card ft' + (S.fOpen ? ' open' : '') + '" id="ftc"><div class="ft-top"><input class="in" id="f-q" type="search" placeholder="이름·메모 검색" value="' + esc(S.q) + '" aria-label="검색" autocomplete="off"><button type="button" class="ft-tog" id="ft-tog" aria-expanded="' + !!S.fOpen + '" aria-label="조건 펼치기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg></button></div><div class="ft-gift" id="ft-gift" role="group" aria-label="형태">' + giftChips() + '</div><div class="ft-more"><div class="row"><select class="sel" id="f-year" aria-label="연도"><option value="all">전체 기간</option>' + ys.map(function (y) { return '<option value="' + y + '"' + (String(S.year) === y ? ' selected' : '') + '>' + (y === '1990' ? '날짜 모름' : y + '년') + '</option>'; }).join('') + '</select>'
      + '<select class="sel" id="f-kind" aria-label="구분"><option value="all">모든 구분</option>' + opts(D.KINDS, S.kind) + '</select></div>'
      + '<div class="row" style="margin-top:8px"><select class="sel" id="f-rel" aria-label="관계"><option value="all">모든 관계</option>' + opts(D.RELS, S.rel) + '</select>'
      + '</div>'
      + '<div class="row" style="margin-top:8px"><select class="sel" id="f-att" aria-label="참석"><option value="all">참석·불참 전체</option>' + opts([['y', '참석만'], ['n', '불참만']], S.att) + '</select>'
      + '<select class="sel" id="f-inv" aria-label="초대"><option value="all">초대·미초대 전체</option>' + opts([['y', '초대만'], ['n', '미초대만']], S.inv) + '</select></div>'
      + '<div class="row" style="margin-top:8px"><select class="sel" id="f-sort" aria-label="정렬">' + opts([['date_desc', '정렬: 날짜 최신순'], ['date_asc', '정렬: 날짜 오래된순'], ['amt_desc', '정렬: 금액 높은 순'], ['amt_asc', '정렬: 금액 낮은 순'], ['plan', '정렬: 예정 먼저']], S.sort) + '</select><div class="seg2" id="f-view" aria-label="보기 방식"><button type="button" data-act="view" data-v="list" aria-pressed="' + (S.view === 'list') + '">목록</button><button type="button" data-act="view" data-v="spine" aria-pressed="' + (S.view === 'spine') + '">양면</button></div></div>'
      + '<div class="row" style="margin-top:8px"><div class="seg2 wide" id="f-dir"><button type="button" data-act="dir" data-v="all" aria-pressed="' + (S.dir === 'all') + '">전체</button><button type="button" data-act="dir" data-v="out" aria-pressed="' + (S.dir === 'out') + '">보낸 경조사비</button><button type="button" data-act="dir" data-v="in" aria-pressed="' + (S.dir === 'in') + '">받은 경조사비</button></div></div>'
      + '</div></div>';
    h += '<div class="row" style="margin:4px 0 10px;justify-content:flex-end"><button class="btn sm" data-act="selmode" aria-pressed="' + S.selecting + '">' + (S.selecting ? '선택 끝내기' : '선택') + '</button></div>';
    h += '<div id="lst"></div>';
    return h;
  }
  function kpiHtml(list) {
    var o = 0, i = 0, on = 0, inn = 0; list.forEach(function (r) { if (r.direction === 'out') { o += r.amount; on++; } else { i += r.amount; inn++; } });
    var d = i - o;
    return '<div class="kpis"><div class="kpi" data-act="kgo" data-v="out" role="button" tabindex="0" style="cursor:pointer" aria-label="보낸 경조사비만 보기"><div class="l">보낸 경조사비</div><div class="v num">' + won(o) + '</div><div class="s">' + on + '건</div></div><div class="kpi hi" data-act="kgo" data-v="in" role="button" tabindex="0" style="cursor:pointer" aria-label="받은 경조사비만 보기"><div class="l">받은 경조사비</div><div class="v num">' + won(i) + '</div><div class="s">' + inn + '건</div></div><div class="kpi" data-act="kgo" data-v="all" role="button" tabindex="0" style="cursor:pointer" aria-label="보낸 것과 받은 것 모두 보기"><div class="l">받은 − 보낸</div><div class="v num ' + (d >= 0 ? 'pos' : 'neg') + '">' + (d >= 0 ? '+' : '−') + won(Math.abs(d)) + '</div><div class="s">' + (S.year === 'all' ? '전체 기간' : S.year + '년') + '</div></div></div>';
  }
  function card(r) {
    var on = !!S.sel[r.id];
    return '<button type="button" class="ec ' + r.direction + (on ? ' on' : '') + '" data-act="ent" data-id="' + r.id + '"' + (S.selecting ? ' role="checkbox" aria-checked="' + on + '"' : '') + '>'
      + (S.selecting ? '<span class="ck" aria-hidden="true">' + (on ? '✓' : '') + '</span>' : '')
      + '<span class="d">' + md(r.event_date) + '</span><b class="nm"><span class="nt">' + esc(r.person) + '</span>' + lbls(r) + '</b><span class="m">' + esc(KO.kindOf(r)) + ' · ' + esc(KO.rel(r.relation)) + '' + (r.gift !== 'cash' ? ' · ' + esc(KO.giftOf(r)) : '') + '</span><span class="a num">' + (r.amount ? won(r.amount) : '—') + '</span></button>';
  }
  function drawList() {
    var list = filtered(), el = $('lst'); if (!el) return;
    if (S.sort === 'date_asc') list = list.slice().reverse();
    else if (S.sort === 'amt_desc' || S.sort === 'amt_asc') { var dirn = S.sort === 'amt_desc' ? -1 : 1; list = list.slice().sort(function (a, b) { return (a.amount - b.amount) * dirn || (a.event_date < b.event_date ? 1 : -1); }); }
    if (S.sort === 'plan') { var tdy = D.today(), isF = function (r) { return r.event_date >= tdy && r.event_date !== D.UNK; }; list = list.filter(isF).sort(function (x, y) { return x.event_date < y.event_date ? -1 : x.event_date > y.event_date ? 1 : 0; }).concat(list.filter(function (r) { return !isF(r); }).sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; })); }
    var kp = $('kp'); if (kp) kp.innerHTML = kpiHtml(S.rows.filter(function (r) { return (S.year === 'all' || r.event_date.slice(0, 4) === String(S.year)) && (S.kind === 'all' || r.kind === S.kind) && subOk(r); }));
    if (!S.rows.length) { el.innerHTML = '<div class="card empty"><b>아직 기록이 없습니다</b><p class="sub" style="margin:6px 0 14px">그동안 다녀온 경조사를 한 번에 옮기거나, 하나씩 적어 보시길 바랍니다.</p><div class="row" style="justify-content:center"><button class="btn pri" data-act="tab" data-v="imp">한 번에 불러오기</button><button class="btn" data-act="add">직접 입력</button></div></div>'; bulk(); return; }
    if (!list.length) { el.innerHTML = '<div class="card empty">조건에 맞는 기록이 없습니다.</div>'; bulk(); return; }
    if (S.sort === 'amt_desc' || S.sort === 'amt_asc' || S.sort === 'plan') {   /* 금액순·예정순: 날짜 묶음 없이 한 줄씩 */
      var fl = list.slice(0, S.limit), tot = list.reduce(function (t, r) { return t + r.amount; }, 0);
      el.innerHTML = '<div class="card flist"><div class="fl-h"><b>' + (S.sort === 'plan' ? '예정 먼저 (가까운 순)' : S.sort === 'amt_desc' ? '금액 높은 순' : '금액 낮은 순') + '</b><span class="muted">' + list.length + '건 · 합계 ' + won(tot) + '</span></div>' + fl.map(flRow).join('') + '</div>' + (list.length > fl.length ? '<button class="btn" data-act="more" style="width:100%;margin-top:10px">더 보기 (' + (list.length - fl.length) + '건 남음)</button>' : ''); bulk(); return;
    }
    if (S.view === 'list') {   /* 목록 보기(기본): 월별 카드 + 한 줄 기록, 같은 날은 날짜를 한 번만 */
      var sl = list.slice(0, S.limit), lh = '', lcur = '', pd = '', msum = {};
      list.forEach(function (r) { var k = r.event_date.slice(0, 7); msum[k] = msum[k] || { o: 0, i: 0, n: {}, a: 0, b: 0 }; msum[k][r.direction === 'out' ? 'o' : 'i'] += r.amount; msum[k].n[D.key(r.person)] = 1; if (r.attended) msum[k].a++; else msum[k].b++; });
      sl.forEach(function (r) {
        var k = r.event_date.slice(0, 7);
        if (k !== lcur) { if (lcur) lh += '</div>'; lcur = k; pd = ''; lh += '<div class="card flist"><div class="fl-h"><div><b>' + ymL(r.event_date) + '</b><span class="fl-s">총 ' + Object.keys(msum[k].n).length + '명 · 참석 ' + msum[k].a + '명 · 불참 ' + msum[k].b + '명</span></div><span class="muted">' + (msum[k].o ? '보냄 ' + won(msum[k].o) : '') + (msum[k].o && msum[k].i ? ' · ' : '') + (msum[k].i ? '받음 ' + won(msum[k].i) : '') + '</span></div>'; }
        lh += flRow(r, r.event_date !== pd); pd = r.event_date;
      });
      el.innerHTML = lh + '</div>' + (list.length > sl.length ? '<button class="btn" data-act="more" style="width:100%;margin-top:10px">더 보기 (' + (list.length - sl.length) + '건 남음)</button>' : ''); bulk(); return;
    }
    /* 같은 날·같은 경조사·같은 방향이 5건 이상이면(예: 내 결혼식 축의금) 하나의 묶음으로 접어서 보여 줍니다 */
    var GMIN = 5, cnt = {}; list.forEach(function (r) { var k = gk(r); cnt[k] = (cnt[k] || 0) + 1; });
    var units = [], seenG = {};
    list.forEach(function (r) {
      var k = gk(r);
      if (cnt[k] >= GMIN) { if (seenG[k]) return; seenG[k] = 1; units.push({ g: k, rows: list.filter(function (x) { return gk(x) === k; }) }); }
      else units.push({ r: r });
    });
    var shownU = [], used = 0; for (var ui = 0; ui < units.length && used < S.limit; ui++) { shownU.push(units[ui]); used += units[ui].g ? units[ui].rows.length : 1; }
    var h = '<div class="spine"><div class="sp-h"><span>보낸 경조사비</span><i aria-hidden="true">/</i><span>받은 경조사비</span></div>', cur = '';
    var sums = {}; list.forEach(function (r) { var k = r.event_date.slice(0, 7); sums[k] = sums[k] || { o: 0, i: 0 }; sums[k][r.direction === 'out' ? 'o' : 'i'] += r.amount; });
    shownU.forEach(function (u) {
      var r = u.r || u.rows[0], k = r.event_date.slice(0, 7);
      if (k !== cur) { cur = k; h += '<div class="sp-m"><span>' + ymL(r.event_date) + '</span><em>' + (sums[k].o ? '보냄 ' + won(sums[k].o) : '') + (sums[k].o && sums[k].i ? ' · ' : '') + (sums[k].i ? '받음 ' + won(sums[k].i) : '') + '</em></div>'; }
      if (u.g) h += groupHtml(u); else h += '<div class="sp-r"><div class="c l">' + (r.direction === 'out' ? card(r) : '') + '</div><div class="s"><b></b></div><div class="c r">' + (r.direction === 'in' ? card(r) : '') + '</div></div>';
    });
    h += '</div>';
    if (used < list.length) h += '<button class="btn" data-act="more" style="width:100%;margin-top:10px">더 보기 (' + (list.length - used) + '건 남음)</button>';
    el.innerHTML = h; bulk();
  }
  var RP = { n: -1, m: {} };
  function nk(x) { return String(x == null ? '' : x).replace(/[\s·.,\-_/]/g, '').toLowerCase(); }
  function repaid(r) {
    if (r.direction !== 'in') return false;
    if (RP.n !== S.rows.length) { RP.n = S.rows.length; RP.m = {}; S.rows.forEach(function (x) { if (x.direction === 'out') { var k = nk(x.person); if (!(k in RP.m) || x.event_date > RP.m[k]) RP.m[k] = x.event_date; } }); }
    var d = RP.m[nk(r.person)]; return d != null && (r.event_date === D.UNK || d === D.UNK || d >= r.event_date);
  }
  function flRow(r, showDate) {
    var on = !!S.sel[r.id]; if (showDate == null) showDate = true;
    return '<div class="frw' + (on ? ' on' : '') + (repaid(r) ? ' rp' : '') + '"><button type="button" class="fr d-' + r.direction + (on ? ' on' : '') + '" data-act="ent" data-id="' + r.id + '"' + (S.selecting ? ' role="checkbox" aria-checked="' + on + '"' : '') + '>' + (S.selecting ? '<span class="ck2" aria-hidden="true">' + (on ? '✓' : '') + '</span>' : '')
      + '<span class="fd num">' + (showDate ? (S.sort === 'amt_desc' || S.sort === 'amt_asc' ? (r.event_date === D.UNK ? '날짜 모름' : r.event_date.slice(2).replace(/-/g, '.')) : md(r.event_date)) : '') + '</span><b class="nm"><span class="nt">' + esc(r.person) + '</span>' + lbls(r) + '</b><span class="m">' + esc(KO.kindOf(r)) + ' · ' + esc(KO.rel(r.relation)) + '' + (r.gift !== 'cash' ? ' · ' + esc(KO.giftOf(r)) : '') + '</span><span class="dc d-' + r.direction + '">' + (r.direction === 'out' ? '보냄' : '받음') + '</span><span class="a num">' + (r.amount ? (r.direction === 'in' ? '+' : '−') + won(r.amount) : '—') + '</span></button>' + (r.direction === 'in' && !S.selecting ? '<button type="button" class="rb" data-act="repay" data-id="' + r.id + '" aria-label="' + esc(r.person) + '님께 답례하기"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>답례</button>' : '') + '</div>';
  }
  function groupHtml(u) {
    var rows = u.rows.slice().sort(function (x, y) { return y.amount - x.amount || (x.person < y.person ? -1 : 1); }), r0 = rows[0], k = u.g, sum = rows.reduce(function (t, x) { return t + x.amount; }, 0);
    var open = !!S.gopen[k] || !!S.q.trim() || S.selecting, selN = rows.filter(function (x) { return S.sel[x.id]; }).length, att = rows.filter(function (x) { return !x.attended; }).length;
    var names = rows.slice(0, 4).map(function (x) { return esc(x.person); }).join(' · ') + (rows.length > 4 ? ' 외 ' + (rows.length - 4) + '명' : '');
    return '<section class="sp-g g' + r0.direction + (open ? ' open' : '') + '" aria-label="' + esc(md(r0.event_date) + ' ' + KO.kindOf(r0)) + '">'
      + '<button type="button" class="gh" data-act="gtoggle" data-k="' + esc(k) + '" aria-expanded="' + open + '"><span class="gd">' + md(r0.event_date) + '</span><span class="gt"><b>' + esc(KO.kindOf(r0)) + ' · ' + esc(KO.dir(r0.direction)) + ' ' + rows.length + '명</b>' + (open ? '' : '<em>' + names + '</em>') + '</span><span class="ga num">' + won(sum) + '</span><span class="gc" aria-hidden="true">' + (open ? '▴' : '▾') + '</span></button>'
      + (open ? '<div class="gs">' + (S.selecting ? '<button type="button" class="btn sm" data-act="gsel" data-k="' + esc(k) + '">' + (selN === rows.length ? '이 묶음 선택 해제' : '이 묶음 전체 선택') + '</button>' : '') + '<span class="muted">평균 ' + won(Math.round(sum / rows.length)) + (att ? ' · 불참 ' + att + '명' : '') + '</span></div><div class="gl">' + rows.map(gRow).join('') + '</div>' : '')
      + '</section>';
  }
  function gRow(r) {
    var on = !!S.sel[r.id];
    return '<button type="button" class="gr' + (on ? ' on' : '') + '" data-act="ent" data-id="' + r.id + '"' + (S.selecting ? ' role="checkbox" aria-checked="' + on + '"' : '') + '>' + (S.selecting ? '<span class="ck2" aria-hidden="true">' + (on ? '✓' : '') + '</span>' : '')
      + '<b class="nm"><span class="nt">' + esc(r.person) + '</span>' + lbls(r) + '</b><span class="m">' + esc(KO.rel(r.relation)) + '' + (r.gift !== 'cash' ? ' · ' + esc(KO.giftOf(r)) : '') + '</span><span class="a num">' + (r.amount ? won(r.amount) : '—') + '</span></button>';
  }
  function selIds() { return Object.keys(S.sel).filter(function (k) { return S.sel[k]; }); }
  function bulk() {
    var el = $('bulkbar'); if (!el) return; var n = selIds().length;
    if (!S.selecting) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="bb"><span><b>' + n + '</b>건 선택</span><button class="btn sm" data-act="selall">현재 목록 전체 선택</button><button class="btn sm" data-act="selnone"' + (n ? '' : ' disabled') + '>해제</button><button class="btn sm pri" data-act="bedit"' + (n ? '' : ' disabled') + '>일괄 수정</button><button class="btn sm dng" data-act="bdel"' + (n ? '' : ' disabled') + '>일괄 삭제</button></div>';
  }

  /* ---------- 기록 추가·수정 ---------- */
  function entryForm(r) {
    var p = people();
    return '<h2>' + (r.id ? '기록 수정' : '기록 추가') + '</h2><div class="fmsg warn" hidden></div>'
      + '<div class="fld"><label>방향</label>' + seg('direction', D.DIRS, r.direction) + '</div>'
      + '<div class="fld"><label>구분</label><select class="sel" data-f="kind">' + opts(D.KINDS, r.kind) + '</select></div>'
      + '<div class="fld" id="kl-wrap"' + (r.kind === 'etc' ? '' : ' hidden') + '><label>직접 입력 (예: 상견례, 입학식, 퇴임식)</label><input class="in" data-f="kind_label" maxlength="20" value="' + esc(r.kind_label || '') + '" placeholder="경조사 이름을 적어 주시길 바랍니다" autocomplete="off"></div>'
      + '<div class="fld"><label>날짜 <button type="button" class="fi-b" aria-label="날짜 설명 보기">i</button></label><input class="in" type="date" data-f="date" value="' + esc(r.event_date === D.UNK ? '' : r.event_date) + '"' + (r.event_date === D.UNK ? ' disabled' : '') + '><p class="fi-t" hidden>아직 안 지난 날짜도 적을 수 있습니다. 「예정」으로 표시되고, 7일 전·하루 전에 알려 드립니다.</p>'
      + '<label class="chk" style="margin-top:8px"><input type="checkbox" data-f="dunk"' + (r.event_date === D.UNK ? ' checked' : '') + '><span>날짜를 모릅니다<button type="button" class="fi-b" aria-label="설명 보기">i</button><em hidden>오래된 기록은 날짜 없이도 남길 수 있습니다. 대신 월별 분류·분석에는 「날짜 모름」으로 따로 모입니다.</em></span></label></div>'
      + '<div class="fld"><label>이름</label><input class="in" data-f="person" list="envelope-people" maxlength="30" value="' + esc(r.person) + '" placeholder="예: 김민준" autocomplete="off"><datalist id="envelope-people">' + p.slice(0, 200).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>'
      + (r.id && window.ENVELOPE_CORE.ext && window.ENVELOPE_CORE.ext.cardHtml ? window.ENVELOPE_CORE.ext.cardHtml(r.person) : '')
      + '<div class="fld"><label>관계</label><select class="sel" data-f="relation">' + opts(D.RELS, r.relation) + '</select></div>'
      + '<div class="fld"><label>금액 (원)</label><input class="in" data-f="amount" inputmode="numeric" value="' + (r.amount ? fmtNum(r.amount) : '') + '" placeholder="예: 100,000 또는 10만"><div class="chips q"><button type="button" data-qa="30000">+3만</button><button type="button" data-qa="50000">+5만</button><button type="button" data-qa="100000">+10만</button></div></div>'
      + '<div class="fld"><label>형태</label><select class="sel" data-f="gift">' + opts(S.noGiftLabel ? D.GIFTS : D.GIFTS.map(function (g) { return g[0] === 'etc' ? ['etc', '＋ 직접 추가'] : g; }), r.gift) + '</select></div>'
      + (S.noGiftLabel ? '' : '<div class="fld" id="gl-wrap"' + (r.gift === 'etc' ? '' : ' hidden') + '><label>형태 직접 입력 (예: 상품권, 근조기, 축하 화분)</label><input class="in" data-f="gift_label" list="envelope-gifts" maxlength="20" value="' + esc(r.gift_label || '') + '" placeholder="비워 두면 「기타」로 저장됩니다" autocomplete="off"><datalist id="envelope-gifts">' + giftLabels().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>')
      + '<label class="chk"><input type="checkbox" data-f="attended"' + (r.attended ? ' checked' : '') + '><span>직접 참석했습니다<button type="button" class="fi-b" aria-label="설명 보기">i</button><em hidden>체크를 풀면 불참(부조만 전함)으로 기록됩니다. 형태가 화환·선물이면 「대체」 표시도 붙습니다</em></span></label>'
      + '<label class="chk"><input type="checkbox" data-f="invited"' + (r.invited === false ? '' : ' checked') + '><span>초대한(받은) 경조사입니다<button type="button" class="fi-b" aria-label="설명 보기">i</button><em hidden>체크를 풀면 「미초대」로 기록됩니다. 내가 초대하지 않았는데 보내 준 분이나, 초대받지 않고 부조만 한 경우입니다</em></span></label>'
      + '<div class="fld"><label>메모 (선택)</label><textarea class="in" data-f="memo" maxlength="200" rows="2" style="height:auto;padding:10px 14px" placeholder="예: 대학 동기 (연락처·계좌는 「관리 → 주소록」에)">' + esc(r.memo || '') + '</textarea></div>'
      + xlRow(r)
      + '<div class="row spread">' + (r.id ? '<button class="btn dng" data-m="del">삭제</button>' : '') + '<span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
  }
  /* 경조사 → 가계부(2026-11-18 대표 지시 「경조사-가계부」): 저장해 둔 기록의 금액을 가계부 칸에 채워 넘깁니다 — 보낸 것은 지출(경조사), 받은 것은 수입(기타 수입).
     저장은 가계부에서 이용자가 누르고, 앞날 날짜의 예정 기록(아직 주고받지 않음)과 금액이 없는 기록에는 보이지 않습니다. 한 번 보낸 기록은 이 기기에 적어 두고 다시 누르면 묻습니다 */
  function xlSent() { try { return JSON.parse(localStorage.getItem('ds.env.sent') || '{}') || {}; } catch (e) { return {}; } }
  function xlRow(r) {
    if (!r.id || !(+r.amount > 0) || r.event_date === D.UNK || isPlanned(r)) return '';
    var was = !!xlSent()[r.id];
    return '<div class="xl" data-ds-new="2026-11-18"><button type="button" class="btn sm" data-xl="asset" data-id="' + r.id + '">' + (was ? '가계부에 다시 남기기' : '가계부에도 남기기') + '</button><span class="sub">' + (r.direction === 'out' ? '가계부 지출(경조사)' : '가계부 수입') + ' 칸을 채워 드립니다. 저장은 가계부에서 누르시면 됩니다.</span></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-xl="asset"]'); if (!b) return;
    var r = byId(b.getAttribute('data-id')); if (!r) return; e.preventDefault();
    var m = xlSent();
    if (m[r.id] && !window.confirm('이 기록은 가계부로 한 번 보낸 적이 있습니다.\n가계부에 같은 내용이 두 번 남을 수 있습니다. 다시 보내시겠습니까?')) return;
    m[r.id] = Date.now(); try { localStorage.setItem('ds.env.sent', JSON.stringify(m)); } catch (er) {}
    var out = r.direction === 'out', memo = ('[경조사] ' + r.person + ' · ' + KO.kindOf(r)).slice(0, 60);
    location.href = '/asset/book/?add=1&qa=1&amt=' + (+r.amount) + '&kind=' + (out ? 'expense' : 'income') + '&cat=' + (out ? 'event' : 'etc_in') + '&memo=' + encodeURIComponent(memo) + '&date=' + r.event_date;
  });
  function check(v) {
    var b = D.build({ date: v.dunk ? '' : v.date, direction: v.direction, kind: v.kind, kind_label: v.kind === 'etc' ? v.kind_label : '', person: v.person, relation: v.relation, amount: v.amount, gift: v.gift, gift_label: v.gift === 'etc' ? v.gift_label : '', attended: v.attended, invited: v.invited, memo: v.memo });
    if (b.errors.length) return { msg: b.errors[0] };
    var g = guard([b.entry.person, b.entry.memo]);
    if (!g.ok) return { msg: g.message };
    b.entry.person = g.values[0] || b.entry.person; b.entry.memo = g.values[1]; b.masked = g.masked.length ? g.message : '';
    return b;
  }
  function openEntry(r) {
    sheet(entryForm(r), function (v) { if (v._m !== 'ok') return ''; var c = check(v); return c.msg || ''; }).then(function (v) {
      if (!v) return;
      if (v._m === 'del') return confirmDlg('기록 삭제', '<b>' + esc(r.person) + lbls(r, true) + '</b> 님의 ' + esc(KO.kindOf(r)) + ' 기록을 삭제하시겠습니까?', '삭제', true).then(function (ok) { if (ok) removeRows([r]); });
      var c = check(v); if (c.msg) return toast(c.msg, true);
      if (c.entry.unk && !v.dunk) return confirmDlg('날짜가 비어 있습니다', '날짜를 비워 두면 <b>월별 분류·분석이 정확하지 않을 수 있습니다.</b> 「날짜 모름」으로 저장하시겠습니까?<br><span class="muted">날짜를 알게 되면 나중에 기록을 눌러 고칠 수 있습니다.</span>', '날짜 모름으로 저장').then(function (ok) { if (ok) saveEntry(r, c.entry, c.masked || '날짜 모름으로 저장했습니다'); });
      saveEntry(r, c.entry, c.masked || (c.entry.unk ? '날짜 모름으로 저장했습니다' : ''));
    });
  }
  function saveEntry(r, e, maskedMsg) {
    var f = dbFields(e), p = r.id ? S.sb.from(TABLE).update(f).eq('id', r.id).select().single() : S.sb.from(TABLE).insert(f).select().single();
    p.then(function (x) {
      if (x.error) throw x.error;
      if (r.id) { var i = S.rows.indexOf(byId(r.id)); if (i >= 0) S.rows[i] = x.data; } else S.rows.push(x.data);
      sortRows(); toast(maskedMsg || '저장했습니다'); render();
    }).catch(function (er) { if (/kind_label|gift_label|invited/.test(String(er && er.message))) { if (/invited/.test(String(er.message))) S.noInv = true; else if (/gift_label/.test(String(er.message))) S.noGiftLabel = true; else S.noLabel = true; return saveEntry(r, e, maskedMsg); } if (isMissing(er)) { S.missing = true; return render(); } toast('저장하지 못했습니다 — ' + errMsg(er), true); });
  }
  function removeRows(list) {
    var ids = list.map(function (r) { return r.id; }), jobs = [];
    for (var i = 0; i < ids.length; i += 100) (function (part) { jobs.push(S.sb.from(TABLE).delete().in('id', part).then(function (x) { if (x.error) throw x.error; })); })(ids.slice(i, i + 100));
    return Promise.all(jobs).then(function () {
      var set = {}; ids.forEach(function (id) { set[id] = 1; }); S.rows = S.rows.filter(function (r) { return !set[r.id]; }); S.sel = {}; S.undo = list.slice();
      render(); toast(list.length + '건을 삭제했습니다', false, ['undo', '되돌리기']);
    }).catch(function (e) { toast('삭제하지 못했습니다 — ' + errMsg(e), true); });
  }
  function undoDelete() {
    var list = S.undo; if (!list || !list.length) return; S.undo = null;
    var rows = list.map(function (r) { return { id: r.id, direction: r.direction, kind: r.kind, kind_label: S.noLabel ? undefined : (r.kind_label || null), gift_label: S.noGiftLabel ? undefined : (r.gift === 'etc' ? (r.gift_label || null) : null), event_date: r.event_date, person: r.person, relation: r.relation, amount: r.amount, gift: r.gift, attended: r.attended, invited: S.noInv ? undefined : r.invited !== false, memo: r.memo }; }), jobs = [];
    for (var i = 0; i < rows.length; i += 200) jobs.push(S.sb.from(TABLE).insert(rows.slice(i, i + 200)).select().then(function (x) { if (x.error) throw x.error; S.rows = S.rows.concat(x.data || []); }));
    Promise.all(jobs).then(function () { sortRows(); render(); toast('삭제를 되돌렸습니다'); }).catch(function (e) { toast('되돌리지 못했습니다 — ' + errMsg(e), true); });
  }
  function bulkEdit() {
    var ids = selIds(); if (!ids.length) return;
    sheet('<h2>' + ids.length + '건 일괄 수정</h2><p>바꾸고 싶은 항목만 고르시길 바랍니다. 「변경 안 함」은 그대로 둡니다.</p><div class="fmsg warn" hidden></div>'
      + '<div class="fld"><label>방향</label><select class="sel" data-f="direction">' + opts(D.DIRS, '', '변경 안 함') + '</select></div>'
      + '<div class="fld"><label>구분</label><select class="sel" data-f="kind">' + opts(D.KINDS, '', '변경 안 함') + '</select></div>'
      + '<div class="fld"><label>관계</label><select class="sel" data-f="relation">' + opts(D.RELS, '', '변경 안 함') + '</select></div>'
      + '<div class="fld"><label>형태</label><select class="sel" data-f="gift">' + opts(D.GIFTS, '', '변경 안 함') + '</select></div>'
      + '<div class="fld"><label>참석</label><select class="sel" data-f="attended"><option value="">변경 안 함</option><option value="1">참석</option><option value="0">불참</option></select></div>'
      + '<div class="fld"><label>초대</label><select class="sel" data-f="invited"><option value="">변경 안 함</option><option value="1">초대</option><option value="0">미초대</option></select></div>'
      + '<div class="fld"><label>이름 바꾸기 (같은 사람 합치기)</label><input class="in" data-f="person" maxlength="30" placeholder="변경 안 함"></div>'
      + '<div class="fld"><label>이름에서 글자 찾아 바꾸기 (예: 「님」 지우기)</label><div class="row" style="margin:0"><input class="in" data-f="find" maxlength="20" placeholder="찾을 글자" style="flex:1"><input class="in" data-f="repl" maxlength="20" placeholder="바꿀 글자(없으면 삭제)" style="flex:1"></div></div>'
      + '<div class="fld"><label>금액 (원)</label><div class="seg2" data-f="amode" data-val="none"><button type="button" data-sv="none" aria-pressed="true">변경 안 함</button><button type="button" data-sv="set" aria-pressed="false">모두 같은 금액</button><button type="button" data-sv="add" aria-pressed="false">더하기·빼기</button></div><input class="in" data-f="amt" data-comma inputmode="numeric" placeholder="예: 100,000 (빼기는 -50,000)" style="margin-top:8px"></div>'
      + '<div class="fld"><label>날짜</label><div class="seg2" data-f="dmode" data-val="none"><button type="button" data-sv="none" aria-pressed="true">변경 안 함</button><button type="button" data-sv="set" aria-pressed="false">모두 같은 날짜</button><button type="button" data-sv="shift" aria-pressed="false">며칠 이동</button></div><input class="in" data-f="dval" placeholder="날짜 2024-09-28 · 이동은 일수(예: -1, 7)" style="margin-top:8px"></div>'
      + '<div class="fld"><label>메모</label><input class="in" data-f="memo" maxlength="200" placeholder="변경 안 함 (적으면 모두 이 메모로 바뀝니다)"><label class="chk"><input type="checkbox" data-f="memoclr"><span>메모 모두 지우기</span></label></div>'
      + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">수정하기</button></div>',
      function (v) {
        var any = v.direction || v.kind || v.relation || v.gift || v.attended || v.invited || String(v.person).trim() || String(v.find).length || v.amode !== 'none' || v.dmode !== 'none' || String(v.memo).trim() || v.memoclr;
        if (!any) return '바꿀 항목을 하나 이상 고르시길 바랍니다.';
        if (v.amode !== 'none') { var n = D.pAmount(String(v.amt).replace(/^-/, '')); if (n == null || !String(v.amt).trim()) return '금액을 확인해 주시길 바랍니다.'; }
        if (v.dmode === 'set' && !D.pDate(v.dval)) return '날짜를 확인해 주시길 바랍니다. 예: 2024-09-28';
        if (v.dmode === 'shift' && !/^[-+]?\d{1,4}$/.test(String(v.dval).trim())) return '이동할 일수를 숫자로 적어 주시길 바랍니다. 예: -1, 7';
        return '';
      }).then(function (v) {
      if (!v || v._m !== 'ok') return;
      var patch = {}; ['direction', 'kind', 'relation', 'gift'].forEach(function (k) { if (v[k]) patch[k] = v[k]; });
      if (v.attended !== '') patch.attended = v.attended === '1'; if (v.invited !== '' && v.invited != null) { if (S.noInv) return toast('초대·미초대 저장은 아직 쓸 수 없습니다', true); patch.invited = v.invited === '1'; } if (String(v.person).trim()) { var g = guard([String(v.person).trim()]); if (!g.ok) return toast(g.message, true); patch.person = g.values[0].slice(0, 30); }
      if (v.memoclr) patch.memo = null; else if (String(v.memo).trim()) { var gm = guard([String(v.memo).trim()]); if (!gm.ok) return toast(gm.message, true); patch.memo = gm.values[0].slice(0, 200); }
      var per = ids.map(byId).filter(Boolean), needPer = String(v.find).length || v.amode === 'add' || v.dmode === 'shift' || v.dmode === 'set' || v.amode === 'set', jobs = [];
      if (needPer) {   /* 행마다 값이 달라지는 수정(찾아 바꾸기·금액 더하기·날짜 이동) */
        var sign = String(v.amt).trim().charAt(0) === '-' ? -1 : 1, amt = v.amode !== 'none' ? (D.pAmount(String(v.amt).replace(/^-/, '')) || 0) : 0, base = v.dmode === 'set' ? D.pDate(v.dval) : null, days = v.dmode === 'shift' ? parseInt(v.dval, 10) : 0;
        var pend = per.map(function (r) {
          var f = JSON.parse(JSON.stringify(patch));
          if (String(v.find).length) { var nm = String(f.person || r.person).split(String(v.find)).join(String(v.repl || '')).trim().slice(0, 30); if (!nm) nm = r.person; f.person = nm; }
          if (v.amode === 'set') f.amount = Math.min(1e9, amt); else if (v.amode === 'add') f.amount = Math.max(0, Math.min(1e9, r.amount + sign * amt));
          if (v.dmode === 'set') f.event_date = base; else if (v.dmode === 'shift' && r.event_date !== D.UNK) { var d = new Date(r.event_date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); f.event_date = d.toISOString().slice(0, 10); }
          return { id: r.id, f: f };
        });
        pend.forEach(function (u) { jobs.push(S.sb.from(TABLE).update(u.f).eq('id', u.id).select().single().then(function (x) { if (x.error) throw x.error; return [x.data]; })); });
        return Promise.all(jobs).then(function (parts) {
          var upd = {}; parts.forEach(function (p) { p.forEach(function (r) { upd[r.id] = r; }); }); S.rows = S.rows.map(function (r) { return upd[r.id] || r; }); S.sel = {}; S.selecting = false; sortRows(); render(); toast(ids.length + '건을 수정했습니다');
        }).catch(function (e) { toast('일부만 수정됐을 수 있습니다 — ' + errMsg(e), true); loadAll().then(render); });
      }
      for (var i = 0; i < ids.length; i += 100) (function (part) { jobs.push(S.sb.from(TABLE).update(patch).in('id', part).select().then(function (x) { if (x.error) throw x.error; return x.data || []; })); })(ids.slice(i, i + 100));
      Promise.all(jobs).then(function (parts) {
        var upd = {}; parts.forEach(function (p) { p.forEach(function (r) { upd[r.id] = r; }); }); S.rows = S.rows.map(function (r) { return upd[r.id] || r; }); S.sel = {}; S.selecting = false; sortRows(); render(); toast(ids.length + '건을 수정했습니다');
      }).catch(function (e) { toast('수정하지 못했습니다 — ' + errMsg(e), true); });
    });
  }
  function bulkDelete() {
    var ids = selIds(); if (!ids.length) return; var list = ids.map(byId).filter(Boolean);
    confirmDlg(ids.length + '건 삭제', '선택한 <b>' + ids.length + '건</b>을 삭제합니다. 바로 뒤에는 「되돌리기」를 누를 수 있지만, 화면을 나가면 복구할 수 없습니다.', '삭제', true,
      '<label class="chk"><input type="checkbox" data-f="bk" checked><span>삭제 전에 이 기기에 CSV 백업 저장<em>엑셀에서 열 수 있습니다</em></span></label>').then(function (v) {
      if (!v) return; if (v.bk) download('경조사_삭제전_백업_' + D.today() + '.csv', D.toCsv(list), 'text/csv;charset=utf-8');
      removeRows(list);
    });
  }

  /* ---------- 사람 ---------- */
  function personList() {
    var m = {}; S.rows.forEach(function (r) {
      var k = D.key(r.person); var p = m[k] = m[k] || { name: r.person, o: 0, i: 0, on: 0, inn: 0, last: '', rel: {} };
      if (r.direction === 'out') { p.o += r.amount; p.on++; } else { p.i += r.amount; p.inn++; }
      if (r.event_date > p.last) { p.last = r.event_date; p.name = r.person; } p.rel[r.relation] = (p.rel[r.relation] || 0) + 1;
    });
    return Object.keys(m).map(function (k) { var p = m[k]; p.key = k; p.relation = Object.keys(p.rel).sort(function (a, b) { return p.rel[b] - p.rel[a]; })[0]; return p; }).sort(function (a, b) { return a.last < b.last ? 1 : -1; });
  }
  function viewPeople() {
    var h = '<div class="card"><h2>사람별 주고받음</h2><p class="sub">같은 사람과 경조사비를 얼마나 주고받았는지 한눈에 봅니다. 같은 사람인데 이름이 다르게 적혔다면, 사람을 눌러 「이름 합치기」로 정리해 보시길 바랍니다.</p><input class="in" id="pq" type="search" placeholder="이름 검색" value="' + esc(S.pq) + '" style="margin-top:8px" autocomplete="off"></div><div id="plist"></div>';
    return h;
  }
  function drawPeople() {
    var el = $('plist'); if (!el) return; var q = S.pq.trim().toLowerCase(), L = personList().filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; });
    if (!L.length) { el.innerHTML = '<div class="card empty">' + (S.rows.length ? '검색 결과가 없습니다.' : '기록을 추가하면 사람별로 모아 보여 드립니다.') + '</div>'; return; }
    var mx = Math.max.apply(null, L.map(function (p) { return Math.max(p.o, p.i); }).concat([1]));
    el.innerHTML = '<div class="card plist">' + L.slice(0, 300).map(function (p) {
      var bal = p.i - p.o;
      var tot = p.o + p.i, po = tot ? Math.round(p.o / tot * 100) : 0, st = bal === 0 ? ['eq', p.o || p.i ? '서로 균형' : '금액 없음'] : bal > 0 ? ['pos', '받은 게 ' + won(bal) + ' 더 많습니다'] : ['neg', '보낸 게 ' + won(-bal) + ' 더 많습니다'];
      return '<button type="button" class="pr" data-act="person" data-k="' + esc(p.key) + '"><div class="top"><b>' + esc(p.name) + '</b><span class="pill">' + esc(KO.rel(p.relation)) + '</span><span class="muted num" style="margin-left:auto;font-size:12px">' + (p.last === D.UNK ? '날짜 모름' : p.last) + '</span></div>'
        + '<div class="pg"><div class="pc"><span class="pl"><i class="dt o"></i>보낸 경조사비</span><span><b class="num">' + won(p.o) + '</b><span class="pn"> · ' + p.on + '건</span></span></div><div class="pc"><span class="pl"><i class="dt n"></i>받은 경조사비</span><span><b class="num">' + won(p.i) + '</b><span class="pn"> · ' + p.inn + '건</span></span></div></div>'
        + (tot ? '<div class="pbar" aria-hidden="true"><i class="o" style="width:' + po + '%"></i><i class="n" style="width:' + (100 - po) + '%"></i></div>' : '')
        + '<div class="pst ' + st[0] + '">' + st[1] + '</div></button>';
    }).join('') + '</div>';
  }
  function openPerson(k) {
    var p = personList().filter(function (x) { return x.key === k; })[0]; if (!p) return;
    var hist = S.rows.filter(function (r) { return D.key(r.person) === k; });
    sheet('<h2>' + esc(p.name) + '</h2><p>보낸 ' + won(p.o) + ' · 받은 ' + won(p.i) + ' · ' + hist.length + '건</p>' + (window.ENVELOPE_CORE.ext && window.ENVELOPE_CORE.ext.cardHtml ? window.ENVELOPE_CORE.ext.cardHtml(p.name) : '') + '<div class="list" style="max-height:38vh;overflow:auto;margin-bottom:12px">' + hist.map(function (r) { return '<div class="li"><div><b>' + r.event_date + '</b> <span class="pill">' + esc(KO.dir(r.direction)) + '</span><div class="d">' + esc(KO.kindOf(r)) + (r.memo ? ' · ' + esc(r.memo) : '') + '</div></div><div class="a num ' + (r.direction === 'in' ? 'pos' : '') + '">' + won(r.amount) + '</div></div>'; }).join('') + '</div>'
      + '<div class="fld"><label>이름 합치기 / 바꾸기</label><input class="in" data-f="rename" maxlength="30" placeholder="새 이름 (이 사람의 모든 기록에 적용)"></div>'
      + '<div class="row spread"><button class="btn" data-m="prep">이 분 경조사비 참고</button><span class="grow"></span><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-m="ok">이름 변경</button></div>').then(function (v) {
      if (!v) return;
      if (v._m === 'prep') { S.prep.person = p.name; S.prep.relation = p.relation || 'etc'; S.tab = 'prep'; return render(); }
      var nn = String(v.rename || '').trim(); if (!nn) return toast('새 이름을 입력해 주시길 바랍니다', true);
      var g = guard([nn]); if (!g.ok) return toast(g.message, true); nn = g.values[0].slice(0, 30);
      var ids = hist.map(function (r) { return r.id; }), jobs = [];
      for (var i = 0; i < ids.length; i += 100) (function (part) { jobs.push(S.sb.from(TABLE).update({ person: nn }).in('id', part).select().then(function (x) { if (x.error) throw x.error; return x.data || []; })); })(ids.slice(i, i + 100));
      Promise.all(jobs).then(function (parts) { var u = {}; parts.forEach(function (a) { a.forEach(function (r) { u[r.id] = r; }); }); S.rows = S.rows.map(function (r) { return u[r.id] || r; }); render(); toast('이름을 바꿨습니다'); }).catch(function (e) { toast('바꾸지 못했습니다 — ' + errMsg(e), true); });
    });
  }

  /* ---------- 분석 (시각 대시보드) ---------- */
  /* 위쪽 한 줄 요약 — 아래 카드(보낸·받은 합계, 돌려드리지 못한 경조사비)와 같은 계산값만 씁니다 */
  function glanceLine(rows) {
    if (!rows.length) return '<div class="dsgl" data-glance="envelope">아직 기록이 없습니다. 경조사비를 기록하면 주고받은 흐름을 한 줄로 알려 드립니다.</div>';
    var o = 0, i = 0, pm = {};
    rows.forEach(function (r) { var k = D.key(r.person); pm[k] = pm[k] || { o: 0, i: 0 }; if (r.direction === 'out') { o += r.amount; pm[k].o += r.amount; } else { i += r.amount; pm[k].i += r.amount; } });
    var pend = Object.keys(pm).map(function (k) { return pm[k].i - pm[k].o; }).filter(function (x) { return x > 0; });
    var sum = pend.reduce(function (a, b) { return a + b; }, 0);
    /* 값은 색 상자로 강조하고, 누르면 그 값만 걸러 보거나 자세한 화면으로 갑니다(Asset 과 같은 모양) */
    function g(txt, attr) { return '<button type="button" class="glv" ' + attr + '>' + esc(txt) + '</button>'; }
    var t = g(rows.length + '건', 'data-act="kgo" data-v="all" aria-label="전체 기록 보기"') + ' 중 보낸 경조사비는 ' + g(won(o), 'data-act="kgo" data-v="out" aria-label="보낸 경조사비 기록만 보기"') + ', 받은 경조사비는 ' + g(won(i), 'data-act="kgo" data-v="in" aria-label="받은 경조사비 기록만 보기"') + '입니다';
    t += pend.length ? ' · 받은 게 더 많아 아직 돌려드리지 못한 분은 ' + g(pend.length + '명', 'data-act="tab" data-v="dash"') + '(' + esc(won(sum)) + ')입니다.' : ' · 아직 돌려드리지 못한 분은 없습니다.';
    return '<div class="dsgl" data-glance="envelope">' + t + '</div>';
  }
  function viewDash() {
    var yrs = {}; S.rows.forEach(function (r) { yrs[r.event_date.slice(0, 4)] = 1; }); var yl = Object.keys(yrs).sort().reverse();
    if (S.dy !== 'all' && yl.indexOf(S.dy) < 0) S.dy = 'all';
    var rows = S.dy === 'all' ? S.rows : S.rows.filter(function (r) { return r.event_date.slice(0, 4) === S.dy; });
    var h = glanceLine(rows) + '<div class="card"><h2>분석</h2><p class="sub">기록을 한눈에 볼 수 있는 그림입니다. 기간을 골라 보시길 바랍니다.</p><div class="seg2 wrapseg" role="group" aria-label="기간">'
      + ['all'].concat(yl).map(function (y) { return '<button type="button" data-act="dyear" data-v="' + y + '" aria-pressed="' + (S.dy === y) + '">' + (y === 'all' ? '전체' : y === '1990' ? '날짜 모름' : y + '년') + '</button>'; }).join('') + '</div></div>';
    if (!rows.length) return h + '<div class="card empty">이 기간에는 기록이 없습니다. 장부에 기록을 추가하면 그림이 채워집니다.</div>';
    var o = 0, i = 0, no = 0, ni = 0, att = 0, ab = 0, ppl = {};
    rows.forEach(function (r) { if (r.direction === 'out') { o += r.amount; no++; } else { i += r.amount; ni++; } if (r.attended) att++; else ab++; ppl[D.key(r.person)] = 1; });
    var ap = Math.round(att / rows.length * 100);
    h += '<div class="card"><div class="kpis"><div class="kpi" data-act="kgo" data-v="out" role="button" tabindex="0" style="cursor:pointer" aria-label="보낸 경조사비 기록 보기"><div class="l">보낸 경조사비</div><div class="v num">' + won(o) + '</div><div class="s">' + no + '건</div></div><div class="kpi hi" data-act="kgo" data-v="in" role="button" tabindex="0" style="cursor:pointer" aria-label="받은 경조사비 기록 보기"><div class="l">받은 경조사비</div><div class="v num">' + won(i) + '</div><div class="s">' + ni + '건</div></div><div class="kpi" data-act="tab" data-v="people" role="button" tabindex="0" style="cursor:pointer" aria-label="함께한 사람 보기"><div class="l">함께한 사람</div><div class="v num">' + Object.keys(ppl).length + '명</div><div class="s">참석 ' + att + ' · 불참 ' + ab + '</div></div></div>'
      + '<h3 class="dhd">참석률</h3><div class="pbar big" aria-hidden="true"><i class="n" style="width:' + ap + '%"></i><i class="o" style="width:' + (100 - ap) + '%"></i></div><div class="dleg"><span><i class="dt n"></i>직접 참석 ' + att + '건 (' + ap + '%)</span><span><i class="dt o"></i>부조만 전함 ' + ab + '건</span></div></div>';
    var mm = {}; var unkN = 0; rows.forEach(function (r) { if (r.event_date === D.UNK) { unkN++; return; } var k = r.event_date.slice(0, 7); mm[k] = mm[k] || { o: 0, i: 0 }; mm[k][r.direction === 'out' ? 'o' : 'i'] += r.amount; });
    var ks = Object.keys(mm).sort(); var many = ks.length > 12; if (many) ks = ks.slice(-12);
    var mx = Math.max.apply(null, ks.map(function (k) { return Math.max(mm[k].o, mm[k].i); }).concat([1]));
    h += '<div class="card"><h3 class="dhd">월별 주고받은 경조사비' + (many ? ' <span class="muted">(최근 12개월)</span>' : '') + '</h3><div class="mbars" role="img" aria-label="월별 보낸 경조사비와 받은 경조사비 막대 그래프">'
      + ks.map(function (k) { return '<div class="mb"><div class="bars"><i class="o" style="height:' + Math.round(mm[k].o / mx * 100) + '%" title="보냄 ' + wonL(mm[k].o) + '"></i><i class="n" style="height:' + Math.round(mm[k].i / mx * 100) + '%" title="받음 ' + wonL(mm[k].i) + '"></i></div><span class="ml num">' + k.slice(2).replace('-', '.') + '</span></div>'; }).join('')
      + '</div><div class="dleg"><span><i class="dt o"></i>보낸 경조사비</span><span><i class="dt n"></i>받은 경조사비</span></div>' + (unkN ? '<p class="sub" style="margin-top:8px">날짜 모름 ' + unkN + '건은 월별 그래프에서 빠져 있습니다.</p>' : '') + '</div>';
    function hb(title, map, lab) {
      var arr = Object.keys(map).map(function (k) { return [k, map[k]]; }).sort(function (a, b) { return b[1].o + b[1].i - a[1].o - a[1].i; }).slice(0, 8), m2 = Math.max.apply(null, arr.map(function (x) { return x[1].o + x[1].i; }).concat([1]));
      return '<div class="card"><h3 class="dhd">' + title + '</h3>' + arr.map(function (x) { var t = x[1].o + x[1].i; return '<div class="hb"><span class="hl">' + esc(lab(x[0])) + '</span><div class="ht"><i class="o" style="width:' + Math.round(x[1].o / m2 * 100) + '%"></i><i class="n" style="width:' + Math.round(x[1].i / m2 * 100) + '%"></i></div><span class="hv num">' + won(t) + '</span></div>'; }).join('') + '<div class="dleg"><span><i class="dt o"></i>보냄</span><span><i class="dt n"></i>받음</span></div></div>';
    }
    var bk = {}, br = {};
    rows.forEach(function (r) { var k = KO.kindOf(r); bk[k] = bk[k] || { o: 0, i: 0 }; bk[k][r.direction === 'out' ? 'o' : 'i'] += r.amount; br[r.relation] = br[r.relation] || { o: 0, i: 0 }; br[r.relation][r.direction === 'out' ? 'o' : 'i'] += r.amount; });
    h += hb('경조사 종류별', bk, function (k) { return k; }) + hb('관계별', br, function (k) { return KO.rel(k); });
    var pm = {}; rows.forEach(function (r) { var k = D.key(r.person); pm[k] = pm[k] || { name: r.person, o: 0, i: 0 }; pm[k][r.direction === 'out' ? 'o' : 'i'] += r.amount; });
    var pl = Object.keys(pm).map(function (k) { return pm[k]; });
    function top(title, key, empty) {
      var a = pl.filter(function (p) { return p[key] > 0; }).sort(function (x, y) { return y[key] - x[key]; }).slice(0, 5);
      return '<div class="card"><h3 class="dhd">' + title + '</h3>' + (a.length ? a.map(function (p, n) { return '<div class="tp"><span class="rk num">' + (n + 1) + '</span><b>' + esc(p.name) + '</b><span class="num">' + won(p[key]) + '</span></div>'; }).join('') : '<p class="sub">' + empty + '</p>') + '</div>';
    }
    h += top('보낸 경조사비 많은 순 TOP 5', 'o', '보낸 기록이 없습니다.') + top('받은 경조사비 많은 순 TOP 5', 'i', '받은 기록이 없습니다.');
    var pend = pl.filter(function (p) { return p.i - p.o > 0; }).sort(function (x, y) { return (y.i - y.o) - (x.i - x.o); });
    h += '<div class="card"><h3 class="dhd">아직 돌려드리지 못한 경조사비 <span class="muted">(받은 게 더 많은 분 ' + pend.length + '명 · 합계 ' + won(pend.reduce(function (t, p) { return t + p.i - p.o; }, 0)) + ')</span></h3>'
      + (pend.length ? pend.slice(0, 5).map(function (p) { return '<div class="tp"><b>' + esc(p.name) + '</b><span class="num">' + won(p.i - p.o) + '</span></div>'; }).join('') + (pend.length > 5 ? '<p class="sub">외 ' + (pend.length - 5) + '명 — 「관리 → 사람별 정리」에서 전체를 볼 수 있습니다.</p>' : '') : '<p class="sub">모두 서로 균형입니다.</p>') + '</div>';
    h += '<div class="card" data-ds-ins="envelope"></div>';   /* 기록 조합 분석(2026-11-16, envelope/insight.js) */
    return h;
  }

  /* ---------- 준비 (경조사비 참고) ---------- */
  function viewPrep() {
    var P = S.prep, a = D.advise(S.rows, P), p = people();
    var h = '<div class="card"><h2>경조사비 기록하기</h2><p class="sub">경조사가 있을 때마다 바로 남겨 두시길 바랍니다. 이름과 금액만 적으면 됩니다.</p><div class="row" style="gap:8px"><button class="btn pri" data-act="recout" style="flex:1">보낸 경조사비 기록</button><button class="btn" data-act="recin" style="flex:1">받은 경조사비 기록</button></div></div>'
      + '<div class="card"><h2>경조사비 참고</h2><p class="sub">갈 곳의 종류와 관계를 고르면, 내 기록과 받은 경조사비를 바탕으로 금액을 알려 드립니다.</p>'
      + '<div class="fld"><label>구분</label><select class="sel" id="pr-kind">' + opts(D.KINDS, P.kind) + '</select></div>'
      + '<div class="fld"><label>관계</label><select class="sel" id="pr-rel">' + opts(D.RELS, P.relation) + '</select></div>'
      + '<div class="fld"><label>이름 (기록에 있는 분이면 더 정확합니다)</label><input class="in" id="pr-person" list="pr-people" maxlength="30" value="' + esc(P.person) + '" placeholder="예: 김민준" autocomplete="off"><datalist id="pr-people">' + p.slice(0, 200).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div></div>';
    h += '<div class="card res"><div class="l">참고 금액</div><div class="big num">' + won(a.suggest) + '</div><p class="sub">' + esc(a.basis) + '</p>'
      + '<div class="ins2">'
      + (a.back ? '<div><span>이분이 보내 주신 경조사비</span><b class="num">' + won(a.back.amount) + '</b><em>' + esc(KO.kindOf(a.back)) + ' · ' + a.back.date + '</em></div>' : '')
      + (a.last ? '<div><span>내가 마지막으로 보낸 경조사비</span><b class="num">' + won(a.last.amount) + '</b><em>' + esc(KO.kindOf(a.last)) + ' · ' + a.last.date + '</em></div>' : '')
      + (a.mine ? '<div><span>내 기록 (같은 구분·관계 ' + a.mine.n + '건)</span><b class="num">' + won(a.mine.med) + '</b><em>중간값 · ' + won(a.mine.min) + ' ~ ' + won(a.mine.max) + '</em></div>' : '')
      + '<div><span>일반적으로 많이 쓰이는 범위</span><b class="num">' + won(a.guide.lo) + (a.guide.hi !== a.guide.lo ? ' ~ ' + won(a.guide.hi) : '') + '</b><em>참고용 · 공식 기준 아님</em></div></div>'
      + '<p class="sub" style="margin-top:10px">식사 여부·거리·친밀도·지역과 나이에 따라 달라질 수 있습니다. 최종 금액은 상황에 맞게 정해 주시길 바랍니다.</p>'
      + '<div class="row" style="margin-top:10px"><button class="btn pri" data-act="prepadd">이 금액으로 기록 추가</button></div></div>';
    return h;
  }

  /* ---------- 불러오기 ---------- */
  function viewImp() {
    if (S.imp) return viewPreview();
    return '<div class="card"><h2>한 번에 불러오기</h2><p class="sub">엑셀이나 장부에 적어 둔 기록을 옮겨 와 주시길 바랍니다. 아래 세 가지 중 편한 방법을 고르면 됩니다. 어느 방법이든 등록하기 전에 미리보기로 확인할 수 있고, 오류가 있는 줄은 따로 알려 드립니다.</p></div>'
      + '<div class="card"><h2>① 엑셀에서 복사해서 붙여넣기 <span class="pill">가장 쉬움</span></h2><p class="sub">엑셀·구글 시트에서 표를 드래그해 복사(Ctrl+C)한 뒤 아래에 붙여넣으시길 바랍니다. 첫 줄이 제목이면 자동으로 알아봅니다.</p><textarea class="in ta" id="im-paste" rows="5" placeholder="날짜 / 구분 / 이름 / 관계 / 금액 …"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" data-act="readpaste">읽어서 미리보기</button></div></div>'
      + '<div class="card"><h2>② CSV 파일로 불러오기 <span class="pill">개인정보가 걱정될 때</span></h2><p class="sub">파일은 <b>내 기기 안에서만 읽습니다</b>(AI나 외부 서버로 보내지 않습니다). 엑셀에서 「다른 이름으로 저장 → CSV」로 저장한 파일을 고르시길 바랍니다. 양식이 필요하면 샘플을 받아 채우시길 바랍니다.</p><div class="row"><button class="btn" data-act="tpl">CSV 양식 받기</button><label class="btn pri filebtn">CSV 파일 선택<input type="file" id="im-file" accept=".csv,.tsv,.txt,text/csv" hidden></label></div></div>'
      + '<div class="card"><h2>③ AI로 정리해서 불러오기</h2><p class="sub">표가 복잡하거나 형식이 제각각일 때 쓰시길 바랍니다. 아래 안내문과 내 자료를 <b>내가 직접</b> 원하는 AI에 붙여넣고, 나온 JSON 결과를 가져오면 됩니다. DATASMITH가 AI에 자료를 대신 보내지는 않습니다. 붙여 넣은 자료는 그 AI 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다.</p>'
      + '<div class="warn">⚠ 장부에는 <b>다른 사람(경조사 상대)의 정보</b>가 들어 있습니다. AI에 넣기 전에 <b>이름은 가명·이니셜로 바꾸고, 연락처·계좌·주소는 꼭 지워</b> 주시길 바랍니다. 번거롭다면 AI 없이 ①이나 ② 방법을 쓰시길 바랍니다.</div>'
      + '<div class="row"><button class="btn" data-act="aiprompt">1. 안내문 복사하기</button></div>'
      + '<textarea class="in ta" id="im-json" rows="5" placeholder="2. AI가 준 결과(JSON)를 여기에 붙여넣으시길 바랍니다" style="margin-top:8px"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" data-act="readjson">3. 읽어서 미리보기</button></div></div>'
      + '<div class="card"><p class="sub">엑셀 파일(.xlsx)은 바로 읽지 못합니다. ①번처럼 복사해 붙여넣거나, 엑셀에서 CSV로 저장해 주시길 바랍니다. 한 번에 5,000건까지 불러올 수 있습니다.</p></div>';
  }
  function prepareImport(res, source) {
    if (res.error) return toast(res.error, true);
    if (!res.items.length) return toast('읽을 수 있는 줄이 없습니다. 내용을 다시 확인해 주시길 바랍니다.', true);
    var exist = {}; S.rows.forEach(function (r) { exist[D.dupKey(r)] = 1; }); var seen = {};
    res.items.forEach(function (it) { if (it.errors.length) return; var k = D.dupKey(it.entry); it.dup = !!(exist[k] || seen[k]); seen[k] = 1; });
    S.imp = { items: res.items, source: source, skipDup: true, header: res.header, unknown: res.unknown || [] }; render(); window.scrollTo(0, 0);
  }
  function viewPreview() {
    var I = S.imp, ok = I.items.filter(function (x) { return !x.errors.length; }), bad = I.items.length - ok.length, dup = ok.filter(function (x) { return x.dup; }).length, go = ok.length - (I.skipDup ? dup : 0);
    var unkN = ok.filter(function (x) { return x.entry.unk; }).length;
    var h = (unkN ? '<div class="card tint"><b>날짜가 비어 있는 ' + unkN + '건은 「날짜 모름」으로 저장됩니다.</b><p class="sub" style="margin:6px 0 0">월별 분류·분석이 정확하지 않을 수 있습니다. 날짜를 알게 되면 엑셀에서 채워 다시 올리거나, 나중에 기록을 눌러 고치시길 바랍니다.</p></div>' : '') + '<div class="card"><h2>미리보기</h2><p class="sub">총 ' + I.items.length + '줄 중 <b>등록 가능 ' + ok.length + '</b> · 중복 의심 ' + dup + ' · 오류 ' + bad + '. 아직 저장되지 않았습니다.</p>'
      + (I.unknown.length ? '<div class="warn">읽지 못해 건너뛴 열: ' + esc(I.unknown.join(', ')) + '</div>' : '')
      + '<label class="chk"><input type="checkbox" id="im-skip"' + (I.skipDup ? ' checked' : '') + '><span>중복 의심(같은 날짜·이름·금액·방향)은 건너뛰기<em>이미 있는 기록과 같으면 중복으로 봅니다</em></span></label>'
      + '<div class="row" style="margin-top:12px"><button class="btn" data-act="impcancel">취소</button><button class="btn pri" data-act="impgo"' + (go ? '' : ' disabled') + '>' + go + '건 등록</button></div></div>';
    h += '<div class="card" style="overflow:auto"><table class="tbl pv"><thead><tr><th>줄</th><th>날짜</th><th>방향</th><th>구분</th><th>이름</th><th>관계</th><th>금액</th><th>상태</th></tr></thead><tbody>' + I.items.slice(0, 200).map(function (x) {
      var e = x.entry; return '<tr class="' + (x.errors.length ? 'bad' : x.dup ? 'dup' : '') + '"><td>' + x.line + '</td><td>' + (e.unk ? '<span class="nab">날짜 모름</span>' : esc(e.date || '—')) + '</td><td>' + esc(KO.dir(e.direction)) + '</td><td>' + esc(KO.kindOf(e)) + '</td><td>' + esc(e.person) + '</td><td>' + esc(KO.rel(e.relation)) + '</td><td class="num">' + wonL(e.amount) + '</td><td>' + (x.errors.length ? '⚠ ' + esc(x.errors.join(', ')) : x.dup ? '중복 의심' : x.warns.length ? '확인 · ' + esc(x.warns.join(', ')) : '정상') + '</td></tr>';
    }).join('') + '</tbody></table>' + (I.items.length > 200 ? '<p class="sub">처음 200줄만 보여 드립니다. 나머지도 같은 방식으로 등록됩니다.</p>' : '') + '</div>';
    return h;
  }
  function importGo() {
    var I = S.imp; var list = I.items.filter(function (x) { return !x.errors.length && !(I.skipDup && x.dup); }); if (!list.length) return;
    var masked = 0, rows = list.map(function (x) { var e = x.entry, g = guard([e.person, e.memo]); if (g.ok) { if (g.masked.length) masked++; e = Object.assign({}, e, { person: g.values[0] || e.person, memo: g.values[1] }); } return dbFields(e); }), jobs = [], done = 0;
    var btn = document.querySelector('[data-act="impgo"]'); if (btn) { btn.disabled = true; btn.textContent = '등록 중…'; }
    (function next(i) {
      if (i >= rows.length) { S.imp = null; S.tab = 'book'; return loadAll().then(function () { render(); toast(done + '건을 등록했습니다 · 고칠 게 있으면 「선택」→「일괄 수정」' + (masked ? ' (연락처 등 개인정보 ' + masked + '건은 가림 처리)' : '')); }); }
      return S.sb.from(TABLE).insert(rows.slice(i, i + 200)).then(function (x) { if (x.error) throw x.error; done += Math.min(200, rows.length - i); return next(i + 200); });
    })(0).catch(function (e) { toast((done ? done + '건까지 등록 후 ' : '') + '멈췄습니다 — ' + errMsg(e), true); loadAll().then(render); });
  }
  function readFile(f) {
    if (!f) return; if (/\.xlsx?$/i.test(f.name)) return toast('엑셀 파일은 바로 읽지 못합니다. 엑셀에서 CSV로 저장하거나, 셀을 복사해서 붙여넣어 주시길 바랍니다.', true);
    if (f.size > 5 * 1024 * 1024) return toast('파일은 5MB 이하여야 합니다', true);
    var r = new FileReader(); r.onload = function () {
      var buf = r.result, text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { try { text = new TextDecoder('euc-kr').decode(buf); } catch (e2) { return toast('파일 글자 형식을 읽지 못했습니다. UTF-8 CSV로 저장해 주시길 바랍니다.', true); } }
      prepareImport(D.parseTable(text), 'csv');
    }; r.readAsArrayBuffer(f);
  }

  /* ---------- 설정 ---------- */
  function viewSet() {
    /* 「백업 · 복원」 카드는 뺐습니다(내 계정의 통합 백업에 같은 내용이 들어갑니다, 2026-11-12 대표 지시) */
    return '<div class="card"><h2>전체 삭제</h2><p class="sub">경조사 기록이 모두 삭제됩니다. 삭제하면 <b>되돌릴 수 없습니다.</b> 먼저 내 계정의 「통합 백업」으로 내려받으시길 바랍니다.</p><button class="btn dng" data-act="delall">전체 삭제</button></div>'
      + '<div class="card"><h2>개인정보 안내</h2><p class="sub">이 서비스에는 지인의 이름처럼 <b>다른 사람의 정보</b>가 들어갑니다. 경조사에 필요한 이름·관계·금액·날짜를 기록하고, 연락처·계좌번호는 「관리 → 주소록」에 보관할 수 있습니다(장부 메모에 적으면 자동으로 가려집니다). 이 정보는 내 계정에만 저장되고, 지인에게 연락하거나 정보를 보내는 기능은 없습니다. 주민등록번호는 저장되지 않습니다. 자세한 내용은 <a href="/policies/privacy.html">개인정보 처리방침</a>에서 확인해 주시길 바랍니다.</p></div>';
  }
  function backupObj() { return { app: 'datasmith-envelope', version: 1, exported_at: new Date().toISOString().slice(0, 19), entries: S.rows.map(function (r) { var o = Object.assign({}, r); delete o.user_id; return o; }) }; }
  function restore(f) {
    if (!f) return; var r = new FileReader(); r.onload = function () {
      var o; try { o = JSON.parse(r.result); } catch (e) { return toast('백업 파일을 읽지 못했습니다. 파일을 확인하고 다시 골라 주시길 바랍니다', true); }
      if (!o || o.app !== 'datasmith-envelope' || !Array.isArray(o.entries)) return toast('Envelope 백업 파일이 아닙니다. 파일을 다시 확인해 주시길 바랍니다', true);
      confirmDlg('백업 복원', '백업에 있는 <b>' + o.entries.length + '건</b>을 불러옵니다. 같은 기록은 백업 내용으로 덮어쓰고, 지금 기록은 지우지 않습니다.', '복원').then(function (ok) {
        if (!ok) return; S.sb.rpc('envelope_import', { p_json: o }).then(function (x) { if (x.error) throw x.error; return loadAll(); }).then(function () { render(); toast('복원했습니다'); }).catch(function (e) { toast('복원하지 못했습니다 — ' + errMsg(e), true); });
      });
    }; r.readAsText(f);
  }
  function delAll() {
    if (!S.rows.length) return toast('삭제할 기록이 없습니다');
    confirmDlg('전체 삭제', '<b>' + S.rows.length + '건</b>을 모두 삭제합니다. 삭제하면 되돌릴 수 없습니다.', '다음', true).then(function (a) {
      if (!a) return; return confirmDlg('한 번 더 확인', '정말 경조사 기록을 모두 삭제하시겠습니까?', '전체 삭제', true, '<label class="chk"><input type="checkbox" data-f="bk" checked><span>삭제 전에 CSV 백업 저장</span></label>').then(function (v) {
        if (!v) return; if (v.bk) download('경조사_전체_백업_' + D.today() + '.csv', D.toCsv(S.rows), 'text/csv;charset=utf-8');
        S.sb.from(TABLE).delete().eq('user_id', S.uid).then(function (x) { if (x.error) throw x.error; S.rows = []; S.sel = {}; render(); toast('모두 삭제했습니다'); }).catch(function (e) { toast('삭제하지 못했습니다 — ' + errMsg(e), true); });
      });
    });
  }

  /* ---------- 이벤트 ---------- */
  var ACT = {
    tab: function (b) { S.tab = b.getAttribute('data-v'); S.selecting = false; S.sel = {}; render(); },
    dir: function (b) { S.dir = b.getAttribute('data-v'); S.limit = PAGE; render(); },
    /* 보고서의 수치를 누르면 장부에서 그 조건으로 걸러 보여 줍니다(서비스 공통 규칙, 2026-11-12 대표 지시) */
    kgo: function (b) {
      var v = b.getAttribute('data-v'), fromDash = S.tab === 'dash';
      S.dir = v; if (fromDash && S.dy && S.dy !== 'all') S.year = S.dy; S.tab = 'book'; S.limit = PAGE; S.selecting = false; S.sel = {}; render();
      /* 숫자를 누른 뒤 무엇이 바뀌었는지 바로 보이게: 걸러진 목록으로 화면을 옮기고 한 줄로 알려 줍니다(2026-11-12: 위쪽만 깜빡이고 목록은 아래라 안 보였음) */
      setTimeout(function () { var l = document.getElementById('kp') || document.getElementById('lst'); if (l && l.scrollIntoView) { try { l.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { l.scrollIntoView(); } } }, 60);
      var n = filtered().length; toast(v === 'out' ? '보낸 경조사비 ' + n + '건만 보여 드립니다' : v === 'in' ? '받은 경조사비 ' + n + '건만 보여 드립니다' : '전체 ' + n + '건을 보여 드립니다');
    },
    add: function () { var P = S.prep; openEntry({ direction: 'out', kind: 'wedding', event_date: D.today(), person: '', relation: 'friend', amount: 0, gift: 'cash', attended: true, memo: '' }); },
    selmode: function () { S.selecting = !S.selecting; S.sel = {}; render(); },
    selall: function () { filtered().forEach(function (r) { S.sel[r.id] = true; }); drawList(); },
    selnone: function () { S.sel = {}; drawList(); },
    more: function () { S.limit += PAGE; drawList(); },
    view: function (b) { S.view = b.getAttribute('data-v'); try { localStorage.setItem('envelope.view', S.view); } catch (e) {} S.limit = PAGE; render(); },
    gtoggle: function (b) { var k = b.getAttribute('data-k'); S.gopen[k] = !S.gopen[k]; drawList(); },
    gsel: function (b) { var k = b.getAttribute('data-k'), rs = S.rows.filter(function (r) { return gk(r) === k; }), all = rs.every(function (r) { return S.sel[r.id]; }); rs.forEach(function (r) { S.sel[r.id] = !all; }); drawList(); },
    repay: function (b) { var r = byId(b.getAttribute('data-id')); if (!r) return; openEntry({ direction: 'out', kind: r.kind, kind_label: r.kind_label || null, event_date: D.today(), person: r.person, relation: r.relation, amount: r.amount || 0, gift: 'cash', attended: true, memo: '' }); },
    dyear: function (b) { S.dy = b.getAttribute('data-v'); render(); },
    ent: function (b) { var r = byId(b.getAttribute('data-id')); if (!r) return; if (S.selecting) { S.sel[r.id] = !S.sel[r.id]; drawList(); return; } openEntry(r); },
    bedit: bulkEdit, bdel: bulkDelete, undo: undoDelete,
    person: function (b) { openPerson(b.getAttribute('data-k')); },
    addplan: function () { var d = new Date(); d.setDate(d.getDate() + 14); openEntry({ direction: 'out', kind: 'wedding', event_date: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), person: '', relation: 'friend', amount: 0, gift: 'cash', attended: true, memo: '' }); },
    recout: function () { openEntry({ direction: 'out', kind: 'wedding', event_date: D.today(), person: '', relation: 'friend', amount: 0, gift: 'cash', attended: true, memo: '' }); },
    recin: function () { openEntry({ direction: 'in', kind: 'wedding', event_date: D.today(), person: '', relation: 'friend', amount: 0, gift: 'cash', attended: true, memo: '' }); },
    prepadd: function () { var P = S.prep, a = D.advise(S.rows, P); openEntry({ direction: 'out', kind: P.kind, event_date: D.today(), person: P.person, relation: P.relation, amount: a.suggest, gift: 'cash', attended: true, memo: '' }); },
    readpaste: function () { var t = $('im-paste'); if (!t || !t.value.trim()) return toast('붙여넣은 내용이 없습니다', true); prepareImport(D.parseTable(t.value), 'paste'); },
    readjson: function () { var t = $('im-json'); if (!t || !t.value.trim()) return toast('AI 결과를 붙여넣어 주시길 바랍니다', true); prepareImport(D.parseJsonText(t.value), 'ai'); },
    tpl: function () { download('경조사_불러오기_양식.csv', D.TEMPLATE, 'text/csv;charset=utf-8'); },
    aiprompt: function () { sheet('<h2>AI 안내문</h2><p>아래 내용을 전부 복사해 쓰려는 AI 대화창에 붙여넣고, <b>마지막 줄을 내 자료로 바꿔</b> 보내시길 바랍니다. 이름은 가명·이니셜로 바꾸고, 연락처·계좌·주소는 지운 뒤 붙여넣는 걸 권합니다.</p><textarea class="in ta" id="aip" rows="12" readonly>' + esc(D.AI_PROMPT) + '</textarea><div class="row" style="margin-top:10px"><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-copy="#aip">복사</button></div>'); },
    impcancel: function () { S.imp = null; render(); },
    impgo: importGo,
    bexp: function () { download('datasmith-envelope-backup-' + D.today() + '.json', JSON.stringify(backupObj(), null, 1), 'application/json'); },
    csvexp: function () { download('경조사_장부_' + D.today() + '.csv', D.toCsv(S.rows), 'text/csv;charset=utf-8'); },
    delall: delAll, reload: function () { location.reload(); }
  };
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b || !root().contains(b) && b.parentNode.id !== 'toast') { return; } var f = ACT[b.getAttribute('data-act')]; if (f) f(b);
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.tagName === 'SELECT' && t.getAttribute('data-f') === 'gift') { var gw = document.getElementById('gl-wrap'); if (gw) { gw.hidden = t.value !== 'etc'; if (t.value === 'etc') { var gi = gw.querySelector('input'); if (gi && !('ontouchstart' in window)) gi.focus(); } } return; }
      if (t.tagName === 'SELECT' && t.getAttribute('data-f') === 'kind') { var w = document.getElementById('kl-wrap'); if (w) { w.hidden = t.value !== 'etc'; if (t.value === 'etc') { var li = w.querySelector('input'); if (li && !('ontouchstart' in window)) li.focus(); } } return; }
      if (t.getAttribute && t.getAttribute('data-f') === 'dunk') { var sh = t.closest('.sheet'), di = sh && sh.querySelector('[data-f="date"]'); if (di) { di.disabled = t.checked; if (t.checked) di.value = ''; } }
      if (t.id === 'f-year') { S.year = t.value; S.limit = PAGE; drawList(); } else if (t.id === 'f-kind') { S.kind = t.value; S.limit = PAGE; drawList(); }
      else if (t.id === 'f-rel' || t.id === 'f-gift' || t.id === 'f-att' || t.id === 'f-inv') { S[t.id.slice(2)] = t.value; S.limit = PAGE; drawList(); }
      else if (t.id === 'f-sort') { S.sort = t.value; S.limit = PAGE; drawList(); }
      else if (t.id === 'pr-kind') { S.prep.kind = t.value; render(); } else if (t.id === 'pr-rel') { S.prep.relation = t.value; render(); }
      else if (t.id === 'im-skip') { S.imp.skipDup = t.checked; render(); }
      else if (t.id === 'im-file') { readFile(t.files && t.files[0]); t.value = ''; } else if (t.id === 'bk-file') { restore(t.files && t.files[0]); t.value = ''; }
      else if (t.id === 'pr-person') { S.prep.person = t.value.trim(); var m = S.rows.filter(function (r) { return D.key(r.person) === D.key(t.value) && r.relation; })[0]; if (m) S.prep.relation = m.relation; render(); }
    });
    var tm; document.addEventListener('input', function (e) {
      var t = e.target; if (t.id === 'f-q') { S.q = t.value; S.limit = PAGE; clearTimeout(tm); tm = setTimeout(drawList, 150); } else if (t.id === 'pq') { S.pq = t.value; clearTimeout(tm); tm = setTimeout(drawPeople, 150); }
    });
  }
  /* 검색창 하나만 보이고, 누르면 아래로 조건이 펼쳐집니다. 바깥을 누르면 접혀요(v3.14.3). */
  function ftOpen(o) { S.fOpen = !!o; var c = document.getElementById('ftc'), b = document.getElementById('ft-tog'); if (c) c.classList.toggle('open', S.fOpen); if (b) b.setAttribute('aria-expanded', S.fOpen ? 'true' : 'false'); }
  document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'f-q') ftOpen(true); });
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var fib = t.closest('.fi-b'); if (fib) { e.preventDefault(); e.stopPropagation(); var host = fib.closest('.chk,.fld'), tip = host && host.querySelector('em,.fi-t'); if (tip) { tip.hidden = !tip.hidden; fib.setAttribute('aria-expanded', String(!tip.hidden)); } return; }
    var gfb = t.closest('[data-gf]'); if (gfb) { S.gift = gfb.getAttribute('data-gf'); S.limit = PAGE; var gw2 = document.getElementById('ft-gift'); if (gw2) gw2.innerHTML = giftChips(); drawList(); return; }
    if (t.closest('#ft-tog')) { ftOpen(!S.fOpen); return; }
    if (S.fOpen && !t.closest('#ftc')) ftOpen(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.fOpen) ftOpen(false); });
  var _render = render; render = function () { _render(); if (S.tab === 'people') drawPeople(); };
  function fail(e) { console.error(e); if (isMissing(e)) { S.missing = true; return render(); } draw('<div class="card"><h2>불러오지 못했습니다</h2><p class="sub">' + esc(errMsg(e)) + '</p><button class="btn pri" data-act="reload">다시 시도</button></div>'); }
  function init() {
    draw('<div class="skel" style="padding:60px 0;text-align:center;color:#9A9994">불러오는 중…</div>');
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    /* 관계 「학교」: SQL 1041 실행 전에는 DB 가 거부하므로 「친구」로 저장하고 한 번 안내 (실행 후에는 그대로 저장) */
    S.noSchool = true; try { Promise.resolve(S.sb.rpc('envelope_has_school')).then(function (r) { S.noSchool = !!(r && r.error); }, function () {}); } catch (e) {}
    if (!S.sb.__envRel) {
      S.sb.__envRel = true; var ofrom = S.sb.from.bind(S.sb), told = false;
      var fx = function (v) { if (!S.noSchool || !v) return v; var hit = false, m = function (o) { if (o && o.relation === 'school') { hit = true; return Object.assign({}, o, { relation: 'friend' }); } return o; }; var out = Array.isArray(v) ? v.map(m) : m(v); if (hit && !told) { told = true; setTimeout(function () { toast('「학교」는 아직 준비 중이라 「친구」로 저장했습니다. 준비되면 학교로 바꿀 수 있습니다.'); }, 300); } return out; };
      S.sb.from = function (t) { var q = ofrom(t); if (t !== 'envelope_entries' && t !== 'envelope_contacts') return q; var oi = q.insert.bind(q), ou = q.update.bind(q); q.insert = function (v, o) { return oi(fx(v), o); }; q.update = function (v, o) { return ou(fx(v), o); }; return q; };
    }
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname)); return; }
      S.uid = s.user.id; try { S.sb.from(TABLE).select('kind_label').limit(1).then(function (x) { if (x && x.error) S.noLabel = true; }); S.sb.from(TABLE).select('invited').limit(1).then(function (x) { if (x && x.error) S.noInv = true; }); } catch (e) {} return loadAll().then(render);
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); init(); });
  window.ENVELOPE_CORE = { S: S, ACT: ACT, sheet: sheet, confirmDlg: confirmDlg, toast: toast, esc: esc, download: download, opts: opts, render: function () { render(); }, errMsg: errMsg, isMissing: isMissing };
})();
