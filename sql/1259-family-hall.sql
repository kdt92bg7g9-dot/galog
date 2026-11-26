-- 1259 가족관 — 가족 게시판 · 말풍선(댓글) · 사진(2026-11-27 대표 「홈에 가족관 · 살림 · 육아 · 부모님 · 반려동물 모두 · 말풍선 · 게시판 · 사진 첨부」)
-- ✔ 운영 적용 2026-11-27(대표 「다 구현해 놓고 · 미뤄진 일 없게」) — 롤백 트랜잭션 시험(방 · 초대 · 글 · 사진 경로 검사 · 댓글 · 지우기) 통과, delete-account v14 에 사진 지우기 추가
-- · 가족방(ds_fam_rooms)을 만든 분이 이미 연결한 가족(ds_links accepted) 가운데서 초대하고, 초대받은 분이 동의하고 들어와야 글이 보입니다.
-- · 글 · 댓글 · 사진은 그 방에 들어온 가족에게만 보입니다. 운영자도 관리 화면에서 열어 보지 않습니다. 광고 · 분석 · AI 학습에 쓰지 않습니다.
-- · 처리방침 12월 16일판 제2조 3-5(2026-11-27 보완 공지 — 30일 전) · 2026-12-28 부터. 그 전에는 시험 계정(ds_early_tester)만 — 함수와 사진 저장소 규칙이 날짜로 막습니다.
-- · 표는 함수로만 읽고 씁니다(직접 읽기 · 쓰기 막음). 사진은 비공개 저장소 fam-board(방 번호/올린 분/파일), 방에 들어온 가족만 받기.
-- · 글을 지우면 내용을 비우고(지운 표시) 사진 경로를 돌려줘 화면이 저장소에서 지웁니다. 회원 탈퇴 시 그분의 글 · 댓글은 함께 지워집니다(on delete cascade).
-- · 재실행 안전. 되돌리기: sql/1259-family-hall-rollback.sql
begin;

create table if not exists public.ds_fam_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  created_at timestamptz not null default now()
);
create table if not exists public.ds_fam_members (
  room_id uuid not null references public.ds_fam_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'invited' check (status in ('invited', 'active')),
  invited_by uuid references auth.users(id) on delete set null,
  consent_at timestamptz, consent_version text,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists ds_fam_members_user on public.ds_fam_members(user_id);
create table if not exists public.ds_fam_posts (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.ds_fam_rooms(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  svc text not null default 'all' check (svc in ('all', 'ledger', 'baby', 'senior', 'pet')),
  body text not null default '' check (char_length(body) <= 2000),
  photos text[] not null default '{}' check (coalesce(array_length(photos, 1), 0) <= 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists ds_fam_posts_room on public.ds_fam_posts(room_id, created_at desc);
create table if not exists public.ds_fam_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.ds_fam_posts(id) on delete cascade,
  room_id uuid not null references public.ds_fam_rooms(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists ds_fam_comments_post on public.ds_fam_comments(post_id, created_at);
alter table public.ds_fam_rooms enable row level security;
alter table public.ds_fam_members enable row level security;
alter table public.ds_fam_posts enable row level security;
alter table public.ds_fam_comments enable row level security;
revoke all on public.ds_fam_rooms, public.ds_fam_members, public.ds_fam_posts, public.ds_fam_comments from public, anon, authenticated;

create or replace function public._ds_fam_open() returns boolean language sql stable security definer set search_path to 'public' as $$
  select now() >= '2026-12-28 00:00:00+09' or public.ds_early_tester()
$$;
create or replace function public._ds_fam_active(p_room uuid, p_user uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.ds_fam_members where room_id = p_room and user_id = p_user and status = 'active')
$$;
/* 저장소 규칙용(글자로 견줌 — 다른 저장소 파일 이름을 uuid 로 바꾸다 오류 나지 않게) */
create or replace function public._ds_fam_active_t(p_room text, p_user uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.ds_fam_members where room_id::text = p_room and user_id = p_user and status = 'active')
$$;
revoke all on function public._ds_fam_open(), public._ds_fam_active(uuid, uuid), public._ds_fam_active_t(text, uuid) from public, anon;
grant execute on function public._ds_fam_open(), public._ds_fam_active(uuid, uuid), public._ds_fam_active_t(text, uuid) to authenticated;

/* 내 가족방 목록(들어온 방 + 초대받은 방) */
create or replace function public.ds_fam_my_rooms() returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth' as $f$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('open', public._ds_fam_open(), 'rooms', coalesce((select jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'owner', r.owner_id = me, 'status', m.status, 'role', m.role,
    'invited_by', public._ds_disp(m.invited_by),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', public._ds_disp(x.user_id), 'role', x.role, 'status', x.status, 'me', x.user_id = me) order by x.role desc, x.created_at), '[]'::jsonb) from public.ds_fam_members x where x.room_id = r.id),
    'posts', (select count(*) from public.ds_fam_posts p where p.room_id = r.id and p.deleted_at is null),
    'last_at', (select max(p.created_at) from public.ds_fam_posts p where p.room_id = r.id and p.deleted_at is null)
  ) order by r.created_at) from public.ds_fam_rooms r join public.ds_fam_members m on m.room_id = r.id and m.user_id = me), '[]'::jsonb));
