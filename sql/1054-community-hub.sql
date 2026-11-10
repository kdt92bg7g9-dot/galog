-- =====================================================================
-- DATASMITH — 1054-community-hub.sql  (선택 · 공용 SNS형 커뮤니티: 프로필 · 분류 · 글 · 댓글 · 좋아요 · 신고 · 아바타 저장소)
-- ■ 하는 일
--   community_profiles      공용 커뮤니티 프로필(닉네임·소개·사진 경로·동의 버전). 실명·이메일은 저장하지도 공개하지도 않아요.
--   community_categories    글 분류(쓰기는 최고관리자만)
--   community_threads / community_comments / community_likes   글 · 댓글 · 좋아요
--   community_hub_reports   글·댓글·프로필 신고와 처리 기록
--   Storage 공개 버킷 community-avatars   프로필 사진(1MB 이하, jpeg·png·webp, 경로 <내 uid>/<파일명>)
--   표는 모두 RLS 를 켜고 직접 접근을 막았어요. 아래 함수로만 읽고 써요(로그인한 이용자만 실행).
-- ■ 선행: 1034(제재 cm_restricted · 글 검사 cm_screen · 처리 이력 community_audit), livera_is_super_admin().
--   wk_community(1018)가 있으면 닉네임이 서로 겹치지 않게 함께 검사해요(없어도 동작).
-- ■ 오류 코드(raise exception '코드'): NEED_LOGIN · NEED_PROFILE · NICK_INVALID · NICK_TAKEN · CONSENT_REQUIRED · RESTRICTED
--   · BAD_BODY · NOT_FOUND · NO_PERMISSION · RATE_LIMITED(도배 제한)
-- ■ 도배 제한: 글 1분에 5개, 댓글 1분에 10개, 신고 1시간에 10건까지.
-- ■ 건드리지 않는 것: 기존 표·함수의 데이터. wk_community 에 닉네임 중복 검사 트리거 1개만 더해요.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1054-community-hub-rollback.sql
-- ■ 통합 백업: user_id 가 있는 표는 ds_export_complete(1040)에 자동으로 담겨요. user_id 가 없는 community_categories 는
--   1040 의 제외 목록(운영자 설정)에 등록했어요 — 1040 을 다시 실행해야 반영돼요.
-- =====================================================================
do $$
begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
  if to_regprocedure('public.cm_screen(text,integer)') is null or to_regprocedure('public.cm_restricted(uuid)') is null
     or to_regclass('public.community_audit') is null then
    raise exception '먼저 sql/1034-community-moderation.sql 을 실행하세요.';
  end if;
end $$;

-- 1) 표 -----------------------------------------------------------------
create table if not exists public.community_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  nickname     text not null check (nickname ~ '^[가-힣A-Za-z0-9_]{2,12}$'),
  bio          text check (bio is null or char_length(bio) <= 120),
  avatar_path  text check (avatar_path is null or char_length(avatar_path) <= 200),
  consent_ver  text not null,
  consent_at   timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- 닉네임은 대소문자 구분 없이 하나뿐
create unique index if not exists community_profiles_nick_uq on public.community_profiles (lower(nickname));

create table if not exists public.community_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 20),
  sort        int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index if not exists community_categories_name_uq on public.community_categories (lower(name));

create table if not exists public.community_threads (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  category_id  uuid not null references public.community_categories(id),
  body         text not null check (char_length(body) between 1 and 1000),
  created_at   timestamptz not null default now(),
  status       text not null default 'ok' check (status in ('ok','hidden','deleted'))
);
create index if not exists community_threads_feed on public.community_threads (status, created_at desc);
create index if not exists community_threads_cat on public.community_threads (category_id, created_at desc);
create index if not exists community_threads_user on public.community_threads (user_id, created_at desc);

create table if not exists public.community_comments (
  id           uuid primary key default gen_random_uuid(),
  thread_id    uuid not null references public.community_threads(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 300),
  created_at   timestamptz not null default now(),
  status       text not null default 'ok' check (status in ('ok','hidden','deleted'))
);
create index if not exists community_comments_thread on public.community_comments (thread_id, created_at);
create index if not exists community_comments_user on public.community_comments (user_id, created_at desc);

