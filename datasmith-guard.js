/* DATASMITH 커뮤니티 입력 보호 (v2.77.0) — 커뮤니티 정책 시행 장치
   · 욕설·비방·위협 표현이 있으면 등록을 막고 안내 메시지를 띄웁니다.
   · 전화번호·주민등록번호 형식·이메일·카드·계좌·상세 도로명주소는 가려서(마스킹) 저장합니다.
   · 모두 이 기기(브라우저)에서만 검사합니다. 입력 내용을 서버·외부 API 로 보내지 않습니다.
   · 한계: 브라우저 검사라 우회될 수 있어, 서버 측 검사(SQL)는 2단계에서 보강합니다.
   사용: DS_GUARD.screen([제목, 본문]) → { ok, message, values, masked } */
(function (root) {
  var MSG_BAD = '커뮤니티 정책에 맞지 않는 표현(욕설·비방·위협)이 포함되어 있어요. 표현을 바꿔 다시 등록해 주세요.';
  var MSG_PII = '개인정보로 보이는 부분은 가려서 등록했어요.';
  var H = '가-힣';
  /* 오탐(예: 출시발표, 고양이 새끼)을 피하려고 단어 경계를 두고, 반려동물 맥락의 일반어는 넣지 않습니다. */
  var BAD = [
    new RegExp('(?<![' + H + '])[시씨쓰]+\\s?[발빨]+(?:놈|년|새끼)?(?:아|들|이야|이다|임|인)?(?![' + H + '])'),
    /ㅅ\s*ㅂ|ㅆ\s*ㅂ|ㅂ\s*ㅅ|ㅈ\s*ㄹ|ㄲ\s*ㅈ|ㅄ/,
    new RegExp('(?<![' + H + '])(?:병\\s*신|븅\\s*신)|개병신'),
    /지\s*랄|염\s*병|옘\s*병|미친\s*(?:놈|년|새끼|개)|또\s*라이/,
    /개\s*새\s*끼|개\s*새\s*키|개\s*(?:년|놈)|씹\s*(?:새|년|놈|할|창|쌔)|좆|존\s*나|졸\s*라|느\s*금\s*마|니\s*(?:애미|미|엄마)|애미\s*뒤|엿\s*(?:먹|이나)/,
    /(?:죽어|뒤져|뒈져|꺼져)\s*(?:버려|라|야지|줘)|죽여\s*버|죽여\s*주|죽일\s*(?:거|꺼|게)|패\s*죽|자살\s*(?:해|하라|이나)/,
    /(?:^|[^a-z])(?:fuck\w*|f\*+ck|motherfuck\w*|bitch\w*|asshole|bastard|dickhead|shit(?!\s?tzu))(?![a-z])/i
  ];
  /* 띄어쓰기·기호로 쪼개 우회한 강한 표현만 따로 확인(세 글자 이상) */
  var STRONG = ['씨발', '시발놈', '시발년', '개새끼', '좆같', '느금마', '지랄하', '병신새끼'];
  function squash(t) { return t.replace(/[\s.\-_*~!@#$%^&()+=,;:'"`\/\\|?<>\[\]{}]+/g, ''); }
  function hasBad(text) {
    var t = String(text || '');
    if (!t) return false;
    for (var i = 0; i < BAD.length; i++) { try { if (BAD[i].test(t)) return true; } catch (e) {} }
    var s = squash(t);
    for (var j = 0; j < STRONG.length; j++) if (s.indexOf(STRONG[j]) > -1) return true;
    return false;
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
    for (i = 0; i < list.length; i++) if (hasBad(list[i])) return { ok: false, message: MSG_BAD, values: list, masked: [] };
    var vals = [], all = [];
    for (i = 0; i < list.length; i++) { var r = mask(list[i]); vals.push(r.text); r.types.forEach(function (x) { all.indexOf(x) < 0 && all.push(x); }); }
    return { ok: true, message: all.length ? MSG_PII + ' (' + all.join('·') + ')' : '', values: vals, masked: all };
  }
  var api = { screen: screen, hasBad: hasBad, mask: mask, MSG_BAD: MSG_BAD };
  root.DS_GUARD = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