end $f$;

/* 가족방 만들기 — 만든 분은 동의와 함께 바로 들어옴. 한 분이 만들 수 있는 방은 3개까지 */
create or replace function public.ds_fam_room_create(p_name text, p_consent text) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); rid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._ds_fam_open() then raise exception 'NOT_YET'; end if;
  if coalesce(p_consent, '') = '' then raise exception 'NEED_CONSENT'; end if;
  p_name := btrim(coalesce(p_name, '')); if p_name = '' or char_length(p_name) > 30 then raise exception 'INVALID_NAME'; end if;
  if (select count(*) from public.ds_fam_rooms where owner_id = me) >= 3 then raise exception 'TOO_MANY_ROOMS'; end if;
  insert into public.ds_fam_rooms(owner_id, name) values (me, p_name) returning id into rid;
  insert into public.ds_fam_members(room_id, user_id, role, status, invited_by, consent_at, consent_version) values (rid, me, 'owner', 'active', me, now(), left(p_consent, 40));
  return rid;
end $f$;

create or replace function public.ds_fam_room_rename(p_room uuid, p_name text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  p_name := btrim(coalesce(p_name, '')); if p_name = '' or char_length(p_name) > 30 then raise exception 'INVALID_NAME'; end if;
  update public.ds_fam_rooms set name = p_name where id = p_room and owner_id = me;
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $f$;

/* 가족 초대 — 방을 만든 분이 이미 연결한 가족(ds_links accepted)만. 초대받은 분이 동의하고 들어와야 글이 보임 */
create or replace function public.ds_fam_invite(p_room uuid, p_user uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); rn text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._ds_fam_open() then raise exception 'NOT_YET'; end if;
  select name into rn from public.ds_fam_rooms where id = p_room and owner_id = me; if rn is null then raise exception 'NOT_ALLOWED'; end if;
  if p_user = me then return; end if;
  if not exists (select 1 from public.ds_links where status = 'accepted' and ((user_a = me and user_b = p_user) or (user_b = me and user_a = p_user))) then raise exception 'NOT_LINKED'; end if;
  if (select count(*) from public.ds_fam_members where room_id = p_room) >= 20 then raise exception 'TOO_MANY_MEMBERS'; end if;
  insert into public.ds_fam_members(room_id, user_id, role, status, invited_by) values (p_room, p_user, 'member', 'invited', me) on conflict do nothing;
  if found then
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
    values (p_user, 'os', 'event', '가족관 초대', public._ds_disp(me) || '님이 「' || left(rn, 30) || '」 가족관에 초대했습니다.', '/ledger/?go=glance#famhall', false, '가족', 'fam:invite:' || p_room || ':' || p_user)
    on conflict do nothing;
  end if;
end $f$;

/* 초대 받기(동의) · 거절 · 나가기 · 내보내기 */
create or replace function public.ds_fam_join(p_room uuid, p_consent text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  if not public._ds_fam_open() then raise exception 'NOT_YET'; end if;
  if coalesce(p_consent, '') = '' then raise exception 'NEED_CONSENT'; end if;
  update public.ds_fam_members set status = 'active', consent_at = now(), consent_version = left(p_consent, 40) where room_id = p_room and user_id = me and status = 'invited';
  if not found then raise exception 'NOT_INVITED'; end if;
end $f$;
create or replace function public.ds_fam_leave(p_room uuid, p_user uuid default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); who uuid := coalesce(p_user, auth.uid());
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if who <> me and not exists (select 1 from public.ds_fam_rooms where id = p_room and owner_id = me) then raise exception 'NOT_ALLOWED'; end if;
  if exists (select 1 from public.ds_fam_rooms where id = p_room and owner_id = who) then raise exception 'OWNER_CANNOT_LEAVE'; end if;
  delete from public.ds_fam_members where room_id = p_room and user_id = who;
end $f$;

/* 가족방 지우기(만든 분만) — 글 · 댓글이 함께 지워지고, 사진 경로를 돌려줘 화면이 저장소에서 지움 */
create or replace function public.ds_fam_room_delete(p_room uuid) returns text[] language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); ph text[];
begin
  if not exists (select 1 from public.ds_fam_rooms where id = p_room and owner_id = me) then raise exception 'NOT_ALLOWED'; end if;
  select coalesce(array_agg(x), '{}') into ph from public.ds_fam_posts p, unnest(p.photos) x where p.room_id = p_room;
  delete from public.ds_fam_rooms where id = p_room;
  return ph;
end $f$;

create or replace function public.ds_fam_room_photos(p_room uuid) returns text[] language sql stable security definer set search_path to 'public' as $$
  select coalesce(array_agg(x), '{}') from public.ds_fam_posts p, unnest(p.photos) x
   where p.room_id = p_room and exists (select 1 from public.ds_fam_rooms r where r.id = p_room and r.owner_id = auth.uid())
$$;

/* 글 목록(최근부터 30개씩) — 들어온 가족만 */
create or replace function public.ds_fam_posts(p_room uuid, p_before timestamptz default null, p_svc text default null) returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth' as $f$
declare me uuid := auth.uid();
begin
  if not public._ds_fam_active(p_room, me) then raise exception 'NOT_MEMBER'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'svc', p.svc, 'body', p.body, 'photos', to_jsonb(p.photos), 'at', p.created_at, 'edited', p.updated_at > p.created_at + interval '1 minute',
      'author', public._ds_disp(p.author_id), 'mine', p.author_id = me, 'can_del', p.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = p.room_id and r.owner_id = me),
      'comments', (select count(*) from public.ds_fam_comments c where c.post_id = p.id and c.deleted_at is null)) order by p.created_at desc)
    from (select * from public.ds_fam_posts where room_id = p_room and deleted_at is null and (p_before is null or created_at < p_before) and (p_svc is null or svc = p_svc) order by created_at desc limit 30) p), '[]'::jsonb);