create table if not exists public.community_likes (
  thread_id    uuid not null references public.community_threads(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (thread_id, user_id)
);
create index if not exists community_likes_user on public.community_likes (user_id);

create table if not exists public.community_hub_reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  kind         text not null check (kind in ('thread','comment','profile')),
  target_id    uuid not null,
  target_user  uuid references auth.users(id) on delete set null,
  reason_code  text not null check (reason_code in ('abuse','privacy','spam','scam','danger','illegal','other')),
  reason       text check (reason is null or char_length(reason) <= 200),
  snapshot     text,
  status       text not null default 'open' check (status in ('open','actioned','dismissed')),
  action       text check (action is null or action in ('hide','delete','dismiss')),
  note         text,
  handled_by   uuid,
  handled_at   timestamptz,
  created_at   timestamptz not null default now()
);
-- 같은 신고자가 같은 대상을 미처리로 두 번 신고할 수 없어요
create unique index if not exists community_hub_reports_dup on public.community_hub_reports (user_id, kind, target_id) where status = 'open';
create index if not exists community_hub_reports_status on public.community_hub_reports (status, created_at desc);

alter table public.community_profiles    enable row level security;
alter table public.community_categories  enable row level security;
alter table public.community_threads     enable row level security;
alter table public.community_comments    enable row level security;
alter table public.community_likes       enable row level security;
alter table public.community_hub_reports enable row level security;
-- 정책을 만들지 않고 권한도 모두 회수 → 표에는 직접 접근할 수 없고, 아래 함수로만 다뤄요.
revoke all on public.community_profiles, public.community_categories, public.community_threads,
  public.community_comments, public.community_likes, public.community_hub_reports from public, anon, authenticated;

-- 2) 내부 도우미 (이용자가 직접 호출하지 못하게 권한을 막아요) ---------------------
-- 로그인(·프로필) 확인 후 내 id 를 돌려줘요.
create or replace function public.community_hub_uid(p_need_profile boolean default true)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'NEED_LOGIN'; end if;
  if p_need_profile and not exists (select 1 from public.community_profiles where user_id = me) then raise exception 'NEED_PROFILE'; end if;
  return me;
end $$;

-- 1034 의 글 검사(cm_screen)를 그대로 쓰고, 막힌 글은 BAD_BODY 로 바꿔요(전화번호 등은 가려서 저장).
create or replace function public.community_hub_clean(t text, lim int)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  return public.cm_screen(t, lim);
exception when raise_exception then
  if sqlerrm = 'policy_violation' then raise exception 'BAD_BODY'; end if;
  raise;
end $$;

