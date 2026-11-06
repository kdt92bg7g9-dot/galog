-- =====================================================================
-- ASSETLY 서버 준비 03단계 — 자동저장 보안강화
-- 실행 순서: 03 / 8   (202610310003_hardening.sql 원본)
-- 무엇을 하나: 계정별 자동 저장 통(account_sync_state)과 저장 함수. v1.7 초안을 대신하는 최종본.
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

-- ASSETLY v1.8 자동 저장: 기존 데이터 삭제 없는 추가 설정.
begin;
create table if not exists public.account_sync_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0,
 entries jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.account_sync_state enable row level security;
drop policy if exists account_sync_select_own on public.account_sync_state;
create policy account_sync_select_own on public.account_sync_state for select to authenticated using(user_id=auth.uid());
revoke insert,update,delete on public.account_sync_state from anon,authenticated;
grant select on public.account_sync_state to authenticated;
create or replace function public.sync_account_changes(ops jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare who uuid:=auth.uid(); st public.account_sync_state; op jsonb; old jsonb; k text; rev bigint; conflicts jsonb:='[]'::jsonb;
begin
 if who is null then raise exception 'authentication required' using errcode='42501'; end if;
 if jsonb_typeof(ops) is distinct from 'array' or jsonb_array_length(ops)>200 then raise exception 'invalid operations'; end if;
 insert into public.account_sync_state(user_id) values(who) on conflict do nothing;
 select * into st from public.account_sync_state where user_id=who for update;
 rev:=st.revision;
 -- Reject conflicting batches before any accepted operation is applied.
 -- A disposal, its asset status and its ledger record stay in the same submitted batch.
 for op in select value from jsonb_array_elements(ops) loop
  if jsonb_typeof(op) is distinct from 'object' or jsonb_typeof(op->'deleted') is distinct from 'boolean' or jsonb_typeof(op->'base') is distinct from 'number' then raise exception 'invalid operation'; end if;
  if coalesce(op->>'collection','') not in ('assets','disposals','tx','prefs','workspace','xp','market','templates','photos') or coalesce(length(op->>'id'),0) not between 1 and 180 or coalesce(length(op->>'change_id'),0) not between 1 and 100 or octet_length(coalesce(op->'value','null'::jsonb)::text)>524288 then raise exception 'invalid operation'; end if;
  if not (op->>'deleted')::boolean and (jsonb_typeof(op->'value') is distinct from 'object' or (op->>'collection' not in ('prefs','workspace') and op->'value'->>'id' is distinct from op->>'id')) then raise exception 'invalid record'; end if;
  k:=(op->>'collection')||'/'||(op->>'id');old:=st.entries->k;
  if old->>'change_id'=op->>'change_id' then continue;end if;
  if coalesce((old->>'revision')::bigint,0)<>coalesce((op->>'base')::bigint,0) then conflicts:=conflicts||jsonb_build_array(jsonb_build_object('key',k,'remote',old));end if;
 end loop;
 if jsonb_array_length(conflicts)>0 then return jsonb_build_object('revision',rev,'entries',st.entries,'conflicts',conflicts);end if;
 for op in select value from jsonb_array_elements(ops) loop
  if coalesce(op->>'collection','') not in ('assets','disposals','tx','prefs','workspace','xp','market','templates','photos') or coalesce(length(op->>'id'),0) not between 1 and 180 or coalesce(length(op->>'change_id'),0) not between 1 and 100 or octet_length(coalesce(op->'value','null'::jsonb)::text)>524288 then raise exception 'invalid operation'; end if;
  k:=(op->>'collection')||'/'||(op->>'id'); old:=st.entries->k;
  if old->>'change_id'=op->>'change_id' then continue; end if;
  if coalesce((old->>'revision')::bigint,0)<>coalesce((op->>'base')::bigint,0) then
   conflicts:=conflicts||jsonb_build_array(jsonb_build_object('key',k,'remote',old)); continue;
  end if;
  rev:=rev+1;
  st.entries:=jsonb_set(st.entries,array[k],jsonb_build_object('collection',op->>'collection','id',op->>'id','value',op->'value','deleted',coalesce((op->>'deleted')::boolean,false),'revision',rev,'change_id',op->>'change_id'));

 end loop;
 if octet_length(st.entries::text)>20971520 then raise exception 'account data exceeds 20MB; photos must use private storage'; end if;
 if rev<>st.revision then
  update public.account_sync_state set entries=st.entries,revision=rev,updated_at=now() where user_id=who;
 end if;
 return jsonb_build_object('revision',rev,'entries',st.entries,'conflicts',conflicts);
end; $$;
revoke all on function public.sync_account_changes(jsonb) from public;
grant execute on function public.sync_account_changes(jsonb) to authenticated;
-- Storage files remain private and are stored under <authenticated uid>/...
drop policy if exists evidence_update_own on storage.objects;
create policy evidence_update_own on storage.objects for update to authenticated
 using(bucket_id='evidence' and (storage.foldername(name))[1]=auth.uid()::text)
 with check(bucket_id='evidence' and (storage.foldername(name))[1]=auth.uid()::text);
-- Best-effort realtime notifications; polling remains the fallback.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='account_sync_state') then
  alter publication supabase_realtime add table public.account_sync_state;
 end if;
end $$;
commit;
