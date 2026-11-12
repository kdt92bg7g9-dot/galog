import type {Asset, DisposalCase, DisposalTransaction} from './types';
import {BULK_COLUMNS, parsePrice} from './bulkImport';
import {CATEGORY_META, STATUS_META, normalizeCategory} from './categories';
import {parseDateStrict,parseDepMethodText,parseDepRateText,applyDepMethod,depMethodCellText} from './depreciation';
import {equivalent} from './autosync/journal';
import {parseShareFlag} from './bulkImport';
import {markedHeader, stripMarkRow} from './editGuide';

export type EditSnapshot={token:string;userId:string;assets:Asset[];exportedAt:string;
 /** 내려받을 때의 공유 설정(항목별). 예전 파일에는 없을 수 있습니다. */
 share?:Record<string,{asset:boolean;fixedCost:boolean}>};
export type EditIssue={row:number;field:string;message:string};
export type EditContext={userId:string;assets:Asset[];disposals:DisposalCase[];transactions:DisposalTransaction[];now:string;snapshot:EditSnapshot|null};
export const EDIT_LIMIT=300;
const EXTRA=[
  ['subCategory','세부카테고리'],['serialNumber','제품식별정보'],['description','설명'],
  ['usefulLifeYears','감가상각기간'],['residualValue','잔존가치'],['assigneeEmail','담당자이메일'],
  ['photoUrl','사진주소'],['workspaceId','공간번호'],['isPackage','묶음자산'],
  ['parentAssetId','상위자산번호'],['createdAt','등록시각'],['updatedAt','수정시각'],
  ['createdBy','등록자'],['updatedBy','수정자'],
] as const;
export const EDIT_COLUMNS=[{key:'id',header:'자산번호'},...BULK_COLUMNS.map(c=>({key:c.key,header:c.header})),...EXTRA.map(([key,header])=>({key,header}))];
/** 공유 칸: 1=함께 보기(공동), 0=나만 보기(개인). 서버 공유 설정에 반영합니다. */
const shareText=(scope?:{asset:boolean;fixedCost:boolean})=>scope&&(scope.asset||scope.fixedCost)?'1':'0';
export const SHARE_HEADER='공유';
const EDITABLE=new Set(['name','category','brand','model','purchaseDate','purchasePrice','purchaseVendor','warrantyEndDate','useStartDate','quantity','location','memo','share','subCategory','serialNumber','description','usefulLifeYears','residualValue','assigneeEmail','depMethod','depRate','marketValue','marketValueAt']);
const NUMBERS=new Set(['purchasePrice','quantity','usefulLifeYears','residualValue','marketValue']);
const DATES=new Set(['purchaseDate','warrantyEndDate','useStartDate','marketValueAt']);
const DEP_KEYS=new Set(['depMethod','depRate','marketValue','marketValueAt']);
const REQUIRED=new Set(['name','category','quantity']);
// CSV를 열 때 수식이 실행되지 않도록 보호하고 다시 읽을 때 원래 값으로 복원합니다.
export function safeCell(value:string){return /^[=+\-@\t\r]/.test(value)||/^'[=+\-@\t\r]/.test(value)?`'${value}`:value;}
function unprotect(value:string){return /^'[=+\-@\t\r]/.test(value)||/^''[=+\-@\t\r]/.test(value)?value.slice(1):value;}
function cell(value:string){return `"${safeCell(value).replace(/"/g,'""')}"`;}
function display(a:Asset,key:string):string{
 const v=(a as unknown as Record<string,unknown>)[key];
 if(v===undefined||v===null)return '';
 if(key==='category')return CATEGORY_META[normalizeCategory(v)].label;
 if(key==='status')return STATUS_META[a.status]?.label??String(v);
 if(key==='depMethod')return depMethodCellText(v);
 return typeof v==='object'?JSON.stringify(v):String(v);
}
export function lockReason(a:Asset,disposals:DisposalCase[],tx:DisposalTransaction[]):string|null{
 if(disposals.some(d=>d.assetId===a.id))return '처분 내역';
 if(tx.some(t=>t.assetId===a.id))return '거래 내역';
 if(['sold','gifted','donated','traded_in','returned','disposed','lent','selling','lost'].includes(a.status))return '처분 관련 상태';
 return null;
}
export function buildEditCsv(snapshot:EditSnapshot,disposals:DisposalCase[],tx:DisposalTransaction[]):string{
 const headers=[markedHeader('수정파일번호'),...EDIT_COLUMNS.map(c=>markedHeader(c.header)),markedHeader('수정제한')];
 const lines=[headers,...snapshot.assets.map(a=>[snapshot.token,...EDIT_COLUMNS.map(c=>c.key==='share'?shareText(snapshot.share?.[a.id]):display(a,c.key)),lockReason(a,disposals,tx)?'수정 불가: 처분·거래 내역 또는 처분 관련 상태':''])];
 return '\uFEFF'+lines.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
export type EditPlan={issues:EditIssue[];changes:Asset[];count:number;
 /** 공유 설정을 바꾼 항목 (서버 공유 설정에 반영) */
 shareChanges?:{assetId:string;share:boolean}[]};
/** 전체 CSV를 검사하고 오류가 하나라도 있으면 변경 목록을 비웁니다. */
export function prepareBulkEdit(text:string,ctx:EditContext):EditPlan{
 const issues:EditIssue[]=[];const changes:Asset[]=[];const shareChanges:{assetId:string;share:boolean}[]=[];
 const fail=(row:number,field:string,message:string)=>issues.push({row,field,message});
 const headers=['수정파일번호',...EDIT_COLUMNS.map(c=>c.header),'수정제한'];
 const parsed=parseEditCsv(text);
 const table=parsed.rows;
 if(parsed.error)fail(0,'파일',parsed.error);
 if(table.length)table[0]=stripMarkRow(table[0]);
 if(!table.length||JSON.stringify(table[0])!==JSON.stringify(headers))fail(1,'머리글','일괄 수정 전용 양식이 아닙니다. 현재 화면에서 새 파일을 내려받아 사용해 주시길 바랍니다. 열 이름과 순서를 변경하지 마시길 바랍니다.');
 if(!ctx.userId||!ctx.snapshot||ctx.snapshot.userId!==ctx.userId)fail(0,'계정','이 계정에서 내려받은 수정 파일을 확인할 수 없습니다. 같은 계정에서 다시 내려받으시길 바랍니다.');
 if(table.length<2)fail(0,'파일','수정할 자산이 없습니다.');
 if(table.length-1>EDIT_LIMIT)fail(0,'파일',`한 번에 ${EDIT_LIMIT}건까지만 수정할 수 있습니다. 행을 나누어 업로드해 주시길 바랍니다.`);
 if(issues.length)return {issues,changes:[],count:0};
 const snapshot=ctx.snapshot!;
 const seen=new Set<string>();
 table.slice(1).forEach((raw,i)=>{
  const row=i+2;const prior=issues.length;
  if(raw.length!==headers.length){fail(row,'열 개수',`칸 수가 ${raw.length}개입니다. 양식의 ${headers.length}개 칸을 유지해 주시길 바랍니다.`);return;}
  const r=raw.map(unprotect);const id=r[1];
  if(r[0]!==snapshot.token){fail(row,'수정파일번호','다른 수정 파일이거나 파일번호가 변경됐습니다.');return;}
  if(seen.has(id)){fail(row,'자산번호','같은 자산번호가 파일에 두 번 들어 있습니다.');return;}seen.add(id);
  const original=snapshot.assets.find(a=>a.id===id);const current=ctx.assets.find(a=>a.id===id);
  if(!original||!current){fail(row,'자산번호','내려받은 목록에 없는 번호이거나 이미 삭제된 자산입니다.');return;}
  if(lockReason(current,ctx.disposals,ctx.transactions)){fail(row,'수정제한','처분·거래 내역 또는 처분 관련 상태가 있어 일괄 수정할 수 없습니다. 그 행을 파일에서 제외하고 처분 화면에서 개별 수정해 주시길 바랍니다.');}
  if(!equivalent(original,current))fail(row,'동시 수정','파일을 내려받은 뒤 자산 정보가 변경됐습니다. 덮어쓰지 않았습니다. 새 파일을 내려받으시길 바랍니다.');
  const updated={...current} as unknown as Record<string,unknown>;let touchedDep=false;
  EDIT_COLUMNS.forEach((c,index)=>{
   const value=r[index+1];
   if(!EDITABLE.has(c.key)){
    if(value!==display(original,c.key))fail(row,c.header,'수정할 수 없는 관리 항목입니다. 원래 값을 유지해 주시길 바랍니다.');return;
   }
   if(REQUIRED.has(c.key)&&!value.trim()){fail(row,c.header,'필수값이 비어 있습니다. 값을 임의로 입력하지 않았습니다.');return;}
   if(c.key!=='share'&&value===display(original,c.key))return;
   if(!value.trim()){delete updated[c.key];return;}
   // 공유 칸 — 자산 값이 아니라 서버 공유 설정이라, 저장 목록이 아닌 shareChanges에 담습니다.
   if(c.key==='share'){
    const want=parseShareFlag(value);
    if(want===null){fail(row,c.header,'공유 칸은 0(나만 보기) 또는 1(함께 보기)로 입력해 주시길 바랍니다.');return;}
    const desired=want===1;
    const before=shareText(snapshot.share?.[id])==='1';
    if(desired!==before)shareChanges.push({assetId:id,share:desired});
    return;
   }
   if(c.key==='category'){
    const found=Object.entries(CATEGORY_META).find(([key,m])=>key!=='clothing'&&(m.label===value||key===value));
    if(!found)fail(row,c.header,'양식에 있는 카테고리 이름을 입력해 주시길 바랍니다.');else updated.category=found[0];return;
   }
   if(c.key==='depMethod'){const m=parseDepMethodText(value);if(m===null)fail(row,c.header,'정액 · 정률 · 직접 입력 중에서 적어 주시길 바랍니다. 비우면 정액입니다.');else{touchedDep=true;if(m==='straight')delete updated.depMethod;else updated.depMethod=m;}return;}
   if(c.key==='depRate'){const n=parseDepRateText(value);if(n===null)fail(row,c.header,'연 감가율은 0보다 크고 100보다 작은 숫자(%)로 입력해 주시길 바랍니다.');else{touchedDep=true;updated.depRate=n;}return;}
   if(NUMBERS.has(c.key)){
    const n=parsePrice(value);
    if(n===null||c.key==='quantity'&&n<1||c.key==='usefulLifeYears'&&(n<1||n>100))fail(row,c.header,c.key==='quantity'?'1 이상의 정수를 입력해 주시길 바랍니다.':c.key==='usefulLifeYears'?'1~100 사이의 정수를 입력해 주시길 바랍니다.':'0 이상의 원화 정수를 입력해 주시길 바랍니다.');else updated[c.key]=n;return;
   }
   if(DATES.has(c.key)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!parseDateStrict(value))fail(row,c.header,'실제로 존재하는 날짜를 YYYY-MM-DD 형식으로 입력해 주시길 바랍니다.');else updated[c.key]=value;return;
   }
   if(c.key==='assigneeEmail'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)){fail(row,c.header,'이메일 주소 형식을 확인해 주시길 바랍니다.');return;}
   if(value.length>(c.key==='name'?120:10000)){fail(row,c.header,'입력한 내용이 너무 깁니다.');return;}
   updated[c.key]=value;
  });
  if(touchedDep||EDIT_COLUMNS.some(c=>DEP_KEYS.has(c.key)&&display(original,c.key)!==r[EDIT_COLUMNS.findIndex(x=>x.key===c.key)+1])){
   const m=updated.depMethod==='rate'||updated.depMethod==='manual'?updated.depMethod:'straight';
   if(m==='straight'&&!original.depMethod&&(updated.depRate!==undefined||updated.marketValue!==undefined||updated.marketValueAt!==undefined))fail(row,'감가방식','연감가율·현재시세·시세입력일을 쓰려면 감가방식에 정률 또는 직접 입력을 적어 주시길 바랍니다.');
   if(m==='rate'&&typeof updated.depRate!=='number')fail(row,'연감가율','정률은 연 감가율(%)을 함께 입력해 주시길 바랍니다.');
   if(m==='manual'&&(typeof updated.marketValue!=='number'||typeof updated.marketValueAt!=='string'))fail(row,'현재시세','직접 입력은 현재시세와 시세입력일을 함께 입력해 주시길 바랍니다.');
   if(issues.length===prior){const cleaned=applyDepMethod(updated,m==='straight'?null:{method:m,rate:updated.depRate as number|undefined,marketValue:updated.marketValue as number|undefined,marketValueAt:updated.marketValueAt as string|undefined});for(const k of Object.keys(updated))delete updated[k];Object.assign(updated,cleaned);}
  }
  if(typeof updated.purchasePrice==='number'&&typeof updated.residualValue==='number'&&updated.residualValue>updated.purchasePrice)fail(row,'잔존가치','잔존가치는 구매가격보다 클 수 없습니다.');
  if(issues.length===prior&&!equivalent(current,updated))changes.push({...updated,updatedAt:ctx.now,updatedBy:ctx.userId} as Asset);
  if(issues.length!==prior)for(let k=shareChanges.length-1;k>=0;k--)if(shareChanges[k].assetId===id)shareChanges.splice(k,1);
 });
 return {issues,changes:issues.length?[]:changes,count:table.length-1,shareChanges:issues.length?[]:shareChanges};
}

