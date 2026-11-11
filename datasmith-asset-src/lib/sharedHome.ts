// 함께 쓰는 사람이 나에게 공유한 항목을 "홈 화면"에 보여 주기 위한 계산입니다.
//
// 왜 필요한가
//   지금까지 공유받은 항목은 /shared/ 화면에만 있었습니다. 그래서 아내 계정으로 들어가도
//   홈 화면에는 내 것만 보였습니다. 홈에서 바로 보이도록 모으되, 다음 원칙은 그대로 지킵니다.
//
// 원칙
//   - 서버가 "나에게 공유된 것"이라고 돌려준 항목만 사용합니다(공유 안 한 것은 애초에 오지 않음).
//   - 누구 것이 누구에게 보이는지는 여전히 서버(RLS·함수)가 결정합니다. 이 파일은 표시만 정리합니다.
//   - 값이 비어 있는 항목(null)은 이름을 지어내지 않고 건너뜁니다.
import type { Asset } from './types';
import type { SharedItem } from './household';
import { monthlyFixedCost } from './fixedCost';
import { CATEGORY_META } from './categories';
import { formatKrw } from './format';

export type SharedHomeRow = {
  key: string;
  ownerEmail: string;
  recordId: string;
  name: string;
  categoryLabel: string;
  categoryColor: string;
  /** 자산 금액(구매가·잔액). 없으면 null */
  amount: number | null;
  /** 고정비·대출이면 한 달 금액, 아니면 null */
  monthly: number | null;
  asset: boolean;
  fixedCost: boolean;
};

export type SharedHomeView = {
  rows: SharedHomeRow[];
  count: number;
  /** 공유받은 항목 중 고정비·대출의 한 달 합계 */
  fixedCostTotal: number;
  /** 나에게 공유한 사람들의 이메일(중복 없이) */
  ownerEmails: string[];
};

function categoryOf(asset: Asset) {
  const meta = CATEGORY_META[asset.category];
  return meta ?? CATEGORY_META.other;
}

/** 화면에 그대로 그릴 수 있는 모양으로 정리합니다. */
export function buildSharedHome(items: SharedItem[]): SharedHomeView {
  const rows: SharedHomeRow[] = [];
  const owners: string[] = [];
  let fixedCostTotal = 0;

  for (const item of Array.isArray(items) ? items : []) {
    const asset = item.value;
    if (!asset) continue; // 이름을 만들 수 없는 항목은 건너뜁니다.
    const name = String(asset.name ?? '').trim();
    if (!name) continue;

    if (item.ownerEmail && !owners.includes(item.ownerEmail)) owners.push(item.ownerEmail);

    const cat = categoryOf(asset);
    const isFixed = (item.fixedCost || item.asset) && (asset.category === 'fixedcost' || asset.category === 'subscription' || asset.category === 'loan');
    const monthly = isFixed ? monthlyFixedCost(asset) : 0;
    if (item.fixedCost && monthly > 0) fixedCostTotal += monthly;

    rows.push({
      key: `${item.ownerId}:${item.recordId}`,
      ownerEmail: item.ownerEmail,
      recordId: item.recordId,
      name,
      categoryLabel: cat.label,
      categoryColor: cat.color,
      amount: asset.purchasePrice != null ? Number(asset.purchasePrice) : null,
      monthly: monthly > 0 ? monthly : null,
      asset: item.asset === true,
      fixedCost: item.fixedCost === true,
    });
  }

  // 한 달에 지출 금액이 큰 것부터, 그다음 금액이 큰 순서로 보여 줍니다.
  rows.sort((a, b) => (b.monthly ?? 0) - (a.monthly ?? 0) || (b.amount ?? 0) - (a.amount ?? 0));

  return { rows, count: rows.length, fixedCostTotal, ownerEmails: owners };
}

/** 홈 카드에 쓰는 짧은 사람 이름 (메일 앞부분만) */
export function shortOwner(email: string): string {
  const id = String(email ?? '').split('@')[0] ?? '';
  return id.slice(0, 14) || '함께 쓰는 사람';
}

/** 한 줄에 오른쪽에 보여 줄 숫자 문구 */
export function sharedAmountText(row: SharedHomeRow): string {
  if (row.monthly != null && row.fixedCost) return `${formatKrw(row.monthly)} / 월`;
  if (row.amount != null) return formatKrw(row.amount);
  return '금액 없음';
}
