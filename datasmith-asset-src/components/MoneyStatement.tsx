'use client';

// 처분 손익 장부: 홈과 처분 기록 화면이 같은 부품을 씁니다.
// 괄호 설명을 없애고 "라벨 / 짧은 설명 / 금액" 3요소로 압축했습니다.
import type { LedgerSummary } from '@/lib/ledger';
import { formatKrw, formatSignedKrw } from '@/lib/format';

type Props = {
  ledger: LedgerSummary;
  completedCount: number;
  pendingCount?: number;
  footNote?: boolean;
};

export default function MoneyStatement({ ledger, completedCount, pendingCount, footNote = true }: Props) {
  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">처분 손익</h3>
        <span className="sub-2 num">완료 {completedCount}건</span>
      </div>

      <div className="mt-3">
        <Line label="처분 수익" sub="판매 · 양도 · 대여료 · 보상" value={formatKrw(ledger.proceeds)} tone="text-green-700" />
        <Line label="처분 비용" sub="배송 · 수수료 · 수리비" value={ledger.costs > 0 ? `-${formatKrw(ledger.costs)}` : '0원'} tone="text-red-600" />
      </div>

      <div className="mt-1 border-t border-slate-300 pt-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[12.5px] font-bold text-slate-900">차액</span>
          <span
            className={`num text-[16px] font-extrabold ${
              ledger.net > 0 ? 'text-slate-900' : ledger.net < 0 ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            {formatSignedKrw(ledger.net)}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="tile px-3 py-2">
          <div className="h-cap">보증금</div>
          <div className="num mt-0.5 text-[13px] font-bold text-amber-800">{formatKrw(ledger.depositsHeld)}</div>
          <div className="sub-2">반환 예정</div>
        </div>
        <div className="tile px-3 py-2">
          <div className="h-cap">환불금</div>
          <div className="num mt-0.5 text-[13px] font-bold text-blue-600">{formatKrw(ledger.refunds)}</div>
          <div className="sub-2">수익 아님</div>
        </div>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between rounded-[10px] bg-slate-50 px-3 py-2.5">
        <span className="text-[12.5px] font-semibold text-slate-700">
          실현 손익 <span className="sub-2 ml-1">구매가 대비</span>
        </span>
        <span
          className={`num text-[13.5px] font-extrabold ${
            ledger.realizedNet > 0 ? 'text-green-700' : ledger.realizedNet < 0 ? 'text-red-600' : 'text-slate-700'
          }`}
        >
          {formatSignedKrw(ledger.realizedNet)}
        </span>
      </div>

      <p className="sub-2 mt-2">
        이익 {formatKrw(ledger.realizedGain)} · 손실 {formatKrw(Math.abs(ledger.realizedLoss))}
        {ledger.unknownCount > 0 ? ` · 구매가 미입력 ${ledger.unknownCount}건 제외` : ''}
      </p>

      {footNote ? (
        <p className="sub-2 mt-1.5 border-t border-slate-200 pt-2">
          보증금과 환불금은 차액에 포함되지 않습니다.
          {typeof pendingCount === 'number' && pendingCount > 0 ? ` 진행 중 ${pendingCount}건은 완료 후 반영됩니다.` : ''}
        </p>
      ) : null}
    </section>
  );
}

function Line({ label, sub, value, tone }: { label: string; sub: string; value: string; tone: string }) {
  return (
    <div className="stmt-row">
      <span>
        <span className="stmt-label">{label}</span>
        <span className="sub-2 mt-0.5 block">{sub}</span>
      </span>
      <span className={`stmt-value num ${tone}`}>{value}</span>
    </div>
  );
}
