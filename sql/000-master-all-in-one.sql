-- ============================================================
-- 통합 Supabase 프로젝트 · 전체 설치 (all-in-one)
-- 프로젝트: rnyfvhttbqkuaixotloc
-- 구성: livfolio / resume_archive / moapet 스키마 + 공용 public.svc_users
--       + 멤버십·서비스 접근(999) + 서비스별 RLS(920) + 함께 쓰기(950)  [900 은 별도 유지]
-- 순서: 이 파일 하나만 SQL Editor 에 붙여넣고 Run 하면 됩니다. (여러 번 실행 안전)
--
-- ⚠ 설치 후 노출(Exposed) 스키마에 3개를 반드시 추가하세요.
--    1) 이 파일 맨 아래 ALTER DATABASE 문이 이미 처리합니다 (재접속 후 반영).
--    2) 확실한 방법: Dashboard > Project Settings > API > Exposed schemas 에
--       public, livfolio, resume_archive, moapet 을 입력하고 Save.
-- ============================================================
create extension if not exists pgcrypto;
create schema if not exists livfolio;
create schema if not exists resume_archive;
create schema if not exists moapet;
grant usage on schema livfolio, resume_archive, moapet to anon, authenticated;

-- ########## 1) DATASMITH Asset ##########
-- ============================================================
-- DATASMITH Asset 스키마 설치 (통합 Supabase 프로젝트용)
-- 스키마: livfolio  |  원본: supabase/sql-editor/DATASMITH Asset_SQL_00_전체_한번에.sql
-- 여러 번 실행해도 안전합니다. 실행 후
-- Settings > API > Exposed schemas 에 'livfolio' 이 포함되어야 합니다.
-- ============================================================
create extension if not exists pgcrypto;
create schema if not exists livfolio;
grant usage on schema livfolio to anon, authenticated;
alter default privileges in schema livfolio grant all on tables to anon, authenticated;
alter default privileges in schema livfolio grant all on functions to anon, authenticated;
alter default privileges in schema livfolio grant all on sequences to anon, authenticated;

-- =====================================================================
-- DATASMITH Asset 서버 준비 — 전체를 한 번에 (1~10단계)
--
-- 이 파일 하나만 실행하면 서버 준비가 끝납니다.
-- 순서를 섞으면 안 되므로 01 → 10 을 그대로 이어 붙였습니다.
-- 8단계(사용자간 양도)는 03단계(자동 저장 통)를 쓰므로 반드시 뒤에 와야 합니다.
-- 여러 번 실행해도 되고, 기존 기록을 지우지 않습니다.
-- =====================================================================

-- ─────────────────────────────────────────────────────────────
-- 01단계 · 기본표
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v1.1 · Supabase 초기 스키마 + RLS(행 단위 접근 제어)
--
-- 실행 방법 (둘 중 하나)
--   A) Supabase 대시보드 → SQL Editor → 이 파일 전체 복사 → Run
--   B) 터미널에서  supabase link --project-ref <ref>  &&  supabase db push
--
-- ⚠️ 왜 RLS 가 반드시 필요한가
--    브라우저에 들어가는 publishable/anon 키는 "누구나 볼 수 있는" 값입니다.
--    그 키만으로 남의 데이터를 읽지 못하게 막는 장치가 RLS 입니다.
--    이 파일은 모든 표에 RLS 를 켜고, "내 것만" 보이도록 정책을 겁니다.
--
-- ⚠️ 여러 번 실행해도 안전하도록(멱등) 작성했습니다.
-- =====================================================================

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0. 공통: updated_at 자동 갱신
-- ---------------------------------------------------------------------
create or replace function livfolio.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1. profiles (가입하면 자동 1줄)
-- ---------------------------------------------------------------------
create table if not exists livfolio.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function livfolio.handle_new_user()
returns trigger language plpgsql security definer set search_path = livfolio, public as $$
begin
  -- 통합 프로젝트: 다른 서비스(moapet/datasmith-cv) 가입은 건드리지 않음
  if coalesce(new.raw_user_meta_data->>'app', '') not in ('', 'livfolio') then return new; end if;
  insert into livfolio.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end $$;

drop trigger if exists on_auth_user_created_livfolio on auth.users;
create trigger on_auth_user_created_livfolio
  after insert on auth.users
  for each row execute function livfolio.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. 워크스페이스 (개인 / 가정 / 기업)
--    id 를 text 로 두는 이유: 앱이 기기에서 만든 id 를 그대로 쓰기 때문에
--    기기 저장 → 서버 이전 때 id 를 바꾸지 않아도 됩니다.
-- ---------------------------------------------------------------------
create table if not exists livfolio.workspaces (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'personal' check (type in ('personal', 'home', 'business')),
  name text not null,
  legal_name text,
  business_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists livfolio.workspace_members (
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- "이 사람이 이 공간의 구성원인가"를 확인하는 함수.
-- security definer 로 두어야 workspace_members 의 RLS 에 막히지 않습니다.
create or replace function livfolio.is_workspace_member(ws text)
returns boolean language sql stable security definer set search_path = livfolio, public as $$
  select exists (
    select 1 from livfolio.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid()
  );
$$;

create or replace function livfolio.can_write_workspace(ws text)
returns boolean language sql stable security definer set search_path = livfolio, public as $$
  select exists (
    select 1 from livfolio.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid()
      and m.role in ('owner', 'admin', 'member')
  );
$$;

create or replace function livfolio.is_workspace_admin(ws text)
returns boolean language sql stable security definer set search_path = livfolio, public as $$
  select exists (
    select 1 from livfolio.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid()
      and m.role in ('owner', 'admin')
  );
$$;

-- ---------------------------------------------------------------------
-- 3. 자산
-- ---------------------------------------------------------------------
create table if not exists livfolio.assets (
  id text primary key,
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'other',
  sub_category text,
  brand text,
  model text,
  serial_number text,
  purchase_date date,
  purchase_price numeric(14, 0),
  purchase_vendor text,
  warranty_end_date date,
  use_start_date date,
  quantity int not null default 1 check (quantity > 0),
  location text,
  assignee_email text,
  status text not null default 'in_use',
  useful_life_years numeric(4, 1),
  residual_value numeric(14, 0),
  is_package boolean not null default false,
  parent_asset_id text references livfolio.assets(id) on delete set null,
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

create index if not exists assets_ws_idx on livfolio.assets (workspace_id) where deleted_at is null;
create index if not exists assets_owner_idx on livfolio.assets (owner_id);

drop trigger if exists assets_touch on livfolio.assets;
create trigger assets_touch before update on livfolio.assets
  for each row execute function livfolio.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. 처분 기록 (진행 과정)
--    금액은 방향이 4가지라 컬럼을 나누지 않고 money jsonb 로 둡니다.
--    수정 이력도 edit_history jsonb 로 남깁니다.
-- ---------------------------------------------------------------------
create table if not exists livfolio.disposals (
  id text primary key,
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  asset_id text references livfolio.assets(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  method text not null,
  stage text not null default 'draft',
  reason text,
  reason_note text,
  transfer_kind text,
  money jsonb not null default '{}'::jsonb,
  recipient_name text,
  recipient_type text,
  channel text,
  pickup_method text,
  scheduled_at date,
  proof_type text,
  proof_note text,
  condition_score int check (condition_score is null or (condition_score between 1 and 10)),
  condition_notes text,
  listing_draft text,
  purchase_channel text,
  owner_stage text,
  includes text,
  place text,
  trade_method text,
  delivery_note text,
  keep_instead boolean not null default false,
  new_asset_id text,
  approved_by_user boolean not null default false,
  approved_at timestamptz,
  completed_at timestamptz,
  memo text,
  edit_history jsonb not null default '[]'::jsonb,
  edited_at timestamptz,
  edit_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists disposals_ws_idx on livfolio.disposals (workspace_id) where deleted_at is null;
create index if not exists disposals_asset_idx on livfolio.disposals (asset_id);

drop trigger if exists disposals_touch on livfolio.disposals;
create trigger disposals_touch before update on livfolio.disposals
  for each row execute function livfolio.touch_updated_at();

-- ---------------------------------------------------------------------
-- 5. 거래 기록 (돈의 결과) — 대시보드 합계는 이 표만 봅니다
-- ---------------------------------------------------------------------
create table if not exists livfolio.transactions (
  id text primary key,
  disposal_id text references livfolio.disposals(id) on delete cascade,
  asset_id text references livfolio.assets(id) on delete set null,
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  method text not null,
  transfer_kind text,
  occurred_at timestamptz not null default now(),
  income numeric(14, 0) not null default 0 check (income >= 0),
  cost numeric(14, 0) not null default 0 check (cost >= 0),
  deposit numeric(14, 0) not null default 0 check (deposit >= 0),
  refund numeric(14, 0) not null default 0 check (refund >= 0),
  net numeric(14, 0) not null default 0,
  purchase_price numeric(14, 0),
  realized_amount numeric(14, 0),
  realized_kind text not null default 'unknown',
  created_at timestamptz not null default now()
);

create unique index if not exists transactions_one_per_disposal
  on livfolio.transactions (disposal_id) where disposal_id is not null;
create index if not exists transactions_ws_idx on livfolio.transactions (workspace_id);

-- ---------------------------------------------------------------------
-- 6. 증빙 사진 (사진 자체는 Storage 의 evidence 버킷에, 정보만 여기에)
-- ---------------------------------------------------------------------
create table if not exists livfolio.evidence (
  id text primary key,
  disposal_id text references livfolio.disposals(id) on delete cascade,
  asset_id text references livfolio.assets(id) on delete set null,
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  file_name text,
  mime text,
  bytes int,
  width int,
  height int,
  sha256 text,
  storage_path text,
  captured_at timestamptz not null default now()
);

create index if not exists evidence_disposal_idx on livfolio.evidence (disposal_id);

-- ---------------------------------------------------------------------
-- 7. 사용자 설정 · 경험치
-- ---------------------------------------------------------------------
create table if not exists livfolio.user_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  primary_mode text not null default 'light',
  secondary_modes text[] not null default '{}',
  notifications_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists livfolio.xp_entries (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  amount int not null default 0,
  reason text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 8. 감사 로그 (권한 변경·삭제 같은 중요한 행동 기록)
--    기획 원칙: 운영자도 개인정보를 무제한 열람하지 않는다, 중요 접근은 기록한다
-- ---------------------------------------------------------------------
create table if not exists livfolio.audit_logs (
  id bigserial primary key,
  actor_id uuid,
  workspace_id text,
  action text not null,
  target_table text,
  target_id text,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);

-- =====================================================================
-- 9. RLS 활성화 + 정책
--    "내 것만 보이고 내 것만 고친다"가 기본값입니다.
-- =====================================================================
alter table livfolio.profiles          enable row level security;
alter table livfolio.workspaces        enable row level security;
alter table livfolio.workspace_members enable row level security;
alter table livfolio.assets            enable row level security;
alter table livfolio.disposals         enable row level security;
alter table livfolio.transactions      enable row level security;
alter table livfolio.evidence          enable row level security;
alter table livfolio.user_prefs        enable row level security;
alter table livfolio.xp_entries        enable row level security;
alter table livfolio.audit_logs        enable row level security;

-- profiles: 내 것만 읽고 고친다
drop policy if exists profiles_select_own on livfolio.profiles;
create policy profiles_select_own on livfolio.profiles for select using (id = auth.uid());
drop policy if exists profiles_update_own on livfolio.profiles;
create policy profiles_update_own on livfolio.profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_insert_own on livfolio.profiles;
create policy profiles_insert_own on livfolio.profiles for insert with check (id = auth.uid());

-- workspaces: 내가 만든 것 + 내가 구성원인 것만 보인다
drop policy if exists workspaces_select on livfolio.workspaces;
create policy workspaces_select on livfolio.workspaces for select
  using (owner_id = auth.uid() or livfolio.is_workspace_member(id));
drop policy if exists workspaces_insert on livfolio.workspaces;
create policy workspaces_insert on livfolio.workspaces for insert with check (owner_id = auth.uid());
drop policy if exists workspaces_update on livfolio.workspaces;
create policy workspaces_update on livfolio.workspaces for update
  using (livfolio.is_workspace_admin(id)) with check (livfolio.is_workspace_admin(id));
drop policy if exists workspaces_delete on livfolio.workspaces;
create policy workspaces_delete on livfolio.workspaces for delete using (owner_id = auth.uid());

-- workspace_members: 같은 공간 구성원끼리만 보인다. 추가·삭제는 관리자만.
drop policy if exists members_select on livfolio.workspace_members;
create policy members_select on livfolio.workspace_members for select
  using (user_id = auth.uid() or livfolio.is_workspace_member(workspace_id));
drop policy if exists members_insert on livfolio.workspace_members;
create policy members_insert on livfolio.workspace_members for insert
  with check (
    -- 공간을 처음 만들 때 본인을 owner 로 넣는 경우 + 관리자가 남을 추가하는 경우
    (user_id = auth.uid() and role = 'owner' and exists (
      select 1 from livfolio.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()
    ))
    or livfolio.is_workspace_admin(workspace_id)
  );
drop policy if exists members_update on livfolio.workspace_members;
create policy members_update on livfolio.workspace_members for update
  using (livfolio.is_workspace_admin(workspace_id)) with check (livfolio.is_workspace_admin(workspace_id));
drop policy if exists members_delete on livfolio.workspace_members;
create policy members_delete on livfolio.workspace_members for delete
  using (livfolio.is_workspace_admin(workspace_id) or user_id = auth.uid());

-- 자산 · 처분 · 거래 · 증빙: 공간 구성원은 읽기, 쓰기는 관리자·구성원만
do $$
declare t text;
begin
  foreach t in array array['assets', 'disposals', 'transactions', 'evidence'] loop
    continue when to_regclass('public.'||t) is null; -- 빈 프로젝트(새 설치)에는 옛 public 테이블이 없으므로 건너뜀
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format(
      'create policy %I_select on public.%I for select using (livfolio.is_workspace_member(workspace_id))', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format(
      'create policy %I_insert on public.%I for insert with check (livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format(
      'create policy %I_update on public.%I for update using (livfolio.can_write_workspace(workspace_id)) with check (livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format(
      'create policy %I_delete on public.%I for delete using (livfolio.is_workspace_admin(workspace_id))', t, t);
  end loop;
end $$;

-- user_prefs / xp_entries: 본인 것만
drop policy if exists prefs_all on livfolio.user_prefs;
create policy prefs_all on livfolio.user_prefs for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists xp_all on livfolio.xp_entries;
create policy xp_all on livfolio.xp_entries for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- audit_logs: 본인 행동 기록만 볼 수 있고, 앱에서 직접 쓰지 않습니다(서버 함수 전용)
drop policy if exists audit_select_own on livfolio.audit_logs;
create policy audit_select_own on livfolio.audit_logs for select using (actor_id = auth.uid());

-- =====================================================================
-- 10. 사진 저장소 (Storage)
--     경로 규칙: <내 user id>/<처분 id>/<사진 id>.jpg
--     → 첫 칸이 내 id 인 폴더만 읽고 쓸 수 있습니다.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence', 'evidence', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists evidence_read_own on storage.objects;
create policy evidence_read_own on storage.objects for select
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists evidence_write_own on storage.objects;
create policy evidence_write_own on storage.objects for insert
  with check (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists evidence_delete_own on storage.objects;
create policy evidence_delete_own on storage.objects for delete
  using (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text);

commit;

-- =====================================================================
-- 확인용 (선택): 아래 세 줄을 따로 실행하면 표가 만들어졌는지 볼 수 있습니다.
--   select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
--   select count(*) from pg_policies where schemaname = 'public';
--   select id, public from storage.buckets where id = 'evidence';
-- =====================================================================

-- ---------- 중고 시세 샘플 (프로 기능) ----------
create table if not exists livfolio.market_samples (
  id text primary key,
  asset_id text not null references livfolio.assets(id) on delete cascade,
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  basis text not null,
  price numeric(14,0) not null check (price >= 0),
  source_label text not null default '',
  source_url text,
  condition_note text,
  excluded boolean not null default false,
  exclude_reason text,
  collected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table livfolio.market_samples enable row level security;

drop policy if exists "market_samples_select_member" on livfolio.market_samples;
create policy "market_samples_select_member" on livfolio.market_samples
  for select using (livfolio.is_workspace_member(workspace_id));
drop policy if exists "market_samples_write_member" on livfolio.market_samples;
create policy "market_samples_write_member" on livfolio.market_samples
  for all using (livfolio.can_write_workspace(workspace_id)) with check (livfolio.can_write_workspace(workspace_id));


-- ─────────────────────────────────────────────────────────────
-- 02단계 · 시세와 조회한도
-- ─────────────────────────────────────────────────────────────
-- DATASMITH Asset v1.5 추가 설정. 기존 행은 삭제하지 않습니다.
begin;

create table if not exists livfolio.market_samples (
  id text primary key,
  asset_id text not null references livfolio.assets(id) on delete cascade,
  workspace_id text not null references livfolio.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  basis text not null,
  price numeric(14,0) not null check (price >= 0),
  source_label text not null default '',
  source_url text,
  condition_note text,
  excluded boolean not null default false,
  exclude_reason text,
  collected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table livfolio.market_samples enable row level security;

drop policy if exists "market_samples_select_member" on livfolio.market_samples;
create policy "market_samples_select_member" on livfolio.market_samples
  for select using (livfolio.is_workspace_member(workspace_id));
drop policy if exists "market_samples_write_member" on livfolio.market_samples;
create policy "market_samples_write_member" on livfolio.market_samples
  for all using (livfolio.can_write_workspace(workspace_id)) with check (livfolio.can_write_workspace(workspace_id));

-- 이미 표를 만든 뒤 판매 글 항목을 추가할 때만 실행하세요.
-- (새로 설치하는 경우 202610300001_init.sql 에 이미 들어 있어 필요 없습니다.)
alter table livfolio.disposals add column if not exists purchase_channel text;
alter table livfolio.disposals add column if not exists owner_stage text;
alter table livfolio.disposals add column if not exists includes text;
alter table livfolio.disposals add column if not exists place text;
alter table livfolio.disposals add column if not exists trade_method text;
alter table livfolio.disposals add column if not exists delivery_note text;

alter table livfolio.assets add column if not exists is_package boolean not null default false;
alter table livfolio.assets add column if not exists parent_asset_id text references livfolio.assets(id) on delete set null;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('assetly-backups','assetly-backups',false,26214400,array['application/json'])
on conflict(id) do update set public=false,file_size_limit=26214400,allowed_mime_types=array['application/json'];
drop policy if exists assetly_backups_read on storage.objects;
create policy assetly_backups_read on storage.objects for select to authenticated
using(bucket_id='assetly-backups' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists assetly_backups_insert on storage.objects;
create policy assetly_backups_insert on storage.objects for insert to authenticated
with check(bucket_id='assetly-backups' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists assetly_backups_delete on storage.objects;
create policy assetly_backups_delete on storage.objects for delete to authenticated
using(bucket_id='assetly-backups' and (storage.foldername(name))[1]=auth.uid()::text);
-- 개인 공간만 신규 생성. 기존 공간 행은 삭제하거나 변환하지 않습니다.
drop policy if exists workspaces_insert on livfolio.workspaces;
create policy workspaces_insert on livfolio.workspaces for insert to authenticated
with check(owner_id=auth.uid() and type='personal');
-- 기존 공유 공간도 이 출시판에서는 본인 소유만 접근하도록 좁힙니다.
create or replace function livfolio.is_workspace_member(ws text)
returns boolean language sql stable security definer set search_path= livfolio, public as $$
 select exists(select 1 from livfolio.workspaces where id=ws and owner_id=auth.uid());
$$;
create or replace function livfolio.can_write_workspace(ws text)
returns boolean language sql stable security definer set search_path= livfolio, public as $$
 select exists(select 1 from livfolio.workspaces where id=ws and owner_id=auth.uid());
$$;
create or replace function livfolio.is_workspace_admin(ws text)
returns boolean language sql stable security definer set search_path= livfolio, public as $$
 select exists(select 1 from livfolio.workspaces where id=ws and owner_id=auth.uid());
$$;

create table if not exists livfolio.research_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null default current_date, used int not null default 0,
 primary key(user_id,day)
);
alter table livfolio.research_usage enable row level security;
drop policy if exists research_usage_own on livfolio.research_usage;
create policy research_usage_own on livfolio.research_usage for select to authenticated using(user_id=auth.uid());
create or replace function livfolio.consume_research_quota()
returns boolean language plpgsql security definer set search_path= livfolio, public as $$
declare n int;
begin
 if auth.uid() is null then return false; end if;
 insert into livfolio.research_usage(user_id,day,used) values(auth.uid(),current_date,1)
 on conflict(user_id,day) do update set used=research_usage.used+1 where research_usage.used<20
 returning used into n;
 return n is not null;
end; $$;
revoke all on function livfolio.consume_research_quota() from public;
grant execute on function livfolio.consume_research_quota() to authenticated;

commit;


-- ─────────────────────────────────────────────────────────────
-- 03단계 · 자동저장 보안강화
-- ─────────────────────────────────────────────────────────────
-- DATASMITH Asset v1.8 자동 저장: 기존 데이터 삭제 없는 추가 설정.
begin;
create table if not exists livfolio.account_sync_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 0,
 entries jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table livfolio.account_sync_state enable row level security;
drop policy if exists account_sync_select_own on livfolio.account_sync_state;
create policy account_sync_select_own on livfolio.account_sync_state for select to authenticated using(user_id=auth.uid());
revoke insert,update,delete on livfolio.account_sync_state from anon,authenticated;
grant select on livfolio.account_sync_state to authenticated;
create or replace function livfolio.sync_account_changes(ops jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path= livfolio, public as $$
declare who uuid:=auth.uid(); st livfolio.account_sync_state; op jsonb; old jsonb; k text; rev bigint; conflicts jsonb:='[]'::jsonb;
begin
 if who is null then raise exception 'authentication required' using errcode='42501'; end if;
 if jsonb_typeof(ops) is distinct from 'array' or jsonb_array_length(ops)>200 then raise exception 'invalid operations'; end if;
 insert into livfolio.account_sync_state(user_id) values(who) on conflict do nothing;
 select * into st from livfolio.account_sync_state where user_id=who for update;
 rev:=st.revision;
 -- Reject conflicting batches before any accepted operation is applied.
 -- A disposal, its asset status and its ledger record stay in the same submitted batch.
 for op in select value from jsonb_array_elements(ops) loop
  if jsonb_typeof(op) is distinct from 'object' or jsonb_typeof(op->'deleted') is distinct from 'boolean' or jsonb_typeof(op->'base') is distinct from 'number' then raise exception 'invalid operation'; end if;
  if coalesce(op->>'collection','') not in ('assets','disposals','tx','prefs','workspace','xp','market','templates','photos') or coalesce(length(op->>'id'),0) not between 1 and 180 or coalesce(length(op->>'change_id'),0) not between 1 and 100 or octet_length(coalesce(op->'value','null'::jsonb)::text)>524288 then raise exception 'invalid operation'; end if;
  if not (op->>'deleted')::boolean and (jsonb_typeof(op->'value') is distinct from 'object' or (op->>'collection' not in ('prefs','workspace') and op->'value'->>'id' is distinct from op->>'id')) then raise exception 'invalid record'; end if;
  k:=(op->>'collection')||'/'||(op->>'id');old:=st.entries->k;
  if old->>'change_id'=op->>'change_id' then continue;end if;
  if coalesce((old->>'revision')::bigint,0)<>coalesce((op->>'base')::bigint,0) then conflicts:=conflicts||jsonb_build_array(jsonb_build_object('key',k,'remote',old));end if;
 end loop;
 if jsonb_array_length(conflicts)>0 then return jsonb_build_object('revision',rev,'entries',st.entries,'conflicts',conflicts);end if;
 for op in select value from jsonb_array_elements(ops) loop
  if coalesce(op->>'collection','') not in ('assets','disposals','tx','prefs','workspace','xp','market','templates','photos') or coalesce(length(op->>'id'),0) not between 1 and 180 or coalesce(length(op->>'change_id'),0) not between 1 and 100 or octet_length(coalesce(op->'value','null'::jsonb)::text)>524288 then raise exception 'invalid operation'; end if;
  k:=(op->>'collection')||'/'||(op->>'id'); old:=st.entries->k;
  if old->>'change_id'=op->>'change_id' then continue; end if;
  if coalesce((old->>'revision')::bigint,0)<>coalesce((op->>'base')::bigint,0) then
   conflicts:=conflicts||jsonb_build_array(jsonb_build_object('key',k,'remote',old)); continue;
  end if;
  rev:=rev+1;
  st.entries:=jsonb_set(st.entries,array[k],jsonb_build_object('collection',op->>'collection','id',op->>'id','value',op->'value','deleted',coalesce((op->>'deleted')::boolean,false),'revision',rev,'change_id',op->>'change_id'));

 end loop;
 if octet_length(st.entries::text)>20971520 then raise exception 'account data exceeds 20MB; photos must use private storage'; end if;
 if rev<>st.revision then
  update livfolio.account_sync_state set entries=st.entries,revision=rev,updated_at=now() where user_id=who;
 end if;
 return jsonb_build_object('revision',rev,'entries',st.entries,'conflicts',conflicts);
end; $$;
revoke all on function livfolio.sync_account_changes(jsonb) from public;
grant execute on function livfolio.sync_account_changes(jsonb) to authenticated;
-- Storage files remain private and are stored under <authenticated uid>/...
drop policy if exists evidence_update_own on storage.objects;
create policy evidence_update_own on storage.objects for update to authenticated
 using(bucket_id='evidence' and (storage.foldername(name))[1]=auth.uid()::text)
 with check(bucket_id='evidence' and (storage.foldername(name))[1]=auth.uid()::text);
-- Best-effort realtime notifications; polling remains the fallback.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='livfolio' and tablename='account_sync_state') then
  alter publication supabase_realtime add table livfolio.account_sync_state;
 end if;
end $$;
commit;


-- ─────────────────────────────────────────────────────────────
-- 04단계 · 가정 공유
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.1.0 · 함께 쓰기(가족 공유)
-- 실행 위치: Supabase 대시보드 → SQL Editor → New query → 붙여넣기 → Run
--
-- 이 SQL이 하는 일
--   1) 가정 연결표(household_links), 초대표(household_invites), 공유 항목표(shared_items) 추가
--   2) 초대·수락·공유·해제·조회·수정을 모두 "함수(RPC)"로만 하게 제한
--   3) 행 단위 보안(RLS)으로 남의 기록은 애초에 읽히지 않게 차단
--
-- 지우는 것은 없습니다. 기존 자산·처분·거래·사진 기록은 그대로 남습니다.
-- 여러 번 실행해도 안전합니다(if not exists / or replace).
-- =====================================================================
begin;

create table if not exists livfolio.household_invites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  token text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz
);
create index if not exists household_invites_owner_idx on livfolio.household_invites (owner_id, status);

create table if not exists livfolio.household_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (owner_id, member_id),
  check (owner_id <> member_id)
);
create index if not exists household_links_member_idx on livfolio.household_links (member_id);

-- 공유는 "항목 하나" 단위입니다. 자산으로 공유할지, 고정비로 공유할지 따로 켤 수 있습니다.
create table if not exists livfolio.shared_items (
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null check (length(record_id) between 1 and 180),
  share_asset boolean not null default true,
  share_fixed_cost boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (member_id, record_id)
);

alter table livfolio.household_invites enable row level security;
alter table livfolio.household_links   enable row level security;
alter table livfolio.shared_items      enable row level security;

drop policy if exists household_invite_select on livfolio.household_invites;
create policy household_invite_select on livfolio.household_invites for select to authenticated
  using (owner_id = auth.uid() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists household_link_select on livfolio.household_links;
create policy household_link_select on livfolio.household_links for select to authenticated
  using (owner_id = auth.uid() or member_id = auth.uid());

drop policy if exists shared_item_select on livfolio.shared_items;
create policy shared_item_select on livfolio.shared_items for select to authenticated
  using (owner_id = auth.uid() or member_id = auth.uid());

-- 쓰기는 전부 아래 함수로만 합니다(직접 insert/update/delete 금지).
revoke insert, update, delete on livfolio.household_invites from anon, authenticated;
revoke insert, update, delete on livfolio.household_links   from anon, authenticated;
revoke insert, update, delete on livfolio.shared_items      from anon, authenticated;
grant select on livfolio.household_invites to authenticated;
grant select on livfolio.household_links   to authenticated;
grant select on livfolio.shared_items      to authenticated;

-- ── 1. 초대 만들기 ───────────────────────────────────────────────
create or replace function livfolio.household_invite(p_email text)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  target text := lower(btrim(coalesce(p_email, '')));
  tok text;
  new_id uuid;
  members int;
  my_mail text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if target !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'invalid email'; end if;
  select lower(coalesce(email, '')) into my_mail from auth.users where id = who;
  if target = my_mail then raise exception 'you cannot invite yourself'; end if;
  select count(*) into members from livfolio.household_links where owner_id = who;
  if members >= 3 then raise exception 'household member limit reached'; end if;
  if exists (
    select 1 from livfolio.household_links l join auth.users u on u.id = l.member_id
    where l.owner_id = who and lower(u.email) = target
  ) then raise exception 'already a member'; end if;

  update livfolio.household_invites set status = 'revoked'
    where owner_id = who and lower(email) = target and status = 'pending';

  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into livfolio.household_invites (owner_id, email, token) values (who, target, tok)
    returning id into new_id;
  return jsonb_build_object(
    'id', new_id, 'token', tok, 'email', target,
    'expires_at', (select expires_at from livfolio.household_invites where id = new_id));
end $$;

-- ── 2. 초대 받기(상대 계정으로 로그인한 상태에서 코드 입력) ──────────
create or replace function livfolio.household_accept(p_token text)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  me text;
  inv livfolio.household_invites;
  owner_mail text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(email, '')) into me from auth.users where id = who;
  select * into inv from livfolio.household_invites
    where token = btrim(coalesce(p_token, '')) for update;
  if inv.id is null then raise exception 'invite not found'; end if;
  if inv.owner_id = who then raise exception 'you cannot join your own household'; end if;

  if inv.status = 'accepted' then
    if inv.accepted_by = who then
      select lower(coalesce(u.email, '')) into owner_mail from auth.users u where u.id = inv.owner_id;
      return jsonb_build_object('owner_id', inv.owner_id, 'owner_email', owner_mail, 'already', true);
    end if;
    raise exception 'invite is not usable';
  end if;
  if inv.status <> 'pending' then raise exception 'invite is not usable'; end if;
  if inv.expires_at < now() then
    update livfolio.household_invites set status = 'expired' where id = inv.id;
    raise exception 'invite expired';
  end if;
  if lower(inv.email) <> me then raise exception 'invite email does not match this account'; end if;

  insert into livfolio.household_links (owner_id, member_id) values (inv.owner_id, who)
    on conflict do nothing;
  update livfolio.household_invites
    set status = 'accepted', accepted_by = who, accepted_at = now() where id = inv.id;
  select lower(coalesce(u.email, '')) into owner_mail from auth.users u where u.id = inv.owner_id;
  return jsonb_build_object('owner_id', inv.owner_id, 'owner_email', owner_mail, 'already', false);
end $$;

-- ── 3. 우리 집 현황(함께 쓰는 사람 · 내가 참여한 집 · 초대 목록) ──────
create or replace function livfolio.household_list()
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  result jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', l.member_id, 'email', lower(coalesce(u.email, '')), 'since', l.created_at)
        order by l.created_at)
      from livfolio.household_links l left join auth.users u on u.id = l.member_id
      where l.owner_id = who), '[]'::jsonb),
    'joined', coalesce((
      select jsonb_agg(jsonb_build_object(
        'owner_id', l.owner_id, 'email', lower(coalesce(u.email, '')), 'since', l.created_at)
        order by l.created_at)
      from livfolio.household_links l left join auth.users u on u.id = l.owner_id
      where l.member_id = who), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'email', i.email, 'token', i.token, 'status', i.status, 'expires_at', i.expires_at)
        order by i.created_at desc)
      from livfolio.household_invites i
      where i.owner_id = who and i.status in ('pending', 'accepted')), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- ── 4. 항목 공유 켜기 (자산 / 고정비 각각) ──────────────────────────
create or replace function livfolio.household_share(p_record_id text, p_asset boolean, p_fixed_cost boolean)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  m uuid;
  n int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_record_id, ''))) not between 1 and 180 then
    raise exception 'invalid record'; end if;
  for m in select member_id from livfolio.household_links where owner_id = who loop
    insert into livfolio.shared_items (owner_id, member_id, record_id, share_asset, share_fixed_cost, updated_at)
    values (who, m, btrim(p_record_id), coalesce(p_asset, true), coalesce(p_fixed_cost, false), now())
    on conflict (member_id, record_id) do update
      set owner_id = excluded.owner_id,
          share_asset = excluded.share_asset,
          share_fixed_cost = excluded.share_fixed_cost,
          updated_at = now();
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'no household member yet'; end if;
  return jsonb_build_object('members', n);
