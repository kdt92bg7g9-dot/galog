-- 1087 되돌리기: 경고 기록·함수 제거, 제한 알림 함수는 1086 상태로 복원.
-- 이미 걸린 이용 제한(사유 malicious_input)과 넓힌 사유 목록은 그대로 둬요(기록을 바꾸지 않기 위해). 풀려면 관리자 화면에서 「풀기」.
begin;
drop function if exists public.ds_guard_admin_strikes();
drop function if exists public.ds_security_report();
drop function if exists public._ds_input_strike_cleanup();
drop function if exists public.ds_input_strike(text, text);
drop table if exists public.ds_input_strikes;
alter table public.ds_guard_config drop column if exists strike_limit;
alter table public.ds_guard_config drop column if exists strike_window_days;
create or replace function public._ds_guard_restrict(p_user uuid, p_reason text, p_detail text, p_ip text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare label text;
begin
  if p_user is null or public.ds_is_super_uid(p_user) then return; end if;
  insert into public.ds_account_restrictions(user_id, reason, detail, ip_hash)
  values (p_user, p_reason, left(p_detail, 300), p_ip)
  on conflict (user_id) do update set reason = excluded.reason, detail = excluded.detail, ip_hash = excluded.ip_hash,
    created_at = now(), lifted_at = null, lifted_by = null, lift_note = null
  where public.ds_account_restrictions.lifted_at is not null;          -- 이미 제한 중이면 그대로
  if not found then return; end if;
  -- 아직 적용하지 않은 자동 발급 코드 중지
  update public.datasmith_redeem_codes c set status = 'revoked', note = coalesce(note, '') || ' · [부정 이용 감시로 중지]'
   where c.bound_user = p_user and c.status = 'active'
     and not exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id);
  label := case p_reason when 'ip_issue_burst' then '같은 IP 에서 자동 발급이 연속으로 요청됨' when 'ip_survey_burst' then '같은 IP 에서 설문이 짧은 시간에 몰림'
                         when 'too_fast' then '사람이 읽을 수 없는 속도로 발급 요청' when 'blocked_ip' then '차단된 IP 에서 다시 요청' else '관리자 제한' end;
  perform public._ds_trial_notify_admins('계정 이용을 제한했어요', format('%s · 사유: %s. 확인 후 서비스 평가 집계 ▸ 부정 이용 감시에서 풀 수 있어요.', public._ds_guard_mask(p_user), label));
end $f$;
revoke all on function public._ds_guard_restrict(uuid, text, text, text) from public, anon, authenticated;
commit;
