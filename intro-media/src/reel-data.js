/* 인스타그램용 세로 영상(9:16) 문구 — 장면 화면은 svc-data.js 를 그대로 씁니다(가상 예시 데이터).
   hooks: 장면 번호 순서대로 첫 화면에 크게 띄우는 한 문장. hl: 「하이라이트」 영상에 넣을 장면 3개. */
const REEL = {
asset:    { hl: [0, 2, 3], hook: '산 가격이 아니라 지금의 가치를 봅니다', hooks: ['내 물건은 지금 얼마의 가치입니까', '영수증 사진 한 장으로 등록합니다', '노트북을 하루 쓰는 데 얼마가 듭니까', '팔기 전에 손익부터 확인합니다', '집안 자산을 가족과 함께 봅니다'] },
pet:      { hl: [0, 2, 3], hook: '돌봄 기록을 가족 모두가 함께 봅니다', hooks: ['오늘 물은 충분히 마셨습니까', '다음 접종일을 기억하고 있습니까', '함께 산책하는 아이들은 한 번만 고릅니다', '이 사료가 우리 아이에게 맞습니까', '돌봄 기록을 가족이 이어 씁니다'] },
cv:       { hl: [0, 3, 4], hook: '이력서는 한 번 정리하고 계속 씁니다', hooks: ['이력서를 지원할 때마다 새로 씁니까', '항목이 많아도 한꺼번에 정리합니다', '영문 이력서가 필요합니까', '이력서를 원하는 사람에게만 보여 줍니다', '누가 내 이력서를 열어 봤습니까'] },
workout:  { hl: [0, 2, 4], hook: '종목이 달라도 기록은 한곳에 쌓입니다', hooks: ['이번 주에 며칠 운동했습니까', '몸 그림을 눌러 오늘 운동을 고릅니다', '세트마다 완료 버튼 하나면 됩니다', '골프 18홀도 내 방식대로 기록합니다', '어느 부위를 덜 했는지 알려 줍니다'] },
envelope: { hl: [0, 1, 3], hook: '주고받은 경조사비를 장부로 남깁니다', hooks: ['누구에게 얼마를 보냈는지 기억합니까', '이번 축의금은 얼마로 해야 합니까', '그분과 주고받은 내역을 한 번에 봅니다', '아직 답례하지 못한 분이 있습니까', '엑셀에 적어 둔 장부를 옮겨 옵니다'] },
business: { hl: [1, 2, 3], hook: '매출을 적으면 손익이 계산됩니다', hooks: ['우리 가게에 맞는 장부로 시작합니다', '오늘 매출을 바로 적습니다', '이번 달에 얼마가 남았습니까', '지출이 어디서 늘었습니까', '유통기한이 임박한 재고를 알려 줍니다'] }
};
const REEL_ORDER = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'];

/* 「새 기능·다른 점」 묶음(2026-11-12): ?set=new 로 서비스마다 한 편(장면 4개, len=30 이면 30초). 최근에 더한 기능과 이 서비스만의 방식을 중심으로 고릅니다. */
const REEL_NEW = {
asset:    { hl: [0, 2, 3, 4], hook: '물건을 하루 쓰는 데 얼마가 듭니까' },
pet:      { hl: [0, 1, 2, 4], hook: '약 먹였는지, 가족 모두가 바로 압니다' },
cv:       { hl: [0, 2, 3, 4], hook: '이력서를 메일로 한 번에 보냅니다' },
workout:  { hl: [2, 0, 1, 4], hook: '내 기록이 다음 목표를 알려 줍니다' },
envelope: { hl: [0, 1, 2, 3], hook: '다음 경조사비, 내 기록으로 정합니다' },
business: { hl: [0, 2, 3, 4], hook: '회계를 몰라도 손익을 확인합니다' }
};

