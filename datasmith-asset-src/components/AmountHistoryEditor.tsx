'use client';

// 금액 내역(날짜별 누적) 입력·목록 — 변동형 고정비(월 납부액)와 현금·투자자산(잔액)에서 같이 씁니다.
// 값을 부모가 보관하고(onChange), 저장은 부모가 합니다. 같은 날짜에 다시 넣으면 그 날짜 값을 덮어씁니다.
import { useState } from 'react';
import MoneyInput from '@/components/MoneyInput';
import { formatKrw } from '@/lib/format';
import { historyEntries, todayKey, withEntry, withoutEntry } from '@/lib/amountHistory';

function shortDate(d: string): string {
  return d.replace(/-/g, '.');
}

export default function AmountHistoryEditor({
  value,
  onChange,
  amountLabel,
  addLabel = '내역 추가',
  disabled,
}: {
  value: Record<string, number> | undefined;
  onChange: (next: Record<string, number>) => void;
  /** 예: '이번 달 금액', '잔액' */
  amountLabel: string;
  addLabel?: string;
  disabled?: boolean;
}) {
  const [date, setDate] = useState(todayKey());
  const [amount, setAmount] = useState('');
  const [msg, setMsg] = useState('');
  const [showAll, setShowAll] = useState(false);
  const list = historyEntries({ amountHistory: value });
  const rows = showAll ? list : list.slice(0, 6);

  function add() {
    const n = Number(amount);
    if (!date) { setMsg('날짜를 선택하십시오.'); return; }
    if (date > todayKey()) { setMsg('오늘 이후 날짜는 넣을 수 없습니다.'); return; }
    if (!Number.isFinite(n) || n <= 0) { setMsg('금액을 입력하십시오.'); return; }
    const next = withEntry(value, date, n);
    if (!next) { setMsg('날짜와 금액을 확인하십시오.'); return; }
    const had = value && value[date] !== undefined;
    onChange(next);
    setAmount('');
    setMsg(had ? `${shortDate(date)} 값을 바꿨습니다.` : `${shortDate(date)} 내역을 추가했습니다.`);
  }

  return (
    <div className="space-y-2">
      <div className="rounded-[10px] border border-slate-200 bg-slate-50 p-2.5">
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-2">
          <label className="block min-w-0">
            <span className="h-cap block">날짜</span>
            <input
              type="date"
              value={date}
              max={todayKey()}
              disabled={disabled}
              onChange={(e) => { setDate(e.target.value); setMsg(''); }}
              className="mt-1 w-full min-w-0 rounded-[8px] border border-slate-300 bg-white px-2.5 py-2 text-[15px]"
            />
          </label>
          <label className="block min-w-0">
            <span className="h-cap block">{amountLabel}</span>
            <MoneyInput
              value={amount}
              onChange={(d) => { setAmount(d); setMsg(''); }}
              ariaLabel={amountLabel}
              placeholder="금액"
              disabled={disabled}
              className="mt-1 w-full min-w-0 rounded-[8px] border border-slate-300 bg-white px-2.5 py-2 text-[15px]"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={add}
          disabled={disabled}
          className="mt-2 min-h-[44px] w-full rounded-[8px] bg-[#17324F] px-3 text-[13px] font-bold text-white disabled:opacity-50"
        >
          {addLabel}
        </button>
        {msg ? <p className="sub-2 mt-1.5" role="status">{msg}</p> : null}
      </div>

      {list.length === 0 ? (
        <p className="sub-2">아직 쌓인 내역이 없습니다. 날짜와 금액을 넣으면 가장 최근 값이 현재 값으로 쓰입니다.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-[10px] border border-slate-200 bg-white">
          {rows.map((e, i) => {
            const older = list[list.indexOf(e) + 1];
            const diff = older ? e.amount - older.amount : 0;
            return (
              <li key={e.date} className="flex items-center gap-2 px-3 py-2">
                <span className="num w-[78px] shrink-0 text-[12px] text-slate-500">{shortDate(e.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="num text-[14px] font-bold text-slate-900">{formatKrw(e.amount)}</span>
                  {diff !== 0 ? (
                    <span className={`num ml-1.5 text-[10.5px] font-bold ${diff > 0 ? 'text-[#B5342A]' : 'text-green-700'}`}>
                      {diff > 0 ? '↑' : '↓'}{formatKrw(Math.abs(diff))}
                    </span>
                  ) : null}
                  {i === 0 ? <span className="ml-1.5 rounded-[4px] bg-[#EDF1F7] px-1 py-[1px] text-[10px] font-bold text-[#17324F]">최근</span> : null}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => { onChange(withoutEntry(value, e.date)); setMsg(`${shortDate(e.date)} 내역을 지웠습니다.`); }}
                  aria-label={`${shortDate(e.date)} 내역 삭제`}
                  className="min-h-[36px] min-w-[36px] shrink-0 rounded-[8px] text-[14px] text-slate-400 hover:bg-slate-100"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 6 ? (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="text-[12px] font-bold text-blue-600">
          {showAll ? '접기' : `전체 ${list.length}건 보기`}
        </button>
      ) : null}
    </div>
  );
}
