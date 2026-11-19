-- 1216 · 알림 빈틈 메우기 (2026-11-19 대표 질문 「알림 기능 하나하나 다 잘 작동하는 거지?」)
-- 점검 결과 알림이 가지 않던 다섯 가지에 알림 센터 알림을 더합니다. 이용자 기록은 바꾸거나 지우지 않습니다.
--   ① 장부 가족 초대: 초대받은 사람(이미 가입한 경우)에게 「○○ 님이 가족 공간에 초대했습니다」, 수락하면 초대한 사람에게 「수락했습니다」
--   ② 장부 사업 구성원 초대: 초대받은 사람(이미 가입한 경우)에게 알림, 수락하면 초대한 사람에게 알림
--   ③ 장부 「내 장부 보여 주기」를 켜면 보는 가족에게 알림
--   ④ 기록 말풍선: 다른 사람이 내 기록에 말풍선을 남기면 기록 주인에게 알림(지금은 부른 사람 · 답글 받는 사람에게만 감)
--   ⑤ 돌봄 함께 관리: 공동 보호자가 참여하면 원래 보호자에게 알림
--   ⑥ 함께 쓰기 요청 · 수락 알림의 서비스 이름을 지금 이름으로(Asset → 장부, Pet → 돌봄 …) — 대표 지적 2026-11-19
-- 되돌리기: sql/1216-notify-invites-comments-rollback.sql

begin;

create or replace function public._ds_notif_put(p_user uuid, p_svc text, p_title text, p_body text, p_href text, p_eid text, p_actor uuid)
returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
  values (p_user, p_svc, 'event', left(p_title, 120), left(coalesce(p_body, ''), 200), p_href, false, '공유 및 협업', p_eid, p_eid, p_actor)
  on conflict do nothing;
exception when others then
  perform public._ds_notify_fail('_ds_notif_put', sqlerrm);
end $$;
revoke all on function public._ds_notif_put(uuid, text, text, text, text, text, uuid) from public, anon, authenticated;

-- ① 가족 초대 (장부가 쓰는 datasmith_asset.household_invites)
create or replace function public._ds_hh_invite_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_to uuid;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    select id into v_to from auth.users where lower(email) = lower(new.email) limit 1;
    perform public._ds_notif_put(v_to, 'asset', left(public._ds_disp(new.owner_id), 30) || ' 님이 가족 공간에 초대했습니다',
      '수락하면 서로 보여 주기로 한 장부를 함께 볼 수 있습니다.', '/asset/settings/?invite=' || new.token, 'hhinv:' || new.id, new.owner_id);
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status is distinct from 'accepted' and new.accepted_by is not null then
    perform public._ds_notif_put(new.owner_id, 'asset', left(public._ds_disp(new.accepted_by), 30) || ' 님이 가족 초대를 수락했습니다',
      '이제 우리 가족 공간을 함께 씁니다.', '/semteo/', 'hhacc:' || new.id, new.accepted_by);
  end if;
  return null;
exception when others then
  perform public._ds_notify_fail('_ds_hh_invite_notify', sqlerrm); return null;
end $$;
drop trigger if exists ds_hh_invite_notify on datasmith_asset.household_invites;
create trigger ds_hh_invite_notify after insert or update of status on datasmith_asset.household_invites
  for each row execute function public._ds_hh_invite_notify();

-- ② 사업 구성원 초대
create or replace function public._ds_biz_invite_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_to uuid; v_name text;
begin
  select name into v_name from public.biz_profiles where id = new.profile_id;
  if tg_op = 'INSERT' and new.email is not null then
    select id into v_to from auth.users where lower(email) = lower(new.email) limit 1;
    perform public._ds_notif_put(v_to, 'asset', left(public._ds_disp(new.created_by), 30) || ' 님이 「' || left(coalesce(v_name, '사업장'), 30) || '」 구성원으로 초대했습니다',
      '초대 메일의 안내에 따라 참여할 수 있습니다.', '/semteo/', 'bizinv:' || new.id, new.created_by);
  elsif tg_op = 'UPDATE' and new.used_at is not null and old.used_at is null and new.used_by is not null then
    perform public._ds_notif_put(new.created_by, 'asset', left(public._ds_disp(new.used_by), 30) || ' 님이 「' || left(coalesce(v_name, '사업장'), 30) || '」 초대를 수락했습니다',
      '이제 함께 기록합니다.', '/semteo/', 'bizacc:' || new.id, new.used_by);
  end if;
  return null;
exception when others then
  perform public._ds_notify_fail('_ds_biz_invite_notify', sqlerrm); return null;
end $$;
drop trigger if exists ds_biz_invite_notify on public.biz_invites;
create trigger ds_biz_invite_notify after insert or update of used_at on public.biz_invites
  for each row execute function public._ds_biz_invite_notify();

