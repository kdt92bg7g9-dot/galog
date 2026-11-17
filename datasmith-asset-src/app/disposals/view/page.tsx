'use client';
import { confirmTwice } from '@/lib/confirmTwice';
import MoneyInput from '@/components/MoneyInput';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Asset, DisposalCase, DisposalPickupMethod, DisposalProofType } from '@/lib/types';
import {
  commitRecords, currentScope, loadDisposals, loadTransactions,
  findDisposal,
  loadAssets,
  removeDisposal,
  removeTransactionByDisposal,
  upsertAsset,
  upsertDisposal,
  upsertTransaction,
} from '@/lib/storage';
import {
  buildListingDraft,
  buildTransaction,
  canComplete,
  expectedVsActual,
  getMethod,
  missingForStage,
  moneyFieldsFor,
  moneyTotals,
  nextStage,
  outcomeStatus,
  prevStage,
  progress,
  realizedOutcome,
  stageLabel,
} from '@/lib/disposal';
import type { MoneyKey } from '@/lib/disposal';
import { formatKrw, formatSignedKrw } from '@/lib/format';
import { CATEGORY_META, STATUS_META } from '@/lib/categories';
import { checklistFor, hasCategoryChecklist } from '@/lib/disposalChecklist';
import { deleteEvidenceForDisposal } from '@/lib/photos';
import { wasEdited } from '@/lib/disposalEdit';
import EvidencePhotos from '@/components/EvidencePhotos';
import DailyCostPanel from '@/components/DailyCostPanel';
import {buildTransaction as dailyTransaction} from '@/lib/disposal';
import {todayString} from '@/lib/depreciation';
import {computeUsageCost} from '@/lib/usageCost';
import ListingComposer from '@/components/ListingComposer';
import TransferPanel from '@/components/TransferPanel';
import SegSelect from '@/components/SegSelect';

