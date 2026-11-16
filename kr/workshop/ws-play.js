/* DATASMITH 공방 — 함께 놀기 (v3.21.0, 2026-11-14 대표 지시)
   · 같은 공방에 들어온 사람들이 서로의 아바타를 보고 함께 걸어 다닙니다(빈 칸을 누르면 그 칸으로 걸어감).
   · 대화: 말풍선으로 4초 보이고 아래 대화 목록에 남습니다. 서버에 저장하지 않고 지금 함께 있는 사람에게만 보냅니다.
     나쁜 말은 보내기 전과 받을 때 모두 거릅니다(DS_GUARD). 특정 사람의 말은 내 화면에서 가릴 수 있습니다.
   · 감정 표현: 인사·점프·춤·앉기·하트. 미니게임 「별 줍기」(45초, 혼자도 됨, 크레딧 없음).
   · 연결: 실시간 방송 채널(ws:공방 공개 번호). 연결이 안 되면 혼자 놀기로 동작합니다.
   · 색은 공방 화면 토큰만 씁니다. */
(function (root) {
  'use strict';
  var AVK = ['skin', 'hair', 'hairc', 'top', 'bot', 'shoe', 'apron', 'hat', 'acc'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cleanAv(a) { var o = {}, D = (root.WS_CAT && root.WS_CAT.DEFAULT_AV) || {}; AVK.forEach(function (k) { var v = a && a[k]; o[k] = typeof v === 'string' && /^[a-z0-9_]{1,20}$/.test(v) ? v : D[k]; }); return o; }
  function clip(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n); }
  function bad(t) { try { if (!root.DS_GUARD) return false; var g = root.DS_GUARD.screen([t]); return !g.ok || (root.DS_GUARD.hasMore && root.DS_GUARD.hasMore(t)); } catch (e) { return false; } }
  var EMO = [['wave', '인사'], ['jump', '점프'], ['dance', '춤'], ['sit', '앉기'], ['heart', '하트']];
  var GAME_S = 45;
  /* 대접하기(주인 → 지금 함께 있는 이웃) — 그림은 직접 그린 단순한 선 그림 */
  var TREAT = [['coffee', '커피', '따뜻한 커피를 내어 드렸습니다', '따뜻한 커피를 내어 주셨습니다', '커피 한 잔 드시겠습니까', '<path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M8 3v3M11 3v3"/>'],
    ['tea', '차', '향긋한 차를 따라 드렸습니다', '향긋한 차를 따라 주셨습니다', '차 한 잔 드시겠습니까', '<path d="M4 10h13v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2 2 0 0 1 0 4H16M9 4c1 1 1 2 0 3"/>'],
    ['cookie', '쿠키', '갓 구운 쿠키를 건넸습니다', '갓 구운 쿠키를 건네주셨습니다', '갓 구운 쿠키입니다', '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="10" r="1"/><circle cx="14" cy="9" r="1"/><circle cx="13" cy="14" r="1"/><circle cx="9" cy="15" r="1"/>'],
    ['flower', '꽃', '꽃 한 송이를 건넸습니다', '꽃 한 송이를 건네주셨습니다', '꽃 한 송이 드립니다', '<circle cx="12" cy="8" r="2.5"/><path d="M12 5.5a2.5 2.5 0 1 1 2.5 2.5M12 5.5A2.5 2.5 0 1 0 9.5 8M9.5 8A2.5 2.5 0 1 0 12 10.5M14.5 8A2.5 2.5 0 1 1 12 10.5M12 10.5V20M12 16c-2 0-3-1-4-3M12 18c2 0 3-1 4-3"/>']];
  function ico(i) { return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + i + '</svg>'; }

  function attach(o) {
    var stage = o.stage, box = o.stageBox, panel = o.panel, sb = o.sb, toast = o.toast || function () {};
    var meKey = o.owner ? 'av' : 'me', meNick = clip(o.nick || '이웃', 12) || '이웃', meAv = cleanAv(o.av);
    var sid = 'p' + Math.random().toString(36).slice(2, 10), ch = null, live = false, people = {}, muted = {}, lastSay = 0, sayN = {}, log = [];
    var game = null, scores = {}, best = 0; try { best = +localStorage.getItem('ds.ws.star.best') || 0; } catch (e) {}
    if (!o.owner) { var t0 = freeTile(); stage.addPlayer('me', meAv, t0.x, t0.y); }
    stage.setCtrl(true);

    /* 말풍선 층 */
    var bl = document.createElement('div'); bl.className = 'wsp-bub'; bl.setAttribute('aria-hidden', 'true'); box.appendChild(bl);
    var bubs = {};
    function bubble(key, text, cls) {
      var b = bubs[key]; if (!b) { b = bubs[key] = document.createElement('div'); bl.appendChild(b); }
      b.className = 'b' + (cls ? ' ' + cls : ''); b.textContent = text; b.hidden = false; clearTimeout(b._h);
      if (cls !== 'st') b._h = setTimeout(function () { if (key === meKey && o.status && o.owner) bubble(key, o.status, 'st'); else b.hidden = true; }, 4000);
      place();
    }
    function nameTag(key, text) { var k = 'n:' + key, b = bubs[k]; if (!b) { b = bubs[k] = document.createElement('div'); b.className = 'nm'; bl.appendChild(b); } b.textContent = text; b._k = key; place(); }
    function place() {
      var cv = box.querySelector('canvas'); if (!cv) return;
      Object.keys(bubs).forEach(function (k) { var b = bubs[k], key = b._k || k; if (b.hidden) return; var p = stage.screenOf(key); if (!p) { b.hidden = true; return; }
        var l = (p.x + cv.offsetLeft).toFixed(0) + 'px', t = (p.y + cv.offsetTop - (b.className === 'nm' ? -2 : 6)).toFixed(0) + 'px'; if (b.style.left !== l) b.style.left = l; if (b.style.top !== t) b.style.top = t; });
    }
    stage.onRender(function () { place(); checkStar(); });
    if (o.owner && o.status) bubble('av', o.status, 'st');
    if (!o.owner && o.ownerStatus) bubble('av', o.ownerStatus, 'st');
    nameTag(meKey, meNick);

    /* 아래 조작판 */
    panel.innerHTML = '<div class="wsp">'
      + '<div class="wsp-emo" role="group" aria-label="감정 표현">' + EMO.map(function (e) { return '<button type="button" data-emo="' + e[0] + '">' + e[1] + '</button>'; }).join('') + '</div>'
      + (o.owner ? '<div class="wsp-treat" role="group" aria-label="함께 있는 이웃에게 대접하기"><span>대접하기</span>' + TREAT.map(function (t) { return '<button type="button" data-treat="' + t[0] + '" aria-label="' + t[1] + ' 대접하기">' + ico(t[5]) + '<em>' + t[1] + '</em></button>'; }).join('') + '</div>' : '')
      + '<div class="wsp-row"><span class="wsp-who" id="wsp-who">혼자 있습니다</span><button type="button" class="btn" id="wsp-game">별 줍기</button></div>'
      + '<div class="wsp-game" id="wsp-gb" hidden></div>'
      + '<ul class="wsp-log" id="wsp-log" aria-live="polite"></ul>'
      + '<form class="wsp-say" id="wsp-say"><input class="ws-in" id="wsp-in" maxlength="60" autocomplete="off" placeholder="함께 있는 분께 한마디 (60자)" aria-label="대화 입력"><button type="submit" class="btn pri">보내기</button></form>'
      + '<p class="ws-note wsp-note">빈 칸을 누르면 아바타가 걸어갑니다. 대화는 저장되지 않고 지금 함께 있는 분께만 보이며, 나쁜 말은 걸러집니다. 이름을 누르면 그분의 말을 가릴 수 있습니다.</p></div>';
    var $ = function (id) { return panel.querySelector('#' + id); };
    panel.querySelector('.wsp-emo').addEventListener('click', function (e) { var b = e.target.closest('[data-emo]'); if (!b) return; var k = b.getAttribute('data-emo'); stage.emote(meKey, k); send('emo', { k: k }); });
    $('wsp-say').addEventListener('submit', function (e) {
      e.preventDefault(); var t = clip($('wsp-in').value, 60); if (!t) return;
      if (Date.now() - lastSay < 1500) return toast('조금 천천히 보내 주시길 바랍니다', true);
      if (bad(t)) return toast((root.DS_GUARD && root.DS_GUARD.MSG_BAD) || '보낼 수 없는 말이 있습니다', true);
      lastSay = Date.now(); $('wsp-in').value = ''; bubble(meKey, t); addLog(meNick, t, true); send('say', { tx: t });
    });
    $('wsp-log').addEventListener('click', function (e) { var b = e.target.closest('[data-mute]'); if (!b) return; var k = b.getAttribute('data-mute'); muted[k] = !muted[k]; toast(muted[k] ? '이분의 말을 내 화면에서 가렸습니다' : '다시 보입니다'); drawLog(); });
    $('wsp-game').addEventListener('click', function () { if (game) return; startGame(true); });
    var tr = panel.querySelector('.wsp-treat'); if (tr) tr.addEventListener('click', function (e) {
      var b = e.target.closest('[data-treat]'); if (!b) return; var t = TREAT.filter(function (x) { return x[0] === b.getAttribute('data-treat'); })[0];
      if (!Object.keys(people).length) return toast('지금 함께 있는 이웃이 없습니다. 「다녀간 이웃」에게 고마움을 전할 수 있습니다');
      if (Date.now() - (tr._at || 0) < 3000) return; tr._at = Date.now();
      bubble(meKey, t[4]); stage.emote(meKey, 'wave'); send('treat', { k: t[0] }); toast('함께 있는 이웃에게 ' + t[2]);
    });
    function addLog(who, t, mine, key) { log.push({ w: who, t: t, m: mine, k: key }); if (log.length > 30) log.shift(); drawLog(); }
    function drawLog() { var ul = $('wsp-log'); if (!ul) return; ul.innerHTML = log.filter(function (x) { return !x.k || !muted[x.k]; }).slice(-8).map(function (x) { return '<li' + (x.m ? ' class="me"' : '') + '>' + (x.k ? '<button type="button" data-mute="' + esc(x.k) + '" title="이분의 말 가리기">' + esc(x.w) + '</button>' : '<b>' + esc(x.w) + '</b>') + ' ' + esc(x.t) + '</li>'; }).join(''); ul.scrollTop = 1e6; }
    function who() { var n = Object.keys(people).length; $('wsp-who').textContent = n ? '지금 ' + (n + 1) + '명이 함께 있습니다' : (live ? '혼자 있습니다 · 이웃이 들어오면 함께 보입니다' : '혼자 놀기'); }

    /* 걷기 */
    function walk(x, y) { if (stage.walkActor(meKey, x, y)) { send('mv', { x: x, y: y }); track(); } }

    /* 실시간 채널 */
    function send(t, p) { if (!ch || !live) return; try { ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ t: t, f: sid }, p) }); } catch (e) {} }
    var trackT = 0;
    function track() { if (!ch || !live) return; clearTimeout(trackT); trackT = setTimeout(function () { var p = stage.tileOf(meKey) || { x: 3, y: 3 }; try { ch.track({ n: meNick, a: meAv, x: p.x, y: p.y, o: !!o.owner, s: sid }); } catch (e) {} }, 400); }
    function keyOf(f) { var p = people[f]; if (!p) return null; return p.o && !o.owner ? 'av' : 'r' + f; }
    function onMsg(m) {
      var d = m && m.payload; if (!d || typeof d.f !== 'string' || d.f === sid || !people[d.f]) return;
      var k = keyOf(d.f); if (!k) return;
      if (d.t === 'mv') stage.walkActor(k, +d.x, +d.y);
      else if (d.t === 'emo' && EMO.some(function (e) { return e[0] === d.k; })) stage.emote(k, d.k);
      else if (d.t === 'say') {
        var now = Date.now(); if (now - (sayN[d.f] || 0) < 900) return; sayN[d.f] = now;
        var t = clip(d.tx, 60);
        if (!t || bad(t) || muted[d.f]) return; bubble(k, t); addLog(people[d.f].n, t, false, d.f);
      }
      else if (d.t === 'treat' && people[d.f].o) { var t2 = TREAT.filter(function (x) { return x[0] === d.k; })[0]; if (!t2) return; bubble(k, t2[4]); stage.emote(meKey, 'heart'); toast(people[d.f].n + '님이 ' + t2[3]); addLog('알림', people[d.f].n + '님이 ' + t2[3]); }
      else if (d.t === 'game' && !game) startGame(false, d);
      else if (d.t === 'got' && game) { var i = game.stars.findIndex(function (s) { return s.id === d.id; }); if (i >= 0) { game.stars.splice(i, 1); stage.setStars(game.stars); score(d.f, people[d.f].n); if (game.host) spawn(); } }
      else if (d.t === 'star' && game && d.s && !game.stars.some(function (s) { return s.id === d.s.id; })) { game.stars.push({ id: String(d.s.id).slice(0, 12), x: d.s.x | 0, y: d.s.y | 0 }); stage.setStars(game.stars); }
    }
    function sync() {
      var st = ch.presenceState(), seen = {};
      Object.keys(st).forEach(function (k) { var e = st[k] && st[k][0]; if (!e || e.s === sid || typeof e.s !== 'string') return; seen[e.s] = 1;
        var isNew = !people[e.s]; people[e.s] = { n: clip(e.n, 12) || '이웃', o: !!e.o && !o.owner };
        var key = keyOf(e.s);
        if (key === 'av') { if (isNew) stage.placeActor('av', e.x, e.y); }
        else { stage.addPlayer(key, cleanAv(e.a), e.x | 0, e.y | 0); }
        nameTag(key, people[e.s].n);
        if (isNew) addLog('알림', people[e.s].n + '님이 들어왔습니다');
      });
      Object.keys(people).forEach(function (s) { if (seen[s]) return; var key = keyOf(s); addLog('알림', people[s].n + '님이 나갔습니다'); if (key !== 'av') stage.removePlayer(key); var b = bubs['n:' + key]; if (b) b.hidden = true; delete people[s]; });
      who();
    }
    try {
      if (sb && sb.channel && o.pub) {
        ch = sb.channel('ws:' + o.pub, { config: { broadcast: { self: false }, presence: { key: sid } } });
        ch.on('broadcast', { event: 'm' }, onMsg).on('presence', { event: 'sync' }, sync)
          .subscribe(function (s) { if (s === 'SUBSCRIBED') { live = true; who(); track(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { live = false; who(); } });
      }
    } catch (e) { ch = null; }
    who();

    /* 별 줍기 */
    function freeTile() { var oc = stage.occ ? stage.occ() : null, c = []; for (var q = 0; q < 49; q++) if (!oc || oc[q] < 0) c.push(q); var f = c[Math.floor(Math.random() * c.length)] || 24; return { x: f % 7, y: (f / 7) | 0 }; }
    function spawn() { if (!game) return; var t = freeTile(), s = { id: Math.random().toString(36).slice(2, 8), x: t.x, y: t.y }; game.stars.push(s); stage.setStars(game.stars); send('star', { s: s }); }
    function score(f, n) { scores[f] = scores[f] || { n: n, c: 0 }; scores[f].c++; drawGame(); }
    function startGame(host, d) {
      game = { host: host, until: host ? Date.now() + GAME_S * 1000 : Math.min(Date.now() + GAME_S * 1000, +d.until || 0), stars: [] }; scores = {};
      if (host) { for (var i = 0; i < 3; i++) { var t = freeTile(); game.stars.push({ id: Math.random().toString(36).slice(2, 8), x: t.x, y: t.y }); } send('game', { until: game.until, stars: game.stars }); }
      else (d.stars || []).slice(0, 10).forEach(function (s) { game.stars.push({ id: String(s.id).slice(0, 12), x: s.x | 0, y: s.y | 0 }); });
      stage.setStars(game.stars); $('wsp-game').disabled = true; $('wsp-gb').hidden = false; drawGame();
      toast('별 줍기 시작 — 별이 있는 칸을 눌러 먼저 가 보시길 바랍니다');
      game.iv = setInterval(function () { if (Date.now() >= game.until) endGame(); else drawGame(); }, 500);
    }
    function checkStar() {
      if (!game) return; var p = stage.tileOf(meKey); if (!p) return;
      var i = game.stars.findIndex(function (s) { return s.x === p.x && s.y === p.y; }); if (i < 0) return;
      var s = game.stars.splice(i, 1)[0]; stage.setStars(game.stars); score(sid, meNick + '(나)'); send('got', { id: s.id }); if (game.host || !live || !Object.keys(people).length) spawn();
    }
    function drawGame() {
      if (!game) return; var left = Math.max(0, Math.ceil((game.until - Date.now()) / 1000));
      var rows = Object.keys(scores).map(function (k) { return scores[k]; }).sort(function (a, b) { return b.c - a.c; });
      $('wsp-gb').innerHTML = '<b>별 줍기</b> 남은 시간 ' + left + '초 · ' + (rows.length ? rows.map(function (r) { return esc(r.n) + ' ' + r.c + '개'; }).join(' · ') : '아직 아무도 줍지 않았습니다');
    }
    function endGame() {
      clearInterval(game.iv); var mine = (scores[sid] && scores[sid].c) || 0, rows = Object.keys(scores).map(function (k) { return scores[k]; }).sort(function (a, b) { return b.c - a.c; });
      game = null; stage.setStars([]); $('wsp-game').disabled = false;
      if (mine > best) { best = mine; try { localStorage.setItem('ds.ws.star.best', String(best)); } catch (e) {} }
      $('wsp-gb').innerHTML = '<b>끝</b> ' + (rows.length ? esc(rows[0].n) + '님이 ' + rows[0].c + '개로 1등입니다. ' : '') + '내 기록 ' + mine + '개 · 최고 ' + best + '개';
      toast('별 줍기 끝 — ' + mine + '개를 주웠습니다');
    }

    return {
      walk: walk,
      setStatus: function (t) { o.status = t; if (o.owner) { if (t) bubble('av', t, 'st'); else if (bubs.av) bubs.av.hidden = true; } },
      detach: function () { try { if (ch) sb.removeChannel(ch); } catch (e) {} if (game) clearInterval(game.iv); bl.remove(); }
    };
  }
  root.WS_PLAY = { attach: attach, TREAT: TREAT, ico: ico };
})(window);