-- ③ 내 장부 보여 주기
create or replace function public._ds_book_share_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  perform public._ds_notif_put(new.member_id, 'asset', left(public._ds_disp(new.owner_id), 30) || ' 님이 장부를 보여 주기 시작했습니다',
    '우리 가족 공간에서 함께 볼 수 있습니다.', '/semteo/', 'bookshare:' || new.owner_id || ':' || new.member_id || ':' || to_char(now(), 'YYYYMMDD'), new.owner_id);
  return null;
exception when others then
  perform public._ds_notify_fail('_ds_book_share_notify', sqlerrm); return null;
end $$;
drop trigger if exists ds_book_share_notify on datasmith_asset.book_shares;
create trigger ds_book_share_notify after insert on datasmith_asset.book_shares
  for each row execute function public._ds_book_share_notify();

-- ④ 기록 말풍선: 기록 주인에게도
CREATE OR REPLACE FUNCTION public.ds_note_add(p_scope text, p_owner uuid, p_profile uuid, p_record text, p_parent uuid, p_body text, p_mentions uuid[], p_href text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare me uuid := auth.uid(); txt text := btrim(coalesce(p_body, '')); ok uuid[]; nid uuid; root public.ds_rec_notes; n int; r record; eid text; hr text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._rn_can(p_scope, p_owner, p_profile) then raise exception 'not_allowed'; end if;
  if txt = '' or length(txt) > 500 then raise exception 'bad_body'; end if;
  if p_record is null or length(p_record) not between 1 and 180 then raise exception 'bad_record'; end if;
  select count(*) into n from public.ds_rec_notes where scope = p_scope and record_id = p_record and owner_id is not distinct from p_owner and profile_id is not distinct from p_profile;
  if n >= 200 then raise exception 'too_many'; end if;
  if p_parent is not null then
    select * into root from public.ds_rec_notes where id = p_parent and parent_id is null and scope = p_scope and record_id = p_record and owner_id is not distinct from p_owner and profile_id is not distinct from p_profile;
    if root.id is null then raise exception 'bad_parent'; end if;
  end if;
  select coalesce(array_agg(distinct m), '{}') into ok from unnest(coalesce(p_mentions, '{}'::uuid[])) m
   where m <> me and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = m);
  insert into public.ds_rec_notes (scope, owner_id, profile_id, record_id, parent_id, author_id, body, mentions)
  values (p_scope, p_owner, p_profile, p_record, p_parent, me, txt, ok) returning id into nid;
  hr := case when p_href ~ '^/(semteo|ledger)/[A-Za-z0-9_?=&#:.%-]{0,200}$' then p_href else '/semteo/' end;
  for r in select distinct u from (
      select unnest(ok) u
      union select root.author_id where root.id is not null
      union select p_owner where p_owner is not null and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = p_owner)
    ) z where u is not null and u <> me loop
    eid := 'recnote:' || nid || ':' || r.u;
    begin
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
      values (r.u, 'asset', 'event', left(public._ds_disp(me), 30) || case when r.u = any(ok) then ' 님이 회원님을 불렀습니다'
                                                                          when root.id is not null and r.u = root.author_id then ' 님이 답글을 남겼습니다'
                                                                          else ' 님이 회원님의 기록에 말풍선을 남겼습니다' end,
              left(txt, 80), hr, false, '공유 및 협업', eid, eid, me)
      on conflict do nothing;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('id', nid, 'mentioned', coalesce(cardinality(ok), 0));
end $function$;

-- ⑤ 돌봄 함께 관리 참여
create or replace function public._ds_pet_member_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_owner uuid; v_pet text;
begin
  select owner_id, name into v_owner, v_pet from datasmith_pet.pets where id = new.pet_id;
  if v_owner is null or v_owner = new.user_id then return null; end if;
  perform public._ds_notif_put(v_owner, 'pet', left(public._ds_disp(new.user_id), 30) || ' 님이 「' || left(coalesce(v_pet, '반려동물'), 20) || '」 함께 관리에 참여했습니다',
    '이제 같은 기록을 함께 남깁니다.', '/pet/', 'petjoin:' || new.pet_id || ':' || new.user_id, new.user_id);
  return null;
exception when others then
  perform public._ds_notify_fail('_ds_pet_member_notify', sqlerrm); return null;
end $$;
drop trigger if exists ds_pet_member_notify on datasmith_pet.pet_members;
create trigger ds_pet_member_notify after insert on datasmith_pet.pet_members
  for each row execute function public._ds_pet_member_notify();

-- ⑥ 서비스 이름표
CREATE OR REPLACE FUNCTION public._ds_share_label(p_service text)
 RETURNS text LANGUAGE sql IMMUTABLE
AS $function$
  select case p_service when 'everwalk' then 'Everwalk' when 'calendar' then '캘린더' when 'asset' then '장부' when 'pet' then '돌봄' when 'workout' then '스포츠' when 'business' then '사업' when 'cv' then '이력서' else p_service end
$function$;

commit;
