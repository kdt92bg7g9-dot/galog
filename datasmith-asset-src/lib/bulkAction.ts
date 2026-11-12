// 여러 자산을 한 번에 '처분 기록'으로 넘기거나, 한 번에 삭제합니다.
//
// 원칙
//   - 기본 일괄 처분(applyBulkDispose)은 '기록 생성'까지만 합니다.
//     완료 처리는 자산마다 사용자가 직접 확인해야 합니다.
//   - v2.1.11: 원스톱(applyBulkDisposeNow)을 추가했습니다.
//     사용자가 금액을 직접 적고 '즉시 완료'를 고른 경우에만, 기록 생성과 완료를 같은 저장에 입력합니다.
//     → 금액을 지어내지 않습니다. 받은 금액이 필요한 방법에서 금액이 비면 아무것도 저장하지 않고 이유를 돌려줍니다.
//   - 처분·거래 기록이 있는 자산은 삭제하지 않습니다. (돈의 기록이 사라지면 장부가 틀어짐)
//   - 삭제할 수 없는 항목은 이유와 함께 그대로 남겨 사용자가 하나씩 처리하게 합니다.
import type {
  Asset,
  DisposalCase,
  DisposalMethodKey,
  DisposalMoney,
  DisposalStage,
  DisposalTransaction,
  DisposalTransferKind,
} from './types';
import {
  DISPOSAL_METHODS,
  buildTransaction,
  flowOf,
  getMethod,
  isCompleted,
  moneyFieldsFor,
  outcomeStatus,
} from './disposal';
import { isDoneStatus } from './assetOrder';
import {
  loadAssets,
  loadDisposals,
  loadTransactions,
  loadMarketSamples,
  newId,
  saveAssets,
  saveMarketSamples,
  loadWorkspace,
  upsertDisposal,
  commitRecords,
} from './storage';

/** 한 번에 다룰 수 있는 최대 개수 (실수로 전체를 삭제하는 일을 막습니다) */
export const BULK_LIMIT = 50;

export type BulkBlocked = { id: string; name: string; reason: string };
export type BulkPlan = { ids: string[]; blocked: BulkBlocked[] };

/** 그 방법에서 '초안' 다음에 실제로 처음 해야 하는 단계 */
export function firstStageOf(method: DisposalMethodKey): DisposalStage {
  const flow = flowOf(DISPOSAL_METHODS[method]);
  return (flow[1] ?? 'approve') as DisposalStage;
}

function tooMany(ids: string[]): boolean {
  return ids.length > BULK_LIMIT;
}

/** 일괄 처분 — 무엇을 넘기고 무엇을 못 넘기는지 먼저 계산만 합니다. */
export function planBulkDispose(
  assets: Asset[],
  disposals: DisposalCase[],
  ids: string[],
  method: DisposalMethodKey,
): BulkPlan {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const unique = Array.from(new Set(ids));
  const ok: string[] = [];
  const blocked: BulkBlocked[] = [];

  if (tooMany(unique)) {
    return {
      ids: [],
      blocked: [{ id: '*', name: '선택', reason: `한 번에 ${BULK_LIMIT}개까지만 처리할 수 있습니다.` }],
    };
  }

  for (const id of unique) {
    const a = byId.get(id);
    if (!a) {
      blocked.push({ id, name: '(없는 자산)', reason: '자산을 찾을 수 없습니다.' });
      continue;
    }
    if (isDoneStatus(a.status)) {
      blocked.push({ id, name: a.name, reason: '이미 처분이 끝난 자산입니다.' });
      continue;
    }
    const running = disposals.find((d) => d.assetId === id && d.method === method && !isCompleted(d));
    if (running) {
      blocked.push({ id, name: a.name, reason: '같은 방법으로 진행 중인 기록이 있습니다.' });
      continue;
    }
    ok.push(id);
  }
  return { ids: ok, blocked };
}