end $$;

create or replace function livfolio.household_unshare(p_record_id text)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare who uuid := auth.uid(); n int;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  delete from livfolio.shared_items where owner_id = who and record_id = btrim(coalesce(p_record_id, ''));
  get diagnostics n = row_count;
  return jsonb_build_object('deleted', n);
end $$;

-- ── 5. 내가 공유 중인 항목 지도(체크박스 상태 표시용) ────────────────
create or replace function livfolio.household_share_map()
returns jsonb language sql security definer set search_path = livfolio, public as $$
  select coalesce(jsonb_object_agg(record_id, jsonb_build_object('asset', share_asset, 'fixedCost', share_fixed_cost)), '{}'::jsonb)
  from (
    select record_id, bool_or(share_asset) as share_asset, bool_or(share_fixed_cost) as share_fixed_cost
    from livfolio.shared_items where owner_id = auth.uid() group by record_id
  ) t;
$$;

-- ── 6. 나에게 공유된 항목(상대 계정의 실제 값) ──────────────────────
create or replace function livfolio.household_shared_snapshot()
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  result jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'owner_id', s.owner_id,
      'owner_email', lower(coalesce(u.email, '')),
      'record_id', s.record_id,
      'asset', s.share_asset,
      'fixed_cost', s.share_fixed_cost,
      'value', st.entries -> ('assets/' || s.record_id) -> 'value',
      'updated_at', s.updated_at) order by s.updated_at desc), '[]'::jsonb)
    into result
  from livfolio.shared_items s
  left join livfolio.account_sync_state st on st.user_id = s.owner_id
  left join auth.users u on u.id = s.owner_id
  where s.member_id = who and (s.share_asset or s.share_fixed_cost);
  return result;
end $$;

-- ── 7. 공유받은 항목 고치기 (공유된 항목만 · 번호/소유자는 못 바꿈) ────
create or replace function livfolio.household_update_shared(p_record_id text, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
  st livfolio.account_sync_state;
  k text;
  cur jsonb;
  nxt jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then raise exception 'invalid record'; end if;
  if octet_length(p_patch::text) > 20000 then raise exception 'invalid record'; end if;
  select s.owner_id into own from livfolio.shared_items s
    where s.member_id = who and s.record_id = p_record_id
      and (s.share_asset or s.share_fixed_cost);
  if own is null then raise exception 'this item is not shared with you'; end if;

  insert into livfolio.account_sync_state (user_id) values (own) on conflict do nothing;
  select * into st from livfolio.account_sync_state where user_id = own for update;
  k := 'assets/' || p_record_id;
  cur := st.entries -> k -> 'value';
  if cur is null or jsonb_typeof(cur) is distinct from 'object' then
    raise exception 'shared item not found'; end if;

  nxt := cur || (p_patch - 'id' - 'workspaceId' - 'createdBy' - 'createdAt');
  if jsonb_typeof(nxt -> 'name') is distinct from 'string' or length(btrim(nxt ->> 'name')) = 0 then
    raise exception 'invalid record'; end if;
  if length(nxt ->> 'name') > 120 then raise exception 'invalid record'; end if;

  update livfolio.account_sync_state
    set entries = jsonb_set(entries, array[k],
        (entries -> k) || jsonb_build_object(
          'value', nxt,
          'revision', st.revision + 1,
          'change_id', replace(gen_random_uuid()::text, '-', '')), true),
        revision = st.revision + 1,
        updated_at = now()
    where user_id = own;
  return jsonb_build_object('revision', st.revision + 1);
end $$;

-- ── 권한: 로그인한 사람만, 함수 이름으로만 호출 ──────────────────────
revoke all on function livfolio.household_invite(text)                          from public;
revoke all on function livfolio.household_accept(text)                          from public;
revoke all on function livfolio.household_list()                                from public;
revoke all on function livfolio.household_share(text, boolean, boolean)         from public;
revoke all on function livfolio.household_unshare(text)                         from public;
revoke all on function livfolio.household_share_map()                            from public;
revoke all on function livfolio.household_shared_snapshot()                      from public;
revoke all on function livfolio.household_update_shared(text, jsonb)             from public;

grant execute on function livfolio.household_invite(text)                        to authenticated;
grant execute on function livfolio.household_accept(text)                        to authenticated;
grant execute on function livfolio.household_list()                              to authenticated;
grant execute on function livfolio.household_share(text, boolean, boolean)       to authenticated;
grant execute on function livfolio.household_unshare(text)                       to authenticated;
grant execute on function livfolio.household_share_map()                         to authenticated;
grant execute on function livfolio.household_shared_snapshot()                   to authenticated;
grant execute on function livfolio.household_update_shared(text, jsonb)           to authenticated;

commit;


-- ─────────────────────────────────────────────────────────────
-- 05단계 · 코멘트
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.1.12 · 함께 쓰기 코멘트 (대표 코멘트 포함)
--
-- 실행 위치: Supabase → SQL Editor → New query → 아래 전체 붙여넣기 → Run
--
-- 안전한 이유
--   - 기존 표를 지우지 않습니다. 새 표 asset_comments 하나만 더 만듭니다.
--   - 기존 자산·처분·거래·공유 설정은 그대로입니다.
--   - 이 표는 RLS 로 잠그고, 아래 함수(security definer)로만 읽고 씁니다.
--     → 남의 항목 코멘트를 직접 조회할 수 없습니다.
--
-- 한 번만 실행하면 됩니다. 여러 번 실행해도 오류가 나지 않습니다.
-- =====================================================================

begin;

-- ── 0. 표 ────────────────────────────────────────────────────────────
create table if not exists livfolio.asset_comments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null,
  body text not null,
  author_id uuid not null references auth.users(id) on delete cascade,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists asset_comments_lookup_idx
  on livfolio.asset_comments (owner_id, record_id, created_at desc);

alter table livfolio.asset_comments enable row level security;

-- 표에 직접 접근하는 길을 막습니다(함수로만).
revoke all on livfolio.asset_comments from anon;
revoke all on livfolio.asset_comments from authenticated;
revoke all on livfolio.asset_comments from public;

-- ── 1. 이 항목의 주인 찾기 ───────────────────────────────────────────
--   내 자산이면 나, 공유받은 항목이면 그 항목의 주인.
--   둘 다 아니면 null → 코멘트를 쓸 수 없습니다.
create or replace function livfolio.comments_owner_of(p_record_id text)
returns uuid language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
  rid text := btrim(coalesce(p_record_id, ''));
begin
  if who is null then return null; end if;
  if rid = '' or length(rid) > 180 then return null; end if;

  -- 내 기록인가 (동기화 저장소에 assets/<번호> 가 있는지)
  perform 1 from livfolio.account_sync_state st
    where st.user_id = who and st.entries ? ('assets/' || rid);
  if found then return who; end if;

  -- 나에게 공유된 항목인가
  select s.owner_id into own from livfolio.shared_items s
    where s.member_id = who and s.record_id = rid
      and (s.share_asset or s.share_fixed_cost)
    limit 1;
  return own;
end $$;

-- ── 2. 코멘트 목록 (대표 먼저, 그다음 최근) ──────────────────────────
create or replace function livfolio.comments_list(p_record_id text)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := livfolio.comments_owner_of(p_record_id);
  if own is null then return '[]'::jsonb; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'record_id', c.record_id,
      'body', c.body,
      'author_id', c.author_id,
      'author_email', lower(coalesce(u.email, '')),
      'pinned', c.pinned,
      'created_at', c.created_at,
      'updated_at', c.updated_at) order by c.pinned desc, c.created_at desc)
    from livfolio.asset_comments c
    left join auth.users u on u.id = c.author_id
    where c.owner_id = own and c.record_id = btrim(p_record_id)
  ), '[]'::jsonb);
end $$;

