import {PGlite} from '@electric-sql/pglite';import{readFileSync,writeFileSync}from'node:fs';
const db=new PGlite();await db.exec(`create role authenticated;create role anon;create schema auth;create schema storage;create table auth.users(id uuid primary key);create function auth.uid()returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;`);
const sql=readFileSync(new URL('../supabase/SQL_EDITOR_v1.8_HARDENING.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);await db.exec('grant usage on schema public,auth to authenticated;');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';await db.exec(`insert into auth.users values('${A}'),('${B}')`);
async function sync(uid,ops){await db.exec(`set role authenticated;set request.jwt.claim.sub='${uid}'`);try{return(await db.query('select public.sync_account_changes($1::jsonb) as result',[JSON.stringify(ops)])).rows[0].result;}finally{await db.exec('reset role');}}
const op=(change,id='a',value={id:'a',name:'PRIVATE_A'},base=0,deleted=false)=>({collection:'assets',id,value,base,deleted,change_id:change});
const first=await sync(A,[op('1')]);if(first.revision!==1)throw Error('initial write');
const repeat=await sync(A,[op('1')]);if(repeat.revision!==1)throw Error('retry duplicated');
const newer=await sync(A,[op('2','a',{id:'a',name:'A2'},1)]);if(newer.revision!==2)throw Error('update');
const conflict=await sync(A,[op('3','a',{id:'a',name:'WRONG'},1)]);if(conflict.conflicts.length!==1||conflict.entries['assets/a'].value.name!=='A2')throw Error('conflict loss');
const b=await sync(B,[]);if(Object.keys(b.entries).length)throw Error('cross user leak');
const deleted=await sync(A,[op('delete','a',null,2,true)]);if(!deleted.entries['assets/a'].deleted)throw Error('tombstone');
const resurrect=await sync(A,[op('old-client','a',{id:'a'},2)]);if(!resurrect.conflicts.length||!resurrect.entries['assets/a'].deleted)throw Error('resurrect');
const independent=await sync(A,[op('other','b',{id:'b'})]);if(!independent.entries['assets/b'])throw Error('unrelated item');
const beforeBatch=await sync(A,[]);const batch=await sync(A,[op('new-linked','c',{id:'c'}),op('stale-linked','a',{id:'a'},0)]);if(batch.entries['assets/c']||batch.revision!==beforeBatch.revision||!batch.conflicts.length)throw Error('partially accepted conflicting batch');
let malformedBlocked=false;try{await sync(A,[op('bad','wrong-id',{id:'different'})]);}catch{malformedBlocked=true;}if(!malformedBlocked)throw Error('bad id accepted');
let anonymousBlocked=false;try{await db.exec("set role anon;select public.sync_account_changes('[]'::jsonb)");}catch{anonymousBlocked=true;}finally{await db.exec('reset role');}if(!anonymousBlocked)throw Error('anonymous allowed');
const result={batchAtomicOnConflict:true,malformedBlocked,schemaTwice:true,idempotentRetries:true,conflictDetected:true,tombstoneSync:true,staleResurrectionBlocked:true,unrelatedEditsPreserved:true,userIsolation:true,anonymousBlocked:true,scope:'Local PostgreSQL emulator, not live Supabase'};writeFileSync('autosave-sql-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));await db.close();
