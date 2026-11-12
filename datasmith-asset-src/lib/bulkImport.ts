// 일괄 등록 — 엑셀/Numbers에서 만든 표(CSV)를 한 번에 자산으로 등록합니다.
// 원칙(사용자 확정): 값이 비었거나 잘못되면 절대 임의로 채우지 않습니다.
//   → 표 전체를 등록하지 않고, 어느 줄 어느 칸이 왜 잘못됐는지 전부 알려 줍니다.
import {
  CATEGORY_KEYS,
  CATEGORY_META,
  NON_DEPRECIATING_CATEGORIES,
  STATUS_KEYS,
  STATUS_META,
} from './categories';
import { parseDateStrict, parseDepMethodText, parseDepRateText, applyDepMethod } from './depreciation';
import type { Asset, AssetCategoryKey, AssetStatus } from './types';

/** 한 번에 올릴 수 있는 최대 줄 수. 넘으면 아무것도 저장하지 않고 안내합니다. */
export const MAX_BULK_ROWS = 300;

export type BulkFieldKey =
  | 'name'
  | 'category'
  | 'brand'
  | 'model'
  | 'purchaseDate'
  | 'purchasePrice'
  | 'purchaseVendor'
  | 'warrantyEndDate'
  | 'useStartDate'
  | 'quantity'
  | 'location'
  | 'status'
  | 'memo'
  | 'share'
  | 'depMethod'
  | 'depRate'
  | 'marketValue'
  | 'marketValueAt';

type Column = { key: BulkFieldKey; header: string; help: string; sample: string; required: boolean };

/**
 * 양식 파일의 열 순서. 이 순서대로 CSV를 만들고, 이 이름으로 올린 표를 알아봅니다.
 * required: true 인 칸이 비면 그 줄은 등록되지 않습니다.
 */
export const BULK_COLUMNS: Column[] = [
  { key: 'name', header: '자산이름', help: '필수. 자산 이름', sample: '스마트폰 A', required: true },
  { key: 'category', header: '카테고리', help: '필수. 전자기기 · 패션잡화 · 가전제품 · 가구 · 현금·예금 · 투자자산 · 고정비 · 대출 · 문구류 · 기타', sample: '전자기기', required: true },
  { key: 'brand', header: '브랜드', help: '선택. 제조사나 브랜드 이름', sample: '○○전자', required: false },
  { key: 'model', header: '모델명', help: '선택. 정확한 제품 이름 (시세 검색에 쓰입니다)', sample: '모델 A', required: false },
  { key: 'purchaseDate', header: '구매일', help: '선택. 2026-01-31 형식', sample: '2025-09-20', required: false },
  { key: 'purchasePrice', header: '구매가격', help: '선택. 숫자만 (쉼표·"원" 있어도 됨)', sample: '1550000', required: false },
  { key: 'purchaseVendor', header: '구매처', help: '선택. 산 곳 (매장·사이트 이름)', sample: '○○스토어', required: false },
  { key: 'warrantyEndDate', header: '보증종료일', help: '선택. 2026-01-31 형식', sample: '2027-09-19', required: false },
  { key: 'useStartDate', header: '사용시작일', help: '선택. 2026-01-31 형식', sample: '2025-09-20', required: false },
  { key: 'quantity', header: '수량', help: '필수. 1 이상의 숫자', sample: '1', required: true },
  { key: 'location', header: '보관위치', help: '선택. 집·사무실 어디에 두었는지', sample: '거실 서랍', required: false },
  { key: 'status', header: '상태', help: '필수. 사용 중 · 보관 중 · 수리 중 · 판매 준비 등', sample: '사용 중', required: true },
  { key: 'memo', header: '메모', help: '선택. 자유롭게 적는 칸', sample: '통신사 약정 2년', required: false },
  { key: 'share', header: '공유', help: '선택. 1 = 함께 보기(공동), 0 = 나만 보기(개인). 비우면 개인', sample: '0', required: false },
  { key: 'depMethod', header: '감가방식', help: '선택. 정액 · 정률 · 직접 입력. 비우면 정액입니다', sample: '', required: false },
  { key: 'depRate', header: '연감가율', help: '선택. 정률일 때만. 해마다 줄어드는 비율(%) 예: 15', sample: '', required: false },
  { key: 'marketValue', header: '현재시세', help: '선택. 직접 입력일 때만. 지금 시세(원)', sample: '', required: false },
  { key: 'marketValueAt', header: '시세입력일', help: '선택. 직접 입력일 때만. 시세를 적은 날 2026-01-31 형식', sample: '', required: false },
];