/* 「오늘의 업데이트」 한 편(2026-11-13): ?s=today — 여섯 서비스(A·P·C·W·E·B)에 그날 더한 기능을 한 장면씩. 화면은 모두 가상 예시입니다.
   실제로 작동하는 기능만 넣습니다. 경조사·사업은 그날 함께 바뀐 공통 기능(홈 캘린더·2단계 인증)을 그 서비스의 쓰임으로 보여 줍니다. */
const REEL_TODAY = {
date: '2026.11.13 업데이트',
hook: '오늘 DATASMITH에<br>더해진 기능',
scenes: {
asset: { h: '줄마다 코멘트를 남기고<br>@로 부릅니다', pts: ['줄별 코멘트', '@로 부르기', '늘었는지 줄었는지'], tab: '관리', scroll: 130, blocks: [
  { t: 'list', title: '매달 나가는 돈', rows: [['관리비', '지난달보다 12,000원 늘었습니다', '184,000원'], ['대출 이자', '코멘트 2개', '320,000원'], ['통신비', '지난달과 같습니다', '62,000원']] },
  { t: 'raw', html: '<div class="lab">대출 이자 · 코멘트</div><div style="font-size:13px;line-height:1.7;margin-top:6px"><b style="color:var(--c)">@가족 B(예시)</b> 이번 달 이자가 올랐습니다. 확인해 보시길 바랍니다.</div><div class="sm" style="margin-top:6px">부른 사람에게 알림이 갑니다</div>' }] },
pet: { h: '품종에 맞춘<br>건강 참고', pts: ['품종별 흔한 문제', '최근 기록과 함께', '진단이 아닌 참고용'], tab: '오늘', blocks: [
  { t: 'raw', html: '<div style="font-size:12px;line-height:1.6;font-weight:600">수의사의 소견이 아닙니다. 걱정되는 점은 동물병원에서 확인하시길 바랍니다.</div>' },
  { t: 'list', title: '포메라니안(예시)', rows: [['무릎', '미끄럽지 않은 바닥이 도움이 됩니다', '참고'], ['치아', '양치한 지 9일이 지났습니다', '살펴보기'], ['호흡', '더운 날 산책은 짧게 합니다', '참고']] },
  { t: 'tiles', items: [['목욕', '3', '일 뒤', null, '주기 14일'], ['양치', '9', '일 전', null, '주기 3일']] }] },
cv: { h: '이력서 표현을<br>점검합니다', pts: ['바꾸면 좋은 말은 빨간색', '좋은 표현은 CV 색', '바꿀 말 추천'], tab: '관리', blocks: [
  { t: 'raw', html: '<div class="lab">소개</div><div style="font-size:13.5px;line-height:1.9;margin-top:6px">맡은 일을 <b style="color:#FF8A80;background:rgba(255,138,128,.16);padding:1px 5px;border-radius:5px">열심히</b> 해 왔습니다. 가상 앱을 새로 고쳐 전환율을 <b style="color:var(--c);background:rgba(var(--rgb),.18);padding:1px 5px;border-radius:5px">18% 개선</b>했습니다.</div>' },
  { t: 'raw', html: '<div class="lab">표현 점검</div><div style="font-size:12.5px;line-height:1.7;margin-top:6px"><b style="color:#FF8A80">열심히</b> — 얼마나 했는지 알 수 없는 말입니다. 한 일과 결과를 숫자로 적어 보시길 바랍니다.</div><div style="font-size:12.5px;line-height:1.7;margin-top:8px"><b style="color:var(--c)">18% 개선</b> — 결과를 숫자로 보여 주는 좋은 표현입니다.</div>' }] },
workout: { h: '운동 분석에<br>나이와 인바디를 반영합니다', pts: ['운동량 분석', '부위별 근육량', '참고용 안내'], tab: '대시보드', blocks: [
  { t: 'kpis', items: [['이번 주 운동', '4회', '지난주보다 1회 많습니다'], ['총 볼륨', '12,400kg', '예시']] },
  { t: 'hbars', title: '부위별 운동량', items: [['가슴', 72, '72%'], ['등', 48, '48%'], ['다리', 24, '24%']] },
  { t: 'glance', text: '다리 운동이 적습니다. 50대는 세트 사이에 조금 더 쉬시길 바랍니다. 참고용입니다.' }] },
envelope: { h: '경조사 일정에<br>장소까지 적습니다', pts: ['홈 캘린더', '장소·끝나는 시각', '고치기·반복'], tab: '대시보드', scroll: 150, blocks: [
  { t: 'list', title: '11월 일정', rows: [['11.21 이준호(예시) 결혼', '12:30–14:00 · 예시웨딩홀', '예정'], ['11.28 동창 모임(예시)', '매달 반복', '반복']] },
  { t: 'form', fields: [['장소', '예시웨딩홀 3층'], ['끝나는 시각', '14:00']], btn: '고친 내용 저장', done: '저장했습니다.' }] },
business: { h: '장부를 2단계 인증으로<br>한 번 더 지킵니다', pts: ['모든 회원이 켤 수 있음', '로그인할 때마다 코드 확인', '선택 사항'], tab: '대시보드', blocks: [
  { t: 'form', fields: [['인증 앱의 코드 6자리', '482 913']], btn: '확인', done: '확인했습니다. 장부를 엽니다.' },
  { t: 'kpis', items: [['11월 매출', '1,240만원', '예시'], ['영업이익', '310만원', '예시']] }] }
} };

