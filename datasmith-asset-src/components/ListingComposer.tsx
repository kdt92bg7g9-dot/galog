'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

// 판매·양도 글 작성기
// - 사용자가 직접 입력한 값만 글로 만듭니다. (확인하지 않은 내용은 "확인 필요"로 남김)
// - 입력한 값은 기록에 저장되어 나중에 수정·동기화됩니다.
import { useEffect, useMemo, useState } from 'react';
import { loadPrefs,marketSamplesFor,loadListingTemplates,saveListingTemplates,newId,type ListingTemplate } from '@/lib/storage';
import {priceStats,suggestPrice} from '@/lib/market';
import {formatKrw} from '@/lib/format';
import type { Asset, DisposalCase, DisposalTradeMethod } from '@/lib/types';
import { DEFAULT_DELIVERY_NOTE, OWNER_STAGES, TRADE_METHODS, buildListingDraft, draftGaps, draftLength } from '@/lib/listing';
import SegSelect from '@/components/SegSelect';



export default function ListingComposer({
  record,
  asset,
  onChange,
}: {
  record: DisposalCase;
  asset?: Asset;
  onChange: (patch: Partial<DisposalCase>) => void;
}) {
  const [copied, setCopied] = useState('');
  const [templates,setTemplates]=useState<ListingTemplate[]>([]);
  const [templateName,setTemplateName]=useState('');
  const [suggestion,setSuggestion]=useState<ReturnType<typeof suggestPrice>>(null);
  useEffect(()=>{setTemplates(loadListingTemplates());setSuggestion(suggestPrice(priceStats(marketSamplesFor(record.assetId)),record.conditionScore));},[record.assetId,record.conditionScore]);
  useRemoteRefresh(()=>{setTemplates(loadListingTemplates());setSuggestion(suggestPrice(priceStats(marketSamplesFor(record.assetId)),record.conditionScore));});
  function saveTemplate(){if(!templateName.trim()){setCopied('서식 이름을 입력해 주시길 바랍니다.');return;}const next=[...templates,{id:newId('tpl'),name:templateName.trim(),place:record.place,tradeMethod:record.tradeMethod,deliveryNote:record.deliveryNote,includes:record.includes}];if(saveListingTemplates(next)){setTemplates(next);setTemplateName('');setCopied('서식을 저장했습니다.');}else setCopied('서식을 저장하지 못했습니다. 저장 공간을 확인하고 다시 눌러 주시길 바랍니다.');}

  const isFree = record.transferKind === 'free';
  const gaps = useMemo(() => draftGaps(record.listingDraft), [record.listingDraft]);
  const len = draftLength(record.listingDraft);
  const needsDelivery = record.tradeMethod === 'delivery' || record.tradeMethod === 'both';

  function make() {
    if(record.listingDraft && !window.confirm('직접 수정한 글을 새 초안으로 바꾸시겠습니까? 입력 항목으로 다시 만듭니다.'))return;
    onChange({
      listingDraft: buildListingDraft({
        name: asset?.name ?? '',
        brand: asset?.brand,
        model: asset?.model,
        purchaseDate: asset?.purchaseDate,
        purchaseChannel: record.purchaseChannel || asset?.purchaseVendor,
        ownerStage: record.ownerStage,
        conditionScore: record.conditionScore,
        conditionNotes: record.conditionNotes,
        includes: record.includes,
        price: record.money?.incomeActual ?? record.money?.incomeExpected,
        isFree,
        place: record.place,
        trade: record.tradeMethod,
        deliveryNote: record.deliveryNote,
        description: asset?.description,
      }),
    });
  }

  async function copy() {
    if (!record.listingDraft) return;
    try {
      await navigator.clipboard.writeText(record.listingDraft);
      setCopied('복사했습니다.');
    } catch {
      setCopied('복사가 막혔습니다. 글을 길게 눌러 직접 복사해 주시길 바랍니다.');
    }
    setTimeout(() => setCopied(''), 2500);
  }

  return (
    <div className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">{isFree ? '나눔 글 작성' : '판매 글 작성'}</h3>
        <span className="sub-2">{len > 0 ? `${len}자` : '선택'}</span>
      </div>
      <p className="sub-2 mt-1 leading-4">
        빈 항목은 글에 넣지 않습니다. 상태·구성품·가격은 꼭 작성해 주시길 바랍니다.
      </p>

      <div className="mt-3">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">상태 점수</span>
        <div className="flex gap-1.5">
          {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange({ conditionScore: n })}
              aria-pressed={record.conditionScore === n}
              className={`min-h-[40px] flex-1 rounded-[8px] border text-[12px] font-bold ${
                record.conditionScore === n
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {<div className="mt-3 border rounded-lg p-3 space-y-2"><strong className="text-sm">내 판매 서식</strong><div className="flex gap-2"><input aria-label="서식 이름" placeholder="예: 직거래 기본" className="border rounded p-2 min-w-0 flex-1" value={templateName} onChange={e=>setTemplateName(e.target.value)} /><button type="button" className="btn-ghost" onClick={saveTemplate}>서식 저장</button></div>{templates.map(t=><div key={t.id} className="flex justify-between gap-2"><button type="button" className="text-sm text-blue-700" onClick={()=>{const {id,name,...fields}=t;onChange(fields);setCopied('서식을 적용했습니다. 초안 생성로 글에 반영해 주시길 바랍니다.');}}>{t.name} 적용</button><button type="button" className="text-xs" onClick={()=>{const next=templates.filter(x=>x.id!==t.id);if(saveListingTemplates(next))setTemplates(next);}}>서식 삭제</button></div>)}</div>}
      {suggestion && !isFree ? <div className="mt-3 rounded-lg bg-slate-50 p-3"><p className="text-sm">모은 시세로 계산한 가격</p><div className="grid grid-cols-2 gap-2 mt-2"><button type="button" className="btn-ghost" onClick={()=>onChange({money:{...record.money,incomeExpected:suggestion.ask}})}>여유 있게 {formatKrw(suggestion.ask)}</button><button type="button" className="btn-ghost" onClick={()=>onChange({money:{...record.money,incomeExpected:suggestion.quick}})}>빠르게 {formatKrw(suggestion.quick)}</button></div><p className="sub-2 mt-2">누를 때만 예상 금액에 반영됩니다. 실제 받은 금액은 바꾸지 않습니다.</p></div>:null}
      <label className="mt-3 block">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">상태 설명</span>
        <textarea
          value={record.conditionNotes ?? ''}
          onChange={(e) => onChange({ conditionNotes: e.target.value })}
          rows={3}
          placeholder="예: 액정 기스 없음, 배터리 성능 89%, 케이스 없이 사용"
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] leading-6"
        />
      </label>

      <label className="mt-3 block">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">구매 채널</span>
        <input
          type="text"
          value={record.purchaseChannel ?? ''}
          onChange={(e) => onChange({ purchaseChannel: e.target.value })}
          placeholder="예: 온라인 쇼핑몰, 중고거래 앱, 오프라인 매장"
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
        />
      </label>

      <label className="mt-3 block">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">내 구매 순서</span>
        <SegSelect
          aria-label="내 구매 순서"
          value={record.ownerStage ?? ''}
          onChange={(e) => onChange({ ownerStage: e.target.value || undefined })}
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
        >
          <option value="">지정 안 함</option>
          {record.ownerStage && !OWNER_STAGES.includes(record.ownerStage) ? <option value={record.ownerStage}>{record.ownerStage} · 기존 기록</option> : null}
          {OWNER_STAGES.map((o) => (
            <option key={o} value={o}>
              {o === '모름' ? o : o.replace('차', '')}
            </option>
          ))}
        </SegSelect>
      </label>

      <label className="mt-3 block">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">구성품</span>
        <input
          type="text"
          value={record.includes ?? ''}
          onChange={(e) => onChange({ includes: e.target.value })}
          placeholder="예: 본체, 정품 충전기, 케이스, 박스"
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
        />
      </label>

      <label className="mt-3 block">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">거래 장소</span>
        <input
          type="text"
          value={record.place ?? ''}
          onChange={(e) => onChange({ place: e.target.value })}
          placeholder="예: ○○역 ○번 출구, ○○시 ○○구"
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
        />
      </label>

      <div className="mt-3">
        <span className="mb-1.5 block text-[12px] font-medium text-slate-600">거래 방식</span>
        <div className="grid grid-cols-3 gap-1.5">
          {TRADE_METHODS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onChange({ tradeMethod: t.key as DisposalTradeMethod })}
              aria-pressed={record.tradeMethod === t.key}
              className={`min-h-[42px] rounded-[9px] border px-1 text-[12px] font-bold leading-4 ${
                record.tradeMethod === t.key
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {t.short}
            </button>
          ))}
        </div>
      </div>

      {needsDelivery ? (
        <label className="mt-3 block">
          <span className="mb-1.5 block text-[12px] font-medium text-slate-600">택배 조건 문구 (고쳐서 쓰시길 바랍니다)</span>
          <textarea
            value={record.deliveryNote ?? DEFAULT_DELIVERY_NOTE}
            onChange={(e) => onChange({ deliveryNote: e.target.value })}
            rows={3}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13px] leading-5"
          />
          <span className="sub-2 mt-1 block leading-4">
            실제로 지킬 수 있는 조건만 남기시길 바랍니다. 지키지 못할 조건은 분쟁에서 불리합니다.
          </span>
        </label>
      ) : null}

      <button
        type="button"
        onClick={make}
        className="mt-3 min-h-[46px] w-full rounded-[9px] bg-blue-700 text-[13px] font-bold text-white"
      >
        {record.listingDraft ? '초안 다시 생성' : '초안 생성'}
      </button>

      {record.listingDraft ? (
        <>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[12px] font-semibold text-slate-600">
              {gaps > 0 ? `확인 필요 ${gaps}곳` : '모두 채워짐'}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              className="min-h-[36px] rounded-[8px] border border-slate-300 bg-white px-3 text-[12px] font-bold text-slate-800"
            >
              복사
            </button>
          </div>
          {copied ? <p className="sub-2 mt-1">{copied}</p> : null}
          <textarea
            value={record.listingDraft}
            onChange={(e) => onChange({ listingDraft: e.target.value })}
            rows={14}
            className="mt-2 w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13px] leading-5"
          />
          <p className="sub-2 mt-1.5 leading-4">
            게시는 직접 진행해 주시길 바랍니다. 올린 뒤에는 이 화면에서 글을 고칠 수 있습니다.
          </p>
        </>
      ) : null}
    </div>
  );
}
