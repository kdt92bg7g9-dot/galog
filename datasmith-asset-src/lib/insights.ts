import {costForTransaction,isSale} from './usageCost';
import type { Asset, DisposalCase, DisposalTransaction } from './types';
import { summarizeLedger } from './ledger';
import { buildTransaction } from './disposal';

export const isHeld = (a: Asset) => !['sold','gifted','donated','traded_in','returned','disposed','lost'].includes(a.status);
export function comparison(d: DisposalCase, tx?: DisposalTransaction) {
  const expectedIncome = d.money?.incomeExpected;
  const expectedCost = d.money?.costExpected;
  const actualIncome = tx?.income ?? d.money?.incomeActual;
  const actualCost = tx?.cost ?? d.money?.costActual;
  return {
    expectedIncome, expectedCost, actualIncome, actualCost,
    incomeDiff: expectedIncome != null && actualIncome != null ? actualIncome - expectedIncome : null,
    costDiff: expectedCost != null && actualCost != null ? actualCost - expectedCost : null,
  };
}
export function monthlyReport(transactions: DisposalTransaction[], month: string) {
  return summarizeLedger(transactions.filter(t => t.occurredAt.slice(0,7) === month));
}
export function monthChoices(transactions: DisposalTransaction[]) {
  const now = new Date();
  return [...new Set([`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`, ...transactions.map(t => t.occurredAt.slice(0,7))])].sort().reverse();
}
export type Reminder = { id:string; label:string; date:string; days:number; href:string };
export function reminders(assets: Asset[], disposals: DisposalCase[], today: string): Reminder[] {
  const days = (d:string) => Math.round((Date.parse(d.slice(0,10)+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  const result:Reminder[] = [];
  assets.filter(isHeld).forEach(a => {
    if (a.warrantyEndDate && days(a.warrantyEndDate)>=0 && days(a.warrantyEndDate)<=30) result.push({id:`w_${a.id}`,label:`${a.name} 보증 종료`,date:a.warrantyEndDate,days:days(a.warrantyEndDate),href:`/assets/view/?id=${encodeURIComponent(a.id)}`});
  });
  disposals.filter(d => d.stage!=='complete').forEach(d => {
    if (d.scheduledAt && days(d.scheduledAt)<=7) result.push({id:d.id,label:`${assets.find(a=>a.id===d.assetId)?.name ?? '자산'} 인계 일정`,date:d.scheduledAt,days:days(d.scheduledAt),href:`/disposals/view/?id=${encodeURIComponent(d.id)}`});
  });
  return result.sort((a,b)=>a.days-b.days);
}
// 엑셀에서 수식으로 해석될 문자를 무력화합니다.
export function csvCell(value: unknown):string {
  let text = value == null ? '' : String(value);
  if (typeof value!=='number' && (/^[\t\r\n]/.test(text)||/^\s*[=+@-]/.test(text))) text = "'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
export function transactionsCsv(txs:DisposalTransaction[],assets:Asset[]) {
  const rows:unknown[][]=[['날짜','자산','방법','수입','지출','차액','보증금','환불금','구매가 대비 손익','구매일','대금 받은 날','보유 일수','일일 사용 비용','일일 사용 비용(판매 비용 포함)']];
  txs.forEach(t=>{const asset=assets.find(a=>a.id===t.assetId);const u=asset&&isSale(t)?costForTransaction(asset,t):null;rows.push([t.occurredAt.slice(0,10),assets.find(a=>a.id===t.assetId)?.name??t.assetId,t.method,t.income,t.cost,t.net,t.deposit,t.refund,t.realizedAmount??'구매가 미입력',t.purchaseDate??asset?.purchaseDate??'',t.recoveredAt??'',u?.ok?u.days:'',u?.ok?Math.round(u.dailyCost*100)/100:'',u?.ok?Math.round(u.netDailyCost*100)/100:'']);});
  return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
export function downloadFile(name:string, content:Blob|string, type='text/plain;charset=utf-8') {
  const url=URL.createObjectURL(typeof content==='string'?new Blob([content],{type}):content);
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
export function reconcileTransactions(disposals:DisposalCase[],assets:Asset[]) {
  return disposals.filter(d=>d.stage==='complete').flatMap(d=>{const asset=assets.find(a=>a.id===d.assetId); return asset?[buildTransaction(d,asset,d.completedAt)]:[];});
}
