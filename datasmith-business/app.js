/* DATASMITH Business — 매출·손익 관리 (2단계: 업종 템플릿 · 기록 입력 · 손익 대시보드 · 백업) */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var MAIL = '<a href="mailto:admin@datasmith.co.kr">관리팀</a>';
  var KIND_KO = { revenue: '매출', cogs: '원가', expense: '운영비' };
  var S = { sb: null, uid: null, profiles: [], pid: null, cats: [], month: ym(new Date()), tab: 'dash', kind: 'revenue', tpl: 'cafe', busy: false, fatal: null };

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
  function toast(t, err) { var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.className = err ? 'err' : ''; e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, err ? 4500 : 2200); }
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
        var vals = {}; ov.querySelectorAll('[data-f]').forEach(function (f) { vals[f.getAttribute('data-f')] = f.type === 'checkbox' ? f.checked : f.value; });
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

  /* ---------- 손익 계산 (저장된 기록에서만 계산) ---------- */
  function pnl(rows, month) {
    var t = { R: 0, C: 0, F: 0, V: 0, by: {} };
    rows.forEach(function (x) {
      if (x.month.slice(0, 7) !== month) return;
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
      '<div class="tabs" role="tablist">' + [['dash', '대시보드'], ['entry', '입력'], ['cats', '항목'], ['set', '설정']].map(function (t) { return '<button role="tab" aria-selected="' + (S.tab === t[0]) + '" data-act="tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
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
    loadSummary().then(function (rows) {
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

  function trendSvg(rows) {
    var ms = [], i; for (i = 5; i >= 0; i--) ms.push(addM(S.month, -i));
    var data = ms.map(function (m) { var t = pnl(rows, m); return { m: m, R: t.R, OP: t.OP }; });
    var max = Math.max.apply(null, data.map(function (d) { return Math.max(d.R, d.OP, 0); })), min = Math.min.apply(null, data.map(function (d) { return Math.min(d.OP, 0); }));
    if (max <= 0 && min >= 0) return '<div class="empty">표시할 기록이 아직 없습니다.</div>';
    var W = 560, H = 190, top = 22, bot = 26, ch = H - top - bot, span = (max - min) || 1, y0 = top + ch * (max / span);
    var gw = W / 6, bw = Math.min(30, gw * 0.3), out = '<svg class="trend" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="최근 6개월 매출과 영업이익 막대 그래프"><line x1="0" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '" stroke="var(--hair2)"/>';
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
  function viewEntry() {
    draw(head() + monthBar() + '<div class="skel">불러오는 중…</div>');
    loadEntries().then(function (rows) {
      var cats = activeCats(S.kind), cur = ym(new Date()), dflt = S.month === cur ? today() : mFirst(S.month);
      var form = '<div class="card"><h2>기록 입력</h2><p class="sub">매출·원가·운영비를 한 건씩 기록합니다. 합계로 입력해도 됩니다.</p>' +
        '<div class="fld"><label>구분</label><div class="seg">' + ['revenue', 'cogs', 'expense'].map(function (k) { return '<button type="button" data-act="kind" data-v="' + k + '" aria-pressed="' + (S.kind === k) + '">' + KIND_KO[k] + '</button>'; }).join('') + '</div></div>' +
        '<div class="grid2"><div class="fld"><label for="e-date">날짜</label><input class="in" type="date" id="e-date" value="' + dflt + '"></div>' +
        '<div class="fld"><label for="e-cat">항목</label><select class="sel" id="e-cat">' + (cats.length ? cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') : '<option value="">항목 없음</option>') + '</select></div></div>' +
        '<div class="fld"><label for="e-amt">금액 (원)</label><input class="in num" id="e-amt" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
        '<div class="fld"><label for="e-memo">메모 (선택)</label><input class="in" id="e-memo" maxlength="200" placeholder="예: 11/2 점심 매출 합계"></div>' +
        (cats.length ? '' : '<p class="sub" style="margin-bottom:10px">이 구분에 항목이 없습니다. 「항목」 탭에서 먼저 추가해 주세요.</p>') +
        '<button class="btn pri" data-act="save" style="width:100%"' + (cats.length ? '' : ' disabled') + '>저장</button></div>';
      var list = rows.length ? rows.map(function (e) {
        var c = cat(e.category_id) || { name: '(삭제된 항목)', kind: 'expense' };
        return '<div class="li"><div><span class="pill ' + (c.kind === 'revenue' ? 'rev' : c.kind === 'cogs' ? 'cogs' : '') + '">' + KIND_KO[c.kind] + '</span>' + esc(c.name) + '</div><div class="a num ' + (c.kind === 'revenue' ? 'pos' : '') + '">' + won(e.amount) + '</div>' +
          '<div class="d">' + e.entry_date.slice(5).replace('-', '/') + (e.memo ? ' · ' + esc(e.memo) : '') + '</div><div class="acts"><button class="btn sm" data-act="edit" data-id="' + e.id + '">수정</button><button class="btn sm dng" data-act="del" data-id="' + e.id + '">삭제</button></div></div>';
      }).join('') : '<div class="empty">이 달에 입력한 기록이 없습니다.</div>';
      draw(head() + monthBar() + form + '<div class="card"><h2>' + mLabel(S.month) + ' 내역</h2><p class="sub">' + rows.length + '건' + (rows.length >= 500 ? ' (최근 500건만 표시)' : '') + '</p><div class="list">' + list + '</div></div>');
      S.rows = rows;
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
    draw(head() + sec('revenue') + sec('cogs') + sec('expense') + '<p class="note">보관한 항목은 입력 목록에서 숨겨지지만 기존 기록과 손익 계산은 그대로 유지됩니다. 기록이 있는 항목은 삭제할 수 없고 보관만 할 수 있어요.</p>');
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

  var ACT = {
    retry: function () { init(); },
    tab: function (b) { S.tab = b.dataset.v; render(); },
    mprev: function () { S.month = addM(S.month, -1); render(); },
    mnext: function () { if (S.month < ym(new Date())) { S.month = addM(S.month, 1); render(); } },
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
    save: function () {
      var date = $('e-date').value, cid = $('e-cat').value, raw = ($('e-amt').value || '').replace(/[^0-9]/g, ''), memo = ($('e-memo').value || '').trim();
      if (!date) return toast('날짜를 선택해 주세요', true);
      if (!cid) return toast('항목을 선택해 주세요', true);
      if (!raw || +raw <= 0) return toast('금액을 입력해 주세요', true);
      if (raw.length > 12) return toast('금액이 너무 큽니다', true);
      guard(function () {
        return S.sb.from('biz_entries').insert({ user_id: S.uid, profile_id: S.pid, category_id: cid, entry_date: date, amount: +raw, memo: memo || null }).then(function (r) {
          if (r.error) throw r.error; toast(won(+raw) + ' 저장했습니다');
          var m = date.slice(0, 7); if (m !== S.month) S.month = m; viewEntry();
        });
      });
    },
    edit: function (b) {
      var e = (S.rows || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!e) return; var c = cat(e.category_id);
      var opts = S.cats.filter(function (x) { return x.kind === (c && c.kind) && (!x.archived || x.id === e.category_id); }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === e.category_id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      sheet('<h2>기록 수정</h2><div class="fld"><label>날짜</label><input class="in" type="date" data-f="date" value="' + e.entry_date + '"></div><div class="fld"><label>항목</label><select class="sel" data-f="cat">' + opts + '</select></div><div class="fld"><label>금액 (원)</label><input class="in num" data-f="amt" data-fmt="1" inputmode="numeric" value="' + Math.round(e.amount).toLocaleString('ko-KR') + '"></div><div class="fld"><label>메모</label><input class="in" data-f="memo" maxlength="200" value="' + esc(e.memo || '') + '"></div><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>',
        function (v) { var a = String(v.amt).replace(/[^0-9]/g, ''); if (!v.date) { toast('날짜를 선택해 주세요', true); return false; } if (!a || +a <= 0 || a.length > 12) { toast('금액을 확인해 주세요', true); return false; } return true; }
      ).then(function (v) {
        if (!v) return; var a = +String(v.amt).replace(/[^0-9]/g, '');
        guard(function () { return S.sb.from('biz_entries').update({ category_id: v.cat, entry_date: v.date, amount: a, memo: (v.memo || '').trim() || null, updated_at: new Date().toISOString() }).eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('수정했습니다'); viewEntry(); }); });
      });
    },
    del: function (b) {
      var e = (S.rows || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (!e) return;
      confirmDelete('이 기록', esc(won(e.amount)) + ' · ' + e.entry_date).then(function (ok) {
        if (!ok) return;
        guard(function () { return S.sb.from('biz_entries').delete().eq('id', e.id).then(function (r) { if (r.error) throw r.error; toast('삭제했습니다'); viewEntry(); }); });
      });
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
        $('bmsg').style.color = 'var(--ok)'; $('bmsg').textContent = '백업 파일을 내려받았습니다. (사업장 ' + r.data.profiles.length + '개 · 항목 ' + r.data.categories.length + '개 · 기록 ' + r.data.entries.length + '건)';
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
      var n = [o.profiles, o.categories, o.entries].map(function (a) { return Array.isArray(a) ? a.length : 0; });
      var info = '백업 내용 — 사업장 ' + n[0] + '개 · 항목 ' + n[1] + '개 · 기록 ' + n[2] + '건';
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