-- 닉네임이 다른 사람에게 이미 쓰이는지(공용 프로필 + Workout 닉네임) 확인해요.
create or replace function public.community_hub_nick_taken(p_nick text, p_me uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r boolean := false;
begin
  if exists (select 1 from public.community_profiles where lower(nickname) = lower(p_nick) and user_id is distinct from p_me) then return true; end if;
  if to_regclass('public.wk_community') is not null then
    execute 'select exists (select 1 from public.wk_community where lower(nickname) = lower($1) and user_id is distinct from $2)' into r using p_nick, p_me;
  end if;
  return coalesce(r, false);
end $$;

-- 글 한 건을 목록·상세 공통 모양으로 만들어요. 계정 ID·이메일은 넣지 않아요.
create or replace function public.community_hub_thread_json(t public.community_threads, me uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', t.id, 'category_id', t.category_id, 'category_name', c.name, 'body', t.body, 'created_at', t.created_at,
    'author', jsonb_build_object('nickname', coalesce(p.nickname, '(알 수 없음)'), 'avatar_path', p.avatar_path),
    'comments', (select count(*) from public.community_comments m where m.thread_id = t.id and m.status = 'ok'),
    'likes', (select count(*) from public.community_likes l where l.thread_id = t.id),
    'liked', exists (select 1 from public.community_likes l where l.thread_id = t.id and l.user_id = me),
    'mine', t.user_id = me)
  from (select 1) x
  left join public.community_categories c on c.id = t.category_id
  left join public.community_profiles p on p.user_id = t.user_id
$$;

revoke all on function public.community_hub_uid(boolean), public.community_hub_clean(text, int), public.community_hub_nick_taken(text, uuid),
  public.community_hub_thread_json(public.community_threads, uuid) from public, anon, authenticated;

-- Workout 쪽에서 닉네임을 바꿀 때도 공용 프로필과 겹치지 않게 막아요(내 것과 같은 닉네임은 허용).
create or replace function public.community_hub_trg_wk_nick() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if NEW.nickname is not null and exists (select 1 from public.community_profiles p where lower(p.nickname) = lower(NEW.nickname) and p.user_id <> NEW.user_id) then
    raise exception 'NICK_TAKEN';
  end if;
  return NEW;
end $$;
revoke all on function public.community_hub_trg_wk_nick() from public, anon, authenticated;
do $$ begin
  if to_regclass('public.wk_community') is not null then
    drop trigger if exists community_hub_wk_nick on public.wk_community;
    create trigger community_hub_wk_nick before insert or update of nickname on public.wk_community for each row execute function public.community_hub_trg_wk_nick();
  end if;
end $$;

-- 3) 프로필 -------------------------------------------------------------------
create or replace function public.community_my_profile()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(false); p public.community_profiles; sug text;
begin
  select * into p from public.community_profiles where user_id = me;
  if to_regclass('public.wk_community') is not null then
    execute 'select nickname from public.wk_community where user_id = $1' into sug using me;
    -- 이미 다른 사람이 쓰는 닉네임이면 제안하지 않아요
    if sug is not null and public.community_hub_nick_taken(sug, me) then sug := null; end if;
  end if;
  return jsonb_build_object('exists', p.user_id is not null, 'nickname', p.nickname, 'bio', p.bio, 'avatar_path', p.avatar_path,
    'consent_ver', p.consent_ver, 'suggest_nick', sug);
end $$;

-- 처음 만들 때는 동의 버전이 꼭 있어야 해요. 수정할 때 null 은 「그대로 둠」(소개·사진은 빈 문자열이면 지워요).
create or replace function public.community_profile_save(p_nick text, p_bio text, p_avatar_path text, p_consent_ver text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := public.community_hub_uid(false);
  old public.community_profiles;
  nk text; bi text; av text;
  cv text := nullif(btrim(coalesce(p_consent_ver, '')), '');
begin
  select * into old from public.community_profiles where user_id = me;
  if old.user_id is null and cv is null then raise exception 'CONSENT_REQUIRED'; end if;

  -- 닉네임
  nk := btrim(coalesce(p_nick, old.nickname, ''));
  if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
  if old.user_id is null or nk is distinct from old.nickname then
    if lower(nk) ~ '(admin|datasmith|관리자|관리팀|운영자|운영진|공식)' or public.cm_bad(nk) then raise exception 'NICK_INVALID'; end if;
    if public.community_hub_nick_taken(nk, me) then raise exception 'NICK_TAKEN'; end if;
  end if;

  -- 소개
  if p_bio is null then bi := old.bio; else bi := nullif(btrim(p_bio), ''); end if;
  if bi is not null and char_length(bi) > 120 then raise exception 'BAD_BODY'; end if;
  if bi is not null and bi is distinct from old.bio then bi := public.community_hub_clean(bi, 120); end if;

  -- 사진 경로: 반드시 <내 uid>/파일명
  if p_avatar_path is null then av := old.avatar_path;
  elsif btrim(p_avatar_path) = '' then av := null;
  else
    av := btrim(p_avatar_path);
    if char_length(av) > 200 or av !~ ('^' || me::text || '/[^/]+$') or av like '%..%' then raise exception 'NO_PERMISSION'; end if;
  end if;

  begin
    if old.user_id is null then
      insert into public.community_profiles (user_id, nickname, bio, avatar_path, consent_ver) values (me, nk, bi, av, cv);
    else
      update public.community_profiles set nickname = nk, bio = bi, avatar_path = av, updated_at = now(),
        consent_ver = coalesce(cv, consent_ver),
        consent_at = case when cv is not null and cv is distinct from consent_ver then now() else consent_at end
      where user_id = me;
    end if;
  exception when unique_violation then raise exception 'NICK_TAKEN';
  end;
  return public.community_my_profile();
end $$;

-- 4) 분류 ---------------------------------------------------------------------
create or replace function public.community_categories()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(false);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'sort', c.sort) order by c.sort, c.name)
                   from public.community_categories c where c.active), '[]'::jsonb);
