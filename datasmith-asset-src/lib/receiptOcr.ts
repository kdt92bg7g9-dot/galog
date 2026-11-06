// 사진 속 글자를 읽어 자산 등록 칸을 채워 주는 보조 도구.
// 글자 읽기(OCR) 엔진은 앱 저장소 안(/tesseract · /tessdata)에서만 불러오고,
// 사진이 외부 서버로 전송되지 않습니다. 읽은 글자는 등록 화면을 채우는 데만 쓰입니다.

export type ReceiptFields = {
  name: string | null;
  price: number | null;
  date: string | null;
  category: string | null;
  vendor: string | null;
  brand: string | null;
  model: string | null;
};

type TesseractWorker = {
  recognize: (image: string) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
};

type TesseractGlobal = {
  createWorker: (
    lang: string,
    oem: number,
    options: Record<string, unknown>,
  ) => Promise<TesseractWorker>;
};

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

const BP = process.env.NEXT_PUBLIC_BASE_PATH || '';
const SCRIPT_URL = BP + '/tesseract/tesseract.min.js';

let scriptPromise: Promise<TesseractGlobal> | null = null;

function loadTesseract(): Promise<TesseractGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('브라우저 화면에서만 사용할 수 있습니다.'));
  }
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = SCRIPT_URL;
    el.async = true;
    el.onload = () => {
      if (window.Tesseract) resolve(window.Tesseract);
      else reject(new Error('글자 읽기 도구를 불러오지 못했습니다.'));
    };
    el.onerror = () => reject(new Error('글자 읽기 도구를 불러오지 못했습니다.'));
    document.head.appendChild(el);
  });
  return scriptPromise;
}

