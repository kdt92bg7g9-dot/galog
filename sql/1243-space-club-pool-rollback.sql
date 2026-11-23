-- 1243 되돌리기 · 모임 공간 · 함께 모으기
-- 함께 모으기 표 · 함수 · 예약 작업 · 알림 종류를 지우고, 주고받은 돈 상대 목록 함수를 1217 때로 되돌립니다.
-- 주의: ds_pools · ds_pool_paid 에 쌓인 「함께 모으기」 기록이 함께 지워집니다 — 실행 전에 두 표를 내려받아 두시길 바랍니다.
--   백업: create table if not exists backup_1243_pools as select * from public.ds_pools; create table if not exists backup_1243_pool_paid as select * from public.ds_pool_paid;
-- 모임 표시(biz_profiles.link_settings 의 club)는 그대로 둡니다 — 화면이 가족으로 보일 뿐 기록에는 영향이 없습니다.
select cron.unschedule('ds-pool-due') where exists (select 1 from cron.job where jobname = 'ds-pool-due');
begin;
drop function if exists public.ds_pool_due_notifications(timestamptz);
drop function if exists public.ds_pool_check(uuid, uuid, text, boolean);
drop function if exists public.ds_pool_save(uuid, uuid, text, numeric, int, numeric, text, boolean);
drop function if exists public.ds_pool_list(uuid);
drop function if exists public._ds_pool_members(uuid);
drop table if exists public.ds_pool_paid;
drop table if exists public.ds_pools;
delete from public.datasmith_notif_events where service = 'asset' and category = '공유 및 협업' and event_key in ('pool.due', 'pool.paid');
create or replace function public.ds_give_people()
returns table (uid uuid, name text, rel text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with me as (select auth.uid() u), p as (
    select l.member_id x, '가족' r from datasmith_asset.household_links l, me where l.owner_id = me.u
    union select l.owner_id, '가족' from datasmith_asset.household_links l, me where l.member_id = me.u
    union select l.member_id, '가족' from public.household_links l, me where l.owner_id = me.u
    union select l.owner_id, '가족' from public.household_links l, me where l.member_id = me.u
    union select m.user_id, '사업' from public.biz_members m join public.biz_profiles b on b.id = m.profile_id, me where b.user_id = me.u and m.user_id is not null
    union select b.user_id, '사업' from public.biz_members m join public.biz_profiles b on b.id = m.profile_id, me where m.user_id = me.u
    union select m2.user_id, '사업' from public.biz_members m join public.biz_members m2 on m2.profile_id = m.profile_id, me where m.user_id = me.u and m2.user_id is not null
    union select pm.user_id, '돌봄' from datasmith_pet.pets pt join datasmith_pet.pet_members pm on pm.pet_id = pt.id, me where pt.owner_id = me.u
    union select pt.owner_id, '돌봄' from datasmith_pet.pets pt join datasmith_pet.pet_members pm on pm.pet_id = pt.id, me where pm.user_id = me.u
  )
  select p.x, left(public._ds_disp(p.x), 30), string_agg(distinct p.r, ' · ')
    from p, me where p.x is not null and p.x <> me.u and me.u is not null
   group by p.x;
$$;
revoke all on function public.ds_give_people() from public, anon;
grant execute on function public.ds_give_people() to authenticated;
create or replace function public.ds_give_share(p_entry uuid, p_peer uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); e public.envelope_entries; lid uuid; t text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.envelope_entries where id = p_entry and user_id = me;
  if e.id is null then raise exception 'not_owner'; end if;
  if not exists (select 1 from public.ds_give_people() g where g.uid = p_peer) then raise exception 'not_linked'; end if;
  insert into public.ds_give_links (entry_id, owner_id, peer_id) values (p_entry, me, p_peer)
    on conflict (entry_id, peer_id) do nothing returning id into lid;
  if lid is null then return jsonb_build_object('ok', true, 'already', true); end if;
  t := case when e.kind = 'etc' and e.kind_label is not null then e.kind_label else '경조사' end;
  insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
  values (p_peer, 'asset', 'event', left(public._ds_disp(me), 30) || ' 님이 주고받은 돈을 기록했습니다',
          t || ' ' || to_char(e.amount, 'FM999,999,999,999') || '원 · 내 주고받은 돈에도 추가하시겠습니까?',
          '/semteo/?give=req', true, '공유 및 협업', 'givereq:' || lid, 'givereq:' || lid, me)
  on conflict do nothing;
  return jsonb_build_object('ok', true, 'id', lid);
end $$;
create or replace function public.ds_give_shared()
returns table (link_id uuid, entry_id uuid, owner_id uuid, owner_name text, kind text, kind_label text, direction text, amount bigint, event_date date, memo text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select l.id, e.id, l.owner_id, left(public._ds_disp(l.owner_id), 30), e.kind,
         case when e.kind = 'etc' and e.kind_label = '빌린 돈' then '빌려준 돈'
              when e.kind = 'etc' and e.kind_label = '빌려준 돈' then '빌린 돈'
              when e.kind = 'etc' and e.kind_label = '대신 낸 돈' then '빌린 돈'
              else e.kind_label end,
         case when e.direction = 'in' then 'out' else 'in' end,
         e.amount, e.event_date, e.memo
    from public.ds_give_links l join public.envelope_entries e on e.id = l.entry_id
   where l.peer_id = auth.uid() and l.status = 'accepted'
   order by e.event_date desc limit 2000;
$$;

-- 기록한 사람: 내 기록을 누구와 함께 보는지
create or replace function public.ds_give_my_links()
returns table (entry_id uuid, peer_id uuid, peer_name text, status text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select l.entry_id, l.peer_id, left(public._ds_disp(l.peer_id), 30), l.status
    from public.ds_give_links l where l.owner_id = auth.uid() order by l.created_at desc limit 3000;
$$;

revoke all on function public.ds_give_people(), public.ds_give_share(uuid, uuid), public.ds_give_requests(), public.ds_give_respond(uuid, boolean), public.ds_give_shared(), public.ds_give_my_links() from public, anon;
grant execute on function public.ds_give_people(), public.ds_give_share(uuid, uuid), public.ds_give_requests(), public.ds_give_respond(uuid, boolean), public.ds_give_shared(), public.ds_give_my_links() to authenticated;

commit;

commit;
select '1243 rollback ok' as ok;
