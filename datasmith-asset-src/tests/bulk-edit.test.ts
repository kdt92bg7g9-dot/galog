import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {buildEditCsv,prepareBulkEdit,lockReason,EDIT_COLUMNS,type EditSnapshot,type EditContext} from '@/lib/bulkEdit';
import {parseDelimited} from '@/lib/bulkImport';
import type {Asset,DisposalCase,DisposalTransaction} from '@/lib/types';
import {OWNER_STAGES} from '@/lib/listing';
import {getMethod,missingForStage} from '@/lib/disposal';
const base:Asset={id:'a1',workspaceId:'w1',name:'아이폰',category:'electronics',status:'in_use',quantity:1,isPackage:false,createdAt:'2026-10-30T10:00:00Z',updatedAt:'2026-10-30T10:00:00Z',createdBy:'u1',updatedBy:'u1',purchasePrice:1000000,purchaseDate:'2026-01-01',useStartDate:'2026-02-01',serialNumber:'001234',memo:'쉼표, 따옴표 "메모"\n두 번째 줄',usefulLifeYears:5,residualValue:100};
const snapshot:EditSnapshot={token:'file-1',userId:'u1',assets:[base],exportedAt:'2026-10-31T10:00:00Z'};
const ctx:EditContext={snapshot,userId:'u1',assets:[base],disposals:[],transactions:[],now:'2026-10-31T11:00:00Z'};
const csv=()=>buildEditCsv(snapshot,[],[]);
const saveTable=(rows:string[][])=>'\uFEFF'+rows.map(r=>r.map(c=>'"'+c.replace(/"/g,'""')+'"').join(',')).join('\r\n');
function edit(field:string,value:string,source=csv()){
 const rows=parseDelimited(source);
 const i=rows[0].findIndex(h=>h.replace(/^\[수정금지\]\s*/,'')===field);
 if(i<0)throw Error(field);rows[1][i]=value;return saveTable(rows);
}
const disposal={id:'d1',assetId:'a1',method:'sell',stage:'draft',money:{}} as DisposalCase;
describe('일괄 수정 원본 CSV와 검증',()=>{
 it('전체 자산 필드를 내보내고 그대로 올리면 변경 0건',()=>{
  const result=prepareBulkEdit(csv(),ctx);expect(result.issues).toEqual([]);expect(result.changes).toEqual([]);
  for(const key of Object.keys(base))expect(EDIT_COLUMNS.some(c=>c.key===key)).toBe(true);
 });
 it('구매가·사용시작일·원본 식별정보 유지',()=>{
  const r=prepareBulkEdit(edit('자산이름','새 이름'),ctx);
  expect(r.issues).toEqual([]);expect(r.changes[0]).toMatchObject({...base,name:'새 이름',updatedAt:ctx.now,updatedBy:'u1'});
 });
 it('구매일과 가격을 비워도 오늘/0을 대입하지 않음',()=>{
  const r=prepareBulkEdit(edit('구매가격','',edit('구매일','')),ctx);
  expect(r.issues).toEqual([]);expect(r.changes[0].purchasePrice).toBeUndefined();expect(r.changes[0].purchaseDate).toBeUndefined();
 });
 it('필수값 누락 상세 오류',()=>{
  for(const field of ['자산이름','수량','카테고리']){
   const r=prepareBulkEdit(edit(field,''),ctx);expect(r.issues.some(i=>i.field===field&&i.row===2)).toBe(true);expect(r.changes).toEqual([]);
  }
 });
 it('잘못된 날짜·수량·금액·카테고리 모두 차단',()=>{
  for(const [field,value] of [['사용시작일','2026-02-31'],['구매일','어제'],['수량','0'],['구매가격','-200'],['카테고리','???'],['잔존가치','2000000']]){
   expect(prepareBulkEdit(edit(field,value),ctx).issues.length).toBeGreaterThan(0);
  }
 });
 it('처분 시작만 했어도 변경을 막음',()=>{
  const r=prepareBulkEdit(edit('자산이름','변경'),{...ctx,disposals:[disposal]});expect(r.issues.some(i=>i.field==='수정제한')).toBe(true);expect(r.changes).toEqual([]);
 });
 it('완료 거래만 남아 있어도 막음',()=>{
  const tx={id:'t1',assetId:'a1'} as DisposalTransaction;
  expect(lockReason(base,[],[tx])).toBeTruthy();expect(prepareBulkEdit(csv(),{...ctx,transactions:[tx]}).issues.length).toBeGreaterThan(0);
 });
 it('파일 다운로드 후 처분이 생기면 최종 검사에서 차단',()=>{
  const source=edit('자산이름','새 이름');expect(prepareBulkEdit(source,ctx).changes).toHaveLength(1);
  expect(prepareBulkEdit(source,{...ctx,disposals:[disposal]}).changes).toHaveLength(0);
 });
 it('파일 다운로드 후 다른 기기에서 자산을 수정했으면 차단',()=>{
  const r=prepareBulkEdit(edit('자산이름','새 이름'),{...ctx,assets:[{...base,memo:'다른 기기 수정'}]});expect(r.issues.some(i=>i.field==='동시 수정')).toBe(true);expect(r.changes).toHaveLength(0);
 });
 it('삭제되거나 계정이 바뀌면 차단',()=>{
  expect(prepareBulkEdit(csv(),{...ctx,assets:[]}).issues.length).toBeGreaterThan(0);
  expect(prepareBulkEdit(csv(),{...ctx,userId:'u2'}).issues.length).toBeGreaterThan(0);
  expect(prepareBulkEdit(csv(),{...ctx,snapshot:null}).issues.length).toBeGreaterThan(0);
 });
 it('상태·관리 필드·파일번호 변조를 막음',()=>{
  for(const [field,value] of [['상태','판매 완료'],['등록자','u2'],['공간번호','other'],['수정파일번호','other']])expect(prepareBulkEdit(edit(field,value),ctx).issues.length).toBeGreaterThan(0);
 });
 it('자산번호 중복 차단',()=>{
  const rows=parseDelimited(csv());rows.push(rows[1]);const r=prepareBulkEdit(saveTable(rows),ctx);expect(r.issues.some(i=>i.field==='자산번호')).toBe(true);
 });
 it('한 행이 막히면 다른 정상 행도 반영하지 않음',()=>{
  const second={...base,id:'a2',name:'가방'};const snap={...snapshot,assets:[base,second]};
  const source=edit('자산이름','바꾼 이름',buildEditCsv(snap,[],[]));
  const r=prepareBulkEdit(source,{...ctx,snapshot:snap,assets:[base,second],disposals:[{...disposal,assetId:'a2'}]});expect(r.issues.length).toBeGreaterThan(0);expect(r.changes).toEqual([]);
 });
 it('제외한 행은 삭제하지 않으며 파일 대상만 변경',()=>{
  const second={...base,id:'a2'};const r=prepareBulkEdit(edit('자산이름','수정'),{...ctx,assets:[base,second]});expect(r.changes.map(a=>a.id)).toEqual(['a1']);
 });
 it('CSV 수식 문자를 보호하고 원문을 보존',()=>{
  for(const name of ['=1+2','+SUM(A1)','@test',"'=test",'-2']){
   const a={...base,name};const snap={...snapshot,assets:[a]};const source=buildEditCsv(snap,[],[]);
   expect(source).toContain("'");const r=prepareBulkEdit(source,{...ctx,snapshot:snap,assets:[a]});expect(r.issues).toEqual([]);expect(r.changes).toEqual([]);
  }
 });
 it('열 변조·잘못된 따옴표·칸 수 불일치 거절',()=>{
  expect(prepareBulkEdit(csv().replace('자산번호','번호'),ctx).issues.length).toBeGreaterThan(0);
  expect(prepareBulkEdit(csv()+'"',ctx).issues.length).toBeGreaterThan(0);
  const rows=parseDelimited(csv());rows[1].pop();expect(prepareBulkEdit(saveTable(rows),ctx).issues.length).toBeGreaterThan(0);
 });
 it('판매완료 등 처분 상태는 기록이 없어도 보호',()=>{
  expect(lockReason({...base,status:'sold'},[],[])).toBeTruthy();
 });
});
describe('요청한 폼 변경',()=>{
 it('구매 순서 1~10차 및 모름',()=>{expect(OWNER_STAGES).toEqual([...Array.from({length:10},(_,i)=>`${i+1}차`),'모름']);});
 it('판매의 구매자명만 선택으로 변경, 다른 경로의 상대방 필수 유지',()=>{
  expect(getMethod('sell').requires.recipient).toBe(false);expect(getMethod('lend').requires.recipient).toBe(true);
  const issues=missingForStage(getMethod('sell'),{...disposal,stage:'terms',conditionScore:9});expect(issues.some(i=>i.includes('구매자'))).toBe(false);
 });
 it('사용 시작일 등록/수정/상세 연결, 채널 datalist 제거',()=>{
  const form=readFileSync('components/AssetForm.tsx','utf8');expect(form).toContain('useStartDate: form.useStartDate || undefined');expect(form).toContain('사용 시작일 · 선택');
  expect(readFileSync('app/assets/view/page.tsx','utf8')).toContain('asset.useStartDate');
  const listing=readFileSync('components/ListingComposer.tsx','utf8');expect(listing).not.toContain('listing-channels');expect(listing).toContain('내 구매 순서');
 });
});
