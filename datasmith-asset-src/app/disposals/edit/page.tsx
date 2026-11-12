'use client';
import MoneyInput from '@/components/MoneyInput';
import {readSessionDraft,writeSessionDraft,removeSessionDraft} from '@/lib/sessionDraft';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

// 완료된 처분 기록을 고치는 화면
// 수정한 내용은 이력으로 남기고, 돈이 바뀌면 장부(거래 기록)도 다시 계산합니다.
import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {todayString} from '@/lib/depreciation';
import {computeUsageCost} from '@/lib/usageCost';
import ListingComposer from '@/components/ListingComposer';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Asset, DisposalCase, DisposalPickupMethod, DisposalProofType } from '@/lib/types';
import {
  commitRecords, currentScope, loadDisposals, loadTransactions,
  findDisposal,
  loadAssets,
  upsertAsset,
  upsertDisposal,
  upsertTransaction,
} from '@/lib/storage';
import {
  buildTransaction,
  getMethod,
  isCompleted,
  missingForStage,
  moneyFieldsFor,
  moneyTotals,
  outcomeStatus,
  realizedOutcome,
} from '@/lib/disposal';
import type { MoneyKey } from '@/lib/disposal';
import { applyEdit, wasEdited } from '@/lib/disposalEdit';
import { DISPOSAL_METHODS, DISPOSAL_METHOD_ORDER } from '@/lib/disposal';
import { formatKrw, formatSignedKrw } from '@/lib/format';
import SegSelect from '@/components/SegSelect';

