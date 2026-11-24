-- 1246 · 가입 막을 이메일 목록(2026-11-24 대표 지시 「잘못 가입하는 메일을 막아 줘」)
-- ✔ 운영 적용 2026-11-24(대표 「1246 실행해」). 잘못 가입된 계정 1개는 탈퇴 기록 없이 삭제, 막을 메일 2개는 운영 표에만 넣음.
-- 하는 일: public.ds_signup_blocklist 에 적힌 이메일로는 새 계정을 만들거나 이메일을 바꿀 수 없게 합니다(구글 · 이메일 가입 모두).
--          목록에 넣을 이메일은 이 파일에 적지 않습니다(저장소가 공개라서) — 운영에서 insert 로만 넣습니다.
-- 화면: 구글 가입이 막히면 로그인 화면의 「새 계정 만들기를 거절했습니다」 안내가 그대로 뜹니다.
-- 되돌리기: 1246-signup-blocklist-rollback.sql
create table if not exists public.ds_signup_blocklist (
  email text primary key check (email = lower(email)),
  note text,
  at timestamptz not null default now()
);
alter table public.ds_signup_blocklist enable row level security;
revoke all on public.ds_signup_blocklist from anon, authenticated;

create or replace function public.ds_signup_blocklist_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and exists (select 1 from public.ds_signup_blocklist b where b.email = lower(new.email)) then
    raise exception 'SIGNUP_BLOCKED';
  end if;
  return new;
end $$;
revoke execute on function public.ds_signup_blocklist_guard() from public, anon, authenticated;

drop trigger if exists ds_signup_blocklist_guard on auth.users;
create trigger ds_signup_blocklist_guard
  before insert or update of email on auth.users
  for each row execute function public.ds_signup_blocklist_guard();
