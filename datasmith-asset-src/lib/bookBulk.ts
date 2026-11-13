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
  const k: BookKind = kind ?? 'expense';   // 구분이 없으면 지출로 둡니다(표에서 바꿀 수 있음)
  return { date: date || '', kind: k, category: readCategory(cat, k), amount: amt.n ? String(amt.n) : '', memo: String(memo).trim().slice(0, MAX_MEMO) };
}

/** 붙여 넣은 글(엑셀에서 복사한 표 = 탭 구분, CSV = 쉼표 구분) → 표. 첫 줄이 제목 줄이면 건너뜁니다 */
export function parsePasted(text: string, today: string = todayText()): BulkDraft[] {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const out: BulkDraft[] = [];
  for (const line of lines) {
    const cells = line.includes('\t') ? line.split('\t') : splitCsv(line);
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
