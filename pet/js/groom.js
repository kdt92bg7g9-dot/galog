/* Pet — 목욕·양치 기록 (v3.15.3, 2026-11-12 대표 지시)
   · 목욕한 날: 방법(보호자가 직접 · 미용실 방문 · 직접 입력), 사용한 제품, 함께 한 관리, 피부 상태, 특이 사항. 미용실이면 가게 이름·비용(선택).
   · 양치한 날: 치석 여부, 잇몸 상태, 사용한 제품, 특이 사항.
   · 원하는 주기(며칠마다)를 정해 두면 「마지막으로 한 지 며칠」과 함께 보여 줍니다. 알림을 보내지는 않습니다.
   · 기록은 반려동물마다 S.grooms 에 저장합니다(기존 동기화·함께 쓰기·백업에 그대로 포함, 서버 구조 변경 없음). 주기는 프로필(S.pet.groom)에 둡니다.
   · 치석·잇몸·피부 상태는 보호자가 본 그대로 적는 참고 기록입니다. 진단이 아닙니다. */
window.DS_PET_GROOM = (function () {
  'use strict';
  var G = {};
  var BATH_HOW = ['보호자가 직접', '미용실 방문'];
  var BATH_PROD = ['샴푸', '비누', '린스·컨디셔너', '트리트먼트', '에센스', '드라이 샴푸', '귀 세정제'];
  var BATH_WITH = ['빗질', '발톱 깎기', '귀 청소', '발바닥 털 정리', '항문낭', '미용(컷)'];
  var SKIN = ['이상 없음', '붉음', '각질', '가려워함', '상처·딱지'];
  var TARTAR = ['없음', '조금 있음', '많음', '모르겠음'];
  var GUM = ['이상 없음', '붉음', '피가 남', '입 냄새'];
  var TEETH_PROD = ['칫솔', '손가락 칫솔', '치약', '거즈', '덴탈껌', '구강 스프레이'];
  var F = null;   /* 지금 열려 있는 입력 창의 값 */

  function list() { S.grooms = S.grooms || []; return S.grooms; }
  function cfg() { var c = (S.pet && S.pet.groom) || {}; return { bathDays: +c.bathDays > 0 ? Math.round(+c.bathDays) : 0, teethDays: +c.teethDays > 0 ? Math.round(+c.teethDays) : 0 }; }
  function p2(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) { d = d ? new Date(d) : new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function localDT(d) { d = d ? new Date(d) : new Date(); return dayKey(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function daysAgo(ts) { var a = new Date(dayKey(ts) + 'T00:00:00'), b = new Date(dayKey() + 'T00:00:00'); return Math.round((b - a) / 864e5); }
  function agoTxt(n) { return n <= 0 ? '오늘' : n === 1 ? '어제' : n + '일 전'; }
  function who() { try { var u = S.user || {}; if (u.name && u.name !== '보호자') return u.name; if (u.email) return String(u.email).split('@')[0]; } catch (e) {} return '나'; }
  function of(kind) { return list().filter(function (g) { return g && g.kind === kind; }).sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }); }
  function label(kind) { return kind === 'bath' ? '목욕' : '양치'; }
  function dLabel(ts) { var d = new Date(ts); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + (d.getHours() < 12 ? '오전 ' : '오후 ') + (d.getHours() % 12 === 0 ? 12 : d.getHours() % 12) + ':' + p2(d.getMinutes()); }

  /* 마지막으로 한 날과 정해 둔 주기 → 한 줄 */
  function status(kind) {
    var l = of(kind)[0], c = cfg(), every = kind === 'bath' ? c.bathDays : c.teethDays;
    if (!l) return { last: null, txt: '아직 기록이 없습니다', due: false, n: null, every: every };
    var n = daysAgo(l.ts), over = every ? n - every : 0;
    return { last: l, n: n, every: every, due: !!every && over >= 0, txt: agoTxt(n) + (every ? (over >= 0 ? ' · 정해 둔 ' + every + '일이 지났습니다' : ' · 다음까지 ' + (-over) + '일') : '') };
  }
  function weekCount(kind) { return of(kind).filter(function (g) { return daysAgo(g.ts) < 7; }).length; }

  /* ---------- 화면 ---------- */
  function chips(name, items, sel, multi) {
    return '<div class="seg-chips" style="display:flex;flex-wrap:wrap;gap:8px">' + items.map(function (x) {
      var on = multi ? (sel || []).indexOf(x) >= 0 : sel === x;
      return '<button type="button" class="qc' + (on ? ' on' : '') + '" data-gact="pick" data-n="' + name + '" data-v="' + esc(x) + '" aria-pressed="' + on + '" style="' + (on ? 'background:var(--accent,#7FD1B9);color:#04211B;border-color:transparent;font-weight:700' : '') + '">' + esc(x) + '</button>';
    }).join('') + '</div>';
  }
  function fld(lab, inner, opt) { return '<div class="field" style="margin-top:14px"><label>' + lab + (opt ? ' <span class="tiny muted">(선택)</span>' : '') + '</label>' + inner + '</div>'; }
  function formHtml() {
    var f = F, bath = f.kind === 'bath', h = '';
    h += fld('날짜 · 시간', '<input class="input" type="datetime-local" id="gr-ts" value="' + esc(f.ts) + '" max="' + localDT() + '">');
    if (bath) {
      h += fld('어떻게 했습니까', chips('how', BATH_HOW.concat(['직접 입력']), f.howPick) + (f.howPick === '직접 입력' ? '<input class="input" id="gr-how" maxlength="30" placeholder="예: 셀프 목욕장, 호텔링 중 목욕" style="margin-top:8px" value="' + esc(f.howText) + '">' : ''));
      if (f.howPick === '미용실 방문') h += fld('미용실', '<input class="input" id="gr-shop" maxlength="40" placeholder="가게 이름" value="' + esc(f.shop) + '"><input class="input" id="gr-cost" inputmode="numeric" maxlength="9" placeholder="비용(원)" style="margin-top:8px" value="' + esc(f.cost) + '">', true);
      h += fld('사용한 제품', chips('products', BATH_PROD, f.products, true) + '<input class="input" id="gr-prod" maxlength="60" placeholder="제품 이름을 직접 적어도 됩니다" style="margin-top:8px" value="' + esc(f.prodText) + '">', true);
      h += fld('함께 한 관리', chips('withs', BATH_WITH, f.withs, true), true);
      h += fld('피부 상태', chips('skin', SKIN, f.skin, true), true);
    } else {
      h += fld('치석', chips('tartar', TARTAR, f.tartar));
      h += fld('잇몸·입 상태', chips('gum', GUM, f.gum, true), true);
      h += fld('사용한 제품', chips('products', TEETH_PROD, f.products, true) + '<input class="input" id="gr-prod" maxlength="60" placeholder="제품 이름을 직접 적어도 됩니다" style="margin-top:8px" value="' + esc(f.prodText) + '">', true);
    }
    h += fld('특이 사항', '<textarea class="input" id="gr-note" rows="2" maxlength="300" placeholder="' + (bath ? '예: 물을 무서워함, 드라이 중 떨림' : '예: 어금니 쪽을 싫어함, 3분쯤 닦음') + '" style="height:auto;padding:10px 12px">' + esc(f.note) + '</textarea>', true);
    return h;
  }
  function pull() {   /* 다시 그리기 전에 지금 적어 둔 글을 값에 담아 둡니다 */
    if (!F) return;
    var v = function (id) { var e = document.getElementById(id); return e ? e.value : null; }, x;
    if ((x = v('gr-ts')) !== null) F.ts = x; if ((x = v('gr-how')) !== null) F.howText = x; if ((x = v('gr-shop')) !== null) F.shop = x;
    if ((x = v('gr-cost')) !== null) F.cost = x.replace(/[^0-9]/g, ''); if ((x = v('gr-prod')) !== null) F.prodText = x; if ((x = v('gr-note')) !== null) F.note = x;
  }
  function open(kind, id) {
    var g = id ? list().filter(function (x) { return x.id === id; })[0] : null, prev = of(kind)[0];
    kind = g ? g.kind : kind;
    var base = g || (prev ? { how: prev.how, shop: prev.shop, products: prev.products, prodText: prev.prodText } : {});   /* 새 기록은 지난번 방법·제품을 미리 채워 둡니다(고칠 수 있음) */
    var how = base.how || (kind === 'bath' ? BATH_HOW[0] : '');
    F = { id: g ? g.id : '', kind: kind, ts: localDT(g ? g.ts : null), howPick: BATH_HOW.indexOf(how) >= 0 ? how : (how ? '직접 입력' : BATH_HOW[0]), howText: BATH_HOW.indexOf(how) >= 0 ? '' : how,
      shop: base.shop || '', cost: g && g.cost ? String(g.cost) : '', products: (base.products || []).slice(), prodText: base.prodText || '', withs: g ? (g.withs || []).slice() : [], skin: g ? (g.skin || []).slice() : [],
      tartar: g ? (g.tartar || '') : '', gum: g ? (g.gum || []).slice() : [], note: g ? (g.note || '') : '' };
    draw();
  }
  function draw() {
    var f = F;
    openModal('<div class="m-head"><div><h3>' + label(f.kind) + (f.id ? ' 기록 수정' : ' 기록') + '</h3><div class="s">' + esc((S.pet && S.pet.name) || '') + '</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>'
      + '<div class="m-body" id="gr-body">' + formHtml() + '</div>'
      + '<div class="m-foot">' + (f.id ? '<button class="btn btn-line" data-gact="del" data-v="' + f.id + '" style="color:var(--signal)">삭제</button>' : '<button class="btn btn-line" data-act="close-modal">취소</button>')
      + '<button class="btn btn-primary" style="flex:1" data-gact="save">' + (f.id ? '수정 저장' : '저장') + '</button></div>');
  }
  function saveForm() {
    pull(); var f = F; if (!f) return;
    var d = f.ts ? new Date(f.ts) : new Date(); if (isNaN(+d)) { toast('날짜와 시간을 확인해 주시길 바랍니다'); return; }
    if (d > new Date(Date.now() + 6e4)) { toast('앞날은 기록할 수 없습니다. 날짜를 확인해 주시길 바랍니다'); return; }
    var how = f.kind === 'bath' ? (f.howPick === '직접 입력' ? (f.howText || '').trim() : f.howPick) : '';
    if (f.kind === 'bath' && !how) { toast('어떻게 했는지 골라 주시길 바랍니다'); return; }
    if (f.kind === 'teeth' && !f.tartar) { toast('치석 여부를 골라 주시길 바랍니다(잘 모르겠으면 「모르겠음」)'); return; }
    var rec = { id: f.id || uid(), kind: f.kind, ts: d.toISOString(), how: how, shop: f.kind === 'bath' && f.howPick === '미용실 방문' ? (f.shop || '').trim().slice(0, 40) : '',
      cost: f.kind === 'bath' && f.howPick === '미용실 방문' ? (+f.cost || 0) : 0, products: f.products.slice(0, 12), prodText: (f.prodText || '').trim().slice(0, 60),
      withs: f.kind === 'bath' ? f.withs.slice(0, 12) : [], skin: f.kind === 'bath' ? f.skin.slice(0, 8) : [], tartar: f.kind === 'teeth' ? f.tartar : '', gum: f.kind === 'teeth' ? f.gum.slice(0, 8) : [],
      note: (f.note || '').trim().slice(0, 300), by: who() };
    var arr = list(), i = arr.findIndex(function (x) { return x.id === rec.id; });
    if (i >= 0) arr[i] = rec; else arr.push(rec);
    F = null; closeModal(); save(); render(); toast(label(rec.kind) + ' 기록을 ' + (f.id ? '수정했습니다' : '저장했습니다'));
  }
  function row(g) {
    var bits = [];
    if (g.kind === 'bath') { if (g.how) bits.push(g.how + (g.shop ? ' · ' + g.shop : '')); if (g.cost) bits.push(Number(g.cost).toLocaleString() + '원'); if ((g.withs || []).length) bits.push(g.withs.join('·')); if ((g.skin || []).length) bits.push('피부 ' + g.skin.join('·')); }
    else { if (g.tartar) bits.push('치석 ' + g.tartar); if ((g.gum || []).length) bits.push('잇몸 ' + g.gum.join('·')); }
    var pr = (g.products || []).concat(g.prodText ? [g.prodText] : []); if (pr.length) bits.push(pr.join('·'));
    return '<div class="act-row" style="align-items:flex-start"><div style="flex:1;min-width:0"><div style="font-size:13.5px;font-weight:600">' + label(g.kind) + ' <span class="tiny muted" style="font-weight:400">' + dLabel(g.ts) + (g.by ? ' · ' + esc(g.by) : '') + '</span></div>'
      + (bits.length ? '<div class="tiny muted" style="margin-top:3px;line-height:1.6">' + esc(bits.join(' / ')) + '</div>' : '') + (g.note ? '<div class="tiny" style="margin-top:3px;line-height:1.6">' + esc(g.note) + '</div>' : '') + '</div>'
      + '<button class="btn btn-line btn-sm" data-gact="edit" data-v="' + g.id + '">수정</button></div>';
  }
  var ICON = {
    bath: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-3z"/><path d="M6 12V6.500a2.500 2.500 0 0 1 4.800-1"/><path d="M9.500 7.500h3"/><path d="M15 6.500v.01M17.500 8.500v.01M17 4.500v.01"/></svg>',
    teeth: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.500 4C5.500 4 4.500 5.800 4.500 8c0 2.500 1 3.800 1.500 6.500.4 2.200.8 5.500 2.200 5.500 1.300 0 1.300-2.800 1.800-4.500.3-1 .9-1.500 2-1.500s1.700.5 2 1.500c.5 1.700.5 4.500 1.800 4.500 1.400 0 1.800-3.300 2.200-5.500.5-2.700 1.500-4 1.500-6.500 0-2.200-1-4-3-4-1.700 0-2.700 1-4.500 1s-2.800-1-4.500-1z"/></svg>'
  };
  function tile(kind) {
    var s = status(kind), wk = weekCount(kind), pct = s.last && s.every ? Math.min(100, Math.round(s.n / s.every * 100)) : 0;
    var sub = s.last ? (kind === 'teeth' ? '최근 7일 ' + wk + '번' : dLabel(s.last.ts)) : '아직 기록이 없습니다';
    var meter = s.last && s.every
      ? '<div style="margin-top:14px"><div style="height:6px;border-radius:3px;background:var(--line,rgba(127,127,127,.25));overflow:hidden"><i style="display:block;height:100%;width:' + Math.max(4, pct) + '%;border-radius:3px;background:' + (s.due ? 'var(--signal,#E0705A)' : 'var(--accent,#7FD1B9)') + '"></i></div>'
        + '<div class="tiny muted" style="margin-top:6px">' + (s.due ? '정해 둔 ' + s.every + '일이 지났습니다' : s.every + '일 주기 · 다음까지 ' + (s.every - s.n) + '일') + '</div></div>'
      : '<div class="tiny muted" style="margin-top:14px">' + (s.last ? '아래에서 주기를 정하면 다음 때를 함께 보여 드립니다' : '아래 단추로 첫 기록을 남겨 보시길 바랍니다') + '</div>';
    return '<div class="card" style="margin:0;padding:18px 18px 16px;display:flex;flex-direction:column">'
      + '<div style="display:flex;align-items:center;gap:12px"><span style="flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:rgba(127,209,185,.14);color:var(--accent,#7FD1B9)">' + ICON[kind] + '</span>'
      + '<div style="min-width:0"><div class="tiny muted">' + label(kind) + '</div><div style="font-size:24px;font-weight:700;line-height:1.2;' + (s.due ? 'color:var(--signal,#E0705A)' : '') + '">' + (s.last ? agoTxt(s.n) : '기록 없음') + '</div></div></div>'
      + '<div class="tiny muted" style="margin-top:10px">' + sub + '</div>' + meter
      + '<button class="btn btn-primary" style="width:100%;margin-top:16px" data-gact="new" data-v="' + kind + '">' + label(kind) + '했습니다</button></div>';
  }
  function insights() {
    var out = [], t = of('teeth'), b = of('bath');
    try {
      var hi = t.slice(0, 5).filter(function (g) { return g.tartar === '많음'; }).length;
      if (hi >= 2) out.push('최근 양치 기록에 치석 「많음」이 ' + hi + '번 있습니다. 스케일링이 필요한지 수의사와 상의해 보시길 바랍니다(참고).');
      var bl = t.slice(0, 5).filter(function (g) { return (g.gum || []).indexOf('피가 남') >= 0; }).length;
      if (bl >= 2) out.push('최근 양치 기록에 「피가 남」이 ' + bl + '번 있습니다. 계속되면 수의사와 상의해 보시길 바랍니다(참고).');
      var sk = b.slice(0, 3).filter(function (g) { return (g.skin || []).some(function (x) { return x !== '이상 없음'; }); }).length;
      if (sk >= 2) out.push('최근 목욕 기록에 피부 이상을 ' + sk + '번 적으셨습니다. 같은 제품을 쓴 날인지 아래 기록에서 살펴보시길 바랍니다(참고).');
    } catch (e) {}
    return out;
  }
  function view() {
    var c = cfg(), all = list().slice().sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }), ins = insights();
    var h = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:14px;align-items:stretch">' + tile('bath') + tile('teeth') + '</div>';
    if (ins.length) h += '<div class="card card-pad" style="padding:14px 18px;margin-bottom:14px">' + ins.map(function (x) { return '<div class="alert a" style="margin:6px 0"><span class="ai">!</span><div>' + esc(x) + '</div></div>'; }).join('') + '</div>';
    h += '<div class="card card-pad" style="padding:16px 18px;margin-bottom:14px"><div style="font-weight:700;margin-bottom:4px">주기 정하기 <span class="tiny muted" style="font-weight:400">(선택)</span></div><p class="tiny muted" style="margin:0 0 10px;line-height:1.6">며칠마다 하는지 적어 두면, 마지막으로 한 지 며칠 지났는지와 함께 보여 드립니다. 주기가 된 날에는 낮에 한 번 알림을 보내 드립니다(알림 설정에서 끌 수 있습니다). 알맞은 주기는 아이마다 다르니 수의사·미용사와 상의해 정해 보시길 바랍니다.</p>'
      + '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end"><div class="field" style="flex:1;min-width:120px"><label>목욕 (며칠마다)</label><input class="input" id="gr-c-bath" inputmode="numeric" maxlength="3" placeholder="예: 14" value="' + (c.bathDays || '') + '"></div>'
      + '<div class="field" style="flex:1;min-width:120px"><label>양치 (며칠마다)</label><input class="input" id="gr-c-teeth" inputmode="numeric" maxlength="3" placeholder="예: 1" value="' + (c.teethDays || '') + '"></div><button class="btn btn-line" data-gact="cfg" style="height:42px">저장</button></div></div>';
    h += '<div class="card"><div class="card-pad" style="padding:14px 18px 6px;font-weight:700">기록 ' + all.length + '건</div><div class="card-pad" style="padding:0 18px 12px">' + (all.length ? all.slice(0, 60).map(row).join('') : '<p class="tiny muted" style="margin:8px 0 12px">아직 기록이 없습니다.</p>') + '</div></div>';
    return h;
  }
  /* 홈 화면 한 줄 */
  function heroHtml() {
    try {
      var b = status('bath'), t = status('teeth'); if (!b.last && !t.last) return '';
      return '<div class="sf-med"><div class="sf-med-h"><b>목욕·양치</b><span>' + (b.last ? '목욕 ' + agoTxt(b.n) : '목욕 기록 없음') + ' · ' + (t.last ? '양치 ' + agoTxt(t.n) : '양치 기록 없음') + '</span><button type="button" class="linkbtn" data-act="route" data-v="groom">기록하기</button></div>'
        + ((b.due || t.due) ? '<div class="tiny" style="padding:0 2px 8px;color:var(--signal)">' + [b.due ? '목욕' : '', t.due ? '양치' : ''].filter(Boolean).join('·') + ' — 정해 둔 주기가 지났습니다</div>' : '') + '</div>';
    } catch (e) { return ''; }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-gact]'); if (!b) return;
    var a = b.getAttribute('data-gact'), v = b.getAttribute('data-v') || '';
    if (a === 'new') open(v, '');
    else if (a === 'edit') open('', v);
    else if (a === 'pick') {
      if (!F) return; pull(); var n = b.getAttribute('data-n');
      if (n === 'how') F.howPick = v; else if (n === 'tartar') F.tartar = v;
      else { var arr = F[n] || (F[n] = []), i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v);
        if ((n === 'skin' || n === 'gum') && v === '이상 없음' && i < 0) F[n] = ['이상 없음']; else if ((n === 'skin' || n === 'gum') && v !== '이상 없음') F[n] = arr.filter(function (x) { return x !== '이상 없음'; }); }
      var body = document.getElementById('gr-body'); if (body) { var st = body.scrollTop; body.innerHTML = formHtml(); body.scrollTop = st; }
    }
    else if (a === 'save') saveForm();
    else if (a === 'del') {
      if (!window.confirm('이 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) return;
      S.grooms = list().filter(function (x) { return x.id !== v; }); F = null; closeModal(); save(); render(); toast('삭제했습니다');
    }
    else if (a === 'cfg') {
      var n1 = parseInt((document.getElementById('gr-c-bath') || {}).value, 10), n2 = parseInt((document.getElementById('gr-c-teeth') || {}).value, 10);
      if (!S.pet) return; S.pet.groom = { bathDays: n1 > 0 ? Math.min(n1, 365) : 0, teethDays: n2 > 0 ? Math.min(n2, 365) : 0 };
      save(); render(); toast('주기를 저장했습니다');
    }
  });

  G.view = view; G.heroHtml = heroHtml; G.insights = insights; G.status = status;
  return G;
})();
