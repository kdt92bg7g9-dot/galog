'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {Asset,DisposalCase,DisposalTransaction} from '@/lib/types';
import {loadAssets,loadDisposals,loadTransactions,loadPrefs} from '@/lib/storage';
import {monthChoices,monthlyReport,comparison,transactionsCsv,downloadFile} from '@/lib/insights';
import {formatKrw,formatSignedKrw} from '@/lib/format';
import {usageCostSummary} from '@/lib/usageCost';
import {getMethod} from '@/lib/disposal';

// v2.6.0: 처분 리포트를 '회계 화면'이 아니라 '기록 화면'처럼 읽히게 다시 정리했습니다.
//  - 조회 월은 「2026년 11월」 형태의 select 한 줄로 정리했습니다.
//  - 수입·지출·순수익은 숫자 중심 summary 로, 보증금·환불은 보조 지표 영역으로 분리했습니다.
//  - 숫자와 단위(원)의 크기·굵기를 나눠 제목 → 숫자 → 단위 → 설명 위계를 만들었습니다.
//  - 홈 이동은 보조 링크(← 홈)로, 장부 내려받기는 outline 버튼으로 강조를 낮췄습니다.

// "2026-11" → "2026년 11월"
function monthLabel(m: string): string {
  const [y, mm] = m.split('-');
  return `${y}년 ${Number(mm)}월`;
}

// 라벨 왼쪽 + 큰 숫자 오른쪽 한 줄. 단위(원)는 숫자보다 작고 연하게.
function Big({n, signed, tone}: {n: number; signed?: boolean; tone?: 'gain' | 'loss'}) {
  const v = Math.round(n);
  const color = tone === 'gain' ? 'var(--gain)' : tone === 'loss' ? 'var(--loss)' : 'var(--ink)';
  const body = signed ? `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('ko-KR')}` : v.toLocaleString('ko-KR');
  return (
    <span className="num text-[18px] font-extrabold leading-none" style={{color}}>
      {body}
      <span className="ml-[3px] text-[11.5px] font-bold text-slate-400">원</span>
    </span>
  );
}

