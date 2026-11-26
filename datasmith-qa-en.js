/* 가록 「One-line record」 — English reader (2026-11-16)
 * 영어판(/en)에서 영어 한 줄을 알아듣게 합니다. 읽는 엔진은 한국어판과 같은 하나(datasmith-qa.js)를 쓰고,
 * 이 파일은 ① 영어 낱말·날짜·금액을 엔진이 아는 말로 바꾸고 ② 결과의 금액·메모·제목·안내 문구를 영어로 되돌립니다.
 * 한글이 들어간 한 줄은 그대로 한국어 엔진이 읽습니다. 모든 계산은 기기 안에서만 하고 서버·외부 AI로 보내지 않습니다.
 * 기록 종류 같은 내부 값(서비스가 저장하는 값)은 한국어판과 같게 둡니다 — 언어를 바꿔도 기록이 섞이지 않도록. */
(function () {
  'use strict';
  if (window.DS_QA_EN) return;
  var K = function (s) { return s; };   // 엔진이 아는 말(배포 때 \u 로 적혀 화면에 보이지 않음)

  /* 1) 낱말: 긴 말부터. [영어 정규식, 엔진이 아는 말] */
  var LEX = [
    [/\b(?:set\s+(?:a\s+|my\s+)?)?(?:monthly\s+)?budget\s+(?:limits?|settings?|plan)\b|\bset\s+(?:a\s+|my\s+)?(?:monthly\s+)?budget\b/i, K(' 가계부 예산 정하기 ')],
    // 내역 보기·물건(자산) 등록·사업 비용 (2026-11-16 명령어 안내)
    [/\bhistory\b/i, K(' 내역 ')],
    [/\b(?:as\s+(?:an?\s+)?asset|to\s+(?:my\s+)?assets)\b/i, K(' 자산 등록 ')],
    [/\bfor\s+(?:the\s+|my\s+)?(?:business|shop|store)\b/i, K(' 사업 ')],
    // 되돌리기·고치기
    [/^(undo|delete|remove|cancel)\s+(the\s+)?(last|previous)(\s+(record|entry|one|note|event))?$/i, K('방금 기록 지워')],
    [/^undo$/i, K('방금 기록 지워')],
    [/^(edit|change|fix)\s+(the\s+)?(last|previous)(\s+(record|entry|one|note|event))?$/i, K('방금 기록 수정')],
    // 다이어리
    [/^(diary|journal)\s*[:\-]\s*/i, K('일기: ')],
    // 반려동물 행동
    [/\b(start(ing)?\s+(a\s+)?walk|walk\s+start(ed)?|going\s+(out\s+)?for\s+a\s+walk|heading\s+out\s+for\s+a\s+walk)\b/i, K(' 산책 시작 ')],
    [/\b(walk(ed|s|ing)?)\b/i, K(' 산책 ')],
    [/\b(poop(ed|s)?|pooped|bowel movement|bm|diarrh(o)?ea|constipat\w*)\b/i, K(' 대변 ')],
    [/\b(pee(d|s)?|urinat\w*)\b/i, K(' 소변 ')],
    [/\b(heartworm\w*)\b/i, K(' 사상충 ')],
    [/\b(dewormer|deworm\w*)\b/i, K(' 구충 ')],
    [/\b(rabies)\b/i, K(' 광견병 ')],
    [/\b(vaccin\w*|booster|shots?)\b/i, K(' 접종 ')],
    [/\b(meds|medicine|medication|pills?|supplements?)\b/i, K(' 약 ')],
    [/\b(kibble|dog\s*food|cat\s*food|pet\s*food)\b/i, K(' 사료 ')],
    [/\b(treats?)\b/i, K(' 간식 ')],
    [/\b(fed|feeding|ate|breakfast\s+for)\b/i, K(' 먹었음 ')],
    [/\b(drank|water)\b/i, K(' 물 ')],
    [/\b(weigh(s|ed)?|weight)\b/i, K(' 체중 ')],
    [/\b(bath(ed)?)\b/i, K(' 목욕 ')],
    [/\b(brush(ed)?\s+(his|her|their)?\s*teeth|teeth\s+brush\w*|tooth\s*brush\w*)\b/i, K(' 양치 ')],
    [/\b(brush(ed|ing)?)\b/i, K(' 빗질 ')],
    [/\b(nails?\s*(trim\w*|clip\w*)?|trim(med)?\s+nails?)\b/i, K(' 발톱 ')],
    [/\b(ear\s+clean\w*|clean(ed)?\s+(his|her|their)?\s*ears?)\b/i, K(' 귀 청소 ')],
    [/\b(groom(er|ing|ed)?)\b/i, K(' 미용 ')],
    [/\b(train(ed|ing)?|practic(e|ed|ing)\s+(sit|stay|down|tricks?))\b/i, K(' 훈련 ')],
    [/\b(vet(erinarian)?|animal\s+hospital)\b/i, K(' 동물병원 ')],
    [/\b(scratch(ed|es|ing)?)\b/i, K(' 긁음 ')],
    [/\b(lick(ed|s|ing)?)\b/i, K(' 핥음 ')],
    [/\b(chew(ed|s|ing)?|bit(e|es|ing)?\s+(at)?)\b/i, K(' 깨물기 ')],
    [/\b(rub(bed|s|bing)?)\b/i, K(' 문지름 ')],
    [/\b(vomit(ed|ing)?|threw\s+up|throw(ing)?\s+up)\b/i, K(' 구토 ')],
    [/\b(sneez\w*|cough\w*)\b/i, K(' 재채기 ')],
    [/\b(face)\b/i, K(' 얼굴 ')], [/\b(eyes?)\b/i, K(' 눈가 ')], [/\b(ears?)\b/i, K(' 귀 ')], [/\b(paws?|front\s+legs?)\b/i, K(' 앞발 ')],
    [/\b(hind\s+legs?|back\s+paws?)\b/i, K(' 뒷발 ')], [/\b(tail)\b/i, K(' 꼬리 ')], [/\b(belly|tummy)\b/i, K(' 배 ')],
    [/\b(dog|puppy|pup)\b/i, K(' 강아지 ')], [/\b(cat|kitten|kitty)\b/i, K(' 고양이 ')],
    // 운동
    [/\b(leg\s+day|legs?\s+(workout|day)|lower\s+body)\b/i, K(' 하체 운동 ')],
    [/\b(back\s+(day|workout))\b/i, K(' 등 운동 ')],
    [/\b(chest\s+(day|workout)|chest)\b/i, K(' 가슴 ')],
    [/\b(shoulders?)\b/i, K(' 어깨 ')], [/\b(biceps?)\b/i, K(' 이두 ')], [/\b(triceps?)\b/i, K(' 삼두 ')],
    [/\b(abs|core)\b/i, K(' 복근 ')], [/\b(arms?\s+(day|workout)|arms)\b/i, K(' 팔 ')],
    [/\b(bench(\s+press)?)\b/i, K(' 벤치 ')], [/\b(squats?)\b/i, K(' 스쿼트 ')], [/\b(deadlifts?)\b/i, K(' 데드 ')],
    [/\b(pull-?ups?|chin-?ups?)\b/i, K(' 풀업 ')], [/\b(push-?ups?)\b/i, K(' 푸시업 ')], [/\b(lunges?)\b/i, K(' 런지 ')], [/\b(planks?)\b/i, K(' 플랭크 ')],
    [/\b(golf(ing)?|round\s+of\s+golf)\b/i, K(' 골프 ')], [/\b(tennis)\b/i, K(' 테니스 ')], [/\b(soccer|futsal)\b/i, K(' 축구 ')], [/\b(baseball|batting)\b/i, K(' 야구 ')],
    [/\b(run(ning)?|ran|jog(ging)?|jogged|marathon)\b/i, K(' 러닝 ')], [/\b(swim(ming)?|swam)\b/i, K(' 수영 ')], [/\b(hik(e|ed|ing))\b/i, K(' 등산 ')],
    [/\b(bik(e|ed|ing)|cycl(e|ed|ing))\b/i, K(' 자전거 ')], [/\b(yoga)\b/i, K(' 요가 ')], [/\b(pilates)\b/i, K(' 필라테스 ')], [/\b(badminton)\b/i, K(' 배드민턴 ')], [/\b(climb(ing)?)\b/i, K(' 클라이밍 ')],
    [/\b(body\s*fat)\b/i, K(' 체지방 ')], [/\b(muscle\s*mass|skeletal\s*muscle)\b/i, K(' 골격근 ')], [/\b(waist)\b/i, K(' 허리 둘레 ')], [/\b(body\s+composition)\b/i, K(' 체성분 ')],
    [/\b(meal\s*plan|diet|protein|calories|kcal|macros?)\b/i, K(' 식단 ')],
    [/\b(work(ing)?\s*out|workout|exercis(e|ed|ing)|gym|routine|lift(ed|ing)?)\b/i, K(' 운동 ')],
    [/\b(\d+)\s*sets?\b/i, '$1' + K('세트')], [/\b(\d+)\s*reps?\b/i, '$1' + K('회')],
    // 경조사
    [/\b(wedding\s+gift|wedding\s+money)\b/i, K(' 축의금 ')], [/\b(funeral\s+gift|condolence\s+money|condolences?)\b/i, K(' 부의금 ')],
    [/\b(wedding)\b/i, K(' 결혼식 ')], [/\b(funeral|memorial)\b/i, K(' 장례식 ')], [/\b(first\s+birthday|baby'?s?\s+1st\s+birthday)\b/i, K(' 돌잔치 ')],
    [/\b(gift\s+money)\b/i, K(' 경조사 ')], [/\b(received|got)\b/i, K(' 받았음 ')],
    // 사업
    [/\b(sales|revenue|sold|turnover)\b/i, K(' 매출 ')], [/\b(customers?)\b/i, K(' 손님 ')], [/\b(clients?|suppliers?|vendors?)\b/i, K(' 거래처 ')],
    [/\b(inventory|stock)\b/i, K(' 재고 ')], [/\b(cost\s+of\s+goods|cogs|ingredients|supplies)\b/i, K(' 재료비 ')], [/\b(receivables?|unpaid\s+invoice)\b/i, K(' 미수금 ')],
    // 이력서
    [/\b(r[ée]sum[ée]|cv)\b/i, K(' 이력서 ')], [/\b(certificat(e|ion)s?|license)\b/i, K(' 자격증 ')], [/\b(portfolio)\b/i, K(' 포트폴리오 ')],
    [/\b(award(ed)?)\b/i, K(' 수상 ')], [/\b(got\s+hired|new\s+job|joined)\b/i, K(' 입사 ')], [/\b(quit|resigned|left\s+(my\s+)?job)\b/i, K(' 퇴사 ')], [/\b(work\s+experience|job\s+experience)\b/i, K(' 경력 ')],
    // 알림·일정
    [/\b(remind\s+me(\s+to)?|reminder|don'?t\s+forget(\s+to)?)\b/i, K(' 알림 ')], [/\b(appointment|reservation|booking)\b/i, K(' 예약 ')], [/\b(meeting)\b/i, K(' 미팅 ')], [/\b(due|deadline)\b/i, K(' 까지 ')],
    // 수입
    [/\b(child\s+(?:benefit|allowance)|parental\s+(?:benefit|leave\s+pay)|government\s+(?:benefit|grant|subsidy)|subsid(?:y|ies)|grants?)\b/i, K(' 지원금 ')],
    [/\b(salary|paycheck|payday|wages?)\b/i, K(' 월급 ')], [/\b(allowance|pocket\s+money)\b/i, K(' 용돈 ')], [/\b(interest|dividends?)\b/i, K(' 이자 ')],
    [/\b(side\s+income|freelance|got\s+paid|deposit(ed)?|income)\b/i, K(' 부수입 ')],
    // 지출 분류
    [/\b(coffee|latte|espresso|cafe|caf[ée]|bakery|dessert|cake|ice\s*cream|drinks?)\b/i, K(' 커피 ')],
    [/\b(lunch)\b/i, K(' 점심 ')], [/\b(dinner|supper)\b/i, K(' 저녁 ')], [/\b(breakfast|brunch)\b/i, K(' 아침 ')],
    [/\b(groceries|grocery|supermarket)\b/i, K(' 장보기 ')], [/\b(take-?out|delivery|food\s+delivery)\b/i, K(' 배달 ')], [/\b(restaurant|eating\s+out|dine(d)?\s+out|meal)\b/i, K(' 외식 ')],
    [/\b(beer|wine|bar|alcohol)\b/i, K(' 맥주 ')], [/\b(pizza)\b/i, K(' 피자 ')], [/\b(snacks?|convenience\s+store)\b/i, K(' 편의점 ')],
    [/\b(taxi|cab|ride\s*share|rideshare)\b/i, K(' 택시 ')], [/\b(bus)\b/i, K(' 버스 ')], [/\b(subway|metro|train|transit)\b/i, K(' 지하철 ')],
    [/\b(gas|fuel|petrol)\b/i, K(' 주유 ')], [/\b(parking)\b/i, K(' 주차 ')], [/\b(tolls?)\b/i, K(' 톨게이트 ')],
    [/\b(pharmacy|drugstore)\b/i, K(' 약국 ')], [/\b(dentist|dental)\b/i, K(' 치과 ')], [/\b(doctor|clinic|hospital|checkup)\b/i, K(' 병원 ')],
    [/\b(movies?|cinema|concert|show|trip|travel|vacation|hotel|game|subscription|streaming|camping)\b/i, K(' 여행 ')],
    [/\b(clothes|clothing|shoes|bag|cosmetics|makeup|haircut|hair\s*salon|nails\s+done|manicure)\b/i, K(' 옷 ')],
    [/\b(rent|utilities|electric(ity)?|water\s+bill|gas\s+bill|internet|phone\s+bill|cell\s+phone|insurance)\b/i, K(' 관리비 ')],
    [/\b(household|toilet\s+paper|detergent|laundry|repair|cleaning)\b/i, K(' 생필품 ')],
    [/\b(tuition|course|class|lessons?|books?|textbook)\b/i, K(' 강의 ')],
    [/\b(gift|present)\b/i, K(' 선물 ')],
    // 품목 이름으로 분류 짐작 · 무이자 할부(2026-11-18 — 한국어 CAT 과 같은 뜻으로)
    [/\b(onions?|eggs?|milk|tofu|potato(es)?|carrots?|tomato(es)?|chicken|pork|beef|fish|shrimp|cheese|butter|rice|flour|sugar|salt|apples?|bananas?|strawberr(y|ies)|grapes?|vegetables?|veggies|fruit|meat)\b/i, K(' 식재료 ')],
    [/\b(medicine|vitamins?|supplements?|painkillers?|bandages?|prescription)\b/i, K(' 영양제 ')],
    [/\b(sneakers|boots|sandals|t-?shirts?|shirts?|pants|jeans|dress|jacket|coat|socks|hat|wallet|perfume|lotion|sunscreen)\b/i, K(' 신발 ')],
    [/\b(shampoo|conditioner|soap|toothpaste|toothbrush|tissues?|towels?|batteries|furniture|desk|chair|bed|sofa|laptop|computer|monitor|keyboard|earbuds|headphones|tablet|charger|phone\s+case|vacuum)\b/i, K(' 생필품 ')],
    [/\b(flight|plane\s+ticket|car\s+wash|tires?|oil\s+change)\b/i, K(' 교통 ')],
    [/\b(tickets?|museum|gym|yoga|pilates|golf)\b/i, K(' 여행 ')],
    [/\bover\s+(\d{1,2})\s+months?\b/i, K(' $1개월 할부 ')], [/\b(?:in\s+)?(\d{1,2})[\s-]*(?:months?\s+)?(?:interest-free\s+)?installments?\b/i, K(' $1개월 할부 ')],
    // 물건(자산) 등록
    [/\b(bought|purchased)\s+(a|an|new)\b/i, K(' 구매 ')],
    // 하지 않음
    [/\b(didn'?t|did\s+not|skipped|missed|no)\b/i, K(' ')],
    [/\b(?:move|reschedule|push(?:\s+back)?|postpone)\b/i, K(' 옮겨 ')],
    // 화면 찾아가기(2026-11-17)
    [/\bpassword\b/i, K(' 비밀번호 ')], [/\bsettings?\b/i, K(' 설정 ')], [/\bnotifications?\b/i, K(' 알림 ')], [/\btax(?:es)?\b/i, K(' 세금 ')],
    [/\bcalculat\w*/i, K(' 계산 ')], [/\bview\s+codes?\b/i, K(' 보기 코드 ')], [/\bopen\b/i, K(' 열기 ')],
    // 내 기록 찾아가기(2026-11-16): sell/dispose · edit · delete · add photo/note
    [/\b(?:sell|sold|selling|dispose(?:\s+of)?|get\s+rid\s+of|got\s+rid\s+of)\b/i, K(' 처분 ')],
    [/\b(?:edit|fix|correct|change|update)\b/i, K(' 수정 ')],
    [/\b(?:delete|remove|erase)\b/i, K(' 삭제 ')],
    [/\badd\s+(?:a\s+)?(?:photo|picture|note|receipt)\b/i, K(' 사진 추가 ')],
    // 상황별 한 줄(2026-11-17)
    [/\b(?:finish|end|done\s+with)\s+(?:my\s+|the\s+)?workout\b|\bworkout\s+(?:done|finished|over)\b/i, K(' 운동 끝 ')],
    [/\b(?:finish|end)\s+(?:the\s+)?walk\b|\bwalk\s+(?:done|finished|over)\b|\bback\s+from\s+(?:the\s+|a\s+)?walk\b/i, K(' 산책 끝 ')],
    [/\bdark\s+mode\b/i, K(' 다크 모드 ')], [/\blight\s+mode\b/i, K(' 밝은 화면 ')],
    [/\b(?:bigger|larger)\s+text\b|\btext\s+(?:bigger|larger)\b/i, K(' 글자 크게 ')], [/\bsmaller\s+text\b|\btext\s+smaller\b/i, K(' 글자 작게 ')],
    [/\bhow\s+(?:do\s+i|to)\s+use\b|\bwhat\s+can\s+i\s+(?:type|write)\b/i, K(' 어떻게 써 ')],
    [/\burine\s+(?:ph\s+)?test\b/i, K(' 소변 검사 ')], [/\ballerg(?:y|ic)(?:\s+to)?\b/i, K(' 알레르기 ')],
    [/\b(?:shared|family|joint)\s+(?:calendar|schedule|events?)\b/i, K(' 공동 일정 ')],
    [/\b(?:export|download)\b|\bto\s+(?:excel|csv)\b/i, K(' 엑셀 내려받기 ')],
    [/\b(?:log|sign)\s*out\b/i, K(' 로그아웃 ')], [/\blife\s*events?\b|\benvelope\s+(?:records?|ledger)\b/i, K(' 경조사 ')]
  ];
  var NEG = /\b(didn'?t|did\s+not|skipped|missed|forgot\s+to|no)\b/i;
  var WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], WD_K = '일월화수목금토';
  var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  /* 2) 금액: $12.50 · 12 dollars · $1.2k → 엔진에는 표식 금액으로 넘기고, 결과에서 실제 금액으로 되돌림 */
  var MONEY = /(?:\$|usd\s?|us\$)\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k|m)?\b|\b(\d[\d,]*(?:\.\d{1,2})?)\s*(k|m)?\s*(?:dollars?|bucks|usd)\b/gi;
  function mark(i) { return 1000000 * (i + 1) + 7; }

  /* 3) 날짜·시각·반복 */
  function timeFix(s) {
    var o = s;
    o = o.replace(/\bday\s+after\s+tomorrow\b/gi, K(' 모레 '));
    o = o.replace(/\btomorrow\b/gi, K(' 내일 ')).replace(/\btoday\b|\btonight\b/gi, K(' 오늘 '));
    o = o.replace(/\byesterday\b/gi, K(' 어제 ')).replace(/\b(the\s+)?day\s+before\s+yesterday\b/gi, K(' 그제 '));
    o = o.replace(/\bin\s+(\d+)\s*(min(ute)?s?|mins?)\b/gi, function (a, n) { return ' ' + n + K('분 뒤') + ' '; });
    o = o.replace(/\bin\s+(an?|\d+)\s*(hours?|hrs?)\b/gi, function (a, n) { return ' ' + (/^a/i.test(n) ? 1 : n) + K('시간 뒤') + ' '; });
    o = o.replace(/\bin\s+(\d+)\s*days?\b/gi, function (a, n) { return ' ' + n + K('일 뒤') + ' '; });
    o = o.replace(/\b(\d+)\s*days?\s+ago\b/gi, function (a, n) { return ' ' + n + K('일 전') + ' '; });
    o = o.replace(/\b(\d+)\s*(min(ute)?s?|mins?)\s+ago\b/gi, function (a, n) { return ' ' + n + K('분 전') + ' '; });
    o = o.replace(/\b(\d+)\s*(hours?|hrs?)\s+ago\b/gi, function (a, n) { return ' ' + n + K('시간 전') + ' '; });
    // 반복
    o = o.replace(/\b(every\s*day|daily)\b/gi, K(' 매일 '));
    o = o.replace(/\b(?:every\s+month|monthly)(?:\s+on\s+the)?\s+(\d{1,2})(?:st|nd|rd|th)\b/gi, function (a, n) { return ' ' + K('매달') + ' ' + n + K('일') + ' '; });
    o = o.replace(/\b(every\s+month|monthly)\b/gi, K(' 매달 '));
    o = o.replace(/\b(every\s+year|yearly|annually)\b/gi, K(' 매년 '));
    o = o.replace(/\bevery\s+(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)\b/gi, function (a, d) { return ' ' + K('매주') + ' ' + WD_K[WD.findIndex(function (w) { return w.indexOf(d.toLowerCase().slice(0, 3)) === 0; })] + K('요일') + ' '; });
    o = o.replace(/\b(every\s+week|weekly)\b/gi, K(' 매주 '));
    o = o.replace(/\bon\s+the\s+(\d{1,2})(?:st|nd|rd|th)\s+(?:of\s+)?every\s+month\b/gi, function (a, n) { return ' ' + K('매달') + ' ' + n + K('일') + ' '; });
    // 요일
    o = o.replace(/\b(next|this|last)?\s*(?:on\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)\b/gi, function (a, w, d) {
      var i = WD.findIndex(function (x) { return x.indexOf(d.toLowerCase().slice(0, 3)) === 0; }); if (i < 0) return a;
      var pre = !w ? '' : /next/i.test(w) ? K('다음 주 ') : /last/i.test(w) ? K('지난 ') : K('이번 주 ');
      return ' ' + pre + WD_K[i] + K('요일') + ' ';
    });
    // 날짜: Nov 20 · November 20th · 20 Nov
    o = o.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi, function (a, m, d) { return ' ' + (MON.indexOf(m.toLowerCase().slice(0, 3)) + 1) + K('월 ') + d + K('일') + ' '; });
    o = o.replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/gi, function (a, d, m) { return ' ' + (MON.indexOf(m.toLowerCase().slice(0, 3)) + 1) + K('월 ') + d + K('일') + ' '; });
    // 시각: 3pm · 3:30 pm · 10 am · noon · midnight · 15:00(그대로)
    o = o.replace(/\bnoon\b/gi, K(' 낮 12시 ')).replace(/\bmidnight\b/gi, K(' 새벽 12시 '));
    o = o.replace(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?=\s|$|[,.])/gi, function (a, h, mi, ap) {
      return ' ' + (/p/i.test(ap) ? K('오후 ') : K('오전 ')) + h + K('시') + (mi && mi !== '00' ? ' ' + (+mi) + K('분') : '') + ' ';
    });
    o = o.replace(/\bat\s+(\d{1,2}):(\d{2})\b/gi, ' $1:$2 ');
    o = o.replace(/\b(\d{1,2})\s*(?:o'?clock)\b/gi, function (a, h) { return ' ' + h + K('시') + ' '; });
    o = o.replace(/\b(\d+)\s*(min(ute)?s?|mins?)\b/gi, function (a, n) { return n + K('분'); });
    o = o.replace(/\b(\d+)\s*(hours?|hrs?)\b/gi, function (a, n) { return n + K('시간'); });
    return o;
  }
  /* 무게: lb → kg (기록은 kg 로 저장 — 화면은 이용자 단위로 보여 줌) */
  function unitFix(s) {
    return s.replace(/\b(\d+(?:\.\d+)?)\s*(lbs?|pounds?)\b/gi, function (a, n) { return (Math.round(parseFloat(n) * 0.45359237 * 10) / 10) + 'kg'; })
      .replace(/\b(\d+(?:\.\d+)?)\s*(oz|ounces?)\b/gi, function (a, n) { return Math.round(parseFloat(n) * 28.3495) + 'g'; })
      .replace(/\b(\d+(?:\.\d+)?)\s*(miles?|mi)\b/gi, function (a, n) { return (Math.round(parseFloat(n) * 1.609344 * 100) / 100) + 'km'; })
      .replace(/\b(\d+(?:\.\d+)?)\s*(ml|milliliters?)\b/gi, '$1ml')
      .replace(/\b(\d+(?:\.\d+)?)\s*(cups?)\b/gi, function (a, n) { return Math.round(parseFloat(n) * 240) + 'ml'; });
  }
  var NAVW = [[/budget|assets?|money|finances?/i, K('가계부')], [/pets?/i, K('반려동물')], [/r[ée]sum[ée]|cv/i, K('이력서')], [/workouts?|exercise|gym/i, K('운동')],
    [/life\s*events?|gift\s*ledger|envelope/i, K('경조사')], [/business|sales|p\s*&\s*l/i, K('사업')], [/sticky\s*notes?|note\s*board|notes/i, K('메모판')],
    [/workshop/i, K('공방')], [/community/i, K('커뮤니티')], [/notification\s*settings/i, K('알림 설정')], [/\bprojects?\b|planner|to-?do\s*lists?/i, K('계획서')], [/plans?|billing|subscription/i, K('플랜')], [/account|settings/i, K('내 계정')]];

  function toEngine(raw) {
    var s = ' ' + String(raw || '') + ' ', amts = [];
    // 화면 열기
    var nv = /^\s*(open|go\s+to|show(\s+me)?|view)\s+(my\s+|the\s+)?(.{1,24}?)\s*$/i.exec(raw || '');
    if (nv) { var hit = NAVW.filter(function (x) { return x[0].test(nv[4]); })[0]; if (hit) return { s: hit[1] + K(' 열기'), amts: [] }; }
    s = s.replace(MONEY, function (a, n1, k1, n2, k2) {
      var v = parseFloat(String(n1 || n2).replace(/,/g, '')), k = (k1 || k2 || '').toLowerCase();
      if (k === 'k') v *= 1000; if (k === 'm') v *= 1e6;
      amts.push(Math.round(v * 100) / 100);
      return ' ' + mark(amts.length - 1) + K('원') + ' ';
    });
    var neg = NEG.test(s);
    s = unitFix(s);
    s = timeFix(s);
    s = s.replace(/\s+/g, ' ').trim();
    LEX.forEach(function (x) { s = s.replace(new RegExp(x[0].source, x[0].flags.indexOf('g') >= 0 ? x[0].flags : x[0].flags + 'g'), x[1]); });
    s = s.replace(/\s+/g, ' ').trim();
    if (neg) s += K(' 안 함');
    return { s: s, amts: amts };
  }

  /* 4) 결과를 영어로: 금액·이용자 글·안내 문구 */
  function money(v) {
    try { if (window.DS_fmtMoney) return window.DS_fmtMoney(v); } catch (e) {}
    return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  var DROP = /\b(remind\s+me(\s+to)?|reminder|don'?t\s+forget(\s+to)?|tomorrow|today|tonight|yesterday|day\s+after\s+tomorrow|next|this|last|at|on|in|every|daily|weekly|monthly|yearly|annually)\b/gi;
  function cleanText(raw) {
    var t = String(raw || '').replace(MONEY, ' ');
    t = t.replace(/\b(\d{1,2})(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)/gi, ' ').replace(/\b\d{1,2}:\d{2}\b/g, ' ')
      .replace(/\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*\b/gi, ' ')
      .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(st|nd|rd|th)?\b/gi, ' ')
      .replace(/\bin\s+\d+\s*(min(ute)?s?|hours?|hrs?|days?)\b/gi, ' ').replace(/\b\d+\s*(days?|hours?|min(ute)?s?)\s+ago\b/gi, ' ')
      .replace(DROP, ' ').replace(/^(diary|journal)\s*[:\-]\s*/i, '');
    return t.replace(/\s+/g, ' ').replace(/^[\s,.\-:]+|[\s,.\-:]+$/g, '').trim();
  }
  var ACT_EN = { 'walk-start': 'Start walk timer', 'walk-stop': 'Finish walk', utest: 'Urine pH test', allergy: 'Add allergy', walk: 'Walk record', water: 'Water intake', meds: 'Medication', food: 'Food & treats', weight: 'Weight', poop: 'Bowel movement', pee: 'Urination',
    view: 'Open history', vax: 'Vaccination', groom: 'Grooming', train: 'Training', visit: 'Vet visit', outing: 'Outing', menu: 'Choose record type', behavior: 'Behavior record' };
  var CAT_EN = { pet: 'Pets', cafe: 'Coffee & snacks', food: 'Food', transport: 'Transport', health: 'Health', leisure: 'Leisure', beauty: 'Clothing & beauty', housing: 'Housing & bills', living: 'Household', education: 'Education', event: 'Gifts', etc: 'Other',
    salary: 'Salary', allowance: 'Allowance', support: 'Benefits & allowances', finance: 'Interest & dividends', side: 'Other income', biz: 'Business income', bizexp: 'Business expense (personal funds)' };
  var EX_EN = {}; [['벤치', 'Bench press'], ['스쿼트', 'Squat'], ['데드', 'Deadlift'], ['풀업', 'Pull-up'], ['푸시업', 'Push-up'], ['런지', 'Lunge'], ['플랭크', 'Plank']].forEach(function (x) { EX_EN[K(x[0])] = x[1]; });
  var KIND_EN = {}; [['눈 비비기', 'Eye rubbing'], ['귀 털기', 'Ear shaking'], ['긁기', 'Scratching'], ['핥기', 'Licking'], ['깨물기', 'Chewing'], ['문지르기', 'Rubbing'], ['구토', 'Vomiting'], ['재채기·기침', 'Sneezing or coughing']].forEach(function (x) { KIND_EN[K(x[0])] = x[1]; });
  var WPART_EN = {}; [['가슴', 'chest'], ['등', 'back'], ['어깨', 'shoulder'], ['팔', 'arm'], ['복근', 'abs'], ['다리', 'leg']].forEach(function (x) { WPART_EN[K(x[0])] = x[1]; });
  var PART_EN = {}; [['얼굴·눈', 'face & eyes'], ['귀', 'ears'], ['입·턱', 'mouth & chin'], ['목', 'neck'], ['가슴·배', 'chest & belly'], ['옆구리', 'sides'], ['등', 'back'], ['앞발', 'front paws'], ['뒷발', 'hind paws'], ['겨드랑이', 'armpits'], ['사타구니', 'groin'], ['꼬리', 'tail'], ['엉덩이', 'rear']].forEach(function (x) { PART_EN[K(x[0])] = x[1]; });
  var SPORT_EN = { golf: 'Golf', baseball: 'Baseball', soccer: 'Soccer', tennis: 'Tennis', running: 'Running', etc: 'Workout' };
  function dayEn(day, time) {
    if (!day) return time ? 'Today ' + time : 'Today';
    var d = new Date(day + 'T00:00:00'), now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((d - t0) / 864e5);
    var s = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (time) { var h = +time.slice(0, 2), m = time.slice(3, 5); s += ' ' + ((h % 12) || 12) + (m !== '00' ? ':' + m : '') + (h < 12 ? ' AM' : ' PM'); }
    return s;
  }
  function labelEn(o, raw, txt) {
    var amt = o.amt ? money(o.amt) : '';
    if (o.act === 'screen') return 'Open ' + (o.scren || o.scrname || 'screen');
    if (o.act === 'rec') return (o.recid === 'latest' ? 'Latest workout' : '\u201c' + String(o.recname || '').slice(0, 24) + '\u201d') + ' · ' + ({ edit: 'edit', del: 'delete', view: 'open', add: 'add details', done: 'mark done', share: 'plan together', cost: 'add budget line', in: 'stock in', use: 'use stock', waste: 'discard stock', adjust: 'adjust stock' }[o.recop] || 'open');
    if (o.svc === 'help') return 'How to use the one-line box';
    if (o.svc === 'set') return o.act === 'theme' ? 'Display · ' + ({ dark: 'dark mode', light: 'light mode', system: 'follow device' }[o.v] || 'mode') : 'Text size · ' + ({ 1: 'normal', 2: 'large', 3: 'extra large' }[o.v] || 'normal');
    switch (o.svc) {
      case 'undo': return o.act === 'edit' ? 'Edit the last record' : 'Undo the last record';
      case 'nav': if (o.scrname) return 'Open ' + o.scrname; if (o.recop) return '\u201c' + String(o.recname || '').slice(0, 24) + '\u201d · ' + ({ move: 'move', dispose: 'dispose', edit: 'edit', add: 'add details', del: 'delete', view: 'open' }[o.recop] || 'open'); return 'Open screen';
      case 'diary': return 'Diary · today\'s page';
      case 'cal': if (o.act === 'repeat' || o.rep || o.rp) return '\u201c' + String(o.title || txt || '').slice(0, 20) + '\u201d · repeating event';
        return dayEn(o.day, o.at_time) + (o.at_time ? '' : ' (all day)') + ' · “' + String(o.title || '').slice(0, 20) + '” event';
      case 'memo': return (o.act === 'remind' || o.at ? 'Sticky note with reminder' : 'Add as sticky note') + (o.day ? ' · ' + dayEn(o.day, o.at ? new Date(o.at).toTimeString().slice(0, 5) : null) : '');
      case 'asset':
        if (o.act === 'item') return 'Budget · add an item (asset)';
        return (o.act === 'income' ? 'Income ' : 'Expense ') + amt + ' — ' + (CAT_EN[o.cat] || 'Other') + (o.rep ? ' · repeats monthly' : '') + (o.inst ? ' · split over ' + o.inst + ' months' : '');
      case 'envelope': return (o.act === 'recin' ? 'Gift received' : 'Gift given') + (o.who ? ' · ' + o.who : '') + (amt ? ' ' + amt : '');
      case 'business': return o.act === 'fix' ? 'Business fixed cost' : 'Business · ' + (amt ? amt + ' ' : '') + (/^(cost|cogs|expense)$/.test(o.act) ? (o.act === 'cogs' ? 'cost of goods' : 'expense') : 'sales');
      case 'cv': return 'Add to résumé';
      case 'project': return o.task ? (o.pt ? '\u201c' + o.pt + '\u201d · ' : 'Plans · ') + 'add to-do \u201c' + String(o.task).slice(0, 24) + '\u201d' : 'Open Plans';
      case 'pet':
        if (o.act === 'behavior') return (o.pet ? o.pet + ' · ' : '') + 'Behavior — ' + (KIND_EN[o.kind] || 'other') + (o.parts && o.parts.length ? ' · ' + o.parts.map(function (p) { return PART_EN[p] || ''; }).filter(Boolean).join(', ') : '') + (o.mins ? ' · ' + (o.mins >= 60 && o.mins % 60 === 0 ? o.mins / 60 + 'h' : o.mins + ' min') + ' ago' : '');
        return (o.pet ? o.pet + ' · ' : 'Pets · ') + (ACT_EN[o.act] || 'Pet record') + (o.num ? ' ' + o.num + (o.unit || '') : '');
      case 'workout':
        if (o.act === 'gymset') { var lb = /(\d+(?:\.\d+)?)\s*(lbs?|pounds?)\b/i.exec(raw); return (EX_EN[o.ex] || 'Exercise') + (lb ? ' ' + lb[1] + ' lb' : o.w ? ' ' + o.w + 'kg' : '') + (o.reps ? ' × ' + o.reps : '') + (o.sets ? ' · ' + o.sets + ' sets' : '') + (o.start ? ' — start now' : ' — save for later'); }
        if (/^sport/.test(o.act)) return (SPORT_EN[o.sport] || 'Workout') + (o.act === 'sport-start' ? ' — start now' : ' record');
        if (o.act === 'gym') {
          var dnm = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' }[o.day] || '', pnm = WPART_EN[o.part] || '';
          if (dnm) return (o.start ? 'Start your ' : 'Load your ') + dnm + (pnm ? ' ' + pnm : '') + ' routine';
          if (pnm) return (o.start ? 'Start ' : 'Load ') + pnm + ' workout from your saved routine';
          return o.start ? 'Start today\'s workout' : 'Workout record';
        }
        if (o.act === 'diet') return 'Meal record';
        if (o.act === 'body') return o.kg ? 'My weight ' + o.kg + 'kg — body stats' : 'Body stats (weight, composition)';
        if (o.act === 'finish') return 'Finish current workout';
        return 'Workout';
    }
    return o.label;
  }
  function back(res, raw, amts) {
    if (!res) return res;
    var txt = cleanText(raw);
    var fixAmt = function (v) { if (!v) return v; for (var i = 0; i < amts.length; i++) if (v === mark(i)) return amts[i]; return v; };
    (res.list && res.list.length ? res.list : []).concat(res.top ? [res.top] : []).forEach(function (o) {
      if (!o || o.__en) return; o.__en = 1;
      if (o.amt) o.amt = fixAmt(o.amt);
      o.t = raw;
      if ('memo' in o) o.memo = txt.slice(0, 60);
      if ('body' in o) o.body = raw;
      if ('title' in o) o.title = (txt || raw).slice(0, 80);
      if ('line' in o) o.line = String(raw).replace(/^(diary|journal)\s*[:\-]\s*/i, '');
      if (o.svc === 'project') { var pm = /^「(.+?)」/.exec(String(o.label || '')); o.pt = pm ? pm[1] : ''; var tk = String(raw); if (o.pt) tk = tk.replace(new RegExp(o.pt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '); tk = tk.replace(/^\s*(add\s+to|to)\s*/i, '').replace(/^[\s,.:\-]+|[\s,.:\-]+$/g, '').replace(/\s+/g, ' ').trim(); o.task = o.task ? tk.slice(0, 120) : ''; }
      if (o.svc === 'envelope') o.who = txt.replace(/\b(wedding|funeral|gift|money|gave|sent|received|got|to|from|for|the|a|an)\b/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
      o.label = labelEn(o, raw, txt) + (o.svc === 'memo' && NEG.test(raw) ? ' — read as something not done' : '');
    });
    res.fixed = [];
    if (res.q) res.q = 'Read from photo';
    return res;
  }
  window.DS_QA_EN = {
    toEngine: toEngine,
    wrap: function (core) {
      return function (raw, o) {
        if (/[ㄱ-ㆎ가-힣]/.test(String(raw || ''))) return core(raw, o);   // 한국어 한 줄은 그대로
        var e = toEngine(raw);
        window.DS_QA_RAW = String(raw || '');   /* 내 기록 이름(영어 그대로)을 찾을 때 쓰는 원문 */
        try { return back(core(e.s, o), raw, e.amts); } finally { window.DS_QA_RAW = ''; }
      };
    }
  };
})();
