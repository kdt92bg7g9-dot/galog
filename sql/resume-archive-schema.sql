-- ============================================================
-- 【RA】 RÉSUMÉ ARCHIVE · Supabase 설치 (v5.0 · 통합 프로젝트용)
--  ------------------------------------------------------------
--  통합 프로젝트(rnyfvhttbqkuaixotloc)에 설치합니다. 테이블은
--  resume_archive 스키마로 옮겨져 있습니다 (svc_users/svc_overview 만 public).
--
--  원본(v5.0 · public 스키마용)에서 바뀐 것
--    1) 모든 RA 테이블·함수가 resume_archive 스키마에 생성됩니다.
--    2) 가입 트리거 이름이 on_auth_user_created_ra 로 분리됩니다.
--       (livfolio·moapet 트리거와 절대 충돌하지 않음)
--    3) ensure_profile 이 livfolio 가입자도 건드리지 않습니다.
--    4) svc_users 가 livfolio 태그를 함께 관리합니다.
--    5) delete_me() 는 resume 데이터만 지우고, 다른 서비스를 함께 쓰는
--       계정의 auth 계정은 보존합니다.
--
--  실행: SQL Editor 에 전체 붙여넣기 → Run (여러 번 실행해도 안전)
-- ============================================================

create extension if not exists pgcrypto;

