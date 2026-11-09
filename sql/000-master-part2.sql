-- ============================================================
-- [000-master part 2/3] 단일 마스터 3분할 — SQL Editor용 (000-master-all-in-one.sql 에서 자동 분할)
--   · 반드시 part1 → part2 → part3 순서로 실행해야 합니다. 빈 프로젝트(스테이징)에 처음 설치할 때만 씁니다. 운영 DB 에서는 실행 금지.
--   · part1 실행 직후에 이어서 실행합니다. 다음: part3
-- ============================================================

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


-- ########## 3) MOAPET ##########
-- ============================================================
-- 【MP】 MOA PET · Supabase 설치 (v5.0 · 통합 프로젝트용)
--  ------------------------------------------------------------
--  통합 프로젝트(rnyfvhttbqkuaixotloc)에 설치합니다. 스키마는 moapet.
--  원본(v5.0 · 단독 프로젝트용)에서 바꾼 곳은 딱 한 곳:
--    delete_my_account() — DATASMITH Pet만 쓴 계정은 계정까지 삭제하고,
--    resume·livfolio 를 함께 쓰는 계정은 auth 계정을 보존합니다.
--    (단독 프로젝트용 "무조건 계정 삭제"는 통합 프로젝트에서 위험)
--
--  실행: SQL Editor 에 전체 붙여넣기 → Run (여러 번 실행해도 안전)
--  이후: Settings > API > Exposed schemas 에 "moapet" 포함 확인 → Save
-- ============================================================

-- ============================================================
-- 8. [MP] DATASMITH Pet (moapet 스키마) — 안전 패치본
--    원본에서 전역 auth 트리거를 지우던 두 줄을 제거했습니다.
-- ============================================================
-- ============================================================
-- DATASMITH Pet(MOA PET) · Supabase 통합 설치 v3.1-multi  ([MP] 전용 스키마 moapet)
-- 멀티서비스 패치 · 공용 auth 트리거 삭제 제거 · 탈퇴 시 [RA] 계정 보존
-- 1) SQL Editor 에 이 파일 전체를 붙여넣고 Run
-- 2) Project Settings > API > Exposed schemas 에 "moapet" 추가
-- 3) js/config.js 에 URL 과 anon key 입력
-- ============================================================

-- ============================================================
-- DATASMITH Pet(MOA PET) · Supabase 스키마 v3.1  (전용 스키마: moapet)
-- 같은 Supabase 프로젝트에 다른 서비스를 함께 두어도 충돌하지 않습니다.
-- Supabase Dashboard > SQL Editor 에 01 → 02 순서로 붙여넣으세요.
-- 설치 후 Project Settings > API > Exposed schemas 에 `moapet` 추가 필수.
-- ============================================================
create extension if not exists "pgcrypto";

create schema if not exists moapet;
grant usage on schema moapet to anon, authenticated;

-- 0. 계정 코드 생성기 (혼동 글자 0/O/1/I 제외, 4자리) ------------
create or replace function moapet.gen_invite_code()
returns text language plpgsql volatile as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out_code text := 'DS-';
  i int;
begin
  for i in 1..4 loop
    out_code := out_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return out_code;
end $$;

-- 1. 보호자 프로필 ------------------------------------------------
create table if not exists moapet.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  invite_code text not null unique default moapet.gen_invite_code(),
  avatar_color text default 'green',
  created_at timestamptz not null default now()
);

-- 가입 트리거: app='moapet' 메타데이터가 있는 가입만 처리 ----------
-- (같은 프로젝트의 다른 서비스 가입자는 건드리지 않습니다)
create or replace function moapet.handle_new_user()
returns trigger language plpgsql security definer set search_path = moapet as $$
begin
  if coalesce(new.raw_user_meta_data->>'app', '') <> 'moapet' then
    return new;
  end if;
  insert into moapet.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created_moapet on auth.users;
create trigger on_auth_user_created_moapet
  after insert on auth.users
  for each row execute function moapet.handle_new_user();

-- ⚠️ 원본에 있던 아래 두 줄은 [RA] 리줌 아카이브 가입 트리거까지 함께 지웁니다.
--    같은 프로젝트를 공유하므로 여기서는 실행하지 않습니다. (멀티서비스 패치)
-- drop trigger if exists on_auth_user_created on auth.users;
-- drop function if exists public.handle_new_user();

-- 2. 반려동물 ----------------------------------------------------
create table if not exists moapet.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  species text not null default 'dog',
  breed text,
  birth date,
  sex text,
  neutered boolean default true,
  weight numeric(5,2),
  target_weight numeric(5,2),
  allergies text[] not null default '{}',
  custom_allergies text[] not null default '{}',
  conditions text[] not null default '{}',
  care_off text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. 공동 보호자 --------------------------------------------------
create table if not exists moapet.pet_members (
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'co-guardian',
  joined_at timestamptz not null default now(),
  primary key (pet_id, user_id)
);

-- 4. 급여 --------------------------------------------------------
create table if not exists moapet.feed_logs (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  ts timestamptz not null default now(),
  type text not null default '사료',
  name text not null,
  brand text,
  amount numeric(8,2) default 0,
  unit text default 'g',
  ingredients text,
  reaction text[] not null default '{}',
  note text,
  risk int default 0,
  created_at timestamptz not null default now()
);