/** 잘못된 따옴표·파일 손상을 허용하지 않는 수정 전용 CSV 검사 */
function parseEditCsv(source:string):{rows:string[][];error:string|null}{
 const text=source.replace(/^\uFEFF/,'');const rows:string[][]=[];
 let row:string[]=[],value='',quoted=false,closed=false;
 const nextCell=()=>{row.push(value);value='';closed=false;};
 const nextRow=()=>{nextCell();rows.push(row);row=[];};
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){
   if(ch==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}
   else value+=ch;
   continue;
  }
  if(ch===','){nextCell();continue;}
  if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;nextRow();continue;}
  if(ch==='"'&&value===''&&!closed){quoted=true;continue;}
  if(closed||ch==='"')return {rows:[],error:'따옴표 또는 구분 기호가 잘못됐습니다. 원본 파일에서 UTF-8 CSV로 다시 저장해 주시길 바랍니다.'};
  value+=ch;
 }
 if(quoted)return {rows:[],error:'따옴표가 닫히지 않았습니다. CSV로 다시 저장해 주시길 바랍니다.'};
 if(value!==''||row.length||closed)nextRow();
 while(rows.length&&rows[rows.length-1].every(c=>!c.trim()))rows.pop();
 if(rows.slice(1).some(r=>r.every(c=>!c.trim())))return {rows:[],error:'중간에 빈 행이 있습니다. 빈 행을 제거하고 다시 업로드해 주시길 바랍니다.'};
 return {rows,error:null};
}
export function editDifferences(before:Asset,after:Asset){
 return EDIT_COLUMNS.filter(c=>EDITABLE.has(c.key)&&display(before,c.key)!==display(after,c.key)).map(c=>({field:c.header,before:display(before,c.key),after:display(after,c.key)}));
}

/** 화면·엑셀에서 값 하나를 글자로 볼 때 (규칙을 두 벌로 만들지 않기 위해 내보냅니다) */
export function displayAssetValue(a:Asset,key:string){return display(a,key);}
/** 내려받을 때 쓰는 열 목록 */
export function editColumnsForExport(){return EDIT_COLUMNS.map(c=>({key:c.key,header:c.header}));}
