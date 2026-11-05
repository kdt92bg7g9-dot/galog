import {beforeEach,describe,expect,it,vi} from 'vitest';
import {acknowledge,emptyJournal,enqueueDiff,keyOf,readJournal,writeJournal,equivalent,type SyncEntry} from '../lib/autosync/journal';
const storage=new Map<string,string>();
beforeEach(()=>{storage.clear();vi.stubGlobal('window',{localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)}});});
describe('자동 저장 outbox',()=>{
 it('새 자산을 전송 대기열에 남긴다',()=>{enqueueDiff('a','assets',[],[{id:'x',name:'A'}]);expect(readJournal('a').pending['assets/x'].value).toEqual({id:'x',name:'A'});});
 it('사용자별 대기열 분리',()=>{enqueueDiff('a','assets',[],[{id:'x'}]);expect(Object.keys(readJournal('b').pending)).toHaveLength(0);});
 it('연속 입력은 최근 값으로 모으되 원본 기준 버전을 유지한다',()=>{const j=emptyJournal();j.versions['assets/x']={collection:'assets',id:'x',revision:3,value:{id:'x',name:'old'},deleted:false,change_id:'old'};writeJournal('a',j);enqueueDiff('a','assets',[{id:'x',name:'old'}],[{id:'x',name:'one'}]);enqueueDiff('a','assets',[{id:'x',name:'one'}],[{id:'x',name:'two'}]);expect(readJournal('a').pending['assets/x'].base).toBe(3);expect(readJournal('a').pending['assets/x'].value).toEqual({id:'x',name:'two'});});
 it('삭제는 tombstone으로 전송',()=>{enqueueDiff('a','assets',[{id:'x'}],[]);expect(readJournal('a').pending['assets/x'].deleted).toBe(true);});
 it('동일한 값은 전송하지 않는다',()=>{enqueueDiff('a','assets',[{id:'x',n:1}],[{n:1,id:'x'}]);expect(Object.keys(readJournal('a').pending)).toHaveLength(0);});
 it('서버 확인된 쓰기만 대기열에서 제거',()=>{enqueueDiff('a','assets',[],[{id:'x'}]);const j=readJournal('a');const sent=j.pending['assets/x'];const e:SyncEntry={...sent,revision:1};expect(Object.keys(acknowledge(j,[sent],[e]).pending)).toHaveLength(0);});
 it('응답 중 새 입력이 있으면 새 입력을 지우지 않는다',()=>{enqueueDiff('a','assets',[],[{id:'x',n:1}]);const sent=readJournal('a').pending['assets/x'];enqueueDiff('a','assets',[{id:'x',n:1}],[{id:'x',n:2}]);const next=acknowledge(readJournal('a'),[sent],[{...sent,revision:1}]);expect(next.pending['assets/x'].base).toBe(1);expect(next.pending['assets/x'].value).toEqual({id:'x',n:2});});
 it('충돌 응답은 입력을 지우지 않는다',()=>{enqueueDiff('a','assets',[],[{id:'x'}]);const j=readJournal('a');const sent=j.pending['assets/x'];const next=acknowledge(j,[sent],[{...sent,change_id:'other',revision:5}]);expect(next.pending['assets/x']).toBeDefined();expect(next.latest['assets/x'].revision).toBe(5);});
 it('반영하지 않은 원격 변경으로 편집 기준 버전을 올리지 않는다',()=>{const j=emptyJournal();const e:SyncEntry={collection:'assets',id:'x',value:{id:'x'},deleted:false,revision:8,change_id:'remote'};acknowledge(j,[],[e]);expect(j.versions['assets/x']).toBeUndefined();expect(j.latest['assets/x'].revision).toBe(8);});
 it('환경 설정은 singleton 키로 저장',()=>{enqueueDiff('a','prefs',null,{plan:'basic'});expect(readJournal('a').pending[keyOf('prefs','main')]).toBeDefined();});
 it('속성 순서가 달라도 동일한 데이터',()=>expect(equivalent({x:1,y:[2]},{y:[2],x:1})).toBe(true));
});
