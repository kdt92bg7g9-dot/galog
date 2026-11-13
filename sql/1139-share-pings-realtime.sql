-- 1139 · 공유 기록 실시간 반영 (2026-11-13 대표 지시)
-- 무엇: 공유한 기록(캘린더·반려동물·가계부)이 바뀌면 「바뀌었다」는 신호(누가·어느 서비스·언제)만 남깁니다.
--       연결된 상대의 화면이 이 신호를 실시간으로 받아 새로 읽습니다(새로고침 없이). 신호에는 기록 내용이 없습니다.
-- 이용자 데이터: 바꾸거나 지우지 않습니다. 새 표 하나와 「바뀜 신호」를 남기는 트리거만 더합니다.
-- 신호를 볼 수 있는 사람: 본인, 연결(수락)된 계정, 반려동물 공동 보호자, 가계부 함께 쓰는 사람.
-- 트리거는 실패해도 원래 저장을 막지 않습니다(오류를 삼키고 넘어감).
-- 되돌리기: sql/1139-share-pings-realtime-rollback.sql
create table if not exists public.ds_share_pings (
  user_id uuid not null references auth.users(id) on delete cascade,   -- 바뀐 기록의 주인
  svc text not null check (svc in ('calendar','pet','asset')),
  at timestamptz not null default now(),
  primary key (user_id, svc)
);
alter table public.ds_share_pings enable row level security;
revoke all on public.ds_share_pings from anon;
grant select on public.ds_share_pings to authenticated;

create or replace function public.ds_ping_peer(o uuid)
returns boolean language sql stable security definer set search_path to 'public' as $fn$
  select auth.uid() is not null and (
    o = auth.uid()
    or exists (select 1 from public.ds_links l where l.status = 'accepted'
                and ((l.user_a = auth.uid() and l.user_b = o) or (l.user_b = auth.uid() and l.user_a = o)))
    or exists (select 1 from datasmith_pet._partners(auth.uid()) x where x.uid = o)
    or exists (select 1 from datasmith_asset.household_links h
                where (h.owner_id = o and h.member_id = auth.uid()) or (h.owner_id = auth.uid() and h.member_id = o))
  )
$fn$;
revoke all on function public.ds_ping_peer(uuid) from public, anon;
grant execute on function public.ds_ping_peer(uuid) to authenticated;

drop policy if exists ds_share_pings_read on public.ds_share_pings;
create policy ds_share_pings_read on public.ds_share_pings for select to authenticated using (public.ds_ping_peer(user_id));

create or replace function public._ds_share_ping()
returns trigger language plpgsql security definer set search_path to 'public' as $fn$
declare o uuid;
begin
  begin
    if tg_op = 'DELETE' then o := old.user_id; else o := new.user_id; end if;
    if o is not null then
      insert into public.ds_share_pings(user_id, svc, at) values (o, tg_argv[0], now())
      on conflict (user_id, svc) do update set at = excluded.at
       where public.ds_share_pings.at < now() - interval '2 seconds';
    end if;
  exception when others then null;
  end;
  return null;
end $fn$;
revoke all on function public._ds_share_ping() from public, anon, authenticated;

drop trigger if exists ds_share_ping_cal on public.ds_calendar_items;
create trigger ds_share_ping_cal after insert or update or delete on public.ds_calendar_items
  for each row execute function public._ds_share_ping('calendar');
drop trigger if exists ds_share_ping_pet on datasmith_pet.user_state;
create trigger ds_share_ping_pet after insert or update on datasmith_pet.user_state
  for each row execute function public._ds_share_ping('pet');
drop trigger if exists ds_share_ping_asset on datasmith_asset.account_sync_state;
create trigger ds_share_ping_asset after insert or update on datasmith_asset.account_sync_state
  for each row execute function public._ds_share_ping('asset');

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ds_share_pings') then
    alter publication supabase_realtime add table public.ds_share_pings;
  end if;
end $$;
select '1139 ok' as ok;