end $$;

create or replace function public.community_admin_categories()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'sort', c.sort, 'active', c.active, 'created_at', c.created_at,
            'threads', (select count(*) from public.community_threads t where t.category_id = c.id)) order by c.sort, c.name)
          from public.community_categories c), '[]'::jsonb);
end $$;

-- p_id 가 null 이면 새로 만들어요. 돌려주는 값은 분류 한 건(jsonb).
create or replace function public.community_admin_category_save(p_id uuid, p_name text, p_sort int, p_active boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare nm text := btrim(coalesce(p_name, '')); cid uuid := p_id; r public.community_categories;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  if char_length(nm) < 1 or char_length(nm) > 20 or public.cm_bad(nm) then raise exception 'BAD_BODY'; end if;
  begin
    if cid is null then
      insert into public.community_categories (name, sort, active) values (nm, coalesce(p_sort, 0), coalesce(p_active, true)) returning id into cid;
    else
      update public.community_categories set name = nm, sort = coalesce(p_sort, sort), active = coalesce(p_active, active) where id = cid;
      if not found then raise exception 'NOT_FOUND'; end if;
    end if;
  exception when unique_violation then raise exception 'BAD_BODY';
  end;
  insert into public.community_audit (actor, action, ref, detail) values (auth.uid(), 'hub_category_save', cid::text, nm);
  select * into r from public.community_categories where id = cid;
  return jsonb_build_object('id', r.id, 'name', r.name, 'sort', r.sort, 'active', r.active);
end $$;

-- 글이 있는 분류는 지우지 않고 숨김(active=false)으로 바꿔요. 결과: {"result":"deleted"} 또는 {"result":"deactivated"}
create or replace function public.community_admin_category_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare nm text; res text;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select name into nm from public.community_categories where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.community_threads where category_id = p_id) then
    update public.community_categories set active = false where id = p_id; res := 'deactivated';
  else
    delete from public.community_categories where id = p_id; res := 'deleted';
  end if;
  insert into public.community_audit (actor, action, ref, detail) values (auth.uid(), 'hub_category_' || res, p_id::text, nm);
  return jsonb_build_object('result', res);
end $$;

-- 5) 글 · 댓글 · 좋아요 -----------------------------------------------------------
create or replace function public.community_feed(p_category uuid default null, p_before timestamptz default null, p_limit int default 20)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); lim int := greatest(1, least(coalesce(p_limit, 20), 50));
begin
  return coalesce((
    select jsonb_agg(public.community_hub_thread_json(t, me) order by t.created_at desc, t.id desc)
    from (select id from public.community_threads
           where status = 'ok' and (p_category is null or category_id = p_category) and (p_before is null or created_at < p_before)
           order by created_at desc, id desc limit lim) q
    join public.community_threads t on t.id = q.id), '[]'::jsonb);
end $$;