/** 일괄 삭제 — 처분·거래 기록이 있는 자산은 삭제할 수 없습니다. */
export function planBulkDelete(
  assets: Asset[],
  disposals: DisposalCase[],
  transactions: DisposalTransaction[],
  ids: string[],
): BulkPlan {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const unique = Array.from(new Set(ids));
  const ok: string[] = [];
  const blocked: BulkBlocked[] = [];

  if (tooMany(unique)) {
    return {
      ids: [],
      blocked: [{ id: '*', name: '선택', reason: `한 번에 ${BULK_LIMIT}개까지만 처리할 수 있습니다.` }],
    };
  }

  for (const id of unique) {
    const a = byId.get(id);
    if (!a) {
      blocked.push({ id, name: '(없는 자산)', reason: '자산을 찾을 수 없습니다.' });
      continue;
    }
    if (transactions.some((t) => t.assetId === id)) {
      blocked.push({ id, name: a.name, reason: '돈이 오간 거래 기록이 있어 삭제할 수 없습니다.' });
      continue;
    }
    if (disposals.some((d) => d.assetId === id)) {
      blocked.push({ id, name: a.name, reason: '처분 기록이 있어 삭제할 수 없습니다. 처분 화면에서 정리해 주시길 바랍니다.' });
      continue;
    }
    ok.push(id);
  }
  return { ids: ok, blocked };
}

/** 실제로 처분 기록을 만듭니다. (완료는 하지 않습니다) */
export function applyBulkDispose(
  ids: string[],
  method: DisposalMethodKey,
  now: string = new Date().toISOString(),
): { plan: BulkPlan; created: number } {
  const plan = planBulkDispose(loadAssets(), loadDisposals(), ids, method);
  const workspaceId = loadWorkspace().id;
  const stage = firstStageOf(method);
  let created = 0;
  for (const id of plan.ids) {
    const record: DisposalCase = {
      id: newId('disp'),
      assetId: id,
      workspaceId,
      method,
      stage,
      approvedByUser: false,
      createdAt: now,
      updatedAt: now,
    };
    if (upsertDisposal(record).saved) created += 1;
  }
  return { plan, created };
}

// ---------------------------------------------------------------------
// v2.1.11 — 원스톱: 기록 생성 + 완료 + 거래 기록 + 자산 상태 변경을 한 번에
// ---------------------------------------------------------------------
export type BulkDisposeNowOptions = {
  /** private_transfer 전용: 무상 / 유상 */
  transferKind?: DisposalTransferKind;
  /** 상대방 이름 (선택) */
  recipientName?: string;
  /** 실제 받은 금액 (원) */
  amount?: number;
  /** 실제 나간 비용 (원) */
  cost?: number;
};

export type BulkDisposeNowResult = {
  plan: BulkPlan;
  completed: number;
  /** 이번에 완료한 기록들의 받은 금액 합계 */
  totalIncome: number;
  /** 저장 자체를 막은 이유 (있으면 아무것도 저장하지 않았습니다) */
  error?: string;
  saved: boolean;
};

/** 이 방법에서 '받은 금액'을 반드시 적어야 하는가 (지어내지 않기 위한 검사) */
export function requiresIncome(method: DisposalMethodKey, transferKind?: DisposalTransferKind): boolean {
  const spec = getMethod(method);
  const fields = moneyFieldsFor(spec, { transferKind });
  return fields.some((f) => f.key === 'incomeActual' && f.required);
}

