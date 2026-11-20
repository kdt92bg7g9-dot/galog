-- 1229 통합 백업을 가입 메일로 받기(2026-11-20 대표 지시 「자동 발급 버튼 — 가입한 메일로 백업 파일」)
-- · 서버 함수 backup-mail(Edge Function)이 로그인한 사람의 토큰으로 이 함수를 불러, 하루 1번인지 확인하고 받을 주소(가입 메일)를 받아 갑니다.
-- · 받는 주소는 요청에서 받지 않고 계정에 등록된 메일만 씁니다(다른 사람에게 보낼 수 없음). 보낸 시각만 남기고, 파일 내용은 저장하지 않습니다.
-- · 기록은 90일 뒤 지우며, 회원 탈퇴 때 계정과 함께 지워집니다(on delete cascade).
-- 되돌리기: 1229-backup-mail-rollback.sql
create table if not exists public.ds_backup_mail_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  sent_at timestamptz not null default now()
);
create index if not exists ds_backup_mail_log_user on public.ds_backup_mail_log(user_id, sent_at desc);
alter table public.ds_backup_mail_log enable row level security;
revoke all on public.ds_backup_mail_log from anon, authenticated;

create or replace function public.ds_backup_mail_claim()
returns json
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare me uuid := auth.uid(); em text; last timestamptz;
begin
  if me is null then raise exception 'AUTH_REQUIRED'; end if;
  select email into em from auth.users where id = me;
  if em is null or em = '' then raise exception 'NO_EMAIL'; end if;
  select max(sent_at) into last from public.ds_backup_mail_log where user_id = me;
  if last is not null and last > now() - interval '24 hours' then
    raise exception 'DAILY_LIMIT' using detail = to_char(last + interval '24 hours', 'YYYY-MM-DD"T"HH24:MI:SSOF');
  end if;
  insert into public.ds_backup_mail_log(user_id) values (me);
  delete from public.ds_backup_mail_log where sent_at < now() - interval '90 days';
  return json_build_object('email', em);
end $$;
revoke all on function public.ds_backup_mail_claim() from public, anon;
grant execute on function public.ds_backup_mail_claim() to authenticated;

-- 보내기에 실패했을 때 방금 남긴 한 줄을 지워 다시 시도할 수 있게 합니다(최근 10분 안의 본인 줄만)
create or replace function public.ds_backup_mail_undo()
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  delete from public.ds_backup_mail_log
   where id = (select id from public.ds_backup_mail_log where user_id = auth.uid() and sent_at > now() - interval '10 minutes' order by sent_at desc limit 1);
end $$;
revoke all on function public.ds_backup_mail_undo() from public, anon;
grant execute on function public.ds_backup_mail_undo() to authenticated;
