/* DATASMITH Business — 매출·손익 관리 (2단계: 업종 템플릿 · 기록 입력 · 손익 대시보드 · 백업) */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var MAIL = '<a href="mailto:admin@datasmith.co.kr">관리팀</a>';
  var KIND_KO = { revenue: '매출', cogs: '원가', expense: '운영비' };
  var S = { sb: null, uid: null, profiles: [], pid: null, cats: [], month: ym(new Date()), tab: 'dash', kind: 'revenue', items: [], moves: [], tpl: 'cafe', busy: false, fatal: null };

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
  function errMsg(e) { var m = String(e && e.message || e || ''); if (/row-level security|permission denied/i.test(m)) return 'Business 이용 권한이 없어 저장하지 못했습니다. 멤버십 상태를 확인해 주세요.'; if (/NO_ACCESS/.test(m)) return 'Business 이용 권한이 없어 처리하지 못했습니다.'; if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '네트워크 연결을 확인하고 다시 시도해 주세요.'; return m; }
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
      return confirmDlg('정말 삭제합니다', '삭제한 데이터는 <b>복원할 수 없습니다.</b> 계속하시겠습니까?', '영구 삭제', true);
    });
  }

  /* ---------- 데이터 ---------- */
  function loadProfiles() {
    return S.sb.from('biz_profiles').select('*').order('created_at').then(function (r) {
      if (r.error) throw r.error;
      S.profiles = r.data || [];
      var saved = lsGet('biz.pid');
      if (!S.profiles.some(function (p) { return p.id === S.pid; })) S.pid = (S.profiles.filter(function (p) { return p.id === saved; })[0] || S.profiles[0] || {}).id || null;
    });
  }
  function loadCats() {
    if (!S.pid) { S.cats = []; return Promise.resolve(); }
    return S.sb.from('biz_categories').select('*').eq('profile_id', S.pid).order('sort').order('created_at').then(function (r) { if (r.error) throw r.error; S.cats = r.data || []; });
  }
  function loadSummary() {
    var from = addM(S.month, -5), to = addM(S.month, 1);
    return S.sb.rpc('biz_monthly_summary', { p_profile: S.pid, p_from: mFirst(from), p_to: mFirst(to) }).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function loadEntries() {
    return S.sb.from('biz_entries').select('*').eq('profile_id', S.pid).gte('entry_date', mFirst(S.month)).lt('entry_date', mFirst(addM(S.month, 1))).order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(500)
      .then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }

  function loadInv() {
    if (!S.pid) { S.items = []; S.moves = []; return Promise.resolve(); }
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
  function draw(html) { root().innerHTML = html; }
  function head() {
    var opts = S.profiles.map(function (p) { return '<option value="' + p.id + '"' + (p.id === S.pid ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('');
    return '<div class="head"><div class="grow"><select class="sel" id="psel" aria-label="사업장 선택">' + opts + '</select></div><button class="btn" data-act="newp">+ 사업장</button></div>' +
      '<div class="tabs" role="tablist">' + [['dash', '대시보드'], ['entry', '입력'], ['inv', '재고'], ['rep', '리포트'], ['cats', '항목'], ['set', '설정']].map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0]) + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  }
  function monthBar() {
    var cur = ym(new Date());
    return '<div class="month"><button class="iconb" data-act="mprev" aria-label="이전 달">‹</button><span class="m">' + mLabel(S.month) + '</span><button class="iconb" data-act="mnext" aria-label="다음 달"' + (S.month >= cur ? ' disabled' : '') + '>›</button></div>';
  }

  function viewOnboard(first) {
    var tp = window.BIZ_TEMPLATES, k, cards = '';
    for (k in tp) cards += '<button type="button" class="tpl" data-act="pick" data-v="' + k + '" aria-pressed="' + (S.tpl === k) + '"><b>' + esc(tp[k].name) + '</b><span>' + esc(tp[k].desc) + '</span></button>';
    draw((first ? '<p class="tag">DATASMITH BUSINESS</p><h1 style="margin-top:8px">사업장을 만들어 시작하세요</h1><p class="sub" style="margin:6px 0 4px">업종을 고르면 그 업종에 맞는 매출·원가·운영비 항목이 자동으로 채워집니다. 만든 뒤에는 항목을 자유롭게 추가·수정할 수 있어요.</p>' :
      '<h1>새 사업장 만들기</h1><p class="sub" style="margin:6px 0 4px">업종을 고르면 항목이 자동으로 채워집니다.</p>') +
      '<div class="tpls">' + cards + '</div>' +
      '<div class="fld"><label for="pname">사업장 이름</label><input class="in" id="pname" maxlength="60" placeholder="예: 성수동 로스터리" value=""></div>' +
      '<div class="row"><button class="btn pri" data-act="create">만들기</button>' + (first ? '' : '<button class="btn" data-act="cancelnew">취소</button>') + '</div>' +
      '<p class="note">기록은 안전하게 저장되며, 입력한 금액·내역으로만 손익이 계산됩니다. 계산 결과는 참고용이며 세무·회계 자문이 아닙니다.</p>');
  }

  function viewDash() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    Promise.all([loadSummary(), loadInv()]).then(function (rs) {
      var rows = rs[0];
      var t = pnl(rows, S.month), pv = pnl(rows, addM(S.month, -1));
      var has = rows.some(function (x) { return x.month.slice(0, 7) === S.month; });
      var kpi = function (l, v, s, cls, hi) { return '<div class="kpi' + (hi ? ' hi' : '') + '"><div class="l">' + l + '</div><div class="v num ' + (cls || '') + '">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; };
      var html = head() + monthBar();
      if (!has) html += '<div class="card"><div class="empty">이 달에는 기록이 없습니다.<br>「입력」 탭에서 매출과 비용을 기록하면 손익이 자동으로 계산됩니다.<div style="margin-top:14px"><button class="btn pri" data-act="tab" data-v="entry">기록 입력하기</button></div></div></div>';
      html += '<div class="kpis">' +
        kpi('매출', won(t.R), '', '', false) +
        kpi('원가', won(t.C), '원가율 ' + pct(t.C, t.R)) +
        kpi('매출총이익', sgn(t.GP), '총이익률 ' + pct(t.GP, t.R), t.GP < 0 ? 'neg' : '') +
        kpi('운영비', won(t.F + t.V), '고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V)) +
        '</div>' +
        '<div class="kpis"><div class="kpi hi" style="grid-column:1/-1"><div class="l">영업이익 (매출 − 원가 − 운영비)</div><div class="v num ' + (t.OP < 0 ? 'neg' : (t.OP > 0 ? 'pos' : '')) + '" style="font-size:24px">' + sgn(t.OP) + '</div><div class="s">영업이익률 ' + pct(t.OP, t.R) + '</div></div></div>';
      // 손익분기점
      var bepHtml;
      if (t.bep === null) bepHtml = '<p class="sub">' + (t.R > 0 ? '현재 원가와 변동비가 매출보다 커서 손익분기점을 계산할 수 없습니다. 원가·변동비를 점검해 보세요.' : '매출 기록이 있으면 손익분기점을 계산합니다.') + '</p>';
      else if (t.bep === 0) bepHtml = '<p class="sub">고정비가 없어 첫 매출부터 이익이 납니다.</p>';
      else { var pr = Math.min(100, t.R / t.bep * 100); bepHtml = '<div class="bep" role="img" aria-label="손익분기 달성률 ' + Math.round(pr) + '%"><i class="' + (t.R >= t.bep ? '' : 'lo') + '" style="width:' + pr + '%"></i></div><div class="row" style="justify-content:space-between"><span class="num"><b>' + won(t.bep) + '</b> 필요</span><span class="num muted">달성 ' + Math.round(t.R / t.bep * 100) + '%</span></div><p class="sub" style="margin-top:6px">' + (t.R >= t.bep ? '손익분기점을 ' + won(t.R - t.bep) + ' 넘었습니다.' : '손익분기점까지 ' + won(t.bep - t.R) + ' 남았습니다.') + '</p>'; }
      html += '<div class="card"><h2>손익분기점</h2><p class="sub">고정 운영비를 회수하는 데 필요한 월 매출 = 고정비 ÷ (1 − (원가 + 변동비) ÷ 매출)</p>' + bepHtml + '</div>';
      // 재고 요약 (품목이 있을 때)
      if (S.items.length) {
        var iv = invCalc();
        html += '<div class="card"><h2>재고</h2><p class="sub">' + mLabel(S.month) + ' · 입출고 기록으로 계산</p><div class="kpis" style="margin-bottom:8px"><div class="kpi"><div class="l">현재 재고금액</div><div class="v num">' + won(iv.value) + '</div><div class="s">&nbsp;</div></div><div class="kpi"><div class="l">재고 회전율(월)</div><div class="v num">' + (iv.turnover ? iv.turnover.toFixed(2) + '회' : '-') + '</div><div class="s">' + (iv.dio ? '재고일수 ' + Math.round(iv.dio) + '일' : '사용 기록 필요') + '</div></div></div>' +
          (iv.expired + iv.soon + iv.low ? '<p class="sub neg" style="margin-bottom:10px">확인 필요: ' + [iv.expired ? '유통기한 경과 ' + iv.expired + '건' : '', iv.soon ? '임박 ' + iv.soon + '건' : '', iv.low ? '재고 부족 ' + iv.low + '품목' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
          '<button class="btn" data-act="tab" data-v="inv">재고 보기</button></div>';
      }
      // 추이
      html += '<div class="card"><h2>최근 6개월 추이</h2><p class="sub">매출과 영업이익 (단위: 원, 만·억 표기)</p>' + trendSvg(rows) + '<div class="legend"><span><i style="background:var(--gold)"></i>매출</span><span><i style="background:var(--ok)"></i>영업이익</span><span><i style="background:var(--err)"></i>영업손실</span></div></div>';
      // 손익 계산서
      var lines = function (kind) { return S.cats.filter(function (c) { return c.kind === kind && t.by[c.id]; }).map(function (c) { return '<tr class="s"><td>' + esc(c.name) + '</td><td class="num">' + won(t.by[c.id]) + '</td><td class="num">' + pct(t.by[c.id], t.R) + '</td></tr>'; }).join(''); };
      html += '<div class="card"><h2>손익 계산서</h2><p class="sub">' + mLabel(S.month) + ' · 비율은 매출 대비</p><table class="tbl"><tr><th></th><th>금액</th><th>비율</th></tr>' +
        '<tr class="t"><td>매출</td><td class="num">' + won(t.R) + '</td><td class="num">100%</td></tr>' + lines('revenue') +
        '<tr class="t"><td>원가</td><td class="num">' + won(t.C) + '</td><td class="num">' + pct(t.C, t.R) + '</td></tr>' + lines('cogs') +
        '<tr class="t"><td>매출총이익</td><td class="num">' + sgn(t.GP) + '</td><td class="num">' + pct(t.GP, t.R) + '</td></tr>' +
        '<tr class="t"><td>운영비 (고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V) + ')</td><td class="num">' + won(t.F + t.V) + '</td><td class="num">' + pct(t.F + t.V, t.R) + '</td></tr>' + lines('expense') +
        '<tr class="t"><td>영업이익</td><td class="num ' + (t.OP < 0 ? 'neg' : '') + '">' + sgn(t.OP) + '</td><td class="num">' + pct(t.OP, t.R) + '</td></tr></table></div>';
      // 비용 비중
      var costs = S.cats.filter(function (c) { return c.kind !== 'revenue' && t.by[c.id]; }).sort(function (a, b) { return t.by[b.id] - t.by[a.id]; }).slice(0, 6);
      if (costs.length) { var tot = t.C + t.F + t.V; html += '<div class="card"><h2>비용이 큰 항목</h2><p class="sub">원가와 운영비 합계 대비 비중 (상위 6개)</p>' + costs.map(function (c) { var p = t.by[c.id] / tot * 100; return '<div class="bar"><span class="n">' + esc(c.name) + '</span><span class="t"><i style="width:' + p + '%"></i></span><span class="num">' + p.toFixed(0) + '%</span></div>'; }).join('') + '</div>'; }
      // 인사이트
      var ins = [];
      if (t.R > 0 && pv.R > 0) { var d = t.C / t.R * 100 - pv.C / pv.R * 100; if (Math.abs(d) >= 0.5) ins.push('원가율이 지난달(' + pct(pv.C, pv.R) + ')보다 ' + Math.abs(d).toFixed(1) + '%p ' + (d > 0 ? '높아졌습니다.' : '낮아졌습니다.')); var g = (t.R - pv.R) / pv.R * 100; ins.push('매출이 지난달 대비 ' + Math.abs(g).toFixed(1) + '% ' + (g >= 0 ? '늘었습니다.' : '줄었습니다.')); }
      if (t.OP < 0 && costs.length) ins.push('이번 달은 영업손실입니다. 가장 큰 비용 항목은 「' + costs[0].name + '」(' + won(t.by[costs[0].id]) + ')입니다.');
      if (t.R > 0 && t.F / t.R > 0.5) ins.push('고정비가 매출의 ' + pct(t.F, t.R, 0) + '입니다. 매출이 줄면 손익이 크게 흔들릴 수 있어요.');
      if (ins.length) html += '<div class="card"><h2>이번 달 포인트</h2><ul class="ins" style="margin-top:8px">' + ins.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      html += '<p class="note">모든 수치는 입력하신 기록만으로 계산한 참고용 결과이며, 세무·회계 자문이 아닙니다. 부가세·소득세 신고에는 별도의 증빙과 전문가 확인이 필요합니다.</p>';
      draw(html);
    }).catch(fail);
  }

  function trendSvg(rows, ms0) {
    var ms = ms0 || [], i; if (!ms0) for (i = 5; i >= 0; i--) ms.push(addM(S.month, -i));
    var data = ms.map(function (m) { var t = pnl(rows, m); return { m: m, R: t.R, OP: t.OP }; });
    var max = Math.max.apply(null, data.map(function (d) { return Math.max(d.R, d.OP, 0); })), min = Math.min.apply(null, data.map(function (d) { return Math.min(d.OP, 0); }));
    if (max <= 0 && min >= 0) return '<div class="empty">표시할 기록이 아직 없습니다.</div>';
    var W = 560, H = 190, top = 22, bot = 26, ch = H - top - bot, span = (max - min) || 1, y0 = top + ch * (max / span);
    var gw = W / ms.length, bw = Math.min(30, gw * 0.3), out = '<svg class="trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="최근 6개월 매출과 영업이익 막대 그래프"><line x1="0" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '" stroke="var(--hair2)"/>';
    data.forEach(function (d, k) {
      var cx = gw * k + gw / 2, hr = d.R / span * ch, hp = Math.abs(d.OP) / span * ch;
      out += '<rect x="' + (cx - bw - 2) + '" y="' + (y0 - hr) + '" width="' + bw + '" height="' + Math.max(hr, d.R > 0 ? 1 : 0) + '" rx="3" fill="var(--gold)"><title>' + mLabel(d.m) + ' 매출 ' + won(d.R) + '</title></rect>';
      out += '<rect x="' + (cx + 2) + '" y="' + (d.OP >= 0 ? y0 - hp : y0) + '" width="' + bw + '" height="' + Math.max(hp, d.OP !== 0 ? 1 : 0) + '" rx="3" fill="' + (d.OP >= 0 ? 'var(--ok)' : 'var(--err)') + '"><title>' + mLabel(d.m) + ' 영업이익 ' + sgn(d.OP) + '</title></rect>';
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
  function viewEntry() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    var prevM = addM(S.month, -1);
    Promise.all([loadEntries(), S.sb.from('biz_entries').select('*').eq('profile_id', S.pid).gte('entry_date', mFirst(prevM)).lt('entry_date', mFirst(S.month)).limit(500)]).then(function (rs) {
      if (rs[1].error) throw rs[1].error;
      var rows = rs[0], prev = rs[1].data || [];
      var cats = activeCats(S.kind), sc = selCat(S.kind), cur = ym(new Date()), dflt = S.month === cur ? today() : mFirst(S.month);
      if (S.entryDate && S.entryDate.slice(0, 7) === S.month) dflt = S.entryDate;
      var form = '<div class="card"><h2>기록 입력</h2>' +
        '<div class="seg" style="margin:10px 0 14px">' + ['revenue', 'cogs', 'expense'].map(function (k) { return '<button type="button" data-act="kind" data-v="' + k + '" aria-pressed="' + (S.kind === k) + '">' + KIND_KO[k] + '</button>'; }).join('') + '</div>' +
        '<div class="fld"><label for="e-amt">금액 (원)</label><input class="in big num" id="e-amt" inputmode="numeric" autocomplete="off" placeholder="0"><div class="chips q">' +
        [[10000, '+1만'], [50000, '+5만'], [100000, '+10만'], [500000, '+50만'], [1000000, '+100만']].map(function (q) { return '<button type="button" data-act="addamt" data-v="' + q[0] + '">' + q[1] + '</button>'; }).join('') + '<button type="button" data-act="clramt" aria-label="금액 지우기">지움</button></div></div>' +
        '<div class="fld"><label>항목</label>' + (cats.length ? '<div class="chips c">' + cats.map(function (c) { return '<button type="button" data-act="cat" data-v="' + c.id + '" aria-pressed="' + (c.id === sc) + '">' + esc(c.name) + '</button>'; }).join('') + '</div>' : '<p class="sub">이 구분에 항목이 없습니다. 「항목」 탭에서 먼저 추가해 주세요.</p>') + '</div>' +
        '<div class="fld"><label>날짜</label>' + dateCtl('e-date', dflt) + '</div>' +
        '<details class="memo"><summary>메모 추가 (선택)</summary><input class="in" id="e-memo" maxlength="200" placeholder="예: 점심 매출 합계" style="margin-top:8px"></details>' +
        '<button class="btn pri" data-act="save" style="width:100%;min-height:50px;margin-top:14px;font-size:15px"' + (cats.length ? '' : ' disabled') + '>저장</button></div>';
      // 지난달 고정비 불러오기: 지난달에는 있고 이번 달에는 아직 없는 고정 운영비
      var cand = S.cats.filter(function (c) { return c.kind === 'expense' && c.behavior === 'fixed' && !c.archived; }).map(function (c) {
        var pv = prev.filter(function (e) { return e.category_id === c.id; }), has = rows.some(function (e) { return e.category_id === c.id; });
        if (!pv.length || has) return null;
        return { cat: c, amount: pv.reduce(function (a, e) { return a + (+e.amount); }, 0), day: Math.max.apply(null, pv.map(function (e) { return +e.entry_date.slice(8, 10); })) };
      }).filter(Boolean);
      S.cand = cand;
      var carry = cand.length ? '<div class="card tint"><h2>지난달 고정비 불러오기</h2><p class="sub">' + cand.map(function (x) { return esc(x.cat.name) + ' ' + kfmt(x.amount); }).join(' · ') + '</p><button class="btn" data-act="carry">한 번에 불러오기</button></div>' : '';
      var list = rows.length ? rows.map(function (e) {
        var c = cat(e.category_id) || { name: '(삭제된 항목)', kind: 'expense' };
        return '<div class="li tap" role="button" tabindex="0" data-act="edit" data-id="' + e.id + '"><div><span class="pill ' + (c.kind === 'revenue' ? 'rev' : c.kind === 'cogs' ? 'cogs' : '') + '">' + KIND_KO[c.kind] + '</span>' + esc(c.name) + '</div><div class="a num ' + (c.kind === 'revenue' ? 'pos' : '') + '">' + won(e.amount) + '</div>' +
          '<div class="d">' + e.entry_date.slice(5).replace('-', '/') + (e.memo ? ' · ' + esc(e.memo) : '') + '</div><div class="chev" aria-hidden="true">›</div></div>';
      }).join('') : '<div class="empty">이 달에 입력한 기록이 없습니다.</div>';
      draw(head() + monthBar() + form + carry + '<div class="card"><h2>' + mLabel(S.month) + ' 내역</h2><p class="sub">' + rows.length + '건' + (rows.length >= 500 ? ' (최근 500건만 표시)' : '') + (rows.length ? ' · 눌러서 수정·삭제' : '') + '</p><div class="list">' + list + '</div></div>');
      S.rows = rows;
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
      if (iv.alerts.length) html += '<div class="card"><h2>확인이 필요해요</h2><ul class="ins" style="margin-top:8px">' + iv.alerts.map(function (a) {
        return '<li>' + (a.t === 'low' ? esc(a.name) + ' 재고 부족 — 현재 ' + qf(a.qty) + esc(a.unit) + ' (안전재고 ' + qf(a.min) + esc(a.unit) + ')' : esc(a.name) + ' ' + qf(a.qty) + esc(a.unit) + ' 유통기한 ' + (a.t === 'exp' ? '<b class="neg">' + dLabel(a.days) + '</b>' : '<b>' + dLabel(a.days) + '</b>')) + '</li>'; }).join('') + '</ul></div>';
      if (!S.items.length) {
        html += '<div class="card"><h2>재고 품목을 등록해 보세요</h2><p class="sub">재료·상품의 입고와 사용을 기록하면 재고 금액, 회전율, 유통기한 임박 알림이 자동으로 계산됩니다.</p>' +
          (sug ? '<button class="btn pri" data-act="sugg">' + esc(window.BIZ_TEMPLATES[tp.template_key].name) + ' 추천 품목 ' + sug.length + '개 추가</button>' : '') + '</div>';
      } else {
        html += '<div class="card"><h2>품목</h2><p class="sub">' + S.items.filter(function (i) { return !i.archived; }).length + '개 · 입고·사용을 바로 기록하세요</p><div class="list">' + iv.items.map(function (r) {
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
      html += '<p class="note">재고금액은 이동평균 단가로, 사용·폐기 원가는 그 시점 평균단가로 계산하며 유통기한은 빠른 입고분부터 소진된 것으로(선입선출) 봅니다. 참고용 계산이며 실제 재고와 다를 수 있으니 주기적으로 「실사 조정」으로 맞춰 주세요. 사용원가는 「입력」 탭의 원가 기록과 별도입니다.</p>';
      draw(html);
    }).catch(fail);
  }

  function viewCats() {
    var sec = function (kind) {
      var cs = S.cats.filter(function (c) { return c.kind === kind; });
      return '<div class="card"><h2>' + KIND_KO[kind] + ' 항목</h2><p class="sub">' + ({ revenue: '돈이 들어오는 경로', cogs: '팔린 만큼 드는 재료·외주비 (원가율 계산에 쓰임)', expense: '고정비는 매출과 무관하게, 변동비는 매출에 따라 늘어나는 비용' })[kind] + '</p>' +
        (cs.length ? cs.map(function (c) { return '<div class="cat' + (c.archived ? ' ar' : '') + '"><span class="nm">' + esc(c.name) + '</span>' +
          (kind === 'expense' ? '<button class="btn sm" data-act="beh" data-id="' + c.id + '" aria-label="고정비·변동비 전환">' + (c.behavior === 'fixed' ? '고정비' : '변동비') + '</button>' : '') +
          '<button class="btn sm" data-act="ren" data-id="' + c.id + '">이름</button>' +
          '<button class="btn sm" data-act="arch" data-id="' + c.id + '">' + (c.archived ? '보관 해제' : '보관') + '</button>' +
          '<button class="btn sm dng" data-act="delc" data-id="' + c.id + '">삭제</button></div>'; }).join('') : '<div class="empty" style="padding:14px 0">항목이 없습니다.</div>') +
        '<div class="add"><input class="in" id="nc-' + kind + '" maxlength="40" placeholder="새 ' + KIND_KO[kind] + ' 항목 이름"><button class="btn" data-act="addc" data-v="' + kind + '">추가</button></div></div>';
    };
    var tpl = (window.BIZ_TEMPLATES || {})[(curP() || {}).template_key], miss = tpl ? tpl.cats.filter(function (x) { return !S.cats.some(function (c) { return c.kind === x[0] && c.name === x[1]; }); }) : [];
    S.miss = miss;
    var sg = miss.length ? '<div class="card tint"><h2>추천 항목 ' + miss.length + '개</h2><p class="sub">' + esc(tpl.name) + ' 업종에서 많이 쓰는 항목 중 아직 없는 것입니다: ' + miss.map(function (x) { return esc(x[1]); }).join(', ') + '</p><button class="btn pri" data-act="suggc">한 번에 추가</button></div>' : '';
    draw(head() + sg + sec('revenue') + sec('cogs') + sec('expense') + '<p class="note">보관한 항목은 입력 목록에서 숨겨지지만 기존 기록과 손익 계산은 그대로 유지됩니다. 기록이 있는 항목은 삭제할 수 없고 보관만 할 수 있어요.</p>');
  }

  /* ---------- 리포트 (월간·연간) : 화면 · 인쇄/PDF · CSV · 요약 복사 ---------- */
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
    var t = d.t, L = [name + ' ' + d.rg.label + ' 리포트', '매출 ' + won(t.R) + (d.hasPv ? ' (' + (d.rg.mode === 'm' ? '전월' : '전년') + ' 대비 ' + chg(t.R, d.pv.R) + ')' : ''), '원가 ' + won(t.C) + ' (원가율 ' + pct(t.C, t.R) + ')', '운영비 ' + won(t.F + t.V) + ' (고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V) + ')', '영업이익 ' + sgn(t.OP) + ' (이익률 ' + pct(t.OP, t.R) + ')'];
    if (d.rg.mode === 'm' && t.bep) L.push('손익분기 매출 ' + won(t.bep) + (t.R >= t.bep ? ' 달성' : ' 미달'));
    return L.join('\n') + '\n- DATASMITH Business';
  }
  function paperHtml(d, rows, iv) {
    var t = d.t, rg = d.rg, name = curP().name, m = rg.mode === 'm', cmpL = m ? '전월' : '전년 동기';
    var kpi = function (l, v, s, cls) { return '<div class="kpi"><div class="l">' + l + '</div><div class="v num ' + (cls || '') + '">' + v + '</div><div class="s">' + (s || '&nbsp;') + '</div></div>'; };
    var h = '<div class="paper" id="paper"><div class="rp-head"><div><p class="rp-tag">DATASMITH BUSINESS</p><h1>' + (m ? '월간' : '연간') + ' 경영 리포트</h1><p class="rp-sub">' + esc(name) + ' · ' + rg.label + '</p></div><div class="rp-date">작성일 ' + today() + '</div></div>';
    // 한 줄 요약
    var head = t.R > 0 ? rg.label + ' 매출은 ' + won(t.R) + '이고 영업이익은 ' + sgn(t.OP) + '(이익률 ' + pct(t.OP, t.R) + ')입니다.' + (d.hasPv && d.pv.R > 0 ? ' ' + cmpL + ' 대비 매출 ' + chg(t.R, d.pv.R) + '.' : '') : rg.label + '에는 매출 기록이 없습니다.';
    h += '<p class="rp-lead">' + esc(head) + '</p>';
    h += '<div class="kpis">' + kpi('매출', won(t.R), d.hasPv ? cmpL + ' ' + chg(t.R, d.pv.R) : '') + kpi('원가', won(t.C), '원가율 ' + pct(t.C, t.R)) + kpi('매출총이익', sgn(t.GP), '총이익률 ' + pct(t.GP, t.R), t.GP < 0 ? 'neg' : '') + kpi('영업이익', sgn(t.OP), '이익률 ' + pct(t.OP, t.R), t.OP < 0 ? 'neg' : t.OP > 0 ? 'pos' : '') + '</div>';
    // 비교표
    if (d.hasPv) {
      var rw = function (l, a, b, inv) { var df = a - b; return '<tr><td>' + l + '</td><td class="num">' + sgn(a) + '</td><td class="num">' + sgn(b) + '</td><td class="num ' + (df === 0 ? '' : ((df > 0) !== !!inv ? 'pos' : 'neg')) + '">' + chg(a, b) + '</td></tr>'; };
      h += '<h2 class="rp-h">' + cmpL + ' 비교</h2><table class="tbl"><tr><th></th><th>이번</th><th>' + cmpL + '</th><th>증감</th></tr>' + rw('매출', t.R, d.pv.R) + rw('원가', t.C, d.pv.C, 1) + rw('매출총이익', t.GP, d.pv.GP) + rw('운영비', t.F + t.V, d.pv.F + d.pv.V, 1) + rw('영업이익', t.OP, d.pv.OP) + '</table>';
    }
    // 월별 표 (연간)
    if (!m) {
      var act = rg.ms.filter(function (x) { var p = pnl(rows, x); return p.R || p.C || p.F || p.V; });
      h += '<h2 class="rp-h">월별 손익</h2><table class="tbl"><tr><th>월</th><th>매출</th><th>원가</th><th>운영비</th><th>영업이익</th></tr>' + act.map(function (x) { var p = pnl(rows, x); return '<tr><td>' + (+x.slice(5)) + '월</td><td class="num">' + kfmt(p.R) + '</td><td class="num">' + kfmt(p.C) + '</td><td class="num">' + kfmt(p.F + p.V) + '</td><td class="num ' + (p.OP < 0 ? 'neg' : '') + '">' + kfmt(p.OP) + '</td></tr>'; }).join('') + '<tr class="t"><td>합계</td><td class="num">' + kfmt(t.R) + '</td><td class="num">' + kfmt(t.C) + '</td><td class="num">' + kfmt(t.F + t.V) + '</td><td class="num ' + (t.OP < 0 ? 'neg' : '') + '">' + kfmt(t.OP) + '</td></tr></table>';
      var n = act.length || 1; h += '<p class="rp-note">기록이 있는 ' + n + '개월 기준 · 월평균 매출 ' + won(t.R / n) + ' · 월평균 영업이익 ' + sgn(t.OP / n) + '</p>';
    }
    // 추이
    var tm = m ? [0, 1, 2, 3, 4, 5].map(function (i) { return addM(S.month, i - 5); }) : rg.ms;
    h += '<h2 class="rp-h">' + (m ? '최근 6개월' : '월별') + ' 추이</h2>' + trendSvg(rows, tm) + '<div class="legend"><span><i style="background:var(--gold)"></i>매출</span><span><i style="background:var(--ok)"></i>영업이익</span><span><i style="background:var(--err)"></i>영업손실</span></div>';
    // 손익 계산서
    var lines = function (kind) { return S.cats.filter(function (c) { return c.kind === kind && t.by[c.id]; }).map(function (c) { return '<tr class="s"><td>' + esc(c.name) + '</td><td class="num">' + won(t.by[c.id]) + '</td><td class="num">' + pct(t.by[c.id], t.R) + '</td></tr>'; }).join(''); };
    h += '<h2 class="rp-h">손익 계산서</h2><table class="tbl"><tr><th></th><th>금액</th><th>매출 대비</th></tr><tr class="t"><td>매출</td><td class="num">' + won(t.R) + '</td><td class="num">100%</td></tr>' + lines('revenue') +
      '<tr class="t"><td>원가</td><td class="num">' + won(t.C) + '</td><td class="num">' + pct(t.C, t.R) + '</td></tr>' + lines('cogs') +
      '<tr class="t"><td>매출총이익</td><td class="num">' + sgn(t.GP) + '</td><td class="num">' + pct(t.GP, t.R) + '</td></tr>' +
      '<tr class="t"><td>운영비 (고정 ' + kfmt(t.F) + ' · 변동 ' + kfmt(t.V) + ')</td><td class="num">' + won(t.F + t.V) + '</td><td class="num">' + pct(t.F + t.V, t.R) + '</td></tr>' + lines('expense') +
      '<tr class="t"><td>영업이익</td><td class="num ' + (t.OP < 0 ? 'neg' : '') + '">' + sgn(t.OP) + '</td><td class="num">' + pct(t.OP, t.R) + '</td></tr></table>';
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
    if (m && d.dayN >= 7) { var w2 = d.wavg.indexOf(Math.max.apply(null, d.wavg)); ins.push(WD[w2] + '요일 평균 매출이 가장 높습니다.'); }
    if (ins.length) h += '<h2 class="rp-h">핵심 포인트</h2><ul class="ins">' + ins.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    return h + '<p class="rp-foot">입력하신 기록만으로 계산한 참고용 자료이며 세무·회계 자문이 아닙니다. 신고용 자료는 증빙과 전문가 확인이 필요합니다. · DATASMITH Business</p></div>';
  }
  function viewRep() {
    var rg = repRange();
    draw(head() + repBar(rg) + '<div class="skel">리포트를 만드는 중…</div>');
    var sFrom = rg.mode === 'm' ? mFirst(addM(S.month, -5)) : (+S.month.slice(0, 4) - 1) + '-01-01';
    Promise.all([S.sb.rpc('biz_monthly_summary', { p_profile: S.pid, p_from: sFrom, p_to: rg.to }).then(function (r) { if (r.error) throw r.error; return r.data || []; }), fetchEntries(rg.from, rg.to), rg.mode === 'm' ? loadInv() : Promise.resolve()]).then(function (rs) {
      var d = repData(rg, rs[0], rs[1]); S.rep = { d: d, ents: rs[1], rows: rs[0] };
      var iv = rg.mode === 'm' && S.items.length ? invCalc() : null;
      draw(head() + repBar(rg) + '<div class="rp-acts"><button class="btn pri" data-act="rpprint">인쇄 · PDF 저장</button><button class="btn" data-act="rpcsv">엑셀(CSV)</button><button class="btn" data-act="rpcopy">요약 복사</button></div>' + paperHtml(d, rs[0], iv));
    }).catch(fail);
  }
  function csvCell(v, text) { v = String(v == null ? '' : v); if (text && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function repCsv() {
    var R = S.rep; if (!R) return; var d = R.d, t = d.t, L = [];
    L.push(['사업장', curP().name].map(function (x) { return csvCell(x, 1); }).join(','), ['기간', d.rg.label].join(','), ['매출', Math.round(t.R)].join(','), ['원가', Math.round(t.C)].join(','), ['매출총이익', Math.round(t.GP)].join(','), ['고정 운영비', Math.round(t.F)].join(','), ['변동 운영비', Math.round(t.V)].join(','), ['영업이익', Math.round(t.OP)].join(','), '', '날짜,구분,항목,금액,메모');
    R.ents.forEach(function (e) { var c = cat(e.category_id) || { name: '(삭제된 항목)', kind: 'expense' }; L.push([e.entry_date, KIND_KO[c.kind], csvCell(c.name, 1), Math.round(e.amount), csvCell(e.memo, 1)].join(',')); });
    var blob = new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'business-report-' + (d.rg.mode === 'm' ? S.month : S.month.slice(0, 4)) + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('엑셀에서 열 수 있는 CSV를 내려받았습니다');
  }

  function viewSet() {
    var p = curP();
    draw(head() + '<div class="card"><h2>사업장 이름</h2><div class="fld" style="margin-top:10px"><input class="in" id="sn" maxlength="60" value="' + esc(p.name) + '" aria-label="사업장 이름"></div><button class="btn" data-act="rename">이름 저장</button></div>' +
      '<div class="card"><h2>백업 · 복원</h2><p class="sub">Business의 모든 사업장·항목·기록을 JSON 파일 하나로 내려받거나 복원합니다. 복원하면 현재 Business 데이터가 백업 시점의 내용으로 교체됩니다. 계정 화면의 통합 백업에도 함께 포함됩니다.</p>' +
      '<div class="row"><button class="btn" data-act="bexp">백업 JSON 다운로드</button><label class="btn" for="bimp" style="display:inline-flex;align-items:center">백업 JSON 업로드 (복원)</label><input type="file" id="bimp" accept="application/json,.json" style="display:none"></div><p class="msg" id="bmsg"></p></div>' +
      '<div class="card"><h2>사업장 삭제</h2><p class="sub">이 사업장의 항목과 모든 기록이 삭제됩니다. 삭제하면 <b>복원할 수 없습니다.</b> 먼저 백업을 내려받아 두세요.</p><button class="btn dng" data-act="delp">이 사업장 삭제</button></div>' +
      '<p class="note">DATASMITH Business는 입력하신 금액·내역을 기록하고 계산해 보여 주는 도구이며, 세무·회계·법률 자문이 아닙니다. 문의: ' + MAIL + '</p>');
  }

  function render() {
    if (S.fatal) return fail(S.fatal);
    if (!S.profiles.length) return viewOnboard(true);
    if (S.tab === 'dash') return viewDash();
    if (S.tab === 'entry') return viewEntry();
    if (S.tab === 'inv') return viewInv();
    if (S.tab === 'rep') return viewRep();
    if (S.tab === 'cats') return viewCats();
    return viewSet();
  }
  function fail(e) {
    if (isMissing(e)) draw('<p class="tag">DATASMITH BUSINESS</p><h1 style="margin-top:8px">데이터 저장소를 준비하고 있습니다</h1><p class="sub" style="margin-top:8px">Business 데이터 저장 기능이 아직 켜지지 않았습니다. 잠시 후 다시 시도하시거나 ' + MAIL + '에 문의해 주세요.</p>');
    else draw('<p class="tag">DATASMITH BUSINESS</p><h1 style="margin-top:8px">불러오지 못했습니다</h1><p class="sub" style="margin:8px 0 14px">' + esc(errMsg(e)) + '</p><button class="btn pri" data-act="retry">다시 시도</button>');
  }

  /* ---------- 동작 ---------- */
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
      if (!v.date) { toast('날짜를 선택해 주세요', true); return false; }
      if (!(q >= 0) || (!isAdj && !(q > 0)) || q >= 1e12) { toast('수량을 확인해 주세요', true); return false; }
      if (!isIn && !isAdj && q > cur.qty + 1e-9) { toast('현재 재고(' + qf(cur.qty) + ')보다 많이 입력할 수 없습니다', true); return false; }
      if (isAdj && Math.abs(q - cur.qty) < 1e-9) { toast('현재 재고와 같습니다', true); return false; }
      return true;
    }).then(function (v) {
      if (!v) return; var q = parseFloat(String(v.qty).replace(/,/g, ''));
      var row = { user_id: S.uid, profile_id: S.pid, item_id: id, move_date: v.date, kind: kind, qty: isAdj ? Math.round((q - cur.qty) * 1000) / 1000 : q, memo: (v.memo || '').trim() || null };
      if (isIn) { var c = String(v.cost || '').replace(/[^0-9]/g, ''); row.unit_cost = c ? +c : null; row.expiry_date = v.exp || null; }
      guard(function () { return S.sb.from('biz_stock_moves').insert(row).then(function (r) { if (r.error) throw r.error; toast(MOVE_KO[kind] + ' 기록을 저장했습니다'); viewInv(); }); });
    });
  }
  function editItem(it) {
    sheet('<h2>품목 수정</h2><div class="fld"><label>이름</label><input class="in" data-f="name" maxlength="40" value="' + esc(it.name) + '"></div><div class="grid2"><div class="fld"><label>단위</label><input class="in" data-f="unit" maxlength="10" value="' + esc(it.unit) + '"></div><div class="fld"><label>안전재고</label><input class="in num" data-f="min" inputmode="decimal" value="' + (it.min_qty != null ? it.min_qty : '') + '"></div></div><div class="fld"><label>기본 유통기한 일수</label><input class="in num" data-f="shelf" inputmode="numeric" value="' + (it.shelf_days || '') + '"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
      function (v) { if (!(v.name || '').trim()) { toast('이름을 입력해 주세요', true); return false; } var sh = String(v.shelf || '').replace(/[^0-9]/g, ''); if (sh && (+sh < 1 || +sh > 3650)) { toast('유통기한 일수는 1~3650일로 입력해 주세요', true); return false; } return true; }
    ).then(function (v) {
      if (!v) return; var mn = String(v.min || '').replace(/[^0-9.]/g, ''), sh = String(v.shelf || '').replace(/[^0-9]/g, '');
      guard(function () { return S.sb.from('biz_items').update({ name: v.name.trim(), unit: (v.unit || '').trim() || '개', min_qty: mn ? +mn : null, shelf_days: sh ? +sh : null }).eq('id', it.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); viewInv(); }); });
    });
  }

  var ACT = {
    retry: function () { init(); },
    rp: function (b) { S.rp = b.dataset.v; render(); },
    rpprint: function () { var o = document.title; document.title = 'Business 리포트 ' + (S.rep ? S.rep.d.rg.label : ''); window.print(); setTimeout(function () { document.title = o; }, 1500); },
    rpcsv: function () { repCsv(); },
    rpcopy: function () {
      if (!S.rep) return; var tx = repSummaryText(S.rep.d, curP().name);
      var done = function () { toast('요약을 복사했습니다. 메신저에 붙여넣기 하세요'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(done, function () { toast('복사하지 못했습니다', true); }); else toast('이 브라우저에서는 복사를 지원하지 않습니다', true);
    },
    tab: function (b) { S.tab = b.dataset.v; render(); },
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
    kind: function (b) { S.kind = b.dataset.v; viewEntry(); },
    cat: function (b) { S.catSel = S.catSel || {}; S.catSel[S.kind] = b.dataset.v; lsSet('biz.cat.' + S.pid + '.' + S.kind, b.dataset.v); document.querySelectorAll('.chips.c button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); },
    addamt: function (b) { var i = $('e-amt'), cur = +String(i.value).replace(/[^0-9]/g, '') || 0, n = cur + (+b.dataset.v); if (String(n).length > 12) return; i.value = n.toLocaleString('ko-KR'); },
    clramt: function () { $('e-amt').value = ''; $('e-amt').focus(); },
    save: function () {
      var dEl = $('dt-e-date'), date = dEl && dEl.value, cid = selCat(S.kind), raw = ($('e-amt').value || '').replace(/[^0-9]/g, ''), memo = (($('e-memo') || {}).value || '').trim();
      if (!date) return toast('날짜를 선택해 주세요', true);
      if (!cid) return toast('항목을 선택해 주세요', true);
      if (!raw || +raw <= 0) { toast('금액을 입력해 주세요', true); $('e-amt').focus(); return; }
      if (raw.length > 12) return toast('금액이 너무 큽니다', true);
      guard(function () {
        return S.sb.from('biz_entries').insert({ user_id: S.uid, profile_id: S.pid, category_id: cid, entry_date: date, amount: +raw, memo: memo || null }).select().single().then(function (r) {
          if (r.error) throw r.error;
          var nm = (cat(cid) || {}).name || '', id = r.data && r.data.id; S.entryDate = date;
          toast(nm + ' ' + won(+raw) + ' 저장', false, id ? { label: '되돌리기', fn: function () { S.sb.from('biz_entries').delete().eq('id', id).then(function () { toast('저장을 취소했습니다'); if (S.tab === 'entry') viewEntry(); }); } } : null);
          var m = date.slice(0, 7); if (m !== S.month) S.month = m; viewEntry();
        });
      });
    },
    carry: function () {
      var c = S.cand || []; if (!c.length) return;
      sheet('<h2>지난달 고정비 불러오기</h2><p>' + mLabel(S.month) + '에 아래 내용을 기록합니다. 금액은 지난달 기준이며 나중에 수정할 수 있어요.</p><div class="list" style="margin-bottom:10px">' + c.map(function (x) { return '<div class="li" style="padding:8px 0"><div>' + esc(x.cat.name) + '</div><div class="a num">' + won(x.amount) + '</div></div>'; }).join('') + '</div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">불러오기</button></div>').then(function (v) {
        if (!v) return; var dim = new Date(+S.month.slice(0, 4), +S.month.slice(5, 7), 0).getDate();
        var rows = c.map(function (x) { return { user_id: S.uid, profile_id: S.pid, category_id: x.cat.id, entry_date: S.month + '-' + pad(Math.min(x.day, dim)), amount: x.amount, memo: '지난달 고정비' }; });
        guard(function () { return S.sb.from('biz_entries').insert(rows).then(function (r) { if (r.error) throw r.error; toast(rows.length + '건을 불러왔습니다'); viewEntry(); }); });
      });
    },
    edit: function (b) {
      var e = (S.rows || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!e) return; var c = cat(e.category_id);
      var opts = S.cats.filter(function (x) { return x.kind === (c && c.kind) && (!x.archived || x.id === e.category_id); }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === e.category_id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      sheet('<h2>기록 수정</h2><div class="fld"><label>금액 (원)</label><input class="in big num" data-f="amt" data-fmt="1" inputmode="numeric" value="' + Math.round(e.amount).toLocaleString('ko-KR') + '"></div><div class="fld"><label>항목</label><select class="sel" data-f="cat">' + opts + '</select></div><div class="fld"><label>날짜</label>' + dateCtl('date', e.entry_date) + '</div><div class="fld"><label>메모</label><input class="in" data-f="memo" maxlength="200" value="' + esc(e.memo || '') + '"></div><div class="row spread"><button class="btn dng" data-m="del">삭제</button><span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
        function (v) { var a = String(v.amt).replace(/[^0-9]/g, ''); if (!v.date) { toast('날짜를 선택해 주세요', true); return false; } if (!a || +a <= 0 || a.length > 12) { toast('금액을 확인해 주세요', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return;
        if (v._m === 'del') {
          return confirmDelete('이 기록', esc(won(e.amount)) + ' · ' + e.entry_date).then(function (ok) { if (!ok) return; guard(function () { return S.sb.from('biz_entries').delete().eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewEntry(); }); }); });
        }
        var a = +String(v.amt).replace(/[^0-9]/g, '');
        guard(function () { return S.sb.from('biz_entries').update({ category_id: v.cat, entry_date: v.date, amount: a, memo: (v.memo || '').trim() || null, updated_at: new Date().toISOString() }).eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); viewEntry(); }); });
      });
    },
    suggc: function () {
      var m = S.miss || []; if (!m.length) return;
      guard(function () { var mx = S.cats.reduce(function (a, c) { return Math.max(a, c.sort); }, 0);
        return S.sb.from('biz_categories').insert(m.map(function (x, i) { return { user_id: S.uid, profile_id: S.pid, kind: x[0], name: x[1], behavior: x[2] || 'variable', sort: mx + 1 + i }; })).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(function () { toast(m.length + '개 항목을 추가했습니다'); viewCats(); }); }); });
    },
    addc: function (b) {
      var kind = b.dataset.v, inp = $('nc-' + kind), name = (inp.value || '').trim(); if (!name) return toast('항목 이름을 입력해 주세요', true);
      if (S.cats.some(function (c) { return c.kind === kind && c.name === name && !c.archived; })) return toast('같은 이름의 항목이 이미 있습니다', true);
      guard(function () { var mx = S.cats.reduce(function (a, c) { return Math.max(a, c.sort); }, 0);
        return S.sb.from('biz_categories').insert({ user_id: S.uid, profile_id: S.pid, kind: kind, name: name, behavior: kind === 'expense' ? 'variable' : 'variable', sort: mx + 1 }).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(function () { toast('항목을 추가했습니다'); viewCats(); }); }); });
    },
    beh: function (b) { var c = cat(b.dataset.id); if (!c) return; guard(function () { return S.sb.from('biz_categories').update({ behavior: c.behavior === 'fixed' ? 'variable' : 'fixed' }).eq('id', c.id).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(viewCats); }); }); },
    arch: function (b) { var c = cat(b.dataset.id); if (!c) return; guard(function () { return S.sb.from('biz_categories').update({ archived: !c.archived }).eq('id', c.id).then(function (r) { if (r.error) throw r.error; return refreshCatsThen(function () { toast(c.archived ? '보관을 해제했습니다' : '보관했습니다 (기존 기록은 유지)'); viewCats(); }); }); }); },
    ren: function (b) {
      var c = cat(b.dataset.id); if (!c) return;
      sheet('<h2>항목 이름 변경</h2><div class="fld"><input class="in" data-f="name" maxlength="40" value="' + esc(c.name) + '" aria-label="항목 이름"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>').then(function (v) {
        if (!v) return; var n = (v.name || '').trim(); if (!n) return toast('이름을 입력해 주세요', true);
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
      guard(function () { return S.sb.from('biz_items').insert(sg.map(function (x) { return { user_id: S.uid, profile_id: S.pid, name: x[0], unit: x[1], min_qty: x[2], shelf_days: x[3] }; })).then(function (r) { if (r.error) throw r.error; toast('추천 품목을 추가했습니다'); viewInv(); }); });
    },
    additem: function () {
      var name = ($('ni-name').value || '').trim(), unit = ($('ni-unit').value || '').trim() || '개', mn = ($('ni-min').value || '').replace(/[^0-9.]/g, ''), sh = ($('ni-shelf').value || '').replace(/[^0-9]/g, '');
      if (!name) return toast('품목 이름을 입력해 주세요', true);
      if (S.items.some(function (i) { return i.name === name && !i.archived; })) return toast('같은 이름의 품목이 이미 있습니다', true);
      if (sh && (+sh < 1 || +sh > 3650)) return toast('유통기한 일수는 1~3650일로 입력해 주세요', true);
      guard(function () { return S.sb.from('biz_items').insert({ user_id: S.uid, profile_id: S.pid, name: name, unit: unit, min_qty: mn ? +mn : null, shelf_days: sh ? +sh : null }).then(function (r) { if (r.error) throw r.error; toast('품목을 추가했습니다'); viewInv(); }); });
    },
    mv: function (b) { openMove(b.dataset.id, b.dataset.k); },
    more: function (b) {
      var it = S.items.filter(function (i) { return i.id === b.dataset.id; })[0]; if (!it) return;
      sheet('<h2>' + esc(it.name) + '</h2><p>필요한 작업을 선택하세요.</p><div class="row" style="justify-content:stretch"><button class="btn" style="flex:1" data-m="waste">폐기 기록</button><button class="btn" style="flex:1" data-m="adjust">실사 조정</button></div><div class="row" style="justify-content:stretch;margin-top:8px"><button class="btn" style="flex:1" data-m="edit">이름·설정 수정</button><button class="btn" style="flex:1" data-m="arch">' + (it.archived ? '보관 해제' : '보관') + '</button></div><div class="row" style="margin-top:8px"><button class="btn dng" data-m="del">품목 삭제</button><button class="btn" data-m="cancel">닫기</button></div>').then(function (v) {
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

    rename: function () { var n = ($('sn').value || '').trim(); if (!n) return toast('이름을 입력해 주세요', true); guard(function () { return S.sb.from('biz_profiles').update({ name: n, updated_at: new Date().toISOString() }).eq('id', S.pid).then(function (r) { if (r.error) throw r.error; return loadProfiles().then(function () { toast('저장했습니다'); viewSet(); }); }); }); },
    delp: function () {
      var p = curP(); confirmDelete('사업장 「' + p.name + '」', '이 사업장의 항목과 모든 기록이 함께 삭제됩니다.').then(function (ok) {
        if (!ok) return;
        guard(function () { return S.sb.from('biz_profiles').delete().eq('id', p.id).then(function (r) { if (r.error) throw r.error; S.pid = null; S.tab = 'dash'; return loadProfiles().then(loadCats).then(function () { toast('삭제했습니다'); render(); }); }); });
      });
    },
    bexp: function () {
      guard(function () { return S.sb.rpc('biz_export').then(function (r) {
        if (r.error) throw r.error;
        var blob = new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' }), a = document.createElement('a'), d = new Date();
        a.href = URL.createObjectURL(blob); a.download = 'datasmith-business-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        $('bmsg').style.color = 'var(--ok)'; $('bmsg').textContent = '백업 파일을 내려받았습니다. (사업장 ' + r.data.profiles.length + '개 · 항목 ' + r.data.categories.length + '개 · 기록 ' + r.data.entries.length + '건 · 재고 품목 ' + (r.data.items || []).length + '개)';
      }); });
    }
  };

  function fmtAmt(e) { var d = String(e.target.value).replace(/[^0-9]/g, '').slice(0, 12); e.target.value = d ? (+d).toLocaleString('ko-KR') : ''; }

  function onImport(file) {
    var msg = $('bmsg'); var say = function (t, ok) { msg.style.color = ok ? 'var(--ok)' : 'var(--err)'; msg.textContent = t; };
    file.text().then(function (txt) {
      var o; try { o = JSON.parse(txt); } catch (e) { return say('백업 파일 형식이 올바르지 않습니다.'); }
      if (o && o.app === 'livera-integrated' && o.business) o = o.business;
      if (!o || o.app !== 'datasmith-business') return say('DATASMITH Business 백업 파일이 아닙니다.');
      var n = [o.profiles, o.categories, o.entries, o.items, o.stock_moves].map(function (a) { return Array.isArray(a) ? a.length : 0; });
      var info = '백업 내용 — 사업장 ' + n[0] + '개 · 항목 ' + n[1] + '개 · 기록 ' + n[2] + '건' + (o.items ? ' · 재고 품목 ' + n[3] + '개 · 입출고 ' + n[4] + '건' : '');
      confirmDlg('백업으로 복원', info + '<br>현재 Business 데이터가 이 백업 시점의 내용으로 <b>교체</b>됩니다. 계속하시겠습니까?', '복원', true).then(function (ok) {
        if (!ok) return say(info, true);
        say('복원하는 중입니다…', true);
        S.sb.rpc('biz_import', { p_json: o }).then(function (r) {
          if (r.error) return say('복원하지 못했습니다 — ' + errMsg(r.error) + '\n기존 데이터는 그대로 유지됩니다.');
          S.pid = null; loadProfiles().then(loadCats).then(function () { say('복원이 완료되었습니다. ' + info, true); });
        });
      });
    });
  }

  /* ---------- 이벤트 ---------- */
  function bind() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.dctl [data-dc]'); if (!b) return;
      var w = b.closest('.dctl'), inp = w.querySelector('input.dt'), v = b.getAttribute('data-dc');
      w.querySelectorAll('[data-dc]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (v === 'x') { inp.hidden = false; try { inp.focus(); } catch (er) {} } else { inp.value = plusDays(today(), -(+v)); inp.hidden = true; }
    });
    root().addEventListener('keydown', function (e) { var r = e.target.closest && e.target.closest('.li.tap'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } });
    root().addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (!b || b.disabled) return; var f = ACT[b.getAttribute('data-act')]; if (f) f(b); });
    root().addEventListener('change', function (e) {
      if (e.target.id === 'psel') { S.pid = e.target.value; lsSet('biz.pid', S.pid); loadCats().then(render).catch(fail); }
      else if (e.target.id === 'e-cat') {}
      else if (e.target.id === 'bimp') { var f = e.target.files && e.target.files[0]; if (f) onImport(f); e.target.value = ''; }
    });
    root().addEventListener('input', function (e) { if (e.target.id === 'e-amt') fmtAmt(e); });
    root().addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'nc-revenue') ACT.addc({ dataset: { v: 'revenue' } }); });
  }

  function init() {
    draw('<div class="skel">불러오는 중…</div>');
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__liveraGateSb || (window.__liveraGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return;   // 로그인 이동은 service-gate가 처리
      S.uid = s.user.id;
      return loadProfiles().then(loadCats).then(render);
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); init(); });
  window.__BIZ = { S: S, pnl: pnl };
})();
