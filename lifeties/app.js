/* Envelope — 경조사 장부 (보낸 경조사비 · 받은 경조사비)
   · 모든 기록은 본인 계정에만 저장되며(RLS) 다른 이용자에게 공개되지 않습니다.
   · AI·외부 API 를 자동으로 호출하지 않습니다. "AI로 변환"은 이용자가 직접 복사·붙여넣는 방식입니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var MAIL = '<a href="mailto:admin@datasmith.co.kr?subject=%5BC%2FC%20%EB%AC%B8%EC%9D%98%5D&body=C%2FC%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀</a>';
  var D = window.ENVELOPE_DATA, KO = D.KO, TABLE = 'lifeties_entries', PAGE = 150;
  var S = { fx: {}, mopen: {}, calV: (function () { try { return localStorage.getItem('lifeties.calv') === 'list' ? 'list' : 'cal'; } catch (e) { return 'cal'; } })(), dy: 'all', view: 'list', dopen: {}, sort: 'date_desc', gopen: {}, sb: null, uid: null, rows: [], tab: 'book', year: 'all', kind: 'all', rel: 'all', gift: 'all', att: 'all', inv: 'all', dir: 'all', q: '', selecting: false, sel: {}, limit: PAGE, missing: false, imp: null, pq: '', prep: { kind: 'wedding', relation: 'friend', person: '', attended: true }, undo: null };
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
  function wonC(n) { n = +n || 0; var a = Math.abs(n); if (a < 1000000) return won(n); return (n < 0 ? '−' : '') + Math.round(a / 10000).toLocaleString('ko-KR') + '만원'; }
  function wonL(n) { return (+n || 0).toLocaleString('ko-KR') + '원'; }
  function md(d) { if (d === D.UNK) return '날짜 모름'; var p = String(d).split('-'); return (+p[1]) + '.' + (+p[2]); }
  function ymL(d) { if (d === D.UNK) return '날짜 모름'; var p = String(d).split('-'); return p[0] + '년 ' + (+p[1]) + '월'; }
  function isMissing(err) { var m = String(err && (err.message || err.code) || ''); return /42P01|PGRST20[45]|does not exist|schema cache|Could not find/i.test(m); }
  function errMsg(e) { var m = String(e && (e.message || e) || ''); if (/envelope_limit_reached/.test(m)) return '기록은 5,000건까지 저장할 수 있습니다. 오래된 기록을 백업한 뒤 정리해 주세요.'; if (/quota_exceeded/.test(m)) return '저장 공간이 가득 찼습니다. 내 계정 > 저장 용량을 확인해 주세요.'; if (/download_limit/.test(m)) return '잠시 후 다시 시도해 주세요.'; return m || '처리하지 못했습니다. 잠시 뒤에 다시 해 주세요'; }
  function toast(t, err, act) {
    var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.className = err ? 'err' : ''; e.innerHTML = '<span>' + esc(t) + '</span>' + (act ? '<button type="button" class="tact" data-act="' + act[0] + '">' + esc(act[1]) + '</button>' : ''); e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, act ? 12000 : (err ? 4500 : 2400));
  }
  function root() { return $('app'); }
  function draw(h) { root().innerHTML = (S.demo ? '<div class="demobar"><span>둘러보기 모드 · 샘플 기록입니다. 저장되지 않습니다</span><button type="button" data-act="demoexit">나가기</button></div>' : '') + h; }
  /* 로그인 전 첫 화면: 로그인 또는 코드로 둘러보기 */
  function landing(msg) {
    draw('<div class="head hero"><div class="grow"><div class="tag"><span class="ltlogo"><img src="/lifeties/logo.png" alt="Lifeties" width="104" height="22"></span></div></div><p class="ltag">마음을 주고받은 기록,<br>한 곳에 차분히 모아 두세요</p></div>'
      + '<div class="card"><h2>코드로 둘러보기</h2><p class="sub">받은 코드를 입력하면 로그인 없이 샘플 기록으로 화면을 둘러볼 수 있습니다. 아무것도 저장되지 않습니다.</p>'
      + '<div class="fld"><label for="lt-code">코드</label><input class="in" id="lt-code" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>'
      + '<p class="sub" id="lt-msg" role="status" style="color:var(--err);min-height:1.2em">' + (msg || '') + '</p>'
      + '<button type="button" class="btn pri" style="width:100%" data-act="democode">둘러보기</button></div>'
      + coInfo());
  }
  function startDemo() { S.demo = true; S.sb = window.LIFETIES_DEMO.client(); S.uid = 'demo'; S.missing = false; S.tab = 'book'; return loadAll().then(render); }
  function download(name, text, type) { var b = new Blob([text], { type: type || 'text/plain;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function guard(list) { return window.DS_GUARD ? window.DS_GUARD.screen(list) : { ok: true, values: list, masked: [], message: '' }; }

  /* 예정: 오늘 이후 날짜의 기록(「날짜 모름」 제외). 새 컬럼 없이 날짜로만 판단합니다 */
  function isPlanned(r) { return !!r && r.event_date !== D.UNK && r.event_date > D.today(); }
  function dayDiff(d) { var a = String(d).split('-'), b = D.today().split('-'); return Math.round((Date.UTC(+a[0], +a[1] - 1, +a[2]) - Date.UTC(+b[0], +b[1] - 1, +b[2])) / 864e5); }
  function dLabel(n) { return n <= 0 ? '오늘' : n === 1 ? '내일' : 'D-' + n; }
  /* 돌려드리지 못한 경조사비(오늘 이전 기록 기준, 받은 − 보낸 > 0)를 사람별로 — 서버 답례 알림과 같은 기준 */
  function owedMap() {
    var t = D.today(), m = {}; S.rows.forEach(function (r) { if (r.event_date >= t) return; var k = D.key(r.person); m[k] = (m[k] || 0) + (r.direction === 'in' ? r.amount : -r.amount); });
    return m;
  }
  function manwon(n) { n = +n || 0; return n >= 10000 ? Math.floor(n / 10000) + '만' + (n % 10000 ? ' ' + (n % 10000).toLocaleString('ko-KR') : '') + '원' : n.toLocaleString('ko-KR') + '원'; }
  /* 다가오는 경조사: 보낼 일정 중 오늘~30일 이내 */
  /* v3.13.0 홈 두 카드: 곧 다가오는 일정 · 이달에 전한 마음 */
  function homeHtml() {
    var t = D.today(), ym = t.slice(0, 7);
    var nx = S.rows.filter(function (r) { return r.direction === 'out' && r.event_date !== D.UNK && r.event_date >= t; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : a.event_date > b.event_date ? 1 : 0; })[0];
    var sum = 0, cnt = 0; S.rows.forEach(function (r) { if (r.direction === 'out' && r.event_date !== D.UNK && String(r.event_date).slice(0, 7) === ym && !isPlanned(r)) { sum += r.amount; cnt++; } });
    var a = nx
      ? '<div class="l">곧 다가오는 일정</div><div class="v"><span class="ud num' + (dayDiff(nx.event_date) <= 1 ? ' urg' : '') + '">' + dLabel(dayDiff(nx.event_date)) + '</span> ' + esc(nx.person) + '님의 ' + esc(KO.kindOf(nx)) + '</div><div class="s">' + md(nx.event_date) + '</div><button type="button" class="btn sm" data-act="send" data-id="' + nx.id + '">송금하러 가기</button>'
      : '<div class="l">곧 다가오는 일정</div><div class="v">예정된 일정이 없습니다</div><div class="s">청첩장을 받았다면 미리 적어 두세요</div><button type="button" class="btn sm" data-act="addplan">기록하러 가기</button>';
    var b = '<div class="l">이달에 전한 마음</div><div class="v num" title="' + wonL(sum) + '">' + wonC(sum) + '</div><div class="s">' + cnt + '건</div><button type="button" class="btn sm" data-act="hmlist">내역 확인하기</button>';
    return '<div class="hm2"><div class="card hmc">' + a + '</div><div class="card hmc">' + b + '</div></div>';
  }
  /* 캘린더에 추가 — 이용자가 직접 누를 때만 열립니다. 구글·아웃룩은 일정 추가 화면으로 이동, 그 밖의 캘린더(애플·네이버 등)는 .ics 파일로 */
  function calList() { var t = D.today(); return S.rows.filter(function (r) { return r.direction === 'out' && r.event_date !== D.UNK && r.event_date >= t && dayDiff(r.event_date) <= 90; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : a.event_date > b.event_date ? 1 : 0; }).slice(0, 8); }
  function nextDay(d) { var a = String(d).split('-'), x = new Date(Date.UTC(+a[0], +a[1] - 1, +a[2] + 1)); return x.getUTCFullYear() + '-' + ('0' + (x.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + x.getUTCDate()).slice(-2); }
  function calTitle(r) { return '[경조사] ' + r.person + '님 ' + KO.kindOf(r); }
  function gcalUrl(r) { return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(calTitle(r)) + '&dates=' + r.event_date.replace(/-/g, '') + '/' + nextDay(r.event_date).replace(/-/g, '') + '&details=' + encodeURIComponent('Lifeties에서 추가한 일정입니다.'); }
  function outlookUrl(r) { return 'https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&allday=true&subject=' + encodeURIComponent(calTitle(r)) + '&startdt=' + r.event_date + '&enddt=' + nextDay(r.event_date) + '&body=' + encodeURIComponent('Lifeties에서 추가한 일정입니다.'); }
  function icsText(list) {
    var esc2 = function (x) { return String(x).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }, st = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lifeties//KO', 'CALSCALE:GREGORIAN'];
    list.forEach(function (r) { L.push('BEGIN:VEVENT', 'UID:' + r.id + '@lifeties', 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + r.event_date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + nextDay(r.event_date).replace(/-/g, ''), 'SUMMARY:' + esc2(calTitle(r)), 'DESCRIPTION:' + esc2('Lifeties에서 추가한 일정입니다.'),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc2(calTitle(r)), 'TRIGGER:-P7D', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc2(calTitle(r)), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'); });
    L.push('END:VCALENDAR'); return L.join('\r\n');
  }
  function openCal() {
    var L = calList(); if (!L.length) return toast('90일 안에 예정된 경조사가 없습니다');
    sheet('<h2>캘린더에 추가하기</h2><p class="sub">쓰는 캘린더를 골라 주세요. 일정 이름과 날짜만 해당 캘린더로 전달됩니다. 7일 전·하루 전 알림도 같이 들어가는 건 파일(.ics) 방식입니다.</p>'
      + '<div class="calx">' + L.map(function (r) { return '<div class="cali"><div><b>' + esc(calTitle(r)) + '</b><span>' + md(r.event_date) + ' · ' + dLabel(dayDiff(r.event_date)) + '</span></div><div class="calb"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(gcalUrl(r)) + '">구글</a><a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(outlookUrl(r)) + '">아웃룩</a></div></div>'; }).join('') + '</div>'
      + '<div class="row spread" style="margin-top:12px"><button class="btn" data-m="cancel">닫기</button><button class="btn pri grow" data-m="ics">모두 파일(.ics)로 받기</button></div><p class="sub" style="margin-top:8px">애플 캘린더·네이버 캘린더 등은 받은 파일을 열거나 캘린더에서 「불러오기」를 해 주세요.</p>').then(function (v) {
      if (v && v._m === 'ics') { download('lifeties-일정.ics', icsText(L), 'text/calendar;charset=utf-8'); toast('일정 ' + L.length + '건을 파일로 받았습니다'); }
    });
  }
  /* 달력: 월 보기. 날짜를 누르면 그날 경조사가 아래에 뜹니다 */
  function ymd(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
  function calHtml() {
    var t = D.today(), cm = S.calM || t.slice(0, 7), y = +cm.slice(0, 4), m = +cm.slice(5, 7);
    var first = new Date(y, m - 1, 1).getDay(), dim = new Date(y, m, 0).getDate(), by = {};
    S.rows.forEach(function (r) { if (r.event_date === D.UNK || r.event_date.slice(0, 7) !== cm) return; (by[r.event_date] = by[r.event_date] || []).push(r); });
    var sel = S.calSel && S.calSel.slice(0, 7) === cm ? S.calSel : (t.slice(0, 7) === cm ? t : (Object.keys(by).sort()[0] || ymd(y, m, 1)));
    var cells = '';
    for (var i = 0; i < first; i++) cells += '<span class="cd e"></span>';
    for (var d = 1; d <= dim; d++) {
      var ds = ymd(y, m, d), ev = by[ds] || [], wd = (first + d - 1) % 7;
      cells += '<button type="button" class="cd' + (ds === t ? ' td' : '') + (ds === sel ? ' sl' : '') + (wd === 0 ? ' su' : wd === 6 ? ' sa' : '') + '" data-act="calpick" data-d="' + ds + '" aria-label="' + m + '월 ' + d + '일' + (ev.length ? ' 경조사 ' + ev.length + '건' : '') + '"><i class="n num">' + d + '</i><span class="dots">' + ev.slice(0, 3).map(function (r) { return '<u class="' + (ds >= t ? 'fu' : 'pa') + (r.kind === 'funeral' ? ' fn' : '') + '"></u>'; }).join('') + '</span></button>';
    }
    var list = (by[sel] || []), owed = owedMap(), sd = sel.split('-');
    var lh = list.length ? list.map(function (r) {
      var ow = r.direction === 'out' && sel >= t && owed[D.key(r.person)] >= 1000 ? owed[D.key(r.person)] : 0;
      return '<button type="button" class="tp upr" data-act="ent" data-id="' + r.id + '"><span class="ud num' + (dayDiff(r.event_date) >= 0 && dayDiff(r.event_date) <= 1 ? ' urg' : '') + '">' + (sel >= t ? dLabel(dayDiff(sel)) : '지남') + '</span><b>' + esc(r.person) + ' <span class="muted">' + esc(KO.kindOf(r)) + '</span></b>' + (ow ? '<span class="uw">답례 ' + manwon(ow) + '</span>' : '<span class="num">' + (r.amount ? won(r.amount) : '—') + '</span>') + '</button>';
    }).join('') : '<p class="sub calempty">이 날은 등록된 경조사가 없습니다.</p>';
    var WD = ['일', '월', '화', '수', '목', '금', '토'];
    var mlist = Object.keys(by).sort().map(function (ds) { return by[ds].map(function (r) {
      var df = dayDiff(ds), ow = r.direction === 'out' && ds >= t && owed[D.key(r.person)] >= 1000 ? owed[D.key(r.person)] : 0;
      return '<button type="button" class="tp upr mlr" data-act="ent" data-id="' + r.id + '"><span class="md2 num"><b>' + (+ds.slice(8)) + '</b><i>' + WD[new Date(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8)).getDay()] + '</i></span><b class="nm2">' + esc(r.person) + ' <span class="muted">' + esc(KO.kindOf(r)) + '</span></b><span class="ud num' + (df >= 0 && df <= 1 ? ' urg' : '') + (df < 0 ? ' past' : '') + '">' + (df >= 0 ? dLabel(df) : '지남') + '</span>' + (ow ? '<span class="uw">답례 ' + manwon(ow) + '</span>' : '<span class="num">' + (r.amount ? won(r.amount) : '—') + '</span>') + '</button>';
    }).join(''); }).join('');
    var LIST = S.calV === 'list';
    var next = S.rows.filter(function (r) { return r.direction === 'out' && r.event_date !== D.UNK && r.event_date >= t; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : 1; })[0];
    return '<div class="card cal"><div class="calh"><button type="button" class="cn" data-act="calnav" data-d="-1" aria-label="이전 달">‹</button><b>' + y + '년 ' + m + '월</b><button type="button" class="cn" data-act="calnav" data-d="1" aria-label="다음 달">›</button>'
      + '<div class="cvt" role="group" aria-label="보기 방식"><button type="button" data-act="calview" data-v="cal" aria-pressed="' + !LIST + '" aria-label="달력으로 보기"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button><button type="button" data-act="calview" data-v="list" aria-pressed="' + LIST + '" aria-label="목록으로 보기"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg></button></div><button type="button" class="btn sm ctd" data-act="caltoday">오늘</button><button type="button" class="btn sm cad" data-act="calsheet"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>캘린더에 추가</button></div>'
      + (LIST ? '<div class="cl lst">' + (mlist || '<p class="sub calempty">이 달에는 등록된 경조사가 없습니다.</p>') + '<div class="cls"><button type="button" class="lnk" data-act="addon" data-d="' + (cm === t.slice(0, 7) ? t : ymd(y, m, 1)) + '">+ 예정 경조사 등록</button></div></div>' : '<div class="cw"><span class="su">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="sa">토</span></div><div class="cg">' + cells + '</div>'
      + '<div class="cl"><div class="cls"><b>' + (+sd[1]) + '월 ' + (+sd[2]) + '일</b>' + (next && sel !== next.event_date && cm === t.slice(0, 7) ? '<button type="button" class="lnk" data-act="calpick" data-d="' + next.event_date + '">다음 일정 ' + dLabel(dayDiff(next.event_date)) + '</button>' : '') + '<button type="button" class="lnk" data-act="addon" data-d="' + sel + '">+ 이 날 예정 등록</button></div>' + lh + '</div>') + '</div>';
  }
  function upcHtml() {
    var t = D.today(), owed = owedMap();
    var L = S.rows.filter(function (r) { return r.direction === 'out' && r.event_date !== D.UNK && r.event_date >= t && dayDiff(r.event_date) <= 30; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : a.event_date > b.event_date ? 1 : 0; });
    var n7 = L.filter(function (r) { return dayDiff(r.event_date) <= 7; }).length;
    var cb = '<div class="calbar"><button type="button" class="btn sm" data-act="calsheet"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>캘린더에 추가하기</button></div>';
    if (!L.length) return '<div class="card upc"><h3 class="dhd">다가오는 경조사</h3><p class="sub">30일 안에 예정된 경조사가 없습니다. 청첩장을 받았다면 「+ 예정」으로 미리 적어 두면 7일 전·하루 전에 알려 드립니다.</p></div>';
    return cb + '<div class="card upc"><h3 class="dhd">다가오는 경조사 <span class="muted">(7일 이내 ' + n7 + '건 · 30일 이내 ' + L.length + '건)</span></h3>'
      + L.slice(0, 5).map(function (r) {
        var ow = owed[D.key(r.person)] >= 1000 ? owed[D.key(r.person)] : 0;
        return '<button type="button" class="tp upr" data-act="ent" data-id="' + r.id + '"><span class="ud num' + (dayDiff(r.event_date) <= 1 ? ' urg' : '') + '">' + dLabel(dayDiff(r.event_date)) + '</span><b>' + esc(r.person) + ' <span class="muted">' + esc(KO.kindOf(r)) + ' · ' + md(r.event_date) + '</span></b>'
          + (ow ? '<span class="uw">답례 ' + manwon(ow) + '</span>' : '<span class="num">' + (r.amount ? won(r.amount) : '—') + '</span>') + '</button>';
      }).join('')
      + (L.length > 5 ? '<p class="sub">외 ' + (L.length - 5) + '건 — 정렬을 「예정 먼저」로 바꾸면 모두 볼 수 있습니다.</p>' : '')
      + '<p class="sub upn">오늘·내일 일정은 빨간 표시로 보여 드립니다.</p></div>';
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
      ov.innerHTML = '<div class="sheet">' + html + '</div>'; document.body.classList.add('ovo');
      function vals(m) { var v = { _m: m }; ov.querySelectorAll('[data-f]').forEach(function (f) { v[f.getAttribute('data-f')] = f.type === 'checkbox' ? f.checked : (f.getAttribute('data-val') != null ? f.getAttribute('data-val') : f.value); }); return v; }
      function close(v) { document.removeEventListener('keydown', key, true); ov.remove(); if (!document.querySelector('.ov')) document.body.classList.remove('ovo'); res(v); }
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
    return page().then(function () { S.rows = all; sortRows(); S.missing = false; });
  }
  function dbFields(e) { var lab = e.kind === 'etc' ? String(e.kind_label || '').trim() : '', memo = e.memo || null; if (lab && S.noLabel && !(memo || '').startsWith('[' + lab + ']')) memo = ('[' + lab + '] ' + (memo || '')).trim().slice(0, 200);
    var o = { direction: e.direction, kind: e.kind, event_date: e.date || e.event_date, person: e.person, relation: e.relation, amount: e.amount, gift: e.gift, attended: e.attended, memo: memo };
    if (!S.noLabel) o.kind_label = lab || null;
    if (!S.noInv) o.invited = e.invited !== false; else if (e.invited === false && !S.noInvTold) { S.noInvTold = 1; toast('미초대 표시는 아직 저장할 수 없습니다. 지금은 「초대」로 저장됩니다', true); }
    return o; }
  function byId(id) { for (var i = 0; i < S.rows.length; i++) if (S.rows[i].id === id) return S.rows[i]; return null; }
  function sortRows() { S.rows.sort(function (a, b) { return a.event_date < b.event_date ? 1 : a.event_date > b.event_date ? -1 : (a.created_at < b.created_at ? 1 : -1); }); }
  function people() { var m = {}; S.rows.forEach(function (r) { m[r.person] = (m[r.person] || 0) + 1; }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); }

  /* ---------- 틀 ---------- */
  /* v3.10.0 메뉴 통일: 모든 서비스와 같은 5개 탭(대시보드·입력·관리·보고서·설정). 사람·주소록·불러오기는 「관리」 안으로 */
  var TABS = [['book', '홈'], ['hub', '기록관리'], ['dash', '보고서'], ['set', '설정']];
  var TICON = {
    book: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    prep: '<path d="M12 5v14M5 12h14"/>',
    hub: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    dash: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'
  };
  var SUBS = { people: '사람별 정리', ab: '주소록', imp: '한 번에 불러오기', card: '카드 메시지' };
  var SUBD = { people: '사람별로 주고받은 금액과 더 보낼 곳을 한눈에', ab: '지인의 이름·연락처·계좌를 모아 두고 기록에 바로 연결', imp: '엑셀·CSV 로 적어 둔 옛 가계부를 한 번에 옮기기', card: '축하·위로 말을 예쁜 카드 이미지로 만들어 전하기' };
  function head() {
    var tabsH = '<div class="tabs" role="tablist">' + TABS.map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0] || (t[0] === 'hub' && !!SUBS[S.tab])) + '" data-act="tab" data-v="' + t[0] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (TICON[t[0]] || '') + '</svg>' + t[1] + '</button>'; }).join('') + '</div>';
    return '<div class="head"><div class="grow"><div class="tag"><button type="button" class="ltlogo" data-act="gohome" aria-label="홈으로"><img src="/lifeties/logo.png" alt="Lifeties" width="104" height="22"></button></div>' + tabsH + '</div></div>'
      + (SUBS[S.tab] ? '<div class="crumb"><button class="btn sm" data-act="tab" data-v="hub">‹ 기록관리</button><b>' + SUBS[S.tab] + '</b></div>' : '');
  }
  /* v3.13.0 카드 메시지 이미지 — 내 화면에서만 그립니다. 저장한 그림을 직접 전해 주세요(자동 전송 없음) */
  var CM_KINDS = { wedding: '결혼을 축하드립니다', baby: '새 생명을 축하드립니다', birthday: '생신을 축하드립니다', housewarm: '새 출발을 응원합니다', funeral: '삼가 고인의 명복을 빕니다', etc: '마음을 전합니다' };
  var CM_TEXT = {
    wedding: '{n}님, 두 분의 새로운 시작을 진심으로 축하드립니다.\n오래도록 서로의 가장 좋은 친구로 행복하세요.',
    baby: '{n}님, 소중한 아이의 탄생을 진심으로 축하드립니다.\n건강하게 자라 가족에게 큰 기쁨이 되길 바랍니다.',
    birthday: '{n}님, 생신을 진심으로 축하드립니다.\n늘 건강하시고 웃음 가득한 한 해 보내세요.',
    housewarm: '{n}님, 새 출발을 진심으로 응원합니다.\n하시는 일마다 잘 풀리고 복이 가득하길 바랍니다.',
    funeral: '{n}님, 갑작스러운 슬픔에 깊은 위로를 전합니다.\n부디 몸과 마음 잘 돌보시길 바랍니다.',
    etc: '{n}님, 마음을 담아 응원과 축하를 전합니다.\n늘 좋은 일이 함께하길 바랍니다.'
  };
  var CM_STYLES = [['gold', '따뜻한 금빛', '#FBF4E4', '#B8862B', '#3A2E14'], ['sage', '차분한 초록', '#EEF4EE', '#4F7A5E', '#1F3326'], ['ink', '단정한 회색', '#F2F2F4', '#555B66', '#1B1D22']];
  function cmState() { if (!S.cm) S.cm = { kind: 'wedding', name: '', style: 'gold', text: '' }; return S.cm; }
  function cmText(c) { return (c.text && c.text.trim()) ? c.text : CM_TEXT[c.kind].replace(/\{n\}/g, (c.name || '○○').trim() || '○○'); }
  function viewCard() {
    var c = cmState();
    return '<div class="card"><h2>카드 메시지 만들기</h2><p class="sub">종류와 이름을 고르면 말이 채워집니다. 고쳐 쓴 뒤 그림으로 저장해서 직접 전해 주세요. 입력한 내용은 저장되거나 어디로도 보내지지 않습니다.</p>'
      + '<div class="fld"><label>종류</label><select class="sel" id="cm-kind">' + opts(D.KINDS, c.kind) + '</select></div>'
      + '<div class="fld"><label>받는 분 이름</label><input class="in" id="cm-name" maxlength="20" placeholder="예: 민준" value="' + esc(c.name) + '" autocomplete="off"></div>'
      + '<div class="fld"><label>카드 색</label><div class="seg2 wide" id="cm-style">' + CM_STYLES.map(function (x) { return '<button type="button" data-cs="' + x[0] + '" aria-pressed="' + (c.style === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div class="fld"><label>전할 말 <span class="muted">(비워 두면 기본 문장)</span></label><textarea class="in" id="cm-text" rows="4" maxlength="160" placeholder="직접 쓰고 싶다면 여기에 적습니다">' + esc(c.text) + '</textarea></div></div>'
      + '<div class="card cmv"><canvas id="cm-cv" width="1080" height="1350" aria-label="카드 미리보기"></canvas><div class="row spread" style="margin-top:10px"><button type="button" class="btn pri grow" data-act="cmsave">이미지로 저장</button>' + (navigator.canShare ? '<button type="button" class="btn" data-act="cmshare">공유하기</button>' : '') + '</div></div>';
  }
  function cmWrap(ctx, txt, x, y, w, lh) {
    txt.split('\n').forEach(function (para) {
      var line = '', chars = para.split('');
      chars.forEach(function (ch) { var t = line + ch; if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); y += lh; line = ch; } else line = t; });
      ctx.fillText(line, x, y); y += lh * 1.25;
    });
  }
  function drawCard() {
    var cv = $('cm-cv'); if (!cv) return; var c = cmState(), st = CM_STYLES.filter(function (x) { return x[0] === c.style; })[0] || CM_STYLES[0], ctx = cv.getContext('2d'), W = 1080, H = 1350;
    ctx.fillStyle = st[2]; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = st[3]; ctx.lineWidth = 6; ctx.strokeRect(60, 60, W - 120, H - 120); ctx.lineWidth = 2; ctx.strokeRect(84, 84, W - 168, H - 168);
    ctx.textAlign = 'center'; ctx.fillStyle = st[3]; ctx.font = '700 46px "Noto Sans KR","Malgun Gothic",sans-serif';
    ctx.fillText(CM_KINDS[c.kind], W / 2, 330);
    ctx.fillRect(W / 2 - 60, 380, 120, 4);
    ctx.fillStyle = st[4]; ctx.font = '500 50px "Noto Sans KR","Malgun Gothic",sans-serif';
    cmWrap(ctx, cmText(c), W / 2, 560, W - 280, 82);
    ctx.fillStyle = st[3]; ctx.font = '400 32px "Noto Sans KR","Malgun Gothic",sans-serif'; ctx.fillText('마음을 담아', W / 2, H - 200);
  }
  function bindCard() {
    var c = cmState();
    var k = $('cm-kind'), n = $('cm-name'), t = $('cm-text'), sg = $('cm-style'); if (!k) return;
    k.onchange = function () { c.kind = k.value; drawCard(); };
    n.oninput = function () { c.name = n.value; drawCard(); };
    t.oninput = function () { c.text = t.value; drawCard(); };
    sg.onclick = function (e) { var b = e.target.closest('[data-cs]'); if (!b) return; c.style = b.getAttribute('data-cs'); sg.querySelectorAll('[data-cs]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); drawCard(); };
    drawCard();
  }
  function cmBlob(cb) { drawCard(); $('cm-cv').toBlob(cb, 'image/png'); }
  var HICON = {
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.4c1.8.8 3 2.6 3 4.6"/></svg>',
    ab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="2.6"/><path d="M8 17c.6-2 2.2-3 4-3s3.4 1 4 3M3 8h2M3 12h2M3 16h2"/></svg>',
    imp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'
  };
  var HTONE = { people: 'a', ab: 'b', imp: 'c', card: 'd' };
  function viewHub() { return '<div class="hub">' + Object.keys(SUBS).map(function (k) { return '<button type="button" class="hubc" data-act="tab" data-v="' + k + '"><em class="hic t-' + HTONE[k] + '" aria-hidden="true">' + HICON[k] + '</em><b>' + esc(SUBS[k]) + '</b><span>' + esc(SUBD[k]) + '</span><i aria-hidden="true">›</i></button>'; }).join('') + '</div>'; }
  function foot() { return '<p class="note">경조사 기록은 내 계정에만 저장되고 다른 이용자에게 공개되지 않습니다. 지인의 이름·연락처·계좌번호 같은 <b>다른 사람의 정보</b>는 경조사 용도로만 보관해 주세요(주민등록번호는 저장되지 않습니다). 「경조사비 참고」의 일반 범위는 많이 쓰는 관행을 정리한 참고값입니다. 공식 기준이나 통계는 아닙니다. 문의: ' + MAIL + '</p>' + coInfo(); }
  /* 회사 정보 — 시안용 가짜 값이 섞여 있어요(출시 전 실제 값으로 교체) */
  function coInfo() {
    return '<div class="coinfo"><b>㈜와이즈앤코</b><dl>'
      + '<dt>대표이사</dt><dd>현명호</dd>'
      + '<dt>설립일</dt><dd>2014. 11. 5</dd>'
      + '<dt>본사 소재지</dt><dd>서울특별시 마포구 양화로6길 67, 4층 403호</dd>'
      + '<dt>사업자등록번호</dt><dd>000-00-00000 (시안)</dd>'
      + '<dt>연락처</dt><dd>02-0000-0000 · help@lifeties.example</dd>'
      + '<dt>호스팅 서비스</dt><dd>샘플클라우드㈜ (시안)</dd></dl>'
      + '<p><a href="/lifeties/terms.html">이용약관</a></p></div>';
  }
  function notReady() { return '<div class="card"><h2>저장소를 준비하고 있습니다</h2><p class="sub">경조사 기록 저장소가 아직 준비되지 않았습니다. 준비가 끝나면 바로 쓸 수 있습니다. 문의: ' + MAIL + '</p></div>'; }
  function render() {
    if (S.missing) return draw(head() + notReady());
    var b = S.tab === 'ab' ? (window.ENVELOPE_CORE.ext ? window.ENVELOPE_CORE.ext.view() : '') : S.tab === 'people' ? viewPeople() : S.tab === 'dash' ? viewDash() : S.tab === 'prep' ? viewPrep() : S.tab === 'imp' ? viewImp() : S.tab === 'card' ? viewCard() : S.tab === 'set' ? viewSet() : S.tab === 'hub' ? viewHub() : viewBook();
    draw(head() + b + foot());
    if (S.tab === 'book') drawList();
    if (S.tab === 'ab' && window.ENVELOPE_CORE.ext) window.ENVELOPE_CORE.ext.after();
  }

  /* ---------- 가계부 (양면) ---------- */
  /* 관계·형태·참석·초대 필터 (v3.01.0) — 화면에서 고르기만 하는 조회 조건, 저장·서버 변경 없음 */
  function subOk(r) {
    if (S.rel !== 'all' && r.relation !== S.rel) return false;
    if (S.gift !== 'all' && (r.gift || 'cash') !== S.gift) return false;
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
    var h = '<div id="bulkbar"></div>' + calHtml() + homeHtml() + '<div id="kp"></div>';
    h += '<div class="card ft">'
      + '<div class="fqrow"><div class="fsr"><svg class="fsi" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input class="in" id="f-q" type="search" placeholder="이름·메모 검색" value="' + esc(S.q) + '" aria-label="검색" autocomplete="off"><button type="button" class="fchev" id="f-tg" data-act="ftoggle" aria-expanded="' + !!S.fopen + '" aria-controls="f-pan" aria-label="검색 조건 펼치기·접기"><b id="f-cnt"></b><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div>'
      + '<button type="button" class="fplus" data-act="fplus" aria-label="경조사 등록"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>'
      + '<div id="f-pan" class="fpan' + (S.fopen ? ' open' : '') + '"' + (S.fopen ? '' : ' aria-hidden="true"') + '><div class="fin">'
      + '<div class="row" style="margin-top:0"><div class="seg2 wide" id="f-dir"><button type="button" data-act="dir" data-v="all" aria-pressed="' + (S.dir === 'all') + '">전체</button><button type="button" data-act="dir" data-v="out" aria-pressed="' + (S.dir === 'out') + '">보낸 경조사비</button><button type="button" data-act="dir" data-v="in" aria-pressed="' + (S.dir === 'in') + '">받은 경조사비</button></div></div>'
      + chipGroup('sort', '정렬', [['date_desc', '최신순'], ['date_asc', '오래된순'], ['amt_desc', '금액 높은순'], ['amt_asc', '금액 낮은순'], ['plan', '예정 먼저']], S.sort, 'date_desc')
      + chipGroup('year', '기간', [['all', '전체']].concat(ys.map(function (y) { return [y, y === '1990' ? '날짜 모름' : y + '년']; })), S.year, 'all')
      + chipGroup('kind', '구분', [['all', '전체']].concat(D.KINDS), S.kind, 'all')
      + chipGroup('rel', '관계', [['all', '전체']].concat(D.RELS), S.rel, 'all')
      + chipGroup('gift', '형태', [['all', '전체']].concat(D.GIFTS), S.gift, 'all')
      + chipGroup('att', '참석', [['all', '전체'], ['y', '참석'], ['n', '불참']], S.att, 'all')
      + chipGroup('inv', '초대', [['all', '전체'], ['y', '초대'], ['n', '미초대']], S.inv, 'all')
      + '<div class="cgf"><button type="button" class="lnk" data-act="freset">조건 초기화</button><button type="button" class="btn sm" data-act="ftoggle">접기</button></div></div></div></div>';
    h += '<div id="lst"></div>';
    return h;
  }
  function kpiHtml(list) {
    var o = 0, i = 0, on = 0, inn = 0; list.forEach(function (r) { if (r.direction === 'out') { o += r.amount; on++; } else { i += r.amount; inn++; } });
    var d = i - o;
    return '<div class="kpis"><div class="kpi"><div class="l">보낸 경조사비</div><div class="v num" title="' + wonL(o) + '">' + wonC(o) + '</div><div class="s">' + on + '건</div></div><div class="kpi hi"><div class="l">받은 경조사비</div><div class="v num" title="' + wonL(i) + '">' + wonC(i) + '</div><div class="s">' + inn + '건</div></div><div class="kpi"><div class="l">받은 − 보낸</div><div class="v num ' + (d >= 0 ? 'pos' : 'neg') + '">' + (d >= 0 ? '+' : '−') + wonC(Math.abs(d)) + '</div><div class="s">' + (S.year === 'all' ? '전체 기간' : S.year + '년') + '</div></div></div>';
  }
  function card(r) {
    var on = !!S.sel[r.id];
    return '<button type="button" class="ec ' + r.direction + (on ? ' on' : '') + '" data-act="ent" data-id="' + r.id + '"' + (S.selecting ? ' role="checkbox" aria-checked="' + on + '"' : '') + '>'
      + (S.selecting ? '<span class="ck" aria-hidden="true">' + (on ? '✓' : '') + '</span>' : '')
      + '<span class="d">' + md(r.event_date) + '</span><b class="nm"><span class="nt">' + esc(r.person) + '</span>' + lbls(r) + '</b><span class="m">' + esc(KO.kindOf(r)) + ' · ' + esc(KO.rel(r.relation)) + '' + (r.gift !== 'cash' ? ' · ' + esc(KO.gift(r.gift)) : '') + '</span><span class="a num">' + (r.amount ? won(r.amount) : '—') + '</span></button>';
  }
  /* 조건 고르기: 버튼 하나를 누르면 그것만 남고 나머지는 접힙니다. 남은 버튼을 다시 누르면 펼쳐집니다 */
  function chipCol(key, cur, def) { return key === 'sort' ? !S.fx[key] : (String(cur) !== def && !S.fx[key]); }
  function chipGroup(key, label, list, cur, def) {
    return '<div class="cg2' + (chipCol(key, cur, def) ? ' col' : '') + '" data-k="' + key + '" data-d="' + def + '"><span class="cgl">' + label + '</span><div class="chs">' + list.map(function (x) {
      var on = String(x[0]) === String(cur);
      return '<button type="button" class="chp' + (on ? ' sel' : '') + (x[0] === def && key !== 'sort' ? ' dfl' : '') + '" data-act="chip" data-k="' + key + '" data-v="' + esc(String(x[0])) + '" aria-pressed="' + on + '">' + esc(x[1]) + '</button>';
    }).join('') + '</div></div>';
  }
  function chipSet(g, key, val) {
    var def = g.getAttribute('data-d');
    if (String(S[key]) === val) { if (key === 'sort' || val !== def) S.fx[key] = !S.fx[key]; }
    else { S[key] = val; S.fx[key] = false; S.limit = PAGE; }
    g.classList.toggle('col', chipCol(key, S[key], def));
    g.querySelectorAll('.chp').forEach(function (c) { var on = c.getAttribute('data-v') === String(S[key]); c.classList.toggle('sel', on); c.setAttribute('aria-pressed', String(on)); });
    drawList();
  }
  function fOpen(on) { S.fopen = !!on; var pn = $('f-pan'), t = $('f-tg'); if (pn) { pn.classList.toggle('open', S.fopen); pn.setAttribute('aria-hidden', String(!S.fopen)); } if (t) t.setAttribute('aria-expanded', String(S.fopen)); }
  function fCount() { var n = ['year', 'kind', 'rel', 'gift', 'att', 'inv'].filter(function (k) { return S[k] && S[k] !== 'all'; }).length, c = $('f-cnt'); if (c) c.textContent = n ? ' ' + n : ''; var t = $('f-tg'); if (t) t.classList.toggle('on', n > 0); }
  function drawList() {
    fCount(); var list = filtered(), el = $('lst'); if (!el) return;
    if (S.sort === 'date_asc') list = list.slice().reverse();
    else if (S.sort === 'amt_desc' || S.sort === 'amt_asc') { var dirn = S.sort === 'amt_desc' ? -1 : 1; list = list.slice().sort(function (a, b) { return (a.amount - b.amount) * dirn || (a.event_date < b.event_date ? 1 : -1); }); }
    if (S.sort === 'plan') { var tdy = D.today(), isF = function (r) { return r.event_date >= tdy && r.event_date !== D.UNK; }; list = list.filter(isF).sort(function (x, y) { return x.event_date < y.event_date ? -1 : x.event_date > y.event_date ? 1 : 0; }).concat(list.filter(function (r) { return !isF(r); }).sort(function (x, y) { return x.event_date < y.event_date ? 1 : x.event_date > y.event_date ? -1 : 0; })); }
    var kp = $('kp'); if (kp) kp.innerHTML = kpiHtml(S.rows.filter(function (r) { return (S.year === 'all' || r.event_date.slice(0, 4) === String(S.year)) && (S.kind === 'all' || r.kind === S.kind) && subOk(r); }));
    if (!S.rows.length) { el.innerHTML = '<div class="card empty"><b>아직 기록이 없습니다</b><p class="sub" style="margin:6px 0 14px">그동안 다녀온 경조사를 한 번에 옮기거나, 하나씩 적어 보세요.</p><div class="row" style="justify-content:center"><button class="btn pri" data-act="tab" data-v="imp">한 번에 불러오기</button><button class="btn" data-act="add">직접 입력</button></div></div>'; bulk(); return; }
    if (!list.length) { el.innerHTML = '<div class="card empty">조건에 맞는 기록이 없습니다.</div>'; bulk(); return; }
    if (S.sort === 'amt_desc' || S.sort === 'amt_asc' || S.sort === 'plan') {   /* 금액순·예정순: 날짜 묶음 없이 한 줄씩 */
      var fl = list.slice(0, S.limit), tot = list.reduce(function (t, r) { return t + r.amount; }, 0);
      el.innerHTML = '<div class="card flist"><div class="fl-h"><b>' + (S.sort === 'plan' ? '예정 먼저 (가까운 순)' : S.sort === 'amt_desc' ? '금액 높은 순' : '금액 낮은 순') + '</b><span class="muted">' + list.length + '건 · 합계 ' + won(tot) + '</span></div>' + fl.map(flRow).join('') + '</div>' + (list.length > fl.length ? '<button class="btn" data-act="more" style="width:100%;margin-top:10px">더 보기 (' + (list.length - fl.length) + '건 남음)</button>' : ''); bulk(); return;
    }
    if (S.view === 'list') {   /* 목록 보기(기본): 월별 카드 + 한 줄 기록, 같은 날은 날짜를 한 번만 */
      var sl = list.slice(0, S.limit), lh = '', lcur = '', pd = '', msum = {}, dcur = '', dmap = {};
      list.forEach(function (r) { (dmap[r.event_date] = dmap[r.event_date] || []).push(r); });
      function closeDay() { if (dcur !== '') { lh += '</div></section>'; dcur = ''; } }
      list.forEach(function (r) { var k = r.event_date.slice(0, 7); msum[k] = msum[k] || { o: 0, i: 0, n: {}, a: 0, b: 0 }; msum[k][r.direction === 'out' ? 'o' : 'i'] += r.amount; msum[k].n[D.key(r.person)] = 1; if (r.attended) msum[k].a++; else msum[k].b++; });
      sl.forEach(function (r) {
        var k = r.event_date.slice(0, 7);
        if (k !== lcur) { closeDay(); if (lcur) lh += '</div></div>'; lcur = k; pd = ''; var mop = !!S.mopen[k] || !!S.q.trim() || S.selecting; lh += '<div class="card flist mo' + (mop ? ' open' : '') + '"><button type="button" class="fl-h mh" data-act="mtoggle" data-k="' + k + '" aria-expanded="' + mop + '"><div><b>' + ymL(r.event_date) + '</b><span class="fl-s">총 ' + Object.keys(msum[k].n).length + '명 · 참석 ' + msum[k].a + '명 · 불참 ' + msum[k].b + '명</span></div><span class="muted">' + (msum[k].o ? '보냄 ' + won(msum[k].o) : '') + (msum[k].o && msum[k].i ? '<br>' : '') + (msum[k].i ? '받음 ' + won(msum[k].i) : '') + '</span><span class="dc2" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button><div class="mb"' + (mop ? '' : ' hidden') + '>'; }
        if (r.event_date !== dcur) { closeDay(); dcur = r.event_date; lh += dayHead(r.event_date, dmap[r.event_date]); }
        lh += flRow(r, false); pd = r.event_date;
      });
      closeDay(); el.innerHTML = '<div class="dall"><button type="button" class="lnk" data-act="dall" data-v="1">모두 펼치기</button><button type="button" class="lnk" data-act="dall" data-v="0">모두 접기</button></div>' + lh + '</div></div>' + (list.length > sl.length ? '<button class="btn" data-act="more" style="width:100%;margin-top:10px">더 보기 (' + (list.length - sl.length) + '건 남음)</button>' : ''); bulk(); return;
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
      + '<span class="fd num">' + (showDate ? (S.sort === 'amt_desc' || S.sort === 'amt_asc' ? (r.event_date === D.UNK ? '날짜 모름' : r.event_date.slice(2).replace(/-/g, '.')) : md(r.event_date)) : '') + '</span><b class="nm"><span class="nt">' + esc(r.person) + '</span>' + lbls(r) + '</b><span class="m">' + esc(KO.kindOf(r)) + ' · ' + esc(KO.rel(r.relation)) + '' + (r.gift !== 'cash' ? ' · ' + esc(KO.gift(r.gift)) : '') + '</span><span class="dc d-' + r.direction + '">' + (r.direction === 'out' ? '보냄' : '받음') + '</span><span class="a num">' + (r.amount ? (r.direction === 'in' ? '+' : '−') + won(r.amount) : '—') + '</span></button>' + (r.direction === 'in' && !S.selecting ? '<button type="button" class="rb" data-act="send" data-id="' + r.id + '" aria-label="' + esc(r.person) + '님께 송금하기"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>송금하기</button>' : '') + '</div>';
  }
  var WDK = ['일', '월', '화', '수', '목', '금', '토'];
  function dayHead(date, rows) {
    var open = !!S.dopen[date] || !!S.q.trim() || S.selecting, o = 0, i = 0, unk = date === D.UNK;
    rows.forEach(function (r) { if (r.direction === 'out') o += r.amount; else i += r.amount; });
    var nm = esc(rows[0].person) + (rows.length > 1 ? ' 외 ' + (rows.length - 1) + '명' : ''), kinds = []; rows.forEach(function (r) { var kk = KO.kindOf(r); if (kinds.indexOf(kk) < 0) kinds.push(kk); });
    var wd = unk ? '' : WDK[new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8)).getDay()];
    return '<section class="dg' + (open ? ' open' : '') + '"><button type="button" class="dh" data-act="dtoggle" data-k="' + esc(date) + '" aria-expanded="' + open + '"><span class="dd num">' + (unk ? '<b>?</b>' : '<b>' + (+date.slice(8)) + '</b><i>' + wd + '</i>') + '</span><span class="dt2"><b>' + nm + '</b><em>' + esc(kinds.slice(0, 2).join('·')) + ' · ' + rows.length + '건</em></span><span class="da num">' + (o ? '보냄 ' + won(o) : '') + (o && i ? '<br>' : '') + (i ? '받음 ' + won(i) : '') + '</span><span class="dc2" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button><div class="db"' + (open ? '' : ' hidden') + '>';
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
      + '<b class="nm"><span class="nt">' + esc(r.person) + '</span>' + lbls(r) + '</b><span class="m">' + esc(KO.rel(r.relation)) + '' + (r.gift !== 'cash' ? ' · ' + esc(KO.gift(r.gift)) : '') + '</span><span class="a num">' + (r.amount ? won(r.amount) : '—') + '</span></button>';
  }
  function selIds() { return Object.keys(S.sel).filter(function (k) { return S.sel[k]; }); }
  function bulk() {
    var el = $('bulkbar'); if (!el) return; var n = selIds().length;
    if (!S.selecting) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="bb"><span><b>' + n + '</b>건 선택</span><button class="btn sm" data-act="selall">현재 목록 전체 선택</button><button class="btn sm" data-act="selmode">선택 종료</button><button class="btn sm" data-act="selnone"' + (n ? '' : ' disabled') + '>해제</button><button class="btn sm pri" data-act="bedit"' + (n ? '' : ' disabled') + '>일괄 수정</button><button class="btn sm dng" data-act="bdel"' + (n ? '' : ' disabled') + '>일괄 삭제</button></div>';
  }

  /* ---------- 기록 추가·수정 ---------- */
  function entryForm(r) {
    var p = people();
    return '<h2>' + (r.id ? '기록 수정' : '기록 추가') + '</h2>' + (r.id && r.person && window.ENVELOPE_CORE.ext && window.ENVELOPE_CORE.ext.cardHtml ? '<div class="abtop">' + window.ENVELOPE_CORE.ext.cardHtml(r.person) + '</div>' : '') + '<div class="fmsg warn" hidden></div>'
      + '<div class="fld"><label>방향</label>' + seg('direction', D.DIRS, r.direction) + '</div>'
      + '<div class="fld"><label>구분</label><select class="sel" data-f="kind">' + opts(D.KINDS, r.kind) + '</select></div>'
      + '<div class="fld" id="kl-wrap"' + (r.kind === 'etc' ? '' : ' hidden') + '><label>직접 입력 (예: 상견례, 입학식, 퇴임식)</label><input class="in" data-f="kind_label" maxlength="20" value="' + esc(r.kind_label || '') + '" placeholder="경조사 이름을 적어 주세요" autocomplete="off"></div>'
      + '<div class="fld"><label>날짜</label><input class="in" type="date" data-f="date" value="' + esc(r.event_date === D.UNK ? '' : r.event_date) + '"' + (r.event_date === D.UNK ? ' disabled' : '') + '><p class="sub" style="margin:6px 0 0">아직 안 지난 날짜도 적을 수 있습니다. 「예정」으로 표시되고, 7일 전·하루 전에 알려 드립니다.</p>'
      + '<label class="chk" style="margin-top:8px"><input type="checkbox" data-f="dunk"' + (r.event_date === D.UNK ? ' checked' : '') + '><span>날짜를 모릅니다<em>오래된 기록은 날짜 없이도 남길 수 있습니다. 대신 월별 분류·분석에는 「날짜 모름」으로 따로 모입니다.</em></span></label></div>'
      + '<div class="fld"><label>이름</label><input class="in" data-f="person" list="envelope-people" maxlength="30" value="' + esc(r.person) + '" placeholder="예: 김민준" autocomplete="off"><datalist id="envelope-people">' + p.slice(0, 200).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>'
      + '<div class="fld"><label>관계</label><select class="sel" data-f="relation">' + opts(D.RELS, r.relation) + '</select></div>'
      + '<div class="fld"><label>금액 (원)</label><input class="in" data-f="amount" inputmode="numeric" value="' + (r.amount ? fmtNum(r.amount) : '') + '" placeholder="예: 100,000 또는 10만"><div class="chips q"><button type="button" data-qa="30000">+3만</button><button type="button" data-qa="50000">+5만</button><button type="button" data-qa="100000">+10만</button></div></div>'
      + '<div class="fld"><label>형태</label><select class="sel" data-f="gift">' + opts(D.GIFTS, r.gift) + '</select></div>'
      + '<label class="chk"><input type="checkbox" data-f="attended"' + (r.attended ? ' checked' : '') + '><span>직접 참석했습니다<em>체크를 풀면 불참(부조만 전함)으로 기록됩니다. 형태가 화환·선물이면 「대체」 표시도 붙습니다</em></span></label>'
      + '<label class="chk"><input type="checkbox" data-f="invited"' + (r.invited === false ? '' : ' checked') + '><span>초대한(받은) 경조사입니다<em>체크를 풀면 「미초대」로 기록됩니다. 내가 초대하지 않았는데 보내 준 분이나, 초대받지 않고 부조만 한 경우입니다</em></span></label>'
      + '<div class="fld"><label>메모 (선택)</label><textarea class="in" data-f="memo" maxlength="200" rows="2" style="height:auto;padding:10px 14px" placeholder="예: 대학 동기 (연락처·계좌는 「관리 → 주소록」에)">' + esc(r.memo || '') + '</textarea></div>'
      + '<div class="row spread">' + (r.id ? '<button class="btn dng" data-m="del">삭제</button>' : '') + '<span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
  }
  function check(v) {
    var b = D.build({ date: v.dunk ? '' : v.date, direction: v.direction, kind: v.kind, kind_label: v.kind === 'etc' ? v.kind_label : '', person: v.person, relation: v.relation, amount: v.amount, gift: v.gift, attended: v.attended, invited: v.invited, memo: v.memo });
    if (b.errors.length) return { msg: b.errors[0] };
    var g = guard([b.entry.person, b.entry.memo]);
    if (!g.ok) return { msg: g.message };
    b.entry.person = g.values[0] || b.entry.person; b.entry.memo = g.values[1]; b.masked = g.masked.length ? g.message : '';
    return b;
  }
  /* 송금 시연 화면 — 화면 모양만 보여 줍니다. 서버로 아무것도 보내지 않고, 실제 송금·결제도 일어나지 않습니다 */
  function openSend(r) {
    var base = +r.amount || 100000, near = [50000, 100000, 200000].reduce(function (a, b) { return Math.abs(b - base) < Math.abs(a - base) ? b : a; });
    sheet('<h2>송금하기 <span class="demo-b">시연 화면</span></h2><p class="sub">' + esc(r.person) + '님께 마음을 전하는 화면 예시입니다. 아직 연결 전이라 실제 송금은 되지 않습니다.</p>'
      + '<div class="fld"><label>금액</label>' + seg('amt', [['50000', '5만원'], ['100000', '10만원'], ['200000', '20만원']], String(near)) + '<input class="in" data-f="custom" inputmode="numeric" maxlength="12" placeholder="직접 입력 (원)" autocomplete="off" style="margin-top:8px"></div>'
      + '<div class="fld"><label>결제수단</label>' + seg('pay', [['quick', '퀵계좌이체'], ['card', '신용·체크카드']], 'quick')
      + '<div style="margin-top:6px">' + seg('pay2', [['a', '[간편결제 A]'], ['b', '[간편결제 B]']], 'a') + '</div></div>'
      + '<div class="row spread"><button class="btn" data-m="cancel">닫기</button><button class="btn pri grow" data-m="ok">보내기</button></div>').then(function (v) {
      if (v && v._m === 'ok') toast('시연 화면입니다. 실제로 돈은 가지 않았고 기록도 남기지 않았습니다');
    });
  }
  function openEntry(r) {
    sheet(entryForm(r), function (v) { if (v._m !== 'ok') return ''; var c = check(v); return c.msg || ''; }).then(function (v) {
      if (!v) return;
      if (v._m === 'del') return confirmDlg('기록 삭제', '<b>' + esc(r.person) + lbls(r, true) + '</b> 님의 ' + esc(KO.kindOf(r)) + ' 기록을 삭제할까요?', '삭제', true).then(function (ok) { if (ok) removeRows([r]); });
      var c = check(v); if (c.msg) return toast(c.msg, true);
      if (c.entry.unk && !v.dunk) return confirmDlg('날짜가 비어 있습니다', '날짜를 비워 두면 <b>월별 분류·분석이 정확하지 않을 수 있습니다.</b> 「날짜 모름」으로 저장할까요?<br><span class="muted">날짜를 알게 되면 나중에 기록을 눌러 고칠 수 있습니다.</span>', '날짜 모름으로 저장').then(function (ok) { if (ok) saveEntry(r, c.entry, c.masked || '날짜 모름으로 저장했습니다'); });
      saveEntry(r, c.entry, c.masked || (c.entry.unk ? '날짜 모름으로 저장했습니다' : ''));
    });
  }
  function saveEntry(r, e, maskedMsg) {
    var f = dbFields(e), p = r.id ? S.sb.from(TABLE).update(f).eq('id', r.id).select().single() : S.sb.from(TABLE).insert(f).select().single();
    p.then(function (x) {
      if (x.error) throw x.error;
      if (r.id) { var i = S.rows.indexOf(byId(r.id)); if (i >= 0) S.rows[i] = x.data; } else S.rows.push(x.data);
      sortRows(); toast(maskedMsg || '저장했습니다'); render();
    }).catch(function (er) { if (/kind_label|invited/.test(String(er && er.message))) { if (/invited/.test(String(er.message))) S.noInv = true; else S.noLabel = true; return saveEntry(r, e, maskedMsg); } if (isMissing(er)) { S.missing = true; return render(); } toast('저장하지 못했습니다 — ' + errMsg(er), true); });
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
    var rows = list.map(function (r) { return { id: r.id, direction: r.direction, kind: r.kind, kind_label: S.noLabel ? undefined : (r.kind_label || null), event_date: r.event_date, person: r.person, relation: r.relation, amount: r.amount, gift: r.gift, attended: r.attended, invited: S.noInv ? undefined : r.invited !== false, memo: r.memo }; }), jobs = [];
    for (var i = 0; i < rows.length; i += 200) jobs.push(S.sb.from(TABLE).insert(rows.slice(i, i + 200)).select().then(function (x) { if (x.error) throw x.error; S.rows = S.rows.concat(x.data || []); }));
    Promise.all(jobs).then(function () { sortRows(); render(); toast('삭제를 되돌렸습니다'); }).catch(function (e) { toast('되돌리지 못했습니다 — ' + errMsg(e), true); });
  }
  function bulkEdit() {
    var ids = selIds(); if (!ids.length) return;
    sheet('<h2>' + ids.length + '건 일괄 수정</h2><p>바꾸고 싶은 항목만 고르세요. 「변경 안 함」은 그대로 둡니다.</p><div class="fmsg warn" hidden></div>'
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
        if (!any) return '바꿀 항목을 하나 이상 고르세요.';
        if (v.amode !== 'none') { var n = D.pAmount(String(v.amt).replace(/^-/, '')); if (n == null || !String(v.amt).trim()) return '금액을 확인해 주세요.'; }
        if (v.dmode === 'set' && !D.pDate(v.dval)) return '날짜를 확인해 주세요. 예: 2024-09-28';
        if (v.dmode === 'shift' && !/^[-+]?\d{1,4}$/.test(String(v.dval).trim())) return '이동할 일수를 숫자로 적어 주세요. 예: -1, 7';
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
    var h = '<div class="card"><h2>사람별 주고받음</h2><p class="sub">같은 사람과 경조사비를 얼마나 주고받았는지 한눈에 봅니다. 같은 사람인데 이름이 다르게 적혔다면, 사람을 눌러 「이름 합치기」로 정리해 보세요.</p><input class="in" id="pq" type="search" placeholder="이름 검색" value="' + esc(S.pq) + '" style="margin-top:8px" autocomplete="off"></div><div id="plist"></div>';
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
  /* v3.13.0 「나와 ○○님과의 추억」 — 이 사람과 주고받은 기록을 시간순으로 (내 기록만 사용) */
  function memoryHtml(p, hist) {
    var L = hist.slice().sort(function (a, b) { return a.event_date < b.event_date ? 1 : a.event_date > b.event_date ? -1 : 0; });
    var first = L.filter(function (r) { return r.event_date !== D.UNK; }).slice(-1)[0];
    var nIn = L.filter(function (r) { return r.direction !== 'out'; }).length, nOut = L.length - nIn, y = '';
    var body = L.map(function (r) {
      var yy = r.event_date === D.UNK ? '날짜 모름' : String(r.event_date).slice(0, 4) + '년', h = '';
      if (yy !== y) { y = yy; h = '<div class="tly" data-yr="1">' + yy + '</div>'; }
      return h + '<div class="li tli ' + (r.direction === 'out' ? 'out' : 'in') + '"><div><b>' + (r.event_date === D.UNK ? '날짜 모름' : md(r.event_date)) + '</b> <span class="pill">' + esc(KO.dir(r.direction)) + '</span><div class="d">' + esc(KO.kindOf(r)) + (r.memo ? ' · ' + esc(r.memo) : '') + '</div></div><div class="a num ' + (r.direction === 'in' ? 'pos' : '') + '">' + won(r.amount) + '</div></div>';
    }).join('');
    return '<h3 class="mh">나와 ' + esc(p.name) + '님과의 추억</h3><p class="sub">' + (first ? String(first.event_date).slice(0, 4) + '년 첫 기록부터 ' : '') + '모두 ' + L.length + '번 마음을 주고받았습니다.</p>'
      + '<div class="seg2 wide tlseg" style="margin-bottom:8px"><button type="button" data-tl="all" aria-pressed="true">전체 ' + L.length + '</button><button type="button" data-tl="in" aria-pressed="false">받은 ' + nIn + '</button><button type="button" data-tl="out" aria-pressed="false">보낸 ' + nOut + '</button></div>'
      + '<div class="list tl" data-show="all" style="max-height:38vh;overflow:auto;margin-bottom:12px">' + body + '</div>';
  }
  function bindMemory() {
    var seg = document.querySelector('.ov .tlseg'), box = document.querySelector('.ov .tl'); if (!seg || !box) return;
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tl]'); if (!b) return; var v = b.getAttribute('data-tl');
      seg.querySelectorAll('[data-tl]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      box.setAttribute('data-show', v);
      var yrs = box.querySelectorAll('.tly');
      yrs.forEach(function (h) { var n = h.nextElementSibling, any = false; while (n && !n.classList.contains('tly')) { if (v === 'all' || n.classList.contains(v)) any = true; n = n.nextElementSibling; } h.style.display = any ? '' : 'none'; });
    });
  }
  function openPerson(k) {
    var p = personList().filter(function (x) { return x.key === k; })[0]; if (!p) return;
    var hist = S.rows.filter(function (r) { return D.key(r.person) === k; });
    setTimeout(bindMemory, 0);
    sheet('<h2>' + esc(p.name) + '</h2><p>보낸 ' + won(p.o) + ' · 받은 ' + won(p.i) + ' · ' + hist.length + '건</p>' + (window.ENVELOPE_CORE.ext && window.ENVELOPE_CORE.ext.cardHtml ? window.ENVELOPE_CORE.ext.cardHtml(p.name) : '') + '' + memoryHtml(p, hist)
      + '<div class="fld"><label>이름 합치기 / 바꾸기</label><input class="in" data-f="rename" maxlength="30" placeholder="새 이름 (이 사람의 모든 기록에 적용)"></div>'
      + '<div class="row spread"><button class="btn" data-m="prep">이 분 경조사비 참고</button><span class="grow"></span><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-m="ok">이름 변경</button></div>').then(function (v) {
      if (!v) return;
      if (v._m === 'prep') { S.prep.person = p.name; S.prep.relation = p.relation || 'etc'; S.tab = 'prep'; return render(); }
      var nn = String(v.rename || '').trim(); if (!nn) return toast('새 이름을 입력해 주세요', true);
      var g = guard([nn]); if (!g.ok) return toast(g.message, true); nn = g.values[0].slice(0, 30);
      var ids = hist.map(function (r) { return r.id; }), jobs = [];
      for (var i = 0; i < ids.length; i += 100) (function (part) { jobs.push(S.sb.from(TABLE).update({ person: nn }).in('id', part).select().then(function (x) { if (x.error) throw x.error; return x.data || []; })); })(ids.slice(i, i + 100));
      Promise.all(jobs).then(function (parts) { var u = {}; parts.forEach(function (a) { a.forEach(function (r) { u[r.id] = r; }); }); S.rows = S.rows.map(function (r) { return u[r.id] || r; }); render(); toast('이름을 바꿨습니다'); }).catch(function (e) { toast('바꾸지 못했습니다 — ' + errMsg(e), true); });
    });
  }

  /* ---------- 분석 (시각 대시보드) ---------- */
  /* 위쪽 한 줄 요약 — 아래 카드(보낸·받은 합계, 돌려드리지 못한 경조사비)와 같은 계산값만 씁니다 */
  function glanceLine(rows) {
    if (!rows.length) return '<div class="dsgl" data-glance="envelope">이 기간에는 기록이 없습니다. 경조사비를 기록하면 주고받은 흐름을 한 줄로 알려 드립니다.</div>';
    var o = 0, i = 0, pm = {};
    rows.forEach(function (r) { var k = D.key(r.person); pm[k] = pm[k] || { o: 0, i: 0 }; if (r.direction === 'out') { o += r.amount; pm[k].o += r.amount; } else { i += r.amount; pm[k].i += r.amount; } });
    var pend = Object.keys(pm).map(function (k) { return pm[k].i - pm[k].o; }).filter(function (x) { return x > 0; });
    var sum = pend.reduce(function (a, b) { return a + b; }, 0);
    var t = rows.length + '건 중 보낸 경조사비는 ' + won(o) + ', 받은 경조사비는 ' + won(i) + '입니다';
    t += pend.length ? ' · 받은 게 더 많아 아직 돌려드리지 못한 분은 ' + pend.length + '명(' + won(sum) + ')입니다.' : ' · 아직 돌려드리지 못한 분은 없습니다.';
    return '<div class="dsgl" data-glance="envelope">' + esc(t) + '</div>';
  }
  /* v3.13.0 연간 관계 보고서 — 내 기록만으로 한 해를 돌아봅니다 */
  function yearReport(yl) {
    var Y = S.dy !== 'all' ? S.dy : (yl.filter(function (y) { return y !== '1990'; })[0] || ''); if (!Y) return '';
    var cur = S.rows.filter(function (r) { return r.event_date !== D.UNK && r.event_date.slice(0, 4) === Y; }); if (!cur.length) return '';
    var prev = S.rows.filter(function (r) { return r.event_date !== D.UNK && r.event_date.slice(0, 4) === String(+Y - 1); });
    var sm = function (a, d) { return a.filter(function (r) { return r.direction === d; }).reduce(function (t, r) { return t + r.amount; }, 0); };
    var o = sm(cur, 'out'), i = sm(cur, 'in'), po = sm(prev, 'out');
    var before = {}; S.rows.forEach(function (r) { if (r.event_date !== D.UNK && r.event_date.slice(0, 4) < Y) before[D.key(r.person)] = 1; });
    var ppl = {}, nw = {}; cur.forEach(function (r) { var k = D.key(r.person); ppl[k] = (ppl[k] || 0) + 1; if (!before[k]) nw[k] = 1; });
    var pk = Object.keys(ppl).sort(function (a, b) { return ppl[b] - ppl[a]; })[0], pn = ''; cur.forEach(function (r) { if (D.key(r.person) === pk) pn = r.person; });
    var rl = {}; cur.forEach(function (r) { rl[r.relation] = (rl[r.relation] || 0) + 1; });
    var rk = Object.keys(rl).sort(function (a, b) { return rl[b] - rl[a]; })[0];
    var att = cur.filter(function (r) { return r.attended; }).length;
    var line = Y + '년에는 ' + Object.keys(ppl).length + '분과 ' + cur.length + '번 마음을 주고받았습니다.';
    var li = ['<li>보낸 마음 ' + won(o) + ' · 받은 마음 ' + won(i) + '</li>',
      '<li>직접 참석한 자리 ' + att + '번</li>',
      '<li>새로 기록이 생긴 분 ' + Object.keys(nw).length + '명</li>'];
    if (rk) li.push('<li>가장 많이 만난 관계는 ' + esc(KO.rel(rk)) + '(' + rl[rk] + '건)</li>');
    if (pk && ppl[pk] > 1) li.push('<li>가장 자주 마주한 분은 ' + esc(pn) + '님(' + ppl[pk] + '건)</li>');
    if (prev.length) li.push('<li>보낸 마음은 지난해보다 ' + (o === po ? '같습니다' : won(Math.abs(o - po)) + (o > po ? ' 늘었습니다' : ' 줄었습니다')) + '</li>');
    return '<div class="card yrr"><h3 class="dhd">' + Y + '년 관계 보고서</h3><p class="sub">' + esc(line) + '</p><ul class="yl">' + li.join('') + '</ul><p class="sub">내가 적은 기록만으로 계산합니다. 다른 사람의 정보는 쓰지 않습니다.</p></div>';
  }
  function viewDash() {
    var yrs = {}; S.rows.forEach(function (r) { yrs[r.event_date.slice(0, 4)] = 1; }); var yl = Object.keys(yrs).sort().reverse();
    if (S.dy !== 'all' && yl.indexOf(S.dy) < 0) S.dy = 'all';
    var rows = S.dy === 'all' ? S.rows : S.rows.filter(function (r) { return r.event_date.slice(0, 4) === S.dy; });
    var h = glanceLine(rows) + '<div class="card"><h2>분석</h2><p class="sub">기록을 한눈에 볼 수 있는 그림입니다. 기간을 골라 보세요.</p><div class="seg2 wrapseg" role="group" aria-label="기간">'
      + ['all'].concat(yl).map(function (y) { return '<button type="button" data-act="dyear" data-v="' + y + '" aria-pressed="' + (S.dy === y) + '">' + (y === 'all' ? '전체' : y === '1990' ? '날짜 모름' : y + '년') + '</button>'; }).join('') + '</div></div>';
    h += yearReport(yl);
    if (!rows.length) return h + '<div class="card empty">이 기간에는 기록이 없습니다. 가계부에 기록을 추가하면 그림이 채워집니다.</div>';
    var o = 0, i = 0, no = 0, ni = 0, att = 0, ab = 0, ppl = {};
    rows.forEach(function (r) { if (r.direction === 'out') { o += r.amount; no++; } else { i += r.amount; ni++; } if (r.attended) att++; else ab++; ppl[D.key(r.person)] = 1; });
    var ap = Math.round(att / rows.length * 100);
    h += '<div class="card"><div class="kpis"><div class="kpi"><div class="l">보낸 경조사비</div><div class="v num">' + won(o) + '</div><div class="s">' + no + '건</div></div><div class="kpi hi"><div class="l">받은 경조사비</div><div class="v num">' + won(i) + '</div><div class="s">' + ni + '건</div></div><div class="kpi"><div class="l">함께한 사람</div><div class="v num">' + Object.keys(ppl).length + '명</div><div class="s">참석 ' + att + ' · 불참 ' + ab + '</div></div></div>'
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
    return h;
  }

  /* ---------- 준비 (경조사비 참고) ---------- */
  /* 받은 모바일 청첩장·부고 문구에서 날짜·시간·장소·링크를 찾아 예정 기록 초안으로 — 문구는 이 기기 안에서만 읽고, 저장은 확인 뒤에만 합니다 */
  function parseInvite(t) {
    t = String(t || ''); var o = { kind: 'wedding', label: '', word: '청첩장', date: '', time: '', place: '', link: '', names: '', relation: 'friend', sub: '' }, m, now = new Date(), y = now.getFullYear();
    m = /https?:\/\/[^\s)>"']+/.exec(t); if (m) o.link = m[0];
    /* 경조사 종류 — 위에서부터 먼저 맞는 것으로 정합니다 */
    var K = [
      [/부고|訃告|별세|영면|상을 당|부친상|모친상|본인상|빙부상|빙모상|장인상|장모상|시부상|시모상|조부상|조모상|형제상|배우자상|장례|빈소|발인|삼가 고인/, 'funeral', '', '부고'],
      [/청첩|결혼식|결혼합니다|화촉|신랑|신부|웨딩|예식/, 'wedding', '', '청첩장'],
      [/돌잔치|돌잡이|첫돌|첫 생일|돌을 맞|백일잔치|백일/, 'baby', '', '초대'],
      [/출산|득남|득녀|순산|아기가 태어/, 'etc', '출산', '소식'],
      [/칠순|팔순|환갑|회갑|고희|희수|산수|미수|생신|생일|반수연/, 'birthday', '', '초대'],
      [/집들이|입주|이사/, 'housewarm', '', '초대'],
      [/개업|오픈식|개원|창립|준공|기념식/, 'etc', '개업', '초대'],
      [/졸업|학위수여/, 'etc', '졸업식', '초대'],
      [/입학/, 'etc', '입학식', '초대'],
      [/퇴임|정년|퇴직|송별|환송/, 'etc', '퇴임식', '초대'],
      [/승진|취임|영전|당선/, 'etc', '승진', '소식'],
      [/상견례/, 'etc', '상견례', '초대'],
      [/병문안|입원|쾌유|수술/, 'etc', '병문안', '소식'],
      [/결혼기념|금혼|은혼|리마인드/, 'etc', '기념일', '초대']
    ];
    for (var k = 0; k < K.length; k++) { if (K[k][0].test(t)) { o.kind = K[k][1]; o.label = K[k][2]; o.word = K[k][3]; break; } if (k === K.length - 1) { o.kind = 'etc'; o.label = ''; o.word = '초대'; } }
    /* 날짜 — 부고는 발인(장례) 날짜를 먼저, 없으면 처음 나온 날짜 */
    var scope = t; if (o.kind === 'funeral' && (m = /발인[^\n]{0,40}/.exec(t))) { var tt = m[0]; if (/\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}[.\/]\d{1,2}/.test(tt)) scope = tt; }
    var mo, da, yy;
    if ((m = /(20\d{2})\s*[년.\-\/]\s*(\d{1,2})\s*[월.\-\/]\s*(\d{1,2})/.exec(scope))) { yy = +m[1]; mo = +m[2]; da = +m[3]; }
    else if ((m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(scope))) { yy = y; mo = +m[1]; da = +m[2]; if (new Date(yy, mo - 1, da) < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30)) yy = y + 1; }
    else if ((m = /(?:^|[^\d])(\d{1,2})[.\/](\d{1,2})(?:\s|\(|$)/.exec(scope))) { yy = y; mo = +m[1]; da = +m[2]; if (new Date(yy, mo - 1, da) < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30)) yy = y + 1; }
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) o.date = yy + '-' + ('0' + mo).slice(-2) + '-' + ('0' + da).slice(-2);
    if ((m = /(오전|오후)\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*반)?/.exec(t))) o.time = m[1] + ' ' + m[2] + '시' + (m[3] ? ' ' + m[3] + '분' : /시\s*반/.test(m[0]) ? ' 30분' : '');
    else if ((m = /(\d{1,2}):(\d{2})/.exec(t))) o.time = m[1] + ':' + m[2];
    if ((m = /(?:장소|예식장|위치|빈소|장례식장|식장)\s*[:：]\s*([^\n]+)/.exec(t))) o.place = m[1].trim().slice(0, 60);
    else { var ls = t.split(/\n/); for (var i = 0; i < ls.length; i++) { if (/웨딩|컨벤션|호텔|예식장|하우스|채플|장례식장|병원|추모|레스토랑|홀/.test(ls[i]) && ls[i].length < 60 && !/https?:/.test(ls[i])) { o.place = ls[i].trim(); break; } } }
    /* 이름 */
    if (o.kind === 'wedding') { if ((m = /신랑\s*[:：]?\s*([가-힣]{2,4})[\s\S]{0,20}?신부\s*[:：]?\s*([가-힣]{2,4})/.exec(t))) o.names = '신랑 ' + m[1] + '·신부 ' + m[2]; }
    if (o.kind === 'funeral') {
      if ((m = /(?:故|고)\s*([가-힣]{2,4})(?:\s*님)?/.exec(t))) o.names = '故 ' + m[1];
      var sj = /([가-힣]{2,4})\s*(?:님\s*)?(부친상|모친상|본인상|빙부상|빙모상|장인상|장모상|시부상|시모상|조부상|조모상|형제상|배우자상)/.exec(t); if (sj) { o.sub = sj[2]; if (!o.names) o.names = sj[1] + ' ' + sj[2]; }
      if (!o.sub && (m = /(부친상|모친상|본인상|빙부상|빙모상|장인상|장모상|시부상|시모상|조부상|조모상|형제상|배우자상)/.exec(t))) o.sub = m[1];
      if ((m = /상주\s*[:：]?\s*([^\n]{2,30})/.exec(t))) o.names = (o.names ? o.names + ' · ' : '') + '상주 ' + m[1].trim();
      if ((m = /발인\s*[:：]?\s*([^\n]{2,30})/.exec(t))) o.sub = (o.sub ? o.sub + ' · ' : '') + '발인 ' + m[1].trim();
    }
    if (o.kind === 'baby' || o.kind === 'birthday') { if ((m = /([가-힣]{2,4})\s*(?:의|이의)?\s*(?:첫\s*돌|돌잔치|돌|백일|생신|칠순|팔순|환갑|회갑)/.exec(t))) o.names = m[1]; }
    /* 보낸 사람 서명으로 관계 짐작 */
    if (/회사|팀|부서|직장|사우|대표|이사님|과장|부장|차장|대리/.test(t)) o.relation = 'work'; else if (/동창|동기|졸업|학번|학교|선배|후배/.test(t)) o.relation = 'school'; else if (/삼촌|이모|고모|사촌|큰아버지|작은아버지|외삼촌|조카|친척/.test(t)) o.relation = 'relative'; else if (/아들|딸|엄마|아빠|부모|동생|언니|오빠|누나|형|가족/.test(t)) o.relation = 'family';
    return o;
  }
  var INV_WORD = {};
  function invSample() { var d = new Date(); d.setDate(d.getDate() + 30); return '[모바일 청첩장] 두 사람이 하나가 되는 날 초대합니다.\n신랑 김민준 · 신부 이서연\n' + d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 토요일 오후 2시\n장소: 서울 [예식장 이름] 3층 그랜드홀\nhttps://example.com/invite/sample'; }
  function viewPrep() {
    var P = S.prep, a = D.advise(S.rows, P), p = people();
    var h = '<div class="card"><h2>청첩장 받았습니다</h2><p class="sub">받은 청첩장·부고·돌잔치·칠순·집들이·개업·졸업 등 경조사 문자나 링크를 붙여 넣으면 날짜와 장소를 찾아 예정 기록으로 만들어 드립니다. 확인하고 저장하면 됩니다.</p>'
      + (S.invShared ? '<p class="warn">공유로 받은 내용입니다. 아래 「일정으로 만들기」를 눌러 확인해 주세요.</p>' : '')
      + '<textarea class="in" id="iv-text" rows="4" maxlength="1500" placeholder="받은 청첩장 문자나 링크를 여기에 붙여 넣습니다">' + esc(S.invText || '') + '</textarea>'
      + '<div class="row" style="margin-top:8px"><button type="button" class="btn pri" data-act="invparse">일정으로 만들기</button><button type="button" class="btn" data-act="invsample">예시 넣기</button></div>'
      + '<p class="sub" style="margin-top:8px">다른 앱의 메시지를 자동으로 읽어 오지는 않습니다. 붙여 넣거나, 안드로이드 크롬에서 앱처럼 설치해 두면 카카오톡 등의 「공유」로 바로 보낼 수 있습니다.</p></div>'
      + '<div class="card"><h2>경조사비 기록하기</h2><p class="sub">경조사가 있을 때마다 바로 남겨 두세요. 이름과 금액만 적으면 됩니다.</p><div class="row" style="gap:8px"><button class="btn pri" data-act="recout" style="flex:1">보낸 경조사비 기록</button><button class="btn" data-act="recin" style="flex:1">받은 경조사비 기록</button></div></div>'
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
      + '<p class="sub" style="margin-top:10px">식사 여부·거리·친밀도·지역과 나이에 따라 달라질 수 있습니다. 최종 금액은 상황에 맞게 정해 주세요.</p>'
      + '<div class="row" style="margin-top:10px"><button class="btn pri" data-act="prepadd">이 금액으로 기록 추가</button></div></div>';
    return h;
  }

  /* ---------- 불러오기 ---------- */
  function viewImp() {
    if (S.imp) return viewPreview();
    return '<div class="card"><h2>한 번에 불러오기</h2><p class="sub">엑셀이나 가계부에 적어 둔 기록을 옮겨 와 주세요. 아래 세 가지 중 편한 방법을 고르면 됩니다. 어느 방법이든 등록하기 전에 미리보기로 확인할 수 있고, 오류가 있는 줄은 따로 알려 드립니다.</p></div>'
      + '<div class="card"><h2>① 엑셀에서 복사해서 붙여넣기 <span class="pill">가장 쉬움</span></h2><p class="sub">엑셀·구글 시트에서 표를 드래그해 복사(Ctrl+C)한 뒤 아래에 붙여넣으세요. 첫 줄이 제목이면 자동으로 알아봅니다.</p><textarea class="in ta" id="im-paste" rows="5" placeholder="날짜 / 구분 / 이름 / 관계 / 금액 …"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" data-act="readpaste">읽어서 미리보기</button></div></div>'
      + '<div class="card"><h2>② CSV 파일로 불러오기 <span class="pill">개인정보가 걱정될 때</span></h2><p class="sub">파일은 <b>내 기기 안에서만 읽습니다</b>(AI나 외부 서버로 보내지 않습니다). 엑셀에서 「다른 이름으로 저장 → CSV」로 저장한 파일을 고르세요. 양식이 필요하면 샘플을 받아 채우세요.</p><div class="row"><button class="btn" data-act="tpl">CSV 양식 받기</button><label class="btn pri filebtn">CSV 파일 선택<input type="file" id="im-file" accept=".csv,.tsv,.txt,text/csv" hidden></label></div></div>'
      + '<div class="card"><h2>③ AI로 정리해서 불러오기</h2><p class="sub">표가 복잡하거나 형식이 제각각일 때 쓰세요. 아래 안내문과 내 자료를 <b>내가 직접</b> 원하는 AI에 붙여넣고, 나온 JSON 결과를 가져오면 됩니다. DATASMITH가 AI에 자료를 대신 보내지는 않습니다. 붙여 넣은 자료는 그 AI 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다.</p>'
      + '<div class="warn">⚠ 가계부에는 <b>다른 사람(경조사 상대)의 정보</b>가 들어 있습니다. AI에 넣기 전에 <b>이름은 가명·이니셜로 바꾸고, 연락처·계좌·주소는 꼭 지워</b> 주세요. 번거롭다면 AI 없이 ①이나 ② 방법을 쓰세요.</div>'
      + '<div class="row"><button class="btn" data-act="aiprompt">1. 안내문 복사하기</button></div>'
      + '<textarea class="in ta" id="im-json" rows="5" placeholder="2. AI가 준 결과(JSON)를 여기에 붙여넣으세요" style="margin-top:8px"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" data-act="readjson">3. 읽어서 미리보기</button></div></div>'
      + '<div class="card"><p class="sub">엑셀 파일(.xlsx)은 바로 읽지 못합니다. ①번처럼 복사해 붙여넣거나, 엑셀에서 CSV로 저장해 주세요. 한 번에 5,000건까지 불러올 수 있습니다.</p></div>';
  }
  function prepareImport(res, source) {
    if (res.error) return toast(res.error, true);
    if (!res.items.length) return toast('읽을 수 있는 줄이 없습니다. 내용을 다시 확인해 주세요.', true);
    var exist = {}; S.rows.forEach(function (r) { exist[D.dupKey(r)] = 1; }); var seen = {};
    res.items.forEach(function (it) { if (it.errors.length) return; var k = D.dupKey(it.entry); it.dup = !!(exist[k] || seen[k]); seen[k] = 1; });
    S.imp = { items: res.items, source: source, skipDup: true, header: res.header, unknown: res.unknown || [] }; render(); window.scrollTo(0, 0);
  }
  function viewPreview() {
    var I = S.imp, ok = I.items.filter(function (x) { return !x.errors.length; }), bad = I.items.length - ok.length, dup = ok.filter(function (x) { return x.dup; }).length, go = ok.length - (I.skipDup ? dup : 0);
    var unkN = ok.filter(function (x) { return x.entry.unk; }).length;
    var h = (unkN ? '<div class="card tint"><b>날짜가 비어 있는 ' + unkN + '건은 「날짜 모름」으로 저장됩니다.</b><p class="sub" style="margin:6px 0 0">월별 분류·분석이 정확하지 않을 수 있습니다. 날짜를 알게 되면 엑셀에서 채워 다시 올리거나, 나중에 기록을 눌러 고치세요.</p></div>' : '') + '<div class="card"><h2>미리보기</h2><p class="sub">총 ' + I.items.length + '줄 중 <b>등록 가능 ' + ok.length + '</b> · 중복 의심 ' + dup + ' · 오류 ' + bad + '. 아직 저장되지 않았습니다.</p>'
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
    if (!f) return; if (/\.xlsx?$/i.test(f.name)) return toast('엑셀 파일은 바로 읽지 못합니다. 엑셀에서 CSV로 저장하거나, 셀을 복사해서 붙여넣어 주세요.', true);
    if (f.size > 5 * 1024 * 1024) return toast('파일은 5MB 이하여야 합니다', true);
    var r = new FileReader(); r.onload = function () {
      var buf = r.result, text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { try { text = new TextDecoder('euc-kr').decode(buf); } catch (e2) { return toast('파일 글자 형식을 읽지 못했습니다. UTF-8 CSV로 저장해 주세요.', true); } }
      prepareImport(D.parseTable(text), 'csv');
    }; r.readAsArrayBuffer(f);
  }

  /* ---------- 설정 ---------- */
  var PLANS = [['연간 관계 보고서', '요약', '전체·통계·인사이트'], ['행사별 맞춤 페이지', '—', '결혼·돌잔치·장례'], ['디지털 카드·초대장', '기본 3종', '고급 테마 전체'], ['개인 맞춤 알림', '달력 추가', '맞춤 시간 알림'], ['메시지 초안 제안', '—', '관계·상황별 초안']];
  var ADS = [['[결혼식장 이름]', '예식장 · 웨딩홀'], ['[꽃 배달 업체]', '축하 화환 · 근조 화환'], ['[예복 대여 업체]', '예복 · 한복 대여']];
  function openPlan() {
    sheet('<h2>프리미엄 안내 <span class="demo-b">시연 화면</span></h2><p class="sub">요금제를 비교하는 화면 예시입니다. 아직 결제는 연결되어 있지 않습니다.</p>'
      + '<div class="card" style="padding:4px 12px"><div class="planr plh"><span></span><b>기본</b><b>프리미엄</b></div>' + PLANS.map(function (x) { return '<div class="planr"><span>' + esc(x[0]) + '</span><em>' + esc(x[1]) + '</em><em class="pp">' + esc(x[2]) + '</em></div>'; }).join('') + '</div>'
      + '<p class="sub">요금은 정해지지 않았습니다. 아래 버튼은 눌러도 결제되지 않습니다.</p>'
      + '<div class="row spread"><button class="btn" data-m="cancel">닫기</button><button class="btn pri grow" data-m="ok">프리미엄 시작하기</button></div>').then(function (v) { if (v && v._m === 'ok') toast('시연 화면입니다. 결제되지 않았습니다'); });
  }
  function viewSet() {
    return '<div class="card"><h2>프리미엄 <span class="demo-b">시연</span></h2><p class="sub">연간 보고서 전체, 행사별 페이지, 고급 카드 등을 쓸 수 있는 유료 요금제입니다. ' + (S.demo ? '지금은 둘러보기라 체험 중으로 보입니다.' : '아직 준비 중입니다.') + '</p><button class="btn pri" data-act="plan">요금제 보기</button></div>'
      + '<div class="card"><h2>경조사 도우미 업체 <span class="demo-b">시연</span></h2><p class="sub">경조사에 필요한 업체를 소개하는 자리 예시입니다. 내 기록은 업체에 전달되지 않습니다.</p>'
      + ADS.map(function (a) { return '<div class="adr"><span class="adb">광고</span><div><b>' + esc(a[0]) + '</b><span>' + esc(a[1]) + '</span></div><i aria-hidden="true">›</i></div>'; }).join('') + '</div>'
      + '<div class="card"><h2>백업 · 복원</h2><p class="sub">내 경조사 기록을 모두 파일 하나로 내려받거나 되돌릴 수 있습니다. 복원하면 같은 기록은 덮어쓰고, 백업에 없는 지금 기록은 지우지 않습니다. (통합 백업에도 들어 있습니다)</p><div class="row"><button class="btn" data-act="bexp">백업 JSON 다운로드</button><label class="btn filebtn">백업 복원<input type="file" id="bk-file" accept=".json,application/json" hidden></label><button class="btn" data-act="csvexp">엑셀용 CSV 내려받기</button></div></div>'
      + '<div class="card"><h2>내 기록 현황</h2><p class="sub">저장된 기록 <b>' + S.rows.length.toLocaleString('ko-KR') + '건</b> (최대 5,000건)</p></div>'
      + '<div class="card"><h2>전체 삭제</h2><p class="sub">경조사 기록이 모두 삭제됩니다. 삭제하면 <b>되돌릴 수 없습니다.</b> 먼저 백업을 내려받으세요.</p><button class="btn dng" data-act="delall">전체 삭제</button></div>'
      + '<div class="card"><h2>개인정보 안내</h2><p class="sub">이 서비스에는 지인의 이름처럼 <b>다른 사람의 정보</b>가 들어갑니다. 경조사에 필요한 이름·관계·금액·날짜를 기록하고, 연락처·계좌번호는 「관리 → 주소록」에 보관할 수 있어요(가계부 메모에 적으면 자동으로 가려집니다). 이 정보는 내 계정에만 저장되고, 지인에게 연락하거나 정보를 보내는 기능은 없습니다. 주민등록번호는 저장되지 않습니다. 자세한 내용은 <a href="/policies/privacy.html">개인정보 처리방침</a>에서 확인해 주세요.</p></div>';
  }
  function backupObj() { return { app: 'lifeties', version: 1, exported_at: new Date().toISOString().slice(0, 19), entries: S.rows.map(function (r) { var o = Object.assign({}, r); delete o.user_id; return o; }) }; }
  function restore(f) {
    if (!f) return; var r = new FileReader(); r.onload = function () {
      var o; try { o = JSON.parse(r.result); } catch (e) { return toast('백업 파일을 읽지 못했습니다. 파일을 확인하고 다시 골라 주세요', true); }
      if (!o || o.app !== 'lifeties' || !Array.isArray(o.entries)) return toast('Lifeties 백업 파일이 아닙니다. 파일을 다시 확인해 주세요', true);
      confirmDlg('백업 복원', '백업에 있는 <b>' + o.entries.length + '건</b>을 불러옵니다. 같은 기록은 백업 내용으로 덮어쓰고, 지금 기록은 지우지 않습니다.', '복원').then(function (ok) {
        if (!ok) return; S.sb.rpc('lifeties_import', { p_json: o }).then(function (x) { if (x.error) throw x.error; return loadAll(); }).then(function () { render(); toast('복원했습니다'); }).catch(function (e) { toast('복원하지 못했습니다 — ' + errMsg(e), true); });
      });
    }; r.readAsText(f);
  }
  function delAll() {
    if (!S.rows.length) return toast('삭제할 기록이 없습니다');
    confirmDlg('전체 삭제', '<b>' + S.rows.length + '건</b>을 모두 삭제합니다. 삭제하면 되돌릴 수 없습니다.', '다음', true).then(function (a) {
      if (!a) return; return confirmDlg('한 번 더 확인', '정말 경조사 기록을 모두 삭제할까요?', '전체 삭제', true, '<label class="chk"><input type="checkbox" data-f="bk" checked><span>삭제 전에 CSV 백업 저장</span></label>').then(function (v) {
        if (!v) return; if (v.bk) download('경조사_전체_백업_' + D.today() + '.csv', D.toCsv(S.rows), 'text/csv;charset=utf-8');
        S.sb.from(TABLE).delete().eq('user_id', S.uid).then(function (x) { if (x.error) throw x.error; S.rows = []; S.sel = {}; render(); toast('모두 삭제했습니다'); }).catch(function (e) { toast('삭제하지 못했습니다 — ' + errMsg(e), true); });
      });
    });
  }

  /* ---------- 이벤트 ---------- */
  var ACT = {
    gohome: function () { S.tab = 'book'; S.selecting = false; S.sel = {}; render(); try { window.scrollTo(0, 0); } catch (e) {} },
    tab: function (b) { S.tab = b.getAttribute('data-v'); S.selecting = false; S.sel = {}; render(); },
    dir: function (b) { S.dir = b.getAttribute('data-v'); S.limit = PAGE; render(); },
    add: function () { var P = S.prep; openEntry({ direction: 'out', kind: 'wedding', event_date: D.today(), person: '', relation: 'friend', amount: 0, gift: 'cash', attended: true, memo: '' }); },
    hmlist: function () { S.dir = 'out'; S.year = D.today().slice(0, 4); S.limit = PAGE; render(); var e = $('lst'); if (e && e.scrollIntoView) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    cmsave: function () { cmBlob(function (b) { if (!b) return toast('그림을 만들지 못했습니다', true); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '카드메시지.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); toast('그림으로 저장했습니다'); }); },
    cmshare: function () { cmBlob(function (b) { if (!b) return; var f = new File([b], '카드메시지.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function () {}); else toast('이 기기에서는 저장 후 직접 보내 주세요', true); }); },
    selmode: function () { S.selecting = !S.selecting; S.sel = {}; render(); },
    selall: function () { filtered().forEach(function (r) { S.sel[r.id] = true; }); drawList(); },
    selnone: function () { S.sel = {}; drawList(); },
    more: function () { S.limit += PAGE; drawList(); },
    view: function (b) { S.view = b.getAttribute('data-v'); try { localStorage.setItem('lifeties.view', S.view); } catch (e) {} S.limit = PAGE; render(); },
    chip: function (b) { var g = b.closest('.cg2'); if (g) chipSet(g, b.getAttribute('data-k'), b.getAttribute('data-v')); },
    freset: function () { ['year', 'kind', 'rel', 'gift', 'att', 'inv'].forEach(function (k) { S[k] = 'all'; S.fx[k] = false; }); S.limit = PAGE; document.querySelectorAll('.cg2').forEach(function (g) { var k = g.getAttribute('data-k'); if (k === 'sort') return; g.classList.remove('col'); g.querySelectorAll('.chp').forEach(function (c) { var on = c.getAttribute('data-v') === 'all'; c.classList.toggle('sel', on); c.setAttribute('aria-pressed', String(on)); }); }); drawList(); },
    mtoggle: function (b) { var k = b.getAttribute('data-k'); S.mopen[k] = !S.mopen[k]; drawList(); },
    dtoggle: function (b) { var k = b.getAttribute('data-k'); S.dopen[k] = !S.dopen[k]; drawList(); },
    dall: function (b) { var on = b.getAttribute('data-v') === '1'; S.dopen = {}; S.mopen = {}; if (on) filtered().forEach(function (r) { S.dopen[r.event_date] = true; S.mopen[r.event_date.slice(0, 7)] = true; }); drawList(); },
    gtoggle: function (b) { var k = b.getAttribute('data-k'); S.gopen[k] = !S.gopen[k]; drawList(); },
    gsel: function (b) { var k = b.getAttribute('data-k'), rs = S.rows.filter(function (r) { return gk(r) === k; }), all = rs.every(function (r) { return S.sel[r.id]; }); rs.forEach(function (r) { S.sel[r.id] = !all; }); drawList(); },
    calsheet: function () { openCal(); },
    democode: function () { var el = $('lt-code'), v = el ? el.value : ''; if (!window.LIFETIES_DEMO) return; window.LIFETIES_DEMO.enter(v).then(function (ok) { if (ok) startDemo().catch(fail); else { var m = $('lt-msg'); if (m) m.textContent = '코드가 맞지 않습니다. 다시 확인해 주세요.'; } }); },
    demoexit: function () { if (window.LIFETIES_DEMO) window.LIFETIES_DEMO.exit(); location.reload(); },
    invsample: function () { S.invText = invSample(); S.invShared = false; render(); },
    invparse: function () {
      var el = $('iv-text'), t = el ? el.value : (S.invText || ''); S.invText = t;
      if (!String(t).trim()) return toast('청첩장 문구나 링크를 붙여 넣어 주세요', true);
      var o = parseInvite(t), d = new Date(); d.setDate(d.getDate() + 14);
      var date = o.date || (d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2));
      var parts = [o.word]; if (o.names) parts.push(o.names); if (o.sub) parts.push(o.sub); if (o.time) parts.push(o.time); if (o.place) parts.push(o.place); if (o.link) parts.push(o.link);
      var memo = parts.join(' · ').slice(0, 200);
      if (!o.date) toast('날짜를 찾지 못했습니다. 직접 확인해 주세요', true);
      S.invShared = false;
      openEntry({ direction: 'out', kind: o.kind, kind_label: o.label || null, event_date: date, person: '', relation: o.relation, amount: 0, gift: 'cash', attended: true, memo: memo });
    },
    plan: function () { openPlan(); },
    ftoggle: function () { fOpen(!S.fopen); },
    calview: function (b) { S.calV = b.getAttribute('data-v') === 'list' ? 'list' : 'cal'; try { localStorage.setItem('lifeties.calv', S.calV); } catch (e) {} render(); },
    calnav: function (b) { var cm = S.calM || D.today().slice(0, 7), y = +cm.slice(0, 4), m = +cm.slice(5, 7) + (+b.getAttribute('data-d')); var dt = new Date(y, m - 1, 1); S.calM = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2); S.calSel = ''; render(); },
    caltoday: function () { S.calM = D.today().slice(0, 7); S.calSel = D.today(); render(); },
    calpick: function (b) { S.calSel = b.getAttribute('data-d'); S.calM = S.calSel.slice(0, 7); render(); },
    addon: function (b) { openEntry({ direction: 'out', kind: 'wedding', event_date: b.getAttribute('data-d'), person: '', relation: 'friend', amount: 0, gift: 'cash', attended: true, memo: '' }); },
    fplus: function () {
      sheet('<h2>경조사 등록</h2><div class="plusm"><button type="button" data-m="rec"><b>경조사 내역 등록</b><span>이미 주고받은 경조사비를 기록합니다</span></button><button type="button" data-m="plan"><b>예정 경조사 등록</b><span>앞으로 참석할 경조사를 미리 등록합니다</span></button><button type="button" data-m="prep"><b>문자로 등록 · 금액 참고</b><span>받은 청첩장·부고 문자를 붙여 넣거나 참고 금액을 확인합니다</span></button><button type="button" data-m="sel"><b>내역 일괄 선택</b><span>여러 건을 골라 한 번에 정리합니다</span></button></div><div class="row spread"><button class="btn" data-m="cancel">닫기</button></div>').then(function (v) {
        if (!v) return; if (v._m === 'rec') ACT.add(); else if (v._m === 'plan') ACT.addplan(); else if (v._m === 'prep') { S.tab = 'prep'; render(); try { window.scrollTo(0, 0); } catch (e) {} } else if (v._m === 'sel') { S.selecting = true; S.sel = {}; render(); }
      });
    },
    send: function (b) { var r = byId(b.getAttribute('data-id')); if (r) openSend(r); },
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
    readjson: function () { var t = $('im-json'); if (!t || !t.value.trim()) return toast('AI 결과를 붙여넣어 주세요', true); prepareImport(D.parseJsonText(t.value), 'ai'); },
    tpl: function () { download('경조사_불러오기_양식.csv', D.TEMPLATE, 'text/csv;charset=utf-8'); },
    aiprompt: function () { sheet('<h2>AI 안내문</h2><p>아래 내용을 전부 복사해 쓰려는 AI 대화창에 붙여넣고, <b>마지막 줄을 내 자료로 바꿔</b> 보내세요. 이름은 가명·이니셜로 바꾸고, 연락처·계좌·주소는 지운 뒤 붙여넣는 걸 권합니다.</p><textarea class="in ta" id="aip" rows="12" readonly>' + esc(D.AI_PROMPT) + '</textarea><div class="row" style="margin-top:10px"><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-copy="#aip">복사</button></div>'); },
    impcancel: function () { S.imp = null; render(); },
    impgo: importGo,
    bexp: function () { download('lifeties-backup-' + D.today() + '.json', JSON.stringify(backupObj(), null, 1), 'application/json'); },
    csvexp: function () { download('경조사_가계부_' + D.today() + '.csv', D.toCsv(S.rows), 'text/csv;charset=utf-8'); },
    delall: delAll, reload: function () { location.reload(); }
  };
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b || !root().contains(b) && b.parentNode.id !== 'toast') { return; } var f = ACT[b.getAttribute('data-act')]; if (f) f(b);
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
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
    document.addEventListener('pointerdown', function (e) { if (S.fopen && e.target && e.target.closest && !e.target.closest('.ft') && !e.target.closest('.ov')) fOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.fopen && !document.querySelector('.ov')) { fOpen(false); var q = $('f-q'); if (q) q.blur(); } });
    document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'f-q' && !S.fopen) fOpen(true); });
    var tm; document.addEventListener('input', function (e) {
      var t = e.target; if (t.id === 'f-q') { S.q = t.value; S.limit = PAGE; clearTimeout(tm); tm = setTimeout(drawList, 150); } else if (t.id === 'pq') { S.pq = t.value; clearTimeout(tm); tm = setTimeout(drawPeople, 150); }
    });
  }
  var _render = render; render = function () { _render(); if (S.tab === 'people') drawPeople(); if (S.tab === 'card') bindCard(); };
  function fail(e) { console.error(e); if (isMissing(e)) { S.missing = true; return render(); } draw('<div class="card"><h2>불러오지 못했습니다</h2><p class="sub">' + esc(errMsg(e)) + '</p><button class="btn pri" data-act="reload">다시 시도</button></div>'); }
  function init() {
    draw('<div class="skel" style="padding:60px 0;text-align:center;color:#9A9994">불러오는 중…</div>');
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    if (window.LIFETIES_DEMO && window.LIFETIES_DEMO.on()) { return startDemo().catch(fail); }
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) { landing(); return; }
      S.uid = s.user.id; return Promise.resolve(S.sb.rpc('lifeties_has_access')).then(function (g) { if (!g || g.error || g.data !== true) { draw('<div class="card"><h2>아직 이용할 수 없습니다</h2><p class="sub">Lifeties는 허용된 계정만 쓸 수 있습니다. 이용을 원하면 ' + MAIL + '로 알려 주세요.</p></div>'); return; } try { S.sb.from(TABLE).select('kind_label').limit(1).then(function (x) { if (x && x.error) S.noLabel = true; }); S.sb.from(TABLE).select('invited').limit(1).then(function (x) { if (x && x.error) S.noInv = true; }); } catch (e) {} return loadAll().then(render); });
    }).catch(fail);
  }
  /* 공유로 들어온 청첩장(안드로이드 설치형 웹앱의 공유 기능): 입력 탭에 채워 두고 확인을 기다립니다 */
  function takeShared() {
    try {
      var q = new URLSearchParams(location.search), t = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join('\n').slice(0, 1500);
      if (!t) return; S.invText = t; S.invShared = true; S.tab = 'prep'; history.replaceState(null, '', location.pathname);
    } catch (e) {}
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); takeShared(); init(); });
  window.ENVELOPE_CORE = { S: S, ACT: ACT, sheet: sheet, confirmDlg: confirmDlg, toast: toast, esc: esc, download: download, opts: opts, render: function () { render(); }, errMsg: errMsg, isMissing: isMissing };
})();
