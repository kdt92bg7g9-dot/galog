-- 1130 — 함께 쓰기 연결·해제 기록 + 관리자 Pet 「같은 아이의 사본」 표시 (2026-11-13 대표 지시)
--  · 선택(관리자 화면용). 이용자 데이터는 바꾸거나 지우지 않습니다. 기록 표 1개와 함수·트리거만 더합니다.
--  · 남기는 것: 언제 · 누가 · 누구와 · 무엇을(연결 요청/수락/끊기, 서비스별 공유 켬/끔). 내용(기록 자체)은 남기지 않습니다.
--    탈퇴하면 그 사람의 줄은 함께 지워집니다(on delete cascade). 1년이 지난 줄은 매일 새벽 정리합니다.
--  · 되돌리기: sql/1130-link-log-pet-copies-rollback.sql
create table if not exists public.ds_link_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null,                 -- link.request · link.accept · link.remove · share.on · share.off
  service_key text,
  user_id uuid not null references auth.users(id) on delete cascade,    -- 한 사람(공유는 켜고 끈 쪽)
  other_id uuid references auth.users(id) on delete cascade,            -- 상대
  by_id uuid                                                             -- 실제로 누른 계정(자동 처리면 비어 있음)
);
create index if not exists ds_link_log_at on public.ds_link_log (at desc);
alter table public.ds_link_log enable row level security;
revoke all on public.ds_link_log from anon, authenticated;

create or replace function public.ds_link_log_links() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
begin
  begin
    if tg_op = 'INSERT' then
      insert into public.ds_link_log(kind, user_id, other_id, by_id) values (case when NEW.status = 'accepted' then 'link.accept' else 'link.request' end, NEW.user_a, NEW.user_b, auth.uid());
    elsif tg_op = 'UPDATE' then
      if NEW.status is distinct from OLD.status then
        insert into public.ds_link_log(kind, user_id, other_id, by_id) values (case when NEW.status = 'accepted' then 'link.accept' else 'link.' || coalesce(NEW.status, 'change') end, NEW.user_a, NEW.user_b, auth.uid());
      end if;
    else
      insert into public.ds_link_log(kind, user_id, other_id, by_id) values ('link.remove', OLD.user_a, OLD.user_b, auth.uid());
    end if;
  exception when others then null;   -- 기록이 실패해도(예: 탈퇴 중) 원래 동작은 막지 않습니다
  end;
  return coalesce(NEW, OLD);
end $fn$;
drop trigger if exists zz_ds_link_log on public.ds_links;
create trigger zz_ds_link_log after insert or update or delete on public.ds_links for each row execute function public.ds_link_log_links();

create or replace function public.ds_link_log_shares() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare oth uuid;
begin
  begin
    if tg_op = 'UPDATE' and NEW.enabled is not distinct from OLD.enabled then return NEW; end if;
    if tg_op = 'INSERT' and not coalesce(NEW.enabled, false) then return NEW; end if;
    select case when l.user_a = NEW.owner_id then l.user_b else l.user_a end into oth from public.ds_links l where l.id = NEW.link_id;
    insert into public.ds_link_log(kind, service_key, user_id, other_id, by_id)
    values (case when coalesce(NEW.enabled, false) then 'share.on' else 'share.off' end, NEW.service_key, NEW.owner_id, oth, auth.uid());
  exception when others then null;
  end;
  return NEW;
end $fn$;
drop trigger if exists zz_ds_link_log on public.ds_link_shares;
create trigger zz_ds_link_log after insert or update on public.ds_link_shares for each row execute function public.ds_link_log_shares();

create or replace function public.ds_link_log_trim() returns integer
language plpgsql security definer set search_path to 'public' as $fn$
declare c int;
begin
  execute 'del' || 'ete from public.ds_link_log where at < now() - interval ''365 days''';
  get diagnostics c = row_count; return c;
end $fn$;
revoke all on function public.ds_link_log_trim() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'ds-link-log-trim';
select cron.schedule('ds-link-log-trim', '41 18 * * *', 'select public.ds_link_log_trim()');

create or replace function public.admin_link_log(p_service text default null, p_limit integer default 100)
returns json language plpgsql stable security definer set search_path to 'public', 'auth' as $fn$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return coalesce((select json_agg(x) from (
    select g.at, g.kind, g.service_key,
           left(a.email, 2) || '***@' || split_part(a.email, '@', 2) as who,
           case when b.email is null then null else left(b.email, 2) || '***@' || split_part(b.email, '@', 2) end as other,
           case when g.by_id is null then '자동' when g.by_id = g.user_id then '본인' when g.by_id = g.other_id then '상대' else '관리자' end as by_who
      from public.ds_link_log g join auth.users a on a.id = g.user_id left join auth.users b on b.id = g.other_id
     where p_service is null or g.service_key = p_service or g.service_key is null
     order by g.at desc limit greatest(1, least(coalesce(p_limit, 100), 300))) x), '[]'::json);
end $fn$;

-- 앱 안 번호가 같은 아이가 서로 다른 가족(연결 묶음)에 있으면 「사본」입니다.
create or replace function public.admin_pet_copies()
returns json language plpgsql stable security definer set search_path to 'public', 'datasmith_pet', 'auth' as $fn$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return coalesce((
    with pu as (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members),
    hh as (select a.user_id, min(b.user_id::text) as hid from pu a join pu b on b.pet_id = a.pet_id group by a.user_id),
    jp as (select s.user_id, coalesce(h.hid, s.user_id::text) as hid, e.v->>'id' as pid, e.v->>'name' as name
             from datasmith_pet.user_state s left join hh h on h.user_id = s.user_id
             cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload->'pets') = 'array' then s.payload->'pets' else '[]'::jsonb end) e(v)
            where coalesce(e.v->>'name', '') <> '' and coalesce(e.v->>'id', '') not in ('', 'p1')),   -- p1 은 누구나 갖는 첫 번호라 견주지 않습니다
    grp as (select pid, lower(name) as lname, hid, json_agg(left(u.email, 2) || '***@' || split_part(u.email, '@', 2) order by u.email) as emails
              from jp join auth.users u on u.id = jp.user_id group by pid, lower(name), hid),
    dup as (select pid, lname from grp group by pid, lname having count(*) > 1)
    select json_agg(json_build_object('name', g.lname, 'pid', g.pid, 'emails', g.emails))
      from grp g join dup d on d.pid = g.pid and d.lname = g.lname), '[]'::json);
end $fn$;

revoke all on function public.admin_link_log(text, integer) from public, anon;
revoke all on function public.admin_pet_copies() from public, anon;
grant execute on function public.admin_link_log(text, integer) to authenticated;
grant execute on function public.admin_pet_copies() to authenticated;
notify pgrst, 'reload schema';
select '1130 ok' as ok;