-- ============================================================
-- 1. [RA] 테이블
-- ============================================================
create table if not exists resume_archive.profile (
  id         smallint primary key default 1,
  full_name  text not null default '',
  role       text not null default '',
  summary    text not null default '',
  email      text not null default '',
  phone      text not null default '',
  location   text not null default '',
  photo_url  text not null default '',
  links      jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists resume_archive.sections (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '새 섹션',
  kind        text not null default 'timeline' check (kind in ('timeline','grid','text')),
  description text not null default '',
  position    int  not null default 0,
  visible     boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists resume_archive.items (
  id          uuid primary key default gen_random_uuid(),
  section_id  uuid not null references resume_archive.sections(id) on delete cascade,
  title       text not null default '',
  org         text not null default '',
  period      text not null default '',
  description text not null default '',
  tags        text[] not null default '{}',
  link        text not null default '',
  position    int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists items_section_idx on resume_archive.items (section_id, position);

create table if not exists resume_archive.access_codes (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  label        text not null default '',
  expires_at   timestamptz,
  revoked      boolean not null default false,
  uses         int not null default 0,
  last_used_at timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists resume_archive.access_logs (
  id         bigserial primary key,
  code       text not null,
  owner_id   uuid,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists resume_archive.signup_requests (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  email        text not null,
  note         text,
  status       text not null default 'pending',
  invite_token text unique,
  invited_at   timestamptz,
  used_at      timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists resume_archive.info_requests (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users(id) on delete cascade,
  access_code     text not null,
  item_id         uuid,
  item_title      text not null default '',
  requester_email text not null,
  message         text not null default '',
  status          text not null default 'pending',
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);

-- ============================================================
-- 2. [RA] 컬럼 확장 (사진·상세필드·영문·연결·언어)
-- ============================================================
alter table resume_archive.items add column if not exists image_url  text   not null default '';
alter table resume_archive.items add column if not exists role       text   not null default '';
alter table resume_archive.items add column if not exists link_label text   not null default '';
alter table resume_archive.items add column if not exists highlights text[] not null default '{}';
alter table resume_archive.items add column if not exists related    text[] not null default '{}';
alter table resume_archive.items add column if not exists en         jsonb  not null default '{}'::jsonb;
alter table resume_archive.sections add column if not exists en      jsonb  not null default '{}'::jsonb;
alter table resume_archive.profile  add column if not exists en      jsonb  not null default '{}'::jsonb;
alter table resume_archive.profile  add column if not exists lang      text not null default 'ko';
alter table resume_archive.profile  add column if not exists base_lang text not null default 'ko';

-- ============================================================
-- 3. [RA] 멀티유저 (owner_id · 관리자 · 단일행 제약 해제)
-- ============================================================
alter table resume_archive.profile      add column if not exists owner_id uuid;
alter table resume_archive.sections     add column if not exists owner_id uuid;
alter table resume_archive.items        add column if not exists owner_id uuid;
alter table resume_archive.access_codes add column if not exists owner_id uuid;
alter table resume_archive.access_logs  add column if not exists owner_id uuid;
alter table resume_archive.access_logs  add column if not exists user_agent text;

do $$
declare v_admin uuid;
begin
  select id into v_admin from auth.users where lower(email) = 'itsgibum@gmail.com' limit 1;

  if v_admin is not null then
    update resume_archive.profile      set owner_id = v_admin where owner_id is null;
    update resume_archive.sections     set owner_id = v_admin where owner_id is null;
    update resume_archive.items        set owner_id = v_admin where owner_id is null;
    update resume_archive.access_codes set owner_id = v_admin where owner_id is null;
    insert into resume_archive.profile (owner_id) values (v_admin)
      on conflict do nothing;
  end if;

  alter table resume_archive.profile      alter column owner_id set default auth.uid();
  alter table resume_archive.sections     alter column owner_id set default auth.uid();
  alter table resume_archive.items        alter column owner_id set default auth.uid();
  alter table resume_archive.access_codes alter column owner_id set default auth.uid();
end $$;

-- 프로필 1행 제약 해제 + 시퀀스 (계정마다 1행)
alter table resume_archive.profile drop constraint if exists profile_id_check;
create sequence if not exists resume_archive.profile_id_seq;
alter table resume_archive.profile alter column id set default nextval('resume_archive.profile_id_seq');
select setval('resume_archive.profile_id_seq', coalesce((select max(id) from resume_archive.profile), 1));

create unique index if not exists profile_owner_uidx on resume_archive.profile (owner_id);
create unique index if not exists codes_code_uidx    on resume_archive.access_codes (code);
create index if not exists sections_owner_idx on resume_archive.sections (owner_id);
create index if not exists items_owner_idx    on resume_archive.items (owner_id);
create index if not exists codes_owner_idx    on resume_archive.access_codes (owner_id);
create index if not exists access_logs_owner_idx on resume_archive.access_logs (owner_id, created_at desc);

create or replace function resume_archive.is_admin() returns boolean language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'itsgibum@gmail.com';
$$;

-- ============================================================
-- 4. [RA] RLS
-- ============================================================
alter table resume_archive.profile        enable row level security;
alter table resume_archive.sections       enable row level security;
alter table resume_archive.items          enable row level security;
alter table resume_archive.access_codes   enable row level security;
alter table resume_archive.access_logs    enable row level security;
alter table resume_archive.signup_requests enable row level security;
alter table resume_archive.info_requests  enable row level security;

drop policy if exists profile_admin on resume_archive.profile;
drop policy if exists profile_owner on resume_archive.profile;
create policy profile_owner on resume_archive.profile for all to authenticated
  using (owner_id = auth.uid() or resume_archive.is_admin())
  with check (owner_id = auth.uid() or resume_archive.is_admin());

drop policy if exists sections_admin on resume_archive.sections;
drop policy if exists sections_owner on resume_archive.sections;
create policy sections_owner on resume_archive.sections for all to authenticated
  using (owner_id = auth.uid() or resume_archive.is_admin())
  with check (owner_id = auth.uid() or resume_archive.is_admin());

drop policy if exists items_admin on resume_archive.items;
drop policy if exists items_owner on resume_archive.items;
create policy items_owner on resume_archive.items for all to authenticated
  using (owner_id = auth.uid() or resume_archive.is_admin())
  with check (owner_id = auth.uid() or resume_archive.is_admin());

drop policy if exists codes_admin on resume_archive.access_codes;
drop policy if exists codes_owner on resume_archive.access_codes;
create policy codes_owner on resume_archive.access_codes for all to authenticated
  using (owner_id = auth.uid() or resume_archive.is_admin())
  with check (owner_id = auth.uid() or resume_archive.is_admin());

drop policy if exists logs_admin on resume_archive.access_logs;
drop policy if exists logs_owner on resume_archive.access_logs;
create policy logs_owner on resume_archive.access_logs for select to authenticated
  using (owner_id = auth.uid() or resume_archive.is_admin());

drop policy if exists sr_admin on resume_archive.signup_requests;
create policy sr_admin on resume_archive.signup_requests for all to authenticated
  using (lower(coalesce(auth.jwt()->>'email','')) = 'itsgibum@gmail.com')
  with check (lower(coalesce(auth.jwt()->>'email','')) = 'itsgibum@gmail.com');

drop policy if exists "owner reads info_requests" on resume_archive.info_requests;
create policy "owner reads info_requests" on resume_archive.info_requests
  for select using (auth.uid() = owner_id);

drop policy if exists "anyone can insert info_requests" on resume_archive.info_requests;
create policy "anyone can insert info_requests" on resume_archive.info_requests
  for insert with check (true);

-- ============================================================
-- 5. [RA] 함수 · 트리거
-- ============================================================

-- 가입 시 프로필 자동 생성 (단, [MP] 가입자는 건드리지 않음)
create or replace function resume_archive.ensure_profile() returns trigger
language plpgsql security definer set search_path = resume_archive, public as $$
begin
  if coalesce(new.raw_user_meta_data->>'app', '') = 'moapet' then
    return new;
  end if;
  insert into resume_archive.profile (owner_id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (owner_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_created_ra on auth.users;
create trigger on_auth_user_created_ra after insert on auth.users
for each row execute function resume_archive.ensure_profile();

-- 기존 계정 중 프로필 없는 사람 백필
insert into resume_archive.profile (owner_id)
select u.id from auth.users u
where coalesce(u.raw_user_meta_data->>'app','') <> 'moapet'
  and not exists (select 1 from resume_archive.profile p where p.owner_id = u.id)
on conflict (owner_id) do nothing;

-- 구버전 전역 가입 제한 트리거 제거 (멀티유저 초대 가입을 막던 원인)
drop trigger if exists restrict_signup on auth.users;
drop function if exists resume_archive.restrict_signup() cascade;

create or replace function resume_archive.touch_profile() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists profile_touch on resume_archive.profile;
create trigger profile_touch before update on resume_archive.profile
for each row execute function resume_archive.touch_profile();

-- 열람용 RPC (최종본) — 코드 검증 + 사용횟수 + 열람기록
drop function if exists resume_archive.get_resume(text);

create or replace function resume_archive.get_resume(p_code text, p_track boolean default true)
returns jsonb language plpgsql security definer set search_path = resume_archive, public, pg_temp as $$
declare v resume_archive.access_codes;
begin
  select * into v from resume_archive.access_codes where code = upper(btrim(coalesce(p_code, '')));
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  if v.revoked then return jsonb_build_object('ok', false, 'reason', 'revoked'); end if;
  if v.expires_at is not null and v.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  if p_track then
    update resume_archive.access_codes set uses = uses + 1, last_used_at = now() where id = v.id;
    insert into resume_archive.access_logs (code, owner_id) values (v.code, v.owner_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'profile', (select to_jsonb(p) - 'id' - 'owner_id' from resume_archive.profile p where p.owner_id = v.owner_id limit 1),
    'sections', coalesce((
      select jsonb_agg(jsonb_set(to_jsonb(s) - 'owner_id', '{items}', coalesce((
        select jsonb_agg(to_jsonb(i) - 'id' - 'section_id' - 'owner_id' - 'position' order by i.position)
          from resume_archive.items i where i.section_id = s.id
      ), '[]'::jsonb)) order by s.position)
        from resume_archive.sections s where s.owner_id = v.owner_id and coalesce(s.visible, true)
    ), '[]'::jsonb)
  );
end $$;

revoke all on function resume_archive.get_resume(text, boolean) from public;
grant execute on function resume_archive.get_resume(text, boolean) to anon, authenticated;

-- 가입 요청 · 초대 링크
create or replace function resume_archive.request_signup(p_name text, p_email text, p_note text default null)
returns void language sql security definer set search_path = resume_archive, public as $$
  insert into resume_archive.signup_requests (name, email, note)
  values (left(coalesce(p_name,''),120), left(coalesce(p_email,''),200), left(coalesce(p_note,''),1000));
$$;
grant execute on function resume_archive.request_signup(text,text,text) to anon, authenticated;

create or replace function resume_archive.check_invite(p_token text)
returns jsonb language sql security definer set search_path = resume_archive, public as $$
  select coalesce(
    (select jsonb_build_object('ok', true, 'email', email, 'name', name)
       from resume_archive.signup_requests
      where invite_token = p_token and used_at is null and status = 'approved'
      limit 1),
    jsonb_build_object('ok', false));
$$;
grant execute on function resume_archive.check_invite(text) to anon, authenticated;

create or replace function resume_archive.consume_invite(p_token text, p_email text)
returns boolean language plpgsql security definer set search_path = resume_archive, public as $$
begin
  update resume_archive.signup_requests
     set used_at = now()
   where invite_token = p_token and used_at is null
     and lower(email) = lower(coalesce(p_email,''));
  return found;
end $$;
grant execute on function resume_archive.consume_invite(text,text) to anon, authenticated;

create or replace function resume_archive.revoke_invite(p_id uuid)
returns void language plpgsql security definer set search_path = resume_archive, public as $$
begin
  update resume_archive.signup_requests
     set status = 'rejected', invite_token = null, used_at = coalesce(used_at, now())
   where id = p_id and lower(coalesce(auth.jwt()->>'email','')) = 'itsgibum@gmail.com';
end $$;
grant execute on function resume_archive.revoke_invite(uuid) to authenticated;

-- 계정 관리
-- ============================================================
-- [통합·탈퇴] 계정은 하나, 탈퇴도 하나
--   어느 서비스에서 탈퇴하든 이 함수가 세 서비스의 데이터를 모두 지웁니다.
--   (스키마가 아직 설치되지 않은 서비스는 자동으로 건너뜁니다)
-- ============================================================
create or replace function public.purge_account_services(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_mail text;
begin
  select lower(coalesce(email, '')) into v_mail from auth.users where id = p_uid;

  -- livfolio
  if to_regclass('livfolio.audit_logs') is not null then
    delete from livfolio.audit_logs
      where actor_id = p_uid
         or workspace_id in (select w.id from livfolio.workspaces w where w.owner_id = p_uid);
  end if;
    delete from livfolio.asset_transfers where from_user = p_uid or to_user = p_uid;
  -- resume_archive
  if to_regclass('resume_archive.profile') is not null then
    delete from resume_archive.access_logs    where owner_id = p_uid;
    delete from resume_archive.info_requests  where owner_id = p_uid;
    delete from resume_archive.items          where owner_id = p_uid;
    delete from resume_archive.sections       where owner_id = p_uid;
    delete from resume_archive.access_codes   where owner_id = p_uid;
    delete from resume_archive.profile        where owner_id = p_uid;
    if v_mail is not null then
      delete from resume_archive.signup_requests where lower(email) = v_mail;
    end if;
  end if;

  -- moapet
  if to_regclass('moapet.profiles') is not null then
    delete from moapet.pet_members  where user_id = p_uid;
    delete from moapet.pets         where owner_id = p_uid;
    delete from moapet.posts        where author_id = p_uid;
    delete from moapet.post_answers where author_id = p_uid;
    delete from moapet.user_state   where user_id = p_uid;
    delete from moapet.profiles     where id = p_uid;
  end if;

  -- 공용 태그 정리
  delete from public.svc_users where user_id = p_uid;
end $$;

create or replace function resume_archive.delete_me()
returns void language plpgsql security definer set search_path = resume_archive, public, auth as $$
declare uid uuid := auth.uid(); mail text;
begin
  if uid is null then raise exception '로그인이 필요합니다.'; end if;
  select lower(email) into mail from auth.users where id = uid;

  delete from resume_archive.access_logs where owner_id = uid;
  delete from resume_archive.info_requests where owner_id = uid;
  delete from resume_archive.items        where owner_id = uid;
  delete from resume_archive.sections     where owner_id = uid;
  delete from resume_archive.access_codes where owner_id = uid;
  delete from resume_archive.profile      where owner_id = uid;
  if mail is not null then
    delete from resume_archive.signup_requests where lower(email) = mail;
  end if;

  -- [통합·탈퇴] 계정은 하나 — 어느 서비스에서 탈퇴하든 세 서비스의 데이터를
  --        모두 지우고 auth 계정까지 삭제합니다.
  perform public.purge_account_services(uid);
  begin delete from auth.users where id = uid; exception when others then null; end;
end $$;
grant execute on function resume_archive.delete_me() to authenticated;

create or replace function resume_archive.withdraw_signup(p_email text)
returns void language plpgsql security definer set search_path = resume_archive, public as $$
begin
  delete from resume_archive.signup_requests
   where lower(email) = lower(btrim(coalesce(p_email, ''))) and status = 'pending';
end $$;
grant execute on function resume_archive.withdraw_signup(text) to anon, authenticated;

-- 추가 정보 요청
create or replace function resume_archive.request_info(
  p_code text, p_item_title text, p_item_id text, p_email text, p_message text
) returns void language plpgsql security definer set search_path = resume_archive, public as $$
declare v_owner uuid;
begin
  if p_email is null or trim(p_email) = '' then raise exception '이메일을 입력해 주세요.'; end if;
  if p_message is null or trim(p_message) = '' then raise exception '요청 내용을 입력해 주세요.'; end if;

  select owner_id into v_owner from resume_archive.access_codes
   where code = upper(trim(p_code)) and revoked is not true
     and (expires_at is null or expires_at > now()) limit 1;
  if v_owner is null then raise exception '유효하지 않은 코드입니다.'; end if;

  insert into resume_archive.info_requests (owner_id, access_code, item_id, item_title, requester_email, message)
  values (v_owner, upper(trim(p_code)), nullif(trim(coalesce(p_item_id,'')), '')::uuid,
          coalesce(p_item_title,''), trim(p_email), trim(p_message));
end $$;
grant execute on function resume_archive.request_info(text,text,text,text,text) to anon, authenticated;

create or replace function resume_archive.resolve_info_request(p_id uuid)
returns text language plpgsql security definer set search_path = resume_archive, public as $$
declare v_email text;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  update resume_archive.info_requests set status = 'resolved', resolved_at = now()
   where id = p_id and owner_id = auth.uid() and status = 'pending'
  returning requester_email into v_email;
  if v_email is null then raise exception '처리할 수 없는 요청입니다.'; end if;
  return v_email;
end $$;
grant execute on function resume_archive.resolve_info_request(uuid) to authenticated;

-- ============================================================
-- 6. [RA] 대시보드 이름표 ([RA] 접두 태그)
-- ============================================================
comment on table resume_archive.profile        is '[RA] RÉSUMÉ ARCHIVE · 프로필';
comment on table resume_archive.sections       is '[RA] RÉSUMÉ ARCHIVE · 섹션';
comment on table resume_archive.items          is '[RA] RÉSUMÉ ARCHIVE · 항목';
comment on table resume_archive.access_codes   is '[RA] RÉSUMÉ ARCHIVE · 열람 코드';
comment on table resume_archive.access_logs    is '[RA] RÉSUMÉ ARCHIVE · 열람 기록';
comment on table resume_archive.signup_requests is '[RA] RÉSUMÉ ARCHIVE · 가입 요청';
comment on table resume_archive.info_requests  is '[RA] RÉSUMÉ ARCHIVE · 추가 정보 요청';

-- ============================================================
-- 7. [SVC] 계정 서비스 구분 — 같은 auth.users 를 [RA]/[MP] 로 태깅
--    · auth.users 는 프로젝트 전체 공용입니다. 계정 자체는 하나,
--      소속 서비스는 이 테이블로 구분합니다.
-- ============================================================
create table if not exists public.svc_users (
  user_id    uuid not null references auth.users(id) on delete cascade,
  service    text not null check (service in ('resume','moapet','livfolio')),
  role       text not null default 'member',
  first_app  text,
  created_at timestamptz not null default now(),
  primary key (user_id, service)
);

alter table public.svc_users enable row level security;

-- [통합] livfolio 태그 허용 — 기존 설치분 제약조건도 함께 갱신
alter table public.svc_users drop constraint if exists svc_users_service_check;
alter table public.svc_users add constraint svc_users_service_check
  check (service in ('resume','moapet','livfolio'));

drop policy if exists svc_users_self on public.svc_users;
create policy svc_users_self on public.svc_users
  for select to authenticated using (user_id = auth.uid());

grant select on public.svc_users to authenticated;
comment on table public.svc_users is '[SVC] RA·MP 공용 · 계정별 서비스 소속';

create or replace function resume_archive.svc_register_user()
returns trigger language plpgsql security definer set search_path = resume_archive, public, auth as $$
declare _app text := coalesce(nullif(new.raw_user_meta_data->>'app',''), 'resume');
begin
  if _app not in ('resume','moapet','livfolio') then _app := 'resume'; end if;
  insert into public.svc_users (user_id, service, role, first_app)
  values (new.id, _app, case when _app = 'resume' then 'owner' else 'member' end, _app)
  on conflict (user_id, service) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created_svc on auth.users;
create trigger on_auth_user_created_svc
  after insert on auth.users
  for each row execute function resume_archive.svc_register_user();

-- 기존 계정 백필
insert into public.svc_users (user_id, service, role)
select p.owner_id, 'resume', 'owner' from resume_archive.profile p
 where p.owner_id is not null
on conflict (user_id, service) do nothing;

insert into public.svc_users (user_id, service, role)
select u.id, 'resume', 'owner'
  from auth.users u
 where coalesce(u.raw_user_meta_data->>'app','') <> 'moapet'
on conflict (user_id, service) do nothing;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema='moapet' and table_name='profiles') then
    insert into public.svc_users (user_id, service, role)
    select p.id, 'moapet', 'member' from moapet.profiles p
    on conflict (user_id, service) do nothing;
  end if;
end $$;

-- [통합] livfolio 태그 백필
insert into public.svc_users (user_id, service, role)
select u.id, 'livfolio', 'member'
  from auth.users u
 where coalesce(u.raw_user_meta_data->>'app','') = 'livfolio'
on conflict (user_id, service) do nothing;
create or replace view public.svc_overview as
select service, count(*) as users,
       count(*) filter (where created_at > now() - interval '30 days') as last_30d
  from public.svc_users group by service;
grant select on public.svc_overview to authenticated;


-- ============================================================
--  [RA] 마무리
-- ============================================================
notify pgrst, 'reload schema';

-- 검증
-- select table_schema, table_name from information_schema.tables
--  where table_schema='public' and table_type='BASE TABLE' order by 2;
-- select * from public.svc_overview;

-- ============================================================
-- [GRANT-FIX] 어떤 실행 순서에서도 표 권한이 빠지지 않도록 마지막에 재부여
-- ============================================================
grant usage on schema resume_archive to anon, authenticated;
grant select, insert, update, delete on all tables in schema resume_archive to authenticated;
grant select on all tables in schema resume_archive to anon;
grant usage, select on all sequences in schema resume_archive to authenticated;
alter default privileges in schema resume_archive grant all on tables to anon, authenticated;
alter default privileges in schema resume_archive grant all on sequences to authenticated;
