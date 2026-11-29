/* 가록 홈 「한 줄로 바로 적기」 (v3.33.0, 2026-11-15 대표 지시)
   · 적은 한 줄을 읽어 어느 서비스의 어떤 기능인지 고르고, 그 기능으로 바로 연결합니다.
     예) 「리즈 얼굴 긁음」 → 반려동물 리즈 · 행동 기록(긁기 · 얼굴·눈)
         「산책 시작」 → 산책 타이머 시작 / 「등 운동 시작」 → 저장해 둔 등 루틴으로 운동 시작
         「매출 100만원」 → 사업 매출로 바로 저장(되돌리기 있음) / 「내일 3시 치과」 → 알림 메모지
   · 비슷한 오타(「굵음」 → 「긁음」)는 한글 자모를 비교해 한 글자 차이까지 바로잡습니다.
   · 내 기록에 있는 이름과 자모 하나만 다른 낱말(「리주」 → 「리즈」)도 그 이름으로 고쳐 읽습니다(2026-11-18).
   · 확실하지 않으면 창을 띄워 「어디에 기록할지」 고르게 합니다(메모지 포함).
   · 처음 한 번은 움직이는 예시(사용법)를 보여 주고, 적는 동안 「어디로 가는지」를 미리 알려 줍니다.
   · 서비스로 넘길 때는 이 기기에 2분 동안만 한 줄과 읽은 결과를 남깁니다(ds.qa) — 받는 쪽은 datasmith-fab.js.
   · 색은 공통 토큰만. 되돌리기: global-nav.js 의 datasmith-qa.js 로더 한 줄 삭제(옛 입력칸은 datasmith-nudge.js 에 남음). */
