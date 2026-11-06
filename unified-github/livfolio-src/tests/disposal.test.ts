import { describe, expect, it } from 'vitest';
import {
  buildListingDraft,
  buildTransaction,
  canComplete,
  DISPOSAL_METHODS,
  DISPOSAL_METHOD_ORDER,
  DISPOSAL_REASONS,
  expectedVsActual,
  flowOf,
  getMethod,
  isCompleted,
  isPaidPath,
  missingForStage,
  moneyFieldsFor,
  moneyTotals,
  nextStage,
  outcomeStatus,
  prevStage,
  progress,
  realizedOutcome,
  summarizeDisposals,
} from '../lib/disposal';
import { summarizeLedger } from '../lib/ledger';
import type { Asset, DisposalCase } from '../lib/types';

const base = (over: Partial<DisposalCase> = {}): DisposalCase => ({
  id: 'd1',
  assetId: 'a1',
  workspaceId: 'w1',
  method: 'sell',
  stage: 'condition',
  approvedByUser: false,
  createdAt: '2026-10-30T00:00:00.000Z',
  updatedAt: '2026-10-30T00:00:00.000Z',
  ...over,
});

const asset = (over: Partial<Asset> = {}): Asset => ({
  id: 'a1',
  workspaceId: 'w1',
  name: '아이폰 15',
  category: 'electronics',
  quantity: 1,
  status: 'in_use',
  isPackage: false,
  purchasePrice: 1_000_000,
  purchaseDate: '2025-01-01',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
  createdBy: 'x',
  updatedBy: 'x',
  ...over,
});

describe('처분 방법 8종 정의', () => {
  it('8가지가 모두 있다', () => {
    expect(DISPOSAL_METHOD_ORDER).toHaveLength(8);
    expect(DISPOSAL_METHOD_ORDER).toEqual([
      'sell',
      'private_transfer',
      'donation',
      'trade_in',
      'lend',
      'recycle',
      'discard',
      'return_refund',
    ]);
  });

  it('모든 방법에 이름·아이콘·한줄설명·체크리스트가 있다', () => {
    for (const key of DISPOSAL_METHOD_ORDER) {
      const m = DISPOSAL_METHODS[key];
      expect(m.label.length).toBeGreaterThan(0);
      expect(m.oneLiner.length).toBeGreaterThan(5);
      expect(m.checklist.length).toBeGreaterThan(0);
      expect(m.cautions.length).toBeGreaterThan(0);
      expect(m.pickupOptions.length).toBeGreaterThan(0);
      expect(m.proofOptions.length).toBeGreaterThan(0);
    }
  });

  it('단계 흐름이 draft → complete 순서를 지킨다', () => {
    for (const key of DISPOSAL_METHOD_ORDER) {
      const flow = flowOf(DISPOSAL_METHODS[key]);
      expect(flow[0]).toBe('draft');
      expect(flow[flow.length - 1]).toBe('complete');
      expect(flow.indexOf('approve')).toBeGreaterThan(flow.indexOf('condition'));
    }
  });

  it('없는 방법은 sell로 안전하게 대체된다', () => {
    expect(getMethod('nope' as never).key).toBe('sell');
  });
});

