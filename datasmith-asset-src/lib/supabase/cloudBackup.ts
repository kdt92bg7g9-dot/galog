// 사진·시세·서식을 포함한 비공개 파일 백업. 외부 권한 설정 전에는 실패 이유를 반환합니다.
import {getSupabase} from './client';
import {collectBackup,serializeBackup,parseBackup,restoreBackup} from '../backup';
import {currentScope,setDataScope} from '../storage';
const BUCKET='assetly-backups';
export type CloudCopy={name:string;createdAt:string;bytes:number};
async function account(){
 const sb=getSupabase();if(!sb)throw new Error('연결 설정이 없습니다.');
 const {data,error}=await sb.auth.getUser();if(error||!data.user)throw new Error('로그인 후 사용할 수 있습니다.');
 if(currentScope()!==data.user.id)throw new Error('계정 저장 공간이 일치하지 않습니다. 설정에서 로그인 상태를 새로 확인해 주시길 바랍니다.');
 return {sb,uid:data.user.id};
}
export async function listCloudCopies():Promise<CloudCopy[]>{
 const {sb,uid}=await account();
 const {data,error}=await sb.storage.from(BUCKET).list(uid,{sortBy:{column:'name',order:'desc'},limit:100});
 if(error)throw new Error(`서버 백업 목록: ${error.message}. v1.5 SQL 적용 여부를 확인해 주시길 바랍니다.`);
 return (data??[]).filter(x=>/^backup-.*\.json$/.test(x.name)).map(x=>({name:x.name,createdAt:x.created_at??'',bytes:Number(x.metadata?.size??0)}));
}
export async function saveCloudCopy(){
 const {sb,uid}=await account();
 const payload=await collectBackup();if(currentScope()!==uid)throw new Error('계정이 바뀌어 업로드를 중단했습니다.');const text=serializeBackup(payload);const blob=new Blob([text],{type:'application/json'});
 if(blob.size>25*1024*1024)throw new Error('백업이 25MB를 넘습니다. 파일 백업을 사용해 주시길 바랍니다.');
 const name=`backup-${new Date().toISOString().replace(/[:.]/g,'-')}-${crypto.randomUUID().slice(0,8)}.json`;
 const r=await sb.storage.from(BUCKET).upload(`${uid}/${name}`,blob,{contentType:'application/json',upsert:false});
 if(r.error)throw new Error(`사진 포함 계정 백업을 하지 못했어요: ${r.error.message}`);
 if(currentScope()!==uid)throw new Error('계정이 바뀌어 백업 목록 정리를 중단했습니다.');
 const copies=await listCloudCopies();const old=copies.slice(3);
 if(old.length){const removed=await sb.storage.from(BUCKET).remove(old.map(x=>`${uid}/${x.name}`));if(removed.error)return {photos:payload.counts.photos,message:'저장은 완료했지만 오래된 백업 정리는 실패했습니다. 다시 확인해 주시길 바랍니다.'};}
 return {photos:payload.counts.photos,message:`사진 ${payload.counts.photos}장·시세 ${payload.data.market?.length??0}건을 포함해 계정에 보관했습니다.`};
}
export async function restoreCloudCopy(name:string){
 if(!/^backup-[a-zA-Z0-9-]+\.json$/.test(name))throw new Error('올바르지 않은 백업 이름입니다.');
 const {sb,uid}=await account();
 const r=await sb.storage.from(BUCKET).download(`${uid}/${name}`);if(r.error)throw new Error(`내려받기 실패: ${r.error.message}`);
 if(r.data.size>25*1024*1024)throw new Error('백업이 25MB를 넘습니다.');
 const text=await r.data.text();if(currentScope()!==uid)throw new Error('계정이 바뀌어 복원을 중단했습니다.');
 const parsed=parseBackup(text);if(!parsed.ok)throw new Error(parsed.error);
 // 기존 파일을 없애지 않고 합칩니다. 같은 번호는 백업 값으로 바뀝니다.
 const result=await restoreBackup(parsed.payload,'merge');if(currentScope()!==uid)throw new Error('계정이 바뀌어 복원을 중단했습니다.');
 if(result.photoFailures)throw new Error(`기록은 합쳤지만 사진 ${result.photoFailures}장 복원에 실패했습니다. 계정 백업은 남아 있습니다.`);
 return result;
}