create or replace function public.community_thread(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); t public.community_threads;
begin
  select * into t from public.community_threads where id = p_id and status = 'ok';
  if not found then raise exception 'NOT_FOUND'; end if;
  return public.community_hub_thread_json(t, me) || jsonb_build_object('comments', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'created_at', m.created_at,
             'author', jsonb_build_object('nickname', coalesce(p.nickname, '(알 수 없음)'), 'avatar_path', p.avatar_path),
             'mine', m.user_id = me) order by m.created_at, m.id)
    from public.community_comments m left join public.community_profiles p on p.user_id = m.user_id
    where m.thread_id = t.id and m.status = 'ok'), '[]'::jsonb));
end $$;

create or replace function public.community_thread_add(p_category uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); b text := btrim(coalesce(p_body, '')); nid uuid;
begin
  if public.cm_restricted(me) then raise exception 'RESTRICTED'; end if;
  if char_length(b) < 1 or char_length(b) > 1000 then raise exception 'BAD_BODY'; end if;
  b := public.community_hub_clean(b, 1000);
  if p_category is null or not exists (select 1 from public.community_categories where id = p_category and active) then raise exception 'NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended('community_hub_thread:' || me::text, 0));
  if (select count(*) from public.community_threads where user_id = me and created_at > now() - interval '1 minute') >= 5 then raise exception 'RATE_LIMITED'; end if;
  insert into public.community_threads (user_id, category_id, body) values (me, p_category, b) returning id into nid;
  return nid;
end $$;

create or replace function public.community_thread_delete(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(false); t public.community_threads; adm boolean := public.livera_is_super_admin();
begin
  select * into t from public.community_threads where id = p_id and status <> 'deleted';
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.user_id <> me and not adm then raise exception 'NO_PERMISSION'; end if;
  update public.community_threads set status = 'deleted' where id = p_id;
  if t.user_id <> me then
    insert into public.community_audit (actor, action, target_user, ref) values (me, 'hub_thread_delete', t.user_id, p_id::text);
  end if;
end $$;

create or replace function public.community_comment_add(p_thread uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); b text := btrim(coalesce(p_body, '')); nid uuid;
begin
  if public.cm_restricted(me) then raise exception 'RESTRICTED'; end if;
  if char_length(b) < 1 or char_length(b) > 300 then raise exception 'BAD_BODY'; end if;
  b := public.community_hub_clean(b, 300);
  if not exists (select 1 from public.community_threads where id = p_thread and status = 'ok') then raise exception 'NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtextextended('community_hub_comment:' || me::text, 0));
  if (select count(*) from public.community_comments where user_id = me and created_at > now() - interval '1 minute') >= 10 then raise exception 'RATE_LIMITED'; end if;
  insert into public.community_comments (thread_id, user_id, body) values (p_thread, me, b) returning id into nid;
  return nid;
end $$;

create or replace function public.community_comment_delete(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(false); m public.community_comments; adm boolean := public.livera_is_super_admin();
begin
  select * into m from public.community_comments where id = p_id and status <> 'deleted';
  if not found then raise exception 'NOT_FOUND'; end if;
  if m.user_id <> me and not adm then raise exception 'NO_PERMISSION'; end if;
  update public.community_comments set status = 'deleted' where id = p_id;
  if m.user_id <> me then
    insert into public.community_audit (actor, action, target_user, ref) values (me, 'hub_comment_delete', m.user_id, p_id::text);
  end if;
end $$;

create or replace function public.community_like_toggle(p_thread uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); liked boolean;
begin
  if not exists (select 1 from public.community_threads where id = p_thread and status = 'ok') then raise exception 'NOT_FOUND'; end if;
  delete from public.community_likes where thread_id = p_thread and user_id = me;
  if found then liked := false;
  else
    insert into public.community_likes (thread_id, user_id) values (p_thread, me) on conflict do nothing;
    liked := true;
  end if;
  return jsonb_build_object('liked', liked, 'likes', (select count(*) from public.community_likes where thread_id = p_thread));
end $$;

-- 6) 신고 ---------------------------------------------------------------------
-- p_kind: thread · comment · profile
--   thread / comment : p_id 는 글 / 댓글 id
--   profile          : 화면에는 계정 id 가 없으므로, p_id 에 그 사람이 쓴 글 id 또는 댓글 id 를 넘기면 서버가 작성자 프로필을 찾아요
create or replace function public.community_report(p_kind text, p_id uuid, p_code text, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); tu uuid; tid uuid; snap text; rs text := left(nullif(btrim(coalesce(p_reason, '')), ''), 200);
begin
  if p_kind is null or p_kind not in ('thread','comment','profile') or p_id is null then raise exception 'BAD_BODY'; end if;
  if p_code is null or p_code not in ('abuse','privacy','spam','scam','danger','illegal','other') then raise exception 'BAD_BODY'; end if;
  if coalesce(char_length(btrim(p_reason)), 0) > 200 then raise exception 'BAD_BODY'; end if;
  tid := p_id;
  if p_kind = 'thread' then
    select t.user_id, left(t.body, 300) into tu, snap from public.community_threads t where t.id = p_id and t.status = 'ok';
  elsif p_kind = 'comment' then
    select m.user_id, left(m.body, 300) into tu, snap from public.community_comments m where m.id = p_id and m.status = 'ok';
  else
    select x.u into tu from (
      select t.user_id as u from public.community_threads t where t.id = p_id and t.status = 'ok'
      union all
      select m.user_id from public.community_comments m where m.id = p_id and m.status = 'ok') x limit 1;
    select left(p.nickname || ' / ' || coalesce(p.bio, ''), 300) into snap from public.community_profiles p where p.user_id = tu;
    tid := tu;
  end if;
  if tu is null or tu = me then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from public.community_hub_reports where user_id = me and created_at > now() - interval '1 hour') >= 10 then raise exception 'RATE_LIMITED'; end if;
  insert into public.community_hub_reports (user_id, kind, target_id, target_user, reason_code, reason, snapshot)
  values (me, p_kind, tid, tu, p_code, rs, snap)
  on conflict do nothing;