export default function Reports(){
 const [assets,A]=useState<Asset[]>([]),[cases,D]=useState<DisposalCase[]>([]),[tx,T]=useState<DisposalTransaction[]>([]),[month,M]=useState('');
 useEffect(()=>{const t=loadTransactions();A(loadAssets());D(loadDisposals());T(t);M(monthChoices(t)[0]);},[]);
 useRemoteRefresh(()=>{const t=loadTransactions();A(loadAssets());D(loadDisposals());T(t);M(previous=>previous||monthChoices(t)[0]);});
 const usage=usageCostSummary(assets,tx.filter(t=>t.occurredAt.slice(0,7)===month));
 const report=monthlyReport(tx,month),filtered=tx.filter(t=>t.occurredAt.slice(0,7)===month);
 return (
  <main className="pb-4">
    {/* 머리 — 홈 이동은 페이지를 옮겨가는 보조 수단일 뿐입니다 */}
    <header className="pt-3">
      <Link prefetch={false} href="/" className="inline-flex min-h-[28px] items-center gap-1 text-[11.5px] font-bold text-slate-500">
        <span aria-hidden>←</span> 홈
      </Link>
      <h1 className="t-title mt-1">처분 리포트</h1>
      <p className="sub mt-1">이 달에 처분을 마친 자산의 돈 흐름을 정리합니다.</p>
    </header>

    {/* 조회 월 */}
    <div className="mt-3 flex items-center justify-between gap-3">
      <span className="t-cap text-slate-400">조회 월</span>
      <select
        aria-label="조회 월"
        value={month}
        onChange={e=>M(e.target.value)}
        className="num max-w-[60%] rounded-[9px] border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] font-bold text-slate-800"
      >
        {monthChoices(tx).map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}
      </select>
    </div>

    {/* 처분 요약 — 숫자 중심 summary */}
    <section className="card card-pad mt-2.5">
      <h2 className="h-sec">처분 요약</h2>
      {report.count===0 ? (
        <>
          <p className="sub mt-2">이 달에 완료된 처분이 없습니다.</p>
          <p className="sub-2 mt-1">조회 월을 바꾸거나, 처분 관리에서 기록을 완료하면 이곳에 집계됩니다.</p>
        </>
      ) : (
        <>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="t-note font-semibold text-slate-500">처분 완료</span>
            <span className="num text-[18px] font-extrabold leading-none text-slate-900">
              {report.count}
              <span className="ml-[3px] text-[11.5px] font-bold text-slate-400">건</span>
            </span>
          </div>
          <div className="mt-3 border-t border-slate-100">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="t-note font-semibold text-slate-500">수입</span>
              <Big n={report.proceeds} />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 py-2.5">
              <span className="t-note font-semibold text-slate-500">지출</span>
              <Big n={report.costs} />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 py-2.5">
              <span className="t-note font-bold text-slate-700">순수익 · 수입 − 지출</span>
              <Big n={report.net} signed tone={report.net>0?'gain':report.net<0?'loss':undefined} />
            </div>
          </div>
          <div className="mt-1.5 rounded-[9px] bg-slate-50 px-3 py-1">
            <div className="stmt-row">
              <span className="stmt-label">반환할 보증금</span>
              <strong className="stmt-value num text-slate-700">{formatKrw(report.depositsHeld)}</strong>
            </div>
            <div className="stmt-row">
              <span className="stmt-label">구매 취소 환불</span>
              <strong className="stmt-value num text-slate-700">{formatKrw(report.refunds)}</strong>
            </div>
          </div>
          <p className="sub-2 mt-2">보증금·구매 취소 환불은 판매 수익에 포함하지 않았습니다.</p>
        </>
      )}
      <button
        className="btn-ghost mt-3 w-full"
        onClick={()=>downloadFile(`livfolio-ledger-${month}.csv`,transactionsCsv(filtered,assets),'text/csv;charset=utf-8')}
      >
        <span className="inline-flex items-center justify-center gap-[6px]">
          <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden>
            <path d="M10 3.5v9M6.5 9l3.5 3.5L13.5 9M4 16.5h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          이 달 장부 다운로드
        </span>
      </button>
    </section>

    <section className="card card-pad mt-2.5">
      <h3 className="h-sec">일일 사용 비용</h3>
      {usage.count?
        <>
          <p className="num mt-2 text-[22px] font-extrabold">하루 {Math.abs(usage.dailyCost??0).toLocaleString('ko-KR',{maximumFractionDigits:1})}원{(usage.dailyCost??0)<0?' 이익':''}</p>
          <p className="sub mt-1">판매 {usage.count}건 · 보유 기간 합계 {usage.totalDays}일</p>
          <p className="sub mt-1">판매 비용 포함: 하루 {Math.abs(usage.netDailyCost??0).toLocaleString('ko-KR',{maximumFractionDigits:1})}원{(usage.netDailyCost??0)<0?' 이익':''}</p>
        </>
      :<p className="sub mt-2">구매일·구매가·대금 받은 날이 있는 판매를 완료하면 표시됩니다.</p>}
      <p className="sub-2 mt-2">구매가와 처분 금액의 차액 합계 ÷ 보유 일수 합계. 여러 자산의 날짜가 겹칠 수 있어 내 하루 전체 지출이나 실제 대여 요금은 아닙니다.{usage.excluded?` 날짜·자산 정보 누락 또는 중복 판매 ${usage.excluded}건 제외.`:''}</p>
    </section>

    <section className="card card-pad mt-2.5">
      <h3 className="h-sec">방법별 집계</h3>
      {report.byMethod.map(m=><div key={m.key} className="stmt-row"><span>{m.label} · {m.count}건</span><strong>{formatSignedKrw(m.net)}</strong></div>)}
      {report.count===0?<p className="sub mt-2">완료된 기록이 없습니다. 진행 중인 기록은 합계에 포함되지 않습니다.</p>:null}
    </section>

    <section className="card card-pad mt-2.5">
      <h3 className="h-sec">예상과 실제</h3>
      {filtered.map(t=>{
        const d=cases.find(x=>x.id===t.disposalId);
        if(!d)return null;
        const c=comparison(d,t);
        return (
          <Link prefetch={false} key={t.id} href={`/disposals/view/?id=${encodeURIComponent(d.id)}`} className="block border-b py-3">
            <strong className="text-sm">{assets.find(a=>a.id===t.assetId)?.name??'자산'} · {getMethod(t.method).label}</strong>
            <p className="sub mt-1">예상 수입 {formatKrw(c.expectedIncome)} → 실제 {formatKrw(c.actualIncome)}</p>
            <p className="sub">차이 {c.incomeDiff===null?'예상 금액 미입력':formatSignedKrw(c.incomeDiff)} · 예상 비용 대비 {c.costDiff===null?'비교 불가':formatSignedKrw(c.costDiff)}</p>
          </Link>
        );
      })}
      <p className="sub-2 mt-2">예상 금액을 입력하지 않은 기록은 0원으로 간주하지 않습니다.</p>
    </section>
  </main>
 );
}
