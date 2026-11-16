'use client';

// 매출·손익(Business) ↔ 개인 가계부 연동(2026-11-17 대표 지시 「비즈니스 회원은 개인 가계부에도 연동」)
//   · 내가 만든 사업장(biz_profiles.user_id = 나)만 읽습니다. 직원으로 초대받은 사업장은 내 살림이 아니므로 읽지 않습니다.
//   · 읽기만 합니다. 가계부에는 이용자가 「가계부에 적기」를 눌러 직접 저장할 때만 들어갑니다(자동으로 넣지 않음).
//   · 계산은 매출·손익 화면과 같습니다: 영업이익 = 매출 − 원가 − 고정비 − 그 밖의 비용(세금 전).
import { getSupabase } from './supabase/client';

export type BizMonth = { month: string; R: number; C: number; F: number; V: number; OP: number };
export type BizLink = { id: string; name: string; months: BizMonth[]; fixedMonthly: number; fixedCount: number };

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
    const pr = await sb.from('biz_profiles').select('id,name,user_id').eq('user_id', me).order('created_at');
    if (pr.error || !pr.data?.length) return [];
    const [m0, m1] = monthKeys(now);
    const from = m0 + '-01';
    const toD = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const to = ym(toD) + '-01';
    const today = ym(now) + '-' + String(now.getDate()).padStart(2, '0');
    const out: BizLink[] = [];
    for (const p of pr.data.slice(0, 5) as { id: string; name: string }[]) {
      const [cats, sum, fx] = await Promise.all([
        sb.from('biz_categories').select('id,kind,behavior').eq('profile_id', p.id),
        sb.rpc('biz_monthly_summary', { p_profile: p.id, p_from: from, p_to: to }),
        sb.from('biz_fixed_costs').select('amount,active,start_date,end_date').eq('profile_id', p.id),
      ]);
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
      out.push({ id: p.id, name: p.name || '내 사업장', months, fixedMonthly: live.reduce((a: number, f: { amount: number }) => a + (Number(f.amount) || 0), 0), fixedCount: live.length });
    }
    return out.filter((b) => b.months.some((m) => m.R || m.C || m.F || m.V) || b.fixedCount > 0);
  } catch {
    return [];
  }
}

/** 가계부에 옮겨 적을 때 쓰는 메모(이미 적었는지 알아보는 데도 씀) */
export function bizMemo(name: string, month: string): string {
  return (name.slice(0, 40) + ' ' + Number(month.slice(5, 7)) + '월 영업이익').slice(0, 80);
}