end $$;

-- 7) 관리자(최고관리자만) -----------------------------------------------------------
-- 신고 목록: 이메일·계정 ID 는 내려가지 않고 닉네임만 보여요. p_status: open · actioned · dismissed · all
create or replace function public.community_hub_admin_reports(p_status text default 'open')
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  if p_status is null or p_status not in ('open','actioned','dismissed','all') then raise exception 'BAD_BODY'; end if;
  return coalesce((select jsonb_agg(x.j order by x.created_at desc) from (
    select r.created_at, jsonb_build_object('id', r.id, 'kind', r.kind, 'code', r.reason_code, 'reason', r.reason, 'snapshot', r.snapshot,
        'status', r.status, 'action', r.action, 'note', r.note, 'created_at', r.created_at, 'handled_at', r.handled_at,
        'target_nick', tp.nickname, 'reporter_nick', rp.nickname,
        'target_status', case r.kind when 'thread' then (select t.status from public.community_threads t where t.id = r.target_id)
                                     when 'comment' then (select m.status from public.community_comments m where m.id = r.target_id) else null end,
        'prior', (select count(*) from public.community_hub_reports o where o.target_user = r.target_user and o.status = 'actioned' and o.id <> r.id)) as j
    from public.community_hub_reports r
    left join public.community_profiles tp on tp.user_id = r.target_user
    left join public.community_profiles rp on rp.user_id = r.user_id
    where p_status = 'all' or r.status = p_status
    order by r.created_at desc limit 200) x), '[]'::jsonb);
end $$;

