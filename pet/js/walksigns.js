/* Pet · 산책 중 특이사항 기록 (2026-11-17 대표 지시)
   - 산책하다가 평소와 다른 점을 봤을 때: 고르기 → 자세히(어느 다리·부위) → 메모 → 사진 → 그 산책에 묶어 저장.
   - 기록은 반려동물 프로필의 S.signs 에 저장합니다(기존 스냅샷 동기화·함께 쓰기에 그대로 포함, 서버 구조 변경 없음).
   - 설사·무른 변·혈뇨처럼 이미 있는 대변·소변 기록 칸으로 적을 수 있는 것은 새로 만들지 않고 그 기록 화면으로 바로 보냅니다.
   - 참고용 기록입니다. 진단이 아니며, 걱정되는 증상은 동물병원에 문의하도록 안내합니다. */
(function () {
  var GROUPS = [
    ['배변·배뇨', [
      { k: '혈뇨가 보임', to: 'pee' }, { k: '소변을 보기 어려워함', to: 'pee' }, { c: 'pee_pos', k: '소변 자세가 평소와 다름' }, { c: 'pee_freq', k: '소변 횟수가 달라짐' },
      { k: '혈변이 보임', to: 'poop' }, { k: '설사를 함', to: 'poop' }, { k: '변이 지나치게 무름', to: 'poop' }, { k: '변 상태가 달라짐', to: 'poop' }, { c: 'poop_pos', k: '배변 자세가 평소와 다름' }, { c: 'poop_odd', k: '평소와 다른 배변 행동' }
    ]],
    ['몸·행동', [
      { c: 'limp', k: '다리를 절음', d: 'leg' }, { c: 'unwilling', k: '평소보다 걷기 싫어함' }, { c: 'lick', k: '특정 부위를 계속 핥음', d: 'part' }, { c: 'touch', k: '특정 부위를 만지면 피함', d: 'part' },
      { c: 'low', k: '평소보다 처짐' }, { c: 'breath', k: '호흡이 평소와 다름' }, { c: 'gait', k: '걷는 자세가 달라짐' }, { c: 'stop', k: '갑자기 멈추거나 주저함' }, { c: 'ate', k: '길에서 무언가를 주워 먹음', ph: '예: 풀숲에서 무언가를 삼킴 · 무엇인지 못 봄' }, { c: 'odd', k: '평소와 다른 행동' }, { c: 'other', k: '그 밖의 특이사항' }
    ]]
  ];
  var LEGS = ['왼쪽 앞다리', '오른쪽 앞다리', '왼쪽 뒷다리', '오른쪽 뒷다리', '잘 모르겠음'];
  var PARTS = ['발·발가락', '다리·관절', '배·옆구리', '등·허리', '엉덩이·꼬리', '귀 주변', '얼굴·입', '그 밖의 부위'];
  var ctx = { walkId: '', end: false, kind: '', d: '', detail: '', photo: '' };

  function list() { S.signs = S.signs || []; return S.signs; }
  function kindOf(k) { var r = null; GROUPS.forEach(function (g) { g[1].forEach(function (x) { if (x.k === k) r = x; }); }); return r || { k: k }; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function when(ts) { var d = new Date(ts); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function forWalk(id) { return id ? list().filter(function (x) { return x.walkId === id; }) : []; }
  function count(id) { return forWalk(id).length; }

  /* 1단계: 무엇이 달랐는지 고르기 */
  function open(walkId, fromEnd) {
    var wa = (typeof S !== 'undefined' && S && S.walkActive) || null;
    if (!walkId && wa) { if (!wa.id) { wa.id = uid(); save(); } walkId = wa.id; }
    ctx = { walkId: walkId || '', end: !!fromEnd, kind: '', d: '', detail: '', photo: '' };
    var live = !!(wa && wa.id === ctx.walkId);
    var h = '<div class="sheet-grab"></div><div class="sheet-head"><div class="t">산책 중 특이사항</div><button class="icon-btn" style="width:44px;height:44px" data-ws="cancel" aria-label="닫기">✕</button></div><div style="padding:0 18px 20px">' +
      '<p class="tiny muted" style="margin:0 0 10px;line-height:1.6">평소와 달랐던 점을 골라 주시길 바랍니다. 다음 화면에서 메모와 사진을 더할 수 있습니다.</p>';
    GROUPS.forEach(function (g) {
      h += '<div class="tiny" style="margin:12px 0 6px;color:var(--ink-3);font-weight:600">' + esc(g[0]) + '</div><div class="chip-wrap">' + g[1].map(function (x) {
        if (x.to) {   /* 이미 있는 대변·소변 기록 화면으로 */
          var act = live ? 'h-live-' + x.to : (ctx.end && ctx.walkId ? 'h-end-' + x.to : 'h-' + x.to + '-add');
          return '<button type="button" class="chip" data-act="' + act + '"' + (ctx.end && ctx.walkId ? ' data-v="' + esc(ctx.walkId) + '"' : '') + '>' + esc(x.k) + ' <span style="opacity:.6">›</span></button>';
        }
        return '<button type="button" class="chip" data-ws="kind" data-k="' + esc(x.k) + '">' + esc(x.k) + '</button>';
      }).join('') + '</div>';
      if (g[0] === '배변·배뇨') h += '<div class="tiny muted" style="margin-top:6px">› 표시는 대변·소변 기록 화면으로 이어집니다. 거기서 묽기·색·피 섞임을 고를 수 있습니다.</div>';
    });
    openSheet(h + '</div>');
  }

  /* 2단계: 자세히 → 메모 → 사진 → 저장 */
  function detail(k) {
    var x = kindOf(k); ctx.kind = k; ctx.d = x.d || ''; ctx.detail = ''; ctx.photo = '';
    var opts = x.d === 'leg' ? LEGS : x.d === 'part' ? PARTS : null;
    var h = '<div class="sheet-grab"></div><div class="sheet-head"><div class="t">' + esc(k) + '</div><button class="icon-btn" style="width:44px;height:44px" data-ws="cancel" aria-label="닫기">✕</button></div><div style="padding:0 18px 20px">';
    if (opts) h += '<div class="tiny" style="margin:4px 0 6px;color:var(--ink-3)">' + (x.d === 'leg' ? '어느 다리입니까' : '어느 부위입니까') + ' — 선택</div><div class="chip-wrap" id="wsOpts">' +
      opts.map(function (o) { return '<button type="button" class="chip" data-ws="opt" data-o="' + esc(o) + '" aria-pressed="false">' + esc(o) + '</button>'; }).join('') + '</div>';
    h += '<div class="field" style="margin-top:12px"><label for="wsNote">메모 — 선택</label><input class="input" id="wsNote" maxlength="120" placeholder="' + esc(x.ph || '예: 집에 돌아오는 길에 두 번 멈춤') + '"></div>' +
      '<div class="field" style="margin-top:12px"><label>사진 — 선택</label><input type="file" accept="image/*" id="wsPhoto" style="display:none">' +
      '<div class="row" style="gap:8px;align-items:center"><button type="button" class="btn btn-line btn-sm" data-ws="pick">사진 고르기</button><span class="tiny muted" id="wsPhotoMsg">사진은 줄여서 이 기록에만 붙입니다.</span></div><div id="wsPrev" style="margin-top:8px"></div></div>' +
      '<p class="tiny muted" style="margin:12px 0 0;line-height:1.6">참고용 기록입니다. 증상이 이어지거나 걱정되면 동물병원에 문의하시길 바랍니다.</p>' +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn btn-line" data-ws="back">이전</button><button class="btn btn-primary" style="flex:1" data-ws="save">저장</button></div></div>';
    openSheet(h);
    var f = document.getElementById('wsPhoto');
    if (f) f.onchange = function () {
      var file = f.files && f.files[0]; if (!file || typeof shrinkImage !== 'function') return;
      shrinkImage(file, function (data) {
        ctx.photo = data || '';
        var p = document.getElementById('wsPrev'); if (p) p.innerHTML = ctx.photo ? '<img src="' + ctx.photo + '" alt="" style="max-width:140px;max-height:140px;border-radius:12px;border:1px solid var(--line)">' : '';
        var m = document.getElementById('wsPhotoMsg'); if (m) m.textContent = ctx.photo ? '사진을 붙였습니다.' : '사진을 읽지 못했습니다.';
      });
    };
  }

  function backToEnd() {
    if (ctx.end && ctx.walkId) { window.__hEndBack = ctx.walkId; if (typeof window.PetHealthBack === 'function') { window.PetHealthBack(); return true; } }
    return false;
  }
  function saveRec() {
    var n = document.getElementById('wsNote');
    var rec = { id: uid(), ts: new Date().toISOString(), walkId: ctx.walkId || '', kind: ctx.kind, code: kindOf(ctx.kind).c || 'other', detail: ctx.detail || '', note: n ? n.value.trim().slice(0, 120) : '', photo: ctx.photo || '', by: '나' };
    list().push(rec); closeSheet(); save(); render(); toast('산책 중 특이사항을 기록했습니다');
    backToEnd();
  }
  function del(id) {
    var i = list().findIndex(function (x) { return x.id === id; }); if (i < 0) return;
    if (!confirm('이 기록을 지웁니까?')) return;
    list().splice(i, 1); save(); render(); toast('기록을 삭제했습니다');
  }

  /* 산책 기록 줄에 붙는 표시 */
  function tags(walkId) {
    var a = forWalk(walkId); if (!a.length) return '';
    /* 2026-11-23 대표 「이렇게 표시된 건 다 누르면 상세를 보여 줘야」: 딱지를 누르면 이 산책의 특이사항 목록 창 */
    return '<button type="button" class="tag a tag-btn" style="margin-left:4px;border:0;cursor:pointer;font:inherit" data-ws="show" data-w="' + esc(walkId) + '" aria-label="특이사항 ' + a.length + '건 자세히 보기">특이사항 ' + a.length + ' ›</button>';
  }
  var lastShow = '';
  function show(walkId) {
    lastShow = walkId;
    var a = forWalk(walkId).slice().sort(function (p, q) { return new Date(p.ts) - new Date(q.ts); });
    var h = '<div class="sheet-grab"></div><div class="sheet-head"><div class="t">산책 중 특이사항 ' + a.length + '건</div><button class="icon-btn" style="width:44px;height:44px" data-ws="cancel" aria-label="닫기">✕</button></div><div style="padding:0 18px 20px">'
      + (a.length ? a.map(function (x) {
        return '<div class="act-row" style="padding:10px 0;align-items:flex-start">' + (x.photo ? '<img src="' + x.photo + '" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:12px;border:1px solid var(--line)">' : '')
          + '<div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700">' + esc(x.kind) + (x.detail ? ' <span class="tag n" style="margin-left:4px">' + esc(x.detail) + '</span>' : '') + '</div>'
          + '<div class="tiny" style="color:var(--ink-3);margin-top:3px">' + when(x.ts) + (x.by ? ' · ' + esc(x.by) : '') + '</div>'
          + (x.note ? '<div style="font-size:13px;margin-top:4px;line-height:1.5">' + esc(x.note) + '</div>' : '') + '</div>'
          + '<button class="wk-btn del" data-ws="del" data-id="' + esc(x.id) + '" aria-label="삭제">✕</button></div>';
      }).join('') : '<p class="tiny muted">이 산책에 남긴 특이사항이 없습니다.</p>')
      + '<button class="btn btn-line btn-block" style="margin-top:12px" data-ws="add-walk" data-w="' + esc(walkId) + '">특이사항 더 기록하기</button></div>';
    openSheet(h);
  }
  /* 산책 종료 창에 들어가는 칸 */
  function endField(walkId) {
    var a = forWalk(walkId);
    return '<div class="field" style="margin-top:12px" data-ds-new="2026-11-17"><label>산책 중 특이사항 — 선택</label><div class="chip-wrap"><button class="chip" data-ws="open-end" data-w="' + esc(walkId) + '">특이사항 기록하기</button></div>' +
      (a.length ? '<div class="tiny" style="margin-top:8px;color:var(--green)">이번 산책에 기록했습니다: ' + esc(a.map(function (x) { return x.kind + (x.detail ? '(' + x.detail + ')' : ''); }).join(' · ')) + '</div>'
        : '<div class="tiny muted" style="margin-top:6px">다리를 절거나, 평소보다 처지거나, 걷는 모습이 달랐다면 남겨 두시길 바랍니다. 쌓이면 변화를 볼 수 있습니다.</div>') + '</div>';
  }
  /* 활동 화면의 히스토리 카드: 최근 90일 */
  function card() {
    var from = Date.now() - 90 * 864e5, a = list().filter(function (x) { return new Date(x.ts).getTime() >= from; }).sort(function (p, q) { return new Date(q.ts) - new Date(p.ts); });
    var h = '<div class="sec-head" data-ds-new="2026-11-17"><h2 data-fold-label="특이사항">산책 중 특이사항</h2><span class="rule"></span><span class="side">최근 90일 <b>' + a.length + '</b></span></div><div class="card card-pad">';
    if (!a.length) return h + '<p class="tiny muted" style="margin:0 0 10px;line-height:1.6">산책하다가 평소와 다른 점을 보면 남겨 두시길 바랍니다. 기록이 쌓이면 어떤 점이 얼마나 자주 보였는지 여기에서 볼 수 있습니다.</p><button class="btn btn-line btn-sm" data-ws="open">특이사항 기록하기</button></div>';
    var cnt = {}, order = []; a.forEach(function (x) { if (!cnt[x.kind]) { cnt[x.kind] = 0; order.push(x.kind); } cnt[x.kind]++; });
    order.sort(function (p, q) { return cnt[q] - cnt[p]; }); var mx = cnt[order[0]] || 1;
    h += order.slice(0, 6).map(function (k) {
      return '<div style="display:flex;align-items:center;gap:10px;margin:6px 0"><span style="flex:0 0 42%;font-size:12.5px">' + esc(k) + '</span><span style="flex:1;height:8px;border-radius:999px;background:var(--mint-2);overflow:hidden"><i style="display:block;height:100%;width:' + Math.round(cnt[k] / mx * 100) + '%;background:var(--green);border-radius:999px"></i></span><b class="mono" style="font-size:12px;min-width:22px;text-align:right">' + cnt[k] + '</b></div>';
    }).join('');
    h += '<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:6px">' + a.slice(0, 8).map(function (x) {
      return '<div class="act-row" style="padding:9px 0;align-items:flex-start">' + (x.photo ? '<img src="' + x.photo + '" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:10px;border:1px solid var(--line)">' : '') +
        '<div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600">' + esc(x.kind) + (x.detail ? ' <span class="tag n" style="margin-left:4px">' + esc(x.detail) + '</span>' : '') + '</div>' +
        '<div class="tiny" style="color:var(--ink-3);margin-top:2px">' + when(x.ts) + (x.note ? ' · ' + esc(x.note) : '') + '</div></div>' +
        '<button class="wk-btn del" data-ws="del" data-id="' + esc(x.id) + '" title="삭제">✕</button></div>';
    }).join('') + '</div>';
    h += '<p class="tiny muted" style="margin:10px 0 0;line-height:1.6">참고용 기록입니다. 같은 점이 여러 번 보이면 날짜와 함께 동물병원에 보여 주시길 바랍니다.</p>' +
      '<button class="btn btn-line btn-sm" style="margin-top:10px" data-ws="open">특이사항 기록하기</button></div>';
    return h;
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-ws]') : null; if (!el) return;
    var a = el.getAttribute('data-ws');
    if (a === 'open') { e.preventDefault(); open('', false); }
    else if (a === 'show') { e.preventDefault(); e.stopPropagation(); show(el.getAttribute('data-w')); }
    else if (a === 'add-walk') { e.preventDefault(); open(el.getAttribute('data-w'), false); }
    else if (a === 'open-end') {   /* 산책 종료 창에서: 적어 둔 몸무게·메모를 지키고 돌아옵니다 */
      e.preventDefault();
      var kg = document.getElementById('hwKg'), nt = document.getElementById('hwNote'), w = (S.walks || []).filter(function (x) { return x.id === el.getAttribute('data-w'); })[0];
      window.__hEndKg = kg ? kg.value : '';
      if (w && nt) { w.note = nt.value.trim() || w.note || ''; save(); }
      open(el.getAttribute('data-w'), true);
    }
    else if (a === 'kind') { e.preventDefault(); detail(el.getAttribute('data-k')); }
    else if (a === 'opt') {
      e.preventDefault(); var on = ctx.detail === el.getAttribute('data-o'); ctx.detail = on ? '' : el.getAttribute('data-o');
      [].forEach.call(document.querySelectorAll('#wsOpts .chip'), function (c) { var s = c.getAttribute('data-o') === ctx.detail; c.classList.toggle('on', s); c.setAttribute('aria-pressed', String(s)); });
    }
    else if (a === 'pick') { e.preventDefault(); var f = document.getElementById('wsPhoto'); if (f) f.click(); }
    else if (a === 'back') { e.preventDefault(); open(ctx.walkId, ctx.end); }
    else if (a === 'save') { e.preventDefault(); saveRec(); }
    else if (a === 'cancel') { e.preventDefault(); closeSheet(); backToEnd(); }
    else if (a === 'del') { e.preventDefault(); var inSheet = !!el.closest('.sheet'); del(el.getAttribute('data-id')); if (inSheet && lastShow) show(lastShow); }
  });

  window.PetWalkSigns = { open: open, tags: tags, endField: endField, card: card, count: count, _groups: GROUPS };
})();
