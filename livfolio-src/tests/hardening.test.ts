import 'fake-indexeddb/auto';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {validateRecord,validateRows,safePhotoDataUrl} from '../lib/recordValidation';
import {setDataScope,currentScope,loadPrefs,savePrefs,saveAssets,loadAssets,commitRecords,saveDisposals} from '../lib/storage';
import {readJournal} from '../lib/autosync/journal';
import {beginMaintenance,isMaintenance} from '../lib/autosync/maintenance';
import {parseBackup,restoreBackup,collectBackup} from '../lib/backup';
import {csvCell} from '../lib/insights';
import {saveEvidence,listEvidence,deleteEvidence} from '../lib/photos';
import {readFileSync,existsSync} from 'node:fs';
import type {Asset,DisposalCase,EvidencePhoto} from '../lib/types';
const now='2026-10-31T00:00:00.000Z';
const asset:Asset={id:'a',workspaceId:'w',name:'내 자산',category:'electronics',quantity:1,isPackage:false,status:'in_use',createdAt:now,updatedAt:now,createdBy:'u',updatedBy:'u'};
const disposal:DisposalCase={id:'d',assetId:'a',workspaceId:'w',method:'sell',stage:'draft',approvedByUser:false,createdAt:now,updatedAt:now};
const photo:EvidencePhoto={id:'p',assetId:'a',disposalId:'d',fileName:'a.jpg',mime:'image/jpeg',bytes:3,width:1,height:1,sha256:'abc',capturedAt:now};
let store:Map<string,string>,failure:string|null;
beforeEach(()=>{store=new Map();failure=null;vi.stubGlobal('window',{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{if(failure===k)throw Error('QuotaExceededError');store.set(k,v);},removeItem:(k:string)=>store.delete(k)},dispatchEvent:()=>{}});setDataScope('hardening-'+crypto.randomUUID());});
afterEach(()=>{vi.unstubAllGlobals();});
const backup=(data:Record<string,unknown>)=>JSON.stringify({app:'assetly',schema:2,data:{assets:[],disposals:[],...data}});
describe('백업 사전 검사',()=>{
 it('손상 자산 거부',()=>expect(parseBackup(backup({assets:[{id:'a'}]})).ok).toBe(false));
 it('중복 번호 거부',()=>expect(parseBackup(backup({assets:[asset,asset]})).ok).toBe(false));
 it('잘못된 상태 거부',()=>expect(parseBackup(backup({assets:[{...asset,status:'unknown'}]})).ok).toBe(false));
 it('처분 금액 NaN/음수 거부',()=>{expect(validateRecord('disposals',{...disposal,money:{incomeActual:-1}})).toBe(false);expect(validateRecord('disposals',{...disposal,money:{incomeActual:NaN}})).toBe(false);});
 it('8가지 처분 경로 허용',()=>{for(const method of ['sell','private_transfer','donation','trade_in','lend','recycle','discard','return_refund'])expect(validateRecord('disposals',{...disposal,method})).toBe(true);});
 it('사진 위장 HTML/SVG 거부',()=>{expect(safePhotoDataUrl('data:image/svg+xml;base64,PHN2Zy8+')).toBe(false);expect(safePhotoDataUrl('data:text/html;base64,YWJj')).toBe(false);});
 it('사진 base64 손상 거부',()=>expect(safePhotoDataUrl('data:image/jpeg;base64,%%%')).toBe(false));
 it('정상 사진 데이터 허용',()=>expect(safePhotoDataUrl('data:image/jpeg;base64,YWJj')).toBe(true));
 it('배열 대신 객체 거부',()=>expect(validateRows('market',{})).toBe(false));
 it('음수/소수 형식 버전 거부',()=>{expect(parseBackup(JSON.stringify({app:'assetly',schema:-1,data:{assets:[],disposals:[]}})).ok).toBe(false);});
 it('불량 복원은 원본을 변경하지 않음',async()=>{saveAssets([asset]);const parsed=parseBackup(backup({assets:[{id:'broken'}]}));expect(parsed.ok).toBe(false);expect(loadAssets()).toEqual([asset]);});
});
describe('저장 실패·설정 이전 호환',()=>{
 it('실패한 캐시 저장은 서버 대기열에 유령 변경을 남기지 않음',()=>{saveAssets([asset]);const uid=Object.keys(Object.fromEntries(store)).find(k=>k.endsWith('.assets'))!.slice('assetly.u.'.length,-'.assets'.length);const before=JSON.stringify(readJournal(uid));failure=`assetly.u.${uid}.assets`;expect(saveAssets([{...asset,name:'실패'}])).toBe(false);expect(loadAssets()[0].name).toBe('내 자산');expect(JSON.stringify(readJournal(uid))).toBe(before);});
 it('연결된 기록 중 하나 저장 실패시 전부 롤백',()=>{saveAssets([asset]);saveDisposals([disposal]);const uid=[...store.keys()].find(k=>k.endsWith('.assets'))!.slice('assetly.u.'.length,-'.assets'.length);failure=`assetly.u.${uid}.disposals`;expect(commitRecords({assets:[{...asset,status:'sold'}],disposals:[]})).toBe(false);expect(loadAssets()[0].status).toBe('in_use');expect(JSON.parse(store.get(`assetly.u.${uid}.disposals`)!).length).toBe(1);});
 it('예전 등급 메타데이터는 설정에서 제거됨',()=>{savePrefs({...loadPrefs(),plan:'pro'} as never);expect('plan' in loadPrefs()).toBe(false);});
 it('보조 목표 없음 설정 유지',()=>{savePrefs({...loadPrefs(),secondaryModes:[]});expect(loadPrefs().secondaryModes).toEqual([]);});
 it('깨진 보조 목표 배열에도 화면 유지',()=>{const key=[...store.keys()].find(k=>k==='assetly.scope.v1')!;const uid=store.get(key);store.set(`assetly.u.${uid}.prefs`,JSON.stringify({secondaryModes:'bad'}));expect(()=>loadPrefs()).not.toThrow();});
 it('동기화 중단 범위는 계정별이며 중복 종료 안전',()=>{const end=beginMaintenance('a');expect(isMaintenance('a')).toBe(true);expect(isMaintenance('b')).toBe(false);end();end();expect(isMaintenance('a')).toBe(false);});
 it('공백 뒤 엑셀 수식도 무력화',()=>expect(csvCell('  =HYPERLINK("bad")')).toMatch(/^"'/));
 it('실제 음수 금액은 엑셀 숫자 유지',()=>expect(csvCell(-1200)).toBe('"-1200"'));
});
describe('사진 전송 대기열 용량 실패',()=>{
 it('전송 대기열 저장 실패면 새 사진을 남기지 않음',async()=>{failure=`assetly.u.${currentScope()}.outbox.v1`;expect(await saveEvidence(photo,new Blob(['new'],{type:'image/jpeg'}))).toBe(false);expect(await listEvidence('d')).toHaveLength(0);});
 it('삭제 대기열 저장 실패면 사진을 복구',async()=>{expect(await saveEvidence(photo,new Blob(['old'],{type:'image/jpeg'}))).toBe(true);failure=`assetly.u.${currentScope()}.outbox.v1`;expect(await deleteEvidence(photo.id)).toBe(false);expect(await(await listEvidence('d'))[0].blob.text()).toBe('old');});
});
describe('복원 안정성',()=>{
 it('같은 경험치 백업 두 번 합쳐도 중복되지 않음',async()=>{const parsed=parseBackup(backup({xp:[{id:'xp1',amount:5,workspaceId:'w',reason:'x',idempotencyKey:'x',createdAt:now}]}));if(!parsed.ok)throw Error(parsed.error);await restoreBackup(parsed.payload,'merge');await restoreBackup(parsed.payload,'merge');const result=await collectBackup();expect(result.data.xp).toHaveLength(1);});
 it('다른 계정의 사진 서버 경로는 복원에서 제거',async()=>{const parsed=parseBackup(backup({assets:[asset],disposals:[disposal],evidence:[{meta:{...photo,storagePath:'foreign/old.jpg'},dataUrl:'data:image/jpeg;base64,YWJj'}]}));if(!parsed.ok)throw Error(parsed.error);await restoreBackup(parsed.payload,'merge');expect((await listEvidence('d'))[0]).not.toHaveProperty('storagePath');});
 it('복원 중 메타데이터 저장 실패는 기존 사진을 복구',async()=>{await saveEvidence(photo,new Blob(['old'],{type:'image/jpeg'}));saveAssets([asset]);const uid=[...store.keys()].find(k=>k.endsWith('.assets'))!.slice('assetly.u.'.length,-'.assets'.length);const parsed=parseBackup(backup({assets:[{...asset,name:'변경'}],disposals:[disposal],evidence:[{meta:{...photo,sha256:'new'},dataUrl:'data:image/jpeg;base64,bmV3'}]}));if(!parsed.ok)throw Error(parsed.error);failure=`assetly.u.${uid}.assets`;await expect(restoreBackup(parsed.payload,'replace')).rejects.toThrow();expect(loadAssets()[0].name).toBe('내 자산');expect(await(await listEvidence('d'))[0].blob.text()).toBe('old');});
});
describe('배포 준비',()=>{
 it('등급 파일 제거',()=>{expect(existsSync('lib/plan.ts')).toBe(false);expect(existsSync('components/PlanPanel.tsx')).toBe(false);});
 it('등급 UI가 홈과 설정에서 제거',()=>{for(const path of ['app/page.tsx','app/settings/page.tsx','components/MarketPanel.tsx','components/ListingComposer.tsx','app/reports/page.tsx'])expect(readFileSync(path,'utf8')).not.toMatch(/\.plan|PlanPanel|요금제|PRO 미리보기/);});
 it('배포 대상은 제공된 기존 Netlify 사이트로 고정',()=>expect(readFileSync('scripts/deploy-netlify.mjs','utf8')).toContain('797a3e0b-f84d-4e40-88a4-fcf75193c4d6'));
 it('배포는 Netlify Git 연동 한 곳에서만 일어남(중복 배포 금지)',()=>{expect(existsSync('.github/workflows/release.yml')).toBe(false);const t=readFileSync('netlify.toml','utf8');expect(t).toContain('command = "npm run build"');expect(t).toContain('publish = "out"');});
});