describe('지인 양도: 무상 / 유상 (지적 반영)', () => {
  it('무상 나눔은 나가는 비용만 기록한다', () => {
    const fields = moneyFieldsFor(getMethod('private_transfer'), { transferKind: 'free' });
    expect(fields.map((f) => f.key)).toEqual(['costActual']);
    expect(fields[0].required).toBe(false);
  });

  it('유상 양도는 받은 금액을 필수로 받는다', () => {
    const fields = moneyFieldsFor(getMethod('private_transfer'), { transferKind: 'paid' });
    expect(fields.map((f) => f.key)).toEqual(['incomeActual', 'incomeExpected', 'costActual']);
    expect(fields.find((f) => f.key === 'incomeActual')?.required).toBe(true);
  });

  it('무상/유상을 고르지 않으면 다음 단계로 못 넘어간다', () => {
    const missing = missingForStage(
      getMethod('private_transfer'),
      base({ method: 'private_transfer', stage: 'terms', conditionScore: 8, recipientName: '동생' }),
    );
    expect(missing.join(' ')).toContain('무상 양도인지');
  });

  it('무상은 금액 없이 통과한다', () => {
    const missing = missingForStage(
      getMethod('private_transfer'),
      base({ method: 'private_transfer', stage: 'terms', conditionScore: 8, recipientName: '동생', transferKind: 'free' }),
    );
    expect(missing).toEqual([]);
  });

  it('유상은 받은 금액이 없으면 막힌다', () => {
    const missing = missingForStage(
      getMethod('private_transfer'),
      base({ method: 'private_transfer', stage: 'terms', conditionScore: 8, recipientName: '친구', transferKind: 'paid' }),
    );
    expect(missing.join(' ')).toContain('받은 금액');
  });

  it('유상 양도는 손익 계산 대상, 무상은 아니다', () => {
    expect(isPaidPath(getMethod('private_transfer'), { transferKind: 'paid' })).toBe(true);
    expect(isPaidPath(getMethod('private_transfer'), { transferKind: 'free' })).toBe(false);
  });
});

describe('돈의 흐름 4방향 (5·6·7·8번 지적 반영)', () => {
  it('판매: 받은 돈 − 나간 돈 = 차액', () => {
    const t = moneyTotals(base({ money: { incomeActual: 600_000, costActual: 5_000 } }));
    expect(t.income).toBe(600_000);
    expect(t.cost).toBe(5_000);
    expect(t.net).toBe(595_000);
    expect(t.cashOnHand).toBe(595_000);
  });

  it('대여: 보증금은 수익이 아니라 손에 있는 돈으로만 잡힌다', () => {
    const t = moneyTotals(base({ method: 'lend', money: { incomeActual: 50_000, deposit: 300_000 } }));
    expect(t.net).toBe(50_000);
    expect(t.deposit).toBe(300_000);
    expect(t.cashOnHand).toBe(350_000);
  });

  it('폐기: 나가는 돈만 있다', () => {
    const t = moneyTotals(base({ method: 'discard', money: { costActual: 8_000 } }));
    expect(t.income).toBe(0);
    expect(t.net).toBe(-8_000);
  });

  it('재활용: 수리비가 나가고 부품 판매는 들어온다', () => {
    const t = moneyTotals(base({ method: 'recycle', money: { costActual: 120_000, incomeActual: 20_000 } }));
    expect(t.net).toBe(-100_000);
  });

  it('반품: 환불은 수익이 아니라 별도 항목', () => {
    const t = moneyTotals(base({ method: 'return_refund', money: { refund: 500_000, costActual: 3_000 } }));
    expect(t.income).toBe(0);
    expect(t.refund).toBe(500_000);
    expect(t.net).toBe(-3_000);
    expect(t.cashOnHand).toBe(497_000);
  });

  it('예상 vs 실제 차이를 계산한다', () => {
    const e = expectedVsActual(base({ money: { incomeExpected: 700_000, incomeActual: 600_000 } }), 'income');
    expect(e?.diff).toBe(-100_000);
    const c = expectedVsActual(base({ money: { costExpected: 5_000, costActual: 8_000 } }), 'cost');
    expect(c?.diff).toBe(3_000);
    expect(expectedVsActual(base({}), 'income')).toBeNull();
  });

  it('보상판매는 보상금(받음)과 추가 낸 금액(나감)을 함께 기록한다', () => {
    const fields = moneyFieldsFor(getMethod('trade_in'), {});
    expect(fields.map((f) => f.key)).toContain('incomeActual');
    expect(fields.map((f) => f.key)).toContain('costActual');
    expect(fields.find((f) => f.key === 'costActual')?.label).toContain('추가로 낸 금액');
  });
});

