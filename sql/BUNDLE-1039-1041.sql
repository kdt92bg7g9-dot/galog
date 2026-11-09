-- ============================================================
-- DATASMITH SQL 묶음: 1039 → 1040 → 1041 (Supabase SQL Editor 에 전체 붙여넣고 Run · 각각 재실행 안전)
--   1039: C/C 「기타」 경조사 직접 입력 이름 저장 (선행: 1036)
--   1040: 통합 백업 빠짐없이 보강 (선행 없음)
--   1041: C/C 관계에 「학교」 추가 (선행: 1036, 주소록은 1038)
-- ============================================================

-- ################ 1039-cnc-kind-label.sql ################
-- =====================================================================
-- DATASMITH v2.85.0 — 1039-cnc-kind-label.sql  (C&C 「기타」 경조사 직접 입력 이름 — 선택)
-- ■ 하는 일: cnc_entries 에 kind_label(최대 20자) 칸 추가 — 구분이 「기타」일 때 이용자가 적은 이름(예: 상견례·입학식·퇴임식)을 저장.
--   통합 백업(cnc_export/cnc_import)에도 포함. 구분이 기타가 아니면 자동으로 비웁니다.
-- ■ 건드리지 않는 것: 기존 기록(그대로 유지)·다른 표. ■ 선행: 1036(주소록 1038 이 있으면 함께 백업). ■ 재실행 안전. ■ 되돌리기: sql/1039-cnc-kind-label-rollback.sql
-- ■ 이 SQL 이 없어도 직접 입력은 동작합니다(이름이 메모 앞에 「[상견례]」로 저장됨).
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;
alter table public.cnc_entries add column if not exists kind_label text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cnc_entries_kind_label_chk') then
    alter table public.cnc_entries add constraint cnc_entries_kind_label_chk check (kind_label is null or char_length(kind_label) <= 20);
  end if;
end $$;

