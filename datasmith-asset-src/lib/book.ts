// =====================================================================
// 가계부 — 날마다 쓰는 수입·지출 기록과 한 달 예산 (v3.16.0)
//
//   · 한 줄 = 날짜 · 종류(수입/지출) · 금액 · 분류 · 메모. 모두 이용자가 직접 적습니다.
//   · 예산은 분류마다 한 달 금액 하나(전체 예산은 분류 'all').
//   · 이미 적어 둔 고정비(통신비·구독·대출 등)는 그 달 지출 합계에 함께 넣어 계산합니다.
//     고정비 금액 자체는 건드리지 않고 읽기만 합니다.
//   · 은행·카드와 연결하지 않습니다. 계산은 모두 이 기기에서 하며 참고용입니다.
// =====================================================================
import { NOT_HELD_STATUSES } from './categories';
import { fixedMonthAmount, isFixedCost } from './fixedCost';
import type { Asset } from './types';

export type BookKind = 'income' | 'expense';
export type BookEntry = {
  id: string;
  type: 'entry';
  kind: BookKind;
  /** YYYY-MM-DD */
  date: string;
  /** 원 단위 정수(0보다 큼) */
  amount: number;
  category: string;
  memo?: string;
  /** 다른 서비스와 이은 표식(2026-11-17): 'biz:<사업장 번호>:<YYYY-MM>:<draw|salary>' — 매출·손익에서 옮겨 적은 달을 메모 글자 대신 이것으로 알아봄 */
  link?: string;
  createdAt: string;
  updatedAt?: string;
};
export type BookBudget = {
  /** 'budget:' + 분류 */
  id: string;
  type: 'budget';
  category: string;
  amount: number;
  updatedAt: string;
};
export type BookRow = BookEntry | BookBudget;

export const EXPENSE_CATEGORIES: { key: string; label: string }[] = [
  { key: 'food', label: '식비' },
  { key: 'cafe', label: '카페·간식' },
  { key: 'transport', label: '교통' },
  { key: 'housing', label: '주거·관리' },
  { key: 'living', label: '생활용품' },
  { key: 'health', label: '의료·건강' },
  { key: 'education', label: '교육' },
  { key: 'leisure', label: '문화·여가' },
  { key: 'beauty', label: '의류·미용' },
  { key: 'event', label: '경조사' },
  { key: 'baby', label: '육아' },   // 2026-11-20 대표 지시: 육아 지출을 따로 모아 봄
  { key: 'pet', label: '반려동물' },
  { key: 'saving', label: '저축' },   // 2026-11-23: 적금 · 저축 통장으로 옮긴 돈 — 지출 합계 · 예산에서 뺌
  { key: 'bizexp', label: '사업 경비(가게 돈)' },   // 개인 돈으로 낸 가게 비용 — 내 지출 합계·예산에서 뺌(2026-11-17)
  { key: 'etc', label: '기타' },
];
export const INCOME_CATEGORIES: { key: string; label: string }[] = [
  { key: 'salary', label: '급여' },
  { key: 'side', label: '부수입' },
  { key: 'biz', label: '사업소득' },   // 매출·손익(Business) 영업이익을 옮겨 적을 때(2026-11-17)
  { key: 'allowance', label: '용돈' },
  { key: 'finance', label: '이자·배당' },
  { key: 'support', label: '지원금·수당' },   // 2026-11-23 대표 지시: 부모급여 · 아동수당처럼 통장으로 들어오는 돈
  { key: 'etc_in', label: '기타 수입' },
];
/** 고정비를 지출 합계에 넣을 때 쓰는 분류 이름 */
export const FIXED_KEY = 'fixed';
/** 개인 돈으로 낸 사업 경비: 내 지출 합계·예산·지난달 비교에서 빼고 따로 보여 줍니다(같은 돈이 매출·손익 비용과 두 번 잡히지 않게) */
export const BIZ_EXP = 'bizexp';
export const BUDGET_ALL = 'all';
export const MAX_BOOK_AMOUNT = 100_000_000_000;
export const MAX_MEMO = 80;