-- ── 3. 코멘트 남기기 ─────────────────────────────────────────────────
create or replace function livfolio.comments_add(p_record_id text, p_body text)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  own uuid;
  txt text := btrim(coalesce(p_body, ''));
  new_id uuid;
  n int;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := livfolio.comments_owner_of(p_record_id);
  if own is null then raise exception 'this item is not shared with you' using errcode = '42501'; end if;
  if txt = '' then raise exception 'comment body required'; end if;
  if length(txt) > 500 then raise exception 'comment too long'; end if;

  select count(*) into n from livfolio.asset_comments
    where owner_id = own and record_id = btrim(p_record_id);
  if n >= 60 then raise exception 'too many comments'; end if;

  insert into livfolio.asset_comments (owner_id, record_id, body, author_id)
    values (own, btrim(p_record_id), txt, who)
    returning id into new_id;
  return jsonb_build_object('id', new_id);
end $$;

-- ── 4. 고치기 (쓴 사람만) ────────────────────────────────────────────
create or replace function livfolio.comments_edit(p_id uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  row_author uuid;
  txt text := btrim(coalesce(p_body, ''));
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select author_id into row_author from livfolio.asset_comments where id = p_id;
  if row_author is null then raise exception 'comment not found'; end if;
  if row_author <> who then raise exception 'only the author can edit' using errcode = '42501'; end if;
  if txt = '' then raise exception 'comment body required'; end if;
  if length(txt) > 500 then raise exception 'comment too long'; end if;

  update livfolio.asset_comments
    set body = txt, updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 5. 지우기 (쓴 사람 또는 항목 주인) ───────────────────────────────
create or replace function livfolio.comments_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  row_author uuid;
  row_owner uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select author_id, owner_id into row_author, row_owner
    from livfolio.asset_comments where id = p_id;
  if row_owner is null then raise exception 'comment not found'; end if;
  if who <> row_author and who <> row_owner then
    raise exception 'only the author can delete' using errcode = '42501';
  end if;

  delete from livfolio.asset_comments where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 6. 대표 코멘트 (한 항목에 하나만) ────────────────────────────────
create or replace function livfolio.comments_pin(p_id uuid, p_pinned boolean)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  row_author uuid;
  row_owner uuid;
  row_record text;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select author_id, owner_id, record_id into row_author, row_owner, row_record
    from livfolio.asset_comments where id = p_id;
  if row_owner is null then raise exception 'comment not found'; end if;
  if who <> row_author and who <> row_owner then
    raise exception 'this item is not shared with you' using errcode = '42501';
  end if;

  if coalesce(p_pinned, false) then
    -- 같은 항목의 다른 대표 코멘트는 먼저 내립니다.
    update livfolio.asset_comments
      set pinned = false, updated_at = now()
      where owner_id = row_owner and record_id = row_record and pinned and id <> p_id;
  end if;

  update livfolio.asset_comments
    set pinned = coalesce(p_pinned, false), updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 7. 권한: 로그인한 사람만, 함수 이름으로만 호출 ───────────────────
revoke all on function livfolio.comments_owner_of(text)        from public;
revoke all on function livfolio.comments_list(text)            from public;
revoke all on function livfolio.comments_add(text, text)       from public;
revoke all on function livfolio.comments_edit(uuid, text)      from public;
revoke all on function livfolio.comments_delete(uuid)          from public;
revoke all on function livfolio.comments_pin(uuid, boolean)    from public;

grant execute on function livfolio.comments_list(text)         to authenticated;
grant execute on function livfolio.comments_add(text, text)    to authenticated;
grant execute on function livfolio.comments_edit(uuid, text)   to authenticated;
grant execute on function livfolio.comments_delete(uuid)       to authenticated;
grant execute on function livfolio.comments_pin(uuid, boolean) to authenticated;

commit;

-- 확인용 (선택): 아래 한 줄을 따로 실행하면 표가 만들어졌는지 볼 수 있습니다.
-- select count(*) from livfolio.asset_comments;


-- ─────────────────────────────────────────────────────────────
-- 06단계 · 코멘트 알림
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.1.12 · 코멘트 알림 (덧글 알림)
--
-- 실행 순서
--   ① 202611020001_asset_comments.sql  (코멘트 표·함수)
--   ② 이 파일 (알림 표·자동 생성 규칙)
--
-- 안전한 이유
--   - 기존 표를 지우지 않습니다. 새 표 comment_notifications 하나만 만듭니다.
--   - 자산·처분·거래·공유 설정은 그대로입니다.
--
-- 동작
--   누군가 코멘트를 남기면 → 그 항목을 함께 보는 사람들에게 알림이 자동으로 쌓입니다.
--   코멘트를 쓴 사람에게는 알림이 가지 않습니다(자기 덧글에 자기가 알림 받지 않음).
--
-- 여러 번 실행해도 오류가 나지 않습니다.
-- =====================================================================

begin;

-- ── 0. 알림 표 ───────────────────────────────────────────────────────
create table if not exists livfolio.comment_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  comment_id uuid not null references livfolio.asset_comments(id) on delete cascade,
  owner_id uuid not null,
  record_id text not null,
  author_id uuid not null,
  author_email text,
  body_preview text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists comment_notifications_unread_idx
  on livfolio.comment_notifications (recipient_id, created_at desc)
  where read_at is null;

-- 같은 사람에게 같은 코멘트 알림이 두 번 쌓이지 않게
create unique index if not exists comment_notifications_once_idx
  on livfolio.comment_notifications (recipient_id, comment_id);

alter table livfolio.comment_notifications enable row level security;

-- 표를 직접 열어도 '내 알림'만 보이고, '내 알림'만 확인 처리할 수 있습니다.
--   (남의 알림은 select 결과에 아예 나오지 않습니다)
drop policy if exists comment_notifications_select_own on livfolio.comment_notifications;
create policy comment_notifications_select_own on livfolio.comment_notifications
  for select to authenticated
  using (recipient_id = (select auth.uid()));

drop policy if exists comment_notifications_update_own on livfolio.comment_notifications;
create policy comment_notifications_update_own on livfolio.comment_notifications
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- 새 알림을 직접 만들거나(insert) 지우는(delete) 길은 열지 않습니다. (트리거·함수만)
revoke insert, delete on livfolio.comment_notifications from anon;
revoke insert, delete on livfolio.comment_notifications from authenticated;
grant select, update on livfolio.comment_notifications to authenticated;

-- ── 1. 코멘트가 달리면 알림 만들기 (자동 실행) ───────────────────────
create or replace function livfolio.comment_fanout() returns trigger
language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  mail text;
begin
  select lower(coalesce(email, '')) into mail from auth.users where id = NEW.author_id;

  insert into livfolio.comment_notifications
    (recipient_id, comment_id, owner_id, record_id, author_id, author_email, body_preview)
  select r.uid, NEW.id, NEW.owner_id, NEW.record_id, NEW.author_id, mail, left(NEW.body, 120)
  from (
    -- ① 항목 주인
    select NEW.owner_id as uid
    union
    -- ② 이 항목을 함께 보기로 한 사람
    select s.member_id
      from livfolio.shared_items s
     where s.owner_id = NEW.owner_id
       and s.record_id = NEW.record_id
       and (s.share_asset or s.share_fixed_cost)
  ) r
  where r.uid is not null
    and r.uid <> NEW.author_id          -- 쓴 사람에게는 보내지 않습니다
  on conflict (recipient_id, comment_id) do nothing;

  return NEW;
end $$;

drop trigger if exists asset_comments_notify on livfolio.asset_comments;
create trigger asset_comments_notify
  after insert on livfolio.asset_comments
  for each row execute function livfolio.comment_fanout();

-- ── 2. 내 미확인 알림 목록 ───────────────────────────────────────────
create or replace function livfolio.comments_unread()
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id,
      'comment_id', n.comment_id,
      'record_id', n.record_id,
      'author_id', n.author_id,
      'author_email', n.author_email,
      'body_preview', n.body_preview,
      'created_at', n.created_at) order by n.created_at desc)
    from livfolio.comment_notifications n
    where n.recipient_id = who and n.read_at is null
  ), '[]'::jsonb);
end $$;

-- ── 3. 확인 표시 (내 알림만) ─────────────────────────────────────────
create or replace function livfolio.comments_mark_read(p_id uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update livfolio.comment_notifications
     set read_at = now()
   where id = p_id and recipient_id = who and read_at is null;
  return jsonb_build_object('ok', true);
end $$;

create or replace function livfolio.comments_mark_all_read()
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  update livfolio.comment_notifications
     set read_at = now()
   where recipient_id = who and read_at is null;
  return jsonb_build_object('ok', true);
end $$;

-- ── 4. 권한: 로그인한 사람만, 자기 알림만 ────────────────────────────
revoke all on function livfolio.comments_unread()        from public;
revoke all on function livfolio.comments_mark_read(uuid) from public;
revoke all on function livfolio.comments_mark_all_read() from public;

grant execute on function livfolio.comments_unread()        to authenticated;
grant execute on function livfolio.comments_mark_read(uuid) to authenticated;
grant execute on function livfolio.comments_mark_all_read() to authenticated;

commit;

-- 확인용 (선택)
-- select count(*) from livfolio.comment_notifications;


-- ─────────────────────────────────────────────────────────────
-- 07단계 · 사람별 공유
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.1.5 — 물건마다 '함께 볼 사람'을 골라 공유 (서버 준비)
--
-- 왜 필요한가
--   화면(lib/household.ts)은 예전부터 household_share_to 라는 함수를 부르고 있었습니다.
--   그런데 그 함수를 만드는 SQL이 migrations 폴더에 없어서, 실제 서버에는
--   함수가 생기지 않았습니다. 그래서 화면에는
--   "사람을 골라 공유하려면 서버 준비(SQL v2.1.5)가 필요합니다"라는 안내가 떴습니다.
--
-- 이 파일이 하는 일
--   1) household_share_to 함수를 만듭니다. 고른 사람에게만 공유 행을 남깁니다.
--   2) household_share_map 함수를 새로 만듭니다. 이제 '누구에게 보냈는지'까지 돌려줍니다.
--      (예전에는 참/거짓만 돌려줘서, 새로고침하면 누구에게 보냈는지 화면이 잊었습니다.)
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 기존 데이터를 지우지 않습니다. 예전에 전원에게 공유한 기록은 그대로 남고,
--     '전원'으로 읽히므로 화면에서 사라지지 않습니다.
--   · 표 구조 변경이 없습니다. shared_items 는 v2.1 가정 공유 SQL에서 이미 만들어졌습니다.
-- =====================================================================
begin;

-- ── 1. 고른 사람에게만 공유 ──────────────────────────────────────────
create or replace function livfolio.household_share_to(
  p_record_id text,
  p_asset boolean,
  p_fixed_cost boolean,
  p_members uuid[] default null
) returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  m uuid;
  targets uuid[];
  n int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_record_id, ''))) not between 1 and 180 then
    raise exception 'invalid record';
  end if;

  -- p_members 가 비어 있으면 '함께 쓰는 사람 전원'
  if p_members is null or coalesce(array_length(p_members, 1), 0) = 0 then
    select array_agg(member_id) into targets
      from livfolio.household_links where owner_id = who;
  else
    -- 내가 초대한 사람 중에서만 고를 수 있습니다(남의 계정 번호를 넣어도 걸러집니다).
    select array_agg(l.member_id) into targets
      from livfolio.household_links l
     where l.owner_id = who and l.member_id = any (p_members);
  end if;

  if targets is null then raise exception 'no household member yet'; end if;

  -- 이 물건을 보던 사람 중 새 명단에 없는 사람은 공유를 끕니다(상대 화면에서 사라짐).
  delete from livfolio.shared_items
   where owner_id = who
     and record_id = btrim(p_record_id)
     and member_id <> all (targets);

  foreach m in array targets loop
    insert into livfolio.shared_items (owner_id, member_id, record_id, share_asset, share_fixed_cost, updated_at)
    values (who, m, btrim(p_record_id), coalesce(p_asset, true), coalesce(p_fixed_cost, false), now())
    on conflict (member_id, record_id) do update
      set owner_id = excluded.owner_id,
          share_asset = excluded.share_asset,
          share_fixed_cost = excluded.share_fixed_cost,
          updated_at = now();
    n := n + 1;
  end loop;

  return jsonb_build_object('members', n);
end $$;

revoke all on function livfolio.household_share_to(text, boolean, boolean, uuid[]) from public;
grant execute on function livfolio.household_share_to(text, boolean, boolean, uuid[]) to authenticated;

-- ── 2. 공유 지도에 '받는 사람'까지 담기 ─────────────────────────────
-- 예전 함수는 {"asset":true,"fixedCost":false} 만 돌려줬습니다.
-- 이제 {"asset":true,"fixedCost":false,"members":["uuid",...]} 형태로 돌려줍니다.
create or replace function livfolio.household_share_map()
returns jsonb language sql security definer set search_path = livfolio, public, auth as $$
  select coalesce(jsonb_object_agg(record_id, jsonb_build_object(
      'asset', share_asset,
      'fixedCost', share_fixed_cost,
      'members', members)), '{}'::jsonb)
  from (
    select record_id,
           bool_or(share_asset)      as share_asset,
           bool_or(share_fixed_cost) as share_fixed_cost,
           jsonb_agg(member_id::text order by member_id::text) as members
      from livfolio.shared_items
     where owner_id = auth.uid()
     group by record_id
  ) t;
$$;

revoke all on function livfolio.household_share_map() from public;
grant execute on function livfolio.household_share_map() to authenticated;

commit;

-- 확인용 (선택). 두 줄 모두 ok 가 나오면 준비 완료입니다.
--   select proname from pg_proc
--    where proname in ('household_share_to','household_share_map') order by proname;


-- ─────────────────────────────────────────────────────────────
-- 08단계 · 사용자간 양도
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.2.0 — DATASMITH Asset 사용자끼리 물건 정보 넘기기 (양도)
--
-- 무엇을 하나
--   1) asset_transfers 표를 만듭니다. "누가 누구에게 무엇을 보냈는지" 한 줄씩 쌓입니다.
--   2) 함수 5개를 만듭니다.
--        transfer_send    보내기 (내 물건 → 상대 이메일)
--        transfer_list    내 앞으로 온 것 + 내가 보낸 것
--        transfer_accept  받기 (상대 계정에 새 자산 생성)
--        transfer_decline 거절
--        transfer_cancel  보낸 사람이 취소
--
-- 안전
--   · 표를 직접 읽고 쓰지 않습니다. 읽기는 RLS로 제한하고, 쓰기는 함수로만 합니다.
--   · RLS: 보낸 사람 / 받는 사람(계정 번호 또는 이메일 일치)만 그 줄을 볼 수 있습니다.
--     제3자는 같은 표를 조회해도 0건입니다.
--   · 구매 가격·구매처·메모·일련번호는 넘기지 않습니다(개인 정보 보호).
--   · 대여·기부·폐기·재활용·반품은 넘길 수 없습니다(함수가 거절).
--   · 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================
begin;

-- ── 0. 준비물 확인: 계정 자동 저장 통이 있어야 상대 계정에 넣을 수 있습니다 ──
do $$
begin
  if to_regclass('livfolio.account_sync_state') is null then
    raise exception 'run the earlier ASSETLY SQL first (account_sync_state is missing)';
  end if;
end $$;

-- ── 1. 양도 표 ──────────────────────────────────────────────────────
create table if not exists livfolio.asset_transfers (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  from_email text not null default '',
  to_email text not null check (length(to_email) between 3 and 200),
  to_user uuid references auth.users(id) on delete set null,
  record_id text not null check (length(record_id) between 1 and 180),
  asset_name text not null default '',
  snapshot jsonb not null default '{}'::jsonb,
  note text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create index if not exists asset_transfers_inbox_idx
  on livfolio.asset_transfers (lower(to_email), status, created_at desc);
create index if not exists asset_transfers_sent_idx
  on livfolio.asset_transfers (from_user, created_at desc);

alter table livfolio.asset_transfers enable row level security;

drop policy if exists asset_transfer_select on livfolio.asset_transfers;
create policy asset_transfer_select on livfolio.asset_transfers for select to authenticated
  using (
    from_user = auth.uid()
    or to_user = auth.uid()
    or lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- 읽기만 허용, 쓰기는 아래 함수로만 (직접 insert/update/delete 금지)
revoke all on livfolio.asset_transfers from anon, authenticated;
grant select on livfolio.asset_transfers to authenticated;

-- ── 2. 보내기 ───────────────────────────────────────────────────────
create or replace function livfolio.transfer_send(
  p_record_id text,
  p_email text,
  p_note text default null
) returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  row_value jsonb;
  made uuid;
  clean_email text := lower(btrim(coalesce(p_email, '')));
  target uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_record_id, ''))) not between 1 and 180 then
    raise exception 'asset not found';
  end if;
  if clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(clean_email) > 200 then
    raise exception 'invalid email';
  end if;

  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;
  if clean_email = coalesce(my_email, '') then raise exception 'cannot send to yourself'; end if;

  -- 내 계정의 그 물건 (지워진 기록이면 없음)
  select st.entries -> ('assets/' || btrim(p_record_id)) -> 'value'
    into row_value
    from livfolio.account_sync_state st
   where st.user_id = who
     and st.entries -> ('assets/' || btrim(p_record_id)) -> 'deleted' is distinct from 'true'::jsonb;

  if row_value is null then raise exception 'asset not found'; end if;

  -- 받은 사람 계정이 이미 있으면 번호를 미리 붙여 둡니다
  select u.id into target from auth.users u where lower(u.email) = clean_email limit 1;

  insert into livfolio.asset_transfers (from_user, from_email, to_email, to_user, record_id, asset_name, snapshot, note)
  values (
    who,
    coalesce(my_email, ''),
    clean_email,
    target,
    btrim(p_record_id),
    coalesce(row_value ->> 'name', '이름 없는 물건'),
    -- 넘길 것만 골라 담습니다. 구매 가격·구매처·메모·일련번호는 넣지 않습니다.
    jsonb_build_object(
      'name', coalesce(row_value ->> 'name', ''),
      'category', coalesce(row_value ->> 'category', 'other'),
      'subCategory', row_value -> 'subCategory',
      'brand', row_value -> 'brand',
      'model', row_value -> 'model',
      'description', row_value -> 'description',
      'quantity', coalesce(row_value -> 'quantity', '1'::jsonb),
      'usefulLifeYears', row_value -> 'usefulLifeYears',
      'residualValue', row_value -> 'residualValue'
    ),
    nullif(btrim(coalesce(p_note, '')), '')
  )
  returning id into made;

  return jsonb_build_object('id', made);
end $$;

revoke all on function livfolio.transfer_send(text, text, text) from public;
grant execute on function livfolio.transfer_send(text, text, text) to authenticated;

-- ── 3. 목록 (내 앞으로 온 것 + 내가 보낸 것) ─────────────────────────
create or replace function livfolio.transfer_list()
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  result jsonb;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id,
      'from_email', t.from_email,
      'to_email', t.to_email,
      'asset_name', t.asset_name,
      'note', t.note,
      'status', t.status,
      'created_at', t.created_at) order by t.created_at desc), '[]'::jsonb)
    into result
    from livfolio.asset_transfers t
   where t.from_user = who
      or t.to_user = who
      or lower(t.to_email) = coalesce(my_email, '')
   limit 100;

  return result;
end $$;

revoke all on function livfolio.transfer_list() from public;
grant execute on function livfolio.transfer_list() to authenticated;