export const REQUIRED_HEADERS = BULK_COLUMNS.filter((c) => c.required).map((c) => c.header);

/** 양식 CSV에 들어가는 예시 두 줄 (사용자가 삭제하고 자기 자산을 적습니다) */
const SAMPLE_ROWS: string[][] = [
  ['스마트폰 A', '전자기기', '○○전자', '모델 A', '2025-09-20', '1550000', '○○스토어', '2027-09-19', '2025-09-20', '1', '거실 서랍', '사용 중', '통신사 약정 2년', '1', '', '', '', ''],
  ['가죽 토트백', '패션잡화', 'COACH', '', '2024-03-02', '480000', '신세계백화점', '', '2024-03-05', '1', '옷장', '보관 중', '', '0', '', '', '', ''],
];

const csvCell = (value: string): string => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** 엑셀에서 한글이 깨지지 않도록 BOM을 붙입니다. */
export function buildTemplateCsv(): string {
  const lines = [BULK_COLUMNS.map((c) => c.header), ...SAMPLE_ROWS].map((row) => row.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** Asset 데이터 구조를 안내하는 AI 데이터 변환 지시문입니다.
 *  기존 자산 자료(엑셀·CSV·영수증·문서)를 AI에 전달할 때 함께 붙여넣습니다. */
export function buildAiPrompt(): string {
  const L: string[] = [];
  L.push('당신은 사용자의 기존 자산 자료를 정리하는 도우미입니다. 사용자가 제공한 자료(엑셀·CSV·영수증·문서)에서 아래 규칙에 따라 Asset 일괄 등록용 JSON 배열만 출력하시길 바랍니다. 설명 없이 JSON만 출력합니다.');
  L.push('');
  L.push('[출력 형식] JSON 배열. 각 행은 아래 열 이름을 그대로 키로 사용합니다.');
  L.push('[필드 정의]');
  BULK_COLUMNS.forEach((c) => L.push(`- ${c.header} (${c.required ? '필수' : '선택'}): ${c.help}`));
  L.push('');
  L.push('[규칙]');
  L.push('1. 원본 자료에 실제로 있는 값만 옮기시길 바랍니다. 없는 값을 추정해 채우지 마시길 바랍니다.');
  L.push('2. 카테고리·상태는 위에 나열된 값 중 가장 가까운 것으로 표기하고, 대응값이 없으면 비워 두시길 바랍니다.');
  L.push('3. 구매일 등 날짜는 2026-01-31 형식으로 통일하시길 바랍니다.');
  L.push('4. 판단이 어려운 값은 비워 두고 메모에 "확인필요: 내용"을 남기시길 바랍니다.');
  L.push('5. 위 열에 없는 정보는 버리지 말고 메모 끝에 "(확인필요 열이름=값)"으로 남기시길 바랍니다.');
  L.push('6. 개인 식별 정보(이메일·전화번호 등)는 제거하시길 바랍니다.');
  return L.join('\n');
}

/** AI가 돌려준 JSON 배열을 일괄 등록 표(CSV 본문)로 바꿉니다. JSON이 아니면 원본을 그대로 돌려줍니다.
 *  지원하지 않는 키는 버리지 않고 메모에 "(확인필요 …)"로 남겨 미리보기에서 확인할 수 있게 합니다. */
export function normalizeAiJson(text: string): string {
  const t = text.trim();
  if (!(t.startsWith('[') || t.startsWith('{'))) return text;
  let arr: unknown;
  try { arr = JSON.parse(t); } catch { return text; }
  if (!Array.isArray(arr)) arr = [arr];
  const rows = (arr as unknown[]).filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null && !Array.isArray(r));
  if (!rows.length) return text;
  const headers = BULK_COLUMNS.map((c) => c.header);
  const memoIdx = BULK_COLUMNS.findIndex((c) => c.key === 'memo');
  const lines = [headers.join(',')];
  for (const row of rows) {
    const extra: string[] = [];
    const vals: string[] = BULK_COLUMNS.map((c) => {
      const v = row[c.header] !== undefined ? row[c.header] : row[c.key];
      return v === undefined || v === null ? '' : String(v);
    });
    Object.keys(row).forEach((k) => {
      const known = BULK_COLUMNS.some((c) => c.header === k || c.key === k);
      if (!known && k !== '확인필요' && row[k] !== null && row[k] !== undefined && String(row[k]).trim() !== '') extra.push(`${k}=${String(row[k]).trim()}`);
    });
    if (extra.length && memoIdx >= 0) {
      const memoBase = vals[memoIdx] ? vals[memoIdx] + ' ' : '';
      vals[memoIdx] = `${memoBase}(확인필요 ${extra.join(', ')})`;
    }
    lines.push(vals.map((v) => csvCell(v)).join(','));
  }
  return lines.join('\r\n');
}

/**
 * 표 글자를 줄/칸으로 나눕니다.
 * - 쉼표(CSV)와 탭(엑셀에서 복사-붙여넣기) 둘 다 알아서 판단합니다.
 * - 따옴표로 묶인 칸 안의 쉼표는 칸 구분으로 보지 않습니다.
 */
export function parseDelimited(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/)[0] ?? '';
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell);
      cell = '';
      continue;
    }
    if (ch === '\r') continue;
    if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    cell += ch;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** 0 → A, 4 → E (오류 안내에서 "E열"처럼 위치를 알려 줄 때 씁니다) */
