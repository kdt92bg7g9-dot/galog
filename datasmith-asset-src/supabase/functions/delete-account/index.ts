import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
const URL_=Deno.env.get('SUPABASE_URL')??'',PUBLIC_KEY=Deno.env.get('SUPABASE_ANON_KEY')??'',ADMIN_KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
const origins=(Deno.env.get('ALLOWED_ORIGINS')??'https://datasmith.co.kr,https://www.datasmith.co.kr').split(',').map(x=>x.trim()).filter(Boolean).concat(['https://galog.kr','https://www.galog.kr']);
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('Origin')??'';const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
 if(origin&&origins.includes(origin))headers['Access-Control-Allow-Origin']=origin;
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!origins.includes(origin))return reply({error:'허용되지 않은 요청 출처입니다.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'POST 요청만 허용합니다.'},405);
 if(!URL_||!PUBLIC_KEY||!ADMIN_KEY)return reply({error:'계정 삭제 서버 설정이 완료되지 않았습니다.'},503);
 const auth=req.headers.get('Authorization')??'';if(!/^Bearer\s+\S+$/.test(auth))return reply({error:'로그인이 필요합니다.'},401);
 const userClient=createClient(URL_,PUBLIC_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const verifiedUser=await userClient.auth.getUser(auth.replace(/^Bearer\s+/,'')).catch(()=>null);
 if(!verifiedUser||verifiedUser.error||!verifiedUser.data.user?.email_confirmed_at||!verifiedUser.data.user.email)return reply({error:'로그인을 다시 확인해 주시길 바랍니다.'},401);
 const data=verifiedUser.data;const uid=data.user.id,email=data.user.email;if(!email)return reply({error:'이메일 계정 확인이 필요합니다.'},401);
 try{
  if(Number(req.headers.get('Content-Length')??0)>4096)return reply({error:'요청이 너무 큽니다.'},413);
  const text=await req.text();if(text.length>4096)return reply({error:'요청이 너무 큽니다.'},413);
  let body:{confirmation?:string;password?:string};try{body=JSON.parse(text);}catch{return reply({error:'잘못된 요청입니다.'},400);}
  if(body.confirmation!=='계정 영구 삭제'||typeof body.password!=='string'||body.password.length<8||body.password.length>256)return reply({error:'삭제 확인 문구와 현재 비밀번호를 입력해 주시길 바랍니다.'},400);
  const check=createClient(URL_,PUBLIC_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const verified=await check.auth.signInWithPassword({email,password:body.password});body.password='';
  if(verified.error||verified.data.user?.id!==uid){if(verified.data.session)await check.auth.signOut({scope:'local'});return reply({error:'비밀번호를 확인하지 못했습니다. 삭제하지 않았습니다.'},403);}
  await check.auth.signOut({scope:'local'});
  const admin=createClient(URL_,ADMIN_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  // Never cascade a historical shared workspace without explicit migration/review.
  const workspaces=await admin.from('workspaces').select('id,type').eq('owner_id',uid);
  if(workspaces.error)throw Error('workspace_check');
  if(workspaces.data.some(w=>w.type!=='personal'))return reply({error:'이전 공동 공간이 있어 자동 탈퇴를 중단했습니다. 공간 소유권을 먼저 정리해야 합니다.'},409);
  // All app buckets must be covered; reject unknown owned objects rather than falsely reporting erasure.
  const known=['evidence','assetly-backups'];
  const buckets=await admin.storage.listBuckets();if(buckets.error)throw Error('storage_inventory');
  for(const bucket of buckets.data.filter(b=>!known.includes(b.id))){const other=await admin.storage.from(bucket.id).list(uid,{limit:1});if(other.error)throw Error('storage_inventory');if(other.data.length)return reply({error:'추가 저장소 자료가 있어 삭제 범위를 확인해야 합니다. 계정은 유지했습니다.'},409);}
  for(const bucket of known.filter(b=>buckets.data.some(x=>x.id===b))){
   const tasks=[`${uid}`];let folders=0;
   while(tasks.length){if(++folders>10000)throw Error('storage_limit');const prefix=tasks.shift()!;const files:string[]=[];let offset=0;
    // Gather before deletion, otherwise pagination skips objects after prior pages are removed.
    for(;;){const listing=await admin.storage.from(bucket).list(prefix,{limit:100,offset,sortBy:{column:'name',order:'asc'}});if(listing.error)throw Error('storage_list');
     for(const item of listing.data){const name=`${prefix}/${item.name}`;if(item.id)files.push(name);else tasks.push(name);}
     if(listing.data.length<100)break;offset+=100;if(offset>100000)throw Error('storage_limit');
    }
    for(let i=0;i<files.length;i+=100){const removed=await admin.storage.from(bucket).remove(files.slice(i,i+100));if(removed.error)throw Error('storage_remove');}
   }
  }
  // 가족관 사진(fam-board: 방 번호/올린 분/파일, 2026-11-27) — 내가 올린 사진과 내가 만든 가족방의 사진을 지운 뒤 계정을 지움(글 · 댓글 · 방은 계정과 함께 cascade)
  if(buckets.data.some(x=>x.id==='fam-board')){
   const mem=await admin.from('ds_fam_members').select('room_id').eq('user_id',uid);if(mem.error)throw Error('fam_list');
   const own=await admin.from('ds_fam_rooms').select('id').eq('owner_id',uid);if(own.error)throw Error('fam_list');
   const pfx=new Set<string>();for(const m of mem.data)pfx.add(`${m.room_id}/${uid}`);
   for(const r of own.data){const subs=await admin.storage.from('fam-board').list(r.id,{limit:1000});if(subs.error)throw Error('storage_list');for(const it of subs.data)if(!it.id)pfx.add(`${r.id}/${it.name}`);}
   for(const prefix of pfx){const files:string[]=[];let offset=0;
    for(;;){const listing=await admin.storage.from('fam-board').list(prefix,{limit:100,offset,sortBy:{column:'name',order:'asc'}});if(listing.error)throw Error('storage_list');for(const it of listing.data)if(it.id)files.push(`${prefix}/${it.name}`);if(listing.data.length<100)break;offset+=100;if(offset>100000)throw Error('storage_limit');}
    for(let i=0;i<files.length;i+=100){const removed=await admin.storage.from('fam-board').remove(files.slice(i,i+100));if(removed.error)throw Error('storage_remove');}
   }
  }
  const ownAudit=await admin.from('audit_logs').delete().eq('actor_id',uid);if(ownAudit.error)throw Error('audit_delete');
  if(workspaces.data.length){const spaceAudit=await admin.from('audit_logs').delete().in('workspace_id',workspaces.data.map(w=>w.id));if(spaceAudit.error)throw Error('audit_delete');}
  const deleted=await admin.auth.admin.deleteUser(uid);if(deleted.error)throw Error('auth_delete');
  return reply({ok:true,message:'로그인 계정과 서버의 현재 기록·계정별 사진·백업 삭제를 완료했습니다. 다른 기기의 오프라인 사본과 내려받은 파일은 별도로 삭제해야 합니다. 서비스 제공자의 재해복구 백업 보관은 해당 정책을 따릅니다.'});
 }catch{return reply({error:'완전 삭제를 마치지 못했습니다. 일부 사진이 삭제됐을 수 있지만 완료로 표시하지 않았습니다. 원인을 확인한 뒤 다시 시도해 주시길 바랍니다.'},500);}
});
