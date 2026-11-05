'use client';
import {useSessionDraft} from '@/lib/sessionDraft';
import {currentScope} from '@/lib/storage';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Asset, AssetCategoryKey, AssetStatus } from '@/lib/types';
import { CATEGORY_KEYS, CATEGORY_META, STATUS_KEYS, STATUS_META, NON_DEPRECIATING_CATEGORIES, normalizeCategory } from '@/lib/categories';
import { readReceiptFromImage, shrinkImageForOcr } from '@/lib/receiptOcr';
import { computeDepreciation, todayString, parseDateStrict } from '@/lib/depreciation';
import { formatKrw } from '@/lib/format';
import { newId, upsertAsset, loadWorkspace, loadAssets, loadPrefs } from '@/lib/storage';
import { categoryProfile } from '@/lib/categoryFields';
import MoneyInput from '@/components/MoneyInput';
import {
  BILLING_CYCLES,
  CASH_KINDS,
  DEFAULT_BILLING_CYCLE,
  DEFAULT_LOAN_REPAYMENT,
  LOAN_REPAYMENTS,
  FIXED_COST_PRESETS,
  loanPlan,
  monthlyAmountForCycle,
} from '@/lib/fixedCost';
import type { BillingCycle, CashKind, LoanRepaymentKey } from '@/lib/types';

type FormState = {
  name: string;
  category: AssetCategoryKey;
  brand: string;
  model: string;
  purchaseDate: string;
  useStartDate: string;
  purchasePrice: string;
  residualValue: string;
  usefulLifeYears: string;
  status: AssetStatus;
  quantity: string;
  location: string;
  memo: string;
  warrantyEndDate:string;
  purchaseVendor:string;
  // 구독
  billingCycle: BillingCycle;
  billingDay: string;
  // 대출 · 예금
  annualRate: string;
  loanTermMonths: string;
  loanRepayment: LoanRepaymentKey;
  // 현금·예금
  cashKind: CashKind | '';
};

function toForm(asset?: Asset): FormState {
  return {
    name: asset?.name ?? '',
    category: asset?.category ?? 'electronics',
    brand: asset?.brand ?? '',
    model: asset?.model ?? '',
    purchaseDate: asset?.purchaseDate ?? '',
    useStartDate: asset?.useStartDate ?? '',
    purchasePrice: asset?.purchasePrice != null ? String(asset.purchasePrice) : '',
    residualValue: asset?.residualValue != null ? String(asset.residualValue) : '0',
    usefulLifeYears: asset?.usefulLifeYears != null ? String(asset.usefulLifeYears) : '5',
    status: asset?.status ?? 'in_use',
    quantity: asset?.quantity != null ? String(asset.quantity) : '1',
    location: asset?.location ?? '',
    memo: asset?.memo ?? '',
    warrantyEndDate:asset?.warrantyEndDate??'',
    purchaseVendor:asset?.purchaseVendor??'',
    billingCycle: asset?.billingCycle ?? DEFAULT_BILLING_CYCLE,
    billingDay: asset?.billingDay != null ? String(asset.billingDay) : '',
    annualRate: asset?.annualRate != null ? String(asset.annualRate) : '',
    loanTermMonths: asset?.loanTermMonths != null ? String(asset.loanTermMonths) : '',
    loanRepayment: asset?.loanRepayment ?? DEFAULT_LOAN_REPAYMENT,
    cashKind: asset?.cashKind ?? '',
  };
}

