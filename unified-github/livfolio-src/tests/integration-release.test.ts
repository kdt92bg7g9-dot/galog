import 'fake-indexeddb/auto';
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {comparison,csvCell,isHeld,monthlyReport,reminders,transactionsCsv} from '../lib/insights';
import {parseBackup,collectBackup,restoreBackup} from '../lib/backup';
import {setDataScope,saveAssets,saveDisposals,saveTransactions,upsertMarketSample,loadMarketSamples,saveListingTemplates,loadListingTemplates,loadAssets} from '../lib/storage';
import {saveEvidence,listEvidence} from '../lib/photos';
import type {Asset,DisposalCase,DisposalTransaction,EvidencePhoto} from '../lib/types';
const now='2026-10-31T00:00:00.000Z';
const asset:Asset={id:'a',workspaceId:'ws',name:'=悪意',category:'electronics',quantity:1,isPackage:false,status:'in_use',purchasePrice:100000,createdAt:now,updatedAt:now,createdBy:'x',updatedBy:'x',warrantyEndDate:'2026-11-05'};
const record:DisposalCase={id:'d',assetId:'a',workspaceId:'ws',method:'sell',stage:'complete',approvedByUser:true,createdAt:now,updatedAt:now,money:{incomeExpected:50000,incomeActual:45000,costExpected:1000,costActual:2000}};
const tx:DisposalTransaction={id:'tx',disposalId:'d',assetId:'a',workspaceId:'ws',method:'sell',occurredAt:now,income:45000,cost:2000,net:43000,deposit:3000,refund:5000,realizedKind:'loss',realizedAmount:-57000};
const pic:EvidencePhoto={id:'pic',disposalId:'d',assetId:'a',fileName:'p.jpg',mime:'image/jpeg',bytes:3,width:2,height:2,sha256:'abc',capturedAt:now};
const store=new Map<string,string>();
beforeEach(()=>{
 vi.stubGlobal('window',{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)},dispatchEvent:()=>{}});
 vi.stubGlobal('FileReader',class{result='';onload?:()=>void;onerror?:()=>void;readAsDataURL(blob:Blob){blob.arrayBuffer().then(ab=>{this.result='data:'+blob.type+';base64,'+Buffer.from(ab).toString('base64');this.onload?.();}).catch(()=>this.onerror?.());}});
 store.clear();setDataScope('integration-test-user');
});
describe('통합 리포트',()=>{
 it('종료한 자산은 보유 자산에 넣지 않는다',()=>{expect(isHeld(asset)).toBe(true);expect(isHeld({...asset,status:'sold'})).toBe(false);expect(isHeld({...asset,status:'lent'})).toBe(true);});
 it('예상 수입·비용과 실제를 구분한다',()=>{const c=comparison(record,tx);expect(c.incomeDiff).toBe(-5000);expect(c.costDiff).toBe(1000);});
 it('예상 미입력은 0이 아니라 비교 불가',()=>expect(comparison({...record,money:{}},tx).incomeDiff).toBeNull());
 it('월별 수익에 보증금과 환불을 섞지 않는다',()=>{const r=monthlyReport([tx],'2026-10');expect(r.proceeds).toBe(45000);expect(r.net).toBe(43000);expect(r.refunds).toBe(5000);});
 it('다른 월 거래 제외',()=>expect(monthlyReport([tx],'2026-09').count).toBe(0));
 it('보증 종료가 다가오면 홈 일정에 나온다',()=>{expect(reminders([asset],[],'2026-10-31')[0].days).toBe(5);});
 it('판매 완료 자산 보증은 알리지 않는다',()=>expect(reminders([{...asset,status:'sold'}],[],'2026-10-31')).toHaveLength(0));
 it('완료된 인계 일정은 알리지 않는다',()=>expect(reminders([],[{...record,scheduledAt:'2026-10-31'}],'2026-10-31')).toHaveLength(0));
 it('CSV 수식 공격 방지',()=>{expect(csvCell('=HYPERLINK("bad")')).toMatch(/^"'/);expect(csvCell('@command')).toMatch(/^"'/);});
 it('CSV에는 환불·보증금 별도 열',()=>{const csv=transactionsCsv([tx],[asset]);expect(csv).toContain('보증금');expect(csv).toContain('환불금');expect(csv.startsWith('\uFEFF')).toBe(true);});
});
describe('사진 포함 확장 백업',()=>{
 it('시세·판매 서식을 함께 백업하고 복원한다',async()=>{
 saveAssets([asset]);saveDisposals([record]);saveTransactions([tx]);
 upsertMarketSample({id:'m',assetId:'a',basis:'asking_price',price:50000,sourceLabel:'직접',collectedAt:now});saveListingTemplates([{id:'tpl',name:'기본',place:'역'}]);
 await saveEvidence(pic,new Blob(['abc'],{type:'image/jpeg'}));
 const payload=await collectBackup();expect(payload.counts.photos).toBe(1);expect(payload.data.market).toHaveLength(1);expect(payload.data.templates).toHaveLength(1);
 const parsed=parseBackup(JSON.stringify(payload));expect(parsed.ok).toBe(true);
 setDataScope('restore-test');if(parsed.ok){const restored=await restoreBackup(parsed.payload,'merge');expect(restored.photos).toBe(1);expect(loadAssets()).toHaveLength(1);expect(loadMarketSamples()).toHaveLength(1);expect(loadListingTemplates()[0].name).toBe('기본');expect((await listEvidence('d'))[0].blob.size).toBe(3);}
 });
 it('옛 schema 1 백업도 읽는다',()=>{const parsed=parseBackup(JSON.stringify({app:'assetly',schema:1,data:{assets:[],disposals:[]}}));expect(parsed.ok).toBe(true);});
 it('다른 계정 사진을 같은 처분 번호로도 볼 수 없다',async()=>{
 setDataScope('account-a');await saveEvidence(pic,new Blob(['private']));expect(await listEvidence('d')).toHaveLength(1);
 setDataScope('account-b');expect(await listEvidence('d')).toHaveLength(0);
 setDataScope('account-a');expect(await listEvidence('d')).toHaveLength(1);
 });
 it('다른 계정 시세를 읽을 수 없다',()=>{
 setDataScope('one');upsertMarketSample({id:'m',assetId:'a',basis:'asking_price',price:100,sourceLabel:'x',collectedAt:now});setDataScope('two');expect(loadMarketSamples()).toHaveLength(0);
 });
});
