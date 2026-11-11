-- 1105 Lifeties(별도 프로젝트) — 기록 표 · 접속 허용 목록 · 최고관리자 관리 함수 (되돌리기: 1105-lifeties-rollback.sql)
-- · Lifeties 는 DATASMITH 와 별개 프로젝트예요. 기록은 lifeties_entries / lifeties_contacts 에만 저장하고 envelope_* 표는 쓰지 않아요.
-- · 접속은 lifeties_access(허용 목록)에 있는 계정만. 목록은 최고관리자만 바꿀 수 있어요(관리자 화면 admin-lifeties.html).
-- · 처음 허용 계정: demo@datasmith.co.kr 한 개.
-- · 이용자 기록은 바꾸거나 지우지 않아요(아래 이동은 시험용 가짜 기록 「[데모] 확장 시험」만).
begin;
do $chk$ begin
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
  if to_regclass('public.envelope_entries') is null or to_regclass('public.envelope_contacts') is null then raise exception '먼저 Envelope 표가 필요합니다.'; end if;
end $chk$;

create table if not exists public.lifeties_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  granted_by uuid,
  created_at timestamptz not null default now()
);
alter table public.lifeties_access enable row level security;
revoke all on public.lifeties_access from public, anon, authenticated;

create or replace function public.lifeties_has_access() returns boolean
language sql stable security definer set search_path = public, pg_temp as $f$
  select auth.uid() is not null and exists (select 1 from public.lifeties_access a where a.user_id = auth.uid())
$f$;
revoke all on function public.lifeties_has_access() from public, anon;
grant execute on function public.lifeties_has_access() to authenticated;

create table if not exists public.lifeties_entries (like public.envelope_entries including all);
create table if not exists public.lifeties_contacts (like public.envelope_contacts including all);
do $fk$ begin
  if not exists (select 1 from pg_constraint where conname = 'lifeties_entries_user_fk') then
    alter table public.lifeties_entries add constraint lifeties_entries_user_fk foreign key (user_id) references auth.users(id) on delete cascade; end if;
  if not exists (select 1 from pg_constraint where conname = 'lifeties_contacts_user_fk') then
    alter table public.lifeties_contacts add constraint lifeties_contacts_user_fk foreign key (user_id) references auth.users(id) on delete cascade; end if;
end $fk$;
alter table public.lifeties_entries enable row level security;
alter table public.lifeties_contacts enable row level security;
drop policy if exists lifeties_entries_own on public.lifeties_entries;
create policy lifeties_entries_own on public.lifeties_entries for all to authenticated using (user_id = auth.uid() and public.lifeties_has_access()) with check (user_id = auth.uid() and public.lifeties_has_access());
drop policy if exists lifeties_contacts_own on public.lifeties_contacts;
create policy lifeties_contacts_own on public.lifeties_contacts for all to authenticated using (user_id = auth.uid() and public.lifeties_has_access()) with check (user_id = auth.uid() and public.lifeties_has_access());
revoke all on public.lifeties_entries, public.lifeties_contacts from anon;

create or replace function public.lifeties_entries_guard() returns trigger language plpgsql set search_path = public as $f$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.lifeties_entries where user_id = new.user_id) >= 5000 then raise exception 'envelope_limit_reached'; end if;
  return new;
end $f$;
drop trigger if exists lifeties_entries_guard on public.lifeties_entries;
create trigger lifeties_entries_guard before insert or update on public.lifeties_entries for each row execute function public.lifeties_entries_guard();

create or replace function public.lifeties_contacts_guard() returns trigger language plpgsql set search_path = public as $f$
declare t text;
begin
  new.name := btrim(new.name); new.updated_at := now();
  new.phone := nullif(btrim(coalesce(new.phone, '')), ''); new.bank := nullif(btrim(coalesce(new.bank, '')), '');
  new.account_no := nullif(btrim(coalesce(new.account_no, '')), ''); new.holder := nullif(btrim(coalesce(new.holder, '')), ''); new.memo := nullif(btrim(coalesce(new.memo, '')), '');
  t := concat_ws(' ', new.name, new.phone, new.bank, new.account_no, new.holder, new.memo);
  if t ~ '(^|[^0-9])[0-9]{6}[ -]?[1-8][0-9]{6}([^0-9]|$)' then raise exception 'envelope_rrn_blocked'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.lifeties_contacts where user_id = new.user_id) >= 5000 then raise exception 'envelope_contacts_limit'; end if;
  return new;
end $f$;
drop trigger if exists lifeties_contacts_guard on public.lifeties_contacts;
create trigger lifeties_contacts_guard before insert or update on public.lifeties_contacts for each row execute function public.lifeties_contacts_guard();

create or replace function public.lifeties_import(p_json jsonb) returns jsonb
language plpgsql set search_path = public as $f$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null or not public.lifeties_has_access() then raise exception 'FORBIDDEN'; end if;
  if p_json is null or p_json->>'app' <> 'lifeties' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.lifeties_entries(id,user_id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,invited,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), r->>'kind_label', (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), coalesce((r->>'invited')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, kind_label=excluded.kind_label, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, invited=excluded.invited, memo=excluded.memo
      where public.lifeties_entries.user_id = me;
    n := n + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
    insert into public.lifeties_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
    values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
    on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
      account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
      where public.lifeties_contacts.user_id = me;
    nc := nc + 1;
  end loop;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $f$;
revoke all on function public.lifeties_import(jsonb) from public, anon;
grant execute on function public.lifeties_import(jsonb) to authenticated;

-- 최고관리자 전용: 허용 목록 보기 · 추가 · 빼기
create or replace function public.lifeties_access_list() returns table(user_id uuid, email text, note text, created_at timestamptz, entries bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return query select a.user_id, u.email::text, a.note, a.created_at, (select count(*) from public.lifeties_entries e where e.user_id = a.user_id)
    from public.lifeties_access a left join auth.users u on u.id = a.user_id order by a.created_at;
end $f$;
create or replace function public.lifeties_access_grant(p_email text, p_note text default null) returns text
language plpgsql security definer set search_path = public, pg_temp as $f$
declare v uuid;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select id into v from auth.users where lower(email) = lower(btrim(p_email));
  if v is null then raise exception 'NO_SUCH_USER'; end if;
  insert into public.lifeties_access(user_id, note, granted_by) values (v, left(p_note, 100), auth.uid())
    on conflict (user_id) do update set note = coalesce(excluded.note, public.lifeties_access.note);
  return 'ok';
end $f$;
create or replace function public.lifeties_access_revoke(p_user_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  delete from public.lifeties_access where user_id = p_user_id;
  return 'ok';
end $f$;
revoke all on function public.lifeties_access_list(), public.lifeties_access_grant(text, text), public.lifeties_access_revoke(uuid) from public, anon;
grant execute on function public.lifeties_access_list(), public.lifeties_access_grant(text, text), public.lifeties_access_revoke(uuid) to authenticated;

-- 처음 허용: demo@datasmith.co.kr
insert into public.lifeties_access(user_id, note) select id, '시험 계정' from auth.users where lower(email) = 'demo@datasmith.co.kr' on conflict do nothing;

-- 시험용 가짜 기록(「[데모] 확장 시험」)만 Envelope 표에서 Lifeties 표로 옮김
insert into public.lifeties_entries select * from public.envelope_entries where memo like '[데모] 확장 시험%' on conflict (id) do nothing;
delete from public.envelope_entries e where e.memo like '[데모] 확장 시험%' and exists (select 1 from public.lifeties_entries l where l.id = e.id);
commit;
select '완료: 1105 Lifeties' as result;
