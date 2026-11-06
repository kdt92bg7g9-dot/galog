// =====================================================================
// 거래 기록(장부) 요약
// 처분 기록은 "진행 과정", 거래 기록은 "돈의 결과"입니다.
// 대시보드 숫자는 전부 이 파일을 통해 계산합니다.
//   proceeds(처분 수익) / costs(처분 비용) / net(차액)
//   depositsHeld(돌려줄 보증금) / refunds(구매 취소로 돌아온 돈)
//   realized(구매가 대비 실현 손익)
// 보증금과 환불을 proceeds 에 섞지 않는 것이 핵심입니다.
// =====================================================================
import { DISPOSAL_METHODS, DISPOSAL_METHOD_ORDER } from './disposal';
import type { DisposalMethodKey, DisposalTransaction } from './types';

export type LedgerSummary = {
  count: number;
  proceeds: number;
  costs: number;
  net: number;
  depositsHeld: number;
  refunds: number;
  realizedGain: number;
  realizedLoss: number;
  realizedNet: number;
  unknownCount: number;
  byMethod: { key: DisposalMethodKey; label: string; emoji: string; count: number; net: number }[];
};

export function summarizeLedger(list: DisposalTransaction[]): LedgerSummary {
  const acc = list.reduce(
    (a, t) => ({
      proceeds: a.proceeds + t.income,
      costs: a.costs + t.cost,
      depositsHeld: a.depositsHeld + t.deposit,
      refunds: a.refunds + t.refund,
      realizedGain: a.realizedGain + (t.realizedAmount !== undefined && t.realizedAmount > 0 ? t.realizedAmount : 0),
      realizedLoss: a.realizedLoss + (t.realizedAmount !== undefined && t.realizedAmount < 0 ? t.realizedAmount : 0),
      unknownCount: a.unknownCount + (t.realizedKind === 'unknown' ? 1 : 0),
    }),
    { proceeds: 0, costs: 0, depositsHeld: 0, refunds: 0, realizedGain: 0, realizedLoss: 0, unknownCount: 0 },
  );

  const byMethodMap = new Map<DisposalMethodKey, { count: number; net: number }>();
  for (const t of list) {
    const cur = byMethodMap.get(t.method) ?? { count: 0, net: 0 };
    byMethodMap.set(t.method, { count: cur.count + 1, net: cur.net + t.net });
  }

  return {
    count: list.length,
    proceeds: acc.proceeds,
    costs: acc.costs,
    net: acc.proceeds - acc.costs,
    depositsHeld: acc.depositsHeld,
    refunds: acc.refunds,
    realizedGain: acc.realizedGain,
    realizedLoss: acc.realizedLoss,
    realizedNet: acc.realizedGain + acc.realizedLoss,
    unknownCount: acc.unknownCount,
    byMethod: DISPOSAL_METHOD_ORDER.filter((k) => byMethodMap.has(k)).map((k) => ({
      key: k,
      label: DISPOSAL_METHODS[k].label,
      emoji: DISPOSAL_METHODS[k].emoji,
      count: byMethodMap.get(k)?.count ?? 0,
      net: byMethodMap.get(k)?.net ?? 0,
    })),
  };
}

export function findByDisposal(list: DisposalTransaction[], disposalId: string): DisposalTransaction | null {
  return list.find((t) => t.disposalId === disposalId) ?? null;
}

export function findByAsset(list: DisposalTransaction[], assetId: string): DisposalTransaction[] {
  return list.filter((t) => t.assetId === assetId);
}