-- ── 4. 받기 — 상대 계정에 새 자산 한 개 생성 ────────────────────────
create or replace function livfolio.transfer_accept(p_id uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  row_t livfolio.asset_transfers;
  new_id text;
  value jsonb;
  rev bigint;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;

  select * into row_t from livfolio.asset_transfers where id = p_id for update;
  if row_t.id is null then raise exception 'transfer not found'; end if;
  -- 받는 사람 본인만 (계정 번호 또는 이메일 일치)
  if not (row_t.to_user = who or lower(row_t.to_email) = coalesce(my_email, '')) then
    raise exception 'transfer not found';
  end if;
  if row_t.status <> 'pending' then raise exception 'no pending transfer'; end if;

  new_id := 'tr_' || replace(p_id::text, '-', '');

  -- 받는 사람의 저장 통이 없으면 만듭니다
  insert into livfolio.account_sync_state (user_id) values (who) on conflict do nothing;
  select revision into rev from livfolio.account_sync_state where user_id = who for update;
  rev := coalesce(rev, 0) + 1;

  value := row_t.snapshot || jsonb_build_object(
    'id', new_id,
    'workspaceId', 'ws_personal_demo',
    'status', 'in_use',
    'createdAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'transferFrom', row_t.from_email
  );

  update livfolio.account_sync_state
     set entries = jsonb_set(
           entries,
           array['assets/' || new_id],
           jsonb_build_object(
             'collection', 'assets',
             'id', new_id,
             'value', value,
             'deleted', false,
             'revision', rev,
             'change_id', 'transfer_' || replace(p_id::text, '-', '')
           ),
           true
         ),
         revision = rev,
         updated_at = now()
   where user_id = who;

  update livfolio.asset_transfers
     set status = 'accepted', to_user = who, responded_at = now()
   where id = p_id;

  return jsonb_build_object('id', new_id);
end $$;

revoke all on function livfolio.transfer_accept(uuid) from public;
grant execute on function livfolio.transfer_accept(uuid) to authenticated;

-- ── 5. 거절 · 보내기 취소 ───────────────────────────────────────────
create or replace function livfolio.transfer_decline(p_id uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  my_email text;
  row_t livfolio.asset_transfers;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select lower(coalesce(u.email, '')) into my_email from auth.users u where u.id = who;
  select * into row_t from livfolio.asset_transfers where id = p_id for update;
  if row_t.id is null then raise exception 'transfer not found'; end if;
  if not (row_t.to_user = who or lower(row_t.to_email) = coalesce(my_email, '')) then
    raise exception 'transfer not found';
  end if;
  if row_t.status <> 'pending' then raise exception 'no pending transfer'; end if;
  update livfolio.asset_transfers set status = 'declined', to_user = who, responded_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function livfolio.transfer_cancel(p_id uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  row_t livfolio.asset_transfers;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select * into row_t from livfolio.asset_transfers where id = p_id for update;
  if row_t.id is null or row_t.from_user <> who then raise exception 'transfer not found'; end if;
  if row_t.status <> 'pending' then raise exception 'no pending transfer'; end if;
  update livfolio.asset_transfers set status = 'cancelled', responded_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function livfolio.transfer_decline(uuid) from public;
revoke all on function livfolio.transfer_cancel(uuid) from public;
grant execute on function livfolio.transfer_decline(uuid) to authenticated;
grant execute on function livfolio.transfer_cancel(uuid) to authenticated;

commit;

-- 확인용 (선택). 아래 두 줄이 나오면 준비 완료입니다.
--   select proname from pg_proc where proname like 'transfer_%' order by proname;

-- ─────────────────────────────────────────────────────────────
-- 09단계 · 함께 보는 사람 삭제(연결 해제)
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.2.2 — 함께 보는 사람 삭제(연결 해제) · 서버 준비
--
-- 왜 필요한가
--   지금은 한 번 연결하면 화면에서 지울 방법이 없었습니다.
--   "누가 내 물건을 보고 있는지"를 내가 정리할 수 있어야 합니다.
--
-- 이 파일이 하는 일
--   1) household_remove_member(uuid)
--      → 집주인(공유해 준 사람)이 함께 보는 사람을 내보냅니다.
--        연결(household_links)과 공유 기록(shared_items)을 함께 지웁니다.
--        공유 기록을 지우지 않으면 그 사람이 계속 내 물건을 볼 수 있습니다.
--   2) household_leave(uuid)
--      → 함께 보던 사람이 스스로 나갑니다. 나간 사람의 공유 기록도 함께 지웁니다.
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 지우는 범위는 (내가 집주인인 연결) 또는 (내가 구성원인 연결) 뿐입니다.
--     남의 집 연결은 건드릴 수 없습니다.
--   · 자산 데이터(assets) 자체는 지우지 않습니다. 공유만 끊깁니다.
-- =====================================================================
begin;

-- ── 1. 집주인이 구성원을 내보내기 ────────────────────────────────────
create or replace function livfolio.household_remove_member(p_member uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  links int := 0;
  shares int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_member is null then raise exception 'invalid member'; end if;
  if p_member = who then raise exception 'use household_leave to leave your own seat'; end if;

  -- ① 공유 기록부터 지웁니다(이것을 남기면 그 사람이 계속 내 물건을 봅니다).
  delete from livfolio.shared_items
    where owner_id = who and member_id = p_member;
  get diagnostics shares = row_count;

  -- ② 연결을 끊습니다.
  delete from livfolio.household_links
    where owner_id = who and member_id = p_member;
  get diagnostics links = row_count;

  if links = 0 and shares = 0 then
    raise exception 'member not found';
  end if;

  return jsonb_build_object('removed', links, 'unshared', shares);
end $$;

-- ── 2. 구성원이 스스로 나가기 ───────────────────────────────────────
create or replace function livfolio.household_leave(p_owner uuid)
returns jsonb language plpgsql security definer set search_path = livfolio, public, auth as $$
declare
  who uuid := auth.uid();
  links int := 0;
  shares int := 0;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_owner is null then raise exception 'invalid member'; end if;

  delete from livfolio.shared_items
    where member_id = who and owner_id = p_owner;
  get diagnostics shares = row_count;

  delete from livfolio.household_links
    where member_id = who and owner_id = p_owner;
  get diagnostics links = row_count;

  if links = 0 and shares = 0 then
    raise exception 'member not found';
  end if;

  return jsonb_build_object('removed', links, 'unshared', shares);
end $$;

-- ── 3. 권한: 로그인한 사람만 ─────────────────────────────────────────
revoke all on function livfolio.household_remove_member(uuid) from public;
revoke all on function livfolio.household_leave(uuid)         from public;
grant execute on function livfolio.household_remove_member(uuid) to authenticated;
grant execute on function livfolio.household_leave(uuid)         to authenticated;

commit;

-- ─────────────────────────────────────────────────────────────
-- 10단계 · 회원 탈퇴
-- ─────────────────────────────────────────────────────────────
-- =====================================================================
-- DATASMITH Asset v2.2.4 — 회원 탈퇴 (서버 준비, v2.2.3에서 수정)
--
-- 왜 필요한가
--   화면이 부르는 함수(delete_my_account)를 데이터베이스에 직접 만듭니다.
--   → Edge Function 배포 없이 탈퇴가 동작합니다.
--
-- v2.2.4 수정
--   이전 버전은 storage.objects를 SQL로 직접 지우려다 서버 가드
--   ("Direct deletion from storage tables is not allowed")에 막아 탈퇴가
--   실패했습니다. 저장소 파일(사진·백업)은 앱이 Storage API로 먼저 지우고,
--   이 함수는 감사 기록과 계정만 지웁니다.
--
-- 동작
--   1) 로그인한 본인(auth.uid())만 실행할 수 있습니다.
--   2) 확인 문구가 정확히 '계정 영구 삭제'일 때만 삭제합니다.
--   3) 감사 기록(audit_logs) → 계정(auth.users) 순서로 지웁니다.
--      profiles·workspaces·assets·disposals·transactions·evidence·xp·market_samples·
--      user_prefs·shared_items·household_links·asset_comments·comment_notifications·
--      asset_transfers 는 auth.users 삭제 시 함께 지워집니다(on delete cascade).
--   4) 남의 자료는 건드리지 않습니다(모든 조건이 auth.uid() 기준).
--
-- 안전
--   · 여러 번 실행해도 됩니다(create or replace).
--   · 이미 삭제된 계정이면 'account not found'로 실패를 돌려줍니다(완료로 꾸미지 않음).
-- =====================================================================
begin;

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

create or replace function livfolio.delete_my_account(p_confirm text)
returns jsonb
language plpgsql
security definer
set search_path = livfolio, public, auth
as $$
declare
  who uuid := auth.uid();
  audits int := 0;
begin
  if who is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if btrim(coalesce(p_confirm, '')) <> '계정 영구 삭제' then
    raise exception 'confirmation text does not match';
  end if;
  -- [REENTRY] 탈퇴 이메일 기록 — 7일간 재가입·로그인 잠금
  insert into livfolio.account_deletions (email, user_id, deleted_at)
  select lower(u.email), u.id, now() from auth.users u where u.id = auth.uid()
  on conflict (email) do update set deleted_at = excluded.deleted_at, user_id = excluded.user_id;

  -- ① 내가 남긴 감사 기록 (소유 공간의 기록도 함께)
  --    저장소 파일(storage.objects)은 여기서 지우지 않습니다. SQL 직접 삭제가
  --    서버에서 금지되어 있으므로, 앱이 Storage API로 먼저 지웁니다.
  delete from livfolio.audit_logs
    where actor_id = who
       or workspace_id in (select w.id from livfolio.workspaces w where w.owner_id = who);
  get diagnostics audits = row_count;

  -- ② [통합·탈퇴] 계정은 하나 — 어느 서비스에서 탈퇴하든 세 서비스의 데이터를
  --    모두 지우고 auth 계정까지 삭제합니다.
  perform public.purge_account_services(who);
    perform public.hard_delete_auth_user(who);
  if not found then
    raise exception 'account not found';
  end if;

  return jsonb_build_object('ok', true, 'audits', audits);
end $$;

revoke all on function livfolio.delete_my_account(text) from public;
grant execute on function livfolio.delete_my_account(text) to authenticated;

commit;

-- =====================================================================
-- DATASMITH Asset_SQL_12 — 커뮤니티(토론장) 서버 준비          v2.4.0
--   (산재 파일 SQL_12 · livfolio 스키마판)
--   읽기: 로그인한 누구나 / 쓰기·삭제: 본인 글만 / 이메일·자산명·사진 미저장
-- =====================================================================
create extension if not exists pgcrypto;

-- 1) 게시글 -------------------------------------------------------------
create table if not exists livfolio.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null default '익명',
  body text not null,
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 2) 답글 ---------------------------------------------------------------
create table if not exists livfolio.community_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references livfolio.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null default '익명',
  body text not null,
  created_at timestamptz not null default now()
);

-- 3) 행 수준 보안(RLS) ---------------------------------------------------
alter table livfolio.community_posts enable row level security;
alter table livfolio.community_replies enable row level security;

drop policy if exists community_posts_read on livfolio.community_posts;
create policy community_posts_read on livfolio.community_posts
  for select to authenticated using (true);

drop policy if exists community_posts_insert on livfolio.community_posts;
create policy community_posts_insert on livfolio.community_posts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists community_posts_delete on livfolio.community_posts;
create policy community_posts_delete on livfolio.community_posts
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists community_replies_read on livfolio.community_replies;
create policy community_replies_read on livfolio.community_replies
  for select to authenticated using (true);

drop policy if exists community_replies_insert on livfolio.community_replies;
create policy community_replies_insert on livfolio.community_replies
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists community_replies_delete on livfolio.community_replies;
create policy community_replies_delete on livfolio.community_replies
  for delete to authenticated using (auth.uid() = user_id);

-- 4) 정렬 속도 -----------------------------------------------------------
create index if not exists community_posts_created_idx
  on livfolio.community_posts (created_at desc);
create index if not exists community_replies_post_idx
  on livfolio.community_replies (post_id, created_at);

-- =====================================================================
-- DATASMITH Asset_SQL_13 — 커뮤니티 자산 첨부 + 새 글 알림      v2.5.0
--   (산재 파일 SQL_13 · livfolio 스키마판)
--   1) 게시글에 첨부 자산 정보 칸(asset_card) 추가
--   2) 알림 표(notifications) — 본인 것만 보이고 읽음·삭제도 본인만
--   3) 새 글이 올라오면 글쓴이를 제외한 모든 사용자에게 알림 생성(트리거)
-- =====================================================================
create extension if not exists pgcrypto;

-- 1) 첨부 자산 정보 칸 ---------------------------------------------------
alter table livfolio.community_posts add column if not exists asset_card jsonb;

-- 2) 알림 테이블 ---------------------------------------------------------
create table if not exists livfolio.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'community_post',
  post_id uuid references livfolio.community_posts(id) on delete cascade,
  title text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table livfolio.notifications enable row level security;

drop policy if exists notifications_read on livfolio.notifications;
create policy notifications_read on livfolio.notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists notifications_update on livfolio.notifications;
create policy notifications_update on livfolio.notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists notifications_delete on livfolio.notifications;
create policy notifications_delete on livfolio.notifications
  for delete to authenticated using (auth.uid() = user_id);

create index if not exists notifications_user_idx
  on livfolio.notifications (user_id, created_at desc);

-- 3) 새 글 알림 트리거 ----------------------------------------------------
create or replace function livfolio.assetly_notify_new_post()
returns trigger
language plpgsql
security definer
set search_path = livfolio
as $$
begin
  insert into livfolio.notifications (user_id, type, post_id, title, body)
  select u.id, 'community_post', new.id,
         new.nickname || '님이 토론장에 새 글을 올렸습니다.',
         left(new.body, 60)
  from auth.users u
  where u.id <> new.user_id;
  return new;
end;
$$;

drop trigger if exists trg_assetly_notify_new_post on livfolio.community_posts;
create trigger trg_assetly_notify_new_post
  after insert on livfolio.community_posts
  for each row execute function livfolio.assetly_notify_new_post();

-- 확인용 (선택)
-- select count(*) from livfolio.community_posts;
-- select count(*) from livfolio.notifications;


-- ########## 2) DATASMITH CV ##########
-- ============================================================
-- 【RA】 DATASMITH CV · Supabase 설치 (v5.0 · 통합 프로젝트용)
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
  if uid is null then raise notice '최고관리자 계정이 아직 없어 소유자 이전을 건너뜀(빈 프로젝트 새 설치 시 정상)'; return; end if;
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


-- =====================================================================
-- [v1.9.0 추가분] 아래는 sql/940-favorites-notifications.sql 과 동일합니다 —
-- 000 하나만 실행해도 940 내용이 적용되도록 파일 끝에 함께 넣습니다.
-- =====================================================================

-- =====================================================================
-- DATASMITH 940 — 즐겨찾기 · 통합 알림 고도화 (v1.9.0)
-- 사전 조건: 999-membership → 920-service-access-rls → 930-os 적용된 프로젝트.
-- 멱등 — 여러 번 실행해도 안전합니다.
-- 기존 테이블·RLS·데이터를 삭제·초기화하지 않습니다 (추가와 치환(create or replace)만).
-- =====================================================================

-- ===== [930-os 포함] 통합 알림 테이블(빈 프로젝트 새 설치에 필요 — 이전 마스터에는 빠져 있었음) =====
-- =====================================================================
-- DATASMITH OS 2차 확장 (v1.5.0) — 통합 알림 · OS 개인화 설정
-- 적용 순서: 999-membership.sql → 920-service-access-rls.sql → 이 파일
-- 모든 정책은 회원 본인 데이터에만 접근하며, 기존 인증·멤버십·920 RLS 구조를 변경하지 않습니다.
-- 알림은 실제 이벤트(권한 부여 · 체험 시작 · 등급 변경 · 가입)에서만 생성됩니다.
-- 멱등 구성 — 재실행해도 안전합니다.
-- =====================================================================

-- 1) 통합 알림 테이블 ---------------------------------------------------
create table if not exists public.livera_notifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  svc text not null default 'os',
  title text not null,
  body text not null default '',
  href text not null default '/',
  important boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.livera_notifications enable row level security;
drop policy if exists notif_select_own on public.livera_notifications;
create policy notif_select_own on public.livera_notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update_own on public.livera_notifications;
create policy notif_update_own on public.livera_notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notif_delete_own on public.livera_notifications;
create policy notif_delete_own on public.livera_notifications for delete to authenticated using (user_id = auth.uid());
create index if not exists notif_user_idx on public.livera_notifications(user_id, created_at desc);

-- 2) OS 개인화 설정 테이블 (테마 · 포인트 컬러 · Dock · 위젯 · 즐겨찾기 · 실행 기록) --
create table if not exists public.livera_user_prefs(
  user_id uuid primary key references auth.users(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.livera_user_prefs enable row level security;
drop policy if exists prefs_all_own on public.livera_user_prefs;
create policy prefs_all_own on public.livera_user_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) 알림 생성 트리거 — 기존 RPC 로직을 전혀 변경하지 않고 실제 이벤트에 연결 -----
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'LIVFOLIO' when 'moapet' then 'MOAPET'
         when 'resume' then 'RÉSUMÉ ARCHIVE' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, new.service_key,
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin');
  return new;
end $$;
drop trigger if exists os_notify_entitlement_trg on public.livera_entitlements;
create trigger os_notify_entitlement_trg after insert on public.livera_entitlements
for each row execute function public.os_notify_entitlement();

create or replace function public.os_notify_membership_upd() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text; st text;
begin
  if new.tier is not distinct from old.tier and new.status is not distinct from old.status then return new; end if;
  lbl := case new.tier when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'
         when 'elite' then 'Elite' else coalesce(new.tier, '-') end;
  st := case new.status when 'active' then '활성' when 'grandfathered' then '기존 이용자'
        when 'revoked' then '권한 회수' when 'canceled' then '해지' else coalesce(new.status, '-') end;
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, 'os', '멤버십 등급이 ' || lbl || ' (' || st || ') 상태로 변경되었습니다.',
    '계정 페이지에서 상세 내용을 확인할 수 있습니다.', '/account.html', true);
  return new;
end $$;
drop trigger if exists os_notify_membership_upd_trg on public.livera_memberships;
create trigger os_notify_membership_upd_trg after update of tier, status on public.livera_memberships
for each row execute function public.os_notify_membership_upd();

create or replace function public.os_notify_membership_ins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, 'os', 'DATASMITH에 가입하신 것을 환영합니다.',
    '홈 화면에서 세 개의 서비스를 확인해 보세요.', '/', false);
  return new;
end $$;
drop trigger if exists os_notify_membership_ins_trg on public.livera_memberships;
create trigger os_notify_membership_ins_trg after insert on public.livera_memberships
for each row execute function public.os_notify_membership_ins();

-- 4) RPC : OS 조회 · 갱신 (모두 security invoker — 본인 데이터만 접근) ----------
create or replace function public.my_os_prefs() returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce((select prefs from public.livera_user_prefs where user_id = auth.uid()), '{}'::jsonb);
$$;

create or replace function public.upsert_os_prefs(p_prefs jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
begin
  if p_prefs is null then raise exception 'INVALID_PREFS'; end if;
  insert into public.livera_user_prefs(user_id, prefs) values (auth.uid(), p_prefs)
  on conflict (user_id) do update set prefs = p_prefs, updated_at = now();
  return p_prefs;
end $$;

create or replace function public.my_notifications() returns setof public.livera_notifications
language sql stable security invoker set search_path = public as $$
  select * from public.livera_notifications where user_id = auth.uid() order by created_at desc limit 100;
$$;

create or replace function public.my_unread_count() returns int
language sql stable security invoker set search_path = public as $$
  select count(*)::int from public.livera_notifications where user_id = auth.uid() and read_at is null;
$$;

create or replace function public.mark_notification_read(p_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update public.livera_notifications set read_at = now() where id = p_id and user_id = auth.uid();
end $$;

create or replace function public.mark_all_notifications_read() returns void
language sql security invoker set search_path = public as $$
  update public.livera_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

create or replace function public.delete_notification(p_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  delete from public.livera_notifications where id = p_id and user_id = auth.uid();
end $$;

create or replace function public.my_service_access() returns table(service_key text, allowed boolean)
language sql stable security invoker set search_path = public as $$
  select s.sk, public.has_service_access(s.sk) from (values ('livfolio'),('moapet'),('resume')) as s(sk);
$$;
-- ===== [930-os 끝] =====

-- 1) 알림 테이블 확장: 알림 유형 + 이벤트 중복 방지 키 ------------------
alter table public.livera_notifications add column if not exists notification_type text not null default 'event';
alter table public.livera_notifications add column if not exists dedupe_key text;
create unique index if not exists notif_user_dedupe_uq
  on public.livera_notifications(user_id, dedupe_key) where dedupe_key is not null;

-- 2) 서비스 → OS 알림 푸시 RPC (본인 알림만 — RLS + invoker) -----------
create or replace function public.push_service_notification(
  p_svc text, p_type text, p_title text, p_body text, p_href text, p_dedupe text, p_important boolean default false)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_title is null or p_title = '' then raise exception 'INVALID_NOTIFICATION'; end if;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (auth.uid(), coalesce(nullif(p_svc,''), 'os'), coalesce(nullif(p_type,''), 'event'),
          p_title, coalesce(p_body,''), coalesce(nullif(p_href,''), '/'), coalesce(p_important, false), nullif(p_dedupe, ''))
  on conflict do nothing;   -- 같은 이벤트(같은 사용자 + 같은 중복 키)는 두 번 만들지 않습니다
end $$;
revoke all on function public.push_service_notification(text,text,text,text,text,text,boolean) from public;
grant execute on function public.push_service_notification(text,text,text,text,text,text,boolean) to authenticated;

-- 3) 기존 알림 트리거에 중복 방지 키 부여 (동작 로직은 그대로) ----------
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'LIVFOLIO' when 'moapet' then 'MOAPET'
         when 'resume' then 'RÉSUMÉ ARCHIVE' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, new.service_key, 'entitlement',
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin',
    'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.os_notify_membership_upd() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text; st text;
