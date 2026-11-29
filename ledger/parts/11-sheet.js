  /* ---------- 창 ---------- */
  var XB = '<button type="button" class="x" data-close="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  function openSheet(html, top) { if ($('sheetWrap').hidden) S.stk = []; $('sheet').innerHTML = html; var w = $('sheetWrap'); w.classList.toggle('top', !!top); w.hidden = false; var sh = $('sheet');
    /* 닫기가 늘 보이게(2026-11-19 대표 지적 「뒤로가기 또는 닫기가 없다」): 머리줄이 없는 창에는 닫기 줄을 넣고, 머리줄은 스크롤해도 위에 붙어 있습니다(app.css .sh-h). 열 때 맨 위에서 시작합니다 */
    if (!sh.querySelector('.sh-h')) sh.insertAdjacentHTML('afterbegin', '<div class="sh-h"><b></b>' + XB + '</div>');
    var f = sh.querySelector('input:not([type=hidden]),select'); if (f && !top && !(window.matchMedia && matchMedia('(pointer:coarse)').matches)) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    try { dressSheet(sh); } catch (e) {}
    sh.scrollTop = 0; }
  /* 창 꾸미기(2026-11-19 대표 지시 「돌봄 창처럼 · 하나라도 밋밋하지 않게」): 저장 방식은 그대로 두고 겉모습만 —
     · 고르기(목록 10개 이하)는 알약 묶음으로(원래 목록은 숨겨 두고 값만 함께 바꿈)
     · 금액 칸은 ₩ 표시와 「+1만」 같은 빠른 더하기, 날짜 칸은 「오늘 · 어제」
     · 머리줄에 오늘 날짜, 맨 아래 저장 단추는 「취소」와 나란히 */
  function dressSheet(sh) {
    var hd = sh.querySelector('.sh-h');
    if (hd && !hd.querySelector('.now') && sh.querySelector('.fld')) { var nw = new Date(); var nowEl = document.createElement('span'); nowEl.className = 'now'; nowEl.textContent = (nw.getMonth() + 1) + '.' + nw.getDate() + ' ' + '일월화수목금토'.charAt(nw.getDay()); var xb = hd.querySelector('.x'); hd.insertBefore(nowEl, xb || null); }
    sh.querySelectorAll('select.sel').forEach(function (se) {
      if (se.multiple || se.options.length < 1 || se.options.length > 16 || se.nextElementSibling && se.nextElementSibling.classList.contains('segx')) return;
      var g = document.createElement('div'); g.className = 'segx'; g.setAttribute('role', 'radiogroup'); if (se.id) g.setAttribute('aria-labelledby', se.id);
      Array.prototype.forEach.call(se.options, function (o) { var b = document.createElement('button'); b.type = 'button'; b.textContent = o.textContent; b.setAttribute('role', 'radio'); b.dataset.v = o.value; if (o.value === se.value) { b.className = 'on'; b.setAttribute('aria-checked', 'true'); } else b.setAttribute('aria-checked', 'false');
        b.addEventListener('click', function (ev) { ev.stopPropagation(); se.value = o.value; g.querySelectorAll('button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); }); se.dispatchEvent(new Event('change', { bubbles: true })); se.dispatchEvent(new Event('input', { bubbles: true })); }); g.appendChild(b); });
      se.style.display = 'none'; se.parentNode.insertBefore(g, se.nextSibling);
      /* 리디자인(2026-11-25 — 대표 「분류는 아래 더 보기 해서 펼칠 수 있게」): 분류가 8개를 넘으면 많이 쓴 4개(+ 지금 고른 것)만 먼저, 나머지는 「분류 더 보기」 */
      var lb0 = se.closest('.fld') && se.closest('.fld').querySelector('label');
      if (se.options.length > 8 && lb0 && /분류/.test(lb0.textContent)) {
        var use = {}; (X.book || []).forEach(function (r) { if (r.category) use[r.category] = (use[r.category] || 0) + 1; });
        var bs = Array.prototype.slice.call(g.querySelectorAll('button')).map(function (b, i) { return [b, i]; });
        bs.sort(function (a, b) { return ((use[b[0].dataset.v] || 0) - (use[a[0].dataset.v] || 0)) || (a[1] - b[1]); });
        bs.forEach(function (x, i) { g.appendChild(x[0]); if (i >= 4 && !x[0].classList.contains('on')) x[0].classList.add('gr-more'); });
        var hid = g.querySelectorAll('.gr-more').length;
        if (hid) { var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'gr-morebtn'; mb.setAttribute('aria-expanded', 'false'); mb.textContent = '분류 더 보기 (' + hid + '개) ▾';
          mb.addEventListener('click', function (ev) { ev.stopPropagation(); var op = g.classList.toggle('gr-open'); mb.setAttribute('aria-expanded', op ? 'true' : 'false'); mb.textContent = op ? '접기 ▴' : '분류 더 보기 (' + hid + '개) ▾'; });
          g.parentNode.insertBefore(mb, g.nextSibling); }
      }
    });
    sh.querySelectorAll('input[inputmode=numeric]').forEach(function (inp) {
      if (inp.closest('.amtw')) return;
      var lb = inp.closest('.fld') && inp.closest('.fld').querySelector('label'); var t = lb ? lb.textContent : '';
      if (!/금액|돈|매출|비용|가격|값|예산/.test(t) && inp.id !== 'fAmt') return;
      var w = document.createElement('div'); w.className = 'amtw'; inp.parentNode.insertBefore(w, inp); w.appendChild(inp); w.insertAdjacentHTML('afterbegin', '<i aria-hidden="true">₩</i>');
      var q = document.createElement('div'); q.className = 'qchips'; q.setAttribute('aria-label', '빠른 입력');
      var fxq = window.DS_FX && DS_FX.on(); (fxq ? [['+1', 1], ['+10', 10], ['+50', 50], ['+100', 100]] : [['+1천', 1000], ['+1만', 10000], ['+5만', 50000], ['+10만', 100000]]).forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.addEventListener('click', function (ev) { ev.stopPropagation(); var cur = inp.dataset.fx === '1' ? (parseFloat(String(inp.value || '').replace(/[^0-9.]/g, '')) || 0) : (+String(inp.value || '').replace(/[^0-9]/g, '') || 0); var nv = cur + x[1]; inp.value = String(inp.dataset.fx === '1' ? Math.round(nv * 100) / 100 : nv); inp.dispatchEvent(new Event('input', { bubbles: true })); }); q.appendChild(b); });
      w.parentNode.insertBefore(q, w.nextSibling); commaIn(inp);
    });
    sh.querySelectorAll('.amtw input').forEach(function (inp) { fxPrep(inp); commaIn(inp); });   /* 기본 통화(2026-11-24) */
    sh.querySelectorAll('input[type=date]').forEach(function (inp) {
      if (inp.dataset.dq) return; inp.dataset.dq = '1';
      var q = document.createElement('div'); q.className = 'qchips';
      [['오늘', 0], ['어제', -1], ['그저께', -2]].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; var k = addDays(TODAY, x[1]); if (inp.value === k) b.className = 'on';
        b.addEventListener('click', function (ev) { ev.stopPropagation(); inp.value = k; q.querySelectorAll('button').forEach(function (y) { y.classList.toggle('on', y === b); }); inp.dispatchEvent(new Event('change', { bubbles: true })); }); q.appendChild(b); });
      inp.addEventListener('change', function () { q.querySelectorAll('button').forEach(function (y, i) { y.classList.toggle('on', inp.value === addDays(TODAY, -i)); }); });
      inp.parentNode.insertBefore(q, inp.nextSibling);
    });
    Array.prototype.forEach.call(sh.querySelectorAll('.fld'), function (fl) { var row = fl.parentNode; if (row && row !== sh && getComputedStyle(row).display === 'grid') row.style.gridTemplateColumns = '1fr'; });
    var pbs = Array.prototype.filter.call(sh.querySelectorAll('.btn[data-upd],.btn[data-save],.btn[data-famsave]'), function (b) { return b.parentNode === sh && !b.classList.contains('ghost'); }), pb = pbs[pbs.length - 1];
    if (pb && !pb.closest('.sh-f')) {
      var f = document.createElement('div'); f.className = 'sh-f'; sh.insertBefore(f, pb);
      f.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ghost" data-close="1">취소</button>'); f.appendChild(pb);
      var nx = f.nextElementSibling; if (nx && nx.classList.contains('sub')) { f.parentNode.insertBefore(nx, f); }
    }
  }
  /* 타고 들어간 창에서 돌아오기(2026-11-25 대표 「타고>타고 들어가면 타고<타고로 돌아가게」): data-ret 단추로 다른 창을 열면 지금 창(입력한 값 포함)을 쌓아 두고,
     그 창을 저장하거나 닫으면 쌓아 둔 창으로 돌아옵니다. 맨 처음 창을 닫으면 그대로 닫힙니다. */
  function sheetPush() {
    var sh = $('sheet'), w = $('sheetWrap'); if (!sh || !w || w.hidden) return;
    var fr = document.createDocumentFragment(); while (sh.firstChild) fr.appendChild(sh.firstChild);   /* 노드를 그대로 옮겨 두어 입력값 · 단추 동작이 그대로 남습니다 */
    (S.stk = S.stk || []).push({ fr: fr, edit: S.edit, top: w.classList.contains('top'), y: sh.scrollTop });
  }
  function closeSheet(all) {
    var w = $('sheetWrap'), st = S.stk && S.stk.length && !all ? S.stk.pop() : null;
    if (all) S.stk = [];
    if (!st) { w.hidden = true; S.gPlan = null; S.gPlanFilled = 0; return; }
    var sh = $('sheet'); sh.innerHTML = ''; sh.appendChild(st.fr); w.classList.toggle('top', !!st.top); w.hidden = false; S.edit = st.edit;
    if (S.retPm) { pmReturn(sh, S.retPm); S.retPm = ''; }
    sh.scrollTop = st.y || 0;
  }
  /* 새로 등록한 카드 · 통장을 돌아온 창에 바로 보이게(2026-11-26 대표 「저장한 카드가 바로 안 뜸」): 쌓아 둔 창은 열 때의 결제 수단 줄을 그대로 갖고 있어
     「내 결제 수단」 칩이 없었음 — 결제 수단 묶음을 지금 목록으로 다시 그리고, 새 카드를 골라 둡니다(입력한 금액 · 메모는 그대로) */
  function pmReturn(sh, name) {
    var pf = sh.querySelector('#fPayFrom'), payBtn = sh.querySelector('[data-pay]');
    if (!pf || !payBtn) return;
    var end = sh.querySelector('#pfWrap') || pf.closest('.fld'), start = sh.querySelector('[data-pmpick]'), st = start ? start.closest('.fld') : payBtn.closest('.fld');
    if (end && st && st.parentNode === end.parentNode) {
      var kind = sh.querySelector('[data-save="income"],[data-upd="income"]') ? 'income' : 'expense', tmp = document.createElement('div'); tmp.innerHTML = payFields(kind, null);
      var par = end.parentNode, n = st, nx; while (n) { nx = n.nextSibling; var last = n === end; n.parentNode.removeChild(n); if (last) break; n = nx; }
      var frag = document.createDocumentFragment(); while (tmp.firstChild) frag.appendChild(tmp.firstChild);
      if (nx && nx.parentNode === par) par.insertBefore(frag, nx); else par.appendChild(frag);
    }
    var m = pmByName(name), pk = m && sh.querySelector('[data-pmpick="' + m.id + '"]');
    if (pk) { if (!pk.classList.contains('on')) pk.click(); }
    else { var pf2 = sh.querySelector('#fPayFrom'); if (pf2) pf2.value = name; var pb = sh.querySelector('[data-pay="' + ((m && m.pay) || 'card') + '"]'); if (pb && !pb.classList.contains('on')) pb.click(); }
    var f2 = sh.querySelector('#fPayFrom'); if (f2 && !f2.value) f2.value = name;
  }
  function sheetSpaces() {
    var rows = [['all', mySpend() + othersSpend() + bizCost(), '세 공간을 합쳐서'], ['me', mySpend(), '나만 봅니다'], ['fam', othersSpend(), hasFam() ? (famPeople().length + 1) + '명이 함께 씁니다' : '가족 초대 전'], ['store', bizCost(), X.pid ? Math.max(1, X.bizMem.length) + '명이 함께 씁니다' : '사업장 없음']];
    if (!bizOn()) rows = rows.filter(function (r) { return r[0] !== 'store'; });
    openSheet('<div class="sh-h"><b>어느 공간을 보시겠습니까?</b>' + XB + '</div>' + rows.map(function (r) { var c = SP[r[0]];
      return '<button type="button" class="opt' + (S.sp === r[0] ? ' on' : '') + '" data-sp="' + r[0] + '" style="--sp:' + c.c + ';--sp-soft:' + c.s + '">' + (r[0] === 'all' ? '<span class="ic" style="width:44px;height:44px;border-radius:12px;background:conic-gradient(var(--s-me) 0 33%,var(--s-fam) 33% 66%,var(--s-store) 66% 100%);flex:none"></span>' : avatar(r[0], 44))
        + '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:17px">' + c.name + '</b><span class="sub">' + esc(r[2]) + '</span></span><b style="font-size:15px">' + W(r[1]) + '</b></button>'; }).join('')
      + '<p class="sub" style="text-align:center;margin:0">공간마다 기록은 섞이지 않고, 「전체」에서만 합쳐 봅니다.</p><button type="button" class="lnk" data-look="1" style="align-self:center;color:var(--u-ink);text-decoration:underline">공간 그림 · 색 · 함께 쓰는 사람 ›</button>', true);
  }
  /* 서비스 바꾸기(2026-11-19 대표 지시: 위쪽 「가계부 by 가록」을 누르면 다른 서비스로) */
  function sheetSvc() {
    var o = [['/pet/', '다이어리 · 반려동물', '건강 · 산책 · 투약 기록', 'var(--u-acc)', 'ㄷㅇㅇㄹ', '반려동물'], ['/baby/', '다이어리 · 태아 · 영유아', '임신 주차 · 수유 · 성장 기록', 'var(--u-acc)', 'ㄷㅇㅇㄹ', '태아 · 영유아'], ['', '가계부', '지금 보고 있는 화면 · 돌봄 비용 · 가계', 'var(--s-me)', 'ㄱㄱㅂ'], ['/cv/#/admin', '이력서', '경력 · 포트폴리오 기록', '#5F6E1E', 'ㅇㄹㅅ'], ['/workout/', '스포츠', '운동 · 식사 · 몸 상태 기록', '#9A3D2B', 'ㅅㅍㅊ']];
    openSheet('<span class="grip"></span><div class="sh-h"><b>어디로 가시겠습니까?</b>' + XB + '</div>' + (window.GR && GR.svc ? '<button type="button" class="opt gsw-glance" data-glance="1">' + GR.svc('glance', '오늘', '돌봄 소식 · 할 일 · 건강 수첩', false) + '</button>' : '') + o.filter(function (x) { if (x[0] === '' && S.view === 'glance' && window.DS_WHO && DS_WHO.salimHidden()) return false; var em = /^\/(cv|workout)\//.exec(x[0]); return !(em && ((Date.now() >= Date.parse('2026-12-19T00:00:00+09:00')) || !(window.DS_ENDING && window.DS_ENDING.ok(em[1])))); }).map(function (x) {
      var gk = x[0] === '' ? 'asset' : /pet/.test(x[0]) ? 'pet' : /baby/.test(x[0]) ? 'baby' : /senior/.test(x[0]) ? 'senior' : /cv/.test(x[0]) ? 'cv' : 'workout';   /* 2026-11-25 대표 「여기 디자인도 이쁘게」 */
      var inner = window.GR && GR.svc ? GR.svc(gk, x[5] || x[1], x[0] || S.view !== 'glance' ? x[2] : '돌봄 비용 · 가계 · 기록', !x[0] && S.view !== 'glance') : '<span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span>';
      return (/^\/cv\//.test(x[0]) ? '<p class="sub" style="margin:8px 2px -2px;font-weight:700">종료 예정 서비스 · 2026년 12월 19일</p>' : '') + (x[0] ? '<a class="opt" data-care-direct="1" href="' + x[0] + '" style="text-decoration:none;color:inherit">' + inner + '</a>' : (S.view === 'glance' || S.view === 'year' ? '<button type="button" class="opt" data-sp="me">' + inner + '</button>' : '<button type="button" class="opt" data-close="1" aria-current="page">' + inner + '</button>')); }).join(''));
  }
  function sheetAdd() {
    var o = [['book:expense', '지출', '내 가계부에 남습니다', 'var(--s-me)'], ['book:income', '수입', '월급 · 용돈 · 환급', 'var(--u-ok)'], ['give', '주고받은 돈', '경조사 · 빌린 돈 · 대신 낸 돈 · 용돈 · 선물', 'var(--s-give)'], ['newasset', '물건 · 자산 등록', '보유 물건 · 통장 · 고정비', 'var(--s-me)'], ['plancost', '계획 지출', '선택한 계획의 지출로', 'var(--s-plan)'], ['biz', '사업 매출 · 비용', X.pid ? '사업 가계부에 남습니다' : '사업장이 있어야 합니다', 'var(--s-store)']].filter(function (x) { return x[0] === 'give' ? ACC.envelope : x[0] === 'plancost' ? ACC.project : x[0] === 'biz' ? ACC.business : true; });
    o = o.filter(function (x) { return !(OFF.asset && x[0] === 'newasset') && !(SLIM && x[0] === 'biz'); });
    openSheet('<span class="grip"></span><div class="sh-h"><b>무엇을 기록하시겠습니까?</b>' + XB + '</div><button type="button" class="opt" data-bulk="1"><i class="dot" style="background:var(--u-acc)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">AI로 한 번에 입력</b><span class="sub">가진 파일과 명령어를 AI 도구에 첨부하고 결과를 붙여 넣기</span></span></button>' + o.map(function (x) {
      return '<button type="button" class="opt" ' + (x[0] === 'newasset' ? 'data-newasset="1"' : 'data-form="' + x[0] + '"') + '><i class="dot" style="background:' + x[3] + '"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">' + x[1] + '</b><span class="sub">' + x[2] + '</span></span></button>'; }).join('')
      + '<button type="button" class="opt" data-pinnote="1" data-ds-new="2026-11-29"><i class="dot" style="background:var(--s-plan)"></i><span style="flex:1;display:flex;flex-direction:column"><b style="font-size:16.5px">댓글 남기기</b><span class="sub">화면의 칸을 눌러 가족에게 말을 남깁니다</span></span></button>');
  }
  var F = function (id, label, input) { return '<div class="fld"><label for="' + id + '">' + label + '</label>' + input + '</div>'; };
  var amountIn = function () { return '<input id="fAmt" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 30,000">'; };
  var dateIn = function () { return '<input id="fDate" type="date" value="' + TODAY + '">'; };
