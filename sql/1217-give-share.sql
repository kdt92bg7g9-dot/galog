-- 1217 · 주고받은 돈 함께 보기 (2026-11-19 대표 지시)
-- 「빌린 돈 · 빌려준 돈 등을 한 사람이 입력하면 상대에게 알림 → 승인하면 상대도 같이 본다 · 관리는 한 방향으로만 ·
--   연동된 계정은 따로 표시해서 맨 위에」
-- · 연결된 계정 = 가족 공간(서로 초대한 사람) · 사업 구성원 · 돌봄 함께 관리 보호자
-- · 기록한 사람만 수정 · 삭제(원래 기록은 envelope_entries 그대로). 상대는 승인한 뒤 「보기만」 — 종류 · 방향을 상대 쪽으로 바꿔 보여 줌
-- · 이용자 기록은 바꾸거나 지우지 않음. 새 표 하나(ds_give_links)와 함수만 더함
-- · 기록을 지우거나 회원이 탈퇴하면 연결 줄도 함께 지워짐(외래 키 연쇄 삭제) — 처리방침 「탈퇴 시 삭제」와 맞춤
-- 되돌리기: sql/1217-give-share-rollback.sql

begin;

create table if not exists public.ds_give_links (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.envelope_entries(id) on delete cascade,   -- 기록한 사람이 지우면 함께 보기도 사라짐
  owner_id uuid not null references auth.users(id) on delete cascade,               -- 탈퇴하면 연결도 지움
  peer_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  unique (entry_id, peer_id)
);
alter table public.ds_give_links enable row level security;
revoke all on public.ds_give_links from anon, authenticated;

-- 나와 연결된 계정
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

-- 기록한 사람이 상대에게 함께 보기를 요청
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

-- 받은 요청(아직 답하지 않은 것)
create or replace function public.ds_give_requests()
returns table (id uuid, owner_name text, kind text, kind_label text, direction text, amount bigint, event_date date, memo text, created_at timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select l.id, left(public._ds_disp(l.owner_id), 30), e.kind, e.kind_label, e.direction, e.amount, e.event_date, e.memo, l.created_at
    from public.ds_give_links l join public.envelope_entries e on e.id = l.entry_id
   where l.peer_id = auth.uid() and l.status = 'pending'
   order by l.created_at desc limit 50;
$$;

-- 승인 · 거절
create or replace function public.ds_give_respond(p_id uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); l public.ds_give_links;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into l from public.ds_give_links where id = p_id and peer_id = me and status = 'pending' for update;
  if l.id is null then raise exception 'not_found'; end if;
  update public.ds_give_links set status = case when p_accept then 'accepted' else 'declined' end, answered_at = now() where id = p_id;
  if p_accept then
    insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
    values (l.owner_id, 'asset', 'event', left(public._ds_disp(me), 30) || ' 님이 주고받은 돈 기록을 함께 보기로 했습니다',
            '수정 · 삭제는 기록한 분만 할 수 있습니다.', '/semteo/', false, '공유 및 협업', 'giveacc:' || p_id, 'giveacc:' || p_id, me)
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 내가 승인해 함께 보는 기록(상대 쪽에서 본 종류 · 방향으로 바꿔서)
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