export function columnLetter(index: number): string {
  let n = index;
  let label = '';
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

const normalizeText = (value: string): string => value.replace(/[\s(){}[\]·・._\-/]/g, '').toLowerCase();

/** 열 이름 → 우리 칸 이름. 띄어쓰기·대소문자·영문 표기를 모두 받아 줍니다. */
const HEADER_ALIASES: Record<string, BulkFieldKey> = {
  자산이름: 'name', 이름: 'name', 자산명: 'name', 품목: 'name', 제품명: 'name', name: 'name',
  카테고리: 'category', 분류: 'category', 종류: 'category', category: 'category',
  브랜드: 'brand', 제조사: 'brand', 브랜드명: 'brand', brand: 'brand',
  모델명: 'model', 모델: 'model', model: 'model',
  구매일: 'purchaseDate', 구매날짜: 'purchaseDate', 구입일: 'purchaseDate', 산날짜: 'purchaseDate', purchasedate: 'purchaseDate',
  구매가격: 'purchasePrice', 구매가: 'purchasePrice', 가격: 'purchasePrice', 금액: 'purchasePrice', 구입가격: 'purchasePrice', price: 'purchasePrice',
  구매처: 'purchaseVendor', 구입처: 'purchaseVendor', 판매처: 'purchaseVendor', vendor: 'purchaseVendor',
  보증종료일: 'warrantyEndDate', 보증만료일: 'warrantyEndDate', 보증기간: 'warrantyEndDate',
  사용시작일: 'useStartDate', 사용시작: 'useStartDate',
  수량: 'quantity', 개수: 'quantity', 갯수: 'quantity', quantity: 'quantity',
  보관위치: 'location', 위치: 'location', 장소: 'location', location: 'location',
  상태: 'status', status: 'status',
  메모: 'memo', 비고: 'memo', 참고: 'memo', note: 'memo', memo: 'memo',
  감가방식: 'depMethod', 감가: 'depMethod', depmethod: 'depMethod',
  연감가율: 'depRate', 감가율: 'depRate', deprate: 'depRate',
  현재시세: 'marketValue', 시세: 'marketValue', 현재가치: 'marketValue', marketvalue: 'marketValue',
  시세입력일: 'marketValueAt', 시세적은날: 'marketValueAt', 시세기준일: 'marketValueAt', marketvalueat: 'marketValueAt',
  함께쓰기: 'share', 함께보기: 'share', 공유: 'share', 공유여부: 'share', share: 'share', 공동: 'share',
};

/**
 * 공유 칸 값을 읽습니다.  0 = 나만 보기(개인) / 1 = 함께 보기(공동)
 *   빈칸 → 0 · 알아볼 수 없는 값 → null (형식 오류로 알려 줌)
 */
export function parseShareFlag(value: string): 0 | 1 | null {
  const text = String(value ?? '').trim().toLowerCase().replace(/\s/g, '');
  if (text === '') return 0;
  if (['0', '개인', '비공개', 'private', 'no', 'n', '아니오', '미설정'].includes(text)) return 0;
  if (['1', '공동', '공유', '함께', '함께보기', '함께쓰기', 'shared', 'yes', 'y', '예', '설정'].includes(text)) return 1;
  return null;
}

export function mapHeaders(headers: string[]): Partial<Record<BulkFieldKey, number>> {
  const map: Partial<Record<BulkFieldKey, number>> = {};
  headers.forEach((header, index) => {
    const key = HEADER_ALIASES[normalizeText(header)];
    if (key && map[key] === undefined) map[key] = index;
  });
  return map;
}

const CATEGORY_EXTRA: Record<string, AssetCategoryKey> = {
  전자: 'electronics', 전자제품: 'electronics', it: 'electronics', 컴퓨터: 'electronics', 노트북: 'electronics', 휴대폰: 'electronics', 핸드폰: 'electronics',
  의류: 'fashion', 옷: 'fashion', 패션: 'fashion', 가방: 'fashion', 신발: 'fashion', 잡화: 'fashion', 액세서리: 'fashion',
  가전: 'appliance', 생활가전: 'appliance', 주방가전: 'appliance',
  현금: 'cash', 예금: 'cash', 현금예금: 'cash', 통장: 'cash',
  주식: 'investment', 펀드: 'investment', 투자: 'investment', 코인: 'investment',
  문구: 'stationery', 학용품: 'stationery',
  고정비: 'fixedcost', 구독: 'fixedcost', 통신비: 'fixedcost', 공과금: 'fixedcost', 보험료: 'fixedcost',
  기타: 'other', etc: 'other',
};

/** 카테고리 이름을 알아봅니다. 모르면 null (= 오류로 처리) */
export function matchCategoryKey(value: string): AssetCategoryKey | null {
  const text = normalizeText(value);
  if (!text) return null;
  for (const key of CATEGORY_KEYS) {
    if (text === normalizeText(key)) return key;
    if (text === normalizeText(CATEGORY_META[key].label)) return key;
  }
  return CATEGORY_EXTRA[text] ?? null;
}

const STATUS_EXTRA: Record<string, AssetStatus> = {
  사용: 'in_use', 사용중: 'in_use', 쓰는중: 'in_use', 보유: 'in_use',
  보관: 'stored', 보관중: 'stored', 창고: 'stored',
  수리: 'repairing', 수리중: 'repairing', 고치는중: 'repairing',
  대여: 'lent', 대여중: 'lent', 빌려줌: 'lent',
  판매준비: 'selling', 판매중: 'selling', 팔예정: 'selling',
  판매완료: 'sold', 팔림: 'sold',
  양도: 'gifted', 양도완료: 'gifted', 기부: 'donated', 기부완료: 'donated',
  보상판매: 'traded_in', 반품: 'returned', 폐기: 'disposed', 분실: 'lost',
};

/** 상태 이름을 알아봅니다. 모르면 null (= 오류로 처리) */
export function matchStatusKey(value: string): AssetStatus | null {
  const text = normalizeText(value);
  if (!text) return null;
  for (const key of STATUS_KEYS) {
    if (text === normalizeText(key)) return key;
    if (text === normalizeText(STATUS_META[key].label)) return key;
  }
  return STATUS_EXTRA[text] ?? null;
}

const pad2 = (value: string): string => (value.length === 1 ? `0${value}` : value);

/**
 * 여러 형태의 날짜를 2026-01-31 모양으로 바꿉니다.
 * 2026.1.5 / 2026/1/5 / 2026년 1월 5일 / 20260105 / 26.1.5 를 모두 받습니다.
 * 달력에 없는 날짜(2026-02-31 등)는 null.
 */
export function normalizeDate(value: string): string | null {
  const raw = (value ?? '').trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[년월일]/g, '-').replace(/[.\\/]/g, '-').replace(/\s+/g, '');
  const parts = cleaned.split('-').filter((p) => p !== '');
  const digits = cleaned.replace(/[^0-9]/g, '');
  let year = '';
  let month = '';
  let day = '';
  if (parts.length >= 3) {
    [year, month, day] = parts;
  } else if (digits.length === 8) {
    year = digits.slice(0, 4);
    month = digits.slice(4, 6);
    day = digits.slice(6, 8);
  } else {
    return null;
  }
  if (!/^\d{1,4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return null;
  const fullYear = year.length <= 2 ? String(2000 + Number(year)) : year;
  if (fullYear.length !== 4) return null;
  const iso = `${fullYear}-${pad2(month)}-${pad2(day)}`;
  return parseDateStrict(iso) ? iso : null;
}

/** "1,550,000원" 같은 글자를 숫자로. 숫자가 아니면 null (= 오류로 처리) */
export function parsePrice(value: string): number | null {
  const raw = (value ?? '').replace(/[,\s원₩￦]/g, '');
  if (!raw) return null;
  if (!/^\d+$/.test(raw)) return null;
  const number = Number(raw);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

export type BulkIssueReason = 'missing' | 'invalid' | 'duplicate' | 'header' | 'limit';

export type BulkIssue = {
  /** 표의 몇 번째 데이터 줄인지 (머리글 제외, 1부터). 전체 파일 문제면 0 */
  rowNumber: number;
  /** 열 이름 (예: 구매일) */
  field: string;
  /** 열 위치 (예: E열). 없으면 빈 글자 */
  column: string;
  reason: BulkIssueReason;
  /** 사용자가 적은 값 그대로 */
  rawValue: string;
  /** 사람이 읽는 설명 */
  message: string;
};

export type BulkRow = {
  rowNumber: number;
  name: string;
  categoryLabel: string;
  purchaseDate: string;
  purchasePrice: number | null;
  statusLabel: string;
  /** 함께 보기(공동)로 등록할지 — 서버 공유 설정에 반영됩니다 */
  share: boolean;
  quantity: number | null;
  /** 문제가 하나도 없을 때만 채워집니다. */
  asset: Asset | null;
  issues: BulkIssue[];
};

export type BulkResult = {
  rows: BulkRow[];
  /** 전체 파일 문제 + 모든 줄의 문제를 한 줄씩 펼친 목록 */
  issues: BulkIssue[];
  /** 파일을 아예 읽을 수 없을 때의 이유 */
  fatal: string | null;
  /** 파일에서 읽은 머리글 (문제 안내에 그대로 보여 줍니다) */
  headers: string[];
  summary: { total: number; ok: number; failed: number; issueCount: number };
};

export type BulkContext = {
  workspaceId: string;
  userId: string;
  /** 지금 시각 ISO 문자열 */
  now: string;
  /** 이미 등록된 자산의 이름|브랜드|모델 키 (중복 확인용, 소문자) */
  existingKeys?: string[];
  /** 같은 자산이어도 그대로 등록할지 (사용자가 직접 켠 경우에만) */
  allowDuplicate?: boolean;
};

export const duplicateKey = (asset: { name: string; brand?: string; model?: string }): string =>
  [asset.name, asset.brand ?? '', asset.model ?? ''].join('|').trim().toLowerCase();

const columnOf = (map: Partial<Record<BulkFieldKey, number>>, key: BulkFieldKey): string => {
  const at = map[key];
  return at === undefined ? '' : `${columnLetter(at)}열`;
};

/**
 * 표를 검사합니다. 값을 대신 입력하지 않습니다.
 * 문제가 하나라도 있으면 그 줄의 asset 은 null 이고, 문제는 전부 issues 에 담깁니다.
 */
export function prepareBulkImport(text: string, context: BulkContext): BulkResult {
  const empty: BulkResult = {
    rows: [],
    issues: [],
    fatal: null,
    headers: [],
    summary: { total: 0, ok: 0, failed: 0, issueCount: 0 },
  };

  const table = parseDelimited(text);
  if (table.length === 0) {
    return { ...empty, fatal: '표에서 읽을 내용을 찾지 못했습니다. 양식을 다시 내려받아 작성해 주시길 바랍니다.' };
  }

  const headers = table[0].map((h) => h.trim());
  const map = mapHeaders(headers);
  const fileIssues: BulkIssue[] = [];

  // 1) 필수 열이 머리글에 있는지 (없으면 그 줄 전체가 잘못된 것이므로 파일 단위로 알려 줍니다)
  for (const column of BULK_COLUMNS) {
    if (!column.required) continue;
    if (map[column.key] === undefined) {
      fileIssues.push({
        rowNumber: 0,
        field: column.header,
        column: '',
        reason: 'header',
        rawValue: headers.join(', '),
        message: `머리글에 "${column.header}" 칸이 없습니다. 양식의 첫 줄을 삭제하지 말고 그대로 사용해 주시길 바랍니다.`,
      });
    }
  }
  if (map.name === undefined) {
    return {
      ...empty,
      headers,
      fatal:
        '머리글 줄에서 "자산이름" 칸을 찾지 못했습니다. 양식을 다시 내려받아 첫 줄을 그대로 두고 사용해 주시길 바랍니다.',
      issues: fileIssues,
    };
  }
  // 필수 칸이 아예 없으면 그 칸은 검사할 수 없습니다. 일부만 등록하지 않고 전체 파일를 거절합니다.
  if (fileIssues.length > 0) {
    const missing = fileIssues.map((i) => `"${i.field}"`).join(', ');
    return {
      ...empty,
      headers,
      fatal: `머리글에 필수 칸 ${missing}이(가) 없습니다. 양식의 첫 줄을 삭제하지 말고 그대로 사용해 주시길 바랍니다. 아무것도 저장하지 않았습니다.`,
      issues: fileIssues,
    };
  }

  // 2) 줄 수 제한 — 넘으면 일부만 등록하지 않고 아무것도 저장하지 않습니다.
  const body = table.slice(1);
  if (body.length === 0) {
    return { ...empty, headers, fatal: '표에 데이터 줄이 없습니다. 예시 두 줄을 삭제하고 보유 자산을 입력해 주시길 바랍니다.' };
  }
  if (body.length > MAX_BULK_ROWS) {
    return {
      ...empty,
      headers,
      fatal: `한 번에 ${MAX_BULK_ROWS}줄까지만 등록할 수 있습니다. 지금은 ${body.length}줄이라 아무것도 저장하지 않았습니다. 파일을 나눠서 업로드해 주시길 바랍니다.`,
    };
  }

  const today = new Date(context.now);
  const dayMs = 24 * 60 * 60 * 1000;
  const seen = new Set<string>((context.existingKeys ?? []).map((k) => k.trim().toLowerCase()));

  const rows: BulkRow[] = body.map((cells, index) => {
    const rowNumber = index + 1;
    const get = (key: BulkFieldKey): string => {
      const at = map[key];
      if (at === undefined) return '';
      return (cells[at] ?? '').trim();
    };
    const issues: BulkIssue[] = [];
    const addIssue = (key: BulkFieldKey, reason: BulkIssueReason, rawValue: string, message: string) => {
      const column = BULK_COLUMNS.find((c) => c.key === key);
      issues.push({
        rowNumber,
        field: column?.header ?? key,
        column: columnOf(map, key),
        reason,
        rawValue,
        message,
      });
    };

    // 자산이름 — 필수
    const rawName = get('name');
    if (!rawName) {
      addIssue('name', 'missing', '', '자산이름이 비어 있습니다. 자산 이름을 입력해 주시길 바랍니다.');
    } else if (rawName.length > 120) {
      addIssue('name', 'invalid', rawName, '자산이름이 너무 깁니다. 120자 이내로 입력해 주시길 바랍니다.');
    }

    // 카테고리 — 필수
    const rawCategory = get('category');
    const categoryKey = matchCategoryKey(rawCategory);
    if (!rawCategory) {
      addIssue('category', 'missing', '', '카테고리가 비어 있습니다. 예: 전자기기, 패션잡화, 가전제품, 가구, 기타');
    } else if (!categoryKey) {
      addIssue(
        'category',
        'invalid',
        rawCategory,
        `"${rawCategory}"는(은) 쓰지 않는 카테고리입니다. ${CATEGORY_KEYS.map((k) => CATEGORY_META[k].label).join(' · ')} 중에서 입력해 주시길 바랍니다.`,
      );
    }

    // 상태 — 필수
    const rawStatus = get('status');
    const statusKey = matchStatusKey(rawStatus);
    if (!rawStatus) {
      addIssue('status', 'missing', '', '상태가 비어 있습니다. 예: 사용 중, 보관 중, 판매 준비');
    } else if (!statusKey) {
      addIssue(
        'status',
        'invalid',
        rawStatus,
        `"${rawStatus}"는(은) 쓰지 않는 상태입니다. ${STATUS_KEYS.map((k) => STATUS_META[k].label).join(' · ')} 중에서 입력해 주시길 바랍니다.`,
      );
    }

    // 수량 — 필수
    const rawQuantity = get('quantity');
    const quantity = parsePrice(rawQuantity);
    if (!rawQuantity) {
      addIssue('quantity', 'missing', '', '수량이 비어 있습니다. 1 이상의 숫자를 입력해 주시길 바랍니다.');
    } else if (quantity === null || quantity < 1) {
      addIssue('quantity', 'invalid', rawQuantity, '수량은 1 이상의 숫자여야 합니다.');
    }

    // 구매일 — 선택. 적었다면 날짜 형식이어야 합니다.
    const rawPurchaseDate = get('purchaseDate');
    const purchaseDate = normalizeDate(rawPurchaseDate);
    if (rawPurchaseDate && !purchaseDate) {
      addIssue('purchaseDate', 'invalid', rawPurchaseDate, '구매일을 날짜로 읽을 수 없습니다. 2026-01-31 형식으로 입력해 주시길 바랍니다.');
    } else if (purchaseDate) {
      const parsed = parseDateStrict(purchaseDate);
      if (parsed && parsed.getTime() > today.getTime() + dayMs) {
        addIssue('purchaseDate', 'invalid', rawPurchaseDate, '구매일이 오늘보다 뒤입니다. 실제로 산 날짜를 입력해 주시길 바랍니다.');
      }
    }

    // 구매가격 — 선택. 적었다면 0 이상의 숫자여야 합니다.
    const rawPrice = get('purchasePrice');
    const purchasePrice = parsePrice(rawPrice);
    if (rawPrice && purchasePrice === null) {
      addIssue('purchasePrice', 'invalid', rawPrice, '구매가격은 숫자만 입력해 주시길 바랍니다. 예: 1550000 또는 1,550,000');
    }

    // 보증종료일 · 사용시작일 — 선택
    const rawWarranty = get('warrantyEndDate');
    const warrantyEndDate = normalizeDate(rawWarranty);
    if (rawWarranty && !warrantyEndDate) {
      addIssue('warrantyEndDate', 'invalid', rawWarranty, '보증종료일을 날짜로 읽을 수 없습니다. 2026-01-31 형식으로 입력해 주시길 바랍니다.');
    }
    const rawUseStart = get('useStartDate');
    const useStartDate = normalizeDate(rawUseStart);
    if (rawUseStart && !useStartDate) {
      addIssue('useStartDate', 'invalid', rawUseStart, '사용시작일을 날짜로 읽을 수 없습니다. 2026-01-31 형식으로 입력해 주시길 바랍니다.');
    }

    // 공유 — 선택. 0(나만 보기) 또는 1(함께 보기)만 받고, 비우면 개인으로 등록합니다.
    const rawShare = get('share');
    const shareFlag = parseShareFlag(rawShare);
    if (shareFlag === null) {
      addIssue('share', 'invalid', rawShare, '공유 칸은 0(나만 보기) 또는 1(함께 보기)로 입력해 주시길 바랍니다. 비우면 나만 보기로 등록됩니다.');
    }

    // 감가 방식 — 선택. 비우면 정액(기존 방식)입니다. 정률·직접 입력은 필요한 값이 모두 있어야 합니다.
    const rawDepMethod = get('depMethod');
    const depMethod = parseDepMethodText(rawDepMethod);
    const rawDepRate = get('depRate');
    const rawMarketValue = get('marketValue');
    const rawMarketAt = get('marketValueAt');
    const depRate = parseDepRateText(rawDepRate);
    const marketValue = parsePrice(rawMarketValue);
    const marketValueAt = normalizeDate(rawMarketAt);
    if (depMethod === null) {
      addIssue('depMethod', 'invalid', rawDepMethod, '감가방식은 정액 · 정률 · 직접 입력 중에서 적어 주시길 바랍니다. 비우면 정액입니다.');
    } else if (depMethod === 'rate') {
      if (depRate === null) addIssue('depRate', rawDepRate ? 'invalid' : 'missing', rawDepRate, '정률은 연 감가율(%)을 0보다 크고 100보다 작은 숫자로 적어 주시길 바랍니다. 예: 15');
    } else if (depMethod === 'manual') {
      if (marketValue === null) addIssue('marketValue', rawMarketValue ? 'invalid' : 'missing', rawMarketValue, '직접 입력은 현재시세(원)를 숫자로 적어 주시길 바랍니다.');
      if (!marketValueAt) addIssue('marketValueAt', rawMarketAt ? 'invalid' : 'missing', rawMarketAt, '직접 입력은 시세를 적은 날(예: 2026-01-31)도 함께 적어 주시길 바랍니다.');
    } else if (rawDepRate || rawMarketValue || rawMarketAt) {
      addIssue('depMethod', 'invalid', rawDepMethod, '연감가율·현재시세·시세입력일을 쓰려면 감가방식에 정률 또는 직접 입력을 적어 주시길 바랍니다.');
    }

    const brand = get('brand');
    const model = get('model');

    // 중복 — 다른 문제가 없을 때만 확인합니다.
    let duplicate = false;
    if (issues.length === 0 && context.allowDuplicate !== true) {
      const key = duplicateKey({ name: rawName, brand, model });
      if (seen.has(key)) {
        duplicate = true;
        addIssue('name', 'duplicate', rawName, '같은 이름·브랜드·모델의 자산이 이미 있습니다. 같은 자산을 두 개 가진 경우 아래 "중복 허용"을 켜 주시길 바랍니다.');
      }
      seen.add(key);
    }

    const noDepreciation = categoryKey ? NON_DEPRECIATING_CATEGORIES.includes(categoryKey) : false;
    // 검증을 통과한 줄만 자산을 만듭니다. 그래서 아래 값들은 반드시 채워져 있습니다(임의 대입 없음).
    const usable =
      issues.length === 0 &&
      categoryKey !== null &&
      statusKey !== null &&
      quantity !== null &&
      quantity >= 1 &&
      rawName.trim().length > 0;

    const baseAsset: Asset | null = usable
      ? {
          id: `asset_bulk_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 7)}`,
          workspaceId: context.workspaceId,
          name: rawName,
          category: categoryKey,
          brand: brand || undefined,
          model: model || undefined,
          purchaseDate: purchaseDate ?? undefined,
          purchasePrice: purchasePrice ?? undefined,
          purchaseVendor: get('purchaseVendor') || undefined,
          warrantyEndDate: warrantyEndDate ?? undefined,
          useStartDate: useStartDate ?? undefined,
          quantity,
          location: get('location') || undefined,
          status: statusKey,
          memo: get('memo') || undefined,
          usefulLifeYears: noDepreciation ? undefined : 5,
          residualValue: noDepreciation ? undefined : 0,
          isPackage: false,
          createdAt: context.now,
          updatedAt: context.now,
          createdBy: context.userId,
          updatedBy: context.userId,
        }
      : null;
    // 정률·직접 입력만 필드를 붙입니다. 정액이면 예전과 똑같은 모양입니다.
    const asset: Asset | null =
      baseAsset && !noDepreciation && (depMethod === 'rate' || depMethod === 'manual')
        ? applyDepMethod(baseAsset, { method: depMethod, rate: depRate, marketValue, marketValueAt })
        : baseAsset;

    return {
      rowNumber,
      name: rawName || '(이름 없음)',
      categoryLabel: categoryKey ? CATEGORY_META[categoryKey].label : rawCategory || '(비어 있음)',
      purchaseDate: purchaseDate ?? '',
      purchasePrice,
      statusLabel: statusKey ? STATUS_META[statusKey].label : rawStatus || '(비어 있음)',
      share: shareFlag === 1,
      quantity,
      asset: duplicate ? null : asset,
      issues,
    };
  });

  const issues = [...fileIssues, ...rows.flatMap((row) => row.issues)];
  const ok = rows.filter((row) => row.asset !== null).length;
  return {
    rows,
    issues,
    fatal: null,
    headers,
    summary: { total: rows.length, ok, failed: rows.length - ok, issueCount: issues.length },
  };
}

/** 화면에 보여 줄 요약 (등록 가능 / 수정할 줄 / 오류 개수) */
export function summarizeBulk(rows: BulkRow[]): { total: number; ok: number; failed: number; issueCount: number } {
  let ok = 0;
  let issueCount = 0;
  for (const row of rows) {
    if (row.asset) ok += 1;
    issueCount += row.issues.length;
  }
  return { total: rows.length, ok, failed: rows.length - ok, issueCount };
}
