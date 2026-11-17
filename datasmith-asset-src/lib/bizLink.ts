'use client';

// 매출·손익(Business) ↔ 개인 가계부 연동(2026-11-17 대표 지시 「비즈니스 회원은 개인 가계부에도 연동」)
//   · 내가 만든 사업장(biz_profiles.user_id = 나)만 읽습니다. 직원으로 초대받은 사업장은 내 살림이 아니므로 읽지 않습니다.
//   · 읽기만 합니다. 가계부에는 이용자가 「가계부에 적기」를 눌러 직접 저장할 때만 들어갑니다(자동으로 넣지 않음).
//   · 계산은 매출·손익 화면과 같습니다: 영업이익 = 매출 − 원가 − 고정비 − 그 밖의 비용(세금 전).
import { getSupabase } from './supabase/client';

export type BizMonth = { month: string; R: number; C: number; F: number; V: number; OP: number };
/** 매출·손익 「설정 → 개인 가계부 연동」 값(sql/1191). 고르지 않은 값은 비어 있음 */
export type BizLinkSettings = { entity?: 'sole' | 'corp'; entity_since?: string; vat_kind?: 'general' | 'simple' | 'exempt'; vat_incl?: boolean; share?: number };
/** 매출·손익 「세금 계산」에 이용자가 저장한 결과 중 종류마다 가장 최근 것(⑤ 세금 몫 — 참고) */
export type BizTaxSaved = { kind: 'vat_general' | 'vat_simple' | 'income'; label: string; amount: number; savedAt: string };
export type BizLink = { id: string; name: string; months: BizMonth[]; fixedMonthly: number; fixedCount: number; settings: BizLinkSettings; taxes: BizTaxSaved[]; bills: { recv: number; pay: number; overdue: number }; billsAll: { recv: number; pay: number }; assets: { id: string; name: string; cost: number; purchaseDate: string; book: number }[]; goal: { revenue?: number; profit?: number }; incomeRate: number | null };