-- 5. 산책 --------------------------------------------------------
create table if not exists moapet.walks (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz,
  duration_min int default 0,
  distance_km numeric(6,2) default 0,
  place text,
  intensity text default '보통',
  note text,
  created_at timestamptz not null default now()
);

-- 6. 외부 활동 ----------------------------------------------------
create table if not exists moapet.activities (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  ts timestamptz not null default now(),
  type text not null default '기타',
  title text not null,
  place text,
  duration_min int default 0,
  note text,
  created_at timestamptz not null default now()
);

-- 7. 접종 --------------------------------------------------------
create table if not exists moapet.vaccinations (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  vaccine_key text not null,
  name text not null,
  vaccinated_on date not null,
  next_due date,
  months int not null default 12,
  dose int default 1,
  hospital text,
  vet text,
  note text,
  photo_url text,
  created_at timestamptz not null default now()
);

-- 8. 몸무게 ------------------------------------------------------
create table if not exists moapet.weights (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_on date not null default current_date,
  kg numeric(5,2) not null,
  bcs int check (bcs between 1 and 9),
  memo text,
  created_at timestamptz not null default now()
);

-- 9. 성분 분석 ---------------------------------------------------
create table if not exists moapet.ingredient_scans (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  input_text text not null,
  risk_pct int not null default 0,
  hits jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 10. 커뮤니티 ---------------------------------------------------
create table if not exists moapet.posts (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid references moapet.pets(id) on delete set null,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  title text not null,
  body text,
  snapshot jsonb not null default '{}'::jsonb,
  likes int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists moapet.post_answers (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references moapet.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  body text,
  plan jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 11. 오늘의 케어 체크 ------------------------------------------
create table if not exists moapet.care_checks (
  pet_id uuid not null references moapet.pets(id) on delete cascade,
  check_date date not null,
  item_key text not null,
  done boolean not null default false,
  user_id uuid references auth.users(id) on delete set null,
  primary key (pet_id, check_date, item_key)
);

-- 12. 기기 간 기록 스냅샷 ----------------------------------------
create table if not exists moapet.pet_state (
  pet_id uuid primary key references moapet.pets(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- [FIX] moapet.user_state — 클라우드 저장용 상태 테이블 (기존 SQL에 누락됨)
create table if not exists moapet.user_state (
  user_id    uuid not null references auth.users(id) on delete cascade,
  payload    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id)
);
alter table moapet.user_state enable row level security;
drop policy if exists user_state_self on moapet.user_state;
create policy user_state_self on moapet.user_state
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on moapet.user_state to authenticated;

create or replace function moapet.touch_user_state() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists user_state_touch on moapet.user_state;
create trigger user_state_touch before update on moapet.user_state
  for each row execute function moapet.touch_user_state();


-- 인덱스 ---------------------------------------------------------
create index if not exists idx_moapet_feed_pet_ts on moapet.feed_logs (pet_id, ts desc);
create index if not exists idx_moapet_walks_pet_start on moapet.walks (pet_id, start_at desc);
create index if not exists idx_moapet_vax_pet_date on moapet.vaccinations (pet_id, vaccinated_on desc);
create index if not exists idx_moapet_weights_pet_date on moapet.weights (pet_id, measured_on desc);
create index if not exists idx_moapet_posts_created on moapet.posts (created_at desc);
create index if not exists idx_moapet_members_user on moapet.pet_members (user_id);
create index if not exists idx_moapet_pets_owner on moapet.pets (owner_id);
create index if not exists idx_moapet_profiles_code on moapet.profiles (invite_code);

-- updated_at 트리거 ----------------------------------------------
create or replace function moapet.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_moapet_pets_touch on moapet.pets;
create trigger trg_moapet_pets_touch before update on moapet.pets
for each row execute function moapet.touch_updated_at();

-- 권한 -----------------------------------------------------------
grant select, insert, update, delete on all tables in schema moapet to authenticated;
grant select on moapet.posts, moapet.post_answers to anon;
alter default privileges in schema moapet grant select, insert, update, delete on tables to authenticated;


-- ============================================================
-- 02 · RLS + 함께 쓰기 RPC  (schema: moapet)
-- ============================================================
alter table moapet.profiles          enable row level security;
alter table moapet.pets              enable row level security;
alter table moapet.pet_members       enable row level security;
alter table moapet.feed_logs         enable row level security;
alter table moapet.walks             enable row level security;
alter table moapet.activities        enable row level security;
alter table moapet.vaccinations      enable row level security;
alter table moapet.weights           enable row level security;
alter table moapet.ingredient_scans  enable row level security;
alter table moapet.posts             enable row level security;
alter table moapet.post_answers      enable row level security;
alter table moapet.care_checks       enable row level security;
alter table moapet.pet_state         enable row level security;

create or replace function moapet.is_member(_pet uuid)
returns boolean language sql security definer stable set search_path = moapet as $$
  select exists (select 1 from moapet.pets p where p.id = _pet and p.owner_id = auth.uid())
      or exists (select 1 from moapet.pet_members m where m.pet_id = _pet and m.user_id = auth.uid());
$$;

drop policy if exists profiles_self on moapet.profiles;
create policy profiles_self on moapet.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists pets_select on moapet.pets;
create policy pets_select on moapet.pets for select to authenticated using (moapet.is_member(id));
drop policy if exists pets_insert on moapet.pets;
create policy pets_insert on moapet.pets for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists pets_update on moapet.pets;
create policy pets_update on moapet.pets for update to authenticated using (moapet.is_member(id));
drop policy if exists pets_delete on moapet.pets;
create policy pets_delete on moapet.pets for delete to authenticated using (owner_id = auth.uid());

drop policy if exists members_select on moapet.pet_members;
create policy members_select on moapet.pet_members for select to authenticated
  using (user_id = auth.uid() or moapet.is_member(pet_id));
drop policy if exists members_delete on moapet.pet_members;
create policy members_delete on moapet.pet_members for delete to authenticated
  using (exists (select 1 from moapet.pets p where p.id = pet_id and p.owner_id = auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['feed_logs','walks','activities','vaccinations','weights','ingredient_scans','care_checks']
  loop
    execute format('drop policy if exists %I_select on moapet.%I', t, t);
    execute format('create policy %I_select on moapet.%I for select to authenticated using (moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_insert on moapet.%I', t, t);
    execute format('create policy %I_insert on moapet.%I for insert to authenticated with check (moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_update on moapet.%I', t, t);
    execute format('create policy %I_update on moapet.%I for update to authenticated using (moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_delete on moapet.%I', t, t);
    execute format('create policy %I_delete on moapet.%I for delete to authenticated using (moapet.is_member(pet_id))', t, t);
  end loop;
end $$;

drop policy if exists state_all on moapet.pet_state;
create policy state_all on moapet.pet_state for all to authenticated
  using (moapet.is_member(pet_id)) with check (moapet.is_member(pet_id));

drop policy if exists posts_read on moapet.posts;
create policy posts_read on moapet.posts for select using (true);
drop policy if exists posts_write on moapet.posts;
create policy posts_write on moapet.posts for insert to authenticated with check (author_id = auth.uid());
drop policy if exists posts_update on moapet.posts;
create policy posts_update on moapet.posts for update to authenticated using (author_id = auth.uid());

drop policy if exists answers_read on moapet.post_answers;
create policy answers_read on moapet.post_answers for select using (true);
drop policy if exists answers_write on moapet.post_answers;
create policy answers_write on moapet.post_answers for insert to authenticated with check (author_id = auth.uid());

-- 계정 코드로 함께 쓰기 ------------------------------------------
create or replace function moapet.ensure_owner_pets(_owner uuid)
returns integer language plpgsql security definer set search_path = moapet as $$
declare _payload jsonb; _item jsonb; _nm text; _created int := 0;
begin
  if _owner is null then return 0; end if;
  if exists (select 1 from moapet.pets p where p.owner_id = _owner) then return 0; end if;
  select payload into _payload from moapet.user_state where user_id = _owner order by updated_at desc limit 1;
  if _payload is null or jsonb_typeof(_payload->'pets') <> 'array' then return 0; end if;
  for _item in select * from jsonb_array_elements(_payload->'pets') loop
    _nm := nullif(trim(coalesce(_item->>'name', '')), '');
    if _nm is not null then
      insert into moapet.pets (owner_id, name, species) values (_owner, _nm, coalesce(nullif(_item->>'species', ''), 'dog'));
      _created := _created + 1;
    end if;
  end loop;
  return _created;
end $$;

create or replace function moapet.household_preview_by_code(_code text)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare _owner uuid; _name text; _pets jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id, coalesce(display_name, '공동 보호자') into _owner, _name
    from moapet.profiles where invite_code = upper(trim(_code));
  if _owner is null then raise exception 'invalid_code'; end if;
  if _owner = auth.uid() then raise exception 'own_code'; end if;
  perform moapet.ensure_owner_pets(_owner);
  select coalesce(jsonb_agg(jsonb_build_object('pet_id', p.id, 'name', p.name) order by p.created_at), '[]'::jsonb) into _pets
    from moapet.pets p where p.owner_id = _owner;
  return jsonb_build_object('owner_id', _owner, 'owner_name', _name, 'pets', _pets);
end $$;

create or replace function moapet.join_household_by_code(_code text, _pet_ids uuid[] default null)
returns jsonb language plpgsql security definer set search_path = moapet as $$
declare _owner uuid; _name text; _n int := 0;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id, coalesce(display_name, '공동 보호자') into _owner, _name
    from moapet.profiles where invite_code = upper(trim(_code));
  if _owner is null then raise exception 'invalid_code'; end if;
  if _owner = auth.uid() then raise exception 'own_code'; end if;
  perform moapet.ensure_owner_pets(_owner);
  if not exists (select 1 from moapet.pets p where p.owner_id = _owner) then raise exception 'no_pet'; end if;
  insert into moapet.pet_members (pet_id, user_id, role)
  select p.id, auth.uid(), 'co-guardian' from moapet.pets p
   where p.owner_id = _owner
     and (_pet_ids is null or array_length(_pet_ids, 1) is null or p.id = any(_pet_ids))
  on conflict (pet_id, user_id) do nothing;
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'no_selection'; end if;
  return jsonb_build_object('owner_id', _owner, 'owner_name', _name,
    'pets', (select coalesce(jsonb_agg(jsonb_build_object('pet_id', p.id, 'name', p.name) order by p.created_at), '[]'::jsonb)
               from moapet.pets p
              where p.owner_id = _owner and (_pet_ids is null or array_length(_pet_ids, 1) is null or p.id = any(_pet_ids))));
end $$;

create or replace function moapet.leave_household()
returns void language plpgsql security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from moapet.pet_members m using moapet.pets p
   where m.pet_id = p.id and m.user_id = auth.uid() and p.owner_id <> auth.uid();
end $$;

create or replace function moapet.rotate_invite_code()
returns text language plpgsql security definer set search_path = moapet as $$
declare _code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  loop
    _code := moapet.gen_invite_code();
    exit when not exists (select 1 from moapet.profiles where invite_code = _code);
  end loop;
  update moapet.profiles set invite_code = _code where id = auth.uid();
  return _code;
end $$;

create or replace function moapet.my_invite_code()
returns text language sql security definer stable set search_path = moapet as $$
  select invite_code from moapet.profiles where id = auth.uid();
$$;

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

create or replace function moapet.delete_my_account()
returns void language plpgsql security definer set search_path = moapet as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  -- [REENTRY] 탈퇴 이메일 기록 — 7일간 재가입·로그인 잠금
  insert into livfolio.account_deletions (email, user_id, deleted_at)
  select lower(u.email), u.id, now() from auth.users u where u.id = auth.uid()
  on conflict (email) do update set deleted_at = excluded.deleted_at, user_id = excluded.user_id;
  -- [통합·탈퇴] DATASMITH Pet 데이터를 지운 뒤, 세 서비스 전체를 정리하고 계정까지 삭제합니다.
  delete from moapet.pet_members  where user_id = auth.uid();
  delete from moapet.pets         where owner_id = auth.uid();
  delete from moapet.posts        where author_id = auth.uid();
  delete from moapet.post_answers where author_id = auth.uid();
  delete from moapet.profiles     where id = auth.uid();
  delete from moapet.user_state   where user_id = auth.uid();
  -- [통합·탈퇴] 계정은 하나 — 어느 서비스에서 탈퇴하든 세 서비스의 데이터를
  --        모두 지우고 auth 계정까지 삭제합니다.
  perform public.purge_account_services(auth.uid());
    perform public.hard_delete_auth_user(auth.uid());
end $$;

create or replace view moapet.vax_due with (security_invoker = true) as
select v.id, v.pet_id, v.name, v.vaccinated_on, v.next_due,
       (v.next_due - current_date) as days_left
from moapet.vaccinations v
where v.next_due is not null;

grant select on moapet.vax_due to authenticated;
grant execute on function moapet.join_household_by_code(text, uuid[]) to authenticated;
grant execute on function moapet.household_preview_by_code(text) to authenticated;
grant execute on function moapet.leave_household() to authenticated;
grant execute on function moapet.rotate_invite_code() to authenticated;
grant execute on function moapet.my_invite_code() to authenticated;
grant execute on function moapet.delete_my_account() to authenticated;

-- ============================================================
-- 9. [MP] 기존 계정 프로필 보정
--    DATASMITH Pet 트리거는 신규 가입에만 돕니다. 이미 [RA]로 가입한 계정은
--    로그인해도 moapet.profiles 행이 없어 초대코드가 null 이 됩니다.
-- ============================================================
create or replace function moapet.ensure_my_profile()
returns text language plpgsql security definer set search_path = moapet as $$
declare _code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into moapet.profiles (id, display_name)
  select u.id, coalesce(nullif(u.raw_user_meta_data->>'display_name',''), split_part(u.email,'@',1))
    from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
  select invite_code into _code from moapet.profiles where id = auth.uid();
  return _code;
end $$;
grant execute on function moapet.ensure_my_profile() to authenticated;

insert into moapet.profiles (id, display_name)
select u.id, coalesce(nullif(u.raw_user_meta_data->>'display_name',''), split_part(u.email,'@',1))
  from auth.users u
 where coalesce(u.raw_user_meta_data->>'app','') = 'moapet'
on conflict (id) do nothing;

comment on table moapet.pets        is '[MP] MOA PET · 반려동물';
comment on table moapet.profiles    is '[MP] MOA PET · 보호자';
comment on table moapet.feed_logs   is '[MP] MOA PET · 급여';
comment on table moapet.walks       is '[MP] MOA PET · 산책';
comment on table moapet.vaccinations is '[MP] MOA PET · 접종';
comment on table moapet.posts       is '[MP] MOA PET · 커뮤니티';

-- ============================================================
--  [MP] 10. 마무리
-- ============================================================
notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 검증 (필요할 때 주석 해제)
-- ------------------------------------------------------------
-- select table_schema, count(*) from information_schema.tables
--  where table_schema='moapet' and table_type='BASE TABLE' group by 1;
-- select tgname from pg_trigger where not tgisinternal and tgrelid='auth.users'::regclass;
--   → on_auth_user_created_ra / on_auth_user_created_livfolio /
--     on_auth_user_created_moapet / on_auth_user_created_svc (4개)
-- select * from public.svc_overview;


-- ============================================================
-- PostgREST 에 스키마 3개 노출 (대시보드에서 설정했다면 실행 안 해도 됨)
-- ============================================================
-- [v71 주의] Supabase 보안 정책 변경으로 SQL에서 아래 설정이 막혔습니다 (42501 permission denied).
-- 이 줄은 실행하지 않습니다. 이미 운영 중인 프로젝트는 스키마 노출이 되어 있으므로 불필요합니다.
-- 신규 프로젝트일 때만: Dashboard > Settings > API > Exposed schemas 에
-- public, livfolio, resume_archive, moapet 을 직접 추가하세요.
-- alter database postgres set "app.settings.db_schema" = 'public,livfolio,resume_archive,moapet';
notify pgrst, 'reload config';
select pg_reload_conf();

-- ============================================================
-- [GRANT-FIX] 어떤 실행 순서에서도 표 권한이 빠지지 않도록 마지막에 재부여
-- ============================================================
grant usage on schema resume_archive to anon, authenticated;
grant select, insert, update, delete on all tables in schema resume_archive to authenticated;
grant select on all tables in schema resume_archive to anon;
grant usage, select on all sequences in schema resume_archive to authenticated;
alter default privileges in schema resume_archive grant all on tables to anon, authenticated;
alter default privileges in schema resume_archive grant all on sequences to authenticated;

-- ============================================================
-- [REENTRY] 재가입 잠금 — 탈퇴한 이메일은 7일간 재가입·로그인 불가
-- ============================================================
begin;
create table if not exists livfolio.account_deletions (
  email text primary key,
  user_id uuid,
  deleted_at timestamptz not null default now()
);
alter table livfolio.account_deletions enable row level security;

create or replace function public.account_reentry_state(p_email text)
returns jsonb
language sql
stable
security definer
set search_path = livfolio, public
as $$
  select jsonb_build_object(
    'locked', exists(
      select 1 from livfolio.account_deletions d
      where d.email = lower(p_email) and d.deleted_at > now() - interval '7 days'),
    'until', (
      select d.deleted_at + interval '7 days'
      from livfolio.account_deletions d
      where d.email = lower(p_email) and d.deleted_at > now() - interval '7 days'
      limit 1)
  );
$$;
revoke all on function public.account_reentry_state(text) from public;
grant execute on function public.account_reentry_state(text) to anon, authenticated;
commit;

-- ============================================================
-- [REENTRY v2] 재가입 하드 차단 — auth.users INSERT 트리거
-- ============================================================
create or replace function livfolio.block_reentry_signup()
returns trigger
language plpgsql
security definer
set search_path = livfolio, public
as $$
begin
  if new.email is not null and exists (
    select 1 from livfolio.account_deletions d
    where d.email = lower(new.email) and d.deleted_at > now() - interval '7 days'
  ) then
    raise exception 'REENTRY_LOCKED';
  end if;
  return new;
end $$;

drop trigger if exists trg_block_reentry on auth.users;
create trigger trg_block_reentry
  before insert on auth.users
  for each row execute function livfolio.block_reentry_signup();

-- ============================================================
-- [REENTRY v3] 탈퇴 기록 확정 — 삭제와 별개 호출로 먼저 확정한다
-- ============================================================
begin;
create or replace function public.record_my_deletion()
returns jsonb
language plpgsql
security definer
set search_path = livfolio, public, auth
as $$
declare
  who uuid := auth.uid();
  em text;
begin
  if who is null then raise exception 'not_authenticated'; end if;
  select lower(email) into em from auth.users where id = who;
  if em is null then raise exception 'account not found'; end if;
  insert into livfolio.account_deletions (email, user_id, deleted_at)
  values (em, who, now())
  on conflict (email) do update set deleted_at = excluded.deleted_at, user_id = excluded.user_id;
  return jsonb_build_object('ok', true, 'email', em, 'until', now() + interval '7 days');
end $$;
revoke all on function public.record_my_deletion() from public;
grant execute on function public.record_my_deletion() to authenticated;
commit;

-- ============================================================
-- [REENTRY v6] auth 계정 하드 삭제 함수 정의 (public 스키마)
-- ============================================================
begin;
create or replace function public.hard_delete_auth_user(p_uid uuid)
returns jsonb
language plpgsql
security definer
set search_path = livfolio, public, auth
as $$
begin
  begin delete from auth.refresh_tokens where user_id = p_uid; exception when others then null; end;
  begin delete from auth.sessions       where user_id = p_uid; exception when others then null; end;
  begin delete from auth.identities     where user_id = p_uid; exception when others then null; end;
  begin delete from auth.mfa_challenges where user_id = p_uid; exception when others then null; end;
  begin delete from auth.mfa_factors    where user_id = p_uid; exception when others then null; end;
  delete from auth.users where id = p_uid;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.hard_delete_auth_user(uuid) from public;
grant execute on function public.hard_delete_auth_user(uuid) to authenticated;
commit;

-- 스키마 캐시 즉시 갱신 (PostgREST가 함수를 바로 알아보게 한다)
notify pgrst, 'reload schema';

-- ============================================================

-- ============================================================

-- ============================================================
-- [INTEGRATED BACKUP] 세 서비스 통합 백업 · 복원 (v4)
-- ============================================================
begin;
create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  out jsonb := jsonb_build_object('app', 'livera-integrated', 'version', 1, 'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  out := out || jsonb_build_object('livfolio', jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.profiles where id = me) t),
    'user_prefs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.user_prefs where user_id = me) t),
    'account_sync_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.account_sync_state where user_id = me) t),
    'research_usage', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.research_usage where user_id = me) t),
    'workspaces', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.workspaces where owner_id = me) t),
    'workspace_members', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.workspace_members where user_id = me) t),
    'assets', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.assets where owner_id = me) t),
    'disposals', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.disposals where owner_id = me) t),
    'transactions', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.transactions where owner_id = me) t),
    'evidence', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.evidence where owner_id = me) t),
    'xp_entries', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.xp_entries where owner_id = me) t),
    'audit_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.audit_logs where actor_id = me) t),
    'market_samples', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.market_samples where owner_id = me) t),
    'household_invites', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_invites where owner_id = me) t),
    'household_links', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_links where owner_id = me) t),
    'shared_items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.shared_items where owner_id = me) t),
    'asset_comments', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.asset_comments where owner_id = me) t),
    'comment_notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.comment_notifications where owner_id = me) t),
    'community_posts', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.community_posts where user_id = me) t),
    'community_replies', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.community_replies where user_id = me) t),
    'notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.notifications where user_id = me) t)
  ));
  out := out || jsonb_build_object('moapet', jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.profiles where id = me) t),
    'pets', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pets where owner_id = me) t),
    'pet_members', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pet_members where user_id = me) t),
    'feed_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.feed_logs where user_id = me) t),
    'walks', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.walks where user_id = me) t),
    'activities', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.activities where user_id = me) t),
    'vaccinations', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.vaccinations where user_id = me) t),
    'weights', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.weights where user_id = me) t),
    'ingredient_scans', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.ingredient_scans where user_id = me) t),
    'posts', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.posts where author_id = me) t),
    'post_answers', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.post_answers where author_id = me) t),
    'care_checks', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.care_checks where user_id = me) t),
    'pet_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pet_state where pet_id in (select id from moapet.pets where owner_id = me)) t),
    'user_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.user_state where user_id = me) t)
  ));
  out := out || jsonb_build_object('resume_archive', jsonb_build_object(
    'profile', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.profile where (owner_id = me or owner_id is null)) t),
    'sections', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.sections where (owner_id = me or owner_id is null)) t),
    'items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.items where (owner_id = me or owner_id is null)) t),
    'access_codes', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.access_codes where (owner_id = me or owner_id is null)) t),
    'access_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.access_logs where (owner_id = me or owner_id is null)) t),
    'info_requests', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.info_requests where (owner_id = me or owner_id is null)) t)
  ));
  return out;
