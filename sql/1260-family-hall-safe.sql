-- 1260 가족관 보완 — 기록 불러오기 카드 · 민감정보 별도 동의 · 올리기 전 확인 · 가림 요청 · 나갈 때 내 글 지우기
-- ✔ 운영 적용 2026-11-27 — 롤백 트랜잭션 시험(건강 카드 동의 · 확인 표시 · 사진 확인 · 가림 · 되돌림 · 내 글 지우기) 통과 뒤 실행
-- (2026-11-27 대표 「최고의 변호사라 생각하고 전혀 문제 안 되도록 보완 · 가족관에 서비스 연계 편의 기능」)
-- · 카드(card): 이용자가 고른 기록의 이름 · 숫자 · 날짜만(4KB 이하). 원래 기록은 이용자 기기에 그대로 둡니다.
-- · 건강 카드(아이 · 부모님 기록, 의료비)는 그 가족관에서 민감정보 별도 동의(개인정보 보호법 제23조)를 한 분만 올릴 수 있습니다(sens_at).
--   부모님 기록 카드는 「부모님께 알리고 동의를 받음」(parent_ok), 아이 기록 카드는 「보호자이거나 보호자 동의를 받음」(child_ok),
--   사진은 「사진에 나온 분(만 14세 미만은 보호자)의 동의를 받음」(photo_ok) 확인을 서버가 봅니다.
-- · 가림 요청: 들어온 가족 누구나 「나(또는 내 아이)가 나온 글」 등을 가릴 수 있습니다. 쓴 분 · 만든 분에게만 보이고, 만든 분 · 가린 분이 되돌립니다.
-- · 나가기 전 내 글 지우기(ds_fam_purge_mine).
-- · 재실행 안전. 이용자 기록을 바꾸지 않습니다(칸만 더함). 되돌리기: sql/1260-family-hall-safe-rollback.sql
begin;

alter table public.ds_fam_posts add column if not exists card jsonb;
alter table public.ds_fam_posts add column if not exists flags text[] not null default '{}';
alter table public.ds_fam_posts add column if not exists hidden_at timestamptz;
alter table public.ds_fam_posts add column if not exists hidden_by uuid references auth.users(id) on delete set null;
alter table public.ds_fam_posts add column if not exists hide_reason text;
alter table public.ds_fam_members add column if not exists sens_at timestamptz;
alter table public.ds_fam_members add column if not exists sens_version text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ds_fam_posts_card_ck') then
    alter table public.ds_fam_posts add constraint ds_fam_posts_card_ck check (card is null or (jsonb_typeof(card) = 'object' and octet_length(card::text) <= 4000));
  end if;
end $$;

/* 내 상태(민감정보 동의 여부) */
create or replace function public.ds_fam_me(p_room uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); m record;
begin
  select * into m from public.ds_fam_members where room_id = p_room and user_id = me and status = 'active';
  if m is null then raise exception 'NOT_MEMBER'; end if;
  return jsonb_build_object('sens', m.sens_at is not null, 'sens_at', m.sens_at, 'consent', m.consent_version);
end $f$;

