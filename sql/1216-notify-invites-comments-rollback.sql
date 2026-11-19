-- 1216 되돌리기 · 알림 빈틈 메우기 이전으로 (쌓인 알림은 지우지 않음)
begin;
drop trigger if exists ds_hh_invite_notify on datasmith_asset.household_invites;
drop trigger if exists ds_biz_invite_notify on public.biz_invites;
drop trigger if exists ds_book_share_notify on datasmith_asset.book_shares;
drop trigger if exists ds_pet_member_notify on datasmith_pet.pet_members;
drop function if exists public._ds_hh_invite_notify();
drop function if exists public._ds_biz_invite_notify();
drop function if exists public._ds_book_share_notify();
drop function if exists public._ds_pet_member_notify();
drop function if exists public._ds_notif_put(uuid, text, text, text, text, text, uuid);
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
    ) z where u is not null and u <> me loop
    eid := 'recnote:' || nid || ':' || r.u;
    begin
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
      values (r.u, 'asset', 'event', left(public._ds_disp(me), 30) || case when r.u = any(ok) then ' 님이 회원님을 불렀습니다' else ' 님이 답글을 남겼습니다' end,
              left(txt, 80), hr, false, '공유 및 협업', eid, eid, me)
      on conflict do nothing;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('id', nid, 'mentioned', coalesce(cardinality(ok), 0));
end $function$;

CREATE OR REPLACE FUNCTION public._ds_share_label(p_service text)
 RETURNS text LANGUAGE sql IMMUTABLE
AS $function$
  select case p_service when 'everwalk' then 'Pet Everwalk' when 'calendar' then '홈 캘린더' when 'asset' then 'Asset' when 'pet' then 'Pet' when 'workout' then 'Workout' when 'business' then 'Business' when 'cv' then 'CV' else p_service end
$function$;
commit;
