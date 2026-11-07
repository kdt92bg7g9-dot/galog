-- =====================================================================
-- ASSETLY 서버 준비 02단계 — 시세와 조회한도
-- 실행 순서: 02 / 8   (202610310001_integrated_release.sql 원본)
-- 무엇을 하나: 중고 시세 기록칸과 하루 조회 한도(지금은 미사용) 추가.
-- 안전: 여러 번 실행해도 됩니다. 기존 기록을 지우지 않습니다.
-- =====================================================================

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
