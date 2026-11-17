'use client';

// =====================================================================
// 함께 쓰는 사람이 나에게 공유해 준 항목만 모아 보는 화면
//
// 원칙
//   - 공유받은 항목만 서버에서 내려옵니다(공유 안 한 항목은 애초에 안 옴).
//   - 고칠 수 있는 것은 이름·금액·상태·메모뿐입니다. 번호·소유자는 못 바꿉니다.
//   - 공유가 해제되면 이 화면에서 바로 사라집니다.
// =====================================================================
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CATEGORY_META, STATUS_META } from '@/lib/categories';
import MoneyInput from '@/components/MoneyInput';
import { formatKrw } from '@/lib/format';
import { useRemoteRefresh } from '@/lib/useRemoteRefresh';
import { loadSharedWithMe, sharedFixedCostTotal, updateSharedAsset, type SharedItem } from '@/lib/household';
import type { AssetStatus } from '@/lib/types';
import { isDoneStatus, toneForCard } from '@/lib/assetOrder';
import CommentPanel from '@/components/CommentPanel';
import PinnedComment from '@/components/PinnedComment';
import FieldComments from '@/components/FieldComments';
import TransferPanel from '@/components/TransferPanel';
import SegSelect from '@/components/SegSelect';

/** 판매·기부·폐기로 끝난 공유 항목은 목록 최하단로 (같은 무리 안 순서는 그대로) */
function sortShared(list: SharedItem[]): SharedItem[] {
  const alive: SharedItem[] = [];
  const done: SharedItem[] = [];
  for (const item of list) (isDoneStatus(item.value?.status) ? done : alive).push(item);
  return [...alive, ...done];
}

const STATUS_OPTIONS: AssetStatus[] = ['in_use', 'stored', 'repairing', 'lent', 'selling', 'closed'];

export default function SharedPage() {
  const [items, setItems] = useState<SharedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ name: string; purchasePrice: string; status: AssetStatus; memo: string }>({
    name: '',
    purchasePrice: '',
    status: 'in_use',
    memo: '',
  });

  const refresh = useCallback(async () => {
    setLoading(true);
    const res = await loadSharedWithMe();
    setLoading(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setItems(res.data);
    setMessage('');
  }, []);

  useRemoteRefresh(() => { void refresh(); });   // 함께 쓰는 사람이 바꾸면 실시간으로 다시 읽기(2026-11-13)

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function startEdit(item: SharedItem) {
    const a = item.value;
    if (!a) return;
    setEditing(item.recordId);
    setDraft({
      name: a.name,
      purchasePrice: a.purchasePrice != null ? String(a.purchasePrice) : '',
      status: a.status,
      memo: a.memo ?? '',
    });
    setMessage('');
  }

  async function save(recordId: string) {
    const price = draft.purchasePrice.trim();
    const res = await updateSharedAsset(recordId, {
      name: draft.name,
      purchasePrice: price === '' ? undefined : Number(price.replace(/[^0-9]/g, '')),
      status: draft.status,
      memo: draft.memo,
    });
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setEditing(null);
    setMessage('저장했습니다. 상대 계정에도 곧 반영됩니다.');
    void refresh();
  }

  const fixedTotal = sharedFixedCostTotal(items);

  return (
    <main className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">함께 보는 항목</h2>
        <Link prefetch={false} href="/settings/" className="text-[11px] font-bold text-[#0C1E36]">
          함께 쓰기 설정
        </Link>
      </div>

      {/* 나에게 온 양도가 있으면 여기서 바로 받습니다. */}
      <TransferPanel />

      {loading ? <p className="sub">불러오는 중입니다.</p> : null}

      {message ? (
        <p role="status" className="card card-pad text-[12px] leading-5 text-slate-700">
          {message}
        </p>
      ) : null}

      {fixedTotal > 0 ? (
        <section className="card card-pad">
          <h3 className="h-sec">공유받은 월 고정비</h3>
          <p className="num mt-1.5 text-[21px] font-extrabold leading-none tracking-[-0.03em]">
            {formatKrw(fixedTotal)}
          </p>
          <p className="sub-2 mt-1">함께 쓰는 사람이 공유한 구독·대출의 월 납입액 합계입니다.</p>
        </section>
      ) : null}

      {!loading && items.length === 0 ? (
        <p className="card px-4 py-6 text-center text-[12.5px] leading-5 text-slate-500">
          아직 공유받은 항목이 없습니다.
          <br />
          함께 쓰는 사람이 자산을 열어 [자산 정보 공유]를 체크하면 여기에 나타납니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {sortShared(items).map((item) => {
            const a = item.value;
            const cat = a ? (CATEGORY_META[a.category] ?? CATEGORY_META.other) : CATEGORY_META.other;
            const open = editing === item.recordId;
            // 이미 처분이 끝난 항목은 글자를 연한 회색으로 낮춥니다.
            const tone = toneForCard(isDoneStatus(a?.status));
            return (
              <li
                key={`${item.ownerId}:${item.recordId}`}
                id={`shared-${item.recordId}`}
                className="card card-pad space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-slate-500">
                      <span aria-hidden className="h-[5px] w-[5px] rounded-full" style={{ background: cat.color }} />
                      {cat.label} · 공동
                    </p>
                    <h3 className={`mt-0.5 truncate text-[15px] font-bold tracking-[-0.02em] ${tone.name}`}>
                      {a?.name ?? '이름 없음'}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {item.ownerEmail} 님이 공유{item.fixedCost ? ' · 고정비 포함' : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className={`num text-[13.5px] font-bold ${tone.amountMain}`}>{formatKrw(a?.purchasePrice)}</div>
                  </div>
                </div>

                {open ? (
                  <div className="space-y-1.5 border-t border-slate-200 pt-2">
                    <label className="block">
                      <span className="h-cap">이름</span>
                      <input
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className="mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13.5px]"
                      />
                    </label>
                    <label className="block">
                      <span className="h-cap">금액 (원)</span>
                      <MoneyInput
                        ariaLabel="금액"
                        value={draft.purchasePrice}
                        onChange={(digits) => setDraft({ ...draft, purchasePrice: digits })}
                        className="num mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13.5px]"
                      />
                    </label>
                    <label className="block">
                      <span className="h-cap">상태</span>
                      <SegSelect
                        value={draft.status}
                        onChange={(e) => setDraft({ ...draft, status: e.target.value as AssetStatus })}
                        className="mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13.5px]"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_META[s]?.label ?? s}
                          </option>
                        ))}
                      </SegSelect>
                    </label>
                    <label className="block">
                      <span className="h-cap">메모</span>
                      <textarea
                        value={draft.memo}
                        onChange={(e) => setDraft({ ...draft, memo: e.target.value })}
                        rows={2}
                        className="mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13.5px]"
                      />
                    </label>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void save(item.recordId)} className="btn-primary flex-1 text-[13px]">
                        저장
                      </button>
                      <button type="button" onClick={() => setEditing(null)} className="btn-ghost flex-1 text-[13px]">
                        취소
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => startEdit(item)} className="btn-ghost w-full text-[12.5px]">
                    공유된 정보 고치기
                  </button>
                )}

                <FieldComments recordId={item.recordId} mode="list" legacy={<><PinnedComment recordId={item.recordId} /><CommentPanel recordId={item.recordId} /></>} />
              </li>
            );
          })}
        </ul>
      )}

      <p className="sub-2 leading-4">
        공유받은 항목은 상대가 공유를 끄면 이 화면에서 사라집니다. 공유하지 않은 항목은 계정에서 전송되지 않습니다.
      </p>
    </main>
  );
}