describe('구매가 대비 손익', () => {
  it('판매 이익', () => {
    const r = realizedOutcome(getMethod('sell'), base({ money: { incomeActual: 1_200_000, costActual: 0 } }), 1_000_000);
    expect(r.kind).toBe('gain');
    expect(r.amount).toBe(200_000);
  });

  it('판매 손실', () => {
    const r = realizedOutcome(getMethod('sell'), base({ money: { incomeActual: 700_000, costActual: 10_000 } }), 1_000_000);
    expect(r.kind).toBe('loss');
    expect(r.amount).toBe(-310_000);
  });

  it('본전', () => {
    const r = realizedOutcome(getMethod('sell'), base({ money: { incomeActual: 1_000_000 } }), 1_000_000);
    expect(r.kind).toBe('break_even');
    expect(r.amount).toBe(0);
  });

  it('구매가가 없으면 계산하지 않고 unknown 으로 둔다', () => {
    const r = realizedOutcome(getMethod('sell'), base({ money: { incomeActual: 500_000 } }), undefined);
    expect(r.kind).toBe('unknown');
    expect(r.label).toBe('구매가 미입력');
  });

  it('무상 양도는 손익이 아니라 "든 비용"만 기록한다', () => {
    const r = realizedOutcome(
      getMethod('private_transfer'),
      base({ method: 'private_transfer', transferKind: 'free', money: { costActual: 5_000 } }),
      1_000_000,
    );
    expect(r.kind).toBe('expense_only');
    expect(r.amount).toBe(-5_000);
    expect(r.explain).toContain('판매 손익은 없습니다');
  });

  it('반품은 환불금을 수익으로 계산하지 않는다', () => {
    const r = realizedOutcome(
      getMethod('return_refund'),
      base({ method: 'return_refund', money: { refund: 500_000, costActual: 3_000 } }),
      500_000,
    );
    expect(r.kind).toBe('loss');
    expect(r.amount).toBe(-3_000);
    expect(r.explain).toContain('환불금 자체는 수익이 아닙니다');
  });

  it('보상판매는 보상금에서 구매가를 뺀다', () => {
    const r = realizedOutcome(
      getMethod('trade_in'),
      base({ method: 'trade_in', money: { incomeActual: 300_000, costActual: 900_000 } }),
      1_000_000,
    );
    expect(r.amount).toBe(-1_600_000);
    expect(r.explain).toContain('새 제품 값 할인');
  });
});

describe('단계 이동과 필수 입력', () => {
  it('다음/이전 단계를 계산한다', () => {
    const sell = getMethod('sell');
    expect(nextStage(sell, 'draft')).toBe('condition');
    expect(nextStage(sell, 'condition')).toBe('terms');
    expect(prevStage(sell, 'condition')).toBe('draft');
    expect(nextStage(sell, 'complete')).toBe('complete');
  });

  it('진행률을 계산한다', () => {
    const p = progress(getMethod('sell'), 'condition');
    expect(p.current).toBe(2);
    expect(p.total).toBe(6);
    expect(p.percent).toBe(33);
  });

  it('상태 점수가 없으면 막는다', () => {
    expect(missingForStage(getMethod('sell'), base()).join(' ')).toContain('상태 점수');
  });

  it('상태 점수가 1~10 밖이면 막는다', () => {
    expect(missingForStage(getMethod('sell'), base({ conditionScore: 11 })).length).toBeGreaterThan(0);
    expect(missingForStage(getMethod('sell'), base({ conditionScore: 0 })).length).toBeGreaterThan(0);
  });

  it('판매는 구매자명이 선택이며 실제 판매 금액은 필요하다', () => {
    const missing = missingForStage(getMethod('sell'), base({ stage: 'terms', conditionScore: 8 }));
    expect(missing.join(' ')).not.toContain('구매자');
    expect(missing.join(' ')).toContain('실제 받은 판매 금액');
  });

  it('음수 금액은 막는다', () => {
    const missing = missingForStage(
      getMethod('sell'),
      base({ stage: 'terms', conditionScore: 8, recipientName: '구매자', money: { incomeActual: -1 } }),
    );
    expect(missing.join(' ')).toContain('0원보다 작을 수 없습니다');
  });

  it('0원은 통과한다', () => {
    const missing = missingForStage(
      getMethod('discard'),
      base({
        method: 'discard',
        stage: 'terms',
        conditionScore: 3,
        recipientName: '주민센터',
        scheduledAt: '2026-11-05',
        money: { costActual: 0 },
      }),
    );
    expect(missing).toEqual([]);
  });

  it('대여는 날짜가 필요하다', () => {
    const missing = missingForStage(
      getMethod('lend'),
      base({ method: 'lend', stage: 'terms', conditionScore: 9, recipientName: '친구' }),
    );
    expect(missing.join(' ')).toContain('날짜');
  });

  it('증빙을 고르지 않으면 증빙 단계에서 막힌다', () => {
    const missing = missingForStage(
      getMethod('donation'),
      base({ method: 'donation', stage: 'document', conditionScore: 7, recipientName: '복지관' }),
    );
    expect(missing.join(' ')).toContain('증빙 종류');
  });
});

