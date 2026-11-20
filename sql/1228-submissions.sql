-- 1228 접수 내역(첫 묶음: Android 앱 비공개 테스트 신청) — 2026-11-20 대표 지시.
--   · 로그인한 회원이 신청 화면(/closed-test/)에서 Google 계정 메일 주소를 남기면 여기에 저장됩니다. 신청은 선택이며 화면에서 따로 동의를 받습니다.
--   · 회원은 함수로만 자기 줄을 넣고 · 보고 · 지웁니다(표를 직접 읽거나 쓰지 못함). 운영자는 최고관리자만 목록을 봅니다(admin_submissions_list).
--   · 묶음(category)은 지금 closed_test 하나. 새 묶음을 열 때는 아래 check 와 함수의 허용 목록에 함께 더합니다.
--   · 탈퇴하면 그 회원의 줄도 함께 지워집니다(on delete cascade). 테스트가 끝나면 관리 화면에서 묶음째 지웁니다.
--   · 이미 있는 기록은 바꾸지 않습니다. 재실행 안전. 되돌리기: 1228-submissions-rollback.sql
begin;

create table if not exists public.ds_submissions (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('closed_test')),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null check (length(email) between 5 and 200 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category, user_id)
);
alter table public.ds_submissions enable row level security;
revoke all on public.ds_submissions from anon, authenticated;

-- 신청 · 메일 바꾸기
create or replace function public.ds_submission_add(p_category text, p_email text)
 returns text language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); e text := lower(trim(coalesce(p_email, '')));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_category not in ('closed_test') then raise exception 'INVALID_CATEGORY'; end if;
  if length(e) not between 5 and 200 or e !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'INVALID_EMAIL'; end if;
  insert into public.ds_submissions(category, user_id, email) values (p_category, me, e)
  on conflict (category, user_id) do update set email = excluded.email, consent_at = now(), updated_at = now();
  return 'ok';
end $function$;

-- 내 신청 보기(이미 신청했는지)
create or replace function public.ds_submission_mine(p_category text)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('email', s.email, 'created_at', s.created_at) from public.ds_submissions s
   where s.user_id = auth.uid() and s.category = p_category;
$function$;

-- 신청 취소(동의 철회) — 내 줄을 지웁니다
create or replace function public.ds_submission_cancel(p_category text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.ds_submissions where user_id = auth.uid() and category = p_category;
end $function$;

-- 최고관리자: 묶음별 목록 · 건수
create or replace function public.admin_submissions_list(p_category text)
 returns table(id uuid, category text, email text, account_email text, created_at timestamptz, updated_at timestamptz)
 language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return query select s.id, s.category, s.email, u.email::text, s.created_at, s.updated_at
    from public.ds_submissions s left join auth.users u on u.id = s.user_id
   where p_category is null or s.category = p_category order by s.created_at;
end $function$;

create or replace function public.admin_submissions_counts()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return coalesce((select jsonb_object_agg(category, n) from (select category, count(*) n from public.ds_submissions group by category) x), '{}'::jsonb);
end $function$;

-- 최고관리자: 묶음째 지우기(테스트가 끝난 뒤 — 화면에서 두 번 확인)
create or replace function public.admin_submissions_clear(p_category text)
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare n integer;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_category not in ('closed_test') then raise exception 'INVALID_CATEGORY'; end if;
  delete from public.ds_submissions where category = p_category; get diagnostics n = row_count; return n;
end $function$;

revoke all on function public.ds_submission_add(text, text), public.ds_submission_mine(text), public.ds_submission_cancel(text),
  public.admin_submissions_list(text), public.admin_submissions_counts(), public.admin_submissions_clear(text) from public, anon;
grant execute on function public.ds_submission_add(text, text), public.ds_submission_mine(text), public.ds_submission_cancel(text),
  public.admin_submissions_list(text), public.admin_submissions_counts(), public.admin_submissions_clear(text) to authenticated;

commit;