const LABELS: Record<string, string> = Object.fromEntries(
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, { key: FIXED_KEY, label: '고정비' }, { key: BUDGET_ALL, label: '전체' }].map((c) => [c.key, c.label]),
);
export function categoryLabel(key: string): string {
  return LABELS[key] ?? '기타';
}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export function isBookDate(v: unknown): v is string {
  if (typeof v !== 'string' || !DATE_RE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
const amountOk = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= MAX_BOOK_AMOUNT;

/** 저장·복원·서버에서 내려온 값 모두 이 검사를 통과해야 합니다. */
export function isBookRow(v: unknown): v is BookRow {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.id !== 'string' || r.id.length < 1 || r.id.length > 180) return false;
  if (typeof r.category !== 'string' || r.category.length < 1 || r.category.length > 40) return false;
  if (!amountOk(r.amount)) return false;
  if (r.type === 'budget') return r.id === 'budget:' + r.category;
  if (r.type !== 'entry') return false;
  if (r.kind !== 'income' && r.kind !== 'expense') return false;
  if (!isBookDate(r.date)) return false;
  if (r.memo != null && (typeof r.memo !== 'string' || r.memo.length > MAX_MEMO)) return false;
  if (r.link != null && (typeof r.link !== 'string' || !/^biz:[0-9a-f-]{36}:\d{4}-\d{2}:(draw|salary)$/.test(r.link))) return false;
  return true;
}

export const entriesOf = (rows: BookRow[]): BookEntry[] => rows.filter((r): r is BookEntry => r.type === 'entry');
export const budgetsOf = (rows: BookRow[]): BookBudget[] => rows.filter((r): r is BookBudget => r.type === 'budget');

/** 'YYYY-MM' */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}
export function todayText(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const t = new Date(y, m - 1 + delta, 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${y}년 ${m}월`;
}

export type FixedLine = { assetId: string; name: string; amount: number };
/**
 * 그 달 지출에 함께 넣을 고정비.
 * 고정비 계산은 올해 금액 기준이라 올해의 달에만 넣습니다(다른 해는 지어내지 않고 0).
 * 시작일이 그 달보다 뒤인 항목과 이미 끝난(보유하지 않는) 항목은 넣지 않습니다.
 */
export function fixedForMonth(assets: Asset[], ym: string, now: Date = new Date()): FixedLine[] {
  const [y, m] = ym.split('-').map(Number);
  if (y !== now.getFullYear()) return [];
  const out: FixedLine[] = [];
  for (const a of assets) {
    if (!isFixedCost(a) || NOT_HELD_STATUSES.includes(a.status)) continue;
    const start = typeof a.purchaseDate === 'string' ? a.purchaseDate.slice(0, 7) : '';
    if (start && start > ym) continue;
    const amount = fixedMonthAmount(a, m);
    if (amount > 0) out.push({ assetId: a.id, name: a.name, amount });
  }
  return out.sort((p, q) => q.amount - p.amount);
}

export type CategoryLine = { key: string; label: string; amount: number; budget: number; pct: number | null; over: boolean };
export type MonthSummary = {
  ym: string;
  income: number;
  /** 직접 적은 지출 */
  spent: number;
  /** 함께 넣은 고정비 */
  fixed: number;
  /** 지출 합계 = spent + fixed */
  expense: number;
  left: number;
  count: number;
  categories: CategoryLine[];
  incomes: { key: string; label: string; amount: number }[];
  budgetTotal: number;
  /** 전체 예산 대비 쓴 비율(예산이 없으면 null) */
  budgetPct: number | null;
  /** 개인 돈으로 낸 사업 경비(합계에서 뺀 금액) */
  bizOut: number;
};

export function monthSummary(rows: BookRow[], ym: string, fixed: FixedLine[] = []): MonthSummary {
  const list = entriesOf(rows).filter((e) => monthOf(e.date) === ym);
  const budgets = new Map(budgetsOf(rows).map((b) => [b.category, b.amount]));
  const exp = new Map<string, number>();
  const inc = new Map<string, number>();
  let income = 0;
  let spent = 0;
  let bizOut = 0;
  for (const e of list) {
    if (e.kind === 'expense' && e.category === BIZ_EXP) { bizOut += e.amount; continue; }
    if (e.kind === 'income') { income += e.amount; inc.set(e.category, (inc.get(e.category) ?? 0) + e.amount); }
    else { spent += e.amount; exp.set(e.category, (exp.get(e.category) ?? 0) + e.amount); }
  }
  const fixedTotal = fixed.reduce((s, f) => s + f.amount, 0);
  if (fixedTotal > 0) exp.set(FIXED_KEY, fixedTotal);
  // 예산만 정해 두고 아직 쓰지 않은 분류도 보여 줍니다(얼마 남았는지 알 수 있게).
  for (const [k] of budgets) if (k !== BUDGET_ALL && !exp.has(k)) exp.set(k, 0);
  const categories: CategoryLine[] = [...exp.entries()]
    .map(([key, amount]) => {
      const budget = budgets.get(key) ?? 0;
      return { key, label: categoryLabel(key), amount, budget, pct: budget > 0 ? Math.round((amount / budget) * 100) : null, over: budget > 0 && amount > budget };
    })
    .sort((a, b) => b.amount - a.amount || b.budget - a.budget);
  const expense = spent + fixedTotal;
  const budgetTotal = budgets.get(BUDGET_ALL) ?? 0;
  return {
    ym, income, spent, fixed: fixedTotal, expense, left: income - expense, count: list.length, categories,
    incomes: [...inc.entries()].map(([key, amount]) => ({ key, label: categoryLabel(key), amount })).sort((a, b) => b.amount - a.amount),
    budgetTotal,
    budgetPct: budgetTotal > 0 ? Math.round((expense / budgetTotal) * 100) : null,
    bizOut,
  };
}

/** 날짜별로 묶은 목록(최근 날짜 먼저, 같은 날은 나중에 적은 것 먼저) */
export function groupByDate(rows: BookRow[], ym: string): { date: string; income: number; expense: number; items: BookEntry[] }[] {
  const map = new Map<string, BookEntry[]>();
  for (const e of entriesOf(rows)) {
    if (monthOf(e.date) !== ym) continue;
    map.set(e.date, [...(map.get(e.date) ?? []), e]);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, items]) => ({
      date,
      income: items.filter((i) => i.kind === 'income').reduce((s, i) => s + i.amount, 0),
      expense: items.filter((i) => i.kind === 'expense' && i.category !== BIZ_EXP).reduce((s, i) => s + i.amount, 0),
      items: items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    }));
}

/** 지난달 지출과의 차이(둘 다 기록이 있을 때만). 고정비는 빼고 직접 적은 지출끼리 비교합니다. */
export function spentDiff(rows: BookRow[], ym: string): number | null {
  const prev = shiftMonth(ym, -1);
  const list = entriesOf(rows).filter((e) => e.kind === 'expense' && e.category !== BIZ_EXP);
  const cur = list.filter((e) => monthOf(e.date) === ym);
  const old = list.filter((e) => monthOf(e.date) === prev);
  if (!cur.length || !old.length) return null;
  return cur.reduce((s, e) => s + e.amount, 0) - old.reduce((s, e) => s + e.amount, 0);
}

export function makeEntry(input: { kind: BookKind; date: string; amount: number; category: string; memo?: string; link?: string }, id: string, now: Date = new Date()): BookEntry | null {
  const memo = (input.memo ?? '').trim().slice(0, MAX_MEMO);
  const row: BookEntry = { id, type: 'entry', kind: input.kind, date: input.date, amount: Math.round(input.amount), category: input.category, createdAt: now.toISOString(), ...(memo ? { memo } : {}), ...(input.link ? { link: input.link } : {}) };
  return isBookRow(row) ? row : null;
}
export function makeBudget(category: string, amount: number, now: Date = new Date()): BookBudget | null {
  const row: BookBudget = { id: 'budget:' + category, type: 'budget', category, amount: Math.round(amount), updatedAt: now.toISOString() };
  return isBookRow(row) ? row : null;
}

// ---------------------------------------------------------------------
// 예산 알림 — 예산의 50% · 80% · 100% 를 넘는 순간에 한 번씩 알려 드립니다(2026-11-13 대표 지시: 소비 습관을 돌아보게).
//   · 「넘는 순간」만 알립니다: 저장하기 전에는 그 선 아래였고, 저장한 뒤에는 그 선 이상일 때.
//   · 한 번에 여러 선을 넘으면 가장 높은 선 하나만 알립니다. 전체 예산은 고정비를 포함한 지출로 봅니다.
// ---------------------------------------------------------------------
export const BUDGET_STEPS = [50, 80, 100];
export type BudgetAlert = { category: string; label: string; step: number; amount: number; budget: number; title: string; detail: string };

function budgetUse(rows: BookRow[], ym: string, fixed: FixedLine[]): Map<string, { amount: number; budget: number }> {
  const s = monthSummary(rows, ym, fixed);
  const out = new Map<string, { amount: number; budget: number }>();
  if (s.budgetTotal > 0) out.set(BUDGET_ALL, { amount: s.expense, budget: s.budgetTotal });
  for (const c of s.categories) if (c.budget > 0) out.set(c.key, { amount: c.amount, budget: c.budget });
  return out;
}

export function budgetAlerts(before: BookRow[], after: BookRow[], ym: string, fixed: FixedLine[] = []): BudgetAlert[] {
  const a = budgetUse(before, ym, fixed);
  const b = budgetUse(after, ym, fixed);
  const out: BudgetAlert[] = [];
  for (const [key, now] of b) {
    const was = a.get(key);
    // 예산 금액을 바꾼 경우는 알리지 않습니다(쓴 돈이 늘어 선을 넘은 경우만).
    if (was && was.budget !== now.budget) continue;
    const p0 = was ? (was.amount / was.budget) * 100 : 0;
    const p1 = (now.amount / now.budget) * 100;
    const step = [...BUDGET_STEPS].reverse().find((t) => p0 < t && p1 >= t);
    if (!step) continue;
    const label = key === BUDGET_ALL ? '전체 지출' : categoryLabel(key);
    const won = (n: number) => n.toLocaleString('ko-KR') + '원';
    const title = step >= 100
      ? (now.amount > now.budget ? `${label} 예산을 넘었습니다` : `${label} 예산을 모두 썼습니다`)
      : step >= 80 ? `${label} 예산의 80%를 썼습니다` : `${label} 예산의 절반을 썼습니다`;
    const detail = `${monthLabel(ym)} · ${won(now.amount)} / ${won(now.budget)}` + (now.amount > now.budget ? ` · ${won(now.amount - now.budget)} 초과` : ` · ${won(now.budget - now.amount)} 남음`);
    out.push({ category: key, label, step, amount: now.amount, budget: now.budget, title, detail });
  }
  return out.sort((x, y) => y.step - x.step);
}

/** 매달 반복: 같은 날짜(그 달에 없는 날이면 그 달 마지막 날)로 다음 달부터 n-1개를 더 만듭니다. 각 줄은 따로 고치고 지울 수 있습니다. */
/** 매달 반복은 직접 정할 수 있게(2026-11-13): 최대 120달(10년) */
export const MAX_REPEAT = 120;
export function repeatDates(date: string, times: number): string[] {
  const [y, m, d] = date.split('-').map(Number);
  const out: string[] = [];
  for (let i = 0; i < Math.max(1, Math.min(MAX_REPEAT, Math.round(times))); i++) {
    const last = new Date(y, m - 1 + i + 1, 0).getDate();
    const t = new Date(y, m - 1 + i, Math.min(d, last));
    out.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`);
  }
  return out;
}

