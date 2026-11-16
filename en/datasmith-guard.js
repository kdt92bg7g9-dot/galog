/**/
(function (root) {
  var MSG_BAD = '커뮤니티 정책에 맞지 않는 표현(욕설·비방·위협)이 포함되어 있습니다. 표현을 바꿔 다시 등록해 주시길 바랍니다.';
  var MSG_PII = '개인정보로 보이는 부분은 가려서 등록했습니다.';
  var H = '가-힣';
  /**/
  var BAD = [
    new RegExp('(?<![' + H + '])[시씨쓰]+\\s?[발빨]+(?:놈|년|새끼)?(?:아|들|이야|이다|임|인)?(?![' + H + '])'),
    /\u3145\s*\u3142|\u3146\s*\u3142|\u3142\s*\u3145|\u3148\s*\u3139|\u3132\s*\u3148|\u3144/,
    new RegExp('(?<![' + H + '])(?:병\\s*신|븅\\s*신)|개병신'),
    /\uc9c0\s*\ub784|\uc5fc\s*\ubcd1|\uc618\s*\ubcd1|\ubbf8\uce5c\s*(?:\ub188|\ub144|\uc0c8\ub07c|\uac1c)|\ub610\s*\ub77c\uc774/,
    /\uac1c\s*\uc0c8\s*\ub07c|\uac1c\s*\uc0c8\s*\ud0a4|\uac1c\s*(?:\ub144|\ub188)|\uc539\s*(?:\uc0c8|\ub144|\ub188|\ud560|\ucc3d|\uc314)|\uc886|\uc874\s*\ub098|\uc878\s*\ub77c|\ub290\s*\uae08\s*\ub9c8|\ub2c8\s*(?:\uc560\ubbf8|\ubbf8|\uc5c4\ub9c8)|\uc560\ubbf8\s*\ub4a4|\uc5ff\s*(?:\uba39|\uc774\ub098)/,
    /(?:\uc8fd\uc5b4|\ub4a4\uc838|\ub488\uc838|\uaebc\uc838)\s*(?:\ubc84\ub824|\ub77c|\uc57c\uc9c0|\uc918)|\uc8fd\uc5ec\s*\ubc84|\uc8fd\uc5ec\s*\uc8fc|\uc8fd\uc77c\s*(?:\uac70|\uaebc|\uac8c)|\ud328\s*\uc8fd|\uc790\uc0b4\s*(?:\ud574|\ud558\ub77c|\uc774\ub098)/,
    /(?:^|[^a-z])(?:fuck\w*|f\*+ck|motherfuck\w*|bitch\w*|asshole|bastard|dickhead|shit(?!\s?tzu))(?![a-z])/i,
    /**/
    /\uac1c\s*(?:\uc250|\uc100|\uc314|\uc251|\uc0c9)\s*(?:\uc774(?!\ud06c)|\ub07c|\ud0a4|\uae30|\ud788|\ud034)|\uac1c\s*\uc138\s*\ub07c|\uac1c\s*\uc0c8\s*(?:\ud0a4|\ud034|\ub00c)|\uac1c\s*(?:\uc790\uc2dd|\uac19\uc740\s*(?:\ub188|\ub144|\uc0c8|\uac83))|\uac1c\s*(?:\uc18c\ub9ac|\uc9c0\ub784|\uc886)/,
    new RegExp('(?<![' + H + '])(?:[쌔쉐섀][끼키퀴]|새\\s?[키퀴]|색\\s?[끼히]|[씨시쓰쉬][팔벌]|[씨시]\\s?[빨뻘]|씨\\s?바|쌍\\s?(?:년|놈|욕)|썅|호로\\s?(?:새|자식|놈)[' + H + ']{0,2}|후레\\s?(?:자식|새|놈)[' + H + ']{0,2}|[빙뱅]\\s?신|병\\s?쉰|지럴[' + H + ']{0,3}|돌\\s?아\\s?이|도\\s?라\\s?이|찐\\s?따|븅|닥\\s?쳐(?!\\s?[올온와])|닥\\s?치\\s?고)(?:아|들|이야|이다|임|인|새끼|같\\S*)?(?![' + H + '])'),
    /\ubbf8\uce5c\s*(?:\uc0c8\s*[\ud0a4\ud034]|\uc250\s*\uc774)|\u3145\s*\u3132|\u3131\s*\u3145\s*\u3132|\u3137\s*\u314a/,
    /\ub9d8\ucda9|\ud55c\ub0a8\ucda9|\uae40\uce58\ub140|\ub41c\uc7a5\ub140|\ud2c0\ub531|\uc9f1\uae68|\ucabd\ubc14\ub9ac|\ucabd\ubc1c\uc774|\ub625\ub0a8\uc544|\uc77c\ubca0\ucda9|\uba54\uac08/,
    /(?:^|[^a-z])(?:cunt|slut|whore|nigg(?:er|a)s?|retard(?:ed)?|dumbass|jackass|stfu|piece of shit)(?![a-z])/i
  ];
  /**/
  var STRONG = ['개쉑','개새키','개세끼','개쌔끼','개섀끼','개쉐끼','개쉐키','씨팔','씨빨','씨벌','씨부랄','씨바','씨발', '시발놈', '시발년', '개새끼', '좆같', '느금마', '지랄하', '병신새끼'];
  function squash(t) { return t.replace(/[\s.\-_*~!@#$%^&()+=,;:'"`\/\\|?<>\[\]{}]+/g, ''); }
  function hasBad(text) {
    var t = String(text || '');
    if (!t) return false;
    for (var i = 0; i < BAD.length; i++) { try { if (BAD[i].test(t)) return true; } catch (e) {} }
    var s = squash(t);
    for (var j = 0; j < STRONG.length; j++) if (s.indexOf(STRONG[j]) > -1) return true;
    return false;
  }
  /**/
  var MORE = [
    /[\uc139\uc385\uc13b]\s?[\uc2a4\uc4f0]|\uc139\s?\ub4dc\ub9bd|\ud3f0\s?\uc139|\ubab8\s?\ucea0|\uc57c\ub3d9(?!\ub124)|\uc57c\uc9e4|\uc74c\ub780|\uc74c\ud0d5|\ubcc0\ud0dc|\uc870\uac74\s?\ub9cc\ub0a8|\uc6d0\s?\ub098\uc787|\uc131\s?\ub9e4\ub9e4|\ub9e4\ucd98|\uac15\uac04|\uc131\s?(?:\ud3ed\ud589|\ucd94\ud589)|\uc54c\ubab8|\ub098\uccb4(?![\ud588\ud574\ud558])|\ub204\ub4dc(?!\s?(?:\uae40\ubc25|\ud1a4|\ube7c\ube7c))|\uc560\ubb34|\uc815\uc561(?!\s?(?:\uad8c|\uc81c|\uc694\uae08|\ud615))|\uc9c8\uc2f8|\uc9c8\ub0b4\s?\uc0ac\uc815|\ud3a0\ub77c|\ud6c4\uc7a5|\ub538\s?\ub538\s?\uc774|\ub538(?:\uce58[\uace0\ub294\ub2e4\uc790\uba70]|\uccd0)|\uaf34(?:\ub9ac|\ub824|\ub9b0|\ub9bf)|\uc816(?:\uaf2d\uc9c0|\ud0f1|\ud1b5)|\ubcf4(?:\uc9c0\ud138|\uc9d3|\ube68)|\uc790\uc9c0\ud138|\uc886\ubb3c|\uc57c\ud55c\s?(?:\uac70|\uac83|\uc0ac\uc9c4|\uc601\uc0c1|\uc598\uae30|\ub9d0|\uc9d3)|(?:\uac00\uc2b4|\uc5c9\ub369\uc774|\ud5c8\ubc85\uc9c0)\s?(?:\ub9cc\uc9c0|\uc8fc\ubb3c|\ube68)|\ubc97(?:\uc740\s?\uc0ac\uc9c4|\uaca8\s?\uc918|\uc5b4\s?\uc918)/,
    /\uc790\uc704(?!\ub300|\uad8c)/,
    /(?:^|[^a-z])(?:sex|sexy|porn\w*|nudes?|naked|dick|pussy|cock|boobs?|tits|horny|cum|blowjob|handjob|hentai|nsfw|xxx|milf)(?![a-z])/i,
    /\ud55c\uc2ec(?:\ud55c|\ud558|\ud574)|\uba4d\uccad|\uba38\uc800\ub9ac|\uc5bc\uac04\uc774|\ub4f1\uc2e0(?!\ub300)|\uc800\ub2a5|\ucc0c\uc9c8|\uc4f0\ub808\uae30\s?(?:\uac19|\uc0c8|\ub188|\ub144|\uc57c|\ub4e4\uc544)|\uc778\uac04\s?\uc4f0\ub808\uae30|\uc815\uc2e0\s?\ubcd1\uc790|\uc560\uc790(?![\uac00-\ud7a3])|\uadf9\ud610|\uc5ed\uaca8|\uc7ac\uc218\s?\uc5c6|\uaf34\s?\ubcf4\uae30\s?\uc2eb|\uaf34\uac12|\ubcd1\ub9db|\uad00\uc885|\ud328\ubc30\uc790|\ub8e8\uc800|\ub2e5\uce58(?:\uace0|\ub77c)|\uc785\s?\ub2e5|\uc544\uac00\ub9ac|\u3157|凸/,
    /\uac1c\s?\uc8fd\uc74c|\uac1c\s?\uace0\uae30|\ubcf4\uc2e0\ud0d5|\uac1c\s?\uc7a5\uc218|\uc7a1\uc544\uba39|(?:\uadf8\uae5f|\uace0\uc791|\uaca8\uc6b0|\ud55c\ub0b1)\s?(?:\uac1c|\uac15\uc544\uc9c0|\uace0\uc591\uc774|\uc9d0\uc2b9|\ub3d9\ubb3c|\uc560\uc644)|(?:\uac1c|\uc9d0\uc2b9|\ub3d9\ubb3c|\uc560\uc644\ub3d9\ubb3c)\s?\ub530\uc704|(?:\uc0c8\ub85c|\ub534|\ub2e4\ub978)\s?(?:\uac1c|\uac15\uc544\uc9c0|\uace0\uc591\uc774|\uc560)\s?(?:\uc0ac|\ud0a4\uc6b0|\ub4e4\uc774|\uc785\uc591\ud558)\s?(?:\uba74|\ub77c|\uc138\uc694|\ub358\uac00)|\uc798\s?(?:\uc8fd\uc5c8|\ub488\uc84c)|\uc8fd\uc5b4\ub3c4\s?\uc2f8|\uc8fd\uc5b4\uc11c\s?\ub2e4\ud589|\uc720\ub09c(?:\uc774\uc57c|\uc774\ub2e4|\ub5a8|\uc2a4\ub7fd)|\uccad\uc2b9/
  ];
  var MORE_STRONG = ['섹스', '쎅스', '폰섹', '몸캠', '조건만남', '성매매', '강간', '개죽음', '개고기', '보신탕', '인간쓰레기', '정신병자'];
  function hasMore(text) {
    var t = String(text || '');
    if (!t) return false;
    if (hasBad(t)) return true;
    for (var i = 0; i < MORE.length; i++) { try { if (MORE[i].test(t)) return true; } catch (e) {} }
    var s = squash(t);
    for (var j = 0; j < MORE_STRONG.length; j++) if (s.indexOf(MORE_STRONG[j]) > -1) return true;
    return false;
  }
  /**/
  var CODE = [
    ['웹페이지 조작 코드(스크립트)', /<\s*\/?\s*(?:script|iframe|object|embed|applet|meta|base|form)\b|<[^>]{0,80}\bon(?:error|load|click|mouse\w+|focus|blur|key\w+|submit|animation\w*)\s*=|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|document\s*\.\s*(?:cookie|write|domain)|(?:local|session)Storage\s*\.|\beval\s*\(|new\s+Function\s*\(|String\.fromCharCode\s*\(|\bexpression\s*\(|srcdoc\s*=/i],
    ['데이터베이스 공격 코드(SQL)', /['"`]\s*(?:or|and)\s+['"`]?\w+['"`]?\s*=\s*['"`]?\w+|\bunion\s+(?:all\s+)?select\b|;\s*(?:drop|truncate|alter|delete\s+from|insert\s+into|update\s+\w+\s+set)\b|\b(?:drop|truncate)\s+(?:table|database|schema)\b|\bsleep\s*\(\s*\d+\s*\)|\bpg_sleep\s*\(|\bwaitfor\s+delay\b|\bxp_cmdshell\b|\binformation_schema\b/i],
    ['시스템 명령·악성 코드', /\brm\s+-rf\s+[\/~*]|(?:curl|wget)\s+[^\n|]{1,200}\|\s*(?:ba|z)?sh\b|\bpowershell(?:\.exe)?\s+[^\n]{0,40}-(?:e|enc|encodedcommand)\b|\binvoke-(?:expression|webrequest)\b|\biex\s*\(|\bnc(?:at)?\s+-[el]\b|\/bin\/(?:ba)?sh\s+-i|<\?php|\bbase64_decode\s*\(|\bshell_exec\s*\(|\bsystem\s*\(\s*['"]|\bos\.system\s*\(|\bsubprocess\.|\bcoinhive\b|\bcryptonight\b|\bmshta\b|\bcertutil\s+-urlcache/i],
    ['자동화 요청·인증 정보 코드', /\bset(?:Interval|Timeout)\s*\([^)]{0,200}\b(?:fetch|XMLHttpRequest|axios|\.rpc|\.from)\b|\b(?:fetch|axios\.\w+)\s*\(\s*['"`]https?:\/\/[^'"`]*(?:supabase|datasmith)|\bservice_role\b|\beyJhbGciOi[\w-]{10,}\.[\w-]{20,}\.[\w-]{10,}|\bsb_secret_\w+|\bAuthorization\s*:\s*Bearer\s+\S{20,}/i]
  ];
  function hasCode(text) {
    var t = String(text || ''); if (t.length < 6) return null;
    var d = t; try { d = t.replace(/&#x?([0-9a-f]+);?/gi, function (m, n) { return String.fromCharCode(parseInt(n, /x/i.test(m) ? 16 : 10)); }).replace(/%3c/gi, '<').replace(/%3e/gi, '>'); } catch (e) {}
    for (var i = 0; i < CODE.length; i++) { try { if (CODE[i][1].test(d)) return CODE[i][0]; } catch (e) {} }
    return null;
  }
  var MSG_CODE = function (why) { return '보안 정책에 따라 등록하지 않았습니다 — 사유: ' + why + '로 보이는 내용이 있습니다. 이런 내용은 서비스 안에서 실행되지 않으며, 같은 일이 3번 반복되면 계정 이용이 자동으로 제한됩니다. 실수였다면 해당 부분을 지우고 다시 등록해 주시길 바랍니다.'; };
  var SB_URL = 'https://ocxnznvfunoorxyrfjnl.supabase.co', SB_KEY = 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9', lastStrike = 0;
  /**/
  function strike(why) {
    try {
      if (typeof window === 'undefined' || Date.now() - lastStrike < 4000) return; lastStrike = Date.now();
      if (!window.supabase || !window.supabase.createClient) return;
      var sb = window.__dsGateSb || window.__dsGuardSb || (window.__dsGuardSb = window.supabase.createClient(SB_URL, SB_KEY));
      sb.rpc('ds_input_strike', { p_kind: location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '').split('/')[1] || 'home', p_reason: why }).then(function (r) {
        if (r.error || !r.data) return;
        var d = r.data, el = document.createElement('div');
        el.setAttribute('role', 'alert');
        el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,520px);padding:14px 16px;border-radius:12px;background:#2A1416;color:#FFE3E0;border:1px solid #E5697A;font:13.5px/1.6 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)';
        el.textContent = d.restricted ? '보안 경고가 ' + d.limit + '번 쌓여 계정 이용이 제한됐습니다. 메신저나 admin@datasmith.co.kr 로 문의해 주시길 바랍니다.' : '보안 경고 ' + d.count + '/' + d.limit + ' — ' + (d.limit - d.count) + '번 더 반복되면 계정 이용이 자동으로 제한됩니다.';
        document.body.appendChild(el); setTimeout(function () { el.remove(); if (d.restricted) location.reload(); }, d.restricted ? 3500 : 6000);
      }, function () {});
    } catch (e) {}
  }
  function star(n) { return new Array(n + 1).join('*'); }
  /**/
  function mask(text) {
    var t = String(text || ''), types = [];
    function rep(re, fn, type) { t = t.replace(re, function () { types.indexOf(type) < 0 && types.push(type); return fn.apply(null, arguments); }); }
    rep(/(?<!\d)\d{6}[-\s]?[1-4]\d{6}(?!\d)/g, function () { return '******-*******'; }, '주민등록번호');
    rep(/(?<!\d)(?:\d{4}[-\s]?){3}\d{4}(?!\d)/g, function (m) { var d = m.replace(/\D/g, ''); return '****-****-****-' + d.slice(-4); }, '카드번호');
    rep(/(?<!\d)01[016789][-.\s]?\d{3,4}[-.\s]?(\d{4})(?!\d)/g, function (m, l4) { return '010-****-' + l4; }, '전화번호');
    rep(/(?<!\d)0(?:2|[3-6][1-5])[-.\s]?\d{3,4}[-.\s]?(\d{4})(?!\d)/g, function (m, l4) { return '0**-****-' + l4; }, '전화번호');
    rep(/([A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]*@([A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g, function (m, a, d) { return a + '***@' + d; }, 'Email');
    rep(/((?:\uacc4\uc88c|\uc785\uae08|\uc1a1\uae08|\uc740\ud589|\ub18d\ud611|\uad6d\ubbfc|\uc2e0\ud55c|\uc6b0\ub9ac|\ud558\ub098|\uae30\uc5c5|\uce74\uce74\uc624\ubc45\ud06c|\ud1a0\uc2a4\ubc45\ud06c|\ucf00\uc774\ubc45\ud06c|\uc0c8\ub9c8\uc744|\uc6b0\uccb4\uad6d)[^\d\n]{0,12})((?:\d[-\s]?){8,16}\d)/g, function (m, k, n) { var d = n.replace(/\D/g, ''); return k + star(Math.max(d.length - 3, 4)) + d.slice(-3); }, '계좌번호');
    rep(/([\uac00-\ud7a30-9]{1,15}(?:\ub85c|\uae38)\s?)(\d{1,4}(?:-\d{1,4})?)(?:\s?[\uac00-\ud7a30-9]{0,6}(?:\ub3d9|\ud638|\uce35))?/g, function (m, road) { return road + '***'; }, '상세주소');
    return { text: t, types: types };
  }
  /**/
  function screen(texts) {
    var list = Array.isArray(texts) ? texts : [texts], i;
    for (i = 0; i < list.length; i++) { var why = hasCode(list[i]); if (why) { strike(why); return { ok: false, message: MSG_CODE(why), values: list, masked: [], code: why }; } }
    for (i = 0; i < list.length; i++) if (hasBad(list[i])) return { ok: false, message: MSG_BAD, values: list, masked: [] };
    var vals = [], all = [];
    for (i = 0; i < list.length; i++) { var r = mask(list[i]); vals.push(r.text); r.types.forEach(function (x) { all.indexOf(x) < 0 && all.push(x); }); }
    return { ok: true, message: all.length ? MSG_PII + ' (' + all.join('·') + ')' : '', values: vals, masked: all };
  }
  /**/
  function notice(msg) {
    var el = document.getElementById('ds-guard-msg'); if (el) el.remove();
    el = document.createElement('div'); el.id = 'ds-guard-msg'; el.setAttribute('role', 'alert');
    el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 70px);transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,540px);padding:14px 16px;border-radius:12px;background:#2A1416;color:#FFE3E0;border:1px solid #E5697A;font:13.5px/1.6 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)';
    el.textContent = msg; document.body.appendChild(el); setTimeout(function () { if (el.isConnected) el.remove(); }, 8000);
  }
  var SAVE = /\uc800\uc7a5|\ub4f1\ub85d|\uc62c\ub9ac\uae30|\uc62c\ub824|\ubcf4\ub0b4\uae30|\ubcf4\ub0b4|\ucd94\uac00|\uc801\uc6a9|\uc644\ub8cc|\uac8c\uc2dc|\uc791\uc131|\ubc18\uc601|\ubcc0\ud658|\ub9cc\ub4e4\uae30|\uc2dc\uc791|\uc81c\ucd9c|\ud655\uc778|\uc218\uc815/, NOT = /\ucde8\uc18c|\ub2eb\uae30|\uc0ad\uc81c|\uc9c0\uc6b0|\ub4a4\ub85c|\ub098\uac00\uae30|\ub85c\uadf8\uc544\uc6c3|\uc790\uc138\ud788|\uc811\uae30/;
  function attach() {
    if (typeof document === 'undefined' || document.__dsGuardOn) return; document.__dsGuardOn = 1;
    if (/^\/(admin-|policies\/|login|404)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('button,[role=button],input[type=submit]'); if (!b) return;
      var lab = (b.textContent || b.value || b.getAttribute('aria-label') || '').trim();
      if (!SAVE.test(lab) || NOT.test(lab)) return;
      var scope = b.closest('form,[role=dialog],.modal,.sheet,.m-body,.card,.panel,section') || document.body;
      if (scope.classList && scope.classList.contains('m-foot')) scope = scope.parentNode;
      var dlg = b.closest('[role=dialog],.modal,.sheet'); if (dlg) scope = dlg;
      var fs = scope.querySelectorAll('textarea,input:not([type]),input[type=text],input[type=search],input[type=url],[contenteditable=true]');
      for (var i = 0; i < fs.length; i++) {
        var v = fs[i].value != null ? fs[i].value : fs[i].textContent, why = v && hasCode(v);
        if (why) {
          e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
          try { fs[i].style.outline = '2px solid #E5697A'; fs[i].focus({ preventScroll: false }); } catch (x) {}
          notice(MSG_CODE(why)); strike(why); return;
        }
      }
    }, true);
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') { if (document.body) attach(); else document.addEventListener('DOMContentLoaded', attach); }
  var api = { screen: screen, hasBad: hasBad, hasMore: hasMore, hasCode: hasCode, mask: mask, MSG_BAD: MSG_BAD };
  root.DS_GUARD = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
