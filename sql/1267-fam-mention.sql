-- [1267] 가족 이야기 @부르기 (2026-11-29 대표 「가족 이야기에 @ 이렇게 멘션할 수 있게 · 상대방한테 알림 가게」)
--   · 글 · 댓글에서 같은 가족 이야기의 「함께하는 중」 가족만 부를 수 있습니다(나 자신 · 나간 사람 · 다른 가족 이야기 사람은 걸러 냄, 한 번에 10명까지).
--   · 부른 사람에게는 알림 센터에 「○○님이 회원님을 불렀습니다」가 갑니다.
--     글: 원래 가는 「새 글」 알림을 그 사람에게만 「불렀습니다」로 바꿔 한 번만 받습니다.
--     댓글: 글쓴이가 불렸으면 원래 「댓글」 알림을 바꾸고, 그 밖의 사람에게는 새 알림을 하나 보냅니다.
--   · 표는 바꾸지 않습니다(함수만 더함). 예전 함수(ds_fam_post_add2 · ds_fam_comment_add)는 그대로 두고 그 안에서 부릅니다.
--   · 되돌리기: sql/1267-fam-mention-rollback.sql
begin;

create or replace function public._ds_fam_mention_ok(p_room uuid, p_mentions uuid[]) returns uuid[] language sql stable security definer set search_path to 'public' as $$
  select coalesce(array(
    select distinct m from unnest(coalesce(p_mentions, '{}'::uuid[])) m
     where m is not null and m <> auth.uid() and public._ds_fam_active(p_room, m)
     limit 10), '{}'::uuid[]);
$$;

create or replace function public.ds_fam_post_add3(p_room uuid, p_svc text, p_body text, p_photos text[], p_card jsonb, p_flags text[], p_mentions uuid[]) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); pid uuid; ok uuid[]; rn text; u uuid; tt text; bd text;
begin
  pid := public.ds_fam_post_add2(p_room, p_svc, p_body, p_photos, p_card, p_flags);
  ok := public._ds_fam_mention_ok(p_room, p_mentions);
  if cardinality(ok) > 0 then
    select name into rn from public.ds_fam_rooms where id = p_room;
    tt := '「' || left(coalesce(rn, '가족 이야기'), 20) || '」 ' || left(public._ds_disp(me), 20) || '님이 회원님을 불렀습니다';
    bd := left(coalesce(nullif(btrim(p_body), ''), '글을 남겼습니다'), 80);
    foreach u in array ok loop
      update public.datasmith_notifications set title = tt, body = bd, important = true
       where user_id = u and dedupe_key = 'fam:post:' || pid || ':' || u;
      if not found then
        insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
        values (u, 'os', 'event', tt, bd, '/ledger/?go=glance#famhall', true, '가족', 'fam:men:' || pid || ':' || u)
        on conflict do nothing;
      end if;
    end loop;
  end if;
  return pid;
end $f$;

create or replace function public.ds_fam_comment_add2(p_post uuid, p_body text, p_mentions uuid[]) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); cid uuid; rid uuid; au uuid; ok uuid[]; rn text; u uuid; tt text; bd text;
begin
  cid := public.ds_fam_comment_add(p_post, p_body);
  select p.room_id, p.author_id, r.name into rid, au, rn from public.ds_fam_posts p join public.ds_fam_rooms r on r.id = p.room_id where p.id = p_post;
  ok := public._ds_fam_mention_ok(rid, p_mentions);
  if cardinality(ok) > 0 then
    tt := '「' || left(coalesce(rn, '가족 이야기'), 20) || '」 ' || left(public._ds_disp(me), 20) || '님이 회원님을 불렀습니다';
    bd := left(btrim(p_body), 80);
    foreach u in array ok loop
      if u = au then
        update public.datasmith_notifications set title = tt, important = true where user_id = u and dedupe_key = 'fam:cmt:' || cid;
        if found then continue; end if;
      end if;
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
      values (u, 'os', 'event', tt, bd, '/ledger/?go=glance#famhall', true, '가족', 'fam:men:' || cid || ':' || u)
      on conflict do nothing;
    end loop;
  end if;
  return cid;
end $f$;

revoke all on function public._ds_fam_mention_ok(uuid, uuid[]), public.ds_fam_post_add3(uuid, text, text, text[], jsonb, text[], uuid[]), public.ds_fam_comment_add2(uuid, text, uuid[]) from public, anon;
revoke all on function public._ds_fam_mention_ok(uuid, uuid[]) from authenticated;   -- 남의 방 구성원 여부를 직접 묻지 못하게(함수 안에서만 씀)
grant execute on function public.ds_fam_post_add3(uuid, text, text, text[], jsonb, text[], uuid[]), public.ds_fam_comment_add2(uuid, text, uuid[]) to authenticated;

commit;
notify pgrst, 'reload schema';