(function () {
  'use strict';
  if (window.DS_QA) return;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 1) 오타 바로잡기: 한글을 자모로 풀어 한 글자(자모 1개) 차이까지 같은 말로 봅니다 ---------- */
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  function jamo(w) { var o = ''; for (var i = 0; i < w.length; i++) { var c = w.charCodeAt(i) - 0xAC00; if (c < 0 || c > 11171) { o += w[i]; continue; } o += CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + (c % 28 ? JONG[c % 28] : ''); } return o; }
  function lev(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
  var DICT = ['긁음', '긁기', '긁어', '긁었음', '긁적', '핥음', '핥기', '핥아', '핥았음', '깨묾', '깨물기', '깨물어', '문지름', '문지르기', '문질러', '비빔', '비비기', '구토', '토했음', '재채기', '기침', '귀털기',
    '산책', '사료', '간식', '츄르', '대변', '소변', '오줌', '응가', '배변', '접종', '백신', '체중', '몸무게', '목욕', '양치', '빗질', '발톱', '그루밍', '구충', '사상충', '영양제', '동물병원', '병원', '미용',
    '얼굴', '엉덩이', '꼬리', '옆구리', '겨드랑이', '사타구니', '앞발', '뒷발', '가슴', '어깨', '복근', '하체',
    '운동', '헬스', '루틴', '러닝', '달리기', '조깅', '수영', '등산', '자전거', '요가', '필라테스', '스쿼트', '시작',
    '매출', '판매', '비용', '지출', '재고', '원가', '매입', '축의금', '부의금', '조의금', '결혼식', '장례식', '돌잔치', '경조사',
    '이력서', '경력', '자격증', '포트폴리오', '어제', '그제', '세트', '벤치', '스쿼트', '데드', '매달', '매주', '매일', '매년', '월세', '관리비', '지워', '취소', '수정', '메모지', '메모판', '알림', '내일', '모레', '오늘', '오전', '오후', '점심', '저녁', '아침'];
  var DJ = DICT.map(jamo);
  var STEMS = ['긁', '핥'];
  function stemFix(t, notes) {   /* 「굵음」「굵었어」처럼 받침·첫소리는 같고 모음만 틀린 줄기 낱말 */
    return t.replace(/[가-힣]/g, function (ch, i) {
      if (STEMS.indexOf(ch) >= 0) return ch; var j = jamo(ch);
      for (var k = 0; k < STEMS.length; k++) { var sj = jamo(STEMS[k]); if (j.length === sj.length && j[0] === sj[0] && j[2] === sj[2] && j[1] !== sj[1] && /[음었어기는고]/.test(t.charAt(i + 1) || '')) { notes.push(ch + ' → ' + STEMS[k]); return STEMS[k]; } }
      return ch;
    });
  }
  /* 급하게 친 한 글자(2026-11-15 대표 지시 「리즈 똗」→「리즈 똥」): 반려동물 이름과 함께 쓴 한 글자가 아래 낱말과 자판 한 칸만 다르면 고쳐 읽습니다.
     자판에서 붙어 있는 자리끼리만(ㄷ↔ㅇ 처럼) 바꾸고, 「또·돈」처럼 원래 있는 낱말은 그대로 둡니다. 애매하면 고치지 않습니다. */
  var ONE = ['똥', '밥', '물', '약'], ONE_KEEP = '또똑더좀잘안못다왜뭐꼭막딱쭉늘줄번개통알밤낮날집차길돈등배팔발눈코귀입목털옷봄몸맘말맛멍뭄묵문'.split('');
  var KEY = { 'ㅂ': [0, 0], 'ㅃ': [0, 0], 'ㅈ': [1, 0], 'ㅉ': [1, 0], 'ㄷ': [2, 0], 'ㄸ': [2, 0], 'ㄱ': [3, 0], 'ㄲ': [3, 0], 'ㅅ': [4, 0], 'ㅆ': [4, 0], 'ㅛ': [5, 0], 'ㅕ': [6, 0], 'ㅑ': [7, 0], 'ㅐ': [8, 0], 'ㅒ': [8, 0], 'ㅔ': [9, 0], 'ㅖ': [9, 0],
    'ㅁ': [0.3, 1], 'ㄴ': [1.3, 1], 'ㅇ': [2.3, 1], 'ㄹ': [3.3, 1], 'ㅎ': [4.3, 1], 'ㅗ': [5.3, 1], 'ㅓ': [6.3, 1], 'ㅏ': [7.3, 1], 'ㅣ': [8.3, 1],
    'ㅋ': [0.8, 2], 'ㅌ': [1.8, 2], 'ㅊ': [2.8, 2], 'ㅍ': [3.8, 2], 'ㅠ': [4.8, 2], 'ㅜ': [5.8, 2], 'ㅡ': [6.8, 2] };
  function near(a, b) { var x = KEY[a], y = KEY[b]; return !!(x && y) && Math.abs(x[0] - y[0]) <= 1.3 && Math.abs(x[1] - y[1]) <= 1; }
  function oneFix(ch) {
    if (ONE.indexOf(ch) >= 0 || ONE_KEEP.indexOf(ch) >= 0) return null;
    var j = jamo(ch), hit = null, n = 0;
    ONE.forEach(function (w) { var k = jamo(w); if (k.length !== j.length) return; var diff = [];
      for (var i = 0; i < k.length; i++) if (k[i] !== j[i]) diff.push(i);
      if (diff.length === 1 && near(j[diff[0]], k[diff[0]])) { hit = w; n++; } });
    return n === 1 ? hit : null;
  }
  /* 이미 아는 낱말(분류에 쓰는 모든 낱말)은 오타로 고치지 않습니다 — 「주유」를 「우유」로 바꾸는 식의 잘못 고침 방지(v3.50.0) */
  /* 그대로 두는 낱말(고칠 대상도 아니고, 다른 낱말로 고치지도 않음) — 「배달」→「매달」, 「사기」→「사과」, 「보리」→「보기」 같은 잘못 고침 방지 */
  var KEEP = ['수단', '결제', '혜택', '추가', '구독', '구독료', '고정비', '구청', '시청', '군청', '도청', '주민센터', '케이스', '숙박', '해지', '의자', '해약', '취소', '공유', '초대', '입고', '출고', '폐기', '사용', '소진', '알러지', '알레르기', '검사', '고정비', '엑셀', '주소록', '번역', '영어', '영문', '청첩장', '공동', '이전', '주사', '백일해', '출산', '출생', '육아', '아기', '예방', '신고', '준비', '계획', '계획서', '배달', '배송', '택배', '발달', '매장', '매일', '피곤', '배당', '계단', '개발', '대출', '매출', '택시', '배터리', '배추', '배우', '배구', '개업', '계약', '세탁', '미팅', '회의', '회식', '일정', '이번', '내일', '모레', '주말', '청소', '장보기', '편의점', '관리비', '보험료', '수리', '안경', '우유', '라면', '김밥', '사기', '사러', '사옴', '샀음', '가기', '하기', '보기', '먹기', '찾기', '넣기', '빼기', '쓰기', '읽기', '두부'];
  var KNOWN = null;
  var KTGT = null;
  function known() {
    if (KNOWN) return KNOWN; KNOWN = {}; KTGT = {};
    var src = [];
    /* 가계부 품목 낱말(CAT)은 「아는 낱말」(고치지 않음)로만 쓰고, 오타를 고쳐 읽는 목표로는 예전 목록만 씁니다 — 품목 낱말이 늘면서 「예산」을 「우산」으로 고쳐 읽는 일을 막으려고(2026-11-18) */
    try { CAT.forEach(function (x) { x[1].source.replace(/[가-힣]{2,4}/g, function (w) { KNOWN[w] = 1; return w; }); }); } catch (e0) {}
    src.push('동물병원|애견|반려|사료|펫|용품|강아지|간식|미용|고양이|모래|커피|카페|라떼|아메리카노|디저트|음료|케이크|아이스크림|점심|저녁|아침|식사|배달|마트|장보기|외식|치킨|피자|편의점|분식|김밥|라면|도시락|식당|회식|맥주|반찬|과일|고기|식비|택시|버스|지하철|기차|주유|주차|교통|톨게이트|기름|고속도로|대리|운전|킥보드|병원|약국|약값|치과|한의원|진료|검진|안과|피부과|영양제|영화|공연|여행|게임|숙소|호텔|노래방|전시|캠핑|구독|헬스장|운동|등록|화장품|헤어|네일|신발|가방|관리비|월세|전기|가스|수도|통신|휴대폰|핸드폰|인터넷|요금|보험료|생활|휴지|세제|생필품|세탁|수리|청소|학원|강의|교재|수강|축의|부의|조의|선물');
    try { [INC, PET_ACTS, KINDS, W_SPORT].forEach(function (L) { L.forEach(function (x) { x.forEach(function (y) { if (y instanceof RegExp) src.push(y.source); }); }); }); [ENV, BIZ, CV, W_GYM, W_PART, W_DIET, W_BODY, REMIND, PET_STRONG].forEach(function (r) { src.push(r.source); }); } catch (e) {}
    src.join('|').replace(/[가-힣]{2,4}/g, function (w) { KNOWN[w] = 1; KTGT[w] = 1; return w; });
    return KNOWN;
  }
  var KL = null, KJ = null;
  function knownList() { if (!KL) { known(); KL = Object.keys(KTGT).filter(function (w) { return w.length >= 2 && DICT.indexOf(w) < 0; }); } return KL; }
  function knownJ() { if (!KJ) KJ = knownList().map(jamo); return KJ; }
  /* 내 기록 낱말(2026-11-18 대표 지시 「리주 점심」→「리즈 점심」): 이 기기에 있는 내 기록의 이름(반려동물 이름 · 가계부 메모 · 물건 · 약 · 계획 · 거래처 등)과
     글자 수가 같고 자모 하나만 다른 낱말은 그 이름으로 고쳐 읽습니다. 다른 사람·다른 가게일 수 있으므로(「민주」와 「민수」) 조심스럽게:
     · 바뀐 자모가 자판에서 붙어 있는 자리일 때(ㅜ↔ㅡ), 또는 받침 하나가 빠지거나 더 들어갔을 때만
     · 맞는 이름이 하나뿐일 때만 · 이미 아는 낱말은 건드리지 않음 · 고친 것은 화면에 「○○ → ○○(으)로 읽었습니다」로 보여 줌(저장은 이용자가 누름) */
  var UW_STOP = /^(오늘|어제|내일|점심|저녁|아침|기타|메모|일정|계획|예시)$/;
  function userWords(keep) {
    var m = {};
    function put(n) { String(n || '').replace(/[가-힣]{2,6}/g, function (w) { if (!UW_STOP.test(w)) m[w] = 1; return w; }); }
    (keep || []).forEach(put);
    try { recItems().forEach(function (x) { put(x.n); }); } catch (e) {}
    return Object.keys(m);
  }
  function userNear(tok, UW) {
    var j = jamo(tok), hit = null, n = 0;
    for (var i = 0; i < UW.length; i++) { var w = UW[i]; if (w.length !== tok.length || w === tok) continue; var k = jamo(w), ok = false;
      if (k.length === j.length) { var df = []; for (var x = 0; x < k.length; x++) if (k[x] !== j[x]) df.push(x); ok = df.length === 1 && near(j[df[0]], k[df[0]]); }
      else if (Math.abs(k.length - j.length) === 1) ok = lev(j, k) === 1;   /* 글자 수는 같은데 자모가 하나 많거나 적음 = 받침 하나 차이 */
      if (ok) { hit = w; n++; } }
    return n === 1 ? hit : null;
  }
  var JOSA = /^(.{2,6}?)(이랑|랑|하고|한테|에게|에서|으로|을|를|이|가|은|는|도|만|와|과|의|에|로)$/;
  function fix(t, keep, UW) {
    var notes = [], keep2 = null;
    if (UW && UW.length) {
      var um = {}; UW.forEach(function (w) { um[w] = 1; });
      t = t.split(/(\s+)/).map(function (tok) {
        if (!/^[가-힣]{2,8}$/.test(tok) || um[tok] || DICT.indexOf(tok) >= 0 || KEEP.indexOf(tok) >= 0 || known()[tok]) return tok;
        var w = tok.length <= 6 ? userNear(tok, UW) : null; if (w) { notes.push(tok + ' → ' + w); return w; }
        var jm = JOSA.exec(tok); if (jm && !um[jm[1]] && DICT.indexOf(jm[1]) < 0 && KEEP.indexOf(jm[1]) < 0 && !known()[jm[1]]) { w = userNear(jm[1], UW); if (w) { notes.push(jm[1] + ' → ' + w); return w + jm[2]; } }
        return tok;
      }).join('');
      keep2 = (keep || []).concat(UW);   /* 내 기록에 있는 낱말은 아래 사전 고치기에서 다른 말로 바꾸지 않습니다 */
    }
    if ((keep || []).some(function (n) { return n && t.indexOf(n) >= 0; })) {
      t = t.split(/(\s+)/).map(function (tok) {
        var m = /^([가-힣])(을|이|가|도|만|은|는|좀)?$/.exec(tok); if (!m) return tok;
        var w = oneFix(m[1]); if (!w) return tok; notes.push(m[1] + ' → ' + w); return w + (m[2] || '');
      }).join('');
    }
    var out = t.split(/(\s+)/).map(function (tok) {
      if (!/^[가-힣]{2,4}$/.test(tok) || DICT.indexOf(tok) >= 0 || KEEP.indexOf(tok) >= 0 || known()[tok] || (keep2 || keep || []).some(function (n) { return tok.indexOf(n) === 0; })) return tok;
      var j = jamo(tok), best = null, bn = 0;
      var WL = DICT.concat(knownList()), WJ = DJ.concat(knownJ());
      for (var i = 0; i < WJ.length; i++) { if (WL[i].length !== tok.length) continue; if (WJ[i][0] !== j[0]) continue;   /* 첫소리가 같을 때만 고칩니다(「보리」→「꼬리」, 「주유」→「우유」 같은 잘못 고침 방지, v3.50.0) */ var d = lev(j, WJ[i]); if (d <= 1) { if (!best || d < best.d) { best = { w: WL[i], d: d }; bn = 1; } else if (d === best.d && best.w !== WL[i]) bn++; } }
      if (best && bn === 1 && best.d === 1) { notes.push(tok + ' → ' + best.w); return best.w; }
      return tok;
    }).join('');
    out = stemFix(out, notes);
    return { t: out, notes: notes };
  }


  /* ---------- 1.5) 한글 숫자 읽기(v3.50.0, 2026-11-16 대표 지시 「자연어 처리 논문을 읽고 한 줄 기록 로직 극대화」) ----------
     · 검색 엔진의 한국어 숫자 정규화(한자어 수 + 단위 십·백·천·만·억을 묶음별로 곱해 더하는 방식)를 따랐습니다:
       「구천원」→9000원, 「만이천원」→12000원, 「1만2천」은 기존 방식, 「삼십분」→30분, 「백키로」→100키로.
     · 고유어 수(한·두·세…열두)는 시각(「세시」→3시)과 개수(「다섯개」→5개)에만 바꿉니다.
     · 「이번」「일정」「내일」처럼 숫자 글자가 들어간 낱말을 잘못 바꾸지 않도록, 뒤에 단위가 붙고 앞이 낱말의 시작일 때만 바꿉니다. */
  var SINO = { 영: 0, 공: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 }, MID = { 십: 10, 백: 100, 천: 1000 }, BIG = { 만: 1e4, 억: 1e8 };
  function sinoVal(w) {
    var tot = 0, grp = 0, cur = -1, i, c;
    for (i = 0; i < w.length; i++) {
      c = w[i];
      if (/\d/.test(c)) { var m = /^\d+(?:\.\d+)?/.exec(w.slice(i)); cur = parseFloat(m[0]); i += m[0].length - 1; continue; }
      if (c in SINO) { cur = SINO[c]; continue; }
      if (c in MID) { grp += (cur < 0 ? 1 : cur) * MID[c]; cur = -1; continue; }
      if (c in BIG) { grp += cur < 0 ? 0 : cur; tot += (grp || 1) * BIG[c]; grp = 0; cur = -1; continue; }
      return null;
    }
    return tot + grp + (cur < 0 ? 0 : cur);
  }
  var NATIVE = [['열두', 12], ['열한', 11], ['스무', 20], ['다섯', 5], ['여섯', 6], ['일곱', 7], ['여덟', 8], ['아홉', 9], ['한', 1], ['두', 2], ['세', 3], ['네', 4], ['열', 10]];
  function normNum(t) {
    var s = String(t || '');
    /* 한자어 수 + 단위 */
    s = s.replace(/(^|[^가-힣])([\d.]*[영공일이삼사오육칠팔구십백천만억][\d영공일이삼사오육칠팔구십백천만억]*)(?=\s?(원|만\s?원|그램|g\b|키로|킬로|kg|km|미리|ml|분|시간|세트|퍼센트|%|살))/gi, function (all, pre, w, unit) {
      if (/^\d+$/.test(w)) return all;
      var hasK = /[영공일이삼사오육칠팔구십백천만억]/.test(w);
      if (!hasK) return all;
      if (w.length < 2 && !/^[만천백십]$/.test(w) && !/원|세트|그램|키로|킬로/.test(unit)) return all;   /* 「이 분」「오 분」 같은 한 글자는 건드리지 않음 */
      if (/^[이일]$/.test(w) && /분|시간/.test(unit)) return all;
      var v = sinoVal(w.replace(/\s/g, '')); if (v == null || !isFinite(v)) return all;
      return pre + String(Math.round(v * 100) / 100);
    });
    /* 고유어 수: 시각 · 개수 */
    NATIVE.forEach(function (n) {
      s = s.replace(new RegExp('(^|[^가-힣])' + n[0] + '\\s?시(?=$|\\s|반|에|쯤|까지|부터|\\d)', 'g'), function (a, pre) { return pre + n[1] + '시'; });
      s = s.replace(new RegExp('(^|[^가-힣])' + n[0] + '\\s?(개|번|회|잔|그릇|세트|마리|봉지|캔|알|포)(?![가-힣]{2})', 'g'), function (a, pre, u) { return pre + n[1] + u; });
    });
    return s;
  }

  /* ---------- 2) 돈 · 날짜·시각 읽기 ---------- */
  function moneyM(t) {
    /* 기본 통화가 원화가 아니면(내 계정 「기본 통화」, datasmith-fx.js) 원 · 만 · 천 · 억이 없는 숫자는 그 통화 금액으로 읽고 원화로 바꿔 돌려줌(2026-11-24) */
    if (window.DS_FX && DS_FX.on() && !/\d\s*(원|만|천|억)/.test(t)) {
      var fm = /(?:^|[^\d.])(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?![\d,.])\s*(?!(?:ml|g|kg|km|m\b|분|초|회|개|세트|보|칼로리|kcal|시|일|월|번|잔|마리|살|%))/i.exec(t);
      if (fm) { var fv = parseFloat(fm[1].replace(/,/g, '')); if (fv > 0) return { v: DS_FX.toKrw(fv), raw: fm[1] }; }
    }
    var m = /(\d+(?:\.\d+)?)\s*억(?:\s*(\d+)\s*만)?\s*원?/.exec(t); if (m) return { v: Math.round(parseFloat(m[1]) * 1e8) + (m[2] ? parseInt(m[2], 10) * 1e4 : 0), raw: m[0] };
    m = /(\d+(?:\.\d+)?)\s*만(?:\s*(\d+)\s*천)?\s*원?/.exec(t); if (m) return { v: Math.round(parseFloat(m[1]) * 10000) + (m[2] ? parseInt(m[2], 10) * 1000 : 0), raw: m[0] };
    m = /(\d+)\s*천\s*원?/.exec(t); if (m) return { v: parseInt(m[1], 10) * 1000, raw: m[0] };
    m = /(\d{1,3}(?:,\d{3})+|\d{3,})(?![\d,])\s*원?(?!\s*(?:ml|g|kg|km|m\b|분|초|회|개|세트|보|칼로리|kcal))/i.exec(t); if (m) return { v: parseInt(m[1].replace(/,/g, ''), 10), raw: m[0] };
    m = /(\d+)\s*원/.exec(t); if (m) return { v: parseInt(m[1], 10), raw: m[0] };
    return { v: 0, raw: '' };
  }
  function strip(t, raw) { return (raw ? t.replace(raw, ' ') : t).replace(/\s+/g, ' ').trim(); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var WD = '일월화수목금토';
  function when(t) {
    var now = new Date(), d = new Date(now), dayHit = false, clock = false, rel = false, raw = [], m;
    if ((m = /(\d+)\s*(분|시간)\s*(뒤|후|있다가)/.exec(t))) { d = new Date(now.getTime() + parseInt(m[1], 10) * (m[2] === '분' ? 60000 : 3600000)); rel = true; raw.push(m[0]); return { at: d, day: ymd(d), rel: true, future: true, raw: raw }; }
    if ((m = /(오늘|내일|모레|글피)/.exec(t))) { d.setDate(d.getDate() + { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[m[1]]); dayHit = m[1] !== '오늘'; raw.push(m[0]); }
    else if ((m = /(\d+)\s*일\s*(뒤|후)/.exec(t))) { d.setDate(d.getDate() + parseInt(m[1], 10)); dayHit = true; raw.push(m[0]); }
    else if ((m = /(다음\s*달|담달|이번\s*달)\s*(\d{1,2})\s*일/.exec(t))) { d = new Date(now.getFullYear(), now.getMonth() + (/이번/.test(m[1]) ? 0 : 1), parseInt(m[2], 10)); dayHit = true; raw.push(m[0]); }
    else if ((m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t)) || (m = /(?:^|\s)(\d{1,2})\/(\d{1,2})(?:\s|$)/.exec(t))) { d = new Date(now.getFullYear(), parseInt(m[1], 10) - 1, parseInt(m[2], 10)); if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1); dayHit = true; raw.push(m[0]); }
    else if ((m = /(다음\s*주|담주|이번\s*주)?\s*([일월화수목금토])요일/.exec(t))) {
      var w = WD.indexOf(m[2]), add;
      if (m[1] && /다음|담/.test(m[1])) add = ((8 - now.getDay()) % 7 || 7) + (w + 6) % 7;   /* 다음 주(월~일)의 그 요일 */
      else add = (w - now.getDay() + 7) % 7;
      d.setDate(d.getDate() + add); dayHit = true; raw.push(m[0]);   /* 오늘이 그 요일이면 오늘(예전에는 날짜를 못 읽어 「금요일로 미뤄」가 금요일에 실패) */
    }
    var h = null, mi = 0;
    if ((m = /(오전|오후|아침|낮|저녁|밤|새벽)?\s*(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(반))?/.exec(t))) { h = parseInt(m[2], 10); mi = m[3] ? parseInt(m[3], 10) : (m[4] ? 30 : 0); var ap = m[1] || ''; if (/오후|저녁|밤|낮/.test(ap) && h < 12) h += 12; if (/새벽|오전|아침/.test(ap) && h === 12) h = 0; if (!ap && h >= 1 && h <= 6) h += 12; raw.push(m[0]); clock = true; }
    else if ((m = /(?:^|\s)(\d{1,2}):(\d{2})(?:\s|$)/.exec(t))) { h = parseInt(m[1], 10); mi = parseInt(m[2], 10); raw.push(m[0]); clock = true; }
    if (!dayHit && !clock) return null;
    if (clock) { if (h > 23 || mi > 59) return null; d.setHours(h, mi, 0, 0); if (!dayHit && d <= now) d.setDate(d.getDate() + 1); }
    else d.setHours(9, 0, 0, 0);
    return { at: d, day: ymd(d), clock: clock, dayHit: dayHit, future: d > now, raw: raw };
  }
  function whenLabel(w) { var d = w.at, now = new Date(), diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); var dl = diff === 0 ? '오늘' : diff === 1 ? '내일' : diff === 2 ? '모레' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')'; return dl + (w.clock || w.rel ? ' ' + (d.getHours() < 12 ? '오전 ' : '오후 ') + ((d.getHours() % 12) || 12) + '시' + (d.getMinutes() ? ' ' + d.getMinutes() + '분' : '') : ''); }

  /* ---------- 3) 서비스별 낱말 ---------- */
  /* ---------- 내 기록 찾아가기(2026-11-16 대표 지시 「QC45 처분」 → 그 물건의 처분 화면) ----------
     · 내가 적은 기록의 이름(가계부 물건·경조사 사람·매출 거래처/품목/고정비/분류·계획서 계획·반려동물 약/접종)과
       「처분·고치기·지우기·덧붙이기·보기」 같은 말이 함께 오면, 그 기록의 그 화면으로 바로 갑니다(저장은 그 화면에서 이용자가 누름).
     · 이름 목록은 이 기기에만 둡니다(ds.idx.v1 — 서버 표는 본인이 볼 수 있는 줄의 이름·번호만, 10분마다 새로 읽음). */
  var REC_OP = [['done', /완료|끝났|끝냄|끝냈|끝남|끝$|마쳤|마침|다\s*했|했음|했어|체크/], ['archive', /보관/], ['move', /옮겨|옮기|미뤄|미루|당겨|당기|연기해|날짜\s*(?:바꾸|바꿔|변경)/], ['dispose', /처분|팔[아았려기고]|판매|매각|중고|버리|버림|버렸|폐기|내놓|정리\s*(?:하|할|해)/], ['del', /삭제|지우|지워|없애|빼\s*줘/], ['edit', /수정|고치|고쳐|바꾸|바꿔|변경|편집|정정|틀렸|잘못/],
    ['share', /함께\s*(?:계획|하기|보기|쓰기)|같이\s*(?:계획|하기)|공유|초대/],
    ['add', /추가|덧붙|더하|더해|붙여|붙이|넣어|사진|첨부|메모\s*(?:추가|남기|달)|할\s*일/], ['view', /보기|보여|열기|열어|확인|내역|상세|어디|얼마\s*(?:받|냈|줬|했|보냈)/],
    ['cost', /예산|비용|금액|\d\s*만?\s*원/], ['pay', /받았|받음|입금|들어왔|줬음|보냈음|갚|지급|송금/], ['stock', /입고|들어왔|들어옴|채워|채움|출고|사용|썼|씀|소진|폐기|버림|버렸|재고\s*(?:조정|실사|맞추)/]];   /* cost: 계획의 예산 줄 · stock: 매출·손익 품목의 입고·사용·폐기·조정(2026-11-17) */
  var REC_OPL = { done: '마친 할 일로 표시', move: '날짜 옮기기', dispose: '처분하기', del: '삭제', edit: '수정', add: '덧붙이기', view: '열기', share: '함께 계획하기', archive: '보관하기', pay: '받을 돈·줄 돈 정리', cost: '예산 줄 추가', in: '입고', use: '사용', waste: '폐기', adjust: '재고 맞추기' };
  function recItems() {
    var out = [], uid = (H().uid) || '';
    try {   /* 가계부 물건(Asset 이 이 기기에 둔 목록) */
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i), m = /^assetly\.u\.([^.]+)\.assets$/.exec(k); if (!m || (uid && m[1] !== uid)) continue;
        (JSON.parse(localStorage.getItem(k) || '[]') || []).forEach(function (a) { if (a && a.id && a.name) out.push({ s: 'asset', n: String(a.name), id: a.id, k: '물건' }); }); }
    } catch (e) {}
    try {   /* 가계부 기록: 메모의 첫 낱말마다 가장 최근 기록 하나(「점심 수정」 → 가장 최근 「점심…」 기록) */
      for (var b = 0; b < localStorage.length; b++) { var kb = localStorage.key(b), mb = /^assetly\.u\.([^.]+)\.book$/.exec(kb); if (!mb || (uid && mb[1] !== uid)) continue;
        var seenB = {};
        (JSON.parse(localStorage.getItem(kb) || '[]') || []).filter(function (r) { return r && r.type === 'entry' && r.memo; })
          .sort(function (x, y) { return String(y.updatedAt || y.createdAt || '') > String(x.updatedAt || x.createdAt || '') ? 1 : -1; })
          .forEach(function (r) { var w = String(r.memo).trim().split(/\s+/)[0]; if (w.length < 2 || /^\d/.test(w)) return; if (seenB[w]) { seenB[w].all.push({ id: r.id, d: r.date }); return; } seenB[w] = { s: 'book', n: w, id: r.id, k: '가계부', all: [{ id: r.id, d: r.date }] }; out.push(seenB[w]); }); }
    } catch (e) {}
    try {   /* 반려동물 약·접종 */
      for (var j = 0; j < localStorage.length; j++) { var k2 = localStorage.key(j); if (!/^pet\.v1\./.test(k2)) continue; var st = JSON.parse(localStorage.getItem(k2) || 'null'); if (!st) continue;
        (st.meds || []).forEach(function (x) { if (x && x.name) out.push({ s: 'pet', n: String(x.name), id: x.id || '', k: '약', view: 'meds' }); });
        (st.vax || []).forEach(function (x) { if (x && x.name) out.push({ s: 'pet', n: String(x.name), id: x.id || '', k: '접종', view: 'health' }); }); }
    } catch (e) {}
    try { (JSON.parse(ls('ds.proj.list') || '[]') || []).forEach(function (p) { if (p && p.id && p.title) out.push({ s: 'project', n: String(p.title), id: p.id, k: '계획', kind: p.kind || '' }); }); } catch (e) {}
    try { var X = JSON.parse(ls('ds.idx.v1') || 'null'); if (X && (!uid || X.uid === uid)) out = out.concat(X.items || []); } catch (e) {}
    return out;
  }
  function recRefresh() {
    var h = H(); if (!h.sb || !h.uid) return;
    var X = null; try { X = JSON.parse(ls('ds.idx.v1') || 'null'); } catch (e) {}
    if (X && X.uid === h.uid && Date.now() - (+X.at || 0) < 600000) return;
    var q = function (p) { return p.then(function (r) { return (r && !r.error && r.data) || []; }, function () { return []; }); };
    Promise.all([
      q(h.sb.from('envelope_entries').select('id,person,updated_at').eq('user_id', h.uid).order('updated_at', { ascending: false }).limit(400)),
      q(h.sb.from('biz_partners').select('id,name').eq('archived', false).limit(200)),
      q(h.sb.from('biz_items').select('id,name').eq('archived', false).limit(200)),
      q(h.sb.from('biz_fixed_costs').select('id,name').limit(100)),
      q(h.sb.from('biz_categories').select('id,name').eq('archived', false).limit(100)),
      q(h.sb.schema('datasmith_cv').from('items').select('id,title,org').eq('owner_id', h.uid).limit(300)),
      q(h.sb.from('ds_proj_items').select('id,proj_id,title').eq('type', 'task').eq('done', false).limit(400)),
      q(h.sb.from('ds_calendar_items').select('id,title,day,kind').eq('user_id', h.uid).gte('day', new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)).order('day', { ascending: false }).limit(300))
    ]).then(function (a) {
      var it = [], seen = {};
      a[0].forEach(function (r) { var n = String(r.person || '').trim(); if (n.length < 2 || seen['e' + n]) return; seen['e' + n] = 1; it.push({ s: 'envelope', n: n, id: r.id, k: '경조사' }); });
      [[1, '거래처', 'partner'], [2, '품목', 'item'], [3, '고정비', 'fixed'], [4, '분류', 'cat']].forEach(function (g) {
        a[g[0]].forEach(function (r) { var n = String(r.name || '').trim(); if (n.length >= 2) it.push({ s: 'business', n: n, id: r.id, k: g[1], t: g[2] }); }); });
      a[5].forEach(function (r) { [r.title, r.org].forEach(function (n) { n = String(n || '').trim(); if (n.length >= 2 && n.length <= 40) it.push({ s: 'cv', n: n, id: r.id, k: '이력서 항목' }); }); });
      a[6].forEach(function (r) { var n = String(r.title || '').trim(); if (n.length >= 2 && n.length <= 60) it.push({ s: 'ptask', n: n, id: r.id, k: '할 일', proj: r.proj_id }); });
      a[7].forEach(function (r) { var n = String(r.title || '').trim(); if (n.length >= 2 && n.length <= 40) it.push({ s: 'cal', n: n, id: r.id, k: r.kind === 'memo' ? '메모' : '일정', day: r.day }); });
      ls('ds.idx.v1', JSON.stringify({ uid: h.uid, at: Date.now(), items: it.slice(0, 1200) }));
    });
  }
  /* ---------- 화면 찾아가기(2026-11-17 대표 지시 「한 줄 기록으로 우리 서비스 안에서 못 하는 게 없게」) ----------
     · 「가계부 예산 정하기」「이력서 보기 코드」「매출 세금 계산」「비밀번호 변경」처럼 화면·기능 이름 + 열기/설정/하고 싶다 → 그 화면.
     · [말, 가는 곳, 이름]. 가는 곳: '/주소' 는 바로 이동, 'svc:화면' 은 그 서비스 화면을 연 뒤 그 탭(datasmith-fab.js 「screen」).
     · 위에서부터 먼저 맞는 것. 새 화면·탭을 만들면 여기에도 한 줄 더합니다. */
  var SCREENS = [
    /* 계정·공통 */
    [/비밀\s*번호/, '/account.html#pw-card', '비밀번호 변경'], [/이메일\s*(?:주소)?\s*(?:변경|바꾸)/, '/account.html#email-card', '이메일 변경'],
    [/탈퇴|계정\s*(?:삭제|지우)/, '/account.html#wd-card', '회원 탈퇴'], [/글자\s*크[기게]|글씨\s*크[기게]|큰\s*글씨|글자\s*작게|글씨\s*작게/, '/account.html#acct-ui', '글자 크기'],
    [/나의\s*색|내\s*색|테마\s*색/, '/account.html#me-color-card', '나의 색'], [/알림\s*(?:설정|끄|꺼|켜|받|안\s*받|그만|싫)|푸시/, '/account.html#notif-prefs-root', '알림 설정'],
    [/플랜|요금|이용\s*코드|코드\s*입력|구독\s*정보/, '/account.html#mship', '플랜'], [/저장\s*용량|용량\s*(?:추가|늘)/, '/account.html#fs-card', '저장 용량'],
    [/연동|함께\s*쓰기|통합\s*관리|가족\s*계정|계정\s*연결/, '/account.html#share', '함께 쓰기(연동)'], [/마케팅|광고\s*수신/, '/account.html#mkt-card', '마케팅 정보 수신'],
    [/친구\s*초대|추천\s*코드|초대\s*코드/, '/account.html#ref-card', '친구 초대'], [/백업|복원|전체\s*내려받|모든\s*기록\s*(?:내려|다운)/, '/account.html#backup-card', '통합 백업·복원'],
    [/로그인\s*연동|구글\s*로그인|연동된\s*로그인/, '/account.html#idn-card', '연동된 로그인'], [/2\s*단계|이중\s*인증/, '/account.html#mfa-card', '2단계 인증'],
    [/로그\s*아웃/, '/account.html#pw-card', '로그아웃(비밀번호 변경 칸 아래)'], [/튜토리얼|처음\s*안내|사용\s*안내\s*다시/, '/account.html#tut-card', '튜토리얼'], [/내\s*계정|계정\s*설정/, '/account.html', '내 계정'],
    [/이용\s*약관/, '/policies/terms.html', '이용약관'], [/개인\s*정보\s*처리\s*방침|처리\s*방침/, '/policies/privacy.html', '개인정보 처리방침'],
    [/커뮤니티\s*정책|커뮤니티\s*규칙/, '/policies/community.html', '커뮤니티 정책'], [/업데이트\s*소식|버전\s*(?:관리|기록)|새\s*기능/, '/version.html', '업데이트 소식'],
    [/문의|고객\s*센터|건의|불편\s*신고/, '/support.html', '문의하기'], [/둘러보기|체험해\s*보기/, '/try.html', '둘러보기'],
    [/캘린더|달력/, '/?cal=1', '캘린더'], [/메모지|메모판/, '/?cal=1', '캘린더 메모'], [/상점|크레딧/, '/workshop/?tab=shop', '크레딧·상점'],
    [/메모(?:지|판|장)?\s*(?:지우|삭제|보기|보여|확인|정리|목록)/, '/?cal=1', '캘린더 메모'], [/공방\s*(?:꾸미|열|가|보|이웃|방문|구경)|내\s*공방|이웃\s*공방/, '/workshop/', '내 공방'], [/커뮤니티/, '/community/', '커뮤니티'], [/가족\s*공간/, '/family/', '가족 공간'], [/올해의\s*기록|한\s*해\s*돌아|(?:올해|연말|가족)\s*결산/, '/ledger/?go=year', '우리 가족 올해 결산'],
    /* 가계부(Asset) */
    [/예산\s*(?:얼마|남|현황|확인)|얼마\s*(?:남았|썼)|이번\s*달\s*(?:지출|쓴\s*돈)/, '/asset/book/', '이번 달 가계부'], [/(?:가계부\s*)?예산\s*(?:정|설정|바꾸|수정|보|짜)|(?:한\s*달|월)\s*예산/, '/asset/book/?budget=1', '가계부 예산 정하기'], [/가계부\s*(?:엑셀|내보내|다운)/, '/asset/book/', '가계부 엑셀 받기'],
    [/(?:물건|자산)\s*(?:여러\s*개?|한꺼번에?|일괄)\s*(?:등록|적)|여러\s*(?:개의\s*)?물건/, '/asset/assets/bulk/', '물건 여러 개 등록'], [/(?:물건|자산)\s*일괄\s*(?:수정|고치)/, '/asset/assets/bulk-edit/', '물건 한꺼번에 수정'],
    [/처분\s*(?:목록|내역|현황|중)|처분한\s*(?:물건|것)/, '/asset/disposals/', '처분 목록'], [/처분\s*방법/, '/asset/disposals/methods/', '처분 방법'],
    [/(?:물건|자산)\s*(?:목록|보기|전체)|내\s*물건/, '/asset/assets/', '물건 목록'], [/(?:가계부|자산)\s*(?:보고서|리포트|분석)/, '/asset/reports/', '가계부·자산 보고서'],
    [/(?:가계부|자산)\s*설정/, '/asset/settings/', '가계부 설정'], [/공유\s*받은\s*(?:가계부|자산)|함께\s*보는\s*(?:가계부|자산)/, '/asset/shared/', '함께 보는 가계부'],
    /* 반려동물(Pet) */
    [/(?:반려\s*동물|펫|강아지|고양이)?\s*프로필\s*(?:추가|만들|등록)|(?:반려\s*동물|강아지|고양이)\s*(?:추가|등록)/, 'pet:pet-add', '반려동물 추가'],
    [/(?:반려\s*동물|펫).{0,4}(?:공유|함께\s*보기)|(?:가족|병원)(?:과|에)?\s*공유/, 'pet:share', '반려동물 기록 공유'], [/(?:반려\s*동물|펫).{0,4}(?:보고서|리포트)|진료\s*요약/, 'pet:report', '반려동물 보고서'],
    [/사료\s*(?:성분|원료|분석)|성분\s*(?:확인|분석)/, 'pet:scan', '사료 성분 보기'], [/(?:반려\s*동물|펫).{0,4}(?:여러\s*건|한꺼번|일괄)/, 'pet:bulk', '여러 건 한꺼번에'],
    [/(?:반려\s*동물|펫).{0,4}설정/, 'pet:profile', '반려동물 프로필·설정'],
    /* 이력서(CV) */
    [/(?:이력서\s*)?(?:보기|열람|공유)\s*코드|이력서\s*(?:공유|보내)/, 'cv:codes', '이력서 보기 코드'], [/(?:이력서\s*)?조회\s*기록|누가.{0,8}(?:봤|열어|읽었)/, 'cv:logs', '이력서 조회 기록'],
    [/정보\s*요청/, 'cv:inforeq', '정보 요청'], [/이력서\s*(?:파일|한\s*번에|일괄)|가진\s*이력서/, 'cv:bulk', '가진 이력서로 한 번에'],
    [/이력서\s*(?:섹션|구성|항목\s*관리)/, 'cv:sections', '이력서 섹션 구성'], [/이력서\s*(?:사진|프로필\s*사진)|이력서\s*프로필|(?:이력서\s*)?(?:연락처|자기\s*소개)\s*(?:수정|고치|바꾸)/, 'cv:profile', '이력서 프로필'],
    [/이력서\s*설정/, 'cv:settings', '이력서 설정'],
    /* 운동(Workout) */
    [/식단|식사\s*(?:기록|적)|먹은\s*(?:것|거)\s*(?:기록|적)/, 'workout:diet', '식단'], [/운동\s*파티|함께\s*운동|같이\s*운동/, 'workout:party', '함께 운동'],
    [/운동\s*커뮤니티/, 'workout:com', '운동 커뮤니티'], [/운동\s*(?:보고서|리포트|분석|통계)/, 'workout:rep', '운동 보고서'],
    [/(?:루틴|분할)\s*(?:짜|정|설정|수정|바꾸|만들|보)|운동\s*(?:계획|관리)/, 'workout:manage', '운동 루틴 관리'], [/운동\s*설정|목표\s*체중|몸\s*상태\s*(?:기록|적)/, 'workout:set', '운동 설정·몸 상태'],
    /* 경조사(Envelope) */
    [/주소록|(?:경조사\s*)?사람\s*(?:목록|추가|등록)/, 'envelope:ab', '경조사 주소록'], [/함께한\s*사람|사람별\s*(?:보기|내역)|누구한테\s*(?:받|냈)/, 'envelope:people', '사람별 보기'],
    [/경조사\s*(?:엑셀|파일)\s*(?:불러|가져)|(?:가계부|경조사)\s*불러오기/, 'envelope:imp', '한 번에 불러오기'], [/경조사\s*(?:보고서|리포트|통계|분석)/, 'envelope:dash', '경조사 보고서'],
    [/경조사\s*설정/, 'envelope:set', '경조사 설정'],
    /* 매출·손익(Business) */
    [/받을\s*돈|줄\s*돈|미수|미지급|외상|거래처\s*(?:목록|관리|보기)/, 'business:ar', '받을 돈·줄 돈'], [/재고/, 'business:inv', '재고'],
    [/고정비\s*(?:목록|관리|보기|등록|추가)?$|매달\s*나가는\s*돈/, 'business:fix', '고정비'], [/세금|부가세|종소세|종합\s*소득세|부가\s*가치세/, 'business:tax', '세금 계산'],
    [/매출\s*(?:월\s*)?목표|(?:사업|가게|사업장)\s*(?:월\s*)?목표/, 'business:goal', '매출 월 목표'], [/(?:매출\s*)?항목\s*관리|분류\s*관리|카테고리/, 'business:cats', '항목 관리'],
    [/(?:사업장\s*)?(?:멤버|직원|함께\s*쓰는\s*사람)\s*(?:관리|초대|추가)?/, 'business:members', '사업장 멤버'], [/사업\s*(?:자산|장비)|감가\s*상각/, 'business:asset', '사업 자산'],
    [/매출\s*(?:보고서|리포트|분석|통계)|손익\s*(?:보고서|계산서)/, 'business:rep', '매출·손익 보고서'], [/매출\s*설정|사업장\s*설정/, 'business:set', '매출·손익 설정'],
    /* 계획서(Project) */
    [/(?:모든|전체)\s*계획|계획\s*목록|끝난\s*계획|보관한\s*계획/, 'project:hub', '계획 목록'], [/계획\s*(?:보고서|리포트)/, 'project:report', '계획 보고서'], [/계획서?\s*설정/, 'project:set', '계획서 설정']
  ];
  /* 닫아 둔 화면(2026-11-19 대표 지시: 공방 · 커뮤니티 · 버전 관리 · 서비스 소개 · BI 소개)으로는 보내지 않습니다 — 다시 열 때 이 정규식에서 뺍니다 */
  var QA_CLOSED = /^workout:com$|^\/(workshop|community)\/|^\/version\.html|^\/policies\/community\.html|^\/brand\.html|^\/welcome\.html|^\/account\.html#plans/;   /* 플랜은 2026-11-19 종료 — 「플랜」 화면으로 보내지 않음 */
  /* 묶은 가계부로 합친 옛 화면(/asset/ · /envelope/ · /business/ · /project/)으로는 보내지 않습니다(2026-11-19 정리).
     가계부로 가서, 같은 한 줄을 가계부가 알아듣게 넘깁니다(ds.qa.cmd — 이 기기에 2분). */
  function goNav(href, t) {
    href = String(href || '/');
    if (/^\/(asset|envelope|business|project)(\/|$)/.test(href)) { ls('ds.qa.cmd', JSON.stringify({ t: String(t || '').slice(0, 200), at: Date.now() })); location.href = '/ledger/'; return; }
    location.href = href;
  }
  SCREENS = SCREENS.filter(function (r) { return !QA_CLOSED.test(String(r[1])); });
  var NAV_VERB = /누가|꺼|그만|얼마|열기|열어|보기|보여|가기|가\s*줘|이동|설정|관리|화면|페이지|어디|어떻게|하는\s*법|방법|하려면|하고\s*싶|켜기|끄기|켜\s*줘|꺼\s*줘|확인|정하기|정할|바꾸고|변경|짜기|짜\s*줘|만들|추가|등록|초대|신청|계산|불러|내려|받기|보고서|목록/;
  var BCAT = [['food', /식비|밥값|외식|식사/], ['cafe', /카페|간식|커피/], ['transport', /교통|차비|기름|주유|대중\s*교통/], ['housing', /주거|관리비|월세|공과금/], ['living', /생활\s*용품|생필품|생활비/],
    ['health', /의료|병원|건강|약값/], ['education', /교육|학원|공부/], ['leisure', /문화|여가|취미|여행|영화|구독/], ['beauty', /의류|옷|미용|화장품/], ['event', /경조사/], ['saving', /저축|적금/], ['baby', /육아|아기\s*(?:용품|비)/], ['pet', /반려\s*동물|펫|강아지|고양이/], ['etc', /기타/]];
  var BCAT_KO = { food: '식비', cafe: '카페·간식', transport: '교통', housing: '주거·관리', living: '생활용품', health: '의료·건강', education: '교육', leisure: '문화·여가', beauty: '의류·미용', event: '경조사', saving: '저축', pet: '다이어리', etc: '기타' , baby: '육아'};
  function budgetHit(t, amt) {   /* 「식비 예산 30만원」(2026-11-17): 그 분류의 한 달 예산 칸을 채운 채 예산 정하기를 엽니다(저장은 이용자가 누름) */
    if (!/예산/.test(t) || !amt || /남|얼마|썼|확인|보기/.test(t)) return null;
    var c = BCAT.filter(function (x) { return x[1].test(t.replace(/예산/g, '')); })[0]; if (!c) return null;
    return { svc: 'nav', href: '/asset/book/?budget=1&cat=' + c[0] + '&amt=' + amt, conf: 3, t: t, scrname: '가계부 예산', label: '가계부 · ' + BCAT_KO[c[0]] + ' 한 달 예산 ' + amt.toLocaleString('ko-KR') + '원으로 정하기' };
  }
  /* ---------- 상황별 한 줄(2026-11-17 대표 지시 「서비스 안에서 생길 수 있는 모든 상황을 한 줄로」 — docs/ONELINE-SCENARIOS.md) ----------
     기록 적기·내 기록 찾아가기·화면 찾아가기로 풀리지 않던 상황을 하나씩 여기서 받습니다. 칸만 채우고 저장은 그 화면에서 이용자가 누릅니다 */
  function scenHit(t, amt, W, names) {
    var nameless = t.replace(/\s+/g, ''), m;
    function nav(href, lab) { return { svc: 'nav', href: href, conf: 2, label: lab, scrname: lab }; }
    function scr(svc, sc, lab, extra) { return Object.assign({ svc: svc, act: 'screen', scr: sc, conf: 2, label: lab, scrname: lab }, extra || {}); }
    /* 화면 모양(이 기기에만 저장되는 보기 설정 — 기록은 건드리지 않음): 바로 바꿉니다 */
    if (/다크\s*모드|어두운\s*(?:화면|모드)|검은\s*화면|밤\s*모드|라이트\s*모드|밝은\s*(?:화면|모드)|흰\s*화면|시스템\s*모드/.test(t) && !amt) {
      var off = /끄|꺼|해제|그만/.test(t), dk = /다크|어두운|검은|밤/.test(t), th = /시스템/.test(t) ? 'system' : (dk !== off) ? 'dark' : 'light';
      return { svc: 'set', act: 'theme', v: th, conf: 2, label: '화면 모양 · ' + { dark: '어두운 화면', light: '밝은 화면', system: '기기 설정 따르기' }[th] + '으로 바꾸기' };
    }
    if (/(?:글자|글씨)\s*(?:를\s*)?(?:더\s*)?(?:크게|키워|키우|작게|줄여|줄이|보통|원래)/.test(t) && !amt) {
      var cur = '1'; try { cur = (window.DS_THEME && DS_THEME.fontSize && DS_THEME.fontSize()) || '1'; } catch (e) {}
      var fv = /보통|원래/.test(t) ? '1' : /작게|줄여|줄이/.test(t) ? String(Math.max(1, +cur - 1)) : /아주|많이|더/.test(t) ? '3' : String(Math.min(3, +cur + 1));
      return { svc: 'set', act: 'font', v: fv, conf: 2, label: '글자를 ' + { 1: '보통 크기로', 2: '크게', 3: '아주 크게' }[fv] + ' 바꾸기' };
    }
    /* 반려동물 약 이름 + 먹임(「넥스가드 먹임」): 약 기록으로 */
    if (/먹였|먹임|먹여|투약|줬|주었|발랐|뿌렸|급여|넣었|넣어\s*줌/.test(t)) {
      var md = recItems().filter(function (x) { return x.s === 'pet' && x.view === 'meds' && String(x.n).length >= 2 && t.indexOf(x.n) >= 0; })[0];
      if (md) { var mp = names.filter(function (n) { return t.indexOf(n) >= 0; })[0] || ''; return { svc: 'pet', act: 'meds', pet: mp, conf: 2, label: (mp ? mp + ' · ' : '') + '약 기록 · 「' + md.n + '」 — 약 화면에서 「먹였습니다」를 누르시길 바랍니다' }; }
    }
    /* 그날 일정 보기 */
    if ((/일정\s*(?:뭐|뭐야|뭐\s*있|있어|있나|있니|보여|알려)|무슨\s*일정|일정이\s*(?:뭐|있)/.test(t) || (/일정\s*(?:확인|보기)/.test(t) && /오늘|내일|모레|이번\s*주|다음\s*주|요일|\d\s*일/.test(t))) && !amt) {
      var cd = (W && W.day) || recDay(t) || ymd(new Date());
      return nav('/?cal=1&day=' + cd, '캘린더 · ' + cd.slice(5).replace('-', '/') + ' 일정 보기');
    }
    /* 홈 안의 칸(이어서 하기·서비스를 넘나드는 발견 — 기록 챌린지는 2026-11-19 에 걷어내 2026-11-21 점검 때 뺌) */
    if (/챌린지/.test(t) && !amt) return { svc: 'tip', conf: 2, label: '기록 챌린지 안내', tip: '기록 챌린지는 운영을 마쳤습니다. 기록은 가계부 · 다이어리 화면에서 그대로 이어서 남기실 수 있습니다.' };
    if (/이어서\s*(?:하기|쓰기|적기)/.test(t) && !amt) return { svc: 'fold', v: 'ds-resume', conf: 2, label: '이어서 하기 보기' };
    /* 적는 방법 묻기: 카드 문자·사진·음성 */
    if (/카드\s*(?:승인\s*)?문자|문자\s*붙여/.test(t) && !amt) return { svc: 'tip', conf: 2, label: '카드 문자 적는 법', tip: '카드 승인 문자를 이 칸에 그대로 붙여 넣으면 가계부 지출로 읽습니다. 여러 건도 한 번에 됩니다.' };
    if (/^(?:영수증|사진으로\s*(?:기록|적|입력)|사진\s*(?:찍어|읽어))/.test(t.trim()) && !amt) return { svc: 'tip', conf: 2, label: '사진으로 기록', tip: '사진으로 기록는 지원하지 않습니다. 「점심 9000원」처럼 내용과 금액을 한 줄로 적으시길 바랍니다.' };
    if (/음성|말로\s*(?:기록|적|입력)|마이크/.test(t) && !amt) return { svc: 'tip', conf: 2, label: '말로 기록', tip: '입력칸 옆의 마이크 단추를 누르고 말하면 글자로 바꿔 칸에 넣습니다.' };
    /* 개인 돈으로 낸 가게 비용(2026-11-17): 가계부 「사업 경비(가게 돈)」 — 내 지출 합계에서 빼고, 저장 뒤 매출·손익에도 적는 길 */
    if (amt && /(?:개인|내)\s*(?:카드|돈|통장)\s*(?:으로|로)/.test(t) && /가게|사업|매장|회사/.test(t)) {
      var bm = strip(t, moneyM(t).raw).replace(/(?:개인|내)\s*(?:카드|돈|통장)\s*(?:으로|로)|결제|냈음|냈다|씀|했음/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      return { svc: 'asset', act: 'expense', amt: amt, cat: 'bizexp', memo: bm, conf: 2, label: '사업 경비(개인 돈으로 냄) ' + amt.toLocaleString('ko-KR') + '원 — 내 지출 합계에서 빼고 적습니다' };
    }
    /* 사업 ↔ 가계부 연동(2026-11-17): 「이번 달 순이익 가계부에 넣어 줘」 → 가계부 홈의 매출·손익 연동 칸 */
    if (/(?:사업|가게|매장|매출)?.{0,6}(?:순이익|영업\s*이익|수익|번\s*돈)/.test(t) && /가계부|개인|가계부|옮|넣|연동/.test(t) && !amt) return nav('/asset/', '가계부 · 내 사업 연동(영업이익을 사업소득으로 기록)');
    /* 사용법 */
    if (/어떻게\s*(?:써|쓰|적|기록|사용)|사용\s*법|쓰는\s*법|명령어|도움말|뭐라고\s*(?:적|써)/.test(t) && !amt) return { svc: 'help', conf: 2, label: '한 줄 기록 사용법 열기' };
    /* 함께 보기·공동 일정 */
    if (/가계부.{0,8}(?:가족|함께|같이|공유|보여\s*주)/.test(t) && !amt) return nav('/asset/book/?share=1', '가계부 함께 보기');
    if (/(?:공동|가족|함께|같이)\s*(?:보는\s*)?(?:일정|캘린더|달력)/.test(t) && !amt) return nav('/family/', '가족 공간 · 함께 보는 일정');
    /* 구독·정기 결제 해지 → 고정 지출 */
    if (/구독|정기\s*결제|자동\s*결제/.test(t) && /해지|취소|그만|끊|끝|해약|정리/.test(t) && !/플랜|가록|DATASMITH|데이터\s*스미스|이용권/i.test(t)) return nav('/asset/', '가계부 · 고정 지출(구독) — 해지한 것은 그 물건에서 고정비를 끄시길 바랍니다');
    /* 운동 끝 */
    if (/(?:운동|헬스|러닝|달리기|세트|루틴).{0,4}(?:끝|종료|마침|마쳤|완료|다\s*했|그만)/.test(t) && !/\d/.test(t)) return { svc: 'workout', act: 'finish', conf: 2, label: '지금 하는 운동 마치기' };
    /* 사람 몸무게(반려동물 이름·반려동물 낱말이 없을 때) */
    if ((m = /^(?:내\s*|나\s*)?(?:체중|몸무게)\s*(\d+(?:\.\d+)?)\s*(?:kg|킬로|키로)?\s*$|^(\d+(?:\.\d+)?)\s*(?:kg|킬로|키로)\s*(?:체중|몸무게)?\s*(?:쟀음|잼|나옴|됐음|찍음)?$/i.exec(t.trim())) && !PET_STRONG.test(t) && !names.some(function (n) { return t.indexOf(n) >= 0; })) {
      var kgv = m[1] || m[2], wb = { svc: 'workout', act: 'body', kg: kgv, conf: 2, label: '내 몸무게 ' + kgv + 'kg — 운동의 신체 정보 칸을 채웁니다' };
      if (!names.length) return wb;
      return { list: [wb, { svc: 'pet', act: 'weight', pet: '', num: kgv, unit: 'kg', conf: 2, label: '반려동물 몸무게 ' + kgv + 'kg' }], ambiguous: true, q: '누구의 몸무게입니까?' };
    }
    /* 경조사 초대·청첩장(앞으로 갈 일): 보낼 기록으로, 이름·날짜를 채움 */
    if (ENV.test(t) && /초대|청첩장\s*(?:받|옴|왔)|예정|갈\s*(?:거|것)|가야/.test(t)) {
      var iw = t.replace(/다음\s*달|담달|이번\s*달|\d{1,2}\s*월|\d{1,2}\s*일|\d[\d,]*\s*만?\s*원|오늘|내일|모레|다음\s*주|이번\s*주|[일월화수목금토]요일/g, ' ').replace(/축의금|부의금|조의금|결혼식|장례식?|조문|돌잔치|경조사|청첩장|부조|초대\s*받[았음은]*|초대|받았음|받음|받았다|왔음|옴|예정|갈\s*(?:거|것)|가야\s*함?|에|님|씨|의/g, ' ').replace(/\s+/g, ' ').trim();
      var iwho = /^[가-힣○△]{2,4}$/.test(iw) ? iw : '';
      return { svc: 'envelope', act: 'recout', amt: amt, who: iwho, date: W && W.day ? W.day : null, conf: 2, label: '보낼 경조사 · ' + (iwho || '이름은 직접') + (W && W.day ? ' · ' + W.day.slice(5).replace('-', '/') : '') + ' — 기록 칸을 채웁니다' };
    }
    /* 경조사 주소록에 사람 추가 */
    if ((m = /(?:주소록에?\s*)?사람\s*(?:추가|등록)\s*([가-힣]{2,4})$|^([가-힣]{2,4})\s*(?:님\s*)?(?:주소록에?|경조사\s*주소록에?)\s*(?:추가|등록|넣어)/.exec(t.trim()))) return scr('envelope', 'ab>abadd', '경조사 주소록 · 「' + (m[1] || m[2]) + '」 추가', { fill: { '[data-f="name"]': m[1] || m[2] } });
    /* 내려받기(엑셀·CSV) */
    if (/엑셀|csv|내려\s*받|다운\s*로드|파일로\s*(?:받|저장)/i.test(t) && !/불러|가져|올리/.test(t)) {
      if (/경조사|축의|부의|조의/.test(t)) return scr('envelope', 'set>csvexp', '경조사 장부 엑셀(CSV) 내려받기', { scren: 'life events export (CSV)', scrnote: '경조사 장부를 엑셀(CSV) 파일로 내려받았습니다.' });
      if (/매출|손익|사업|장사|가게/.test(t)) return scr('business', 'rep', '매출·손익 보고서', { scren: 'sales report', scrnote: '보고서를 열었습니다. 「엑셀(CSV)」을 누르면 내려받습니다.' });
      if (/가계부|자산|물건|지출|수입|모든\s*기록|전체/.test(t)) return nav('/account.html#backup-card', '통합 백업 · 내 기록 내려받기');
    }
    /* 고정비 추가: 가게 고정비(매출·손익을 쓰는 회원)와 내 고정 지출(가계부 매달 반복) */
    if (/고정비|매달\s*나가는|구독\s*료?|정기\s*결제/.test(t) && amt) {
      var fd = /(?:매달|매월|달마다)?\s*(\d{1,2})\s*일(?!\s*(?:간|동안|치))/.exec(strip(t, moneyM(t).raw)), fcy = /매년|해마다|연\s*결제/.test(t) ? 'yearly' : /분기/.test(t) ? 'quarterly' : /매주|주마다/.test(t) ? 'weekly' : 'monthly';
      var fn = strip(t, moneyM(t).raw).replace(/(?:매달|매월|달마다)?\s*\d{1,2}\s*일(?!\s*(?:간|동안|치))/, ' ').replace(/고정비|매달\s*나가는\s*돈?|정기\s*결제|추가|등록|넣어\s*줘?|매달|매월|달마다|매년|해마다|분기마다|분기|매주|주마다|결제일|(?:으로|로)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!fn && /구독/.test(t)) fn = '구독';
      /* 고정비 한 줄 기록(2026-11-24 대표 「고정비는 한 줄 기록이 안 된다」): 가계부 「고정비 추가」 창을 이름 · 금액 · 결제일 · 주기를 채운 채로 엽니다(저장은 이용자) */
      var fa = { svc: 'asset', act: 'fixed', amt: amt, name: fn, memo: fn, day: fd && +fd[1] >= 1 && +fd[1] <= 31 ? +fd[1] : null, cyc: fcy, conf: 2, label: '고정비 등록 · ' + (fn ? fn + ' ' : '') + amt.toLocaleString('ko-KR') + '원' + (fd ? ' · ' + ({ monthly: '매달 ', yearly: '매년 ', quarterly: '분기 ', weekly: '매주 ' }[fcy]) + fd[1] + '일' : '') + ' — 고정비 칸을 채웁니다' };
      return fa;   /* 예전 매출 · 손익 화면의 「가게 고정비」는 닫혔으므로(2026-11-20) 가계부 고정비로만 */
    }
    /* 새 계획 만들기(종류별 틀) */
    if ((m = /(여행|이사|출산|이직|취업|결혼|웨딩)\s*(?:준비\s*)?(?:계획서?|플랜|준비)\s*(?:새로\s*)?(?:만들|시작|세우|짜|쓰|작성)/.exec(t)) || /(?:새|새로운)\s*계획(?:서)?\s*(?:만들|시작|세우|짜|쓰)/.test(t.trim())) {
      var kk = m ? ({ 여행: 'trip', 이사: 'move', 출산: 'baby', 이직: 'job', 취업: 'job', 결혼: 'wedding', 웨딩: 'wedding' })[m[1]] : '';
      return scr('project', kk ? '>tpl=' + kk : 'prep', '계획서 · ' + (m ? m[1] + ' ' : '새 ') + '계획 만들기', { scrnote: '계획 틀을 열었습니다. 이름과 날짜를 적고 만드시길 바랍니다.' });
    }
    if (/(?:함께|같이)\s*계획|계획.{0,4}(?:초대|공유)/.test(t)) return scr('project', 'hub', '계획 목록 — 계획을 열고 「함께 계획하기」를 누르시길 바랍니다');
    /* 반려동물 기록 공유(「보리 기록 공유」「보리 병원에 보여 주기」) */
    if (names.some(function (n) { return t.indexOf(n) >= 0; }) && /공유|함께\s*보|보여\s*주/.test(t) && !amt) return scr('pet', 'share', '반려동물 기록 공유');
    /* 반려동물 지우기(프로필 맨 아래) · 이력서 영어로 */
    if (/(?:반려\s*동물|펫|강아지|고양이)\s*(?:프로필\s*)?(?:지우|삭제|없애)/.test(t)) return scr('pet', 'profile', '반려동물 프로필 — 삭제는 프로필 맨 아래에 있습니다');
    if (/이력서.{0,6}(?:영어|영문|번역|english)/i.test(t)) return scr('cv', 'profile', '이력서 프로필 · 번역본(영어)');
    if (/이력서.{0,8}(?:보내|공유|전달|메일|링크)/.test(t)) return scr('cv', 'codes', '이력서 보기 코드 — 코드를 만들어 보내시길 바랍니다');
    return null;
  }
  function screenHit(t0, raw) {
    var t = t0 + ' ' + (raw || '');   /* 고쳐 읽기 전 원문도 함께 봅니다(「누가」를 「나가」로 고쳐 읽는 경우 등) */
    if (/\d/.test(t0.replace(/2\s*단계|\d{1,2}\s*월\s*\d{1,2}\s*일/g, '')) && !/설정|목표|예산/.test(t0)) return null;   /* 금액·숫자가 있으면 기록 적기 쪽 */
    if (!NAV_VERB.test(t) && t0.replace(/\s+/g, '').length > 8) return null;
    var hit = SCREENS.filter(function (x) { return x[0].test(t); })[0]; if (!hit) return null;
    var g = hit[1], o = { conf: 2, t: t, label: hit[2] + ' 열기', scrname: hit[2] };
    if (g.charAt(0) === '/') { o.svc = 'nav'; o.href = g; return o; }
    var p = g.split(':'); o.svc = p[0]; o.act = 'screen'; o.scr = p[1]; return o;
  }
  function recDay(t) {   /* 「어제·그제·3일 전·지난 금요일·11월 3일·오늘」 → YYYY-MM-DD */
    var p = pastDay(t); if (p) return p.day;
    var m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t); if (m) { var n = new Date(), y = n.getFullYear(); if (+m[1] > n.getMonth() + 1) y--; return y + '-' + String(+m[1]).padStart(2, '0') + '-' + String(+m[2]).padStart(2, '0'); }
    if (/오늘/.test(t)) return ymd(new Date());
    return '';
  }
  function recHit(t) {
    var ops = REC_OP.filter(function (o) { return o[1].test(t); }); if (!ops.length) return null;
    var kindW = '', nt = (t.replace(/^\u0000/, '') + ' ' + (window.DS_QA_RAW || '')).toLowerCase().replace(/\s+/g, ''), best = null;
    recItems().forEach(function (x) { var nn = String(x.n).toLowerCase().replace(/\s+/g, ''); if (nn.length < 2 || nt.indexOf(nn) < 0) return; if (!best || nn.length > best.nl) best = { x: x, nl: nn.length }; });
    if (!best) {   /* 이름의 첫 낱말만 적어도(「노트북 처분」 → 「노트북 15인치」), 그 낱말을 가진 기록이 하나뿐이면 그 기록으로 */
      var cand = recItems().filter(function (x) { var w = String(x.n).toLowerCase().split(/\s+/)[0]; return w.length >= 2 && !/^(내|나의|우리|새|헌|큰|작은|그|이)$/.test(w) && nt.indexOf(w) >= 0; });
      if (cand.length === 1) best = { x: cand[0], nl: 2 };
    }
    if (!best && !/^\u0000/.test(t)) {   /* 계획 이름 없이 종류 낱말만(「이사 날짜 바꾸기」「여행 계획 수정」, 2026-11-17 대표 질문): 그 종류·낱말의 계획이 하나면 그 계획, 여럿이면 고르게 */
      var PKW = { 여행: 'trip', 이사: 'move', 출산: 'baby', 육아: 'baby', 이직: 'job', 취업: 'job', 결혼: 'wedding', 웨딩: 'wedding' };
      var pk = Object.keys(PKW).filter(function (w) { return nt.indexOf(w) >= 0; })[0];
      if (pk && !ENV.test(t) && (/수정|고치|고쳐|바꾸|바꿔|변경|편집|옮|미뤄|미루|당겨|끝|완료|마쳤|보관|함께|같이|공유|초대|지우|삭제|열기|열어|보기|보여/.test(t) || /예산|비용/.test(t))) {
        var pls = recItems().filter(function (x) { return x.s === 'project' && (x.kind === PKW[pk] || String(x.n).indexOf(pk) >= 0); });
        if (pls.length === 1) { best = { x: pls[0], nl: 2 }; kindW = pk; }
        else if (pls.length > 1) { var pall = pls.slice(0, 6).map(function (x) { var r0 = recHit('\u0000' + x.n + ' ' + t); if (r0 && r0.costt) r0.costt = r0.costt.replace(pk, ' ').replace(/\s+/g, ' ').trim(); if (r0 && r0.recop === 'cost') r0.label = '「' + x.n + '」 예산 · ' + (r0.costt || '항목') + (r0.amt ? ' ' + r0.amt.toLocaleString('ko-KR') + '원' : '') + ' — 예산 칸을 채웁니다'; return r0; }).filter(Boolean); if (pall.length) return { list: pall, q: '「' + pk + '」 계획이 ' + pls.length + '개입니다. 어느 계획입니까?' }; }
      }
    }
    if (!best) {   /* 이름이 없어도: 「오늘 운동 고치기」「방금 운동 기록 지워」 → 가장 최근 운동 기록 */
      var wop = /수정|고치|고쳐|바꾸|바꿔|삭제|지우|지워/.exec(t);
      if (wop && /운동|헬스|러닝|달리기|수영|등산|요가|필라테스|세트/.test(t) && !/\d\s*(?:kg|회|세트|km|분)/i.test(t)) { var wd = /삭제|지우|지워/.test(t) ? 'del' : 'edit'; var wday = recDay(t); return { svc: 'workout', act: 'rec', recop: wd, recid: 'latest', recday: /오늘/.test(t) || !wday ? (/오늘/.test(t) ? wday : '') : wday, recname: '최근 운동', conf: 3, t: t, label: (wday && !/오늘/.test(t) ? wday.slice(5).replace('-', '/') + ' ' : /오늘/.test(t) ? '오늘 ' : '가장 최근 ') + '운동 기록 ' + REC_OPL[wd] }; }
      var eday = recDay(t);
      if (wop && eday && /경조사|축의|부의|조의|조문|돌잔치/.test(t)) return { svc: 'envelope', act: 'rec', recop: /삭제|지우|지워/.test(t) ? 'del' : 'edit', recid: '', recname: '', recday: eday, conf: 3, t: t, label: eday.slice(5).replace('-', '/') + ' 경조사 기록 ' + (/삭제|지우|지워/.test(t) ? '삭제' : '수정') + ' — 그날 기록을 엽니다' };
      if (wop && !/\d/.test(t)) {   /* 「가계부 고치기」「경조사 기록 수정」처럼 서비스 이름 + 고치기: 고치고 지울 수 있는 목록 화면으로 */
        var lv = /가계부|지출|수입|쓴\s*돈/.test(t) ? ['/asset/book/', '가계부 기록'] : /경조사|축의|부의|조의/.test(t) ? ['/envelope/', '경조사 장부'] : /매출|손익|비용|원가/.test(t) ? ['/business/', '매출·손익 내역'] : /계획/.test(t) ? ['/project/', '계획서'] : null;
        if (lv) return { svc: 'nav', href: lv[0], conf: 2, t: t, recop: 'edit', recname: lv[1], label: lv[1] + ' 열기 — 줄마다 수정·삭제가 있습니다' };
      }
      return null;
    }
    var x = best.x, rest = nt.replace(String(x.n).toLowerCase().replace(/\s+/g, ''), ' ');
    var op = (REC_OP.filter(function (o) { return o[1].test(rest); })[0] || ops[0])[0];
    if (x.s === 'business' && x.t === 'item') {   /* 「원두 2kg 입고」「원두 3개 사용」: 그 품목의 재고 움직임 창(수량을 채움) */
      var sk = /재고\s*(?:조정|실사|맞추)/.test(t) ? 'adjust' : /폐기|버림|버렸|상해/.test(t) ? 'waste' : /입고|들어왔|들어옴|채워|채움|받았/.test(t) ? 'in' : /출고|사용|썼|씀|소진/.test(t) && !/\d\s*만?\s*원/.test(t) ? 'use' : '';
      if (sk) { var qm = /(\d+(?:\.\d+)?)\s*(?:kg|g|개|박스|봉|병|팩|l|리터|ml|키로|킬로|장|묶음|ea)?/i.exec(rest.replace(/\d+\s*만?\s*원/g, ' ')); return { svc: 'business', act: 'rec', rect: 'item', recop: sk, recid: x.id, recname: x.n, qty: qm ? +qm[1] : 0, conf: 3, t: t, label: '「' + x.n + '」 ' + REC_OPL[sk] + (qm ? ' ' + qm[0].trim() : '') + ' — 창을 열고 수량을 채웁니다' }; }
    }
    if (op === 'pay' || (x.s === 'business' && x.t === 'partner' && /받았|받음|입금|줬음|보냈음|갚|지급|송금/.test(rest))) {   /* 「동네 꽃집 20만원 받음」: 그 거래처의 받을 돈·줄 돈 창 */
      if (x.s === 'business' && x.t === 'partner') return { svc: 'business', act: 'rec', rect: 'partner', recop: 'edit', recid: x.id, recname: x.n, conf: 3, t: t, label: '「' + x.n + '」 받을 돈·줄 돈 — 거래처 창을 엽니다(받은 날·금액은 그 창에서 적습니다)' };
      return null;
    }
    if (op === 'stock') return null;
    if (op === 'archive' && x.s !== 'project') return null;
    if (op === 'cost' && x.s !== 'project') return null;
    if (op === 'share' && x.s !== 'project') return null;   /* 「김민수 결혼식 초대받음」은 경조사 기록 열기가 아니라 새로 적기(상황별 한 줄) */
    if (op === 'cost') { var cm = moneyM(t), ct = (kindW ? rest.replace(kindW, ' ') : rest).replace(/예산|비용|금액|더하기|추가|넣어\s*줘?|\d[\d,]*\s*만?\s*원|\d[\d,]*/g, ' ').replace(/\s+/g, ' ').trim(); return { svc: 'project', act: 'rec', recop: 'cost', recid: x.id, recname: x.n, costt: ct.slice(0, 120), amt: cm.v || 0, conf: 3, t: t, label: '「' + x.n + '」 예산 · ' + (ct || '항목') + (cm.v ? ' ' + cm.v.toLocaleString('ko-KR') + '원' : '') + ' — 예산 칸을 채웁니다' }; }
    if (x.s !== 'asset' && op === 'dispose') op = 'edit';
    if (x.s !== 'cal' && op === 'move') op = 'edit';
    if (op === 'done' && x.s !== 'ptask' && x.s !== 'project') return null;   /* 「완료·했음」은 계획의 할 일에만 */
    if (op === 'add' && (x.s === 'envelope' || x.s === 'project' || x.t === 'cat' || /\d/.test(rest))) return null;   /* 새 금액·새 기록은 평소처럼 새로 적기로(덧붙이기가 아님) */
    var lab = '「' + x.n + '」 ' + (x.k ? x.k + ' · ' : '') + REC_OPL[op], o = { conf: 3, t: t, label: lab, recop: op, recid: x.id, recname: x.n };
    if (x.s === 'ptask') { if (op === 'dispose' || op === 'move') op = 'edit'; o.svc = 'project'; o.act = 'rec'; o.recop = op === 'done' ? 'done' : op; o.recid = x.proj; o.rectask = x.id; o.label = '「' + x.n + '」 할 일 · ' + REC_OPL[o.recop]; return o; }
    var day = recDay(t); if (day) o.recday = day;
    if (x.s === 'book' && day && x.all) { var hitD = x.all.filter(function (e) { return e.d === day; })[0]; if (hitD) { x = Object.assign({}, x, { id: hitD.id }); o.recid = hitD.id; o.label = o.label.replace('」 ', '」 ' + day.slice(5).replace('-', '/') + ' '); } }
    if (x.s === 'book') { o.svc = 'nav'; o.href = op === 'view' ? '/asset/book/' : '/asset/book/?edit=' + encodeURIComponent(x.id); if (op === 'dispose') o.label = '「' + x.n + '」 가계부 · 수정'; return o; }
    if (x.s === 'asset') {
      o.svc = 'nav'; o.href = op === 'dispose' ? '/asset/disposals/new/?assetId=' + encodeURIComponent(x.id) : (op === 'edit' || op === 'add' || op === 'del') ? '/asset/assets/edit/?id=' + encodeURIComponent(x.id) : '/asset/assets/view/?id=' + encodeURIComponent(x.id);
      return o;
    }
    if (x.s === 'cv') { o.svc = 'cv'; o.act = 'screen'; o.scr = 'sections'; o.scrname = '이력서 섹션 구성'; o.label = '「' + x.n + '」 이력서 항목 — 섹션 구성에서 ' + REC_OPL[op === 'dispose' ? 'edit' : op]; return o; }
    if (x.s === 'cal') {
      var to = '';
      if (op === 'move') { var Wm = when(t.replace(String(x.n), ' ')); to = Wm && Wm.day ? Wm.day : ''; if (to) o.label = '「' + x.n + '」 ' + x.k + ' · ' + to.slice(5).replace('-', '/') + '로 옮기기'; }
      o.svc = 'nav'; o.href = '/?cal=1&day=' + encodeURIComponent(x.day || '') + '&edit=' + encodeURIComponent(x.id) + (op === 'del' ? '&del=1' : '') + (to ? '&to=' + to : ''); return o;
    }
    if (x.s === 'pet') { o.svc = 'pet'; o.act = 'view'; o.view = x.view; o.pet = ''; o.label = '「' + x.n + '」 ' + x.k + ' 기록 열기 — 줄을 누르면 수정하거나 삭제할 수 있습니다'; return o; }
    if (x.s === 'project' && op === 'edit' && /날짜|기한|마감|미뤄|미루|당겨|옮/.test(t)) { var Wp = when(t.replace(String(x.n), ' ')); if (Wp && Wp.day) { o.to = Wp.day; o.label = '「' + x.n + '」 계획 · 날짜를 ' + Wp.day.slice(5).replace('-', '/') + '로 수정'; } }
    o.svc = x.s; o.act = 'rec'; o.rect = x.t || ''; if (x.s === 'project' && op === 'done') o.label = '「' + x.n + '」 계획 · 끝냄으로 표시'; if (x.s === 'envelope' && op === 'view') o.label = '「' + x.n + '」 님과 주고받은 경조사 보기'; return o;
  }
  function petNames() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!/^pet\.v1\./.test(k)) continue; var s = JSON.parse(localStorage.getItem(k) || 'null'); if (!s) continue; (s.pets || []).concat(s.pet ? [s.pet] : []).forEach(function (p) { var n = p && String(p.name || '').trim(); if (n && n.length <= 12 && out.indexOf(n) < 0) out.push(n); }); } } catch (e) {}
    return out;
  }
  var KINDS = [['경련·쓰러짐', /경련|발작|쓰러졌|쓰러짐|쓰러지|기절|실신|정신을?\s*잃/], ['눈 비비기', /눈\s*(?:을\s*)?(?:비비|비빔|비벼)/], ['귀 털기', /귀\s*(?:를\s*)?털|귀털/], ['긁기', /긁/], ['핥기', /핥/], ['깨물기', /깨물|깨묾|물어\s*뜯/], ['문지르기', /문지르|문지름|문질|문대|비비(?!큐|빔\s*(?:면|밥|국수|냉면|쫄면|만두))|비빔(?!\s*(?:면|밥|국수|냉면|쫄면|만두|소스))|비벼|비볐/], ['구토', /구토|토했|토함|토를|게웠|게워/], ['재채기·기침', /재채기|기침|켁켁/]];
  var PARTS = [['얼굴·눈', /얼굴|눈가|눈(?!\s*(?:을\s*)?비)|코|볼/], ['귀', /귀(?!\s*(?:를\s*)?털|털)/], ['입·턱', /입|턱|주둥이/], ['목', /목(?!욕)/], ['가슴·배', /가슴|배(?!변|뇨|달|송|급)/], ['옆구리', /옆구리/], ['등', /등(?!산|록)/], ['앞발', /앞발|앞다리/], ['뒷발', /뒷발|뒷다리/], ['겨드랑이', /겨드랑/], ['사타구니', /사타구니/], ['생식기', /생식기/], ['엉덩이', /엉덩이|똥꼬|항문/], ['꼬리 뿌리', /꼬리/]];
  var PET_STRONG = /강아지|고양이|반려|멍멍|댕댕|냥이|산책|사료|간식|츄르|동물병원|접종|백신|예방주사|대변|소변|배변|오줌|응가|쉬야|그루밍|빗질|발톱|구충|사상충|애견|펫/;
  var KW_PET = /산책|사료|간식|츄르|개껌|대변|소변|배변|오줌|응가|쉬야|접종|백신|예방\s*주사|심장사상충|구충|양치|빗질|발톱|목욕|미용|그루밍|훈련|동물\s*병원|강아지|고양이|반려/;
  var KW_LEDGER = /^(지출|수입|예산|고정비|가계부|주고\s*받은\s*돈|경조사|가족\s*이야기|건강\s*수첩)(?:\s*(?:기록|입력|내역|목록|열기|보기))?$/;
  var PET_ACTS = [
    ['allergy', /알레르기|알러지/, '알레르기 등록'],
    ['walk-stop', /산책.{0,6}(?:끝|종료|마침|마쳤|다녀왔|들어왔|그만|멈춰|멈춤)/, '산책 종료'],
    ['utest', /소변\s*검사|요\s*검사|(?:소변|요)\s*스틱|pH\s*검사/i, '소변 pH 검사 기록'],
    ['train', /훈련|트레이닝|개인기|(?:앉아|기다려|엎드려|이리\s*와|하우스|손)\s*(?:연습|성공|함|했|잘)/, '훈련 기록'],   /* 2026-11-27 대표 「리즈 훈련」 */
    ['walk-start', /산책.*(시작|출발|나가|나감|가자|갑니다|start)|산책\s*$/, '산책 타이머 시작'],
    ['walk', /산책/, '지난 산책 기록'],
    ['water', /(^|\s)물(\s|$|\d|을|만|좀|마심|마셨)|음수/, '물 기록'],
    ['meds', /약(?!국|속|간)|구충|사상충|투약|영양제/, '약 기록'],
    ['food', /사료|간식|츄르|밥|급여|먹(었|음|임|여|이)|캔|사과|바나나|고구마|당근|닭가슴살|북어|연어|계란|달걀|황태|오이|수박|블루베리|브로콜리|치즈|우유|동결건조|져키|육포|\d\s*(g|그램)\b/i, '밥·간식 기록'],
    ['weight', /체중|몸무게|\d\s*(kg|킬로)/i, '몸무게 기록'],
    ['poop', /대변|똥|응가|배변|설사|변비|무른\s*변|묽은\s*변/, '대변 기록'],
    ['pee', /소변|오줌|쉬했|쉬야/, '소변 기록'],
    ['vax', /접종|백신|예방주사/, '접종 기록'],
    ['groom', /목욕|양치|빗질|발톱|그루밍|귀\s*청소|털\s*깎|털\s*밀/, '그루밍 기록'],
    ['visit', /동물병원|병원|진료|검진|수술|입원/, '병원 기록'],
    ['outing', /미용실|애견\s*미용|미용|놀이터|호텔|유치원|애견\s*카페/, '외부 활동 기록']
  ];
  var W_PART = /(가슴|등(?!록|산|급|기|본|장)|어깨|팔|이두|삼두|복근|하체|다리|코어)\s*(?:운동|루틴|데이|날)?/;   /* 「등록」「등산」을 등 운동으로 읽지 않음(2026-11-16) */
  /* 요일 루틴(2026-11-16 대표 지시): 「월요일 운동 시작」「월 운동 시작」「화 루틴 ㄱㄱ」 → 그 요일에 저장해 둔 루틴. 「3월」「월세」처럼 붙은 말은 요일로 보지 않음 */
  var W_DAY = /(?:^|\s)([월화수목금토일])(?:요일)?(?=\s|$)/, W_DKEY = { 일: 'sun', 월: 'mon', 화: 'tue', 수: 'wed', 목: 'thu', 금: 'fri', 토: 'sat' };
  var W_SPORT = [[/골프|라운딩|스크린\s*골프/, 'golf', '골프'], [/야구|배팅/, 'baseball', '야구'], [/축구|풋살/, 'soccer', '축구'], [/테니스/, 'tennis', '테니스'], [/러닝|달리기|조깅|마라톤|\d+\s*km/i, 'running', '러닝'], [/요가|필라테스|수영|등산|자전거|배드민턴|탁구|클라이밍|줄넘기|걷기/, 'etc', '운동']];
  var W_GYM = /운동(?!화|복|용품|기구|장갑|매트)|헬스|웨이트|스쿼트|벤치|데드|런지|풀업|턱걸이|푸시업|팔굽혀|PT|루틴/i;
  var W_DIET = /식단|단백질|칼로리|kcal|닭가슴살|프로틴|탄수화물/i;
  var W_BODY = /체지방|골격근|근육량|허리\s*둘레|체성분/;
  var ENV = /축의금|부의금|조의금|결혼식|장례|조문|돌잔치|경조사|청첩장|부조/;
  var BIZ = /매출|판매|팔았|팔림|손님|가게|매입|원가|재료비|재고|입고|출고|영업|외상|미수금|거래처|사업/;
  var CV = /경력|이력서|자격증|포트폴리오|수상|입사|퇴사/;
  var NEG = /(안|못)\s*(했|함|하고|갔|감|나감|나갔|먹|줬|줌|씀|썼|샀)|않았|하지\s*않|건너뜀|빼먹|걸렀|거름|쉬었|못\s*함|안\s*함/;
  var REMIND = /알림|알려|예약|약속|일정|미팅|회의|까지|챙기|잊지/;
  var INC = [['support', /(?:부모\s*급여|아동\s*(?:기본\s*)?수당|(?:가정\s*)?양육\s*수당|육아\s*휴직\s*급여|육휴\s*급여|출산\s*(?:전후\s*)?휴가\s*급여|출산\s*(?:축하|장려|지원)\s*금|아이\s*맞이\s*지원금|첫\s*만남\s*(?:이용권|바우처)|장려금|보조금|지원금)(?!\s*(?:으로|로)(?:\s|$|[^가-힣]))/], ['biz', /사업\s*소득|영업\s*이익/], ['salary', /월급|급여/], ['allowance', /용돈/], ['finance', /이자|배당/], ['side', /부수입|알바|입금|받음|들어옴/]];
  /* 「부모급여」「육아휴직 급여」의 「급여」를 월급으로 읽지 않게: 지원금 이름을 지운 글로 다른 수입 분류를 봅니다. 「○○로 샀음」이면 지원금도 수입이 아님(SUP 뒤 조건) */
  function incHit(s) { var s2 = String(s || '').replace(/부모\s*급여|육아\s*휴직\s*급여|육휴\s*급여|휴가\s*급여/g, ' '); return INC.filter(function (x) { return x[1].test(x[0] === 'support' ? s : s2); })[0]; }
  /* 가계부 분류 짐작(2026-11-18 대표 지시: 식재료뿐 아니라 품목 이름 전체로) — 위에서부터 먼저 맞는 분류. 한 글자 낱말(무 · 파 · 쌀 · 책 …)은 혼자 쓰였을 때만.
     회사 · 상표 이름은 넣지 않습니다(보통 이름만). 가계부 「여러 건 한꺼번에」(datasmith-asset-src/lib/bookBulk.ts GUESS)와 같은 목록 — 한쪽을 고치면 다른 쪽도. */
  var CAT = [['saving', /적금|저축|예금\s*(?:넣|이체|입금)|청약|비상금\s*(?:통장|이체)|파킹\s*통장/], ['baby', /기저귀|분유|젖병|젖꼭지|쪽쪽이|유모차|카시트|아기\s*(?:옷|띠|침대|용품|로션|세제|과자|간식|신발|모자|식기|의자)|턱받이|배냇|이유식|보행기|역류\s*방지|수유\s*(?:쿠션|패드|브라|등)|유축기|산후\s*조리|조리원|산모\s*(?:패드|용품)|출산\s*(?:용품|준비|가방)|육아\s*용품/], ['pet', /동물병원|애견|반려|사료|펫\s*(용품|샵|보험|호텔)|강아지|고양이|햄스터|츄르|배변\s*패드|하네스|목줄|리드줄|캣타워|스크래처|동물\s*등록/], ['event', /축의|부의|조의|경조사|결혼식|장례|돌잔치|화환|부조금|세뱃돈/], ['cafe', /커피|카페|라떼|아메리카노|에스프레소|카푸치노|빵|디저트|간식|음료|케이크|아이스크림|스무디|주스|쥬스|에이드|밀크티|버블티|녹차|홍차|쿠키|도넛|마카롱|와플|베이글|과자|초콜릿|사탕|젤리|빙수|탄산수|콜라|사이다|떡(?!볶이|국|갈비|만두)/], ['food', /점심|저녁|아침|식사|밥|배달|마트|장보기|장봤|외식|치킨|피자|편의점|분식|김밥|라면|도시락|식당|회식|술집|술값|맥주|소주|와인|막걸리|안주|반찬|과일|고기|식비|식재료|식료품|밀키트|채소|야채|정육|수산물|해산물|국밥|찌개|덮밥|비빔밥|비빔면|비빔국수|쫄면|칼국수|국수|우동|밀면|냉면|짜장|짬뽕|탕수육|돈까스|돈가스|초밥|삼계탕|족발|보쌈|떡볶이|순대|햄버거|샌드위치|샐러드|파스타|스테이크|쌀국수|마라탕|우동|칼국수|수제비|찜닭|닭갈비|곱창|계란|달걀|우유|두부|김치|양파|대파|쪽파|마늘|생강|감자|고구마|당근|오이|애호박|단호박|호박|버섯|상추|깻잎|배추|양배추|시금치|콩나물|숙주|부추|미나리|브로콜리|파프리카|피망|고추|토마토|삼겹살|목살|소고기|돼지고기|닭고기|닭가슴살|불고기|갈비|생선|고등어|갈치|오징어|새우|조개|멸치|미역|치즈|요거트|버터|식용유|참기름|들기름|간장|된장|고추장|소금|설탕|밀가루|잡곡|현미|국수|만두|어묵|소시지|참치|사과|바나나|딸기|포도|수박|참외|복숭아|블루베리|레몬|오렌지|키위|망고|견과|생수/], ['food', /(?:^|\s)(?:무|파|김|콩|쌀|귤|깨|술|햄)(?=\s|$)/], ['health', /병원|의원|약국|약값|치과|한의원|진료|검진|안과|피부과|내과|정형외과|이비인후과|산부인과|소아과|영양제|비타민|유산균|홍삼|감기약|두통약|소화제|진통제|해열제|상비약|한약|안약|연고|파스(?!타)|반창고|처방|주사|예방\s*접종|물리\s*치료|도수\s*치료|안경|콘택트\s*렌즈|마스크/], ['transport', /택시|버스|지하철|기차|주유|주차|교통|톨게이트|통행료|기름|고속도로|대리\s*운전|킥보드|항공권|비행기|세차|정비|엔진\s*오일|타이어|자동차\s*보험|자동차세|렌터카|렌트카|자전거/], ['beauty', /옷|미용|화장품|헤어|네일|신발|가방|운동화|구두|슬리퍼|샌들|부츠|티셔츠|셔츠|바지|치마|원피스|자켓|재킷|코트|패딩|니트|후드|속옷|양말|모자|벨트|지갑|시계|액세서리|귀걸이|목걸이|반지|향수|립스틱|로션|선크림|클렌징|파마|염색|커트|이발|왁싱|피부\s*관리|세탁소|드라이\s*클리닝|수선/], ['living', /생활|휴지|세제|생필품|세탁|수리|청소|샴푸|린스|바디\s*워시|치약|칫솔|비누|물티슈|키친\s*타월|수건|쓰레기\s*봉투|건전지|전구|주방\s*용품|그릇|냄비|프라이팬|이불|베개|커튼|가구|책상|책장|의자|침대|소파|매트리스|가전|청소기|세탁기|냉장고|전자레인지|선풍기|에어컨|충전기|케이블|우산|면도기|생리대|기저귀|분유|장난감|문구|볼펜|택배|노트북|컴퓨터|모니터|키보드|마우스|이어폰|태블릿|케이스|필름/], ['housing', /관리비|월세|전기|가스|수도|통신|휴대폰|핸드폰|인터넷|요금|보험료|난방|이사|수신료|정수기|렌탈|주거/], ['education', /학원|강의|교재|수강|교육|도서|서점|문제집|참고서|인강|수업료|등록금|학비|과외|자격증|응시료|세미나|강좌|학습지|유치원|어린이집|(?:^|\s)책/], ['leisure', /영화|공연|여행|게임|숙소|숙박|호텔|펜션|리조트|노래방|전시|캠핑|구독|헬스장|운동\s*등록|PT\s*등록|콘서트|뮤지컬|연극|박물관|미술관|놀이공원|티켓|입장료|수영장|볼링|당구|골프|등산|낚시|스키|요가|필라테스|취미|악기|보드게임|만화|웹툰|PC방|찜질방|사우나|마사지/i], ['event', /선물|명절|어버이날/]];
  /* 가게 · 서비스 이름으로 분류 짐작(2026-11-19 대표 지시 「상호명에 따라 자동으로 카테고리」): 품목 낱말(CAT)에 안 걸릴 때만 봅니다.
     · 이 목록은 「읽기」에만 씁니다 — 화면의 예시 · 사용법 · 안내에는 실제 이름을 보여 주지 않습니다. 앞에 놓인 줄이 먼저입니다(배달 앱을 쇼핑몰보다 먼저). */
  var SHOP = [
    ['cafe', /스타벅스|스벅|투썸|이디야|메가\s*커피|메가\s*엠지씨|컴포즈|빽다방|할리스|폴\s*바셋|커피빈|엔제리너스|파스쿠찌|탐앤탐스|블루\s*보틀|더벤티|매머드|공차|쥬씨|던킨|배스킨|베스킨|설빙|파리\s*바게[뜨트]|뚜레쥬르|성심당|크리스피\s*크림|요거프레소|요아정/],
    ['food', /맥도날드|맥날|버거킹|롯데리아|맘스터치|kfc|케이에프씨|서브웨이|쉐이크\s*쉑|쉑쉑|프랭크\s*버거|교촌|bbq|비비큐|bhc|굽네|네네\s*치킨|처갓집|푸라닭|호식이|도미노|피자헛|파파존스|미스터\s*피자|피자\s*스쿨|배달의\s*민족|배민|요기요|쿠팡\s*이츠|땡겨요|김밥\s*천국|본죽|한솥|김가네|신전\s*떡볶이|엽기\s*떡볶이|엽떡|아웃백|빕스|애슐리|명륜\s*진사|이마트|홈플러스|롯데\s*마트|코스트코|트레이더스|하나로\s*마트|마켓\s*컬리|컬리|오아시스\s*마켓|gs\s*25|지에스\s*25|(^|[^a-z])cu([^a-z]|$)|씨유|세븐\s*일레븐|미니스톱/i],
    ['beauty', /올리브\s*영|올영|이니스프리|아리따움|미샤|에뛰드|더\s*페이스\s*샵|러쉬|시코르|세포라/],
    ['health', /온누리\s*약국|옵티마\s*약국/],
    ['transport', /카카오\s*(t|택시|티)|타다|우버|쏘카|그린\s*카|티머니|코레일|ktx|srt|하이\s*패스|sk\s*에너지|gs\s*칼텍스|에쓰\s*오일|s-?oil|현대\s*오일\s*뱅크|알뜰\s*주유/i],
    ['leisure', /넷플릭스|유튜브\s*프리미엄|디즈니\s*플러스|티빙|웨이브|왓챠|쿠팡\s*플레이|멜론|지니\s*뮤직|스포티파이|cgv|씨지브이|메가\s*박스|롯데\s*시네마|스팀|닌텐도|플레이\s*스테이션|에버랜드|롯데\s*월드/i],
    ['education', /교보\s*문고|예스\s*24|yes\s*24|알라딘|영풍\s*문고|밀리의\s*서재|리디/i],
    ['living', /다이소|쿠팡|네이버\s*쇼핑|11\s*번가|g\s*마켓|지마켓|옥션|이케아|오늘의\s*집|무신사|유니클로|자라|스파오|탑텐|에이블리|지그재그|당근/i],
    ['housing', /한국\s*전력|한전|도시\s*가스|skt|에스케이\s*텔레콤|(^|[^a-z])kt([^a-z]|$)|케이티|lg\s*u|유플러스|알뜰\s*폰/i]
  ];
  function catHit(s) { s = String(s || '').replace(/스마트/g, '스맛'); return CAT.filter(function (x) { return x[1].test(s); })[0] || SHOP.filter(function (x) { return x[1].test(s); })[0]; }   /* 「스마트폰」의 「마트」를 식비로 읽지 않게 */
  var SVC_KO = { undo: '방금 기록', cal: '캘린더', diary: '다이어리', nav: '화면', asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', envelope: '경조사', business: '매출·손익', memo: '캘린더 메모', project: '계획서', baby: '태아 · 영유아', senior: '어르신' };

  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function calCand(W, title, raw, notes, conf) {
    var tm = W.clock || W.rel ? hhmm(W.at) : null;
    return { svc: 'cal', act: 'event', day: W.day, at_time: tm, title: String(title).slice(0, 80), conf: conf, t: raw, fixed: notes, label: whenLabel(W) + (tm ? '' : ' (하루 종일)') + ' · 「' + String(title).slice(0, 20) + '」 일정' };
  }
  /* ---------- 4) 읽기: 한 줄 → 할 일 후보(가장 맞는 것 + 다른 후보) ---------- */
  /* 지난 날짜(기록용): 어제 · 그제 · N일 전 · 지난 X요일 · 지난주 X요일 */
  function pastDay(t) {
    var now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate()), m;
    if ((m = /(그저께|그제)/.exec(t))) { d.setDate(d.getDate() - 2); return { day: ymd(d), raw: m[0], n: 2 }; }
    if ((m = /어제/.exec(t))) { d.setDate(d.getDate() - 1); return { day: ymd(d), raw: m[0], n: 1 }; }
    if ((m = /(\d+)\s*일\s*전/.exec(t))) { var n = Math.min(365, +m[1]); d.setDate(d.getDate() - n); return { day: ymd(d), raw: m[0], n: n }; }
    if ((m = /지난\s*주?\s*([일월화수목금토])요일/.exec(t))) { var w = WD.indexOf(m[1]), back = (now.getDay() - w + 7) % 7 || 7; if (/지난\s*주/.test(m[0])) back = back < 7 ? back + (back <= now.getDay() ? 7 : 0) : back; d.setDate(d.getDate() - back); return { day: ymd(d), raw: m[0], n: back }; }
    return null;
  }
  function dayLabel(p) { return p.n === 1 ? '어제' : p.n === 2 ? '그제' : (+p.day.slice(5, 7)) + '월 ' + (+p.day.slice(8, 10)) + '일'; }
  /* 반복: 매일 · 매주 (X요일) · 매달/매월 (N일) · 매년 */
  function recur(t) {
    var m;
    if (/매일|날마다/.test(t)) return { rp: 'd', n: 14, label: '매일 · 2주 동안' };
    if ((m = /(매주|주마다)\s*([일월화수목금토])?/.exec(t))) return { rp: 'w', n: 12, dow: m[2] ? WD.indexOf(m[2]) : null, label: '매주' + (m[2] ? ' ' + m[2] + '요일' : '') + ' · 12번' };
    if ((m = /(매달|매월|달마다)\s*(\d{1,2})?\s*일?/.exec(t))) return { rp: 'm', n: 12, dom: m[2] ? +m[2] : null, label: '매달' + (m[2] ? ' ' + m[2] + '일' : '') + ' · 12번' };
    if (/매년|해마다/.test(t)) return { rp: 'y', n: 5, label: '매년 · 5번' };
    return null;
  }
  function recurStart(R) {
    var now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (R.rp === 'w' && R.dow !== null) d.setDate(d.getDate() + ((R.dow - d.getDay() + 7) % 7));
    if (R.rp === 'm' && R.dom) { var x = new Date(d.getFullYear(), d.getMonth(), Math.min(R.dom, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); if (x < d) x = new Date(d.getFullYear(), d.getMonth() + 1, Math.min(R.dom, new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate())); d = x; }
    return d;
  }
  var VAX = [[/종합|DHPP|디에이치|5종|6종/i, 'dhpp'], [/광견병/, 'rabies'], [/켄넬|기관지/, 'kennel'], [/렙토/, 'lepto'], [/코로나/, 'corona'], [/인플루엔자|독감/, 'flu'], [/심장\s*사상충|사상충/, 'heartworm']];
  var GYM_EX = /벤치|스쿼트|데드|랫\s*풀|풀\s*업|턱걸이|숄더|레그|런지|컬|프레스|로우|딥스|플랭크|푸시\s*업|팔굽혀|크런치|싯\s*업|윗몸|힙\s*쓰러스트|머신|덤벨|바벨|케틀벨/i;
  var UNDO = /^(방금|아까|마지막|직전)\s*(적은|남긴|기록한|한)?\s*(기록|거|것|메모지?|일정)?\s*(을|를|은|는)?\s*(지워|지우기|삭제|취소|되돌려|없애|빼)/;
  var EDIT = /^(방금|아까|마지막|직전)\s*(적은|남긴|기록한|한)?\s*(기록|거|것|메모지?|일정)?\s*(을|를|은|는)?\s*(고쳐|수정|바꿔|바꾸기|고치기)/;
  function lastRec() { try { var o = JSON.parse(ls('ds.qa.last') || 'null'); return o && Date.now() - (+o.at || 0) < 864e5 ? o : null; } catch (e) { return null; } }
  function cardSms(t) {
    var out = [], re = /([가-힣A-Za-z]{1,10})\s*\d{0,4}\s*승인(?!\s*취소)[^\d]{0,20}?(\d{1,3}(?:,\d{3})+|\d{3,})\s*원\s*(일시불|\d{1,2}\s*개월)?\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*(?:\d{1,2}:\d{2})?\s*(.+?)(?=\s*누적|\s*$|\n|\s+[가-힣A-Za-z]{1,10}\s*\d{0,4}\s*승인)/g, m, now = new Date();
    t = String(t || '').replace(/\[Web발신\]/g, ' ');
    while ((m = re.exec(t))) {
      var amt = +m[2].replace(/,/g, ''), mo = +m[4], d = +m[5]; if (!amt || mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      var y = now.getFullYear(); if (mo > now.getMonth() + 1) y--;
      var shop = m[6].replace(/^(주식회사|\(주\)|㈜)\s*/, '').replace(/\s*(주식회사|\(주\)|㈜)$/, '').trim().slice(0, 30) || '카드 결제';
      var inst = m[3] && m[3] !== '일시불' ? (+m[3].replace(/\D/g, '')) + '개월' : '';
      out.push({ amt: amt, inst: inst, shop: shop, md: mo + '/' + d, date: y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d });
    }
    return out;
  }
  /* 무이자 할부(2026-11-18 대표 지시): 「운동화 30만원 3개월 할부」 · 카드 문자의 「3개월」 → 가계부 칸에 개월 수를 함께 채웁니다(총액을 달마다 나눠 적음). */
  var INST_RE = /(?:무이자\s*)?(\d{1,2})\s*개월\s*(?:무이자\s*)?할부(?:로|으로)?|(?:무이자\s*)?할부\s*(\d{1,2})\s*개월(?:로|으로)?/;
  function instOf(s) { var m = INST_RE.exec(String(s || '')); var n = m ? +(m[1] || m[2]) : 0; return n >= 2 && n <= 60 ? n : 0; }
  function instPost(r, raw) {
    try {
      if (!r || !r.list) return r;
      var ex = r.list.filter(function (x) { return x && x.svc === 'asset' && x.act === 'expense'; }), rawN = +raw || 0;
      ex.forEach(function (x) {
        var n = instOf(x.memo) || rawN; if (!n || x.rep) return;
        x.inst = n; x.memo = String(x.memo || '').replace(INST_RE, ' ').replace(/\s*·\s*(?=·|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[·\s]+|[·\s]+$/g, '');
        if (x.label && x.label.indexOf('개월로 나눠') < 0) x.label += ' · ' + n + '개월로 나눠 기록';
      });
    } catch (e) {}
    return r;
  }
  function classify(raw, o) {   /* 할부 말은 먼저 떼고 읽습니다 — 「3개월」이 횟수로, 「무이자」가 이자 수입으로 읽히지 않게 */
    var n = instOf(raw), r = classify0(n ? String(raw).replace(INST_RE, ' ').replace(/무이자/g, ' ').replace(/\s+/g, ' ').trim() : raw, o);
    if (n && r && r.list) r.list.forEach(function (x) { if (x) x.t = raw; });
    return seniorPost(babyPost(instPost(r, n), raw), raw);
  }
  /* 육아 한 줄(2026-11-26 대표 「홈 한 줄 기록 — 가계부 · 반려동물 · 태아 · 영유아 모두」): 수유 · 기저귀 · 수면 · 체온 같은 말은 태아 · 영유아 화면으로 넘깁니다.
     태아 · 영유아 기록은 이 기기에만 있으므로 여기서는 종류만 짐작하고, 칸 채우기는 태아 · 영유아 화면의 한 줄 읽기가 합니다. 저장은 이용자가 그 창에서 누릅니다. */
  var BABY_STRONG = /수유|분유|모유|직수|유축|이유식|기저귀|젖병|신생아|(?:아기|애기)(?!\s*(?:고양이|강아지|냥|댕|새))|입덧|초음파|만삭|산부인과|태아/;
  var BABY_WEAK = /체온|미열|(?<!해)열(?!심)|낮잠|수면|잠들|재웠|소변|대변|응가|쉬\s|해열제|시럽|예방\s*접종|접종|소아과|머리\s*둘레|키\s*\d/;
  var BABY_KIND = [[/수유|분유|모유|직수|유축|이유식|젖병/, '수유'], [/기저귀|소변|대변|응가|쉬\s/, '기저귀'], [/잠|수면|낮잠|재웠/, '수면'], [/체온|열/, '체온'], [/약|시럽|해열제/, '투약'],
    [/접종/, '예방접종'], [/소아과|병원|진료|검진|산부인과|초음파/, '병원'], [/키|몸무게|체중|머리\s*둘레/, '성장'], [/입덧|만삭/, '몸 상태']];
  function babyKnown() { try { var c = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; return !!(c.baby && Object.keys(c.baby).length); } catch (e) { return false; } }
  function babyPost(r, raw) {
    try {
      if (!r || !r.top || /^(undo|nav|set|help|tip|fold)$/.test(r.top.svc) || r.top.act === 'view' || r.top.svc === 'baby') return r;
      var t = String(raw || ''), strong = BABY_STRONG.test(t), weak = !strong && BABY_WEAK.test(t);
      if (!strong && !weak) return r;
      var money = /\d\s*(?:원|만\s*원?|천\s*원?)/.test(t) || /(?:^|\s)\d{1,3}(?:,\d{3})+(?!\s*(?:ml|g|cc|kg))/.test(t) || /(?:^|\s)\d{4,}(?!\s*(?:ml|g|cc|kg|미리|그램))/.test(t);
      var names = petNames(), petIn = names.some(function (n) { return n && t.indexOf(n) >= 0; });
      if (weak && (!babyKnown() || petIn || money)) return r;
      var k = BABY_KIND.filter(function (x) { return x[0].test(t); })[0];
      var bo = { svc: 'baby', act: 'ql', conf: 2, t: raw, fixed: r.fixed || [], label: '태아 · 영유아 · ' + (k ? k[1] : '기록') + ' 창 열기 — 저장은 태아 · 영유아 화면에서' };
      var list = (r.list || []).filter(function (o) { return o && o.svc !== 'baby'; });
      if (money || petIn) { bo.conf = 1; list.push(bo); return Object.assign({}, r, { list: list, ambiguous: petIn ? true : r.ambiguous }); }
      if (weak && names.length) { list.forEach(function (o) { if (o.svc === 'memo') o.conf = 0; }); list.unshift(bo); return Object.assign({}, r, { top: bo, list: list, ambiguous: list.some(function (o) { return o !== bo && o.conf === 2; }) }); }
      list.forEach(function (o) { if (o.svc !== 'memo') o.conf = Math.min(o.conf || 0, 1); });
      list.unshift(bo); return Object.assign({}, r, { top: bo, list: list, ambiguous: false });
    } catch (e) { return r; }
  }
  /* 어르신 한 줄(2026-11-27 대표 「어르신에도 한 줄 기록 · 연계될 수 있는 모든 기능」): 혈압 · 혈당 · 복약 · 방문 같은 말은 어르신 화면으로 넘깁니다.
     이 기기에 어르신 기록장이 있을 때만(ds.senior.sum.<계정>). 종류만 짐작하고 칸 채우기는 어르신 화면의 한 줄 읽기가 합니다. 저장은 이용자가 그 창에서 누릅니다. */
  var SN_STRONG = /혈압|혈당|복약|요양\s*보호사|간병|드셨|드심|주무셨|주무심|어머니|아버지|할머니|할아버지|부모님|어르신|시어머니|시아버지|장모|장인어른/;
  var SN_KIND = [[/혈압/, '혈압'], [/혈당/, '혈당'], [/약|복약/, '복약'], [/병원|진료|내과|의원|검진/, '병원 일정'], [/방문|요양\s*보호사|다녀/, '방문'], [/식사|드셨|드심|아침|점심|저녁/, '식사'], [/주무|잠|수면/, '수면'], [/체중|몸무게/, '체중']];
  function seniorKnown() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^ds\.senior\.sum\./.test(k)) { var o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && o.ppl && o.ppl.length) return o.ppl.map(function (p) { return p.name || ''; }); } } } catch (e) {} return null; }
  function seniorPost(r, raw) {
    if (window.DS_SENIOR_OFF !== false) return r;   /* 어르신 걷어냄(2026-11-28) */
    try {
      if (!r || !r.top || /^(undo|nav|set|help|tip|fold)$/.test(r.top.svc) || r.top.act === 'view' || r.top.svc === 'baby' || r.top.svc === 'senior') return r;
      var t = String(raw || ''), names = seniorKnown(); if (!names) return r;
      var named = names.some(function (n) { return n && n.length >= 2 && t.indexOf(n) >= 0; });
      if (!SN_STRONG.test(t) && !named) return r;
      if (!SN_KIND.some(function (x) { return x[0].test(t); })) return r;
      var money = /\d\s*(?:원|만\s*원?|천\s*원?)/.test(t), petIn = petNames().some(function (n) { return n && t.indexOf(n) >= 0; });
      if (petIn) return r;
      var k = SN_KIND.filter(function (x) { return x[0].test(t); })[0];
      var so = { svc: 'senior', act: 'ql', conf: 2, t: raw, fixed: r.fixed || [], label: '어르신 · ' + k[1] + ' 창 열기 — 저장은 어르신 화면에서' };
      var list = (r.list || []).filter(function (o) { return o && o.svc !== 'senior'; });
      if (money && !/병원|진료|내과|의원|검진/.test(t)) { so.conf = 1; list.push(so); return Object.assign({}, r, { list: list }); }
      list.forEach(function (o) { if (o.svc !== 'memo') o.conf = Math.min(o.conf || 0, 1); });
      list.unshift(so); return Object.assign({}, r, { top: so, list: list, ambiguous: false });
    } catch (e) { return r; }
  }
  function classify0(raw, o) {
    var names = (o && o.fresh) ? [] : petNames(),  /* fresh: 둘러보기처럼 이 기기에 저장된 개인 정보(반려동물 이름)를 쓰지 않음 */ f = fix(normNum(String(raw || '').trim()), names, (o && o.fresh) ? null : userWords(names)), t = f.t, mm = moneyM(t), amt = mm.v, W = when(t), out = [];
    /* 방금 기록 지우기·고치기 */
    if (UNDO.test(t) || EDIT.test(t)) {
      var L0 = lastRec(), ed = EDIT.test(t) && !UNDO.test(t);
      var u = { svc: 'undo', act: ed ? 'edit' : 'undo', last: L0, conf: 2, t: raw, fixed: f.notes, label: L0 ? (ed ? '방금 기록 수정하기 — ' : '방금 기록 삭제 — ') + L0.label : '최근 하루 안에 이 화면에서 남긴 기록이 없습니다' };
      return { top: u, list: [u], ambiguous: false, fixed: f.notes };
    }
    /* 카드 승인 문자(v3.48.3, 대표 지시): 「삼성1234승인 홍*동 65,000원 일시불 11/15 19:48 가게이름 누적…」을 붙여 넣으면 건마다 가계부 지출 후보로. 카드 번호·이름·누적 금액은 쓰지 않습니다 */
    var CS = cardSms(String(raw || ''));
    if (CS.length) {
      var cl = CS.map(function (c) {
        var cat = ((catHit(c.shop)) || ['etc'])[0];
        return { svc: 'asset', act: 'expense', amt: c.amt, cat: cat, memo: (c.shop + (c.inst ? ' · ' + c.inst + ' 할부' : '') + ' · 카드').slice(0, 60), date: c.date, conf: CS.length === 1 ? 2 : 1, t: raw, fixed: [],
          label: '지출 ' + c.amt.toLocaleString('ko-KR') + '원 · ' + c.md + ' ' + c.shop + (c.inst ? ' (' + c.inst + ' 할부)' : '') + ' — 카드 문자에서 읽음' };
      });
      return { top: cl[0], list: cl, ambiguous: cl.length > 1, fixed: [] };
    }
    /* 내 기록 + 할 일(처분·고치기·지우기·덧붙이기·보기): 그 기록의 그 화면으로 */
    if (!(o && o.fresh)) { var RH = recHit(t); if (RH && RH.list) { RH.list.forEach(function (x) { x.t = raw; x.fixed = f.notes; }); return { top: RH.list[0], list: RH.list, ambiguous: true, fixed: f.notes, q: RH.q }; } if (RH) { RH.t = raw; RH.fixed = f.notes; return { top: RH, list: [RH], ambiguous: false, fixed: f.notes }; } }
    { var SC = scenHit(t, amt, W, names); if (SC) { if (SC.list) { SC.list.forEach(function (x) { x.t = raw; x.fixed = f.notes; }); return { top: SC.list[0], list: SC.list, ambiguous: true, fixed: f.notes, q: SC.q }; } SC.t = raw; SC.fixed = f.notes; return { top: SC, list: [SC], ambiguous: false, fixed: f.notes }; } }
    { var BH = budgetHit(t, amt); if (BH) { BH.t = raw; BH.fixed = f.notes; return { top: BH, list: [BH], ambiguous: false, fixed: f.notes }; } }
    { var SH = screenHit(t, String(raw || '')); if (SH) { SH.t = raw; SH.fixed = f.notes; return { top: SH, list: [SH], ambiguous: false, fixed: f.notes }; } }
    var P = pastDay(t); if (P) W = null;
    var R = recur(t);

    var pet = names.filter(function (n) { return t.indexOf(n) >= 0; })[0] || '';
    var body = pet ? t.replace(pet, ' ') : t;
    function add(o) { o.t = raw; o.fixed = f.notes; out.push(o); }
    /* 반려동물 · 행동 */
    var kind = KINDS.filter(function (k) { return k[1].test(body); })[0];
    var petCtx = !!pet || PET_STRONG.test(body) || !!kind;
    /* 내역 보기(2026-11-16 대표 지적 「리즈 급여 내역」이 급여 적기로 감): 「내역·목록·기록 보기·지난」이면 적기가 아니라 그 기록 목록을 엽니다 */
    var VIEW_RE = /내역|목록|히스토리|기록\s*(?:보기|보여|확인)|(?:보여|열어)\s*줘|지난\s*(?:기록|내역)|얼마나\s*(?:먹|마셨|했)|언제\s*(?:먹|했|맞)/;
    var EDIT_RE = /수정|고치|고쳐|바꾸|바꿔|변경|삭제|지우|지워|잘못\s*(?:적|기록)/, edOp = EDIT_RE.test(t);
    if ((VIEW_RE.test(t) || (edOp && pet)) && (pet || PET_STRONG.test(t) || kind || /급여|밥|사료|간식|물|산책|배변|대변|소변|체중|몸무게|병원|진료|약|영양제|목욕|양치|미용|행동|긁|핥/.test(t)) && !(W_BODY.test(t) && !pet)) {
      var rw = t + ' ' + (window.DS_QA_RAW || '');
      var pv = /프로필|정보|생일|품종|중성화|이름|사진|profile|birthday|breed/i.test(rw) ? ['profile', '프로필'] : /급여|밥|사료|간식|먹|food|meal|feed|treat/i.test(rw) ? ['log', '급여'] : /물|마셨/.test(t) ? ['water', '물'] : /산책/.test(t) ? ['activity', '산책'] : /행동|긁|핥|깨물|문지|비비|털/.test(t) ? ['behavior', '행동'] : /병원|진료/.test(t) ? ['visits', '병원'] : /약|영양제/.test(t) ? ['meds', '약'] : /목욕|양치|미용|빗질/.test(t) ? ['groom', '목욕·양치'] : ['health', '건강'];
      var pvo = { svc: 'pet', act: 'view', view: pv[0], pet: pet, conf: 2, t: raw, fixed: f.notes, label: (pet ? pet + ' · ' : '') + pv[1] + (edOp ? (pv[0] === 'profile' ? ' 수정' : ' 내역 열기 — 줄을 눌러 수정하거나 삭제합니다') : ' 내역 보기') };
      return { top: pvo, list: [pvo], ambiguous: false, fixed: f.notes };
    }
    if (VIEW_RE.test(t)) {   /* 다른 서비스의 내역: 그 서비스 목록 화면으로 */
      var gv = /지출|수입|쓴\s*돈|카드|가계부|고정비|구독/.test(t) ? ['/asset/book/', '가계부'] : /매출|손익|재고|거래처/.test(t) ? ['/business/', '매출·손익'] : /운동|헬스|러닝|체성분/.test(t) ? ['/workout/', '스포츠'] : /축의|부의|조의|경조사/.test(t) ? ['/envelope/', '경조사'] : /경력|이력/.test(t) ? ['/cv/', '이력서'] : /할\s*일|계획/.test(t) ? ['/project/', '계획서'] : null;
      if (gv) { var gvo = { svc: 'nav', href: gv[0], conf: 2, t: raw, label: gv[1] + ' 내역 보기', fixed: f.notes }; return { top: gvo, list: [], ambiguous: false, fixed: f.notes }; }
    }
    /* 등록되지 않은 이름(2026-11-16 대표 지적 「보리 얼굴 긁음」 — 보리가 없는데 다른 반려동물 셋을 고르게 함):
       반려동물 기록인데 맨 앞 낱말이 이름처럼 보이고 내 반려동물 이름이 아니면 「○○ 프로필이 없습니다 — 새로 만들기」를 먼저 */
    if (!pet && names.length && (kind || /설사|구토|토했|토함|접종|대변|소변|응가|오줌|발톱|헥헥|절뚝/.test(t)) && !W_BODY.test(t)) {
      var nt = /^([가-힣]{1,4}?)(?:이가|이는|이를|이도|가|는|를|도|이)?\s+\S/.exec(t), nw = nt && nt[1];
      if (nw && !known()[nw] && DICT.indexOf(nw) < 0 && KEEP.indexOf(nw) < 0 && !/^(오늘|어제|아까|방금|내일|지금|아침|점심|저녁|밤|새벽|우리|애기|아기|강아지|고양이|댕댕|냥이|멍멍|얼굴|발|귀|눈|배|등|꼬리|산책|사료|간식|밥|물|약|똥|오줌|병원)$/.test(nw)) {
        var npo = { svc: 'pet', act: 'newpet', name: nw, conf: 2, t: raw, fixed: f.notes, label: '「' + nw + '」 반려동물 프로필 새로 만들기' };
        return { top: npo, list: [npo, { svc: 'memo', act: 'memo', conf: 0, body: t, t: raw, fixed: f.notes, label: '오늘 캘린더에 메모로 남기기' }], ambiguous: true, fixed: f.notes,
          q: '「' + nw + '」라는 반려동물 프로필이 아직 없습니다. 새로 만드시겠습니까? (등록된 반려동물: ' + names.slice(0, 4).join(', ') + ')' };
      }
    }
    if (kind) {
      var parts = /^(긁기|핥기|깨물기|문지르기)$/.test(kind[0]) ? PARTS.filter(function (p) { return p[1].test(body); }).map(function (p) { return p[0]; }) : [];
      var lv = /심하게|심함|심해|많이|계속|자주|피\s*날/.test(body) ? '심함' : /살짝|조금|약간|가볍|가끔/.test(body) ? '가벼움' : '';
      var ago = /(\d+)\s*분\s*전/.exec(body), agoH = /(\d+)\s*시간\s*전/.exec(body), mins = ago ? +ago[1] : agoH ? +agoH[1] * 60 : (/아까/.test(body) ? 30 : 0);
      add({ svc: 'pet', act: 'behavior', pet: pet, kind: kind[0], parts: parts, level: lv, mins: mins, conf: (pet || names.length <= 1 || PET_STRONG.test(body)) ? 2 : 1,
        label: (pet ? pet + ' · ' : '') + '행동 기록 — ' + kind[0] + (parts.length ? ' · ' + parts.join(', ') : '') + (lv ? ' · ' + lv : '') + (mins ? ' · ' + (mins >= 60 && mins % 60 === 0 ? mins / 60 + '시간' : mins + '분') + ' 전' : '') });
    }
    /* 화면 열기: 「가계부 열기」「운동 보기」「알림 설정」 같은 이동 명령 */
    var NAV = [[/가계부|(?<!경조사\s?)가계부|장부|살림|자산/, '/asset/', '가계부'], [/반려동물|펫|돌봄|다이어리/, '/pet/', '다이어리'], [/이력서/, '/cv/', '이력서'], [/운동/, '/workout/', '스포츠'], [/경조사/, '/envelope/', '경조사'], [/사업|매출\s*가계부|손익/, '/business/', '사업'],
      [/메모지|메모판|포스트잇/, '/?cal=1', '캘린더 메모'], [/프로젝트|큰\s*계획/, '/project/', '계획서'], [/공방/, '/workshop/', '내 공방'], [/커뮤니티/, '/community/', '커뮤니티'], [/알림\s*설정/, '/account.html#notif', '알림 설정'], [/플랜|구독|요금/, '/account.html#plans', '플랜'], [/내\s*계정|설정/, '/account.html', '내 계정']].filter(function (r) { return !QA_CLOSED.test(String(r[1])); });
    /* 서비스 이름만 적으면(「계획서」「가계부」「반려동물 바로 가기」) 그 서비스 바로 가기 — 메모지보다 먼저(2026-11-16 대표 지시) */
    var nm0 = t.trim(), nmV = /\s*(내역\s*보기|내역|목록|기록\s*보기|바로\s*가기|새로\s*쓰기|쓰기|만들기|작성하기|작성|시작하기|열어\s*줘|보여\s*줘|들어가기|들어가|열기|열어|가기|가자|보기|켜\s*줘|이동|화면)\s*$/;
    for (var nk = 0; nk < 3 && nmV.test(nm0); nk++) nm0 = nm0.replace(nmV, '');
    nm0 = nm0.replace(/\s+/g, '');
    var NAME1 = [[/^(가계부|장부|살림|가계부|자산|asset)$/i, '/asset/', '가계부'], [/^(반려동물|펫|돌봄|다이어리|pet)$/i, '/pet/', '다이어리'], [/^(이력서|cv)$/i, '/cv/', '이력서'], [/^(운동|workout)$/i, '/workout/', '스포츠'],
      [/^(경조사|envelope)$/i, '/envelope/', '경조사'], [/^(매출[·.]?손익|매출|손익|사업|business)$/i, '/business/', '매출·손익'], [/^(메모판|메모지|메모장|포스트잇)$/, '/?cal=1', '캘린더 메모'],
      [/^(공방|내공방)$/, '/workshop/', '내 공방'], [/^커뮤니티$/, '/community/', '커뮤니티'], [/^(플랜|요금제)$/, '/account.html#plans', '플랜'], [/^(내계정|설정)$/, '/account.html', '내 계정']].filter(function (r) { return !QA_CLOSED.test(String(r[1])); });
    NAME1.push([/^(계획서|계획|프로젝트|project)$/i, '/project/', '계획서']);
    var nm1 = nm0 && NAME1.filter(function (x) { return x[0].test(nm0) || x[0].test(nm0.replace(/(으로|로)$/, '')); })[0];
    if (nm1) return { top: { svc: 'nav', href: nm1[1], conf: 2, t: raw, label: nm1[2] + ' 바로 가기', fixed: f.notes }, list: [], ambiguous: false, fixed: f.notes };
    if (/(열기|열어|열어\s*줘|가기|가자|보기|보여\s*줘|들어가|켜\s*줘|이동)\s*$/.test(t) && t.replace(/(열기|열어|열어\s*줘|가기|가자|보기|보여\s*줘|들어가|켜\s*줘|이동)\s*$/, '').trim().length <= 12) {
      var nv = NAV.filter(function (x) { return x[0].test(t); })[0];
      if (nv) return { top: { svc: 'nav', href: nv[1], conf: 2, t: raw, label: nv[2] + ' 화면 열기', fixed: f.notes }, list: [], ambiguous: false, fixed: f.notes };
    }
    /* 다이어리는 뺐습니다(2026-11-16). 「오늘 기분 좋음」 같은 한 줄은 아래 ④ 에서 메모지로 갑니다 */
    /* 가계부 · 물건(자산) 등록: 「노트북 자산 등록」 */
    if (/자산\s*(등록|추가)|물건\s*(등록|추가)/.test(t)) add({ svc: 'asset', act: 'item', conf: 2, label: '가계부 · 물건(자산) 등록' });
    /* 경조사 */
    var who = '';
    if (ENV.test(t)) { var wt = strip(t, mm.raw); if (P) wt = wt.replace(P.raw, ' '); wt = wt.replace(/축의금|부의금|조의금|결혼식|장례식?|조문|돌잔치|경조사|청첩장|부조|보냄|보냈음|보냈다|냈음|냈다|줬음|줬다|받았음|받았다|받음|받은|보낸|에게|한테|님|씨|\d+|만원|원/g, ' ').replace(/\s+/g, ' ').trim(); if (/^[가-힣○△]{2,4}$/.test(wt)) who = wt; }
    if (ENV.test(t)) add({ svc: 'envelope', act: /받았|받은|받음|들어온/.test(t) ? 'recin' : 'recout', amt: amt, who: who, conf: 2, label: (/받았|받은|받음|들어온/.test(t) ? '받은' : '보낸') + ' 경조사비' + (who ? ' · ' + who : '') + (amt ? ' ' + amt.toLocaleString('ko-KR') + '원' : '') + (who ? '' : ' — 이름은 직접 입력합니다') });
    /* 사업 */
    /* 매출·손익을 쓰는 회원(Business 플랜·초대받은 멤버, 2026-11-16 대표 지적 「광고비 50000원 집행」이 가계부로만 감):
       가게에서 주로 쓰는 비용 낱말이면 매출·손익 비용도 함께 보여 고르게 합니다(가계부 지출과 같이 확신이면 고르는 창이 뜸) */
    var bizOn = false;   /* 사업 공간을 걷어냄(2026-11-28) — 「사업 비용」을 함께 고르게 하던 길을 닫음(2026-11-29 대표: 「리즈 급여」에 「매출·손익에 기록하기」가 뜸). 다시 열 때: bizOn = !!(DS_HOME.access.business === true) */
    /* 매출·손익 회원: 사업에서도 쓰는 낱말(운영비·관리비·월세·공과금 등)이나 내 사업장의 항목·고정비 이름이 있으면 가계부와 함께 매출·손익도 고르게(2026-11-17 대표 지적 「가계부만 될 게 아니라」) */
    var bizWord = /광고|마케팅|홍보비|임대료|인건비|알바비|수수료|포장재|소모품|비품|세금계산서|부가세|외주|납품|발주|배달\s*대행|가게|매장|운영비|관리비|사무실|월세|공과금|전기\s*(?:세|요금)|수도\s*(?:세|요금)|가스\s*(?:비|요금)|통신비|인터넷\s*요금|보험료|직원|급여|회식|접대|출장|택배비|운송비|배송비|유지비|수리비|세무|회계|법무|도메인|서버|호스팅|장비|사업자|법인/.test(t);
    if (bizOn && !bizWord && amt) { try { bizWord = recItems().some(function (x) { return x.s === 'business' && (x.t === 'cat' || x.t === 'fixed') && String(x.n).length >= 2 && t.indexOf(x.n) >= 0; }); } catch (e) {} }
    if (bizOn && !BIZ.test(t) && bizWord) {
      add({ svc: 'business', act: 'expense', bizOpt: 1, amt: amt, memo: strip(t, mm.raw).replace(/비용|지출|집행|결제|냈음|냈다|씀/g, '').trim().slice(0, 200), auto: !!amt, conf: 2,
        label: '사업 비용' + (amt ? ' ' + amt.toLocaleString('ko-KR') + '원' : '') + (amt ? ' — 바로 저장합니다' : '') });
    }
    if (BIZ.test(t) && !/사업\s*소득/.test(t)) {   /* 「사업소득 300만원」은 개인 가계부 수입(2026-11-17) */
      var bk = /재고|입고|출고/.test(t) ? 'inv' : /외상|미수|받을\s*돈|줄\s*돈|미지급/.test(t) ? 'ar' : /원가|재료|매입/.test(t) ? 'cogs' : /비용|지출|임대료|인건비|월세|공과금|광고|마케팅|홍보비|알바비|수수료|포장재|소모품|비품|외주/.test(t) ? 'expense' : /매출|판매|팔았|팔림|손님/.test(t) ? 'revenue' : '';
      var bkKo = { revenue: '매출', cogs: '원가', expense: '비용', inv: '재고', ar: '받을 돈·줄 돈' }[bk] || '사업 기록';
      add({ svc: 'business', act: bk || 'entry', amt: amt, memo: strip(t, mm.raw).replace(/매출|판매|비용|지출|원가|매입/g, '').trim().slice(0, 200), auto: !!(amt && /^(revenue|cogs|expense)$/.test(bk)),
        conf: bk ? 2 : 1, label: bkKo + (amt ? ' ' + amt.toLocaleString('ko-KR') + '원' : '') + (amt && /^(revenue|cogs|expense)$/.test(bk) ? ' — 바로 저장합니다' : '') });
    }
    /* 반려동물 · 그 밖의 기록 */
    if (!kind) {
      var pa = PET_ACTS.filter(function (x) { return x[1].test(body); })[0];
      if (pa && (petCtx || /^walk|^utest|^allergy/.test(pa[0]))) {
        var num = /(\d+(?:\.\d+)?)\s*(g|그램|ml|개|스푼|캡슐|컵|kg|킬로)?(?!\s*원|\d)/i.exec(body.replace(mm.raw || '\u0000', ' '));
        var vk = pa[0] === 'vax' ? (VAX.filter(function (v) { return v[0].test(body); })[0] || [])[1] || '' : '';
        if (pa[0] === 'allergy') { var alg = body.replace(/알레르기|알러지|있음|있어요|있다|있어|등록|추가|반응|음식|성분/g, ' ').replace(/(에|에게|에는)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); add({ svc: 'pet', act: 'allergy', pet: pet, allergen: alg.slice(0, 30), conf: 2, label: (pet ? pet + ' · ' : '') + '알레르기' + (alg ? ' 「' + alg + '」' : '') + ' 등록 — 프로필 칸을 채웁니다' }); }
        else add({ svc: 'pet', act: pa[0], pet: pet, date: (pa[0] === 'walk' && P) ? P.day : undefined, mins: pa[0] === 'walk' ? (function () { var mh = /(\d+)\s*시간/.exec(body), mm2 = /(\d+)\s*분/.exec(body); return (mh ? +mh[1] * 60 : 0) + (mm2 ? +mm2[1] : 0); })() : 0, num: num ? num[1] : '', unit: num ? (num[2] || '') : '', vax: vk, conf: (petCtx || /^walk/.test(pa[0])) ? 2 : 1, label: (pet ? pet + ' · ' : '') + pa[2] + (num && /water|food|weight/.test(pa[0]) ? ' ' + num[1] + (num[2] || (pa[0] === 'water' ? 'ml' : pa[0] === 'weight' ? 'kg' : 'g')) : '') });
      } else if (pa) add({ svc: 'pet', act: pa[0], pet: '', conf: 1, label: '반려동물 · ' + pa[2] });
      else if (pet) add({ svc: 'pet', act: 'menu', pet: pet, conf: 1, label: pet + ' · 기록 종류 고르기' });
    }
    /* 운동 */
    var start = /시작|start|ㄱㄱ|고고|하러|갑니다|간다/.test(t);
    var wp = W_PART.exec(body), sp = W_SPORT.filter(function (x) { return x[0].test(t); })[0];
    var kg = /(\d+(?:\.\d+)?)\s*(kg|킬로|키로)/i.exec(t), rp = /(\d+)\s*(회|개|reps?|번)(?!\s*세트)/i.exec(t), st = /(\d+)\s*(세트|set)/i.exec(t);
    if (!kind && !petCtx && (GYM_EX.test(t) || (W_GYM.test(t) && (rp || st))) && (kg || rp || st)) {
      var exn = t.replace(/(\d+(?:\.\d+)?)\s*(kg|킬로|키로|회|개|reps?|번|세트|set)/gi, ' ').replace(/시작|start|운동|헬스|했음|했다|함|하기|오늘|어제/gi, ' ').replace(/\s+/g, ' ').trim();
      add({ svc: 'workout', act: 'gymset', ex: exn, w: kg ? kg[1] : '', reps: rp ? rp[1] : '', sets: st ? st[1] : '', start: start, conf: 2, label: exn + (kg ? ' ' + kg[1] + 'kg' : '') + (rp ? ' ' + rp[1] + '회' : '') + (st ? ' ' + st[1] + '세트' : '') + (start ? ' — 바로 시작' : ' — 담아 두기') });
    }
    else     if (sp && !(kind)) add({ svc: 'workout', act: start ? 'sport-start' : 'sport', sport: sp[1], conf: 2, label: sp[2] + (start ? ' 바로 시작' : ' 기록') });
    else if (amt && /헬스장|운동\s*등록|PT\s*등록|회원권|이용권/i.test(t)) { /* 헬스장·PT 등록비는 운동이 아니라 돈 — 가계부(여가)만(2026-11-16) */ }
    else {
      var wdm = (start || /루틴/.test(t)) && !/다음\s*주|다다음|내일|모레|글피|이번\s*주|\d+\s*일\s*(?:뒤|후)/.test(t) && !kind && !petCtx && !amt && (W_GYM.test(t) || wp) ? W_DAY.exec(t) : null, wday = wdm ? W_DKEY[wdm[1]] : '', wdk = wdm ? wdm[1] + '요일 ' : '';
      if (wp && (W_GYM.test(t) || start) && !kind) add({ svc: 'workout', act: 'gym', part: wp[1] === '하체' ? '다리' : wp[1] === '이두' || wp[1] === '삼두' ? '팔' : wp[1] === '코어' ? '복근' : wp[1], day: wday, start: start, conf: 2, label: wdk + wp[1] + ' 운동 — ' + (start ? '저장해 둔 루틴으로 바로 시작' : '루틴 불러오기') });
      else if (W_GYM.test(t) && !kind && !petCtx) add({ svc: 'workout', act: 'gym', part: '', day: wday, start: start, conf: 2, label: wday ? wdk + '루틴 — ' + (start ? '저장해 둔 루틴으로 바로 시작' : '루틴 불러오기') : start ? '오늘 운동 바로 시작' : '운동 기록' });
    }
    if (W_DIET.test(t)) add({ svc: 'workout', act: 'diet', conf: 2, label: '식사 기록' });
    if (W_BODY.test(t) || (/체중|몸무게/.test(t) && !petCtx)) add({ svc: 'workout', act: 'body', num: (/(\d+(?:\.\d+)?)/.exec(t) || [])[1] || '', conf: W_BODY.test(t) ? 2 : 1, label: '내 몸 상태 기록(체중·체성분)' });
    /* 계획(Project): 「이사 준비 전입신고」「결혼 준비 예식장 알아보기」 → 그 계획의 할 일로. 한국어판에만(영어판에는 아직 계획이 없음) */
    var PJ = /(여행|이사|결혼|웨딩|출산|이직|취업)\s*(준비|계획)|프로젝트|큰\s*계획/.exec(t);
    /* 2026-11-16 대표 지적: 「출산 백일해 주사 맞기」처럼 이미 만든 계획의 종류·이름만 적어도 그 계획의 할 일로 — 계획 목록은 계획서 화면을 열 때 이 기기에 적어 둔 것(ds.proj.list) */
    var PL = []; if (!(o && o.fresh)) try { PL = JSON.parse(localStorage.getItem('ds.proj.list') || '[]') || []; } catch (e) {}
    var PKW = /(여행|이사|결혼|웨딩|출산|육아|아기|이직|취업)/, PKIND = function (w) { return /여행/.test(w) ? 'trip' : /이사/.test(w) ? 'move' : /결혼|웨딩/.test(w) ? 'wedding' : /출산|육아|아기/.test(w) ? 'baby' : /이직|취업/.test(w) ? 'job' : ''; };
    var pHit = PL.filter(function (p) { var n = String(p.title || '').replace(/\(예시\)/g, '').trim(); return n.length >= 2 && t.indexOf(n) >= 0; })[0] || null, pHitW = pHit ? String(pHit.title).replace(/\(예시\)/g, '').trim() : '';
    var kw0 = !pHit && PKW.exec(t), kwPlans = kw0 ? PL.filter(function (p) { return p.kind === PKIND(kw0[1]); }) : [];
    if (!pHit && kwPlans.length) { pHit = kwPlans[0]; pHitW = kw0[1]; }
    if (PJ || pHit) {
      var pk = pHit ? pHit.kind : PKIND(PJ[0]), cut = pHit ? pHitW : PJ[0];
      var src0 = /[가-힣]/.test(String(raw || '')) ? String(raw).trim() : t;
      if (W && W.raw) W.raw.forEach(function (x) { src0 = src0.replace(x, ' '); });
      var pt = src0.replace(new RegExp(cut.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*(준비|계획|계획서)?\\s*(에서|에|의|:|-|—)?'), ' ').replace(/^\s*할\s*일\s*(?:로|을|를)?\s*(?:추가|더하기|넣기|넣어|더해)?\s*[:\-—]?\s*/, '').replace(/\s*(?:할\s*일)?\s*(?:추가|더하기|넣기|넣어\s*줘|더해\s*줘)\s*$/, '').replace(/\s+/g, ' ').trim();
      add({ svc: 'project', act: 'task', kind: pk, proj: pHit ? pHit.id : '', task: pt.slice(0, 120), due: W && W.day && W.future ? W.day : '', conf: (pHit && !PJ && amt) ? 1 : 2, pin: !!pHit && !amt, label: (pHit ? '「' + String(pHit.title).slice(0, 16) + '」 ' : '계획서 · ') + (pt ? '할 일 「' + pt.slice(0, 20) + '」 추가' : '계획서 열기') }); }
    /* 이력서 */
    if (CV.test(t)) add({ svc: 'cv', act: 'sections', conf: 2, label: '이력서 항목 기록' });
    /* 알림 메모지: 내일·요일·날짜·「몇 분 뒤」가 있거나, 시각과 함께 약속·예약 같은 말이 있으면 */
    if (W && W.future && (W.dayHit || W.rel || REMIND.test(t))) {
      var b = t; (W.raw || []).forEach(function (r) { b = b.replace(r, ' '); }); b = b.replace(/알림|알려\s*줘|알려\s*주세요|에\s*$/g, ' ').replace(/\s+/g, ' ').trim() || t;
      out.unshift({ svc: 'memo', act: 'remind', at: W.at.toISOString(), day: W.day, body: b, conf: 2, t: raw, fixed: f.notes, label: whenLabel(Object.assign({}, W, { clock: true })) + '에 알림이 오는 메모 — 「' + b.slice(0, 20) + '」' });
      /* 같은 한 줄이 「그 시각에 그 제목으로 캘린더 일정」일 수도 있어서 함께 보여 주고 고르게 합니다(2026-11-15 대표 지시) */
      out.unshift(calCand(W, b, raw, f.notes, 2));
    }
    else if (W && (W.clock || W.dayHit)) {
      var b2 = t; (W.raw || []).forEach(function (r) { b2 = b2.replace(r, ' '); }); b2 = b2.replace(/\s+/g, ' ').trim() || t;
      out.push(calCand(W, b2, raw, f.notes, 1));
    }
    /* 가계부(돈) */
    if (amt && !out.some(function (o) { return o.svc === 'envelope' || (o.svc === 'business' && !o.bizOpt); })) {
      var inc = incHit(t), cat = inc ? inc[0] : ((catHit(t) || ['etc'])[0]);
      add({ svc: 'asset', act: inc ? 'income' : 'expense', amt: amt, cat: cat, memo: strip(t, mm.raw).slice(0, 60), conf: out.length ? 1 : 2, label: (inc ? '수입 ' : '지출 ') + amt.toLocaleString('ko-KR') + '원 — 가계부 칸을 채웁니다' });
    }
    /* 메모지(언제나 고를 수 있게 마지막에. 알림 메모지 후보가 이미 있으면 생략) */
    if (!out.some(function (o) { return o.svc === 'memo'; })) add({ svc: 'memo', act: 'memo', conf: 0, body: t, at: W && W.clock ? W.at.toISOString() : null, day: W ? W.day : null, label: (W && W.clock ? whenLabel(W) + ' 알림 ' : (W ? whenLabel(W) + ' ' : '오늘 ')) + '메모로 붙이기' });
    /* 반복(매달 25일 월세 50만원 · 매주 화요일 PT): 캘린더 반복 일정 + 돈이면 가계부(매달 반복) + 사업 말이면 사업 고정비 */
    if (R) {
      var rt = t.replace(/(매일|날마다|매주|주마다|매달|매월|달마다|매년|해마다)\s*([일월화수목금토]요일|\d{1,2}\s*일)?/, ' '); (W && W.raw || []).forEach(function (r) { rt = rt.replace(r, ' '); }); rt = strip(rt, mm.raw).replace(/\s+/g, ' ').trim() || t;
      var sd = recurStart(R), tm = W && W.clock ? hhmm(W.at) : null;
      out = out.filter(function (o) { return o.svc !== 'cal' && !(o.svc === 'memo' && o.act === 'remind'); });
      out.unshift({ svc: 'cal', act: 'repeat', rp: R.rp, n: R.n, day: ymd(sd), at_time: tm, title: rt.slice(0, 80), conf: 2, t: raw, fixed: f.notes, label: R.label + ' 캘린더 일정 — 「' + rt.slice(0, 20) + '」 ' + ((sd.getMonth() + 1) + '월 ' + sd.getDate() + '일부터') });
      /* 매달 · 매년 나가는 돈은 가계부 「고정비」로(2026-11-24 대표 지시 — 예전에는 지출 창만 열려 반복이 남지 않았음) */
      if (amt && (R.rp === 'm' || R.rp === 'y')) out.forEach(function (o) { if (o.svc === 'asset' && o.act === 'expense') { o.act = 'fixed'; o.name = rt.slice(0, 40); o.memo = o.name; o.day = R.dom || null; o.cyc = R.rp === 'y' ? 'yearly' : 'monthly'; o.label = '고정비 등록 · ' + o.name + ' ' + amt.toLocaleString('ko-KR') + '원 · ' + (R.rp === 'y' ? '매년' : '매달' + (R.dom ? ' ' + R.dom + '일' : '')) + ' — 고정비 칸을 채웁니다'; o.conf = 2; } });
      { var fx0 = out.filter(function (o) { return o.svc === 'asset' && o.act === 'fixed'; })[0]; if (fx0) { out.splice(out.indexOf(fx0), 1); out.unshift(fx0); } }   /* 돈이 있으면 고정비를 먼저, 캘린더 반복 일정은 고를 수 있게 */
      /* 사업 고정비 화면은 닫혔으므로(2026-11-20) 사업 쪽은 그대로 비용 기록으로 둡니다(2026-11-24) */
    }
    /* 지난 날짜: 그날 기록으로(가계부·사업·경조사·반려동물 행동) */
    if (P) out.forEach(function (o) {
      if (/^(asset|business|envelope)$/.test(o.svc) && o.act !== 'fix' && o.act !== 'item') { o.date = P.day; o.label += ' · ' + dayLabel(P); if (o.memo) o.memo = o.memo.replace(P.raw, '').replace(/\s+/g, ' ').trim(); }
      if (o.svc === 'pet' && o.act === 'behavior') { o.mins = (o.mins || 0) + P.n * 1440; o.label += ' · ' + dayLabel(P); }
    });
    /* 반려동물이 둘 이상인데 이름이 없으면 어느 아이인지 고르게 합니다 */
    var p0 = out.filter(function (o) { return o.svc === 'pet' && !o.pet; })[0];
    if (p0 && names.length > 1) {
      var at = out.indexOf(p0), per = names.slice(0, 6).map(function (n) { return Object.assign({}, p0, { pet: n, conf: 1, label: n + ' · ' + p0.label.replace(/^반려동물 · /, '') }); });
      out.splice.apply(out, [at, 1].concat(per));
    }
    /* ---- 서로 돕는 판단(v3.50.0): 의도와 값(슬롯)을 함께 봅니다(joint intent·slot) ---- */
    /* ① 돈 + 반려동물 행동(사료·병원·미용 등)이면 「산 것」 — 가계부(반려동물 분류)를 먼저, 반려동물 기록은 고를 수 있게 */
    if (amt >= 100 && /^(food|visit|outing|groom|meds|menu)$/.test((out.filter(function (o) { return o.svc === 'pet'; })[0] || {}).act || '') && !out.some(function (o) { return o.svc === 'envelope' || o.svc === 'business'; })) {
      var ac = out.filter(function (o) { return o.svc === 'asset'; })[0];
      /* 반려동물 말(이름 · 강아지 · 사료 …)이 없고 품목으로 분류를 이미 알았으면 그 분류를 지킵니다 — 「계란 한 판」「감기약」을 반려동물 지출로 읽지 않게(2026-11-18) */
      if (ac) { ac.conf = 2; if ((ac.cat === 'etc' && !/[계예절요공]약/.test(t)) || PET_STRONG.test(t) || names.some(function (n) { return t.indexOf(n) >= 0; })) ac.cat = 'pet'; out.splice(out.indexOf(ac), 1); out.unshift(ac); out.forEach(function (o) { if (o.svc === 'pet' && o.act !== 'visit') o.conf = 1; }); }   /* 병원비는 가계부 지출과 병원 기록 가운데 고르게(2026-11-17) */
    }
    /* ①-2 「쌀 10kg 35000원」: 무게 말이 있어도 금액이 있고 품목 분류를 알았고 반려동물 말이 없으면 가계부를 먼저(2026-11-18) */
    { var acw = out.filter(function (o) { return o.svc === 'asset' && o.act === 'expense'; })[0];
      if (amt >= 100 && acw && acw.cat !== 'etc' && acw.cat !== 'pet' && out.some(function (o) { return o.svc === 'pet' && o.act === 'weight'; }) && !PET_STRONG.test(t) && !names.some(function (n) { return t.indexOf(n) >= 0; })) {
        acw.conf = 2; out.splice(out.indexOf(acw), 1); out.unshift(acw); out.forEach(function (o) { if (o.svc === 'pet') o.conf = 1; });
      } }
    /* 물건을 샀다(「노트북 120만원에 샀음」, 2026-11-17): 가계부 지출과 함께 「물건으로 등록」도 고르게 — 오래 쓰는 물건만 */
    var ax = out.filter(function (o) { return o.svc === 'asset' && o.act === 'expense'; })[0];
    if (ax && amt >= 30000 && /샀|사\s*왔|구매|구입|장만|질렀|들였/.test(t) && !/^(food|cafe|transport|housing|health|education|event|pet)$/.test(ax.cat || '') && !(R && R.rp) && !(/용품|휴지|물티슈|세제|샴푸|치약|기저귀|분유|사료|간식|식재료|장보기|마트|반찬|생필품|소모품|화장품|건전지|봉투/.test(t) && !/노트북|컴퓨터|휴대폰|핸드폰|태블릿|모니터|카메라|TV|가구|소파|침대|책상|냉장고|세탁기|청소기|에어컨|자전거|유모차|카시트/i.test(t))) {   /* 쓰고 없어지는 용품은 물건 등록을 묻지 않고 지출로(2026-11-27) */
      var inm = strip(t, mm.raw).replace(/샀(?:음|어|다|어요)?|사\s*왔(?:음|어|다)?|구매(?:함|했음|했다)?|구입(?:함|했음|했다)?|장만(?:함|했음)?|질렀(?:음|다)?|들였(?:음|다)?|에|으로|로|오늘|어제|새로|새/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (inm && P) inm = inm.replace(P.raw, ' ').trim();
      if (inm) { ax.conf = 2; add({ svc: 'nav', href: '/asset/assets/new/?qa=1&name=' + encodeURIComponent(inm) + '&price=' + amt + (P ? '&date=' + P.day : ''), conf: 2, label: '「' + inm + '」 물건으로 등록(구입가 ' + amt.toLocaleString('ko-KR') + '원) — 처분·가치 계산까지 이어집니다' }); }
    }
    /* ② 여러 건(「점심 9000원 커피 4500원」): 금액마다 따로 고를 수 있게 */
    var MULTI = []; strip(t, '').replace(/([가-힣A-Za-z][가-힣A-Za-z\s]{0,12}?)\s*(\d{1,3}(?:,\d{3})+|\d{3,})\s*원/g, function (a, w, n) { MULTI.push({ w: w.trim(), v: parseInt(n.replace(/,/g, ''), 10) }); return a; });
    if (MULTI.length >= 2 && !R && !out.some(function (o) { return o.svc === 'envelope' || o.svc === 'business'; })) {
      out = out.filter(function (o) { return o.svc !== 'asset'; });
      MULTI.slice(0, 6).reverse().forEach(function (x, i) {
        var inc2 = incHit(x.w), c2 = inc2 ? inc2[0] : ((catHit(x.w)) || ['etc'])[0];
        out.unshift({ svc: 'asset', act: inc2 ? 'income' : 'expense', amt: x.v, cat: c2, memo: x.w.slice(0, 60), date: P ? P.day : undefined, conf: 1, t: raw, fixed: f.notes, label: (inc2 ? '수입 ' : '지출 ') + x.v.toLocaleString('ko-KR') + '원 · ' + x.w + ' — ' + (MULTI.length - i) + '/' + MULTI.length + '번째, 하나씩 가계부 칸을 채웁니다' });
      });
      out[0].conf = 2; return { top: out[0], list: out, ambiguous: true, fixed: f.notes };
    }
    /* ③ 부정(「산책 못 했음」「운동 안 함」): 한 일이 아니므로 메모지를 먼저, 다른 곳은 고를 수 있게 */
    if (!amt && NEG.test(t)) {
      var mo = out.filter(function (o) { return o.svc === 'memo' || o.svc === 'diary'; })[0];
      out.forEach(function (o) { if (o.svc !== 'memo' && o.svc !== 'diary' && o.svc !== 'cal') o.conf = Math.min(o.conf, 1); });
      if (mo) { mo.conf = 2; out.splice(out.indexOf(mo), 1); out.unshift(mo); mo.label = mo.label + ' — 하지 않은 일로 읽었습니다'; return { top: mo, list: out, ambiguous: out.length > 1, fixed: f.notes }; }
    }
    /* ④ 확실한 곳이 없으면(「우유 사기」) 메모지를 먼저 — 고르는 창에서 다른 곳도 보여 줌 */
    if (!out.some(function (o) { return o.conf === 2; })) {
      var m0 = out.filter(function (o) { return o.svc === 'memo'; })[0];
      if (m0) { out.splice(out.indexOf(m0), 1); out.unshift(m0); }
    }
    /* 요일 + 시작(「목요일 헬스 시작」)이면 「지금 그 요일 루틴으로 하겠다」는 뜻 — 캘린더 일정보다 먼저(일정은 고르는 창에 남김), 알림 메모지 후보는 뺌 */
    var wdo = out.filter(function (o) { return o.svc === 'workout' && o.act === 'gym' && o.day && o.start; })[0];
    if (wdo) { out = out.filter(function (o) { return !(o.svc === 'memo' && o.act === 'remind'); }); out.forEach(function (o) { if (o.svc === 'cal') o.conf = 1; }); out.splice(out.indexOf(wdo), 1); out.unshift(wdo); }
    /* 가장 맞는 것: 확신(2) 중 첫째. 서로 다른 서비스의 확신 후보가 둘 이상이면 고르게 합니다 */
    /* 이미 있는 계획을 이름·종류로 짚었으면 그 계획의 할 일이 먼저(금액이 함께 있으면 가계부와 고르게) */
    var pinP = out.filter(function (o) { return o.svc === 'project' && o.pin; })[0];
    if (pinP && !amt) { out.splice(out.indexOf(pinP), 1); out.unshift(pinP); out.forEach(function (o) { if (o !== pinP && o.svc !== 'memo') o.conf = 1; }); }
    if (out.some(function (o) { return o.bizOpt; })) out.forEach(function (o) { if (o.svc === 'asset' && o.act === 'expense') o.conf = 2; });   /* 가게 비용 낱말: 매출·손익과 가계부 가운데 고르게 */
    /* 뚜렷한 낱말은 묻지 않고 바로(2026-11-29 대표 「특정 키워드는 무조건 바로 그 기능을 쓸 수 있는 페이지로」): 금액 · 다른 확신 후보가 없고
       반려동물 낱말(산책 · 사료 · 간식 · 대변 · 소변 · 접종 · 양치 · 목욕 · 미용 · 훈련 …)이 있으면 이름을 적지 않아도 다이어리로 — 아이는 지금 고른 아이.
       가계부 화면 이름만 적은 한 줄(지출 · 수입 · 예산 · 고정비 …)은 가계부가 그 창을 엶 */
    var kwAsk = false;
    if (!amt && !out.some(function (o) { return o.conf === 2 && o.svc !== 'memo'; })) {
      var kwP = KW_PET.test(t) ? out.filter(function (o) { return o.svc === 'pet' && o.conf === 1 && o.act !== 'menu'; })[0] : null;
      var kwL = KW_LEDGER.exec(String(t).trim());
      if (kwP) {   /* 아이가 둘 이상이고 이름이 없으면 어느 아이인지만 묻고(메모 후보는 뒤로), 하나면 바로 */
        var kwS = out.filter(function (o) { return o.svc === 'pet' && o.act === kwP.act && o.conf === 1; });
        kwS.forEach(function (o) { o.conf = 2; }); out = kwS.concat(out.filter(function (o) { return kwS.indexOf(o) < 0; })); kwAsk = kwS.length > 1;
      }
      else if (kwL) out.unshift({ svc: 'nav', href: '/asset/', conf: 2, t: t, fixed: f.notes, label: '가계부 · ' + kwL[1] + ' 열기' });
    }
    var sure = out.filter(function (o) { return o.conf === 2; }), svcs = {};
    sure.forEach(function (o) { svcs[o.svc] = 1; });
    var top = sure[0] || out[0];
    var ambiguous = !sure.length || Object.keys(svcs).length > 1;
    if (sure.length && sure[0].svc === 'memo' && sure[0].act === 'remind' && Object.keys(svcs).length > 1) ambiguous = true;
    if (top.svc === 'pet' && top.act === 'behavior' && top.conf === 2 && !out.some(function (o) { return o.conf === 2 && o.svc !== 'pet'; })) ambiguous = false;
    if (top.svc === 'diary') ambiguous = false;
    if (kwAsk) ambiguous = true;
    if (out.some(function (o) { return o.svc === 'cal' && o.conf === 2; })) ambiguous = true;
    if (R && out.filter(function (o) { return o.conf === 2; }).length === 1) ambiguous = false;   /* 캘린더 일정인지 알림 메모지인지는 늘 물어봅니다 */   /* 「일기」「기분」을 적었으면 다른 낱말(산책 등)이 있어도 다이어리 */
    return { top: top, list: out, ambiguous: ambiguous, fixed: f.notes };
  }


  /* ---------- 4.5) 내가 고른 곳 기억(v3.50.0) ----------
     · 예시 기반 의도 판별(비슷한 예시를 찾아 그 답을 쓰고, 충분히 비슷하지 않으면 묻는 방식)을 따랐습니다.
     · 고르는 창에서 이용자가 고른 곳을 「글자 두 개씩 묶음(숫자·반려동물 이름 제외)」과 함께 이 기기에만 기억합니다(최대 150개, 서버로 보내지 않음).
     · 다음에 충분히 비슷한 한 줄(겹침 0.7 이상)을 적으면 묻지 않고 그곳으로 보냅니다. 캘린더 일정·알림 메모지는 지금처럼 늘 묻습니다.
     · 사용법 칸의 「고른 곳 기억 지우기」로 언제든 지울 수 있습니다. */
  var MEMK = 'ds.qa.mem';
  function sig(t) {
    var x = String(t || ''); petNames().forEach(function (n) { if (n) x = x.split(n).join(' '); });
    x = x.replace(/[\d,.]+/g, ' ').replace(/[^가-힣a-zA-Z]+/g, ' ').trim();
    var b = {}, one = []; x.split(' ').forEach(function (w) { if (w.length === 1) one.push(w); for (var i = 0; i < w.length - 1; i++) b[w.substr(i, 2)] = 1; });
    if (!Object.keys(b).length) one.forEach(function (w) { b[w] = 1; });   /* 한 글자 낱말(개·잔 등 단위)은 다른 낱말이 없을 때만 */
    return Object.keys(b);
  }
  function jac(a, b) { if (!a.length || !b.length) return 0; var A = {}, n = 0; a.forEach(function (x) { A[x] = 1; }); b.forEach(function (x) { if (A[x]) n++; }); return n / (a.length + b.length - n); }
  function memAll() { try { var a = JSON.parse(ls(MEMK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function memPut(t, o) {
    if (!o || /^(cal|undo|nav)$/.test(o.svc) || (o.svc === 'memo' && o.act === 'remind') || o.act === 'open') return;
    var g = sig(t); if (g.length < 1) return;
    var a = memAll().filter(function (x) { return jac(x.g, g) < 0.95; });
    a.unshift({ g: g, svc: o.svc, act: o.act || '', cat: o.cat || '' }); ls(MEMK, JSON.stringify(a.slice(0, 150)));
  }
  function memApply(raw, res) {
    if (!res.ambiguous || !res.list.length) return res;
    if (res.list.some(function (o) { return o.svc === 'cal' && o.conf === 2; })) return res;
    var g = sig(raw); if (!g.length) return res;
    var best = null, bs = 0; memAll().forEach(function (x) { var j = jac(x.g, g); if (j > bs) { bs = j; best = x; } });
    if (!best || bs < 0.7) return res;
    var hit = res.list.filter(function (o) { return o.svc === best.svc && (!best.act || o.act === best.act || o.svc === 'asset'); })[0];
    if (!hit || (hit.svc === 'memo' && hit.act === 'remind')) return res;
    if (hit.svc === 'asset' && best.cat && hit.act === 'expense') hit.cat = best.cat;
    hit.conf = 2; hit.label += ' · 지난번에 선택한 곳';
    return { top: hit, list: res.list, ambiguous: false, fixed: res.fixed };
  }

  /* ---------- 5) 실행 ---------- */
  var busy = false;
  function H() { return window.DS_HOME || {}; }
  function say(html) { var m = document.getElementById('ds-qa-msg'); if (m) m.innerHTML = html; }
  function setBusy(on) {
    busy = on; var b = document.querySelector('#ds-qa button[type=submit]'); if (b) { b.disabled = on; b.textContent = on ? '처리 중' : '기록'; }
    if (on) say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다');
  }
  function insertMemo(o) {
    var h = H(); if (!h.sb || !h.uid) { location.href = '/?cal=1'; return; }
    setBusy(true);
    var row = { user_id: h.uid, day: o.day || ymd(new Date()), kind: 'memo', title: '', body: String(o.body || o.t || '').slice(0, 1000), color: o.at ? 'p' : 'y' };
    if (o.at) row.remind_at = o.at;
    var slow = setTimeout(function () { say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다. 인터넷이 느리면 조금 더 걸립니다.'); }, 2500);
    h.sb.from('ds_calendar_items').insert(row).select('id').single().then(function (r) {
      clearTimeout(slow); setBusy(false);
      if (r.error && o.at && /remind_at|42703|schema/i.test(String(r.error.message || ''))) { delete row.remind_at; return h.sb.from('ds_calendar_items').insert(row).then(function (r2) { say(r2.error ? '붙이지 못했습니다. 다시 해 주시길 바랍니다.' : '메모로 붙였습니다(알림 시각은 메모판에서 정해 주시길 바랍니다). <a href="/?cal=1">메모판 보기</a>'); }); }
      if (r.error) { say('붙이지 못했습니다. 다시 해 주시길 바랍니다.'); return; }
      var id = r.data && r.data.id, q = document.getElementById('ds-qa-in'); if (q) q.value = '';
      if (id) remember({ kind: 'memo', ids: [id], label: '메모 「' + String(row.body).slice(0, 20) + '」' });
      say((o.at ? esc(whenLabel({ at: new Date(o.at), clock: true })) + '에 알림이 오는 메모를 캘린더에 남겼습니다. ' : '캘린더에 메모로 남겼습니다. ') + '<a href="/?cal=1">캘린더에서 보기</a>' + (id ? ' · <button type="button" class="ds-qa-undo" data-id="' + esc(id) + '">되돌리기</button>' : ''));
    }, function () { clearTimeout(slow); setBusy(false); say('붙이지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
  }
  function insertEvent(o) {
    var h = H(); if (!h.sb || !h.uid) { location.href = '/?cal=1'; return; }
    setBusy(true);
    var slow = setTimeout(function () { say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다. 인터넷이 느리면 조금 더 걸립니다.'); }, 2500);
    var base = { user_id: h.uid, day: o.day, kind: 'event', title: o.title || o.t, body: '', at_time: o.at_time || null }, rows = [base];
    if (o.act === 'repeat') { rows = []; var b0 = new Date(o.day + 'T00:00:00'); for (var i = 0; i < (o.n || 12); i++) { var dd = new Date(b0); if (o.rp === 'd') dd.setDate(b0.getDate() + i); else if (o.rp === 'w') dd.setDate(b0.getDate() + i * 7); else { var y = b0.getFullYear() + (o.rp === 'y' ? i : 0), mo = b0.getMonth() + (o.rp === 'm' ? i : 0); dd = new Date(y, mo, Math.min(b0.getDate(), new Date(y, mo + 1, 0).getDate())); } rows.push(Object.assign({}, base, { day: ymd(dd) })); } }
    h.sb.from('ds_calendar_items').insert(rows).select('id').then(function (r) {
      if (r && !r.error) r = { data: (r.data || [])[0], all: (r.data || []).map(function (x) { return x.id; }) };
      clearTimeout(slow); setBusy(false);
      if (r.error) { say('캘린더에 넣지 못했습니다. 다시 해 주시길 바랍니다.'); return; }
      var q = document.getElementById('ds-qa-in'); if (q) q.value = '';
      remember({ kind: 'event', ids: r.all || [], label: (o.act === 'repeat' ? '반복 일정 ' + (r.all || []).length + '개 ' : '일정 ') + '「' + String(o.title).slice(0, 20) + '」' });
      say('캘린더에 「' + esc(o.title) + '」 ' + (o.act === 'repeat' ? '반복 일정 ' + (r.all || []).length + '개를' : '일정을') + ' 넣었습니다. <a href="/?cal=1">캘린더 보기</a>' + ((r.all || []).length ? ' · <button type="button" class="ds-qa-undo" data-ids="' + esc((r.all || []).join(',')) + '">되돌리기</button>' : ''));
    }, function () { clearTimeout(slow); setBusy(false); say('캘린더에 넣지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
  }
  function remember(x) { x.at = Date.now(); ls('ds.qa.last', JSON.stringify(x)); }
  function undoLast(o) {
    var L = o.last;
    if (!L) { say('최근 하루 안에 이 화면에서 남긴 기록이 없습니다. 각 서비스의 기록 목록에서 수정하거나 삭제할 수 있습니다.'); return; }
    if (L.kind === 'memo' || L.kind === 'event') {
      if (o.act === 'edit') { location.href = L.kind === 'memo' ? '/?cal=1' : '/?cal=1'; return; }
      if (!window.confirm(L.label + '을(를) 지우시겠습니까?\n지우면 되돌릴 수 없습니다.')) return;
      var h = H(); if (!h.sb) return; setBusy(true);
      h.sb.from('ds_calendar_items').delete().in('id', L.ids || []).then(function (r) { setBusy(false); say(r.error ? '삭제하지 못했습니다. 다시 해 주시길 바랍니다.' : L.label + '을(를) 삭제했습니다.'); if (!r.error) { ls('ds.qa.last', null); var q = document.getElementById('ds-qa-in'); if (q) q.value = ''; } });
      return;
    }
    /* 서비스로 넘긴 기록은 그 서비스의 기록 목록에서 고치거나 지웁니다(바로 지우지 않음 — 이용자가 직접 확인) */
    ls('ds.qa', JSON.stringify({ svc: L.svc, act: 'review', t: o.t, at: Date.now(), v: 2 }));
    goNav(L.svc === 'asset' ? '/asset/book/' : L.svc === 'diary' ? '/?cal=1' : ((H().urls && H().urls[L.svc]) || ('/' + L.svc + '/')), o.t);
  }

  /* 기초 정보 확인(v3.49.0, 2026-11-16 대표 지시): 넘기기 전에 그 서비스에 꼭 필요한 기초 정보가 있는지 봅니다.
     없으면 「아직 ○○이 없습니다」 + 만들러 가기. 서버가 늦거나 확인하지 못하면 묻지 않고 그대로 넘깁니다(막지 않음). 읽기만 합니다. */
  var NEED = {};
  function needOf(o) {
    var h = H(); if (!h.sb || !h.uid) return Promise.resolve(null);
    var k = o.svc === 'pet' ? 'pet' : o.svc === 'business' ? 'business' : (o.svc === 'workout' && (o.act === 'body' || o.act === 'diet')) ? 'wbody' : '';
    if (!k) return Promise.resolve(null);
    if (NEED[k] === false) return Promise.resolve(null);
    var q;
    if (k === 'pet') q = Promise.resolve(h.sb.schema ? h.sb.schema('datasmith_pet').from('user_state').select('onb:payload->onboarded,n:payload->pets->0->>name').eq('user_id', h.uid).maybeSingle() : null).then(function (r) {
      if (!r || r.error) return null; var d = r.data; if (d && (d.onb === true || (d.n && String(d.n).trim()))) return false;
      if (petNames().length) return false;   /* 이 기기에 반려동물이 있으면(함께 돌보는 아이 포함) 묻지 않음 */
      return Promise.resolve(h.sb.rpc('ds_link_list')).then(function (lr) { if (!lr || lr.error) return null; return (lr.data || []).some(function (x) { return x && x.status === 'accepted' && x.their && x.their.pet; }) ? false : 'none'; }, function () { return null; });
    }).then(function (v) {
      if (v !== 'none') return v;
      return { msg: '반려동물 프로필이 아직 없습니다. 이름과 종류만 정하면 바로 기록할 수 있습니다.', go: '/pet/', btn: '프로필 만들러 가기' };
    });
    else if (k === 'business') q = Promise.resolve(h.sb.from('biz_profiles').select('id').limit(1)).then(function (r) {
      if (!r || r.error) return null; if ((r.data || []).length) return false;
      return { msg: '사업장이 아직 없습니다. 업종을 고르면 항목이 채워진 사업장이 만들어지고, 그다음 매출·비용을 기록할 수 있습니다.', go: '/ledger/', btn: '사업장 만들러 가기' };
    });
    else q = Promise.resolve(h.sb.from('wk_profile').select('height_cm,sex').maybeSingle()).then(function (r) {
      if (!r || r.error) return null; var d = r.data; if (d && +d.height_cm > 0 && d.sex) return false;
      return { msg: '체질량지수(BMI)와 하루 필요 열량을 계산하려면 키·성별·출생연도 입력이 필요합니다. 한 번만 적으면 됩니다.', act: 'body', btn: '정보 입력하러 가기' };
    });
    return Promise.race([q.catch(function () { return null; }), new Promise(function (ok) { setTimeout(function () { ok(null); }, 2500); })]).then(function (v) { if (v === false) NEED[k] = false; return v || null; });
  }
  function ask(o, n) {
    setBusy(false);
    say(esc(n.msg) + ' <button type="button" class="ds-qa-how" data-need-go="1">' + esc(n.btn) + '</button>');
    var m = document.getElementById('ds-qa-msg'); if (!m) return;
    var b = m.querySelector('[data-need-go]'); if (!b) return;
    b.addEventListener('click', function () {
      if (n.act) { NEED.wbody = false; run(Object.assign({}, o, { act: n.act })); return; }
      try { navigator.clipboard && navigator.clipboard.writeText(o.t); } catch (e) {}
      location.href = n.go;
    });
  }
  var HINP = null;   /* 한 줄 입력칸(사용법 창의 예를 넣는 곳) */
  /* 플랜에 들어 있지 않은 서비스(2026-11-18 대표 지시): 예전에는 그 서비스 화면으로 넘어간 뒤에야 「플랜 업그레이드가 필요합니다」가 떠서, 적은 한 줄이 사라졌습니다.
     이제 화면을 넘기지 않고 그 자리에서 알려 주고, 적은 내용은 오늘 메모지에 남길 수 있게 합니다. 이용 권한을 아직 못 읽었으면(값이 없으면) 막지 않습니다 — 서비스 화면의 확인은 그대로 있습니다. */
  var LOCK_MSG = { asset: '가계부는 지금 플랜에 들어 있지 않습니다.', pet: '반려동물은 지금 플랜에 들어 있지 않습니다.', cv: '이력서는 지금 플랜에 들어 있지 않습니다.', workout: '운동은 지금 플랜에 들어 있지 않습니다.', envelope: '경조사는 지금 플랜에 들어 있지 않습니다.', business: '매출·손익은 지금 플랜에 들어 있지 않습니다.', project: '계획서는 지금 플랜에 들어 있지 않습니다.' };
  function locked(o) { if (!o || !LOCK_MSG[o.svc]) return false; var ac = H().access; return !!ac && ac[o.svc] === false; }
  function lockAsk(o) {
    setBusy(false);
    say(esc(LOCK_MSG[o.svc]) + ' 적으신 내용은 캘린더에 메모로 남겨 둘 수 있습니다. <span class="ds-qa-lkb"><button type="button" class="ds-qa-how" data-lk="memo">오늘 캘린더에 메모로 남기기</button><button type="button" class="ds-qa-how" data-lk="plan">플랜 보기</button></span>');
    var m = document.getElementById('ds-qa-msg'); if (!m) return;
    var bm = m.querySelector('[data-lk="memo"]'), bp = m.querySelector('[data-lk="plan"]');
    if (bm) bm.addEventListener('click', function () { var body = String(o.t || '').trim(); if (!body) { say(base()); return; } insertMemo({ svc: 'memo', act: 'memo', body: body, t: body }); });
    if (bp) bp.addEventListener('click', function () { try { navigator.clipboard && navigator.clipboard.writeText(o.t); } catch (e) {} location.href = '/account.html#plans'; });
  }
  function run(o) {
    if (busy) return;
    if (locked(o)) return lockAsk(o);
    if ((o.svc === 'pet' || o.svc === 'business' || o.svc === 'workout') && o.act !== 'rec' && o.act !== 'view' && o.act !== 'screen') {
      if (!o._chk) { setBusy(true); return needOf(o).then(function (n) { setBusy(false); if (n) return ask(o, n); run(Object.assign({}, o, { _chk: 1 })); }); }
    }
    if (o.svc === 'set') {   /* 화면 모양·글자 크기: 이 기기의 보기 설정만 바꿉니다 */
      try { if (o.act === 'theme') DS_THEME.set(o.v); else if (o.act === 'font') DS_THEME.fontSize(o.v); } catch (e) {}
      say(esc(String(o.label || '').replace(/바꾸기$/, '바꿨습니다')) + '. 내 계정 화면에서도 바꿀 수 있습니다.'); return;
    }
    if (o.svc === 'tip') { say(esc(o.tip || o.label || '')); return; }
    if (o.svc === 'fold') { try { if (window.DS_HFOLD && DS_HFOLD.show) { DS_HFOLD.show(o.v); var fe = document.getElementById(o.v); if (fe) fe.scrollIntoView({ block: 'start', behavior: 'smooth' }); say(esc(o.label || '')); return; } } catch (e) {} location.href = '/'; return; }
    if (o.svc === 'help') { helpSheet(HINP || document.querySelector('#ds-qa input')); return; }
    if (o.svc === 'undo') return undoLast(o);
    if (o.svc === 'senior') {   /* 어르신 화면이 한 줄을 읽어 칸을 채운 창을 엽니다(2분 안에만) */
      setBusy(true); ls('ds.senior.ql', JSON.stringify({ t: String(o.t || '').slice(0, 80), at: Date.now() }));
      var si = document.getElementById('ds-qa-in'); if (si) si.value = '';
      setTimeout(function () { location.href = '/senior/'; }, 60); return;
    }
    if (o.svc === 'baby') {   /* 태아 · 영유아 화면이 한 줄을 읽어 칸을 채운 창을 엽니다(2분 안에만) */
      setBusy(true); if (o.act !== 'open') ls('ds.baby.ql', JSON.stringify({ t: String(o.t || '').slice(0, 80), at: Date.now() }));
      var bi = document.getElementById('ds-qa-in'); if (bi) bi.value = '';
      setTimeout(function () { location.href = '/baby/'; }, 60); return;
    }
    if (o.svc !== 'memo' && o.svc !== 'cal' && o.svc !== 'nav') remember({ kind: 'svc', svc: o.svc, label: (SVC_KO[o.svc] || '') + ' · ' + String(o.label || o.t).slice(0, 30) });
    /* 가계부 · 다이어리 안에서 바로(2026-11-19 대표 지시 「가계부와 돌봄의 모든 기능을 한 줄로」): 가계부 · 주고받은 돈 · 가게 · 계획(· 홈 밖의 일정 · 메모)은 가계부 화면이,
       반려동물은 다이어리 화면이 그 자리에서 칸을 채운 입력 창을 엽니다. 저장은 이용자가 그 창에서 누릅니다. 다른 화면에 있으면 그 화면으로 넘깁니다(ds.qa 2분). */
    var QP = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), onLedger = /^\/(semteo|ledger)(\/|$)/.test(QP), onPet = /^\/(pet|care)(\/|$)/.test(QP);
    var toLedger = o.svc === 'asset' || o.svc === 'envelope' || o.svc === 'business' || o.svc === 'project' || ((o.svc === 'memo' || o.svc === 'cal') && !H().sb);
    if (toLedger || (o.svc === 'pet' && onPet)) {
      var pk = JSON.stringify(Object.assign({}, o, { at: Date.now(), memo: o.memo || strip(o.t, moneyM(o.t).raw).slice(0, 200), amt: o.amt || moneyM(o.t).v, v: 2 }));
      if (toLedger && onLedger && window.DS_LEDGER_QA) { var inp0 = document.getElementById('ds-qa-in'); if (inp0) inp0.value = ''; say('입력 창을 열었습니다. 확인하고 「저장」을 누르시길 바랍니다.'); window.DS_LEDGER_QA(JSON.parse(pk)); return; }
      if (o.svc === 'pet' && onPet && window.DS_FAB_HANDOFF) { ls('ds.qa', pk); var inp1 = document.getElementById('ds-qa-in'); if (inp1) inp1.value = ''; say('입력 창을 열었습니다. 확인하고 「저장」을 누르시길 바랍니다.'); window.DS_FAB_HANDOFF(); return; }
      if (toLedger) { setBusy(true); ls('ds.qa', pk); setTimeout(function () { location.href = '/ledger/'; }, 60); return; }
    }
    if (o.svc === 'memo') return insertMemo(o);
    if (o.svc === 'cal') return insertEvent(o);
    setBusy(true);
    try { navigator.clipboard && navigator.clipboard.writeText(o.t); } catch (e) {}
    if (o.svc === 'nav') { goNav(o.href, o.t); return; }
    if (o.svc === 'asset') { goNav('/ledger/', o.t); return; }   /* 옛 가계부 화면은 닫음(2026-11-20) — 위에서 가계부로 넘기므로 여기까지 오지 않음 */
    ls('ds.qa', JSON.stringify(Object.assign({}, o, { at: Date.now(), memo: o.memo || strip(o.t, moneyM(o.t).raw).slice(0, 200), amt: o.amt || moneyM(o.t).v, v: 2 })));
    var u = o.svc === 'diary' ? '/diary/' : ((H().urls && H().urls[o.svc]) || ('/' + o.svc + '/'));
    setTimeout(function () { location.href = u; }, 60);
    setTimeout(function () { if (busy) say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다. 화면을 여는 데 조금 더 걸립니다.'); }, 3000);
  }

  /* ---------- 6) 고르기 창(애매할 때) ---------- */
  function choose(res) {
    close();
    var ov = document.createElement('div'); ov.id = 'ds-qa-pick'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'ds-qa-pt');
    var top = res.top, others = res.list.filter(function (o) { return o !== top || !top.conf; });   /* 확신 후보가 없으면 첫 후보(메모지)도 보기로 */
    var head = res.list.some(function (o) { return o.svc === 'cal' && o.conf === 2; }) ? '어떻게 기록하시겠습니까?' : '어디에 기록하시겠습니까?';
    function bt(o) { return (o.svc === 'pet' && o.act === 'newpet') ? '반려동물 프로필 만들기' : (o.act === 'view') ? '내역 보기' : o.svc === 'cal' ? (o.act === 'repeat' ? '캘린더에 반복 일정 추가' : '캘린더에 일정 추가') : o.svc === 'memo' ? (o.at ? '알림 메모로 붙이기' : '캘린더에 메모 남기기') : SVC_KO[o.svc] + '에 기록하기'; }
    var h = '<div class="c"><button type="button" class="x" aria-label="닫기">×</button><h3 id="ds-qa-pt">' + head + '</h3><p class="q">' + esc(res.q || top.t) + '</p>';
    if (res.fixed.length) h += '<p class="fx">' + esc(res.fixed.join(', ')) + '(으)로 읽었습니다.</p>';
    h += '<div class="r">';
    var lkTag = function (o) { return locked(o) ? ' <span class="lk">지금 플랜에 없음</span>' : ''; };
    if (top.conf) h += '<button type="button" class="pri" data-i="-1"><b>' + esc(bt(top)) + lkTag(top) + '</b><small>' + esc(top.label) + '</small></button>';
    others.forEach(function (o, i) { h += '<button type="button" data-i="' + i + '"' + (!top.conf && o.svc === 'memo' ? ' class="pri"' : '') + '><b>' + esc(bt(o)) + lkTag(o) + '</b><small>' + esc(o.label) + '</small></button>'; });
    h += '</div><details class="more"><summary>다른 서비스에서 직접 기록</summary><div class="g">' + ['asset', 'pet', 'baby', 'envelope'].map(function (s) { return '<button type="button" data-s="' + s + '">' + SVC_KO[s] + '</button>'; }).join('') + '</div></details>'
      /* 서비스 제안하기(v3.48.4, 대표 지시): 「이런 것도 기록하고 싶다」를 바로 보냅니다 — 상담 창(ds_chat_start, 주제 「제안」)으로 접수, 답변은 오른쪽 아래 상담 창에서 */
      + '<div class="sg" data-ds-new="2026-11-16"><button type="button" class="sgb" data-sg="1" aria-expanded="false"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/></svg>서비스 제안하기</button>'
      + '<form class="sgf" hidden><label for="ds-qa-sg">어떤 기록이나 기능이 있으면 좋겠습니까?</label><textarea id="ds-qa-sg" maxlength="1000" rows="3">' + esc(top.t) + '</textarea><div class="sgr"><span class="sgm" role="status"></span><button type="submit">보내기</button></div></form></div></div>';
    ov.innerHTML = h; document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || (e.target.closest && e.target.closest('.x'))) return close();
      var b = e.target.closest && e.target.closest('button[data-i]'); if (b) { var i = +b.getAttribute('data-i'), pk = i < 0 ? top : others[i]; close(); if (!res.q) memPut(top.t, pk); run(pk); return; }
      var s = e.target.closest && e.target.closest('button[data-s]'); if (s) { close(); run({ svc: s.getAttribute('data-s'), act: 'open', t: top.t, conf: 2, label: '' }); return; }
      var sg = e.target.closest && e.target.closest('[data-sg]'); if (sg) { var f = ov.querySelector('.sgf'); f.hidden = !f.hidden; sg.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) { var ta = f.querySelector('textarea'); try { ta.focus(); ta.select(); } catch (x) {} } }
    });
    ov.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, ta = f.querySelector('textarea'), m = f.querySelector('.sgm'), b = f.querySelector('button[type=submit]'), v = String(ta.value || '').trim();
      if (v.length < 2) { m.textContent = '제안 내용을 입력해 주시길 바랍니다.'; return; }
      var hh = H(); if (!hh.sb) { m.textContent = '로그인한 뒤 보낼 수 있습니다.'; return; }
      b.disabled = true; m.textContent = '보내는 중입니다.';
      Promise.resolve(hh.sb.rpc('ds_chat_start', { p_topic: 'idea', p_body: '[서비스 제안 · 한 줄로 바로 기록]\n' + v, p_service: null, p_page: '/' })).then(function (r) {
        if (r && r.error) throw r.error;
        f.innerHTML = '<p class="sgok">제안을 보냈습니다. 감사합니다. 답변은 오른쪽 아래 상담 창에서 볼 수 있습니다.</p>';
      }).catch(function (er) { b.disabled = false; m.textContent = /RATE_LIMIT/.test(String(er && er.message)) ? '오늘은 더 보낼 수 없습니다. 내일 다시 보내 주시길 바랍니다.' : '보내지 못했습니다. 잠시 후 다시 눌러 주시길 바랍니다.'; });
    });
    setTimeout(function () { var p = ov.querySelector('.pri'); if (p) try { p.focus(); } catch (e) {} }, 30);
  }
  function close() { var o = document.getElementById('ds-qa-pick'); if (o) o.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  /* 최근 기록(2026-11-19 대표 지시 「최근에 기록한 문구를 다시 쓸 수 있게」): 「기록」을 누른 한 줄을 이 기기에만 8개까지 남겨,
     입력 칸 아래 칩으로 보여 줍니다. 누르면 입력 칸에 다시 넣습니다(바로 기록하지 않음 — 금액 · 날짜를 고쳐 쓸 수 있게). 서버로 보내지 않습니다. */
  var RCK = 'ds.qa.recent';
  function rcScope() { return /^\/(pet|care)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) ? 'pet' : 'led'; }
  function rcAll() { try { var o = JSON.parse(ls(RCK) || 'null'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }
  function rcAdd(t) { t = String(t || '').trim().slice(0, 80); if (t.length < 2) return; var o = rcAll(), k = rcScope(), L = (o[k] || []).filter(function (x) { return x !== t; }); L.unshift(t); o[k] = L.slice(0, 8); ls(RCK, JSON.stringify(o)); rcPaint(); }
  /* 최근 기록 수정 · 삭제(2026-11-20 대표 「수정 삭제도 여기서 가능하게」): 「수정」을 누르면 칩마다 ✕(삭제)가 생기고, 칩을 누르면 입력 칸으로 옮겨 고쳐 쓸 수 있습니다.
     한 줄로 「(최근 기록 문구) 수정 · 삭제」라고 적어도 됩니다 — 같은 이름의 내 기록이 있으면 그 기록이 먼저입니다. */
  var RCE = false;
  function rcDel(t) { var o = rcAll(), k = rcScope(); o[k] = (o[k] || []).filter(function (x) { return x !== t; }); if (!o[k].length) delete o[k]; ls(RCK, JSON.stringify(o)); rcPaint(); }
  function rcCmd(raw) {
    var m = /^(.+?)\s*(수정|고치기|고쳐(?:\s*줘)?|삭제|지우기|지워(?:\s*줘)?)$/.exec(String(raw || '').trim()); if (!m) return null;
    var t = m[1].trim(), L = rcAll()[rcScope()] || [], hit = null;
    for (var i = 0; i < L.length; i++) if (L[i].toLowerCase() === t.toLowerCase()) { hit = L[i]; break; }
    if (!hit) return null;
    if (window.DS_LOCAL_CMD) { var lc = null; try { lc = window.DS_LOCAL_CMD(raw, true); } catch (e) { lc = null; } if (lc) return null; }
    var nm = t.split(/\s+/)[0].toLowerCase(); try { if (recItems().some(function (x) { return String(x.n || '').toLowerCase() === t.toLowerCase() || String(x.n || '').toLowerCase() === nm; })) return null; } catch (e) {}
    return { t: hit, del: /삭제|지우|지워/.test(m[2]) };
  }
  function rcPaint() {
    var bx = document.getElementById('ds-qa-recent'); if (!bx) return;
    var L = rcAll()[rcScope()] || [];
    if (!L.length) RCE = false;
    bx.hidden = !L.length;
    var X = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    bx.innerHTML = L.length ? '<span class="lh"><span class="lb">최근 기록</span><button type="button" class="ed" data-rc-edit="1" aria-pressed="' + RCE + '">' + (RCE ? '완료' : '<span>수정</span>') + '</button></span>'
      + (RCE ? '<span class="sub2">문구를 누르면 입력 칸에서 수정할 수 있고, ✕ 를 누르면 삭제합니다.</span>' : '')
      + '<span class="cs">' + L.map(function (t) { return RCE ? '<span class="ch"><button type="button" data-rc-fix="' + esc(t) + '">' + esc(t) + '</button><button type="button" class="x" data-rc-del="' + esc(t) + '" aria-label="「' + esc(t) + '」 삭제">' + X + '</button></span>' : '<button type="button" data-rc="' + esc(t) + '">' + esc(t) + '</button>'; }).join('')
      + (RCE ? '<button type="button" class="cl" data-rc-clear="1" aria-label="최근 기록 모두 삭제">모두 삭제</button>' : '') + '</span>' : '';
  }
  function go(raw) {
    raw = String(raw || '').trim(); if (!raw || busy) return;
    var rk = rcCmd(raw);
    if (rk) { var iR = document.getElementById('ds-qa-in'); rcDel(rk.t);
      if (rk.del) { if (iR) iR.value = ''; return say('「' + esc(rk.t) + '」을(를) 최근 기록에서 삭제했습니다'); }
      if (iR) { iR.value = rk.t; try { iR.focus(); iR.setSelectionRange(rk.t.length, rk.t.length); } catch (e) {} }
      return say('수정한 뒤 「기록」을 누르시길 바랍니다'); }
    rcAdd(raw);
    /* 그 화면이 먼저 알아듣는 한 줄 명령(가계부 ledger/app.js · 돌봄 pet/js/onecmd.js — 열기 · 만들기 · 고치기 · 지우기) */
    if (window.DS_LOCAL_CMD) { var lc = null; try { lc = window.DS_LOCAL_CMD(raw, false); } catch (e) { lc = null; } if (lc) { var i0 = document.getElementById('ds-qa-in'); if (i0) i0.value = ''; say('→ ' + esc(String(lc))); return; } }
    var res = memApply(raw, classify(raw));
    if (res.ambiguous) return choose(res);
    run(res.top);
  }

  /* ---------- 7) 미리 보기 · 사용법(움직이는 예시) ---------- */
  var EX = [['보리 얼굴 긁음', '돌봄 · 행동 기록(긁기 · 얼굴)'], ['산책 시작', '다이어리 · 산책 타이머 바로 시작'], ['밥 40g', '돌봄 · 밥 · 간식 기록'], ['매출 100만원', '가계부 · 사업 매출로 바로 저장'],
    ['점심 9,000원', '가계부 지출 입력'], ['내일 3시 치과', '캘린더 · 내일 오후 3시 알림'], ['축의금 10만원', '가계부 · 주고받은 돈'], ['우유 사기', '캘린더 · 오늘 메모']];
  function preview(v) {
    v = String(v || '').trim(); if (!v) return say(base());
    var rk0 = rcCmd(v); if (rk0) return say('→ <b>최근 기록 「' + esc(rk0.t) + '」 ' + (rk0.del ? '삭제' : '수정') + '</b>');
    if (window.DS_LOCAL_CMD) { var lp = null; try { lp = window.DS_LOCAL_CMD(v, true); } catch (e) { lp = null; } if (lp) return say('→ <b>' + esc(String(lp)) + '</b>'); }
    var r = memApply(v, classify(v)), t = r.top;
    say((r.fixed.length ? '<span class="fx">' + esc(r.fixed.join(', ')) + '</span> ' : '') + (r.ambiguous ? '기록을 누르면 어디에 남길지 선택합니다' : '→ <b>' + esc(t.svc === 'memo' ? '캘린더 메모' : SVC_KO[t.svc]) + '</b> · ' + esc(t.label) + (locked(t) ? ' <span class="lk">지금 플랜에 없음</span>' : '')));
  }
  function base() { return '<button type="button" class="ds-qa-how">사용법 보기</button>'; }   /* 공통 법칙 1(글씨 줄이기) — 제목 「한 줄 기록」과 같은 뜻의 문장은 뺌 */
  var demoT = 0, pt = 0;
  function demo(open) {
    var box = document.getElementById('ds-qa-demo'); if (!box) return;
    if (open === false || (open === undefined && !box.hidden)) { box.hidden = true; clearTimeout(demoT); return; }
    box.hidden = false; ls('ds.qa.tut', '1');
    var rm = false; try { rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var ty = box.querySelector('.ty'), to = box.querySelector('.to'), k = 0;
    box.querySelector('.ls').innerHTML = EX.map(function (x) { return '<button type="button" data-ex="' + esc(x[0]) + '"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></button>'; }).join('');
    if (rm) { ty.textContent = EX[0][0]; to.textContent = EX[0][1]; to.classList.add('on'); return; }
    (function next() {
      if (box.hidden) return; var ex = EX[k % EX.length], i = 0; to.classList.remove('on'); ty.textContent = '';
      (function type() { if (box.hidden) return; ty.textContent = ex[0].slice(0, ++i); if (i < ex[0].length) demoT = setTimeout(type, 110); else demoT = setTimeout(function () { to.textContent = ex[1]; to.classList.add('on'); demoT = setTimeout(function () { k++; next(); }, 1900); }, 350); })();
    })();
  }

  /* ---------- 7-1) 명령어 모음(「?」 단추, 2026-11-16 대표 지시) ----------
     · 서비스별로 지금 작동하는 한 줄을 모두 모았습니다(A·P·C·W·E·B → 계획서 → 일정·메모지 → 화면·방금 기록).
     · [한국어 예, 영어판 예, 설명, 가는 곳(검사용), 종류(검사용)] — scripts/check-qa.js 가 모든 예를 엔진으로 돌려 확인합니다. 새 명령을 만들면 여기에도 더합니다.
     · 예의 「보리」는 등록한 첫 반려동물 이름으로 바꿔 보여 줍니다. */
  var CMDS = [
    ["asset", "가계부", [
      ["점심 9,000원", "lunch $12", "지출로 기록합니다", "asset", "expense"],
      ["택시비 1만2천원", "taxi $23.40", "「만·천」 같은 한글 금액도 읽습니다", "asset", ""],
      ["점심 9,000원 카드", "lunch $12 card", "카드 · 현금 · 이체를 붙이면 지출 기록 창에서 결제 수단도 골라 둡니다", "asset", "expense"],
      ["양파 3,000원", "onions $3", "품목 이름만 입력해도 분류(식비)를 선택해 둡니다", "asset", "expense"],
      ["운동화 30만원 3개월 할부", "sneakers $300 over 3 months", "무이자 할부 — 총액을 달마다 나눠 기록합니다", "asset", "expense"],
      ["고정비 동영상 구독 17,000원 매달 15일", "video subscription $15.49 every month", "고정비 추가 창 — 이름 · 금액 · 결제일을 채워 둡니다", "asset", "fixed"],
      ["매달 25일 월세 50만원", "rent $1,450 every month", "매달 나가는 돈은 고정비로(캘린더 반복 일정도 고를 수 있음)", "asset", "fixed"],
      ["월급 300만원 들어옴", "salary $4,200", "「들어옴·받음」은 수입으로 기록합니다", "asset", "income"],
      ["용돈 5만원 받음", "got paid $300 freelance", "수입으로 기록합니다", "asset", "income"],
      ["노트북 자산 등록", "add laptop to assets", "보유 물건(자산)으로 등록합니다", "asset", "item"],
      ["이번달 지출 내역", "open budget", "지출 내역 화면을 엽니다", "nav", ""],
      ["축의금 10만원", "wedding gift $200", "보낸 경조사비", "envelope", "recout"],
      ["부의금 오만원 보냄", "sent condolence money $100", "보낸 부의금", "envelope", "recout"],
      ["결혼식 축의금 받음 20만원", "received wedding gift $100", "받은 경조사비", "envelope", "recin"],
      ["오늘 매출 30만원", "sales $1,200", "매출로 기록합니다", "business", "revenue"],
      ["재료비 8만원", "ingredients $80", "원가로 기록합니다", "business", "cogs"],
      ["임대료 150만원 사업", "shop supplies $30", "사업 비용으로 기록합니다", "business", "expense"],
      ["계획서 만들기", "open project", "새 계획을 만드는 화면을 엽니다", "nav", ""],
      ["출산 준비 백일해 주사 맞기", "Baby prep: book hospital tour", "그 계획에 할 일로 추가합니다", "project", "task"]]],
    ["pet", "다이어리", [
      ["보리 사료 50g", "Bori food 50g", "밥 기록 — 「보리」 자리에 아이 이름", "pet", "food"],
      ["보리 간식 줬음", "gave Bori a treat", "간식 기록", "pet", "food"],
      ["보리 물 200ml", "Bori water 200ml", "물 기록", "pet", "water"],
      ["산책 시작", "start walk", "산책 타이머를 바로 켭니다", "pet", "walk-start"],
      ["보리 산책 30분", "Bori walk 30 min", "다녀온 산책을 기록합니다", "pet", ""],
      ["보리 응가 함", "Bori pooped", "대변 기록(「설사함」도 됩니다)", "pet", "poop"],
      ["보리 얼굴 긁음", "Bori scratched face", "행동 기록(긁기·핥기 등)", "pet", "behavior"],
      ["보리 체중 5.2kg", "Bori weighs 4.2kg", "몸무게 기록", "pet", "weight"],
      ["보리 접종 맞음", "Bori rabies vaccine", "접종 기록", "pet", "vax"],
      ["보리 심장사상충 약 먹임", "Bori heartworm pill", "약 기록", "pet", "meds"],
      ["보리 발톱 깎음", "gave Bori a bath", "그루밍 기록(목욕·양치·빗질)", "pet", "groom"],
      ["보리 훈련 앉아 10분", "Bori training sit 10 min", "훈련 기록(고른 훈련 · 시간을 채움)", "pet", "train"],
      ["보리 급여 내역", "Bori feeding history", "그 기록의 목록을 바로 엽니다", "pet", "view"]]],
    ["cal", "일정 · 메모", [
      ["내일 3시 치과", "dentist tomorrow 3pm", "일정으로 넣을지 알림 메모로 남길지 묻습니다", null, ""],
      ["30분 뒤 빨래 꺼내기", "remind me in 30 min to take out laundry", "그때 알림이 오는 메모", null, ""],
      ["매주 월요일 PT", "PT every monday", "매주 반복 일정", "cal", "repeat"],
      ["우유 사기", "buy milk", "오늘 캘린더에 메모로 남깁니다", "memo", ""]]],
    ["rec", "내 기록 수정 · 덧붙이기", [
      ["노트북 처분", "sell laptop", "내가 등록한 물건 이름 + 처분 — 그 물건의 처분 화면", null, ""],
      ["노트북 사진 추가", "add a photo to laptop", "그 물건의 수정 화면(사진·메모 덧붙이기)", null, ""],
      ["점심 수정", "edit lunch", "가계부 메모의 첫 낱말 + 수정 — 가장 최근 그 기록", null, ""],
      ["김민수 축의금 수정", "edit Alex wedding gift", "경조사 이름 + 수정·삭제 — 그 사람의 최근 기록", null, ""],
      ["보리 급여 수정", "edit Bori food", "반려동물 기록을 수정하거나 삭제할 수 있는 목록", null, ""],
      ["가을 이사 계획 수정", "edit Fall move plan", "계획 이름 + 수정 — 그 계획의 수정 창", null, ""],
      ["점심 9,000원 삭제", "delete lunch $12", "최근 기록 칩의 문구 + 수정 · 삭제 — 입력 칸 아래 최근 기록에서", null, ""]]],
    ["scr", "화면·설정 바로 가기", [
      ["가계부 예산 정하기", "budget limits", "기능 이름 + 열기·정하기·설정 — 그 화면으로 바로", null, ""],
      ["치과 일정 내일로 옮겨", "move dentist to tomorrow", "내 일정 이름 + 날짜 — 날짜를 바꾸는 칸을 열어 둡니다", null, ""],
      ["부가세 계산", "tax calculator", "사업 매출의 세금 계산", null, ""],
      ["비밀번호 변경", "change password", "내 계정의 그 칸으로", null, ""],
      ["알림 끄기", "notification settings", "알림 설정", null, ""]]],
    ["sit", "이럴 때도 한 줄로", [
      ["보리 산책 끝", "Bori finish walk", "시간을 재는 산책을 끝내고 기록합니다", "pet", "walk-stop"],
      ["보리 소변 검사", "Bori urine test", "소변 pH 검사 기록 창을 엽니다", "pet", "utest"],
      ["공동 일정", "shared calendar", "가족 공간에서 함께 보는 일정을 엽니다", "", ""],
      ["경조사 엑셀 내려받기", "export life events", "기록을 파일로 내려받습니다", "envelope", "screen"],
      ["로그아웃", "log out", "내 계정의 로그아웃 단추로 갑니다", "", ""],
      ["가계부 어떻게 써", "how do I use budget", "이 사용법 창을 엽니다", "help", ""]]],
    ["nav", "화면 열기 · 방금 기록", [
      ["가계부 열기", "open budget", "서비스 이름만 입력해도 그 화면을 엽니다", "nav", ""],
      ["방금 기록 지워", "undo", "바로 전에 남긴 기록을 삭제합니다", "undo", ""],
      ["방금 기록 수정", "edit last", "바로 전에 남긴 기록을 수정합니다", "undo", ""]]]
  ];
  function petName() { try { var p = JSON.parse(ls('pet.v1.check') || 'null'); return p && p.pets && p.pets[0] && p.pets[0].name ? String(p.pets[0].name).slice(0, 12) : ''; } catch (e) { return ''; } }
  function helpSheet(inp) {
    close();
    var en = /^\/en(\/|$)/.test(location.pathname), pn = petName();
    var ov = document.createElement('div'); ov.id = 'ds-qa-pick'; ov.className = 'help'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'ds-qa-pt');
    var h = '<div class="c"><button type="button" class="x" aria-label="닫기">×</button><h3 id="ds-qa-pt">한 줄 기록 사용법</h3><p class="q">이렇게 입력하면 알맞은 곳에 바로 기록합니다. 예를 누르면 입력칸에 넣어 드립니다. 금액·시각·요일은 바꿔 입력해도 됩니다.</p>';
    CMDS.forEach(function (g, gi) {
      h += '<details class="more"' + (gi === 0 ? ' open' : '') + '><summary>' + esc(g[1]) + ' <small>' + g[2].length + '</small></summary><div class="r">';
      g[2].forEach(function (r) { var ex = en ? r[1] : r[0]; if (pn) ex = ex.replace(en ? /\bBori\b/g : /보리/g, pn); h += '<button type="button" data-ex="' + esc(ex) + '"><b>' + esc(ex) + '</b><small>' + esc(r[2]) + '</small></button>'; });
      h += '</div></details>';
    });
    h += '<p class="q" style="margin-top:12px">어디로 갈지 확실하지 않으면 기록하기 전에 선택하게 해 드립니다.</p></div>';
    ov.innerHTML = h; document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || (e.target.closest && e.target.closest('.x'))) return close();
      var b = e.target.closest && e.target.closest('[data-ex]'); if (b) { close(); inp.value = b.getAttribute('data-ex'); preview(inp.value); try { inp.focus(); } catch (x) {} }
    });
    setTimeout(function () { var x = ov.querySelector('.x'); if (x) try { x.focus(); } catch (e) {} }, 30);
  }
  /* ---------- 8) 사진 한 장으로 적기 · 말로 적기 (v3.49.0, 2026-11-16 대표 지시) ----------
     · 사진: 기기 안에서 글자를 읽어(datasmith-ocr.js, 서버로 보내지 않음) 영수증·사료 봉투·청첩장·부고를 알아보고 어디에 적을지 고르게 합니다. 저장은 이용자가 누릅니다.
     · 말: 브라우저의 음성 인식 기능으로 말을 글자로 바꿔 입력칸에 넣습니다. 자동으로 저장하지 않고, 「적기」는 이용자가 누릅니다. 지원하지 않는 브라우저에서는 버튼을 숨깁니다. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null, rec = null;
  /* 가록 앱 안(아이폰 WKWebView)은 웹 음성 인식이 보이기만 하고 돌지 않음 — 앱 자체 음성 기능(GalogSpeech, 다음 빌드)이 있을 때만 마이크를 보임(2026-11-27) */
  function micOk() { var C = window.Capacitor, nat = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.GalogSpeech; if (/GalogApp\//.test(navigator.userAgent || '')) return !!nat; return !!SR || !!nat; }
  function md2(d) { return (+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일'; }
  function aheadDate(s) {   /* 청첩장·부고의 날짜(앞날도 됨)와 시각 */
    var now = new Date(), y = now.getFullYear(), m, mo, d, yy = null;
    if ((m = s.match(/(20\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/))) { yy = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/))) { mo = +m[1]; d = +m[2]; }
    else return null;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(yy || y, mo - 1, d);
    if (!yy && dt < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)) dt = new Date(y + 1, mo - 1, d);
    var tm = null, t1 = s.match(/(오전|오후|낮|저녁)?\s*(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(반))?/), t2 = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (t1) { var h = +t1[2]; if (/오후|저녁/.test(t1[1] || '') && h < 12) h += 12; if (!t1[1] && h >= 1 && h <= 7) h += 12; if (h <= 23) tm = String(h).padStart(2, '0') + ':' + String(t1[4] ? 30 : +(t1[3] || 0)).padStart(2, '0'); }
    else if (t2) tm = t2[1].padStart(2, '0') + ':' + t2[2];
    return { day: ymd(dt), time: tm };
  }
  function fromPhoto(text) {
    var O = window.DS_OCR, s = String(text || '').replace(/\s+/g, ' '), L = [];
    if (!O || s.replace(/\s/g, '').length < 4) return null;
    /* 카드 승인 문자·알림 캡처(v3.50.1, 대표 제보): 글자 읽기가 한글 사이에 띄어쓰기를 넣으므로 붙인 뒤, 붙여 넣은 문자와 같은 방식으로 건마다 읽습니다(누적 금액·카드 번호·이름은 쓰지 않음) */
    var tj = String(text || '').replace(/([가-힣*])[ \t]+(?=[가-힣*])/g, '$1').replace(/([가-힣])[ \t]+(?=[가-힣])/g, '$1');
    var cs = cardSms(tj);
    if (cs.length) { var rc = classify(tj); if (rc && rc.list.length) { rc.q = '사진에서 읽은 카드 승인 ' + cs.length + '건' + (cs.length > 1 ? ' — 하나씩 고르면 가계부 칸을 채웁니다' : ''); rc.ambiguous = true; return rc; } }
    var env = /청첩|결혼식|예식|신랑|신부|부고|발인|빈소|장례|돌잔치|고희|칠순|팔순/.test(s);
    var pf = O.petFood(text) || {}, food = !env && /사료|급여량|조단백|조지방|kcal/i.test(s) && (/사료|급여/.test(s) || pf.totalKcal);
    var amt = O.money(text), dt = O.date(text), vd = String(O.vendor(text) || "").replace(/([가-힣])\s+(?=[가-힣])/g, "$1") || null;
    if (env) {
      var k = /부고|발인|빈소|장례/.test(s) ? '장례식' : /돌잔치/.test(s) ? '돌잔치' : /고희|칠순|팔순/.test(s) ? '생신 잔치' : '결혼식', fd = aheadDate(s);
      if (fd) L.push({ svc: 'cal', act: 'event', day: fd.day, at_time: fd.time, title: k, t: k, conf: 2, label: md2(fd.day) + (fd.time ? ' ' + fd.time : '') + ' 「' + k + '」 일정 — 사진에서 읽음' });
      L.push({ svc: 'envelope', act: 'recout', amt: 0, who: '', date: fd ? fd.day : null, t: k, conf: fd ? 1 : 2, label: '보낸 경조사비 기록 — ' + k + (fd ? ' · ' + md2(fd.day) : '') + ' · 이름과 금액은 직접 적습니다' });
    }
    if (food) {
      var fnm = String(pf.name || '').slice(0, 30);
      L.push({ svc: 'pet', act: 'food', pet: '', num: '', unit: '', t: (fnm ? fnm + ' ' : '') + '사료', conf: 2, label: '반려동물 · 급여 기록' + (fnm ? ' — ' + fnm : '') });
    }
    if (amt && !food && !env) {
      var cat = /동물병원|애견|펫|사료|반려/.test(s) ? 'pet' : ((catHit(s)) || ['etc'])[0];
      var mm = (vd || '영수증').slice(0, 40);
      L.push({ svc: 'asset', act: 'expense', amt: amt, cat: cat, memo: mm, date: dt, t: mm + ' ' + amt + '원', conf: 2, label: '지출 ' + amt.toLocaleString('ko-KR') + '원' + (vd ? ' · ' + vd : '') + (dt ? ' · ' + md2(dt) : '') + ' — 가계부 칸을 채웁니다' });
      var ac = H().access || {};
      if (ac.business === true) L.push({ svc: 'business', act: 'expense', amt: amt, memo: mm, date: dt, auto: false, t: mm + ' 비용 ' + amt + '원', conf: 1, label: '사업 비용 ' + amt.toLocaleString('ko-KR') + '원' + (vd ? ' · ' + vd : '') + ' — 매출·손익 칸을 채웁니다' });
    }
    if (!L.length) return null;
    var sum = L[0].label.replace(/ — .*$/, '');
    L.push({ svc: 'memo', act: 'memo', conf: 0, body: s.slice(0, 300), t: s.slice(0, 300), label: '읽은 글자를 오늘 캘린더에 메모로 남기기' });
    return { top: L[0], list: L, ambiguous: true, fixed: [], q: '사진에서 읽은 내용: ' + sum };
  }
  function ocrLib() {
    if (window.DS_OCR) return Promise.resolve(window.DS_OCR);
    return new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = '/datasmith-ocr.js?v=3.49.0'; sc.onload = function () { window.DS_OCR ? ok(window.DS_OCR) : no(); }; sc.onerror = no; document.head.appendChild(sc); });
  }
  function photo() {
    if (busy) return;
    ocrLib().then(function (O) {
      O.pick(function (t) {
        var r = fromPhoto(t);
        if (!r) { say('사진에서 기록할 내용을 찾지 못했습니다. 글자가 잘 보이게 다시 찍거나 한 줄로 입력해 주시길 바랍니다.'); return; }
        say(base()); choose(r);
      }, function (st, p) {
        if (st === 'reading') say('<span class="ds-qa-spin" aria-hidden="true"></span>사진 속 글자를 이 기기에서 읽는 중입니다' + (p ? ' ' + Math.round(p * 100) + '%' : ''));
        else if (st === 'fail') say('사진을 읽지 못했습니다. 다른 사진으로 다시 해 주시길 바랍니다.');
      });
    }, function () { say('사진 읽기를 준비하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
  }
  function micStop() { try { if (rec) rec.stop(); } catch (e) {} }
  /* 말로 적기(2026-11-18 대표 「음성이 제대로 작동을 안 함」 — 고침):
     · 안드로이드 크롬은 말하는 동안 「지금까지 들은 말 전체」를 조각마다 다시 보내 줘서, 조각을 이어 붙이면 같은 말이 여러 번 겹쳤습니다 → 그 경우 가장 긴 조각 하나만 씁니다.
     · 아무 말도 못 듣고 조용히 끝나면 「듣고 있습니다」가 그대로 남았습니다 → 끝난 까닭을 알려 줍니다.
     · 말이 끝났는데도 계속 듣고 있는 기기가 있어, 말이 멈추고 2초가 지나거나 10초 동안 아무 말이 없으면 스스로 멈춥니다.
     · 안 되는 까닭(마이크 권한 · 마이크 없음 · 인터넷 · 이 화면에서 못 씀)을 나눠서 알려 줍니다. 말소리는 지금처럼 가록 가 받거나 저장하지 않습니다. */
  function micText(e) {
    var parts = [], i;
    for (i = 0; i < e.results.length; i++) parts.push(String(e.results[i][0].transcript || '').trim());
    parts = parts.filter(Boolean); if (!parts.length) return '';
    var longest = parts.reduce(function (a, b) { return b.length >= a.length ? b : a; }, '');
    var cumulative = parts.length > 1 && parts.every(function (x) { return longest.indexOf(x) === 0 || x === longest; });
    return (cumulative ? longest : parts.join(' ')).replace(/\s+/g, ' ').replace(/[.。!?]+$/, '').trim();   /* 음성 인식이 끝에 붙이는 마침표는 뺍니다 */
  }
  function mic(btn, inp) {
    if (rec) return micStop();
    if (!ls('ds.qa.mic')) { say('말로 기록는 이 브라우저의 음성 인식 기능으로 말을 글자로 바꿉니다. 가록은 말소리를 받거나 저장하지 않으며, 음성 인식은 브라우저 제공자의 방식에 따라 처리됩니다. <button type="button" class="ds-qa-how" data-mic-ok="1">알겠습니다, 시작하기</button>'); return; }
    try { rec = new SR(); } catch (e) { rec = null; say('이 브라우저에서는 말로 기록를 쓸 수 없습니다.'); return; }
    rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    var got = '', failed = false, tQuiet = null, tIdle = null, me = rec;
    function stopSoon(ms) { clearTimeout(tQuiet); tQuiet = setTimeout(function () { try { me.stop(); } catch (x) {} }, ms); }
    rec.onresult = function (e) { var t = micText(e); if (t) { got = t; inp.value = got.slice(0, 400); } clearTimeout(tIdle); stopSoon(2000); };
    rec.onerror = function (e) {
      var c = e && e.error; if (c === 'aborted') return; failed = true;
      say(c === 'not-allowed' ? '마이크를 쓸 수 없습니다. 브라우저 설정에서 이 사이트의 마이크를 허용해 주시길 바랍니다.'
        : c === 'service-not-allowed' ? '이 화면에서는 말로 기록를 쓸 수 없습니다. 기기의 음성 인식(받아쓰기) 설정을 켜거나, 브라우저에서 직접 열어 다시 해 보시길 바랍니다.'
        : c === 'audio-capture' ? '마이크를 찾지 못했습니다. 마이크가 연결되어 있는지 확인해 주시길 바랍니다.'
        : c === 'network' ? '음성 인식에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 눌러 주시길 바랍니다.'
        : c === 'no-speech' ? '말소리가 들리지 않았습니다. 다시 눌러 말씀해 주시길 바랍니다.'
        : '말을 알아듣지 못했습니다. 다시 해 주시길 바랍니다.');
    };
    rec.onend = function () {
      clearTimeout(tQuiet); clearTimeout(tIdle); if (rec === me) rec = null;
      btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('on');
      if (got) { preview(inp.value); try { inp.focus(); } catch (x) {} }
      else if (!failed) say('말소리가 들리지 않았습니다. 다시 눌러 말씀해 주시길 바랍니다.');
    };
    try { rec.start(); btn.setAttribute('aria-pressed', 'true'); btn.classList.add('on'); say('듣고 있습니다. 말을 마치면 저절로 멈추고, 입력칸을 확인한 뒤 「기록」을 누르시길 바랍니다.'); tIdle = setTimeout(function () { try { me.stop(); } catch (x) {} }, 10000); }
    catch (e) { rec = null; say('말로 기록를 시작하지 못했습니다. 다시 눌러 주시길 바랍니다.'); }
  }
  var IC_MIC = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var IC_CAM = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

  /* ---------- 9) 처음 5분 · 첫 기록 축하 · 첫 7일 도전 (v3.51.0, 2026-11-16 대표 지시 — 이탈 분석: 가입자 3/11 은 기록을 한 번도 안 함, 6/8 은 하루만 씀) ----------
     · 기록이 하나도 없는 계정: 입력칸 아래에 「첫 기록을 하나 남겨 보시길 바랍니다」 + 관심 서비스 예시(누르면 입력칸에 넣음, 저장은 「적기」).
     · 첫 기록이 생긴 뒤 처음 홈에 오면 한 번: 축하 + 「내일 한 줄 더」 + 「첫 7일 도전 시작」(ds_chal_join any7). 이 기기에만 기억(ds.qa.first). */
  var FIRST_EX = { asset: '점심 9,000원', pet: '산책 30분', envelope: '축의금 5만원', business: '오늘 매출 10만원' };   /* 이력서 · 스포츠 예시는 뺌(2026-11-19 대표 「종료 예정 서비스는 지워야지」) */
  function evt(n) { try { window.dispatchEvent(new CustomEvent('ds:evt', { detail: { name: n } })); } catch (e) {} }
  function firstRun(tries) {
    tries = tries || 0;
    var st = ls('ds.qa.first'); if (st === 'done') return;
    var h = H(); if (!h.sb || !h.uid) { if (tries < 20) setTimeout(function () { firstRun(tries + 1); }, 500); return; }
    Promise.resolve(h.sb.from('ds_engage_days').select('day').limit(1)).then(function (r) {
      if (!r || r.error) return;
      var has = (r.data || []).length > 0;
      if (!has) return firstCard();
      if (st === 'shown') return celebrate();   /* 처음 안내를 본 사람이 첫 기록을 남김 */
      ls('ds.qa.first', 'done');                /* 이미 쓰던 사람 — 아무것도 띄우지 않음 */
    }).catch(function () {});
  }
  function slot(id) {
    var o = document.getElementById(id); if (o) return o;
    var m = document.getElementById('ds-qa-msg'); if (!m) return null;
    o = document.createElement('div'); o.id = id; o.setAttribute('data-ds-new', '2026-11-16'); m.parentNode.insertBefore(o, m.nextSibling); return o;
  }
  function firstCard() {
    var el = slot('ds-qa-first'); if (!el) return; ls('ds.qa.first', 'shown');
    var ints = []; try { ints = JSON.parse(localStorage.getItem('ds.interests') || '[]') || []; } catch (e) {}
    var keys = ['asset', 'pet', 'envelope', 'business'].filter(function (k) { return !ints.length || ints.indexOf(k) >= 0; }); if (!keys.length) keys = ['asset', 'pet']; keys = keys.slice(0, 4);
    el.className = 'ds-qa-fc';
    el.innerHTML = '<b>첫 기록을 하나 남겨 보시길 바랍니다</b><span>아래 예시를 누르면 입력칸에 넣어 드립니다. 내 기록에 맞게 고친 뒤 「기록」을 누르시면 됩니다.</span><div>'
      + keys.map(function (k) { return '<button type="button" data-ex="' + FIRST_EX[k] + '">' + FIRST_EX[k] + '</button>'; }).join('') + '</div>';
  }
  function celebrate() {
    var el = slot('ds-qa-first'); if (!el) return; ls('ds.qa.first', 'done'); evt('first_record');
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent || ''), sa = /GalogApp\//.test(navigator.userAgent || ''); try { sa = sa || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    el.className = 'ds-qa-fc';
    el.innerHTML = '<b>첫 기록을 남겼습니다</b><span>내일도 한 줄 남기면 이틀 동안의 기록이 이어집니다.'   /* 기록 챌린지 · 보상은 2026-11-19 에 걷어냄 — 「첫 7일 도전」 안내 · 단추를 뺌(2026-11-21 점검) */
      + (ios && !sa ? ' 아이폰은 사파리의 공유 단추에서 「홈 화면에 추가」를 하면 알림을 받을 수 있습니다.' : '') + '</span>'
      + '<div><button type="button" class="pri" data-fc-x="1">확인</button></div>';
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var c7 = e.target.closest('#ds-qa-first [data-c7]');
    if (c7) {
      c7.disabled = true;
      Promise.resolve(H().sb.rpc('ds_chal_join', { p_key: 'any7' })).then(function (r) {
        var d = r && r.data, el = document.getElementById('ds-qa-first');
        if (d && (d.ok || d.why === 'on')) { evt('chal7_start'); if (el) el.innerHTML = '<b>첫 7일 도전을 시작했습니다</b><span>오늘부터 날을 셉니다. 진행은 아래 「기록 챌린지」에서 볼 수 있습니다.</span>'; setTimeout(function () { if (el) el.remove(); }, 6000); }
        else { c7.disabled = false; say('도전을 시작하지 못했습니다. 아래 「기록 챌린지」에서 다시 시도해 주시길 바랍니다.'); }
      }).catch(function () { c7.disabled = false; });
      return;
    }
    if (e.target.closest('#ds-qa-first [data-fc-x]')) { var el2 = document.getElementById('ds-qa-first'); if (el2) el2.remove(); return; }
    var ex = e.target.closest('#ds-qa-first [data-ex]');
    if (ex) { var inp = document.getElementById('ds-qa-in'); if (inp) { inp.value = ex.getAttribute('data-ex'); preview(inp.value); try { inp.focus(); inp.setSelectionRange(0, inp.value.length); } catch (x) {} } }
  });

  /* ---------- 10) 오늘의 기록 지도 (v3.51.0, 2026-11-16 대표 지시 — 머무는 시간·서비스 넘나들기, 「하나로 엮인 생태계」) ----------
     · 입력칸 아래 한 줄: 쓸 수 있는 서비스마다 오늘 기록했는지(채운 점) 보여 주고, 아직인 곳을 누르면 그 서비스로 갑니다.
     · 읽기만 합니다(ds_engage_days 의 오늘 날짜). 기록이 하나라도 생긴 뒤부터 보입니다. */
  var MAPK = [['asset', '가계부', 'asset'], ['pet', '다이어리', 'pet'], ['cv', '이력서', 'cv'], ['workout', '스포츠', 'workout'], ['envelope', '경조사', 'cnc'], ['business', '매출·손익', 'business'], ['project', '계획서', 'project'], ['cal', '캘린더', 'cal'], ['memo', '메모지', 'memo'], ['community', '커뮤니티', 'community']];   /* 캘린더·메모지(2026-11-16 대표 지시): 모든 회원, 오늘 만들거나 고친 일정·메모가 있으면 「기록함」 */
  function todayMap(tries) {
    /* 처음 들어올 때(2026-11-17 대표 지적 「최초 들어갈 때도 버튼 보이게」): 로그인 정보가 늦게 오면 기다렸다가 다시 그립니다 */
    var h = H(); if (!h.sb || !h.uid || !h.access) { tries = (tries || 0) + 1; if (tries < 60) setTimeout(function () { todayMap(tries); }, 400); return; }
    var d = new Date(), td = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    /* 계획(2026-11-16): 플랜과 관계없이 모든 회원 · 한국어판만. 오늘 고치거나 만든 계획 항목이 있으면 「기록함」(읽기만) */
    var ko = true, t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
    var pj = ko ? Promise.all([h.sb.from('ds_proj_items').select('id', { count: 'exact', head: true }).gte('updated_at', t0), h.sb.from('ds_proj').select('id', { count: 'exact', head: true }).gte('updated_at', t0)]).catch(function () { return null; }) : Promise.resolve(null);
    var ck = function (kd) { return h.sb.from('ds_calendar_items').select('id', { count: 'exact', head: true }).eq('user_id', h.uid).eq('kind', kd).gte('updated_at', t0).then(function (r) { return r && !r.error && r.count > 0; }, function () { return false; }); };
    Promise.all([h.sb.from('ds_engage_days').select('service').eq('day', td), h.sb.from('ds_engage_days').select('day').limit(1), pj, ck('event'), ck('memo')]).then(function (a) {
      if (!a[0] || a[0].error) return;   /* 아직 기록이 한 번도 없어도 서비스 단추는 보여 줍니다 */
      var on = {}; (a[0].data || []).forEach(function (x) { on[x.service] = 1; });
      if (a[2] && a[2].some(function (r) { return r && !r.error && r.count > 0; })) on.project = 1;
      if (a[3]) on.cal = 1; if (a[4]) on.memo = 1; if (0 && ls('ds.cm.day') === td) on.community = 1;   /* 커뮤니티: 오늘 이 기기에서 글·댓글을 올렸으면 */
      var acc = h.access || {}, L = MAPK.filter(function (k) { if (k[0] === 'memo' || k[0] === 'cv' || k[0] === 'workout' || k[0] === 'community' || k[0] === 'project' || k[0] === 'business' || k[0] === 'envelope' || k[0] === 'cal') return false;   /* 2026-11-19: 메모지 화면 · 커뮤니티를 걷어냄 */
        return (k[0] === 'project' || k[0] === 'cal' || k[0] === 'memo') ? ko : acc[k[0]] === true; }); if (L.length < 2) return;
      var n = L.filter(function (k) { return on[k[2]]; }).length, urls = h.urls || {};
      var el = document.getElementById('ds-qa-map');
      if (!el) { var m = document.getElementById('ds-qa-first') || document.getElementById('ds-qa-msg'); if (!m) return; el = document.createElement('nav'); el.id = 'ds-qa-map'; el.setAttribute('aria-label', '오늘의 기록 지도'); el.setAttribute('data-ds-new', '2026-11-16'); m.parentNode.insertBefore(el, m.nextSibling); }
      el.innerHTML = '<span class="t">오늘 ' + (n ? n + '곳에 기록했습니다' : '아직 기록이 없습니다') + '</span>' + L.map(function (k) {
        var u = k[0] === 'cal' ? '/?cal=1' : k[0] === 'memo' ? '/?cal=1' : (urls[k[0]] || ('/' + k[0] + '/'));
        return on[k[2]] ? '<a class="c on" href="' + u + '" style="--c:var(--ds-c-' + k[0] + ')" aria-label="' + k[1] + ' 열기 — 오늘 기록함"><i aria-hidden="true"></i>' + k[1] + '</a>'
          : '<a class="c" href="' + u + '" style="--c:var(--ds-c-' + k[0] + ')" aria-label="' + k[1] + ' 열기 — 오늘 아직 기록 안 함"><i aria-hidden="true"></i>' + k[1] + '</a>';
      }).join('');
    }).catch(function () {});
  }
  window.addEventListener('ds:write', function () { setTimeout(todayMap, 1200); });

  var MNT = null;
  /* 예시 칩: 홈(가계부 「홈」 — data-ex="mix")은 가계부 · 반려동물 · 태아 · 영유아를 섞어서 */
  function exList(sl, onCare) { return (sl && sl.getAttribute('data-ex') === 'mix') ? ['점심 9,000', '밥 40g', '분유 120'] : onCare ? ['밥 40g', '물 200ml', '대변'] : ['점심 9,000', '밥 40g', '분유 120']; }
  function exSync(sl) {
    try { var ex = MNT && MNT[0] && MNT[0].querySelector('.ex'); if (!ex) return; var want = exList(sl, false).join('|'), now = [].map.call(ex.querySelectorAll('[data-qa-ex]'), function (b) { return b.getAttribute('data-qa-ex'); }).join('|');
      if (want === now || /^\/(pet|care)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
      [].forEach.call(ex.querySelectorAll('[data-qa-ex]'), function (b) { b.remove(); });
      ex.insertAdjacentHTML('afterbegin', exList(sl, false).map(function (x) { return '<button type="button" data-qa-ex="' + x + '">' + x + '</button>'; }).join(''));
      var i0 = MNT[1] && MNT[1].querySelector('#ds-qa-in'); if (i0) i0.setAttribute('placeholder', '예: ' + exList(sl, false)[0]); } catch (e) {}
  }
  function mount() {
    /* 가계부 · 다이어리 첫 화면의 자리(#ds-qa-slot)가 있으면 거기에, 없으면 예전처럼 홈 소개 글 아래에 둡니다. 화면이 다시 그려져도 같은 입력칸을 그 자리로 옮겨 씁니다 */
    var slot = document.getElementById('ds-qa-slot');
    if (slot && MNT) { if (!slot.contains(MNT[1])) MNT.forEach(function (e) { slot.appendChild(e); }); exSync(slot); return true; }   /* 다시 그려진 자리에 같은 입력칸(적던 글 그대로)을 옮김 */
    var lede = slot || document.getElementById('os-lede'); if (!lede) return false;
    var old = document.getElementById('ds-qa'), oldMsg = document.getElementById('ds-qa-msg');
    if (old && old.getAttribute('data-v') === '2') {
      if (slot && !slot.contains(old)) ['ds-qa-head', 'ds-qa', 'ds-qa-msg', 'ds-qa-demo'].forEach(function (id) { var e = document.getElementById(id); if (e) slot.appendChild(e); });
      return true;
    }
    if (!document.getElementById('ds-qa2-css')) {
      var st = document.createElement('style'); st.id = 'ds-qa2-css';
      st.textContent = '.os-hero-l{min-width:0}#ds-qa{display:flex;align-items:center;gap:4px;width:100%;box-sizing:border-box;max-width:min(560px,calc(100vw - 32px));margin:16px 0 4px;padding:6px;border-radius:20px;border:2px solid var(--u-acc,var(--gold,#C3B4F2));background:var(--u-surf,var(--coal,#141416));box-shadow:0 0 0 6px var(--u-soft,rgba(195,180,242,.14));transition:box-shadow .2s}#ds-qa:focus-within{box-shadow:0 0 0 8px var(--u-soft2,var(--u-soft,rgba(195,180,242,.22)))}#ds-qa input{flex:1;min-width:0;min-height:52px;padding:0 10px 0 12px;border:0;border-radius:14px;background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-size:17px;font-weight:600}#ds-qa input::placeholder{color:var(--u-mid,var(--mid,#8E8D8A));font-weight:500}#ds-qa input:focus{outline:none}#ds-qa input:focus-visible{outline:none}#ds-qa button{flex:none;min-width:76px;min-height:52px;padding:0 18px;border-radius:15px;border:0;background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#141416));font:inherit;font-size:16px;font-weight:800;cursor:pointer}#ds-qa button:focus-visible{outline:2px solid var(--u-ink,var(--white,#F3F1EC));outline-offset:2px}#ds-qa button:disabled{opacity:.7;cursor:progress}#ds-qa button.ic{min-width:44px;width:44px;min-height:44px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:12px;background:transparent;color:var(--u-ink2,var(--u-ink,var(--white,#F3F1EC)))}#ds-qa button.ic:hover{background:var(--u-soft,rgba(195,180,242,.14))}#ds-qa button.ic.on{background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#141416));animation:dsQaPulse 1.2s ease-in-out infinite}@keyframes dsQaPulse{50%{opacity:.65}}'
        + '.ds-qa-fc{max-width:min(520px,calc(100vw - 32px));margin:4px 0 10px;padding:14px 16px;border-radius:16px;border:1px dashed var(--u-acc,var(--os-accent,var(--gold,#C3B4F2)));display:flex;flex-direction:column;gap:6px}.ds-qa-fc b{font-size:15px}.ds-qa-fc span{font-size:12.5px;line-height:1.6;color:var(--u-mid,var(--mid,#8E8D8A))}.ds-qa-fc div{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}.ds-qa-fc button{min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-size:13px;cursor:pointer}.ds-qa-fc button.pri{background:var(--u-acc,var(--os-accent,#C3B4F2));border-color:transparent;color:var(--u-on,var(--goldink,#141416));font-weight:700}'
        + ':root{--ds-c-asset:#8FBFE3;--ds-c-pet:#7FD1B9;--ds-c-cv:#C0CE7A;--ds-c-workout:#F0A58F;--ds-c-envelope:#D79AAE;--ds-c-business:#E8B04B;--ds-c-project:#9AA6F2;--ds-c-cal:#62D2E6;--ds-c-memo:#E9D98A;--ds-c-community:#E68AD8}html[data-ds-theme="light"]{--ds-c-asset:#2F6E9E;--ds-c-pet:#23806A;--ds-c-cv:#66731F;--ds-c-workout:#B4553A;--ds-c-envelope:#94506A;--ds-c-business:#8A6413;--ds-c-project:#3B4699;--ds-c-cal:#1E7F8F;--ds-c-memo:#8A7A1E;--ds-c-community:#9C3D8C}'
        + '#ds-qa-map{display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:min(520px,calc(100vw - 32px));margin:2px 0 10px}#ds-qa-map .t{font-size:12px;color:var(--u-mid,var(--mid,#8E8D8A));margin-right:4px}#ds-qa-map .c{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));font-size:12px;color:var(--u-mid,var(--mid,#8E8D8A));text-decoration:none}#ds-qa-map .c i{width:8px;height:8px;border-radius:50%;border:1.5px solid var(--c)}#ds-qa-map .c.on{color:var(--u-ink,var(--white,#F3F1EC));border-color:var(--c)}#ds-qa-map .c.on i{background:var(--c)}'
        + '#ds-qa [data-ds-new-on="1"]::before{right:50%;transform:translateX(50%);top:-12px}#ds-qa-map[data-ds-new-on="1"]::before{position:static;order:9;transform:none;box-shadow:none}@media (max-width:380px){#ds-qa{gap:2px;padding:5px}#ds-qa input{font-size:16px;padding:0 6px 0 8px}#ds-qa button[type=submit]{min-width:60px;padding:0 12px}#ds-qa button.ic{min-width:40px;width:40px}}'
        + '#ds-qa-msg{font-size:13px;line-height:1.5;color:var(--u-mid,var(--mid,#8E8D8A));margin:6px 2px 0;min-height:1.5em;display:flow-root}#ds-qa-msg a{color:inherit}#ds-qa-msg b{color:var(--u-ink,var(--white,#F3F1EC))}#ds-qa-msg .fx,#ds-qa-pick .fx{color:var(--u-acc,var(--gold,#C3B4F2))}#ds-qa-msg .lk,#ds-qa-pick .lk{display:inline-block;font-size:11px;font-weight:600;line-height:1;padding:4px 7px;border-radius:999px;border:1px solid currentColor;opacity:.85;vertical-align:1px;margin-left:4px;white-space:nowrap}#ds-qa-msg .ds-qa-lkb{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:4px}#ds-qa-msg .ds-qa-lkb .ds-qa-how{min-height:40px;padding:8px 2px;margin:0}'
        + '#ds-qa-msg:has(> .ds-qa-how){display:flex;align-items:center;justify-content:space-between;gap:8px}.ds-qa-how{flex:none}.ds-qa-how,.ds-qa-undo{display:inline-flex;align-items:center;border:1px solid var(--u-soft2,transparent);background:var(--u-soft,transparent);border-radius:999px;padding:4px 12px;margin:2px 0;font:inherit;font-size:13px;font-weight:700;color:var(--u-acc,var(--u-ink,#F3F1EC));text-decoration:none;cursor:pointer;vertical-align:middle}'
        + '.ds-qa-spin{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px;border-radius:50%;border:2px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));border-top-color:var(--u-acc,var(--gold,#C3B4F2));animation:dsQaSpin .8s linear infinite}@keyframes dsQaSpin{to{transform:rotate(360deg)}}'
        + '#ds-qa-demo{max-width:520px;margin:8px 0 2px;padding:14px;border-radius:16px;border:1.5px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:var(--u-surf,var(--coal,#141416))}#ds-qa-demo[hidden]{display:none}'
        + '#ds-qa-demo .mk{display:flex;align-items:center;gap:8px;min-height:42px;padding:0 12px;border-radius:12px;border:1.5px solid var(--u-acc,var(--gold,#C3B4F2));font-size:15px;color:var(--u-ink,var(--white,#F3F1EC))}#ds-qa-demo .mk .ty::after{content:"";display:inline-block;width:2px;height:1.1em;margin-left:2px;vertical-align:-3px;background:var(--u-acc,var(--gold,#C3B4F2));animation:dsQaBlink 1s steps(1) infinite}@keyframes dsQaBlink{50%{opacity:0}}'
        + '#ds-qa-demo .to{display:block;margin:8px 2px 0;font-size:14px;font-weight:700;color:var(--u-acc,var(--gold,#C3B4F2));opacity:0;transform:translateY(-4px);transition:opacity .25s,transform .25s;min-height:1.4em}#ds-qa-demo .to::before{content:"→ "}#ds-qa-demo .to.on{opacity:1;transform:none}'
        + '#ds-qa-demo p{margin:10px 2px 6px;font-size:12.5px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-demo .ls{display:grid;grid-template-columns:1fr 1fr;gap:6px}#ds-qa-demo .ls button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:48px;padding:8px 10px;border-radius:12px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;text-align:left;cursor:pointer}#ds-qa-demo .ls b{font-size:13.5px}#ds-qa-demo .ls span{font-size:11.5px;color:var(--u-mid,var(--mid,#8E8D8A));line-height:1.35}'
        + '#ds-qa-demo .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;font-weight:800;color:var(--u-ink,var(--white,#F3F1EC))}#ds-qa-demo .hd button{min-width:44px;min-height:36px;border:0;background:none;color:var(--u-mid,var(--mid,#8E8D8A));font-size:20px;cursor:pointer}'
        + '#ds-qa-pick{position:fixed;inset:0;z-index:2147482600;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45)}#ds-qa-pick .c{position:relative;width:100%;max-width:480px;max-height:86vh;overflow:auto;padding:22px 18px calc(18px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;background:var(--u-surf,var(--coal,#141416));color:var(--u-ink,var(--white,#F3F1EC))}'
        + '@media (min-width:620px){#ds-qa-pick{align-items:center}#ds-qa-pick .c{border-radius:20px}}#ds-qa-pick h3{margin:0 36px 6px 0;font-size:17px;line-height:1.4}#ds-qa-pick .q{margin:0 0 4px;font-size:13.5px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-pick .fx{margin:0 0 4px;font-size:12.5px}'
        + '#ds-qa-pick .x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;background:none;color:var(--u-mid,var(--mid,#8E8D8A));font-size:24px;cursor:pointer}#ds-qa-pick .r{display:flex;flex-direction:column;gap:8px;margin-top:12px}'
        + '#ds-qa-pick .r button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:56px;padding:10px 14px;border-radius:14px;border:1.5px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;text-align:left;cursor:pointer}#ds-qa-pick .r button b{font-size:15px}#ds-qa-pick .r button small{font-size:12.5px;color:var(--u-mid,var(--mid,#8E8D8A));line-height:1.4}'
        + '#ds-qa-pick .r button.pri{border-color:var(--u-acc,var(--gold,#C3B4F2));background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#141416))}#ds-qa-pick .r button.pri small{color:inherit;opacity:.8}'
        + '#ds-qa-pick .more{margin-top:12px}#ds-qa-pick .more summary{min-height:40px;display:flex;align-items:center;font-size:13.5px;font-weight:700;color:var(--u-mid,var(--mid,#8E8D8A));cursor:pointer}#ds-qa-pick .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}#ds-qa-pick .g button{min-height:44px;border-radius:12px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-weight:700;cursor:pointer}#ds-qa-pick .sg{margin-top:14px;padding-top:12px;border-top:1px solid var(--u-hair,var(--hair,rgba(127,127,127,.2)))}#ds-qa-pick .sgb{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;border:1px dashed var(--u-hair2,var(--hair2,rgba(127,127,127,.4)));background:none;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-weight:700;cursor:pointer}'
        + '#ds-qa-pick .sgf{margin-top:10px;display:grid;gap:8px}#ds-qa-pick .sgf label{font-size:13px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-pick .sgf textarea{width:100%;box-sizing:border-box;min-height:84px;padding:10px 12px;border-radius:12px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.4)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-size:15px;resize:vertical}#ds-qa-pick .sgr{display:flex;align-items:center;gap:8px}#ds-qa-pick .sgm{flex:1;font-size:12.5px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-pick .sgr button{min-height:44px;padding:0 18px;border-radius:12px;border:0;background:var(--u-acc,var(--os-accent,#C3B4F2));color:var(--u-on,#141416);font:inherit;font-weight:800;cursor:pointer}#ds-qa-pick .sgok{margin:0;font-size:14px;line-height:1.6}'
        + '#ds-qa button.ic b{font-size:19px;font-weight:800;line-height:1}#ds-qa-pick.help .more summary small{margin-left:6px;font-weight:600;opacity:.7}#ds-qa-pick.help .r{margin-top:6px}'
        + '#ds-qa-slot{margin:4px 0 14px;padding:16px;border-radius:20px;background:var(--u-soft,rgba(127,127,127,.08))}#ds-qa-slot #ds-qa,#ds-qa-slot #ds-qa-msg,#ds-qa-slot #ds-qa-demo{max-width:none;margin-left:0;margin-right:0}#ds-qa-slot #ds-qa{margin-top:10px}'
        /* 말로 적기 · ? 단추는 뺐습니다(2026-11-19 대표 지시 — 입력 칸이 좁아 예시 글이 잘림). 사용법은 아래 「사용법 보기」로. 입력 칸은 테두리 없이 남은 너비를 다 씁니다 */
        + '#ds-qa button.ic{display:none!important}#ds-qa #ds-qa-in{flex:1 1 auto!important;min-width:0!important;width:auto!important;border:0!important;background:transparent!important;box-shadow:none!important;outline:0}'
        + '#ds-qa-head{margin:0;display:flex;flex-direction:column;gap:3px}#ds-qa-head b{font-size:16px;font-weight:800;color:var(--u-ink,inherit)}#ds-qa-head span{font-size:13px;color:var(--u-ink2,var(--u-mid,inherit));line-height:1.5}#ds-qa-head .ex{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}#ds-qa-head .ex button{font:inherit;font-size:12.5px;min-height:32px;padding:0 12px;border-radius:999px;border:1px dashed var(--u-hair2,rgba(127,127,127,.4));background:transparent;color:var(--u-ink2,inherit);cursor:pointer}'
        + '@media (prefers-reduced-motion:reduce){#ds-qa button.ic.on,.ds-qa-spin,#ds-qa-demo .mk .ty::after{animation:none}#ds-qa-demo .to{transition:none}}';
      document.head.appendChild(st);
    }
    if (old) old.remove(); if (oldMsg) oldMsg.remove();
    var f = document.createElement('form'); f.id = 'ds-qa'; f.setAttribute('data-v', '2'); f.setAttribute('role', 'search'); f.setAttribute('aria-label', '한 줄로 바로 기록');
    f.innerHTML = '<input id="ds-qa-in" type="text" maxlength="400" autocomplete="off" enterkeyhint="done" placeholder="예: 산책 30분 · 분유 120 · 기저귀 대변" aria-label="한 줄로 바로 기록" aria-describedby="ds-qa-msg">'
      + ((micOk() || (window.DS_VOICE && DS_VOICE.can && DS_VOICE.can())) ? '<button type="button" class="ic" data-qa-mic="1" aria-pressed="false" aria-label="말로 기록" title="말로 기록">' + IC_MIC + '</button>' : '')
      + '<button type="button" class="ic" data-qa-help="1" aria-label="한 줄 기록 사용법" title="한 줄 기록 사용법" data-ds-new="2026-11-16"><b aria-hidden="true">?</b></button><button type="submit">기록</button>';   /* 사진으로 적기는 뺐습니다(2026-11-16 대표 지시 — 글자를 잘 읽지 못함). 말로 적기는 그대로 */
    var msg = document.createElement('p'); msg.id = 'ds-qa-msg'; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite'); msg.innerHTML = base();
    var dm = document.createElement('section'); dm.id = 'ds-qa-demo'; dm.hidden = true; dm.setAttribute('data-ds-new', '2026-11-15'); dm.setAttribute('aria-label', '한 줄로 바로 기록 사용법');
    dm.innerHTML = '<div class="hd"><span>이렇게 기록해 보시길 바랍니다</span><button type="button" class="cl" aria-label="사용법 닫기">×</button></div><div class="mk" aria-hidden="true"><span class="ty"></span></div><span class="to" aria-hidden="true"></span><p>누르면 입력칸에 넣어 드립니다. 애매하면 어디에 기록할지 묻고, 선택한 곳은 이 기기에 기억해 다음에는 바로 보냅니다.</p><div class="ls"></div><p class="mf"><button type="button" class="ds-qa-how" data-mem-clear="1">선택한 곳 기억 삭제</button></p>';
    if (slot) {
      var hd = document.createElement('p'); hd.id = 'ds-qa-head'; var onCare = /^\/pet(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''));   /* 서비스마다 그 서비스의 예시만(2026-11-19 대표 지시) */
      /* 예시는 누르면 입력 칸에 채워지는 칩(2026-11-23 대표 「UI 개선안 — 글은 줄이고」): 저장은 이용자가 「기록」을 눌러야 */
      hd.innerHTML = '<b>한 줄 기록</b><span class="ex" role="group" aria-label="예시 — 누르면 입력 칸에 채워집니다">' + exList(slot, onCare).map(function (x) { return '<button type="button" data-qa-ex="' + x + '">' + x + '</button>'; }).join('') + (onCare || !/^\/(?:ledger|semteo)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) ? '' : '<button type="button" class="gq-paste" data-qa-paste="1" aria-label="복사한 결제 · 입금 알림 붙여넣기"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/></svg>알림 붙여넣기</button>') + '</span>';
      hd.addEventListener('click', function (e) {
        /* 결제 · 입금 알림 붙여넣기(2026-11-25): 누를 때만 복사한 글을 읽음(아이폰은 「붙여넣기 허용」 창). 읽지 못하면 직접 붙여 넣는 창 */
        var pb = e.target.closest && e.target.closest('[data-qa-paste]');
        if (pb) { var go2 = function (t) { if (window.DS_LEDGER_PASTE) window.DS_LEDGER_PASTE(t || ''); };
          try { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(go2, function () { go2(''); }); else go2(''); } catch (eC) { go2(''); } return; }
        var b = e.target.closest && e.target.closest('[data-qa-ex]'); if (!b) return; var i0 = f.querySelector('#ds-qa-in'); if (!i0) return; i0.value = b.getAttribute('data-qa-ex'); try { preview(i0.value); } catch (eP) {} try { i0.focus(); } catch (eF) {} });   /* 2026-11-23 대표 「앱 출시 — 전문성 있는 말로」: 제목은 기능 이름 그대로 */
      var in0 = f.querySelector('#ds-qa-in'); if (in0) in0.setAttribute('placeholder', onCare ? '예: 밥 40g' : '예: 점심 9,000');
      slot.appendChild(hd); slot.appendChild(f); slot.appendChild(msg); slot.appendChild(dm); MNT = [hd, f, msg, dm];
      /* 간소한 검색창(2026-11-28): 칸을 누른 동안만 예시 · 붙여넣기 · 최근 기록을 펼침 — 자리(slot)가 다시 그려져도 문서에서 한 번만 봄 */
      if (!window.__dsQaOpenBound) { window.__dsQaOpenBound = 1;
        document.addEventListener('focusin', function (e) { var s0 = e.target.closest && e.target.closest('#ds-qa-slot'); if (s0 && e.target.id === 'ds-qa-in') s0.classList.add('qa-open'); });
        document.addEventListener('pointerdown', function (e) { var s0 = document.getElementById('ds-qa-slot'); if (s0 && s0.classList.contains('qa-open') && !s0.contains(e.target)) s0.classList.remove('qa-open'); }, true); }
    } else { lede.parentNode.insertBefore(dm, lede.nextSibling); lede.parentNode.insertBefore(msg, lede.nextSibling); lede.parentNode.insertBefore(f, lede.nextSibling); }
    var inp = f.querySelector('input'); HINP = inp;
    var orc = document.getElementById('ds-qa-recent'); if (orc) orc.remove();
    var rc = document.createElement('div'); rc.id = 'ds-qa-recent'; rc.hidden = true; rc.setAttribute('data-ds-new', '2026-11-19'); msg.parentNode.insertBefore(rc, msg.nextSibling); if (MNT && MNT.splice) MNT.splice(3, 0, rc);   /* 자리를 옮겨 붙일 때도 안내 글 바로 아래에 */
    if (!document.getElementById('ds-qa-rc-css')) { var rs = document.createElement('style'); rs.id = 'ds-qa-rc-css';
      rs.textContent = '#ds-qa-recent{display:flex;flex-direction:column;gap:6px;margin:10px 0 0;text-align:left}#ds-qa-recent[hidden]{display:none}#ds-qa-recent .lb{font-size:12.5px;font-weight:700;color:var(--u-mid)}#ds-qa-recent .cs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-bottom:2px}#ds-qa-recent .cs::-webkit-scrollbar{display:none}#ds-qa-recent button{flex:none;min-height:40px;max-width:220px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}#ds-qa-recent button.cl{border-color:transparent;background:none;color:var(--u-mid);font-size:12.5px;padding:0 8px}#ds-qa-recent .lh{display:flex;align-items:center;justify-content:space-between;gap:8px}#ds-qa-recent button.ed{min-height:32px;padding:0 12px;font-size:12.5px;font-weight:700;color:var(--u-acc);border-color:var(--u-hair2)}#ds-qa-recent .sub2{font-size:12.5px;color:var(--u-mid)}#ds-qa-recent .ch{flex:none;display:inline-flex;align-items:center;border:1px solid var(--u-hair2);border-radius:999px;background:var(--u-surf);padding-right:4px}#ds-qa-recent .ch button{border:0;background:none}#ds-qa-recent .ch button.x{min-width:36px;min-height:36px;padding:0;display:grid;place-items:center;color:var(--u-mid)}';
      document.head.appendChild(rs); }
    rc.addEventListener('click', function (e) {
      if (e.target.closest('[data-rc-clear]')) { var o = rcAll(); delete o[rcScope()]; ls(RCK, JSON.stringify(o)); RCE = false; rcPaint(); return; }
      if (e.target.closest('[data-rc-edit]')) { RCE = !RCE; rcPaint(); return; }
      var dl = e.target.closest('[data-rc-del]'); if (dl) { rcDel(dl.getAttribute('data-rc-del')); return; }
      var fx = e.target.closest('[data-rc-fix]'); if (fx) { var tf = fx.getAttribute('data-rc-fix'); rcDel(tf); inp.value = tf; preview(tf); say('수정한 뒤 「기록」을 누르시길 바랍니다'); try { inp.focus(); inp.setSelectionRange(tf.length, tf.length); } catch (er) {} return; }
      var b = e.target.closest('[data-rc]'); if (!b) return;
      inp.value = b.getAttribute('data-rc'); preview(inp.value); try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (er) {}
    });
    rcPaint();
    /* 자동 완성(2026-11-24 대표 지시 「지출만 입력해도 지출에 관한 갈 수 있는 말을 모두 추천」): 화면이 알려 준 바로 가기 말(window.DS_QA_SUG)과
       내 기록 이름 + 할 수 있는 일(「이어폰 환불」)을 입력한 글로 걸러 6개까지 보여 줌. 누르면 그 말로 바로 실행 — 창을 여는 것까지만이고 저장 · 삭제는 창에서 이용자가 누름 */
    var sg = document.createElement('div'); sg.id = 'ds-qa-sug'; sg.hidden = true; sg.setAttribute('role', 'listbox'); sg.setAttribute('aria-label', '추천'); sg.setAttribute('data-ds-new', '2026-11-24');
    f.parentNode.insertBefore(sg, f.nextSibling); if (MNT && MNT.splice) MNT.splice(MNT.indexOf(f) + 1, 0, sg);
    if (!document.getElementById('ds-qa-sug-css')) { var sgc = document.createElement('style'); sgc.id = 'ds-qa-sug-css';
      sgc.textContent = '#ds-qa-sug{display:flex;flex-direction:column;margin:8px 0 0;border:1px solid var(--u-hair2,rgba(0,0,0,.12));border-radius:14px;background:var(--u-surf,#fff);overflow:hidden;text-align:left}#ds-qa-sug[hidden]{display:none}#ds-qa-sug button{display:flex;align-items:baseline;gap:8px;width:100%;min-height:44px;padding:10px 14px;border:0;border-top:1px solid var(--u-hair,rgba(0,0,0,.08));background:transparent;color:var(--u-ink,#222);font:inherit;font-size:15px;text-align:left;cursor:pointer}#ds-qa-sug button:first-child{border-top:0}#ds-qa-sug button:active,#ds-qa-sug button:focus-visible{background:var(--u-soft,rgba(0,0,0,.05))}#ds-qa-sug b{font-weight:700;flex:none}#ds-qa-sug b mark{background:none;color:var(--u-acc,#A8432F)}#ds-qa-sug span{font-size:12.5px;color:var(--u-mid,#777);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
      document.head.appendChild(sgc); }
    function sugPaint() {
      var q = inp.value, L = sugList(q); if (!L.length) { sg.hidden = true; sg.innerHTML = ''; return; }
      var hl = function (c) { var t = esc(c), qq = esc(String(q).trim()); var i = qq ? t.indexOf(qq) : -1; return i < 0 ? t : t.slice(0, i) + '<mark>' + qq + '</mark>' + t.slice(i + qq.length); };
      sg.innerHTML = L.map(function (x) { return '<button type="button" role="option" data-sug="' + esc(x[0]) + '"><b>' + hl(x[0]) + '</b>' + (x[1] ? '<span>' + esc(x[1]) + '</span>' : '') + '</button>'; }).join('');
      sg.hidden = false;
    }
    sg.addEventListener('mousedown', function (e) { e.preventDefault(); });   /* 누르는 동안 입력 칸이 포커스를 잃어 목록이 사라지지 않게 */
    /* 화면이 바로 가기 말을 알려 준 곳(가계부)은 누르면 바로 실행(창 열기까지), 그 밖의 곳은 예시를 칸에 채우기만(저장은 「기록」을 눌러야) */
    sg.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-sug]'); if (!b) return; var t = b.getAttribute('data-sug'); sg.hidden = true; inp.value = t; clearTimeout(pt); if (window.DS_QA_SUG) go(t); else { preview(t); try { inp.focus(); inp.setSelectionRange(t.length, t.length); } catch (er) {} } });
    inp.addEventListener('blur', function () { setTimeout(function () { sg.hidden = true; }, 150); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') sg.hidden = true; if (e.key === 'ArrowDown' && !sg.hidden) { var b0 = sg.querySelector('button'); if (b0) { e.preventDefault(); b0.focus(); } } });
    sg.addEventListener('keydown', function (e) { var bs = [].slice.call(sg.querySelectorAll('button')), i = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown' && i < bs.length - 1) { e.preventDefault(); bs[i + 1].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? bs[i - 1] : inp).focus(); } else if (e.key === 'Escape') { sg.hidden = true; inp.focus(); } });
    f.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(pt); sg.hidden = true; go(inp.value); });
    inp.addEventListener('input', function () { clearTimeout(pt); pt = setTimeout(function () { if (!busy) { preview(inp.value); sugPaint(); } }, 180); });
    inp.addEventListener('focus', function () { if (!ls('ds.qa.tut') && !inp.closest('#ds-qa-slot')) demo(true); });   /* 간소한 검색창(2026-11-28)에서는 사용법을 저절로 펼치지 않음 — 칸을 누르면 예시 칩만, 사용법은 「사용법 보기」로 */
    f.addEventListener('click', function (e) {
      var mb = e.target.closest('[data-qa-mic]'); if (mb) { if (window.DS_VOICE && window.DS_VOICE.can()) { window.DS_VOICE.start(); return; } mic(mb, inp); return; }   /* 입력 칸의 마이크도 말로 명령하기(확인 창까지)로 — 2026-11-27 대표 「저게 원래 마이크가 되는 거 아냐」 */
      if (e.target.closest('[data-qa-help]')) { micStop(); helpSheet(inp); }
    });
    msg.addEventListener('click', function (e) {
      if (e.target.closest('[data-mic-ok]')) { ls('ds.qa.mic', '1'); var mb2 = f.querySelector('[data-qa-mic]'); if (mb2) mic(mb2, inp); return; }
      if (e.target.closest('[data-lk],[data-need-go]')) return;   /* 안내 속 단추(메모지에 남기기 · 플랜 보기 · 만들러 가기)는 각자 처리 */
      if (e.target.closest('.ds-qa-how')) { helpSheet(inp); return; }
      var u = e.target.closest('.ds-qa-undo'); if (u && H().sb) { u.disabled = true; var ids = String(u.getAttribute('data-ids') || '').split(',').filter(Boolean); H().sb.from('ds_calendar_items').delete().in('id', ids).then(function (r) { say(r.error ? '되돌리지 못했습니다. 메모판이나 캘린더에서 지워 주시길 바랍니다.' : '방금 넣은 것을 삭제했습니다.'); if (!r.error) ls('ds.qa.last', null); }); }
    });
    dm.addEventListener('click', function (e) {
      if (e.target.closest('.cl')) { demo(false); return; }
      if (e.target.closest('[data-mem-clear]')) { var n0 = memAll().length; ls(MEMK, null); e.target.closest('[data-mem-clear]').textContent = n0 ? '기억 ' + n0 + '개를 삭제했습니다' : '삭제할 기억이 없습니다'; return; }
      var b = e.target.closest('[data-ex]'); if (b) { inp.value = b.getAttribute('data-ex'); preview(inp.value); demo(false); try { inp.focus(); } catch (x) {} }
    });
    window.addEventListener('pageshow', function () { setBusy(false); say(base()); });
    setTimeout(firstRun, 600); setTimeout(todayMap, 900); setTimeout(recRefresh, 2500);
    return true;
  }
  /* 영어판(/en): 영어 한 줄도 같은 엔진으로 읽습니다(datasmith-qa-en.js 가 영어 → 엔진 낱말, 결과 → 영어). 한글 한 줄은 그대로. */
  var CORE = classify;
  function useEn() { if (window.DS_QA_EN) { classify = window.DS_QA_EN.wrap(CORE); if (window.DS_QA) window.DS_QA.classify = classify; } }
  if (/^\/en(\/|$)/.test(location.pathname)) {
    if (window.DS_QA_EN) useEn();
    else { try { var qe = document.createElement('script'); qe.src = '/datasmith-qa-en.js'; qe.onload = useEn; document.head.appendChild(qe); } catch (e) {} }
  }
  /* 추천 목록 만들기 — 한 줄 기록 칸과 「+ → 직접 기록」 창(galog-redesign.js)이 함께 씀(DS_QA.sug, 2026-11-29 대표 「자동완성 모듈 살려놔줘」) */
  function sugList(q) {
    var nq = String(q || '').replace(/\s+/g, ''), src = null; if (!nq || nq.length > 20 || /\d/.test(nq)) return [];
    try { src = window.DS_QA_SUG ? window.DS_QA_SUG() : null; } catch (e) { src = null; }
    var cand = [];
    if (src) {
      (src.base || []).forEach(function (p) { cand.push(p); });
      (src.names || []).forEach(function (n) { var k = n[0].replace(/\s+/g, ''); if (k.indexOf(nq) === 0 || nq.indexOf(k) === 0) n[1].forEach(function (v) { cand.push(n[0] + ' ' + v); }); });
    } else {
      var care = /^\/(?:kr\/|en\/)?(?:care\/)?(?:pet|baby)(\/|$)/.test(location.pathname);
      CMDS.forEach(function (g) { if (care && g[0] !== 'pet' && g[0] !== 'cal') return; (g[2] || []).forEach(function (x) { cand.push(x[0]); }); });
    }
    var seen = {}, pre = [], mid = [];
    cand.forEach(function (c) { var k = c.replace(/\s+/g, ''); if (seen[k] || k === nq) return; seen[k] = 1; var i = k.indexOf(nq); if (i === 0) pre.push(c); else if (i > 0) mid.push(c); });
    return pre.concat(mid).slice(0, 6).map(function (c) { var d = ''; try { d = window.DS_LOCAL_CMD ? (window.DS_LOCAL_CMD(c, true) || '') : ''; } catch (e) { d = ''; } return [c, typeof d === 'string' && d ? d : ((src && src.desc && src.desc[c]) || '')]; });
  }
  window.DS_QA = { guessCat: function (t) { var h = catHit(t); return h ? h[0] : ''; }, _cmds: CMDS, classify: classify, _core: function (r, o) { return CORE(r, o); }, _useEn: useEn, go: go, mount: mount, sug: sugList, _fix: fix, _micText: micText, _when: when, _norm: normNum, _mem: { put: memPut, apply: memApply }, _photo: fromPhoto };
  function boot() {
    var n = 0; (function t() { if (!mount() && ++n < 60) setTimeout(t, 250); })();
    /* 가계부 · 다이어리는 화면을 자주 다시 그립니다 — 자리가 새로 생기면 입력칸을 그리로 옮깁니다 */
    try { var mt = 0; new MutationObserver(function () { var sl = document.getElementById('ds-qa-slot'); if (!sl || (MNT ? sl.contains(MNT[1]) : sl.querySelector('#ds-qa'))) return; clearTimeout(mt); mt = setTimeout(mount, 30); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('ds:home-ready', function () { setTimeout(mount, 50); });
})();
