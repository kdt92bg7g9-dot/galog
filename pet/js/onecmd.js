/* 돌봄 한 줄 명령(2026-11-19 대표 지시 「다이어리에서 일어날 수 있는 일은 전부 한 줄로 — 열기 · 만들기 · 고치기 · 지우기」)
   한 줄 기록 칸(datasmith-qa.js)이 먼저 여기에 묻습니다. 돌봄이 알아들으면 그 화면 · 입력 창을 열고 안내 글을 돌려줍니다.
   · 지금 고른 아이 기준이라 아이 이름을 적지 않아도 됩니다. 다른 아이 이름을 적으면 그 아이로 바꿉니다.
   · 새 기록은 칸을 채운 입력 창까지만 엽니다(저장은 이용자가 누름). 물 · 산책 시작처럼 원래 한 번에 남는 것은 지금 단추와 똑같이 동작합니다.
   · 고치기 · 지우기는 그 기록 목록을 엽니다. 실제로 지우는 것은 이용자가 그 줄에서 눌렀을 때만입니다.
   · peek 가 true 면 무엇을 할지 글로만 돌려줍니다(미리 보기). */
(function () {
  'use strict';
  if (window.DS_LOCAL_CMD) return;
  function st() { try { return S; } catch (e) { return null; } }
  function fire(attr, a, v) { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute(attr, a); if (v) b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }
  function route(v) { fire('data-act', 'route', v); try { window.scrollTo(0, 0); } catch (e) {} }
  function hand(o, raw) { o.svc = 'pet'; o.t = raw; o.at = Date.now(); if (!o.v) o.v = 2; try { localStorage.setItem('ds.qa', JSON.stringify(o)); } catch (e) {} if (window.DS_FAB_HANDOFF) window.DS_FAB_HANDOFF(); }
  var NAV = [
    [/대시\s*보드|첫\s*화면|^오늘$|요약/, '대시보드', 'today'], [/성분|원재료/, '성분 분석', 'scan'], [/건강\s*보고서|보고서|리포트|분석|통계/, '건강 보고서', 'report'], [/건강\s*기록|건강/, '건강 기록', 'health'],
    [/내원|병원\s*기록|진료/, '내원 기록', 'visits'], [/산책\s*(?:기록|내역|목록)?|활동/, '산책 · 활동', 'activity'], [/급여\s*·?\s*칼로리|칼로리|급여량/, '급여 · 칼로리', 'food'],
    [/급여|밥\s*(?:기록|내역|목록)|먹은\s*것|간식\s*(?:기록|내역)/, '급여 기록', 'log'], [/행동/, '행동 기록', 'behavior'],
    [/함께\s*관리|공유|가족/, '함께 관리', 'share'], [/프로필|아이\s*정보|알레르기|알러지|설정/, '프로필', 'profile'], [/음수|물\s*(?:기록|내역|목록)/, '물 기록', 'water'],
    [/투약|약\s*(?:기록|목록|내역)?$|복약/, '투약', 'meds'], [/그루밍|미용|목욕|양치|빗질|발톱/, '그루밍', 'groom'], [/훈련|교육|트레이닝/, '훈련', 'train'], [/일괄|한꺼번에|AI/i, '일괄 관리', 'bulk']
  ];
  window.DS_LOCAL_CMD = function (raw, peek) {
    var s0 = st(); if (!s0 || !s0.pet || !s0.onboarded) return false;
    var t = String(raw || '').trim(); if (!t || t.length > 60) return false;
    if (/\d\s*(?:원|만\s*원|천\s*원)/.test(t)) return false;   /* 돈 이야기는 가계부로(기존 읽기 규칙이 처리) */
    function ok(label, fn) { if (peek) return label; try { fn(); } catch (e) { return false; } return label; }
    /* 다른 아이 이름이 들어 있으면 그 아이로 */
    var other = (s0.pets || []).filter(function (p) { return p && p.name && p.id !== s0.activePetId && t.indexOf(p.name) >= 0; })[0];
    var body = t; (s0.pets || []).forEach(function (p) { if (p && p.name) body = body.split(p.name).join(' '); }); body = body.replace(/\s+/g, ' ').trim();
    function sw() { if (other) fire('data-act', 'pet-switch', other.id); }
    function later(fn) { if (other) setTimeout(fn, 500); else fn(); }
    var who = other ? other.name + ' · ' : '';
    if (!body && other) return ok(other.name + ' 프로필로 바꾸기', sw);
    var num = /(\d+(?:\.\d+)?)\s*(kg|킬로|g|그램|ml|밀리|분|시간|개|알|정)?/i.exec(body), n = num ? num[1] : '', u = num ? (num[2] || '') : '';
    var vDel = /지우|지워|삭제|없애|취소/.test(body), vEdit = /고치|고쳐|수정|바꾸|바꿔|변경|편집/.test(body), vNew = /추가|등록|새\s|새로|만들|적기|적어|넣기|기록\s*하/.test(body), vOpen = /열기|열어|보기|보여|가기|이동|확인|목록|내역|화면/.test(body);
    /* 1) 고치기 · 지우기: 그 기록 목록으로 */
    if (vDel || vEdit) {
      var w = vDel ? '지울' : '고칠', L = [[/산책/, 'activity', '산책 기록'], [/밥|사료|간식|급여|먹/, 'log', '급여 기록'], [/물|음수/, 'water', '물 기록'], [/대변|똥|응가|소변|오줌|쉬|배변|몸무게|체중|접종|백신|소변\s*검사/, 'health', '건강 기록'], [/약|투약/, 'meds', '투약'], [/병원|내원|진료/, 'visits', '내원 기록'], [/행동/, 'behavior', '행동 기록'], [/미용|그루밍|목욕/, 'groom', '그루밍'], [/훈련|교육/, 'train', '훈련'], [/알레르기|알러지|프로필|이름|생일/, 'profile', '프로필']];
      for (var i = 0; i < L.length; i++) if (L[i][0].test(body)) { var li = L[i]; return ok(who + li[2] + ' 열기 — ' + w + ' 줄을 누르시길 바랍니다', function () { sw(); later(function () { route(li[1]); }); }); }
      if (/프로필|아이/.test(body) && vDel) return ok('프로필 화면 열기 — 맨 아래에서 지울 수 있습니다', function () { sw(); later(function () { route('profile'); }); });
      return ok(who + '건강 기록 열기 — ' + w + ' 줄을 누르시길 바랍니다', function () { sw(); later(function () { route('health'); }); });
    }
    /* 2) 산책 */
    if (/산책/.test(body)) {
      if (/끝|종료|마침|마쳤|그만|완료/.test(body)) return ok('산책 종료', function () { hand({ act: 'walk-stop' }, t); });
      if (/시작|출발|나감|나가/.test(body) && !n) return ok(who + '산책 시작', function () { sw(); later(function () { fire('data-act', 'walk-start'); }); });
      if (n && /분|시간/.test(u)) { var mins = /시간/.test(u) ? Math.round(+n * 60) : Math.round(+n); return ok(who + '산책 ' + mins + '분 — 지난 산책 입력 창 열기', function () { sw(); later(function () { hand({ act: 'walk', mins: mins }, t); }); }); }
      if (vNew || /산책\s*기록$/.test(body)) return ok(who + '지난 산책 입력 창 열기', function () { sw(); later(function () { hand({ act: 'walk', mins: 0 }, t); }); });
      /* 「산책」 · 「리즈 산책」처럼 낱말만 적으면 산책 시작(2026-11-29 대표 「리즈 산책 → 산책 시작으로」) — 목록은 「산책 내역 · 목록 · 보기」 */
      if (!n && !vOpen && /^산책(?:\s*(?:하기|해|가자|갈래|가기|간다|고고))?$/.test(body)) return ok(who + '산책 시작', function () { sw(); later(function () { fire('data-act', 'walk-start'); }); });
    }
    /* 3) 물 */
    if (/(^|\s)물(\s|$|\d|을|만|좀|마심|마셨|줌|줬|먹)|음수/.test(body) && !/목록|내역|기록$/.test(body)) {
      var ml = (n && (/ml|밀리/i.test(u) || !u)) ? n : '';
      return ok(who + (ml ? '물 ' + ml + 'ml 입력 창 열기' : '물 마심 기록'), function () { sw(); later(function () { hand({ act: 'water', num: ml }, t); }); });
    }
    /* 4) 대변 · 소변 */
    if (/소변\s*검사|요\s*검사|시험지/.test(body)) return ok(who + '소변 검사 입력 창 열기', function () { sw(); later(function () { hand({ act: 'utest' }, t); }); });
    if (/대변|똥|응가|배변|설사|변비|무른\s*변|묽은\s*변|큰\s*거/.test(body)) return ok(who + '대변 입력 창 열기', function () { sw(); later(function () { hand({ act: 'poop' }, t); }); });
    if (/소변|오줌|쉬(?:함|했|야|\s|$)|쉬\s*(?:했|함|쌌)|작은\s*거|혈뇨/.test(body)) return ok(who + '소변 입력 창 열기', function () { sw(); later(function () { hand({ act: 'pee' }, t); }); });
    /* 5) 몸무게 · 접종 · 약 · 병원 · 미용 · 행동 · 알레르기 · 새 아이 */
    if (/몸무게|체중/.test(body) || (n && /kg|킬로/i.test(u))) return ok(who + (n ? '몸무게 ' + n + 'kg 입력 창 열기' : '몸무게 입력 창 열기'), function () { sw(); later(function () { hand({ act: 'weight', num: n, unit: 'kg' }, t); }); });
    if (/접종|백신|예방\s*주사|광견병|심장사상충|구충/.test(body) && !vOpen) return ok(who + '접종 · 몸무게 입력 창 열기', function () { sw(); later(function () { hand({ act: 'vax' }, t); }); });
    if (/약\s*(?:추가|등록|먹|줬|줌|먹임|먹였)|투약|복약|영양제\s*(?:추가|등록)/.test(body) && !vOpen) return ok(who + (/추가|등록/.test(body) ? '약 추가 창 열기' : '투약 화면 열기 — 「투약 완료」를 누르시길 바랍니다'), function () { sw(); later(function () { route('meds'); if (/추가|등록/.test(body)) setTimeout(function () { fire('data-act', 'med-add'); }, 300); }); });
    if (/병원|내원|진료|수술|검진/.test(body) && !vOpen) return ok(who + '내원 기록 입력 창 열기', function () { sw(); later(function () { route('visits'); setTimeout(function () { fire('data-act', 'add-visit'); }, 300); }); });
    if (/미용|목욕|양치|빗질|발톱|귀\s*청소|그루밍/.test(body) && !vOpen) return ok(who + '그루밍 화면 열기', function () { sw(); later(function () { route('groom'); }); });
    if (/훈련|트레이닝|개인기/.test(body) && !vOpen && !/(?:기록|내역|목록)$/.test(body) && window.PetTrain) {   /* 2026-11-27 훈련 기록 창(고른 훈련 · 시간을 채움) */
      var tk = '', tn = ''; (PetTrain.SK || []).forEach(function (x) { if (!tk && body.indexOf(x[1]) >= 0) tk = x[0]; }); ((s0.pet && s0.pet.trainSk) || []).forEach(function (x) { if (!tk && !tn && body.indexOf(x) >= 0) tn = x; });
      var tmin = /(\d+)\s*분/.exec(body);
      return ok(who + '훈련 기록 창 열기' + (tk || tn ? ' — 훈련을 골라 둠' : ''), function () { sw(); later(function () { PetTrain.open(null, tk, tn); if (tmin) setTimeout(function () { var mi = document.getElementById('trMinIn'); if (mi) { mi.value = tmin[1]; mi.dispatchEvent(new Event('input', { bubbles: true })); } }, 150); }); });
    }
    if (/알레르기|알러지/.test(body) && vNew) { var al = body.replace(/알레르기|알러지|추가|등록|새로|넣기|적기|기록|하기|\s+/g, ' ').trim(); return ok(who + '알레르기 추가' + (al ? ' — 「' + al + '」' : ''), function () { sw(); later(function () { hand({ act: 'allergy', allergen: al }, t); }); }); }
    if (/(?:아이|반려동물|프로필|강아지|고양이)\s*(?:추가|등록|만들)|새\s*(?:아이|프로필|반려동물)/.test(body)) return ok('새 프로필 만들기 창 열기', function () { fire('data-act', 'pet-add'); });
    if (/프로필\s*(?:바꾸|고르|전환)|아이\s*(?:바꾸|고르)/.test(body)) return ok('프로필 고르기 창 열기', function () { fire('data-act', 'pet-picker'); });
    if (/긁|핥|깨물|짖|하울|구토|토했|토함|기침|재채기|헥헥|절뚝|떨림|경련/.test(body)) return false;   /* 행동 · 증상은 기존 읽기 규칙(부위 · 정도까지 읽음)에 맡깁니다 */
    /* 6) 밥 · 간식 */
    if (/밥|사료|간식|츄르|급여|먹였|먹임|먹음|먹었|캔|습식|영양제|유산균|개껌|껌/.test(body) && !vOpen && !(!n && /(?:기록|내역|목록|칼로리)$/.test(body))) return ok(who + '밥·간식 입력 창 열기' + (n && /^(g|그램|ml|밀리)?$/i.test(u) ? ' — ' + n + (/ml|밀리/i.test(u) ? 'ml' : 'g') : ''), function () { sw(); later(function () { hand({ act: 'food', num: n, unit: /ml|밀리/i.test(u) ? 'ml' : (u && !/g|그램/i.test(u) ? u : 'g') }, t); }); });
    /* 7) 열기 */
    if (!n && (vOpen || body.replace(/\s+/g, '').length <= 9)) {
      var core = body.replace(/(?:을|를|으로|로|에|좀|화면|창)?\s*(?:열기|열어\s*줘?|보기|보여\s*줘?|가기|가\s*줘|이동|확인|목록|내역)\s*$/, '').trim() || body;
      if (/^(?:가계부|가계부)$/.test(core)) return ok('가계부로 가기', function () { location.href = '/ledger/'; });
      for (var k = 0; k < NAV.length; k++) if (NAV[k][0].test(core)) { var nv = NAV[k]; return ok(who + nv[1] + ' 열기', function () { sw(); later(function () { route(nv[2]); }); }); }
    }
    return false;
  };
})();
