/* DATASMITH 커뮤니티 입력 보호 (v2.77.0) — 커뮤니티 정책 시행 장치
   · 욕설·비방·위협 표현이 있으면 등록을 막고 안내 메시지를 띄웁니다.
   · 전화번호·주민등록번호 형식·이메일·카드·계좌·상세 도로명주소는 가려서(마스킹) 저장합니다.
   · 모두 이 기기(브라우저)에서만 검사합니다. 입력 내용을 서버·외부 API 로 보내지 않습니다.
   · 한계: 브라우저 검사라 우회될 수 있어, 서버 측 검사(SQL)는 2단계에서 보강합니다.
   · (v3.11.0) 웹페이지 조작·데이터베이스 공격·시스템 명령·자동화 요청 같은 「공격용 코드」가 있으면 등록을 막고 사유를 알려 줍니다.
     막힐 때마다 경고 1회가 서버에 기록되고(SQL 1087), 90일 안에 3번이면 계정 이용이 자동으로 제한됩니다(최고관리자 알림).
     참고: DATASMITH 화면은 입력한 글을 항상 글자로만 보여 줘서(코드로 실행하지 않음) 막지 못한 코드도 실행되지는 않습니다.
   사용: DS_GUARD.screen([제목, 본문]) → { ok, message, values, masked, code } */
