// 가계부 여러 건 한꺼번에 등록 (v3.16.14, 2026-11-13 대표 지시)
//   · 표에 직접 적기 · 엑셀에서 복사해 붙여 넣기 · 엑셀(.xlsx)·CSV 파일 불러오기 — 모두 같은 표로 옮긴 뒤 확인하고 저장합니다.
//   · 칸 순서: 날짜 · 구분(수입/지출) · 분류 · 금액 · 메모. 가계부 「엑셀로 내보내기」 파일을 그대로 다시 불러올 수 있습니다.
//   · 날짜는 2026-11-13 · 2026.11.13 · 2026/11/13 · 11/13 · 11월 13일 을 읽고, 금액은 쉼표·「원」·「만원」을 읽습니다.
//   · 분류 이름이 목록에 없으면 「기타」(수입은 「기타 수입」)로 둡니다. 이미 같은 기록이 있으면 「이미 있음」으로 표시하고 건너뜁니다.
//   · 파일은 이 기기 안에서만 읽습니다. 서버로 보내지 않습니다.
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, MAX_BOOK_AMOUNT, MAX_MEMO, entriesOf, isBookDate, todayText, type BookKind, type BookRow } from './book';

export type BulkDraft = { date: string; kind: BookKind; category: string; amount: string; memo: string };
export type BulkCheck = { ok: boolean; reason?: string; dup?: boolean };
export const MAX_BULK = 500;

const z = (n: number) => String(n).padStart(2, '0');

/** 여러 모양의 날짜 글을 YYYY-MM-DD 로. 연도가 없으면 올해(오늘 기준). 못 읽으면 '' */
export function readDate(v: unknown, today: string = todayText()): string {
  if (v instanceof Date && !Number.isNaN(+v)) return `${v.getFullYear()}-${z(v.getMonth() + 1)}-${z(v.getDate())}`;
  const s = String(v ?? '').trim();
  if (!s) return '';
  const rel = ({ '오늘': 0, '어제': 1, '그제': 2, '그저께': 2 } as Record<string, number>)[s];
  if (rel != null) { const t = new Date(today + 'T12:00:00'); t.setDate(t.getDate() - rel); return `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}`; }
  let m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?/.exec(s);
  let y: number, mo: number, d: number;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?$/.exec(s))) { y = +today.slice(0, 4); mo = +m[1]; d = +m[2]; }
  else if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if (/^\d{5}(\.\d+)?$/.test(s)) {   // 엑셀 날짜 번호(1900 체계)
    const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5);
    y = t.getUTCFullYear(); mo = t.getUTCMonth() + 1; d = t.getUTCDate();
  } else return '';
  const out = `${y}-${z(mo)}-${z(d)}`;
  return isBookDate(out) ? out : '';
}