begin
  if new.tier is not distinct from old.tier and new.status is not distinct from old.status then return new; end if;
  lbl := case new.tier when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'
         when 'elite' then 'Elite' else coalesce(new.tier, '-') end;
  st := case new.status when 'active' then '활성' when 'grandfathered' then '기존 이용자'
        when 'revoked' then '권한 회수' when 'canceled' then '해지' else coalesce(new.status, '-') end;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'membership',
    '멤버십 등급이 ' || lbl || ' (' || st || ') 상태로 변경되었습니다.',
    '계정 페이지에서 상세 내용을 확인할 수 있습니다.', '/account.html', true,
    'mem:' || new.user_id || ':' || coalesce(new.tier, '-') || ':' || coalesce(new.status, '-'))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.os_notify_membership_ins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'welcome', 'DATASMITH에 가입하신 것을 환영합니다.',
    '홈 화면에서 세 개의 서비스를 확인해 보세요.', '/', false, 'welcome:' || new.user_id)
  on conflict do nothing;
  return new;
end $$;

-- 4) 통합 JSON 백업에 OS 데이터(즐겨찾기·알림) 추가 --------------------
-- 원본(000) 로직을 그대로 유지하고 'os' 키만 추가합니다.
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
    'household_links', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_links where user_id = me) t),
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
  out := out || jsonb_build_object('os', jsonb_build_object(
    'prefs', (select prefs from public.livera_user_prefs where user_id = me),
    'notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select id, user_id, svc, notification_type, title, body, href, important, read_at, created_at, dedupe_key from public.livera_notifications where user_id = me) t)
  ));
  return out;
end $$;
revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;

-- 5) 복원 — OS 부분 전용 (기존 import_all_my_data 는 그대로, ID 보존 + 중복 무시)
create or replace function public.import_os_data(p_os jsonb)
returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb; ok int := 0; bad int := 0; skipped int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_os is null then return jsonb_build_object('prefs', false, 'notifications_ok', 0, 'notifications_bad', 0, 'notifications_skipped', 0); end if;
  if (p_os ? 'prefs') and jsonb_typeof(p_os->'prefs') = 'object' then
    insert into public.livera_user_prefs(user_id, prefs) values (me, p_os->'prefs')
    on conflict (user_id) do update set prefs = excluded.prefs, updated_at = now();
  end if;
  if (p_os ? 'notifications') and jsonb_typeof(p_os->'notifications') = 'array' then
    for r in select * from jsonb_array_elements(p_os->'notifications') loop
      begin
        if r->>'title' is null or r->>'title' = '' then skipped := skipped + 1; continue; end if;
        insert into public.livera_notifications(id, user_id, svc, notification_type, title, body, href, important, read_at, created_at, dedupe_key)
        values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, coalesce(nullif(r->>'svc',''), 'os'),
                coalesce(nullif(r->>'notification_type',''), 'event'), r->>'title', coalesce(r->>'body',''),
                coalesce(nullif(r->>'href',''), '/'), coalesce((r->>'important')::boolean, false),
                (r->>'read_at')::timestamptz, coalesce((r->>'created_at')::timestamptz, now()), r->>'dedupe_key')
        on conflict do nothing;   -- 같은 ID·같은 중복 키는 무시 — 복원해도 중복 알림이 생기지 않습니다
        ok := ok + 1;
      exception when others then bad := bad + 1;
      end;
    end loop;
  end if;
  return jsonb_build_object('prefs', (p_os ? 'prefs'), 'notifications_ok', ok, 'notifications_bad', bad, 'notifications_skipped', skipped);
end $$;


-- ============================================================
-- [950] MOAPET 함께 쓰기 — 연결된 공동 보호자가 반려동물 기록을 조회하도록 수정
--   · 데이터(테이블·행)는 전혀 변경하지 않습니다 — 함수 생성만 포함되어 즉시 실행·재실행 안전.
--   · 기존 RLS 정책을 바꾸지 않습니다 — user_state 는 본인 것만, 나머지 테이블은 기존 is_member 기준 유지.
--   · household_owner_state(): 내가 공동 보호자(pet_members)로 연결된 반려동물의
--     주 보호자가 저장한 최신 상태 스냅샷(payload)을 반환합니다. 연결이 없으면 null.
--   · 롤백: drop function moapet.household_owner_state();
-- ============================================================
create or replace function moapet.household_owner_state()
returns jsonb
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _owner uuid;
  _name text;
  _payload jsonb;
  _updated timestamptz;
begin
  if auth.uid() is null then
    return null;
  end if;
  select p.owner_id, coalesce(pr.display_name, '공동 보호자')
    into _owner, _name
    from moapet.pet_members m
    join moapet.pets p on p.id = m.pet_id
    left join moapet.profiles pr on pr.id = p.owner_id
   where m.user_id = auth.uid()
   order by p.created_at asc
   limit 1;
  if _owner is null then
    return null;
  end if;
  select payload, updated_at into _payload, _updated
    from moapet.user_state
   where user_id = _owner
   order by updated_at desc
   limit 1;
  return jsonb_build_object(
    'owner_id', _owner,
    'owner_name', _name,
    'updated_at', _updated,
    'payload', _payload
  );
end $$;

grant execute on function moapet.household_owner_state() to authenticated;


-- ============================================================
-- [통합] 개별 마이그레이션(999 -> 920)을 의존성 순서로 통합한 구간.
--   · 900 은 일회성 데이터 이행이라 여기에 넣지 않음 (sql/900-... 별도 유지).
--   · 이 파일 전체는 여러 번 실행해도 안전(멱등)합니다.
-- ============================================================

-- =====================================================================
-- DATASMITH 통합 멤버십 v3 — Redeem Code + 관리자 직접 권한 부여  (999-membership.sql)
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 주의: 900-migrate는 실행하지 않습니다. 이 파일만 실행하면 됩니다.
-- · 결제 연동 없음 — 유료 멤버십은 Redeem Code 검증으로만 활성화됩니다.
-- · 기존 테이블·RLS·인증 구조는 변경하지 않습니다 (추가만 함).
-- =====================================================================

-- 0) 관리자 판별 (서버·RLS에서 사용 — 프론트 이메일 비교만으로는 부족) --
create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(auth.jwt()->>'email','') = 'itsgibum@gmail.com' $$;

-- 1) 멤버십 (계정당 1행) -------------------------------------------------
create table if not exists public.livera_memberships(
  user_id                uuid primary key references auth.users(id) on delete cascade,
  tier                   text not null default 'free'
                         check (tier in ('free','plus','premium','elite')),
  status                 text not null default 'active'
                         check (status in ('active','grandfathered','canceled','past_due')),
  billing_cycle          text check (billing_cycle in ('month','year')),
  stripe_customer_id     text,
  current_period_end     timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- 2) 서비스 이용 권한 (계정×서비스당 1행) --------------------------------
--    source: 'membership'(코드 활성화) | 'free7'(7일 무료 체험)
--    expires_at: null이면 멤버십이 유지되는 동안 무기한
create table if not exists public.livera_entitlements(
  user_id     uuid not null references auth.users(id) on delete cascade,
  service_key text not null check (service_key in ('livfolio','moapet','resume')),
  source      text not null default 'membership',
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, service_key)
);

-- 3) 7일 무료 혜택 사용 이력 (계정당 1회 보장) ---------------------------
create table if not exists public.livera_free_used(
  user_id  uuid primary key references auth.users(id) on delete cascade,
  used_at  timestamptz not null default now()
);

-- 4) Redeem Code --------------------------------------------------------
create table if not exists public.livera_redeem_codes(
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  tier          text not null check (tier in ('plus','premium','elite')),
  max_uses      int  not null default 1 check (max_uses >= 1),
  used_count    int  not null default 0,
  duration_days int  check (duration_days is null or duration_days >= 1), -- null = 기간 무제한
  expires_at    timestamptz,                                              -- 코드 사용 가능 기한
  status        text not null default 'active' check (status in ('active','revoked')),
  note          text,
  created_by    uuid,
  created_at    timestamptz not null default now()
);

-- 5) 코드 사용 내역 ------------------------------------------------------
create table if not exists public.livera_redeem_uses(
  id        uuid primary key default gen_random_uuid(),
  code_id   uuid not null references public.livera_redeem_codes(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  tier      text not null,
  services  jsonb not null default '[]'::jsonb,
  used_at   timestamptz not null default now()
);

-- 6) RLS ----------------------------------------------------------------
alter table public.livera_memberships   enable row level security;
alter table public.livera_entitlements  enable row level security;
alter table public.livera_free_used     enable row level security;
alter table public.livera_redeem_codes  enable row level security;
alter table public.livera_redeem_uses   enable row level security;

do $$ begin
  drop policy if exists "mship_read_own" on public.livera_memberships;
  create policy "mship_read_own" on public.livera_memberships
    for select using (auth.uid() = user_id);

  drop policy if exists "ent_read_own" on public.livera_entitlements;
  create policy "ent_read_own" on public.livera_entitlements
    for select using (auth.uid() = user_id);

  drop policy if exists "freeu_read_own" on public.livera_free_used;
  create policy "freeu_read_own" on public.livera_free_used
    for select using (auth.uid() = user_id);

  -- 코드·사용내역: 관리자 계정(itsgibum@gmail.com)만 서버에서 접근 허용
  drop policy if exists "codes_admin_all" on public.livera_redeem_codes;
  create policy "codes_admin_all" on public.livera_redeem_codes
    for all using (public.livera_is_admin()) with check (public.livera_is_admin());

  drop policy if exists "uses_admin_read" on public.livera_redeem_uses;
  create policy "uses_admin_read" on public.livera_redeem_uses
    for select using (public.livera_is_admin());
end $$;

-- 7) 기존 계정 그랜드파더 (전체 이용) -----------------------------------
--    ※ 원하시면 이 블록을 빼고 실행한 뒤 각 계정 등급을 직접 지정하세요.
insert into public.livera_memberships(user_id, tier, status)
select id, 'elite', 'grandfathered' from auth.users
where not exists (select 1 from public.livera_memberships m where m.user_id = auth.users.id)
on conflict (user_id) do nothing;

-- 8) RPC : 내 멤버십 / 내 권한 / 접근 가능 여부 -------------------------
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select to_json(m) from public.livera_memberships m where m.user_id = auth.uid();
$$;

create or replace function public.my_entitlements()
returns table(service_key text, source text, expires_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select e.service_key, e.source, e.expires_at
  from public.livera_entitlements e
  where e.user_id = auth.uid()
    and (e.expires_at is null or e.expires_at > now());
$$;

create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare m public.livera_memberships%rowtype;
begin
  if p_service not in ('livfolio','moapet','resume') then return false; end if;
  select * into m from public.livera_memberships where user_id = auth.uid();
  if found and m.tier = 'elite' and m.status in ('active','grandfathered') then
    return true;
  end if;
  return exists (
    select 1 from public.livera_entitlements e
    where e.user_id = auth.uid()
      and e.service_key = p_service
      and (e.expires_at is null or e.expires_at > now())
  );
end $$;

-- 9) RPC : 7일 무료 체험 시작 (계정당 1회, 168시간 정확히 저장) ---------
create or replace function public.start_free_trial(p_service text)
returns json language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  exp timestamptz;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_service not in ('livfolio','moapet','resume') then
    raise exception 'INVALID_SERVICE';
  end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = uid and m.tier in ('plus','premium','elite')
               and m.status in ('active','grandfathered')) then
    raise exception 'MEMBERSHIP_EXISTS';
  end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = uid) then
    raise exception 'FREE_ALREADY_USED';
  end if;
  insert into public.livera_free_used(user_id) values (uid);
  insert into public.livera_entitlements(user_id, service_key, source, expires_at)
  values (uid, p_service, 'free7', now() + interval '7 days')
  on conflict (user_id, service_key) do update
    set source = 'free7', expires_at = now() + interval '7 days'
    where public.livera_entitlements.source = 'free7';
  insert into public.livera_memberships(user_id, tier, status)
  values (uid, 'free', 'active')
  on conflict (user_id) do update set tier = 'free', updated_at = now()
    where public.livera_memberships.tier = 'free';
  select expires_at into exp from public.livera_entitlements
  where user_id = uid and service_key = p_service;
  return json_build_object('service_key', p_service, 'expires_at', exp);
end $$;

-- 10) RPC : Redeem Code 검증·활성화 (서버 전용, 원자적 처리) ------------
create or replace function public.redeem_code(p_code text, p_services text[])
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c   public.livera_redeem_codes%rowtype;
  svc text[] := '{}';
  s   text;
  exp timestamptz;
  need int;
  have int;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_code is null or length(btrim(p_code)) < 8 then raise exception 'CODE_INVALID'; end if;

  -- 원자성: 행 잠금 후 모든 조건 판정 → 동시 사용 초과 방지
  select * into c from public.livera_redeem_codes
  where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'CODE_INVALID'; end if;
  if c.status <> 'active' then raise exception 'CODE_INVALID'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'CODE_EXPIRED'; end if;
  if c.used_count >= c.max_uses then raise exception 'CODE_USED_UP'; end if;
  if exists (select 1 from public.livera_redeem_uses u
             where u.code_id = c.id and u.user_id = uid) then
    raise exception 'CODE_ALREADY_USED';
  end if;

  if c.tier = 'elite' then
    svc := array['livfolio','moapet','resume'];
  else
    need := case when c.tier = 'plus' then 1 else 2 end;
    if p_services is null then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
    have := coalesce(array_length(svc, 1), 0);
    if have <> need then raise exception 'SERVICE_COUNT_%', upper(c.tier); end if;
  end if;

  update public.livera_redeem_codes set used_count = used_count + 1 where id = c.id;
  insert into public.livera_redeem_uses(code_id, user_id, tier, services)
  values (c.id, uid, c.tier, to_json(svc));

  exp := case when c.duration_days is null then null
              else now() + make_interval(days => c.duration_days) end;

  foreach s in array svc loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (uid, s, 'membership', exp)
    on conflict (user_id, service_key) do update
      set source = 'membership',
          expires_at = case
            when public.livera_entitlements.expires_at is null then null
            when exp is null then null
            else greatest(public.livera_entitlements.expires_at, exp) end;
  end loop;

  insert into public.livera_memberships(user_id, tier, status)
  values (uid, c.tier, 'active')
  on conflict (user_id) do update
    set tier = case
          when public.livera_memberships.status = 'grandfathered' then public.livera_memberships.tier
          when public.livera_memberships.tier = 'elite' then 'elite'
          else excluded.tier end,
        status = 'active',
        updated_at = now();

  return json_build_object('tier', c.tier, 'services', to_json(svc), 'expires_at', exp);
end $$;

-- 11) RPC : 관리자 — 코드 생성 (관리자 계정 전용, 서버 검증) ------------
create or replace function public.admin_create_code(
  p_code text, p_tier text, p_max_uses int default 1,
  p_duration_days int default null, p_expires_at timestamptz default null,
  p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare newid uuid;
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_tier not in ('plus','premium','elite') then raise exception 'INVALID_TIER'; end if;
  if p_code is null or length(btrim(p_code)) < 12 then raise exception 'INVALID_CODE_FORMAT'; end if;
  if p_max_uses is null or p_max_uses < 1 then raise exception 'INVALID_MAX_USES'; end if;
  begin
    insert into public.livera_redeem_codes(code, tier, max_uses, duration_days, expires_at, note, created_by)
    values (upper(btrim(p_code)), p_tier, p_max_uses, p_duration_days, p_expires_at, p_note, auth.uid())
    returning id into newid;
  exception when unique_violation then
    raise exception 'DUPLICATE_CODE';
  end;
  return json_build_object('id', newid, 'code', upper(btrim(p_code)));
end $$;

-- 12) RPC : 관리자 — 코드 상태 변경 / 삭제 ------------------------------
create or replace function public.admin_set_code_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_status not in ('active','revoked') then raise exception 'INVALID_STATUS'; end if;
  update public.livera_redeem_codes set status = p_status where id = p_id;
end $$;

create or replace function public.admin_delete_code(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  delete from public.livera_redeem_codes where id = p_id;
end $$;

-- 13) RPC : 관리자 — 코드 목록 + 사용 내역 + 통계 -----------------------
create or replace function public.admin_list_codes()
returns json language sql stable security invoker set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
  from (
    select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
           c.expires_at, c.status, c.note, c.created_at,
           (select count(*) from public.livera_redeem_uses u where u.code_id = c.id) as use_records,
           (select coalesce(json_agg(json_build_object(
                     'email', au.email, 'used_at', u.used_at, 'services', u.services)
                     order by u.used_at desc), '[]'::json)
              from public.livera_redeem_uses u
              join auth.users au on au.id = u.user_id
             where u.code_id = c.id) as users
    from public.livera_redeem_codes c
  ) x;
$$;

-- =====================================================================
-- 14) v3 : 관리자 직접 권한 부여 — Redeem Code와 동일한 멤버십 체계 사용
--     · 출처 구분: entitlements.source = 'membership'(코드) | 'admin_grant'(직접) | 'free7'
--     · 모든 변경은 RPC(서버)에서만 가능 — 관리자 이메일을 서버에서 재검증
--     · 기존 계정·데이터는 삭제하지 않음 (권한 회수 시 멤버십 상태만 변경)
-- =====================================================================

-- 14-1) 기존 테이블에 컬럼 추가 (기존 데이터 유지)
alter table public.livera_memberships  add column if not exists source      text;
alter table public.livera_memberships  add column if not exists admin_email text;
alter table public.livera_memberships  add column if not exists note        text;
alter table public.livera_memberships  add column if not exists started_at  timestamptz;
alter table public.livera_entitlements add column if not exists admin_email text;
alter table public.livera_entitlements add column if not exists note        text;

-- 기존 행 출처 표기 (그랜드파더 / 코드 활성화)
update public.livera_memberships
   set source = case when status = 'grandfathered' then 'grandfathered' else 'redeem_code' end
 where source is null;
update public.livera_memberships set started_at = created_at where started_at is null;

-- 멤버십 상태에 'revoked'(관리자 회수) 허용
alter table public.livera_memberships drop constraint if exists livera_memberships_status_check;
alter table public.livera_memberships add constraint livera_memberships_status_check
  check (status in ('active','grandfathered','canceled','past_due','revoked'));

-- 14-2) 권한 변경 이력 (감사 로그) — 관리자만 조회 가능, 기록은 RPC에서만 발생
create table if not exists public.livera_admin_grants(
  id             uuid primary key default gen_random_uuid(),
  target_user    uuid not null references auth.users(id) on delete cascade,
  action         text not null check (action in ('grant','change','extend','revoke')),
  before_tier    text, before_services text[], before_expires timestamptz, before_status text,
  after_tier     text, after_services  text[], after_expires  timestamptz, after_status  text,
  reason         text,
  note           text,
  admin_email    text not null,
  created_at     timestamptz not null default now()
);
alter table public.livera_admin_grants enable row level security;
do $$ begin
  drop policy if exists "grants_admin_read" on public.livera_admin_grants;
  create policy "grants_admin_read" on public.livera_admin_grants
    for select using (public.livera_is_admin());
end $$;

-- 14-3) my_membership 응답에서 관리자 메모·이메일 제외 (개인 정보 최소 노출)
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'tier', m.tier, 'status', m.status, 'source', m.source,
    'started_at', m.started_at, 'current_period_end', m.current_period_end,
    'created_at', m.created_at)
    from public.livera_memberships m where m.user_id = auth.uid();
$$;

-- 14-4) admin_list_codes 를 security definer 로 보정 (auth.users 조회 권한 문제 예방)
create or replace function public.admin_list_codes()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
  from (
    select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
           c.expires_at, c.status, c.note, c.created_at,
           (select count(*) from public.livera_redeem_uses u where u.code_id = c.id) as use_records,
           (select coalesce(json_agg(json_build_object(
                     'email', au.email, 'used_at', u.used_at, 'services', u.services)
                     order by u.used_at desc), '[]'::json)
              from public.livera_redeem_uses u
              join auth.users au on au.id = u.user_id
             where u.code_id = c.id) as users
    from public.livera_redeem_codes c
  ) x;