function ym(d: Date): string { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
export function monthKeys(now = new Date()): string[] {
  const p = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return [ym(p), ym(now)];
}

export async function loadBizLink(now = new Date()): Promise<BizLink[]> {
  const sb0 = getSupabase();
  if (!sb0) return [];
  /* 가계부의 기본 연결은 datasmith_asset 영역을 봅니다. 매출·손익 표는 public 영역이라 그쪽으로 읽습니다(2026-11-17 바로잡음 — 이것 때문에 연동 칸이 안 보였음) */
  const sb = sb0.schema('public');
  try {
    const u = await sb0.auth.getUser();
    const me = u.data.user?.id;
    if (!me) return [];
    type Row = { id: string; name: string; link_settings?: BizLinkSettings };
    let pr: { data: Row[] | null; error: unknown } = await sb.from('biz_profiles').select('id,name,user_id,link_settings').eq('user_id', me).order('created_at');
    if (pr.error) pr = await sb.from('biz_profiles').select('id,name,user_id').eq('user_id', me).order('created_at');   /* 설정 칸(sql/1191)이 아직 없는 서버 */
    if (pr.error || !pr.data?.length) return [];
    const [m0, m1] = monthKeys(now);
    const from = m0 + '-01';
    const toD = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const to = ym(toD) + '-01';
    const today = ym(now) + '-' + String(now.getDate()).padStart(2, '0');
    const out: BizLink[] = [];
    for (const p of pr.data.slice(0, 20)) {   /* 소득세처럼 모두 합쳐 봐야 하는 값이 있어 넉넉히(검토 지적) */
      const [cats, sum, fx, bl, as, tx, gl] = await Promise.all([
        sb.from('biz_categories').select('id,kind,behavior').eq('profile_id', p.id),
        sb.rpc('biz_monthly_summary', { p_profile: p.id, p_from: from, p_to: to }),
        sb.from('biz_fixed_costs').select('amount,active,start_date,end_date').eq('profile_id', p.id),
        sb.from('biz_bills').select('direction,amount,paid_amount,due_date').eq('profile_id', p.id).limit(1000),
        sb.from('biz_assets').select('id,name,cost,residual,life_years,purchase_date,disposed_date').eq('profile_id', p.id).limit(500),
        sb.from('biz_tax_calcs').select('kind,label,result,created_at').eq('profile_id', p.id).in('kind', ['vat_general', 'vat_simple', 'income']).order('created_at', { ascending: false }).limit(30),
        sb.from('biz_goals').select('metric,target').eq('profile_id', p.id).eq('period', m1),
      ]);
      /* ⑧ 이번 달 매출 목표·이익 목표 */
      const goal: BizLink['goal'] = {};
      for (const g of ((gl.error ? [] : gl.data) ?? []) as { metric: string; target: number }[]) { if (g.metric === 'revenue') goal.revenue = Number(g.target) || 0; if (g.metric === 'profit') goal.profit = Number(g.target) || 0; }
      /* ⑦ 받을 돈·줄 돈: 기한이 30일 안이거나 이미 지난 것 중 아직 남은 금액(참고) */
      const lim = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30), limK = ym(lim) + '-' + String(lim.getDate()).padStart(2, '0');
      const bills = { recv: 0, pay: 0, overdue: 0 }, billsAll = { recv: 0, pay: 0 };
      for (const b of ((bl.error ? [] : bl.data) ?? []) as { direction: string; amount: number; paid_amount: number | null; due_date: string | null }[]) {
        const rest = Math.max(0, (Number(b.amount) || 0) - (Number(b.paid_amount) || 0)); if (!rest) continue;
        if (b.direction === 'receivable') billsAll.recv += rest; else billsAll.pay += rest;
        if (!b.due_date || b.due_date > limK) continue;
        if (b.direction === 'receivable') bills.recv += rest; else bills.pay += rest;
        if (b.due_date < today) bills.overdue += rest;
      }
      /* ⑥·⑨ 사업 자산: 처분하지 않은 것의 장부가(매출·손익과 같은 정액법·월할) */
      const assets: BizLink['assets'] = [];
      const mIdx = (d: string) => { const m = /^(\d{4})-(\d{2})/.exec(d || ''); return m ? +m[1] * 12 + (+m[2] - 1) : null; };
      for (const a of ((as.error ? [] : as.data) ?? []) as { id: string; name: string; cost: number; residual: number; life_years: number; purchase_date: string; disposed_date: string | null }[]) {
        if (a.disposed_date && a.disposed_date <= today) continue;
        const cost = Number(a.cost) || 0, res = Number(a.residual) || 0, total = (Number(a.life_years) || 0) * 12, s0 = mIdx(a.purchase_date), nowI = mIdx(today);
        let book = cost;
        if (cost > 0 && total > 0 && s0 != null && nowI != null) { let el = nowI - s0 + 1; if (el < 0) el = 0; if (el > total) el = total; book = cost - (el >= total ? cost - res : Math.round(((cost - res) / total) * el)); }
        assets.push({ id: a.id, name: String(a.name || ''), cost, purchaseDate: String(a.purchase_date || ''), book });
      }
      const taxes: BizTaxSaved[] = [];
      let incomeRate: number | null = null;
      for (const r of ((tx.error ? [] : tx.data) ?? []) as { kind: BizTaxSaved['kind']; label: string; result: Record<string, number>; created_at: string }[]) {
        if (taxes.some((t) => t.kind === r.kind)) continue;
        if (r.kind === 'income' && Number.isFinite(Number(r.result?.effective))) incomeRate = Math.min(0.6, Math.max(0, Number(r.result.effective)));   // 저장한 종합소득세 계산의 실효세율(참고)
        const v = r.kind === 'income' ? Number(r.result?.total) - (Number(r.result?.prepaid) || 0) : Number(r.result?.payable);   // 종합소득세: 지방소득세까지 더한 값 − 이미 낸 세금
        if (Number.isFinite(v)) taxes.push({ kind: r.kind, label: String(r.label || ''), amount: Math.max(0, Math.round(v)), savedAt: String(r.created_at || '').slice(0, 10) });
      }
      if (cats.error || sum.error) continue;
      const cmap = new Map((cats.data ?? []).map((c: { id: string; kind: string; behavior?: string }) => [c.id, c]));
      const months: BizMonth[] = [m0, m1].map((m) => {
        const t = { month: m, R: 0, C: 0, F: 0, V: 0, OP: 0 };
        for (const r of (sum.data ?? []) as { month: string; category_id: string; total: number }[]) {
          if (String(r.month).slice(0, 7) !== m) continue;
          const c = cmap.get(r.category_id); if (!c) continue;
          const v = Number(r.total) || 0;
          if (c.kind === 'revenue') t.R += v; else if (c.kind === 'cogs') t.C += v; else if (c.behavior === 'fixed') t.F += v; else t.V += v;
        }
        t.OP = t.R - t.C - t.F - t.V;
        return t;
      });
      const live = ((fx.error ? [] : fx.data) ?? []).filter((f: { active: boolean; start_date: string; end_date: string | null }) => f.active !== false && f.start_date <= today && (!f.end_date || f.end_date >= today));
      out.push({ id: p.id, name: p.name || '내 사업장', settings: (p.link_settings && typeof p.link_settings === 'object') ? p.link_settings : {}, taxes, bills, billsAll, assets, goal, incomeRate, months, fixedMonthly: live.reduce((a: number, f: { amount: number }) => a + (Number(f.amount) || 0), 0), fixedCount: live.length });
    }
    return out.filter((b) => b.months.some((m) => m.R || m.C || m.F || m.V) || b.fixedCount > 0 || b.taxes.length > 0 || b.bills.recv > 0 || b.bills.pay > 0 || b.assets.length > 0);
  } catch {
    return [];
  }
}