export function applyBulkDisposeNow(
  ids: string[],
  method: DisposalMethodKey,
  options: BulkDisposeNowOptions = {},
  now: string = new Date().toISOString(),
): BulkDisposeNowResult {
  const assets = loadAssets();
  const disposals = loadDisposals();
  const transactions = loadTransactions();
  const plan = planBulkDispose(assets, disposals, ids, method);
  const spec = getMethod(method);
  const transferKind = spec.requires.transferKind ? options.transferKind : undefined;

  const amount = options.amount === undefined || options.amount === null ? null : Number(options.amount);
  const cost = options.cost === undefined || options.cost === null ? null : Number(options.cost);

  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
    return { plan, completed: 0, totalIncome: 0, error: '받은 금액은 0원 이상의 숫자여야 합니다.', saved: false };
  }
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
    return { plan, completed: 0, totalIncome: 0, error: '나간 비용은 0원 이상의 숫자여야 합니다.', saved: false };
  }
  if (spec.requires.transferKind && !transferKind) {
    return { plan, completed: 0, totalIncome: 0, error: '무상 양도인지, 대금을 받는 유상 양도인지 먼저 선택해 주시길 바랍니다.', saved: false };
  }
  if (requiresIncome(method, transferKind) && !(amount !== null && amount > 0)) {
    return { plan, completed: 0, totalIncome: 0, error: '받은 금액을 입력해 주시길 바랍니다. (모르면 0원으로 두고 기록만 생성)', saved: false };
  }
  if (plan.ids.length === 0) {
    return {
      plan,
      completed: 0,
      totalIncome: 0,
      error: plan.blocked[0]?.reason ?? '완료할 수 있는 자산이 없습니다.',
      saved: false,
    };
  }

  const workspaceId = loadWorkspace().id;
  const money: DisposalMoney = {};
  if (amount !== null) money.incomeActual = amount;
  if (cost !== null) money.costActual = cost;
  const hasMoney = Object.keys(money).length > 0;

  const nextAssets = [...assets];
  const nextDisposals = [...disposals];
  const nextTx = [...transactions];
  let completed = 0;
  let totalIncome = 0;

  for (const id of plan.ids) {
    const index = nextAssets.findIndex((a) => a.id === id);
    if (index < 0) continue;
    const asset = nextAssets[index];

    const record: DisposalCase = {
      id: newId('disp'),
      assetId: id,
      workspaceId,
      method,
      stage: 'complete',
      transferKind,
      recipientName: options.recipientName?.trim() || undefined,
      money: hasMoney ? { ...money } : undefined,
      approvedByUser: true,
      approvedAt: now,
      completedAt: now,
      recoveredAt: amount !== null && amount > 0 ? now.slice(0, 10) : undefined,
      createdAt: now,
      updatedAt: now,
    };

    const tx = buildTransaction(record, asset, now);
    nextTx.push(tx);
    nextDisposals.push(record);
    nextAssets[index] = {
      ...asset,
      status: outcomeStatus(spec, record),
      updatedAt: now,
    };
    completed += 1;
    totalIncome += amount !== null && amount > 0 ? amount : 0;
  }

  // 세 목록을 한 번에 저장합니다. 하나라도 실패하면 storage 가 이전 값으로 되돌립니다.
  const saved = commitRecords({ assets: nextAssets, disposals: nextDisposals, tx: nextTx });
  if (!saved) {
    return { plan, completed: 0, totalIncome: 0, error: '저장하지 못했습니다. 기기 저장 공간을 확인해 주시길 바랍니다.', saved: false };
  }
  return { plan, completed, totalIncome, saved: true };
}

/** 실제로 삭제합니다. 지운 자산의 시세 기록도 함께 정리합니다. */
export function applyBulkDelete(
  ids: string[],
  transactions: DisposalTransaction[] = loadTransactions(),
): { plan: BulkPlan; deleted: number } {
  const assets = loadAssets();
  const plan = planBulkDelete(assets, loadDisposals(), transactions, ids);
  if (plan.ids.length === 0) return { plan, deleted: 0 };

  const remove = new Set(plan.ids);
  saveAssets(assets.filter((a) => !remove.has(a.id)));

  const samples = loadMarketSamples();
  const kept = samples.filter((s) => !remove.has(s.assetId));
  if (kept.length !== samples.length) saveMarketSamples(kept);

  return { plan, deleted: plan.ids.length };
}
