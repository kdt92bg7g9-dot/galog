import 'fake-indexeddb/auto';
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {setDataScope,saveAssets,loadAssets,loadMarketSamples,savePrefs,DEFAULT_PREFS} from '../lib/storage';
import {saveEvidence,listEvidence} from '../lib/photos';
const store=new Map<string,string>();
beforeEach(()=>{store.clear();vi.stubGlobal('window',{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)},dispatchEvent:()=>{}});setDataScope(null);});
describe('로그인 필수 저장 경계',()=>{
 it('로그아웃 상태는 데모 자산을 읽지 않는다',()=>{store.set('assetly.demo.assets.v1','[{"id":"legacy"}]');expect(loadAssets()).toEqual([]);});
 it('로그아웃 상태에서 자산·설정 저장을 거부한다',()=>{expect(saveAssets([])).toBe(false);expect(savePrefs(DEFAULT_PREFS)).toBe(false);});
 it('위조된 마지막 계정 포인터만으로 기록을 열지 않는다',()=>{store.set('assetly.scope.v1','victim');store.set('assetly.u.victim.assets','[{"id":"private"}]');expect(loadAssets()).toEqual([]);});
 it('계정 A와 B의 자산을 분리한다',()=>{store.set('assetly.u.a.assets','[{"id":"A"}]');store.set('assetly.u.b.assets','[{"id":"B"}]');setDataScope('a');expect(loadAssets()[0].id).toBe('A');setDataScope('b');expect(loadAssets()[0].id).toBe('B');setDataScope(null);expect(loadAssets()).toEqual([]);});
 it('게스트 시세를 로그인 계정에 자동 귀속하지 않는다',()=>{store.set('assetly.demo.market.v1','[{"id":"legacy"}]');setDataScope('new');expect(loadMarketSamples()).toEqual([]);expect(store.has('assetly.demo.market.v1')).toBe(true);});
 it('로그아웃 상태는 사진 저장도 거부한다',async()=>{expect(await saveEvidence({id:'p',assetId:'a',disposalId:'d',fileName:'a',mime:'image/jpeg',bytes:1,width:1,height:1,sha256:'',capturedAt:'2026-10-31'},new Blob(['a']))).toBe(false);expect(await listEvidence('d')).toEqual([]);});
});