const num = (v: string): number | null => {
  if (v.trim() === '') return null;
  const n = Number(v.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

export default function AssetForm({ asset }: { asset?: Asset }) {
  const router = useRouter();
  const [form, setForm,clearDraft] = useSessionDraft<FormState>(`asset-form:${asset?.id??'new'}`,toForm(asset));
  const [initialForm]=useState(()=>JSON.stringify(toForm(asset)));
  const [errors, setErrors] = useState<string[]>([]);
  const [savedMessage, setSavedMessage] = useState('');

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // 사진으로 자동 입력 — 읽은 값을 칸에 넣어 드립니다. 사진은 이 기기 안에서만 처리합니다.
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrNote, setOcrNote] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);

  async function onPhotoPicked(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || ocrBusy) return;
    setOcrBusy(true);
    setOcrProgress(0);
    setOcrNote('사진을 준비하는 중입니다.');
    try {
      const dataUrl = await shrinkImageForOcr(file);
      setOcrNote('글자를 읽는 중입니다. 사진에 따라 30초 정도 걸릴 수 있습니다.');
      const { fields } = await readReceiptFromImage(dataUrl, (ratio) => setOcrProgress(ratio));
      const filled: string[] = [];
      if (fields.name) {
        set('name', fields.name);
        filled.push('이름');
      }
      if (fields.price != null) {
        set('purchasePrice', String(fields.price));
        filled.push('가격');
      }
      if (fields.date) {
        set('purchaseDate', fields.date);
        filled.push('구매일');
      }
      if (fields.category) {
        set('category', normalizeCategory(fields.category));
        filled.push('카테고리');
      }
      if (fields.vendor) {
        set('purchaseVendor', fields.vendor);
        filled.push('구매처');
      }
      if (fields.brand) {
        set('brand', fields.brand);
        filled.push('브랜드');
      }
      if (fields.model) {
        set('model', fields.model);
        filled.push('모델명');
      }
      setOcrNote(
        filled.length > 0
          ? `사진에서 ${filled.join('·')}을(를) 읽어 넣었습니다. 잘못 읽은 칸은 직접 수정하십시오.`
          : '사진에서 읽을 수 있는 값이 없습니다. 직접 입력하십시오.',
      );
    } catch {
      setOcrNote('글자를 읽지 못했습니다. 사진을 다시 고르거나 직접 입력하십시오.');
    } finally {
      setOcrBusy(false);
    }
  }

  const noDepreciation = NON_DEPRECIATING_CATEGORIES.includes(form.category);
  // 카테고리에 따라 칸 이름·표시 여부가 달라집니다. (lib/categoryFields.ts 한곳에서 관리)
  const profile = categoryProfile(form.category);
  // '구독'은 '고정비' 안으로 들어갔습니다. 예전 기록도 같은 화면으로 엽니다.
  const isSubscription = form.category === 'fixedcost' || form.category === 'subscription';
  const isLoan = form.category === 'loan';
  const isCash = form.category === 'cash';
  // 카테고리에 따라 같은 칸의 이름이 달라집니다(금액 하나를 서로 다른 뜻으로 쓰기 때문).
  const priceLabel = isSubscription
    ? '결제 금액 (원)'
    : isLoan
      ? '받은 원금 (원)'
      : isCash
        ? '잔액 (원)'
        : '구매 가격 (원)';
  const pricePlaceholder = isSubscription ? '예: 17,000' : isLoan ? '예: 12,000,000' : isCash ? '예: 3,000,000' : '예: 1,990,000';

  // 대출은 원금·이율·기간을 입력하면 매달 납입액을 바로 보여 줍니다.
  const loanPreview = useMemo(() => {
    if (!isLoan) return null;
    return loanPlan({
      principal: num(form.purchasePrice),
      annualRate: num(form.annualRate),
      months: num(form.loanTermMonths),
      method: form.loanRepayment,
    });
  }, [isLoan, form.purchasePrice, form.annualRate, form.loanTermMonths, form.loanRepayment]);

  const subscriptionMonthly = useMemo(
    () => (isSubscription ? monthlyAmountForCycle(num(form.purchasePrice) ?? 0, form.billingCycle) : 0),
    [isSubscription, form.purchasePrice, form.billingCycle],
  );

  const preview = useMemo(() => {
    if (noDepreciation) return null;
    return computeDepreciation({
      purchasePrice: num(form.purchasePrice),
      purchaseDate: form.purchaseDate || null,
      usefulLifeYears: num(form.usefulLifeYears),
      residualValue: num(form.residualValue) ?? 0,
      asOf: todayString(),
    });
  }, [form.purchasePrice, form.purchaseDate, form.usefulLifeYears, form.residualValue, noDepreciation]);

  function validate(): string[] {
    const list: string[] = [];
    if (!form.name.trim()) list.push('자산 이름을 입력하십시오.');
    if (form.useStartDate && !parseDateStrict(form.useStartDate)) list.push('사용 시작일을 올바른 날짜로 입력하십시오.');
    const price = num(form.purchasePrice);
    if (form.purchasePrice.trim() !== '' && (price === null || price < 0)) {
      list.push('구매 가격은 0 이상의 숫자로 입력하십시오.');
    }
    if (profile.showQuantity) {
      const qty = num(form.quantity);
      if (qty === null || qty < 1) list.push('수량은 1 이상이어야 합니다.');
    }
    if (form.purchaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(form.purchaseDate)) {
      list.push('구매일은 2026-01-31 형식으로 입력하십시오.');
    }
    if (!noDepreciation && preview && preview.ok === false && form.purchasePrice.trim() !== '') {
      list.push(preview.message);
    }
    if (form.billingDay.trim() !== '') {
      const day = num(form.billingDay);
      if (day === null || !Number.isInteger(day) || day < 1 || day > 31) {
        list.push('결제일은 1~31 사이의 숫자로 입력하십시오.');
      }
    }
    if (isLoan) {
      if (form.annualRate.trim() !== '') {
        const rate = num(form.annualRate);
        if (rate === null || rate < 0 || rate > 100) list.push('연 이율은 0~100 사이의 숫자로 입력하십시오.');
      }
      if (form.loanTermMonths.trim() !== '') {
        const m = num(form.loanTermMonths);
        if (m === null || !Number.isInteger(m) || m < 1 || m > 600) {
          list.push('상환 기간은 1~600 사이의 개월 수로 입력하십시오.');
        }
      }
    }
    return list;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problems = validate();
    setErrors(problems);
    if (problems.length > 0) {
      setSavedMessage('');
      return;
    }
    const now = new Date().toISOString();
    const ws = loadWorkspace();
    const base: Asset = asset ?? {
      id: newId('asset'),
      workspaceId: ws.id,
      name: '',
      category: 'electronics',
      quantity: 1,
      status: 'in_use',
      isPackage: false,
      createdAt: now,
      updatedAt: now,
      createdBy: currentScope()??'',
      updatedBy: currentScope()??'',
    };
    const record: Asset = {
      ...base,
      name: form.name.trim(),
      category: form.category,
      brand: form.brand.trim() || undefined,
      model: form.model.trim() || undefined,
      purchaseDate: form.purchaseDate || undefined,
      useStartDate: form.useStartDate || undefined,
      purchasePrice: num(form.purchasePrice) ?? undefined,
      residualValue: noDepreciation ? undefined : num(form.residualValue) ?? 0,
      usefulLifeYears: noDepreciation ? undefined : num(form.usefulLifeYears) ?? undefined,
      status: form.status,
      quantity: profile.showQuantity ? num(form.quantity) ?? 1 : 1,
      location: form.location.trim() || undefined,
      memo: form.memo.trim() || undefined,
      warrantyEndDate:form.warrantyEndDate||undefined,
      purchaseVendor:form.purchaseVendor.trim()||undefined,
      // 구독·대출·현금에서만 쓰는 값입니다. 다른 카테고리로 변경하면 삭제하서 섞이지 않게 합니다.
      billingCycle: isSubscription ? form.billingCycle : undefined,
      billingDay: isSubscription ? (num(form.billingDay) ?? undefined) : undefined,
      annualRate: isLoan || isCash ? (num(form.annualRate) ?? undefined) : undefined,
      loanTermMonths: isLoan ? (num(form.loanTermMonths) ?? undefined) : undefined,
      loanRepayment: isLoan ? form.loanRepayment : undefined,
      cashKind: isCash ? form.cashKind || undefined : undefined,
      updatedAt: now,
      updatedBy: currentScope()??'',
    };
    const { saved } = upsertAsset(record);
    if (!saved) {
      setErrors(['저장하지 못했습니다. 아이폰 사파리의 저장 공간이 가득 찼을 수 있습니다.']);
      return;
    }
    clearDraft();
    setSavedMessage('기기에 저장했습니다. 서버 저장 상태는 오른쪽 하단에 일시적으로 표시됩니다.');
    router.push(`/assets/view/?id=${encodeURIComponent(record.id)}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 pb-8" data-unsaved={JSON.stringify(form)!==initialForm?"true":"false"}>
      <section className="space-y-3 card card-pad">
        <h2 className="h-sec">사진으로 자동 입력</h2>
        <p className="sub-2">
          구매 내역·영수증·상품 화면 사진 한 장을 고르면 이름·가격·구매일·카테고리를 읽어 아래 칸에 넣어
          드립니다. 사진은 이 기기 안에서만 읽으며 어디에도 저장하지 않습니다.
        </p>
        <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={onPhotoPicked} />
        <button
          type="button"
          onClick={() => photoRef.current?.click()}
          disabled={ocrBusy}
          className="min-h-[46px] w-full rounded-[9px] border border-slate-300 bg-white text-[13.5px] font-semibold text-slate-700 disabled:opacity-60"
        >
          {ocrBusy ? `글자를 읽는 중… ${Math.round(ocrProgress * 100)}%` : '사진 업로드'}
        </button>
        {ocrNote ? (
          <p role="status" className="sub-2">
            {ocrNote}
          </p>
        ) : null}
      </section>

      {profile.vendorLabel ? (
        <section className="space-y-3 card card-pad">
          <h3 className="h-sec">{profile.showWarranty ? `${profile.vendorLabel} · 보증` : profile.vendorLabel}</h3>
          <Field label={profile.vendorLabel}>
            <input
              aria-label={profile.vendorLabel}
              value={form.purchaseVendor}
              onChange={(e) => set('purchaseVendor', e.target.value)}
              placeholder={profile.vendorPlaceholder}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
            <span className="sub-2">{profile.vendorHelp}</span>
          </Field>
          {profile.showWarranty ? (
            <Field label="보증 종료일">
              <input
                aria-label="보증 종료일"
                type="date"
                value={form.warrantyEndDate}
                onChange={(e) => set('warrantyEndDate', e.target.value)}
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
              />
              <span className="sub-2">입력하면 홈에 보증 종료 30일 전부터 표시됩니다.</span>
            </Field>
          ) : null}
        </section>
      ) : null}
      <section className="space-y-3 card card-pad">
        <h2 className="h-sec">필수 정보</h2>

        <Field label={profile.nameLabel} required>
          <input
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder={profile.namePlaceholder}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            autoComplete="off"
          />
          {isSubscription ? (
            <span className="sub-2">집에서 매달 지출 금액이면 무엇이든 됩니다. 예: 통신비, 전기세, 보험료</span>
          ) : null}
        </Field>

        {isSubscription ? (
          <div>
            <p className="h-cap">자주 쓰는 명목</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {FIXED_COST_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => set('name', preset)}
                  aria-pressed={form.name === preset}
                  className={`rounded-full border px-2.5 py-1 text-[12px] font-semibold ${
                    form.name === preset ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <p className="sub-2 mt-1">목록에 없으면 위 칸에 직접 적으십시오. (예: 관리비, 자동차 보험, 정수기 렌탈)</p>
          </div>
        ) : null}

        <Field label="카테고리">
          <div className="grid grid-cols-2 gap-2">
            {CATEGORY_KEYS.map((key) => {
              const meta = CATEGORY_META[key];
              const active = form.category === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => set('category', key)}
                  aria-pressed={active}
                  className={`flex min-h-[48px] items-center gap-2 rounded-[9px] border px-3 text-[13px] font-medium ${
                    active ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <span aria-hidden>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </Field>

        {/* 수량은 '개수로 세는 자산'에만 씁니다. 대출·현금·고정비는 개수가 없습니다. */}
        {profile.showQuantity ? (
          <Field label="수량">
            <input
              inputMode="numeric"
              value={form.quantity}
              onChange={(e) => set('quantity', e.target.value)}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
          </Field>
        ) : null}
      </section>

      <section className="space-y-3 card card-pad">
        <h2 className="h-sec">
          {isSubscription ? '결제 정보' : isLoan ? '대출 정보' : isCash ? '잔액 정보' : '구매 정보'}{' '}
          <span className="sub-2">나중에 입력 가능</span>
        </h2>

        <Field label={profile.priceLabel}>
          <MoneyInput
            ariaLabel={profile.priceLabel}
            value={form.purchasePrice}
            onChange={(digits) => set('purchasePrice', digits)}
            placeholder={pricePlaceholder}
            className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </Field>

        <Field label={profile.dateLabel}>
          <input
            type="date"
            value={form.purchaseDate}
            onChange={(e) => set('purchaseDate', e.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </Field>

        {profile.showUseStart ? (
          <Field label="사용 시작일 · 선택">
            <input aria-label="사용 시작일" type="date" value={form.useStartDate}
              onChange={(e) => set('useStartDate', e.target.value)}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]" />
            <span className="sub-2">실제로 사용하기 시작한 날짜입니다. 모르면 비워 두십시오.</span>
          </Field>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Field label={profile.brandLabel}>
            <input
              value={form.brand}
              onChange={(e) => set('brand', e.target.value)}
              placeholder={profile.brandPlaceholder}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
            />
          </Field>
          <Field label={profile.modelLabel}>
            <input
              value={form.model}
              onChange={(e) => set('model', e.target.value)}
              placeholder={profile.modelPlaceholder}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
            />
          </Field>
        </div>
      </section>

      {isSubscription ? (
        <section className="space-y-3 card card-pad">
          <h2 className="h-sec">고정비 정보</h2>
          <Field label="결제 주기">
            <select
              value={form.billingCycle}
              onChange={(e) => set('billingCycle', e.target.value as BillingCycle)}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
            >
              {BILLING_CYCLES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="결제일 · 선택">
            <input
              inputMode="numeric"
              value={form.billingDay}
              onChange={(e) => set('billingDay', e.target.value)}
              placeholder="예: 15"
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
            />
            <span className="sub-2">매달 며칠에 결제되는지 적어 두면 놓치지 않습니다.</span>
          </Field>
          <div className="rounded-[8px] bg-slate-50 px-3 py-2.5">
            {subscriptionMonthly > 0 ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-slate-600">월 기준</span>
                  <span className="num text-[13.5px] font-bold text-slate-900">{formatKrw(subscriptionMonthly)}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-[12px] text-slate-600">1년 기준</span>
                  <span className="num text-[12px] font-semibold text-slate-700">
                    {formatKrw(subscriptionMonthly * 12)}
                  </span>
                </div>
              </>
            ) : (
              <p className="sub">결제 금액을 입력하면 월·연 기준 금액을 보여 드립니다.</p>
            )}
          </div>
        </section>
      ) : null}

      {isLoan ? (
        <section className="space-y-3 card card-pad">
          <h2 className="h-sec">대출 조건</h2>
          <div className="grid grid-cols-2 gap-2">
            <Field label="연 이율 (%)">
              <input
                inputMode="decimal"
                value={form.annualRate}
                onChange={(e) => set('annualRate', e.target.value)}
                placeholder="예: 5.2"
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
              />
            </Field>
            <Field label="상환 기간 (개월)">
              <input
                inputMode="numeric"
                value={form.loanTermMonths}
                onChange={(e) => set('loanTermMonths', e.target.value)}
                placeholder="예: 36"
                className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
              />
            </Field>
          </div>
          <Field label="상환 방식">
            <select
              value={form.loanRepayment}
              onChange={(e) => set('loanRepayment', e.target.value as LoanRepaymentKey)}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
            >
              {LOAN_REPAYMENTS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <p className="sub-2">{LOAN_REPAYMENTS.find((m) => m.key === form.loanRepayment)?.help}</p>
          <div className="rounded-[8px] bg-slate-50 px-3 py-2.5">
            {loanPreview && loanPreview.ok ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-slate-600">
                    {loanPreview.method === 'interest_only' ? '매달 이자' : loanPreview.method === 'equal_principal' ? '첫 달 납입액' : '매달 납입액'}
                  </span>
                  <span className="num text-[13.5px] font-bold text-slate-900">{formatKrw(loanPreview.monthlyPayment)}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-[12px] text-slate-600">총 이자</span>
                  <span className="num text-[12px] font-semibold text-slate-700">{formatKrw(loanPreview.totalInterest)}</span>
                </div>
              </>
            ) : (
              <p className="sub">{loanPreview && !loanPreview.ok ? loanPreview.message : '값을 입력하면 매달 납입액을 계산합니다.'}</p>
            )}
          </div>
        </section>
      ) : null}

      {isCash ? (
        <section className="space-y-3 card card-pad">
          <h2 className="h-sec">예금 정보</h2>
          <Field label="종류">
            <select
              value={form.cashKind}
              onChange={(e) => set('cashKind', e.target.value as CashKind | '')}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
            >
              <option value="">지정 안 함</option>
              {CASH_KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="연 이자율 · 선택 (%)">
            <input
              inputMode="decimal"
              value={form.annualRate}
              onChange={(e) => set('annualRate', e.target.value)}
              placeholder="예: 3.5"
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
            />
            <span className="sub-2">위의 날짜 칸은 잔액을 확인한 날로 씁니다.</span>          </Field>
        </section>
      ) : null}

      <section className="space-y-3 card card-pad">
        <h2 className="h-sec">감가상각 설정</h2>
        {noDepreciation ? (
          <p className="rounded-[8px] bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-600">
            현금·예금·투자자산·구독·대출은 감가상각 계산 대상이 아닙니다. 잔액이나 매달 나가는 금액을 따로 기록합니다.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Field label="내용연수 (년)">
                <input
                  inputMode="decimal"
                  value={form.usefulLifeYears}
                  onChange={(e) => set('usefulLifeYears', e.target.value)}
                  className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
                />
              </Field>
              <Field label="잔존가치 (원)">
                <MoneyInput
                  ariaLabel="잔존가치"
                  value={form.residualValue}
                  onChange={(digits) => set('residualValue', digits)}
                  placeholder="예: 200,000"
                  className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
                />
              </Field>
            </div>

            <div className="rounded-[8px] bg-slate-50 px-3 py-2.5">
              {preview && preview.ok ? (
                <dl className="space-y-1 text-[12px] text-slate-700">
                  <div className="flex justify-between">
                    <dt>1일 감가상각</dt>
                    <dd className="font-semibold">{formatKrw(preview.dailyDepreciation)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>누적 감가상각</dt>
                    <dd className="font-semibold">{formatKrw(preview.accumulatedDepreciation)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>현재 가치</dt>
                    <dd className="font-semibold text-blue-700">{formatKrw(preview.estimatedValue)}</dd>
                  </div>
                  <p className="pt-1 text-[11px] leading-4 text-slate-400">
                    기준일 {preview.asOf} · 정액법 · 회계·세무·실제 중고 시세와 다른 참고용 숫자입니다.
                  </p>
                </dl>
              ) : (
                <p className="sub">
                  구매 가격과 구매일, 내용연수를 입력하면 추정치를 미리 보여 드립니다.
                  {preview && !preview.ok ? ` (${preview.message})` : ''}
                </p>
              )}
            </div>
          </>
        )}
      </section>

      <section className="space-y-3 card card-pad">
        <h2 className="h-sec">상태 · 메모</h2>
        <Field label="자산 상태">
          <select
            value={form.status}
            onChange={(e) => set('status', e.target.value as AssetStatus)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          >
            {STATUS_KEYS.map((key) => (
              <option key={key} value={key}>
                {STATUS_META[key].label}
              </option>
            ))}
          </select>
        </Field>
        {profile.showLocation ? (
        <Field label="보관 위치">
          <input
            value={form.location}
            onChange={(e) => set('location', e.target.value)}
            placeholder="예: 거실, 사무실 3층"
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
          />
        </Field>
        ) : null}
        <Field label="메모">
          <textarea
            value={form.memo}
            onChange={(e) => set('memo', e.target.value)}
            rows={3}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
          />
        </Field>
      </section>

      {errors.length > 0 ? (
        <ul role="alert" className="space-y-1 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3.5 text-[13px] text-red-700">
          {errors.map((msg) => (
            <li key={msg}>• {msg}</li>
          ))}
        </ul>
      ) : null}

      {savedMessage ? (
        <p role="status" className="rounded-[10px] border border-green-200 bg-green-50 p-4 text-[13px] text-green-800">
          {savedMessage}
        </p>
      ) : null}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="min-h-[52px] flex-1 rounded-[9px] border border-slate-300 bg-white text-[15px] font-semibold text-slate-700"
        >
          취소
        </button>
        <button
          type="submit"
          className="min-h-[52px] flex-[2] rounded-[10px] bg-blue-700 text-[15px] font-bold text-white active:bg-blue-700"
        >
          {asset ? '수정 저장' : '자산 등록'}
        </button>
      </div>
    </form>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-slate-600">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}
