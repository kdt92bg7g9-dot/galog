-- =====================================================================
-- DATASMITH v2.81.0 — 1036-cnc-service.sql  (DATASMITH C&C 경조사 장부 — C&C 이용에 필요)
-- ■ 하는 일
--   1) 서비스 목록 livera_services 에 'cnc' 추가 → 멤버십 등급별 선택 개수가 서비스 수에 맞춰 자동 계산(1020 방식)
--   2) 이용 권한 표 livera_entitlements 가 'cnc' 키를 허용하도록 제약 확장
--   3) 경조사 기록 표 cnc_entries (본인만 읽기·쓰기 RLS, 입력값 길이·범위 제한, 같은 사람이 5,000건까지)
--   4) 통합 백업 cnc_export / cnc_import (같은 id 는 백업 내용으로 덮어쓰고, 백업에 없는 현재 기록은 지우지 않음)
-- ■ 등급별 선택 개수(자동·표 숫자 없음): 서비스 5개(Business 제외) 기준 Plus 2 · Premium 3 · Elite 4 · Master 전체 5 (이전 1·2·3·4)
-- ■ 건드리지 않는 것: 기존 서비스·데이터·함수. (등급별 선택 개수는 앞으로의 Redeem·변경부터 서비스 수 6개 기준으로 계산됩니다.
--   기존 회원의 등급·만료일·이용 중인 서비스는 바뀌지 않으며, Master·Super 등급은 C&C 도 자동으로 열립니다.)
-- ■ 선행: 1020(livera_services)·1033. ■ 재실행 안전. ■ 되돌리기: sql/1036-cnc-service-rollback.sql
-- ■ 개인정보: 지인 이름·관계·금액 같은 "제3자 정보"가 들어가므로 연락처·계좌번호는 받지 않습니다(화면 안내 + 자동 마스킹).
-- =====================================================================
do $$ begin
  if to_regclass('public.livera_services') is null then raise exception '먼저 1020-membership-scaling.sql 을 실행해 주세요.'; end if;
end $$;

insert into public.livera_services(key, label, sort, counted) values ('cnc', 'DATASMITH C&C', 50, true) on conflict (key) do nothing;

alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_key_check;
alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_chk;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.livera_entitlements'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%service_key%' loop
    execute format('alter table public.livera_entitlements drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.livera_entitlements add constraint livera_entitlements_service_chk
  check (service_key in ('livfolio','moapet','resume','business','workout','cnc')) not valid;

-- 경조사 기록 ------------------------------------------------------------
create table if not exists public.cnc_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  direction   text not null default 'out' check (direction in ('out','in')),            -- out: 내가 보낸 마음 · in: 내가 받은 마음
  kind        text not null default 'wedding' check (kind in ('wedding','funeral','baby','birthday','housewarm','etc')),
  event_date  date not null check (event_date between date '1990-01-01' and date '2100-12-31'),
  person      text not null check (char_length(btrim(person)) between 1 and 30),
  relation    text not null default 'etc' check (relation in ('family','relative','friend','work','acquaint','etc')),
  amount      bigint not null default 0 check (amount between 0 and 1000000000),
  gift        text not null default 'cash' check (gift in ('cash','gift','wreath','etc')),
  attended    boolean not null default true,
  memo        text check (memo is null or char_length(memo) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cnc_entries_user_date on public.cnc_entries(user_id, event_date desc);
create index if not exists cnc_entries_user_person on public.cnc_entries(user_id, person);

create or replace function public.cnc_entries_guard() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  if tg_op = 'INSERT' and (select count(*) from public.cnc_entries where user_id = new.user_id) >= 5000 then raise exception 'cnc_limit_reached'; end if;
  return new;
end $$;
drop trigger if exists cnc_entries_guard on public.cnc_entries;
create trigger cnc_entries_guard before insert or update on public.cnc_entries for each row execute function public.cnc_entries_guard();

alter table public.cnc_entries enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cnc_entries' and policyname = 'cnc_entries_own') then
    create policy cnc_entries_own on public.cnc_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
revoke all on public.cnc_entries from anon;
grant select, insert, update, delete on public.cnc_entries to authenticated;

-- 백업 ------------------------------------------------------------------
create or replace function public.cnc_export() returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('app','datasmith-cnc','version',1,'exported_at',to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'entries', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.event_date, t.created_at), '[]'::jsonb) from public.cnc_entries t where t.user_id = me));
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
    n := n + 1;
  end loop;
  return jsonb_build_object('entries', n);
end $$;
grant execute on function public.cnc_export() to authenticated;
grant execute on function public.cnc_import(jsonb) to authenticated;

notify pgrst, 'reload schema';
