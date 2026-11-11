'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {loadAssets,loadDisposals,loadTransactions} from '@/lib/storage';
import {reminders,isHeld} from '@/lib/insights';
import {todayString} from '@/lib/depreciation';
export default function InsightPanel(){
 const [summary,setSummary]=useState({held:0,pending:0,completed:0});
 const [items,setItems]=useState<ReturnType<typeof reminders>>([]);
 useEffect(()=>{const a=loadAssets(),d=loadDisposals();setSummary({held:a.filter(isHeld).length,pending:d.filter(x=>x.stage!=='complete').length,completed:loadTransactions().length});setItems(reminders(a,d,todayString()));},[]);
 useRemoteRefresh(()=>{const a=loadAssets(),d=loadDisposals();setSummary({held:a.filter(isHeld).length,pending:d.filter(x=>x.stage!=='complete').length,completed:loadTransactions().length});setItems(reminders(a,d,todayString()));});
 return <section className="card card-pad"><div className="flex justify-between"><h3 className="h-sec">자산 현황</h3><Link prefetch={false} href="/reports/" className="text-blue-700 text-sm font-bold">보고서 ›</Link></div><p className="mt-2 text-sm">보유 <strong>{summary.held}개</strong> · 처분 준비 <strong>{summary.pending}건</strong> · 완료 <strong>{summary.completed}건</strong></p>{items.map(x=><Link prefetch={false} key={x.id} href={x.href} className="stmt-row"><span className="text-sm">{x.label}</span><strong className="text-sm">{x.days<0?`${-x.days}일 지남`:x.days===0?'오늘':`${x.days}일 후`}</strong></Link>)}{items.length===0?<p className="sub-2 mt-2">다가오는 인계 일정·30일 이내 보증 만료가 없습니다.</p>:null}<p className="sub-2 mt-2">앱을 열었을 때 확인하는 일정입니다. 푸시 알림은 아직 보내지 않습니다.</p></section>;
}