end $f$;

/* 글 쓰기 — 사진 경로는 이 방/내 번호/ 아래만 */
create or replace function public.ds_fam_post_add(p_room uuid, p_svc text, p_body text, p_photos text[] default '{}') returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); pid uuid; x text; rn text;
begin
  if not public._ds_fam_open() then raise exception 'NOT_YET'; end if;
  if not public._ds_fam_active(p_room, me) then raise exception 'NOT_MEMBER'; end if;
  p_body := btrim(coalesce(p_body, '')); p_photos := coalesce(p_photos, '{}');
  if p_body = '' and coalesce(array_length(p_photos, 1), 0) = 0 then raise exception 'EMPTY'; end if;
  if char_length(p_body) > 2000 or coalesce(array_length(p_photos, 1), 0) > 6 then raise exception 'TOO_LONG'; end if;
  foreach x in array p_photos loop if x !~ ('^' || p_room::text || '/' || me::text || '/[A-Za-z0-9_.-]{1,80}$') then raise exception 'INVALID_PHOTO'; end if; end loop;
  if (select count(*) from public.ds_fam_posts where author_id = me and created_at > now() - interval '1 hour') >= 60 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.ds_fam_posts(room_id, author_id, svc, body, photos) values (p_room, me, case when p_svc in ('ledger', 'baby', 'senior', 'pet') then p_svc else 'all' end, p_body, p_photos) returning id into pid;
  select name into rn from public.ds_fam_rooms where id = p_room;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
  select m.user_id, 'os', 'event', '「' || left(rn, 20) || '」 새 글', public._ds_disp(me) || '님 · ' || case when p_body = '' then '사진을 올렸습니다' else left(p_body, 60) end, '/ledger/?go=glance#famhall', false, '가족', 'fam:post:' || pid || ':' || m.user_id
    from public.ds_fam_members m where m.room_id = p_room and m.status = 'active' and m.user_id <> me
  on conflict do nothing;
  return pid;
end $f$;

create or replace function public.ds_fam_post_edit(p_post uuid, p_body text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  p_body := btrim(coalesce(p_body, '')); if char_length(p_body) > 2000 then raise exception 'TOO_LONG'; end if;
  update public.ds_fam_posts set body = p_body, updated_at = now() where id = p_post and author_id = me and deleted_at is null and public._ds_fam_active(room_id, me);
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $f$;

/* 글 지우기(쓴 분 · 방을 만든 분) — 내용 · 사진 경로를 비우고 돌려줌 */
create or replace function public.ds_fam_post_del(p_post uuid) returns text[] language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); ph text[];
begin
  select photos into ph from public.ds_fam_posts p where p.id = p_post and p.deleted_at is null
    and (p.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = p.room_id and r.owner_id = me));
  if ph is null then raise exception 'NOT_ALLOWED'; end if;
  update public.ds_fam_posts set deleted_at = now(), body = '', photos = '{}' where id = p_post;
  update public.ds_fam_comments set deleted_at = now(), body = '-' where post_id = p_post and deleted_at is null;
  return ph;
end $f$;