/** 가계부에 옮겨 적을 때 쓰는 메모(이미 적었는지 알아보는 데도 씀).
 *  개인사업자: 「사업장 N월 사업에서 받은 돈」(예전 판의 「N월 영업이익」도 같은 달로 봄) · 법인: 「사업장 N월 대표 급여」
 *  같은 달에는 한 줄만 — 영업이익과 가져온 돈을 둘 다 수입으로 적어 두 번 잡히지 않게(독립 검토 지적) */
export function bizMemo(name: string, month: string, corp = false): string {
  return (name.slice(0, 40) + ' ' + Number(month.slice(5, 7)) + (corp ? '월 대표 급여' : '월 사업에서 받은 돈')).slice(0, 80);
}
export function bizMemoOld(name: string, month: string): string {
  return (name.slice(0, 40) + ' ' + Number(month.slice(5, 7)) + '월 영업이익').slice(0, 80);
}

/** 세금 신고·납부 달(참고) — 날짜가 아니라 「달」만 알려 줍니다. 기준이 바뀌면 이 표만 고칩니다(2026-11 확인: 개인 일반과세자 부가세 1·7월, 간이과세자 1월, 종합소득세 5월).
 *  법인·면세·형태를 고르지 않은 사업장은 알리지 않습니다(법인 세금은 회사 돈, 달이 결산 달마다 다름). */
export const TAX_MONTHS: { key: 'vat' | 'income'; months: number[]; when: (s: BizLinkSettings) => boolean }[] = [
  { key: 'vat', months: [1, 7], when: (s) => s.entity === 'sole' && s.vat_kind === 'general' },
  { key: 'vat', months: [1], when: (s) => s.entity === 'sole' && s.vat_kind === 'simple' },
  { key: 'income', months: [5], when: (s) => s.entity === 'sole' },
];
/** 이번 달이거나 다음 달이 신고·납부 달이면 알려 줄 것 */
export function taxDue(s: BizLinkSettings, now = new Date()): { key: 'vat' | 'income'; month: number; thisMonth: boolean }[] {
  const m0 = now.getMonth() + 1, m1 = (m0 % 12) + 1, out: { key: 'vat' | 'income'; month: number; thisMonth: boolean }[] = [];
  for (const r of TAX_MONTHS) { if (!r.when(s)) continue; for (const m of r.months) if (m === m0 || m === m1) out.push({ key: r.key, month: m, thisMonth: m === m0 }); }
  return out;
}