/** 사진을 글자 읽기에 알맞은 크기로 줄입니다. (기기 안에서만 처리) */
export async function shrinkImageForOcr(file: File, maxSide = 1600): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('사진을 열지 못했습니다.'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('사진을 준비하지 못했습니다.');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** 사진에서 글자를 읽고, 읽은 글자에서 이름·가격·구매일·카테고리를 찾아 돌려줍니다. */
export async function readReceiptFromImage(
  dataUrl: string,
  onProgress?: (ratio: number) => void,
): Promise<{ fields: ReceiptFields; text: string }> {
  const Tesseract = await loadTesseract();
  const worker = await Tesseract.createWorker('kor', 1, {
    workerPath: BP + '/tesseract/worker.min.js',
    corePath: BP + '/tesseract/core',
    langPath: '/tessdata',
    workerBlobURL: false,
    logger: (m: { status?: string; progress?: number }) => {
      if (typeof m?.progress === 'number') onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(dataUrl);
    return { fields: extractReceiptFields(data.text ?? ''), text: data.text ?? '' };
  } finally {
    void worker.terminate();
  }
}

// ------------------------------------------------------------------
// 읽은 글자에서 값을 찾는 규칙
// ------------------------------------------------------------------

const pad2 = (n: number) => String(n).padStart(2, '0');

function validDate(year: number, month: number, day: number, today: Date): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  const limit = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  // 미래 날짜는 구매일일 수 없습니다. 잘못 읽은 것으로 봅니다.
  if (probe.getTime() > limit) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** 가격으로 볼 만한 숫자를 한 줄에서 찾습니다. */
function pricesOnLine(line: string): number[] {
  const out: number[] = [];
  for (const m of line.matchAll(/(?:₩\s*)?(\d{1,3}(?:,\d{3})+)(?:\s*원)?/g)) {
    out.push(Number(m[1].replace(/,/g, '')));
  }
  for (const m of line.matchAll(/(?:₩\s*)(\d+)(?:\s*원)?/g)) out.push(Number(m[1]));
  for (const m of line.matchAll(/(\d+)\s*원/g)) out.push(Number(m[1]));
  return out.filter((n) => n >= 100 && n <= 500000000);
}

const NAME_JUNK =
  /(영수증|주문|결제|카드|포인트|적립|쿠폰|할인|합계|총액|금액|부가세|부가가치세|배송|환불|반품|교환|마일리지|고객|대표|사업자|주소|전화|감사|매장|지점|전표|승인|할부|일시불|잔액|캐시|날짜|시간|네이버|쿠팡|페이|DATASMITH Asset|LIVFOLIO|수량|옵션|교환권|상담)/i;

const CATEGORY_HINTS: { key: string; words: string[] }[] = [
  {
    key: 'electronics',
    words: ['노트북', '맥북', '아이폰', '갤럭시', '휴대폰', '핸드폰', '태블릿', '아이패드', '카메라', '이어폰', '에어팟', '스피커', '모니터', '키보드', '마우스', '컴퓨터', '스마트워치', '애플워치', '플레이스테이션', '닌텐도', '보조배터리', '충전기'],
  },
  {
    key: 'appliance',
    words: ['냉장고', '세탁기', '건조기', '에어컨', '청소기', '로봇청소기', '전자레인지', '에어프라이어', '밥솥', '커피머신', '공기청정기', '가습기', '제습기', '정수기', '토스터', '블렌더', '다리미', 'TV', '티비'],
  },
  {
    key: 'fashion',
    words: ['셔츠', '티셔츠', '맨투맨', '후드', '니트', '바지', '청바지', '코트', '재킷', '자켓', '원피스', '신발', '운동화', '스니커즈', '부츠', '슬리퍼', '가방', '백팩', '토트백', '크로스백', '지갑', '모자', '양말', '스카프', '벨트', '선글라스'],
  },
  {
    key: 'furniture',
    words: ['책상', '테이블', '의자', '소파', '침대', '매트리스', '책장', '서랍장', '옷장', '협탁', '행거', '데스크', '선반', '화장대'],
  },
  {
    key: 'stationery',
    words: ['볼펜', '필기구', '공책', '연필', '마커', '포스트잇', '다이어리', '달력', '스티커'],
  },
  {
    key: 'fixedcost',
    words: ['구독', '통신비', '전기세', '수도세', '가스비', '보험료', '관리비', '멤버십', '정기결제', '렌탈'],
  },
];

/**
 * 읽은 글자에서 이름·가격·구매일·카테고리를 찾습니다.
 * 찾지 못한 값은 null로 돌려주고, 등록 화면에서 직접 입력합니다.
 */
export function extractReceiptFields(raw: string, today: Date = new Date()): ReceiptFields {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const text = lines.join('\n');

  // 구매일 — 2026.11.01 · 2026-11-01 · 2026년 11월 1일 · 11월 1일
  let date: string | null = null;
  for (const m of text.matchAll(/20\d{2}\s*[./년\-]\s*\d{1,2}\s*[./월\-]\s*\d{1,2}\s*일?/g)) {
    const nums = m[0].match(/\d+/g);
    if (!nums || nums.length < 3) continue;
    const found = validDate(Number(nums[0]), Number(nums[1]), Number(nums[2]), today);
    if (found) {
      date = found;
      break;
    }
  }
  if (!date) {
    for (const m of text.matchAll(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/g)) {
      const found = validDate(today.getFullYear(), Number(m[1]), Number(m[2]), today);
      if (found) {
        date = found;
        break;
      }
    }
  }

  // 가격 — 날짜·전화번호를 먼저 지운 뒤 찾습니다. 합계·결제 금액 줄을 우선합니다.
  const cleanedLines = lines.map((l) =>
    l
      .replace(/20\d{2}\s*[./년\-]\s*\d{1,2}\s*[./월\-]\s*\d{1,2}\s*일?/g, ' ')
      .replace(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, ' ')
      .replace(/\b\d{2,3}-\d{3,4}-\d{4}\b/g, ' '),
  );
  const pickMax = (rows: string[]): number | null => {
    let best: number | null = null;
    for (const row of rows) {
      for (const v of pricesOnLine(row)) {
        if (best === null || v > best) best = v;
      }
    }
    return best;
  };
  const hintRows = cleanedLines.filter((l) => /(합계|총액|총\s*금액|결제\s*금액|결제|지불|판매가)/.test(l));
  const price = pickMax(hintRows) ?? pickMax(cleanedLines);

  // 이름 — 날짜·가격·안내 문구를 지운 뒤 가장 이름다운 줄을 고릅니다.
  const priceLineIdx = cleanedLines.findIndex((l) => pricesOnLine(l).length > 0);
  let name: string | null = null;
  let bestScore = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const cleaned = lines[i]
      .replace(/20\d{2}\s*[./년\-]\s*\d{1,2}\s*[./월\-]\s*\d{1,2}\s*일?/g, ' ')
      .replace(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, ' ')
      .replace(/(?:₩\s*)?\d{1,3}(?:,\d{3})+/g, ' ')
      .replace(/\d+\s*원/g, ' ')
      .replace(/상품명/g, ' ')
      .replace(/[₩#*[\](){}·|:;,._\-~'"!?]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length < 2 || cleaned.length > 40) continue;
    if (NAME_JUNK.test(cleaned)) continue;
    const digitCount = cleaned.match(/[0-9]/g)?.length ?? 0;
    if (digitCount / cleaned.length > 0.4) continue;
    let score = Math.min(cleaned.length, 24);
    if (/[가-힣]/.test(cleaned)) score += 3;
    if (priceLineIdx >= 0 && Math.abs(i - priceLineIdx) <= 2) score += 10;
    if (score > bestScore) {
      bestScore = score;
      name = cleaned;
    }
  }

  // 카테고리 — 물건 이름에 자주 쓰는 낱말로 분류합니다.
  const scores = new Map<string, number>();
  for (const { key, words } of CATEGORY_HINTS) {
    let s = 0;
    for (const w of words) if (text.includes(w)) s += 1;
    if (s > 0) scores.set(key, s);
  }
  let category: string | null = null;
  let bestCategoryScore = 0;
  for (const [key, s] of scores) {
    if (s > bestCategoryScore) {
      bestCategoryScore = s;
      category = key;
    }
  }

  // 구매처 — 화면·영수증에 자주 나오는 판매처 이름을 찾습니다.
  let vendor: string | null = null;
  const lowerText = text.toLowerCase();
  for (const { match, label } of VENDOR_HINTS) {
    if (lowerText.includes(match.toLowerCase())) {
      vendor = label;
      break;
    }
  }

  // 브랜드 — 이름 줄에서 알려진 제조사를 찾고, 없으면 전체 글자에서 찾습니다.
  let brand: string | null = null;
  let model: string | null = null;
  const orderedBrands = [...BRAND_HINTS].sort((a, b) => b.match.length - a.match.length);
  const lowerName = (name ?? '').toLowerCase();
  for (const { match, label } of orderedBrands) {
    if (lowerName.includes(match.toLowerCase())) {
      brand = label;
      break;
    }
  }
  if (!brand && name) {
    for (const { match, label } of orderedBrands) {
      if (lowerText.includes(match.toLowerCase())) {
        brand = label;
        break;
      }
    }
  }
  // 모델명 — 이름 줄에서 브랜드를 덜어낸 나머지입니다.
  if (name && brand) {
    const brandMatch = BRAND_HINTS.find((b) => b.label === brand)?.match.toLowerCase() ?? '';
    if (brandMatch && lowerName.includes(brandMatch)) {
      const idx = lowerName.indexOf(brandMatch);
      const rest = `${name.slice(0, idx)} ${name.slice(idx + brandMatch.length)}`.replace(/\s+/g, ' ').trim();
      if (rest.length >= 2 && rest !== name) model = rest;
    }
  }

  return { name, price, date, category, vendor, brand, model };
}

// 구매처 사전 — 한국에서 자주 쓰는 판매처·플랫폼 이름입니다.
const VENDOR_HINTS: { match: string; label: string }[] = [
  { match: '쿠팡', label: '쿠팡' },
  { match: '네이버', label: '네이버 쇼핑' },
  { match: '무신사', label: '무신사' },
  { match: '지그재그', label: '지그재그' },
  { match: '에이블리', label: '에이블리' },
  { match: '브랜디', label: '브랜디' },
  { match: '29CM', label: '29CM' },
  { match: '당근마켓', label: '당근마켓' },
  { match: '번개장터', label: '번개장터' },
  { match: 'G마켓', label: 'G마켓' },
  { match: '11번가', label: '11번가' },
  { match: '티몬', label: '티몬' },
  { match: '위메프', label: '위메프' },
  { match: '롯데온', label: '롯데온' },
  { match: 'SSG', label: 'SSG' },
  { match: '이마트', label: '이마트' },
  { match: '홈플러스', label: '홈플러스' },
  { match: '다이소', label: '다이소' },
  { match: '올리브영', label: '올리브영' },
  { match: '컬리', label: '마켓컬리' },
  { match: '스타벅스', label: '스타벅스' },
  { match: '아마존', label: '아마존' },
  { match: '이케아', label: '이케아' },
];

// 브랜드 사전 — 물건 이름에 자주 나오는 제조사·브랜드입니다.
const BRAND_HINTS: { match: string; label: string }[] = [
  { match: '삼성전자', label: '삼성전자' },
  { match: '삼성', label: '삼성' },
  { match: 'LG전자', label: 'LG전자' },
  { match: 'LG', label: 'LG' },
  { match: '애플', label: '애플' },
  { match: 'Apple', label: '애플' },
  { match: '나이키', label: '나이키' },
  { match: 'Nike', label: '나이키' },
  { match: '아디다스', label: '아디다스' },
  { match: 'Adidas', label: '아디다스' },
  { match: '뉴발란스', label: '뉴발란스' },
  { match: '퓨마', label: '퓨마' },
  { match: '유니클로', label: '유니클로' },
  { match: '무인양품', label: '무인양품' },
  { match: 'MUJI', label: '무인양품' },
  { match: '다이슨', label: '다이슨' },
  { match: '샤오미', label: '샤오미' },
  { match: 'Xiaomi', label: '샤오미' },
  { match: '로지텍', label: '로지텍' },
  { match: '소니', label: '소니' },
  { match: 'Sony', label: '소니' },
  { match: '캐논', label: '캐논' },
  { match: '니콘', label: '니콘' },
  { match: '브라운', label: '브라운' },
  { match: '필립스', label: '필립스' },
  { match: '바디프랜드', label: '바디프랜드' },
  { match: '시디즈', label: '시디즈' },
  { match: '한샘', label: '한샘' },
  { match: 'IKEA', label: '이케아' },
];