describe('최종 완료 조건', () => {
  it('승인 없이는 완료되지 않는다', () => {
    const d = base({
      stage: 'approve',
      conditionScore: 8,
      recipientName: '구매자',
      money: { incomeActual: 200_000 },
      proofType: 'receipt',
    });
    const r = canComplete(getMethod('sell'), d);
    expect(r.ok).toBe(false);
    expect(r.missing.join(' ')).toContain('최종 승인');
  });

  it('필수 정보와 승인이 있으면 완료된다', () => {
    const d = base({
      stage: 'approve',
      conditionScore: 8,
      recipientName: '구매자',
      money: { incomeActual: 200_000, costActual: 4_000 },
      proofType: 'receipt',
      approvedByUser: true,
    });
    expect(canComplete(getMethod('sell'), d).ok).toBe(true);
  });

  it('완료 판정은 completedAt 이 있어야 한다', () => {
    expect(isCompleted(base({ stage: 'complete' }))).toBe(false);
    expect(isCompleted(base({ stage: 'complete', completedAt: '2026-10-30T01:00:00.000Z' }))).toBe(true);
  });
});

describe('완료 후 자산 상태', () => {
  it('경로마다 다른 상태가 된다', () => {
    expect(outcomeStatus(getMethod('sell'), {})).toBe('sold');
    expect(outcomeStatus(getMethod('donation'), {})).toBe('donated');
    expect(outcomeStatus(getMethod('private_transfer'), {})).toBe('gifted');
    expect(outcomeStatus(getMethod('trade_in'), {})).toBe('traded_in');
    expect(outcomeStatus(getMethod('return_refund'), {})).toBe('returned');
    expect(outcomeStatus(getMethod('discard'), {})).toBe('disposed');
    expect(outcomeStatus(getMethod('lend'), {})).toBe('lent');
  });

  it('재활용에서 "계속 사용"을 고르면 보유 상태로 돌아온다', () => {
    expect(outcomeStatus(getMethod('recycle'), { keepInstead: true })).toBe('in_use');
    expect(outcomeStatus(getMethod('recycle'), { keepInstead: false })).toBe('disposed');
  });
});

