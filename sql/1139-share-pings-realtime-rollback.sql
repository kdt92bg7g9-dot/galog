-- 1139 되돌리기: 신호 트리거·표·함수를 없앱니다(이용자 기록은 그대로).
drop trigger if exists ds_share_ping_cal on public.ds_calendar_items;
drop trigger if exists ds_share_ping_pet on datasmith_pet.user_state;
drop trigger if exists ds_share_ping_asset on datasmith_asset.account_sync_state;
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ds_share_pings') then
    alter publication supabase_realtime drop table public.ds_share_pings;
  end if;
end $$;
drop function if exists public._ds_share_ping();
drop table if exists public.ds_share_pings;
drop function if exists public.ds_ping_peer(uuid);
select '1139 rollback ok' as ok;