/* 민감정보(건강) 별도 동의 · 철회 */
create or replace function public.ds_fam_sens_set(p_room uuid, p_on boolean, p_version text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  if not public._ds_fam_active(p_room, me) then raise exception 'NOT_MEMBER'; end if;
  if p_on and coalesce(p_version, '') = '' then raise exception 'NEED_CONSENT'; end if;
  update public.ds_fam_members set sens_at = case when p_on then now() else null end, sens_version = case when p_on then left(p_version, 40) else null end
   where room_id = p_room and user_id = me;
end $f$;

/* 글 쓰기(카드 · 확인 표시) */
create or replace function public.ds_fam_post_add2(p_room uuid, p_svc text, p_body text, p_photos text[], p_card jsonb, p_flags text[]) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); pid uuid; x text; rn text; fl text[]; hl boolean; csvc text;
begin
  if not public._ds_fam_open() then raise exception 'NOT_YET'; end if;
  if not public._ds_fam_active(p_room, me) then raise exception 'NOT_MEMBER'; end if;
  p_body := btrim(coalesce(p_body, '')); p_photos := coalesce(p_photos, '{}');
  fl := array(select distinct f from unnest(coalesce(p_flags, '{}')) f where f in ('photo_ok', 'child_ok', 'parent_ok'));
  if p_card is not null and (jsonb_typeof(p_card) <> 'object' or octet_length(p_card::text) > 4000) then raise exception 'INVALID_CARD'; end if;
  if p_body = '' and coalesce(array_length(p_photos, 1), 0) = 0 and p_card is null then raise exception 'EMPTY'; end if;
  if char_length(p_body) > 2000 or coalesce(array_length(p_photos, 1), 0) > 6 then raise exception 'TOO_LONG'; end if;
  foreach x in array p_photos loop if x !~ ('^' || p_room::text || '/' || me::text || '/[A-Za-z0-9_.-]{1,80}$') then raise exception 'INVALID_PHOTO'; end if; end loop;
  if coalesce(array_length(p_photos, 1), 0) > 0 and not ('photo_ok' = any(fl)) then raise exception 'NEED_CONFIRM'; end if;
  if p_card is not null then
    csvc := p_card->>'svc'; hl := coalesce((p_card->>'health')::boolean, false) or csvc in ('baby', 'senior');
    if hl and not exists (select 1 from public.ds_fam_members where room_id = p_room and user_id = me and sens_at is not null) then raise exception 'NEED_SENS'; end if;
    if csvc = 'senior' and not ('parent_ok' = any(fl)) then raise exception 'NEED_CONFIRM'; end if;
    if csvc = 'baby' and not ('child_ok' = any(fl)) then raise exception 'NEED_CONFIRM'; end if;
  end if;
  if (select count(*) from public.ds_fam_posts where author_id = me and created_at > now() - interval '1 hour') >= 60 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.ds_fam_posts(room_id, author_id, svc, body, photos, card, flags)
  values (p_room, me, case when p_svc in ('ledger', 'baby', 'senior', 'pet') then p_svc else 'all' end, p_body, p_photos, p_card, fl) returning id into pid;
  select name into rn from public.ds_fam_rooms where id = p_room;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
  select m.user_id, 'os', 'event', '「' || left(rn, 20) || '」 새 글', public._ds_disp(me) || '님 · ' || case when p_body <> '' then left(p_body, 60) when p_card is not null then '기록을 나눴습니다' else '사진을 올렸습니다' end, '/ledger/?go=glance#famhall', false, '가족', 'fam:post:' || pid || ':' || m.user_id
    from public.ds_fam_members m where m.room_id = p_room and m.status = 'active' and m.user_id <> me
  on conflict do nothing;
  return pid;
end $f$;
/* 예전 글쓰기 — 사진이 있으면 확인 표시가 없어 막힘(새 화면은 post_add2 를 씀) */
create or replace function public.ds_fam_post_add(p_room uuid, p_svc text, p_body text, p_photos text[] default '{}') returns uuid language sql security definer set search_path to 'public' as $$
  select public.ds_fam_post_add2(p_room, p_svc, p_body, p_photos, null, '{}')
$$;

/* 글 목록 — 가려진 글은 쓴 분 · 만든 분 · 가린 분에게만 */
create or replace function public.ds_fam_posts(p_room uuid, p_before timestamptz default null, p_svc text default null) returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth' as $f$
declare me uuid := auth.uid(); own boolean;
begin
  if not public._ds_fam_active(p_room, me) then raise exception 'NOT_MEMBER'; end if;
  own := exists (select 1 from public.ds_fam_rooms r where r.id = p_room and r.owner_id = me);
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'svc', p.svc, 'body', p.body, 'photos', to_jsonb(p.photos), 'card', p.card, 'at', p.created_at, 'edited', p.updated_at > p.created_at + interval '1 minute',
      'author', public._ds_disp(p.author_id), 'mine', p.author_id = me, 'can_del', p.author_id = me or own,
      'hidden', p.hidden_at is not null, 'hide_reason', p.hide_reason, 'hidden_by', case when p.hidden_at is not null then public._ds_disp(p.hidden_by) end,
      'can_unhide', p.hidden_at is not null and (own or p.hidden_by = me),
      'comments', (select count(*) from public.ds_fam_comments c where c.post_id = p.id and c.deleted_at is null)) order by p.created_at desc)
    from (select * from public.ds_fam_posts where room_id = p_room and deleted_at is null and (p_before is null or created_at < p_before) and (p_svc is null or svc = p_svc)
            and (hidden_at is null or author_id = me or own or hidden_by = me) order by created_at desc limit 30) p), '[]'::jsonb);
