// 가계부 엑셀 내보내기 (v3.16.9, 2026-11-13 대표 지시)
//   · 시트 1 「기록」: 날짜 · 구분(수입/지출) · 분류 · 금액 · 메모 — 고른 기간의 기록을 날짜순으로.
//   · 시트 2 「월별 요약」: 달마다 수입 · 지출(직접 적은 것) · 남은 돈. 고정비는 넣지 않습니다(직접 적은 기록만).
//   · 시트 3 「예산」: 분류 · 한 달 예산.
//   · 이 기기에서 만들어 바로 내려받습니다. 서버로 보내지 않습니다.
import { budgetsOf, categoryLabel, entriesOf, monthOf, type BookRow } from './book';

export type BookExportRange = { from?: string; to?: string };

export function bookRowsForExport(rows: BookRow[], range: BookExportRange = {}) {
  return entriesOf(rows)
    .filter((e) => (!range.from || e.date >= range.from) && (!range.to || e.date <= range.to))
    .sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1))
    .map((e) => ({ date: e.date, kind: e.kind === 'income' ? '수입' : '지출', category: categoryLabel(e.category), amount: e.amount, memo: e.memo ?? '' }));
}

export function bookMonthlyForExport(rows: BookRow[], range: BookExportRange = {}) {
  const m = new Map<string, { income: number; expense: number }>();
  for (const r of bookRowsForExport(rows, range)) {
    const k = monthOf(r.date);
    const v = m.get(k) ?? { income: 0, expense: 0 };
    if (r.kind === '수입') v.income += r.amount; else v.expense += r.amount;
    m.set(k, v);
  }
  return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([month, v]) => ({ month, ...v, left: v.income - v.expense }));
}

export async function buildBookXlsx(rows: BookRow[], range: BookExportRange = {}): Promise<Uint8Array> {
  const mod = await import('exceljs');
  const ExcelJS = ((mod as unknown as { default?: unknown }).default ?? mod) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DATASMITH';
  wb.created = new Date();
  const head = (ws: import('exceljs').Worksheet, names: string[], widths: number[]) => {
    const r = ws.addRow(names);
    r.font = { bold: true };
    r.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EEF6' } }; });
    widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };
  const won = '#,##0';
  const a = wb.addWorksheet('기록');
  head(a, ['날짜', '구분', '분류', '금액(원)', '메모'], [12, 8, 14, 14, 36]);
  for (const r of bookRowsForExport(rows, range)) a.addRow([r.date, r.kind, r.category, r.amount, r.memo]);
  a.getColumn(4).numFmt = won;
  const b = wb.addWorksheet('월별 요약');
  head(b, ['달', '수입(원)', '지출(원)', '남은 돈(원)'], [10, 14, 14, 14]);
  for (const r of bookMonthlyForExport(rows, range)) b.addRow([r.month, r.income, r.expense, r.left]);
  [2, 3, 4].forEach((i) => { b.getColumn(i).numFmt = won; });
  b.addRow([]);
  b.addRow(['직접 적은 수입·지출만 합한 값입니다. 화면에서 함께 보여 드리는 고정비는 넣지 않았습니다.']);
  const c = wb.addWorksheet('예산');
  head(c, ['분류', '한 달 예산(원)'], [16, 16]);
  for (const x of budgetsOf(rows)) c.addRow([categoryLabel(x.category), x.amount]);
  c.getColumn(2).numFmt = won;
  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}
