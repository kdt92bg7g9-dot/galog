/* 받침 있는 반려동물 이름은 문장 속에서 「이」를 붙여 부릅니다(탄 → 탄이의·탄이가, 리즈 → 리즈의). 2026-11-13 대표 지시. 알림의 같은 규칙은 서버 ds_ko_name_i. */
window.petI = function (n) { n = String(n == null ? '' : n); var c = n.charCodeAt(n.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? n + '이' : n; };
/* Pet · 정적 데이터 (종·품종·알러전 사전·시드)
   데이터만 수정하면 앱 전체 기준이 바뀝니다. */

/* =========================================================
   Pet — 반려동물 종합 케어 다이어리 (prototype)
   Single-file app. All state in localStorage.
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const fmtDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
const rel = (iso) => {
  const diff = (Date.now() - new Date(iso).getTime()) / 60000;
  if (diff < 1) return '방금';
  if (diff < 60) return Math.round(diff) + '분 전';
  if (diff < 1440) return Math.round(diff / 60) + '시간 전';
  return Math.round(diff / 1440) + '일 전';
};

/* ---------------- species ---------------- */
const ICON = {
  dog: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 11.2a4 4 0 0 1 8 0v2.9a4 4 0 0 1-8 0z"/><path d="M8 10.6C6.2 9.5 4.6 10.7 4.9 12.9c.2 1.6 1.5 2.8 2.9 2.3"/><path d="M16 10.6c1.8-1.1 3.4.1 3.1 2.3-.2 1.6-1.5 2.8-2.9 2.3"/><path d="M10.9 14.2h2.2"/></svg>`,
  cat: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.6" r="5.1"/><path d="M8.5 10.4 7.2 5.4l4 2.5"/><path d="M15.5 10.4l1.3-5-4 2.5"/><path d="M10.2 13.4h.01M13.8 13.4h.01"/><path d="M11.2 15.9h1.6"/></svg>`,
  bird: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11.6" cy="10" r="4.3"/><path d="M15.9 9.2 20 10.7l-3.9 1.7"/><path d="M10.2 14.1v3.4M13.2 14.1v3.4"/><path d="M9.1 17.5h1.4M12.1 17.5h1.4"/><path d="M10.2 9.7h.01"/></svg>`,
  rabbit: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="15.2" rx="4.5" ry="4.6"/><path d="M9.7 11C8.9 7.7 9.3 5.1 10.3 5.1s1.4 2.6 1.2 5.7"/><path d="M14.3 11c.8-3.3.4-5.9-.6-5.9s-1.4 2.6-1.2 5.7"/><path d="M11.2 15.4h1.6"/></svg>`,
  hamster: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14.2a6 6 0 0 1 12 0c0 3.1-2.7 4.9-6 4.9s-6-1.8-6-4.9z"/><circle cx="8.2" cy="7.6" r="1.7"/><circle cx="15.8" cy="7.6" r="1.7"/><path d="M9.7 12.4h.01M14.3 12.4h.01"/><path d="M11.2 15.2h1.6"/><path d="M4.4 15.6 5.7 14M19.6 15.6 18.3 14"/></svg>`,
  reptile: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="11.6" cy="13" rx="5.2" ry="2.7"/><circle cx="17.9" cy="11.9" r="1.8"/><path d="M6.6 13.8 3.9 16.2M10 15.4 9 18.2M13.6 15.4l1 2.8"/><path d="M18.3 11.3h.01"/></svg>`,
  fish: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="9.6" cy="12" rx="5.6" ry="3.9"/><path d="M15.2 12 20 8.8v6.4L15.2 12z"/><path d="M7.4 11.2h.01"/><path d="M8.6 9.4c1 1.7 1 3.5 0 5.2"/></svg>`,
  other: `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="15" r="3.1"/><circle cx="7.5" cy="10.6" r="1.5"/><circle cx="10.6" cy="8.6" r="1.5"/><circle cx="13.6" cy="8.6" r="1.5"/><circle cx="16.6" cy="10.6" r="1.5"/></svg>`
};

const SPECIES = {
  dog: {
    label: '강아지', en: 'DOG',
    breeds: ['말티즈', '푸들', '포메라니안', '꼬뚱 드 툴레아', '비숑 프리제', '시츄', '요크셔테리어', '웰시코기', '골든리트리버', '진돗개', '프렌치 불독', '시바견', '비글', '닥스훈트', '믹스견'],
    members: ['닭고기', '소고기', '돼지고기', '유제품', '밀', '옥수수', '대두', '계란', '양고기', '생선', '땅콩'],
    care: [
      { k: 'walk', label: '산책 다녀오기', hint: '20분' },
      { k: 'water', label: '물그릇 세척·교체', hint: '1일 1회' },
      { k: 'stool', label: '배변 상태 확인', hint: '오늘' },
      { k: 'skin', label: '피부·귀 상태 확인', hint: '가려움 체크' }
    ],
    careNote: '산책은 밥 먹고 30분 뒤가 소화에 좋습니다.'
  },
  cat: {
    label: '고양이', en: 'CAT',
    breeds: ['코리안 숏헤어', '러시안 블루', '페르시안', '스코티시 폴드', '먼치킨', '벵갈', '믹스'],
    members: ['닭고기', '생선', '유제품', '소고기', '밀', '옥수수', '계란', '대두', '갑각류'],
    care: [
      { k: 'litter', label: '화장실 정리·배변 확인', hint: '2회' },
      { k: 'water', label: '물그릇 세척·교체', hint: '1일 1회' },
      { k: 'play', label: '놀이 10분', hint: '활동량' },
      { k: 'groom', label: '그루밍·털 상태', hint: '헤어볼' }
    ],
    careNote: '고양이는 물을 잘 안 마셔서 습식을 얼마나 먹는지도 함께 봐 주시길 바랍니다.'
  },
  bird: {
    label: '조류', en: 'BIRD',
    breeds: ['앵무새', '코뉴어', '호금조', '금강앵무', '모란앵무', '카나리아', '직접 입력'],
    members: ['씨앗·곡물', '견과류', '계란', '유제품', '과일', '닭고기', '첨가물'],
    care: [
      { k: 'cage', label: '케이지 청소', hint: '1일 1회' },
      { k: 'feather', label: '깃털 상태 확인', hint: '자해·탈모' },
      { k: 'bath', label: '목욕·분무', hint: '주 2회' },
      { k: 'voice', label: '발성·활동량', hint: '컨디션' }
    ],
    careNote: '아보카도·초콜릿·양파는 새에게 독이 될 수 있습니다.'
  },
  rabbit: {
    label: '토끼', en: 'RABBIT',
    breeds: ['네덜란드 드워프', '라이언헤드', '미니 렉스', '앙고라', '믹스'],
    members: ['건초(알팔파)', '건초(티모시)', '곡물', '과일', '채소', '유제품', '첨가물'],
    care: [
      { k: 'hay', label: '건초 보충', hint: '무제한' },
      { k: 'poop', label: '배변 구슬 확인', hint: '크기·수' },
      { k: 'teeth', label: '치아·이빨 길이', hint: '주 1회' },
      { k: 'water', label: '물그릇 교체', hint: '1일 1회' }
    ],
    careNote: '건초가 하루 먹이의 70% 이상이면 좋습니다.'
  },
  hamster: {
    label: '햄스터', en: 'HAMSTER',
    breeds: ['시리아', '드워프', '로보로브스키', '중국햄스터', '믹스'],
    members: ['씨앗·곡물', '견과류', '채소', '과일', '계란', '유제품', '첨가물'],
    care: [
      { k: 'wheel', label: '쳇바퀴 활동 확인', hint: '야행성' },
      { k: 'pouch', label: '볼주머니 상태', hint: '부종 체크' },
      { k: 'bedding', label: '베딩 교체', hint: '주 1회' },
      { k: 'teeth', label: '앞니 길이', hint: '주 1회' }
    ],
    careNote: '볼주머니에 먹이를 오래 두면 상할 수 있습니다.'
  },
  reptile: {
    label: '파충류', en: 'REPTILE',
    breeds: ['레오파드 게코', '크레스티드 게코', '비어디 드래곤', '볼파이톤', '거북', '직접 입력'],
    members: ['곤충(귀뚜라미)', '생먹이', '채소', '과일', '유제품', '첨가물'],
    care: [
      { k: 'temp', label: '온도·습도 기록', hint: '아침/저녁' },
      { k: 'shed', label: '탈피 상태', hint: '주 1회' },
      { k: 'feed', label: '먹이 준 뒤 소화 확인', hint: '48시간' },
      { k: 'clean', label: '사육장 청소', hint: '주 1회' }
    ],
    careNote: '종마다 알맞은 온도가 다릅니다. 꼭 우리 아이 종의 기준을 확인해 주시길 바랍니다.'
  },
  fish: {
    label: '물고기', en: 'FISH',
    breeds: ['구피', '베타', '금붕어', '네온테트라', '코리도라스', '직접 입력'],
    members: ['어분', '새우·갑각류', '곡물', '첨가물'],
    care: [
      { k: 'water', label: '수온 확인', hint: '1일 2회' },
      { k: 'change', label: '부분 환수', hint: '주 1회' },
      { k: 'feed', label: '남은 사료 치우기', hint: '먹이 준 뒤' },
      { k: 'check', label: '유영·지느러미 상태', hint: '컨디션' }
    ],
    careNote: '먹이를 너무 많이 주면 물이 가장 빨리 나빠집니다.'
  },
  other: {
    label: '직접 입력', en: 'OTHER',
    breeds: [],
    members: ['닭고기', '소고기', '유제품', '곡물', '계란', '생선', '첨가물'],
    care: [
      { k: 'feed', label: '급여 기록', hint: '1일 1회' },
      { k: 'water', label: '물 교체', hint: '1일 1회' },
      { k: 'state', label: '컨디션 확인', hint: '활동량' }
    ],
    careNote: ''
  }
};

/* ---------------- allergen dictionary ---------------- */
/* risk = 해당 성분 자체의 알러지 유발 기저 위험도(0-100) */
const ALLERGENS = {
  chicken: { label: '닭고기', group: '단백질', risk: 95, keys: ['닭고기', '가수분해닭', '닭간', '닭지방', '닭연골', '닭뼈', '닭가슴', '닭안심', '닭다리', '닭발', '닭봉', '닭목', '계육', '치킨', 'chicken', '닭'] },
  beef: { label: '소고기', group: '단백질', risk: 92, keys: ['소고기', '쇠고기', '우육', '비프', '가수분해소', '소간', '소안심', '소등심', '소갈비', '소심장', '소우둔', 'beef', '소기름', '우지', '소지방', '소고기분', '소고기단백', '쇠고기분'] },
  lamb: { label: '양고기', group: '단백질', risk: 88, keys: ['양고기', '양육', '램', 'lamb'] },
  duck: { label: '오리고기', group: '단백질', risk: 84, keys: ['오리고기', '오리지방', '오리가슴', '오리안심', '오리목', '오리', 'duck'] },
  turkey: { label: '칠면조', group: '단백질', risk: 83, keys: ['칠면조', '터키', 'turkey'] },
  fish: { label: '생선·어류', group: '단백질', risk: 90, keys: ['연어', '참치', '명태', '대구', '어유', '어분', '어류', '생선', '고등어', '멸치', '폴락', '청어', 'salmon', 'tuna', 'fish', '황태', '북어', '가자미', '정어리', '꽁치', '삼치', '어패류', '피쉬', '연어유', '생선단백'] },
  pork: { label: '돼지고기', group: '단백질', risk: 86, keys: ['돼지고기', '돼지', '돈육', '돈지', '돈피', '포크', '가수분해돼지', 'pork'] },
  egg: { label: '계란', group: '단백질', risk: 88, keys: ['계란', '난백', '난황', '알부민', 'egg', '달걀', '전란', '난각', '에그', '난분', '계란분'] },
  dairy: { label: '유제품', group: '단백질', risk: 86, keys: ['우유', '유청', '카제인', '치즈', '버터', '탈지분유', '전지분유', '유당', '요구르트', 'milk', 'cheese', 'whey', 'casein', '분유', '락토오스', '유단백', '우유단백', '유장', '체다'] },
  shellfish: { label: '갑각류', group: '단백질', risk: 88, keys: ['새우', '꽃게', '홍게', '게살', '갑각', '크릴', 'shrimp', 'crab', 'krill'] },
  wheat: { label: '밀·글루텐', group: '곡물', risk: 82, keys: ['밀가루', '소맥', '글루텐', '밀기울', '듀럼', 'wheat', 'gluten', '밀', '통밀', '밀단백', '밀전분', '밀글루텐'] },
  corn: { label: '옥수수', group: '곡물', risk: 77, keys: ['옥수수전분', '옥수수글루텐', '옥수수', '콘', 'corn', 'maize'] },
  soybean: { label: '대두·콩', group: '곡물', risk: 80, keys: ['대두유', '대두박', '대두', '콩', '소이', 'soy', 'soya', 'soybean'] },
  rice: { label: '쌀', group: '곡물', risk: 62, keys: ['현미', '백미', '쌀겨', '쌀', 'rice', '찹쌀', '쌀가루', '쌀전분', '쌀분'] },
  potato: { label: '감자', group: '곡물', risk: 58, keys: ['감자', 'potato'] },
  peanut: { label: '땅콩·견과', group: '기타', risk: 86, keys: ['땅콩', '피칸', '호두', '아몬드', '캐슈', '견과', '피넛', 'peanut', 'pecan', 'walnut', 'almond'] },
  beet: { label: '비트펄프', group: '기타', risk: 40, keys: ['비트', '사탕무', 'beet'] },
  yeast: { label: '효모', group: '기타', risk: 46, keys: ['효모', '이스트', 'yeast'] },
  additive: { label: '인공 첨가물', group: '첨가물', risk: 54, keys: ['착색', '색소', '보존료', '산화방지', '합성향', '에톡시퀸', '프로필렌글리콜', '글루타민산'] },
  flavor: { label: '착향료', group: '첨가물', risk: 34, keys: ['착향료', '향료', 'flavor'] }
};

/* 교차 반응: 보유 알러지 -> {성분키: 계수} */
const CROSS = {
  chicken: { turkey: 0.55, duck: 0.28, egg: 0.22 },
  beef: { dairy: 0.42, lamb: 0.28 },
  dairy: { beef: 0.42 },
  fish: { shellfish: 0.22 },
  wheat: { corn: 0.18 },
  peanut: { soybean: 0.2 },
  egg: { chicken: 0.25 },
  lamb: { beef: 0.3 },
  salmon: { fish: 0.5 }
};

const MEMBER_KEY = {
  '닭고기': 'chicken', '소고기': 'beef', '돼지고기': 'pork', '돼지': 'pork', '양고기': 'lamb', '오리고기': 'duck',
  '생선': 'fish', '계란': 'egg', '유제품': 'dairy', '갑각류': 'shellfish',
  '밀': 'wheat', '옥수수': 'corn', '대두': 'soybean', '쌀': 'rice',
  '땅콩': 'peanut', '땅콩·견과': 'peanut', '견과류': 'peanut', '곡물': 'wheat',
  '씨앗·곡물': 'wheat', '건초(알팔파)': 'wheat', '건초(티모시)': 'wheat',
  '채소': 'beet', '과일': 'beet', '첨가물': 'additive', '인공첨가물': 'additive',
  '생선·어류': 'fish', '소고기·유제품': 'beef', '어분': 'fish', '새우·갑각류': 'shellfish',
  '곤충(귀뚜라미)': 'chicken', '생먹이': 'chicken'
};

/* ---------------- plan fields ---------------- */
const PLAN_FIELDS = [
  { k: 'mealsPerDay', label: '하루 급여 횟수', unit: '회', better: 'up', step: 1 },
  { k: 'portionG', label: '1회 급여량', unit: 'g', better: 'flat', step: 5 },
  { k: 'treatPct', label: '간식 비중', unit: '%', better: 'down', step: 1 },
  { k: 'proteinCount', label: '단백질원 종류', unit: '종', better: 'down', step: 1 },
  { k: 'exposureWeek', label: '알러지 노출', unit: '회/주', better: 'down', step: 1 },
  { k: 'observeDays', label: '관찰 기간', unit: '일', better: 'up', step: 1 }
];

/* ---------------- seed ---------------- */
function seed() {
  const now = new Date();
  const iso = (h, m = 0, ago = 0) => { const d = new Date(now); d.setDate(d.getDate() - ago); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const d = daysAgo;
  const logs = [
    { id: uid(), ts: iso(7, 40, 0), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 42, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(12, 20, 0), type: '간식', name: '오리 목뼈', brand: '네추럴코어', amount: 1, unit: '개', ingredients: '오리고기,오리연골', reaction: [], note: '', risk: 4 },
    { id: uid(), ts: iso(8, 10, 1), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 45, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(19, 30, 1), type: '간식', name: '닭가슴살 육포', brand: '바우와우', amount: 2, unit: '개', ingredients: '닭가슴살', reaction: ['가려움'], note: '저녁 산책 후 발바닥을 계속 핥음', risk: 82 },
    { id: uid(), ts: iso(8, 5, 2), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 45, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(18, 45, 2), type: '수제', name: '닭가슴살 + 현미', brand: '직접 조리', amount: 60, unit: 'g', ingredients: '닭가슴살,현미,당근', reaction: ['가려움', '발진'], note: '귀 뒤쪽 발진 발견', risk: 88 },
    { id: uid(), ts: iso(8, 0, 3), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 45, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(12, 30, 3), type: '간식', name: '오리 목뼈', brand: '네추럴코어', amount: 1, unit: '개', ingredients: '오리고기,오리연골', reaction: [], note: '', risk: 4 },
    { id: uid(), ts: iso(19, 10, 3), type: '간식', name: '연어 트릿', brand: '피쉬4독', amount: 3, unit: '개', ingredients: '연어,감자,글리세린', reaction: [], note: '', risk: 12 },
    { id: uid(), ts: iso(8, 15, 4), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 45, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(18, 20, 4), type: '습식', name: '오리 파테', brand: '네추럴코어', amount: 40, unit: 'g', ingredients: '오리고기,오리간,물,전분', reaction: [], note: '', risk: 5 },
    { id: uid(), ts: iso(8, 0, 5), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 45, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(13, 0, 5), type: '간식', name: '치즈 큐브', brand: '독&델리', amount: 2, unit: '개', ingredients: '우유,치즈,밀가루', reaction: [], note: '', risk: 64 },
    { id: uid(), ts: iso(8, 20, 6), type: '사료', name: '알러지 케어 사료(예시)', brand: '○○사료', amount: 45, unit: 'g', ingredients: '쌀,가수분해깃털단백질,동물성지방,비트펄프,미네랄,어유', reaction: [], note: '', risk: 6 },
    { id: uid(), ts: iso(21, 0, 6), type: '영양제', name: '오메가3', brand: '펫메디', amount: 1, unit: '캡슐', ingredients: '어유,비타민E', reaction: [], note: '', risk: 8 }
  ];

  const posts = [
    {
      id: 'p1', author: '몽치보호자', petName: '몽치', species: 'dog', mine: true,
      ts: new Date(Date.now() - 3 * 3600e3).toISOString(),
      title: '닭고기·밀 알러지인데 간식 비중이 38%입니다. 이대로 가도 되겠습니까?',
      body: '알러지 케어 사료로 바꾼 지 2주 됐는데, 산책 후 간식을 자꾸 달라고 해서 육포를 자주 줬습니다. 그런데 이틀 전부터 발바닥을 핥고 귀 뒤에 발진이 생겼습니다. 기록을 보면 간식이 하루 4번까지 올라갔습니다.',
      snapshot: { mealsPerDay: 3, portionG: 45, treatPct: 38, proteinCount: 4, exposureWeek: 3, observeDays: 14 },
      likes: 12,
      answers: [
        {
          id: 'a1', author: '보더콜리 라떼', role: '보호자 3년', ts: new Date(Date.now() - 2 * 3600e3).toISOString(),
          text: '간식은 훈련용으로만 쓰고, 하루 총량의 10% 안으로 줄여보시길 바랍니다. 단백질원은 오리 하나로 8주 고정하면 원인 파악이 훨씬 빨라집니다. 급여 횟수는 늘리되 1회량을 줄이면 공복 구토도 줍니다.',
          plan: { mealsPerDay: 4, portionG: 34, treatPct: 10, proteinCount: 2, exposureWeek: 0, observeDays: 56 }
        },
        {
          id: 'a2', author: '고양이집사 9년차', role: '보호자 9년', ts: new Date(Date.now() - 1 * 3600e3).toISOString(),
          text: '발진이 귀 뒤라면 닭 지방이 들어간 간식도 의심해보시길 바랍니다. 성분표에 "가수분해닭고기"가 있어도 완전히 안전하진 않습니다. 기록에 반응을 꼭 같이 남기면 다음 진료 때 큰 도움이 됩니다.',
          plan: { mealsPerDay: 4, portionG: 38, treatPct: 15, proteinCount: 2, exposureWeek: 0, observeDays: 42 }
        }
      ]
    },
    {
      id: 'p2', author: '치즈누나', petName: '치즈', species: 'cat', mine: false,
      ts: new Date(Date.now() - 9 * 3600e3).toISOString(),
      title: '해산물 알러지 고양이, 습식만 바꿔도 되겠습니까?',
      body: '치즈가 참치 습식을 먹고 3일 연속 토했습니다. 지금은 닭고기 건식만 주고 있는데 물을 거의 안 마셔서 습식을 다시 넣고 싶습니다. 대체할 단백질 추천해 주시길 바랍니다.',
      snapshot: { mealsPerDay: 2, portionG: 35, treatPct: 22, proteinCount: 3, exposureWeek: 2, observeDays: 10 },
      likes: 8,
      answers: [
        {
          id: 'a3', author: '냥박사', role: '보호자 6년', ts: new Date(Date.now() - 6 * 3600e3).toISOString(),
          text: '오리나 돼지 단백질 습식으로 바꾸고 2주만 관찰해보시길 바랍니다. 물 섭취는 습식 30g만 더해도 크게 달라집니다. 급여 횟수를 3회로 나누면 구토도 줍니다.',
          plan: { mealsPerDay: 3, portionG: 28, treatPct: 10, proteinCount: 1, exposureWeek: 0, observeDays: 28 }
        }
      ]
    },
    {
      id: 'p3', author: '토끼와 나', petName: '모카', species: 'rabbit', mine: false,
      ts: new Date(Date.now() - 26 * 3600e3).toISOString(),
      title: '건초를 거의 안 먹습니다. 알러지인지 그냥 입맛인지 모르겠습니다',
      body: '티모시 건초로 바꾼 뒤부터 먹는 양이 절반으로 줄었습니다. 알팔파는 잘 먹습니다. 배변 구슬은 작아졌고 숫자는 비슷합니다.',
      snapshot: { mealsPerDay: 2, portionG: 20, treatPct: 30, proteinCount: 2, exposureWeek: 1, observeDays: 7 },
      likes: 5, answers: []
    },
    {
      id: 'p4', author: '앵무새 삼촌', petName: '코코', species: 'bird', mine: false,
      ts: new Date(Date.now() - 40 * 3600e3).toISOString(),
      title: '씨앗 사료만 주는데 깃털이 빠집니다',
      body: '코뉴어 3살입니다. 씨앗 위주로 주고 있었는데 가슴 깃털이 빕니다. 펠릿으로 바꾸는 방법과 알러지 체크 포인트 알려주시길 바랍니다.',
      snapshot: { mealsPerDay: 2, portionG: 15, treatPct: 40, proteinCount: 3, exposureWeek: 2, observeDays: 21 },
      likes: 15, answers: []
    }
  ];

  return {
    v: 1, onboarded: false, route: 'today',
    user: { name: '보호자', email: 'guardian@hankki.app' },
    pet: {
      name: '몽치', species: 'dog', breed: '말티즈', birth: '2022-03-14', weight: 5.2,
      sex: '남아', neutered: true, allergies: ['닭고기', '밀', '유제품'], custom: [],
      conditions: ['아토피성 피부염'], avatar: 'M'
    },
    prefs: { alertOn: true, weeklyReport: true, communityPublic: true },
    logs, care: {}, posts,
    scans: []
  };
}



/* ---------------- 가수분해 단백질 안내 ----------------
   효소 등으로 단백질을 잘게 쪼갠 원료(보통 약 1만 달톤 이하). 알러지를 일으키는 부분(단백질 조각)이 작아져
   반응 가능성은 낮아지지만, 분해 정도가 제품마다 달라 0이 되지는 않습니다. */
const HYDRO_NOTES = {
  chicken: '닭 단백질입니다. 닭고기뿐 아니라 닭간·닭지방에서 나온 단백질도 같은 닭 알러지로 봅니다.',
  beef: '소 단백질입니다. 소고기 알러지가 있으면 유제품(우유 단백)에도 비슷하게 반응하는지 함께 살펴보시길 바랍니다.',
  lamb: '양 단백질입니다. 소·양 사이에 비슷하게 반응하는 경우가 있습니다.',
  duck: '오리 단백질입니다. 닭·칠면조 같은 가금류와 비슷하게 반응할 수 있습니다.',
  turkey: '칠면조 단백질입니다. 닭 알러지가 있다면 비슷하게 반응할 가능성이 큰 편입니다.',
  fish: '생선 단백질입니다. 연어·참치처럼 어종이 달라도 생선 알러지는 겹치는 경우가 많습니다.',
  egg: '계란(흰자·노른자) 단백질입니다. 닭 알러지와 비슷하게 반응하는 경우가 있습니다.',
  dairy: '우유 단백질(유청·카제인)입니다. 덜 분해된 조각이 남아 있으면 우유 알러지에 반응할 수 있습니다.',
  shellfish: '갑각류 단백질입니다. 분해한 뒤에도 반응이 남는 경우가 있어 더 조심해 주시길 바랍니다.',
  wheat: '밀(글루텐) 단백질입니다. 밀 알러지가 있으면 얼마나 분해했는지 제조사에 확인해 보시길 바랍니다.',
  corn: '옥수수 단백질입니다.',
  soybean: '대두 단백질입니다. 저알러지 사료에 자주 쓰이지만 대두 알러지가 있으면 피하시길 바랍니다.',
  rice: '쌀 단백질입니다.',
  potato: '감자 단백질입니다.',
  peanut: '땅콩·견과 단백질입니다. 알러지가 있다면 분해한 원료도 피하는 게 좋습니다.'
};
function hydroLevel(kind, directRegistered) {
  /* 가수분해로 위험도가 내려간 뒤의 대략적인 안내 단계 */
  if (kind === 'cross') return { k: 'low', label: '낮음~관찰', color: 'var(--ok)', text: '비슷하게 반응할 수 있는 성분이 가수분해돼 있어 위험이 더 낮습니다. 처음엔 조금만 주고 48시간 지켜봐 주시길 바랍니다.' };
  return { k: 'mid', label: '주의 (소량 시험 · 관찰)', color: '#C2600F', text: '등록한 알러지 성분이라 안전하다고 단정하기 어렵습니다. 먹이기 전에 수의사와 상의하고, 조금씩 시작해 48시간 동안 피부·귀·배변을 지켜봐 주시길 바랍니다.' };
}

/* ---------- 기록 종류 아이콘 (선 아이콘 · docs/ICON-RULES.md) ----------
   기록 목록 왼쪽 네모 칸에 글자(산·장·물 …) 대신 종류에 맞는 그림을 보여줍니다. 색은 칸의 글자색을 따릅니다. */
const PET_IC = {
  walk: ['산책', '<circle cx="12" cy="15.5" r="3.6"/><circle cx="6.2" cy="10.4" r="1.7"/><circle cx="9.6" cy="6.6" r="1.7"/><circle cx="14.4" cy="6.6" r="1.7"/><circle cx="17.8" cy="10.4" r="1.7"/>'],
  long: ['장거리 산책', '<circle cx="5.5" cy="18.5" r="2"/><path d="M7.5 18.5h6.5a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5"/><path d="M18 3v8"/><path d="M18 3.5h3.5l-1 1.8 1 1.8H18"/>'],
  party: ['함께 산책', '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="9" r="2.4"/><path d="M15.5 14.2a4.6 4.6 0 0 1 5 4.8"/>'],
  water: ['물', '<path d="M12 3.5c3.4 4 6 7.1 6 10.2a6 6 0 0 1-12 0c0-3.1 2.6-6.2 6-10.2z"/><path d="M9.2 14.5a2.8 2.8 0 0 0 2.4 2.6"/>'],
  kcal: ['칼로리', '<path d="M12 3c.6 3 4.5 4.9 4.5 9.6A4.5 4.5 0 0 1 7.5 12.6c0-1.9.9-3.3 2-4.2.1 1.6.9 2.6 2 2.9-.4-2.6-.1-5.6.5-8.3z"/><path d="M10 20.5h4"/>'],
  food: ['사료·간식', '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M8.5 8.5c0-1.2 1.2-1.4 1.2-2.6M12.5 8.5c0-1.2 1.2-1.4 1.2-2.6"/>'],
  unknown: ['연결되지 않은 기록', '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4"/><path d="M12 16.6v.1"/>'],
  bulk: ['한 번에 입력', '<path d="M12 4 3.5 8.2 12 12.4l8.5-4.2z"/><path d="M3.5 12 12 16.2 20.5 12"/><path d="M3.5 15.8 12 20l8.5-4.2"/>'],
  poop: ['대변', '<path d="M7 19.5h10a3 3 0 0 0 .4-6 2.6 2.6 0 0 0-2.4-3.5h-.3A2.7 2.7 0 0 0 12 6.5c0-1.2.6-2 1.4-2.5-2.9 0-5 1.6-5.4 4.3A2.7 2.7 0 0 0 6.6 13 3 3 0 0 0 7 19.5z"/>'],
  pee: ['소변', '<path d="M12 4.5c2.6 3.1 4.6 5.6 4.6 8a4.6 4.6 0 0 1-9.2 0c0-2.4 2-4.9 4.6-8z"/><path d="M5 20.5h14"/>'],
  ph: ['pH', '<path d="M9 3.5h6"/><path d="M10 3.5v6.2L5.2 18a1.6 1.6 0 0 0 1.4 2.5h10.8a1.6 1.6 0 0 0 1.4-2.5L14 9.7V3.5"/><path d="M7.4 14.5h9.2"/>'],
  '미용': ['미용', '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="M8.6 8 20 18.5"/><path d="M8.6 16 20 5.5"/>'],
  '병원': ['병원', '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>'],
  '놀이터': ['놀이터', '<circle cx="12" cy="12" r="8.5"/><path d="M4 9.5c3 1.5 13 1.5 16 0M4 14.5c3-1.5 13-1.5 16 0"/>'],
  '카페': ['카페', '<path d="M4.5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.8"/><path d="M8.5 3.5v2.5M12.5 3.5v2.5"/>'],
  '이동': ['이동', '<path d="M4 15.5V11l2-4.5h12l2 4.5v4.5z"/><path d="M4 11h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>'],
  '훈련': ['훈련', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2"/>'],
  '기타': ['기타', '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>']
};
function petIc(kind) {
  const d = PET_IC[kind] || PET_IC['기타'];
  const name = PET_IC[kind] ? d[0] : String(kind || '기타');
  return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' + name.replace(/[<>&"']/g, '') + '"><title>' + name.replace(/[<>&"']/g, '') + '</title>' + d[1] + '</svg>';
}
window.petIc = petIc;
