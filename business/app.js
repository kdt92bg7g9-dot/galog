/* Business — 매출·손익 관리 (2단계: 업종 템플릿 · 기록 입력 · 손익 대시보드 · 백업) */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var MAIL = '<a href="mailto:admin@datasmith.co.kr?subject=%5BBusiness%20%EB%AC%B8%EC%9D%98%5D&body=Business%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀</a>';
  var KIND_KO = { revenue: '매출', cogs: '원가', expense: '운영비' };
  var S = { sb: null, uid: null, profiles: [], pid: null, cats: [], month: ym(new Date()), tab: 'dash', kind: 'revenue', items: [], moves: [], tpl: 'cafe', busy: false, fatal: null, f: { cat: '', word: '', range: 'm' }, fshow: 100, fill: null, rankAll: false, newBeh: 'variable' };

  /* ---------- 유틸 ---------- */
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ym(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function addM(s, n) { var p = s.split('-'); return ym(new Date(+p[0], +p[1] - 1 + n, 1)); }
  function mFirst(s) { return s + '-01'; }
  function mLabel(s) { var p = s.split('-'); return p[0] + '년 ' + (+p[1]) + '월'; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function won(n) { return Math.round(n || 0).toLocaleString('ko-KR') + '원'; }
  function sgn(n) { return (n < 0 ? '-' : '') + Math.abs(Math.round(n || 0)).toLocaleString('ko-KR') + '원'; }
  function pct(a, b, d) { return b > 0 ? (a / b * 100).toFixed(d == null ? 1 : d) + '%' : '-'; }
  function kfmt(n) { var a = Math.abs(n), s = n < 0 ? '-' : ''; if (a >= 1e8) return s + (a / 1e8).toFixed(1).replace(/\.0$/, '') + '억'; if (a >= 1e4) return s + Math.round(a / 1e4).toLocaleString('ko-KR') + '만'; return s + Math.round(a); }
  function toast(t, err, act) {
    var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.className = err ? 'err' : ''; e.textContent = t; e.hidden = false;
    if (act) { var b = document.createElement('button'); b.type = 'button'; b.className = 'tact'; b.textContent = act.label; b.onclick = function () { e.hidden = true; act.fn(); }; e.appendChild(b); }
    clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, err ? 4500 : (act ? 6500 : 2200));
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function isMissing(err) { var m = String(err && (err.message || err.code) || ''); return /42P01|PGRST20[45]|does not exist|schema cache|Could not find/i.test(m); }
  function errMsg(e) { var m = String(e && e.message || e || ''); if (/row-level security|permission denied|NO_PERMISSION/i.test(m) && typeof isMaster === 'function' && !isMaster()) return '이 사업장에서 이 작업을 할 권한이 없습니다. 마스터에게 권한을 요청해 주시길 바랍니다.'; if (/TOO_MANY_ATTEMPTS/.test(m)) return '잘못된 코드를 여러 번 입력했습니다. 10분 뒤에 다시 시도해 주시길 바랍니다.'; if (/ALREADY_MASTER/.test(m)) return '내가 만든 사업장에는 참여할 수 없습니다.'; if (/TOO_MANY_(INVITES|MEMBERS)/.test(m)) return '초대·멤버 수 한도에 도달했습니다. 사용하지 않는 초대를 취소하거나 멤버를 정리해 주시길 바랍니다.'; if (/NOT_MASTER/.test(m)) return '마스터만 할 수 있는 작업입니다.'; if (/row-level security|permission denied/i.test(m)) return 'Business 이용 권한이 없어 저장하지 못했습니다. 플랜 상태를 확인해 주시길 바랍니다.'; if (/NO_ACCESS/.test(m)) return 'Business 이용 권한이 없어 처리하지 못했습니다.'; if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '네트워크 연결을 확인하고 다시 시도해 주시길 바랍니다.'; return m; }
  S.own = function () { var p = curP(); return p ? p.user_id : S.uid; };
  function curP() { return S.profiles.filter(function (p) { return p.id === S.pid; })[0]; }
  function cat(id) { return S.cats.filter(function (c) { return c.id === id; })[0]; }

  /* ---------- 모달 ---------- */
  function sheet(html, validate) {
    return new Promise(function (res) {
      var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = '<div class="sheet">' + html + '</div>'; ov.__validate = validate;
      var prev = document.activeElement;
      function close(v) { document.removeEventListener('keydown', key, true); ov.remove(); if (prev && prev.focus) try { prev.focus(); } catch (e) {} res(v); }
      function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(null); } }
      ov.addEventListener('click', function (e) {
        if (e.target === ov) return close(null);
        var b = e.target.closest('[data-m]'); if (!b) return;
        if (b.getAttribute('data-m') === 'cancel') return close(null);
        var vals = { _m: b.getAttribute('data-m') }; ov.querySelectorAll('[data-f]').forEach(function (f) { vals[f.getAttribute('data-f')] = f.type === 'checkbox' ? f.checked : f.value; });
        if (b.getAttribute('data-m') === 'ok' && ov.__validate && !ov.__validate(vals)) return;
        close(vals);
      });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(ov);
      var first = ov.querySelector('[data-f]') || ov.querySelector('[data-m=ok]'); if (first) first.focus();
      ov.querySelectorAll('[data-fmt]').forEach(function (i) { i.addEventListener('input', fmtAmt); });
    });
  }
  function confirmDlg(title, text, ok, danger) {
    return sheet('<h2>' + esc(title) + '</h2><p>' + text + '</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn ' + (danger ? 'dng' : 'pri') + '" data-m="ok">' + esc(ok) + '</button></div>').then(function (v) { return !!v; });
  }
  /* 삭제는 두 번 확인합니다 (복원할 수 없음 안내) */
  function confirmDelete(what, detail) {
    return confirmDlg(what + ' 삭제', esc(what) + '을(를) 삭제하시겠습니까?' + (detail ? '<br>' + detail : ''), '삭제', true).then(function (a) {
      if (!a) return false;
      return confirmDlg('정말 삭제하시겠습니까?', '삭제한 데이터는 <b>복원할 수 없습니다.</b> 계속하시겠습니까?', '삭제', true);
    });
  }

  /* ---------- 데이터 ---------- */
  function loadProfiles() {
    return S.sb.from('biz_profiles').select('*').order('created_at').then(function (r) {
      if (r.error) throw r.error;
      S.profiles = r.data || [];
      var saved = lsGet('biz.pid');
      if (!S.profiles.some(function (p) { return p.id === S.pid; })) S.pid = (S.profiles.filter(function (p) { return p.id === saved; })[0] || S.profiles[0] || {}).id || null;
    }).then(function () {
      return Promise.resolve(S.sb.from('biz_members').select('*').eq('user_id', S.uid)).then(function (r2) { S.mine = {}; ((r2 && !r2.error && r2.data) || []).forEach(function (m) { S.mine[m.profile_id] = m; }); }).catch(function () { S.mine = {}; });
    });
  }
  function loadCats() {
    if (!S.pid) { S.cats = []; return Promise.resolve(); }
    return S.sb.from('biz_categories').select('*').eq('profile_id', S.pid).order('sort').order('created_at').then(function (r) { if (r.error) throw r.error; S.cats = r.data || []; });
  }
  function loadSummary() {
    if (!canV('report')) return Promise.resolve([]);
    var from = addM(S.month, -5), to = addM(S.month, 1);
    return S.sb.rpc('biz_monthly_summary', { p_profile: S.pid, p_from: mFirst(from), p_to: mFirst(to) }).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function loadEntries() {
    return S.sb.from('biz_entries').select('*').eq('profile_id', S.pid).gte('entry_date', mFirst(S.month)).lt('entry_date', mFirst(addM(S.month, 1))).order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(500)
      .then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }

  function loadInv() {
    if (!S.pid || !canV('inv')) { S.items = []; S.moves = []; return Promise.resolve(); }
    return S.sb.from('biz_items').select('*').eq('profile_id', S.pid).order('created_at').then(function (r) {
      if (r.error) throw r.error; S.items = r.data || [];
      if (!S.items.length) { S.moves = []; return; }
      var all = [];
      var page = function (from) {
        return S.sb.from('biz_stock_moves').select('*').eq('profile_id', S.pid).order('move_date').order('created_at').range(from, from + 999).then(function (r2) {
          if (r2.error) throw r2.error; all = all.concat(r2.data || []);
          if ((r2.data || []).length === 1000 && all.length < 20000) return page(from + 1000);
        });
      };
      return page(0).then(function () { S.moves = all; });
    });
  }
  function invCalc() { return window.BIZ_INV.calc(S.items, S.moves, today(), S.month); }
  function qf(n) { return (Math.round(n * 1000) / 1000).toLocaleString('ko-KR'); }

  /* ---------- 손익 계산 (저장된 기록에서만 계산) ---------- */
  function pnl(rows, month) {
    var t = { R: 0, C: 0, F: 0, V: 0, by: {} };
    rows.forEach(function (x) {
      var xm = x.month.slice(0, 7); if (Array.isArray(month) ? month.indexOf(xm) < 0 : xm !== month) return;
      var c = cat(x.category_id); if (!c) return;
      var v = +x.total; t.by[c.id] = (t.by[c.id] || 0) + v;
      if (c.kind === 'revenue') t.R += v; else if (c.kind === 'cogs') t.C += v; else if (c.behavior === 'fixed') t.F += v; else t.V += v;
    });
    t.GP = t.R - t.C; t.OP = t.GP - t.F - t.V;
    var cr = t.R > 0 ? (t.R - t.C - t.V) / t.R : 0;      // 공헌이익률
    t.bep = (t.F > 0 && cr > 0) ? t.F / cr : (t.F === 0 && t.R > 0 ? 0 : null);
    return t;
  }

  /* ---------- 화면 ---------- */
  function root() { return $('app'); }
  function draw(html) { root().innerHTML = html; var t = document.getElementById('dsth'); if (t && window.DS_THEME) window.DS_THEME.mount(t); }
  function head() {
    var opts = S.profiles.map(function (p) { return '<option value="' + p.id + '"' + (p.id === S.pid ? ' selected' : '') + '>' + esc(p.name) + (p.user_id !== S.uid ? ' (공유)' : '') + '</option>'; }).join('');
    return '<div class="head"><div class="grow"><select class="sel" id="psel" aria-label="사업장 선택">' + opts + '</select></div>' + (S.canOwn === false ? '' : '<button class="btn" data-act="newp">+ 사업장</button>') + '</div>' +
      '<div class="tabs" role="tablist">' + [['dash', '대시보드'], ['entry', '입력'], ['hub', '관리'], ['rep', '보고서'], ['set', '설정']].filter(function (t) { return t[0] === 'hub' || t[0] === 'set' || tabOk(t[0]); }).map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0] || (t[0] === 'hub' && !!SUBS[S.tab])) + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (SUBS[S.tab] ? '<div class="crumb"><button class="btn sm" data-act="tab" data-v="hub">‹ 관리</button><b>' + SUBS[S.tab] + '</b></div>' : '');
  }
  function tabOk(t) { if (t === 'dash') return canV('report'); if (t === 'entry') return canV('entry'); if (t === 'rep') return canV('report'); if (t === 'inv' || t === 'fix' || t === 'asset' || t === 'tax' || t === 'ar' || t === 'goal') return canV(t); if (t === 'cats') return canV('cats') || canV('entry'); if (t === 'members') return isMaster(); return true; }
  function firstTab() { return ['dash', 'entry', 'hub'].filter(tabOk)[0] || 'hub'; }
  function monthBar() {
    var cur = ym(new Date());
    return '<div class="month"><button class="iconb" data-act="mprev" aria-label="이전 달">‹</button><span class="m">' + mLabel(S.month) + '</span><button class="iconb" data-act="mnext" aria-label="다음 달"' + (S.month >= cur ? ' disabled' : '') + '>›</button></div>';
  }

  function viewOnboard(first) {
    var tp = window.BIZ_TEMPLATES, k, cards = '';
    for (k in tp) cards += '<button type="button" class="tpl" data-act="pick" data-v="' + k + '" aria-pressed="' + (S.tpl === k) + '"><b>' + esc(tp[k].name) + '</b><span>' + esc(tp[k].desc) + '</span></button>';
    draw((first ? '<p class="tag">DATASMITH BUSINESS</p><h1 style="margin-top:8px">사업장을 만들면 시작할 수 있습니다</h1><p class="sub" style="margin:6px 0 4px">업종을 고르면 그 업종에 맞는 매출·원가·운영비 항목이 자동으로 채워집니다. 만든 뒤에는 항목을 자유롭게 추가·수정할 수 있습니다.</p>' :
      '<h1>새 사업장 만들기</h1><p class="sub" style="margin:6px 0 4px">업종을 고르면 항목이 자동으로 채워집니다.</p>') +
      '<div class="tpls">' + cards + '</div>' +
      '<div class="fld"><label for="pname">사업장 이름</label><input class="in" id="pname" maxlength="60" placeholder="예: ○○ 커피 로스터리" value=""></div>' +
      '<div class="row"><button class="btn pri" data-act="create">만들기</button>' + (first ? '' : '<button class="btn" data-act="cancelnew">취소</button>') + '</div>' +
      '<p class="note">기록은 안전하게 저장되며, 입력한 금액·내역으로만 손익이 계산됩니다. 계산 결과는 참고용이며 세무·회계 자문이 아닙니다.</p>' + (first ? joinCard() : ''));
  }

  function viewDash() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    Promise.all([loadSummary(), loadInv(), loadFix().catch(function () { return []; }), loadEntries().catch(function () { return []; }), loadBills().catch(function () { return []; }), loadGoals().catch(function () { return []; })]).then(function (rs) {
      var rows = rs[0];
      var t = pnl(rows, S.month), pv = pnl(rows, addM(S.month, -1));
      var has = rows.some(function (x) { return x.month.slice(0, 7) === S.month; });
      var kpi = function (l, v, s, cls, hi, go) { return '<div class="kpi' + (hi ? ' hi' : '') + '"' + (go ? ' data-act="kgo" data-v="' + go + '" role="button" tabindex="0" style="cursor:pointer" aria-label="' + l + ' 내역 보기"' : '') + '><div class="l">' + l + '</div><div class="v num ' + (cls || '') + '">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; };
      var html = head() + monthBar() + glanceLine(t, pv, has);
      var dueN = S.month <= ym(new Date()) ? O.fixDue(rs[2], rs[3], S.month) : [];
      if (dueN.length) { var nearN = S.month === ym(new Date()) ? O.fixNear(dueN, today()) : []; html += '<div class="card tint"><h2>고정비 ' + dueN.length + '건을 아직 기록하지 않았습니다</h2><p class="sub">' + dueN.map(function (x) { return esc(x.fix.name); }).join(' · ') + '</p>' + (nearN.length ? '<p class="sub" style="margin:-6px 0 12px">결제일 · ' + nearN.map(function (x) { return esc(x.fix.name) + ' ' + x.date.slice(5).replace('-', '/') + ' (' + O.dayLabel(x.days) + ')'; }).join(' · ') + '</p>' : '') + '<button class="btn pri" data-act="tab" data-v="fix">한 번에 기록하러 가기</button></div>'; }
      var bsm = canV('ar') ? O.billSummary(rs[4], today()) : null;
      if (bsm && (bsm.overdueN || bsm.soonN)) html += '<div class="card tint"><h2>' + (bsm.overdueN ? '기한이 지난 미수·미지급 ' + bsm.overdueN + '건 (' + won(bsm.overdueAmt) + ')' : '7일 안에 기한이 오는 미수·미지급 ' + bsm.soonN + '건') + '</h2><button class="btn pri" data-act="tab" data-v="ar">확인하러 가기</button></div>';
      if (!has) html += '<div class="card"><div class="empty">이 달에는 기록이 없습니다.<br>「입력」 탭에서 매출과 비용을 기록하면 손익이 자동으로 계산됩니다.<div style="margin-top:14px"><button class="btn pri" data-act="tab" data-v="entry">기록 입력하기</button></div></div></div>';
      html += '<div class="kpis">' +
        kpi('매출', won(t.R), '', '', false, 'revenue') +
        kpi('원가', won(t.C), '원가율 ' + pct(t.C, t.R), '', false, 'cogs') +
        kpi('매출총이익', sgn(t.GP), '총이익률 ' + pct(t.GP, t.R), t.GP < 0 ? 'neg' : '', false, 'gp') +
        kpi('운영비', won(t.F + t.V), '고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V), '', false, 'expense') +
        '</div>' +
        '<div class="kpis"><div class="kpi hi" style="grid-column:1/-1;cursor:pointer" data-act="kgo" data-v="all" role="button" tabindex="0" aria-label="이 달 전체 내역 보기"><div class="l">영업이익(손실) (매출 − 원가 − 운영비)</div><div class="v num ' + (t.OP < 0 ? 'neg' : (t.OP > 0 ? 'pos' : '')) + '" style="font-size:24px">' + sgn(t.OP) + '</div><div class="s">영업이익률 ' + pct(t.OP, t.R) + '</div></div></div>';
      /* 개인 가계부 연동(2026-11-17 대표 지시): 내가 만든 사업장이고 영업이익이 있으면, 가계부에 사업소득으로 옮겨 적는 길(저장은 가계부에서 이용자가 누름) */
      if (curP() && curP().user_id === S.uid && t.OP > 0 && S.month < ym(new Date())) {   /* 끝난 달만(이번 달은 아직 숫자가 바뀜 — 검토 지적) */
        var LS = curP().link_settings || {}, shr = LS.share ? LS.share / 100 : 1, myOP = Math.round(t.OP * shr), pnm = String(curP().name || '내 사업장').slice(0, 40);
        html += LS.entity === 'corp'
          ? '<div class="card" data-ds-new="2026-11-17"><h2>개인 가계부와 연동</h2><p class="sub">법인의 영업이익은 회사 돈이라 개인 수입이 아닙니다. 대표 급여로 받은 돈(통장에 들어온 금액)을 가계부 「급여」로 적으시길 바랍니다.</p><div class="row"><a class="btn pri" href="/asset/book/?add=1&amp;qa=1&amp;kind=income&amp;cat=salary&amp;memo=' + encodeURIComponent((pnm + ' ' + (+S.month.slice(5, 7)) + '월 대표 급여').slice(0, 80)) + '&amp;link=biz:' + curP().id + ':' + S.month + ':salary">가계부에 대표 급여 적기</a></div></div>'
          : '<div class="card" data-ds-new="2026-11-17"><h2>개인 가계부와 연동</h2><p class="sub">' + esc(mLabel(S.month)) + ' 영업이익' + (shr < 1 ? '의 내 몫(' + LS.share + '%) ' : ' ') + won(myOP) + '(세금 전)입니다. 실제로 내 통장에 옮긴 돈을 개인 가계부에 「사업소득」으로 적으시길 바랍니다(영업이익을 채워 두니 옮긴 금액으로 고쳐 저장).</p><div class="row"><a class="btn pri" href="/asset/book/?add=1&amp;qa=1&amp;kind=income&amp;cat=biz&amp;amt=' + myOP + '&amp;memo=' + encodeURIComponent((pnm + ' ' + (+S.month.slice(5, 7)) + '월 사업에서 받은 돈').slice(0, 80)) + '&amp;link=biz:' + curP().id + ':' + S.month + ':draw">가계부에 사업에서 받은 돈 적기</a></div></div>';
      }
      /* 법인: 대표와 회사 사이의 돈(2026-11-17 매핑 — 가지급금·가수금, 참고만). 가지급금은 「가지급·대표 인출·대표 개인」 같은 이름의 항목 금액, 가수금은 이 기기 가계부의 「사업 경비(가게 돈)」 올해 합계 */
      if (curP() && curP().user_id === S.uid && (curP().link_settings || {}).entity === 'corp') {
        var gj = 0; (S.cats || []).forEach(function (c) { if (c.kind !== 'revenue' && /가지급|대표\s*(?:인출|개인)|대표가\s*가져/.test(c.name || '')) gj += t.by[c.id] || 0; });
        var gs = 0; try { var yy = String(new Date().getFullYear()); (JSON.parse(localStorage.getItem('assetly.u.' + S.uid + '.book') || '[]') || []).forEach(function (r) { if (r && r.type === 'entry' && r.kind === 'expense' && r.category === 'bizexp' && String(r.date || '').indexOf(yy) === 0) gs += +r.amount || 0; }); } catch (e) {}
        if (gj > 0 || gs > 0) html += '<div class="card" data-ds-new="2026-11-17"><h2 data-fold-label="대표·회사 돈">대표와 회사 사이의 돈(참고)</h2>' + (gj > 0 ? '<p class="sub">' + esc(mLabel(S.month)) + ' 「가지급·대표 인출」 항목 ' + won(gj) + ' — 대표가 급여 없이 가져간 돈은 회사가 대표에게 빌려준 돈(가지급금)으로 남아 세금 문제가 생길 수 있습니다.</p>' : '') + (gs > 0 ? '<p class="sub">올해 대표 개인 돈으로 낸 사업 경비 ' + won(gs) + '(이 기기 가계부 기준) — 회사가 대표에게 돌려줄 돈(가수금)으로 정리될 수 있습니다.</p>' : '') + '<p class="note">정확한 정리 방법은 세무 전문가와 확인하시길 바랍니다.</p></div>';
      }
      /* 개인사업자가 본인 급여를 비용으로 적으면 이익이 줄고 가계부 수입과 두 번 잡힘(독립 검토 지적) — 알려 주기만 */
      if (curP() && (curP().link_settings || {}).entity === 'sole' && (S.cats || []).some(function (c) { return c.kind !== 'revenue' && /대표\s*급여|사장\s*급여|내\s*월급|본인\s*급여|대표\s*인건비/.test(c.name || '') && t.by[c.id]; }))
        html += '<div class="card" data-ds-new="2026-11-17"><h2>대표 급여 확인</h2><p class="sub">개인사업자는 대표 본인에게 준 돈이 비용이 아니라 「가져간 돈」입니다. 비용으로 적으면 이익이 줄어 보이고, 가계부 수입과 두 번 잡힐 수 있습니다. 정확한 처리는 세무 전문가와 확인하시길 바랍니다.</p></div>';
      if (canV('entry')) html += recentCard(rs[3] || []);
      html += fixedShareCard(t, pv) + rankCard(t) + surgeCard(t, pv);
      // 손익분기점
      var bepHtml;
      if (t.bep === null) bepHtml = '<p class="sub">' + (t.R > 0 ? '현재 원가와 변동비가 매출보다 커서 손익분기점을 계산할 수 없습니다. 원가·변동비를 살펴보시길 바랍니다.' : '매출 기록이 있으면 손익분기점을 계산합니다.') + '</p>';
      else if (t.bep === 0) bepHtml = '<p class="sub">고정비가 없어 첫 매출부터 이익이 납니다.</p>';
      else { var pr = Math.min(100, t.R / t.bep * 100); bepHtml = '<div class="bep" role="img" aria-label="손익분기 달성률 ' + Math.round(pr) + '%"><i class="' + (t.R >= t.bep ? '' : 'lo') + '" style="width:' + pr + '%"></i></div><div class="row" style="justify-content:space-between"><span class="num"><b>' + won(t.bep) + '</b> 필요</span><span class="num muted">달성 ' + Math.round(t.R / t.bep * 100) + '%</span></div><p class="sub" style="margin-top:6px">' + (t.R >= t.bep ? '손익분기점을 ' + won(t.R - t.bep) + ' 넘었습니다.' : '손익분기점까지 ' + won(t.bep - t.R) + ' 남았습니다.') + '</p>'; }
      html += '<div class="card"><h2>손익분기점</h2><p class="sub">고정 운영비를 회수하는 데 필요한 월 매출 = 고정비 ÷ (1 − (원가 + 변동비) ÷ 매출)</p>' + bepHtml + '</div>';
      html += goalCards(t, rs[5], S.month);
      // 재고 요약 (품목이 있을 때)
      if (S.items.length) {
        var iv = invCalc();
        html += '<div class="card"><h2>재고</h2><p class="sub">' + mLabel(S.month) + ' · 입출고 기록으로 계산</p><div class="kpis" style="margin-bottom:8px"><div class="kpi"><div class="l">현재 재고금액</div><div class="v num">' + won(iv.value) + '</div><div class="s">&nbsp;</div></div><div class="kpi"><div class="l">재고 회전율(월)</div><div class="v num">' + (iv.turnover ? iv.turnover.toFixed(2) + '회' : '-') + '</div><div class="s">' + (iv.dio ? '재고일수 ' + Math.round(iv.dio) + '일' : '사용 기록 필요') + '</div></div></div>' +
          (iv.expired + iv.soon + iv.low ? '<p class="sub neg" style="margin-bottom:10px">확인 필요: ' + [iv.expired ? '유통기한 경과 ' + iv.expired + '건' : '', iv.soon ? '임박 ' + iv.soon + '건' : '', iv.low ? '재고 부족 ' + iv.low + '품목' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
          '<button class="btn" data-act="tab" data-v="inv">재고 보기</button></div>';
      }
      // 추이
      html += '<div class="card"><h2>최근 6개월 추이</h2><p class="sub">매출과 영업이익(손실) (단위: 원, 만·억 표기)</p>' + trendSvg(rows) + '<div class="legend"><span><i style="background:var(--gold)"></i>매출</span><span><i style="background:var(--ok)"></i>영업이익(손실)</span><span><i style="background:var(--err)"></i>영업손실</span></div></div>';
      // 손익 계산서
      var lines = function (kind) { return S.cats.filter(function (c) { return c.kind === kind && t.by[c.id]; }).map(function (c) { return '<tr class="s"><td>' + esc(c.name) + '</td><td class="num">' + won(t.by[c.id]) + '</td><td class="num">' + pct(t.by[c.id], t.R) + '</td></tr>'; }).join(''); };
      html += '<div class="card"><h2>손익 계산서</h2><p class="sub">' + mLabel(S.month) + ' · 비율은 매출 대비</p><table class="tbl"><tr><th></th><th>금액</th><th>비율</th></tr>' +
        '<tr class="t"><td>매출</td><td class="num">' + won(t.R) + '</td><td class="num">100%</td></tr>' + lines('revenue') +
        '<tr class="t"><td>원가</td><td class="num">' + won(t.C) + '</td><td class="num">' + pct(t.C, t.R) + '</td></tr>' + lines('cogs') +
        '<tr class="t"><td>매출총이익</td><td class="num">' + sgn(t.GP) + '</td><td class="num">' + pct(t.GP, t.R) + '</td></tr>' +
        '<tr class="t"><td>운영비 (고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V) + ')</td><td class="num">' + won(t.F + t.V) + '</td><td class="num">' + pct(t.F + t.V, t.R) + '</td></tr>' + lines('expense') +
        '<tr class="t"><td>영업이익(손실)</td><td class="num ' + (t.OP < 0 ? 'neg' : '') + '">' + sgn(t.OP) + '</td><td class="num">' + pct(t.OP, t.R) + '</td></tr></table></div>';
      var costs = S.cats.filter(function (c) { return c.kind !== 'revenue' && t.by[c.id]; }).sort(function (a, b) { return t.by[b.id] - t.by[a.id]; }).slice(0, 6);
      // 인사이트
      var ins = [];
      if (t.R > 0 && pv.R > 0) { var d = t.C / t.R * 100 - pv.C / pv.R * 100; if (Math.abs(d) >= 0.5) ins.push('원가율이 지난달(' + pct(pv.C, pv.R) + ')보다 ' + Math.abs(d).toFixed(1) + '%p ' + (d > 0 ? '높아졌습니다.' : '낮아졌습니다.')); var g = (t.R - pv.R) / pv.R * 100; ins.push('매출이 지난달 대비 ' + Math.abs(g).toFixed(1) + '% ' + (g >= 0 ? '늘었습니다.' : '줄었습니다.')); }
      if (t.OP < 0 && costs.length) ins.push('이번 달은 영업손실입니다. 가장 큰 비용 항목은 「' + costs[0].name + '」(' + won(t.by[costs[0].id]) + ')입니다.');
      if (t.R > 0 && t.F / t.R > 0.5) ins.push('고정비가 매출의 ' + pct(t.F, t.R, 0) + '입니다. 매출이 줄면 손익이 크게 흔들릴 수 있습니다.');
      if (ins.length) html += '<div class="card"><h2>이번 달 포인트</h2><ul class="ins" style="margin-top:8px">' + ins.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      html += '<p class="note">모든 수치는 입력한 기록으로만 계산한 참고용 결과이며, 세무·회계 자문이 아닙니다. 부가세·소득세 신고에는 별도의 증빙과 전문가 확인이 필요합니다.</p>';
      html += '<div class="card" data-ds-ins="business" data-ds-key="' + esc(S.pid || '') + '"></div>';   /* 기록 조합 분석(2026-11-16, business/insight.js) */
      draw(html);
    }).catch(fail);
  }

  /* 대시보드 위쪽 한 줄 요약 — 아래 카드(영업이익·지난달 비교·고정비 비중)와 같은 계산값만 씁니다 */
  function glanceLine(t, pv, has) {
    if (!has) return '<div class="dsgl" data-glance="business">' + mLabel(S.month) + '에는 기록이 없습니다. 매출과 비용을 기록하면 손익을 한 줄로 알려 드립니다.</div>';
    /* 값(금액·%)은 색 상자로 강조하고, 누르면 그 값의 자세한 화면으로 갑니다(Asset 과 같은 모양) */
    function g(txt, tab) { return '<button type="button" class="glv" data-act="tab" data-v="' + tab + '">' + esc(txt) + '</button>'; }
    var s1 = esc(mLabel(S.month)) + ' 매출 ' + g(won(t.R), 'entry') + '에 ' + (t.OP >= 0 ? '영업이익 ' + g(won(t.OP), 'rep') : '영업손실 ' + g(won(-t.OP), 'rep')) + '입니다';
    var extra = '';
    if (pv.R > 0 && t.R > 0) { var gr = Math.round((t.R / pv.R - 1) * 100); extra = Math.abs(gr) < 1 ? ', 매출은 지난달과 비슷합니다' : ', 매출은 지난달보다 ' + g(Math.abs(gr) + '%', 'rep') + ' ' + (gr > 0 ? '늘었습니다' : '줄었습니다'); }
    try { var fi = O.fixedInsight(t, S.cats); if (fi && fi.level === 'high') extra += (extra ? ' · ' : ', ') + '고정비 비중이 ' + g(Math.round(fi.share * 100) + '%', 'fix') + '로 높습니다'; } catch (e) {}
    return '<div class="dsgl" data-glance="business">' + s1 + extra + '.</div>';
  }
  /* ---------- 대시보드: 지출 순위 · 고정비 비중 · 급증 알림 (Envelope 의 순위 행, Asset 의 고정비 비중 표현과 같은 디자인 언어) ---------- */
  function kwBtn(id, label) { return tabOk('entry') ? '<button type="button" class="kw" data-act="kwcat" data-id="' + id + '" aria-label="' + esc(label) + ' 내역만 보기">' + esc(label) + '</button>' : esc(label); }
  function behTag(c) { return c.kind === 'cogs' ? '원가' : c.behavior === 'fixed' ? '고정' : '변동'; }
  function rkRow(n, o, right, sub, w) {
    var inner = '<span class="rk num">' + n + '</span><span class="rn"><b>' + esc(o.name) + '</b>' + (o.tag ? ' <em class="tg ' + (o.tag === '고정' ? 'fx' : '') + '">' + o.tag + '</em>' : '') + '</span><span class="rv num">' + right + '</span><span class="rbar" aria-hidden="true"><i style="width:' + Math.max(1, Math.min(100, w)).toFixed(1) + '%"></i></span>' + (sub ? '<span class="rs">' + sub + '</span>' : '');
    return tabOk('entry') ? '<button type="button" class="rkr" data-act="kwcat" data-id="' + o.id + '" aria-label="' + esc(o.name) + ' 내역만 보기">' + inner + '</button>' : '<div class="rkr">' + inner + '</div>';
  }
  function fixedShareCard(t, pv) {
    var fi = O.fixedInsight(t, S.cats); if (fi.level === 'none') return '';
    var pi = O.fixedInsight(pv, S.cats), pc = Math.round(fi.share * 100), top = fi.top;
    var seg = [['원가', t.C, 'c'], ['고정비', t.F, 'f'], ['변동비', t.V, 'v']];
    var h = '<div class="card' + (fi.level === 'high' ? ' tint' : '') + '"><h2>고정비 비중</h2><p class="sub">전체 지출(원가 + 운영비) 중 고정비가 차지하는 비율입니다</p>' +
      '<div class="fxrow"><span class="big num">' + pc + '%</span><span class="sub">고정비 ' + won(fi.fixed) + ' / 전체 지출 ' + won(fi.total) + '</span></div>' +
      '<div class="sbar" role="img" aria-label="전체 지출 중 ' + seg.map(function (x) { return x[0] + ' ' + pct(x[1], fi.total, 0); }).join(', ') + '">' + seg.map(function (x) { return x[1] > 0 ? '<i class="' + x[2] + '" style="width:' + (x[1] / fi.total * 100).toFixed(1) + '%"></i>' : ''; }).join('') + '</div>' +
      '<div class="legend">' + seg.map(function (x) { return '<span><i class="' + x[2] + '"></i>' + x[0] + ' ' + pct(x[1], fi.total, 0) + '</span>'; }).join('') + '</div>';
    if (pi.total > 0) { var dp = (fi.share - pi.share) * 100; h += '<p class="sub" style="margin-top:8px">' + (Math.abs(dp) < 1 ? '지난달(' + Math.round(pi.share * 100) + '%)과 비슷합니다.' : '지난달(' + Math.round(pi.share * 100) + '%)보다 ' + Math.abs(dp).toFixed(1) + '%p ' + (dp > 0 ? '높아졌습니다.' : '낮아졌습니다.')) + '</p>'; }
    if (fi.level === 'nofixed') h += '<div class="hint">고정비로 지정한 운영비가 없습니다. 월세·인건비처럼 매달 비슷하게 나가는 항목은 「항목 관리」에서 고정비로 지정해 주시길 바랍니다.' + (tabOk('cats') ? '<div style="margin-top:8px"><button class="btn sm" data-act="tab" data-v="cats">항목 관리로 이동</button></div>' : '') + '</div>';
    else {
      if (fi.level === 'high') h += '<div class="hint"><b>고정비가 전체 지출의 ' + pc + '%입니다.</b> ' + (top ? '가장 큰 고정비는 ' + kwBtn(top.id, '「' + top.name + '」') + '(' + won(top.amount) + ', 고정비의 ' + Math.round(top.shareOfFixed * 100) + '%)입니다. ' : '') + '줄일 수 있는지 살펴보시길 바랍니다.</div>';
      else h += '<p class="sub" style="margin-top:8px">' + (top ? '가장 큰 고정비는 ' + kwBtn(top.id, '「' + top.name + '」') + '(' + won(top.amount) + ')입니다. ' : '') + '고정비 비중이 ' + Math.round(O.HIGH_FIXED * 100) + '% 이상이면 줄일 수 있는 항목을 짚어 드립니다.</p>';
      h += '<div class="rkl">' + fi.items.slice(0, 3).map(function (x, i) { return rkRow(i + 1, { id: x.id, name: x.name }, won(x.amount), '고정비의 ' + Math.round(x.shareOfFixed * 100) + '%', x.shareOfFixed * 100); }).join('') + '</div>';
    }
    return h + '<p class="note" style="margin-top:10px">고정·변동 구분은 「항목 관리」의 설정을 따릅니다. 바꾸면 모든 달에 같은 기준으로 다시 계산됩니다.</p></div>';
  }
  function rankCard(t) {
    var rk = O.spendRank(t, S.cats); if (!rk.list.length) return '';
    var shown = S.rankAll ? rk.list.slice(0, 10) : rk.list.slice(0, 5);
    var donut = '';
    if (window.DS_VIZ && rk.list.length >= 2) donut = '<div style="margin:6px 0 14px">' + DS_VIZ.donut(rk.list.map(function (x) { return { k: x.id, label: x.name, v: x.amount, show: Math.round(x.share * 100) + '%', tip: won(x.amount) }; }), { act: tabOk('entry') ? 'kwcat' : '', center: [won(rk.total), '전체 지출'], aria: '지출 항목 비중', max: 7 }) + '</div>';
    return '<div class="card"><h2>지출이 많은 항목</h2><p class="sub">' + mLabel(S.month) + ' · 전체 지출 ' + won(rk.total) + ' 대비 비중' + (tabOk('entry') ? ' · 항목을 누르면 그 내역만 모아 봅니다' : '') + '</p>' + donut + '<div class="rkl">' +
      shown.map(function (x, i) { return rkRow(i + 1, { id: x.id, name: x.name, tag: behTag(x) }, won(x.amount) + ' · ' + Math.round(x.share * 100) + '%', '', x.share * 100); }).join('') + '</div>' +
      (rk.list.length > 5 ? '<button class="btn sm" data-act="rankall" style="margin-top:10px">' + (S.rankAll ? '접기' : '전체 보기 (' + Math.min(10, rk.list.length) + '개)') + '</button>' : '') + '</div>';
  }
  function surgeCard(t, pv) {
    var sg = O.surge(t, pv, S.cats); if (!sg.length) return '';
    return '<div class="card"><h2>지난달보다 늘어난 항목</h2><p class="sub">지난달보다 50% 이상, 5만 원 이상 늘어난 항목입니다. 일시적인 지출일 수 있습니다.</p><div class="rkl">' +
      sg.map(function (x) { var c = cat(x.id) || {}; return rkRow('+', { id: x.id, name: x.name, tag: behTag(c) }, '+' + won(x.diff), '지난달 ' + won(x.prev) + ' → 이번 달 ' + won(x.cur) + ' (+' + x.pct + '%)', Math.min(100, x.pct / 3)); }).join('') + '</div></div>';
  }

  function trendSvg(rows, ms0) {
    var ms = ms0 || [], i; if (!ms0) for (i = 5; i >= 0; i--) ms.push(addM(S.month, -i));
    var data = ms.map(function (m) { var t = pnl(rows, m); return { m: m, R: t.R, OP: t.OP }; });
    var max = Math.max.apply(null, data.map(function (d) { return Math.max(d.R, d.OP, 0); })), min = Math.min.apply(null, data.map(function (d) { return Math.min(d.OP, 0); }));
    if (max <= 0 && min >= 0) return '<div class="empty">표시할 기록이 아직 없습니다.</div>';
    var W = 560, H = 190, top = 22, bot = 26, ch = H - top - bot, span = (max - min) || 1, y0 = top + ch * (max / span);
    var gw = W / ms.length, bw = Math.min(30, gw * 0.3), out = '<svg class="trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="최근 6개월 매출과 영업이익(손실) 막대 그래프"><line x1="0" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '" stroke="var(--hair2)"/>';
    data.forEach(function (d, k) {
      var cx = gw * k + gw / 2, hr = d.R / span * ch, hp = Math.abs(d.OP) / span * ch;
      out += '<rect x="' + (cx - bw - 2) + '" y="' + (y0 - hr) + '" width="' + bw + '" height="' + Math.max(hr, d.R > 0 ? 1 : 0) + '" rx="3" fill="var(--gold)"><title>' + mLabel(d.m) + ' 매출 ' + won(d.R) + '</title></rect>';
      out += '<rect x="' + (cx + 2) + '" y="' + (d.OP >= 0 ? y0 - hp : y0) + '" width="' + bw + '" height="' + Math.max(hp, d.OP !== 0 ? 1 : 0) + '" rx="3" fill="' + (d.OP >= 0 ? 'var(--ok)' : 'var(--err)') + '"><title>' + mLabel(d.m) + ' 영업이익(손실) ' + sgn(d.OP) + '</title></rect>';
      if (d.R > 0) out += '<text x="' + (cx - bw / 2 - 2) + '" y="' + (y0 - hr - 5) + '" text-anchor="middle" font-size="11" fill="var(--mid)">' + kfmt(d.R) + '</text>';
      out += '<text x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11.5" fill="var(--mid)">' + (+d.m.split('-')[1]) + '월</text>';
    });
    return out + '</svg>';
  }

  function activeCats(kind) { return S.cats.filter(function (c) { return c.kind === kind && !c.archived; }); }
  function selCat(kind) {
    var cs = activeCats(kind); if (!cs.length) return '';
    var want = (S.catSel && S.catSel[kind]) || lsGet('biz.cat.' + S.pid + '.' + kind);
    return (cs.filter(function (c) { return c.id === want; })[0] || cs[0]).id;
  }
  function dateCtl(key, val) {
    var t = today(), y = plusDays(t, -1), sel = val === t ? '0' : val === y ? '1' : 'x';
    var ch = function (l, v) { return '<button type="button" data-dc="' + v + '" aria-pressed="' + (sel === v) + '">' + l + '</button>'; };
    return '<div class="dctl"><div class="chips">' + ch('오늘', '0') + ch('어제', '1') + ch('다른 날', 'x') + '</div><input class="in dt" type="date" id="dt-' + key + '" data-f="' + key + '" value="' + val + '"' + (sel === 'x' ? '' : ' hidden') + '></div>';
  }
  /* 고정비 불러오기 후보 — 등록한 고정비(고정비 관리) + 등록은 안 했지만 지난달에 기록한 고정비 항목 */
  function fixPicks(rows, prev, fixes) {
    var out = [], cur = ym(new Date()), dim = new Date(+S.month.slice(0, 4), +S.month.slice(5, 7), 0).getDate(), t0 = today();
    var dayOf = function (d) { var x = S.month + '-' + pad(Math.min(d, dim)); return S.month === cur && x > t0 ? t0 : x; };
    fixes.forEach(function (f) {
      var c = cat(f.category_id); if (!f.active || !c || c.archived || f.start_date.slice(0, 7) > S.month || (f.end_date && f.end_date.slice(0, 7) < S.month)) return;
      out.push({ k: 'f' + f.id, name: f.name, amount: +f.amount, cat: c.id, memo: O.fixMarker(f), date: dayOf(f.day_of_month), done: rows.some(function (e) { return e.category_id === c.id && e.memo === O.fixMarker(f); }) });
    });
    fixCats().forEach(function (c) {
      if (fixes.some(function (f) { return f.active && f.category_id === c.id; })) return;
      var pv = prev.filter(function (e) { return e.category_id === c.id; }); if (!pv.length) return;
      out.push({ k: 'c' + c.id, name: c.name, amount: pv.reduce(function (a, e) { return a + (+e.amount); }, 0), cat: c.id, memo: '', date: dayOf(Math.max.apply(null, pv.map(function (e) { return +e.entry_date.slice(8, 10); }))), done: rows.some(function (e) { return e.category_id === c.id; }) });
    });
    return out;
  }

  /* ---------- 내역 찾기 (키워드 필터) ---------- */
  /* 메모 낱말 도우미(2026-11-12 대표 지시): 전에 적은 메모에서 자주 쓴 낱말을 보여 주고, 몇 글자만 쳐도 이어서 완성할 수 있게 합니다(이 달과 지난달 내역 기준) */
  function memoKwBuild(rows) {
    var cnt = {}, shape = {};
    (rows || []).forEach(function (e) { var seen = {}; O.kwTokens(e.memo).forEach(function (x) { if (!x.w) return; var k = x.t.toLowerCase(); if (seen[k]) return; seen[k] = 1; cnt[k] = (cnt[k] || 0) + 1; if (!shape[k]) shape[k] = x.t; }); });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b); }).slice(0, 200).map(function (k) { return shape[k]; });
  }
  function memoSgHtml(val) {
    var kw = S.memoKw || []; if (!kw.length) return '';
    var m = String(val || '').match(/([^\s,./()\[\]{}:;!?'"~·]*)$/), tok = (m ? m[1] : '').toLowerCase(), used = {};
    O.kwTokens(val).forEach(function (x) { if (x.w) used[x.t.toLowerCase()] = 1; });
    var list = tok ? kw.filter(function (k) { return k.toLowerCase().indexOf(tok) === 0 && k.toLowerCase() !== tok; }).concat(kw.filter(function (k) { var l = k.toLowerCase(); return l.indexOf(tok) > 0; })) : kw.filter(function (k) { return !used[k.toLowerCase()]; });
    list = list.slice(0, 8); if (!list.length) return '';
    return '<span class="sub" style="margin:0 4px 0 0;align-self:center">' + (tok ? '이어서 쓰기' : '자주 쓴 말') + '</span>' + list.map(function (k) { return '<button type="button" data-act="memokw" data-v="' + esc(k) + '">' + esc(k) + '</button>'; }).join('');
  }
  function fActive() { return !!(S.f.cat || S.f.word); }
  function allRows() { return (S.rows || []).concat(S.yr ? S.yr.rows : []); }
  function fSrc() { return fActive() && S.f.range === 'y' ? (S.yr ? S.yr.rows : []) : (S.rows || []); }
  function fList() { var src = fSrc(); return (fActive() ? src.filter(function (e) { return O.entryMatch(e, cat(e.category_id), S.f); }) : src).slice().sort(function (a, b) { return a.entry_date < b.entry_date ? 1 : a.entry_date > b.entry_date ? -1 : String(b.created_at) > String(a.created_at) ? 1 : -1; }); }
  function memoHtml(m) {
    return O.kwTokens(m).map(function (x) { return x.w ? '<button type="button" class="kw w' + (S.f.word && S.f.word.toLowerCase() === x.t.toLowerCase() ? ' on' : '') + '" data-act="kw" data-v="' + esc(x.t) + '" aria-label="「' + esc(x.t) + '」 내역만 보기">' + esc(x.t) + '</button>' : esc(x.t); }).join('');
  }
  /* 최근에 적은 기록(2026-11-16 대표 지시 「등록·관리·수정이 쉬워야」): 대시보드에서 이 달 최근 5건을 보고 바로 고치거나 지웁니다.
     고치기는 내역 화면의 「기록 수정」 창(edit), 지우기는 같은 확인 창을 거칩니다. 고칠 권한이 있는 사람에게만 단추가 보입니다. */
  function recentCard(list) {
    if (!list.length) return '';
    S.rows = list;   /* 같은 달 내역 — 고치기 창이 찾을 수 있게 */
    var L = list.slice().sort(function (a, b) { var x = String(a.updated_at || a.created_at || ''), y = String(b.updated_at || b.created_at || ''); return x < y ? 1 : x > y ? -1 : 0; }).slice(0, 5), ed = canE('entry');
    return '<div class="card ds-recent" data-ds-new="2026-11-16"><h2 data-fold-label="최근 기록">최근에 적은 기록</h2><ul class="rcl">' + L.map(function (e) {
      var c = cat(e.category_id);
      return '<li><span class="rct"><b>' + (c ? esc(c.name) : '(삭제된 항목)') + ' · ' + won(e.amount) + '</b><small>' + KIND_KO[c ? c.kind : 'expense'] + ' · ' + e.entry_date.slice(5).replace('-', '/') + (e.memo ? ' · ' + esc(String(e.memo).slice(0, 30)) : '') + '</small></span>'
        + (ed ? '<span class="rca"><button type="button" class="btn sm" data-act="edit" data-id="' + e.id + '">고치기</button><button type="button" class="btn sm rdel" data-act="rdel" data-id="' + e.id + '">지우기</button></span>' : '') + '</li>';
    }).join('') + '</ul></div>';
  }
  function entRow(e) {
    var c = cat(e.category_id), nm = S.nm || {};
    return '<div class="li tap" role="button" tabindex="0" data-act="edit" data-id="' + e.id + '"><div><span class="pill ' + (c && c.kind === 'revenue' ? 'rev' : c && c.kind === 'cogs' ? 'cogs' : '') + '">' + KIND_KO[c ? c.kind : 'expense'] + '</span>' +
      (c ? '<button type="button" class="kw' + (S.f.cat === c.id ? ' on' : '') + '" data-act="kwcat" data-id="' + c.id + '" aria-label="' + esc(c.name) + ' 내역만 보기">' + esc(c.name) + '</button>' : '(삭제된 항목)') + '</div><div class="a num ' + (c && c.kind === 'revenue' ? 'pos' : '') + '">' + won(e.amount) + '</div>' +
      '<div class="d">' + e.entry_date.slice(5).replace('-', '/') + (S.f.range === 'y' && fActive() ? ' (' + e.entry_date.slice(0, 4) + ')' : '') + (e.memo ? ' · ' + memoHtml(e.memo) : '') + (e.created_by && e.created_by !== S.uid && nm[e.created_by] ? ' · ' + esc(nm[e.created_by]) : '') + '</div><div class="chev" aria-hidden="true">›</div></div>';
  }
  function entBody() {
    var act = fActive(), list = fList(), cap = act ? S.fshow : list.length, h = '';
    if (act) {
      var cc = S.f.cat && cat(S.f.cat), yr = S.month.slice(0, 4);
      h += '<div class="fchips">' + (S.f.cat ? '<button type="button" class="fchip" data-act="kwclr" data-v="cat" aria-label="항목 필터 해제">항목 · ' + esc(cc ? cc.name : '(삭제된 항목)') + ' <span aria-hidden="true">✕</span></button>' : '') +
        (S.f.word ? '<button type="button" class="fchip" data-act="kwclr" data-v="word" aria-label="단어 필터 해제">단어 · ' + esc(S.f.word) + ' <span aria-hidden="true">✕</span></button>' : '') +
        '<button type="button" class="btn sm" data-act="kwclr" data-v="all">모두 해제</button></div>' +
        '<div class="seg two" style="margin:10px 0" role="group" aria-label="찾는 기간"><button type="button" data-act="kwrange" data-v="m" aria-pressed="' + (S.f.range === 'm') + '">' + (+S.month.slice(5)) + '월</button><button type="button" data-act="kwrange" data-v="y" aria-pressed="' + (S.f.range === 'y') + '">' + yr + '년 전체</button></div>';
      var rev = 0, exp = 0; list.forEach(function (e) { var c = cat(e.category_id); if (c && c.kind === 'revenue') rev += +e.amount; else exp += +e.amount; });
      h += '<div class="fsum"><b class="num">' + list.length + '건</b>' + (list.length ? ' · ' + (rev && exp ? '매출 ' + won(rev) + ' · 지출 ' + won(exp) : rev ? '합계 ' + won(rev) + ' (매출)' : '합계 ' + won(exp)) : '') + '</div>';
      if (list.length) h += '<div class="row" style="margin:0 0 4px"><button type="button" class="btn sm" data-act="kwcsv">이 목록 엑셀(CSV)</button></div>';
    } else h += '<p class="sub">' + list.length + '건' + (list.length >= 500 ? ' (최근 500건만 표시)' : '') + (list.length ? ' · 눌러서 수정·삭제 · 항목 이름이나 메모의 단어를 누르면 그 내역만 모아 봅니다' : '') + '</p>';
    h += '<div class="list">' + (list.length ? list.slice(0, cap).map(entRow).join('') : '<div class="empty">' + (act ? '조건에 맞는 내역이 없습니다.<br>단어를 바꾸거나 필터를 해제해 보시길 바랍니다.' : '이 달에 입력한 기록이 없습니다.') + '</div>') + '</div>';
    if (list.length > cap) h += '<button type="button" class="btn" data-act="kwmore" style="width:100%;margin-top:10px">더 보기 (' + (list.length - cap) + '건 남음)</button>';
    return h;
  }
  function refreshBody() {
    if (!fActive()) S.f.range = 'm';
    var el = $('elist-body'); if (el) el.innerHTML = entBody();
    var h = $('elist') && $('elist').querySelector('h2'); if (h) h.textContent = (fActive() && S.f.range === 'y' ? S.month.slice(0, 4) + '년' : mLabel(S.month)) + ' 내역';
  }
  function loadYear() {
    var y = S.month.slice(0, 4); if (S.yr && S.yr.y === y) return Promise.resolve();
    return fetchEntries(y + '-01-01', (+y + 1) + '-01-01').then(function (rows) { S.yr = { y: y, rows: rows }; });
  }
  /* 필터가 바뀐 뒤 목록만 다시 그려요(입력칸·스크롤 유지). 올해 기간이면 필요한 기록을 먼저 불러옵니다 */
  function applyFilter() {
    S.fshow = 100;
    if (S.f.range === 'y' && fActive()) return loadYear().then(refreshBody).catch(function (e) { toast(errMsg(e), true); });
    refreshBody(); return Promise.resolve();
  }
  function wordsBlock() {
    var ws = O.topWords(fSrc(), cat, 8);
    if (!ws.length) return '';
    return '<details class="memo"><summary>자주 나오는 단어로 모아보기</summary><p class="sub" style="margin:4px 0 0">메모에 두 번 이상 나온 단어를 지출 금액이 큰 순서로 보여 줍니다. 거래처·품목 이름을 메모에 적어 두면 한 번에 모아 볼 수 있습니다.</p><div class="chips">' +
      ws.map(function (x) { return '<button type="button" data-act="kw" data-v="' + esc(x.w) + '" aria-pressed="' + (!!S.f.word && S.f.word.toLowerCase() === x.w.toLowerCase()) + '">' + esc(x.w) + ' · ' + x.n + '건 · ' + kfmt(x.sum) + '</button>'; }).join('') + '</div></details>';
  }

  function viewEntry() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    var prevM = addM(S.month, -1);
    S.yr = null;
    Promise.all([loadEntries(), S.sb.from('biz_entries').select('*').eq('profile_id', S.pid).gte('entry_date', mFirst(prevM)).lt('entry_date', mFirst(S.month)).limit(500), loadNames(), canV('fix') ? loadFix().catch(function () { return []; }) : Promise.resolve([]), fActive() && S.f.range === 'y' ? loadYear() : Promise.resolve()]).then(function (rs) {
      var nm = rs[2] || {};
      if (rs[1].error) throw rs[1].error;
      var rows = rs[0], prev = rs[1].data || [], fixes = rs[3] || [];
      S.nm = nm; S.rows = rows; S.fixes = fixes; S.memoKw = memoKwBuild(rows.concat(prev));
      var cats = activeCats(S.kind), sc = selCat(S.kind), cur = ym(new Date()), dflt = S.month === cur ? today() : mFirst(S.month);
      var fl = S.fill && S.fill.month === S.month ? S.fill : null;
      if (S.entryDate && S.entryDate.slice(0, 7) === S.month) dflt = S.entryDate;
      if (fl) { dflt = fl.date; sc = fl.cat; }
      var picks = fixPicks(rows, prev, fixes); S.picks = picks;
      var pickHtml = picks.length ? '<div class="fld" style="margin-top:12px"><label>고정비 불러오기</label><div class="chips fp">' + picks.map(function (x) { return '<button type="button" data-act="fixpick" data-k="' + x.k + '" aria-pressed="' + (!!fl && fl.k === x.k) + '"' + (x.done ? ' class="done" aria-label="' + esc(x.name) + ' (이번 달 기록됨)"' : '') + '>' + esc(x.name) + ' ' + kfmt(x.amount) + (x.done ? ' ✓' : '') + '</button>'; }).join('') + '</div>' +
        (fl ? '<p class="sub" style="margin-top:8px">「' + esc(fl.name) + '」 고정비를 불러왔습니다. 금액·날짜는 바꿔도 됩니다. <button type="button" class="btn sm" data-act="fillclr">불러오기 취소</button></p>' : '<p class="sub" style="margin-top:6px">눌러서 항목·금액·날짜를 채웁니다. 저장은 직접 눌러 주시길 바랍니다.</p>') + '</div>' : '';
      var form = '<div class="card"><h2>기록 입력</h2>' + (window.DS_OCR ? '<div class="fld" data-ds-new="2026-11-16" style="margin-top:8px"><button type="button" class="btn sm" id="e-ocr">영수증·거래명세서 사진으로 채우기</button><p class="sub" id="e-ocr-st" role="status" style="margin-top:6px"></p></div>' : '') + pickHtml +
        '<div class="seg" style="margin:10px 0 14px">' + ['revenue', 'cogs', 'expense'].map(function (k) { return '<button type="button" data-act="kind" data-v="' + k + '" aria-pressed="' + (S.kind === k) + '">' + KIND_KO[k] + '</button>'; }).join('') + '</div>' +
        '<div class="fld"><label for="e-amt">금액 (원)</label><input class="in big num" id="e-amt" inputmode="numeric" autocomplete="off" placeholder="0" value="' + (fl ? Math.round(fl.amt).toLocaleString('ko-KR') : '') + '"><div class="chips q">' +
        [[10000, '+1만'], [50000, '+5만'], [100000, '+10만'], [500000, '+50만'], [1000000, '+100만']].map(function (q) { return '<button type="button" data-act="addamt" data-v="' + q[0] + '">' + q[1] + '</button>'; }).join('') + '<button type="button" data-act="clramt" aria-label="금액 지우기">지움</button></div></div>' +
        '<div class="fld"><label>항목</label>' + (cats.length ? '<div class="chips c">' + cats.map(function (c) { return '<button type="button" data-act="cat" data-v="' + c.id + '" aria-pressed="' + (c.id === sc) + '">' + esc(c.name) + '</button>'; }).join('') + '</div>' : '<p class="sub">이 구분에 항목이 없습니다. 「항목」 탭에서 먼저 추가해 주시길 바랍니다.</p>') + '</div>' +
        '<div class="fld"><label>날짜</label>' + dateCtl('e-date', dflt) + '</div>' +
        '<div class="fld" style="margin-top:12px"><label for="e-memo">메모 (선택)</label><input class="in" id="e-memo" maxlength="200" placeholder="예: 점심 매출 합계" autocomplete="off" value="' + esc(fl ? fl.memo : '') + '"><div id="e-memo-sg" class="chips" style="margin-top:8px" aria-live="polite">' + memoSgHtml(fl ? fl.memo : '') + '</div></div>' +
        '<button class="btn pri" data-act="save" style="width:100%;min-height:50px;margin-top:14px;font-size:15px"' + (cats.length ? '' : ' disabled') + '>저장</button></div>';
      // 지난달 고정비 불러오기: 지난달에는 있고 이번 달에는 아직 없는 고정 운영비
      var cand = S.cats.filter(function (c) { return c.kind === 'expense' && c.behavior === 'fixed' && !c.archived; }).map(function (c) {
        var pv = prev.filter(function (e) { return e.category_id === c.id; }), has = rows.some(function (e) { return e.category_id === c.id; });
        if (!pv.length || has) return null;
        return { cat: c, amount: pv.reduce(function (a, e) { return a + (+e.amount); }, 0), day: Math.max.apply(null, pv.map(function (e) { return +e.entry_date.slice(8, 10); })) };
      }).filter(Boolean);
      S.cand = cand;
      var carry = cand.length ? '<div class="card tint"><h2>지난달 고정비 불러오기</h2><p class="sub">' + cand.map(function (x) { return esc(x.cat.name) + ' ' + kfmt(x.amount); }).join(' · ') + '</p><button class="btn" data-act="carry">한 번에 불러오기</button></div>' : '';
      var yrLabel = fActive() && S.f.range === 'y' ? S.month.slice(0, 4) + '년' : mLabel(S.month);
      draw(head() + monthBar() + (canE('entry') ? form : roBanner()) + (canE('entry') ? carry : '') + '<div class="card" id="elist"><h2>' + yrLabel + ' 내역</h2>' +
        '<div class="fld" style="margin:8px 0 6px"><input class="in" id="kw-q" type="search" maxlength="40" autocomplete="off" enterkeyhint="search" placeholder="항목·메모 검색 (예: 월세)" aria-label="내역 검색" value="' + esc(S.f.word) + '"></div>' +
        wordsBlock() + '<div id="elist-body" style="margin-top:8px">' + entBody() + '</div></div>');
      if (S.fgo) { S.fgo = false; var el = $('elist'); if (el && el.scrollIntoView) try { el.scrollIntoView({ block: 'start' }); } catch (e) {} }
    }).catch(fail);
  }

  var MOVE_KO = { in: '입고', use: '사용', waste: '폐기', adjust: '조정' };
  function dLabel(d) { return d < 0 ? Math.abs(d) + '일 경과' : d === 0 ? '오늘 만료' : 'D-' + d; }
  function viewInv() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    loadInv().then(function () {
      var iv = invCalc(), tp = curP(), sug = (window.BIZ_TEMPLATE_ITEMS || {})[tp && tp.template_key];
      var html = head() + monthBar();
      html += '<div class="kpis"><div class="kpi"><div class="l">현재 재고금액</div><div class="v num">' + won(iv.value) + '</div><div class="s">평균단가 기준</div></div>' +
        '<div class="kpi"><div class="l">월 사용원가</div><div class="v num">' + won(iv.usage) + '</div><div class="s">폐기 ' + won(iv.waste) + '</div></div>' +
        '<div class="kpi hi"><div class="l">재고 회전율 (월)</div><div class="v num">' + (iv.turnover ? iv.turnover.toFixed(2) + '회' : '-') + '</div><div class="s">사용원가 ÷ 평균재고</div></div>' +
        '<div class="kpi hi"><div class="l">재고일수</div><div class="v num">' + (iv.dio ? Math.round(iv.dio) + '일' : '-') + '</div><div class="s">짧을수록 빨리 소진</div></div></div>';
      if (iv.alerts.length) html += '<div class="card"><h2>확인이 필요합니다</h2><ul class="ins" style="margin-top:8px">' + iv.alerts.map(function (a) {
        return '<li>' + (a.t === 'low' ? esc(a.name) + ' 재고 부족 — 현재 ' + qf(a.qty) + esc(a.unit) + ' (안전재고 ' + qf(a.min) + esc(a.unit) + ')' : esc(a.name) + ' ' + qf(a.qty) + esc(a.unit) + ' 유통기한 ' + (a.t === 'exp' ? '<b class="neg">' + dLabel(a.days) + '</b>' : '<b>' + dLabel(a.days) + '</b>')) + '</li>'; }).join('') + '</ul></div>';
      if (!S.items.length) {
        html += '<div class="card"><h2>재고 품목을 등록해 보시길 바랍니다</h2><p class="sub">재료·상품의 입고와 사용을 기록하면 재고 금액, 회전율, 유통기한 임박 알림이 자동으로 계산됩니다.</p>' +
          (sug ? '<button class="btn pri" data-act="sugg">' + esc(window.BIZ_TEMPLATES[tp.template_key].name) + ' 추천 품목 ' + sug.length + '개 추가</button>' : '') + '</div>';
      } else {
        html += '<div class="card"><h2>품목</h2><p class="sub">' + S.items.filter(function (i) { return !i.archived; }).length + '개 · 입고·사용을 바로 기록할 수 있습니다</p><div class="list">' + iv.items.map(function (r) {
          var it = r.item, flag = r.expired.length ? '<span class="pill" style="color:var(--err);border-color:var(--err)">유통기한 경과</span>' : r.soon.length ? '<span class="pill" style="color:var(--gold);border-color:var(--gold)">임박</span>' : r.low ? '<span class="pill" style="color:var(--gold);border-color:var(--gold)">부족</span>' : '';
          return '<div class="li" style="' + (it.archived ? 'opacity:.55' : '') + '"><div>' + flag + '<b>' + esc(it.name) + '</b>' + (it.archived ? ' <span class="muted">(보관)</span>' : '') + '</div><div class="a num">' + qf(r.qty) + ' ' + esc(it.unit) + '</div>' +
            '<div class="d">평균 ' + won(r.avg) + '/' + esc(it.unit) + ' · 금액 ' + won(r.value) + (r.next ? ' · 가장 빠른 유통기한 ' + r.next.exp.slice(5).replace('-', '/') + ' (' + dLabel(r.next.days) + ')' : '') + '</div>' +
            '<div class="acts"><button class="btn sm" data-act="mv" data-k="in" data-id="' + it.id + '">입고</button><button class="btn sm" data-act="mv" data-k="use" data-id="' + it.id + '">사용</button><button class="btn sm" data-act="more" data-id="' + it.id + '">더보기</button></div></div>';
        }).join('') + '</div></div>';
      }
      html += '<div class="card"><h2>품목 추가</h2><div class="fld"><label for="ni-name">품목 이름</label><input class="in" id="ni-name" maxlength="40" placeholder="예: 우유"></div>' +
        '<div class="grid2"><div class="fld"><label for="ni-unit">단위</label><input class="in" id="ni-unit" maxlength="10" list="units" placeholder="개" value="개"><datalist id="units"><option>개<option>kg<option>g<option>L<option>ml<option>병<option>팩<option>박스<option>통</datalist></div>' +
        '<div class="fld"><label for="ni-min">안전재고 (선택)</label><input class="in num" id="ni-min" inputmode="decimal" placeholder="이 이하면 알림"></div></div>' +
        '<div class="fld"><label for="ni-shelf">기본 유통기한 일수 (선택)</label><input class="in num" id="ni-shelf" inputmode="numeric" placeholder="입고 시 만료일 자동 입력 · 예: 7"></div><button class="btn pri" data-act="additem">품목 추가</button></div>';
      var ms = S.moves.filter(function (m) { return m.move_date >= mFirst(S.month) && m.move_date < mFirst(addM(S.month, 1)); }).slice().reverse().slice(0, 40);
      if (S.items.length) html += '<div class="card"><h2>' + mLabel(S.month) + ' 입출고 내역</h2><p class="sub">최근 ' + ms.length + '건</p><div class="list">' + (ms.length ? ms.map(function (m) {
        var it = S.items.filter(function (i) { return i.id === m.item_id; })[0] || { name: '(삭제된 품목)', unit: '' };
        return '<div class="li"><div><span class="pill ' + (m.kind === 'in' ? 'rev' : m.kind === 'use' ? '' : 'cogs') + '">' + MOVE_KO[m.kind] + '</span>' + esc(it.name) + '</div><div class="a num">' + (m.kind === 'adjust' && m.qty > 0 ? '+' : '') + qf(m.qty) + ' ' + esc(it.unit) + '</div><div class="d">' + m.move_date.slice(5).replace('-', '/') + (m.unit_cost != null ? ' · 단가 ' + won(m.unit_cost) : '') + (m.expiry_date ? ' · 유통기한 ' + m.expiry_date.slice(5).replace('-', '/') : '') + (m.memo ? ' · ' + esc(m.memo) : '') + '</div><div class="acts"><button class="btn sm dng" data-act="delmv" data-id="' + m.id + '">삭제</button></div></div>';
      }).join('') : '<div class="empty">이 달 입출고 기록이 없습니다.</div>') + '</div></div>';
      html += '<p class="note">재고금액은 이동평균 단가로, 사용·폐기 원가는 그 시점 평균단가로 계산하며 유통기한은 빠른 입고분부터 소진된 것으로(선입선출) 봅니다. 참고용 계산이며 실제 재고와 다를 수 있으니 주기적으로 「실사 조정」으로 맞춰 주시길 바랍니다. 사용원가는 「입력」 탭의 원가 기록과 별도입니다.</p>';
      draw(html);
    }).catch(fail);
  }

  function viewCats() {
    var ed = canE('cats');
    var sec = function (kind) {
      var cs = S.cats.filter(function (c) { return c.kind === kind; }), isE = kind === 'expense';
      return '<div class="card"><h2>' + KIND_KO[kind] + ' 항목</h2><p class="sub">' + ({ revenue: '돈이 들어오는 경로', cogs: '팔린 만큼 드는 재료·외주비 (원가율 계산에 쓰임)', expense: '고정비는 매출과 상관없이 매달 나가는 돈(월세·인건비·보험료), 변동비는 매출·작업량에 따라 달라지는 돈(수수료·소모품·마케팅)입니다. 이 구분으로 대시보드와 보고서의 고정비 비중이 계산됩니다.' })[kind] + '</p>' +
        (cs.length ? cs.map(function (c) { return '<div class="cat' + (c.archived ? ' ar' : '') + (isE ? ' e' : '') + '"><span class="nm">' + esc(c.name) + '</span>' +
          (isE ? (ed ? '<div class="bseg" role="group" aria-label="' + esc(c.name) + ' 고정비·변동비 구분"><button type="button" data-act="beh" data-id="' + c.id + '" data-v="fixed" aria-pressed="' + (c.behavior === 'fixed') + '">고정비</button><button type="button" data-act="beh" data-id="' + c.id + '" data-v="variable" aria-pressed="' + (c.behavior !== 'fixed') + '">변동비</button></div>' : '<span class="pill">' + (c.behavior === 'fixed' ? '고정비' : '변동비') + '</span>') : '') +
          (ed ? '<button class="btn sm" data-act="ren" data-id="' + c.id + '">이름</button>' +
          '<button class="btn sm" data-act="arch" data-id="' + c.id + '">' + (c.archived ? '보관 해제' : '보관') + '</button>' +
          '<button class="btn sm dng" data-act="delc" data-id="' + c.id + '">삭제</button>' : '') + '</div>'; }).join('') : '<div class="empty" style="padding:14px 0">항목이 없습니다.</div>') +
        (ed ? (isE ? '<div class="fld" style="margin-top:12px"><label>새 항목의 구분</label><div class="chips" role="group" aria-label="새 운영비 항목의 고정비·변동비 구분"><button type="button" data-act="newbeh" data-v="fixed" aria-pressed="' + (S.newBeh === 'fixed') + '">고정비</button><button type="button" data-act="newbeh" data-v="variable" aria-pressed="' + (S.newBeh !== 'fixed') + '">변동비</button></div></div>' : '') +
        '<div class="add"' + (isE ? ' style="margin-top:0"' : '') + '><input class="in" id="nc-' + kind + '" maxlength="40" placeholder="새 ' + KIND_KO[kind] + ' 항목 이름"><button class="btn" data-act="addc" data-v="' + kind + '">추가</button></div>' : '') + '</div>';
    };
    var tpl = (window.BIZ_TEMPLATES || {})[(curP() || {}).template_key], miss = ed && tpl ? tpl.cats.filter(function (x) { return !S.cats.some(function (c) { return c.kind === x[0] && c.name === x[1]; }); }) : [];
    S.miss = miss;
    var sg = miss.length ? '<div class="card tint"><h2>추천 항목 ' + miss.length + '개</h2><p class="sub">' + esc(tpl.name) + ' 업종에서 많이 쓰는 항목 중 아직 없는 항목입니다: ' + miss.map(function (x) { return esc(x[1]); }).join(', ') + '</p><button class="btn pri" data-act="suggc">한 번에 추가</button></div>' : '';
    draw(head() + (ed ? '' : roBanner()) + sg + sec('revenue') + sec('cogs') + sec('expense') + '<p class="note">고정비·변동비 구분을 바꾸면 지난 달 손익도 같은 기준으로 다시 계산됩니다. 보관한 항목은 입력 목록에서 숨겨지지만 기존 기록과 손익 계산은 그대로 유지됩니다. 기록이 있는 항목은 삭제할 수 없고 보관만 할 수 있습니다.</p>');
  }

  /* ---------- 보고서 (월간·연간) : 화면 · 인쇄/PDF · CSV · 요약 복사 ---------- */
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function fetchEntries(from, to) {
    var all = [];
    var page = function (n) {
      return S.sb.from('biz_entries').select('*').eq('profile_id', S.pid).gte('entry_date', from).lt('entry_date', to).order('entry_date').range(n, n + 999).then(function (r) {
        if (r.error) throw r.error; all = all.concat(r.data || []);
        if ((r.data || []).length === 1000 && all.length < 20000) return page(n + 1000);
      });
    };
    return page(0).then(function () { return all; });
  }
  function repRange() {
    if (S.rp === 'y') {
      var y = S.month.slice(0, 4), cur = ym(new Date()), ms = [], i;
      for (i = 1; i <= 12; i++) { var m = y + '-' + pad(i); if (m <= cur) ms.push(m); }
      return { mode: 'y', label: y + '년', ms: ms, from: y + '-01-01', to: (+y + 1) + '-01-01' };
    }
    return { mode: 'm', label: mLabel(S.month), ms: [S.month], from: mFirst(S.month), to: mFirst(addM(S.month, 1)) };
  }
  function repBar(rg) {
    var cur = ym(new Date()), y = S.month.slice(0, 4);
    return '<div class="seg" style="margin-bottom:10px"><button type="button" data-act="rp" data-v="m" aria-pressed="' + (rg.mode === 'm') + '">월간</button><button type="button" data-act="rp" data-v="y" aria-pressed="' + (rg.mode === 'y') + '">연간</button></div>' +
      '<div class="month"><button class="iconb" data-act="mprev" data-r="' + rg.mode + '" aria-label="이전">‹</button><span class="m">' + rg.label + '</span><button class="iconb" data-act="mnext" data-r="' + rg.mode + '" aria-label="다음"' + ((rg.mode === 'y' ? +y >= +cur.slice(0, 4) : S.month >= cur) ? ' disabled' : '') + '>›</button></div>';
  }
  function repData(rg, rows, ents) {
    var t = pnl(rows, rg.ms), d = { t: t, rg: rg };
    d.pv = rg.mode === 'm' ? pnl(rows, addM(S.month, -1)) : pnl(rows, rg.ms.map(function (m) { return (+m.slice(0, 4) - 1) + m.slice(4); }));
    d.hasPv = d.pv.R > 0 || d.pv.C > 0 || d.pv.F > 0 || d.pv.V > 0;
    var days = {}, wd = [0, 0, 0, 0, 0, 0, 0], wn = [0, 0, 0, 0, 0, 0, 0];
    ents.forEach(function (e) { var c = cat(e.category_id); if (!c || c.kind !== 'revenue') return; days[e.entry_date] = (days[e.entry_date] || 0) + (+e.amount); });
    Object.keys(days).forEach(function (k) { var w = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)).getDay(); wd[w] += days[k]; wn[w]++; });
    d.days = days; d.dayN = Object.keys(days).length;
    d.wavg = wd.map(function (s, i) { return wn[i] ? s / wn[i] : 0; });
    d.best = Object.keys(days).sort(function (a, b) { return days[b] - days[a]; })[0];
    return d;
  }
  function chg(a, b) { return b > 0 ? ((a - b) / b * 100 >= 0 ? '+' : '') + ((a - b) / b * 100).toFixed(1) + '%' : '-'; }
  function repSummaryText(d, name) {
    var t = d.t, L = [name + ' ' + d.rg.label + ' 보고서', '매출 ' + won(t.R) + (d.hasPv ? ' (' + (d.rg.mode === 'm' ? '전월' : '전년') + ' 대비 ' + chg(t.R, d.pv.R) + ')' : ''), '원가 ' + won(t.C) + ' (원가율 ' + pct(t.C, t.R) + ')', '운영비 ' + won(t.F + t.V) + ' (고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V) + ')', '영업이익(손실) ' + sgn(t.OP) + ' (이익률 ' + pct(t.OP, t.R) + ')'];
    if (d.rg.mode === 'm' && t.bep) L.push('손익분기 매출 ' + won(t.bep) + (t.R >= t.bep ? ' 달성' : ' 미달'));
    return L.join('\n') + '\n- Business';
  }
  function paperHtml(d, rows, iv) {
    var t = d.t, rg = d.rg, name = curP().name, m = rg.mode === 'm', cmpL = m ? '전월' : '전년 동기';
    var kpi = function (l, v, s, cls) { return '<div class="kpi"><div class="l">' + l + '</div><div class="v num ' + (cls || '') + '">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; };
    var h = '<div class="paper" id="paper"><div class="rp-head"><div><p class="rp-tag">DATASMITH BUSINESS</p><h1>' + (m ? '월간' : '연간') + ' 경영 보고서</h1><p class="rp-sub">' + esc(name) + ' · ' + rg.label + '</p></div><div class="rp-date">작성일 ' + today() + '</div></div>';
    // 한 줄 요약
    var head = t.R > 0 ? rg.label + ' 매출은 ' + won(t.R) + '이고 영업이익(손실)은 ' + sgn(t.OP) + '(이익률 ' + pct(t.OP, t.R) + ')입니다.' + (d.hasPv && d.pv.R > 0 ? ' ' + cmpL + ' 대비 매출 ' + chg(t.R, d.pv.R) + '.' : '') : rg.label + '에는 매출 기록이 없습니다.';
    h += '<p class="rp-lead">' + esc(head) + '</p>';
    h += '<div class="kpis">' + kpi('매출', won(t.R), d.hasPv ? cmpL + ' ' + chg(t.R, d.pv.R) : '') + kpi('원가', won(t.C), '원가율 ' + pct(t.C, t.R)) + kpi('매출총이익', sgn(t.GP), '총이익률 ' + pct(t.GP, t.R), t.GP < 0 ? 'neg' : '') + kpi('영업이익(손실)', sgn(t.OP), '이익률 ' + pct(t.OP, t.R), t.OP < 0 ? 'neg' : t.OP > 0 ? 'pos' : '') + '</div>';
    // 비교표
    if (d.hasPv) {
      var rw = function (l, a, b, inv) { var df = a - b; return '<tr><td>' + l + '</td><td class="num">' + sgn(a) + '</td><td class="num">' + sgn(b) + '</td><td class="num ' + (df === 0 ? '' : ((df > 0) !== !!inv ? 'pos' : 'neg')) + '">' + chg(a, b) + '</td></tr>'; };
      h += '<h2 class="rp-h">' + cmpL + ' 비교</h2><table class="tbl"><tr><th></th><th>이번</th><th>' + cmpL + '</th><th>증감</th></tr>' + rw('매출', t.R, d.pv.R) + rw('원가', t.C, d.pv.C, 1) + rw('매출총이익', t.GP, d.pv.GP) + rw('운영비', t.F + t.V, d.pv.F + d.pv.V, 1) + rw('영업이익(손실)', t.OP, d.pv.OP) + '</table>';
    }
    // 월별 표 (연간)
    if (!m) {
      var act = rg.ms.filter(function (x) { var p = pnl(rows, x); return p.R || p.C || p.F || p.V; });
      h += '<h2 class="rp-h">월별 손익</h2><table class="tbl"><tr><th>월</th><th>매출</th><th>원가</th><th>운영비</th><th>영업이익(손실)</th></tr>' + act.map(function (x) { var p = pnl(rows, x); return '<tr><td>' + (+x.slice(5)) + '월</td><td class="num">' + kfmt(p.R) + '</td><td class="num">' + kfmt(p.C) + '</td><td class="num">' + kfmt(p.F + p.V) + '</td><td class="num ' + (p.OP < 0 ? 'neg' : '') + '">' + kfmt(p.OP) + '</td></tr>'; }).join('') + '<tr class="t"><td>합계</td><td class="num">' + kfmt(t.R) + '</td><td class="num">' + kfmt(t.C) + '</td><td class="num">' + kfmt(t.F + t.V) + '</td><td class="num ' + (t.OP < 0 ? 'neg' : '') + '">' + kfmt(t.OP) + '</td></tr></table>';
      var n = act.length || 1; h += '<p class="rp-note">기록이 있는 ' + n + '개월 기준 · 월평균 매출 ' + won(t.R / n) + ' · 월평균 영업이익(손실) ' + sgn(t.OP / n) + '</p>';
    }
    // 추이
    var tm = m ? [0, 1, 2, 3, 4, 5].map(function (i) { return addM(S.month, i - 5); }) : rg.ms;
    h += '<h2 class="rp-h">' + (m ? '최근 6개월' : '월별') + ' 추이</h2>' + trendSvg(rows, tm) + '<div class="legend"><span><i style="background:var(--gold)"></i>매출</span><span><i style="background:var(--ok)"></i>영업이익(손실)</span><span><i style="background:var(--err)"></i>영업손실</span></div>';
    // 손익 계산서
    var lines = function (kind) { return S.cats.filter(function (c) { return c.kind === kind && t.by[c.id]; }).map(function (c) { return '<tr class="s"><td>' + esc(c.name) + '</td><td class="num">' + won(t.by[c.id]) + '</td><td class="num">' + pct(t.by[c.id], t.R) + '</td></tr>'; }).join(''); };
    h += '<h2 class="rp-h">손익 계산서</h2><table class="tbl"><tr><th></th><th>금액</th><th>매출 대비</th></tr><tr class="t"><td>매출</td><td class="num">' + won(t.R) + '</td><td class="num">100%</td></tr>' + lines('revenue') +
      '<tr class="t"><td>원가</td><td class="num">' + won(t.C) + '</td><td class="num">' + pct(t.C, t.R) + '</td></tr>' + lines('cogs') +
      '<tr class="t"><td>매출총이익</td><td class="num">' + sgn(t.GP) + '</td><td class="num">' + pct(t.GP, t.R) + '</td></tr>' +
      '<tr class="t"><td>운영비 (고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V) + ')</td><td class="num">' + won(t.F + t.V) + '</td><td class="num">' + pct(t.F + t.V, t.R) + '</td></tr>' + lines('expense') +
      '<tr class="t"><td>영업이익(손실)</td><td class="num ' + (t.OP < 0 ? 'neg' : '') + '">' + sgn(t.OP) + '</td><td class="num">' + pct(t.OP, t.R) + '</td></tr></table>';
    var as = S.repAssets || [];
    if (as.length) { var dv = rg.ms.reduce(function (a, mm) { return a + as.reduce(function (b2, x) { return b2 + O.depInMonth(x, mm); }, 0); }, 0); if (dv) h += '<h2 class="rp-h">감가상각비 (참고)</h2>' + tblRows([['감가상각비 (비현금 비용)', won(dv)], ['감가상각 반영 영업이익(손실)', sgn(t.OP - dv), '', 't']]) + '<p class="rp-note">영업이익(손실)에는 포함하지 않은 참고 수치이며, 세무 처리는 세무사와 확인해 보시길 바랍니다.</p>'; }
    // 비용 비중
    var costs = S.cats.filter(function (c) { return c.kind !== 'revenue' && t.by[c.id]; }).sort(function (a, b) { return t.by[b.id] - t.by[a.id]; }).slice(0, 6), tot = t.C + t.F + t.V;
    if (costs.length) h += '<h2 class="rp-h">비용이 큰 항목</h2>' + costs.map(function (c) { var p = t.by[c.id] / tot * 100; return '<div class="bar"><span class="n">' + esc(c.name) + '</span><span class="t"><i style="width:' + p.toFixed(1) + '%"></i></span><span class="num">' + p.toFixed(0) + '% · ' + kfmt(t.by[c.id]) + '</span></div>'; }).join('');
    // 손익분기 (월간)
    if (m && t.bep) { var pr = Math.min(100, t.R / t.bep * 100); h += '<h2 class="rp-h">손익분기점</h2><div class="bep"><i class="' + (t.R >= t.bep ? '' : 'lo') + '" style="width:' + pr + '%"></i></div><p class="rp-note">손익분기 매출 <b>' + won(t.bep) + '</b> · 현재 매출은 ' + pct(t.R, t.bep, 0) + ' 수준 · ' + (t.R >= t.bep ? '초과 ' + won(t.R - t.bep) : '부족 ' + won(t.bep - t.R)) + '</p>'; }
    // 일별·요일별 (월간)
    if (m && d.dayN) {
      var dim = new Date(+S.month.slice(0, 4), +S.month.slice(5, 7), 0).getDate(), mx = 0, k, bars = '', W = 560, H = 110, bw = W / dim;
      for (k = 1; k <= dim; k++) mx = Math.max(mx, d.days[S.month + '-' + pad(k)] || 0);
      for (k = 1; k <= dim; k++) { var v = d.days[S.month + '-' + pad(k)] || 0, hh = mx ? v / mx * (H - 26) : 0; bars += '<rect x="' + (bw * (k - 1) + 1.5) + '" y="' + (H - 18 - hh) + '" width="' + Math.max(bw - 3, 2) + '" height="' + Math.max(hh, v ? 1 : 0) + '" rx="2" fill="var(--gold)"><title>' + k + '일 ' + won(v) + '</title></rect>'; if (k === 1 || k % 5 === 0) bars += '<text x="' + (bw * (k - 1) + bw / 2) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="10.5" fill="var(--mid)">' + k + '</text>'; }
      h += '<h2 class="rp-h">일별 매출</h2><svg class="trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="일별 매출 막대 그래프"><line x1="0" x2="' + W + '" y1="' + (H - 18) + '" y2="' + (H - 18) + '" stroke="var(--hair2)"/>' + bars + '</svg>';
      var wmax = Math.max.apply(null, d.wavg), bi = d.wavg.indexOf(wmax);
      h += '<h2 class="rp-h">요일별 평균 매출</h2>' + [1, 2, 3, 4, 5, 6, 0].map(function (w) { return '<div class="bar"><span class="n">' + WD[w] + '요일</span><span class="t"><i style="width:' + (wmax ? d.wavg[w] / wmax * 100 : 0).toFixed(1) + '%"' + (w === bi ? '' : ' class="dim"') + '></i></span><span class="num">' + (d.wavg[w] ? kfmt(d.wavg[w]) : '-') + '</span></div>'; }).join('');
      h += '<p class="rp-note">매출 입력일 ' + d.dayN + '일 · 입력일 평균 ' + won(t.R / d.dayN) + ' · 최고 매출일 ' + (+d.best.slice(5, 7)) + '/' + (+d.best.slice(8)) + '(' + WD[new Date(+d.best.slice(0, 4), +d.best.slice(5, 7) - 1, +d.best.slice(8)).getDay()] + ') ' + won(d.days[d.best]) + '</p>';
    }
    // 재고 (월간)
    if (m && iv) h += '<h2 class="rp-h">재고 현황</h2><div class="kpis">' + kpi('현재 재고금액', won(iv.value)) + kpi('재고 회전율', iv.turnover == null ? '-' : iv.turnover.toFixed(2) + '회', iv.dio == null ? '' : '재고일수 ' + Math.round(iv.dio) + '일') + '</div>' + (iv.expired + iv.soon + iv.low ? '<p class="rp-note neg">확인 필요: ' + [iv.expired ? '유통기한 경과 ' + iv.expired + '건' : '', iv.soon ? '임박 ' + iv.soon + '건' : '', iv.low ? '재고 부족 ' + iv.low + '품목' : ''].filter(Boolean).join(' · ') + '</p>' : '');
    // 포인트
    var ins = [];
    if (d.hasPv && d.pv.R > 0 && t.R > 0) { var dd = t.C / t.R * 100 - d.pv.C / d.pv.R * 100; if (Math.abs(dd) >= 0.5) ins.push('원가율이 ' + cmpL + '(' + pct(d.pv.C, d.pv.R) + ')보다 ' + Math.abs(dd).toFixed(1) + '%p ' + (dd > 0 ? '높아졌습니다.' : '낮아졌습니다.')); }
    if (t.OP < 0 && costs.length) ins.push('영업손실 구간입니다. 가장 큰 비용은 「' + costs[0].name + '」(' + won(t.by[costs[0].id]) + ')입니다.');
    if (t.R > 0 && t.F / t.R > 0.5) ins.push('고정비가 매출의 ' + pct(t.F, t.R, 0) + '입니다. 매출 변동에 손익이 크게 흔들릴 수 있습니다.');
    var fxi = O.fixedInsight(t, S.cats); if (fxi.level === 'ok' || fxi.level === 'high') ins.push('고정비는 전체 지출(원가+운영비)의 ' + Math.round(fxi.share * 100) + '%입니다.' + (fxi.level === 'high' && fxi.top ? ' 가장 큰 고정비는 「' + fxi.top.name + '」(' + won(fxi.top.amount) + ')입니다. 줄일 수 있는지 살펴보시길 바랍니다.' : ''));
    if (m && d.dayN >= 7) { var w2 = d.wavg.indexOf(Math.max.apply(null, d.wavg)); ins.push(WD[w2] + '요일 평균 매출이 가장 높습니다.'); }
    if (ins.length) h += '<h2 class="rp-h">핵심 포인트</h2><ul class="ins">' + ins.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    return h + '<p class="rp-foot">입력한 기록으로만 계산한 참고용 자료이며 세무·회계 자문이 아닙니다. 신고용 자료는 증빙과 전문가 확인이 필요합니다. · Business</p></div>';
  }
  function viewRep() {
    var rg = repRange();
    draw(head() + repBar(rg) + '<div class="skel">보고서를 만드는 중…</div>');
    var sFrom = rg.mode === 'm' ? mFirst(addM(S.month, -5)) : (+S.month.slice(0, 4) - 1) + '-01-01';
    Promise.all([S.sb.rpc('biz_monthly_summary', { p_profile: S.pid, p_from: sFrom, p_to: rg.to }).then(function (r) { if (r.error) throw r.error; return r.data || []; }), fetchEntries(rg.from, rg.to), rg.mode === 'm' ? loadInv() : Promise.resolve(), loadAssets().catch(function () { return []; })]).then(function (rs) {
      S.repAssets = rs[3];
      var d = repData(rg, rs[0], rs[1]); S.rep = { d: d, ents: rs[1], rows: rs[0] };
      var iv = rg.mode === 'm' && S.items.length ? invCalc() : null;
      draw(head() + repBar(rg) + '<div class="rp-acts"><button class="btn pri" data-act="rpprint">인쇄 · PDF 저장</button><button class="btn" data-act="rpcsv">엑셀(CSV)</button><button class="btn" data-act="rpcopy">요약 복사</button></div>' + paperHtml(d, rs[0], iv));
    }).catch(fail);
  }
  function csvCell(v, text) { v = String(v == null ? '' : v); if (text && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function repCsv() {
    var R = S.rep; if (!R) return; var d = R.d, t = d.t, L = [];
    L.push(['사업장', curP().name].map(function (x) { return csvCell(x, 1); }).join(','), ['기간', d.rg.label].join(','), ['매출', Math.round(t.R)].join(','), ['원가', Math.round(t.C)].join(','), ['매출총이익', Math.round(t.GP)].join(','), ['고정 운영비', Math.round(t.F)].join(','), ['변동 운영비', Math.round(t.V)].join(','), ['영업이익(손실)', Math.round(t.OP)].join(','), '', '날짜,구분,항목,금액,메모');
    R.ents.forEach(function (e) { var c = cat(e.category_id) || { name: '(삭제된 항목)', kind: 'expense' }; L.push([e.entry_date, KIND_KO[c.kind], csvCell(c.name, 1), Math.round(e.amount), csvCell(e.memo, 1)].join(',')); });
    var blob = new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'business-report-' + (d.rg.mode === 'm' ? S.month : S.month.slice(0, 4)) + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('엑셀에서 열 수 있는 CSV를 내려받았습니다');
  }

  /* ================= 관리 허브 · 고정비 · 자산(감가상각) · 세금 계산 ================= */
  var O = window.BIZ_OPS;
  var SUBS = { members: '멤버 공유 · 권한', inv: '재고', cats: '항목 관리', fix: '고정비', asset: '자산 · 감가상각', tax: '세금 계산', ar: '거래처 · 미수/미지급', goal: '월 목표' };
  /* 관리 메뉴 등록부 — 새 관리 기능은 여기 한 줄 + 화면 함수 + render 분기만 추가하면 됩니다 */
  var HUB = [
    { k: 'ar', t: '거래처 · 미수/미지급', d: '받을 돈·줄 돈을 기록하고 기한이 지나면 알림' },
    { k: 'goal', t: '월 목표', d: '매출·영업이익(손실) 목표와 지출 한도, 달성률 확인' },
    { k: 'fix', t: '고정비 관리', d: '월세·인건비 등 매달 나가는 돈. 한 번 등록하면 매달 한 번에 기록' },
    { k: 'inv', t: '재고 · 유통기한', d: '입고·사용 기록, 부족·임박 알림, 회전율' },
    { k: 'asset', t: '자산 · 감가상각', d: '기계·집기를 등록하면 내용연수대로 자동 계산' },
    { k: 'tax', t: '세금 계산기', d: '3.3% 원천징수·부가세·종합소득세·법인세 예상 + 결과 저장' },
    { k: 'cats', t: '항목 관리', d: '매출·원가·운영비 항목 추가·이름 변경·보관' }
  ];
  function lsSetSafe() {}
  function disclaimer() { return '<p class="note">참고용 추정입니다. 공제·감면·가산세 등에 따라 실제 세액은 달라지므로, 신고 전에 <b>세무사 상담</b> 또는 국세청(홈택스·126 국세상담센터)에서 확인해 보시길 바랍니다.</p>'; }
  function srcBox(kind) {
    var s = O.SOURCES[kind]; if (!s) return '';
    var st = O.taxStale(today()), age = st.age, stale = st.stale;
    return '<details class="src"><summary>근거 · 출처 · 자세히 보기</summary><p class="sub" style="margin-top:8px">' + esc(s.basis) + '</p><ul class="lnk">' + s.links.map(function (l) { return '<li><a href="' + l[1] + '" target="_blank" rel="noopener noreferrer">' + esc(l[0]) + ' ↗</a></li>'; }).join('') + '</ul>' +
      '<p class="sub">세율·기준 점검일: ' + O.TAX.checked + ' · 적용 기준 ' + O.TAX.taxYear + '년 (법령은 개정될 수 있어 정기적으로 확인·갱신합니다)</p>' + (stale ? '<p class="sub neg">점검한 지 ' + age + '일이 지났거나 적용 기준 연도(' + st.taxYear + '년)가 지났을 수 있습니다. 최신 세법과 다를 수 있으니 위 공식 링크에서 확인해 주시길 바랍니다. ' + mailLink() + '</p>' : '') + '</details>';
  }
  function mailLink() { return '<a href="mailto:admin@datasmith.co.kr?subject=%5BBusiness%20%EB%AC%B8%EC%9D%98%5D&body=Business%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀</a>'; }
  function hubBack() { return ''; }

  function viewHub() {
    draw(head() + '<div class="hub">' + hubItems().map(function (h) { return '<button type="button" class="hubc" data-act="tab" data-v="' + h.k + '"><b>' + esc(h.t) + '</b><span>' + esc(h.d) + '</span><i aria-hidden="true">›</i></button>'; }).join('') + '</div>');
  }

  /* ---------- 고정비 ---------- */
  function loadFix() { return S.sb.from('biz_fixed_costs').select('*').eq('profile_id', S.pid).order('created_at').then(function (r) { if (r.error) throw r.error; return r.data || []; }); }
  function fixCats() { return S.cats.filter(function (c) { return c.kind === 'expense' && c.behavior === 'fixed' && !c.archived; }); }
  var DAYS = [[1, '1일'], [5, '5일'], [10, '10일'], [15, '15일'], [20, '20일'], [25, '25일'], [31, '말일']];
  function viewFix() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    Promise.all([loadFix(), loadEntries()]).then(function (rs) {
      var fixes = rs[0], ents = rs[1], cur = ym(new Date()), due = S.month <= cur ? O.fixDue(fixes, ents, S.month) : [];
      S.fixes = fixes; S.fixDue = due;
      var cs = fixCats(), sc = S.fixCat && cs.some(function (c) { return c.id === S.fixCat; }) ? S.fixCat : (cs[0] && cs[0].id) || '';
      S.fixCat = sc; S.fixDay = S.fixDay || 25;
      var act = fixes.filter(function (f) { return f.active; }), tot = act.reduce(function (a, f) { return a + (+f.amount); }, 0);
      var h = head() + monthBar();
      h += '<div class="card' + (due.length ? ' tint' : '') + '"><h2>' + mLabel(S.month) + ' 고정비 기록</h2>' +
        (due.length ? '<p class="sub">아직 기록하지 않은 고정비 ' + due.length + '건 (' + kfmt(due.reduce(function (a, x) { return a + x.amount; }, 0)) + ')</p><div class="list">' + due.map(function (x) { return '<div class="li" style="padding:8px 0"><div>' + esc(x.fix.name) + ' <span class="muted">' + x.date.slice(5).replace('-', '/') + (S.month === cur ? ' · ' + O.dayLabel(O.dayDiff(today(), x.date)) : '') + '</span></div><div class="a num">' + won(x.amount) + '</div></div>'; }).join('') + '</div><button class="btn pri" data-act="fixrec" style="width:100%;min-height:48px;margin-top:10px">' + due.length + '건 한 번에 기록</button>' :
          '<p class="sub">' + (S.month > cur ? '아직 오지 않은 달입니다.' : fixes.length ? '이번 달 고정비는 모두 기록됐습니다. ✓' : '아래에서 고정비를 등록하면 매달 한 번에 기록할 수 있습니다.') + '</p>') + '</div>';
      h += '<div class="card"><h2>등록된 고정비</h2><p class="sub">매월 합계 ' + won(tot) + ' · ' + act.length + '건 · 눌러서 수정</p><div class="list">' + (fixes.length ? fixes.map(function (f) {
        var c = cat(f.category_id) || { name: '(삭제된 항목)' };
        return '<div class="li tap" role="button" tabindex="0" data-act="fixedit" data-id="' + f.id + '" style="' + (f.active ? '' : 'opacity:.55') + '"><div>' + esc(f.name) + (f.active ? '' : ' <span class="muted">(중지)</span>') + '</div><div class="a num">' + won(f.amount) + '</div><div class="d">' + esc(c.name) + ' · 매월 ' + (f.day_of_month >= 31 ? '말일' : f.day_of_month + '일') + '</div><div class="chev" aria-hidden="true">›</div></div>';
      }).join('') : '<div class="empty">등록된 고정비가 없습니다.</div>') + '</div></div>';
      if (!canE('fix')) h += roBanner(); else h += '<div class="card"><h2>고정비 추가</h2>' + (cs.length ? '<div class="fld"><label>항목</label><div class="chips c">' + cs.map(function (c) { return '<button type="button" data-act="fixcat" data-v="' + c.id + '" aria-pressed="' + (c.id === sc) + '">' + esc(c.name) + '</button>'; }).join('') + '</div></div>' +
        '<div class="fld"><label for="f-amt">매월 금액 (원)</label><input class="in big num" id="f-amt" data-fmt="1" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
        '<div class="fld"><label>매월 결제일</label><div class="chips">' + DAYS.map(function (d) { return '<button type="button" data-act="fixday" data-v="' + d[0] + '" aria-pressed="' + (d[0] === S.fixDay) + '">' + d[1] + '</button>'; }).join('') + '</div></div>' +
        '<details class="memo"><summary>이름 직접 정하기 (선택)</summary><input class="in" id="f-name" maxlength="40" placeholder="비워 두면 항목 이름을 씁니다" style="margin-top:8px"></details>' +
        '<button class="btn pri" data-act="fixadd" style="width:100%;min-height:50px;margin-top:14px;font-size:15px">등록</button>' :
        '<p class="sub">고정 운영비 항목이 없습니다. 「항목 관리」에서 운영비 항목을 만들고 「고정비」로 지정해 주시길 바랍니다.</p><button class="btn" data-act="tab" data-v="cats">항목 관리로 이동</button>') + '</div>';
      draw(h + '<p class="note">등록한 고정비는 「한 번에 기록」을 누를 때 그 달 운영비로 입력돼요(같은 달에 중복 기록되지 않습니다). 금액을 바꾸면 이후 달부터 적용되고, 이미 기록한 달은 그대로입니다.</p>');
    }).catch(fail);
  }

  /* ---------- 자산 · 감가상각 ---------- */
  function loadAssets() { return S.sb.from('biz_assets').select('*').eq('profile_id', S.pid).order('purchase_date', { ascending: false }).then(function (r) { if (r.error) throw r.error; return r.data || []; }); }
  function assetGroup(k) { return O.DEP_GROUPS.filter(function (g) { return g[0] === k; })[0] || O.DEP_GROUPS[5]; }
  var LIVES = [3, 4, 5, 6, 8, 10];
  function depSumYear(list, y) { var cur = ym(new Date()), t = 0, m; for (m = 1; m <= 12; m++) { var k = y + '-' + pad(m); if (k > cur) break; list.forEach(function (a) { t += O.depInMonth(a, k); }); } return t; }
  /* 가계부 물건 목록에도 같은 물건이 있는지(2026-11-17 매핑 ⑥): 이 기기에 있는 가계부 물건 기록을 읽기만 합니다 — 이름이 같거나 구입가·구입일이 같으면 */
  var MYI = null;
  function inMyItems(a) {
    if (MYI === null) { MYI = []; try { MYI = JSON.parse(localStorage.getItem('assetly.u.' + S.uid + '.assets') || '[]') || []; } catch (e) { MYI = []; } }
    var n = String(a.name || '').toLowerCase().replace(/\s+/g, '');
    return MYI.some(function (x) { if (!x || /^(sold|gifted|donated|traded_in|returned|disposed|lost)$/.test(x.status || '')) return false; var xn = String(x.name || '').toLowerCase().replace(/\s+/g, ''); return (n.length >= 2 && xn === n) || (x.purchasePrice != null && Math.round(+x.purchasePrice) === Math.round(+a.cost) && x.purchaseDate === a.purchase_date); });
  }
  function viewAsset() {
    draw(head() + '<div class="skel">불러오는 중…</div>');
    loadAssets().then(function (list) {
      S.assets = list; var t0 = today(), cur = ym(new Date());
      var live = list.filter(function (a) { return !a.disposed_date; }), ds = live.map(function (a) { return O.dep(a, t0); });
      var cost = live.reduce(function (a, x) { return a + (+x.cost); }, 0), book = ds.reduce(function (a, d) { return a + d.book; }, 0);
      var mth = list.reduce(function (a, x) { return a + O.depInMonth(x, cur); }, 0), yr = depSumYear(list, cur.slice(0, 4));
      S.aGrp = S.aGrp || 'furniture'; var g = assetGroup(S.aGrp);
      var h = head();
      h += '<div class="kpis"><div class="kpi"><div class="l">취득가액 합계</div><div class="v num">' + won(cost) + '</div><div class="s">' + live.length + '개 사용 중</div></div><div class="kpi"><div class="l">현재 장부가액</div><div class="v num">' + won(book) + '</div><div class="s">&nbsp;</div></div>' +
        '<div class="kpi"><div class="l">이번 달 감가상각비</div><div class="v num">' + won(mth) + '</div><div class="s">&nbsp;</div></div><div class="kpi"><div class="l">올해 감가상각비</div><div class="v num">' + won(yr) + '</div><div class="s">' + cur.slice(0, 4) + '년 누계</div></div></div>';
      h += '<div class="card"><h2>자산 목록</h2><p class="sub">눌러서 상세·수정·처분</p><div class="list">' + (list.length ? list.map(function (a) {
        var d = O.dep(a, t0), pr = d.total ? Math.min(100, d.elapsed / d.total * 100) : 0, gp = assetGroup(a.group_key);
        return '<div class="li tap" role="button" tabindex="0" data-act="assetopen" data-id="' + a.id + '" style="' + (a.disposed_date ? 'opacity:.6' : '') + '"><div><span class="pill">' + esc(gp[1]) + '</span>' + esc(a.name) + (a.disposed_date ? ' <span class="muted">(처분)</span>' : d.done ? ' <span class="muted">(상각 완료)</span>' : '') + (!a.disposed_date && inMyItems(a) ? ' <span class="muted" data-ds-new="2026-11-17">(가계부 물건 목록에도 있음)</span>' : '') + '</div><div class="a num">' + won(d.book) + '</div>' +
          '<div class="d">취득 ' + a.purchase_date.replace(/-/g, '.') + ' · ' + a.life_years + '년 · 월 ' + kfmt(d.monthly) + '</div><div class="chev" aria-hidden="true">›</div><div class="bep" style="grid-column:1/-1;margin:6px 0 0;height:6px"><i style="width:' + pr.toFixed(0) + '%"></i></div></div>';
      }).join('') : '<div class="empty">등록한 자산이 없습니다.<br>기계·집기를 등록하면 내용연수대로 장부가액이 자동 계산됩니다.</div>') + '</div></div>';
      if (!canE('asset')) h += roBanner(); else h += '<div class="card"><h2>자산 추가</h2><div class="fld"><label for="a-name">이름</label><input class="in" id="a-name" maxlength="60" placeholder="예: 에스프레소 머신"></div>' +
        '<div class="fld"><label>분류 (내용연수가 자동 입력됩니다)</label><div class="chips c">' + O.DEP_GROUPS.map(function (x) { return '<button type="button" data-act="agrp" data-v="' + x[0] + '" aria-pressed="' + (x[0] === S.aGrp) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="fld"><label for="a-cost">취득가액 (원)</label><input class="in big num" id="a-cost" data-fmt="1" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
        '<div class="fld"><label>취득일 (사용 시작일)</label>' + dateCtl('a-date', today()) + '</div>' +
        '<div class="fld"><label>내용연수 (년)</label><div class="chips">' + LIVES.map(function (y) { return '<button type="button" data-act="alife" data-v="' + y + '" aria-pressed="' + (y === g[2]) + '">' + y + '년</button>'; }).join('') + '</div><input class="in num" id="a-life" inputmode="numeric" value="' + g[2] + '" aria-label="내용연수 직접 입력" style="margin-top:8px;max-width:140px"></div>' +
        '<details class="memo"><summary>잔존가액 (선택, 기본 0원)</summary><input class="in num" id="a-res" data-fmt="1" inputmode="numeric" placeholder="0" style="margin-top:8px"></details>' +
        '<p class="sub" id="a-prev" style="margin-top:10px">금액을 입력하면 월 감가상각비가 계산됩니다.</p>' +
        '<button class="btn pri" data-act="assetadd" style="width:100%;min-height:50px;margin-top:10px;font-size:15px">자산 등록</button></div>';
      h += '<div class="card"><h2>계산 방식</h2><p class="sub">정액법 · 월할 계산: 월 상각액 = (취득가액 − 잔존가액) ÷ (내용연수 × 12). 취득한 달부터 계산하고, 처분하면 처분한 달까지만 반영하며, 내용연수가 끝나면 장부가액은 잔존가액에서 멈춥니다. 내용연수는 많이 쓰는 값(5년)을 기본으로 넣었고, 세법상 기준내용연수는 업종·자산별로 다르며 ±25% 범위에서 선택할 수 있으니 세무사에게 확인하시길 바랍니다.</p>' + srcBox('dep') + '</div>' +
        '<p class="note">감가상각비는 현금이 나가지 않는 비용이라 손익 보고서에는 「참고」 항목으로 따로 표시합니다. 개당 금액이 작은 비품은 세법상 즉시 비용 처리가 가능한 경우가 있어 세무사 확인을 권장합니다.</p>';
      draw(h);
    }).catch(fail);
  }
  function assetPrev() {
    var el = $('a-prev'); if (!el) return; var c = O.num(($('a-cost') || {}).value), l = O.num(($('a-life') || {}).value), r = O.num(($('a-res') || {}).value);
    if (!(c > 0) || !(l >= 1)) { el.textContent = '금액을 입력하면 월 감가상각비가 계산됩니다.'; return; }
    if (r > c) { el.textContent = '잔존가액이 취득가액보다 큽니다.'; return; }
    el.innerHTML = '월 감가상각비 약 <b>' + won((c - r) / (l * 12)) + '</b> · 연 ' + won((c - r) / l);
  }
  function assetForm(a) {
    return '<div class="fld"><label>이름</label><input class="in" data-f="name" maxlength="60" value="' + esc(a.name) + '"></div><div class="fld"><label>취득가액 (원)</label><input class="in big num" data-f="cost" data-fmt="1" inputmode="numeric" value="' + Math.round(a.cost).toLocaleString('ko-KR') + '"></div>' +
      '<div class="fld"><label>취득일</label>' + dateCtl('purchase_date', a.purchase_date) + '</div><div class="grid2"><div class="fld"><label>내용연수 (년)</label><input class="in num" data-f="life" inputmode="numeric" value="' + a.life_years + '"></div><div class="fld"><label>잔존가액 (원)</label><input class="in num" data-f="res" data-fmt="1" inputmode="numeric" value="' + Math.round(a.residual).toLocaleString('ko-KR') + '"></div></div>';
  }
  function assetRowsHtml(a, d) {
    var rw = function (l, v) { return '<tr><td>' + l + '</td><td class="num">' + v + '</td></tr>'; };
    return '<table class="tbl">' + rw('분류', esc(assetGroup(a.group_key)[1])) + rw('취득일', a.purchase_date) + rw('취득가액', won(a.cost)) + rw('잔존가액', won(a.residual)) + rw('내용연수', a.life_years + '년 (' + d.total + '개월)') + rw('월 감가상각비', won(d.monthly)) +
      rw('상각된 기간', d.elapsed + ' / ' + d.total + '개월') + rw('누적 감가상각액', won(d.accum)) + rw('현재 장부가액', '<b>' + won(d.book) + '</b>') + rw('상각 종료 예정', d.endMonth ? mLabel(d.endMonth) : '-') + (a.disposed_date ? rw('처분일', a.disposed_date) : '') + '</table>';
  }

  /* ---------- 세금 계산기 (등록부 방식: 계산기를 추가하려면 CALC 에 항목 하나만 넣으면 됩니다) ---------- */
  var seg = function (k, label, opts, def) { return { k: k, t: 'seg', label: label, opts: opts, def: def }; };
  var money = function (k, label, hint) { return { k: k, t: 'money', label: label, hint: hint }; };
  var tblRows = function (arr) { return '<table class="tbl">' + arr.map(function (r) { return '<tr class="' + (r[3] || '') + '"><td>' + r[0] + '</td><td class="num ' + (r[2] || '') + '">' + r[1] + '</td></tr>'; }).join('') + '</table>'; };
  var CALC = {
    withhold: { name: '3.3% 원천징수 (프리랜서)', short: '3.3%', intro: '프리랜서·외주 대금을 줄 때(받을 때) 떼는 세금입니다.',
      fields: [seg('type', '소득 종류', [['biz', '사업소득 3.3%'], ['other', '기타소득 8.8%']], 'biz'), seg('mode', '입력 기준', [['gross', '세전 금액'], ['net', '실수령액(세후)']], 'gross'), money('amount', '금액 (원)')],
      run: function (i) { return O.calcWithhold({ type: i.type, mode: i.mode, amount: i.amount }); },
      head: function (r) { return '원천징수 ' + won(r.tax) + ' · 실수령 ' + won(r.net); },
      view: function (r) { return tblRows([['세전 지급액', won(r.gross)], ['소득세 (' + (r.type === 'other' ? '8%' : '3%') + ')', won(r.income)], ['지방소득세 (소득세의 10%)', won(r.local)], ['원천징수 합계 (' + (r.rate * 100).toFixed(1) + '%)', won(r.tax), '', 't'], ['실수령액', won(r.net), '', 't']]); } },
    vat_general: { name: '부가가치세 (일반과세)', short: '부가세', intro: '매출에 포함된 부가세에서 매입 부가세를 빼서 낼 세금을 계산합니다.', prefill: 'vatsales',
      fields: [seg('incl', '금액 기준', [['1', '부가세 포함'], ['0', '부가세 별도']], '1'), money('sales', '매출 합계 (원)'), money('purchases', '매입 합계 (원)', '세금계산서·카드영수증 등 매입세액 공제 대상만 입력해 주시길 바랍니다')],
      run: function (i) { return O.calcVatGeneral({ sales: i.sales, purchases: i.purchases, incl: i.incl === '1' }); },
      head: function (r) { return (r.payable >= 0 ? '납부 ' : '환급 ') + won(Math.abs(r.payable)); },
      view: function (r) { return tblRows([['매출 공급가액', won(r.salesSupply)], ['매출세액 (10%)', won(r.salesTax)], ['매입 공급가액', won(r.purchSupply)], ['매입세액 (10%)', won(r.purchTax)], [r.payable >= 0 ? '납부세액' : '환급세액', won(Math.abs(r.payable)), r.payable < 0 ? 'pos' : '', 't']]); } },
    vat_simple: { name: '부가가치세 (간이과세)', short: '간이과세', intro: '연 매출이 적은 개인사업자의 부가세입니다. 업종별 부가가치율로 계산합니다.',
      fields: [{ k: 'sector', t: 'select', label: '업종', opts: O.TAX.simple.sectors.map(function (x) { return [x[0], x[1] + ' (' + Math.round(x[2] * 100) + '%)']; }), def: 'retail' }, money('supply', '공급대가 합계 (원)', '신고 기간 동안 손님에게 받은 금액(부가세 포함)'), money('purchases', '매입 공급대가 (원)', '세금계산서·카드 등을 받은 매입 금액(부가세 포함)'), money('year', '연 공급대가 합계 (선택)', '납부면제(연 4,800만 원 미만) 판단용 — 비우면 위 금액으로 봅니다')],
      run: function (i) { return O.calcVatSimple({ sector: i.sector, supply: i.supply, purchases: i.purchases, year: i.year }); },
      head: function (r) { return r.exempt ? '납부 면제' : '납부 ' + won(r.payable); },
      view: function (r) { return tblRows([['업종 부가가치율', Math.round(r.rate * 100) + '%'], ['매출세액 (공급대가 × 부가가치율 × 10%)', won(r.gross)], ['매입세액공제 (매입 공급대가 × 0.5%)', won(r.credit)], ['납부세액', r.exempt ? '0원 (면제)' : won(r.payable), '', 't']]) + (r.exempt ? '<p class="rp-note">연 공급대가 4,800만 원 미만이라 납부의무가 면제돼요(신고는 해야 합니다).</p>' : '') + (r.over ? '<p class="rp-note neg">연 공급대가가 1억 400만 원 이상이면 간이과세가 적용되지 않을 수 있습니다. 일반과세 전환 여부를 확인해 보시길 바랍니다.</p>' : ''); } },
    income: { name: '종합소득세 (사업소득)', short: '종합소득세', intro: '개인사업자·프리랜서의 1년 소득에 대한 세금을 예상합니다.', prefill: 'incyear',
      fields: [money('revenue', '총수입금액 (원)', '1년 동안의 매출 합계'), money('expense', '필요경비 (원)', '1년 동안의 원가·운영비 등 비용'), money('deduct', '소득공제 합계 (원)', '기본공제·국민연금·건강보험료 등 공제받는 금액'), money('credit', '세액공제·감면 합계 (원)', '있을 때만'), money('prepaid', '이미 낸 세금 (원)', '3.3% 원천징수·중간예납 등 국세 기준')],
      run: function (i) { return O.calcIncomeTax(i); },
      head: function (r) { return (r.due >= 0 ? '추가 납부 ' : '환급 ') + won(Math.abs(r.due)) + ' (지방세 별도 ' + won(r.local) + ')'; },
      view: function (r) { return tblRows([['사업소득금액 (수입 − 경비)', sgn(r.gain)], ['과세표준 (소득금액 − 소득공제)', won(r.base)], ['적용 세율 구간', r.base > 0 ? Math.round(r.rate * 100) + '%' : '-'], ['산출세액', won(r.calc)], ['세액공제·감면', '-' + won(r.credit)], ['결정세액 (국세)', won(r.decided), '', 't'], ['개인지방소득세 (10%)', won(r.local)], ['세금 합계', won(r.total), '', 't'], ['이미 낸 세금 (국세)', '-' + won(r.prepaid)], [r.due >= 0 ? '추가 납부할 국세' : '환급받을 국세', won(Math.abs(r.due)), r.due < 0 ? 'pos' : '', 't'], ['소득 대비 실효세율', (r.effective * 100).toFixed(1) + '%']]); } },
    corp: { name: '법인세', short: '법인세', intro: '법인의 사업연도 과세표준에 대한 법인세를 예상합니다.',
      fields: [seg('year', '사업연도', [['2026', '2026년 이후 개시'], ['2025', '2023~2025년']], '2026'), money('base', '과세표준 (원)', '소득금액에서 이월결손금·비과세·소득공제를 뺀 금액'), money('credit', '세액공제·감면 합계 (원)', '있을 때만')],
      run: function (i) { return O.calcCorpTax(i); },
      head: function (r) { return '법인세 ' + won(r.decided) + ' (지방세 ' + won(r.local) + ')'; },
      view: function (r) { return tblRows([['과세표준', won(r.base)], ['최고 적용 세율', Math.round(r.topRate * 100) + '%'], ['산출세액', won(r.calc)], ['세액공제·감면', '-' + won(r.credit)], ['결정세액', won(r.decided), '', 't'], ['법인지방소득세 (10%)', won(r.local)], ['세금 합계', won(r.total), '', 't'], ['과세표준 대비 실효세율', (r.effective * 100).toFixed(1) + '%']]) + '<p class="rp-note">과세표준 2억 원 이하 10%, 200억 원 이하 20%, 3,000억 원 이하 22%, 초과 25% (2026년 이후 개시 사업연도). 중소기업 특례·최저한세 등은 반영하지 않았습니다.</p>'; } }
  };
  var TAXK = ['withhold', 'vat_general', 'vat_simple', 'income', 'corp'];
  function ciGet(kind) { S.ci = S.ci || {}; if (!S.ci[kind]) { S.ci[kind] = {}; CALC[kind].fields.forEach(function (f) { if (f.def != null) S.ci[kind][f.k] = f.def; }); } return S.ci[kind]; }
  function fieldHtml(kind, f, v) {
    if (f.t === 'money') return '<div class="fld"><label for="c-' + f.k + '">' + f.label + '</label><input class="in big num" id="c-' + f.k + '" data-c="' + f.k + '" data-fmt="1" inputmode="numeric" autocomplete="off" placeholder="0" value="' + (v ? Math.round(v).toLocaleString('ko-KR') : '') + '">' + (f.hint ? '<p class="sub" style="margin-top:4px">' + esc(f.hint) + '</p>' : '') + '</div>';
    if (f.t === 'seg') return '<div class="fld"><label>' + f.label + '</label><div class="chips">' + f.opts.map(function (o) { return '<button type="button" data-act="cseg" data-k="' + f.k + '" data-v="' + o[0] + '" aria-pressed="' + (String(v) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    return '<div class="fld"><label for="c-' + f.k + '">' + f.label + '</label><select class="sel" id="c-' + f.k + '" data-c="' + f.k + '">' + f.opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(v) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
  }
  function ciRead(kind) {      // 화면의 입력값을 상태로 모음
    var st = ciGet(kind); document.querySelectorAll('[data-c]').forEach(function (el) { st[el.getAttribute('data-c')] = el.tagName === 'SELECT' ? el.value : O.num(el.value); });
    return st;
  }
  function calcOut() {
    var kind = S.taxk, c = CALC[kind]; if (!c || !$('calc-out')) return;
    var i = ciRead(kind), r = c.run(i); S.last = { kind: kind, inputs: JSON.parse(JSON.stringify(i)), result: r };
    $('calc-out').innerHTML = '<h2>예상 결과</h2>' + c.view(r);
  }
  function staleBanner() {
    var st = O.taxStale(today());
    return st.stale ? '<div class="card" role="status"><p class="sub neg" style="margin:0">세율 기준이 오래됐을 수 있어요(점검일 ' + st.checked + '). 계산은 참고용입니다.</p></div>' : '';
  }
  function viewTax() {
    S.taxk = S.taxk || 'withhold';
    var chips = '<div class="chips" style="margin:0 0 12px">' + TAXK.map(function (k) { return '<button type="button" data-act="taxk" data-v="' + k + '" aria-pressed="' + (S.taxk === k) + '">' + CALC[k].short + '</button>'; }).join('') + '<button type="button" data-act="taxk" data-v="saved" aria-pressed="' + (S.taxk === 'saved') + '">저장함</button></div>';
    if (S.taxk === 'saved') return viewTaxSaved(chips);
    var c = CALC[S.taxk], st = ciGet(S.taxk);
    draw(head() + staleBanner() + chips + '<div class="card"><h2>' + c.name + '</h2><p class="sub">' + c.intro + '</p>' + c.fields.map(function (f) { return fieldHtml(S.taxk, f, st[f.k]); }).join('') + (c.prefill ? '<button class="btn" data-act="taxfill" style="margin-bottom:4px">' + (c.prefill === 'vatsales' ? mLabel(S.month) + ' 매출 불러오기' : '올해 기록에서 불러오기') + '</button>' : '') + '</div>' +
      '<div class="card tint" id="calc-out"></div><button class="btn pri" data-act="taxsave" style="width:100%;min-height:50px;font-size:15px;margin-bottom:12px">결과 저장</button>' + '<div class="card">' + srcBox(S.taxk) + '</div>' + disclaimer());
    calcOut();
  }
  function viewTaxSaved(chips) {
    draw(head() + chips + '<div class="skel">불러오는 중…</div>');
    S.sb.from('biz_tax_calcs').select('*').eq('profile_id', S.pid).order('created_at', { ascending: false }).limit(100).then(function (r) {
      if (r.error) throw r.error; var l = r.data || []; S.saved = l;
      draw(head() + staleBanner() + chips + '<div class="card"><h2>저장한 계산 결과</h2><p class="sub">' + l.length + '건 · 눌러서 다시 보기·삭제</p><div class="list">' + (l.length ? l.map(function (x) {
        var c = CALC[x.kind]; return '<div class="li tap" role="button" tabindex="0" data-act="taxopen" data-id="' + x.id + '"><div>' + esc(x.label || (c && c.name) || x.kind) + '</div><div class="a" style="font-size:12.5px;font-weight:600">' + esc(c ? c.head(x.result) : '') + '</div><div class="d">' + (c ? c.short : '') + ' · ' + String(x.created_at).slice(0, 10) + '</div><div class="chev" aria-hidden="true">›</div></div>';
      }).join('') : '<div class="empty">저장한 결과가 없습니다.<br>계산기에서 「결과 저장」을 누르면 여기에 쌓입니다.</div>') + '</div></div>' + disclaimer());
    }).catch(fail);
  }

  /* ================= 거래처 · 미수금/미지급금 · 월 목표 ================= */
  function loadPartners() { return S.sb.from('biz_partners').select('*').eq('profile_id', S.pid).order('created_at').then(function (r) { if (r.error) throw r.error; return r.data || []; }); }
  function loadBills() { return S.sb.from('biz_bills').select('*').eq('profile_id', S.pid).order('due_date').then(function (r) { if (r.error) throw r.error; return r.data || []; }); }
  function loadGoals() { return S.sb.from('biz_goals').select('*').eq('profile_id', S.pid).then(function (r) { if (r.error) throw r.error; return r.data || []; }); }
  var DIR_KO = { receivable: ['받을 돈', '수금', '받은'], payable: ['줄 돈', '지급', '낸'] };
  function partnerName(id) { var p = (S.partners || []).filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }
  function dueCtl(key, val) {
    var t = today(), opts = [['7일 뒤', 7], ['14일 뒤', 14], ['30일 뒤', 30], ['60일 뒤', 60]], sel = 'x';
    opts.forEach(function (o) { if (plusDays(t, o[1]) === val) sel = String(o[1]); });
    return '<div class="dctl"><div class="chips">' + opts.map(function (o) { return '<button type="button" data-act="duechip" data-d="' + o[1] + '" aria-pressed="' + (sel === String(o[1])) + '">' + o[0] + '</button>'; }).join('') + '<button type="button" data-act="duechip" data-d="x" aria-pressed="' + (sel === 'x') + '">다른 날</button></div><input class="in dt" type="date" id="dt-' + key + '" data-f="' + key + '" value="' + val + '"' + (sel === 'x' ? '' : ' hidden') + '></div>';
  }
  function billStatus(b, t0) {
    var x = O.billState(b, t0);
    if (x.st === 'paid') return { cls: 'muted', txt: '완료' + (b.last_paid_date ? ' · ' + b.last_paid_date.slice(5).replace('-', '/') : ''), x: x };
    var dd = b.due_date.slice(5).replace('-', '/');
    if (x.st === 'overdue') return { cls: 'neg', txt: '기한 ' + dd + ' · ' + (-x.days) + '일 지남', x: x };
    return { cls: '', txt: '기한 ' + dd + (x.days === 0 ? ' · 오늘' : ' · D-' + x.days), x: x };
  }
  function viewAr() {
    draw(head() + '<div class="skel">불러오는 중…</div>');
    Promise.all([loadBills(), loadPartners()]).then(function (rs) {
      var bills = rs[0]; S.bills = bills; S.partners = rs[1]; var t0 = today(), sm = O.billSummary(bills, t0);
      S.arF = S.arF || 'all'; S.arDir = S.arDir || 'receivable';
      var shown = bills.filter(function (b) { return (S.arF === 'all' || b.direction === S.arF) && (S.arDone || O.billState(b, t0).st !== 'paid'); });
      var h = head();
      h += '<div class="kpis"><div class="kpi"><div class="l">받을 돈 (미수금)</div><div class="v num">' + won(sm.recv) + '</div><div class="s">&nbsp;</div></div><div class="kpi"><div class="l">줄 돈 (미지급금)</div><div class="v num">' + won(sm.pay) + '</div><div class="s">&nbsp;</div></div>' +
        '<div class="kpi' + (sm.overdueN ? ' hi' : '') + '"><div class="l">기한 지남</div><div class="v num ' + (sm.overdueN ? 'neg' : '') + '">' + sm.overdueN + '건</div><div class="s">' + (sm.overdueN ? won(sm.overdueAmt) : '&nbsp;') + '</div></div><div class="kpi"><div class="l">7일 안에 도래</div><div class="v num">' + sm.soonN + '건</div><div class="s">&nbsp;</div></div></div>';
      h += '<div class="card"><h2>내역</h2><div class="chips" style="margin:8px 0">' + [['all', '전체'], ['receivable', '받을 돈'], ['payable', '줄 돈']].map(function (f) { return '<button type="button" data-act="arf" data-v="' + f[0] + '" aria-pressed="' + (S.arF === f[0]) + '">' + f[1] + '</button>'; }).join('') + '<button type="button" data-act="ardone" aria-pressed="' + !!S.arDone + '">완료 포함</button></div><p class="sub">눌러서 수금·지급 기록, 수정, 삭제</p><div class="list">' + (shown.length ? shown.map(function (b) {
        var st = billStatus(b, t0), pn = partnerName(b.partner_id), part = +b.paid_amount > 0 && st.x.st !== 'paid';
        return '<div class="li tap" role="button" tabindex="0" data-act="billopen" data-id="' + b.id + '" style="' + (st.x.st === 'paid' ? 'opacity:.6' : '') + '"><div><span class="pill">' + DIR_KO[b.direction][0] + '</span>' + esc(b.title) + (pn ? ' <span class="muted">· ' + esc(pn) + '</span>' : '') + '</div><div class="a num">' + won(st.x.rest || b.amount) + '</div><div class="d ' + st.cls + '">' + st.txt + (part ? ' · 일부 ' + DIR_KO[b.direction][1] + ' ' + kfmt(+b.paid_amount) : '') + '</div><div class="chev" aria-hidden="true">›</div></div>';
      }).join('') : '<div class="empty">' + (bills.length ? '표시할 내역이 없습니다.' : '받을 돈·줄 돈을 기록해 두면 기한 알림을 드립니다.') + '</div>') + '</div></div>';
      if (!canE('ar')) h += roBanner(); else {
        var dir = S.arDir, ps = S.partners.filter(function (p) { return !p.archived; }), pick = S.arPartner && ps.some(function (p) { return p.id === S.arPartner; }) ? S.arPartner : '';
        h += '<div class="card"><h2>기록 추가</h2><div class="seg" style="margin:10px 0 14px">' + ['receivable', 'payable'].map(function (k) { return '<button type="button" data-act="ardir" data-v="' + k + '" aria-pressed="' + (dir === k) + '">' + DIR_KO[k][0] + '</button>'; }).join('') + '</div>' +
          '<div class="fld"><label>거래처</label>' + (ps.length ? '<div class="chips c">' + ps.slice(-8).map(function (p) { return '<button type="button" data-act="arpart" data-v="' + p.id + '" aria-pressed="' + (p.id === pick) + '">' + esc(p.name) + '</button>'; }).join('') + '</div>' : '') + '<input class="in" id="b-pn" maxlength="40" placeholder="' + (ps.length ? '목록에 없으면 새 이름 입력' : '거래처 이름 (예: ○○상사)') + '" style="margin-top:8px"></div>' +
          '<div class="fld"><label for="b-amt">금액 (원)</label><input class="in big num" id="b-amt" data-fmt="1" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
          '<div class="fld"><label>' + (dir === 'receivable' ? '받기로 한 날' : '주기로 한 날') + '</label>' + dueCtl('b-due', plusDays(t0, 30)) + '</div>' +
          '<details class="memo"><summary>내용·메모 (선택)</summary><input class="in" id="b-title" maxlength="60" placeholder="예: 11월 납품대금" style="margin-top:8px"></details>' +
          '<button class="btn pri" data-act="billadd" style="width:100%;min-height:50px;margin-top:14px;font-size:15px">저장</button></div>';
      }
      if (S.partners.length) {
        h += '<div class="card"><h2>거래처 ' + S.partners.length + '곳</h2><p class="sub">이름·구분만 저장합니다. 연락처·주소 등 개인정보는 입력하지 마시길 바랍니다.</p><div class="list">' + S.partners.map(function (p) {
          var rest = bills.filter(function (b) { return b.partner_id === p.id; }).reduce(function (a, b) { var x = O.billState(b, t0); return a + (b.direction === 'receivable' ? x.rest : -x.rest); }, 0);
          return '<div class="li tap" role="button" tabindex="0" data-act="partedit" data-id="' + p.id + '" style="' + (p.archived ? 'opacity:.55' : '') + '"><div>' + esc(p.name) + (p.archived ? ' <span class="muted">(숨김)</span>' : '') + '</div><div class="a num ' + (rest < 0 ? 'neg' : '') + '">' + (rest ? (rest > 0 ? '받을 ' : '줄 ') + won(Math.abs(rest)) : '-') + '</div><div class="d">' + ({ customer: '고객', vendor: '공급처', both: '고객·공급처' })[p.kind] + '</div><div class="chev" aria-hidden="true">›</div></div>';
        }).join('') + '</div></div>';
      }
      draw(h + '<p class="note">미수금·미지급금은 받을 돈·줄 돈을 잊지 않기 위한 메모 기능이며, 입력한 매출·비용 기록(손익)에는 자동 반영되지 않습니다. 실제 입금·출금 내역은 「입력」에서 따로 기록해 주시길 바랍니다. 세금계산서·거래명세서 발행 기능은 아닙니다.</p>');
    }).catch(fail);
  }

  /* ---------- 월 목표 ---------- */
  var GOALS = [['revenue', '매출 목표', '이번 달 매출', '이 이상 달성하기'], ['profit', '영업이익(손실) 목표', '이번 달 영업이익(손실)', '이 이상 달성하기'], ['cost_cap', '지출 한도', '이번 달 원가+운영비', '이 이하로 쓰기']];
  function goalActual(t, m) { return m === 'revenue' ? t.R : m === 'profit' ? t.OP : t.C + t.F + t.V; }
  function viewGoal() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    Promise.all([loadGoals(), loadSummary()]).then(function (rs) {
      S.goals = rs[0]; var t = pnl(rs[1], S.month), cur = S.goals.filter(function (g) { return g.period === S.month; }), prevM = addM(S.month, -1), pv = S.goals.filter(function (g) { return g.period === prevM; });
      var h = head() + monthBar();
      GOALS.forEach(function (g) {
        var row = cur.filter(function (x) { return x.metric === g[0]; })[0], act = goalActual(t, g[0]), gp = row ? O.goalProgress(g[0], act, row.target) : null;
        h += '<div class="card"><h2>' + g[1] + '</h2>' + (gp ? '<p class="sub">' + g[2] + ' ' + won(act) + ' / 목표 ' + won(row.target) + ' (' + Math.round(gp.pct) + '%)</p><div class="bep" role="img" aria-label="' + g[1] + ' ' + Math.round(gp.pct) + '%"><i class="' + (gp.ok || g[0] !== 'cost_cap' ? '' : 'lo') + '" style="width:' + Math.min(100, Math.max(0, gp.pct)) + '%"></i></div><p class="sub ' + ((g[0] === 'cost_cap' ? !gp.ok : false) ? 'neg' : '') + '" style="margin-top:6px">' + (g[0] === 'cost_cap' ? (gp.ok ? '한도까지 ' + won(gp.left) + ' 남았습니다' : '한도를 ' + won(-gp.left) + ' 넘었습니다') : (gp.ok ? '목표를 달성했습니다' : '목표까지 ' + won(gp.left) + ' 남았습니다')) + '</p>' : '<p class="sub">아직 목표가 없습니다. 아래에 금액을 입력해 주시길 바랍니다. (' + g[3] + ')</p>');
        if (canE('goal')) h += '<div class="row" style="margin-top:10px;gap:8px"><input class="in num grow" id="g-' + g[0] + '" data-fmt="1" inputmode="numeric" placeholder="목표 금액(원)" value="' + (row ? Math.round(row.target).toLocaleString('ko-KR') : '') + '" aria-label="' + g[1] + '"><button class="btn pri" data-act="goalsave" data-m="' + g[0] + '" style="min-height:46px">저장</button>' + (row ? '<button class="btn" data-act="goaldel" data-m="' + g[0] + '" style="min-height:46px">삭제</button>' : '') + '</div>';
        h += '</div>';
      });
      if (!cur.length && pv.length && canE('goal')) h += '<div class="card tint"><h2>지난달 목표 불러오기</h2><p class="sub">' + pv.map(function (g) { return GOALS.filter(function (x) { return x[0] === g.metric; })[0][1] + ' ' + kfmt(+g.target); }).join(' · ') + '</p><button class="btn" data-act="goalcopy">같은 금액으로 설정</button></div>';
      if (!canE('goal')) h += roBanner();
      draw(h + '<p class="note">목표 대비 현황은 입력한 매출·비용 기록으로 계산합니다. 대시보드에도 이번 달 목표가 표시됩니다.</p>');
    }).catch(fail);
  }
  function goalCards(t, goals, month) {
    var cur = goals.filter(function (g) { return g.period === month; }); if (!cur.length) return '';
    return '<div class="card"><h2>이번 달 목표</h2>' + GOALS.map(function (g) {
      var row = cur.filter(function (x) { return x.metric === g[0]; })[0]; if (!row) return '';
      var act = goalActual(t, g[0]), gp = O.goalProgress(g[0], act, row.target);
      return '<div style="margin-top:10px"><div class="row spread"><span>' + g[1] + '</span><span class="num ' + (g[0] === 'cost_cap' && !gp.ok ? 'neg' : '') + '">' + Math.round(gp.pct) + '%</span></div><div class="bep" style="margin:6px 0 2px"><i class="' + (g[0] === 'cost_cap' && !gp.ok ? 'lo' : '') + '" style="width:' + Math.min(100, Math.max(0, gp.pct)) + '%"></i></div><div class="sub">' + kfmt(act) + ' / ' + kfmt(+row.target) + '</div></div>';
    }).join('') + '<button class="btn" data-act="tab" data-v="goal" style="margin-top:12px">목표 수정</button></div>';
  }

  /* ================= 멤버 공유 · 권한 (마스터 = 사업장을 만든 사람) ================= */
  var MODS = [['report', '대시보드·보고서'], ['entry', '매출·비용 입력'], ['inv', '재고'], ['fix', '고정비'], ['asset', '자산·감가상각'], ['tax', '세금 계산'], ['ar', '거래처·미수/미지급'], ['goal', '월 목표'], ['cats', '항목 관리']];
  var LV_KO = { none: '없음', view: '보기', edit: '편집' };
  var PRESETS = { all: ['전체 편집', { report: 'edit', entry: 'edit', inv: 'edit', fix: 'edit', asset: 'edit', tax: 'edit', ar: 'edit', goal: 'edit', cats: 'edit' }], work: ['입력 담당', { entry: 'edit', inv: 'edit' }], read: ['보기 전용', { report: 'view', entry: 'view', inv: 'view', fix: 'view', asset: 'view', ar: 'view', goal: 'view' }] };
  function isMaster() { var p = curP(); return !p || p.user_id === S.uid; }
  function lvl(mod) { if (isMaster()) return 2; var m = (S.mine || {})[S.pid], v = m && m.perms && m.perms[mod]; return v === 'edit' ? 2 : v === 'view' ? 1 : 0; }
  function canV(mod) { return lvl(mod) >= 1; }
  function canE(mod) { return lvl(mod) >= 2; }
  function roBanner() { return '<div class="card tint"><p class="sub">이 메뉴는 <b>보기 전용</b> 권한입니다. 수정이 필요하면 마스터에게 권한을 요청해 주시길 바랍니다.</p></div>'; }
  function permSummary(p) { var a = MODS.filter(function (m) { return p && (p[m[0]] === 'edit' || p[m[0]] === 'view'); }).map(function (m) { return m[1] + ' ' + LV_KO[p[m[0]]]; }); return a.length ? a.join(' · ') : '권한 없음'; }
  function permSelects(p, pre) {
    return MODS.map(function (m) { var v = (p && p[m[0]]) || 'none'; return '<div class="li" style="padding:6px 0"><div>' + m[1] + '</div><div><select class="sel" style="height:38px;min-width:92px" data-f="' + pre + m[0] + '" aria-label="' + m[1] + ' 권한">' + ['none', 'view', 'edit'].map(function (l) { return '<option value="' + l + '"' + (v === l ? ' selected' : '') + '>' + LV_KO[l] + '</option>'; }).join('') + '</select></div></div>'; }).join('');
  }
  function permFrom(v, pre) { var o = {}; MODS.forEach(function (m) { var x = v[pre + m[0]]; if (x === 'view' || x === 'edit') o[m[0]] = x; }); return o; }
  function loadNames() {
    S.names = S.names || {}; var c = S.names[S.pid]; if (c && Date.now() - c.t < 60000) return Promise.resolve(c.map);
    return Promise.resolve(S.sb.rpc('biz_member_names', { p_profile: S.pid })).then(function (r) { var m = {}; (r && !r.error && r.data || []).forEach(function (x) { m[x.user_id] = x.display_name; }); S.names[S.pid] = { t: Date.now(), map: m }; return m; }).catch(function () { return {}; });
  }
  window.__BIZ_OK = function (k) { return k === 'entry' ? tabOk('entry') : canV(k); };   /* ＋ 단추 메뉴가 권한 있는 항목만 보이게 */
  function hubItems() {
    var list = HUB.filter(function (h) { return h.k === 'cats' ? (canV('cats') || canV('entry')) : canV(h.k); });
    if (isMaster()) list.push({ k: 'members', t: '멤버 공유 · 권한', d: '함께 관리하는 사람 현황 (설정은 내 계정에서)' });
    return list;
  }

  function viewMembers() {
    if (!isMaster()) { S.tab = 'hub'; return render(); }
    draw(head() + '<div class="skel">불러오는 중…</div>');
    Promise.resolve(S.sb.from('biz_members').select('*').eq('profile_id', S.pid).order('created_at')).then(function (r) {
      if (r.error) throw r.error;
      var mem = r.data || [];
      S.mem = mem;
      if (S.famOk && !S._invLoaded) {
        S._invLoaded = true;
        return Promise.resolve(S.sb.from('biz_invites').select('id,email,expires_at,used_at').eq('profile_id', S.pid).not('email', 'is', null).is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at')).then(function (ri) { S.inv = (ri && !ri.error && ri.data) || []; viewMembers(); });
      }
      S._invLoaded = false;
      var inv = S.inv || [];
      draw(head() + '<div class="card"><h2>멤버 · ' + mem.length + '명</h2><p class="sub">이 사업장(' + esc(curP().name) + ')에 참여 중인 사람입니다. 멤버 추가·권한 변경·제거는 모두 <b>DATASMITH 내 계정 &gt; 함께 쓰기</b>에서 합니다.</p><div class="list">' + (mem.length ? mem.map(function (m) {
        return '<div class="li"><div>' + esc(m.display_name) + '</div><div class="d">' + esc(permSummary(m.perms)) + '</div></div>';
      }).join('') : '<div class="empty">아직 멤버가 없습니다.<br>내 계정에서 연결 요청을 보내고 Business 공유를 켜면 여기에 나타납니다.</div>') + '</div><a class="btn pri" href="/account.html#share" style="width:100%;min-height:50px;margin-top:12px;font-size:15px;display:flex;align-items:center;justify-content:center;text-decoration:none">내 계정에서 설정하기</a></div>' +
        (S.famOk ? '<div class="card"><h2>메일로 초대</h2><p class="sub">메일 주소만 넣으면 초대 메일이 갑니다. 그 메일로 가입하거나 로그인하면 바로 이 사업장 멤버가 됩니다.</p><div class="list">' + (inv.length ? inv.map(function (i) {
          return '<div class="li"><div>' + esc(i.email) + '</div><div class="d">초대 메일 보냄 · ' + String(i.expires_at).slice(0, 10) + '까지</div><div class="row" style="gap:6px"><button class="btn sm" data-act="invmail" data-id="' + i.id + '">다시 보내기</button><button class="btn sm dng" data-act="invdel" data-id="' + i.id + '">취소</button></div></div>';
        }).join('') : '') + '</div><button class="btn pri" data-act="meminvite-mail" style="width:100%;min-height:50px;margin-top:12px;font-size:15px">메일로 초대하기</button></div>' : '') +
        '<div class="card"><h2>안내</h2><ul class="ins"><li>마스터(사업장을 만든 사람)의 Business 이용 권한이 유효한 동안에만 멤버가 기록을 추가·수정할 수 있습니다.</li><li>멤버가 입력한 기록의 소유자는 항상 마스터입니다. 멤버를 제거해도 기록은 그대로 남습니다.</li><li>멤버에게는 이메일 등 개인정보가 보이지 않고 표시 이름만 보입니다.</li><li>메뉴별 권한은 내 모든 사업장에 똑같이 적용됩니다. 사업장 데이터 관리 책임은 마스터에게 있습니다.</li></ul></div>');
    }).catch(fail);
  }
  /* 초대 메일 발송: 받는 주소와 내용은 서버가 초대 기록에서 꺼냅니다(화면에서 보내는 것은 초대 번호뿐). */
  function sendInviteMail(id) {
    return Promise.resolve(S.sb.functions.invoke('biz-invite-mail', { body: { invite_id: id } })).then(function (r) {
      if (r && !r.error && r.data && r.data.ok) { toast('초대 메일을 보냈습니다'); return; }
      toast('초대는 만들었지만 메일을 보내지 못했습니다. 잠시 뒤 「다시 보내기」를 눌러 주시길 바랍니다', true);
    }).catch(function () { toast('초대는 만들었지만 메일을 보내지 못했습니다. 잠시 뒤 「다시 보내기」를 눌러 주시길 바랍니다', true); });
  }
  function joinCard() {
    return '<p class="note">다른 사람의 사업장에 함께 쓰려면 DATASMITH <a href="/account.html#share">내 계정 &gt; 함께 쓰기</a>에서 연결해 주시길 바랍니다. 상대가 Business 공유를 켜면 이 화면에 나타납니다.</p>';
  }
  function viewSetMember() {
    var p = curP(), m = (S.mine || {})[S.pid] || {};
    draw(head() + '<div class="card"><h2>' + esc(p.name) + '</h2><p class="sub">멤버로 참여 중입니다 · 내 표시 이름 「' + esc(m.display_name || '멤버') + '」</p><p class="sub" style="margin-top:6px">내 권한: ' + esc(permSummary(m.perms)) + '</p></div>' +
      '<div class="card"><h2>이 사업장에서 나가기</h2><p class="sub">연결을 끊거나 공유를 끄는 것은 DATASMITH 내 계정 &gt; 함께 쓰기에서 할 수 있습니다. 나가도 내가 입력한 기록은 마스터에게 그대로 남습니다.</p></div>' +
      '<p class="note">Business는 입력하신 금액·내역을 기록하고 계산해 보여 주는 도구이며, 세무·회계·법률 자문이 아닙니다. 문의: ' + MAIL + '</p>');
  }
  /* 가계부 연동 설정(2026-11-17 대표 지시): 사업 형태·과세 종류·부가세 포함 여부·내 몫 — 가계부의 「매출·손익 연동」 칸이 이 값으로 숫자를 바르게 보여 줍니다 */
  function linkCard(p) {
    var L = (p && p.link_settings) || {}, opt = function (v, cur, t) { return '<option value="' + v + '"' + (v === (cur || '') ? ' selected' : '') + '>' + t + '</option>'; };
    if (!p || !('link_settings' in p)) return '';   /* 서버 준비(sql/1191) 전에는 숨김 */
    return '<div class="card" id="link-set" data-ds-new="2026-11-17"><h2>개인 가계부 연동</h2><p class="sub">가계부에서 이 사업장의 손익을 바르게 보여 드리기 위한 설정입니다. 기록은 바뀌지 않습니다.</p>' +
      '<div class="fld" style="margin-top:10px"><label for="ls-ent">사업 형태</label><select class="in" id="ls-ent">' + opt('', L.entity, '고르지 않음') + opt('sole', L.entity, '개인사업자') + opt('corp', L.entity, '법인') + '</select></div>' +
      '<div class="fld"><label for="ls-since">이 형태로 시작한 날 (선택)</label><input class="in" type="date" id="ls-since" value="' + esc(L.entity_since || '') + '"></div>' +
      '<div class="fld"><label for="ls-vat">과세 종류</label><select class="in" id="ls-vat">' + opt('', L.vat_kind, '고르지 않음') + opt('general', L.vat_kind, '일반과세자') + opt('simple', L.vat_kind, '간이과세자') + opt('exempt', L.vat_kind, '면세사업자') + '</select></div>' +
      '<div class="fld"><label for="ls-incl">적은 금액에 부가세가</label><select class="in" id="ls-incl">' + opt('', L.vat_incl === true ? 'y' : L.vat_incl === false ? 'n' : '', '고르지 않음') + opt('y', L.vat_incl === true ? 'y' : L.vat_incl === false ? 'n' : '', '들어 있음') + opt('n', L.vat_incl === true ? 'y' : L.vat_incl === false ? 'n' : '', '들어 있지 않음') + '</select></div>' +
      '<div class="fld"><label for="ls-share">내 몫 (%)</label><input class="in num" id="ls-share" inputmode="numeric" maxlength="3" placeholder="100" value="' + (L.share ? esc(String(L.share)) : '') + '"></div>' +
      '<button class="btn" data-act="linksave">연동 설정 저장</button><p class="note" style="margin-top:8px">법인은 영업이익이 회사 돈이라 가계부에는 「대표 급여」로 받은 돈을 적도록 안내합니다. 계산은 참고용이며 세무·회계 자문이 아닙니다.</p></div>';
  }
  function viewSet() {
    if (!isMaster()) return viewSetMember();
    var p = curP();
    draw(head() + '<div class="card"><h2>사업장 이름</h2><div class="fld" style="margin-top:10px"><input class="in" id="sn" maxlength="60" value="' + esc(p.name) + '" aria-label="사업장 이름"></div><button class="btn" data-act="rename">이름 저장</button></div>' + linkCard(p) +
      '<div class="card" id="mig"><h2>기존 자료 옮기기 (AI 도움)</h2><p class="sub">엑셀·장부 같은 기존(레거시) 자료(매출·비용 기록, 재고·입출고, 고정비, 거래처·미수미지급)를 AI에게 정리시켜 한 번에 옮겨 오시길 바랍니다. ① 아래 명령어를 복사해 ChatGPT·Claude 등의 AI 도구에 내 자료와 함께 붙여 넣기 → ② AI가 준 JSON을 아래 칸에 붙여 넣기 → ③ 검사 결과를 확인하고 옮기기. DATASMITH는 내 자료를 AI로 보내지 않으며, AI에 넣는 자료는 내가 직접 고릅니다.</p>' +
      '<p class="note" style="margin-top:10px">⚠ 복사한 내용은 DATASMITH가 아니라 내가 고른 AI 서비스로 직접 보내지며, 그 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다. 거래처가 개인이면 이름·연락처·계좌·주민번호(사업자 번호 제외)는 지우고 붙여 넣으시길 바랍니다.</p>' +
      '<div class="row" style="margin-top:12px"><button class="btn" data-act="migcopy">1. AI 명령어 복사</button></div>' +
      '<div class="fld" style="margin-top:12px"><label for="mig-in">2. AI가 준 JSON 붙여 넣기</label><textarea class="in" id="mig-in" rows="6" placeholder="{&quot;schema&quot;:&quot;datasmith-business-migrate-v1&quot;, ...}" spellcheck="false" style="font-size:13px"></textarea></div>' +
      '<div class="row"><button class="btn" data-act="migcheck">3. 검사하기</button></div><div id="mig-out"></div>' +
      '<p class="note" style="margin-top:10px">AI 결과는 틀릴 수 있습니다. 검사 결과의 금액·기간·항목을 꼭 확인한 뒤 옮기시길 바랍니다. 개인정보(실명·전화·계좌·사업자번호)는 빼고 AI에 넣는 것을 권장합니다. 옮긴 직후에는 「되돌리기」로 취소할 수 있습니다.</p></div>' +
      '<div class="card"><h2>사업장 삭제</h2><p class="sub">이 사업장의 항목과 모든 기록이 삭제됩니다. 삭제하면 <b>복원할 수 없습니다.</b> 먼저 백업을 내려받아 두시길 바랍니다.</p><button class="btn dng" data-act="delp">이 사업장 삭제</button></div>' +
      '<p class="note">Business는 입력하신 금액·내역을 기록하고 계산해 보여 주는 도구이며, 세무·회계·법률 자문이 아닙니다. 문의: ' + MAIL + '</p>');
  }

  function render() {
    if (S.fatal) return fail(S.fatal);
    if (!S.profiles.length) return viewOnboard(true);
    if (!tabOk(S.tab)) S.tab = firstTab();
    if (S.tab === 'dash') return viewDash();
    if (S.tab === 'entry') return viewEntry();
    if (S.tab === 'members') return viewMembers();
    if (S.tab === 'hub') return viewHub();
    if (S.tab === 'fix') return viewFix();
    if (S.tab === 'asset') return viewAsset();
    if (S.tab === 'tax') return viewTax();
    if (S.tab === 'ar') return viewAr();
    if (S.tab === 'goal') return viewGoal();
    if (S.tab === 'inv') return viewInv();
    if (S.tab === 'rep') return viewRep();
    if (S.tab === 'cats') return viewCats();
    return viewSet();
  }
  function fail(e) {
    if (isMissing(e)) draw('<p class="tag">DATASMITH BUSINESS</p><h1 style="margin-top:8px">데이터 저장소를 준비하고 있습니다</h1><p class="sub" style="margin-top:8px">Business 데이터 저장 기능이 아직 켜지지 않았습니다. 잠시 후 다시 시도하시거나 ' + MAIL + '에 문의해 주시길 바랍니다.</p>');
    else draw('<p class="tag">DATASMITH BUSINESS</p><h1 style="margin-top:8px">불러오지 못했습니다</h1><p class="sub" style="margin:8px 0 14px">' + esc(errMsg(e)) + '</p><button class="btn pri" data-act="retry">다시 시도</button>');
  }

  /* ---------- 동작 ---------- */
  function migShowPrompt(t) {
    sheet('<h2>AI 명령어</h2><p>복사가 막혀 있습니다. 아래 내용을 길게 눌러 전체 선택 후 복사해 주시길 바랍니다.</p><div class="fld"><textarea class="in" rows="12" readonly style="font-size:12.5px">' + esc(t) + '</textarea></div><div class="row"><button class="btn pri" data-m="cancel">닫기</button></div>');
  }
  function migLists() {
    var q = function (t) { return S.sb.from(t).select('id,name,archived').eq('profile_id', S.pid).then(function (x) { if (x.error) throw x.error; return x.data || []; }); };
    return Promise.all([q('biz_items'), q('biz_partners')]).then(function (a) { return { items: a[0], partners: a[1] }; });
  }
  /* 옮기기: ① 없는 항목 만들기 ② 같은 기록 건너뛰기 ③ 묶음별로 저장(ID 기억 → 되돌리기) */
  function migRun(r) {
    var U = S.own(), P = S.pid, mx = S.cats.reduce(function (a, c) { return Math.max(a, c.sort); }, 0), made = { entries: [], items: [], stock: [], fixed: [], partners: [], bills: [] }, done = 0, skip = 0;
    function ins(table, rows, bag) {
      var chunks = []; for (var i = 0; i < rows.length; i += 200) chunks.push(rows.slice(i, i + 200));
      return chunks.reduce(function (pr, ch) { return pr.then(function () { return S.sb.from(table).insert(ch).select('id').then(function (x) { if (x.error) throw x.error; (x.data || []).forEach(function (d) { bag.push(d.id); }); done += ch.length; }); }); }, Promise.resolve());
    }
    function all(table, cols, f) {
      var out = []; return (function page(from) { var q = S.sb.from(table).select(cols).eq('profile_id', P); if (f) q = f(q); return q.range(from, from + 999).then(function (x) { if (x.error) throw x.error; out = out.concat(x.data || []); if ((x.data || []).length === 1000) return page(from + 1000); return out; }); })(0);
    }
    var mk = r.newCats.map(function (c, i) { return { user_id: U, profile_id: P, kind: c.kind, name: c.name, behavior: c.fixed ? 'fixed' : 'variable', sort: mx + 1 + i }; });
    var cmap = {}, imap = {}, pmap = {};
    return (mk.length ? S.sb.from('biz_categories').insert(mk).then(function (x) { if (x.error) throw x.error; return loadCats(); }) : Promise.resolve())
      .then(function () { S.cats.forEach(function (c) { var k = c.kind + '|' + c.name; if (!cmap[k] || cmap[k].archived) cmap[k] = c; }); return all('biz_items', 'id,name,archived'); })
      .then(function (its) {
        its.forEach(function (x) { if (!imap[x.name] || imap[x.name].archived) imap[x.name] = x; });
        var rows = r.items.filter(function (x) { return !imap[x.name]; }).map(function (x) { return { user_id: U, profile_id: P, name: x.name, unit: x.unit, min_qty: x.min_qty, shelf_days: x.shelf_days }; });
        return rows.length ? S.sb.from('biz_items').insert(rows).select('id,name').then(function (x) { if (x.error) throw x.error; (x.data || []).forEach(function (d) { imap[d.name] = d; made.items.push(d.id); done++; }); }) : null;
      })
      .then(function () { return all('biz_partners', 'id,name,archived'); })
      .then(function (ps) {
        ps.forEach(function (x) { if (!pmap[x.name] || pmap[x.name].archived) pmap[x.name] = x; });
        var rows = r.partners.filter(function (x) { return !pmap[x.name]; }).map(function (x) { return { user_id: U, profile_id: P, name: x.name, kind: x.kind, memo: x.memo }; });
        return rows.length ? S.sb.from('biz_partners').insert(rows).select('id,name').then(function (x) { if (x.error) throw x.error; (x.data || []).forEach(function (d) { pmap[d.name] = d; made.partners.push(d.id); done++; }); }) : null;
      })
      .then(function () {
        if (!r.entries.length) return;
        return all('biz_entries', 'category_id,entry_date,amount,memo', function (q) { return q.gte('entry_date', r.from).lte('entry_date', r.to).order('entry_date'); }).then(function (ex) {
          var have = {}; ex.forEach(function (e) { var k = e.entry_date + '|' + e.category_id + '|' + Math.round(+e.amount) + '|' + (e.memo || ''); have[k] = (have[k] || 0) + 1; });
          var rows = []; r.entries.forEach(function (e) { var c = cmap[e.kind + '|' + e.name]; if (!c) return; var k = e.date + '|' + c.id + '|' + e.amount + '|' + (e.memo || ''); if (have[k] > 0) { have[k]--; skip++; return; } rows.push({ user_id: U, profile_id: P, category_id: c.id, entry_date: e.date, amount: e.amount, memo: e.memo }); });
          return ins('biz_entries', rows, made.entries);
        });
      })
      .then(function () {
        if (!r.stock.length) return;
        return all('biz_stock_moves', 'item_id,move_date,kind,qty').then(function (ex) {
          var have = {}; ex.forEach(function (e) { var k = e.move_date + '|' + e.item_id + '|' + e.kind + '|' + (+e.qty); have[k] = (have[k] || 0) + 1; });
          var rows = []; r.stock.forEach(function (e) { var it = imap[e.item]; if (!it) return; var k = e.date + '|' + it.id + '|' + e.kind + '|' + e.qty; if (have[k] > 0) { have[k]--; skip++; return; } rows.push({ user_id: U, profile_id: P, item_id: it.id, move_date: e.date, kind: e.kind, qty: e.qty, unit_cost: e.unit_cost, expiry_date: e.expiry, memo: e.memo }); });
          return ins('biz_stock_moves', rows, made.stock);
        });
      })
      .then(function () {
        if (!r.fixed.length) return;
        return all('biz_fixed_costs', 'name,amount,category_id').then(function (ex) {
          var have = {}; ex.forEach(function (e) { have[e.name + '|' + Math.round(+e.amount)] = 1; });
          var rows = []; r.fixed.forEach(function (e) { var c = cmap['expense|' + e.category]; if (!c) return; if (have[e.name + '|' + e.amount]) { skip++; return; } have[e.name + '|' + e.amount] = 1; rows.push({ user_id: U, profile_id: P, category_id: c.id, name: e.name, amount: e.amount, day_of_month: e.day, start_date: e.start, end_date: e.end, memo: e.memo }); });
          return ins('biz_fixed_costs', rows, made.fixed);
        });
      })
      .then(function () {
        if (!r.bills.length) return;
        return all('biz_bills', 'direction,title,amount,due_date').then(function (ex) {
          var have = {}; ex.forEach(function (e) { have[e.direction + '|' + e.title + '|' + Math.round(+e.amount) + '|' + e.due_date] = 1; });
          var rows = []; r.bills.forEach(function (e) { var k = e.direction + '|' + e.title + '|' + e.amount + '|' + e.due; if (have[k]) { skip++; return; } have[k] = 1; rows.push({ user_id: U, profile_id: P, partner_id: e.partner && pmap[e.partner] ? pmap[e.partner].id : null, direction: e.direction, title: e.title, amount: e.amount, paid_amount: e.paid, issue_date: e.issue, due_date: e.due, last_paid_date: e.paid > 0 ? e.due : null, memo: e.memo }); });
          return ins('biz_bills', rows, made.bills);
        });
      })
      .catch(function (e) { toast('중간에 멈췄어요: ' + errMsg(e) + ' (' + done + '건은 이미 옮겨졌습니다)', true); })
      .then(function () {
        var n = 0; Object.keys(made).forEach(function (k) { n += made[k].length; });
        try { localStorage.setItem('biz.mig.last.' + S.pid, JSON.stringify(made)); } catch (e) {}
        S.mig = null; if (r.to) S.month = r.to.slice(0, 7);
        toast(done + '건을 옮겼습니다' + (skip ? ' · 같은 기록 ' + skip + '건은 건너뜀' : ''), false, n ? { label: '되돌리기', fn: function () { ACT.migundo(); } } : null);
        return loadCats().then(function () { S.tab = 'dash'; render(); });
      });
  }
  function guard(fn) { if (S.busy) return; S.busy = true; Promise.resolve().then(fn).catch(function (e) { toast(errMsg(e), true); }).then(function () { S.busy = false; }); }
  function refreshCatsThen(fn) { return loadCats().then(fn); }

  function plusDays(d, n) { var p = d.split('-'), x = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }
  function openMove(id, kind) {
    var it = S.items.filter(function (i) { return i.id === id; })[0]; if (!it) return;
    var cur = invCalc().items.filter(function (r) { return r.item.id === id; })[0], d0 = today(), isIn = kind === 'in', isAdj = kind === 'adjust';
    var html = '<h2>' + esc(it.name) + ' ' + MOVE_KO[kind] + '</h2><p>현재 재고 ' + qf(cur.qty) + ' ' + esc(it.unit) + '</p>' +
      '<div class="fld"><label>날짜</label>' + dateCtl('date', d0) + '</div>' +
      '<div class="fld"><label>' + (isAdj ? '실제 재고 수량 (' + esc(it.unit) + ')' : '수량 (' + esc(it.unit) + ')') + '</label><input class="in num" data-f="qty" inputmode="decimal" placeholder="0"></div>' +
      (isIn ? '<div class="fld"><label>단가 (원/' + esc(it.unit) + ')</label><input class="in num" data-f="cost" data-fmt="1" inputmode="numeric" placeholder="0"></div><div class="fld"><label>유통기한 (선택)</label><input class="in" type="date" data-f="exp" value="' + (it.shelf_days ? plusDays(d0, it.shelf_days) : '') + '"></div>' : '') +
      '<div class="fld"><label>메모 (선택)</label><input class="in" data-f="memo" maxlength="200"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
    sheet(html, function (v) {
      var q = parseFloat(String(v.qty).replace(/,/g, ''));
      if (!v.date) { toast('날짜를 선택해 주시길 바랍니다', true); return false; }
      if (!(q >= 0) || (!isAdj && !(q > 0)) || q >= 1e12) { toast('수량을 확인해 주시길 바랍니다', true); return false; }
      if (!isIn && !isAdj && q > cur.qty + 1e-9) { toast('현재 재고(' + qf(cur.qty) + ')보다 많이 입력할 수 없습니다', true); return false; }
      if (isAdj && Math.abs(q - cur.qty) < 1e-9) { toast('현재 재고와 같습니다', true); return false; }
      return true;
    }).then(function (v) {
      if (!v) return; var q = parseFloat(String(v.qty).replace(/,/g, ''));
      var row = { user_id: S.own(), profile_id: S.pid, item_id: id, move_date: v.date, kind: kind, qty: isAdj ? Math.round((q - cur.qty) * 1000) / 1000 : q, memo: (v.memo || '').trim() || null };
      if (isIn) { var c = String(v.cost || '').replace(/[^0-9]/g, ''); row.unit_cost = c ? +c : null; row.expiry_date = v.exp || null; }
      guard(function () { return S.sb.from('biz_stock_moves').insert(row).then(function (r) { if (r.error) throw r.error; toast(MOVE_KO[kind] + ' 기록을 저장했습니다'); viewInv(); }); });
    });
  }
  function editItem(it) {
    sheet('<h2>품목 수정</h2><div class="fld"><label>이름</label><input class="in" data-f="name" maxlength="40" value="' + esc(it.name) + '"></div><div class="grid2"><div class="fld"><label>단위</label><input class="in" data-f="unit" maxlength="10" value="' + esc(it.unit) + '"></div><div class="fld"><label>안전재고</label><input class="in num" data-f="min" inputmode="decimal" value="' + (it.min_qty != null ? it.min_qty : '') + '"></div></div><div class="fld"><label>기본 유통기한 일수</label><input class="in num" data-f="shelf" inputmode="numeric" value="' + (it.shelf_days || '') + '"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
      function (v) { if (!(v.name || '').trim()) { toast('이름을 입력해 주시길 바랍니다', true); return false; } var sh = String(v.shelf || '').replace(/[^0-9]/g, ''); if (sh && (+sh < 1 || +sh > 3650)) { toast('유통기한 일수는 1~3650일로 입력해 주시길 바랍니다', true); return false; } return true; }
    ).then(function (v) {
      if (!v) return; var mn = String(v.min || '').replace(/[^0-9.]/g, ''), sh = String(v.shelf || '').replace(/[^0-9]/g, '');
      guard(function () { return S.sb.from('biz_items').update({ name: v.name.trim(), unit: (v.unit || '').trim() || '개', min_qty: mn ? +mn : null, shelf_days: sh ? +sh : null }).eq('id', it.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); viewInv(); }); });
    });
  }

  /* 홈 한 줄 「(거래처·품목·고정비·분류 이름) 고치기·보기」(2026-11-16): 그 화면을 열고 그 항목의 수정 창을 엽니다(지우기·보관은 그 창·목록에서) */
  window.DS_REC_OPEN = function (op, id, qa) {
    if (!S.pid) { var tries = 0; (function w0() { if (S.pid) return window.DS_REC_OPEN(op, id, qa); if (++tries < 60) setTimeout(w0, 150); })(); return true; }
    var k = (qa && qa.rect) || '', n = 0;
    function wait(list, fn) { (function w() { var x = (S[list] || []).filter(function (y) { return y.id === id; })[0]; if (x) return fn(); if (++n < 60) setTimeout(w, 150); })(); }
    if (k === 'partner') { S.tab = 'ar'; render(); wait('partners', function () { ACT.partedit({ dataset: { id: id } }); }); return true; }
    if (k === 'fixed') { S.tab = 'fix'; render(); wait('fixes', function () { ACT.fixedit({ dataset: { id: id } }); }); return true; }
    if (k === 'item') {   /* 「원두 2kg 입고」「원두 3개 사용」(2026-11-17): 그 품목의 입고·사용·폐기·조정 창을 열고 수량을 채웁니다(저장은 이용자가 누름) */
      S.tab = 'inv'; render();
      if (/^(in|use|waste|adjust)$/.test(op)) wait('items', function () { openMove(id, op); var qn = qa && +qa.qty; if (qn) setTimeout(function () { var e = document.querySelector('[data-f="qty"]'); if (e) { e.value = String(qn); e.dispatchEvent(new Event('input', { bubbles: true })); } }, 120); });
      return true;
    }
    if (k === 'cat') { ACT.kwcat({ dataset: { id: id } }); return true; }
    return false;
  };
  var ACT = {
    retry: function () { init(); },
    rp: function (b) { S.rp = b.dataset.v; render(); },
    rpprint: function () { var o = document.title; document.title = 'Business 보고서 ' + (S.rep ? S.rep.d.rg.label : ''); window.print(); setTimeout(function () { document.title = o; }, 1500); },
    rpcsv: function () { repCsv(); },
    rpcopy: function () {
      if (!S.rep) return; var tx = repSummaryText(S.rep.d, curP().name);
      var done = function () { toast('요약을 복사했습니다. 메신저에 붙여넣어 주시길 바랍니다'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(done, function () { toast('복사하지 못했습니다. 길게 눌러 직접 복사해 주시길 바랍니다', true); }); else toast('이 브라우저에서는 복사가 안 됩니다', true);
    },
    fixrec: function () {
      var due = S.fixDue || []; if (!due.length) return;
      guard(function () {
        return S.sb.from('biz_entries').insert(due.map(function (x) { return { user_id: S.own(), profile_id: S.pid, category_id: x.fix.category_id, entry_date: x.date, amount: x.amount, memo: O.fixMarker(x.fix) }; })).then(function (r) { if (r.error) throw r.error; toast(due.length + '건을 기록했습니다'); viewFix(); });
      });
    },
    arf: function (b) { S.arF = b.dataset.v; viewAr(); },
    ardone: function () { S.arDone = !S.arDone; viewAr(); },
    ardir: function (b) { S.arDir = b.dataset.v; S.arPartner = ''; var nm = ($('b-pn') || {}).value; viewAr(); },
    arpart: function (b) { S.arPartner = S.arPartner === b.dataset.v ? '' : b.dataset.v; document.querySelectorAll('[data-act=arpart]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.v === S.arPartner)); }); var pn = $('b-pn'); if (pn && S.arPartner) pn.value = ''; },
    duechip: function (b) {
      var w = b.closest('.dctl'), inp = w.querySelector('input.dt');
      w.querySelectorAll('[data-act=duechip]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (b.dataset.d === 'x') { inp.hidden = false; try { inp.focus(); } catch (e) {} } else { inp.hidden = true; inp.value = plusDays(today(), +b.dataset.d); }
    },
    billadd: function () {
      var amt = O.num($('b-amt').value), dEl = $('dt-b-due'), due = dEl && dEl.value, name = (($('b-pn') || {}).value || '').trim(), dir = S.arDir, t0 = today();
      if (!(amt > 0) || String(Math.round(amt)).length > 12) { toast('금액을 입력해 주시길 바랍니다', true); $('b-amt').focus(); return; }
      if (!due || due < t0) { toast('기한은 오늘 이후로 정해 주시길 바랍니다', true); return; }
      var title = (($('b-title') || {}).value || '').trim();
      guard(function () {
        var pid = name ? null : (S.arPartner || null), step = Promise.resolve(pid);
        if (name) {
          var ex = (S.partners || []).filter(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })[0], want = dir === 'receivable' ? 'customer' : 'vendor';
          if (ex) step = Promise.resolve(ex.kind !== want && ex.kind !== 'both' ? S.sb.from('biz_partners').update({ kind: 'both', archived: false }).eq('id', ex.id) : (ex.archived ? S.sb.from('biz_partners').update({ archived: false }).eq('id', ex.id) : null)).then(function (r) { if (r && r.error) throw r.error; return ex.id; });
          else step = S.sb.from('biz_partners').insert({ user_id: S.own(), profile_id: S.pid, name: name, kind: want }).select('id').then(function (r) { if (r.error) throw r.error; return r.data && r.data[0] && r.data[0].id; });
        }
        return step.then(function (id) {
          return S.sb.from('biz_bills').insert({ user_id: S.own(), profile_id: S.pid, partner_id: id || null, direction: dir, title: title || ((name || (id && partnerName(id))) ? (name || partnerName(id)) + ' ' + DIR_KO[dir][0] : DIR_KO[dir][0]), amount: Math.round(amt), issue_date: t0, due_date: due });
        }).then(function (r) { if (r.error) throw r.error; S.arPartner = ''; toast('기록했습니다'); viewAr(); });
      });
    },
    billopen: function (b) {
      var x = (S.bills || []).filter(function (y) { return y.id === b.dataset.id; })[0]; if (!x) return; var st = O.billState(x, today()), dk = DIR_KO[x.direction], pn = partnerName(x.partner_id);
      var ed = canE('ar');
      sheet('<h2>' + esc(x.title) + '</h2><p>' + dk[0] + (pn ? ' · ' + esc(pn) : '') + ' · 전체 ' + won(x.amount) + ' · ' + dk[2] + ' 금액 ' + won(x.paid_amount) + '<br>기한 ' + x.due_date.replace(/-/g, '.') + '</p>' +
        (ed && st.rest > 0 ? '<div class="fld"><label>이번에 ' + dk[2] + ' 금액 (원)</label><input class="in big num" data-f="pay" data-fmt="1" inputmode="numeric" value="' + Math.round(st.rest).toLocaleString('ko-KR') + '"></div><p class="sub">남은 금액이 기본으로 들어 있습니다. 일부만 받았다면 금액을 바꿔 주시길 바랍니다.</p>' : '<p class="sub">' + (st.rest > 0 ? '보기 전용 권한입니다.' : '모두 ' + dk[1] + '했습니다.') + '</p>') +
        (ed ? '<div class="row spread" style="margin-top:12px"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="edit">수정</button>' + (st.rest > 0 ? '<button class="btn pri" data-m="pay">' + dk[1] + ' 기록</button>' : '<button class="btn" data-m="reopen">완료 취소</button>') + '</div><div class="row" style="margin-top:4px"><button class="btn" data-m="cancel">닫기</button></div>' : '<div class="row"><button class="btn" data-m="cancel">닫기</button></div>'),
        function (v) { if (v._m !== 'pay') return true; var a = O.num(v.pay); if (!(a > 0)) { toast('금액을 입력해 주시길 바랍니다', true); return false; } if (a > st.rest + 0.5) { toast('남은 금액(' + won(st.rest) + ')보다 큽니다', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        var upd = function (patch, msg) { guard(function () { return S.sb.from('biz_bills').update(patch).eq('id', x.id).then(function (r) { if (r.error) throw r.error; toast(msg); viewAr(); }); }); };
        if (v._m === 'pay') return upd({ paid_amount: Math.min(+x.amount, Math.round((+x.paid_amount || 0) + O.num(v.pay))), last_paid_date: today() }, dk[1] + '을 기록했습니다');
        if (v._m === 'reopen') return upd({ paid_amount: 0, last_paid_date: null }, '완료를 취소했습니다');
        if (v._m === 'del') return confirmDelete('「' + x.title + '」 기록').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_bills').delete().eq('id', x.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewAr(); }); }); });
        if (v._m === 'edit') {
          var opts = '<option value="">(거래처 없음)</option>' + (S.partners || []).map(function (p) { return '<option value="' + p.id + '"' + (p.id === x.partner_id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('');
          sheet('<h2>수정</h2><div class="fld"><label>내용</label><input class="in" data-f="title" maxlength="60" value="' + esc(x.title) + '"></div><div class="fld"><label>거래처</label><select class="sel" data-f="pid">' + opts + '</select></div><div class="fld"><label>전체 금액 (원)</label><input class="in big num" data-f="amt" data-fmt="1" inputmode="numeric" value="' + Math.round(x.amount).toLocaleString('ko-KR') + '"></div><div class="fld"><label>기한</label><input class="in dt" type="date" data-f="due" value="' + x.due_date + '"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
            function (y) { var a = O.num(y.amt); if (!y.title.trim()) { toast('내용을 입력해 주시길 바랍니다', true); return false; } if (!(a > 0) || String(Math.round(a)).length > 12) { toast('금액을 확인해 주시길 바랍니다', true); return false; } if (a < +x.paid_amount) { toast('이미 ' + dk[2] + ' 금액(' + won(x.paid_amount) + ')보다 작게 할 수 없습니다', true); return false; } if (!y.due || y.due < x.issue_date) { toast('기한을 확인해 주시길 바랍니다', true); return false; } return true; }
          ).then(function (y) { if (y) upd({ title: y.title.trim(), partner_id: y.pid || null, amount: Math.round(O.num(y.amt)), due_date: y.due }, '수정했습니다'); });
        }
      });
    },
    partedit: function (b) {
      var p = (S.partners || []).filter(function (y) { return y.id === b.dataset.id; })[0]; if (!p) return; var ed = canE('ar');
      sheet('<h2>' + esc(p.name) + '</h2>' + (ed ? '<div class="fld"><label>이름</label><input class="in" data-f="name" maxlength="40" value="' + esc(p.name) + '"></div><div class="fld"><label>구분</label><select class="sel" data-f="kind">' + [['customer', '고객'], ['vendor', '공급처'], ['both', '고객·공급처']].map(function (k) { return '<option value="' + k[0] + '"' + (p.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></div><label class="chk"><input type="checkbox" data-f="hide"' + (p.archived ? ' checked' : '') + '> 목록에서 숨기기</label><div class="row spread"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>' : '<div class="row"><button class="btn" data-m="cancel">닫기</button></div>'),
        function (v) { if (!v.name.trim()) { toast('이름을 입력해 주시길 바랍니다', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        if (v._m === 'del') return confirmDelete('거래처 「' + p.name + '」', '이 거래처의 미수/미지급 기록은 남고, 거래처 표시만 사라집니다.').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_partners').delete().eq('id', p.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewAr(); }); }); });
        var nm = v.name.trim(); if ((S.partners || []).some(function (q) { return q.id !== p.id && q.name.toLowerCase() === nm.toLowerCase(); })) return toast('같은 이름의 거래처가 있습니다', true);
        guard(function () { return S.sb.from('biz_partners').update({ name: nm, kind: v.kind, archived: !!v.hide }).eq('id', p.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); viewAr(); }); });
      });
    },
    goalsave: function (b) {
      var m = b.dataset.m, a = O.num($('g-' + m).value); if (!(a > 0) || String(Math.round(a)).length > 12) { toast('목표 금액을 입력해 주시길 바랍니다', true); $('g-' + m).focus(); return; }
      var row = (S.goals || []).filter(function (g) { return g.period === S.month && g.metric === m; })[0];
      guard(function () { var q = row ? S.sb.from('biz_goals').update({ target: Math.round(a) }).eq('id', row.id) : S.sb.from('biz_goals').insert({ user_id: S.own(), profile_id: S.pid, period: S.month, metric: m, target: Math.round(a) }); return q.then(function (r) { if (r.error) throw r.error; toast('목표를 저장했습니다'); viewGoal(); }); });
    },
    goaldel: function (b) {
      var row = (S.goals || []).filter(function (g) { return g.period === S.month && g.metric === b.dataset.m; })[0]; if (!row) return;
      confirmDelete('이 달 목표').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_goals').delete().eq('id', row.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewGoal(); }); }); });
    },
    goalcopy: function () {
      var pm = addM(S.month, -1), src = (S.goals || []).filter(function (g) { return g.period === pm; });
      guard(function () { return S.sb.from('biz_goals').insert(src.map(function (g) { return { user_id: S.own(), profile_id: S.pid, period: S.month, metric: g.metric, target: g.target }; })).then(function (r) { if (r.error) throw r.error; toast('지난달 목표를 가져왔습니다'); viewGoal(); }); });
    },
    fixcat: function (b) { S.fixCat = b.dataset.v; document.querySelectorAll('[data-act=fixcat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); },
    fixday: function (b) { S.fixDay = +b.dataset.v; document.querySelectorAll('[data-act=fixday]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); },
    fixadd: function () {
      var amt = O.num($('f-amt').value), c = cat(S.fixCat), nm = (($('f-name') || {}).value || '').trim() || (c && c.name) || '';
      if (!c) return toast('항목을 선택해 주시길 바랍니다', true); if (!(amt > 0) || String(Math.round(amt)).length > 12) { toast('금액을 입력해 주시길 바랍니다', true); $('f-amt').focus(); return; }
      if ((S.fixes || []).some(function (f) { return f.name === nm && f.category_id === c.id; })) return toast('같은 이름의 고정비가 이미 있습니다', true);
      guard(function () { return S.sb.from('biz_fixed_costs').insert({ user_id: S.own(), profile_id: S.pid, category_id: c.id, name: nm, amount: Math.round(amt), day_of_month: S.fixDay || 25, start_date: mFirst(ym(new Date())) }).then(function (r) { if (r.error) throw r.error; toast('고정비를 등록했습니다'); viewFix(); }); });
    },
    fixedit: function (b) {
      var f = (S.fixes || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!f) return;
      var days = ''; for (var d = 1; d <= 31; d++) days += '<option value="' + d + '"' + (d === f.day_of_month ? ' selected' : '') + '>' + (d === 31 ? '말일' : d + '일') + '</option>';
      sheet('<h2>' + esc(f.name) + '</h2><div class="fld"><label>매월 금액 (원)</label><input class="in big num" data-f="amt" data-fmt="1" inputmode="numeric" value="' + Math.round(f.amount).toLocaleString('ko-KR') + '"></div><div class="fld"><label>매월 결제일</label><select class="sel" data-f="day">' + days + '</select></div>' +
        '<label class="chk"><input type="checkbox" data-f="active"' + (f.active ? ' checked' : '') + '> 사용 중 (끄면 더 이상 기록 대상에 나오지 않습니다)</label><p class="sub">금액·결제일은 이후 달부터 적용됩니다.</p><div class="row spread"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
        function (v) { var a = O.num(v.amt); if (!(a > 0) || String(Math.round(a)).length > 12) { toast('금액을 확인해 주시길 바랍니다', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        if (v._m === 'del') return confirmDelete('고정비 「' + f.name + '」', '이미 기록된 운영비 내역은 그대로 남습니다.').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_fixed_costs').delete().eq('id', f.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewFix(); }); }); });
        guard(function () { return S.sb.from('biz_fixed_costs').update({ amount: Math.round(O.num(v.amt)), day_of_month: +v.day, active: !!v.active }).eq('id', f.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); viewFix(); }); });
      });
    },
    agrp: function (b) {
      S.aGrp = b.dataset.v; var g = assetGroup(S.aGrp);
      document.querySelectorAll('[data-act=agrp]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      $('a-life').value = g[2]; document.querySelectorAll('[data-act=alife]').forEach(function (x) { x.setAttribute('aria-pressed', String(+x.dataset.v === g[2])); }); assetPrev();
    },
    alife: function (b) { $('a-life').value = b.dataset.v; document.querySelectorAll('[data-act=alife]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); assetPrev(); },
    assetadd: function () {
      var dEl = $('dt-a-date'), a = { name: ($('a-name').value || '').trim(), group_key: S.aGrp || 'furniture', purchase_date: dEl && dEl.value, cost: O.num($('a-cost').value), life_years: O.num($('a-life').value), residual: O.num($('a-res').value) };
      var er = O.validateAsset(a); if (er) return toast(er, true);
      guard(function () { return S.sb.from('biz_assets').insert({ user_id: S.own(), profile_id: S.pid, name: a.name, group_key: a.group_key, purchase_date: a.purchase_date, cost: Math.round(a.cost), life_years: a.life_years, residual: Math.round(a.residual) }).then(function (r) { if (r.error) throw r.error; toast('자산을 등록했습니다'); viewAsset(); }); });
    },
    assetopen: function (b) {
      var a = (S.assets || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!a) return; var d = O.dep(a, today());
      sheet('<h2>' + esc(a.name) + '</h2>' + assetRowsHtml(a, d) + '<div class="row spread" style="margin-top:12px"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="' + (a.disposed_date ? 'undisp' : 'disp') + '">' + (a.disposed_date ? '처분 취소' : '처분') + '</button><button class="btn pri" data-m="edit">수정</button></div><div class="row" style="margin-top:4px"><button class="btn" data-m="cancel">닫기</button></div>').then(function (v) {
        if (!v) return;
        var upd = function (patch, msg) { guard(function () { return S.sb.from('biz_assets').update(patch).eq('id', a.id).then(function (r) { if (r.error) throw r.error; toast(msg); viewAsset(); }); }); };
        if (v._m === 'del') return confirmDelete('자산 「' + a.name + '」').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_assets').delete().eq('id', a.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewAsset(); }); }); });
        if (v._m === 'undisp') return upd({ disposed_date: null }, '처분을 취소했습니다');
        if (v._m === 'disp') return sheet('<h2>처분 (매각·폐기)</h2><p>처분한 달까지만 감가상각에 반영됩니다.</p><div class="fld"><label>처분일</label>' + dateCtl('disp', today()) + '</div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">처분 처리</button></div>', function (x) { if (!x.disp || x.disp < a.purchase_date) { toast('처분일은 취득일 이후여야 합니다', true); return false; } return true; }).then(function (x) { if (x) upd({ disposed_date: x.disp }, '처분 처리했습니다'); });
        if (v._m === 'edit') return sheet('<h2>자산 수정</h2>' + assetForm(a) + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>', function (x) { var er = O.validateAsset({ name: x.name, cost: x.cost, residual: x.res, life_years: x.life, purchase_date: x.purchase_date, disposed_date: a.disposed_date }); if (er) { toast(er, true); return false; } return true; }).then(function (x) {
          if (x) upd({ name: x.name.trim(), cost: Math.round(O.num(x.cost)), residual: Math.round(O.num(x.res)), life_years: O.num(x.life), purchase_date: x.purchase_date }, '수정했습니다');
        });
      });
    },
    taxk: function (b) { S.taxk = b.dataset.v; viewTax(); },
    cseg: function (b) { ciGet(S.taxk)[b.dataset.k] = b.dataset.v; document.querySelectorAll('[data-act=cseg][data-k="' + b.dataset.k + '"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); calcOut(); },
    taxfill: function () {
      var st = ciRead(S.taxk), c = CALC[S.taxk], cur = ym(new Date());
      if (c.prefill === 'vatsales') { guard(function () { return loadSummary().then(function (rows) { st.sales = pnl(rows, S.month).R; toast(mLabel(S.month) + ' 매출 ' + won(st.sales) + '을 불러왔습니다'); viewTax(); }); }); return; }
      var y = S.month.slice(0, 4), ms = []; for (var i = 1; i <= 12; i++) { var m = y + '-' + pad(i); if (m <= cur) ms.push(m); }
      guard(function () { return S.sb.rpc('biz_monthly_summary', { p_profile: S.pid, p_from: y + '-01-01', p_to: (+y + 1) + '-01-01' }).then(function (r) { if (r.error) throw r.error; var t = pnl(r.data || [], ms); st.revenue = t.R; st.expense = t.C + t.F + t.V; toast(y + '년 기록(' + ms.length + '개월)을 불러왔습니다. 필요경비에는 감가상각비가 빠져 있습니다'); viewTax(); }); });
    },
    taxsave: function () {
      calcOut(); var L = S.last; if (!L) return; var nz = Object.keys(L.inputs).some(function (k) { return typeof L.inputs[k] === 'number' && L.inputs[k] > 0; });
      if (!nz) return toast('금액을 입력한 뒤 저장해 주시길 바랍니다', true); var c = CALC[L.kind];
      sheet('<h2>결과 저장</h2><p>' + esc(c.head(L.result)) + '</p><div class="fld"><label>이름 (바꿔도 됩니다)</label><input class="in" data-f="label" maxlength="60" value="' + esc(c.short + ' · ' + S.month.replace('-', '.') + ' · ' + today()) + '"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>').then(function (v) {
        if (!v) return;
        guard(function () { return S.sb.from('biz_tax_calcs').insert({ user_id: S.own(), profile_id: S.pid, kind: L.kind, label: (v.label || '').trim().slice(0, 60), inputs: L.inputs, result: L.result, basis: (O.SOURCES[L.kind].basis.split(' · ')[0] + ' · 점검 ' + O.TAX.checked).slice(0, 80) }).then(function (r) { if (r.error) throw r.error; toast('저장했습니다. 「저장함」에서 다시 볼 수 있습니다'); }); });
      });
    },
    taxopen: function (b) {
      var x = (S.saved || []).filter(function (y) { return y.id === b.dataset.id; })[0]; if (!x) return; var c = CALC[x.kind]; if (!c) return;
      var ins = c.fields.filter(function (f) { return f.t === 'money'; }).filter(function (f) { return x.inputs[f.k]; }).map(function (f) { return '<tr><td>' + f.label.replace(/ \(원\)$/, '') + '</td><td class="num">' + won(x.inputs[f.k]) + '</td></tr>'; }).join('');
      sheet('<h2>' + esc(x.label || c.name) + '</h2><p class="sub">' + c.name + ' · ' + String(x.created_at).slice(0, 10) + ' 계산</p>' + (ins ? '<table class="tbl">' + ins + '</table>' : '') + c.view(x.result) + '<p class="sub" style="margin-top:8px">' + esc(x.basis || '') + '</p><p class="sub neg">당시 세율 기준의 참고용 결과입니다.</p><div class="row spread"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-m="again">다시 계산</button></div>').then(function (v) {
        if (!v) return;
        if (v._m === 'again') { S.ci = S.ci || {}; S.ci[x.kind] = JSON.parse(JSON.stringify(x.inputs)); S.taxk = x.kind; return viewTax(); }
        if (v._m === 'del') confirmDelete('저장한 계산 결과').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_tax_calcs').delete().eq('id', x.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewTax(); }); }); });
      });
    },
    meminvite: function () {
      sheet('<h2>멤버 초대</h2><div class="fld"><label>메모 (누구에게 줄 코드인지, 선택)</label><input class="in" data-f="label" maxlength="30" placeholder="예: 홍길동 매니저"></div>' +
        '<div class="fld"><label>권한 묶음 (아래에서 하나씩 바꿀 수도 있습니다)</label><div class="chips">' + Object.keys(PRESETS).map(function (k) { return '<button type="button" data-preset="' + k + '">' + PRESETS[k][0] + '</button>'; }).join('') + '</div></div>' + permSelects(PRESETS.work[1], 'p_') +
        '<p class="sub" style="margin-top:8px">코드는 7일 동안 1회만 쓸 수 있고, 한 번만 표시됩니다. 참여한 멤버는 선택한 메뉴의 데이터를 이 사업장에서만 보고 수정할 수 있습니다.</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">코드 만들기</button></div>',
        function (v) { if (!Object.keys(permFrom(v, 'p_')).length) { toast('권한을 하나 이상 선택해 주시길 바랍니다', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        guard(function () { return S.sb.rpc('biz_invite_create', { p_profile: S.pid, p_perms: permFrom(v, 'p_'), p_label: v.label || '' }).then(function (r) {
          if (r.error) throw r.error;
          return sheet('<h2>초대 코드</h2><p class="sub">지금만 볼 수 있습니다. 복사해서 안전하게 전달해 주시길 바랍니다. (7일·1회)</p><div class="code" id="inv-code">' + esc(r.data) + '</div><div class="row"><button class="btn" data-m="cancel">닫기</button><button class="btn pri" data-m="copy">복사</button></div>').then(function (x) {
            if (x && x._m === 'copy' && navigator.clipboard) navigator.clipboard.writeText(r.data).then(function () { toast('코드를 복사했습니다'); }, function () {});
            viewMembers();
          });
        }); });
      });
    },
    memedit: function (b) {
      var m = (S.mem || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!m) return;
      sheet('<h2>' + esc(m.display_name) + '</h2><div class="fld"><label>표시 이름</label><input class="in" data-f="name" maxlength="20" value="' + esc(m.display_name) + '"></div><div class="fld"><label>권한</label><div class="chips">' + Object.keys(PRESETS).map(function (k) { return '<button type="button" data-preset="' + k + '">' + PRESETS[k][0] + '</button>'; }).join('') + '</div></div>' + permSelects(m.perms, 'p_') +
        '<div class="row spread" style="margin-top:8px"><button class="btn dng" data-m="del">제거</button><span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>').then(function (v) {
        if (!v) return;
        if (v._m === 'del') return confirmDelete('멤버 「' + m.display_name + '」의 접근 권한', '제거하면 이 멤버는 즉시 사업장을 볼 수 없습니다. 멤버가 입력한 기록은 그대로 남습니다.').then(function (ok) { if (ok) guard(function () { return S.sb.from('biz_members').delete().eq('id', m.id).then(function (r) { if (r.error) throw r.error; toast('멤버를 제거했습니다'); viewMembers(); }); }); });
        guard(function () { return S.sb.rpc('biz_member_set_perms', { p_member: m.id, p_perms: permFrom(v, 'p_'), p_name: v.name }).then(function (r) { if (r.error) throw r.error; toast('권한을 저장했습니다'); viewMembers(); }); });
      });
    },
    'meminvite-mail': function () {
      sheet('<h2>메일로 초대</h2><div class="fld"><label>초대할 사람의 메일 주소</label><input class="in" type="email" inputmode="email" autocomplete="off" data-f="email" maxlength="254" placeholder="name@example.com"></div>' +
        '<div class="fld"><label>표시 이름 (선택)</label><input class="in" data-f="label" maxlength="30" placeholder="예: 홍길동 매니저"></div>' +
        '<div class="fld"><label>권한</label><div class="chips">' + Object.keys(PRESETS).map(function (k) { return '<button type="button" data-preset="' + k + '">' + PRESETS[k][0] + '</button>'; }).join('') + '</div></div>' + permSelects(PRESETS.all[1], 'p_') +
        '<p class="sub" style="margin-top:8px">초대받는 분의 동의를 받고 메일 주소를 넣어 주시길 바랍니다. 초대받은 사람은 이 사업장의 기록만 보고 수정할 수 있습니다. 사업장을 추가하거나 삭제할 수는 없습니다. 초대는 30일 동안 유효합니다.</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">초대 메일 보내기</button></div>',
        function (v) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v.email || '').trim())) { toast('메일 주소를 확인해 주시길 바랍니다', true); return false; }
          if (!Object.keys(permFrom(v, 'p_')).length) { toast('권한을 하나 이상 선택해 주시길 바랍니다', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        guard(function () { return S.sb.rpc('biz_invite_email_create', { p_profile: S.pid, p_email: v.email.trim(), p_perms: permFrom(v, 'p_'), p_label: v.label || '' }).then(function (r) {
          if (r.error) { if (/ALREADY_MASTER/.test(r.error.message || '')) { toast('내 메일 주소로는 초대할 수 없습니다', true); return; } if (/TOO_MANY/.test(r.error.message || '')) { toast('초대를 더 만들 수 없습니다. 쓰지 않는 초대를 취소해 주시길 바랍니다', true); return; } throw r.error; }
          return sendInviteMail(r.data).then(function () { viewMembers(); });
        }); });
      });
    },
    invmail: function (b) { guard(function () { return sendInviteMail(b.dataset.id); }); },
    invdel: function (b) { guard(function () { return S.sb.from('biz_invites').delete().eq('id', b.dataset.id).then(function (r) { if (r.error) throw r.error; toast('초대를 취소했습니다'); viewMembers(); }); }); },
    joinbiz: function () {
      var code = ($('j-code').value || '').trim(); if (code.replace(/[^A-Za-z0-9]/g, '').length < 12) return toast('초대 코드를 확인해 주시길 바랍니다', true);
      guard(function () { return S.sb.rpc('biz_invite_accept', { p_code: code, p_name: ($('j-name').value || '').trim() }).then(function (r) {
        if (r.error) throw r.error; var d = r.data || {};
        if (d.error) { toast('코드가 올바르지 않거나 이미 사용·만료됐습니다', true); return; }
        S.pid = d.profile_id; try { localStorage.setItem('biz.pid', S.pid); } catch (e) {}
        toast('「' + (d.name || '사업장') + '」에 참여했습니다'); return loadProfiles().then(loadCats).then(function () { S.tab = lvl('report') >= 1 ? 'dash' : 'entry'; render(); });
      }); });
    },
    leavebiz: function () {
      confirmDelete('이 사업장에서 나가기', '나가면 데이터를 더 이상 볼 수 없고, 다시 참여하려면 새 초대 코드가 필요합니다.').then(function (ok) { if (!ok) return;
        guard(function () { return S.sb.from('biz_members').delete().eq('profile_id', S.pid).eq('user_id', S.uid).then(function (r) { if (r.error) throw r.error; toast('사업장에서 나갔습니다'); S.pid = null; return loadProfiles().then(loadCats).then(function () { S.tab = 'dash'; render(); }); }); }); });
    },
    tab: function (b) { S.tab = b.dataset.v; S.fill = null; render(); },
    memokw: function (b) {
      var i = $('e-memo'), g = $('e-memo-sg'); if (!i) return;
      i.value = (i.value.replace(/[^\s,./()\[\]{}:;!?'"~·]*$/, '') + b.dataset.v + ' ').slice(0, 200);
      if (g) g.innerHTML = memoSgHtml(i.value); i.focus();
    },
    /* 대시보드 수치를 누르면 그 수치를 이루는 내역만 걸러 보여 줍니다(서비스 공통 규칙, 2026-11-12 대표 지시) */
    kgo: function (b) {
      var v = b.dataset.v, T = { revenue: '매출', cogs: '원가', expense: '운영비', gp: '매출과 원가', all: '전체' }[v] || '전체';
      loadEntries().then(function (rows) {
        var list = rows.filter(function (e) { var c = cat(e.category_id), k = c ? c.kind : ''; return v === 'all' ? true : v === 'gp' ? (k === 'revenue' || k === 'cogs') : v === 'expense' ? (k !== 'revenue' && k !== 'cogs') : k === v; })
          .sort(function (a, b2) { return (+b2.amount || 0) - (+a.amount || 0); });
        var sum = list.reduce(function (a, e) { return a + (+e.amount || 0); }, 0);
        sheet('<h2>' + mLabel(S.month) + ' ' + T + ' 내역</h2><p>' + (list.length ? list.length + '건' + (v === 'gp' || v === 'all' ? '' : ' · 합계 ' + won(sum)) + ' · 금액이 큰 순서입니다.' : '이 달에는 해당 내역이 없습니다.') + '</p>'
          + '<div style="max-height:52vh;overflow:auto">' + list.slice(0, 200).map(function (e) { var c = cat(e.category_id); return '<div style="display:flex;justify-content:space-between;gap:12px;padding:10px 2px;border-bottom:1px solid var(--hair)"><div style="min-width:0"><b>' + esc(c ? c.name : '(삭제된 항목)') + '</b><div class="sub" style="margin:2px 0 0">' + e.entry_date.slice(5).replace('-', '/') + ' · ' + (c ? KIND_KO[c.kind] || '' : '') + (e.memo ? ' · ' + esc(String(e.memo).slice(0, 40)) : '') + '</div></div><div class="num" style="white-space:nowrap">' + won(+e.amount || 0) + '</div></div>'; }).join('') + '</div>'
          + '<div class="row" style="margin-top:12px"><button class="btn" data-m="cancel">닫기</button>' + (tabOk('entry') ? '<button class="btn pri" data-m="ok">입력 화면에서 보기</button>' : '') + '</div>').then(function (r) {
            if (r && r._m === 'ok') { if (v === 'revenue' || v === 'cogs' || v === 'expense') S.kind = v; S.tab = 'entry'; S.fill = null; render(); }
          });
      }).catch(function () { toast('내역을 불러오지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다.', true); });
    },
    mprev: function (b) { S.month = addM(S.month, b && b.dataset.r === 'y' ? -12 : -1); render(); },
    mnext: function (b) { var n = addM(S.month, b && b.dataset.r === 'y' ? 12 : 1), cur = ym(new Date()); if (b && b.dataset.r === 'y' ? +n.slice(0, 4) <= +cur.slice(0, 4) : n <= cur) { S.month = n > cur ? cur : n; render(); } },
    newp: function () { viewOnboard(false); },
    cancelnew: function () { render(); },
    pick: function (b) { S.tpl = b.dataset.v; document.querySelectorAll('.tpl').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); var n = $('pname'); if (n && !n.value) n.placeholder = '예: ' + window.BIZ_TEMPLATES[S.tpl].name; },
    create: function () {
      var name = ($('pname').value || '').trim() || window.BIZ_TEMPLATES[S.tpl].name; var tp = window.BIZ_TEMPLATES[S.tpl];
      guard(function () {
        return S.sb.from('biz_profiles').insert({ user_id: S.uid, name: name, template_key: S.tpl }).select().single().then(function (r) {
          if (r.error) throw r.error; var pid = r.data.id;
          var rows = tp.cats.map(function (c, i) { return { user_id: S.uid, profile_id: pid, kind: c[0], name: c[1], behavior: c[2] || 'variable', sort: i }; });
          return S.sb.from('biz_categories').insert(rows).then(function (r2) {
            if (r2.error) { S.sb.from('biz_profiles').delete().eq('id', pid).then(function () {}); throw r2.error; }
            S.pid = pid; lsSet('biz.pid', pid); S.tab = 'dash'; return loadProfiles().then(loadCats).then(function () { toast('사업장을 만들었습니다'); render(); });
          });
        });
      });
    },
    fixpick: function (b) {
      var x = (S.picks || []).filter(function (y) { return y.k === b.dataset.k; })[0]; if (!x) return;
      S.kind = 'expense'; S.catSel = S.catSel || {}; S.catSel.expense = x.cat; S.entryDate = x.date;
      S.fill = { k: x.k, name: x.name, amt: x.amount, cat: x.cat, memo: x.memo, date: x.date, month: S.month };
      if (x.done) toast('이번 달에 이미 기록한 고정비입니다');
      viewEntry();
    },
    fillclr: function () { S.fill = null; viewEntry(); },
    kw: function (b) {
      var w = b.dataset.v || ''; S.f.word = S.f.word && S.f.word.toLowerCase() === w.toLowerCase() ? '' : w;
      var q = $('kw-q'); if (q) q.value = S.f.word; applyFilter();
    },
    kwcat: function (b) {
      var id = b.dataset.id;
      if (S.tab !== 'entry') { S.f = { cat: id, word: '', range: 'm' }; S.fshow = 100; S.fgo = true; S.tab = 'entry'; S.fill = null; return render(); }
      S.f.cat = S.f.cat === id ? '' : id; applyFilter();
    },
    kwclr: function (b) {
      var v = b.dataset.v; if (v === 'cat' || v === 'all') S.f.cat = ''; if (v === 'word' || v === 'all') { S.f.word = ''; var q = $('kw-q'); if (q) q.value = ''; }
      applyFilter();
    },
    kwrange: function (b) {
      S.f.range = b.dataset.v === 'y' ? 'y' : 'm'; applyFilter();
    },
    kwmore: function () { S.fshow += 100; refreshBody(); },
    kwcsv: function () {
      var list = fList(); if (!list.length) return;
      var L = ['날짜,구분,항목,금액,메모'];
      list.slice().reverse().forEach(function (e) { var c = cat(e.category_id) || { name: '(삭제된 항목)', kind: 'expense' }; L.push([e.entry_date, KIND_KO[c.kind], csvCell(c.name, 1), Math.round(e.amount), csvCell(e.memo, 1)].join(',')); });
      var blob = new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'business-entries-' + (S.f.range === 'y' ? S.month.slice(0, 4) : S.month) + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast('찾은 ' + list.length + '건을 CSV로 내려받았습니다');
    },
    rankall: function () { S.rankAll = !S.rankAll; viewDash(); },
    newbeh: function (b) { S.newBeh = b.dataset.v === 'fixed' ? 'fixed' : 'variable'; document.querySelectorAll('[data-act=newbeh]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); },
    kind: function (b) { S.kind = b.dataset.v; S.fill = null; viewEntry(); },
    cat: function (b) { S.catSel = S.catSel || {}; S.catSel[S.kind] = b.dataset.v; lsSet('biz.cat.' + S.pid + '.' + S.kind, b.dataset.v); document.querySelectorAll('.chips.c button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); },
    addamt: function (b) { var i = $('e-amt'), cur = +String(i.value).replace(/[^0-9]/g, '') || 0, n = cur + (+b.dataset.v); if (String(n).length > 12) return; i.value = n.toLocaleString('ko-KR'); },
    clramt: function () { $('e-amt').value = ''; $('e-amt').focus(); },
    save: function () {
      var dEl = $('dt-e-date'), date = dEl && dEl.value, cid = selCat(S.kind), raw = ($('e-amt').value || '').replace(/[^0-9]/g, ''), memo = (($('e-memo') || {}).value || '').trim();
      if (!date) return toast('날짜를 선택해 주시길 바랍니다', true);
      if (!cid) return toast('항목을 선택해 주시길 바랍니다', true);
      if (!raw || +raw <= 0) { toast('금액을 입력해 주시길 바랍니다', true); $('e-amt').focus(); return; }
      if (raw.length > 12) return toast('금액이 너무 큽니다', true);
      guard(function () {
        return S.sb.from('biz_entries').insert({ user_id: S.own(), profile_id: S.pid, category_id: cid, entry_date: date, amount: +raw, memo: memo || null }).select().single().then(function (r) {
          if (r.error) throw r.error;
          var nm = (cat(cid) || {}).name || '', id = r.data && r.data.id; S.entryDate = date; S.fill = null;
          toast(nm + ' ' + won(+raw) + ' 저장', false, id ? { label: '되돌리기', fn: function () { S.sb.from('biz_entries').delete().eq('id', id).then(function () { toast('저장을 취소했습니다'); if (S.tab === 'entry') viewEntry(); }); } } : null);
          var m = date.slice(0, 7); if (m !== S.month) S.month = m; viewEntry();
        });
      });
    },
    carry: function () {
      var c = S.cand || []; if (!c.length) return;
      sheet('<h2>지난달 고정비 불러오기</h2><p>' + mLabel(S.month) + '에 아래 내용을 기록합니다. 금액은 지난달 기준이며 나중에 수정할 수 있습니다.</p><div class="list" style="margin-bottom:10px">' + c.map(function (x) { return '<div class="li" style="padding:8px 0"><div>' + esc(x.cat.name) + '</div><div class="a num">' + won(x.amount) + '</div></div>'; }).join('') + '</div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">불러오기</button></div>').then(function (v) {
        if (!v) return; var dim = new Date(+S.month.slice(0, 4), +S.month.slice(5, 7), 0).getDate();
        var rows = c.map(function (x) { return { user_id: S.own(), profile_id: S.pid, category_id: x.cat.id, entry_date: S.month + '-' + pad(Math.min(x.day, dim)), amount: x.amount, memo: '지난달 고정비' }; });
        guard(function () { return S.sb.from('biz_entries').insert(rows).then(function (r) { if (r.error) throw r.error; toast(rows.length + '건을 불러왔습니다'); viewEntry(); }); });
      });
    },
    rdel: function (b) {
      var e = allRows().filter(function (x) { return x.id === b.dataset.id; })[0]; if (!e || !canE('entry')) return;
      confirmDelete('이 기록', esc(won(e.amount)) + ' · ' + e.entry_date).then(function (ok) { if (!ok) return; guard(function () { return S.sb.from('biz_entries').delete().eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewDash(); }); }); });
    },
    edit: function (b) {
      var e = allRows().filter(function (x) { return x.id === b.dataset.id; })[0]; if (!e) return; var c = cat(e.category_id);
      var opts = S.cats.filter(function (x) { return x.kind === (c && c.kind) && (!x.archived || x.id === e.category_id); }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === e.category_id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      sheet('<h2>기록 수정</h2><div class="fld"><label>금액 (원)</label><input class="in big num" data-f="amt" data-fmt="1" inputmode="numeric" value="' + Math.round(e.amount).toLocaleString('ko-KR') + '"></div><div class="fld"><label>항목</label><select class="sel" data-f="cat">' + opts + '</select></div><div class="fld"><label>날짜</label>' + dateCtl('date', e.entry_date) + '</div><div class="fld"><label>메모</label><input class="in" data-f="memo" maxlength="200" value="' + esc(e.memo || '') + '"></div><div class="row spread"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
        function (v) { var a = String(v.amt).replace(/[^0-9]/g, ''); if (!v.date) { toast('날짜를 선택해 주시길 바랍니다', true); return false; } if (!a || +a <= 0 || a.length > 12) { toast('금액을 확인해 주시길 바랍니다', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        if (v._m === 'del') {
          return confirmDelete('이 기록', esc(won(e.amount)) + ' · ' + e.entry_date).then(function (ok) { if (!ok) return; guard(function () { return S.sb.from('biz_entries').delete().eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); (S.tab === 'dash' ? viewDash() : viewEntry()); }); }); });
        }
        var a = +String(v.amt).replace(/[^0-9]/g, '');
        guard(function () { return S.sb.from('biz_entries').update({ category_id: v.cat, entry_date: v.date, amount: a, memo: (v.memo || '').trim() || null, updated_at: new Date().toISOString() }).eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); (S.tab === 'dash' ? viewDash() : viewEntry()); }); });
      });
    },
    suggc: function () {
      var m = S.miss || []; if (!m.length) return;
      guard(function () { var mx = S.cats.reduce(function (a, c) { return Math.max(a, c.sort); }, 0);
        return S.sb.from('biz_categories').insert(m.map(function (x, i) { return { user_id: S.own(), profile_id: S.pid, kind: x[0], name: x[1], behavior: x[2] || 'variable', sort: mx + 1 + i }; })).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(function () { toast(m.length + '개 항목을 추가했습니다'); viewCats(); }); }); });
    },
    addc: function (b) {
      var kind = b.dataset.v, inp = $('nc-' + kind), name = (inp.value || '').trim(); if (!name) return toast('항목 이름을 입력해 주시길 바랍니다', true);
      if (S.cats.some(function (c) { return c.kind === kind && c.name === name && !c.archived; })) return toast('같은 이름의 항목이 이미 있습니다', true);
      guard(function () { var mx = S.cats.reduce(function (a, c) { return Math.max(a, c.sort); }, 0);
        return S.sb.from('biz_categories').insert({ user_id: S.own(), profile_id: S.pid, kind: kind, name: name, behavior: kind === 'expense' && S.newBeh === 'fixed' ? 'fixed' : 'variable', sort: mx + 1 }).then(function (r) { if (r.error) throw r.error; S.newBeh = 'variable'; return refreshCatsThen(function () { toast('항목을 추가했습니다'); viewCats(); }); }); });
    },
    beh: function (b) {
      var c = cat(b.dataset.id); if (!c) return; var to = b.dataset.v ? (b.dataset.v === 'fixed' ? 'fixed' : 'variable') : (c.behavior === 'fixed' ? 'variable' : 'fixed');
      if ((c.behavior === 'fixed' ? 'fixed' : 'variable') === to) return;
      guard(function () { return S.sb.from('biz_categories').update({ behavior: to }).eq('id', c.id).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(function () { toast((to === 'fixed' ? '고정비' : '변동비') + '로 바꿨습니다 · 모든 달에 반영됩니다'); viewCats(); }); }); });
    },
    arch: function (b) { var c = cat(b.dataset.id); if (!c) return; guard(function () { return S.sb.from('biz_categories').update({ archived: !c.archived }).eq('id', c.id).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(function () { toast(c.archived ? '보관을 해제했습니다' : '보관했습니다 (기존 기록은 유지)'); viewCats(); }); }); }); },
    ren: function (b) {
      var c = cat(b.dataset.id); if (!c) return;
      sheet('<h2>항목 이름 변경</h2><div class="fld"><input class="in" data-f="name" maxlength="40" value="' + esc(c.name) + '" aria-label="항목 이름"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>').then(function (v) {
        if (!v) return; var n = (v.name || '').trim(); if (!n) return toast('이름을 입력해 주시길 바랍니다', true);
        guard(function () { return S.sb.from('biz_categories').update({ name: n }).eq('id', c.id).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(viewCats); }); });
      });
    },
    delc: function (b) {
      var c = cat(b.dataset.id); if (!c) return;
      S.sb.from('biz_entries').select('id', { count: 'exact', head: true }).eq('category_id', c.id).then(function (r) {
        if (r.error) return toast(errMsg(r.error), true);
        if (r.count > 0) return confirmDlg('삭제할 수 없습니다', '「' + esc(c.name) + '」에는 기록이 ' + r.count + '건 있어 삭제할 수 없습니다. 대신 <b>보관</b>하면 입력 목록에서 숨기고 기존 기록과 손익은 그대로 유지됩니다.', '확인', false);
        confirmDelete('항목 「' + c.name + '」').then(function (ok) { if (!ok) return; guard(function () { return S.sb.from('biz_categories').delete().eq('id', c.id).then(function (r2) { if (r2.error) throw r2.error; return refreshCatsThen(function () { toast('삭제했습니다'); viewCats(); }); }); }); });
      });
    },
    sugg: function () {
      var tp = curP(), sg = (window.BIZ_TEMPLATE_ITEMS || {})[tp.template_key]; if (!sg) return;
      guard(function () { return S.sb.from('biz_items').insert(sg.map(function (x) { return { user_id: S.own(), profile_id: S.pid, name: x[0], unit: x[1], min_qty: x[2], shelf_days: x[3] }; })).then(function (r) { if (r.error) throw r.error; toast('추천 품목을 추가했습니다'); viewInv(); }); });
    },
    additem: function () {
      var name = ($('ni-name').value || '').trim(), unit = ($('ni-unit').value || '').trim() || '개', mn = ($('ni-min').value || '').replace(/[^0-9.]/g, ''), sh = ($('ni-shelf').value || '').replace(/[^0-9]/g, '');
      if (!name) return toast('품목 이름을 입력해 주시길 바랍니다', true);
      if (S.items.some(function (i) { return i.name === name && !i.archived; })) return toast('같은 이름의 품목이 이미 있습니다', true);
      if (sh && (+sh < 1 || +sh > 3650)) return toast('유통기한 일수는 1~3650일로 입력해 주시길 바랍니다', true);
      guard(function () { return S.sb.from('biz_items').insert({ user_id: S.own(), profile_id: S.pid, name: name, unit: unit, min_qty: mn ? +mn : null, shelf_days: sh ? +sh : null }).then(function (r) { if (r.error) throw r.error; toast('품목을 추가했습니다'); viewInv(); }); });
    },
    mv: function (b) { openMove(b.dataset.id, b.dataset.k); },
    more: function (b) {
      var it = S.items.filter(function (i) { return i.id === b.dataset.id; })[0]; if (!it) return;
      sheet('<h2>' + esc(it.name) + '</h2><p>필요한 작업을 골라 주시길 바랍니다.</p><div class="row" style="justify-content:stretch"><button class="btn" style="flex:1" data-m="waste">폐기 기록</button><button class="btn" style="flex:1" data-m="adjust">실사 조정</button></div><div class="row" style="justify-content:stretch;margin-top:8px"><button class="btn" style="flex:1" data-m="edit">이름·설정 수정</button><button class="btn" style="flex:1" data-m="arch">' + (it.archived ? '보관 해제' : '보관') + '</button></div><div class="row" style="margin-top:8px"><button class="btn dng" data-m="del">품목 삭제</button><button class="btn" data-m="cancel">닫기</button></div>').then(function (v) {
        if (!v) return;
        if (v._m === 'waste' || v._m === 'adjust') return openMove(it.id, v._m);
        if (v._m === 'edit') return editItem(it);
        if (v._m === 'arch') return guard(function () { return S.sb.from('biz_items').update({ archived: !it.archived }).eq('id', it.id).then(function (r) { if (r.error) throw r.error; toast(it.archived ? '보관을 해제했습니다' : '보관했습니다'); viewInv(); }); });
        if (v._m === 'del') {
          var n = S.moves.filter(function (m) { return m.item_id === it.id; }).length;
          return confirmDelete('품목 「' + it.name + '」', n ? '이 품목의 입출고 기록 ' + n + '건도 함께 삭제됩니다.' : '').then(function (ok) { if (!ok) return; guard(function () { return S.sb.from('biz_items').delete().eq('id', it.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewInv(); }); }); });
        }
      });
    },
    delmv: function (b) {
      var m = S.moves.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!m) return;
      confirmDelete('이 입출고 기록', MOVE_KO[m.kind] + ' ' + qf(m.qty) + ' · ' + m.move_date).then(function (ok) { if (!ok) return; guard(function () { return S.sb.from('biz_stock_moves').delete().eq('id', m.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewInv(); }); }); });
    },

    linksave: function () {
      var v = function (id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }, L = {}, sh = v('ls-share');
      if (v('ls-ent')) L.entity = v('ls-ent'); if (/^\d{4}-\d{2}-\d{2}$/.test(v('ls-since'))) L.entity_since = v('ls-since');
      if (v('ls-vat')) L.vat_kind = v('ls-vat'); if (v('ls-incl')) L.vat_incl = v('ls-incl') === 'y';
      if (sh) { var n = Math.round(+sh); if (!(n >= 1 && n <= 100)) return toast('내 몫은 1부터 100 사이로 적어 주시길 바랍니다', true); L.share = n; }
      guard(function () { return S.sb.from('biz_profiles').update({ link_settings: L, updated_at: new Date().toISOString() }).eq('id', S.pid).then(function (r) { if (r.error) throw r.error; return loadProfiles().then(function () { toast('연동 설정을 저장했습니다'); viewSet(); }); }); });
    },
    rename: function () { var n = ($('sn').value || '').trim(); if (!n) return toast('이름을 입력해 주시길 바랍니다', true); guard(function () { return S.sb.from('biz_profiles').update({ name: n, updated_at: new Date().toISOString() }).eq('id', S.pid).then(function (r) { if (r.error) throw r.error; return loadProfiles().then(function () { toast('저장했습니다'); viewSet(); }); }); }); },
    delp: function () {
      var p = curP(); confirmDelete('사업장 「' + p.name + '」', '이 사업장의 항목과 모든 기록이 함께 삭제됩니다.').then(function (ok) {
        if (!ok) return;
        guard(function () { return S.sb.from('biz_profiles').delete().eq('id', p.id).then(function (r) { if (r.error) throw r.error; S.pid = null; S.tab = 'dash'; return loadProfiles().then(loadCats).then(function () { toast('삭제했습니다'); render(); }); }); });
      });
    },
    migcopy: function () {
      migLists().then(function (L) {
        var t = window.BZ_MIG.prompt(S.cats, L.items, L.partners), ok = function () { toast('AI 명령어를 복사했습니다. AI 서비스에 붙여 넣고, 아래에 내 자료를 이어서 적어 주시길 바랍니다'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { migShowPrompt(t); }); else migShowPrompt(t);
      }).catch(function (e) { toast(errMsg(e), true); });
    },
    migcheck: function () {
      migLists().then(function (L) {
        var r = window.BZ_MIG.parse(($('mig-in') || {}).value, S.cats, L.items, L.partners), out = $('mig-out'); S.mig = r.ok ? r : null; S.migL = L;
        var K = window.BZ_MIG.KIND_KO, h = '', cnt = [];
        if (r.fatal) h += '<div class="warn" style="margin-top:12px"><b>확인이 필요합니다</b><br>' + esc(r.fatal) + '</div>';
        if (r.ok) {
          function n(a, l, ex) { if (a.length) cnt.push(l + ' ' + a.length + '건' + (ex ? ' (이미 있는 ' + ex + '건은 그대로 사용)' : '')); }
          n(r.entries, '매출·비용 기록'); n(r.items, '재고 품목', r.items.filter(function (x) { return x.exists; }).length); n(r.stock, '입출고'); n(r.fixed, '고정비'); n(r.partners, '거래처', r.partners.filter(function (x) { return x.exists; }).length); n(r.bills, '미수·미지급');
          h += '<div class="card tint" style="margin-top:12px"><h2>옮길 내용 (총 ' + r.total + '건)</h2><div class="list">'
            + cnt.map(function (c) { return '<div class="li"><div>' + esc(c) + '</div></div>'; }).join('')
            + (r.from ? '<div class="li"><div>기간</div><div class="a num">' + esc(r.from) + ' ~ ' + esc(r.to) + '</div></div>' : '')
            + (r.entries.length ? ['revenue', 'cogs', 'expense'].map(function (k) { return '<div class="li"><div>' + K[k] + ' 합계</div><div class="a num">' + won(r.sum[k]) + '</div></div>'; }).join('') : '')
            + '<div class="li"><div>새로 만들 항목</div><div class="a">' + (r.newCats.length ? r.newCats.length + '개' : '없음') + '</div></div></div>'
            + (r.newCats.length ? '<p class="sub" style="margin-top:8px">' + r.newCats.slice(0, 12).map(function (c) { return esc(K[c.kind] + ' · ' + c.name); }).join(' / ') + (r.newCats.length > 12 ? ' 외 ' + (r.newCats.length - 12) + '개' : '') + '</p>' : '')
            + '<p class="sub" style="margin-top:8px">이미 같은 기록(같은 날짜·항목·금액, 같은 이름·금액의 고정비·미수미지급 등)이 있으면 건너뜁니다.</p>'
            + '<div class="row" style="margin-top:12px"><button class="btn pri" data-act="migrun">' + r.total + '건 옮기기</button></div></div>';
        }
        if (r.errors.length) h += '<div class="warn" style="margin-top:12px"><b>제외되는 행 ' + r.errors.length + '건</b> (고치면 함께 옮길 수 있습니다)<ul>' + r.errors.slice(0, 8).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' + (r.errors.length > 8 ? '<p class="sub">외 ' + (r.errors.length - 8) + '건</p>' : '') + '</div>';
        if (r.skipped.length) h += '<p class="sub" style="margin-top:10px">AI가 옮기지 않은 항목: ' + r.skipped.slice(0, 5).map(esc).join(' / ') + (r.skipped.length > 5 ? ' 외 ' + (r.skipped.length - 5) + '건' : '') + '</p>';
        if (r.notes.length) h += '<p class="sub" style="margin-top:6px">' + r.notes.slice(0, 5).map(esc).join('<br>') + '</p>';
        out.innerHTML = h;
      }).catch(function (e) { toast(errMsg(e), true); });
    },
    migrun: function () {
      var r = S.mig; if (!r || !r.total) return toast('먼저 「검사하기」를 눌러 주시길 바랍니다', true);
      confirmDlg('기존 자료 옮기기', '총 ' + r.total + '건을 지금 사업장에 기록합니다. 옮긴 직후에는 되돌리기로 취소할 수 있습니다.', '옮기기').then(function (ok) {
        if (!ok) return;
        guard(function () { return migRun(r); });
      });
    },
    migundo: function () {
      var L = null; try { L = JSON.parse(localStorage.getItem('biz.mig.last.' + S.pid) || 'null'); } catch (e) {}
      if (Array.isArray(L)) L = { entries: L };
      var T = [['biz_bills', 'bills'], ['biz_stock_moves', 'stock'], ['biz_fixed_costs', 'fixed'], ['biz_entries', 'entries'], ['biz_items', 'items'], ['biz_partners', 'partners']], n = 0;
      T.forEach(function (t) { n += ((L || {})[t[1]] || []).length; });
      if (!n) return toast('되돌릴 기록이 없습니다', true);
      confirmDlg('방금 옮긴 내용 되돌리기', '방금 옮긴 ' + n + '건(기록·입출고·고정비·미수미지급·새로 만든 품목·거래처)을 삭제합니다. 새로 만든 항목(카테고리)은 남습니다.', '되돌리기', true).then(function (ok) {
        if (!ok) return;
        guard(function () {
          return T.reduce(function (p, t) {
            var ids = L[t[1]] || []; var chunks = []; for (var i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
            return chunks.reduce(function (pp, c) { return pp.then(function () { return S.sb.from(t[0]).delete().in('id', c).then(function (r) { if (r.error) throw r.error; }); }); }, p);
          }, Promise.resolve()).then(function () { try { localStorage.removeItem('biz.mig.last.' + S.pid); } catch (e) {} toast(n + '건을 되돌렸습니다'); render(); });
        });
      });
    },
    bexp: function () {
      guard(function () { return S.sb.rpc('biz_export').then(function (r) {
        if (r.error) throw r.error;
        var blob = new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' }), a = document.createElement('a'), d = new Date();
        a.href = URL.createObjectURL(blob); a.download = 'datasmith-business-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        $('bmsg').style.color = 'var(--ok)'; $('bmsg').textContent = '백업 파일을 내려받았습니다. (사업장 ' + r.data.profiles.length + '개 · 항목 ' + r.data.categories.length + '개 · 기록 ' + r.data.entries.length + '건 · 재고 품목 ' + (r.data.items || []).length + '개 · 고정비 ' + (r.data.fixed_costs || []).length + '건 · 자산 ' + (r.data.assets || []).length + '개 · 세금 계산 ' + (r.data.tax_calcs || []).length + '건)';
      }); });
    }
  };

  function fmtAmt(e) { var d = String(e.target.value).replace(/[^0-9]/g, '').slice(0, 12); e.target.value = d ? (+d).toLocaleString('ko-KR') : ''; }

  function onImport(file) {
    var msg = $('bmsg'); var say = function (t, ok) { msg.style.color = ok ? 'var(--ok)' : 'var(--err)'; msg.textContent = t; };
    file.text().then(function (txt) {
      var o; try { o = JSON.parse(txt); } catch (e) { return say('백업 파일 형식이 올바르지 않습니다.'); }
      if (o && o.app === 'datasmith-integrated' && o.business) o = o.business;
      if (!o || o.app !== 'datasmith-business') return say('Business 백업 파일이 아닙니다.');
      var n = [o.profiles, o.categories, o.entries, o.items, o.stock_moves].map(function (a) { return Array.isArray(a) ? a.length : 0; });
      var info = '백업 내용 — 사업장 ' + n[0] + '개 · 항목 ' + n[1] + '개 · 기록 ' + n[2] + '건' + (o.items ? ' · 재고 품목 ' + n[3] + '개 · 입출고 ' + n[4] + '건' : '');
      confirmDlg('백업으로 복원', info + '<br>현재 Business 데이터가 이 백업 시점의 내용으로 <b>교체</b>됩니다. 계속하시겠습니까?', '복원', true).then(function (ok) {
        if (!ok) return say(info, true);
        say('복원하는 중입니다…', true);
        S.sb.rpc('biz_import', { p_json: o }).then(function (r) {
          if (r.error) return say('복원하지 못했습니다 — ' + errMsg(r.error) + '\n기존 데이터는 그대로 유지됩니다.');
          S.pid = null; loadProfiles().then(loadCats).then(function () { say('복원이 완료됐습니다. ' + info, true); });
        });
      });
    });
  }

  /* ---------- 이벤트 ---------- */
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-preset]'); if (!b) return;
      var sh = b.closest('.sheet'), pr = PRESETS[b.getAttribute('data-preset')]; if (!sh || !pr) return;
      MODS.forEach(function (m) { var el = sh.querySelector('[data-f="p_' + m[0] + '"]'); if (el) el.value = pr[1][m[0]] || 'none'; });
    });
    /* 사진 한 장으로 기록하기(v3.46.0): 영수증·거래명세서 사진에서 합계·날짜·상호를 읽어 입력 칸을 채웁니다. 사진은 이 기기 안에서만 읽고, 저장은 직접 누릅니다 */
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#e-ocr') || !window.DS_OCR) return;
      var st = $('e-ocr-st'), btn = $('e-ocr'); btn.disabled = true;
      window.DS_OCR.pick(function (t) {
        btn.disabled = false;
        var amt = window.DS_OCR.money(t), dt = window.DS_OCR.date(t), vd = window.DS_OCR.vendor(t), got = [];
        var ai = $('e-amt'); if (amt && ai) { ai.value = Math.round(amt).toLocaleString('ko-KR'); ai.dispatchEvent(new Event('input', { bubbles: true })); got.push('금액'); }
        var di = document.getElementById('dt-e-date'); if (dt && di) { var w = di.closest('.dctl'), x = w && w.querySelector('[data-dc="x"]'); if (x) x.click(); di.value = dt; di.dispatchEvent(new Event('change', { bubbles: true })); got.push('날짜'); }
        var mi = $('e-memo'); if (vd && mi && !mi.value) { mi.value = vd; got.push('메모(상호)'); }
        if (st) st.textContent = got.length ? got.join(' · ') + ' 칸을 채웠습니다. 맞는지 확인하고 항목을 고른 뒤 저장을 눌러 주시길 바랍니다.' : '사진에서 금액이나 날짜를 찾지 못했습니다. 밝은 곳에서 글자가 잘 보이게 다시 찍어 주시길 바랍니다.';
      }, function (state, p) {
        if (!st) return;
        if (state === 'reading') st.textContent = '사진 속 글자를 읽는 중입니다' + (p ? ' (' + Math.round(p * 100) + '%)' : '') + '. 사진은 이 기기 안에서만 읽습니다.';
        if (state === 'fail') { btn.disabled = false; st.textContent = '사진을 읽지 못했습니다. 다시 해 주시길 바랍니다.'; }
      });
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.dctl [data-dc]'); if (!b) return;
      var w = b.closest('.dctl'), inp = w.querySelector('input.dt'), v = b.getAttribute('data-dc');
      w.querySelectorAll('[data-dc]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (v === 'x') { inp.hidden = false; try { inp.focus(); } catch (er) {} } else { inp.value = plusDays(today(), -(+v)); inp.hidden = true; }
    });
    root().addEventListener('keydown', function (e) { var r = e.target.closest && e.target.closest('.li.tap'); if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } });
    root().addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (!b || b.disabled) return; var f = ACT[b.getAttribute('data-act')]; if (f) f(b); });
    root().addEventListener('input', function (e) { if (e.target && e.target.id === 'e-memo') { var g = $('e-memo-sg'); if (g) g.innerHTML = memoSgHtml(e.target.value); } });
    root().addEventListener('change', function (e) {
      if (e.target.id === 'psel') { S.pid = e.target.value; S.f = { cat: '', word: '', range: 'm' }; S.fill = null; lsSet('biz.pid', S.pid); loadCats().then(render).catch(fail); }
      else if (e.target.id === 'e-cat') {}
      else if (e.target.id === 'bimp') { var f = e.target.files && e.target.files[0]; if (f) onImport(f); e.target.value = ''; }
    });
    root().addEventListener('input', function (e) { var t = e.target; if (t.id === 'kw-q') { S.f.word = (t.value || '').trim(); applyFilter(); return; } if (t.id === 'e-amt' || (t.dataset && t.dataset.fmt)) fmtAmt(e); if (t.dataset && t.dataset.c) calcOut(); if (t.id === 'a-cost' || t.id === 'a-life' || t.id === 'a-res') assetPrev(); });
    root().addEventListener('change', function (e) { if (e.target.dataset && e.target.dataset.c) calcOut(); });
    root().addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'nc-revenue') ACT.addc({ dataset: { v: 'revenue' } }); });
  }

  function init() {
    draw('<div class="skel">불러오는 중…</div>');
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return;   // 로그인 이동은 service-gate가 처리
      S.uid = s.user.id;
      Promise.resolve(S.sb.rpc('has_service_access', { p_service: 'business' })).then(function (r) { S.canOwn = !!(r && r.data === true); if (S.profiles && S.profiles.length) render(); }).catch(function () {});
      /* 메일 초대(Business 패밀리): 내 메일로 온 초대가 있으면 들어오는 순간 멤버가 됩니다. 서버 규칙(SQL 1109)이 없으면 조용히 건너뜁니다. */
      return Promise.resolve(S.sb.rpc('biz_family_claim')).then(function (c) { S.famOk = !!(c && !c.error); if (c && c.data && c.data.joined > 0) toast('초대받은 사업장에 참여했습니다'); }).catch(function () { S.famOk = false; }).then(function () { return loadProfiles(); }).then(loadCats).then(render);
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); init(); });
  window.__BIZ = { S: S, pnl: pnl, reload: function () { return loadProfiles().then(loadCats).then(render); } };
})();
