/* DATASMITH 공방 (v3.19.0, 2026-11-14 대표 지시)
   · 장인의 작업 공간을 픽셀 그림으로 꾸미는 홈. 금고·반려동물 집·이력서 책상·운동 기구·우편함·계산대를 누르면 그 서비스로 바로 갑니다(A·P·C·W·E·B).
   · 추구미(장인 테마) 12가지, 아이템은 크레딧으로 사고(서버 ds_ws_buy), 슈퍼어드민 전용 아이템은 최고관리자에게만(ds_ws_admin_claim).
   · 이웃 공방 놀러 가기(?v=공개 번호) · 방명록 · 선물. 공개는 내가 켤 때만(기본 켬, 언제든 끔).
   · 서버 함수가 아직 없으면(운영 SQL 실행 전) 안내만 보여 줍니다. 이용자 기록(가계부 등)은 건드리지 않습니다. */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var CONSENT = '2026-11-21', NEW = '2026-11-14';
  var C, E;
  var URLS = { asset: '/asset/', pet: '/pet/', cv: '/cv/#/admin', workout: '/workout/', envelope: '/envelope/', business: '/business/', cal: '/?cal=1', community: '/community/', memo: '/diary/?tab=memo', diary: '/diary/' };
  var SVCN = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익', pc: '내 컴퓨터', cal: '캘린더', community: '커뮤니티', memo: '메모판', diary: 'D/ARY' };
  /* 데이터스미스 장인 같은 슈퍼어드민 전용 추구미는 대표에게만 보입니다 */
  function THL() { return C.THEMES.filter(function (t) { return !t.a || (S.me && S.me.admin); }); }
  var S = { sb: null, me: null, lay: null, av: null, tab: 'mine', cat: 'floor', th: '', pick: null, sel: -1, moving: false, dirty: false, visit: null, stage: null, avk: 'hair', shop: 'theme' };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return (+n || 0).toLocaleString('ko-KR'); }
  function toast(t, err) { var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.className = err ? 'err' : ''; e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, err ? 4500 : 2400); }
  function rpc(fn, a) { return Promise.resolve(S.sb.rpc(fn, a || {})).then(function (r) { if (r && r.error) throw r.error; return r ? r.data : null; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function q(k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } }
  function D(k) { return C.BY[k]; }
  function free(d) { return d && !d.a && !d.p; }
  function owns(k) { var d = D(k); if (!d) return false; if (d.a) return !!S.me.admin; if (!d.p) return true; return (S.me.owned[k] | 0) > 0; }
  function cap(k) { var d = D(k); if (!d) return 0; if (d.c === 'floor' && ((d.a && S.me.admin) || (!d.a && !d.p))) return 99; if (d.a) return S.me.admin ? 4 : 0; if (!d.p) return 4; return S.me.owned[k] | 0; }
  function flUsed(k, skip) { var n = 0; S.lay.fl.forEach(function (x, i) { if (x === k && i !== skip) n++; }); return n; }
  function placed(k) { return S.lay.it.filter(function (it) { return it[0] === k; }).length; }
  function avKey(kind, v) { return v === 'crown' || v === 'robe' ? 'ad_' + v : 'av_' + kind + '_' + v; }
  function avVal(k) { return k.replace(/^av_[a-z]+_|^ad_/, ''); }
  function why(r) {
    var m = { floor: '바닥 칸이 모자랍니다' + (r && r.need ? ' (' + r.need + '칸 필요)' : '') + '. 상점에서 칸을 더 구매하시길 바랍니다', consent: '안내를 확인해 주시길 바랍니다', credits: '크레딧이 부족합니다', already: '이미 가지고 있습니다', not_owned: '가지고 있지 않은 아이템이 있습니다', svc: '서비스 물건 여섯 가지는 꼭 하나씩 있어야 합니다', pets: '반려동물은 여섯까지 둘 수 있습니다', limit: '오늘은 더 할 수 없습니다. 내일 다시 해 주시길 바랍니다', private: '공개되지 않은 공방입니다', closed: '이 공방은 방명록을 받지 않습니다', max: '더 가질 수 없습니다', self: '내 공방에는 할 수 없습니다', item: '이 아이템은 구매할 수 없습니다', length: '1~200자로 적어 주시길 바랍니다' };
    return (r && m[r.why]) || '저장하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다';
  }
  function modal(html, bind) {
    var ov = document.createElement('div'); ov.className = 'ws-modal'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div>' + html + '</div>'; document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener('keydown', k, true); }
    function k(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', k, true);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-x=close]')) close(); });
    if (bind) bind(ov, close); return close;
  }
  function credits() { return '<span class="ws-cred" title="쓸 수 있는 크레딧"><i aria-hidden="true"></i>' + num(S.me.credits) + ' 크레딧</span>'; }

  /* ---------- 처음: 추구미 고르고 공방 열기 ---------- */
  function viewSetup() {
    var th = S.th || 'wood';
    $('app').innerHTML = '<div class="ws-top"><h1>나만의 공방 열기</h1>' + credits() + '</div>'
      + '<p class="ws-sub">DATASMITH 의 철학은 「내 일상 기록의 장인은 나」입니다. 어떤 장인의 작업실을 꾸미고 싶으신가요?</p>'
      + '<div class="ws-th" id="ws-th">' + THL().map(function (t) { return '<button type="button" data-th="' + t.k + '" aria-pressed="' + (t.k === th) + '"><img alt="" src="' + E.thumb('th_' + t.k + '_0') + '"><span><b>' + esc(t.n) + '</b><small>' + esc(t.d) + '</small></span></button>'; }).join('') + '</div>'
      + '<div class="ws-sec"><h2>공방 이름 (선택)</h2><input class="ws-in" id="ws-nm" maxlength="20" placeholder="예: 하늘빛 공방"></div>'
      + '<div class="ws-sec"><label class="ws-sw"><input type="checkbox" id="ws-pub" checked> 이웃이 내 공방에 놀러 올 수 있게 공개하기</label></div>'
      + '<div class="ws-sec"><h2>저장되는 것</h2><p class="ws-note">· 공방 이름·추구미·꾸민 배치·아바타 모습, 구매하거나 받은 아이템, 방명록과 선물 기록을 저장합니다.<br>· 공개를 켜 두면 로그인한 다른 회원이 내 공방(이름·배치·아바타·커뮤니티 별명)을 보고 방명록과 선물을 남길 수 있습니다. 공개는 언제든 끌 수 있습니다.<br>· 아이템은 무상으로 받은 크레딧으로만 구매합니다. 구매한 아이템은 환불·현금으로 바꾸기·다른 계정으로 옮기기가 되지 않습니다(선물은 됩니다).<br>· 가계부·반려동물 같은 서비스 기록은 공방에 보이지 않습니다.</p>'
      + '<label class="ws-sw"><input type="checkbox" id="ws-ok"> 위 내용을 확인했습니다</label></div>'
      + '<div class="ws-bar" style="position:static"><span class="grow">공방은 나중에 언제든 다시 꾸밀 수 있습니다.</span><button type="button" class="btn pri" id="ws-open">공방 열기</button></div>';
    $('ws-th').addEventListener('click', function (e) { var b = e.target.closest('[data-th]'); if (!b) return; S.th = b.getAttribute('data-th'); this.querySelectorAll('[data-th]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); });
    $('ws-open').addEventListener('click', function () {
      if (!$('ws-ok').checked) return toast('저장되는 것을 확인하고 체크해 주시길 바랍니다', true);
      var nm = $('ws-nm').value.trim(); if (nm && window.DS_GUARD) { var g = DS_GUARD.screen([nm]); if (!g.ok || (DS_GUARD.hasMore && DS_GUARD.hasMore(nm))) return toast(g.message || DS_GUARD.MSG_BAD, true); }
      var t = S.th || 'wood', lay = C.defaultLayout(t), av = C.defaultAvatar(t);
      this.disabled = true;
      var pset = { consent: CONSENT, name: nm || null, theme: t, mode: 'ws', is_public: $('ws-pub').checked, guest_on: true };
      rpc('ds_ws_save', { p_layout: lay, p_avatar: av, p_set: pset }).then(function (r) {
        /* 서버에 기본 세트가 아직 없으면(운영 SQL 1150 전) 무료 물건만으로 엽니다 */
        if (r && !r.ok && (r.why === 'not_owned' || r.why === 'floor')) return rpc('ds_ws_save', { p_layout: C.basicLayout(t), p_avatar: Object.assign({}, C.DEFAULT_AV), p_set: pset });
        return r;
      }).then(function (r) {
        if (!r || !r.ok) { $('ws-open').disabled = false; return toast(why(r), true); }
        try { localStorage.setItem('ds.ws.mode', 'ws'); } catch (e) {}
        /* 처음 연 분은 바로 아바타 꾸미기로 안내합니다(대표 지시 2026-11-14) */
        toast('공방을 열었습니다. 이제 내 아바타를 꾸며 보시길 바랍니다'); return load().then(function () { S.first = true; S.tab = 'avatar'; render(); });
      }).catch(function () { $('ws-open').disabled = false; toast('공방을 열지 못했습니다', true); });
    });
  }

  /* ---------- 틀: 위 · 무대 · 탭 · 본문 ---------- */
  var TABS = [['mine', '내 공방'], ['edit', '꾸미기'], ['avatar', '아바타'], ['shop', '상점'], ['guest', '방명록'], ['explore', '둘러보기'], ['rank', '랭킹']];
  function render() {
    if (S.visit) return viewVisit();
    var p = S.me.profile; if (!p || !p.layout) return viewSetup();
    var th = C.THEMES.filter(function (t) { return t.k === p.theme; })[0];
    $('app').innerHTML = '<div class="ws-top"><h1>' + esc(p.name || '나의 공방') + '</h1>' + credits() + '</div>'
      + '<p class="ws-sub">' + esc(th ? th.n + ' · ' + th.d : '장인의 공방') + (p.is_public ? ' · 이웃에게 공개' : ' · 나만 보기') + '</p>'
      + '<div class="ws-stage" id="ws-stage"><canvas aria-label="내 공방 그림 — 물건을 누르면 그 서비스로 갑니다"></canvas><div class="ws-lbls" id="ws-lbls"></div></div>'
      + socialLine(S.me.social, true)
      + '<div id="ws-play" data-ds-new="2026-11-14"></div>'
      + '<div class="ws-tabs" role="tablist" id="ws-tabs">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" aria-pressed="' + (S.tab === t[0]) + '"' + (t[0] === 'rank' ? ' data-ds-new="2026-11-14"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>'
      + '<div id="ws-body"></div>';
    $('ws-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; go(b.getAttribute('data-tab')); });
    stageInit($('ws-stage').querySelector('canvas'), S.lay, S.av, S.tab === 'edit');
    bindSocial();
    body();
  }
  function go(t) {
    if (S.tab === 'edit' && t !== 'edit' && S.dirty) { if (!confirm('꾸민 것을 저장하지 않았습니다. 저장하지 않고 나가시겠습니까?')) return; S.lay = clone(S.me.profile.layout); S.av = clone(S.me.profile.avatar || C.DEFAULT_AV); S.dirty = false; S.stage.set(S.lay, S.av); }
    if (S.tab === 'avatar' && t !== 'avatar' && S.dirty) { S.av = clone(S.me.profile.avatar || C.DEFAULT_AV); S.dirty = false; S.stage.setAvatar(S.av); }
    S.tab = t; S.pick = null; S.sel = -1; S.moving = false; S.lsel = '';
    $('ws-tabs').querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tab') === t)); });
    S.stage.setEdit(t === 'edit'); S.stage.setGrid(t === 'edit'); S.stage.select(-1); S.stage.setGhost(null);
    editHint(t === 'edit');
    var pl = $('ws-play'); if (pl) pl.hidden = t !== 'mine';
    body(); labels();
  }
  function stageInit(cv, lay, av, edit) {
    if (S.stage) S.stage.stop();
    if (C.ensureFx) C.ensureFx(lay);
    var st = new E.Stage(cv, { edit: edit, maxW: 680, hover: function (h) { hover(h); } });
    S.stage = st; st.set(lay, av); st.setGrid(edit); st.start();
    if (!S.visit) loadLock().then(function (lk) { if (S.stage === st && lk.length) { st.setLocked(lk); labels(); } });
    if (!S.visit) st.onHold(hold, dragMove, dragDrop);
    if (edit && !S.visit) setTimeout(function () { if (S.tab === 'edit') editHint(true); }, 400);
    st.onTap(tap); st.onRender(function () { if (!labels.t) labels.t = setTimeout(function () { labels.t = 0; labels(); }, 30); });
    labels();
    /* 함께 놀기(ws-play.js): 내 공방(「내 공방」 탭)과 이웃 공방에서 */
    if (S.play) { try { S.play.detach(); } catch (e) {} S.play = null; }
    var pbox = $('ws-play');
    if (!edit && pbox && window.WS_PLAY) {
      var mine = !S.visit, pubId = mine ? S.me.profile.pub : S.visit.pub;
      S.play = WS_PLAY.attach({ sb: S.sb, stage: st, stageBox: $('ws-stage'), panel: pbox, pub: (mine && !S.me.profile.is_public) ? null : pubId, owner: mine,
        nick: (S.me && (S.me.nick || (S.me.profile && S.me.profile.name))) || '이웃', av: mine ? av : (S.me && S.me.profile && S.me.profile.avatar) || C.DEFAULT_AV,
        status: mine ? S.me.profile.status : null, ownerStatus: S.visit ? S.visit.status : null, toast: toast });
      pbox.hidden = mine && S.tab !== 'mine';
    }
  }
  /* 방문·하트·한마디 줄 */
  function socialLine(x, mine) {
    x = x || {};
    return '<div class="ws-soc" id="ws-soc"><span>오늘 방문 <b>' + num(x.today || 0) + '</b></span><span>전체 <b>' + num(x.visits || 0) + '</b></span>'
      + (mine ? '<span>하트 <b>' + num(x.hearts || 0) + '</b></span>' : '<button type="button" class="ws-heart" id="ws-heart" aria-pressed="' + !!x.hearted + '">' + (x.hearted ? '♥' : '♡') + ' 하트 <b>' + num(x.hearts || 0) + '</b></button><button type="button" class="btn" id="ws-nb" aria-pressed="' + !!x.neighbor + '">' + (x.neighbor ? '이웃 끊기' : '이웃 맺기') + '</button>')
      + '<button type="button" class="ttl" id="ws-ttl" title="칭호 보기">' + esc(titleName(x)) + (x.titles_n ? ' · 칭호 ' + x.titles_n : '') + '</button><button type="button" class="btn" id="ws-photo">사진으로 저장</button></div>';
  }
  /* 칭호: 지금 모습에서 가장 높은 것 */
  var TITLES = [['visits', 100, '이웃이 찾는 명소'], ['hearts', 30, '하트 부자 공방'], ['owned_n', 120, '명품 수집가'], ['guest_n', 20, '방명록 부자'], ['hearts', 10, '인기 공방'], ['owned_n', 60, '꾸밈 수집가'], ['visits', 20, '손님 맞이 공방'], ['owned_n', 25, '부지런한 장인']];
  /* 운영자 전용 칭호(sql/1157): 슈퍼어드민만 고를 수 있고, 일반 회원의 칭호 목록에는 나오지 않습니다(고른 칭호 이름만 이웃에게 보임) */
  var ADM_T = 'x_admin', ADM_N = 'DATASMITH ADMIN TEAM';
  function titleName(x) { var T = window.WS_TITLES; if (x && x.title === ADM_T) return ADM_N; if (x && x.title && T && T.BY[x.title]) return T.BY[x.title].n; return title(x); }
  function title(x) { for (var i = 0; i < TITLES.length; i++) { var t = TITLES[i]; if ((x[t[0]] || 0) >= t[1]) return t[2]; } return '새내기 장인'; }
  /* 기록 칭호 100가지(ws-titles.js, sql/1153) */
  var TS = null;
  function titlesSync(quiet) {
    return rpc('ds_titles_sync').then(function (r) { if (!r) return; TS = r; if (!quiet && r['new'] && r['new'].length) toast('새 칭호를 얻었습니다 — ' + r['new'].map(function (x) { return x.n; }).join(', ')); return r; }).catch(function () { return null; });
  }
  function tierCls(t) { return 'tr' + (t || 1); }
  function titleGrid(owned, stats, pick, mine) {
    var T = window.WS_TITLES; if (!T) return '';
    var n = Object.keys(owned || {}).length;
    var adm = mine && S.me && S.me.admin ? '<div class="tl tl-adm"><button type="button" class="tt tr5 on' + (pick === ADM_T ? ' cur' : '') + '" data-pick="' + ADM_T + '" title="' + ADM_N + '"><span class="st">운영자 전용</span><b>' + ADM_N + '</b><small>슈퍼어드민만 보이고 고를 수 있습니다</small></button></div>' : '';
    return adm + T.GROUPS.map(function (g) {
      var ks = T.LIST.filter(function (t) { return t.g === g; }); if (!ks.length) return '';
      return '<details class="tl-d"><summary class="tl-g">' + esc(g) + ' <small>' + ks.filter(function (t) { return owned[t.k]; }).length + '/' + ks.length + '</small></summary><div class="tl">' + ks.map(function (t) {
        var on = !!owned[t.k], pg = '';
        if (!on && stats && stats[t.st] != null) pg = '<i class="pg"><b style="width:' + Math.max(0, Math.min(100, Math.round(stats[t.st] / t.t * 100))) + '%"></b></i>';
        return '<button type="button" class="tt ' + tierCls(t.tier) + (on ? ' on' : '') + (pick === t.k ? ' cur' : '') + '"' + (mine && on ? ' data-pick="' + t.k + '"' : ' tabindex="-1"') + ' title="' + esc(t.n) + '"><span class="st" aria-label="어려움 ' + t.tier + '">' + new Array(t.tier + 1).join('★') + '</span><b>' + esc(t.n) + '</b><small>' + esc(cond(t)) + '</small>' + pg + '</button>';
      }).join('') + '</div></details>';
    }).join('');
  }
  function cond(t) {
    var M = { total: '모든 서비스 기록', svc1: '기록 1개 이상인 서비스', svc10: '기록 10개를 넘긴 서비스', svc100: '기록 100개를 넘긴 서비스', rec_days: '기록한 날', rec_streak: '연속으로 기록한 날', combo_days: '하루 세 곳에 기록한 날', all6: '하루 여섯 곳에 기록한 날', att_days: '공방 출석', att_streak: '연속 출석', owned: '모은 꾸밈', hearts: '받은 하트', visits: '받은 방문', followers: '나를 이웃으로 맺은 사람', guest: '받은 방명록', hearts_given: '누른 하트', neighbors_given: '맺은 이웃', visited: '들른 공방', ws_open: '공방 열기', status: '오늘의 한마디 올리기' };
    if (t.st.indexOf('svc_') === 0) return t.g + ' 기록 ' + num(t.t) + '개';
    var u = /days|streak|att/.test(t.st) ? '일' : /svc1|svc10|svc100|visited/.test(t.st) ? '곳' : /followers/.test(t.st) ? '명' : /ws_open|status/.test(t.st) ? '' : '개';
    return M[t.st] + (u || t.t > 1 ? ' ' + num(t.t) + u : '');
  }
  function titlesOf(pub) {
    rpc('ds_titles_of', { p_pub: pub }).then(function (r) {
      if (!r || !r.ok) return toast('칭호를 볼 수 없습니다', true);
      var n = Object.keys(r.owned || {}).length, T = window.WS_TITLES;
      modal('<h3>' + esc(r.owner) + '님의 칭호 <small>' + n + '/' + (T ? T.LIST.length : 100) + '</small></h3><div style="max-height:62vh;overflow:auto">' + titleGrid(r.owned || {}, null, r.pick, false) + '</div><div class="row"><button type="button" class="btn" data-x="close">닫기</button></div>', function () {});
    }).catch(function () { toast('불러오지 못했습니다', true); });
  }
  function photo() {
    if (!S.stage) return; var src = S.stage.png(4), c = document.createElement('canvas'), pad = 40; c.width = src.width + pad * 2; c.height = src.height + pad * 2 + 60;
    var g = c.getContext('2d'), cs = getComputedStyle(document.body), bgc = cs.getPropertyValue('--surf') || cs.backgroundColor, ink = cs.getPropertyValue('--ink') || cs.color;
    g.fillStyle = bgc.trim() || cs.backgroundColor; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.drawImage(src, pad, pad);
    g.fillStyle = ink.trim() || cs.color; g.font = '700 34px Pretendard, system-ui, sans-serif'; g.textAlign = 'center';
    var nm = S.visit ? (S.visit.name || S.visit.owner + '님의 공방') : (S.me.profile.name || '나의 공방'); g.fillText(nm + ' · DATASMITH 공방', c.width / 2, c.height - 40);
    c.toBlob(function (b) {
      if (!b) return; var f = null; try { f = new File([b], 'datasmith-workshop.png', { type: 'image/png' }); } catch (e) {}
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: nm }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'datasmith-workshop.png'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    }, 'image/png');
  }
  function bindSocial() {
    var tb = $('ws-ttl'); if (tb) tb.onclick = function () { if (S.visit) return titlesOf(S.visit.pub); S.tab = 'mine'; go('mine'); setTimeout(function () { var t = $('ws-titles'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); };
    var ph = $('ws-photo'); if (ph) ph.onclick = photo;
    var ht = $('ws-heart'); if (ht) ht.onclick = function () { ht.disabled = true; rpc('ds_ws_heart', { p_pub: S.visit.pub }).then(function (r) { ht.disabled = false; if (!r || !r.ok) return toast(why(r), true); S.visit.hearted = r.on; S.visit.hearts = r.hearts; $('ws-soc').outerHTML = socialLine(S.visit, false); bindSocial(); if (r.on) { S.stage.emote(S.play ? 'me' : 'av', 'heart'); toast('하트를 보냈습니다'); } }).catch(function () { ht.disabled = false; toast('보내지 못했습니다', true); }); };
    var nb = $('ws-nb'); if (nb) nb.onclick = function () { nb.disabled = true; rpc('ds_ws_neighbor', { p_pub: S.visit.pub }).then(function (r) { nb.disabled = false; if (!r || !r.ok) return toast(why(r), true); S.visit.neighbor = r.on; $('ws-soc').outerHTML = socialLine(S.visit, false); bindSocial(); toast(r.on ? '이웃이 되었습니다. 「둘러보기 → 내 이웃」에서 바로 찾아갈 수 있습니다' : '이웃을 끊었습니다'); }).catch(function () { nb.disabled = false; toast('바꾸지 못했습니다', true); }); };
  }
  /* 이름표는 한 번만 만들고 자리만 옮깁니다 — iPhone 은 손가락이 닿은 사이 단추가 새로 그려지면 그 누름을 무시합니다 */
  var DOT = { asset: '#8FBFE3', pet: '#7FD1B9', cv: '#C0CE7A', workout: '#F0A58F', envelope: '#D79AAE', business: '#E8B04B', cal: '#C3B4F2', community: '#C3B4F2', diary: '#C3B4F2', pc: '#C3B4F2', memo: '#F7E08A' };
  function lpick(k) { if (S.tab === 'edit') return; if (S.lsel === k) { S.lsel = ''; labels(); return openSvc(k); } S.lsel = k; labels(); }
  function labels() {
    var box = $('ws-lbls'); if (!box || !S.stage) return;
    /* 꾸미기 화면에서도 이름표를 보여 줍니다(누르기는 막음) — 추천 배치에서 이름표가 겹치는지 바로 보이게(대표 지시 2026-11-14) */
    var ed = S.tab === 'edit'; box.classList.toggle('ed', ed);
    var a = S.stage.anchors(), cv = $('ws-stage').querySelector('canvas'), off = cv.offsetLeft;
    var sig = (ed ? 'e' : '') + (S.lsel || '') + a.map(function (x) { return x.s + (x.off ? '0' : '1'); }).join(',');
    if (box._sig !== sig || box.children.length !== a.length) {
      box._sig = sig;
      /* 이름표 대신 색 점(대표 지시 2026-11-15 B안 — 홈과 같은 방식): 누르면 이름 말풍선, 한 번 더 누르면 열림 */
      box.innerHTML = a.map(function (x) { var off2 = x.off && !S.visit; return '<button type="button" class="ws-lbl' + (off2 ? ' off' : '') + '" data-pick="' + x.s + '" aria-pressed="' + (S.lsel === x.s) + '" aria-label="' + esc(SVCN[x.s]) + (off2 ? ' — 지금 플랜에서 쓸 수 없습니다' : '') + '" style="--c:' + (DOT[x.s] || 'var(--ink)') + '"><i aria-hidden="true"></i><em aria-hidden="true">' + esc(SVCN[x.s] || '') + '</em></button>'; }).join('')
        + (S.lsel && !ed ? '<button type="button" class="ws-tip" data-svc="' + S.lsel + '"><b>' + esc(SVCN[S.lsel] || '') + '</b><small>' + (S.visit ? '이웃 공방의 물건입니다' : a.some(function (x) { return x.s === S.lsel && x.off; }) ? '지금 플랜에서 쓸 수 없습니다' : '한 번 더 누르면 열립니다') + '</small></button>' : '');
      box.onclick = function (e) { var b = e.target.closest('[data-svc]'); if (b) { var k = b.getAttribute('data-svc'); S.lsel = ''; labels(); return openSvc(k); } var d = e.target.closest('[data-pick]'); if (d) lpick(d.getAttribute('data-pick')); };
    }
    var bs = box.children;
    for (var i = 0; i < a.length; i++) { var l = (a[i].x + off).toFixed(0) + 'px', t = (a[i].y + cv.offsetTop + 8).toFixed(0) + 'px'; if (bs[i].style.left !== l) bs[i].style.left = l; if (bs[i].style.top !== t) bs[i].style.top = t;
      if (a[i].s === S.lsel && bs[a.length]) { var tp = bs[a.length]; tp.style.left = l; tp.style.top = t; tp.style.marginLeft = '0px'; var br = $('ws-stage').getBoundingClientRect(), tr = tp.getBoundingClientRect(), dx = 0; if (tr.right > br.right - 6) dx = br.right - 6 - tr.right; if (tr.left + dx < br.left + 6) dx = br.left + 6 - tr.left; if (dx) tp.style.marginLeft = dx.toFixed(0) + 'px'; } }
  }
  /* 이 계정이 쓸 수 없는 서비스(플랜·관리자 중지)는 회색으로 두고 누르지 못하게 합니다 — 홈 목록과 같은 기준 */
  var LOCK = null;
  function loadLock() {
    if (LOCK) return Promise.resolve(LOCK);
    return Promise.resolve(S.sb.rpc('my_service_access')).then(function (r) {
      if (!r || r.error || !Array.isArray(r.data)) return (LOCK = []);
      var acc = {}; r.data.forEach(function (x) { if (x && x.service_key) acc[x.service_key] = x.allowed; });
      if (acc.workout === undefined) acc.workout = true;
      var lk = Object.keys(SVCN).filter(function (k) { return acc[k] === false; });
      if (lk.indexOf('business') < 0) return (LOCK = lk);
      return Promise.resolve(S.sb.rpc('biz_is_member')).then(function (x) { if (x && x.data === true) lk.splice(lk.indexOf('business'), 1); return (LOCK = lk); }, function () { return (LOCK = lk); });
    }, function () { return (LOCK = []); });
  }
  function openSvc(s) { if (s === 'pc') return S.visit ? toast('이웃 공방의 컴퓨터입니다') : myPC(); if (S.visit) return toast('이웃 공방의 ' + SVCN[s] + ' 물건입니다'); if (LOCK && LOCK.indexOf(s) >= 0) return toast(SVCN[s] + '은(는) 지금 플랜에서 쓸 수 없습니다'); location.href = URLS[s]; }
  /* 내 컴퓨터: 미니게임 모음(대표 지시 2026-11-14) */
  function myPC() {
    modal('<h3>내 컴퓨터</h3><p class="ws-note">공방에서 즐길 수 있는 작은 놀이를 모아 두었습니다.</p><div class="ws-pc">'
      + '<button type="button" data-pc="star"><b>별 줍기</b><small>내 공방에 떨어지는 별을 주워 점수를 냅니다. 이웃이 와 있으면 함께 겨룹니다.</small></button>'
      + '<a href="/pet/everwalk/"><b>Everwalk</b><small>들판을 걸으며 먼저 떠난 반려동물과 다시 만나는 공간입니다.</small></a></div><div class="row"><button type="button" class="btn" data-x="close">닫기</button></div>',
      function (ov, close) { ov.addEventListener('click', function (e) { var b = e.target.closest('[data-pc]'); if (!b) return; close(); var g = $('wsp-game'); if (S.tab !== 'mine') go('mine'); setTimeout(function () { var g2 = $('wsp-game'); if (g2) g2.click(); }, 300); }); });
  }
  function tap(h) {
    if (S.tab !== 'edit') {
      if (!h) return;
      if (h.type === 'avatar') { if (!S.visit) go('avatar'); else { var vs = $('ws-vit'); if (vs) { vs.closest('.ws-sec').scrollIntoView({ behavior: 'smooth', block: 'start' }); toast(S.visit.owner + '님이 쓴 물건과 옷입니다'); } else toast(S.visit.owner + '님의 아바타입니다'); } return; }
      if (h.type === 'item' && h.d) { if (S.visit && !h.d.s && h.d.p && !h.d.a) return visitBuy(h.d.k); if (h.d.s) return lpick(h.d.s); if (h.d.walk) return S.visit ? toast('이웃 공방의 ' + h.d.n + '입니다') : lpick('pet'); toast(h.d.n); return; }
      if (S.lsel) { S.lsel = ''; labels(); }
      if (h.type === 'player') return;
      if (h.type === 'tile') { if (S.play) S.play.walk(h.x, h.y); else if (S.stage.walkTo) S.stage.walkTo(h.x, h.y); }   /* 빈 칸을 누르면 아바타가 걸어감 */
      return;
    }
    editTap(h);
  }

  /* 꾸미기에 들어오면 공방 위에 「꾹 눌러 옮기기」 안내를 잠깐 띄웁니다(대표 지시 2026-11-15). 물건을 처음 옮기면 이 기기에서는 더 띄우지 않습니다 */
  function editHint(on) {
    var st = $('ws-stage'), h = $('ws-ehint'); if (h) h.remove(); if (!on || !st) return;
    var n = 0; try { n = +localStorage.getItem('ds.ws.ehint') || 0; } catch (e) {} if (n >= 99) return;
    h = document.createElement('div'); h.id = 'ws-ehint'; h.setAttribute('role', 'status'); h.setAttribute('data-ds-new', '2026-11-15');
    h.innerHTML = '<b>물건을 꾹 누른 채 끌면 옮길 수 있습니다</b><span>원하는 칸에서 손을 떼면 그 자리에 놓입니다</span>';
    st.appendChild(h); clearTimeout(editHint.t); editHint.t = setTimeout(function () { var x = $('ws-ehint'); if (x) x.classList.add('out'); setTimeout(function () { var y = $('ws-ehint'); if (y) y.remove(); }, 400); }, 5000);
  }
  /* 꾹 누르기(대표 지시 2026-11-14): 「내 공방」에서 꾹 누르면 꾸미기로 바뀌고, 물건을 꾹 누르면 손을 뗄 때까지 끌어서 옮깁니다 */
  function hold(h) {
    if (S.visit || S.play && S.play.busy && S.play.busy()) return false;
    if (S.tab === 'mine') { go('edit'); if (S.tab !== 'edit') return false; if (!(h && h.type === 'item')) { toast('꾸미기로 바꿨습니다. 물건을 꾹 누른 채 끌면 옮길 수 있습니다'); return false; } }
    if (S.tab !== 'edit' || S.pick || !h || h.type !== 'item') return false;
    try { localStorage.setItem('ds.ws.ehint', '99'); } catch (e) {} var eh = $('ws-ehint'); if (eh) eh.remove();
    S.sel = h.idx; S.moving = true; S.stage.select(h.idx);
    var it = S.lay.it[h.idx]; S.stage.setGhost({ k: it[0], x: it[1], y: it[2], r: it[3], ok: true }); bar();
    return true;
  }
  function dragMove(h) { if (S.moving && S.sel >= 0) hover(h); }
  function dragDrop(h) {
    if (!(S.moving && S.sel >= 0)) return;
    var t = h ? (h.fx != null ? { x: h.fx, y: h.fy } : h.type === 'tile' ? h : null) : null;
    if (!t) { S.moving = false; S.stage.setGhost(null); toast('공방 밖에서 놓아 제자리로 돌렸습니다'); return bar(); }
    var it = S.lay.it[S.sel]; if (it[1] === t.x && it[2] === t.y) { S.moving = false; S.stage.setGhost(null); return bar(); }
    if (!canPut(it[0], t.x, t.y, S.sel)) { S.moving = false; S.stage.setGhost(null); toast('다른 물건이 있는 칸이라 제자리로 돌렸습니다', true); return bar(); }
    editTap(h);
  }

  /* ---------- 꾸미기 ---------- */
  var ECATS = [['floor', '바닥'], ['theme', '추구미'], ['svc', '서비스 물건'], ['furn', '가구'], ['plant', '식물·자연'], ['deco', '장식'], ['pet', '반려동물']];
  function tileItem(x, y, walk) { for (var i = 0; i < S.lay.it.length; i++) { var it = S.lay.it[i], d = D(it[0]); if (it[1] === x && it[2] === y && (!!(d && d.walk) === !!walk)) return i; } return -1; }
  function canPut(k, x, y, ignore) {
    var d = D(k); if (!d) return false; if (d.c === 'floor') return true;
    var blk = tileItem(x, y, false), pet = tileItem(x, y, true);
    if (d.walk) return (blk < 0 || blk === ignore) && (pet < 0 || pet === ignore);
    return (blk < 0 || blk === ignore) && (pet < 0 || pet === ignore);
  }
  function hover(h) {
    if (S.tab !== 'edit' || !h) return;
    var t = h.fx != null ? { x: h.fx, y: h.fy } : h.type === 'tile' ? h : h.type === 'item' ? { x: h.it[1], y: h.it[2] } : null; if (!t) return;
    if (S.pick) S.stage.setGhost({ k: S.pick, x: t.x, y: t.y, r: S.pickR || 0, ok: canPut(S.pick, t.x, t.y, -1) });
    else if (S.moving && S.sel >= 0) { var it = S.lay.it[S.sel]; S.stage.setGhost({ k: it[0], x: t.x, y: t.y, r: it[3], ok: canPut(it[0], t.x, t.y, S.sel) }); }
  }
  function editTap(h) {
    if (!h) return;
    var t = h.type === 'tile' ? { x: h.x, y: h.y } : h.type === 'item' ? { x: h.it[1], y: h.it[2] } : null;
    /* 놓거나 옮길 때는 물건·아바타에 가려진 곳이라도 손가락 아래 바닥 칸을 씁니다 */
    if ((S.pick || S.moving) && h.fx != null) t = { x: h.fx, y: h.fy };
    if (S.pick && t) {
      var d = D(S.pick);
      if (d.c === 'floor') { var qi = t.y * 7 + t.x; if (S.lay.fl[qi] !== S.pick && flUsed(S.pick, qi) >= cap(S.pick)) return toast('가진 「' + d.n + '」 ' + cap(S.pick) + '칸을 모두 깔았습니다. 상점에서 칸을 더 구매할 수 있습니다', true); S.lay.fl[qi] = S.pick; S.dirty = true; S.stage.refresh(); return bar(); }
      if (d.s) { var old = S.lay.it.findIndex(function (it) { var o = D(it[0]); return o && o.s === d.s; }); if (!canPut(S.pick, t.x, t.y, old)) return toast('빈 칸을 눌러 주시길 바랍니다', true); if (old >= 0) S.lay.it.splice(old, 1); S.lay.it.push([S.pick, t.x, t.y, S.pickR || 0]); S.pick = null; S.dirty = true; S.stage.setGhost(null); S.stage.refresh(); toast(SVCN[d.s] + ' 물건을 바꿨습니다'); return body(); }
      if (placed(S.pick) >= cap(S.pick)) return toast('가진 개수만큼 모두 놓았습니다. 상점에서 더 구매할 수 있습니다', true);
      if (S.lay.it.length >= 60) return toast('물건은 60개까지 놓을 수 있습니다', true);
      if (d.walk && S.lay.it.filter(function (it) { var o = D(it[0]); return o && o.walk; }).length >= 6) return toast('반려동물은 여섯까지 둘 수 있습니다', true);
      if (!canPut(S.pick, t.x, t.y, -1)) return toast('빈 칸을 눌러 주시길 바랍니다', true);
      S.lay.it.push([S.pick, t.x, t.y, S.pickR || 0]); S.dirty = true; S.stage.refresh();
      if (placed(S.pick) >= cap(S.pick)) { S.pick = null; S.stage.setGhost(null); }
      return body();
    }
    if (S.moving && S.sel >= 0 && t) {
      var it = S.lay.it[S.sel]; if (!canPut(it[0], t.x, t.y, S.sel)) return toast('빈 칸을 눌러 주시길 바랍니다', true);
      it[1] = t.x; it[2] = t.y; S.moving = false; S.dirty = true; S.stage.setGhost(null); S.stage.refresh(); S.stage.select(S.sel); return bar();
    }
    if (h.type === 'item') { S.sel = h.idx; S.stage.select(h.idx); return bar(); }
    if (h.type === 'avatar') return toast('아바타는 「아바타」 탭에서 꾸밉니다');
    S.sel = -1; S.stage.select(-1); bar();
  }
  function bar() {
    var b = $('ws-ebar'); if (!b) return;
    var msg, acts = '';
    if (S.pick) { var d = D(S.pick); msg = '「' + esc(d.n) + '」 — ' + (d.c === 'floor' ? '칠할 칸을 누르시길 바랍니다' : '놓을 칸을 누르시길 바랍니다') + (d.c === 'floor' ? ' (' + flUsed(S.pick, -1) + '/' + cap(S.pick) + '칸)' : !d.s ? ' (' + placed(S.pick) + '/' + cap(S.pick) + ')' : ''); acts = (d.c === 'floor' ? '<button type="button" class="btn" data-e="fillall" data-ds-new="2026-11-14">전체 깔기</button>' : '<button type="button" class="btn" data-e="pl" aria-label="왼쪽으로 돌리기">↺ 왼쪽</button><button type="button" class="btn" data-e="pr" aria-label="오른쪽으로 돌리기">오른쪽 ↻</button>') + '<button type="button" class="btn" data-e="unpick">그만 놓기</button>'; }
    else if (S.sel >= 0) { var it = S.lay.it[S.sel], d2 = D(it[0]); msg = S.moving ? (S.stage.dragging && S.stage.dragging() ? '놓을 칸에서 손을 떼시길 바랍니다' : '옮길 칸을 누르시길 바랍니다') : '「' + esc(d2.n) + '」'; acts = '<button type="button" class="btn" data-e="rl" aria-label="왼쪽으로 돌리기">↺ 왼쪽</button><button type="button" class="btn" data-e="rot" aria-label="오른쪽으로 돌리기">오른쪽 ↻</button><button type="button" class="btn" data-e="move">옮기기</button>' + (d2.s ? '' : '<button type="button" class="btn" data-e="del">치우기</button>'); }
    else msg = S.dirty ? '바뀐 것을 저장해 주시길 바랍니다' : '아래에서 물건을 고르거나, 놓인 물건을 꾹 누른 채 끌어 옮기시길 바랍니다';
    b.innerHTML = '<span class="grow">' + msg + '</span>' + acts + (S.dirty ? '<button type="button" class="btn" data-e="undo">되돌리기</button>' : '') + '<button type="button" class="btn pri" data-e="save"' + (S.dirty ? '' : ' disabled') + '>저장</button>';
  }
  /* 공방 추천 배치(대표 지시 2026-11-14): 가진 바닥·물건만으로 길 모양과 자리를 골라 놓습니다. 누를 때마다 다른 배치 */
  var LPAT = [
    ['십자 길', function (x, y) { return x === 3 || y === 3; }],
    ['둘레 산책길', function (x, y) { return (x === 1 || x === 5) && y >= 1 && y <= 5 || (y === 1 || y === 5) && x >= 1 && x <= 5; }],
    ['대각선 길', function (x, y) { return x === y || x === y + 1; }],
    ['광장', function (x, y) { return x >= 2 && x <= 4 && y >= 2 && y <= 4; }],
    ['바둑판', function (x, y) { return (x + y) % 2 === 0; }],
    ['굽은 길', function (x, y) { return (y === 3 && x <= 3) || (x === 3 && y <= 3) || (y === 1 && x >= 3); }]
  ];
  var lastPat = -1;
  /* 이름표 자리 계산: 공방 그림(가로 288) 기준 좌표. 휴대폰에서 그림이 약 1.15배로 커지고 이름표는 글자 크기 그대로라 그만큼 나눠서 잽니다 */
  function lblRect(k, t) {
    var d = D(k), top = 0, x = t % 7, y = Math.floor(t / 7), K = 1.15;
    (d && d.m || []).forEach(function (b) { top = Math.max(top, b[2] + b[5]); });
    var n = SVCN[d && d.s] || '', w = (n.replace(/[ ·]/g, '').length * 11.5 + (n.length - n.replace(/[ ·]/g, '').length) * 4 + 26) / K, h = 34 / K;
    var cx = 20 * (x - y), by = 10 * (x + y + 1) - 1.25 * (top + 3);
    return [cx - w / 2, by - h, cx + w / 2, by];
  }
  /* 물건 몸통 자리(다른 이름표가 물건을 가리지 않게) */
  function bodyRect(k, t) { var r = lblRect(k, t), x = t % 7, y = Math.floor(t / 7); return [20 * (x - y) - 15, r[3], 20 * (x - y) + 15, 10 * (x + y + 1) + 10]; }
  function lblHit(a, b) { var w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; }
  function spreadSvc(keys, path) {
    var best = null, bestS = 1e9;
    for (var tr = 0; tr < 400 && bestS > 0; tr++) {
      var ord = keys.map(function (k, i) { return i; }).sort(function () { return Math.random() - .5; }), got = [], rs = [], bs = [], sc = 0;
      ord.forEach(function (i) {
        var pick = -1, ps = 1e9;
        for (var t = 0; t < 49; t++) {
          if (got.indexOf(t) >= 0) continue;
          var r = lblRect(keys[i], t), v = (path.indexOf(t) >= 0 ? 400 : 0) + Math.random() * 5;
          var bo = bodyRect(keys[i], t);
          for (var j = 0; j < rs.length; j++) v += lblHit(r, rs[j]) * 10 + lblHit(r, bs[j]) * 3 + lblHit(bo, rs[j]) * 3;
          if (v < ps) { ps = v; pick = t; }
        }
        got[i] = pick; rs.push(lblRect(keys[i], pick)); bs.push(bodyRect(keys[i], pick)); sc += Math.max(0, ps - 5);
      });
      var tiles = keys.map(function (k, i) { return got[i]; });
      if (sc < bestS) { bestS = sc; best = tiles; }
    }
    return best || keys.map(function () { return -1; });
  }
  function suggestLayout() {
    var used = {}; S.lay.fl.forEach(function (k) { used[k] = (used[k] || 0) + 1; });
    function allow(k) { return Math.max(cap(k), used[k] || 0); }
    var fls = C.ITEMS.filter(function (d) { return d.c === 'floor' && allow(d.k) > 0; });
    var pi; do { pi = Math.floor(Math.random() * LPAT.length); } while (pi === lastPat && LPAT.length > 1); lastPat = pi;
    var P = LPAT[pi], path = []; for (var y = 0; y < 7; y++) for (var x = 0; x < 7; x++) if (P[1](x, y)) path.push(y * 7 + x);
    var mains = fls.filter(function (d) { return allow(d.k) >= 49 - path.length; }), main = mains[Math.floor(Math.random() * mains.length)] || fls[0];
    var paths = fls.filter(function (d) { return d.k !== main.k && allow(d.k) >= path.length; }), pf = paths.length ? paths[Math.floor(Math.random() * paths.length)] : main;
    var fl = []; for (var i = 0; i < 49; i++) fl.push(path.indexOf(i) >= 0 ? pf.k : main.k);
    /* 서비스 물건 6개와 컴퓨터·달력·게시판은 지금 것 그대로, 나머지는 가진 개수만큼 */
    var keep = S.lay.it.filter(function (it) { var d = D(it[0]); return d && d.s; }).map(function (it) { return it[0]; });
    var rest = []; C.ITEMS.forEach(function (d) { if (d.s || d.c === 'floor' || d.c === 'av' || !owns(d.k)) return; var n = Math.min(cap(d.k), d.c === 'pet' ? 2 : 2); for (var j = 0; j < n; j++) rest.push(d.k); });
    rest.sort(function () { return Math.random() - .5; }); rest = rest.slice(0, 16);
    var tiles = []; for (var t = 0; t < 49; t++) tiles.push(t);
    var free = tiles.filter(function (t) { return path.indexOf(t) < 0; }).sort(function () { return Math.random() - .5; });
    var edge = free.filter(function (t) { var x = t % 7, y = Math.floor(t / 7); return x === 0 || y === 0 || x === 6 || y === 6; }), inner = free.filter(function (t) { return edge.indexOf(t) < 0; });
    var it = [], taken = {};
    function take(list) { for (var q = 0; q < list.length; q++) if (!taken[list[q]]) { taken[list[q]] = 1; return list[q]; } for (var r = 0; r < 49; r++) if (!taken[r] && path.indexOf(r) < 0) { taken[r] = 1; return r; } for (var z = 0; z < 49; z++) if (!taken[z]) { taken[z] = 1; return z; } return -1; }
    /* 서비스 물건은 이름표끼리 최대한 겹치지 않는 자리에(대표 지시 2026-11-14) — 휴대폰 화면 크기 기준으로 이름표 자리를 미리 계산해 고릅니다 */
    spreadSvc(keep, path).forEach(function (t2, i) { if (t2 >= 0) { taken[t2] = 1; it.push([keep[i], t2 % 7, Math.floor(t2 / 7), 0]); } });
    var pets = 0;
    rest.forEach(function (k) { var d = D(k); if (d.walk) { if (pets >= 3) return; pets++; var pt = path[Math.floor(Math.random() * path.length)] || 24; it.push([k, pt % 7, Math.floor(pt / 7), 0]); return; }
      var t3 = take(d.c === 'plant' ? edge.concat(inner) : inner.concat(edge)); if (t3 >= 0) it.push([k, t3 % 7, Math.floor(t3 / 7), d.c === 'furn' ? Math.floor(Math.random() * 4) : 0]); });
    S.lay = { v: 1, fl: fl, it: it }; S.dirty = true; S.sel = -1; S.pick = null; S.lsName = P[0];
    S.stage.set(S.lay, S.av); S.stage.select(-1); S.stage.setGhost(null); if (S.stage.refresh) S.stage.refresh();
    return P[0];
  }
  function viewEdit(el) {
    var cats = ECATS.map(function (c) { return '<button type="button" data-ec="' + c[0] + '" aria-pressed="' + (S.cat === c[0]) + '">' + c[1] + '</button>'; }).join('');
    var list = C.ITEMS.filter(function (d) { return d.c === S.cat && owns(d.k) && (S.cat !== 'theme' || true); });
    if (S.cat === 'theme') list.sort(function (a, b) { return (a.t === S.me.profile.theme ? 0 : 1) - (b.t === S.me.profile.theme ? 0 : 1); });
    el.innerHTML = '<div class="ws-bar" id="ws-ebar"></div><div class="ws-sug ws-lsug" data-ds-new="2026-11-14"><button type="button" class="btn pri" data-e="lsug">추천 배치</button><small id="ws-lsn">' + (S.lsName ? '「' + esc(S.lsName) + '」 · 다시 누르면 다른 배치' : '가진 물건으로 어울리게 놓아 드립니다. 마음에 들면 「저장」을 누르시길 바랍니다') + '</small></div><div class="ws-chips" id="ws-ec">' + cats + '</div>'
      + (list.length ? '<div class="ws-grid" id="ws-inv">' + list.map(function (d) {
        var c = d.s ? '' : d.c === 'floor' ? flUsed(d.k, -1) + '/' + cap(d.k) + '칸' : placed(d.k) + '/' + cap(d.k);
        return '<button type="button" class="ws-card" data-k="' + d.k + '" aria-pressed="' + (S.pick === d.k) + '">' + (d.a ? '<span class="adm">전용</span>' : '') + '<img alt="" src="' + E.thumb(d.k) + '"><b>' + esc(d.n) + '</b><small>' + (c ? '놓음 ' + c : d.s ? SVCN[d.s] : '칠하기') + '</small></button>';
      }).join('') + '</div>' : '<p class="ws-note">가진 물건이 없습니다.</p>')
      + '<p class="ws-note" style="margin-top:10px">더 많은 물건은 <a href="#" data-e="toshop">상점</a>에서 크레딧으로 구매할 수 있습니다. 서비스 물건 여섯 가지는 치울 수 없고, 다른 모양으로 바꿀 수 있습니다.</p>';
    bar();
    el.onclick = function (e) {
      var c = e.target.closest('[data-ec]'); if (c) { S.cat = c.getAttribute('data-ec'); S.pick = null; S.stage.setGhost(null); return body(); }
      var k = e.target.closest('[data-k]'); if (k) { var key = k.getAttribute('data-k'); S.pick = S.pick === key ? null : key; S.pickR = 0; S.sel = -1; S.moving = false; S.stage.select(-1); if (!S.pick) S.stage.setGhost(null); else showStage(); el.querySelectorAll('[data-k]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-k') === S.pick)); }); return bar(); }
      var a = e.target.closest('[data-e]'); if (!a) return; var w = a.getAttribute('data-e');
      if (w === 'lsug') { var nm = suggestLayout(); var sn = $('ws-lsn'); if (sn) sn.textContent = '「' + nm + '」 · 다시 누르면 다른 배치'; bar(); return toast('「' + nm + '」 배치로 놓았습니다. 마음에 들면 저장하시길 바랍니다'); }
      if (w === 'toshop') { e.preventDefault(); S.shop = S.cat === 'pet' || S.cat === 'svc' || S.cat === 'floor' ? S.cat : S.cat; return go('shop'); }
      if (w === 'unpick') { S.pick = null; S.stage.setGhost(null); el.querySelectorAll('[data-k]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); return bar(); }
      if (w === 'fillall' && S.pick) { if (cap(S.pick) < 49) return toast('전체 깔기에는 49칸이 필요합니다. 지금 ' + cap(S.pick) + '칸 — 상점에서 ' + (49 - cap(S.pick)) + '칸 더 구매하시길 바랍니다', true); for (var fi = 0; fi < 49; fi++) S.lay.fl[fi] = S.pick; S.dirty = true; S.stage.refresh(); toast('바닥 전체를 깔았습니다. 마음에 들면 저장하시길 바랍니다'); return bar(); }
      if ((w === 'pl' || w === 'pr') && S.pick) { S.pickR = ((S.pickR || 0) + (w === 'pr' ? 1 : 3)) % 4; toast('놓을 방향을 바꿨습니다. 칸을 누르면 이 방향으로 놓입니다'); return; }
      if ((w === 'rot' || w === 'rl') && S.sel >= 0) { var it = S.lay.it[S.sel]; it[3] = ((it[3] || 0) + (w === 'rot' ? 1 : 3)) % 4; S.dirty = true; S.stage.refresh(); S.stage.select(S.sel); return bar(); }
      if (w === 'move') { S.moving = true; return bar(); }
      if (w === 'del' && S.sel >= 0) { S.lay.it.splice(S.sel, 1); S.sel = -1; S.dirty = true; S.stage.select(-1); S.stage.refresh(); return body(); }
      if (w === 'undo') { S.lay = clone(S.me.profile.layout); S.dirty = false; S.sel = -1; S.stage.set(S.lay, S.av); return body(); }
      if (w === 'save') return save();
    };
  }
  /* 물건을 고르면 공방 그림이 화면에 보이게 올려 줍니다(목록을 내려 고른 뒤 그림이 화면 밖에 있으면 놓을 수 없던 것) */
  function showStage() { var st = $('ws-stage'); if (!st) return; var r = st.getBoundingClientRect(); if (r.top < 60 || r.bottom > window.innerHeight) try { st.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { st.scrollIntoView(); } }
  function save(set) {
    return rpc('ds_ws_save', { p_layout: S.lay, p_avatar: S.av, p_set: set || {} }).then(function (r) {
      if (!r || !r.ok) { toast(why(r) + (r && r.item && D(r.item) ? ' (' + D(r.item).n + ')' : ''), true); return false; }
      S.me.profile.layout = clone(S.lay); S.me.profile.avatar = clone(S.av); if (set) Object.keys(set).forEach(function (k) { if (k !== 'consent') S.me.profile[k] = set[k]; });
      S.dirty = false; try { localStorage.setItem('ds.ws.cache', JSON.stringify({ l: S.lay, a: S.av, m: S.me.profile.mode })); } catch (e) {}
      toast('저장했습니다'); body(); return true;
    }).catch(function () { toast('저장하지 못했습니다', true); return false; });
  }

  /* ---------- 아바타 ---------- */
  /* 추천 스타일(v3.23.0): 가진 아이템만으로 분위기 하나를 골라 맞춰 입힙니다. 누를 때마다 다른 조합 */
  var MOODS = [
    ['단정한 장인', { top: ['shirt_b', 'shirt_s', 'knit_c', 'tee_w', 'jacket'], bot: ['black', 'gray', 'khaki', 'jean'], shoe: ['black', 'brown'], hat: ['none', 'beret'], acc: ['none', 'glasses'] }, 0.3],
    ['작업복 장인', { top: ['work_d', 'work_k', 'tee_k', 'tee_g'], bot: ['jean', 'brown', 'khaki'], shoe: ['boot', 'brown'], hat: ['bandana', 'cap_k', 'goggle', 'helmet', 'none'], acc: ['gloves', 'hammer', 'brush'] }, 1],
    ['느긋한 주말', { top: ['hood_g', 'hood_p', 'tee_y', 'tee_r', 'tee_n'], bot: ['short', 'jean', 'white'], shoe: ['white', 'red'], hat: ['cap_w', 'beanie_r', 'beanie_n', 'straw'], acc: ['cup', 'bag', 'sun'] }, 0],
    ['포근한 겨울', { top: ['knit_c', 'knit_b', 'jacket'], bot: ['brown', 'black', 'jean'], shoe: ['boot', 'brown'], hat: ['beanie_r', 'beanie_n'], acc: ['scarf_r', 'scarf_g'] }, 0.2],
    ['전통의 멋', { top: ['hanbok'], bot: ['white', 'black', 'skirt_n'], shoe: ['black'], hat: ['gat', 'none'], acc: ['brush', 'none'] }, 0],
    ['화사한 나들이', { top: ['tee_y', 'tee_r', 'shirt_s'], bot: ['skirt_r', 'skirt_b', 'white'], shoe: ['red', 'white', 'gold'], hat: ['flower', 'straw', 'headband'], acc: ['bag', 'sun', 'wings'] }, 0.2],
    ['카페 사장님', { top: ['shirt_s', 'tee_k', 'knit_b'], bot: ['black', 'khaki'], shoe: ['brown', 'black'], hat: ['beret', 'none', 'cap_k'], acc: ['cup', 'glasses'] }, 0.8],
    ['명장의 위엄', { top: ['ad_robe', 'jacket', 'hanbok'], bot: ['black'], shoe: ['gold', 'black'], hat: ['ad_crown', 'gat'], acc: ['wings', 'glasses'] }, 0]
  ];
  var lastMood = -1, lastSig = '';
  function ownedVals(slot) { return C.ITEMS.filter(function (d) { return d.c === 'av' && d.av === slot && owns(d.k); }).map(function (d) { return avVal(d.k); }); }
  function pickOne(a) { return a[Math.floor(Math.random() * a.length)]; }
  function suggest() {
    var cand = MOODS.map(function (m, i) { var sc = 0; ['top', 'bot', 'shoe', 'hat', 'acc'].forEach(function (sl) { var ov = ownedVals(sl); if (m[1][sl].some(function (v) { return ov.indexOf(v) >= 0 && v !== 'none'; })) sc++; }); return { i: i, sc: sc }; })
      .filter(function (x) { return x.sc >= 1 && x.i !== lastMood; });
    if (!cand.length) cand = MOODS.map(function (m, i) { return { i: i, sc: 1 }; }).filter(function (x) { return x.i !== lastMood; });
    var tot = cand.reduce(function (a, x) { return a + x.sc * x.sc; }, 0), r = Math.random() * tot, mi = cand[0].i;
    for (var j = 0; j < cand.length; j++) { r -= cand[j].sc * cand[j].sc; if (r <= 0) { mi = cand[j].i; break; } }
    var M = MOODS[mi], A, sig, tries = 0, th = S.me.profile && S.me.profile.theme;
    do {
      A = Object.assign({}, S.av);
      ['top', 'bot', 'shoe', 'hat', 'acc'].forEach(function (sl) { var ov = ownedVals(sl), pref = M[1][sl].filter(function (v) { return ov.indexOf(v) >= 0; }); A[sl] = pref.length ? pickOne(pref) : (Math.random() < 0.5 ? (ov.indexOf('none') >= 0 && sl !== 'top' && sl !== 'bot' && sl !== 'shoe' ? 'none' : pickOne(ov)) : pickOne(ov)); });
      var aps = ownedVals('apron'), mine = 'apron_' + th;
      A.apron = Math.random() < M[2] ? (aps.indexOf(mine) >= 0 ? mine : pickOne(aps)) : 'apron_none';
      if (aps.indexOf(A.apron) < 0) A.apron = 'apron_none';
      if (Math.random() < 0.35) { var hc = ownedVals('hairc'); if (hc.length) A.hairc = pickOne(hc); }
      sig = JSON.stringify(A); tries++;
    } while ((sig === lastSig || sig === JSON.stringify(S.av)) && tries < 12);
    lastMood = mi; lastSig = sig;
    S.av = A; S.dirty = true; S.stage.setAvatar(A); S.stage.emote('av', 'dance');
    return M[0];
  }
  function viewAvatar(el) {
    var A = S.av, kind = S.avk;
    var list = C.ITEMS.filter(function (d) { return d.c === 'av' && d.av === kind && (!d.a || S.me.admin); });
    el.innerHTML = (S.first ? '<div class="ws-first" data-ds-new="2026-11-14"><b>내 아바타를 꾸며 보시길 바랍니다</b><span>머리·옷·신발을 하나씩 고르거나 「추천 스타일」을 누르면 한 번에 맞춰 드립니다. 마음에 들면 아래 「저장」을 누르시길 바랍니다.</span><button type="button" class="btn" id="ws-firstx">나중에 하기</button></div>' : '')
      + '<div class="ws-av"><img alt="내 아바타" src="' + E.thumb('av_skin_' + (A.skin || '0'), A, 1) + '"><div class="ws-sug" data-ds-new="2026-11-14"><button type="button" class="btn pri" id="ws-sug"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>추천 스타일</button><small id="ws-sugn">' + (S.sugName ? '「' + esc(S.sugName) + '」 · 다시 누르면 다른 스타일' : '가진 아이템으로 어울리게 입혀 드립니다') + '</small></div></div>'
      + '<div class="ws-chips" id="ws-ak">' + C.AVK.map(function (k) { return '<button type="button" data-ak="' + k[0] + '" aria-pressed="' + (kind === k[0]) + '">' + k[1] + '</button>'; }).join('') + '</div>'
      + '<div class="ws-grid">' + list.map(function (d) {
        var v = avVal(d.k), on = (A[kind] || '') === v, own = owns(d.k);
        return '<button type="button" class="ws-card" data-av="' + d.k + '" aria-pressed="' + on + '">' + (d.a ? '<span class="adm">전용</span>' : own && d.p ? '<span class="own">가짐</span>' : '') + '<img alt="" src="' + E.thumb(d.k, A) + '"><b>' + esc(d.n) + '</b><small>' + (own ? (on ? '입는 중' : '입기') : num(d.p) + ' 크레딧') + '</small></button>';
      }).join('') + '</div>'
      + '<div class="ws-bar"><span class="grow">' + (S.dirty ? '바뀐 모습을 저장해 주시길 바랍니다' : '고른 모습은 저장해야 이웃에게도 보입니다') + '</span><button type="button" class="btn pri" id="ws-avsave"' + (S.dirty ? '' : ' disabled') + '>저장</button></div>';
    el.onclick = function (e) {
      var c = e.target.closest('[data-ak]'); if (c) { S.avk = c.getAttribute('data-ak'); return body(); }
      var b = e.target.closest('[data-av]'); if (b) { var k = b.getAttribute('data-av'); if (!owns(k)) return buy(k, function () { wear(k); }); return wear(k); }
      if (e.target.closest('#ws-sug')) { S.sugName = suggest(); return body(); }
      if (e.target.id === 'ws-firstx') { S.first = false; return go('mine'); }
      if (e.target.id === 'ws-avsave') { S.first = false; save(); }
    };
    function wear(k) { S.av = Object.assign({}, S.av); S.av[D(k).av] = avVal(k); S.dirty = true; S.stage.setAvatar(S.av); body(); }
  }

  /* ---------- 상점 ---------- */
  var SCATS = [['theme', '추구미'], ['furn', '가구'], ['plant', '식물·자연'], ['deco', '장식'], ['pet', '반려동물'], ['floor', '바닥'], ['svc', '서비스 물건'], ['av', '아바타'], ['dk', '다꾸']];
  function viewShop(el) {
    var cat = S.shop, th = S.th || S.me.profile.theme || 'wood';
    var list = C.ITEMS.filter(function (d) { return d.c === cat && !d.a && (cat !== 'theme' || d.t === th); });
    var adm = S.me.admin ? C.ITEMS.filter(function (d) { return d.a; }) : [];
    el.innerHTML = '<div class="ws-chips" id="ws-sc">' + SCATS.map(function (c) { return '<button type="button" data-sc="' + c[0] + '" aria-pressed="' + (cat === c[0]) + '">' + c[1] + '</button>'; }).join('') + (adm.length ? '<button type="button" data-sc="admin" aria-pressed="' + (cat === 'admin') + '">슈퍼어드민 전용</button>' : '') + '</div>'
      + (cat === 'theme' ? '<div class="ws-chips">' + THL().map(function (t) { return '<button type="button" data-st="' + t.k + '" aria-pressed="' + (t.k === th) + '">' + esc(t.n) + '</button>'; }).join('') + '</div>' : '')
      + (cat === 'dk' ? '<p class="ws-note">다꾸 아이템은 홈 D/ARY의 달력 칸과 「그날의 한 장」에 붙이고, 표지는 D/ARY 전체를 감쌉니다. 한 번 사면 계속 쓸 수 있습니다.</p>' : '')
      + (cat === 'admin' ? '<p class="ws-note">최고관리자에게만 주어지는 아이템입니다. 구매할 수도, 선물할 수도 없습니다.</p>' : '')
      + '<div class="ws-grid">' + (cat === 'admin' ? adm : list).map(function (d) {
        var own = owns(d.k), n = S.me.owned[d.k] | 0;
        return '<button type="button" class="ws-card" data-buy="' + d.k + '">' + (d.a ? '<span class="adm">전용</span>' : n ? '<span class="own">' + n + (d.c === 'floor' ? '칸' : d.c === 'pet' ? '마리' : '개') + '</span>' : '') + '<img alt="" data-th="' + d.k + '" width="64" height="64"><b>' + esc(d.n) + '</b><small>' + (d.a ? '받음' : !d.p ? '무료' : own && (d.c === 'av' || d.c === 'svc') ? '가짐' : d.c === 'floor' ? '한 칸 ' + num(d.p) + ' 크레딧' : num(d.p) + ' 크레딧') + '</small></button>';
      }).join('') + '</div>'
      + '<p class="ws-note" style="margin-top:10px">크레딧은 기록을 모으면 받는 무상 적립금입니다. 서비스마다 기록 10개, 하루에 여러 서비스 함께 기록하기 등으로 받습니다. 현금으로 사거나 바꿀 수 없습니다.</p>';
    /* 아이템이 많아져서(v3.35.0) 그림은 화면에 보일 때만 그립니다 */
    (function () {
      var imgs = el.querySelectorAll('img[data-th]'); if (!imgs.length) return;
      function draw(im) { var k = im.getAttribute('data-th'); if (!k) return; im.removeAttribute('data-th'); var d = D(k); try { im.src = E.thumb(k, d && d.c === 'av' ? S.av : null); } catch (x) {} }
      if (!('IntersectionObserver' in window)) { [].forEach.call(imgs, draw); return; }
      var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); draw(en.target); } }); }, { rootMargin: '200px' });
      [].forEach.call(imgs, function (im) { io.observe(im); });
    })();
    el.onclick = function (e) {
      var c = e.target.closest('[data-sc]'); if (c) { S.shop = c.getAttribute('data-sc'); return body(); }
      var t = e.target.closest('[data-st]'); if (t) { S.th = t.getAttribute('data-st'); return body(); }
      var b = e.target.closest('[data-buy]'); if (!b) return; var k = b.getAttribute('data-buy'), d = D(k);
      if (d.c === 'dk' && (!d.p || owns(k))) return toast(d.cv ? '홈 D/ARY의 「표지 바꾸기」에서 고를 수 있습니다' : '홈 D/ARY의 「그날의 한 장」에서 붙일 수 있습니다');
      if (d.a || !d.p || (owns(k) && (d.c === 'av' || d.c === 'svc'))) return toast(d.c === 'av' ? '「아바타」에서 입을 수 있습니다' : '「꾸미기」에서 놓을 수 있습니다');
      buy(k, function () { body(); });
    };
  }
  /* 구매: 창을 열 때마다 서버에서 남은 크레딧을 다시 받아 옵니다(다른 화면에서 크레딧을 받은 뒤 이 화면이 예전 값을 들고 있으면 「부족」으로만 보이던 문제) */
  function buy(k, done) {
    var d = D(k), multi = d.c !== 'av' && d.c !== 'svc' && d.c !== 'dk', QS = d.c === 'floor' ? [1, 5, 10, 25, 49] : [1, 2, 3, 5, 10], q = d.c === 'floor' ? 10 : 1;
    Promise.resolve(S.sb.rpc('ds_ws_me')).then(function (r) { if (r && !r.error && r.data && typeof r.data.credits === 'number') { S.me.credits = r.data.credits; if (r.data.owned) S.me.owned = r.data.owned; var c = $('app').querySelector('.ws-cred'); if (c) c.outerHTML = credits(); } }).catch(function () {}).then(function () {
      var pet = d.c === 'pet', unit = d.c === 'floor' ? '칸' : pet ? '마리' : '개', have = S.me.owned[k] | 0, VB = pet ? '입양' : '구매';   /* 반려동물은 입양·마리(대표 지시 2026-11-14) */
      function info() { var cost = d.p * q, after = (S.me.credits | 0) - cost; return '<p class="ws-note">' + (multi ? (d.c === 'floor' ? '한 칸 ' : pet ? '한 마리 ' : '하나 ') + num(d.p) + ' 크레딧 × ' + q + unit + ' = <b>' + num(cost) + ' 크레딧</b>' : num(d.p) + ' 크레딧으로 ' + VB + '하시겠습니까?') + '<br>지금 ' + num(S.me.credits) + ' → ' + VB + ' 뒤 ' + (after >= 0 ? num(after) : '부족') + (multi && have ? ' · 가진 ' + unit + ' ' + have + ' → ' + (have + q) : '') + '</p>' + (after < 0 ? '<p class="ws-note">크레딧이 부족합니다. 서비스에 기록을 모으면 크레딧을 받습니다.</p>' : ''); }
      modal('<h3>' + esc(d.n) + '</h3><div class="ws-pick"><img alt="" src="' + E.thumb(k, d.c === 'av' ? S.av : null) + '"><div id="bq-info">' + info() + '</div></div>'
        + (multi ? '<div class="ws-chips" id="bq" role="group" aria-label="수량">' + QS.map(function (n) { return '<button type="button" data-q="' + n + '" aria-pressed="' + (n === q) + '">' + n + unit + (d.c === 'floor' && n === 49 ? '(전체)' : '') + '</button>'; }).join('') + '</div>' : '')
        + '<p class="ws-note">' + (pet ? '입양에 쓴 크레딧은' : '구매한 아이템은') + ' 환불·현금으로 바꾸기가 되지 않습니다.' + (d.c === 'floor' ? ' 바닥은 깐 칸 수만큼 필요합니다(공방은 49칸).' : '') + '</p>'
        + '<div class="row"><button type="button" class="btn" data-x="close">닫기</button><button type="button" class="btn pri" data-ok="1">' + VB + '</button></div>', function (ov, close) {
        var ok = ov.querySelector('[data-ok]');
        function upd() { ov.querySelector('#bq-info').innerHTML = info(); ok.disabled = (S.me.credits | 0) < d.p * q; }
        var bq = ov.querySelector('#bq'); if (bq) bq.addEventListener('click', function (e) { var b2 = e.target.closest('[data-q]'); if (!b2) return; q = +b2.getAttribute('data-q'); bq.querySelectorAll('[data-q]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b2)); }); upd(); });
        upd();
        ok.addEventListener('click', function () {
          ok.disabled = true;
          rpc('ds_ws_buy', { p_item: k, p_qty: multi ? q : 1 }).then(function (r) {
            if (!r || !r.ok) { ok.disabled = false; if (r && typeof r.bal === 'number') S.me.credits = r.bal; return toast(why(r), true); }
            S.me.credits = r.bal; S.me.owned[k] = r.qty; close(); var c = $('app').querySelector('.ws-cred'); if (c) c.outerHTML = credits();
            /* 구매하면 바로 놓거나 입어 볼 수 있게 그 화면으로 */
            if (S.visit) { toast('「' + d.n + '」를 ' + VB + '했습니다. 내 공방 ' + (d.c === 'av' ? '아바타' : '꾸미기') + '에서 쓸 수 있습니다'); var vi2 = $('ws-vit'); if (vi2) vi2.closest('.ws-sec').outerHTML = visitItemsHtml(S.visit); var vi3 = $('ws-vit'); if (vi3) vi3.onclick = function (e) { var b = e.target.closest('[data-vb]'); if (b) visitBuy(b.getAttribute('data-vb')); }; return; }
            if (d.c === 'av') { toast('「' + d.n + '」를 구매했습니다'); if (S.tab === 'avatar' && done) return done(); S.avk = d.av || S.avk; return go('avatar'); }
            S.cat = d.c; go('edit'); S.pick = k; S.pickR = 0; body(); showStage();
            toast('「' + d.n + '」 ' + (multi ? (r.added || q) + unit + (pet ? '를 ' : '을 ') : '') + VB + '했습니다. ' + (d.c === 'floor' ? '칠할 칸을 누르거나 「전체 깔기」를 누르시길 바랍니다' : '놓을 칸을 누르시길 바랍니다'));
          }).catch(function () { ok.disabled = false; toast('구매하지 못했습니다', true); });
        });
      });
    });
  }


  /* ---------- 방명록(내 공방) + 설정 ---------- */
  function viewGuest(el) {
    el.innerHTML = '<p class="ws-note">불러오는 중…</p>';
    rpc('ds_ws_view', { p_pub: S.me.profile.pub }).then(function (v) {
      var g = (v && v.guest) || [];
      el.innerHTML = '<div class="ws-sec"><label class="ws-sw"><input type="checkbox" id="ws-gon"' + (S.me.profile.guest_on ? ' checked' : '') + '> 방명록 받기</label></div>'
        + (g.length ? '<ul class="ws-gb">' + g.map(gbItem).join('') + '</ul>' : '<p class="ws-note">아직 남겨진 방명록이 없습니다. 「둘러보기」에서 이웃 공방에 먼저 놀러 가 보시길 바랍니다.</p>');
      $('ws-gon').addEventListener('change', function () { save({ guest_on: this.checked }); });
      el.onclick = gbDel(function () { viewGuest(el); });
    }).catch(function () { el.innerHTML = '<p class="ws-note">방명록을 불러오지 못했습니다.</p>'; });
  }
  function gbItem(x) { return '<li><div class="h"><b>' + esc(x.who) + '</b><span class="grow">' + esc(new Date(x.at).toLocaleDateString('ko-KR')) + '</span>' + (x.pub ? '<a href="?v=' + esc(x.pub) + '">공방</a>' : '') + (x.mine || (S.me.profile && S.visit == null) ? ' <button type="button" class="btn sm" data-gd="' + x.id + '">지우기</button>' : '') + '</div><p>' + esc(x.body) + '</p></li>'; }
  function gbDel(after) { return function (e) { var b = e.target.closest('[data-gd]'); if (!b) return; if (!confirm('이 방명록을 지우시겠습니까?')) return; rpc('ds_ws_guest_del', { p_id: +b.getAttribute('data-gd') }).then(function () { toast('지웠습니다'); after(); }).catch(function () { toast('지우지 못했습니다', true); }); }; }
  function viewMine(el) {
    var p = S.me.profile;
    /* 추구미 기본 세트(1인 1회, sql/1150) — 기본 세트가 생기기 전에 공방을 연 분께 받을 수 있게 보여 줍니다 */
    var kitOn = Object.prototype.hasOwnProperty.call(p, 'starter') && !p.starter && C.STARTER && C.STARTER[p.theme];
    var thn = (C.THEMES.filter(function (t) { return t.k === p.theme; })[0] || {}).n || '';
    var kitHtml = kitOn ? '<div class="ws-sec ws-kit" data-ds-new="2026-11-14"><h2>' + esc(thn) + ' 기본 세트</h2><div class="ws-pick"><img alt="" src="' + E.snapshot(C.defaultLayout(p.theme), C.defaultAvatar(p.theme)) + '"><p class="ws-note">고른 추구미에 맞는 바닥·나무·가구·장식·앞치마를 한 번 받습니다. 받은 물건은 꾸미기와 아바타에서 쓸 수 있습니다.</p></div>'
      + '<div class="row"><button type="button" class="btn pri" data-kit="apply">받고 이 모습으로 바꾸기</button><button type="button" class="btn" data-kit="keep">받기만 하기</button></div></div>' : '';
    /* 오늘의 한마디 · 출석 · 도감(모은 꾸밈) — v3.21.0 */
    var sell = C.ITEMS.filter(function (d) { return !d.a; }), have = sell.filter(function (d) { return owns(d.k); }).length;
    var cats = [['theme', '추구미'], ['furn', '가구'], ['plant', '식물·자연'], ['deco', '장식'], ['pet', '반려동물'], ['floor', '바닥'], ['svc', '서비스 물건'], ['av', '아바타'], ['dk', '다꾸']];
    var dex = cats.map(function (c) { var all = sell.filter(function (d) { return d.c === c[0]; }), h = all.filter(function (d) { return owns(d.k); }).length; return '<li><span>' + c[1] + '</span><i><b style="width:' + Math.round(h / Math.max(1, all.length) * 100) + '%"></b></i><em>' + h + '/' + all.length + '</em></li>'; }).join('');
    var att = S.me.att_streak || 0;
    var extra = '<div class="ws-sec" data-ds-new="2026-11-14"><h2>오늘의 한마디</h2><form class="ws-st" id="ws-stf"><input class="ws-in" id="ws-stt" maxlength="40" value="' + esc(p.status || '') + '" placeholder="아바타 머리 위에 보일 한마디 (40자)"><button type="submit" class="btn pri">올리기</button></form><p class="ws-note">내 공방에 들른 이웃에게도 보입니다.</p></div>'
      + '<div class="ws-sec" data-ds-new="2026-11-14"><h2>출석</h2><div class="ws-att">' + [1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<i class="' + (att && i <= ((att - 1) % 7) + 1 ? 'on' : '') + '">' + i + '</i>'; }).join('') + '</div><p class="ws-note">' + (S.me.attended ? '오늘 출석했습니다 · ' : '') + '연속 ' + att + '일 · 공방을 열면 하루 한 번 출석하고 크레딧을 받습니다. 7일 연속마다 보너스가 있습니다.</p></div>'
      + '<div class="ws-sec" data-ds-new="2026-11-14"><h2>도감 <small>' + have + '/' + sell.length + ' (' + Math.round(have / sell.length * 100) + '%)</small></h2><ul class="ws-dex">' + dex + '</ul>'
      + '<p class="ws-note">칭호 「' + esc(title(Object.assign({ owned_n: have }, S.me.social || {}))) + '」 · 꾸밈을 모으고, 이웃이 들르고 하트를 누를수록 칭호가 올라갑니다.</p></div>';
    var T = window.WS_TITLES;
    extra += '<div class="ws-sec" id="ws-titles" data-ds-new="2026-11-14"><h2>기록 칭호 <small>' + (TS ? Object.keys(TS.owned || {}).length : 0) + '/' + (T ? T.LIST.length : 100) + '</small></h2><p class="ws-note">여섯 서비스의 기록과 공방 활동으로 얻습니다. ★이 많을수록 어렵습니다. 얻은 칭호를 누르면 대표 칭호가 되어 이웃에게 보입니다.</p><div id="ws-tl">' + (TS ? titleGrid(TS.owned || {}, TS.stats, TS.pick, true) : '<p class="ws-note">불러오는 중…</p>') + '</div></div>'
      + '<div id="ws-demo"></div>' + '<div class="ws-sec" data-ds-new="2026-11-14"><h2>다녀간 이웃</h2><p class="ws-note">최근 30일 동안 들러 준 이웃에게 고마움을 전할 수 있습니다(이웃마다 하루 한 번).</p><ul class="ws-vis" id="ws-vis"><li class="ws-note">불러오는 중…</li></ul></div>';
    el.innerHTML = extra + kitHtml + '<p class="ws-note">물건을 누르면 그 서비스로 바로 갑니다. 금고는 가계부, 반려동물 집과 반려동물은 반려동물, 책상은 이력서, 운동 기구는 운동, 우편함은 경조사, 계산대는 매출·손익입니다. 벽 달력은 캘린더, 게시판은 커뮤니티, 내 컴퓨터는 작은 놀이 모음입니다. 아바타를 누르면 모습을 바꿀 수 있습니다.</p>'
      + '<div class="ws-sec"><h2>공방 설정</h2><input class="ws-in" id="ws-nm" maxlength="20" value="' + esc(p.name || '') + '" placeholder="공방 이름">'
      + '<div class="ws-chips" id="ws-tth">' + THL().map(function (t) { return '<button type="button" data-tt="' + t.k + '" aria-pressed="' + (t.k === p.theme) + '">' + esc(t.n) + '</button>'; }).join('') + '</div>'
      + '<label class="ws-sw"><input type="checkbox" id="ws-pub"' + (p.is_public ? ' checked' : '') + '> 이웃에게 내 공방 공개</label>'
      + '<button type="button" class="btn pri" id="ws-setsave" style="margin-top:6px">설정 저장</button></div>'
      + (S.me.admin ? '<div class="ws-sec"><h2>슈퍼어드민</h2><p class="ws-note">전용 아이템은 상점의 「슈퍼어드민 전용」과 꾸미기·아바타에 보입니다.</p></div>' : '');
    var tth = p.theme;
    if (!TS) titlesSync(true).then(function () { if (S.tab === 'mine' && !S.visit && $('ws-tl')) $('ws-tl').innerHTML = titleGrid(TS ? TS.owned : {}, TS && TS.stats, TS && TS.pick, true); });
    $('ws-tl').onclick = function (e) { var b = e.target.closest('[data-pick]'); if (!b) return; var k = b.getAttribute('data-pick'), nk = TS && TS.pick === k ? null : k;
      rpc('ds_titles_pick', { p_key: nk }).then(function (r) { if (!r || !r.ok) return toast(why(r), true); TS.pick = nk; S.me.social = S.me.social || {}; S.me.social.title = nk; $('ws-tl').innerHTML = titleGrid(TS.owned, TS.stats, nk, true); var so = $('ws-soc'); if (so) { so.outerHTML = socialLine(S.me.social, true); bindSocial(); } toast(nk ? '대표 칭호를 바꿨습니다' : '대표 칭호를 내렸습니다'); }).catch(function () { toast('바꾸지 못했습니다', true); }); };
    /* 촬영용 데모 계정에만 보이는 「촬영 처음 상태로」(sql/1156) — 실제 회원에게는 보이지 않음 */
    rpc('ds_demo_me').then(function (role) {
      var box = $('ws-demo'); if (!box || role !== 'owner') return;
      box.innerHTML = '<div class="ws-sec"><h2>촬영 처음 상태로</h2><p class="ws-note">촬영용 계정에만 보입니다. 누르면 공방 배치·아바타·크레딧(3,000)·경조사 첫 기록 칭호·고마움 전하기를 처음 상태로 되돌려 같은 장면을 다시 찍을 수 있습니다.</p><button type="button" class="btn" id="ws-demoreset">처음 상태로 되돌리기</button></div>';
      $('ws-demoreset').onclick = function () { var b = this; if (!confirm('촬영 처음 상태로 되돌리시겠습니까?')) return; b.disabled = true;
        rpc('ds_demo_reset').then(function (r) { if (!r || !r.ok) { b.disabled = false; return toast('되돌리지 못했습니다', true); } TS = null; toast('처음 상태로 되돌렸습니다'); return load().then(function () { render(); }); }).catch(function () { b.disabled = false; toast('되돌리지 못했습니다', true); }); };
    }).catch(function () {});
    rpc('ds_ws_visitors').then(function (list) {
      var ul = $('ws-vis'); if (!ul) return; list = list || [];
      var P = window.WS_PLAY;
      ul.innerHTML = list.length ? list.map(function (v) { return '<li><span class="who">' + (v.pub ? '<a href="?v=' + esc(v.pub) + '">' + esc(v.who) + '</a>' : esc(v.who)) + ' <small>' + esc(String(v.day).slice(5).replace('-', '/')) + '</small></span>' + (v.thanked ? '<em>오늘 고마움을 전했습니다</em>' : '<span class="tk">' + (P ? P.TREAT.map(function (t) { return '<button type="button" data-th="' + esc(v.id) + '" data-k="' + t[0] + '" aria-label="' + esc(v.who) + '님께 ' + t[1] + ' 보내기" title="' + t[1] + '">' + P.ico(t[5]) + '</button>'; }).join('') : '') + '</span>') + '</li>'; }).join('') : '<li class="ws-note">아직 다녀간 이웃이 없습니다.</li>';
      ul.onclick = function (e) { var b = e.target.closest('[data-th]'); if (!b) return; b.disabled = true;
        rpc('ds_ws_thank', { p_id: b.getAttribute('data-th'), p_kind: b.getAttribute('data-k') }).then(function (r) { if (!r || !r.ok) { b.disabled = false; return toast(r && r.why === 'already' ? '오늘은 이미 고마움을 전했습니다' : why(r), true); } var li = b.closest('li'); li.querySelector('.tk').outerHTML = '<em>고마움을 전했습니다</em>'; toast('고마움을 전했습니다. 이웃에게 알림이 갑니다'); }).catch(function () { b.disabled = false; toast('보내지 못했습니다', true); }); };
    }).catch(function () { var ul = $('ws-vis'); if (ul) ul.innerHTML = '<li class="ws-note">불러오지 못했습니다.</li>'; });
    $('ws-stf').addEventListener('submit', function (e) {
      e.preventDefault(); var t = $('ws-stt').value.trim();
      if (t && window.DS_GUARD) { var g = DS_GUARD.screen([t]); if (!g.ok || (DS_GUARD.hasMore && DS_GUARD.hasMore(t))) return toast(g.message || DS_GUARD.MSG_BAD, true); }
      rpc('ds_ws_status', { p_text: t }).then(function (r) { if (!r || !r.ok) return toast(why(r), true); p.status = r.status; if (S.play) S.play.setStatus(r.status); toast(r.status ? '한마디를 올렸습니다' : '한마디를 지웠습니다'); }).catch(function () { toast('올리지 못했습니다', true); });
    });
    if (kitOn) el.querySelector('.ws-kit').addEventListener('click', function (e) {
      var b = e.target.closest('[data-kit]'); if (!b) return; var apply = b.getAttribute('data-kit') === 'apply';
      if (apply && !confirm('지금 꾸민 배치와 아바타 앞치마가 기본 세트 모습으로 바뀝니다. 바꾸시겠습니까?')) return;
      var lay = apply ? C.defaultLayout(p.theme) : S.lay, av = apply ? Object.assign({}, S.av, { apron: 'apron_' + p.theme }) : S.av;
      b.disabled = true;
      rpc('ds_ws_save', { p_layout: lay, p_avatar: av, p_set: { theme: p.theme } }).then(function (r) {
        if (!r || !r.ok) { b.disabled = false; return toast(why(r), true); }
        try { localStorage.setItem('ds.ws.cache', JSON.stringify({ l: lay, a: av, m: p.mode })); } catch (x) {}
        toast(apply ? '기본 세트를 받고 모습을 바꿨습니다' : '기본 세트를 받았습니다. 꾸미기에서 놓을 수 있습니다');
        return load().then(function () { render(); });
      }).catch(function () { b.disabled = false; toast('받지 못했습니다', true); });
    });
    $('ws-tth').addEventListener('click', function (e) { var b = e.target.closest('[data-tt]'); if (!b) return; tth = b.getAttribute('data-tt'); this.querySelectorAll('[data-tt]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); });
    $('ws-setsave').addEventListener('click', function () {
      var nm = $('ws-nm').value.trim(); if (nm && window.DS_GUARD) { var g = DS_GUARD.screen([nm]); if (!g.ok || (DS_GUARD.hasMore && DS_GUARD.hasMore(nm))) return toast(g.message || DS_GUARD.MSG_BAD, true); }
      var mode = 'ws';
      save({ name: nm || null, theme: tth, is_public: $('ws-pub').checked, mode: mode }).then(function (ok) { if (ok) { try { localStorage.setItem('ds.ws.mode', mode); } catch (e) {} render(); } });
    });
  }

  /* ---------- 둘러보기 ---------- */
  function viewExplore(el) {
    var so = S.exSort || 'new';
    el.innerHTML = '<div class="ws-chips" id="ws-exs">' + [['new', '새로 꾸민'], ['hot', '인기'], ['nb', '내 이웃']].map(function (c) { return '<button type="button" data-exs="' + c[0] + '" aria-pressed="' + (so === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div><div id="ws-exl"><p class="ws-note">불러오는 중…</p></div>';
    el.onclick = function (e) { var b = e.target.closest('[data-exs]'); if (b) { S.exSort = b.getAttribute('data-exs'); viewExplore(el); } };
    (so === 'nb' ? rpc('ds_ws_neighbors') : rpc('ds_ws_explore', { p_limit: 24, p_sort: so })).then(function (list) {
      list = (list || []).filter(function (x) { return x.layout; });
      $('ws-exl').innerHTML = list.length ? '<div class="ws-ex">' + list.map(function (x) {
        var t = C.THEMES.filter(function (th) { return th.k === x.theme; })[0], img = '';
        try { img = E.snapshot(x.layout, x.avatar); } catch (e) {}
        return '<a href="?v=' + esc(x.pub) + '"><img alt="" src="' + img + '"><b>' + esc(x.name || x.owner + '님의 공방') + '</b><small>' + esc((t ? t.n + ' · ' : '') + x.owner) + (x.hearts ? ' · ♥ ' + num(x.hearts) : '') + '</small>' + (x.status ? '<q>' + esc(x.status) + '</q>' : '') + '</a>';
      }).join('') + '</div>' : '<p class="ws-note">' + (so === 'nb' ? '아직 맺은 이웃이 없습니다. 이웃 공방에서 「이웃 맺기」를 누르면 여기 모입니다.' : '아직 공개된 공방이 없습니다.') + '</p>';
    }).catch(function () { $('ws-exl').innerHTML = '<p class="ws-note">불러오지 못했습니다.</p>'; });
  }

  /* ---------- 랭킹(v3.25.0) — 공개한 공방만, 크레딧은 쓰지 않음(sql/1155) ---------- */
  var RK = [['title_score', '칭호 별', '★', '칭호의 ★(어려움)을 모두 더한 점수'], ['titles', '칭호 수', '개', '얻은 기록 칭호 수'], ['dex', '도감', '종', '모은 꾸밈 종류(무료 포함, 전용 제외)'],
    ['hearts', '하트', '개', '내 공방이 받은 하트'], ['visits', '방문', '번', '내 공방에 이웃이 들른 횟수'], ['followers', '이웃', '명', '나를 이웃으로 맺은 사람'], ['attend', '출석', '일', '공방에 출석한 날']];
  function viewRank(el) {
    var kd = S.rkKind || 'title_score', K = RK.filter(function (x) { return x[0] === kd; })[0] || RK[0];
    el.innerHTML = '<div class="ws-chips" id="ws-rks">' + RK.map(function (c) { return '<button type="button" data-rk="' + c[0] + '" aria-pressed="' + (kd === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>'
      + '<p class="ws-note">' + esc(K[3]) + ' 순서입니다. 이웃에게 공개한 공방만 순위에 오르며, 크레딧은 순위에 쓰지 않습니다.</p><div id="ws-rkl"><p class="ws-note">불러오는 중…</p></div>';
    el.onclick = function (e) { var b = e.target.closest('[data-rk]'); if (b) { S.rkKind = b.getAttribute('data-rk'); viewRank(el); } };
    function val(v) { return K[2] === '★' ? '★ ' + num(v) : num(v) + K[2]; }
    function row(x, me) {
      var img = ''; try { var A = x.avatar || {}; img = E.thumb('av_skin_' + (A.skin || '0'), A, 1); } catch (e) {}
      var tn = titleName({ title: x.title }), rk = x.rank | 0;
      return '<li class="' + (me ? 'me' : '') + (rk && rk <= 3 ? ' r' + rk : '') + '"><span class="rkn">' + (rk || '-') + '</span>' + (img ? '<img alt="" src="' + img + '">' : '<i></i>')
        + '<span class="who">' + (x.pub ? '<a href="?v=' + esc(x.pub) + '">' + esc(x.name || x.owner + '님의 공방') + '</a>' : esc(x.name || x.owner)) + '<small>' + esc([x.owner && x.owner !== x.name ? x.owner : '', x.title && tn ? tn : ''].filter(Boolean).join(' · ')) + '</small></span><b>' + val(x.v) + '</b></li>';
    }
    rpc('ds_ws_rank', { p_kind: kd, p_limit: 50 }).then(function (r) {
      var box = $('ws-rkl'); if (!box || S.tab !== 'rank') return;
      if (!r || !r.ok) { box.innerHTML = '<p class="ws-note">불러오지 못했습니다.</p>'; return; }
      var top = r.top || [], m = r.mine || {};
      var mine = m.state === 'public' ? '<h3 class="ws-rkme">내 순위</h3><ul class="ws-rk">' + row(Object.assign({}, m, { rank: m.v > 0 ? m.rank : 0 }), true) + '</ul>'
        : m.state === 'private' ? '<p class="ws-note">내 공방은 공개하지 않아 순위에 오르지 않습니다(내 기록 ' + val(m.v || 0) + '). 「내 공방」의 공방 설정에서 공개하면 함께 겨룰 수 있습니다.</p>'
        : '<p class="ws-note">공방을 열면 순위에 함께 오릅니다.</p>';
      box.innerHTML = (top.length ? '<ul class="ws-rk">' + top.map(function (x) { return row(x, x.me); }).join('') + '</ul>' : '<p class="ws-note">아직 순위에 오른 공방이 없습니다.</p>') + mine
        + (r.total > top.length ? '<p class="ws-note">' + num(r.total) + '곳 가운데 위 ' + top.length + '곳을 보여 드립니다.</p>' : '');
    }).catch(function () { var box = $('ws-rkl'); if (box) box.innerHTML = '<p class="ws-note">불러오지 못했습니다.</p>'; });
  }

  function body() {
    var el = $('ws-body'); if (!el) return; el.onclick = null;
    if (S.tab === 'edit') viewEdit(el); else if (S.tab === 'avatar') viewAvatar(el); else if (S.tab === 'shop') viewShop(el);
    else if (S.tab === 'guest') viewGuest(el); else if (S.tab === 'explore') viewExplore(el); else if (S.tab === 'rank') viewRank(el); else viewMine(el);
  }

  /* ---------- 이웃 공방 놀러 가기 ---------- */
  /* 이웃 공방에 놓인 물건·아바타 옷 — 눌러서 바로 구매·입양(대표 지시 2026-11-14) */
  function visitKeys(v) {
    var seen = {}, out = [];
    function put(k) { var d = D(k); if (!d || seen[k] || d.a || d.c === 'fx') return; seen[k] = 1; out.push(d); }
    ((v.layout && v.layout.it) || []).forEach(function (it) { put(it[0]); });
    ((v.layout && v.layout.fl) || []).forEach(put);
    var A = v.avatar || {}; Object.keys(A).forEach(function (kk) { if (kk !== 'skin') put('av_' + kk + '_' + A[kk]); });
    var ORD = ['theme', 'svc', 'furn', 'plant', 'deco', 'pet', 'floor', 'av'];
    return out.filter(function (d) { return d.p; }).sort(function (a, b) { return ORD.indexOf(a.c) - ORD.indexOf(b.c); });
  }
  function visitItemsHtml(v) {
    var L = visitKeys(v); if (!L.length) return '';
    return '<div class="ws-sec" data-ds-new="2026-11-14"><h2>이 공방의 물건</h2><p class="ws-note">' + esc(v.owner) + '님이 놓은 물건과 입은 옷입니다. 누르면 바로 구매(반려동물은 입양)할 수 있습니다.</p><div class="ws-grid" id="ws-vit">'
      + L.map(function (d) { var n = S.me && S.me.owned ? (S.me.owned[d.k] | 0) : 0, single = d.c === 'av' || d.c === 'svc';
        return '<button type="button" class="ws-card" data-vb="' + d.k + '">' + (n ? '<span class="own">' + (single ? '가짐' : n + (d.c === 'floor' ? '칸' : d.c === 'pet' ? '마리' : '개')) + '</span>' : '') + '<img alt="" src="' + E.thumb(d.k, d.c === 'av' ? v.avatar : null) + '"><b>' + esc(d.n) + '</b><small>' + (n && single ? '가짐' : (d.c === 'floor' ? '한 칸 ' : '') + num(d.p) + ' 크레딧') + '</small></button>'; }).join('') + '</div></div>';
  }
  function visitBuy(k) {
    var d = D(k); if (!d) return; if (!S.me || !S.me.profile || !S.me.profile.layout) return toast('내 공방을 먼저 열어 주시길 바랍니다', true);
    if (!d.p) return toast('「' + d.n + '」는 무료라 내 공방에서 바로 쓸 수 있습니다');
    if ((d.c === 'av' || d.c === 'svc') && (S.me.owned[k] | 0) > 0) return toast('이미 가지고 있습니다');
    buy(k);
  }
  function viewVisit() {
    var v = S.visit;
    if (!v.ok) { $('app').innerHTML = '<div class="ws-top"><h1>이웃 공방</h1></div><p class="ws-note">' + (v.why === 'private' ? '공개되지 않았거나 없는 공방입니다.' : '불러오지 못했습니다.') + '</p><p><a class="btn" href="/workshop/">내 공방으로</a></p>'; return; }
    var t = C.THEMES.filter(function (th) { return th.k === v.theme; })[0];
    $('app').innerHTML = '<div class="ws-top"><h1>' + esc(v.name || v.owner + '님의 공방') + '</h1>' + (S.me ? credits() : '') + '</div>'
      + '<p class="ws-sub">' + esc(v.owner) + '님 · ' + esc(t ? t.n : '장인의 공방') + '</p>'
      + '<div class="ws-stage" id="ws-stage"><canvas aria-label="이웃 공방 그림"></canvas><div class="ws-lbls" id="ws-lbls"></div></div>'
      + socialLine(v, !!v.mine) + '<div id="ws-play"></div>'
      + '<div class="ws-bar st"><a class="btn" href="/workshop/">내 공방으로</a><a class="btn" href="/workshop/?tab=explore">다른 공방 둘러보기</a>' + (v.mine ? '' : '<button type="button" class="btn pri" id="ws-gift">선물하기</button>') + '</div>'
      + (v.mine ? '' : visitItemsHtml(v))
      + '<div class="ws-sec"><h2>방명록</h2>' + (v.guest_on ? '<textarea class="ws-in" id="ws-gbt" maxlength="200" placeholder="따뜻한 한마디를 남겨 주시길 바랍니다 (200자까지)"></textarea><button type="button" class="btn pri" id="ws-gbs" style="margin-top:6px">남기기</button>' : '<p class="ws-note">이 공방은 방명록을 받지 않습니다.</p>')
      + '<ul class="ws-gb" id="ws-gbl" style="margin-top:10px">' + (v.guest || []).map(gbItem).join('') + '</ul></div>';
    stageInit($('ws-stage').querySelector('canvas'), v.layout, v.avatar || C.DEFAULT_AV, false);
    bindSocial();
    var vi = $('ws-vit'); if (vi) vi.onclick = function (e) { var b = e.target.closest('[data-vb]'); if (b) visitBuy(b.getAttribute('data-vb')); };
    var gs = $('ws-gbs'); if (gs) gs.addEventListener('click', function () {
      var tx = $('ws-gbt').value.trim(); if (!tx) return toast('한마디를 적어 주시길 바랍니다', true);
      if (window.DS_GUARD) { var g = DS_GUARD.screen([tx]); if (!g.ok) return toast(g.message, true); if (DS_GUARD.hasMore && DS_GUARD.hasMore(tx)) return toast(DS_GUARD.MSG_BAD, true); }
      gs.disabled = true;
      rpc('ds_ws_guest_add', { p_pub: v.pub, p_body: tx }).then(function (r) { gs.disabled = false; if (!r || !r.ok) return toast(why(r), true); toast('방명록을 남겼습니다'); return openVisit(v.pub); }).catch(function () { gs.disabled = false; toast('남기지 못했습니다', true); });
    });
    $('ws-gbl').onclick = gbDel(function () { openVisit(v.pub); });
    var gf = $('ws-gift'); if (gf) gf.addEventListener('click', function () { gift(v); });
  }
  function gift(v) {
    var cat = 'furn';
    var close = modal('<h3>' + esc(v.owner) + '님께 선물하기</h3><p class="ws-note">내 크레딧으로 구매해 보냅니다. 하루 다섯 번까지 보낼 수 있습니다.</p><div class="ws-chips" id="gf-c"></div><div class="ws-grid" id="gf-g" style="max-height:44vh;overflow:auto"></div>'
      + '<input class="ws-in" id="gf-m" maxlength="60" placeholder="함께 보낼 한마디 (선택)" style="margin-top:10px"><div class="row"><button type="button" class="btn" data-x="close">닫기</button><button type="button" class="btn pri" id="gf-ok" disabled>보내기</button></div>', function (ov) {
      var pick = null;
      function draw() {
        ov.querySelector('#gf-c').innerHTML = SCATS.filter(function (c) { return c[0] !== 'svc'; }).map(function (c) { return '<button type="button" data-c="' + c[0] + '" aria-pressed="' + (c[0] === cat) + '">' + c[1] + '</button>'; }).join('');
        ov.querySelector('#gf-g').innerHTML = C.ITEMS.filter(function (d) { return d.c === cat && !d.a && d.p; }).map(function (d) { return '<button type="button" class="ws-card" data-g="' + d.k + '" aria-pressed="' + (pick === d.k) + '"><img alt="" src="' + E.thumb(d.k) + '"><b>' + esc(d.n) + '</b><small>' + num(d.p) + ' 크레딧</small></button>'; }).join('');
        ov.querySelector('#gf-ok').disabled = !pick;
      }
      draw();
      ov.addEventListener('click', function (e) {
        var c = e.target.closest('[data-c]'); if (c) { cat = c.getAttribute('data-c'); return draw(); }
        var g = e.target.closest('[data-g]'); if (g) { pick = g.getAttribute('data-g'); return draw(); }
        if (e.target.id === 'gf-ok' && pick) {
          var m = ov.querySelector('#gf-m').value.trim(); if (m && window.DS_GUARD) { var gg = DS_GUARD.screen([m]); if (!gg.ok || (DS_GUARD.hasMore && DS_GUARD.hasMore(m))) return toast(gg.message || DS_GUARD.MSG_BAD, true); }
          if (!confirm('「' + D(pick).n + '」를 ' + num(D(pick).p) + ' 크레딧으로 보내시겠습니까?')) return;
          e.target.disabled = true;
          rpc('ds_ws_gift', { p_pub: v.pub, p_item: pick, p_msg: m || null }).then(function (r) { if (!r || !r.ok) { e.target.disabled = false; return toast(why(r), true); } S.me.credits = r.bal; toast('선물을 보냈습니다'); close(); var cr = $('app').querySelector('.ws-cred'); if (cr) cr.outerHTML = credits(); }).catch(function () { e.target.disabled = false; toast('보내지 못했습니다', true); });
        }
      });
    });
  }
  function openVisit(pub) { return rpc('ds_ws_view', { p_pub: pub }).then(function (v) { if (v && v.mine) { S.visit = null; history.replaceState(null, '', '/workshop/'); return render(); } S.visit = v || { ok: false }; if (v && v.ok) rpc('ds_ws_visit', { p_pub: pub }).then(function (x) { if (x && x.ok && S.visit === v) { v.today = x.today; v.visits = x.visits; var so = $('ws-soc'); if (so) { so.outerHTML = socialLine(v, false); bindSocial(); } } }).catch(function () {}); render(); }).catch(function () { S.visit = { ok: false }; render(); }); }

  /* ---------- 선물 도착 ---------- */
  function inbox() {
    var g = S.me.gifts || []; if (!g.length) return;
    modal('<h3>선물이 도착했습니다</h3><ul class="ws-gb">' + g.map(function (x) { var d = D(x.item); return '<li><div class="ws-pick">' + (d ? '<img alt="" src="' + E.thumb(x.item) + '">' : '') + '<div><b>' + esc(x.from) + '님</b>이 「' + esc(d ? d.n : x.item) + '」를 보냈습니다' + (x.msg ? '<p>' + esc(x.msg) + '</p>' : '') + '</div></div></li>'; }).join('') + '</ul><p class="ws-note">받은 물건은 「꾸미기」의 보관함에 있습니다.</p><div class="row"><button type="button" class="btn pri" data-x="close">확인</button></div>');
    rpc('ds_ws_gift_seen', { p_ids: g.map(function (x) { return x.id; }) }).catch(function () {});
    S.me.gifts = [];
  }

  function load() {
    return rpc('ds_ws_me').then(function (me) {
      S.me = me; S.me.owned = me.owned || {};
      if (me.admin) rpc('ds_ws_admin_claim').catch(function () {});
      var p = me.profile;
      if (p && p.layout && !me.attended) rpc('ds_ws_attend').then(function (a) {
        if (!a || !a.ok || a.already) return; S.me.attended = true; S.me.att_streak = a.streak;
        if (a.earned && a.earned.length) { S.me.credits = a.balance; var c = $('app') && $('app').querySelector('.ws-cred'); if (c) c.outerHTML = credits(); toast(a.earned.map(function (e) { return '+' + e.amount + ' 크레딧 ' + e.why; }).join(' · ') + ' (연속 ' + a.streak + '일)'); }
        if (S.tab === 'mine' && !S.visit) body();
      }).catch(function () {});
      if (p && p.layout) { S.lay = clone(p.layout); S.av = Object.assign({}, C.DEFAULT_AV, p.avatar || {}); if (!p.theme) p.theme = 'wood'; S.th = p.theme; S.shop = 'theme'; }
      if (q('cat') && SCATS.some(function (c) { return c[0] === q('cat'); })) S.shop = q('cat');   /* 홈 다이어리에서 「다꾸 상점」으로 바로(?tab=shop&cat=dk) */
      return me;
    });
  }
  /* 키보드 화살표로 아바타 걷기(대표 지시 2026-11-14) — 글을 쓰는 중이거나 꾸미기 중에는 쓰지 않습니다 */
  var KEYD = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  document.addEventListener('keydown', function (e) {
    var dv = KEYD[e.key]; if (!dv || e.altKey || e.ctrlKey || e.metaKey || !S.stage || S.tab === 'edit') return;
    var tg = e.target; if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
    if (document.querySelector('.ws-modal')) return;
    var key = S.play ? (S.visit ? 'me' : 'av') : 'av', p = S.stage.tileOf && S.stage.tileOf(key); if (!p) return;
    var x = Math.max(0, Math.min(6, p.x + dv[0])), y = Math.max(0, Math.min(6, p.y + dv[1])); if (x === p.x && y === p.y) return;
    e.preventDefault();
    if (S.play) S.play.walk(x, y); else if (S.stage.walkTo) S.stage.walkTo(x, y);
  });
  function boot() {
    return load().then(function () {
      var v = q('v'), t = q('tab'); if (t && TABS.some(function (x) { return x[0] === t; })) S.tab = t;
      if (v) return openVisit(v);
      render(); inbox(); titlesSync(false);
      if (q('pc') && S.me && S.me.profile && S.me.profile.layout) { try { history.replaceState(null, '', '/workshop/'); } catch (e) {} myPC(); }
    }).catch(function (e) {
      var msg = String(e && (e.message || e.code) || '');
      $('app').innerHTML = '<div class="ws-top"><h1>공방</h1></div><p class="ws-note">' + (/ds_ws_me|function|PGRST202|404/i.test(msg) ? '공방을 준비하고 있습니다. 곧 열립니다.' : '불러오지 못했습니다. 잠시 뒤 다시 열어 주시길 바랍니다.') + '</p><p><a class="btn" href="/">홈으로</a></p>';
    });
  }
  function init() {
    if (!window.supabase || !window.supabase.createClient || !window.WS_CAT || !window.WS_ENGINE) return setTimeout(init, 120);
    C = window.WS_CAT; E = window.WS_ENGINE;
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search)); return; }
      return boot();
    });
  }
  window.addEventListener('beforeunload', function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('DOMContentLoaded', init);
})();
