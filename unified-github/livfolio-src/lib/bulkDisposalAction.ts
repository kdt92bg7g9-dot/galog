// =====================================================================
// 처분 기록 여러 건을 한 번에 삭제합니다.
//
// 원칙
//  1) 한 건씩 삭제할 때와 똑같이 동작합니다:
//     처분 기록 + 그 기록의 장부(거래) + 첨부 사진을 함께 삭제합니다.
//  2) 자산의 현재 상태(사용 중·판매 완료 등)는 되돌리지 않습니다.
//     한 건 삭제도 되돌리지 않기 때문에, 여기서만 되돌리면 두 방식이 달라집니다.
//  3) 한 번에 최대 50건. 실수로 전부 삭제하는 일을 막습니다.
//  4) 삭제 전에 계획(무엇을 삭제하고 무엇을 못 삭제하는지)을 먼저 계산해 화면에 보여 줍니다.
// =====================================================================
import type { Asset, DisposalCase } from './types';
import { commitRecords, loadAssets, loadDisposals, loadTransactions } from './storage';

export const BULK_DISPOSAL_LIMIT = 50;

export type DisposalDeleteBlocked = { id: string; name: string; reason: string };
export type DisposalDeletePlan = { ids: string[]; blocked: DisposalDeleteBlocked[] };

/** 무엇을 삭제할 수 있고 무엇을 못 삭제하는지 먼저 계산만 합니다. */
export function planBulkDisposalDelete(
  disposals: DisposalCase[],
  assets: Asset[],
  ids: string[],
): DisposalDeletePlan {
  const unique = Array.from(new Set(ids));

  if (unique.length > BULK_DISPOSAL_LIMIT) {
    return {
      ids: [],
      blocked: [
        { id: '*', name: '선택', reason: `한 번에 ${BULK_DISPOSAL_LIMIT}건까지만 삭제할 수 있습니다.` },
      ],
    };
  }

  const byId = new Map(disposals.map((d) => [d.id, d]));
  const ok: string[] = [];
  const blocked: DisposalDeleteBlocked[] = [];

  for (const id of unique) {
    const d = byId.get(id);
    if (!d) {
      blocked.push({ id, name: '(없는 기록)', reason: '처분 기록을 찾을 수 없습니다.' });
      continue;
    }
    ok.push(id);
  }

  return { ids: ok, blocked };
}

export type DisposalDeleteResult = {
  plan: DisposalDeletePlan;
  deleted: number;
  /** 함께 지운 장부(거래) 건수 */
  transactions: number;
  saved: boolean;
  /** 지운 기록의 자산 이름 (결과 화면에 보여 줍니다) */
  names: string[];
};

/**
 * 실제로 삭제합니다.
 * 저장에 실패하면 아무것도 삭제하지 않은 것으로 보고 saved=false 를 돌려줍니다.
 */
export function applyBulkDisposalDelete(ids: string[]): DisposalDeleteResult {
  const disposals = loadDisposals();
  const assets = loadAssets();
  const plan = planBulkDisposalDelete(disposals, assets, ids);
  if (plan.ids.length === 0) {
    return { plan, deleted: 0, transactions: 0, saved: true, names: [] };
  }

  const remove = new Set(plan.ids);
  const nameOf = (assetId: string): string => assets.find((a) => a.id === assetId)?.name ?? '삭제된 자산';
  const names = disposals.filter((d) => remove.has(d.id)).map((d) => nameOf(d.assetId));

  const transactions = loadTransactions();
  const keptTx = transactions.filter((t) => !remove.has(t.disposalId));

  // 처분 기록과 장부를 한 번에 씁니다. 한쪽만 삭제하지면 장부가 틀어집니다.
  const saved = commitRecords({
    disposals: disposals.filter((d) => !remove.has(d.id)),
    tx: keptTx,
  });

  if (!saved) {
    return { plan, deleted: 0, transactions: 0, saved: false, names: [] };
  }

  return {
    plan,
    deleted: plan.ids.length,
    transactions: transactions.length - keptTx.length,
    saved: true,
    names,
  };
}
