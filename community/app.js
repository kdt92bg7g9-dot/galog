/* DATASMITH 커뮤니티 — 로그인한 모든 회원이 쓰는 SNS형 화면 (프로필 · 피드 · 글 · 댓글 · 좋습니다 · 신고)
   · 서버 호출은 Supabase(rpc · storage)만 씁니다. 외부 주소로 보내는 것은 없습니다.
   · 사용자가 쓴 글자는 모두 esc() 로 걸러서 그려요(innerHTML 에 날 것으로 넣지 않음). */
(function () {
  'use strict';
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var BUCKET = 'community-avatars', PAGE = 20, BODY_MAX = 1000, CMT_MAX = 300, BIO_MAX = 120, NICK_RE = /^[가-힣A-Za-z0-9_]{2,12}$/;
  var CODES = ['NEED_LOGIN', 'NEED_PROFILE', 'NICK_BAD', 'NICK_RESERVED', 'NICK_INVALID', 'NICK_TAKEN', 'CONSENT_REQUIRED', 'RESTRICTED', 'BAD_BODY', 'NOT_FOUND', 'NO_PERMISSION'];
  var ERR = {
    NEED_LOGIN: '로그인이 필요합니다. 다시 로그인해 주세요',
    NEED_PROFILE: '먼저 프로필을 만들어 주세요',
    NICK_INVALID: '닉네임은 띄어쓰기 없이 한글·영문·숫자·_ 2~12자로 정해 주세요',
    NICK_BAD: '욕설이나 부적절한 표현은 닉네임으로 쓸 수 없습니다',
    NICK_RESERVED: 'DATASMITH·관리·운영처럼 공식 계정으로 오해할 수 있는 표현은 쓸 수 없습니다',
    NICK_TAKEN: '이미 쓰는 닉네임입니다. 다른 닉네임을 입력해 주세요',
    CONSENT_REQUIRED: '동의 항목에 체크해 주세요',
    RESTRICTED: '지금은 커뮤니티 이용이 제한돼 있습니다. 커뮤니티 정책에서 이유와 이의 제기 방법을 확인해 주세요',
    BAD_BODY: '내용을 확인해 주세요. 비어 있거나 글자 수를 넘었습니다',
    NOT_FOUND: '이미 지워졌거나 찾을 수 없습니다',
    NO_PERMISSION: '이 작업을 할 수 있는 권한이 없습니다'
  };
  var REASONS = [['abuse', '욕설·비방'], ['privacy', '개인정보 노출'], ['spam', '광고·도배'], ['scam', '사기'], ['danger', '위험한 내용'], ['illegal', '불법 내용'], ['other', '기타']];
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10z"/></svg>';
  var BUBBLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/></svg>';
  var S = { sb: null, uid: null, me: null, suggest: '', cats: [], cat: '', feed: [], more: false, view: 'load', tid: null, thread: null, feedY: 0, busy: false, likeBusy: {}, tok: 0, pend: { blob: null, url: null, clear: false }, off: false };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function draw(h) { $('app').innerHTML = h; wsLinks(); }
  /* 공방 연결(v3.19.0): 글쓴이 별명 옆에 「공방」 바로 가기(공방을 공개한 분만), 위쪽에 「이웃 공방 둘러보기」. 서버 함수가 없으면 아무것도 붙이지 않음 */
  var WSP = {};
  function wsLinks() {
    if (!S.sb || S.wsOff) return;
    var top = document.querySelector('.cm-top .grow'); if (top && !top.querySelector('.cm-ws')) top.insertAdjacentHTML('beforeend', '<a class="cm-ws lnk" href="/workshop/?tab=explore" data-ds-new="2026-11-14" style="display:inline-block;margin-top:4px;font-size:12.5px">이웃 공방 둘러보기</a>');
    var bs = [].slice.call(document.querySelectorAll('.ph2 .who b')), need = [];
    bs.forEach(function (b) { var n = b.textContent.trim(); if (n && !(n in WSP) && need.indexOf(n) < 0) need.push(n); });
    function put() { bs.forEach(function (b) { var n = b.textContent.trim(), pub = WSP[n]; if (pub && !b.parentNode.querySelector('.cm-wsl')) b.insertAdjacentHTML('afterend', '<a class="cm-wsl lnk" href="/workshop/?v=' + esc(pub) + '" style="font-size:11.5px;margin-left:6px">공방</a>'); }); }
    if (!need.length) return put();
    need.forEach(function (n) { WSP[n] = WSP[n] || null; });
    Promise.resolve(S.sb.rpc('ds_ws_by_nicks', { p_nicks: need.slice(0, 60) })).then(function (r) { if (r && r.error) { S.wsOff = true; return; } var m = (r && r.data) || {}; Object.keys(m).forEach(function (k) { WSP[k] = m[k]; }); put(); }).catch(function () { S.wsOff = true; });
  }
  /* 마크다운 표시 — 글자를 먼저 esc() 로 모두 막은 뒤, 아래 규칙만 태그로 바꿔요(직접 쓴 HTML·이미지는 그려지지 않음).
     지원: **굵게** *기울임* ~~취소선~~ `코드` ```코드블록``` # 제목 > 인용 - 목록 1. 번호목록 [글자](https://주소) · 바로 쓴 https 주소 */
  function md(src) {
    var keep = [];
    function hold(h) { keep.push(h); return '\u0000' + (keep.length - 1) + '\u0000'; }
    var t = esc(String(src == null ? '' : src).replace(/\u0000/g, '').replace(/\r\n?/g, '\n'));
    t = t.replace(/```[^\n]*\n?([\s\S]*?)```/g, function (m, c) { return hold('<pre><code>' + c.replace(/\n$/, '') + '</code></pre>'); });
    t = t.replace(/`([^`\n]+)`/g, function (m, c) { return hold('<code>' + c + '</code>'); });
    function a(u, txt) { return hold('<a href="' + u + '" target="_blank" rel="noopener noreferrer nofollow">' + txt + '</a>'); }
    function inline(x) {
      x = x.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)"<>]+)\)/g, function (m, tx, u) { return a(u, tx); });
      x = x.replace(/(^|[\s(])(https?:\/\/[^\s<>"]+?)(?=[.,!?)]*(?:\s|$))/g, function (m, pre, u) { return pre + a(u, u); });
      x = x.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>').replace(/~~([^~\n]+?)~~/g, '<s>$1</s>');
      x = x.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\*)/g, '$1<i>$2</i>').replace(/(^|[^\w])_([^_\s][^_\n]*?)_(?!\w)/g, '$1<i>$2</i>');
      return x;
    }
    var lines = t.split('\n'), out = [], list = null, para = [];
    function flushP() { if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; } }
    function flushL() { if (list) { out.push('<' + list.t + '>' + list.i.join('') + '</' + list.t + '>'); list = null; } }
    lines.forEach(function (ln) {
      var m;
      if (/^\s*$/.test(ln)) { flushP(); flushL(); return; }
      if ((m = ln.match(/^(#{1,3})\s+(.+)$/))) { flushP(); flushL(); out.push('<h' + (m[1].length + 2) + '>' + inline(m[2]) + '</h' + (m[1].length + 2) + '>'); return; }
      if ((m = ln.match(/^&gt;\s?(.*)$/))) { flushP(); flushL(); out.push('<blockquote>' + inline(m[1]) + '</blockquote>'); return; }
      if ((m = ln.match(/^\s*([-*]|\d+\.)\s+(.+)$/))) {
        flushP(); var tg = /\d/.test(m[1]) ? 'ol' : 'ul';
        if (list && list.t !== tg) flushL();
        if (!list) list = { t: tg, i: [] };
        list.i.push('<li>' + inline(m[2]) + '</li>'); return;
      }
      flushL(); para.push(ln);
    });
    flushP(); flushL();
    return out.join('').replace(/<p>(\u0000\d+\u0000)<\/p>/g, function (m, k) { return keep[+k.replace(/\u0000/g, '')].indexOf('<pre') === 0 ? k : m; }).replace(/\u0000(\d+)\u0000/g, function (m, i) { return keep[+i]; });
  }
  function toast(t, err) {
    var e = $('toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.className = err ? 'err' : ''; e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, err ? 4500 : 2200);
  }
  function ini(nick) { var a = Array.from(String(nick || '').trim()); return (a[0] || '?').toUpperCase(); }
  function avUrl(p) { return SB_URL + '/storage/v1/object/public/' + BUCKET + '/' + String(p).split('/').map(encodeURIComponent).join('/'); }
  function av(nick, path, cls) {
    var c = 'av' + (cls ? ' ' + cls : '');
    if (path) return '<img class="' + c + '" src="' + esc(avUrl(path)) + '" alt="" data-ini="' + esc(ini(nick)) + '" loading="lazy">';
    return '<span class="' + c + '" aria-hidden="true">' + esc(ini(nick)) + '</span>';
  }
  document.addEventListener('error', function (e) {
    var t = e.target; if (!t || t.tagName !== 'IMG' || !t.hasAttribute('data-ini')) return;
    var s = document.createElement('span'); s.className = t.className; s.setAttribute('aria-hidden', 'true'); s.textContent = t.getAttribute('data-ini'); if (t.parentNode) t.parentNode.replaceChild(s, t);
  }, true);
  function ago(iso) {
    var d = new Date(iso), s = Math.floor((Date.now() - d.getTime()) / 1000);
    if (isNaN(s)) return '';
    if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전'; if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function errCode(e) { var m = String(e && (e.message || e.details || e.hint || e) || ''); for (var i = 0; i < CODES.length; i++) if (m.indexOf(CODES[i]) >= 0) return CODES[i]; return ''; }
  function isMissing(e) { var m = String(e && (e.message || e.code) || ''); return /42883|PGRST20[245]|Could not find the function|does not exist|schema cache/i.test(m); }
  function errText(e) {
    var c = errCode(e); if (c) return ERR[c];
    if (isMissing(e)) return '커뮤니티를 준비하고 있습니다. 조금 뒤에 다시 들어와 주세요';
    return '처리하지 못했습니다. 연결을 확인하고 다시 눌러 주세요';
  }
  function rpc(fn, args) {
    return Promise.resolve(S.sb.rpc(fn, args)).then(function (r) { if (r && r.error) throw r.error; return r ? r.data : null; });
  }
  function handle(e) {
    var c = errCode(e);
    if (c === 'NEED_LOGIN') { location.replace('/login.html?next=' + encodeURIComponent('/community/')); return true; }
    if (c === 'NEED_PROFILE' && S.view !== 'create') { S.me = { exists: false }; go('create'); toast(ERR.NEED_PROFILE, true); return true; }
    return false;
  }
  function fail(e) {
    if (handle(e)) return;
    var miss = isMissing(e);
    draw('<div class="card"><h2>' + (miss ? '커뮤니티를 준비하고 있습니다' : '불러오지 못했습니다') + '</h2><p class="sub">' + esc(errText(e)) + '</p><button class="btn pri" data-act="reload">다시 시도</button></div>');
  }

  /* ---------- 팝업(시트) ---------- */
  function sheet(html, ready) {
    var ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="sheet">' + html + '</div>';
    function close(v) { document.removeEventListener('keydown', key, true); if (ov.parentNode) ov.remove(); if (ov._res) ov._res(v); }
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(null); } }
    ov.addEventListener('click', function (e) {
      if (e.target === ov) return close(null);
      var b = e.target.closest('[data-m]'); if (b && b.getAttribute('data-m') === 'cancel') close(null);
    });
    document.addEventListener('keydown', key, true); document.body.appendChild(ov);
    var p = new Promise(function (res) { ov._res = res; });
    if (ready) ready(ov, close);
    var f = ov.querySelector('textarea,input,select'); if (f) f.focus();
    return p;
  }
  function confirmDlg(title, text, ok) {
    return sheet('<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn dng" data-m="ok">' + esc(ok) + '</button></div>', function (ov, close) {
      ov.querySelector('[data-m=ok]').addEventListener('click', function () { close(true); });
    }).then(function (v) { return v === true; });
  }

  /* ---------- 사진: 256px 정사각 jpeg ---------- */
  function squareJpeg(file) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('BAD_IMG'));
      if (file.size > 20 * 1024 * 1024) return rej(new Error('BIG_IMG'));
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) throw new Error('x');
          var m = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = 256;
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.imageSmoothingQuality = 'high';
          x.drawImage(im, (w - m) / 2, (h - m) / 2, m, m, 0, 0, 256, 256);
          c.toBlob(function (b) { URL.revokeObjectURL(u); b ? res(b) : rej(new Error('BAD_IMG')); }, 'image/jpeg', 0.86);
        } catch (e) { URL.revokeObjectURL(u); rej(new Error('BAD_IMG')); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('BAD_IMG')); };
      im.src = u;
    });
  }
  function rand() { var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function upload(blob) {
    var path = S.uid + '/' + rand() + '.jpg';
    return Promise.resolve(S.sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })).then(function (r) {
      if (r && r.error) throw new Error('UPLOAD'); return path;
    });
  }
  function dropPend() { if (S.pend.url) { try { URL.revokeObjectURL(S.pend.url); } catch (e) {} } S.pend = { blob: null, url: null, clear: false }; }
  function pendPath() { return S.me && S.me.exists && !S.pend.clear ? S.me.avatar_path : null; }
  function prevHtml() {
    var nick = ($('cm-nick') && $('cm-nick').value.trim()) || (S.me && S.me.nickname) || S.suggest || '';
    if (S.pend.url) return '<img class="av l" src="' + esc(S.pend.url) + '" alt="">';
    return av(nick, pendPath(), 'l');
  }
  function syncPhoto() {
    var p = $('av-prev'); if (p) p.innerHTML = prevHtml();
    var c = $('av-clear'); if (c) c.hidden = !(S.pend.url || pendPath());
  }
  function avatarEditor() {
    return '<div class="pro"><span id="av-prev">' + prevHtml() + '</span><div class="col"><button type="button" class="btn sm" data-act="pickPhoto">사진 고르기</button><button type="button" class="btn sm" id="av-clear" data-act="clearPhoto"' + (S.pend.url || pendPath() ? '' : ' hidden') + '>사진 빼기</button><span class="sub">선택 사항입니다. 256px 정사각으로 줄여서 올립니다</span></div></div><input type="file" id="cm-file" accept="image/*" hidden>';
  }

  /* ---------- 데이터 ---------- */
  function loadMe() { return rpc('community_my_profile').then(function (p) { S.me = p || { exists: false }; S.suggest = (p && p.suggest_nick) || ''; syncColor(); return S.me; }); }
  /* 내 「나의 색」을 커뮤니티 프로필에 맞춰 둡니다(다른 사람에게 내 이름이 그 색으로 보이도록). 서버 규칙이 없으면 조용히 지나갑니다. */
  function syncColor() { try { var k = localStorage.getItem('ds-me-color') || ''; if (S.me && S.me.exists && S._colorSynced !== k) { S._colorSynced = k; Promise.resolve(S.sb.rpc('community_color_set', { p_color: k || null })).catch(function () {}); } } catch (e) {} }
  function loadCats() { return rpc('community_categories').then(function (c) { S.cats = (c || []).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); }); }); }
  function loadFeed(reset) {
    var tok = ++S.tok, before = !reset && S.feed.length ? S.feed[S.feed.length - 1].created_at : null;
    return rpc('community_feed', { p_category: S.cat || null, p_before: before, p_limit: PAGE }).then(function (rows) {
      if (tok !== S.tok) return false; rows = rows || [];
      S.feed = reset ? rows : S.feed.concat(rows); S.more = rows.length >= PAGE; return true;
    });
  }
  function loadThread(id) { return rpc('community_thread', { p_id: id }).then(function (t) { S.thread = t; return t; }); }
  function enterFeed() {
    S.feed = []; S.more = false; S.loaded = false; S.view = 'feed'; render();
    return Promise.all([S.cats.length ? null : loadCats(), loadFeed(true)]).then(function () { S.loaded = true; if (S.view === 'feed') render(); }).catch(function (e) { S.loaded = true; if (!handle(e)) { S.view = 'feed'; render(); toast(errText(e), true); } });
  }
  function boot() {
    /* 프로필이 없어도 먼저 둘러볼 수 있게(2026-11-15 점검 — 들어오자마자 프로필 만들기부터 나와 그냥 나가는 문제). 글·댓글·좋아요를 누를 때 만들기로 안내 */
    return loadMe().then(function () { return enterFeed(); }).catch(fail);
  }

  /* ---------- 화면 ---------- */
  function go(v, keepY) {
    S.view = v; render(); if (!keepY) window.scrollTo(0, 0);
  }
  function render() {
    if (S.view === 'create') draw(viewCreate());
    else if (S.view === 'profile') draw(viewProfile());
    else if (S.view === 'thread') draw(viewThread());
    else if (S.view === 'feed') draw(viewFeed());
    afterRender();
  }
  function afterRender() {
    if (S.view === 'create') {
      var btn = $('cm-create'), box = $('cm-consent');
      if (btn) btn.disabled = true;
      if (window.DSCommunityConsent && box) DSCommunityConsent.mount(box, function (on) { if (btn) btn.disabled = !on || S.busy; });
      else if (box) box.textContent = '동의 항목을 불러오지 못했습니다. 새로 고침해 주세요';
    }
    if (S.view === 'feed' && S.feedY) { var y = S.feedY; S.feedY = 0; window.scrollTo(0, y); }
  }
  function meBtn() {
    var m = S.me || {};
    return '<button type="button" class="cm-me" data-act="profile" aria-label="내 프로필">' + av(m.nickname, m.avatar_path, 's') + '<span class="nm">' + esc(m.nickname || '') + '</span></button>';
  }
  function viewCreate() {
    return '<div class="card"><h1>프로필 만들기</h1><p class="sub" style="margin-top:4px">커뮤니티에서 쓸 프로필을 만듭니다. 프로필이 있어야 글을 볼 수 있습니다.</p>'
      + avatarEditor()
      + '<div class="fld"><label for="cm-nick">닉네임 (한글·영문·숫자·_ 2~12자)</label><input class="in" id="cm-nick" maxlength="12" autocomplete="off" value="' + esc(S.suggest || '') + '"></div>'
      + '<div class="fld"><label for="cm-bio">한 줄 소개 (선택)</label><input class="in" id="cm-bio" data-max="' + BIO_MAX + '" maxlength="' + BIO_MAX + '" autocomplete="off"><div class="cnt">0 / ' + BIO_MAX + '</div></div>'
      + '<div id="cm-consent"></div>'
      + '<div class="err2" id="cm-err" role="alert" hidden></div>'
      + '<button type="button" class="btn pri" id="cm-create" data-act="create" style="width:100%;margin-top:14px" disabled>프로필 만들기</button></div>';
  }
  function viewProfile() {
    var m = S.me || {};
    return '<button type="button" class="back2" data-act="toFeed">‹ 피드로</button><div class="card"><h1>내 프로필</h1><p class="sub" style="margin-top:4px">닉네임·소개·사진은 다른 회원에게 공개됩니다.</p>'
      + avatarEditor()
      + '<div class="fld"><label for="cm-nick">닉네임 (한글·영문·숫자·_ 2~12자)</label><input class="in" id="cm-nick" maxlength="12" autocomplete="off" value="' + esc(m.nickname || '') + '"></div>'
      + '<div class="fld"><label for="cm-bio">한 줄 소개 (선택)</label><input class="in" id="cm-bio" data-max="' + BIO_MAX + '" maxlength="' + BIO_MAX + '" autocomplete="off" value="' + esc(m.bio || '') + '"><div class="cnt">' + String(m.bio || '').length + ' / ' + BIO_MAX + '</div></div>'
      + '<div class="err2" id="cm-err" role="alert" hidden></div>'
      + '<button type="button" class="btn pri" id="cm-save" data-act="saveProfile" style="width:100%;margin-top:6px">저장</button>'
      + '<p class="cm-note"><a href="/policies/community.html" target="_blank" rel="noopener">커뮤니티 이용 정책</a> · <a href="/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a></p></div>';
  }
  function likeBtn(t) {
    return '<button type="button" class="pbtn" data-act="like" data-id="' + esc(t.id) + '" aria-pressed="' + !!t.liked + '" aria-label="좋습니다">' + HEART + '<span class="n num">' + (+t.likes || 0) + '</span></button>';
  }
  function head(t) {
    var a = t.author || {};
    return '<div class="ph2">' + av(a.nickname, a.avatar_path) + '<div class="who"><b' + ((window.DS_ME && DS_ME.nameAttr && DS_ME.nameAttr(a.name_color)) || '') + '>' + esc(a.nickname || '알 수 없음') + '</b><span>' + (t.category_name ? '<span class="chip">' + esc(t.category_name) + '</span>' : '') + esc(ago(t.created_at)) + (t.edited_at ? ' · 수정됨' : '') + '</span></div></div>';
  }
  function postHtml(t) {
    var long = String(t.body || '').length > 200 || (String(t.body || '').match(/\n/g) || []).length > 5;
    return '<article class="post" data-id="' + esc(t.id) + '">' + head(t)
      + '<div class="pbody md cl" data-act="open" data-id="' + esc(t.id) + '">' + md(t.body) + '</div>'
      + (long ? '<button type="button" class="more" data-act="open" data-id="' + esc(t.id) + '">자세히 보기</button>' : '')
      + '<div class="pact">' + likeBtn(t) + '<button type="button" class="pbtn" data-act="open" data-id="' + esc(t.id) + '" aria-label="댓글 ' + (+t.comments || 0) + '개">' + BUBBLE + '<span class="num">' + (+t.comments || 0) + '</span></button></div></article>';
  }
  function viewFeed() {
    var h = '<div class="cm-top"><div class="grow"><h1>커뮤니티</h1><p class="sub">회원끼리 이야기를 나누는 공간입니다</p></div>' + meBtn() + '</div>';
    h += '<button type="button" class="cm-compose" data-act="compose">' + av(S.me && S.me.nickname, S.me && S.me.avatar_path, 's') + '<span class="ph">나누고 싶은 이야기를 적어 보세요</span><b>글쓰기</b></button>';
    h += '<div class="cm-tabs" role="tablist" aria-label="분류"><button type="button" role="tab" data-act="cat" data-id="" aria-selected="' + !S.cat + '">전체</button>'
      + S.cats.map(function (c) { return '<button type="button" role="tab" data-act="cat" data-id="' + esc(c.id) + '" aria-selected="' + (S.cat === c.id) + '">' + esc(c.name) + '</button>'; }).join('') + '</div>';
    if (!S.loaded) h += '<div class="skel">불러오는 중…</div>';
    else if (!S.feed.length) h += '<div class="empty2">아직 글이 없습니다.<br>첫 글을 남겨 보세요.</div>';
    else h += S.feed.map(postHtml).join('');
    if (S.more) h += '<button type="button" class="btn moreb" data-act="more">더 보기</button>';
    return h;
  }
  function cmtHtml(c) {
    var a = c.author || {};
    return '<div class="cmt" data-cid="' + esc(c.id) + '">' + av(a.nickname, a.avatar_path, 's') + '<div class="cb"><div class="cn"><b' + ((window.DS_ME && DS_ME.nameAttr && DS_ME.nameAttr(a.name_color)) || '') + '>' + esc(a.nickname || '알 수 없음') + '</b><span>' + esc(ago(c.created_at)) + (c.edited_at ? ' · 수정됨' : '') + '</span></div><div class="pbody md">' + md(c.body) + '</div>'
      + '<div class="ca">' + (c.mine ? '<button type="button" class="lnk" data-act="editCmt" data-id="' + esc(c.id) + '">수정</button><button type="button" class="lnk dng" data-act="delCmt" data-id="' + esc(c.id) + '">삭제</button>' : '<button type="button" class="lnk" data-act="report" data-kind="comment" data-id="' + esc(c.id) + '">신고</button>') + '</div></div></div>';
  }
  function viewThread() {
    var t = S.thread; if (!t) return '<div class="skel">불러오는 중…</div>';
    var cs = t.comments || [];
    return '<button type="button" class="back2" data-act="toFeed">‹ 목록으로</button>'
      + '<article class="post" data-id="' + esc(t.id) + '">' + head(t) + '<div class="pbody md">' + md(t.body) + '</div>'
      + '<div class="pact">' + likeBtn(t) + '<span class="sp"></span>' + (t.mine ? '<button type="button" class="lnk" data-act="editThread" data-id="' + esc(t.id) + '">수정</button><button type="button" class="lnk dng" data-act="delThread" data-id="' + esc(t.id) + '">삭제</button>' : '<button type="button" class="lnk" data-act="report" data-kind="thread" data-id="' + esc(t.id) + '">신고</button>') + '</div></article>'
      + '<div class="card"><h2>댓글 ' + cs.length + '개</h2>'
      + (cs.length ? '<div>' + cs.map(cmtHtml).join('') + '</div>' : '<p class="sub" style="margin-top:6px">아직 댓글이 없습니다. 첫 댓글을 남겨 보세요.</p>')
      + '<div class="fld" style="margin-top:14px"><label for="cm-cbody">댓글 쓰기</label><textarea class="in" id="cm-cbody" rows="3" data-max="' + CMT_MAX + '" data-btn="cm-cbtn" maxlength="' + CMT_MAX + '" placeholder="따뜻한 말을 남겨 주세요"></textarea><div class="cnt">0 / ' + CMT_MAX + '</div></div>'
      + '<div class="err2" id="cm-cerr" role="alert" hidden></div>'
      + '<button type="button" class="btn pri" id="cm-cbtn" data-act="addCmt" disabled>댓글 등록</button></div>';
  }
  function setErr(id, t) { var e = $(id || 'cm-err'); if (!e) return; e.textContent = t || ''; e.hidden = !t; }
  function screen(text) {
    if (!window.DS_GUARD) return { ok: true, text: text };
    var g = DS_GUARD.screen([text]); if (!g.ok) return { ok: false, msg: g.message };
    if (DS_GUARD.hasMore && DS_GUARD.hasMore(text)) return { ok: false, msg: DS_GUARD.MSG_BAD };   /* v3.18.7 Everwalk 과 같은 강화 필터(야한 말·사람 비하·반려동물과 슬픔을 깎아내리는 말) */
    return { ok: true, text: g.values[0], note: g.masked && g.masked.length ? g.message : '' };
  }

  /* ---------- 동작 ---------- */
  function bump(id, patch) {
    [S.thread].concat(S.feed).forEach(function (t) { if (t && t.id === id) Object.keys(patch).forEach(function (k) { t[k] = patch[k]; }); });
  }
  function profilePayload() {
    var nick = $('cm-nick').value.trim(), bio = $('cm-bio').value.trim();
    if (!NICK_RE.test(nick)) { setErr('cm-err', ERR.NICK_INVALID); return null; }
    var a = screen(nick), b = screen(bio); if (!a.ok || !b.ok) { setErr('cm-err', (a.ok ? b : a).msg); return null; }
    return { nick: nick, bio: b.text };
  }
  function saveProfile(create) {
    if (S.busy) return; setErr('cm-err', '');
    if (create && !(window.DSCommunityConsent && DSCommunityConsent.checked())) return setErr('cm-err', ERR.CONSENT_REQUIRED);
    var p = profilePayload(); if (!p) return;
    var btn = $(create ? 'cm-create' : 'cm-save'); S.busy = true; if (btn) btn.disabled = true;
    var oldPath = S.me && S.me.exists ? S.me.avatar_path : null, newPath = null;
    (S.pend.blob ? upload(S.pend.blob) : Promise.resolve(pendPath())).then(function (path) {
      newPath = S.pend.blob ? path : null;
      return rpc('community_profile_save', { p_nick: p.nick, p_bio: p.bio, p_avatar_path: path || (create ? null : ''), p_consent_ver: create ? DSCommunityConsent.VER : null });
    }).then(function () { return loadMe(); }).then(function () {
      if (oldPath && S.me.avatar_path !== oldPath) { try { S.sb.storage.from(BUCKET).remove([oldPath]); } catch (e) {} }
      dropPend(); S.busy = false;
      if (create) { toast('프로필을 만들었습니다'); return enterFeed(); }
      toast('저장했습니다'); S.view = 'profile'; render();
    }).catch(function (e) {
      S.busy = false; if (btn) btn.disabled = false;
      if (newPath) { try { S.sb.storage.from(BUCKET).remove([newPath]); } catch (x) {} }
      if (e && e.message === 'UPLOAD') return setErr('cm-err', '사진을 올리지 못했습니다. 사진을 빼거나 잠시 뒤에 다시 해 주세요');
      if (handle(e)) return; setErr('cm-err', errText(e));
      if (create && window.DSCommunityConsent && btn) btn.disabled = !DSCommunityConsent.checked();
    });
  }
  function openThread(id) {
    S.feedY = window.scrollY; S.tid = id; S.thread = null; go('thread');
    loadThread(id).then(function () { if (S.view === 'thread' && S.tid === id) { render(); } }).catch(function (e) {
      if (handle(e)) return; toast(errText(e), true); S.view = 'feed'; render();
    });
  }
  function toFeed() { S.thread = null; S.tid = null; dropPend(); S.view = 'feed'; render(); }
  function composeSheet() {
    if (!S.cats.length) return toast('분류를 불러오는 중입니다. 잠시 뒤에 다시 눌러 주세요', true);
    var opts = S.cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + (S.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('');
    sheet('<h2>글쓰기</h2><div class="fld"><label for="cp-cat">분류</label><select class="sel" id="cp-cat">' + opts + '</select></div>'
      + '<div class="fld"><label for="cp-body">내용</label><textarea class="in" id="cp-body" data-max="' + BODY_MAX + '" data-btn="cp-ok" maxlength="' + BODY_MAX + '" placeholder="나누고 싶은 이야기를 적어 주세요"></textarea><div class="cnt">0 / ' + BODY_MAX + '</div></div>'
      + '<div class="err2" id="cp-err" role="alert" hidden></div>'
      + '<p class="cm-note" style="margin-top:0">쓴 글은 다른 회원에게 공개됩니다. 전화번호·주소 같은 개인정보는 적지 말아 주세요.</p>'
      + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" id="cp-ok" data-m="ok" disabled>올리기</button></div>', function (ov, close) {
        var ok = ov.querySelector('#cp-ok');
        ok.addEventListener('click', function () {
          if (S.busy) return; var body = ov.querySelector('#cp-body').value.trim(); if (!body) return;
          var g = screen(body); if (!g.ok) return setErr('cp-err', g.msg);
          S.busy = true; ok.disabled = true; setErr('cp-err', '');
          rpc('community_thread_add', { p_category: ov.querySelector('#cp-cat').value, p_body: g.text }).then(function () { try { var _d = new Date(); localStorage.setItem('ds.cm.day', _d.getFullYear() + '-' + String(_d.getMonth() + 1).padStart(2, '0') + '-' + String(_d.getDate()).padStart(2, '0')); } catch (e) {}   /* 홈 「오늘 기록 지도」의 커뮤니티 칩(이 기기만) */ 
            S.busy = false; close(true); toast(g.note || '올렸습니다'); window.scrollTo(0, 0); return loadFeed(true).then(function () { if (S.view === 'feed') render(); });
          }).catch(function (e) { S.busy = false; ok.disabled = false; if (handle(e)) { close(null); return; } setErr('cp-err', errText(e)); });
        });
      });
  }
  function editSheet(kind, id, cur) {
    var isT = kind === 'thread', max = isT ? BODY_MAX : CMT_MAX;
    sheet('<h2>' + (isT ? '글' : '댓글') + ' 수정</h2><div class="fld"><label for="ed-body">내용</label><textarea class="in" id="ed-body" data-max="' + max + '" data-btn="ed-ok" maxlength="' + max + '"></textarea><div class="cnt">0 / ' + max + '</div></div>'
      + '<div class="err2" id="ed-err" role="alert" hidden></div>'
      + '<p class="cm-note" style="margin-top:0">**굵게**, *기울임*, - 목록, [글자](https://주소) 같은 마크다운을 쓸 수 있습니다.</p>'
      + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" id="ed-ok" data-m="ok" disabled>저장</button></div>', function (ov, close) {
        var ta = ov.querySelector('#ed-body'), ok = ov.querySelector('#ed-ok'); ta.value = cur;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ok.addEventListener('click', function () {
          if (S.busy) return; var body = ta.value.trim(); if (!body) return;
          if (body === String(cur).trim()) return close(null);
          var g = screen(body); if (!g.ok) return setErr('ed-err', g.msg);
          S.busy = true; ok.disabled = true; setErr('ed-err', '');
          rpc(isT ? 'community_thread_edit' : 'community_comment_edit', { p_id: id, p_body: g.text }).then(function () {
            S.busy = false; close(true); toast(g.note || '수정했습니다');
            if (isT) { bump(id, { body: g.text, edited_at: new Date().toISOString() }); render(); return; }
            return reloadThread();
          }).catch(function (e) {
            S.busy = false; ok.disabled = false; if (handle(e)) { close(null); return; }
            setErr('ed-err', isMissing(e) ? '수정 기능을 준비하고 있습니다. 조금 뒤에 다시 시도해 주세요' : errText(e));
          });
        });
      });
  }
  function reportSheet(kind, id) {
    sheet('<h2>' + (kind === 'thread' ? '글' : '댓글') + ' 신고</h2><p>어떤 문제인지 골라 주세요. 관리팀이 확인합니다.</p><div class="rd" role="radiogroup" aria-label="신고 사유">'
      + REASONS.map(function (r, i) { return '<label><input type="radio" name="rp" value="' + r[0] + '"' + (i === 0 ? ' checked' : '') + '>' + esc(r[1]) + '</label>'; }).join('') + '</div>'
      + '<div class="fld"><label for="rp-t">자세한 내용 (선택, 기타는 필수)</label><textarea class="in" id="rp-t" maxlength="300" style="min-height:90px"></textarea></div>'
      + '<div class="err2" id="rp-err" role="alert" hidden></div>'
      + '<div class="row"><button class="btn" data-m="cancel">취소</button><button class="btn pri" id="rp-ok" data-m="ok">신고</button></div>', function (ov, close) {
        var ok = ov.querySelector('#rp-ok');
        ok.addEventListener('click', function () {
          if (S.busy) return; var code = ov.querySelector('input[name=rp]:checked').value, why = ov.querySelector('#rp-t').value.trim();
          if (code === 'other' && !why) return setErr('rp-err', '기타를 고른 경우에는 내용을 적어 주세요');
          S.busy = true; ok.disabled = true;
          rpc('community_report', { p_kind: kind, p_id: id, p_code: code, p_reason: why }).then(function () { S.busy = false; close(true); toast('신고했습니다. 관리팀이 확인합니다'); })
            .catch(function (e) { S.busy = false; ok.disabled = false; if (handle(e)) { close(null); return; } setErr('rp-err', errText(e)); });
        });
      });
  }
  function reloadThread() {
    return loadThread(S.tid).then(function (t) {
      S.feed.forEach(function (x) { if (x.id === S.tid && t) { x.comments = (t.comments || []).length; x.likes = t.likes; x.liked = t.liked; } });   /* 목록의 숫자도 맞춰 둡니다 */
      if (S.view === 'thread') render();
    });
  }
  var ACT = {
    reload: function () { S.sb ? boot() : init(); },
    cat: function (b) { var id = b.getAttribute('data-id') || ''; if (id === S.cat) return; S.cat = id; S.feed = []; S.more = false; S.loaded = false; render(); loadFeed(true).then(function (ok) { if (ok !== false) { S.loaded = true; if (S.view === 'feed') render(); } }).catch(function (e) { if (!handle(e)) { S.loaded = true; render(); toast(errText(e), true); } }); },
    more: function (b) { if (S.busy) return; S.busy = true; b.disabled = true; loadFeed(false).then(function () { S.busy = false; if (S.view === 'feed') { var y = window.scrollY; render(); window.scrollTo(0, y); } }).catch(function (e) { S.busy = false; b.disabled = false; if (!handle(e)) toast(errText(e), true); }); },
    open: function (b) { openThread(b.getAttribute('data-id')); },
    toFeed: function () { toFeed(); },
    profile: function () { S.feedY = window.scrollY; dropPend(); go('profile'); },
    compose: function () { composeSheet(); },
    pickPhoto: function () { var f = $('cm-file'); if (f) f.click(); },
    clearPhoto: function () { if (S.pend.url) { var c = S.pend.clear; dropPend(); S.pend.clear = c; } else S.pend.clear = true; syncPhoto(); },
    create: function () { saveProfile(true); },
    saveProfile: function () { saveProfile(false); },
    like: function (b) {
      var id = b.getAttribute('data-id'); if (S.likeBusy[id]) return; S.likeBusy[id] = 1;
      rpc('community_like_toggle', { p_thread: id }).then(function (r) {
        delete S.likeBusy[id]; if (!r) return; bump(id, { liked: !!r.liked, likes: +r.likes || 0 });
        document.querySelectorAll('[data-act=like][data-id="' + id.replace(/"/g, '') + '"]').forEach(function (x) { x.setAttribute('aria-pressed', String(!!r.liked)); var n = x.querySelector('.n'); if (n) n.textContent = +r.likes || 0; });
      }).catch(function (e) { delete S.likeBusy[id]; if (!handle(e)) toast(errText(e), true); });
    },
    addCmt: function (b) {
      if (S.busy) return; var ta = $('cm-cbody'), body = ta.value.trim(); if (!body) return; setErr('cm-cerr', '');
      var g = screen(body); if (!g.ok) return setErr('cm-cerr', g.msg);
      S.busy = true; b.disabled = true;
      rpc('community_comment_add', { p_thread: S.tid, p_body: g.text }).then(function () { try { var _d = new Date(); localStorage.setItem('ds.cm.day', _d.getFullYear() + '-' + String(_d.getMonth() + 1).padStart(2, '0') + '-' + String(_d.getDate()).padStart(2, '0')); } catch (e) {}   /* 홈 「오늘 기록 지도」의 커뮤니티 칩(이 기기만) */ S.busy = false; toast(g.note || '댓글을 올렸습니다'); return reloadThread(); })
        .catch(function (e) { S.busy = false; b.disabled = false; if (!handle(e)) setErr('cm-cerr', errText(e)); });
    },
    editThread: function (b) { var id = b.getAttribute('data-id'), t = S.thread && S.thread.id === id ? S.thread : S.feed.filter(function (x) { return x.id === id; })[0]; if (t) editSheet('thread', id, t.body); },
    editCmt: function (b) { var id = b.getAttribute('data-id'), c = ((S.thread && S.thread.comments) || []).filter(function (x) { return x.id === id; })[0]; if (c) editSheet('comment', id, c.body); },
    delThread: function (b) {
      confirmDlg('글을 삭제할까요?', '삭제하면 복원할 수 없습니다.', '삭제').then(function (ok) {
        if (!ok) return; var id = b.getAttribute('data-id');
        rpc('community_thread_delete', { p_id: id }).then(function () { S.feed = S.feed.filter(function (t) { return t.id !== id; }); toast('삭제했습니다'); toFeed(); window.scrollTo(0, 0); })
          .catch(function (e) { if (!handle(e)) toast(errText(e), true); });
      });
    },
    delCmt: function (b) {
      confirmDlg('댓글을 삭제할까요?', '삭제하면 복원할 수 없습니다.', '삭제').then(function (ok) {
        if (!ok) return;
        rpc('community_comment_delete', { p_id: b.getAttribute('data-id') }).then(function () { toast('삭제했습니다'); return reloadThread(); })
          .catch(function (e) { if (!handle(e)) toast(errText(e), true); });
      });
    },
    report: function (b) { reportSheet(b.getAttribute('data-kind'), b.getAttribute('data-id')); }
  };
  function bind() {
    document.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b || b.disabled) return; var an = b.getAttribute('data-act');
      if (/^(compose|like|addCmt|report)$/.test(an) && !(S.me && S.me.exists)) { go('create'); toast('글·댓글·좋아요는 프로필(닉네임)을 만든 뒤에 쓸 수 있습니다'); return; }
      var f = ACT[an]; if (f) f(b); });
    document.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-max')) { var c = t.parentNode.querySelector('.cnt'); if (c) { c.textContent = t.value.length + ' / ' + t.getAttribute('data-max'); c.className = 'cnt' + (t.value.length >= +t.getAttribute('data-max') * 0.95 ? ' hi' : ''); } }
      if (t.getAttribute('data-btn')) { var b = $(t.getAttribute('data-btn')); if (b) b.disabled = !t.value.trim() || S.busy; }
      if (t.id === 'cm-nick' && !S.pend.url && !pendPath()) { var p = $('av-prev'); if (p) p.innerHTML = prevHtml(); }
    });
    document.addEventListener('change', function (e) {
      if (!e.target || e.target.id !== 'cm-file') return;
      var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
      squareJpeg(f).then(function (blob) { dropPend(); S.pend = { blob: blob, url: URL.createObjectURL(blob), clear: false }; syncPhoto(); setErr('cm-err', ''); })
        .catch(function (er) { setErr('cm-err', er && er.message === 'BIG_IMG' ? '사진이 너무 큽니다. 20MB보다 작은 사진을 골라 주세요' : '사진을 읽지 못했습니다. 다른 사진을 골라 주세요'); });
    });
  }
  /* 왼쪽 아래 뒤로가기: 글·프로필 화면에서는 먼저 피드로 돌아갑니다 */
  window.DS_BACK_GUARD = function () {
    if ((S.view === 'thread' || S.view === 'profile') && S.me && S.me.exists) { toFeed(); window.scrollTo(0, 0); return true; }
    return false;
  };
  function init() {
    draw('<div class="skel">불러오는 중…</div>');
    if (!window.supabase || !window.supabase.createClient) return setTimeout(init, 150);
    S.sb = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY));
    S.sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) { location.replace('/login.html?next=' + encodeURIComponent('/community/')); return; }
      S.uid = s.user.id; return boot();
    }).catch(fail);
  }
  document.addEventListener('DOMContentLoaded', function () { bind(); init(); });
})();