end $$;
revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;
create or replace function public.import_all_my_data(p_json jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  rep jsonb := '{}'::jsonb;
  arr jsonb; r jsonb; ok int; bad int; tbl record; secmap jsonb := '{}'::jsonb; rec record; old_key text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' is distinct from 'livera-integrated' then
    raise exception 'not a livera-integrated backup';
  end if;
  begin delete from moapet.user_state where user_id = me; exception when others then null; end;
  begin delete from moapet.pet_state where pet_id in (select id from moapet.pets where owner_id = me); exception when others then null; end;
  begin delete from moapet.care_checks where user_id = me; exception when others then null; end;
  begin delete from moapet.post_answers where author_id = me; exception when others then null; end;
  begin delete from moapet.posts where author_id = me; exception when others then null; end;
  begin delete from moapet.ingredient_scans where user_id = me; exception when others then null; end;
  begin delete from moapet.weights where user_id = me; exception when others then null; end;
  begin delete from moapet.vaccinations where user_id = me; exception when others then null; end;
  begin delete from moapet.activities where user_id = me; exception when others then null; end;
  begin delete from moapet.walks where user_id = me; exception when others then null; end;
  begin delete from moapet.feed_logs where user_id = me; exception when others then null; end;
  begin delete from moapet.pet_members where user_id = me; exception when others then null; end;
  begin delete from resume_archive.info_requests where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.access_logs where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.access_codes where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.items where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from livfolio.notifications where user_id = me; exception when others then null; end;
  begin delete from livfolio.community_replies where user_id = me; exception when others then null; end;
  begin delete from livfolio.community_posts where user_id = me; exception when others then null; end;
  begin delete from livfolio.comment_notifications where owner_id = me; exception when others then null; end;
  begin delete from livfolio.asset_comments where owner_id = me; exception when others then null; end;
  begin delete from livfolio.shared_items where owner_id = me; exception when others then null; end;
  begin delete from livfolio.household_links where owner_id = me; exception when others then null; end;
  begin delete from livfolio.household_invites where owner_id = me; exception when others then null; end;
  begin delete from livfolio.market_samples where owner_id = me; exception when others then null; end;
  begin delete from livfolio.audit_logs where actor_id = me; exception when others then null; end;
  begin delete from livfolio.xp_entries where owner_id = me; exception when others then null; end;
  begin delete from livfolio.evidence where owner_id = me; exception when others then null; end;
  begin delete from livfolio.transactions where owner_id = me; exception when others then null; end;
  begin delete from livfolio.disposals where owner_id = me; exception when others then null; end;
  begin delete from livfolio.assets where owner_id = me; exception when others then null; end;
  begin delete from livfolio.workspace_members where user_id = me; exception when others then null; end;
  begin delete from resume_archive.sections where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.profile where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from moapet.pets where owner_id = me; exception when others then null; end;
  begin delete from moapet.profiles where id = me; exception when others then null; end;
  begin delete from livfolio.workspaces where owner_id = me; exception when others then null; end;
  begin delete from livfolio.research_usage where user_id = me; exception when others then null; end;
  begin delete from livfolio.account_sync_state where user_id = me; exception when others then null; end;
  begin delete from livfolio.user_prefs where user_id = me; exception when others then null; end;
  begin delete from livfolio.profiles where id = me; exception when others then null; end;
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'profiles', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'profiles', 'livfolio', 'profiles') using jsonb_set(r, '{id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.profiles.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.profiles.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'user_prefs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'user_prefs', 'livfolio', 'user_prefs') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.user_prefs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.user_prefs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'account_sync_state', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'account_sync_state', 'livfolio', 'account_sync_state') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.account_sync_state.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.account_sync_state.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'research_usage', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'research_usage', 'livfolio', 'research_usage') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.research_usage.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.research_usage.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'workspaces', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'workspaces', 'livfolio', 'workspaces') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.workspaces.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.workspaces.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'profiles', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'profiles', 'moapet', 'profiles') using jsonb_set(r, '{id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.profiles.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.profiles.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'pets', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'pets', 'moapet', 'pets') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.pets.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.pets.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'profile', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.profile t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'profile', 'resume_archive', 'profile') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
    if ok >= 1 then exit; end if;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.profile.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.profile.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'sections', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      old_key := r->>'id';
      if (r->>'id') is not null and exists (select 1 from resume_archive.sections t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1) returning id', 'resume_archive', 'sections', 'resume_archive', 'sections') into rec using jsonb_set(r, '{owner_id}', to_jsonb(me));
      if old_key is not null then secmap := secmap || jsonb_build_object(old_key, to_jsonb(rec.id)); end if;
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.sections.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.sections.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'workspace_members', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'workspace_members', 'livfolio', 'workspace_members') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.workspace_members.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.workspace_members.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'assets', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'assets', 'livfolio', 'assets') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.assets.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.assets.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'disposals', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'disposals', 'livfolio', 'disposals') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.disposals.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.disposals.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'transactions', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'transactions', 'livfolio', 'transactions') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.transactions.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.transactions.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'evidence', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'evidence', 'livfolio', 'evidence') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.evidence.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.evidence.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'xp_entries', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'xp_entries', 'livfolio', 'xp_entries') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.xp_entries.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.xp_entries.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'audit_logs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'audit_logs', 'livfolio', 'audit_logs') using jsonb_set(r, '{actor_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.audit_logs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.audit_logs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'market_samples', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'market_samples', 'livfolio', 'market_samples') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.market_samples.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.market_samples.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'household_invites', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'household_invites', 'livfolio', 'household_invites') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.household_invites.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.household_invites.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'household_links', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'household_links', 'livfolio', 'household_links') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.household_links.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.household_links.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'shared_items', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'shared_items', 'livfolio', 'shared_items') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.shared_items.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.shared_items.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'asset_comments', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'asset_comments', 'livfolio', 'asset_comments') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.asset_comments.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.asset_comments.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'comment_notifications', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'comment_notifications', 'livfolio', 'comment_notifications') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.comment_notifications.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.comment_notifications.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'community_posts', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'community_posts', 'livfolio', 'community_posts') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.community_posts.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.community_posts.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'community_replies', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'community_replies', 'livfolio', 'community_replies') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.community_replies.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.community_replies.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'notifications', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'notifications', 'livfolio', 'notifications') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.notifications.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.notifications.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'items', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.items t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'items', 'resume_archive', 'items') using jsonb_set(jsonb_set(r, '{owner_id}', to_jsonb(me)), '{section_id}', coalesce(secmap->(r->>'section_id'), r->'section_id'));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.items.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.items.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'access_codes', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.access_codes t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'access_codes', 'resume_archive', 'access_codes') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.access_codes.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.access_codes.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'access_logs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.access_logs t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'access_logs', 'resume_archive', 'access_logs') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.access_logs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.access_logs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'info_requests', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.info_requests t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'info_requests', 'resume_archive', 'info_requests') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.info_requests.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.info_requests.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'pet_members', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'pet_members', 'moapet', 'pet_members') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.pet_members.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.pet_members.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'feed_logs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'feed_logs', 'moapet', 'feed_logs') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.feed_logs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.feed_logs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'walks', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'walks', 'moapet', 'walks') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.walks.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.walks.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'activities', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'activities', 'moapet', 'activities') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.activities.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.activities.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'vaccinations', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'vaccinations', 'moapet', 'vaccinations') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.vaccinations.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.vaccinations.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'weights', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'weights', 'moapet', 'weights') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.weights.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.weights.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'ingredient_scans', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'ingredient_scans', 'moapet', 'ingredient_scans') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.ingredient_scans.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.ingredient_scans.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'posts', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'posts', 'moapet', 'posts') using jsonb_set(r, '{author_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.posts.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.posts.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'post_answers', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'post_answers', 'moapet', 'post_answers') using jsonb_set(r, '{author_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.post_answers.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.post_answers.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'care_checks', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'care_checks', 'moapet', 'care_checks') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.care_checks.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.care_checks.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'pet_state', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'pet_state', 'moapet', 'pet_state') using r;
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.pet_state.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.pet_state.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'user_state', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'user_state', 'moapet', 'user_state') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.user_state.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.user_state.skipped}', to_jsonb(bad));
  -- [SEQ FIX v5] 시퀀스(serial) id 테이블: 복원 후 시퀀스를 최대 id로 재조정
  -- (uuid 테이블은 자동 건너뜀) → /datasmith-cv/고유id 링크 보존 + 신규 생성 충돌 방지
  for tbl in
    select 'resume_archive' sch, t.tbl, 'id' col from (values ('profile'),('sections'),('items'),('access_codes'),('access_logs'),('info_requests')) as t(tbl)
    union all
    select 'livfolio', t.tbl, 'id' from (values ('workspaces'),('assets'),('disposals'),('transactions'),('xp_entries'),('evidence'),('community_posts'),('community_replies'),('notifications'),('comment_notifications'),('asset_comments'),('shared_items'),('household_links'),('household_invites'),('audit_logs'),('market_samples')) as t(tbl)
    union all
    select 'moapet', t.tbl, 'id' from (values ('profiles'),('pets'),('pet_members'),('feed_logs'),('walks'),('activities'),('user_state')) as t(tbl)
  loop
    begin
      if pg_get_serial_sequence(format('%I.%I', tbl.sch, tbl.tbl), tbl.col) is not null then
        execute format('select setval(%L, coalesce((select max(%I) from %I.%I), 1))',
          pg_get_serial_sequence(format('%I.%I', tbl.sch, tbl.tbl), tbl.col), tbl.col, tbl.sch, tbl.tbl);
      end if;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('ok', true, 'detail', rep);