function Editor() {
  const params = useSearchParams();
  const id = params.get('id') ?? '';
  const router = useRouter();
  const [original, setOriginal] = useState<DisposalCase | null>(null);
  const [draft, setDraft] = useState<DisposalCase | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState<string[]>([]);

  useEffect(() => {
    const found = findDisposal(id);
    setOriginal(found);
    setDraft(found?readSessionDraft(currentScope(),`disposal-edit:${id}`,found):null);
    if (found) setAsset(loadAssets().find((a) => a.id === found.assetId) ?? null);
    setReady(true);
  }, [id]);
  useRemoteRefresh(()=>{
    if(draft&&original&&JSON.stringify(draft)!==JSON.stringify(original))return;
    const found = findDisposal(id);
    setOriginal(found);
    setDraft(found);
    if (found) setAsset(loadAssets().find((a) => a.id === found.assetId) ?? null);
    setReady(true);
  });

  const spec = useMemo(() => (draft ? getMethod(draft.method) : null), [draft]);
  const fields = useMemo(() => (draft && spec ? moneyFieldsFor(spec, draft) : []), [draft, spec]);
  const totals = useMemo(() => (draft ? moneyTotals(draft) : null), [draft]);
  const realized = useMemo(
    () => (draft && spec ? realizedOutcome(spec, draft, asset?.purchasePrice) : null),
    [draft, spec, asset],
  );

  if (!ready) return <p className="sub">불러오는 중입니다.</p>;
  if (!draft || !original || !spec) {
    return (
      <main className="space-y-3">
        <p className="card px-4 py-6 text-center text-[12.5px] text-slate-600">처분 기록을 찾을 수 없습니다.</p>
        <Link prefetch={false} href="/disposals/" className="block text-center text-[12.5px] font-bold text-blue-600">
          처분 목록으로
        </Link>
      </main>
    );
  }

  const patch = (next: Partial<DisposalCase>) => {
    const value={...draft,...next};writeSessionDraft(currentScope(),`disposal-edit:${id}`,value);setDraft(value);
    setErrors([]);
    setNotice('');
  };

  const patchMoney = (key: MoneyKey, raw: string) => {
    const value = raw.trim() === '' ? undefined : Number(raw.replace(/,/g, ''));
    const next={...draft,money:{...(draft.money??{}),[key]:value}};writeSessionDraft(currentScope(),`disposal-edit:${id}`,next);setDraft(next);
    setErrors([]);
    setNotice('');
  };

  function save() {
    if (!draft || !original || !spec) return;
    const missing = missingForStage(spec, { ...draft, stage: 'approve' });
    if (missing.length > 0) {
      setErrors(missing);
      return;
    }

    if(asset&&draft.recoveredAt&&(draft.method==='sell'||draft.method==='private_transfer'&&draft.transferKind==='paid')){const c=computeUsageCost({purchasePrice:asset.purchasePrice,purchaseDate:asset.purchaseDate,salePrice:draft.money?.incomeActual,recoveredAt:draft.recoveredAt});if(!c.ok&&['date_order','future_date'].includes(c.code)){setErrors([c.message]);return;}}
    const now = new Date().toISOString();
    const { record, changes } = applyEdit(original, draft, currentScope()??'', now);

    if (changes.length === 0) {
      setNotice('바뀐 내용이 없습니다.');
      return;
    }

    const updates:Parameters<typeof commitRecords>[0]={disposals:loadDisposals().map(d=>d.id===record.id?record:d)};
    if(isCompleted(record)&&asset){
      updates.tx=[...loadTransactions().filter(t=>t.disposalId!==record.id),buildTransaction(record,asset,record.completedAt)];
      const status=record.method==='lend'?'lent' as const:outcomeStatus(getMethod(record.method),record);
      updates.assets=loadAssets().map(a=>a.id===asset.id?{...a,status,updatedAt:now,updatedBy:currentScope()??''}:a);
    }
    if(!commitRecords(updates)){setErrors(['수정 내용을 저장하지 못했습니다. 기존 기록은 유지됩니다.']);return;}

    removeSessionDraft(currentScope(),`disposal-edit:${id}`);
    setOriginal(record);
    setDraft(record);
    setSaved(changes);
    setErrors([]);
  }

  return (
    <main className="space-y-3" data-unsaved={JSON.stringify(draft)!==JSON.stringify(original)?"true":"false"}>
      {(draft.method==='sell'||draft.method==='private_transfer'&&draft.transferKind==='paid')?<section className="card card-pad"><label className="block"><span className="text-xs font-semibold">대금 받은 날</span><input aria-label="대금 받은 날" type="date" min={asset?.purchaseDate} max={todayString()} className="w-full border rounded-lg p-2 mt-1" value={draft.recoveredAt??''} onChange={e=>patch({recoveredAt:e.target.value||undefined})}/><span className="sub-2 block mt-1">실제로 입금받은 날짜를 입력해 주시길 바랍니다. 수정하면 일일 사용 비용도 다시 계산됩니다.</span></label></section>:null}
      {spec.requires.listing ? <ListingComposer record={draft} asset={asset??undefined} onChange={patch} /> : null}
      <div className="flex items-center justify-between">
        <Link prefetch={false}
          href={`/disposals/view/?id=${encodeURIComponent(draft.id)}`}
          aria-label="뒤로"
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600"
        >
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">기록 수정</h2>
      </div>

      <section className="card card-pad">
        <div className="flex items-baseline justify-between">
          <h3 className="h-sec">{asset?.name ?? '자산'}</h3>
          {wasEdited(original) ? <span className="chip">수정됨 {original.editCount}회</span> : null}
        </div>
        <p className="sub mt-1">
          {isCompleted(draft)
            ? '완료된 기록입니다. 고치면 장부 금액도 다시 계산되고, 수정 이력이 남습니다.'
            : '진행 중인 기록입니다. 수정한 내용은 즉시 저장됩니다.'}
        </p>
      </section>

      {saved.length > 0 ? (
        <section className="rounded-[10px] border border-green-200 bg-green-50 px-3.5 py-3.5">
          <p className="text-[12.5px] font-bold text-green-900">저장했습니다</p>
          <ul className="mt-1 space-y-0.5">
            {saved.map((c) => (
              <li key={c} className="text-[11.5px] text-green-800">
                · {c}
              </li>
            ))}
          </ul>
          <Link prefetch={false}
            href={`/disposals/view/?id=${encodeURIComponent(draft.id)}`}
            className="mt-2 inline-block text-[11.5px] font-bold text-green-900 underline"
          >
            기록으로
          </Link>
        </section>
      ) : null}

      {/* 방법 */}
      <section className="card card-pad">
        <h3 className="h-sec">방법</h3>
        <SegSelect
          value={draft.method}
          onChange={(e) => patch({ method: e.target.value as DisposalCase['method'], transferKind: undefined })}
          className="mt-2 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[15px]"
        >
          {DISPOSAL_METHOD_ORDER.map((k) => (
            <option key={k} value={k}>
              {DISPOSAL_METHODS[k].label}
            </option>
          ))}
        </SegSelect>

        {spec.requires.transferKind ? (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {(['free', 'paid'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => patch({ transferKind: k })}
                aria-pressed={draft.transferKind === k}
                className={`min-h-[44px] rounded-[9px] border text-[12.5px] font-bold ${
                  draft.transferKind === k
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {k === 'free' ? '무상 양도' : '유상 양도'}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {/* 금액 */}
      <section className="card card-pad">
        <h3 className="h-sec">금액</h3>
        {fields.length === 0 ? (
          <p className="sub mt-1.5">무상·유상을 먼저 선택해 주시길 바랍니다.</p>
        ) : (
          <div className="mt-2 space-y-2.5">
            {fields.map((f) => (
              <label key={f.key} className="block">
                <span className="mb-1 flex items-baseline gap-1 text-[11.5px] font-semibold text-slate-600">
                  <span
                    className={
                      f.direction === 'in'
                        ? 'text-green-700'
                        : f.direction === 'out'
                          ? 'text-red-600'
                          : f.direction === 'held'
                            ? 'text-amber-700'
                            : 'text-blue-600'
                    }
                  >
                    {f.direction === 'in' ? 'IN' : f.direction === 'out' ? 'OUT' : f.direction === 'held' ? 'HOLD' : 'BACK'}
                  </span>
                  {f.label}
                  {f.required ? <span className="text-red-500">*</span> : null}
                </span>
                <MoneyInput
                  ariaLabel={f.label}
                  value={draft.money?.[f.key] != null ? String(draft.money?.[f.key]) : ''}
                  onChange={(digits) => patchMoney(f.key, digits)}
                  placeholder="0"
                  className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
                  />
              </label>
            ))}
          </div>
        )}

        {totals ? (
          <div className="mt-2.5 rounded-[8px] bg-slate-50 px-3 py-2.5">
            <Line label="차액" value={formatSignedKrw(totals.net)} strong />
            {realized ? (
              <Line
                label={`구매가 대비 ${realized.label}`}
                value={realized.kind === 'unknown' ? '구매가 미입력' : formatSignedKrw(realized.amount)}
              />
            ) : null}
            {asset?.purchasePrice !== undefined ? (
              <Line label="자산 구매가" value={formatKrw(asset.purchasePrice)} />
            ) : null}
          </div>
        ) : null}
      </section>

      {/* 상대방·인계 */}
      <section className="card card-pad">
        <h3 className="h-sec">상대방 · 인계</h3>
        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">{spec.recipientLabel}{spec.requires.recipient ? ' · 필수' : ' · 선택'}</span>
          <input
            value={draft.recipientName ?? ''}
            onChange={(e) => patch({ recipientName: e.target.value })}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">경로</span>
          <input
            value={draft.channel ?? ''}
            onChange={(e) => patch({ channel: e.target.value })}
            placeholder={spec.channelExamples[0]}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">인계 방법</span>
          <SegSelect
            value={draft.pickupMethod ?? 'none'}
            onChange={(e) => patch({ pickupMethod: e.target.value as DisposalPickupMethod })}
            className="w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[15px]"
          >
            {spec.pickupOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SegSelect>
        </label>

        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">날짜</span>
          <input
            type="date"
            value={draft.scheduledAt ?? ''}
            onChange={(e) => patch({ scheduledAt: e.target.value })}
            className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
          />
        </label>
      </section>

      {/* 상태·증빙 종류 */}
      <section className="card card-pad">
        <h3 className="h-sec">상태 · 증빙</h3>

        <div className="mt-2">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">상태 점수</span>
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => patch({ conditionScore: n })}
                aria-pressed={draft.conditionScore === n}
                className={`min-h-[38px] rounded-[8px] border text-[13px] font-bold ${
                  draft.conditionScore === n
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <label className="mt-2.5 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">증빙 종류</span>
          <SegSelect
            value={draft.proofType ?? ''}
            onChange={(e) => patch({ proofType: (e.target.value || undefined) as DisposalProofType })}
            className="w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[15px]"
          >
            <option value="">지정 안 함</option>
            {spec.proofOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SegSelect>
        </label>

        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">증빙 메모</span>
          <input
            value={draft.proofNote ?? ''}
            onChange={(e) => patch({ proofNote: e.target.value })}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">메모</span>
          <textarea
            value={draft.memo ?? ''}
            onChange={(e) => patch({ memo: e.target.value })}
            rows={3}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        <p className="sub-2 mt-2 border-t border-slate-200 pt-2">
          사진은 기록 화면에서 추가·삭제할 수 있습니다. 이 화면에서는 종류와 메모만 고칩니다.
        </p>
      </section>

      {errors.length > 0 ? (
        <ul role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3 text-[11.5px] leading-5 text-red-700">
          {errors.map((e) => (
            <li key={e}>• {e}</li>
          ))}
        </ul>
      ) : null}

      {notice ? <p className="rounded-[8px] bg-slate-100 px-3 py-2 text-[11.5px] text-slate-600">{notice}</p> : null}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => router.push(`/disposals/view/?id=${encodeURIComponent(draft.id)}`)}
          className="min-h-[50px] flex-1 rounded-[9px] border border-slate-300 bg-white text-[13.5px] font-semibold text-slate-700"
        >
          취소
        </button>
        <button type="button" onClick={save} className="btn-primary flex-[2]">
          저장
        </button>
      </div>

      {original.editHistory && original.editHistory.length > 0 ? (
        <section className="card card-pad">
          <h3 className="h-sec">수정 이력</h3>
          <ol className="mt-1.5 space-y-2">
            {[...original.editHistory].reverse().map((h) => (
              <li key={h.at + h.changes.join('')} className="border-t border-slate-100 pt-1.5 first:border-0 first:pt-0">
                <p className="num sub-2">{h.at.slice(0, 16).replace('T', ' ')}</p>
                <p className="text-[11.5px] leading-5 text-slate-700">{h.changes.join(' · ')}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </main>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between py-0.5">
      <span className="text-[11.5px] text-slate-500">{label}</span>
      <span className={`num text-[12px] ${strong ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-700'}`}>
        {value}
      </span>
    </div>
  );
}

export default function DisposalEditPage() {
  return (
    <Suspense fallback={<p className="sub">불러오는 중입니다.</p>}>
      <Editor />
    </Suspense>
  );
}