/* 말풍선(댓글) */
create or replace function public.ds_fam_comments(p_post uuid) returns jsonb language plpgsql stable security definer set search_path to 'public', 'auth' as $f$
declare me uuid := auth.uid(); rid uuid;
begin
  select room_id into rid from public.ds_fam_posts where id = p_post;
  if rid is null or not public._ds_fam_active(rid, me) then raise exception 'NOT_MEMBER'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'body', c.body, 'at', c.created_at, 'author', public._ds_disp(c.author_id), 'mine', c.author_id = me,
      'can_del', c.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = c.room_id and r.owner_id = me)) order by c.created_at)
    from public.ds_fam_comments c where c.post_id = p_post and c.deleted_at is null), '[]'::jsonb);
end $f$;
create or replace function public.ds_fam_comment_add(p_post uuid, p_body text) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); rid uuid; au uuid; cid uuid;
begin
  if not public._ds_fam_open() then raise exception 'NOT_YET'; end if;
  select room_id, author_id into rid, au from public.ds_fam_posts where id = p_post and deleted_at is null;
  if rid is null or not public._ds_fam_active(rid, me) then raise exception 'NOT_MEMBER'; end if;
  p_body := btrim(coalesce(p_body, '')); if p_body = '' or char_length(p_body) > 500 then raise exception 'INVALID_BODY'; end if;
  if (select count(*) from public.ds_fam_comments where author_id = me and created_at > now() - interval '1 hour') >= 200 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.ds_fam_comments(post_id, room_id, author_id, body) values (p_post, rid, me, p_body) returning id into cid;
  if au <> me and public._ds_fam_active(rid, au) then
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, dedupe_key)
    values (au, 'os', 'event', '가족관 댓글', public._ds_disp(me) || '님 · ' || left(p_body, 60), '/ledger/?go=glance#famhall', false, '가족', 'fam:cmt:' || cid)
    on conflict do nothing;
  end if;
  return cid;
end $f$;
create or replace function public.ds_fam_comment_del(p_comment uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  update public.ds_fam_comments c set deleted_at = now(), body = '-' where c.id = p_comment and c.deleted_at is null
    and (c.author_id = me or exists (select 1 from public.ds_fam_rooms r where r.id = c.room_id and r.owner_id = me));
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $f$;

revoke all on function public.ds_fam_my_rooms(), public.ds_fam_room_create(text, text), public.ds_fam_room_rename(uuid, text), public.ds_fam_invite(uuid, uuid), public.ds_fam_join(uuid, text),
  public.ds_fam_leave(uuid, uuid), public.ds_fam_room_delete(uuid), public.ds_fam_room_photos(uuid), public.ds_fam_posts(uuid, timestamptz, text), public.ds_fam_post_add(uuid, text, text, text[]), public.ds_fam_post_edit(uuid, text),
  public.ds_fam_post_del(uuid), public.ds_fam_comments(uuid), public.ds_fam_comment_add(uuid, text), public.ds_fam_comment_del(uuid) from public, anon;
grant execute on function public.ds_fam_my_rooms(), public.ds_fam_room_create(text, text), public.ds_fam_room_rename(uuid, text), public.ds_fam_invite(uuid, uuid), public.ds_fam_join(uuid, text),
  public.ds_fam_leave(uuid, uuid), public.ds_fam_room_delete(uuid), public.ds_fam_room_photos(uuid), public.ds_fam_posts(uuid, timestamptz, text), public.ds_fam_post_add(uuid, text, text, text[]), public.ds_fam_post_edit(uuid, text),
  public.ds_fam_post_del(uuid), public.ds_fam_comments(uuid), public.ds_fam_comment_add(uuid, text), public.ds_fam_comment_del(uuid) to authenticated;

/* 사진 저장소(비공개): 방 번호/올린 분/파일. 들어온 가족만 받고, 올리기는 내 칸에만(5MB · jpg · png · webp), 지우기는 올린 분 · 방을 만든 분 */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fam-board', 'fam-board', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
drop policy if exists fam_board_read on storage.objects;
create policy fam_board_read on storage.objects for select to authenticated
  using (bucket_id = 'fam-board' and public._ds_fam_active_t((storage.foldername(name))[1], auth.uid()));
drop policy if exists fam_board_insert on storage.objects;
create policy fam_board_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fam-board' and public._ds_fam_open() and (storage.foldername(name))[2] = auth.uid()::text
              and public._ds_fam_active_t((storage.foldername(name))[1], auth.uid()));
drop policy if exists fam_board_delete on storage.objects;
create policy fam_board_delete on storage.objects for delete to authenticated
  using (bucket_id = 'fam-board' and ((storage.foldername(name))[2] = auth.uid()::text
         or exists (select 1 from public.ds_fam_rooms r where r.id::text = (storage.foldername(name))[1] and r.owner_id = auth.uid())));

commit;
select '1259 ok' as ok;
