'use client';
import DateField from '@/components/DateField';
import {useSessionDraft} from '@/lib/sessionDraft';
import {currentScope} from '@/lib/storage';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Asset, AssetCategoryKey, AssetStatus } from '@/lib/types';
import { CATEGORY_KEYS, CATEGORY_META, STATUS_KEYS, STATUS_META, NON_DEPRECIATING_CATEGORIES, normalizeCategory } from '@/lib/categories';
import { readReceiptFromImage, shrinkImageForOcr } from '@/lib/receiptOcr';

/** 사진으로 자동 입력(2026-11-16 대표 지시로 숨김 — 글자 읽기가 정확하지 않음) */
const SHOW_PHOTO = false;
import { computeDepreciation, todayString, parseDateStrict, applyDepMethod, normalizeDepMethod, DEP_METHODS, DEP_METHOD_HELP, type DepMethod } from '@/lib/depreciation';
import { formatKrw } from '@/lib/format';
import { newId, upsertAsset, loadWorkspace, loadAssets, loadPrefs } from '@/lib/storage';
import { categoryProfile } from '@/lib/categoryFields';
import MoneyInput from '@/components/MoneyInput';
import AmountHistoryEditor from '@/components/AmountHistoryEditor';
import { cleanHistory, historyEntries } from '@/lib/amountHistory';
import {
  BILLING_CYCLES,
  CASH_KINDS,
  DEFAULT_BILLING_CYCLE,
  DEFAULT_LOAN_REPAYMENT,
  LOAN_REPAYMENTS,
  FIXED_COST_PRESETS,
  loanPlan,
  monthlyAmountForCycle,
  MONTH_KEYS,
  contractInfo,
} from '@/lib/fixedCost';
import type { BillingCycle, CashKind, LoanRepaymentKey } from '@/lib/types';
import SegSelect from '@/components/SegSelect';