create or replace function public.cnc_entries_guard() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.cnc_entries where user_id = new.user_id) >= 5000 then raise exception 'cnc_limit_reached'; end if;
  return new;
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), r->>'kind_label', (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, kind_label=excluded.kind_label, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
    n := n + 1;
  end loop;
  if to_regclass('public.cnc_contacts') is not null then
    for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
      insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
      values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
      on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
        account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
        where public.cnc_contacts.user_id = me;
      nc := nc + 1;
    end loop;
  end if;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $$;
grant execute on function public.cnc_import(jsonb) to authenticated;
notify pgrst, 'reload schema';

-- ################ 1040-complete-backup.sql ################
-- ============================================================
-- [1040] 통합 백업 「빠짐없이」 보강 — 함수 1개 추가 (선택 실행, 데이터·테이블·권한 정책 변경 없음)
--   ds_export_complete() : 내 계정에 연결된 모든 서비스 테이블을 "자동으로 찾아서" 통째로 담습니다.
--   · public / livfolio / moapet / resume_archive 의 모든 테이블을 실행 시점에 조회 →
--     내 id 가 들어 있는 줄을 전부 담음 (나중에 만든 테이블도 자동 포함)
--   · 담지 않는 테이블은 「운영자 설정·타인 정보」뿐이며, 이유와 함께 meta.excluded 에 기록
--   · 내 것인지 연결할 수 없는 테이블은 조용히 빼지 않고 meta.unmapped 에 이름을 남김
--   · Storage 에 올린 파일은 JSON 에 파일 자체를 넣을 수 없어 「파일 목록」(버킷·경로·크기)을 담음
--   · 기존 export_all_my_data / biz_export / wk_export / cnc_export 는 그대로 두고, 이 함수 결과를 같이 담음(중복 허용 = 누락 방지)
--   롤백: 1040-complete-backup-rollback.sql
-- ============================================================
create or replace function public.ds_export_complete()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  t record; filt text; cols text[]; own text[]; jrows jsonb;
  tabs jsonb := '{}'::jsonb; excl jsonb := '{}'::jsonb; unm jsonb := '[]'::jsonb; warns jsonb := '[]'::jsonb;
  acct jsonb; files jsonb := '[]'::jsonb; key text;
  -- [EXCLUDED] 운영자 설정·타인 정보·시스템 (사용자 개인 기록이 아님)
  ex_names text[] := array[
    'public.site_controls','public.livera_services','public.livera_storage_plans','public.livera_storage_sources',
    'public.ds_dormancy_config','public.ds_feedback_config','public.livera_redeem_codes','public.livera_admin_grants',
    'public.community_audit','public.announcements','public.biz_invite_attempts','public.ds_link_attempts',
    'livfolio.account_deletions'];
  -- [SPECIAL] 사용자 컬럼이 없어 관계로 연결하는 테이블: 이름 → 조건식 ($1 = 내 id)
  sp jsonb := jsonb_build_object(
    'livfolio.profiles','id = $1', 'moapet.profiles','id = $1',
    'moapet.pet_state','pet_id in (select id from moapet.pets where owner_id = $1 union select pet_id from moapet.pet_members where user_id = $1)',
    'moapet.walk_links','(requester = $1 or addressee = $1)',
    'moapet.walk_messages','(sender = $1 or link_id in (select id from moapet.walk_links where requester = $1 or addressee = $1))',
    'moapet.walk_reports','reporter = $1', 'moapet.walk_parties','leader = $1', 'moapet.walk_party_posts','author = $1',
    'public.wk_reports','reporter = $1', 'public.wk_party_cheers','(from_id = $1 or to_id = $1)',
    'public.ds_links','(user_a = $1 or user_b = $1)');
begin
  if me is null then raise exception 'not_authenticated'; end if;

  begin
    select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                              'provider', u.raw_app_meta_data->>'provider')
      into acct from auth.users u where u.id = me;
  exception when others then acct := jsonb_build_object('id', me);
  end;

  for t in
    select n.nspname as sch, c.relname as tbl, c.oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public','livfolio','moapet','resume_archive') and c.relkind in ('r','p')
       and c.relname not like '\_bk\_%' and c.relname not like 'pg\_%'
     order by 1, 2
  loop
    key := t.sch || '.' || t.tbl;
    if key = any(ex_names) then excl := excl || jsonb_build_object(key, '운영자 설정·타인 정보'); continue; end if;
    select coalesce(array_agg(a.attname::text), '{}') into cols from pg_attribute a where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped;
    filt := sp->>key;
    if filt is null then
      own := array(select x from unnest(cols) x where x = any(array['user_id','owner_id','author_id','created_by','host_id','requester_id','member_id','from_user','to_user','target_user','actor_id','uid','profile_user_id']));
      if coalesce(array_length(own,1),0) = 0 then unm := unm || to_jsonb(key); continue; end if;
      filt := array_to_string(array(select format('(%I)::text = $1::text', x) from unnest(own) x), ' or ');
    end if;
    begin
      execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from %I.%I where %s) t', t.sch, t.tbl, replace(filt, '$1', '$1')) into jrows using me;
      tabs := tabs || jsonb_build_object(key, jrows);
    exception when others then
      warns := warns || jsonb_build_object('table', key, 'note', '조회 실패 — ' || sqlerrm);
    end;
  end loop;

  begin
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''bucket'', bucket_id, ''path'', name, ''size'', (metadata->>''size'')::bigint, ''created_at'', created_at)), ''[]''::jsonb) from storage.objects where owner::text = $1::text' into files using me;
  exception when others then
    begin
      execute 'select coalesce(jsonb_agg(jsonb_build_object(''bucket'', bucket_id, ''path'', name, ''size'', (metadata->>''size'')::bigint, ''created_at'', created_at)), ''[]''::jsonb) from storage.objects where owner_id = $1::text' into files using me::text;
    exception when others then warns := warns || jsonb_build_object('table', 'storage.objects', 'note', '파일 목록 조회 실패 — ' || sqlerrm);
    end;
  end;

  return jsonb_build_object('app','datasmith-complete','version',1,'exported_at', to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'account', acct, 'tables', tabs, 'storage_files', files,
    'meta', jsonb_build_object('excluded', excl, 'unmapped', unm, 'warnings', warns,
      'note', '파일(사진 등)은 JSON 에 담기지 않고 목록만 담깁니다. unmapped 는 내 것인지 연결할 수 없어 담지 않은 테이블입니다.'));
end $$;
revoke all on function public.ds_export_complete() from public;
grant execute on function public.ds_export_complete() to authenticated;

-- ################ 1041-cnc-relation-school.sql ################
-- ============================================================
-- [1041] C&C 관계에 「학교」 추가 (선택 · 재실행 안전)
--   · 관계 허용 목록에 'school'(학교: 동창·선후배·선생님 등) 추가 — 장부(cnc_entries)·주소록(cnc_contacts)
--   · 기존 데이터·정책 변경 없음. 이 SQL 을 실행하기 전에는 「학교」를 골라도 「친구」로 저장하고 화면에서 안내합니다.
--   롤백: 1041-cnc-relation-school-rollback.sql (학교로 저장된 줄은 「친구」로 바꾼 뒤 제약을 되돌림)
--   선행: 1036 (주소록 줄은 1038)
-- ============================================================
do $$
declare t text; c record;
begin
  foreach t in array array['cnc_entries','cnc_contacts'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    for c in select conname from pg_constraint
              where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%relation%' loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (relation in (''family'',''relative'',''friend'',''school'',''work'',''acquaint'',''etc''))', t, t || '_relation_check');
  end loop;
end $$;

-- 화면이 「학교」 저장 가능 여부를 확인하는 용도
create or replace function public.cnc_has_school() returns boolean language sql immutable as $$ select true $$;
grant execute on function public.cnc_has_school() to authenticated;