describe('거래 기록 생성과 장부', () => {
  it('완료하면 거래 기록이 만들어진다', () => {
    const tx = buildTransaction(
      base({ money: { incomeActual: 600_000, costActual: 5_000 }, completedAt: '2026-10-30T02:00:00.000Z' }),
      asset(),
    );
    expect(tx.income).toBe(600_000);
    expect(tx.cost).toBe(5_000);
    expect(tx.net).toBe(595_000);
    expect(tx.realizedAmount).toBe(-405_000);
    expect(tx.realizedKind).toBe('loss');
    expect(tx.purchasePrice).toBe(1_000_000);
  });

  it('장부 요약은 보증금·환불을 수익에 섞지 않는다', () => {
    const tx1 = buildTransaction(base({ id: 'd1', money: { incomeActual: 100_000 } }), asset({ purchasePrice: 0 }));
    const tx2 = buildTransaction(base({ id: 'd2', method: 'lend', money: { deposit: 300_000, incomeActual: 10_000 } }), asset());
    const tx3 = buildTransaction(base({ id: 'd3', method: 'return_refund', money: { refund: 500_000, costActual: 3_000 } }), asset());
    const s = summarizeLedger([tx1, tx2, tx3]);
    expect(s.proceeds).toBe(110_000);
    expect(s.costs).toBe(3_000);
    expect(s.net).toBe(107_000);
    expect(s.depositsHeld).toBe(300_000);
    expect(s.refunds).toBe(500_000);
    expect(s.count).toBe(3);
  });

  it('장부 손익은 이익과 손실을 나눠서 보여준다', () => {
    const win = buildTransaction(base({ id: 'w', money: { incomeActual: 1_500_000 } }), asset({ purchasePrice: 1_000_000 }));
    const lose = buildTransaction(base({ id: 'l', money: { incomeActual: 400_000 } }), asset({ purchasePrice: 1_000_000 }));
    const s = summarizeLedger([win, lose]);
    expect(s.realizedGain).toBe(500_000);
    expect(s.realizedLoss).toBe(-600_000);
    expect(s.realizedNet).toBe(-100_000);
  });

  it('구매가 미입력 건은 손익에서 제외하고 따로 센다', () => {
    const tx = buildTransaction(base({ money: { incomeActual: 100_000 } }), asset({ purchasePrice: undefined }));
    const s = summarizeLedger([tx]);
    expect(s.realizedNet).toBe(0);
    expect(s.unknownCount).toBe(1);
  });

  it('빈 장부도 안전하다', () => {
    const s = summarizeLedger([]);
    expect(s.count).toBe(0);
    expect(s.net).toBe(0);
    expect(s.byMethod).toEqual([]);
  });
});

describe('처분 요약', () => {
  it('완료/진행/재사용/대여를 나눠 센다', () => {
    const list: DisposalCase[] = [
      base({ id: '1', method: 'sell', stage: 'complete', completedAt: '2026-10-01', money: { incomeActual: 100_000, costActual: 5_000 } }),
      base({ id: '2', method: 'donation', stage: 'complete', completedAt: '2026-10-02' }),
      base({ id: '3', method: 'lend', stage: 'terms' }),
      base({ id: '4', method: 'sell', stage: 'condition' }),
      base({ id: '5', method: 'private_transfer', stage: 'complete', completedAt: '2026-10-03', transferKind: 'paid', money: { incomeActual: 50_000 } }),
    ];
    const s = summarizeDisposals(list);
    expect(s.total).toBe(5);
    expect(s.completed).toBe(3);
    expect(s.inProgress).toBe(2);
    expect(s.proceeds).toBe(150_000);
    expect(s.costs).toBe(5_000);
    expect(s.net).toBe(145_000);
    expect(s.reuseCount).toBe(2);
    expect(s.lentCount).toBe(1);
    expect(s.byMethod.find((m) => m.key === 'sell')?.count).toBe(2);
  });

  it('빈 목록도 안전하다', () => {
    const s = summarizeDisposals([]);
    expect(s.total).toBe(0);
    expect(s.net).toBe(0);
  });
});

describe('판매 글 초안 (기본 동작)', () => {
  it('확인하지 않은 항목은 사실처럼 쓰지 않는다', () => {
    const draft = buildListingDraft({ name: '아이폰 15', brand: 'Apple' });
    expect(draft).toContain('상태: 확인 필요');
    expect(draft).toContain('구성품: 확인 필요');
    expect(draft).toContain('가격: 확인 필요');
  });

  it('확인한 값은 그대로 반영된다', () => {
    const draft = buildListingDraft({
      name: '맥북',
      conditionScore: 8,
      conditionNotes: '외관 생활 흠집 있음',
      includes: '충전기',
      price: 1_200_000,
    });
    expect(draft).toContain('상태: 8/10');
    expect(draft).toContain('1,200,000원');
    expect(draft.startsWith('[판매]')).toBe(true);
  });

  it('나눔은 가격 대신 무료 나눔으로 쓴다', () => {
    const draft = buildListingDraft({ name: '책상', isFree: true, conditionScore: 6 });
    expect(draft).toContain('[나눔]');
    expect(draft).toContain('가격: 무료 나눔');
  });
});

describe('처분 이유', () => {
  it('9개 항목이 있다', () => {
    expect(DISPOSAL_REASONS).toHaveLength(9);
  });
});