$$;

-- 14-5) RPC : 관리자 — 회원 검색 (이메일/회원 ID, 보안 정의자로 auth.users 조회)
create or replace function public.admin_search_members(p_query text default null)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.email), '[]'::json)
  from (
    select au.id, au.email, au.created_at,
           m.tier, m.status, m.source, m.started_at,
           (select coalesce(json_agg(json_build_object(
                      'service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
               from public.livera_entitlements e
              where e.user_id = au.id
                and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.livera_memberships m on m.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
$$;

-- 14-6) RPC : 관리자 — 회원 상세 (현재 권한 + 변경 이력)
create or replace function public.admin_member_detail(p_user uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'membership', (select to_json(m) from public.livera_memberships m where m.user_id = p_user),
    'services',   (select coalesce(json_agg(json_build_object(
                       'service_key', e.service_key, 'source', e.source,
                       'expires_at', e.expires_at, 'admin_email', e.admin_email)
                       order by e.service_key), '[]'::json)
                     from public.livera_entitlements e where e.user_id = p_user),
    'history',    (select coalesce(json_agg(g order by g.created_at desc), '[]'::json)
                     from public.livera_admin_grants g where g.target_user = p_user));
$$;

-- 14-7) RPC : 관리자 — 권한 직접 부여/변경/연장 (Redeem Code 없이 즉시 반영)
--      · 저장 시점 상태로 교체(관리자 지정이 최종 상태) — 등급과 별개 서비스 조정 가능
--      · Elite는 전체 3개, Free는 없음으로 강제 (Plus/Premium은 지정한 서비스 그대로)
create or replace function public.admin_set_membership(
  p_user uuid, p_tier text, p_services text[] default '{}',
  p_expires timestamptz default null, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz;
  b_svc text[] := '{}'; svc text[] := '{}'; s text; act text; had boolean;
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then raise exception 'USER_NOT_FOUND'; end if;
  if p_tier not in ('free','plus','premium','elite') then raise exception 'INVALID_TIER'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;

  if p_services is not null then
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
  end if;
  if p_tier = 'elite' then svc := array['livfolio','moapet','resume']; end if;
  if p_tier = 'free'  then svc := '{}'::text[]; end if;
  select coalesce(array_agg(x order by x), '{}'::text[]) into svc from unnest(svc) x;

  select m.tier, m.status, m.current_period_end into b_tier, b_status, b_exp
    from public.livera_memberships m where m.user_id = p_user;
  had := found;
  select coalesce(array_agg(e.service_key order by e.service_key), '{}'::text[]) into b_svc
    from public.livera_entitlements e
   where e.user_id = p_user and (e.expires_at is null or e.expires_at > now());

  insert into public.livera_memberships(user_id, tier, status, source, admin_email, note, started_at)
  values (p_user, p_tier, 'active', 'admin_grant', auth.jwt()->>'email', p_note, now())
  on conflict (user_id) do update
    set tier = excluded.tier, status = 'active', source = 'admin_grant',
        admin_email = auth.jwt()->>'email', note = p_note,
        started_at = coalesce(public.livera_memberships.started_at, now()),
        updated_at = now();

  delete from public.livera_entitlements where user_id = p_user;
  foreach s in array svc loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at, admin_email, note)
    values (p_user, s, 'admin_grant', p_expires, auth.jwt()->>'email', p_note);
  end loop;

  act := case when not had then 'grant'
              when b_tier = p_tier and b_svc = svc
                   and (p_expires is null or b_exp is null or p_expires > b_exp) then 'extend'
              else 'change' end;

  insert into public.livera_admin_grants(target_user, action, before_tier, before_services, before_expires, before_status,
    after_tier, after_services, after_expires, after_status, reason, note, admin_email)
  values (p_user, act, b_tier, b_svc, b_exp, b_status, p_tier, svc, p_expires, 'active',
          btrim(p_reason), p_note, auth.jwt()->>'email');

  return json_build_object('tier', p_tier, 'services', to_json(svc), 'expires_at', p_expires, 'action', act);
end $$;

-- 14-8) RPC : 관리자 — 권한 회수 (계정·기존 데이터는 유지, 멤버십 상태만 해지)
create or replace function public.admin_revoke_membership(
  p_user uuid, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz; b_svc text[] := '{}';
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;
  if not exists (select 1 from public.livera_memberships where user_id = p_user)
     and not exists (select 1 from public.livera_entitlements where user_id = p_user) then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;
  select m.tier, m.status, m.current_period_end into b_tier, b_status, b_exp
    from public.livera_memberships m where m.user_id = p_user;
  select coalesce(array_agg(e.service_key order by e.service_key), '{}'::text[]) into b_svc
    from public.livera_entitlements e where e.user_id = p_user;

  update public.livera_memberships
     set status = 'revoked', admin_email = auth.jwt()->>'email', updated_at = now()
   where user_id = p_user;
  delete from public.livera_entitlements where user_id = p_user;

  insert into public.livera_admin_grants(target_user, action, before_tier, before_services, before_expires, before_status,
    after_tier, after_services, after_expires, after_status, reason, note, admin_email)
  values (p_user, 'revoke', b_tier, b_svc, b_exp, b_status, b_tier, '{}'::text[], null, 'revoked',
          btrim(p_reason), p_note, auth.jwt()->>'email');

  return json_build_object('status', 'revoked');
end $$;

-- DATASMITH 서비스별 접근 권한 RLS 강화 (920) ======================================
-- 관리자가 허용한 서비스의 데이터만 읽고 쓸 수 있도록 기존 RLS 정책을 교체합니다.
-- · 먼저 sql/999-membership.sql 을 실행해야 합니다 (has_service_access 함수 사용).
-- · 멱등: 몇 번을 다시 실행해도 동일한 결과입니다. 서비스 해제 시 데이터 접근이 즉시 차단됩니다.

-- ========== MOAPET (반려동물 라이프 · 케어 기록) ==========
drop policy if exists profiles_self on moapet.profiles;
create policy profiles_self on moapet.profiles for all to authenticated using ((id = auth.uid()) and public.has_service_access('moapet')) with check ((id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists pets_select on moapet.pets;
create policy pets_select on moapet.pets for select to authenticated using ((moapet.is_member(id)) and public.has_service_access('moapet'));
drop policy if exists pets_insert on moapet.pets;
create policy pets_insert on moapet.pets for insert to authenticated with check ((owner_id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists pets_update on moapet.pets;
create policy pets_update on moapet.pets for update to authenticated using ((moapet.is_member(id)) and public.has_service_access('moapet'));
drop policy if exists pets_delete on moapet.pets;
create policy pets_delete on moapet.pets for delete to authenticated using ((owner_id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists state_all on moapet.pet_state;
create policy state_all on moapet.pet_state for all to authenticated using ((moapet.is_member(pet_id)) and public.has_service_access('moapet')) with check ((moapet.is_member(pet_id)) and public.has_service_access('moapet'));
do $$ declare t text; begin
  foreach t in array array['feed_logs','walks','activities','vaccinations','weights','ingredient_scans','care_checks'] loop
    execute format('drop policy if exists %I_select on moapet.%I', t, t);
    execute format('create policy %I_select on moapet.%I for select to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_insert on moapet.%I', t, t);
    execute format('create policy %I_insert on moapet.%I for insert to authenticated with check (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_update on moapet.%I', t, t);
    execute format('create policy %I_update on moapet.%I for update to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_delete on moapet.%I', t, t);
    execute format('create policy %I_delete on moapet.%I for delete to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
  end loop;
end $$;

-- ========== DATASMITH CV (경력 · 전문성 아카이브) ==========
drop policy if exists profile_owner on resume_archive.profile;
create policy profile_owner on resume_archive.profile for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists sections_owner on resume_archive.sections;
create policy sections_owner on resume_archive.sections for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists items_owner on resume_archive.items;
create policy items_owner on resume_archive.items for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists codes_owner on resume_archive.access_codes;
create policy codes_owner on resume_archive.access_codes for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists logs_owner on resume_archive.access_logs;
create policy logs_owner on resume_archive.access_logs for select to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());

-- ========== DATASMITH Asset (개인 자산 · 가치 관리) ==========
drop policy if exists profiles_select_own on livfolio.profiles;
create policy profiles_select_own on livfolio.profiles for select using ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists profiles_update_own on livfolio.profiles;
create policy profiles_update_own on livfolio.profiles for update using ((id = auth.uid()) and public.has_service_access('livfolio')) with check ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists profiles_insert_own on livfolio.profiles;
create policy profiles_insert_own on livfolio.profiles for insert with check ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists workspaces_select on livfolio.workspaces;
create policy workspaces_select on livfolio.workspaces for select using ((owner_id = auth.uid() or livfolio.is_workspace_member(id)) and public.has_service_access('livfolio'));
drop policy if exists workspaces_insert on livfolio.workspaces;
create policy workspaces_insert on livfolio.workspaces for insert with check ((owner_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists prefs_all on livfolio.user_prefs;
create policy prefs_all on livfolio.user_prefs for all using ((user_id = auth.uid()) and public.has_service_access('livfolio')) with check ((user_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists xp_all on livfolio.xp_entries;
create policy xp_all on livfolio.xp_entries for all using ((owner_id = auth.uid()) and public.has_service_access('livfolio')) with check ((owner_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists audit_select_own on livfolio.audit_logs;
create policy audit_select_own on livfolio.audit_logs for select using ((actor_id = auth.uid()) and public.has_service_access('livfolio'));
do $$ declare t text; begin
  foreach t in array array['assets', 'disposals', 'transactions', 'evidence'] loop
    continue when to_regclass('public.'||t) is null; -- 빈 프로젝트(새 설치)에는 옛 public 테이블이 없으므로 건너뜀
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format('create policy %I_select on public.%I for select using (public.has_service_access(''livfolio'') and livfolio.is_workspace_member(workspace_id))', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format('create policy %I_insert on public.%I for insert with check (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format('create policy %I_update on public.%I for update using (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id)) with check (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format('create policy %I_delete on public.%I for delete using (public.has_service_access(''livfolio'') and livfolio.is_workspace_admin(workspace_id))', t, t);
  end loop;
end $$;


-- ============================================================================
-- v2.13.0 통합 — 945-unified-notifications (통합 알림 레이어 + 구매 일자 모름)
-- ============================================================================

-- =====================================================================
-- DATASMITH 945 — 통합 알림 레이어 + 자산 「구매 일자 모름」 (v2.13.0)
-- 사전 조건: 000-master-all-in-one.sql 적용된 프로젝트.
-- 멱등 — 여러 번 실행해도 안전합니다.
-- 기존 테이블·RLS·데이터를 삭제·초기화하지 않습니다 (추가와 치환(create or replace)만).
-- 같은 내용이 000-master-all-in-one.sql 말미에도 통합되어 있습니다.
-- =====================================================================

-- 1) DATASMITH Asset 알림 → DATASMITH 통합 알림 거울(mirror) 트리거 ---------------
-- 토론장 새 글 알림(livfolio.notifications)과 댓글 알림(livfolio.comment_notifications)이
-- 만들어질 때 같은 내용을 public.livera_notifications 에 한 부 더 기록해
-- DATASMITH 홈 · 공통 상단바 · DATASMITH Asset 알림 센터가 모두 같은 데이터를 보게 만듭니다.
create or replace function public.livera_mirror_lf_notif() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
  values (new.user_id, 'livfolio', coalesce(new.type, 'community_post'), new.title, coalesce(new.body, ''),
          '/datasmith-asset/community', false, case when new.read then now() else null end,
          'lf-notif:' || new.id)
  on conflict do nothing;   -- 같은 원본 알림은 두 번 거울에 담지 않습니다
  return new;
end $$;

drop trigger if exists trg_livera_mirror_lf_notif on livfolio.notifications;
create trigger trg_livera_mirror_lf_notif after insert on livfolio.notifications
  for each row execute function public.livera_mirror_lf_notif();

create or replace function public.livera_mirror_lf_comment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
  values (new.recipient_id, 'livfolio', 'comment', '자산 기록에 새 댓글이 달렸습니다.',
          coalesce(new.body_preview, ''), '/datasmith-asset/shared', false, new.read_at,
          'lf-comment:' || new.id)
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists trg_livera_mirror_lf_comment on livfolio.comment_notifications;
create trigger trg_livera_mirror_lf_comment after insert on livfolio.comment_notifications
  for each row execute function public.livera_mirror_lf_comment();

-- 2) 기존 알림 백필 — 이미 쌓인 DATASMITH Asset 알림도 통합 알림에 한 번 반영 ----
-- dedupe_key 조건으로 이미 반영된 행은 다시 만들지 않습니다 (재실행 안전).
insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
select n.user_id, 'livfolio', coalesce(n.type, 'community_post'), n.title, coalesce(n.body, ''),
       '/datasmith-asset/community', false, case when n.read then now() else null end, 'lf-notif:' || n.id
from livfolio.notifications n
where not exists (
  select 1 from public.livera_notifications m
  where m.user_id = n.user_id and m.dedupe_key = 'lf-notif:' || n.id
);

insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
select c.recipient_id, 'livfolio', 'comment', '자산 기록에 새 댓글이 달렸습니다.',
       coalesce(c.body_preview, ''), '/datasmith-asset/shared', false, c.read_at, 'lf-comment:' || c.id
from livfolio.comment_notifications c
where not exists (
  select 1 from public.livera_notifications m
  where m.user_id = c.recipient_id and m.dedupe_key = 'lf-comment:' || c.id
);

-- 3) 방어: 통합 알림 테이블에 「본인 추가」 정책이 없으면 보완 ------------
-- 서비스 알림 푸시 RPC(push_service_notification)가 RLS 아래에서도 동작하도록 합니다.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'livera_notifications' and policyname = 'notif_insert_own'
  ) then
    create policy notif_insert_own on public.livera_notifications
      for insert to authenticated with check (user_id = auth.uid());
  end if;
end $$;

-- 4) 자산 「구매 일자 모름」 상태 컬럼 ------------------------------------
-- 추가만 하는 ALTER — 기존 자산 데이터·쿼리·RLS에 영향이 없습니다.
-- purchase_date 는 그대로 null 로 두고, 상태만 명시합니다.
alter table livfolio.assets add column if not exists purchase_date_unknown boolean not null default false;

-- ================= [955] 이하 내용은 sql/955-fix-integrated-backup.sql 과 동일 =================
-- ============================================================
-- [955] 통합 JSON 백업 수정 — 테이블별 사용자 관계 컬럼을 실제 스키마에 맞춤
--   오류 원인: export_all_my_data 가 livfolio.household_links 를 user_id 로 조회.
--   실제 컬럼은 owner_id / member_id (user_id 없음) → Postgres 42703
--   "column "user_id" does not exist" 로 전체 백업 실패.
--   수정: ① household_links → owner_id 기준
--         ② 테이블별 오류 격리 — 실패 테이블을 명시하고 부분 백업 파일은 만들지 않음
--         ③ 누락됐던 livfolio.asset_transfers 추가
--         ④ DATASMITH OS 데이터(통합 알림·OS 설정)를 os 섹션으로 추가(복원은 import_os_data가 처리)
--   JSON 포맷(app: livera-integrated, version: 1) 유지 — 기존 복원 경로와 호환.
--   여러 번 실행해도 안전합니다.
-- ============================================================
create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  errors jsonb := '[]'::jsonb;
  warnings jsonb := '[]'::jsonb;
  svc_liv jsonb := '{}'::jsonb;
  svc_pet jsonb := '{}'::jsonb;
  svc_res jsonb := '{}'::jsonb;
  svc_os jsonb := '{}'::jsonb;
  cfg record;
  filt text;
  has_col boolean;
  jrows jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  for cfg in select * from (values
    ('livfolio','profiles','livfolio','profiles','id'),
    ('livfolio','user_prefs','livfolio','user_prefs','user_id'),
    ('livfolio','account_sync_state','livfolio','account_sync_state','user_id'),
    ('livfolio','research_usage','livfolio','research_usage','user_id'),
    ('livfolio','workspaces','livfolio','workspaces','owner_id'),
    ('livfolio','workspace_members','livfolio','workspace_members','user_id'),
    ('livfolio','assets','livfolio','assets','owner_id'),
    ('livfolio','disposals','livfolio','disposals','owner_id'),
    ('livfolio','transactions','livfolio','transactions','owner_id'),
    ('livfolio','evidence','livfolio','evidence','owner_id'),
    ('livfolio','xp_entries','livfolio','xp_entries','owner_id'),
    ('livfolio','audit_logs','livfolio','audit_logs','actor_id'),
    ('livfolio','market_samples','livfolio','market_samples','owner_id'),
    ('livfolio','household_invites','livfolio','household_invites','owner_id'),
    ('livfolio','household_links','livfolio','household_links','owner_id'),
    ('livfolio','shared_items','livfolio','shared_items','owner_id'),
    ('livfolio','asset_comments','livfolio','asset_comments','owner_id'),
    ('livfolio','comment_notifications','livfolio','comment_notifications','owner_id'),
    ('livfolio','community_posts','livfolio','community_posts','user_id'),
    ('livfolio','community_replies','livfolio','community_replies','user_id'),
    ('livfolio','notifications','livfolio','notifications','user_id'),
    ('livfolio','asset_transfers','livfolio','asset_transfers','transfer'),
    ('moapet','profiles','moapet','profiles','id'),
    ('moapet','pets','moapet','pets','owner_id'),
    ('moapet','pet_members','moapet','pet_members','user_id'),
    ('moapet','feed_logs','moapet','feed_logs','user_id'),
    ('moapet','walks','moapet','walks','user_id'),
    ('moapet','activities','moapet','activities','user_id'),
    ('moapet','vaccinations','moapet','vaccinations','user_id'),
    ('moapet','weights','moapet','weights','user_id'),
    ('moapet','ingredient_scans','moapet','ingredient_scans','user_id'),
    ('moapet','posts','moapet','posts','author_id'),
    ('moapet','post_answers','moapet','post_answers','author_id'),
    ('moapet','care_checks','moapet','care_checks','user_id'),
    ('moapet','pet_state','moapet','pet_state','pet_owner'),
    ('moapet','user_state','moapet','user_state','user_id'),
    ('resume_archive','profile','resume_archive','profile','owner_or_null'),
    ('resume_archive','sections','resume_archive','sections','owner_or_null'),
    ('resume_archive','items','resume_archive','items','owner_or_null'),
    ('resume_archive','access_codes','resume_archive','access_codes','owner_or_null'),
    ('resume_archive','access_logs','resume_archive','access_logs','owner_or_null'),
    ('resume_archive','info_requests','resume_archive','info_requests','owner_or_null'),
    ('resume_archive','signup_requests','resume_archive','signup_requests','owner_or_null'),
    ('os','notifications','public','livera_notifications','user_id')
  ) as c(svc,sec,sch,tbl,mode) loop

    if not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                   where n.nspname = cfg.sch and c.relname = cfg.tbl) then
      errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'table_not_found');
      continue;
    end if;

    filt := case cfg.mode
      when 'id' then 'id = me'
      when 'user_id' then 'user_id = me'
      when 'owner_id' then 'owner_id = me'
      when 'actor_id' then 'actor_id = me'
      when 'author_id' then 'author_id = me'
      when 'transfer' then '(from_user = me or to_user = me)'
      when 'pet_owner' then 'pet_id in (select id from ' || cfg.sch || '.pets where owner_id = me)'
      else '(owner_id = me or owner_id is null)'
    end;

    has_col := true;
    if cfg.mode <> 'id' then
      select count(*) > 0 into has_col
        from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = cfg.sch and c.relname = cfg.tbl
          and a.attname = case cfg.mode
            when 'user_id' then 'user_id'
            when 'owner_id' then 'owner_id'
            when 'actor_id' then 'actor_id'
            when 'author_id' then 'author_id'
            when 'transfer' then 'from_user'
            when 'pet_owner' then 'pet_id'
            else 'owner_id' end
          and a.attnum > 0 and not a.attisdropped;
      if not has_col then
        if cfg.mode = 'owner_or_null' then
          -- 이력서 테이블에 소유자 컬럼이 없으면 "내 것만" 남길 방법이 없으므로
          -- 다른 사용자 데이터가 새어 나가지 않게 내보내지 않고 기록만 남깁니다.
          warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'note', 'owner_id 컬럼 없음 — 내보내기에서 제외');
          jrows := '[]'::jsonb;
        else
          errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'required_user_column_missing');
          continue;
        end if;
      end if;
    end if;

    if jrows is null then
      begin
        execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from %I.%I where %s) t', cfg.sch, cfg.tbl, filt) into jrows;
      exception when others then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', sqlerrm);
        continue;
      end;
    end if;

    case cfg.svc
      when 'livfolio' then svc_liv := svc_liv || jsonb_build_object(cfg.sec, jrows);
      when 'moapet' then svc_pet := svc_pet || jsonb_build_object(cfg.sec, jrows);
      when 'resume_archive' then svc_res := svc_res || jsonb_build_object(cfg.sec, jrows);
      else svc_os := svc_os || jsonb_build_object(cfg.sec, jrows);
    end case;
    jrows := null;
  end loop;

  if jsonb_array_length(errors) > 0 then
    raise exception '백업하지 못한 데이터가 있습니다 — % (파일은 만들지 않았습니다. 이 메시지를 관리팀에 전해 주십시오)',
      (select string_agg(e->>'table' || ': ' || coalesce(e->>'error',''), ', ') from jsonb_array_elements(errors) e);
  end if;

  svc_os := svc_os || jsonb_build_object('prefs',
    (select jp.prefs from public.livera_user_prefs jp where jp.user_id = me));

  return jsonb_build_object(
    'app', 'livera-integrated',
    'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'livfolio', svc_liv,
    'moapet', svc_pet,
    'resume_archive', svc_res,
    'os', svc_os,
    'meta', jsonb_build_object('warnings', warnings)
  );
end $$;

revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;

-- ================= [960] 이하 내용은 sql/960-variable-fixed-cost.sql 과 동일 =================
-- ============================================================
-- [960] 변동형 고정비 — 고정비 자산에 "금액 방식"과 "월별 금액" 추가
--   · 고정성(발생 주기)과 변동성(금액이 동일한지)을 분리합니다.
--   · 기존 자산은 전부 'same'(매월 동일)로 취급 → 기존 화면·계산 그대로 호환.
--   · monthly_amounts 예: {"01":52000,"02":67000} — 입력 없은 달은 키 자체가 없음.
--   · 데이터 삭제 없음. 여러 번 실행해도 안전합니다.
-- ============================================================
alter table livfolio.assets add column if not exists amount_variability text not null default 'same';
alter table livfolio.assets add column if not exists monthly_amounts jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'assets_amount_variability_chk'
                 and conrelid = 'livfolio.assets'::regclass) then
    alter table livfolio.assets add constraint assets_amount_variability_chk
      check (amount_variability in ('same','variable'));
  end if;
end $$;

comment on column livfolio.assets.amount_variability is '고정비 금액 방식 — same: 매월 동일(정액형), variable: 매월 변동(변동형 고정비)';
comment on column livfolio.assets.monthly_amounts is '변동형 고정비의 월별 금액(원) — 키 01~12, 미입력 달은 키 없음';
-- =====================================================================
-- DATASMITH v2.16.0 — 970-role-based-admin.sql
-- 관리자 판별 이메일 하드코딩 제거 → DB 권한(role) 기반 전환 + 홈페이지 공지 시스템
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 기존 테이블·데이터·인증 구조는 변경하지 않습니다 (추가만 함).
-- · 이메일('itsgibum@gmail.com')은 [6] 초기 시드에서 딱 한 번만 사용됩니다.
--   실행 로직은 전부 role 기반이며, 이메일로 권한을 판단하지 않습니다.
-- =====================================================================

-- [1] 사용자 권한 테이블 -------------------------------------------------
-- role: user(일반) / admin(관리자) / super_admin(최고관리자)
create table if not exists public.user_roles(
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  role       text not null default 'user' check (role in ('user','admin','super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;
grant select on public.user_roles to anon, authenticated;
-- 쓰기 정책은 의도적으로 두지 않음 — 권한 변경은 [5] RPC(livera_grant_role)로만 가능

-- [2] 권한 헬퍼 (security definer — RLS 재귀 방지) ------------------------
create or replace function public.livera_is_super_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'super_admin') $$;

create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;

create or replace function public.livera_my_role()
returns text language sql stable security definer set search_path = public as
$$ select (select ur.role from public.user_roles ur where ur.user_id = auth.uid()) $$;
grant execute on function public.livera_my_role() to anon, authenticated;

-- user_roles 읽기 정책 (헬퍼 함수가 필요하므로 [2] 이후 생성)
drop policy if exists "user_roles read" on public.user_roles;
create policy "user_roles read" on public.user_roles
  for select using (user_id = auth.uid() or public.livera_is_super_admin());

-- [3] 기존 이메일 기반 관리자 함수 전환 -----------------------------------
-- · public.livera_is_admin() : Redeem Code·멤버십 RLS/RPC 전반이 호출 — 본문만 교체하면 전체가 자동 전환
-- · resume_archive.is_admin() : 이력서 스키마 RLS가 호출
create or replace function resume_archive.is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;

-- 이메일 직접 비교 정책/함수 → role 기반으로 교체
drop policy if exists sr_admin on resume_archive.signup_requests;
create policy sr_admin on resume_archive.signup_requests for all to authenticated
  using (resume_archive.is_admin())
  with check (resume_archive.is_admin());

create or replace function resume_archive.revoke_invite(p_id uuid)
returns void language plpgsql security definer set search_path = resume_archive, public as $$
begin
  if not resume_archive.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  update resume_archive.signup_requests
     set status = 'rejected', invite_token = null, used_at = coalesce(used_at, now())
   where id = p_id;
end $$;
grant execute on function resume_archive.revoke_invite(uuid) to authenticated;

-- [4] 홈페이지 공지 (announcements) --------------------------------------
-- · 익명/회원 누구나 "활성" 공지를 읽을 수 있고, 쓰기는 super_admin만 가능(서버 RLS 강제)
create table if not exists public.announcements(
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  message      text not null,
  is_active    boolean not null default true,
  published_at timestamptz,
  created_by   uuid references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists announcements_pub_idx on public.announcements (published_at desc);
alter table public.announcements enable row level security;
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements
  for select using (is_active = true or public.livera_is_super_admin());
drop policy if exists "announcements write" on public.announcements;
create policy "announcements write" on public.announcements
  for insert to authenticated with check (public.livera_is_super_admin());
drop policy if exists "announcements update" on public.announcements;
create policy "announcements update" on public.announcements
  for update to authenticated using (public.livera_is_super_admin()) with check (public.livera_is_super_admin());
drop policy if exists "announcements delete" on public.announcements
;
create policy "announcements delete" on public.announcements
  for delete to authenticated using (public.livera_is_super_admin());

-- [5] 권한 관리 RPC (최고관리자 전용) -------------------------------------
create or replace function public.admin_list_roles()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  return (select coalesce(json_agg(json_build_object('user_id', r.user_id, 'role', r.role, 'email', u.email) order by u.email), '[]'::json)
            from public.user_roles r left join auth.users u on u.id = r.user_id);
end $$;
grant execute on function public.admin_list_roles() to authenticated;

create or replace function public.livera_grant_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  if p_role not in ('user','admin','super_admin') then raise exception 'INVALID_ROLE'; end if;
  if p_user_id = auth.uid() and p_role <> 'super_admin' then
    raise exception 'CANNOT_DEMOTE_SELF';   -- 자기 자신의 최고관리자 권한 실수 제거 방지
  end if;
  insert into public.user_roles(user_id, role) values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role, updated_at = now();
end $$;
grant execute on function public.livera_grant_role(uuid, text) to authenticated;

-- [6] 초기 시드 — 기존 관리자 계정에 super_admin 부여 (이메일은 여기 한 번만) ----
-- · 재실행해도 기존 권한을 덮어쓰지 않습니다(on conflict do nothing).
-- · 이후 권한 변경은 [회원 권한 관리]의 시스템 권한 UI 또는 livera_grant_role RPC로 수행합니다.
insert into public.user_roles(user_id, role)
select id, 'super_admin' from auth.users where lower(email) = 'itsgibum@gmail.com'
on conflict (user_id) do nothing;


-- ================= [972] 이하 내용은 sql/972-integrated-backup-schema-aware.sql 과 동일 =================
-- [972] 통합 JSON 백업 근본 수정 — 실제 스키마 기반(schema-aware) 백업
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
--
--   오류 원인 (라이브 DB 실측으로 확인, 2026-11-07):
--   라이브의 export_all_my_data 가 955 이전 구버전으로 남아 있어
--   user_id 컬럼이 없는 테이블을 user_id 로 조회 → PostgreSQL 42703
--   "column \"user_id\" does not exist" 로 백업 전체 실패.
--
--   라이브 DB 실측 결과 (PostgREST 컬럼 검증):
--   · resume_archive.signup_requests 에는 owner_id 컬럼이 없다
--     (방문자 CV 열람 요청 테이블 — name/email/note/status/invite_token 뿐,
--      사용자 소유 데이터가 아니므로 사용자별 필터 방법이 없다)
--   · livfolio.household_links 는 owner_id / member_id (user_id 없음)
--   · moapet.pet_state 는 pet_id(FK → moapet.pets) 뿐 — pets.owner_id 로 우회 연결
--   · livfolio.asset_transfers 는 from_user / to_user
--   · 그 외 백업 대상 테이블은 아래 설정과 일치
--
--   수정 내용:
--   ① 테이블별 사용자 연결 컬럼을 "설정값"으로 명시 — 모든 테이블에 user_id 가
--      있다고 가정하는 로직을 완전히 제거
--   ② 조회 전에 pg_catalog(pg_class/pg_attribute)로 테이블·컬럼 존재를 선검증
--      → 존재하지 않는 컬럼으로 쿼리를 만드는 일 자체가 없다 (42703 원천 차단)
--   ③ 직접 user_id 가 없어도 FK 로 사용자 데이터를 찾을 수 있는 테이블은
--      관계를 따라 조회 (pet_state → pets.owner_id, asset_transfers → from_user/to_user)
--   ④ 사용자 연결을 확인할 수 없는 테이블은 전체를 내보내지 않고
--      "제외 + 사유 기록"(meta.warnings) — 사용자 데이터 섞여 나가는 것을 금지
--   ⑤ 실패 격리: 핵심 사용자 데이터(자산·반려동물·CV 등) 조회 실패 시에만
--      백업을 중단하고 원인을 명확히 표시. 부가 기록(로그·샘플·알림 등)은
--      제외 + 경고 후 백업 파일을 정상 생성 (부분 성공이 아니라 "핵심은 항상 포함")
--   ⑥ 기존 제외 정책 유지: 홈페이지 공지(announcements)·권한(user_roles)·
--      관리자 권한(livera_admin_grants)·멤버십/리딤 데이터는 이번에도 백업에 넣지 않음
--      → 백업 JSON을 수정해 super_admin 으로 승격하는 경로가 생기지 않음
--   ⑦ JSON 포맷(app: "livera-integrated", version: 1)·파일명 규칙 유지
--      → 기존 복원 경로(import_all_my_data + import_os_data)와 그대로 호환
-- ============================================================

create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  errors jsonb := '[]'::jsonb;
  warnings jsonb := '[]'::jsonb;
  svc_liv jsonb := '{}'::jsonb;
  svc_pet jsonb := '{}'::jsonb;
  svc_res jsonb := '{}'::jsonb;
  svc_os jsonb := '{}'::jsonb;
  cfg record;
  filt text;
  need text[];
  miss_cols text;
  tbl_oid oid;
  jrows jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  -- (서비스, JSON 섹션명, 스키마, 테이블, 사용자 연결 방식, 핵심 여부)
  -- 핵심=true: 이 데이터가 빠지면 백업의 의미가 없는 실사용 데이터 → 실패 시 백업 중단
  -- 핵심=false: 부가 기록·설정·통지 → 실패 시 제외 + 경고 후 백업 정상 생성
  for cfg in select * from (values
    ('livfolio','profiles','livfolio','profiles','id',true),
    ('livfolio','user_prefs','livfolio','user_prefs','user_id',false),
    ('livfolio','account_sync_state','livfolio','account_sync_state','user_id',false),
    ('livfolio','research_usage','livfolio','research_usage','user_id',false),
    ('livfolio','workspaces','livfolio','workspaces','owner_id',true),
    ('livfolio','workspace_members','livfolio','workspace_members','user_id',true),
    ('livfolio','assets','livfolio','assets','owner_id',true),
    ('livfolio','disposals','livfolio','disposals','owner_id',true),
    ('livfolio','transactions','livfolio','transactions','owner_id',true),
    ('livfolio','evidence','livfolio','evidence','owner_id',true),
    ('livfolio','xp_entries','livfolio','xp_entries','owner_id',true),
    ('livfolio','audit_logs','livfolio','audit_logs','actor_id',false),
    ('livfolio','market_samples','livfolio','market_samples','owner_id',false),
    ('livfolio','household_invites','livfolio','household_invites','owner_id',false),
    ('livfolio','household_links','livfolio','household_links','owner_id',false),
    ('livfolio','shared_items','livfolio','shared_items','owner_id',false),
    ('livfolio','asset_comments','livfolio','asset_comments','owner_id',false),
    ('livfolio','comment_notifications','livfolio','comment_notifications','owner_id',false),
    ('livfolio','community_posts','livfolio','community_posts','user_id',true),
    ('livfolio','community_replies','livfolio','community_replies','user_id',true),
    ('livfolio','notifications','livfolio','notifications','user_id',false),
    ('livfolio','asset_transfers','livfolio','asset_transfers','transfer',false),
    ('moapet','profiles','moapet','profiles','id',true),
    ('moapet','pets','moapet','pets','owner_id',true),
    ('moapet','pet_members','moapet','pet_members','user_id',true),
    ('moapet','feed_logs','moapet','feed_logs','user_id',true),
    ('moapet','walks','moapet','walks','user_id',true),
    ('moapet','activities','moapet','activities','user_id',true),
    ('moapet','vaccinations','moapet','vaccinations','user_id',true),
    ('moapet','weights','moapet','weights','user_id',true),
    ('moapet','ingredient_scans','moapet','ingredient_scans','user_id',true),
    ('moapet','posts','moapet','posts','author_id',true),
    ('moapet','post_answers','moapet','post_answers','author_id',true),
    ('moapet','care_checks','moapet','care_checks','user_id',true),
    ('moapet','pet_state','moapet','pet_state','pet_owner',true),
    ('moapet','user_state','moapet','user_state','user_id',false),
    ('resume_archive','profile','resume_archive','profile','owner_or_null',true),
    ('resume_archive','sections','resume_archive','sections','owner_or_null',true),
    ('resume_archive','items','resume_archive','items','owner_or_null',true),
    ('resume_archive','access_codes','resume_archive','access_codes','owner_or_null',true),
    ('resume_archive','access_logs','resume_archive','access_logs','owner_or_null',false),
    ('resume_archive','info_requests','resume_archive','info_requests','owner_or_null',false),
    ('resume_archive','signup_requests','resume_archive','signup_requests','owner_or_null',false),
    ('os','notifications','public','livera_notifications','user_id',false)
  ) as c(svc,sec,sch,tbl,mode,core) loop

    jrows := null;  -- 이전 반복의 값을 재사용하지 않도록 매 반복 초기화

    -- [1] 테이블 존재 선확인
    select c.oid into tbl_oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = cfg.sch and c.relname = cfg.tbl and c.relkind = 'r';
    if tbl_oid is null then
      if cfg.core then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'table_not_found');
      else
        warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'note', '테이블 없음 — 백업에서 제외');
      end if;
      continue;
    end if;

    -- [2] 사용자 연결 컬럼 선확인 — 없는 컬럼으로 쿼리를 만들지 않는다 (42703 원천 차단)
    need := case cfg.mode
      when 'id' then array['id']
      when 'user_id' then array['user_id']
      when 'owner_id' then array['owner_id']
      when 'actor_id' then array['actor_id']
      when 'author_id' then array['author_id']
      when 'transfer' then array['from_user','to_user']
      when 'pet_owner' then array['pet_id']
      else array['owner_id']   -- owner_or_null
    end;
    select string_agg(u.col, ',') into miss_cols
      from unnest(need) as u(col)
     where not exists (select 1 from pg_attribute a
                        where a.attrelid = tbl_oid and a.attname = u.col
                          and a.attnum > 0 and not a.attisdropped);
    if miss_cols is not null then
      if cfg.core then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                    'error', '사용자 연결 컬럼 없음: ' || miss_cols);
        continue;
      end if;
      -- 연결 불명 테이블은 전체를 내보내지 않는다 — 제외 + 사유 기록
      warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                    'note', '사용자 연결 컬럼 없음(' || miss_cols || ') — 백업에서 제외');
      jrows := '[]'::jsonb;
    end if;

    -- [3] 조회 — FK 경유 필터(관계 추적) 포함, 실패는 테이블 단위로 격리
    if jrows is null then
      -- 동적 쿼리(EXECUTE) 안에서는 plpgsql 변수(me)를 볼 수 없으므로
      -- 반드시 $1 파라미터로 바인딩한다 — 그렇지 않으면 "column me does not exist".
      filt := case cfg.mode
        when 'id' then 'id = $1'
        when 'user_id' then 'user_id = $1'
        when 'owner_id' then 'owner_id = $1'
        when 'actor_id' then 'actor_id = $1'
        when 'author_id' then 'author_id = $1'
        when 'transfer' then '(from_user = $1 or to_user = $1)'
        when 'pet_owner' then 'pet_id in (select id from ' || cfg.sch || '.pets where owner_id = $1)'
        else '(owner_id = $1 or owner_id is null)'
      end;
      begin
        execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from %I.%I where %s) t',
                       cfg.sch, cfg.tbl, filt) into jrows using me;
      exception when others then
        if cfg.core then
          errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', sqlerrm);
        else
          warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                       'note', '조회 실패로 제외 — ' || sqlerrm);
        end if;
        continue;
      end;
    end if;

    case cfg.svc
      when 'livfolio' then svc_liv := svc_liv || jsonb_build_object(cfg.sec, jrows);
      when 'moapet' then svc_pet := svc_pet || jsonb_build_object(cfg.sec, jrows);
      when 'resume_archive' then svc_res := svc_res || jsonb_build_object(cfg.sec, jrows);
      else svc_os := svc_os || jsonb_build_object(cfg.sec, jrows);
    end case;
  end loop;

  -- [4] OS 개인화 설정(테마·Dock·즐겨찾기 등) — 실패해도 백업 전체는 살린다
  begin
    svc_os := svc_os || jsonb_build_object('prefs',
      (select jp.prefs from public.livera_user_prefs jp where jp.user_id = me));
  exception when others then
    warnings := warnings || jsonb_build_object('table', 'public.livera_user_prefs',
                 'note', '조회 실패로 제외 — ' || sqlerrm);
  end;

  -- [5] 핵심 데이터 실패 시에만 중단 — 원인(테이블·사유)을 화면에 그대로 보인다
  if jsonb_array_length(errors) > 0 then
    raise exception '백업하지 못한 핵심 데이터가 있습니다 — % (파일은 만들지 않았습니다. 이 메시지를 관리팀에 전해 주십시오)',
      (select string_agg(e->>'table' || ': ' || coalesce(e->>'error',''), ', ') from jsonb_array_elements(errors) e);
  end if;

  return jsonb_build_object(
    'app', 'livera-integrated',
    'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'livfolio', svc_liv,
    'moapet', svc_pet,
    'resume_archive', svc_res,
    'os', svc_os,
    'meta', jsonb_build_object('warnings', warnings)
  );
end $$;

revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;


-- ===================== 973 — 서비스 표시명 통일 =====================
-- =====================================================================
-- 973 — 서버 생성 문구의 서비스 표시명 통일 (DATASMITH)
-- · 목적: 알림 등 서버 함수가 만드는 "표시용 문자열"에 남은 과거 명칭을
--   DATASMITH Asset / DATASMITH Pet / DATASMITH CV 로 교정합니다.
-- · 기존 데이터 변경 없음 — 함수 본문의 표시 문자열만 수정되며,
--   테이블·컬럼·RLS·기존 알림 행은 그대로입니다(백업 JSON의 app 식별자도 무관).
-- · 실행: Supabase SQL Editor에서 1회. 970→971→972 실행 전후 어느 때든 가능.
-- · create or replace 방식이라 재실행해도 안전합니다.
-- =====================================================================
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'DATASMITH Asset' when 'moapet' then 'DATASMITH Pet'
         when 'resume' then 'DATASMITH CV' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, new.service_key, 'entitlement',
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin',
    'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.os_notify_membership_upd() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text; st text;
begin
  if new.tier is not distinct from old.tier and new.status is not distinct from old.status then return new; end if;
  lbl := case new.tier when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'
         when 'elite' then 'Elite' else coalesce(new.tier, '-') end;
  st := case new.status when 'active' then '활성' when 'grandfathered' then '기존 이용자'
        when 'revoked' then '권한 회수' when 'canceled' then '해지' else coalesce(new.status, '-') end;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'membership',
    '멤버십 등급이 ' || lbl || ' (' || st || ') 상태로 변경되었습니다.',
    '계정 페이지에서 상세 내용을 확인할 수 있습니다.', '/account.html', true,
    'mem:' || new.user_id || ':' || coalesce(new.tier, '-') || ':' || coalesce(new.status, '-'))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.os_notify_membership_ins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'welcome', 'DATASMITH에 가입하신 것을 환영합니다.',
    '홈 화면에서 세 개의 서비스를 확인해 보세요.', '/', false, 'welcome:' || new.user_id)
  on conflict do nothing;
  return new;