type FormState = {
  name: string;
  category: AssetCategoryKey;
  brand: string;
  model: string;
  purchaseDate: string;
  purchaseDateUnknown: boolean;
  useStartDate: string;
  purchasePrice: string;
  residualValue: string;
  usefulLifeYears: string;
  /** 감가 방식(정액 기본) · 정률 연 감가율(%) · 직접 입력 시세와 입력일 */
  depMethod: DepMethod;
  depRate: string;
  marketValue: string;
  marketValueAt: string;
  status: AssetStatus;
  quantity: string;
  location: string;
  memo: string;
  warrantyEndDate:string;
  purchaseVendor:string;
  // 구독
  billingCycle: BillingCycle;
  amountVariability: 'same' | 'variable' | 'yearly';
  yearlyAmounts: Record<string, number>;
  monthlyAmounts: Record<string, number>;
  amountHistory: Record<string, number>;
  billingDay: string;
  // 대출 · 예금
  annualRate: string;
  loanTermMonths: string;
  contractMonths: string;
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
    purchaseDateUnknown: asset?.purchaseDateUnknown === true,
    useStartDate: asset?.useStartDate ?? '',
    purchasePrice: asset?.purchasePrice != null ? String(asset.purchasePrice) : '',
    residualValue: asset?.residualValue != null ? String(asset.residualValue) : '0',
    usefulLifeYears: asset?.usefulLifeYears != null ? String(asset.usefulLifeYears) : '5',
    depMethod: normalizeDepMethod(asset?.depMethod),
    depRate: asset?.depRate != null ? String(asset.depRate) : '',
    marketValue: asset?.marketValue != null ? String(asset.marketValue) : '',
    marketValueAt: asset?.marketValueAt ?? '',
    status: asset?.status ?? 'in_use',
    quantity: asset?.quantity != null ? String(asset.quantity) : '1',
    location: asset?.location ?? '',
    memo: asset?.memo ?? '',
    warrantyEndDate:asset?.warrantyEndDate??'',
    purchaseVendor:asset?.purchaseVendor??'',
    billingCycle: asset?.billingCycle ?? DEFAULT_BILLING_CYCLE,
    amountVariability: asset?.amountVariability === 'variable' ? 'variable' : asset?.amountVariability === 'yearly' ? 'yearly' : 'same',
    yearlyAmounts: (asset?.yearlyAmounts ?? {}) as Record<string, number>,
    monthlyAmounts: (asset?.monthlyAmounts ?? {}) as Record<string, number>,
    amountHistory: cleanHistory(asset?.amountHistory),
    billingDay: asset?.billingDay != null ? String(asset.billingDay) : '',
    annualRate: asset?.annualRate != null ? String(asset.annualRate) : '',
    loanTermMonths: asset?.loanTermMonths != null ? String(asset.loanTermMonths) : '',
    contractMonths: asset?.contractMonths != null ? String(asset.contractMonths) : '',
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

  /* 홈 한 줄 「노트북 120만원에 샀음 → 물건으로 등록」(2026-11-17): ?qa=1&name=&price=&date= 로 들어오면 새 물건 칸을 채웁니다(저장은 이용자가 누름) */
  useEffect(() => {
    if (asset || typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search);
    if (q.get('qa') !== '1') return;
    const nm = (q.get('name') || '').slice(0, 60), pr = Math.max(0, Math.floor(Number(q.get('price') || 0))), dt = q.get('date') || '';
    setForm((f) => ({ ...f, name: nm || f.name, purchasePrice: pr ? String(pr) : f.purchasePrice, purchaseDate: /^\d{4}-\d{2}-\d{2}$/.test(dt) ? dt : f.purchaseDate }));
  }, [asset, setForm]);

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
        set('purchaseDateUnknown', false);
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
          ? `사진에서 ${filled.join('·')}을(를) 읽어 넣었습니다. 잘못 읽은 칸은 직접 수정해 주시길 바랍니다.`
          : '사진에서 읽을 수 있는 값이 없습니다. 직접 입력해 주시길 바랍니다.',
      );
    } catch {
      setOcrNote('글자를 읽지 못했습니다. 사진을 다시 고르거나 직접 입력해 주시길 바랍니다.');
    } finally {
      setOcrBusy(false);
    }
  }

  const noDepreciation = NON_DEPRECIATING_CATEGORIES.includes(form.category);
  // 카테고리에 따라 칸 이름·표시 여부가 달라집니다. (lib/categoryFields.ts 한곳에서 관리)
  const profile = categoryProfile(form.category);
  // '구독'은 '고정비' 안으로 들어갔습니다. 예전 기록도 같은 화면으로 엽니다.
  const isSubscription = form.category === 'fixedcost' || form.category === 'subscription';

  const setMonthAmount = (k: string, raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    const n = Number(digits);
    const next = { ...form.monthlyAmounts };
    if (!digits || !n) delete next[k];
    else next[k] = n;
    set('monthlyAmounts', next);
  };
  const setYearAmount = (y: string, raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    const n = Number(digits);
    const next = { ...form.yearlyAmounts };
    if (!digits || !n) delete next[y];
    else next[y] = n;
    set('yearlyAmounts', next);
  };
  const thisYear = new Date().getFullYear();
  const yearRows = [thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(String);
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

  // 변동형 고정비 — 입력한 월별 금액으로 연간 통계를 실시간 계산합니다.
  const variableYear = useMemo(() => {
    if (!isSubscription || form.amountVariability !== 'variable') return null;
    // 올해 날짜별 내역(그 달의 마지막 날짜 값)이 우선, 없는 달은 예전 월별 입력
    const yr = String(new Date().getFullYear());
    const byMonth: Record<number, number> = {};
    for (const e of historyEntries({ amountHistory: form.amountHistory }).slice().reverse()) {
      if (e.date.startsWith(yr + '-')) byMonth[Number(e.date.slice(5, 7))] = e.amount;
    }
    const entered = MONTH_KEYS.map((k, i) => ({ m: i + 1, v: byMonth[i + 1] ?? form.monthlyAmounts[k] ?? null })).filter(
      (x) => typeof x.v === 'number' && (x.v as number) > 0,
    ) as { m: number; v: number }[];
    const total = entered.reduce((sum, x) => sum + x.v, 0);
    const max = entered.length ? entered.reduce((a, b) => (b.v > a.v ? b : a)) : null;
    const min = entered.length ? entered.reduce((a, b) => (b.v < a.v ? b : a)) : null;
    return { total, count: entered.length, avg: entered.length ? Math.round(total / entered.length) : 0, max, min };
  }, [isSubscription, form.amountVariability, form.monthlyAmounts, form.amountHistory]);

  const contractPreview = useMemo(() => {
    if (!isSubscription) return null;
    return contractInfo({ category: 'fixedcost', purchasePrice: num(form.purchasePrice) ?? undefined, billingCycle: form.billingCycle, amountVariability: form.amountVariability, yearlyAmounts: form.yearlyAmounts, purchaseDate: form.purchaseDateUnknown ? undefined : form.purchaseDate || undefined, contractMonths: num(form.contractMonths) ?? undefined } as unknown as Asset);
  }, [isSubscription, form.purchasePrice, form.billingCycle, form.amountVariability, form.yearlyAmounts, form.purchaseDate, form.purchaseDateUnknown, form.contractMonths]);

  // 저장해 둔 예전 임시 입력에는 감가 방식 칸이 없을 수 있습니다. 그땐 정액으로 봅니다.
  const depMethod = normalizeDepMethod(form.depMethod);

  const preview = useMemo(() => {
    if (noDepreciation) return null;
    return computeDepreciation({
      purchasePrice: num(form.purchasePrice),
      purchaseDate: form.purchaseDate || null,
      usefulLifeYears: num(form.usefulLifeYears),
      residualValue: num(form.residualValue) ?? 0,
      depMethod,
      depRate: num(form.depRate ?? ''),
      marketValue: num(form.marketValue ?? ''),
      marketValueAt: form.marketValueAt || null,
      asOf: todayString(),
    });
  }, [form.purchasePrice, form.purchaseDate, form.usefulLifeYears, form.residualValue, noDepreciation, depMethod, form.depRate, form.marketValue, form.marketValueAt]);

  function validate(): string[] {
    const list: string[] = [];
    if (!form.name.trim()) list.push('자산 이름을 입력해 주시길 바랍니다.');
    if (form.useStartDate && !parseDateStrict(form.useStartDate)) list.push('사용 시작일을 올바른 날짜로 입력해 주시길 바랍니다.');
    const price = num(form.purchasePrice);
    if (form.purchasePrice.trim() !== '' && (price === null || price < 0)) {
      list.push('구매 가격은 0 이상의 숫자로 입력해 주시길 바랍니다.');
    }
    if (profile.showQuantity) {
      const qty = num(form.quantity);
      if (qty === null || qty < 1) list.push('수량은 1 이상이어야 합니다.');
    }
    if (form.purchaseDate && !form.purchaseDateUnknown && !/^\d{4}-\d{2}-\d{2}$/.test(form.purchaseDate)) {
      list.push('구매일은 2026-01-31 형식으로 입력해 주시길 바랍니다.');
    }
    if (!noDepreciation && !form.purchaseDateUnknown && preview && preview.ok === false && form.purchasePrice.trim() !== '') {
      list.push(preview.message);
    }
    if (form.billingDay.trim() !== '') {
      const day = num(form.billingDay);
      if (day === null || !Number.isInteger(day) || day < 1 || day > 31) {
        list.push('결제일은 1~31 사이의 숫자로 입력해 주시길 바랍니다.');
      }
    }
    if (isSubscription && form.contractMonths.trim() !== '') {
      const cm = num(form.contractMonths);
      if (cm === null || !Number.isInteger(cm) || cm < 1 || cm > 600) list.push('약정 기간은 1~600 사이의 개월 수로 입력해 주시길 바랍니다.');
    }
    if (isLoan) {
      if (form.annualRate.trim() !== '') {
        const rate = num(form.annualRate);
        if (rate === null || rate < 0 || rate > 100) list.push('연 이율은 0~100 사이의 숫자로 입력해 주시길 바랍니다.');
      }
      if (form.loanTermMonths.trim() !== '') {
        const m = num(form.loanTermMonths);
        if (m === null || !Number.isInteger(m) || m < 1 || m > 600) {
          list.push('상환 기간은 1~600 사이의 개월 수로 입력해 주시길 바랍니다.');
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
    const record0: Asset = {
      ...base,
      name: form.name.trim(),
      category: form.category,
      brand: form.brand.trim() || undefined,
      model: form.model.trim() || undefined,
      purchaseDate: form.purchaseDateUnknown ? undefined : (form.purchaseDate || undefined),
      purchaseDateUnknown: form.purchaseDateUnknown,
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
      billingCycle: isSubscription ? (form.amountVariability === 'yearly' ? 'yearly' : form.billingCycle) : undefined,
      amountVariability: isSubscription ? form.amountVariability : undefined,
      monthlyAmounts:
        isSubscription && form.amountVariability === 'variable'
          ? Object.fromEntries(MONTH_KEYS.map((k) => [k, form.monthlyAmounts[k]]).filter(([, v]) => typeof v === 'number' && (v as number) > 0))
          : undefined,
      amountHistory:
        isSubscription && form.amountVariability === 'variable'
          ? (Object.keys(form.amountHistory).length ? form.amountHistory : {})
          : undefined,
      yearlyAmounts:
        isSubscription && form.amountVariability === 'yearly'
          ? Object.fromEntries(Object.entries(form.yearlyAmounts).filter(([y, v]) => /^\d{4}$/.test(y) && typeof v === 'number' && v > 0))
          : undefined,
      contractMonths: isSubscription && form.amountVariability !== 'variable' ? (num(form.contractMonths) ?? undefined) : undefined,
      billingDay: isSubscription ? (num(form.billingDay) ?? undefined) : undefined,
      annualRate: isLoan || isCash ? (num(form.annualRate) ?? undefined) : undefined,
      loanTermMonths: isLoan ? (num(form.loanTermMonths) ?? undefined) : undefined,
      loanRepayment: isLoan ? form.loanRepayment : undefined,
      cashKind: isCash ? form.cashKind || undefined : undefined,
      updatedAt: now,
      updatedBy: currentScope()??'',
    };
    // 정액이면 감가 방식 필드를 모두 지워 기존 자산과 똑같은 모양으로 저장합니다.
    const record: Asset = applyDepMethod(
      record0,
      noDepreciation
        ? null
        : { method: depMethod, rate: num(form.depRate ?? ''), marketValue: num(form.marketValue ?? ''), marketValueAt: form.marketValueAt || null },
    );
    const { saved } = upsertAsset(record);
    if (!saved) {
      setErrors(['저장하지 못했습니다. 아이폰 사파리의 저장 공간이 가득 찼을 수 있습니다.']);
      return;
    }
    clearDraft();
    setSavedMessage('기기에 저장했습니다. 계정 저장 상태는 오른쪽 하단에 잠깐 보입니다.');
    router.push(`/assets/view/?id=${encodeURIComponent(record.id)}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 pb-8" data-unsaved={JSON.stringify(form)!==initialForm?"true":"false"}>
      {SHOW_PHOTO ? (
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
      ) : null}

      {profile.vendorLabel ? (
        <section className="space-y-3 card card-pad">
          <h3 className="h-sec">{profile.showWarranty ? `${profile.vendorLabel} · 보증` : profile.vendorLabel}</h3>
          <Field label={profile.vendorLabel}>
            <input
              aria-label={profile.vendorLabel}
              value={form.purchaseVendor}
              onChange={(e) => set('purchaseVendor', e.target.value)}
              placeholder={profile.vendorPlaceholder}
              className="w-full"
            />
            <span className="sub-2">{profile.vendorHelp}</span>
          </Field>
          {profile.showWarranty ? (
            <Field label="보증 종료일">
              <DateField ariaLabel="보증 종료일" value={form.warrantyEndDate} onChange={(e) => set('warrantyEndDate', e.target.value)} />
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
            className="w-full"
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
            <p className="sub-2 mt-1">목록에 없으면 위 칸에 직접 적으시길 바랍니다. (예: 관리비, 자동차 보험, 정수기 렌탈)</p>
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
              className="w-full"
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
          <DateField ariaLabel={profile.dateLabel} value={form.purchaseDate} disabled={form.purchaseDateUnknown} onChange={(e) => set('purchaseDate', e.target.value)} />
          <label className="mt-1.5 flex min-h-[44px] items-start gap-2 text-[13px] leading-5 text-slate-700">
            <input
              type="checkbox"
              checked={form.purchaseDateUnknown}
              onChange={(e) => {
                const on = e.target.checked;
                set('purchaseDateUnknown', on);
                if (on) set('purchaseDate', '');
              }}
              className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
            />
            <span>
              구매 일자 모름
              <span className="sub-2"> — 기록만 남기고 감가상각 등 날짜 기준 계산에서는 제외합니다.</span>
            </span>
          </label>
        </Field>

        {profile.showUseStart ? (
          <Field label="사용 시작일 · 선택">
            <DateField ariaLabel="사용 시작일" value={form.useStartDate} onChange={(e) => set('useStartDate', e.target.value)} />
            <span className="sub-2">실제로 사용하기 시작한 날짜입니다. 모르면 비워 두시길 바랍니다.</span>
          </Field>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Field label={profile.brandLabel}>
            <input
              value={form.brand}
              onChange={(e) => set('brand', e.target.value)}
              placeholder={profile.brandPlaceholder}
              className="w-full"
            />
          </Field>
          <Field label={profile.modelLabel}>
            <input
              value={form.model}
              onChange={(e) => set('model', e.target.value)}
              placeholder={profile.modelPlaceholder}
              className="w-full"
            />
          </Field>
        </div>
      </section>

      {isSubscription ? (
        <section className="space-y-3 card card-pad">
          <h2 className="h-sec">고정비 정보</h2>
          <Field label="금액 방식">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="금액 방식">
              {([
                ['same', '매월 동일', '매달 같은 금액. 월세·인터넷·구독료 등'],
                ['variable', '매월 변동', '매달 나오지만 금액이 달라짐. 가스비·수도세·전기료·관리비 등'],
                ['yearly', '매년 변동', '1년에 한 번 내며 해마다 금액이 달라짐. 자동차세·보험료·재산세 등'],
              ] as const).map(([v, label, help]) => (
                <label
                  key={v}
                  className={`flex min-h-[44px] cursor-pointer items-start gap-2 rounded-[9px] border px-3 py-2 ${form.amountVariability === v ? 'border-blue-500 bg-blue-50' : 'border-slate-300'}`}
                >
                  <input
                    type="radio"
                    name="amountVariability"
                    className="mt-0.5"
                    checked={form.amountVariability === v}
                    onChange={() => set('amountVariability', v)}
                  />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-slate-900">{label}</span>
                    <span className="sub-2">{help}</span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
          {form.amountVariability === 'variable' ? (
            <>
              <Field label="월 납부액 내역 (날짜별로 쌓기)">
                <AmountHistoryEditor
                  value={form.amountHistory}
                  onChange={(next) => set('amountHistory', next)}
                  amountLabel="낸 금액"
                  addLabel="이번 금액 추가"
                />
                <span className="sub-2">가장 최근 날짜의 금액이 월 고정비로 쓰입니다. 이후에는 자산 상세 화면에서도 계속 추가할 수 있습니다.</span>
              </Field>
              <Field label="예전 월별 입력 (1월~12월)">
                <details className="rounded-[8px] border border-slate-200 px-3 py-2">
                  <summary className="cursor-pointer text-[12.5px] font-bold text-slate-600">
                    {MONTH_KEYS.filter((k) => form.monthlyAmounts[k]).length > 0 ? `이전에 입력한 ${MONTH_KEYS.filter((k) => form.monthlyAmounts[k]).length}개월 보기·수정` : '월별로 직접 적으려면 열기'}
                  </summary>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {MONTH_KEYS.map((k, i) => (
                      <label key={k} className="flex items-center gap-2">
                        <span className="w-8 shrink-0 text-[12px] font-semibold text-slate-600">{i + 1}월</span>
                        <MoneyInput
                          value={String(form.monthlyAmounts[k] ?? '')}
                          onChange={(d) => setMonthAmount(k, d)}
                          ariaLabel={`${i + 1}월 금액`}
                          placeholder="미입력"
                          className="num w-full min-w-0"
                        />
                      </label>
                    ))}
                  </div>
                  <span className="sub-2 mt-1 block">날짜별 내역이 없는 달에만 쓰이는 예전 방식 입력입니다.</span>
                </details>
              </Field>
            </>
          ) : null}
          {form.amountVariability === 'yearly' ? (
            <Field label="연도별 결제 금액">
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {yearRows.map((y) => (
                  <label key={y} className="flex items-center gap-2">
                    <span className="w-12 shrink-0 text-[12px] font-semibold text-slate-600">{y}년</span>
                    <MoneyInput
                      value={String(form.yearlyAmounts[y] ?? '')}
                      onChange={(d) => setYearAmount(y, d)}
                      ariaLabel={`${y}년 금액`}
                      placeholder="미입력"
                      className="num w-full min-w-0"
                    />
                  </label>
                ))}
              </div>
              <span className="sub-2">그 해에 실제로 낸(낼) 금액을 적으시길 바랍니다. 올해 금액 ÷ 12가 월 고정비로 계산되고, 입력하지 않은 해는 계산에서 빠집니다.</span>
            </Field>
          ) : null}
          <Field label="결제 주기">
            <SegSelect
              value={form.amountVariability === 'variable' ? 'monthly' : form.amountVariability === 'yearly' ? 'yearly' : form.billingCycle}
              onChange={(e) => set('billingCycle', e.target.value as BillingCycle)}
              disabled={form.amountVariability === 'variable' || form.amountVariability === 'yearly'}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] disabled:bg-slate-100 disabled:text-slate-400"
            >
              {BILLING_CYCLES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </SegSelect>
          </Field>
          {form.amountVariability !== 'variable' ? (
            <Field label="약정(계약) 기간 · 선택">
              <input
                inputMode="numeric"
                value={form.contractMonths}
                onChange={(e) => set('contractMonths', e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="예: 36 (개월)"
                className="w-full"
              />
              <span className="sub-2">렌탈·약정 구독처럼 기간이 정해진 경우에 적으시길 바랍니다. 월 고정비 × 전체 개월 수로 총 부담액을 계산합니다. 시작일은 위의 날짜를 씁니다.</span>
            </Field>
          ) : null}
          <Field label="결제일 · 선택">
            <input
              inputMode="numeric"
              value={form.billingDay}
              onChange={(e) => set('billingDay', e.target.value)}
              placeholder="예: 15"
              className="w-full"
            />
            <span className="sub-2">매달 며칠에 결제되는지 적어 두면 놓치지 않습니다.</span>
          </Field>
          <div className="rounded-[8px] bg-slate-50 px-3 py-2.5">
            {form.amountVariability === 'variable' ? (
              variableYear && variableYear.count > 0 ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[12px] text-slate-600">연간 총액 (입력한 달 합계)</span>
                    <span className="num text-[13.5px] font-bold text-slate-900">{formatKrw(variableYear.total)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-[12px] text-slate-600">월평균 (입력 {variableYear.count}개월 기준)</span>
                    <span className="num text-[12px] font-semibold text-slate-700">{formatKrw(variableYear.avg)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-[12px] text-slate-600">최고 지출 월</span>
                    <span className="num text-[12px] font-semibold text-slate-700">{variableYear.max!.m}월 {formatKrw(variableYear.max!.v)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-[12px] text-slate-600">최저 지출 월</span>
                    <span className="num text-[12px] font-semibold text-slate-700">{variableYear.min!.m}월 {formatKrw(variableYear.min!.v)}</span>
                  </div>
                  {variableYear.count < 12 ? (
                    <p className="sub-2 mt-1">입력하지 않은 달은 계산에서 빠집니다. 나머지 {12 - variableYear.count}개월은 나중에 채워도 됩니다.</p>
                  ) : null}
                </>
              ) : (
                <p className="sub">매월 실제 금액을 입력하면 연간 총액·월평균·최고·최저 달을 자동으로 계산합니다. 모든 달을 채울 필요는 없습니다.</p>
              )
            ) : form.amountVariability === 'yearly' ? (
              (form.yearlyAmounts[String(thisYear)] ?? 0) > 0 ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[12px] text-slate-600">{thisYear}년 결제 금액</span>
                    <span className="num text-[13.5px] font-bold text-slate-900">{formatKrw(form.yearlyAmounts[String(thisYear)])}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-[12px] text-slate-600">월 기준 (÷ 12)</span>
                    <span className="num text-[12px] font-semibold text-slate-700">{formatKrw(Math.round(form.yearlyAmounts[String(thisYear)] / 12))}</span>
                  </div>
                </>
              ) : (
                <p className="sub">올해({thisYear}년) 금액을 입력하면 월 기준 금액을 계산합니다. 다른 해 금액은 기록용으로 저장됩니다.</p>
              )
            ) : subscriptionMonthly > 0 ? (
              <>
                {contractPreview ? (
                  <>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[12px] text-slate-600">약정 {contractPreview.months}개월 총 부담액</span>
                      <span className="num text-[13.5px] font-bold text-slate-900">{formatKrw(contractPreview.total)}</span>
                    </div>
                    {contractPreview.started ? (
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-[12px] text-slate-600">{contractPreview.elapsed}개월 경과 · 잔여 {contractPreview.remaining}개월</span>
                        <span className="num text-[12px] font-semibold text-slate-700">남은 {formatKrw(contractPreview.remainingAmount)}</span>
                      </div>
                    ) : (
                      <p className="sub-2 mt-1">시작일을 입력하면 경과·잔여 개월과 남은 금액을 보여 드립니다.</p>
                    )}
                    <div className="my-2 border-t border-slate-200" />
                  </>
                ) : null}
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
                className="w-full"
              />
            </Field>
            <Field label="상환 기간 (개월)">
              <input
                inputMode="numeric"
                value={form.loanTermMonths}
                onChange={(e) => set('loanTermMonths', e.target.value)}
                placeholder="예: 36"
                className="w-full"
              />
            </Field>
          </div>
          <Field label="상환 방식">
            <SegSelect
              value={form.loanRepayment}
              onChange={(e) => set('loanRepayment', e.target.value as LoanRepaymentKey)}
              className="w-full"
            >
              {LOAN_REPAYMENTS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </SegSelect>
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
            <SegSelect
              value={form.cashKind}
              onChange={(e) => set('cashKind', e.target.value as CashKind | '')}
              className="w-full"
            >
              <option value="">지정 안 함</option>
              {CASH_KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </SegSelect>
          </Field>
          <Field label="연 이자율 · 선택 (%)">
            <input
              inputMode="decimal"
              value={form.annualRate}
              onChange={(e) => set('annualRate', e.target.value)}
              placeholder="예: 3.5"
              className="w-full"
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
        ) : form.purchaseDateUnknown ? (
          <p className="rounded-[8px] bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-600">
            구매 일자를 모르는 자산은 감가상각을 계산하지 않습니다. 구매가와 보유·처분 기록만 관리되며,
            현재 가치·감가상각 같은 날짜 기준 계산에서는 제외됩니다.
          </p>
        ) : (
          <>
            <Field label="감가 방식">
              <div role="radiogroup" aria-label="감가 방식" className="space-y-1.5">
                {DEP_METHODS.map((m) => (
                  <label
                    key={m}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[9px] border px-3 py-2 ${depMethod === m ? 'border-blue-500 bg-blue-50' : 'border-slate-300'}`}
                  >
                    <input
                      type="radio"
                      name="depMethod"
                      value={m}
                      checked={depMethod === m}
                      onChange={() => {
                        set('depMethod', m);
                        if (m === 'manual' && !form.marketValueAt) set('marketValueAt', todayString());
                      }}
                    />
                    <span className="text-[12.5px] text-slate-700">{DEP_METHOD_HELP[m]}</span>
                  </label>
                ))}
              </div>
            </Field>

            {depMethod === 'straight' ? (
              <div className="grid grid-cols-2 gap-2">
                <Field label="내용연수 (년)">
                  <input
                    inputMode="decimal"
                    value={form.usefulLifeYears}
                    onChange={(e) => set('usefulLifeYears', e.target.value)}
                    className="w-full"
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
            ) : null}

            {depMethod === 'rate' ? (
              <div className="grid grid-cols-2 gap-2">
                <Field label="연 감가율 (%)">
                  <input
                    inputMode="decimal"
                    aria-label="연 감가율"
                    value={form.depRate ?? ''}
                    onChange={(e) => set('depRate', e.target.value)}
                    placeholder="예: 15"
                    className="w-full"
                  />
                </Field>
                <Field label="더 줄지 않는 값 (원)">
                  <MoneyInput
                    ariaLabel="잔존가치"
                    value={form.residualValue}
                    onChange={(digits) => set('residualValue', digits)}
                    placeholder="예: 200,000"
                    className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
                  />
                </Field>
              </div>
            ) : null}

            {depMethod === 'manual' ? (
              <div className="grid grid-cols-2 gap-2">
                <Field label="지금 시세 (원)">
                  <MoneyInput
                    ariaLabel="지금 시세"
                    value={form.marketValue ?? ''}
                    onChange={(digits) => {
                      set('marketValue', digits);
                      set('marketValueAt', todayString());
                    }}
                    placeholder="예: 8,500,000"
                    className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px] outline-none focus:border-blue-500"
                  />
                </Field>
                <Field label="시세 적은 날">
                  <DateField ariaLabel="시세 적은 날" value={form.marketValueAt ?? ''} onChange={(e) => set('marketValueAt', e.target.value)} />
                </Field>
              </div>
            ) : null}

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
                    기준일 {preview.asOf} · {preview.method === 'declining_balance' ? '정률법 · ' : preview.method === 'manual_market' ? '직접 입력 시세 · ' : '정액법 · '}회계·세무·실제 중고 시세와 다른 참고용 숫자입니다.
                  </p>
                </dl>
              ) : (
                <p className="sub">
                  {depMethod === 'rate'
                    ? '구매 가격과 구매일, 연 감가율을 입력하면 추정치를 미리 보여 드립니다.'
                    : depMethod === 'manual'
                      ? '구매 가격과 구매일, 지금 시세를 입력하면 추정치를 미리 보여 드립니다.'
                      : '구매 가격과 구매일, 내용연수를 입력하면 추정치를 미리 보여 드립니다.'}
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
          <SegSelect
            value={form.status}
            onChange={(e) => set('status', e.target.value as AssetStatus)}
            className="w-full"
          >
            {STATUS_KEYS.map((key) => (
              <option key={key} value={key}>
                {STATUS_META[key].label}
              </option>
            ))}
          </SegSelect>
        </Field>
        {profile.showLocation ? (
        <Field label="보관 위치">
          <input
            value={form.location}
            onChange={(e) => set('location', e.target.value)}
            placeholder="예: 거실, 사무실 3층"
            className="w-full"
          />
        </Field>
        ) : null}
        <Field label="메모">
          <textarea
            value={form.memo}
            onChange={(e) => set('memo', e.target.value)}
            rows={3}
            className="w-full"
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
      <span className="lbl">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}
