-- 1113 CV: 이력서를 메일로 보내기 — 발송 기록 표 + 발송 전 확인 함수
-- · 받는 사람 주소·메일 내용은 저장하지 않습니다(몇 명에게 보냈는지, PDF·보기 코드 포함 여부만 남깁니다).
-- · 한 번에 10명, 하루(24시간) 30명까지. 이용 제한 계정·CV 이용 권한이 없는 계정은 보낼 수 없습니다.
-- · 이용자 데이터를 바꾸거나 지우지 않습니다(새 표·새 함수만 추가). 되돌리기: 1113-cv-mail-rollback.sql
create table if not exists datasmith_cv.mail_log (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  n_to integer not null check (n_to between 1 and 10),
  with_pdf boolean not null default false,
  code text,
  created_at timestamptz not null default now()
);
create index if not exists mail_log_owner_idx on datasmith_cv.mail_log (owner_id, created_at desc);
alter table datasmith_cv.mail_log enable row level security;
drop policy if exists mail_log_owner_read on datasmith_cv.mail_log;
create policy mail_log_owner_read on datasmith_cv.mail_log for select to authenticated using (owner_id = auth.uid());
revoke all on datasmith_cv.mail_log from anon, authenticated;
grant select on datasmith_cv.mail_log to authenticated;

create or replace function datasmith_cv.cv_mail_begin(p_n integer, p_code text default null, p_pdf boolean default false)
returns jsonb language plpgsql security definer set search_path to 'datasmith_cv', 'public' as $fn$
declare v_uid uuid := auth.uid(); v_used integer; v_name text; v_role text; v_email text; v_code text := nullif(btrim(coalesce(p_code, '')), ''); v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.has_service_access('cv') then raise exception 'NO_ACCESS'; end if;
  if public.ds_is_restricted(v_uid) then raise exception 'RESTRICTED'; end if;
  if p_n is null or p_n < 1 or p_n > 10 then raise exception 'MAIL_TOO_MANY'; end if;
  if v_code is null and not coalesce(p_pdf, false) then raise exception 'MAIL_NOTHING'; end if;
  select coalesce(sum(n_to), 0) into v_used from datasmith_cv.mail_log where owner_id = v_uid and created_at > now() - interval '24 hours';
  if v_used + p_n > 30 then raise exception 'MAIL_DAILY_LIMIT'; end if;
  if v_code is not null then
    perform 1 from datasmith_cv.access_codes where owner_id = v_uid and code = v_code and coalesce(revoked, false) = false and (expires_at is null or expires_at > now());
    if not found then raise exception 'CODE_INVALID'; end if;
  end if;
  select nullif(btrim(full_name), ''), nullif(btrim(role), '') into v_name, v_role from datasmith_cv.profile where owner_id = v_uid limit 1;
  if v_name is null then raise exception 'NO_PROFILE'; end if;
  select email into v_email from auth.users where id = v_uid;
  insert into datasmith_cv.mail_log (owner_id, n_to, with_pdf, code) values (v_uid, p_n, coalesce(p_pdf, false), v_code) returning id into v_id;
  return jsonb_build_object('id', v_id, 'name', v_name, 'role', v_role, 'reply_to', v_email, 'code', v_code, 'left', 30 - v_used - p_n);
end $fn$;
revoke all on function datasmith_cv.cv_mail_begin(integer, text, boolean) from public, anon;
grant execute on function datasmith_cv.cv_mail_begin(integer, text, boolean) to authenticated;