/* 서비스별 「업데이트」 한 편(2026-11-13): ?s=<서비스>&k=hl&set=upd — 첫 장면은 REEL_TODAY 의 그 서비스 장면, 이어서 아래 두 장면(모두 가상 예시).
   실제로 작동하는 기능만. 경조사·사업은 11월 13일에 서비스 고유 변경이 없어 11월 12일 변경을 함께 담고 날짜를 「11월 업데이트」로 적습니다. */
const REEL_UPD = {
asset: { date: '11.13 업데이트', hook: '함께 보는 자산에<br>코멘트를 남깁니다', scenes: [
  { h: '매달 달라지는 돈,<br>늘었는지 바로 봅니다', pts: ['지난번과 비교', '늘어남·줄어듦 표시'], tab: '관리', blocks: [
    { t: 'kpis', items: [['관리비 · 11월', '184,000원', '지난달보다 12,000원 늘었습니다'], ['전기 요금 · 11월', '41,000원', '지난달보다 6,000원 줄었습니다']] },
    { t: 'bars', title: '관리비(만원)', vals: [16.1, 16.8, 17.2, 17.2, 18.4], labels: ['7월', '8월', '9월', '10월', '11월'], note: '예시 금액' }] },
  { h: '코멘트를 볼 사람도<br>직접 정합니다', pts: ['함께 보는 모두', '지정한 사람만'], tab: '관리', blocks: [
    { t: 'chips', items: ['함께 보는 모두', '지정한 사람만'], on: 1 },
    { t: 'check', title: '볼 사람', rows: ['가족 B(예시)', '가족 C(예시)'] },
    { t: 'raw', html: '<div class="lab">알림</div><div style="font-size:13px;line-height:1.7;margin-top:6px">가족 A(예시)님이 「대출 이자」에서 부르셨습니다</div><div class="sm" style="margin-top:4px">누르면 그 줄로 바로 갑니다</div>' }] }] },
pet: { date: '11.13 업데이트', hook: '기록이 쌓이면<br>돌봄이 쉬워집니다', scenes: [
  { h: '접종·목욕 뒤의 변화를<br>겹쳐서 봅니다', pts: ['뒤 48시간과 평소 비교', '대시보드 한 영역'], tab: '오늘', blocks: [
    { t: 'raw', html: '<div class="lab">기록 사이의 연관</div><div style="font-size:13px;font-weight:600;line-height:1.7;margin-top:6px">종합백신 접종 뒤 48시간</div>' },
    { t: 'hbars', title: '평소(14일)와 비교', items: [['밥 먹은 양', 68, '68%'], ['산책 시간', 55, '55%'], ['물 마신 양', 112, '112%']] },
    { t: 'glance', text: '접종 뒤 2일 동안 밥과 산책이 줄었습니다. 참고용이며 진단이 아닙니다.' }] },
  { h: '목욕·양치할 날을<br>알려 드립니다', pts: ['주기는 직접 정함', '알림은 끌 수 있음'], tab: '오늘', blocks: [
    { t: 'tiles', items: [['목욕', '0', '일 남음', 100, '주기 14일'], ['양치', '2', '일 남음', 34, '주기 3일']] },
    { t: 'raw', html: '<div class="lab">알림</div><div style="font-size:13px;line-height:1.7;margin-top:6px">오늘은 목욕할 날입니다 · 포메라니안(예시)</div>' },
    { t: 'list', title: '지난 기록', rows: [['10.30 목욕', '집에서 · 귀 청소 함께', '14일 전'], ['11.11 양치', '보호자 B(예시)', '2일 전']] }] }] },
cv: { date: '11.13 업데이트', hook: '이력서의 말,<br>적는 동안 점검합니다', scenes: [
  { h: '줄임말은 「바꾸기」<br>한 번으로 고칩니다', pts: ['누를 때만 바뀜', '글은 어디로도 보내지 않음'], tab: '관리', blocks: [
    { t: 'raw', html: '<div class="lab">경력 설명</div><div style="font-size:13.5px;line-height:1.9;margin-top:6px">카페 <b style="color:#FF8A80;background:rgba(255,138,128,.16);padding:1px 5px;border-radius:5px">알바</b>로 2년 일했습니다.</div>' },
    { t: 'raw', html: '<div style="display:flex;gap:10px;align-items:center"><div style="flex:1;font-size:12.5px;line-height:1.7"><b style="color:#FF8A80">알바</b> — 줄임말입니다. 「아르바이트」로 적어 주시길 바랍니다.</div><div class="btn" style="height:34px;padding:0 14px;font-size:12.5px">바꾸기</div></div>' },
    { t: 'raw', html: '<div class="lab">바꾼 뒤</div><div style="font-size:13.5px;line-height:1.9;margin-top:6px">카페 아르바이트로 <b style="color:var(--c);background:rgba(var(--rgb),.18);padding:1px 5px;border-radius:5px">2년</b> 일했습니다.</div>' }] },
  { h: '숫자와 분명한 동사는<br>CV 색으로 표시합니다', pts: ['좋은 표현 표시', '참고용'], tab: '관리', blocks: [
    { t: 'raw', html: '<div class="lab">프로젝트 설명</div><div style="font-size:13.5px;line-height:1.9;margin-top:6px">결제 화면을 <b style="color:var(--c);background:rgba(var(--rgb),.18);padding:1px 5px;border-radius:5px">설계</b>하고 이탈률을 <b style="color:var(--c);background:rgba(var(--rgb),.18);padding:1px 5px;border-radius:5px">12% → 7%</b>로 낮췄습니다. <b style="color:#FF8A80;background:rgba(255,138,128,.16);padding:1px 5px;border-radius:5px">다양한</b> 실험을 했습니다.</div>' },
    { t: 'raw', html: '<div style="font-size:12.5px;line-height:1.7"><b style="color:var(--c)">12% → 7%</b> — 결과를 숫자로 보여 줍니다.</div><div style="font-size:12.5px;line-height:1.7;margin-top:8px"><b style="color:#FF8A80">다양한</b> — 몇 개인지 알 수 없습니다. 실제 개수로 바꿔 보시길 바랍니다.</div>' }] }] },
workout: { date: '11.13 업데이트', hook: '내 몸에 맞춘<br>운동 분석', scenes: [
  { h: '인바디의 부위별 근육량도<br>함께 적습니다', pts: ['팔·몸통·다리', '좌우 차이 안내'], tab: '설정', blocks: [
    { t: 'form', fields: [['오른팔 근육량', '3.1kg'], ['왼팔 근육량', '2.7kg'], ['몸통 근육량', '24.8kg']], btn: '저장하기', done: '저장했습니다.' },
    { t: 'glance', text: '오른팔과 왼팔의 차이가 10% 이상입니다. 한쪽씩 하는 운동을 섞어 보시길 바랍니다. 참고용입니다.' }] },
  { h: '식단 목표도<br>내 몸을 보고 제안합니다', pts: ['감량·유지·증량', '목표는 직접 정함'], tab: '대시보드', blocks: [
    { t: 'chips', items: ['감량', '유지', '증량'], on: 1 },
    { t: 'kpis', items: [['체지방률', '22%', '예시'], ['골격근량', '31.5kg', '예시']] },
    { t: 'glance', text: '지금 몸 상태로는 유지가 무리 없습니다. 50대는 단백질을 조금 더 챙기시길 바랍니다. 참고용입니다.' }] }] },
envelope: { date: '11월 업데이트', hook: '경조사 일정과 장부를<br>더 쉽게 봅니다', scenes: [
  { h: '해마다 돌아오는 날은<br>반복으로 넣습니다', pts: ['홈 캘린더', '매일·매주·매달·매년'], tab: '대시보드', blocks: [
    { t: 'form', fields: [['일정', '부모님 결혼기념일(예시)'], ['반복', '매년 · 5번']], btn: '저장하기', done: '5개의 일정을 넣었습니다.' },
    { t: 'list', title: '넣은 일정', rows: [['2026.11.28', '부모님 결혼기념일(예시)', '반복'], ['2027.11.28', '부모님 결혼기념일(예시)', '반복']] }] },
  { h: '숫자를 누르면<br>그 내역만 보여 드립니다', pts: ['보낸·받은 경조사비', '걸러진 목록으로 이동'], tab: '관리', blocks: [
    { t: 'kpis', items: [['올해 보낸', '85만원', '7건 · 눌러서 보기'], ['올해 받은', '40만원', '2건']] },
    { t: 'glance', text: '보낸 경조사비 7건만 보여 드립니다.' },
    { t: 'list', title: '장부', rows: [['11.02 이준호(예시)', '결혼 · 친구', '보냄 10만'], ['11.09 박하윤(예시)', '돌 · 지인', '보냄 5만'], ['10.18 정다은(예시)', '장례 · 동료', '보냄 10만']] }] }] },
business: { date: '11월 업데이트', hook: '장부를 더 안전하게,<br>입력은 더 빠르게', scenes: [
  { h: '자주 쓰는 메모는<br>단추로 이어 씁니다', pts: ['자주 쓴 낱말 단추', '몇 글자로 이어 쓰기'], tab: '입력', blocks: [
    { t: 'form', fields: [['금액', '132,000원'], ['메모 (선택)', '원두 납품']], btn: '저장하기', done: '저장했습니다.' },
    { t: 'chips', items: ['원두', '납품', '임대료', '포장재', '택배'], on: 0 }] },
  { h: '매출을 누르면<br>그 달 내역이 열립니다', pts: ['금액 큰 순서', '입력 화면에서 보기'], tab: '대시보드', blocks: [
    { t: 'kpis', items: [['11월 매출', '1,240만원', '눌러서 보기'], ['영업이익', '310만원', '예시']] },
    { t: 'list', title: '11월 매출 내역', rows: [['11.08 단체 주문(예시)', '카드', '86만원'], ['11.03 정기 납품(예시)', '계좌', '64만원'], ['11.11 매장 판매', '카드', '41만원']] }] }] }
};
