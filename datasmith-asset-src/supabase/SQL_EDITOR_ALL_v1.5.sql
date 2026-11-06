-- =====================================================================
-- ASSETLY v1.1 · Supabase 초기 스키마 + RLS(행 단위 접근 제어)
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
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1. profiles (가입하면 자동 1줄)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. 워크스페이스 (개인 / 가정 / 기업)
--    id 를 text 로 두는 이유: 앱이 기기에서 만든 id 를 그대로 쓰기 때문에
--    기기 저장 → 서버 이전 때 id 를 바꾸지 않아도 됩니다.
-- ---------------------------------------------------------------------
create table if not exists public.workspaces (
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

create table if not exists public.workspace_members (
  workspace_id text not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- "이 사람이 이 공간의 구성원인가"를 확인하는 함수.
-- security definer 로 두어야 workspace_members 의 RLS 에 막히지 않습니다.
create or replace function public.is_workspace_member(ws text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid()
  );
$$;

create or replace function public.can_write_workspace(ws text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid()
      and m.role in ('owner', 'admin', 'member')
  );
$$;

create or replace function public.is_workspace_admin(ws text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid()
      and m.role in ('owner', 'admin')
  );
$$;

-- ---------------------------------------------------------------------
-- 3. 자산
-- ---------------------------------------------------------------------
create table if not exists public.assets (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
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
  parent_asset_id text references public.assets(id) on delete set null,
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz
);

create index if not exists assets_ws_idx on public.assets (workspace_id) where deleted_at is null;
create index if not exists assets_owner_idx on public.assets (owner_id);

drop trigger if exists assets_touch on public.assets;
create trigger assets_touch before update on public.assets
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. 처분 기록 (진행 과정)
--    금액은 방향이 4가지라 컬럼을 나누지 않고 money jsonb 로 둡니다.
--    수정 이력도 edit_history jsonb 로 남깁니다.
-- ---------------------------------------------------------------------
create table if not exists public.disposals (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  asset_id text references public.assets(id) on delete cascade,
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

create index if not exists disposals_ws_idx on public.disposals (workspace_id) where deleted_at is null;
create index if not exists disposals_asset_idx on public.disposals (asset_id);

drop trigger if exists disposals_touch on public.disposals;
create trigger disposals_touch before update on public.disposals
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 5. 거래 기록 (돈의 결과) — 대시보드 합계는 이 표만 봅니다
-- ---------------------------------------------------------------------
create table if not exists public.transactions (
  id text primary key,
  disposal_id text references public.disposals(id) on delete cascade,
  asset_id text references public.assets(id) on delete set null,
  workspace_id text not null references public.workspaces(id) on delete cascade,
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
  on public.transactions (disposal_id) where disposal_id is not null;
create index if not exists transactions_ws_idx on public.transactions (workspace_id);

-- ---------------------------------------------------------------------
-- 6. 증빙 사진 (사진 자체는 Storage 의 evidence 버킷에, 정보만 여기에)
-- ---------------------------------------------------------------------
create table if not exists public.evidence (
  id text primary key,
  disposal_id text references public.disposals(id) on delete cascade,
  asset_id text references public.assets(id) on delete set null,
  workspace_id text not null references public.workspaces(id) on delete cascade,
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

create index if not exists evidence_disposal_idx on public.evidence (disposal_id);

-- ---------------------------------------------------------------------
-- 7. 사용자 설정 · 경험치
-- ---------------------------------------------------------------------
create table if not exists public.user_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  primary_mode text not null default 'light',
  secondary_modes text[] not null default '{}',
  notifications_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.xp_entries (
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
create table if not exists public.audit_logs (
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
alter table public.profiles          enable row level security;
alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;
alter table public.assets            enable row level security;
alter table public.disposals         enable row level security;
alter table public.transactions      enable row level security;
alter table public.evidence          enable row level security;
alter table public.user_prefs        enable row level security;
alter table public.xp_entries        enable row level security;
alter table public.audit_logs        enable row level security;

-- profiles: 내 것만 읽고 고친다
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select using (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert with check (id = auth.uid());

-- workspaces: 내가 만든 것 + 내가 구성원인 것만 보인다
drop policy if exists workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces for select
  using (owner_id = auth.uid() or public.is_workspace_member(id));
drop policy if exists workspaces_insert on public.workspaces;
create policy workspaces_insert on public.workspaces for insert with check (owner_id = auth.uid());
drop policy if exists workspaces_update on public.workspaces;
create policy workspaces_update on public.workspaces for update
  using (public.is_workspace_admin(id)) with check (public.is_workspace_admin(id));
drop policy if exists workspaces_delete on public.workspaces;
create policy workspaces_delete on public.workspaces for delete using (owner_id = auth.uid());

-- workspace_members: 같은 공간 구성원끼리만 보인다. 추가·삭제는 관리자만.
drop policy if exists members_select on public.workspace_members;
create policy members_select on public.workspace_members for select
  using (user_id = auth.uid() or public.is_workspace_member(workspace_id));
drop policy if exists members_insert on public.workspace_members;
create policy members_insert on public.workspace_members for insert
  with check (
    -- 공간을 처음 만들 때 본인을 owner 로 넣는 경우 + 관리자가 남을 추가하는 경우
    (user_id = auth.uid() and role = 'owner' and exists (
      select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()
    ))
    or public.is_workspace_admin(workspace_id)
  );
drop policy if exists members_update on public.workspace_members;
create policy members_update on public.workspace_members for update
  using (public.is_workspace_admin(workspace_id)) with check (public.is_workspace_admin(workspace_id));
drop policy if exists members_delete on public.workspace_members;
create policy members_delete on public.workspace_members for delete
  using (public.is_workspace_admin(workspace_id) or user_id = auth.uid());

-- 자산 · 처분 · 거래 · 증빙: 공간 구성원은 읽기, 쓰기는 관리자·구성원만
do $$
declare t text;
begin
  foreach t in array array['assets', 'disposals', 'transactions', 'evidence'] loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format(
      'create policy %I_select on public.%I for select using (public.is_workspace_member(workspace_id))', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format(
      'create policy %I_insert on public.%I for insert with check (public.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format(
      'create policy %I_update on public.%I for update using (public.can_write_workspace(workspace_id)) with check (public.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format(
      'create policy %I_delete on public.%I for delete using (public.is_workspace_admin(workspace_id))', t, t);
  end loop;
end $$;

-- user_prefs / xp_entries: 본인 것만
drop policy if exists prefs_all on public.user_prefs;
create policy prefs_all on public.user_prefs for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists xp_all on public.xp_entries;
create policy xp_all on public.xp_entries for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- audit_logs: 본인 행동 기록만 볼 수 있고, 앱에서 직접 쓰지 않습니다(서버 함수 전용)
drop policy if exists audit_select_own on public.audit_logs;
create policy audit_select_own on public.audit_logs for select using (actor_id = auth.uid());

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
create table if not exists public.market_samples (
  id text primary key,
  asset_id text not null references public.assets(id) on delete cascade,
  workspace_id text not null references public.workspaces(id) on delete cascade,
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

alter table public.market_samples enable row level security;

drop policy if exists "market_samples_select_member" on public.market_samples;
create policy "market_samples_select_member" on public.market_samples
  for select using (public.is_workspace_member(workspace_id));
drop policy if exists "market_samples_write_member" on public.market_samples;
create policy "market_samples_write_member" on public.market_samples
  for all using (public.can_write_workspace(workspace_id)) with check (public.can_write_workspace(workspace_id));

-- ASSETLY v1.5 추가 설정. 기존 행은 삭제하지 않습니다.
begin;

create table if not exists public.market_samples (
  id text primary key,
  asset_id text not null references public.assets(id) on delete cascade,
  workspace_id text not null references public.workspaces(id) on delete cascade,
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

alter table public.market_samples enable row level security;

drop policy if exists "market_samples_select_member" on public.market_samples;
create policy "market_samples_select_member" on public.market_samples
  for select using (public.is_workspace_member(workspace_id));
drop policy if exists "market_samples_write_member" on public.market_samples;
create policy "market_samples_write_member" on public.market_samples
  for all using (public.can_write_workspace(workspace_id)) with check (public.can_write_workspace(workspace_id));

-- 이미 표를 만든 뒤 판매 글 항목을 추가할 때만 실행하세요.
-- (새로 설치하는 경우 202610300001_init.sql 에 이미 들어 있어 필요 없습니다.)
alter table public.disposals add column if not exists purchase_channel text;
alter table public.disposals add column if not exists owner_stage text;
alter table public.disposals add column if not exists includes text;
alter table public.disposals add column if not exists place text;
alter table public.disposals add column if not exists trade_method text;
alter table public.disposals add column if not exists delivery_note text;

alter table public.assets add column if not exists is_package boolean not null default false;
alter table public.assets add column if not exists parent_asset_id text references public.assets(id) on delete set null;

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
drop policy if exists workspaces_insert on public.workspaces;
create policy workspaces_insert on public.workspaces for insert to authenticated
with check(owner_id=auth.uid() and type='personal');
-- 기존 공유 공간도 이 출시판에서는 본인 소유만 접근하도록 좁힙니다.
create or replace function public.is_workspace_member(ws text)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.workspaces where id=ws and owner_id=auth.uid());
$$;
create or replace function public.can_write_workspace(ws text)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.workspaces where id=ws and owner_id=auth.uid());
$$;
create or replace function public.is_workspace_admin(ws text)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.workspaces where id=ws and owner_id=auth.uid());
$$;

create table if not exists public.research_usage (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null default current_date, used int not null default 0,
 primary key(user_id,day)
);
alter table public.research_usage enable row level security;
drop policy if exists research_usage_own on public.research_usage;
create policy research_usage_own on public.research_usage for select to authenticated using(user_id=auth.uid());
create or replace function public.consume_research_quota()
returns boolean language plpgsql security definer set search_path=public as $$
declare n int;
begin
 if auth.uid() is null then return false; end if;
 insert into public.research_usage(user_id,day,used) values(auth.uid(),current_date,1)
 on conflict(user_id,day) do update set used=research_usage.used+1 where research_usage.used<20
 returning used into n;
 return n is not null;
end; $$;
revoke all on function public.consume_research_quota() from public;
grant execute on function public.consume_research_quota() to authenticated;

commit;
