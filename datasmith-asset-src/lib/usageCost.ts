import {parseDateStrict,todayString} from './depreciation';
import type {Asset,DisposalTransaction} from './types';
export type UsageCostInput={purchasePrice?:number|null;purchaseDate?:string|null;salePrice?:number|null;recoveredAt?:string|null;sellingCosts?:number|null;asOf?:string};
export type UsageCostResult={ok:true;days:number;purchaseDate:string;recoveredAt:string;purchasePrice:number;salePrice:number;sellingCosts:number;totalCost:number;dailyCost:number;netTotalCost:number;netDailyCost:number}|{ok:false;code:'purchase_price'|'sale_price'|'costs'|'purchase_date'|'recovery_date'|'future_date'|'date_order'|'same_day';message:string};
const won=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
/** Calendar-day difference, not elapsed hours; same-day cases are deliberately not divided by zero. */
export function computeUsageCost(input:UsageCostInput):UsageCostResult{
 if(!won(input.purchasePrice))return {ok:false,code:'purchase_price',message:'구매가를 입력하면 계산할 수 있습니다.'};
 if(!won(input.salePrice))return {ok:false,code:'sale_price',message:'실제로 받은 판매 금액을 입력해 주시길 바랍니다.'};
 if(input.sellingCosts!=null&&!won(input.sellingCosts))return {ok:false,code:'costs',message:'배송비·수수료를 0원 이상의 정수로 입력해 주시길 바랍니다.'};
 const start=parseDateStrict(input.purchaseDate),end=parseDateStrict(input.recoveredAt);
 if(!start)return {ok:false,code:'purchase_date',message:'올바른 구매일을 입력해 주시길 바랍니다.'};
 if(!end)return {ok:false,code:'recovery_date',message:'대금을 받은 날을 입력하면 일일 사용 비용이 나옵니다.'};
 const today=parseDateStrict(input.asOf??todayString());if(!today||start>today||end>today)return {ok:false,code:'future_date',message:'미래 날짜로는 실제 사용 비용을 계산하지 않습니다.'};
 const days=Math.round((end.getTime()-start.getTime())/86400000);
 if(days<0)return {ok:false,code:'date_order',message:'대금을 받은 날이 구매일보다 빠릅니다. 날짜를 확인해 주시길 바랍니다.'};
 if(days===0)return {ok:false,code:'same_day',message:'구매일과 처분일이 같아 일일 사용 비용을 계산할 수 없습니다.'};
 const totalCost=input.purchasePrice-input.salePrice,sellingCosts=input.sellingCosts??0,netTotalCost=totalCost+sellingCosts;
 if(!Number.isSafeInteger(totalCost)||!Number.isSafeInteger(netTotalCost))return {ok:false,code:'costs',message:'계산 가능한 금액 범위를 넘었습니다.'};
 return {ok:true,days,purchaseDate:input.purchaseDate!,recoveredAt:input.recoveredAt!,purchasePrice:input.purchasePrice,salePrice:input.salePrice,sellingCosts,totalCost,dailyCost:totalCost/days,netTotalCost,netDailyCost:netTotalCost/days};
}
export function isSale(t:Pick<DisposalTransaction,'method'|'transferKind'>){return t.method==='sell'||t.method==='private_transfer'&&t.transferKind==='paid';}
export function costForTransaction(asset:Asset,t:DisposalTransaction,asOf?:string):UsageCostResult{
 return computeUsageCost({purchasePrice:t.purchasePrice??asset.purchasePrice,purchaseDate:t.purchaseDate??asset.purchaseDate,salePrice:t.income,recoveredAt:t.recoveredAt,sellingCosts:t.cost,asOf});
}
export function usageCostSummary(assets:Asset[],tx:DisposalTransaction[],asOf?:string){
 const sales=tx.filter(isSale),counts=new Map<string,number>();for(const t of sales)counts.set(t.assetId,(counts.get(t.assetId)??0)+1);
 let count=0,excluded=0,totalDays=0,totalCost=0,netTotalCost=0;
 for(const t of sales){const a=assets.find(a=>a.id===t.assetId);if(!a||counts.get(t.assetId)!>1){excluded++;continue;}const c=costForTransaction(a,t,asOf);if(!c.ok){excluded++;continue;}count++;totalDays+=c.days;totalCost+=c.totalCost;netTotalCost+=c.netTotalCost;}
 return {count,excluded,totalDays,totalCost,netTotalCost,dailyCost:totalDays?totalCost/totalDays:null,netDailyCost:totalDays?netTotalCost/totalDays:null};
}