(function (root) {
  var MSG_BAD = '커뮤니티 정책에 맞지 않는 표현(욕설·비방·위협)이 포함되어 있습니다. 표현을 바꿔 다시 등록해 주시길 바랍니다.';
  var MSG_PII = '개인정보로 보이는 부분은 가려서 등록했습니다.';
  var H = '가-힣';
  /* 오탐(예: 출시발표, 고양이 새끼)을 피하려고 단어 경계를 두고, 반려동물 맥락의 일반어는 넣지 않습니다. */
  var BAD = [
    new RegExp('(?<![' + H + '])[시씨쓰]+\\s?[발빨]+(?:놈|년|새끼)?(?:아|들|이야|이다|임|인)?(?![' + H + '])'),
    /ㅅ\s*ㅂ|ㅆ\s*ㅂ|ㅂ\s*ㅅ|ㅈ\s*ㄹ|ㄲ\s*ㅈ|ㅄ/,
    new RegExp('(?<![' + H + '])(?:병\\s*신|븅\\s*신)|개병신'),
    /지\s*랄|염\s*병|옘\s*병|미친\s*(?:놈|년|새끼|개)|또\s*라이/,
    /개\s*새\s*끼|개\s*새\s*키|개\s*(?:년|놈)|씹\s*(?:새|년|놈|할|창|쌔)|좆|존\s*나|졸\s*라|느\s*금\s*마|니\s*(?:애미|미|엄마)|애미\s*뒤|엿\s*(?:먹|이나)/,
    /(?:죽어|뒤져|뒈져|꺼져)\s*(?:버려|라|야지|줘)|죽여\s*버|죽여\s*주|죽일\s*(?:거|꺼|게)|패\s*죽|자살\s*(?:해|하라|이나)/,
    /(?:^|[^a-z])(?:fuck\w*|f\*+ck|motherfuck\w*|bitch\w*|asshole|bastard|dickhead|shit(?!\s?tzu))(?![a-z])/i,
    /* v3.11.11 닮은 욕설·비하 표현 (「새끼」 홀로, 「쉐이크」 같은 일상어는 통과) */
    /개\s*(?:쉐|섀|쌔|쉑|색)\s*(?:이(?!크)|끼|키|기|히|퀴)|개\s*세\s*끼|개\s*새\s*(?:키|퀴|뀌)|개\s*(?:자식|같은\s*(?:놈|년|새|것))|개\s*(?:소리|지랄|좆)/,
    new RegExp('(?<![' + H + '])(?:[쌔쉐섀][끼키퀴]|새\\s?[키퀴]|색\\s?[끼히]|[씨시쓰쉬][팔벌]|[씨시]\\s?[빨뻘]|씨\\s?바|쌍\\s?(?:년|놈|욕)|썅|호로\\s?(?:새|자식|놈)[' + H + ']{0,2}|후레\\s?(?:자식|새|놈)[' + H + ']{0,2}|[빙뱅]\\s?신|병\\s?쉰|지럴[' + H + ']{0,3}|돌\\s?아\\s?이|도\\s?라\\s?이|찐\\s?따|븅|닥\\s?쳐(?!\\s?[올온와])|닥\\s?치\\s?고)(?:아|들|이야|이다|임|인|새끼|같\\S*)?(?![' + H + '])'),
    /미친\s*(?:새\s*[키퀴]|쉐\s*이)|ㅅ\s*ㄲ|ㄱ\s*ㅅ\s*ㄲ|ㄷ\s*ㅊ/,
    /맘충|한남충|김치녀|된장녀|틀딱|짱깨|쪽바리|쪽발이|똥남아|일베충|메갈/,
    /(?:^|[^a-z])(?:cunt|slut|whore|nigg(?:er|a)s?|retard(?:ed)?|dumbass|jackass|stfu|piece of shit)(?![a-z])/i
  ];
  /* 띄어쓰기·기호로 쪼개 우회한 강한 표현만 따로 확인(세 글자 이상) */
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
  /* (v3.18.4) 함께 대화하는 공간(Everwalk)용 추가 검사 — 야한 말·사람 비하·반려동물과 슬픔을 깎아내리는 말.
     Everwalk 대화와 커뮤니티 글·댓글·프로필(v3.18.7)에 hasMore 로 씁니다. 다른 서비스의 기록 칸(hasBad)에는 넣지 않습니다. 일상어 오탐을 피하려고 짧은 말은 띄어쓰기를 허용하지 않습니다. */
  var MORE = [
    /[섹쎅섻]\s?[스쓰]|섹\s?드립|폰\s?섹|몸\s?캠|야동(?!네)|야짤|음란|음탕|변태|조건\s?만남|원\s?나잇|성\s?매매|매춘|강간|성\s?(?:폭행|추행)|알몸|나체(?![했해하])|누드(?!\s?(?:김밥|톤|빼빼))|애무|정액(?!\s?(?:권|제|요금|형))|질싸|질내\s?사정|펠라|후장|딸\s?딸\s?이|딸(?:치[고는다자며]|쳐)|꼴(?:리|려|린|릿)|젖(?:꼭지|탱|통)|보(?:지털|짓|빨)|자지털|좆물|야한\s?(?:거|것|사진|영상|얘기|말|짓)|(?:가슴|엉덩이|허벅지)\s?(?:만지|주물|빨)|벗(?:은\s?사진|겨\s?줘|어\s?줘)/,
    /자위(?!대|권)/,
    /(?:^|[^a-z])(?:sex|sexy|porn\w*|nudes?|naked|dick|pussy|cock|boobs?|tits|horny|cum|blowjob|handjob|hentai|nsfw|xxx|milf)(?![a-z])/i,
    /한심(?:한|하|해)|멍청|머저리|얼간이|등신(?!대)|저능|찌질|쓰레기\s?(?:같|새|놈|년|야|들아)|인간\s?쓰레기|정신\s?병자|애자(?![가-힣])|극혐|역겨|재수\s?없|꼴\s?보기\s?싫|꼴값|병맛|관종|패배자|루저|닥치(?:고|라)|입\s?닥|아가리|ㅗ|凸/,
    /개\s?죽음|개\s?고기|보신탕|개\s?장수|잡아먹|(?:그깟|고작|겨우|한낱)\s?(?:개|강아지|고양이|짐승|동물|애완)|(?:개|짐승|동물|애완동물)\s?따위|(?:새로|딴|다른)\s?(?:개|강아지|고양이|애)\s?(?:사|키우|들이|입양하)\s?(?:면|라|세요|던가)|잘\s?(?:죽었|뒈졌)|죽어도\s?싸|죽어서\s?다행|유난(?:이야|이다|떨|스럽)|청승/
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
  /* 공격용 코드 — 오탐을 줄이려고 「실행·공격 모양」만 찾습니다(코드라는 단어나 일반 문장은 통과) */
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
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', lastStrike = 0;
  /* 경고 기록(서버) — 3번이면 서버가 계정 이용을 제한. 결과를 화면에 한 번 더 알려 줌 */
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
  /* 개인정보 마스킹 — 가린 종류를 types 에 모읍니다. */
  function mask(text) {
    var t = String(text || ''), types = [];
    function rep(re, fn, type) { t = t.replace(re, function () { types.indexOf(type) < 0 && types.push(type); return fn.apply(null, arguments); }); }
    rep(/(?<!\d)\d{6}[-\s]?[1-4]\d{6}(?!\d)/g, function () { return '******-*******'; }, '주민등록번호');
    rep(/(?<!\d)(?:\d{4}[-\s]?){3}\d{4}(?!\d)/g, function (m) { var d = m.replace(/\D/g, ''); return '****-****-****-' + d.slice(-4); }, '카드번호');
    rep(/(?<!\d)01[016789][-.\s]?\d{3,4}[-.\s]?(\d{4})(?!\d)/g, function (m, l4) { return '010-****-' + l4; }, '전화번호');
    rep(/(?<!\d)0(?:2|[3-6][1-5])[-.\s]?\d{3,4}[-.\s]?(\d{4})(?!\d)/g, function (m, l4) { return '0**-****-' + l4; }, '전화번호');
    rep(/([A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]*@([A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g, function (m, a, d) { return a + '***@' + d; }, '이메일');
    rep(/((?:계좌|입금|송금|은행|농협|국민|신한|우리|하나|기업|카카오뱅크|토스뱅크|케이뱅크|새마을|우체국)[^\d\n]{0,12})((?:\d[-\s]?){8,16}\d)/g, function (m, k, n) { var d = n.replace(/\D/g, ''); return k + star(Math.max(d.length - 3, 4)) + d.slice(-3); }, '계좌번호');
    rep(/([가-힣0-9]{1,15}(?:로|길)\s?)(\d{1,4}(?:-\d{1,4})?)(?:\s?[가-힣0-9]{0,6}(?:동|호|층))?/g, function (m, road) { return road + '***'; }, '상세주소');
    return { text: t, types: types };
  }
  /* 여러 입력(제목·본문 등)을 한 번에 검사 */
  function screen(texts) {
    var list = Array.isArray(texts) ? texts : [texts], i;
    for (i = 0; i < list.length; i++) { var why = hasCode(list[i]); if (why) { strike(why); return { ok: false, message: MSG_CODE(why), values: list, masked: [], code: why }; } }
    for (i = 0; i < list.length; i++) if (hasBad(list[i])) return { ok: false, message: MSG_BAD, values: list, masked: [] };
    var vals = [], all = [];
    for (i = 0; i < list.length; i++) { var r = mask(list[i]); vals.push(r.text); r.types.forEach(function (x) { all.indexOf(x) < 0 && all.push(x); }); }
    return { ok: true, message: all.length ? MSG_PII + ' (' + all.join('·') + ')' : '', values: vals, masked: all };
  }
  /* (v3.11.0) 모든 서비스 공통 저장 막기 — 저장·등록 버튼을 누를 때 같은 카드·창 안의 글 칸에 공격용 코드가 있으면
     그 버튼 동작을 멈추고 사유를 보여 준 뒤 경고 1회를 기록합니다. 입력한 글은 지우지 않아요(이용자가 직접 고침). */
  function notice(msg) {
    var el = document.getElementById('ds-guard-msg'); if (el) el.remove();
    el = document.createElement('div'); el.id = 'ds-guard-msg'; el.setAttribute('role', 'alert');
    el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 70px);transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,540px);padding:14px 16px;border-radius:12px;background:#2A1416;color:#FFE3E0;border:1px solid #E5697A;font:13.5px/1.6 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)';
    el.textContent = msg; document.body.appendChild(el); setTimeout(function () { if (el.isConnected) el.remove(); }, 8000);
  }
  var SAVE = /저장|등록|올리기|올려|보내기|보내|추가|적용|완료|게시|작성|반영|변환|만들기|시작|제출|확인|수정/, NOT = /취소|닫기|삭제|지우|뒤로|나가기|로그아웃|자세히|접기/;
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