-- hide: 글·댓글은 status='hidden', 프로필은 소개·사진을 비워요 / delete: 글·댓글 status='deleted'(프로필은 불가) / dismiss: 기각
-- 같은 대상의 미처리 신고는 함께 처리하고, 기록은 community_audit(1034)에 남겨요.
create or replace function public.community_hub_admin_act(p_id uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.community_hub_reports; nt text := left(btrim(coalesce(p_note, '')), 300);
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  if p_action is null or p_action not in ('hide','delete','dismiss') then raise exception 'BAD_BODY'; end if;
  select * into r from public.community_hub_reports where id = p_id and status = 'open' for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_action = 'delete' and r.kind = 'profile' then raise exception 'BAD_BODY'; end if;

  if p_action = 'hide' then
    if r.kind = 'thread' then update public.community_threads set status = 'hidden' where id = r.target_id and status = 'ok';
    elsif r.kind = 'comment' then update public.community_comments set status = 'hidden' where id = r.target_id and status = 'ok';
    else update public.community_profiles set bio = null, avatar_path = null, updated_at = now() where user_id = r.target_id;
    end if;
  elsif p_action = 'delete' then
    if r.kind = 'thread' then update public.community_threads set status = 'deleted' where id = r.target_id and status <> 'deleted';
    else update public.community_comments set status = 'deleted' where id = r.target_id and status <> 'deleted';
    end if;
  end if;

  if p_action = 'dismiss' then
    update public.community_hub_reports set status = 'dismissed', action = 'dismiss', note = nullif(nt, ''), handled_by = auth.uid(), handled_at = now() where id = r.id;
  else
    update public.community_hub_reports set status = 'actioned', action = p_action, note = nullif(nt, ''), handled_by = auth.uid(), handled_at = now()
     where status = 'open' and kind = r.kind and target_id = r.target_id;
  end if;
  insert into public.community_audit (actor, action, target_user, ref, detail) values (auth.uid(), 'hub_' || p_action, r.target_user, r.id::text, nullif(nt, ''));
end $$;

-- 8) 실행 권한: 로그인한 이용자만 (anon·public 은 회수) --------------------------------
revoke all on function
  public.community_my_profile(), public.community_profile_save(text, text, text, text), public.community_categories(),
  public.community_admin_categories(), public.community_admin_category_save(uuid, text, int, boolean), public.community_admin_category_delete(uuid),
  public.community_feed(uuid, timestamptz, int), public.community_thread(uuid), public.community_thread_add(uuid, text), public.community_thread_delete(uuid),
  public.community_comment_add(uuid, text), public.community_comment_delete(uuid), public.community_like_toggle(uuid),
  public.community_report(text, uuid, text, text), public.community_hub_admin_reports(text), public.community_hub_admin_act(uuid, text, text)
  from public, anon;
grant execute on function
  public.community_my_profile(), public.community_profile_save(text, text, text, text), public.community_categories(),
  public.community_admin_categories(), public.community_admin_category_save(uuid, text, int, boolean), public.community_admin_category_delete(uuid),
  public.community_feed(uuid, timestamptz, int), public.community_thread(uuid), public.community_thread_add(uuid, text), public.community_thread_delete(uuid),
  public.community_comment_add(uuid, text), public.community_comment_delete(uuid), public.community_like_toggle(uuid),
  public.community_report(text, uuid, text, text), public.community_hub_admin_reports(text), public.community_hub_admin_act(uuid, text, text)
  to authenticated;

-- 9) 프로필 사진 저장소(공개 읽기) -----------------------------------------------------
-- 공개 버킷이라 사진 주소만 알면 누구나 볼 수 있어요(목록 조회는 불가). 쓰기·수정·삭제는 내 폴더(<내 uid>/)만 가능해요.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-avatars', 'community-avatars', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists community_avatars_select on storage.objects;
drop policy if exists community_avatars_insert on storage.objects;
drop policy if exists community_avatars_update on storage.objects;
drop policy if exists community_avatars_delete on storage.objects;
-- 내 폴더의 파일 목록·덮어쓰기(upsert)에 필요해요. 다른 사람 폴더는 목록으로 볼 수 없어요.
create policy community_avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'community-avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy community_avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'community-avatars' and (storage.foldername(name))[1] = auth.uid()::text and array_length(storage.foldername(name), 1) = 1);
create policy community_avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'community-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'community-avatars' and (storage.foldername(name))[1] = auth.uid()::text and array_length(storage.foldername(name), 1) = 1);
create policy community_avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'community-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 새 함수를 API 가 바로 인식하도록 스키마 캐시를 새로 고칩니다.
notify pgrst, 'reload schema';