end $$;

-- 4) 통합 JSON 백업에 OS 데이터(즐겨찾기·알림) 추가 --------------------
-- 원본(000) 로직을 그대로 유지하고 'os' 키만 추가합니다.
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
    'household_links', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_links where user_id = me) t),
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
  out := out || jsonb_build_object('os', jsonb_build_object(
    'prefs', (select prefs from public.livera_user_prefs where user_id = me),
    'notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select id, user_id, svc, notification_type, title, body, href, important, read_at, created_at, dedupe_key from public.livera_notifications where user_id = me) t)
  ));
  return out;
end $$;
revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;

-- 5) 복원 — OS 부분 전용 (기존 import_all_my_data 는 그대로, ID 보존 + 중복 무시)
create or replace function public.import_os_data(p_os jsonb)
returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb; ok int := 0; bad int := 0; skipped int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_os is null then return jsonb_build_object('prefs', false, 'notifications_ok', 0, 'notifications_bad', 0, 'notifications_skipped', 0); end if;
  if (p_os ? 'prefs') and jsonb_typeof(p_os->'prefs') = 'object' then
    insert into public.livera_user_prefs(user_id, prefs) values (me, p_os->'prefs')
    on conflict (user_id) do update set prefs = excluded.prefs, updated_at = now();
  end if;
  if (p_os ? 'notifications') and jsonb_typeof(p_os->'notifications') = 'array' then
    for r in select * from jsonb_array_elements(p_os->'notifications') loop
      begin
        if r->>'title' is null or r->>'title' = '' then skipped := skipped + 1; continue; end if;
        insert into public.livera_notifications(id, user_id, svc, notification_type, title, body, href, important, read_at, created_at, dedupe_key)
        values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, coalesce(nullif(r->>'svc',''), 'os'),
                coalesce(nullif(r->>'notification_type',''), 'event'), r->>'title', coalesce(r->>'body',''),
                coalesce(nullif(r->>'href',''), '/'), coalesce((r->>'important')::boolean, false),
                (r->>'read_at')::timestamptz, coalesce((r->>'created_at')::timestamptz, now()), r->>'dedupe_key')
        on conflict do nothing;   -- 같은 ID·같은 중복 키는 무시 — 복원해도 중복 알림이 생기지 않습니다
        ok := ok + 1;
      exception when others then bad := bad + 1;
      end;
    end loop;
  end if;
  return jsonb_build_object('prefs', (p_os ? 'prefs'), 'notifications_ok', ok, 'notifications_bad', bad, 'notifications_skipped', skipped);