/** 금액 글 → 숫자 글(쉼표 없음). 「1.5만원」 「12,000원」 「-5000」 모두 읽습니다. 음수는 지출로 보라는 뜻으로 sign 을 돌려줍니다 */
export function readAmount(v: unknown): { n: number; neg: boolean } {
  if (typeof v === 'number' && Number.isFinite(v)) return { n: Math.abs(Math.round(v)), neg: v < 0 };
  const s = String(v ?? '').replace(/\s/g, '');
  if (!s) return { n: 0, neg: false };
  const neg = /^[-−–(]/.test(s);
  const man = /만/.test(s);
  const num = parseFloat(s.replace(/[^\d.]/g, ''));
  if (!Number.isFinite(num)) return { n: 0, neg };
  return { n: Math.round(man ? num * 10000 : num), neg };
}

/** 구분 글 → 수입/지출. 모르면 null */
export function readKind(v: unknown): BookKind | null {
  const s = String(v ?? '').trim();
  if (/^(수입|입금|들어온|income|in|\+)/i.test(s)) return 'income';
  if (/^(지출|출금|나간|쓴|expense|out|-)/i.test(s)) return 'expense';
  return null;
}

/** 메모 글에서 분류 짐작(v3.19.1): 「점심」→식비, 「택시」→교통 같은 흔한 말. 못 찾으면 '' */
const GUESS: [RegExp, string][] = [
  [/(?:부모\s*급여|아동\s*(?:기본\s*)?수당|(?:가정\s*)?양육\s*수당|육아\s*휴직\s*급여|육휴\s*급여|출산\s*(?:전후\s*)?휴가\s*급여|출산\s*(?:축하|장려|지원)\s*금|아이\s*맞이\s*지원금|첫\s*만남\s*(?:이용권|바우처)|장려금|보조금|지원금)(?!\s*(?:으로|로)(?:\s|$|[^가-힣]))/, 'support'],   // 지원금 · 수당(2026-11-23) — 「급여」보다 먼저(부모급여 · 육아휴직 급여)
  [/월급|급여|상여|보너스/, 'salary'], [/용돈/, 'allowance'], [/이자|배당/, 'finance'], [/사업\s*소득|영업\s*이익|가게\s*수익|사업\s*수익|사업에서\s*가져|가게에서\s*가져/, 'biz'], [/사업\s*경비|가게\s*비용|가게\s*돈으로/, 'bizexp'], [/부업|알바|프리랜서|부수입/, 'side'],
  // 지출 분류 짐작(2026-11-18: 품목 이름 전체로) — 한 줄 기록(datasmith-qa.js CAT)과 같은 목록. 한쪽을 고치면 다른 쪽도.
  [/적금|저축|예금\s*(?:넣|이체|입금)|청약|비상금\s*(?:통장|이체)|파킹\s*통장/, 'saving'],
  [/기저귀|분유|젖병|젖꼭지|쪽쪽이|유모차|카시트|아기\s*(?:옷|띠|침대|용품|로션|세제|과자|간식|신발|모자|식기|의자)|턱받이|배냇|이유식|보행기|역류\s*방지|수유\s*(?:쿠션|패드|브라|등)|유축기|산후\s*조리|조리원|산모\s*(?:패드|용품)|출산\s*(?:용품|준비|가방)|육아\s*용품/, 'baby'],   // 육아(2026-11-20)
  [/동물병원|애견|반려|사료|펫\s*(용품|샵|보험|호텔)|강아지|고양이|햄스터|츄르|배변\s*패드|하네스|목줄|리드줄|캣타워|스크래처|동물\s*등록/, 'pet'], [/축의|부의|조의|경조사|결혼식|장례|돌잔치|화환|부조금|세뱃돈/, 'event'], [/커피|카페|라떼|아메리카노|에스프레소|카푸치노|빵|디저트|간식|음료|케이크|아이스크림|스무디|주스|쥬스|에이드|밀크티|버블티|녹차|홍차|쿠키|도넛|마카롱|와플|베이글|과자|초콜릿|사탕|젤리|빙수|탄산수|콜라|사이다|떡(?!볶이|국|갈비|만두)/, 'cafe'], [/점심|저녁|아침|식사|밥|배달|마트|장보기|장봤|외식|치킨|피자|편의점|분식|김밥|라면|도시락|식당|회식|술집|술값|맥주|소주|와인|막걸리|안주|반찬|과일|고기|식비|식재료|식료품|밀키트|채소|야채|정육|수산물|해산물|국밥|찌개|덮밥|비빔밥|비빔면|비빔국수|쫄면|칼국수|국수|우동|밀면|냉면|짜장|짬뽕|탕수육|돈까스|돈가스|초밥|삼계탕|족발|보쌈|떡볶이|순대|햄버거|샌드위치|샐러드|파스타|스테이크|쌀국수|마라탕|우동|칼국수|수제비|찜닭|닭갈비|곱창|계란|달걀|우유|두부|김치|양파|대파|쪽파|마늘|생강|감자|고구마|당근|오이|애호박|단호박|호박|버섯|상추|깻잎|배추|양배추|시금치|콩나물|숙주|부추|미나리|브로콜리|파프리카|피망|고추|토마토|삼겹살|목살|소고기|돼지고기|닭고기|닭가슴살|불고기|갈비|생선|고등어|갈치|오징어|새우|조개|멸치|미역|치즈|요거트|버터|식용유|참기름|들기름|간장|된장|고추장|소금|설탕|밀가루|잡곡|현미|국수|만두|어묵|소시지|참치|사과|바나나|딸기|포도|수박|참외|복숭아|블루베리|레몬|오렌지|키위|망고|견과|생수/, 'food'], [/(?:^|\s)(?:무|파|김|콩|쌀|귤|깨|술|햄)(?=\s|$)/, 'food'], [/병원|의원|약국|약값|치과|한의원|진료|검진|안과|피부과|내과|정형외과|이비인후과|산부인과|소아과|영양제|비타민|유산균|홍삼|감기약|두통약|소화제|진통제|해열제|상비약|한약|안약|연고|파스(?!타)|반창고|처방|주사|예방\s*접종|물리\s*치료|도수\s*치료|안경|콘택트\s*렌즈|마스크/, 'health'], [/택시|버스|지하철|기차|주유|주차|교통|톨게이트|통행료|기름|고속도로|대리\s*운전|킥보드|항공권|비행기|세차|정비|엔진\s*오일|타이어|자동차\s*보험|자동차세|렌터카|렌트카|자전거/, 'transport'], [/옷|미용|화장품|헤어|네일|신발|가방|운동화|구두|슬리퍼|샌들|부츠|티셔츠|셔츠|바지|치마|원피스|자켓|재킷|코트|패딩|니트|후드|속옷|양말|모자|벨트|지갑|시계|액세서리|귀걸이|목걸이|반지|향수|립스틱|로션|선크림|클렌징|파마|염색|커트|이발|왁싱|피부\s*관리|세탁소|드라이\s*클리닝|수선/, 'beauty'], [/생활|휴지|세제|생필품|세탁|수리|청소|샴푸|린스|바디\s*워시|치약|칫솔|비누|물티슈|키친\s*타월|수건|쓰레기\s*봉투|건전지|전구|주방\s*용품|그릇|냄비|프라이팬|이불|베개|커튼|가구|책상|책장|의자|침대|소파|매트리스|가전|청소기|세탁기|냉장고|전자레인지|선풍기|에어컨|충전기|케이블|우산|면도기|생리대|기저귀|분유|장난감|문구|볼펜|택배|노트북|컴퓨터|모니터|키보드|마우스|이어폰|태블릿|케이스|필름/, 'living'], [/관리비|월세|전기|가스|수도|통신|휴대폰|핸드폰|인터넷|요금|보험료|난방|이사|수신료|정수기|렌탈|주거/, 'housing'], [/학원|강의|교재|수강|교육|도서|서점|문제집|참고서|인강|수업료|등록금|학비|과외|자격증|응시료|세미나|강좌|학습지|유치원|어린이집|(?:^|\s)책/, 'education'], [/영화|공연|여행|게임|숙소|숙박|호텔|펜션|리조트|노래방|전시|캠핑|구독|헬스장|운동\s*등록|PT\s*등록|콘서트|뮤지컬|연극|박물관|미술관|놀이공원|티켓|입장료|수영장|볼링|당구|골프|등산|낚시|스키|요가|필라테스|취미|악기|보드게임|만화|웹툰|PC방|찜질방|사우나|마사지/i, 'leisure'], [/선물|명절|어버이날/, 'event'],
];
export function guessCategory(text: string, kind: BookKind): string {
  const t = String(text ?? '').replace(/스마트/g, '스맛');   // 「스마트폰」의 「마트」를 식비로 읽지 않게
  for (const [re, key] of GUESS) { if (re.test(t) && (kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).some((c) => c.key === key)) return key; }
  return '';
}

/** 분류 이름 → 분류 열쇠(이름 일부만 맞아도). 못 찾으면 기타 */
export function readCategory(v: unknown, kind: BookKind): string {
  const s = String(v ?? '').replace(/\s/g, '');
  const list = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (s) {
    const exact = list.find((c) => c.key === s || c.label.replace(/\s/g, '') === s);
    if (exact) return exact.key;
    const part = list.find((c) => c.label.split('·').some((p) => p && (s.includes(p) || p.includes(s))));
    if (part) return part.key;
  }
  return kind === 'income' ? 'etc_in' : 'etc';
}

/** 한 줄의 칸들(날짜·구분·분류·금액·메모 순서, 순서가 조금 달라도 날짜·금액은 찾아 읽음) → 표 한 줄 */
export function cellsToDraft(cells: unknown[], today: string = todayText()): BulkDraft | null {
  const c = cells.map((x) => (x instanceof Date ? x : x == null ? '' : typeof x === 'object' && 'result' in (x as object) ? (x as { result: unknown }).result : x));
  if (!c.some((x) => String(x ?? '').trim())) return null;
  let date = readDate(c[0], today), kind = readKind(c[1]), cat = c[2], amt = readAmount(c[3]), memo = String(c[4] ?? '');
  if (!date || !amt.n) {   // 순서가 다른 경우: 날짜·금액·구분을 칸마다 찾아봅니다
    const di = c.findIndex((x) => readDate(x, today)); const ai = c.findIndex((x, i) => i !== di && /\d/.test(String(x)) && readAmount(x).n > 0 && !readDate(x, today));
    date = di >= 0 ? readDate(c[di], today) : '';
    amt = ai >= 0 ? readAmount(c[ai]) : { n: 0, neg: false };
    const ki = c.findIndex((x) => readKind(x)); kind = ki >= 0 ? readKind(c[ki]) : null;
    const rest = c.filter((_, i) => i !== di && i !== ai && i !== ki).map((x) => String(x ?? '').trim()).filter(Boolean);
    cat = rest[0] ?? ''; memo = rest.slice(1).join(' ');
  }
  let k: BookKind = kind ?? 'expense';   // 구분이 없으면 지출로 둡니다(표에서 바꿀 수 있음)
  if (!kind && GUESS.slice(0, 4).some(([re]) => re.test(String(cat) + ' ' + memo))) k = 'income';   // 「월급 300만원」처럼 수입 말이 있으면 수입
  let ck = readCategory(cat, k);
  if (ck === 'etc' || ck === 'etc_in') { const g = guessCategory(String(cat) + ' ' + memo, k); if (g) { ck = g; memo = [String(cat ?? '').trim(), memo].filter(Boolean).join(' '); } }
  return { date: date || today, kind: k, category: ck, amount: amt.n ? String(amt.n) : '', memo: String(memo).trim().slice(0, MAX_MEMO) };
}

/** 붙여 넣은 글(엑셀에서 복사한 표 = 탭 구분, CSV = 쉼표 구분) → 표. 첫 줄이 제목 줄이면 건너뜁니다 */
export function parsePasted(text: string, today: string = todayText()): BulkDraft[] {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter((l) => l && !/^```/.test(l) && !/^\|?\s*:?-{2,}/.test(l));
  const out: BulkDraft[] = [];
  for (const line of lines) {
    const cells = line.includes('\t') ? line.split('\t')
      : /^\|/.test(line) ? line.replace(/^\||\|$/g, '').split('|').map((x) => x.trim())   // AI 가 표(| 칸 |)로 준 경우
      : /(^|\D),|,(?!\d{3}(?!\d))|\s{2,}|[|;]/.test(line) ? splitCsv(line)   // 쉼표가 「8,400」 같은 숫자 안에만 있으면 칸 나눔으로 보지 않음
      : line.split(/\s+/);   // 「어제 점심 12000원」처럼 띄어쓰기만 있는 한 줄
    if (/날짜|date/i.test(cells[0] ?? '') && !readDate(cells[0], today)) continue;   // 제목 줄
    const d = cellsToDraft(cells, today); if (d) out.push(d);
    if (out.length >= MAX_BULK) break;
  }
  return out;
}
function splitCsv(line: string): string[] {
  const out: string[] = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.length > 1 ? out : line.split(/\s{2,}|\s*[|;]\s*/);
}

/** 엑셀(.xlsx) 파일 → 표. 「기록」 시트가 있으면 그것을, 없으면 첫 시트를 읽습니다 */
export async function parseXlsx(buf: ArrayBuffer, today: string = todayText()): Promise<BulkDraft[]> {
  const mod = await import('exceljs');
  const ExcelJS = ((mod as unknown as { default?: unknown }).default ?? mod) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet('기록') ?? wb.worksheets[0];
  const out: BulkDraft[] = [];
  if (!ws) return out;
  ws.eachRow((row) => {
    if (out.length >= MAX_BULK) return;
    const vals = (row.values as unknown[]).slice(1);
    if (/날짜|date/i.test(String(vals[0] ?? '')) && !readDate(vals[0], today)) return;
    const d = cellsToDraft(vals, today); if (d) out.push(d);
  });
  return out;
}

export function blankDraft(kind: BookKind = 'expense', date: string = todayText()): BulkDraft {
  return { date, kind, category: kind === 'income' ? 'salary' : 'food', amount: '', memo: '' };
}

/** 저장 전에 한 줄씩 확인: 날짜·금액이 맞는지, 이미 같은 기록이 있는지 */
export function checkDrafts(drafts: BulkDraft[], rows: BookRow[]): BulkCheck[] {
  const have = new Set(entriesOf(rows).map((e) => `${e.date}|${e.kind}|${e.amount}|${e.category}|${(e.memo ?? '').trim()}`));
  const seen = new Set<string>();
  return drafts.map((d) => {
    const n = Number(String(d.amount).replace(/[^\d]/g, ''));
    if (!isBookDate(d.date)) return { ok: false, reason: '날짜를 확인해 주시길 바랍니다' };
    if (!n || n <= 0 || n > MAX_BOOK_AMOUNT) return { ok: false, reason: '금액을 확인해 주시길 바랍니다' };
    const k = `${d.date}|${d.kind}|${n}|${d.category}|${d.memo.trim()}`;
    if (have.has(k)) return { ok: false, dup: true, reason: '이미 있는 기록입니다' };
    if (seen.has(k)) return { ok: false, dup: true, reason: '위에 같은 줄이 있습니다' };
    seen.add(k);
    return { ok: true };
  });
}

/** AI 도구에 보낼 지시문(v3.19.1, 2026-11-14 대표 지시) — 결과를 그대로 「붙여 넣기」 칸에 넣으면 표로 옮겨집니다. 실제 서비스 이름은 넣지 않습니다 */
export function aiPrompt(today: string = todayText()): string {
  const y = today.slice(0, 4);
  return [
    '아래 [내용]은 제 영수증·카드 결제 문자·은행 알림·메모입니다. 가계부에 넣을 수 있게 한 건씩 정리해 주시길 바랍니다.',
    '',
    '[규칙]',
    '1. 한 줄에 한 건, 칸은 탭(Tab)으로 나눕니다: 날짜(YYYY-MM-DD)\t구분(수입 또는 지출)\t분류\t금액(숫자만)\t메모',
    '2. 분류는 아래 이름 중에서만 고릅니다.',
    '   - 지출: ' + EXPENSE_CATEGORIES.map((c) => c.label).join(', '),
    '   - 수입: ' + INCOME_CATEGORIES.map((c) => c.label).join(', '),
    '3. 연도가 없으면 ' + y + '년으로 적습니다. 「어제」 같은 말은 오늘(' + today + ') 기준 날짜로 바꿉니다.',
    '4. 취소된 결제와 같은 거래가 두 번 나온 것은 한 번만 적거나 뺍니다.',
    '5. 카드번호·계좌번호·승인번호 같은 번호는 메모에 적지 않습니다.',
    '6. 첫 줄에 「날짜\t구분\t분류\t금액\t메모」 제목 줄을 넣고, 그 밖의 설명이나 코드 블록 없이 줄만 보여 줍니다.',
    '',
    '[내용]',
    '(여기에 영수증 사진·문자·메모를 붙여 넣습니다)',
  ].join('\n');
}