// ---------------------------------------------------------------------
// 무이자 할부 — 결제한 총액을 개월 수로 나눠 달마다 한 줄씩 적습니다(2026-11-18 대표 지시).
//   · 고정비에 넣지 않습니다: 고정비는 계속 나가는 돈(통신비 · 구독)이고, 할부는 한 번 산 것을 나눠 내는 돈이라
//     원래 분류(의류 · 생활용품 등)에 그대로 두어야 분류별 합계 · 예산이 맞습니다.
//   · 똑같이 나누고, 나누어떨어지지 않는 원은 첫 달에 얹습니다(합계는 항상 총액과 같음). 카드사 청구와 몇 원 다를 수 있습니다.
//   · 이자 · 수수료는 계산하지 않습니다(무이자만). 각 줄은 따로 고치고 지울 수 있습니다.
// ---------------------------------------------------------------------
export const MAX_INSTALL = 60;
export function splitInstallment(total: number, months: number): number[] {
  const n = Math.max(1, Math.min(MAX_INSTALL, Math.round(months)));
  const t = Math.round(total);
  if (!(t > 0) || n < 2 || t < n) return t > 0 ? [t] : [];
  const each = Math.floor(t / n);
  return Array.from({ length: n }, (_, i) => (i === 0 ? t - each * (n - 1) : each));
}
/** 「운동화 (할부 2/3)」 — 메모 길이 한도 안에서 표시가 잘리지 않게 앞 글을 줄입니다. */
export function installMemo(memo: string | undefined, i: number, n: number): string {
  const tag = `(할부 ${i}/${n})`;
  const head = (memo ?? '').trim().slice(0, Math.max(0, MAX_MEMO - tag.length - 1));
  return head ? `${head} ${tag}` : tag;
}