end $f$;

/* 가림 요청(들어온 가족 누구나) · 되돌리기(만든 분 · 가린 분) */
create or replace function public.ds_fam_post_hide(p_post uuid, p_reason text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); p record; rn text; ow uuid;
begin
  select * into p from public.ds_fam_posts where id = p_post and deleted_at is null;
  if p is null or not public._ds_fam_active(p.room_id, me) then raise exception 'NOT_MEMBER'; end if;
  if p.hidden_at is not null then return; end if;
  if p_reason not in ('me', 'child', 'health', 'etc') then p_reason := 'etc'; end if;
  update public.ds_fam_posts set hidden_at = now(), hidden_by = me, hide_reason = p_reason where id = p_post;
  select name, owner_id into rn, ow from public.ds_fam_rooms where id = p.room_id;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
  select u, 'os', 'event', '가족관 글 가림 요청', public._ds_disp(me) || '님이 「' || left(rn, 20) || '」의 글을 가렸습니다. 가족관에서 확인해 주시길 바랍니다.', '/ledger/?go=glance#famhall', true, '가족', 'fam:hide:' || p_post || ':' || u
    from unnest(array[p.author_id, ow]) u where u <> me group by u
  on conflict do nothing;
end $f$;
create or replace function public.ds_fam_post_unhide(p_post uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  update public.ds_fam_posts p set hidden_at = null, hidden_by = null, hide_reason = null
   where p.id = p_post and p.hidden_at is not null and public._ds_fam_active(p.room_id, me)
     and (p.hidden_by = me or exists (select 1 from public.ds_fam_rooms r where r.id = p.room_id and r.owner_id = me));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $f$;

/* 나가기 전 이 가족관에 내가 쓴 글 · 말풍선 지우기 — 사진 경로를 돌려줘 화면이 저장소에서 지움 */
create or replace function public.ds_fam_purge_mine(p_room uuid) returns text[] language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); ph text[];
begin
  if not exists (select 1 from public.ds_fam_members where room_id = p_room and user_id = me) then raise exception 'NOT_MEMBER'; end if;
  select coalesce(array_agg(x), '{}') into ph from public.ds_fam_posts p, unnest(p.photos) x where p.room_id = p_room and p.author_id = me and p.deleted_at is null;
  update public.ds_fam_comments set deleted_at = now(), body = '-' where room_id = p_room and deleted_at is null
    and (author_id = me or post_id in (select id from public.ds_fam_posts where room_id = p_room and author_id = me));
  update public.ds_fam_posts set deleted_at = now(), body = '', photos = '{}', card = null where room_id = p_room and author_id = me and deleted_at is null;
  return ph;
end $f$;

/* 글 지우기 — 카드도 비움 */
create or replace function public.ds_fam_post_del(p_post uuid) returns text[] language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); ph text[];
begin
  select photos into ph from public.ds_fam_posts p where p.id = p_post and p.deleted_at is null
    and (p.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = p.room_id and r.owner_id = me));
  if ph is null then raise exception 'NOT_ALLOWED'; end if;
  update public.ds_fam_posts set deleted_at = now(), body = '', photos = '{}', card = null where id = p_post;
  update public.ds_fam_comments set deleted_at = now(), body = '-' where post_id = p_post and deleted_at is null;
  return ph;
end $f$;

revoke all on function public.ds_fam_me(uuid), public.ds_fam_sens_set(uuid, boolean, text), public.ds_fam_post_add2(uuid, text, text, text[], jsonb, text[]),
  public.ds_fam_post_hide(uuid, text), public.ds_fam_post_unhide(uuid), public.ds_fam_purge_mine(uuid) from public, anon;
grant execute on function public.ds_fam_me(uuid), public.ds_fam_sens_set(uuid, boolean, text), public.ds_fam_post_add2(uuid, text, text, text[], jsonb, text[]),
  public.ds_fam_post_hide(uuid, text), public.ds_fam_post_unhide(uuid), public.ds_fam_purge_mine(uuid) to authenticated;

commit;
select '1260 ok' as ok;
