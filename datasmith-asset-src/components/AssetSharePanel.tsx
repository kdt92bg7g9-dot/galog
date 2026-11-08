'use client';

// 자산 하나를 "누구와 함께 볼지" 정하는 상자입니다.
//  - 자산 정보 공유: 목록·금액을 상대가 봄
//  - 월 고정비 공유: 고정비·대출의 한 달 금액을 상대의 '월 고정비'에 더함
//  - 함께 볼 사람: 자산마다 사람을 선택하여 공유합니다. (v2.1.5)
//    예전에는 모든 구성원에게 한꺼번에 공유되었습니다. 예전 기록은 '구성원 전원'으로 읽습니다.
// 둘 다 끄면 서버에서 공유 기록이 삭제하져 상대 화면에서 바로 사라집니다.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  MAX_HOUSEHOLD_MEMBERS,
  loadHousehold,
  scopeOf,
  setShare,
  visibleSelection,
  type HouseholdMember,
  type ShareMap,
  type ShareScope,
} from '@/lib/household';

export default function AssetSharePanel({
  assetId,
  shareMap,
  onChanged,
  isFixedCost,
}: {
  assetId: string;
  shareMap: ShareMap;
  onChanged: () => void;
  isFixedCost: boolean;
}) {
  const [scope, setScope] = useState<ShareScope>(scopeOf(shareMap, assetId));
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setScope(scopeOf(shareMap, assetId));
  }, [shareMap, assetId]);

  useEffect(() => {
    let alive = true;
    void loadHousehold().then((res) => {
      if (!alive) return;
      setMembers(res.ok ? res.data.members : []);
      setLoadingMembers(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  // 공유를 모두 끈 상태에서는 아무도 선택되지 않은 것으로 봅니다.
  // (사람 이름에 체크가 남아 있으면 "지금도 보내고 있다"고 오해하게 됩니다)
  const { selected, shared } = visibleSelection(
    scope,
    members.map((m) => m.memberId),
  );

  async function save(next: ShareScope, nextMembers: string[]) {
    setBusy(true);
    setMessage('');
    const payload: ShareScope = { ...next, members: nextMembers };
    const res = await setShare(assetId, payload);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setScope(res.data);
    const on = res.data.asset || res.data.fixedCost;
    setMessage(
      res.warning ??
        (on ? '함께 보기로 설정했습니다.' : '공유를 해제했습니다. 상대 화면에서 사라집니다.'),
    );
    onChanged();
  }

  function toggle(key: keyof ShareScope) {
    if (key === 'members') return;
    const next: ShareScope = { ...scope, [key]: !scope[key] };
    void save(next, selected);
  }

  function toggleMember(memberId: string) {
    const has = selected.includes(memberId);
    const nextMembers = has ? selected.filter((id) => id !== memberId) : [...selected, memberId];
    if (nextMembers.length === 0) {
      // 아무도 고르지 않으면 공유가 아니라 '나만 보기'가 됩니다.
      void save({ asset: false, fixedCost: false }, []);
      return;
    }
    // 공유가 꺼진 상태에서 사람을 선택하면, 선택한 사람에게 보낼 항목도 함께 켭니다.
    const on = shared
      ? { asset: scope.asset, fixedCost: scope.fixedCost }
      : { asset: true, fixedCost: scope.fixedCost };
    void save(on, nextMembers);
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">함께 쓰기</h3>
        <span className="chip">{shared ? '공동' : '개인'}</span>
      </div>
      <p className="sub mt-1 leading-5">
        체크한 항목만 함께 쓰는 사람에게 보입니다. 선택하지 않으면 상대 화면으로 전송되지 않습니다.
      </p>
      {!shared ? (
        <p className="mt-1 rounded-[9px] bg-slate-50 px-3 py-2 text-[11.5px] leading-5 text-slate-600">
          지금은 <strong className="font-bold">나만 보기</strong>입니다. 위 항목을 선택해야 아래 사람에게 전송됩니다.
        </p>
      ) : null}

      <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 border-t border-slate-200 pt-2">
        <input
          type="checkbox"
          checked={scope.asset}
          disabled={busy}
          onChange={() => toggle('asset')}
          className="h-[18px] w-[18px] accent-[#0C1E36]"
        />
        <span className="text-[13px] font-semibold text-slate-800">자산 정보 공유</span>
        <span className="ml-auto text-[11px] text-slate-500">이름 · 금액 · 상태</span>
      </label>

      {isFixedCost ? (
        <label className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-2 border-t border-slate-100 pt-2">
          <input
            type="checkbox"
            checked={scope.fixedCost}
            disabled={busy}
            onChange={() => toggle('fixedCost')}
            className="h-[18px] w-[18px] accent-[#0C1E36]"
          />
          <span className="text-[13px] font-semibold text-slate-800">월 고정비 공유</span>
          <span className="ml-auto text-[11px] text-slate-500">월 납입액</span>
        </label>
      ) : null}

      {/* 누구와 함께 보는지 — 자산마다 사람을 고를 수 있습니다 */}
      <div className="mt-2 border-t border-slate-100 pt-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] font-bold text-slate-700">함께 보는 사람</span>
          {members.length > 0 ? (
            <span className="num text-[11px] text-slate-500">
              {shared ? `${selected.length} / ${members.length}명` : `0 / ${members.length}명`}
            </span>
          ) : null}
        </div>

        {loadingMembers ? (
          <p className="sub-2 mt-1">불러오는 중입니다.</p>
        ) : members.length === 0 ? (
          <p className="sub-2 mt-1 leading-4">
            아직 Asset을 공유 중인 사람이 없습니다. 내 계정에서 함께 쓸 사람을 추가하고 Asset 공유를 켜면 여기에서 고를 수 있습니다.
            <a href="/account.html#share" className="ml-1 font-bold text-[#0C1E36] underline">
              내 계정 열기
            </a>
          </p>
        ) : (
          <ul className="mt-1">
            {members.map((m) => (
              <li key={m.memberId}>
                <label className="flex min-h-[40px] cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.includes(m.memberId)}
                    disabled={busy}
                    onChange={() => toggleMember(m.memberId)}
                    className="h-[18px] w-[18px] accent-[#0C1E36]"
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-[12.5px] font-medium ${
                      shared ? 'text-slate-700' : 'text-slate-400'
                    }`}
                  >
                    {m.email}
                  </span>
                  {!shared ? <span className="shrink-0 text-[10.5px] text-slate-400">전송 안 됨</span> : null}
                </label>
              </li>
            ))}
          </ul>
        )}
        <p className="sub-2 mt-1 leading-4">함께 쓰는 사람은 최대 {MAX_HOUSEHOLD_MEMBERS}명까지입니다.</p>
      </div>

      {message ? <p className="sub-2 mt-2 leading-4">{message}</p> : null}
    </section>
  );
}