end $$;
revoke all on function public.import_all_my_data(jsonb) from public;
grant execute on function public.import_all_my_data(jsonb) to authenticated;
commit;
notify pgrst, 'reload schema';

-- ============================================================
-- [RESUME OWNER BACKFILL v1] 2026-11-06 (000-master 편의 포함분)
-- ============================================================
-- ============================================================
-- [RESUME OWNER BACKFILL v1] 2026-11-06
-- 문제: resume_archive 테이블들의 owner_id 가 비어 있어
--       통합 백업(export_all_my_data)에서 레쥬메 데이터가 빈 배열로 나옴.
-- 해결: 1) 기존 NULL owner_id 행을 관리자 계정으로 일괄 등록
--       2) 이후 INSERT 시 owner_id 자동 채움 트리거 (비로그인 열람 요청도 관리자 소속으로)
-- 주의: 관리자 이메일이 바뀌면 아래 'itsgibum@gmail.com' 를 새 이메일로 바꿔 다시 실행.
-- ============================================================

create or replace function public.resume_set_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.owner_id := coalesce(
    new.owner_id,
    auth.uid(),
    (select id from auth.users where email = 'itsgibum@gmail.com' limit 1)
  );
  return new;
end $$;

do $$
declare uid uuid;
begin
  select id into uid from auth.users where email = 'itsgibum@gmail.com' limit 1;
  if uid is null then raise exception 'admin user not found (itsgibum@gmail.com)'; end if;
  update resume_archive.profile       set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.sections      set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.items         set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.access_codes  set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.access_logs   set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.info_requests set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
end $$;

drop trigger if exists trg_profile_owner on resume_archive.profile;
create trigger trg_profile_owner before insert on resume_archive.profile
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_sections_owner on resume_archive.sections;
create trigger trg_sections_owner before insert on resume_archive.sections
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_items_owner on resume_archive.items;
create trigger trg_items_owner before insert on resume_archive.items
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_codes_owner on resume_archive.access_codes;
create trigger trg_codes_owner before insert on resume_archive.access_codes
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_logs_owner on resume_archive.access_logs;
create trigger trg_logs_owner before insert on resume_archive.access_logs
  for each row execute function public.resume_set_owner();
drop trigger if exists trq_requests_owner on resume_archive.info_requests;
create trigger trq_requests_owner before insert on resume_archive.info_requests
  for each row execute function public.resume_set_owner();

notify pgrst, 'reload schema';

