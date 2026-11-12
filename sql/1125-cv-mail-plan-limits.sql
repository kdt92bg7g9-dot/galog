-- 1125 CV 이력서 메일: 플랜별 하루 전송 인원 + 크레딧으로 더 보내기 (2026-11-12 대표 결정)
-- · 하루(최근 24시간) 전송 인원: 입문·견습·Business 30명(지금과 같음) · 숙련 50 · 달인 100 · 명장 200 · 장인 300. 줄어드는 플랜은 없습니다.
-- · 하루 인원을 다 쓴 뒤에는, 이용자가 직접 「크레딧으로 보내기」를 고른 경우에만 넘는 인원 1명당 100 크레딧을 씁니다(한 번에 10명 제한은 그대로).
-- · 이용자 데이터를 지우거나 바꾸지 않습니다(크레딧 차감은 장부에 − 줄을 더하는 방식). 재실행 안전. 되돌리기: sql/1125-cv-mail-plan-limits-rollback.sql
alter table public.ds_credit_ledger drop constraint if exists ds_credit_ledger_kind_check;
alter table public.ds_credit_ledger add constraint ds_credit_ledger_kind_check check (kind = any (array['earn_streak','admin_grant','admin_revoke','admin_adjust','spend_cv_mail']));

create table if not exists datasmith_cv.mail_credit_ok (owner_id uuid primary key references auth.users(id) on delete cascade, until timestamptz not null);
alter table datasmith_cv.mail_credit_ok enable row level security;
revoke all on datasmith_cv.mail_credit_ok from public, anon, authenticated;

create or replace function datasmith_cv.cv_mail_day_limit(p_uid uuid)
returns integer language sql stable security definer set search_path to 'public' as $fn$
  select coalesce((select case m.tier when 'premium' then 50 when 'elite' then 100 when 'master' then 200 when 'super' then 300 else 30 end
                     from public.datasmith_memberships m where m.user_id = p_uid and m.status in ('active', 'grandfathered')), 30)
$fn$;
revoke all on function datasmith_cv.cv_mail_day_limit(uuid) from public, anon, authenticated;

-- 화면용: 오늘 남은 인원·크레딧 잔액·1명당 크레딧
create or replace function datasmith_cv.cv_mail_quota()
returns jsonb language plpgsql stable security definer set search_path to 'datasmith_cv', 'public' as $fn$
declare v_uid uuid := auth.uid(); v_used integer; v_lim integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select coalesce(sum(n_to), 0) into v_used from datasmith_cv.mail_log where owner_id = v_uid and created_at > now() - interval '24 hours';
  v_lim := datasmith_cv.cv_mail_day_limit(v_uid);
  return jsonb_build_object('limit', v_lim, 'used', v_used, 'left', greatest(0, v_lim - v_used), 'credit', public.ds_credit_bal(v_uid), 'cost', 100);
end $fn$;
revoke all on function datasmith_cv.cv_mail_quota() from public, anon;
grant execute on function datasmith_cv.cv_mail_quota() to authenticated;

-- 이용자가 「크레딧으로 보내기」를 눌렀을 때만: 3분 동안 크레딧 사용을 허락해 둡니다
create or replace function datasmith_cv.cv_mail_allow_credit()
returns void language plpgsql security definer set search_path to 'datasmith_cv', 'public' as $fn$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  insert into datasmith_cv.mail_credit_ok(owner_id, until) values (auth.uid(), now() + interval '3 minutes')
  on conflict (owner_id) do update set until = excluded.until;
end $fn$;
revoke all on function datasmith_cv.cv_mail_allow_credit() from public, anon;
grant execute on function datasmith_cv.cv_mail_allow_credit() to authenticated;

create or replace function datasmith_cv.cv_mail_begin(p_n integer, p_code text default null, p_pdf boolean default false)
returns jsonb language plpgsql security definer set search_path to 'datasmith_cv', 'public' as $fn$
declare v_uid uuid := auth.uid(); v_used integer; v_name text; v_role text; v_email text; v_code text := nullif(btrim(coalesce(p_code, '')), ''); v_id uuid;
  v_lim integer; v_over integer; v_cost integer := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.has_service_access('cv') then raise exception 'NO_ACCESS'; end if;
  if public.ds_is_restricted(v_uid) then raise exception 'RESTRICTED'; end if;
  if p_n is null or p_n < 1 or p_n > 10 then raise exception 'MAIL_TOO_MANY'; end if;
  if v_code is null and not coalesce(p_pdf, false) then raise exception 'MAIL_NOTHING'; end if;
  select coalesce(sum(n_to), 0) into v_used from datasmith_cv.mail_log where owner_id = v_uid and created_at > now() - interval '24 hours';
  v_lim := datasmith_cv.cv_mail_day_limit(v_uid);
  v_over := least(p_n, greatest(0, v_used + p_n - v_lim));
  if v_over > 0 then
    if not exists (select 1 from datasmith_cv.mail_credit_ok where owner_id = v_uid and until > now()) then raise exception 'MAIL_DAILY_LIMIT'; end if;
    v_cost := v_over * 100;
    if public.ds_credit_bal(v_uid) < v_cost then raise exception 'MAIL_DAILY_LIMIT'; end if;
  end if;
  if v_code is not null then
    perform 1 from datasmith_cv.access_codes where owner_id = v_uid and code = v_code and coalesce(revoked, false) = false and (expires_at is null or expires_at > now());
    if not found then raise exception 'CODE_INVALID'; end if;
  end if;
  select nullif(btrim(full_name), ''), nullif(btrim(role), '') into v_name, v_role from datasmith_cv.profile where owner_id = v_uid limit 1;
  if v_name is null then raise exception 'NO_PROFILE'; end if;
  select email into v_email from auth.users where id = v_uid;
  insert into datasmith_cv.mail_log (owner_id, n_to, with_pdf, code) values (v_uid, p_n, coalesce(p_pdf, false), v_code) returning id into v_id;
  if v_cost > 0 then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by) values (v_uid, -v_cost, 'spend_cv_mail', 'CV 이력서 메일 ' || v_over || '명 추가 전송', v_uid);
    update datasmith_cv.mail_credit_ok set until = now() - interval '1 second' where owner_id = v_uid;   -- 허락은 한 번만 쓰임(줄을 지우지 않고 기한을 끝냄)
  end if;
  return jsonb_build_object('id', v_id, 'name', v_name, 'role', v_role, 'reply_to', v_email, 'code', v_code, 'left', greatest(0, v_lim - v_used - p_n), 'credit_used', v_cost);
end $fn$;
revoke all on function datasmith_cv.cv_mail_begin(integer, text, boolean) from public, anon;
grant execute on function datasmith_cv.cv_mail_begin(integer, text, boolean) to authenticated;
select '1125 ok' as ok;
