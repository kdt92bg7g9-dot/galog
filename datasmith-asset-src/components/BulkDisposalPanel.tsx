'use client';

// 처분 기록 여러 건을 한 번에 삭제하는 막대.
//
// 지키는 것
//   1) 한 건씩 삭제할 때와 똑같이, 기록 + 그 기록의 장부 + 첨부 사진을 함께 삭제합니다.
//   2) 자산의 현재 상태(사용 중·판매 완료 등)는 되돌리지 않습니다. 한 건 삭제도 되돌리지 않습니다.
//   3) 두 번 눌러야 실행됩니다. (한 번에 전체가 사라지는 사고 방지)
//   4) 사진을 삭제하지 못하면 기록도 삭제하지 않고 이유를 보여 줍니다.
import { useState } from 'react';
import { deleteEvidenceForDisposal } from '@/lib/photos';
import { applyBulkDisposalDelete, BULK_DISPOSAL_LIMIT } from '@/lib/bulkDisposalAction';
import { currentScope } from '@/lib/storage';

type Result = { done: number; tx: number; names: string[]; blocked: { name: string; reason: string }[]; failed: string | null };

export default function BulkDisposalPanel({
  selected,
  onClear,
  onChanged,
}: {
  /** 선택한 처분 기록 번호 */
  selected: string[];
  onClear: () => void;
  onChanged: () => void;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const count = selected.length;
  const tooMany = count > BULK_DISPOSAL_LIMIT;

  async function run() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    // 사진을 먼저 삭제합니다. 사진 삭제가 실패하면 기록은 그대로 둡니다.
    const uid = currentScope();
    try {
      for (const id of selected) {
        await deleteEvidenceForDisposal(id);
        if (!uid || currentScope() !== uid) throw new Error('계정이 바뀌어 중단했습니다.');
      }
    } catch (e) {
      setBusy(false);
      setArmed(false);
      setResult({
        done: 0,
        tx: 0,
        names: [],
        blocked: [],
        failed: e instanceof Error ? e.message : '첨부 사진을 삭제하지 못해 중단했습니다.',
      });
      return;
    }

    const res = applyBulkDisposalDelete(selected);
    setBusy(false);
    setArmed(false);
    setResult({
      done: res.deleted,
      tx: res.transactions,
      names: res.names,
      blocked: res.plan.blocked.map((b) => ({ name: b.name, reason: b.reason })),
      failed: res.saved ? null : '저장하지 못했습니다. 기기 저장 공간과 로그인 상태를 확인해 주시길 바랍니다.',
    });
    if (res.saved && res.deleted > 0) {
      onChanged();
      onClear();
    }
  }

  if (result) {
    const failed = result.failed !== null;
    return (
      <div className="fixed inset-x-0 bottom-[60px] z-30 mx-auto max-w-xl px-3 pb-2">
        <div className="rounded-[12px] border border-slate-300 bg-white p-3 shadow-lg">
          <p className="text-[13px] font-bold text-slate-900">
            {failed ? '삭제하지 못했습니다.' : `처분 기록 ${result.done}건을 삭제했습니다.`}
          </p>
          <p className="sub-2 mt-1">
            {failed
              ? result.failed
              : `함께 지운 장부 ${result.tx}건 · 자산의 현재 상태는 그대로 둡니다.`}
          </p>
          {result.names.length > 0 ? (
            <ul className="mt-2 max-h-[104px] overflow-y-auto rounded-[8px] bg-slate-50 p-2">
              {result.names.map((n, i) => (
                <li key={`${n}-${i}`} className="text-[11px] leading-4 text-slate-600">
                  · {n}
                </li>
              ))}
            </ul>
          ) : null}
          {result.blocked.length > 0 ? (
            <ul className="mt-1 max-h-[80px] overflow-y-auto rounded-[8px] bg-amber-50 p-2">
              {result.blocked.map((b) => (
                <li key={b.name + b.reason} className="text-[11px] leading-4 text-amber-800">
                  · {b.name} — {b.reason}
                </li>
              ))}
            </ul>
          ) : null}
          <button type="button" onClick={() => setResult(null)} className="btn-ghost mt-2 w-full text-[12.5px]">
            닫기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-[60px] z-30 mx-auto max-w-xl px-3 pb-2">
      <div className="rounded-[12px] border border-slate-300 bg-white p-2.5 shadow-lg">
        <div className="flex items-center justify-between">
          <p className="num text-[12.5px] font-bold text-slate-900">{count}건 선택</p>
          <button type="button" onClick={onClear} className="text-[12px] font-bold text-slate-500 underline">
            선택 해제
          </button>
        </div>
        {tooMany ? (
          <p className="mt-1 text-[11px] leading-4 text-amber-800">
            한 번에 {BULK_DISPOSAL_LIMIT}건까지 됩니다. 나눠서 삭제하 주시길 바랍니다.
          </p>
        ) : null}
        <button
          type="button"
          onClick={run}
          disabled={busy || count === 0 || tooMany}
          className={`mt-2 w-full rounded-[10px] px-3 py-3 text-[13px] font-bold text-white ${
            armed ? 'bg-[#B5342A]' : 'bg-[#0C1E36]'
          }`}
        >
          {busy ? '삭제하는 중…' : armed ? '한 번 더 누르면 삭제합니다.' : `선택 삭제 (${count})`}
        </button>
        <p className="sub-2 mt-1 leading-4">
          기록·장부·첨부 사진이 함께 삭제됩니다. 자산의 현재 상태는 되돌리지 않습니다.
        </p>
      </div>
    </div>
  );
}