end $$;


-- ============================================================
-- [950] MOAPET 함께 쓰기 — 연결된 공동 보호자가 반려동물 기록을 조회하도록 수정
--   · 데이터(테이블·행)는 전혀 변경하지 않습니다 — 함수 생성만 포함되어 즉시 실행·재실행 안전.
--   · 기존 RLS 정책을 바꾸지 않습니다 — user_state 는 본인 것만, 나머지 테이블은 기존 is_member 기준 유지.
--   · household_owner_state(): 내가 공동 보호자(pet_members)로 연결된 반려동물의
--     주 보호자가 저장한 최신 상태 스냅샷(payload)을 반환합니다. 연결이 없으면 null.
--   · 롤백: drop function moapet.household_owner_state();
-- ============================================================
create or replace function moapet.household_owner_state()
returns jsonb
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _owner uuid;
  _name text;
  _payload jsonb;
  _updated timestamptz;
begin
  if auth.uid() is null then
    return null;
  end if;
  select p.owner_id, coalesce(pr.display_name, '공동 보호자')
    into _owner, _name
    from moapet.pet_members m
    join moapet.pets p on p.id = m.pet_id
    left join moapet.profiles pr on pr.id = p.owner_id
   where m.user_id = auth.uid()
   order by p.created_at asc
   limit 1;
  if _owner is null then
    return null;
  end if;
  select payload, updated_at into _payload, _updated
    from moapet.user_state
   where user_id = _owner
   order by updated_at desc
   limit 1;
  return jsonb_build_object(
    'owner_id', _owner,
    'owner_name', _name,
    'updated_at', _updated,
    'payload', _payload
  );
end $$;

grant execute on function moapet.household_owner_state() to authenticated;


-- ============================================================
-- [통합] 개별 마이그레이션(999 -> 920)을 의존성 순서로 통합한 구간.
--   · 900 은 일회성 데이터 이행이라 여기에 넣지 않음 (sql/900-... 별도 유지).
--   · 이 파일 전체는 여러 번 실행해도 안전(멱등)합니다.
-- ============================================================

-- =====================================================================
-- DATASMITH 통합 멤버십 v3 — Redeem Code + 관리자 직접 권한 부여  (999-membership.sql)
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 주의: 900-migrate는 실행하지 않습니다. 이 파일만 실행하면 됩니다.
-- · 결제 연동 없음 — 유료 멤버십은 Redeem Code 검증으로만 활성화됩니다.
-- · 기존 테이블·RLS·인증 구조는 변경하지 않습니다 (추가만 함).
-- =====================================================================

-- 0) 관리자 판별 (서버·RLS에서 사용 — 프론트 이메일 비교만으로는 부족) --
create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(auth.jwt()->>'email','') = 'itsgibum@gmail.com' $$;

-- 1) 멤버십 (계정당 1행) -------------------------------------------------
create table if not exists public.livera_memberships(
  user_id                uuid primary key references auth.users(id) on delete cascade,
  tier                   text not null default 'free'
                         check (tier in ('free','plus','premium','elite')),
  status                 text not null default 'active'
                         check (status in ('active','grandfathered','canceled','past_due')),
  billing_cycle          text check (billing_cycle in ('month','year')),
  stripe_customer_id     text,
  current_period_end     timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- 2) 서비스 이용 권한 (계정×서비스당 1행) --------------------------------
--    source: 'membership'(코드 활성화) | 'free7'(7일 무료 체험)
--    expires_at: null이면 멤버십이 유지되는 동안 무기한
create table if not exists public.livera_entitlements(
  user_id     uuid not null references auth.users(id) on delete cascade,
  service_key text not null check (service_key in ('livfolio','moapet','resume')),
  source      text not null default 'membership',
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, service_key)
);

-- 3) 7일 무료 혜택 사용 이력 (계정당 1회 보장) ---------------------------
create table if not exists public.livera_free_used(
  user_id  uuid primary key references auth.users(id) on delete cascade,
  used_at  timestamptz not null default now()
);

-- 4) Redeem Code --------------------------------------------------------
create table if not exists public.livera_redeem_codes(
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  tier          text not null check (tier in ('plus','premium','elite')),
  max_uses      int  not null default 1 check (max_uses >= 1),
  used_count    int  not null default 0,
  duration_days int  check (duration_days is null or duration_days >= 1), -- null = 기간 무제한
  expires_at    timestamptz,                                              -- 코드 사용 가능 기한
  status        text not null default 'active' check (status in ('active','revoked')),
  note          text,
  created_by    uuid,
  created_at    timestamptz not null default now()
);

-- 5) 코드 사용 내역 ------------------------------------------------------
create table if not exists public.livera_redeem_uses(
  id        uuid primary key default gen_random_uuid(),
  code_id   uuid not null references public.livera_redeem_codes(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  tier      text not null,
  services  jsonb not null default '[]'::jsonb,
  used_at   timestamptz not null default now()
);

-- 6) RLS ----------------------------------------------------------------
alter table public.livera_memberships   enable row level security;
alter table public.livera_entitlements  enable row level security;
alter table public.livera_free_used     enable row level security;
alter table public.livera_redeem_codes  enable row level security;
alter table public.livera_redeem_uses   enable row level security;

do $$ begin
  drop policy if exists "mship_read_own" on public.livera_memberships;
  create policy "mship_read_own" on public.livera_memberships
    for select using (auth.uid() = user_id);

  drop policy if exists "ent_read_own" on public.livera_entitlements;
  create policy "ent_read_own" on public.livera_entitlements
    for select using (auth.uid() = user_id);

  drop policy if exists "freeu_read_own" on public.livera_free_used;
  create policy "freeu_read_own" on public.livera_free_used
    for select using (auth.uid() = user_id);

  -- 코드·사용내역: 관리자 계정(itsgibum@gmail.com)만 서버에서 접근 허용
  drop policy if exists "codes_admin_all" on public.livera_redeem_codes;
  create policy "codes_admin_all" on public.livera_redeem_codes
    for all using (public.livera_is_admin()) with check (public.livera_is_admin());

  drop policy if exists "uses_admin_read" on public.livera_redeem_uses;
  create policy "uses_admin_read" on public.livera_redeem_uses
    for select using (public.livera_is_admin());
end $$;

-- 7) 기존 계정 그랜드파더 (전체 이용) -----------------------------------
--    ※ 원하시면 이 블록을 빼고 실행한 뒤 각 계정 등급을 직접 지정하세요.
insert into public.livera_memberships(user_id, tier, status)
select id, 'elite', 'grandfathered' from auth.users
where not exists (select 1 from public.livera_memberships m where m.user_id = auth.users.id)
on conflict (user_id) do nothing;

-- 8) RPC : 내 멤버십 / 내 권한 / 접근 가능 여부 -------------------------
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select to_json(m) from public.livera_memberships m where m.user_id = auth.uid();
$$;;

-- ===== [986 포함] 통합 백업 함수 최종본 — 973(옛 정의)보다 나중에 와야 하므로 마스터 맨 끝에 둠 (빈 프로젝트 새 설치 시 「column user_id does not exist」 방지) =====
-- ============================================================
-- [986] 통합 JSON 백업 재수정 — 「column "user_id" does not exist」 재발 해결
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
--
--   오류 원인:
--   973-fix-service-labels.sql 이 export_all_my_data 를 "모든 테이블에 user_id 가 있다고
--   가정하는" 구버전으로 다시 덮어써서, 972 의 schema-aware 버전이 사라졌습니다.
--   (973 은 "970→971→972 실행 전후 어느 때든" 실행 가능하다고 안내되어 있었음)
--
--   수정: 972 의 schema-aware 백업 함수를 최종본으로 다시 적용합니다.
--   · 존재하지 않는 컬럼은 pg_catalog 로 선확인해 쿼리를 만들지 않음 (42703 원천 차단)
--   · 핵심 데이터가 아닌 테이블은 오류 시 제외 + meta.warnings 기록 후 백업 정상 생성
--   · JSON 포맷(app: "livera-integrated", version: 1)·복원 경로 호환 그대로
--   · 이 파일은 973 보다 나중에 실행해야 합니다 (973 에서는 백업 함수 재정의를 제거했습니다)
--   · 데이터·테이블·RLS 변경 없음 (함수 1개 교체)
--
--   확인: 실행 후 계정 화면에서 「통합 JSON 다운로드」 → 오류 없이 파일 생성.
--   SQL Editor 에서는 로그인 세션이 없어 호출 시 not_authenticated 가 나오는 것이 정상입니다.
-- ============================================================

create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  errors jsonb := '[]'::jsonb;
  warnings jsonb := '[]'::jsonb;
  svc_liv jsonb := '{}'::jsonb;
  svc_pet jsonb := '{}'::jsonb;
  svc_res jsonb := '{}'::jsonb;
  svc_os jsonb := '{}'::jsonb;
  cfg record;
  filt text;
  need text[];
  miss_cols text;
  tbl_oid oid;
  jrows jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  -- (서비스, JSON 섹션명, 스키마, 테이블, 사용자 연결 방식, 핵심 여부)
  -- 핵심=true: 이 데이터가 빠지면 백업의 의미가 없는 실사용 데이터 → 실패 시 백업 중단
  -- 핵심=false: 부가 기록·설정·통지 → 실패 시 제외 + 경고 후 백업 정상 생성
  for cfg in select * from (values
    ('livfolio','profiles','livfolio','profiles','id',true),
    ('livfolio','user_prefs','livfolio','user_prefs','user_id',false),
    ('livfolio','account_sync_state','livfolio','account_sync_state','user_id',false),
    ('livfolio','research_usage','livfolio','research_usage','user_id',false),
    ('livfolio','workspaces','livfolio','workspaces','owner_id',true),
    ('livfolio','workspace_members','livfolio','workspace_members','user_id',true),
    ('livfolio','assets','livfolio','assets','owner_id',true),
    ('livfolio','disposals','livfolio','disposals','owner_id',true),
    ('livfolio','transactions','livfolio','transactions','owner_id',true),
    ('livfolio','evidence','livfolio','evidence','owner_id',true),
    ('livfolio','xp_entries','livfolio','xp_entries','owner_id',true),
    ('livfolio','audit_logs','livfolio','audit_logs','actor_id',false),
    ('livfolio','market_samples','livfolio','market_samples','owner_id',false),
    ('livfolio','household_invites','livfolio','household_invites','owner_id',false),
    ('livfolio','household_links','livfolio','household_links','owner_id',false),
    ('livfolio','shared_items','livfolio','shared_items','owner_id',false),
    ('livfolio','asset_comments','livfolio','asset_comments','owner_id',false),
    ('livfolio','comment_notifications','livfolio','comment_notifications','owner_id',false),
    ('livfolio','community_posts','livfolio','community_posts','user_id',true),
    ('livfolio','community_replies','livfolio','community_replies','user_id',true),
    ('livfolio','notifications','livfolio','notifications','user_id',false),
    ('livfolio','asset_transfers','livfolio','asset_transfers','transfer',false),
    ('moapet','profiles','moapet','profiles','id',true),
    ('moapet','pets','moapet','pets','owner_id',true),
    ('moapet','pet_members','moapet','pet_members','user_id',true),
    ('moapet','feed_logs','moapet','feed_logs','user_id',true),
    ('moapet','walks','moapet','walks','user_id',true),
    ('moapet','activities','moapet','activities','user_id',true),
    ('moapet','vaccinations','moapet','vaccinations','user_id',true),
    ('moapet','weights','moapet','weights','user_id',true),
    ('moapet','ingredient_scans','moapet','ingredient_scans','user_id',true),
    ('moapet','posts','moapet','posts','author_id',true),
    ('moapet','post_answers','moapet','post_answers','author_id',true),
    ('moapet','care_checks','moapet','care_checks','user_id',true),
    ('moapet','pet_state','moapet','pet_state','pet_owner',true),
    ('moapet','user_state','moapet','user_state','user_id',false),
    ('resume_archive','profile','resume_archive','profile','owner_or_null',true),
    ('resume_archive','sections','resume_archive','sections','owner_or_null',true),
    ('resume_archive','items','resume_archive','items','owner_or_null',true),
    ('resume_archive','access_codes','resume_archive','access_codes','owner_or_null',true),
    ('resume_archive','access_logs','resume_archive','access_logs','owner_or_null',false),
    ('resume_archive','info_requests','resume_archive','info_requests','owner_or_null',false),
    ('resume_archive','signup_requests','resume_archive','signup_requests','owner_or_null',false),
    ('os','notifications','public','livera_notifications','user_id',false)
  ) as c(svc,sec,sch,tbl,mode,core) loop

    jrows := null;  -- 이전 반복의 값을 재사용하지 않도록 매 반복 초기화

    -- [1] 테이블 존재 선확인
    select c.oid into tbl_oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = cfg.sch and c.relname = cfg.tbl and c.relkind = 'r';
    if tbl_oid is null then
      if cfg.core then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'table_not_found');
      else
        warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'note', '테이블 없음 — 백업에서 제외');
      end if;
      continue;
    end if;

    -- [2] 사용자 연결 컬럼 선확인 — 없는 컬럼으로 쿼리를 만들지 않는다 (42703 원천 차단)
    need := case cfg.mode
      when 'id' then array['id']
      when 'user_id' then array['user_id']
      when 'owner_id' then array['owner_id']
      when 'actor_id' then array['actor_id']
      when 'author_id' then array['author_id']
      when 'transfer' then array['from_user','to_user']
      when 'pet_owner' then array['pet_id']
      else array['owner_id']   -- owner_or_null
    end;
    select string_agg(u.col, ',') into miss_cols
      from unnest(need) as u(col)
     where not exists (select 1 from pg_attribute a
                        where a.attrelid = tbl_oid and a.attname = u.col
                          and a.attnum > 0 and not a.attisdropped);
    if miss_cols is not null then
      if cfg.core then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                    'error', '사용자 연결 컬럼 없음: ' || miss_cols);
        continue;
      end if;
      -- 연결 불명 테이블은 전체를 내보내지 않는다 — 제외 + 사유 기록
      warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                    'note', '사용자 연결 컬럼 없음(' || miss_cols || ') — 백업에서 제외');
      jrows := '[]'::jsonb;
    end if;

    -- [3] 조회 — FK 경유 필터(관계 추적) 포함, 실패는 테이블 단위로 격리
    if jrows is null then
      -- 동적 쿼리(EXECUTE) 안에서는 plpgsql 변수(me)를 볼 수 없으므로
      -- 반드시 $1 파라미터로 바인딩한다 — 그렇지 않으면 "column me does not exist".
      filt := case cfg.mode
        when 'id' then 'id = $1'
        when 'user_id' then 'user_id = $1'
        when 'owner_id' then 'owner_id = $1'
        when 'actor_id' then 'actor_id = $1'
        when 'author_id' then 'author_id = $1'
        when 'transfer' then '(from_user = $1 or to_user = $1)'
        when 'pet_owner' then 'pet_id in (select id from ' || cfg.sch || '.pets where owner_id = $1)'
        else '(owner_id = $1 or owner_id is null)'
      end;
      begin
        execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from %I.%I where %s) t',
                       cfg.sch, cfg.tbl, filt) into jrows using me;
      exception when others then
        if cfg.core then
          errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', sqlerrm);
        else
          warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                       'note', '조회 실패로 제외 — ' || sqlerrm);
        end if;
        continue;
      end;
    end if;

    case cfg.svc
      when 'livfolio' then svc_liv := svc_liv || jsonb_build_object(cfg.sec, jrows);
      when 'moapet' then svc_pet := svc_pet || jsonb_build_object(cfg.sec, jrows);
      when 'resume_archive' then svc_res := svc_res || jsonb_build_object(cfg.sec, jrows);
      else svc_os := svc_os || jsonb_build_object(cfg.sec, jrows);
    end case;
  end loop;

  -- [4] OS 개인화 설정(테마·Dock·즐겨찾기 등) — 실패해도 백업 전체는 살린다
  begin
    svc_os := svc_os || jsonb_build_object('prefs',
      (select jp.prefs from public.livera_user_prefs jp where jp.user_id = me));
  exception when others then
    warnings := warnings || jsonb_build_object('table', 'public.livera_user_prefs',
                 'note', '조회 실패로 제외 — ' || sqlerrm);
  end;

  -- [5] 핵심 데이터 실패 시에만 중단 — 원인(테이블·사유)을 화면에 그대로 보인다
  if jsonb_array_length(errors) > 0 then
    raise exception '백업하지 못한 핵심 데이터가 있습니다 — % (파일은 만들지 않았습니다. 이 메시지를 관리팀에 전해 주십시오)',
      (select string_agg(e->>'table' || ': ' || coalesce(e->>'error',''), ', ') from jsonb_array_elements(errors) e);
  end if;

  return jsonb_build_object(
    'app', 'livera-integrated',
    'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'livfolio', svc_liv,
    'moapet', svc_pet,
    'resume_archive', svc_res,
    'os', svc_os,
    'meta', jsonb_build_object('warnings', warnings)
  );
end $$;

revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;