function Wizard() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  const router = useRouter();
  const [d, setD] = useState<DisposalCase | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [checklistTick, setChecklistTick] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const found = findDisposal(id);
    setD(found);
    if (found) setAsset(loadAssets().find((a) => a.id === found.assetId) ?? null);
    setReady(true);
  }, [id]);
  useRemoteRefresh(()=>{
    const found = findDisposal(id);
    setD(found);
    if (found) setAsset(loadAssets().find((a) => a.id === found.assetId) ?? null);
    setReady(true);
  });

  const spec = useMemo(() => (d ? getMethod(d.method) : null), [d]);
  // 확인 목록은 자산 종류(카테고리)에 맞춰 바뀝니다. 카테고리를 모르면 일반 목록을 씁니다.
  const checklist = useMemo(
    () => (d ? checklistFor(d.method, asset?.category) : []),
    [d, asset],
  );
  const categorySpecific = useMemo(
    () => (d ? hasCategoryChecklist(d.method, asset?.category) : false),
    [d, asset],
  );
  const fields = useMemo(() => (d && spec ? moneyFieldsFor(spec, d) : []), [d, spec]);
  const totals = useMemo(() => (d ? moneyTotals(d) : null), [d]);
  const realized = useMemo(() => (d && spec ? realizedOutcome(spec, d, asset?.purchasePrice) : null), [d, spec, asset]);

  if (!ready) return <p className="text-[13px] text-slate-500">불러오는 중입니다.</p>;
  if (!d || !spec) {
    return (
      <main className="space-y-3">
        <p className="card px-4 py-6 text-center text-[13px] text-slate-600">
          처분 기록을 찾을 수 없습니다.
        </p>
        <Link prefetch={false} href="/disposals/" className="block text-center text-[13px] font-semibold text-blue-600">
          처분 목록으로
        </Link>
      </main>
    );
  }

  const patch = (next: Partial<DisposalCase>) => {
    const merged: DisposalCase = { ...d, ...next, updatedAt: new Date().toISOString() };
    if(!upsertDisposal(merged).saved){setErrors(['저장하지 못했습니다. 입력 내용은 보관되어 있으니 저장 공간을 확인해 주시길 바랍니다.']);return;}
    setD(merged);setErrors([]);
  };

  const patchMoney = (key: MoneyKey, raw: string) => {
    const value = raw.trim() === '' ? undefined : Number(raw.replace(/,/g, ''));
    const merged: DisposalCase = {
      ...d,
      money: { ...(d.money ?? {}), [key]: value },
      updatedAt: new Date().toISOString(),
    };
    if(!upsertDisposal(merged).saved){setErrors(['저장하지 못했습니다. 입력 내용은 보관되어 있으니 저장 공간을 확인해 주시길 바랍니다.']);return;}
    setD(merged);setErrors([]);
  };

  const bar = progress(spec, d.stage);

  function goNext() {
    if (!d || !spec) return;
    const missing = missingForStage(spec, d);
    if (missing.length > 0) {
      setErrors(missing);
      return;
    }
    patch({ stage: nextStage(spec, d.stage) });
  }

  function goPrev() {
    if (!d || !spec) return;
    patch({ stage: prevStage(spec, d.stage) });
  }

  function finish() {
    if (!d || !spec) return;
    const check = canComplete(spec, d);
    if (!check.ok) {
      setErrors(check.missing);
      return;
    }
    if(asset&&d.recoveredAt&&(d.method==='sell'||d.method==='private_transfer'&&d.transferKind==='paid')){const c=computeUsageCost({purchasePrice:asset.purchasePrice,purchaseDate:asset.purchaseDate,salePrice:d.money?.incomeActual,recoveredAt:d.recoveredAt});if(!c.ok&&['date_order','future_date'].includes(c.code)){setErrors([c.message]);return;}}
    const now = new Date().toISOString();
    const newStatus = outcomeStatus(spec, d);

    if(!asset){setErrors(['자산이 없어 완료할 수 없습니다. 먼저 자산을 확인해 주시길 바랍니다.']);return;}
    const completed={...d,stage:'complete' as const,completedAt:now,approvedByUser:true,approvedAt:now};
    const transaction=buildTransaction(completed,asset,now);
    const updated={...asset,status:spec.key==='lend'?'lent' as const:newStatus,updatedAt:now,updatedBy:currentScope()??''};
    const ok=commitRecords({assets:loadAssets().map(a=>a.id===asset.id?updated:a),disposals:loadDisposals().map(x=>x.id===d.id?completed:x),tx:[...loadTransactions().filter(x=>x.disposalId!==d.id),transaction]});
    if(!ok){setErrors(['완료 기록을 저장하지 못했습니다. 다시 시도해 주시길 바랍니다.']);return;}
    setAsset(updated);setD(completed);setErrors([]);
  }

  async function onDelete() {
    if(!d)return;
    if(!window.confirm('이 처분 기록·장부·첨부 사진을 삭제합니다. 계정과 다른 기기에도 반영됩니다. 자산의 실제 보유 상태는 자동으로 되돌리지 않으므로 자산 수정에서 확인해 주시길 바랍니다. 계속하시겠습니까?'))return;
    if(!confirmTwice('이 처분 기록·장부·첨부 사진'))return;
    const uid=currentScope();try{
     await deleteEvidenceForDisposal(d.id);if(!uid||currentScope()!==uid)throw new Error('계정이 바뀌어 중단했습니다.');
     if(!commitRecords({disposals:loadDisposals().filter(x=>x.id!==d.id),tx:loadTransactions().filter(x=>x.disposalId!==d.id)}))throw new Error('기록을 삭제하지 못했습니다. 다시 시도해 주시길 바랍니다.');
     router.push('/disposals/');
    }catch(e){setErrors([e instanceof Error?e.message:'삭제하지 못했습니다. 다시 시도해 주시길 바랍니다.']);}
  }

  const done = d.stage === 'complete';
  const isPaidTransfer = spec.key === 'private_transfer' && d.transferKind === 'paid';

  return (
    <main className="space-y-4">
      <div className="flex items-center justify-between">
        <Link prefetch={false}
          href={asset ? `/assets/view/?id=${encodeURIComponent(asset.id)}` : '/disposals/'}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600"
        >
          ←
        </Link>
        <div className="flex gap-1.5">
          <Link prefetch={false} href={`/disposals/edit/?id=${encodeURIComponent(d.id)}`} className="btn-ghost">
            수정
          </Link>
          <button
            type="button"
            onClick={() => void onDelete()}
            className="flex min-h-[38px] items-center rounded-[9px] border border-red-200 bg-white px-3 text-[12.5px] font-bold text-red-600"
          >
            삭제
          </button>
        </div>
      </div>

      <section className="card card-pad">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-blue-600">
              {spec.emoji} {spec.label}
              {spec.key === 'private_transfer' && d.transferKind
                ? ` · ${d.transferKind === 'paid' ? '유상 양도' : '무상 양도'}`
                : ''}
            </p>
            <h2 className="mt-0.5 text-[16px] font-extrabold leading-6">{asset?.name ?? '(삭제된 자산)'}</h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            {bar.current}/{bar.total}
          </span>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-blue-600" style={{ width: `${bar.percent}%` }} />
        </div>
        <p className="mt-2 text-[12px] text-slate-500">
          현재 단계: <strong className="text-slate-700">{stageLabel(spec, d.stage)}</strong>
        </p>
      </section>

      {done&&asset&&(d.method==='sell'||d.method==='private_transfer'&&d.transferKind==='paid')?<DailyCostPanel asset={asset} transactions={[dailyTransaction(d,asset,d.completedAt)]}/>:null}
      {/* ---------- 상태 확인 ---------- */}
      {d.stage === 'condition' ? (
        <section className="space-y-4">
          <div className="card card-pad">
            <h3 className="h-sec">현재 상태 점수</h3>
            <p className="mt-1 text-[12px] text-slate-500">1점(많이 낡음) ~ 10점(거의 새것)</p>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => patch({ conditionScore: n })}
                  aria-pressed={d.conditionScore === n}
                  className={`min-h-[44px] rounded-[9px] border text-[13.5px] font-bold ${
                    d.conditionScore === n
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <label className="mt-4 block">
              <span className="mb-1.5 block text-[12px] font-medium text-slate-600">상태 설명 (직접 확인한 내용만)</span>
              <textarea
                value={d.conditionNotes ?? ''}
                onChange={(e) => patch({ conditionNotes: e.target.value })}
                rows={3}
                placeholder="예: 외관에 생활 흠집이 있고, 배터리는 확인하지 않았습니다."
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
              />
            </label>
            <p className="mt-2 rounded-[9px] bg-amber-50 p-3 text-[11px] leading-5 text-amber-800">
              확인하지 않은 기능(배터리·카메라 등)은 쓰지 마시길 바랍니다. 이후 분쟁의 원인이 됩니다.
            </p>
          </div>

          <div className="card card-pad">
            <h3 className="h-sec">확인 목록</h3>
            <p className="sub mt-1">
              {asset && categorySpecific
                ? `${asset.name} · ${CATEGORY_META[asset.category].label} 기준`
                : '자산 종류를 알 수 없어 일반 항목으로 보여 줍니다.'}
            </p>
            <ul className="mt-2 space-y-1.5">
              {checklist.map((item, i) => (
                <li key={item}>
                  <label className="flex items-start gap-2 text-[12px] leading-5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(checklistTick[i])}
                      onChange={(e) => setChecklistTick((p) => ({ ...p, [i]: e.target.checked }))}
                      className="mt-0.5 h-5 w-5 accent-blue-600"
                    />
                    <span>{item}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-slate-400">
              확인은 참고용이며, 확인하지 않아도 저장은 됩니다. 필요 없는 항목은 그대로 두시길 바랍니다.
            </p>
          </div>
        </section>
      ) : null}

      {/* ---------- 금액·인계 조건 ---------- */}
      {d.stage === 'terms' ? (
        <section className="space-y-4">
          {/* 무상 / 유상 선택 */}
          {spec.requires.transferKind ? (
            <div className="card card-pad">
              <h3 className="h-sec">무상입니까, 유상입니까?</h3>
              <p className="sub mt-1">
                무상 양도는 대금을 받지 않고, 유상 양도는 받은 금액을 기록합니다. 선택에 따라 작성할 항목이 달라집니다.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => patch({ transferKind: 'free' })}
                  aria-pressed={d.transferKind === 'free'}
                  className={`min-h-[56px] rounded-[9px] border text-[13px] font-bold ${
                    d.transferKind === 'free'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  무상 양도
                  <span className="mt-0.5 block text-[11px] font-normal">돈을 받지 않음</span>
                </button>
                <button
                  type="button"
                  onClick={() => patch({ transferKind: 'paid' })}
                  aria-pressed={d.transferKind === 'paid'}
                  className={`min-h-[56px] rounded-[9px] border text-[13px] font-bold ${
                    d.transferKind === 'paid'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  유상 양도
                  <span className="mt-0.5 block text-[11px] font-normal">받은 금액 기록</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* 금액 */}
          <div className="card card-pad">
            <h3 className="h-sec">금액</h3>
            <p className="sub mt-1">{spec.moneyLabel}</p>

            {fields.length === 0 ? (
              <p className="mt-3 rounded-[8px] bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-600">
                위에서 무상·유상을 먼저 선택해 주시길 바랍니다.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {fields.map((f) => {
                  const tone =
                    f.direction === 'in'
                      ? 'text-green-700'
                      : f.direction === 'out'
                        ? 'text-red-600'
                        : f.direction === 'held'
                          ? 'text-amber-700'
                          : 'text-blue-700';
                  return (
                    <label key={f.key} className="block">
                      <span className="mb-1.5 flex items-center gap-1 text-[12px] font-medium text-slate-600">
                        <span className={tone}>
                          {f.direction === 'in' ? 'IN' : f.direction === 'out' ? 'OUT' : f.direction === 'held' ? 'HOLD' : 'BACK'}
                        </span>
                        {f.label}
                        {f.required ? <span className="text-red-500">*</span> : <span className="text-[11px] text-slate-400">선택</span>}
                      </span>
                      <MoneyInput
                        ariaLabel={f.label}
                        value={d.money?.[f.key] != null ? String(d.money?.[f.key]) : ''}
                        onChange={(digits) => patchMoney(f.key, digits)}
                        placeholder="0"
                        className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
                        />
                      {f.help ? <span className="mt-2 block text-[11px] leading-4 text-slate-400">{f.help}</span> : null}
                    </label>
                  );
                })}
              </div>
            )}

            {totals && fields.length > 0 ? (
              <dl className="mt-4 space-y-1.5 rounded-[8px] bg-slate-50 px-3 py-2.5 text-[12px]">
                {totals.income > 0 ? (
                  <Row label="수입" value={formatKrw(totals.income)} tone="text-green-700" />
                ) : null}
                {totals.cost > 0 ? <Row label="지출한 금액" value={formatKrw(totals.cost)} tone="text-red-600" /> : null}
                {totals.deposit > 0 ? (
                  <Row label="보증금" value={formatKrw(totals.deposit)} tone="text-amber-700" />
                ) : null}
                {totals.refund > 0 ? (
                  <Row label="환불금" value={formatKrw(totals.refund)} tone="text-blue-700" />
                ) : null}
                <Row label="차액" value={formatSignedKrw(totals.net)} tone="font-bold text-slate-900" />
                {(totals.deposit > 0 || totals.refund > 0) ? (
                  <Row label="실제 손에 있는 현금" value={formatKrw(totals.cashOnHand)} tone="text-slate-700" />
                ) : null}
              </dl>
            ) : null}
          </div>

          {(d.method==='sell'||d.method==='private_transfer'&&d.transferKind==='paid')?<label className="mt-3 block"><span className="block text-xs font-semibold">대금 받은 날</span><input aria-label="대금 받은 날" type="date" min={asset?.purchaseDate} max={todayString()} className="w-full border rounded-lg p-2 mt-1" value={d.recoveredAt??''} onChange={e=>patch({recoveredAt:e.target.value||undefined})}/><span className="sub-2 block mt-1">실제로 돈을 받은 날짜입니다. 일일 사용 비용 계산에 씁니다. 미입력 시 임의로 추정하지 않습니다.</span></label>:null}
          {/* 상대방·경로 */}
          <div className="card card-pad">
            <h3 className="h-sec">상대방·경로</h3>
            <label className="mt-3 block">
              <span className="mb-1.5 block text-[12px] font-medium text-slate-600">
                {spec.recipientLabel}{spec.requires.recipient ? <span className="text-red-500"> *</span> : <span className="sub-2"> · 선택</span>}
              </span>
              <input
                value={d.recipientName ?? ''}
                onChange={(e) => patch({ recipientName: e.target.value })}
                placeholder={spec.recipientType === 'individual' ? '예: 중고거래 구매자 (닉네임)' : '예: OO복지관'}
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
              />
            </label>

            <div className="mt-3">
              <span className="mb-1.5 block text-[12px] font-medium text-slate-600">경로 (선택)</span>
              <div className="flex flex-wrap gap-2">
                {spec.channelExamples.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => patch({ channel: c })}
                    aria-pressed={d.channel === c}
                    className={`min-h-[40px] rounded-full border px-3 text-[12px] font-medium ${
                      d.channel === c ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <label className="mt-3 block">
              <span className="mb-1.5 block text-[12px] font-medium text-slate-600">인계 방법</span>
              <SegSelect
                value={d.pickupMethod ?? 'none'}
                onChange={(e) => patch({ pickupMethod: e.target.value as DisposalPickupMethod })}
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
              >
                {spec.pickupOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SegSelect>
            </label>

            {spec.requires.schedule ? (
              <label className="mt-3 block">
                <span className="mb-1.5 block text-[12px] font-medium text-slate-600">
                  날짜 <span className="text-red-500">*</span>
                </span>
                <input
                  type="date"
                  value={d.scheduledAt ?? ''}
                  onChange={(e) => patch({ scheduledAt: e.target.value })}
                  className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
                />
              </label>
            ) : null}
          </div>

          {spec.requires.listing ? (
            <ListingComposer record={d} asset={asset ?? undefined} onChange={(patchObj) => patch(patchObj)} />
          ) : null}

          {spec.requires.newAsset ? (
            <div className="card card-pad">
              <h3 className="h-sec">새로 구매한 자산</h3>
              <p className="mt-1 text-[12px] leading-5 text-slate-600">
                보상판매로 받은 새 제품은 자산으로 따로 등록해야 전체 자산이 맞습니다.
              </p>
              <Link prefetch={false}
                href="/assets/new/"
                className="mt-3 flex min-h-[44px] items-center justify-center rounded-[9px] border border-blue-200 bg-blue-50 text-[13px] font-bold text-blue-700"
              >
                새 자산 등록하기
              </Link>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ---------- 증빙 ---------- */}
      {d.stage === 'document' ? (
        <section className="space-y-4">
          <div className="card card-pad">
            <h3 className="h-sec">증빙·서류</h3>
            <p className="mt-1 text-[12px] text-slate-500">
              나중에 &ldquo;이 자산을 어떻게 내보냈는지&rdquo; 확인할 수 있게 남겨 두시길 바랍니다.
            </p>
            <div className="mt-3 space-y-2">
              {spec.proofOptions.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => patch({ proofType: o.value as DisposalProofType })}
                  aria-pressed={d.proofType === o.value}
                  className={`flex min-h-[48px] w-full items-center rounded-[9px] border px-3 text-left text-[13px] font-medium ${
                    d.proofType === o.value
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <label className="mt-3 block">
              <span className="mb-1.5 block text-[12px] font-medium text-slate-600">메모 (선택)</span>
              <input
                value={d.proofNote ?? ''}
                onChange={(e) => patch({ proofNote: e.target.value })}
                placeholder="예: 기부금영수증 발급 예정"
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
              />
            </label>
          </div>

          {spec.taxNote ? (
            <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-3.5 text-[11px] leading-5 text-amber-800">
              {spec.taxNote}
            </p>
          ) : null}

          <div className="card card-pad">
            <h3 className="h-sec">주의할 점</h3>
            <ul className="mt-2 space-y-1.5 text-[12px] leading-5 text-slate-600">
              {spec.cautions.map((c) => (
                <li key={c}>• {c}</li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* ---------- 최종 확인 ---------- */}
      {d.stage === 'approve' && totals && realized ? (
        <section className="space-y-4">
          <div className="card card-pad">
            <h3 className="h-sec">이렇게 기록됩니다</h3>
            <dl className="mt-3 space-y-2 text-[13px]">
              <Row label="자산" value={asset?.name ?? '-'} />
              <Row label="방법" value={`${spec.emoji} ${spec.label}${isPaidTransfer ? ' (유상)' : ''}`} />
              {d.recipientName ? <Row label={spec.recipientLabel} value={d.recipientName} /> : null}
              {d.channel ? <Row label="경로" value={d.channel} /> : null}
              {totals.income > 0 ? <Row label="수입" value={formatKrw(totals.income)} /> : null}
              {totals.cost > 0 ? <Row label="지출한 금액" value={formatKrw(totals.cost)} /> : null}
              {totals.deposit > 0 ? <Row label="보증금" value={formatKrw(totals.deposit)} /> : null}
              {totals.refund > 0 ? <Row label="환불금" value={formatKrw(totals.refund)} /> : null}
              <Row label="차액" value={formatSignedKrw(totals.net)} />
              {d.pickupMethod ? (
                <Row label="인계 방법" value={spec.pickupOptions.find((o) => o.value === d.pickupMethod)?.label ?? '-'} />
              ) : null}
              {d.scheduledAt ? <Row label="날짜" value={d.scheduledAt} /> : null}
              {d.conditionScore !== undefined ? <Row label="상태 점수" value={`${d.conditionScore}/10`} /> : null}
              {d.proofType ? (
                <Row label="증빙" value={spec.proofOptions.find((o) => o.value === d.proofType)?.label ?? '-'} />
              ) : null}
              <Row
                label="완료 후 자산 상태"
                value={`${STATUS_META[outcomeStatus(spec, d) as keyof typeof STATUS_META]?.emoji ?? ''} ${
                  STATUS_META[outcomeStatus(spec, d) as keyof typeof STATUS_META]?.label ?? '-'
                }`}
              />
            </dl>
          </div>

          {/* 손익 */}
          <div
            className={`rounded-[10px] border p-4 ${
              realized.kind === 'gain'
                ? 'border-green-200 bg-green-50'
                : realized.kind === 'loss'
                  ? 'border-red-200 bg-red-50'
                  : 'border-slate-200 bg-white'
            }`}
          >
            <h3 className="h-sec">구매가와 비교</h3>
            <p className="mt-1 text-[11px] text-slate-500">
              구매가 {asset?.purchasePrice !== undefined ? formatKrw(asset.purchasePrice) : '미입력'}
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-[12px] font-medium text-slate-600">{realized.label}</span>
              <span
                className={`text-[16.5px] font-extrabold ${
                  realized.kind === 'gain'
                    ? 'text-green-700'
                    : realized.kind === 'loss'
                      ? 'text-red-600'
                      : 'text-slate-700'
                }`}
              >
                {realized.kind === 'unknown' ? '-' : formatSignedKrw(realized.amount)}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">{realized.explain}</p>
          </div>

          {/* 예상 vs 실제 */}
          {expectedVsActual(d, 'income') || expectedVsActual(d, 'cost') ? (
            <div className="card card-pad">
              <h3 className="h-sec">예상과 실제</h3>
              <dl className="mt-2 space-y-1.5 text-[12px]">
                {(() => {
                  const inc = expectedVsActual(d, 'income');
                  return inc && inc.diff !== undefined ? (
                    <Row
                      label="금액 (예상 → 실제)"
                      value={`${formatKrw(inc.expected)} → ${formatKrw(inc.actual)} (${formatSignedKrw(inc.diff)})`}
                    />
                  ) : null;
                })()}
                {(() => {
                  const c = expectedVsActual(d, 'cost');
                  return c && c.diff !== undefined ? (
                    <Row
                      label="비용 (예상 → 실제)"
                      value={`${formatKrw(c.expected)} → ${formatKrw(c.actual)} (${formatSignedKrw(c.diff)})`}
                    />
                  ) : null;
                })()}
              </dl>
            </div>
          ) : null}

          {spec.key === 'recycle' ? (
            <label className="flex items-start gap-2 card card-pad text-[12px] leading-5 text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(d.keepInstead)}
                onChange={(e) => patch({ keepInstead: e.target.checked })}
                className="mt-0.5 h-5 w-5 accent-blue-600"
              />
              <span>
                수리 후 사용 <strong>계속 보유</strong>하겠습니다 (팔지 않고 보유)
              </span>
            </label>
          ) : null}

          <label className="flex items-start gap-2 rounded-[10px] border border-blue-200 bg-blue-50 px-3.5 py-3.5 text-[12px] leading-5 text-blue-900">
            <input
              type="checkbox"
              checked={d.approvedByUser}
              onChange={(e) => patch({ approvedByUser: e.target.checked })}
              className="mt-0.5 h-5 w-5 accent-blue-600"
            />
            <span>위 내용을 직접 확인했고, 이대로 기록하는 데 동의합니다.</span>
          </label>

          {spec.key === 'lend' ? (
            <p className="rounded-[8px] bg-slate-50 px-3 py-2.5 text-[11px] leading-5 text-slate-600">
              대여는 처분이 아닙니다. 완료하면 자산이 &ldquo;대여 중&rdquo;으로 바뀌고 목록에 그대로 남습니다.
              {totals.deposit > 0 ? ' 보증금은 돌려줄 돈으로 따로 기록됩니다.' : ''}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* ---------- 완료 ---------- */}
      {done && totals && realized ? (
        <section className="space-y-3 rounded-[10px] border border-green-200 bg-green-50 px-4 py-4">
          <div className="text-center">
            <p className="text-2xl">✓</p>
            <h3 className="mt-1 text-[15px] font-extrabold text-green-900">기록을 마쳤습니다</h3>
            <p className="mt-1 text-[12px] leading-5 text-green-800">
              {asset?.name ?? '자산'}은(는) &ldquo;{STATUS_META[asset?.status ?? 'other']?.label ?? '-'}&rdquo; 상태가 됐습니다.
            </p>
          </div>
          <dl className="rounded-[9px] bg-white/70 p-3 text-[12px]">
            {totals.income > 0 ? <Row label="수입" value={formatKrw(totals.income)} /> : null}
            {totals.cost > 0 ? <Row label="지출한 금액" value={formatKrw(totals.cost)} /> : null}
            {totals.deposit > 0 ? <Row label="보증금" value={formatKrw(totals.deposit)} /> : null}
            {totals.refund > 0 ? <Row label="환불금" value={formatKrw(totals.refund)} /> : null}
            <Row label="차액" value={formatSignedKrw(totals.net)} />
            <Row
              label={`구매가 대비 ${realized.label}`}
              value={realized.kind === 'unknown' ? '구매가 미입력' : formatSignedKrw(realized.amount)}
            />
          </dl>
          <div className="flex gap-2">
            <Link prefetch={false}
              href={`/disposals/edit/?id=${encodeURIComponent(d.id)}`}
              className="flex min-h-[46px] flex-1 items-center justify-center rounded-[9px] border border-green-300 bg-white text-[13px] font-bold text-green-900"
            >
              내용 수정
            </Link>
            <Link prefetch={false}
              href="/disposals/"
              className="flex min-h-[46px] flex-1 items-center justify-center rounded-[9px] bg-green-700 text-[13px] font-bold text-white"
            >
              기록 보기
            </Link>
          </div>
          {wasEdited(d) ? (
            <p className="num text-center text-[11px] text-green-800">수정 {d.editCount}회 · 최근 {d.editedAt?.slice(0, 16).replace('T', ' ')}</p>
          ) : null}
        </section>
      ) : null}

      {/* 처분을 마친 뒤: 같은 앱을 쓰는 사람에게 자산 정보를 넘길 수 있습니다. */}
      {done ? <TransferPanel asset={asset} method={d.method} recordId={d.assetId} /> : null}

      {/* 증빙 사진: 작성 중에도, 완료 후에도 첨부·삭제할 수 있습니다. */}
      {d.stage === 'document' || done ? <EvidencePhotos disposalId={d.id} assetId={d.assetId} /> : null}

      {errors.length > 0 ? (
        <ul role="alert" className="space-y-1 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3.5 text-[12px] leading-5 text-red-700">
          {errors.map((e) => (
            <li key={e}>• {e}</li>
          ))}
        </ul>
      ) : null}

      {!done ? (
        <div className="flex gap-2">
          {d.stage !== 'condition' ? (
            <button
              type="button"
              onClick={goPrev}
              className="min-h-[52px] flex-1 rounded-[9px] border border-slate-300 bg-white text-[15px] font-semibold text-slate-700"
            >
              이전
            </button>
          ) : null}
          {d.stage === 'approve' ? (
            <button
              type="button"
              onClick={finish}
              className="min-h-[52px] flex-[2] rounded-[10px] bg-blue-700 text-[15px] font-bold text-white active:bg-blue-700"
            >
              최종 확인 · 완료
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              className="min-h-[52px] flex-[2] rounded-[10px] bg-blue-700 text-[15px] font-bold text-white active:bg-blue-700"
            >
              다음
            </button>
          )}
        </div>
      ) : null}
    </main>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className={`text-right font-semibold ${tone ?? 'text-slate-800'}`}>{value}</dd>
    </div>
  );
}

export default function DisposalWizardPage() {
  return (
    <Suspense fallback={<p className="text-[13px] text-slate-500">불러오는 중입니다.</p>}>
      <Wizard />
    </Suspense>
  );
}