// ---------------------------------------------------------------------
// 지출 → 물건(자산)으로 등록할 때 쓰는 이름 · 구입가 · 구입일 (가계부 목록과 대시보드 「최근에 적은 기록」이 같이 씀, 2026-11-18)
//   · 할부로 나눠 적은 줄(메모 끝 「(할부 2/3)」)은 한 줄 값이 아니라 그 묶음 전체: 이름은 표시를 뗀 메모, 구입가는 묶음 합계, 구입일은 첫 달 날짜.
//   · 묶음은 같은 분류 · 같은 메모 · 같은 개월 수이고 달이 차례로 이어지는 줄로 찾습니다. 일부를 지웠으면 남은 줄의 합계로 봅니다.
// ---------------------------------------------------------------------
const INST_TAG = /\s*\(할부 (\d+)\/(\d+)\)$/;
export type AssetSource = { name: string; price: number; date: string };
export function assetSource(e: BookEntry, rows: BookRow[]): AssetSource {
  const m = INST_TAG.exec(e.memo ?? '');
  const plain = (memo: string | undefined) => (memo ?? '').replace(INST_TAG, '').trim();
  if (!m) return { name: (e.memo || categoryLabel(e.category)).slice(0, 60), price: e.amount, date: e.date };
  const i = Number(m[1]), n = Number(m[2]), base = plain(e.memo), first = shiftMonth(monthOf(e.date), -(i - 1));
  const set = entriesOf(rows).filter((r) => {
    if (r.kind !== 'expense' || r.category !== e.category || plain(r.memo) !== base) return false;
    const t = INST_TAG.exec(r.memo ?? '');
    return !!t && Number(t[2]) === n && monthOf(r.date) === shiftMonth(first, Number(t[1]) - 1);
  });
  const list = set.length ? set : [e];
  return {
    name: (base || categoryLabel(e.category)).slice(0, 60),
    price: list.reduce((a, r) => a + r.amount, 0),
    date: list.reduce((a, r) => (r.date < a ? r.date : a), list[0].date),
  };
}
/** 오래 쓰는 물건일 수 있는 지출만(먹거리 · 교통 · 주거 · 병원 · 경조사 빼고, 3만 원 이상 — 할부는 묶음 합계로 봄) */
export function isAssetable(e: BookEntry, rows: BookRow[]): boolean {
  return e.kind === 'expense' && !/^(food|cafe|transport|housing|health|event|fixed|bizexp)$/.test(e.category) && assetSource(e, rows).price >= 30000;
}
export function assetNewHref(src: AssetSource): string {
  return '/assets/new/?qa=1&name=' + encodeURIComponent(src.name) + '&price=' + src.price + '&date=' + src.date;
}
