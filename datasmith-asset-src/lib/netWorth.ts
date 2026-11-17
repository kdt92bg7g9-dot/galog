'use client';

// 내 순자산(참고) · 사업 자산과 물건 겹침 찾기(2026-11-17 대표 지시 — 매핑 ⑥·⑨)
//   · 순자산 = 가진 것 − 갚을 것. 이 기기의 물건 기록과, 개인사업자일 때만 내 사업장의 사업 자산 장부가·받을 돈·줄 돈을 더합니다.
//   · 법인 재산은 회사 것이라 더하지 않습니다(지분 가치는 따로 확인).
//   · 같은 물건이 물건 목록과 사업 자산에 함께 있으면(이름이 같거나, 구입가·구입일이 같음) 한 번만 셉니다 — 사업 자산 쪽을 뺍니다.
//   · 사업 통장 잔액·재고·보증금·낼 세금은 기록이 없어 넣지 않았다고 화면에 밝힙니다.
import type { Asset } from './types';
import { computeDepreciation, depMethodFields } from './depreciation';
import { NON_DEPRECIATING_CATEGORIES } from './categories';
import { isHeld } from './insights';
import type { BizLink } from './bizLink';

export type BizAssetRow = { id: string; name: string; cost: number; purchaseDate: string; book: number };
export type Overlap = { itemId: string; itemName: string; bizName: string; bizId: string; book: number };

const norm = (s: string) => String(s || '').toLowerCase().replace(/\s+/g, '');

/** 물건 목록과 사업 자산에 함께 있는 것(처분하지 않은 사업 자산만) */
export function overlaps(items: Asset[], biz: BizAssetRow[]): Overlap[] {
  const out: Overlap[] = [];
  for (const b of biz) {
    const hit = items.find((a) => isHeld(a) && !NON_DEPRECIATING_CATEGORIES.includes(a.category) && (
      (norm(a.name).length >= 2 && norm(a.name) === norm(b.name)) ||
      (a.purchasePrice != null && Math.round(a.purchasePrice) === Math.round(b.cost) && a.purchaseDate === b.purchaseDate)));
    if (hit) out.push({ itemId: hit.id, itemName: hit.name, bizName: b.name, bizId: b.id, book: b.book });
  }
  return out;
}

export type NetWorth = { items: number; cash: number; invest: number; loans: number; bizAssets: number; recv: number; pay: number; total: number; corpSkipped: number; overlapSkipped: number };

export function netWorth(items: Asset[], links: BizLink[]): NetWorth {
  let it = 0, cash = 0, inv = 0, loans = 0;
  for (const a of items) {
    if (!isHeld(a) || a.status === 'closed') continue;
    if (a.category === 'loan') { loans += Math.max(0, Number(a.remainingPrincipal ?? a.purchasePrice ?? 0) || 0); continue; }
    if (a.category === 'fixedcost' || a.category === 'subscription') continue;
    if (a.category === 'cash') { cash += Number(a.purchasePrice ?? 0) || 0; continue; }
    if (a.category === 'investment') { inv += Number(a.marketValue ?? a.purchasePrice ?? 0) || 0; continue; }
    const d = computeDepreciation({ purchasePrice: a.purchasePrice ?? null, purchaseDate: a.purchaseDate ?? null, usefulLifeYears: a.usefulLifeYears ?? null, residualValue: a.residualValue ?? 0, ...depMethodFields(a) });
    if (d.ok) it += d.estimatedValue;
  }
  let ba = 0, recv = 0, pay = 0, corpSkipped = 0, overlapSkipped = 0;
  for (const b of links) {
    if (b.settings.entity === 'corp') { corpSkipped += 1; continue; }
    const share = b.settings.share && b.settings.share < 100 ? b.settings.share / 100 : 1;
    const ov = new Set(overlaps(items, b.assets).map((o) => o.bizId));
    for (const x of b.assets) { if (ov.has(x.id)) { overlapSkipped += 1; continue; } ba += x.book * share; }
    recv += b.billsAll.recv * share; pay += b.billsAll.pay * share;
  }
  const r = (v: number) => Math.round(v);
  return { items: r(it), cash: r(cash), invest: r(inv), loans: r(loans), bizAssets: r(ba), recv: r(recv), pay: r(pay), total: r(it + cash + inv + ba + recv - loans - pay), corpSkipped, overlapSkipped };
}
