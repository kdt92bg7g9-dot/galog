-- ============================================================
-- [1180] 서비스 골라 쓰기(Plan-As-You-Go) (2026-11-16 대표 지시, 스테이징 먼저)
--   · 등급 이름(입문·견습·숙련·달인·명장) 대신 「쓸 서비스를 골라 쓰기」. 화면에는 등급 이름을 보이지 않고 「서비스 n개」만 씁니다.
--     서버 안의 등급 값(plus·premium·elite·master)은 그대로 두고 화면에서만 감춥니다(지금 이용자의 권한은 그대로).
--   · Business 도 다른 서비스와 똑같이 고르는 목록에 들어갑니다(datasmith_services.counted = true).
--     → 7일 체험에 Business 도 포함, 「모든 서비스」(master)도 Business 포함.
--   · 이용 코드에 서비스 개수(svc_count)를 적습니다. 체험 종료 자동 발급은 서비스 2개까지(ds_trial_config.max_pick = 2), 3개 이상은 팀 확인 요청.
--   · 이미 만든 코드는 지금 개수 규칙(tier_slots)을 svc_count 에 적어 두어, Business 를 목록에 넣은 뒤에도 같은 개수로 쓰입니다.
--   · 이용자 기록은 바꾸거나 지우지 않습니다(새 칸 2개·설정 값·함수 교체). 재실행 안전. 되돌리기: 1180-plan-as-you-go-rollback.sql
-- ============================================================
/* ⓪ 되돌리기용: 바꾸기 전 함수 원본을 표에 보관(처음 한 번만) */
create table if not exists public.backup_1180_fn (name text primary key, def text not null, saved_at timestamptz not null default now());
alter table public.backup_1180_fn enable row level security;
revoke all on public.backup_1180_fn from anon, authenticated;
insert into public.backup_1180_fn(name, def)
select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_functiondef(p.oid)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('has_service_access','redeem_code','_ds_trial_issued_json','_ds_trial_rec','tier_info','ds_trial_issue_code','ds_trial_review_decide','admin_create_code')
on conflict (name) do nothing;

alter table public.datasmith_redeem_codes add column if not exists svc_count int check (svc_count is null or svc_count between 1 and 20);
alter table public.ds_trial_config add column if not exists max_pick int not null default 2 check (max_pick between 1 and 20);

/* ① 이미 만든 개수형 코드: Business 를 넣기 전 개수 그대로 적어 둠(한 번만) */
update public.datasmith_redeem_codes set svc_count = public.tier_slots(tier)
 where svc_count is null and tier in ('plus', 'premium', 'elite')
   and not exists (select 1 from public.datasmith_services where key = 'business' and counted);

/* ② Business 를 고르는 목록에 */
update public.datasmith_services set counted = true, sort = 60 where key = 'business' and not counted;

/* ③ 모든 서비스(master)는 Business 도 포함 */
create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable set search_path to 'public' as $function$
declare m public.datasmith_memberships%rowtype;
begin
  p_service := public.ds_svc_norm(p_service);
  if not exists (select 1 from public.datasmith_services where key = p_service and active) then return false; end if;
  select * into m from public.datasmith_memberships where user_id = auth.uid();
  if found and m.status in ('active','grandfathered') then
    if m.tier in ('super', 'master') then return true; end if;
  end if;
  return exists (
    select 1 from public.datasmith_entitlements e
    where e.user_id = auth.uid() and e.service_key = p_service and (e.expires_at is null or e.expires_at > now())
  );
end $function$;

/* 서비스 개수 → 서버 안 등급 값(화면에는 보이지 않음) */
create or replace function public._ds_pick_tier(p_n int) returns text
language sql stable set search_path = public, pg_temp as $$
  select public._ds_trial_tier_for(p_n)
$$;

/* ④ 코드 적용: 코드에 적힌 개수(svc_count)만큼 고름 */
create or replace function public.redeem_code(p_code text, p_services text[])
returns json language plpgsql security definer set search_path to 'public' as $function$
declare
  uid uuid := auth.uid(); c public.datasmith_redeem_codes%rowtype; svc text[] := '{}'; s text; exp timestamptz; need int; have int;
  allsvc text[] := public.counted_services();
begin
  p_services := public.ds_svc_norm_arr(p_services);
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_code is null or length(btrim(p_code)) < 8 then raise exception 'CODE_INVALID'; end if;
  select * into c from public.datasmith_redeem_codes where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'CODE_INVALID'; end if;
  if c.status <> 'active' then raise exception 'CODE_INVALID'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'CODE_EXPIRED'; end if;
  if c.used_count >= c.max_uses then raise exception 'CODE_USED_UP'; end if;
  if c.bound_user is not null and c.bound_user <> uid then raise exception 'CODE_BOUND_OTHER'; end if;
  if exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id and u.user_id = uid) then raise exception 'CODE_ALREADY_USED'; end if;

  if c.tier = 'master' then
    svc := allsvc;
  elsif c.tier = 'business' then
    svc := array['business'];
  else
    need := coalesce(c.svc_count, public.tier_slots(c.tier));
    if p_services is null then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
    foreach s in array p_services loop
      if not (s = any(allsvc)) then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
    have := coalesce(array_length(svc, 1), 0);
    if have <> need then raise exception 'SERVICE_COUNT_%', need; end if;
  end if;

  update public.datasmith_redeem_codes set used_count = used_count + 1 where id = c.id;
  insert into public.datasmith_redeem_uses(code_id, user_id, tier, services) values (c.id, uid, c.tier, to_json(svc));
  exp := case when c.duration_days is null then null else now() + make_interval(days => c.duration_days) end;
  foreach s in array svc loop
    insert into public.datasmith_entitlements(user_id, service_key, source, expires_at)
    values (uid, s, 'membership', exp)
    on conflict (user_id, service_key) do update
      set source = 'membership',
          expires_at = case when public.datasmith_entitlements.expires_at is null then null when exp is null then null
                            else greatest(public.datasmith_entitlements.expires_at, exp) end;
  end loop;
  insert into public.datasmith_memberships(user_id, tier, status) values (uid, c.tier, 'active')
  on conflict (user_id) do update
    set tier = case
          when public.datasmith_memberships.tier = 'super' then 'super'
          when public.datasmith_memberships.status = 'grandfathered' and public.datasmith_memberships.tier <> 'master' and excluded.tier = 'master' then 'master'
          when public.datasmith_memberships.status = 'grandfathered' then public.datasmith_memberships.tier
          when excluded.tier = 'master' then 'master'
          when public.datasmith_memberships.tier = 'master' then 'master'
          when excluded.tier = 'business' then case when public.datasmith_memberships.tier = 'free' then 'business' else public.datasmith_memberships.tier end
          when public.datasmith_memberships.tier = 'elite' then 'elite'
          else excluded.tier end,
        status = 'active', updated_at = now();
  return json_build_object('tier', c.tier, 'services', to_json(svc), 'expires_at', exp, 'count', coalesce(array_length(svc, 1), 0));
end $function$;

/* ⑤ 발급 정보: 개수는 코드에 적힌 값 */
create or replace function public._ds_trial_issued_json(p_s ds_trial_survey, p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $function$
declare c public.datasmith_redeem_codes%rowtype;
begin
  if p_s.code_id is null then return null; end if;
  select * into c from public.datasmith_redeem_codes where id = p_s.code_id;
  if c.id is null then return null; end if;
  return jsonb_build_object('code_hint', right(c.code, 4), 'tier', c.tier, 'slots', coalesce(c.svc_count, public.tier_slots(c.tier)),
    'services', to_jsonb(coalesce(p_s.selected_services, '{}')), 'duration_days', c.duration_days, 'code_expires_at', c.expires_at,
    'status', c.status, 'expired', (c.expires_at is not null and c.expires_at < now()), 'extend_left', greatest(0, 1 - p_s.reissued),
    'redeemed', exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id and u.user_id = p_uid));
end $function$;

/* ⑥ 체험 종료 추천 정보: 자동 발급 개수(max_pick) 함께 */
create or replace function public._ds_trial_rec(p_used text[])
returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp' as $function$
  select jsonb_build_object(
    'used', to_jsonb(coalesce(p_used, '{}')),
    'tier', case when coalesce(array_length(p_used, 1), 0) = 0 then null else public._ds_trial_tier_for(array_length(p_used, 1)) end,
    'services', (select coalesce(jsonb_agg(jsonb_build_object('key', key, 'label', label) order by sort), '[]'::jsonb) from public.datasmith_services where counted and active),
    'slots', jsonb_build_object('plus', public.tier_slots('plus'), 'premium', public.tier_slots('premium'), 'elite', public.tier_slots('elite'), 'master', public.tier_slots('master')),
    'cap', (select max_custom_tier from public.ds_trial_config where id),
    'max_pick', (select max_pick from public.ds_trial_config where id));
$function$;

create or replace function public.tier_info()
returns json language sql stable set search_path to 'public' as $function$
  select json_build_object(
    'n', (select count(*) from public.datasmith_services where counted and active),
    'services', (select coalesce(json_agg(json_build_object('key', key, 'label', label) order by sort), '[]'::json) from public.datasmith_services where counted and active),
    'plus', public.tier_slots('plus'), 'premium', public.tier_slots('premium'), 'elite', public.tier_slots('elite'), 'master', public.tier_slots('master'),
    'max_pick', (select max_pick from public.ds_trial_config where id));
$function$;

/* ⑦ 체험 종료 자동 발급: 서비스 2개까지 바로, 3개 이상은 팀 확인 요청 */
create or replace function public.ds_trial_issue_code(p_choice text, p_services text[] default null::text[])
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  uid uuid := auth.uid(); s public.ds_trial_survey%rowtype; cfg public.ds_trial_config%rowtype;
  svc text[] := '{}'; x text; tier text; code text; newid uuid; labels text; tries int := 0; allsvc text[] := public.counted_services(); n24 int;
  eh text; reason text; g text; n int;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into s from public.ds_trial_survey where user_id = uid for update;
  if s.id is null then raise exception 'SURVEY_REQUIRED'; end if;
  if s.code_id is not null then return public._ds_trial_issued_json(s, uid) || jsonb_build_object('again', true); end if;
  if not public._ds_trial_expired(uid) then raise exception 'NOT_ELIGIBLE'; end if;
  select * into cfg from public.ds_trial_config where id;
  if s.choice = 'review' and s.review_status = 'rejected' then return jsonb_build_object('review', true, 'status', 'rejected', 'reason', s.review_reason, 'note', s.review_note, 'services', to_jsonb(coalesce(s.selected_services, '{}'))); end if;
  if not coalesce(cfg.enabled, false) then raise exception 'AUTO_ISSUE_OFF'; end if;
  if p_choice is null or p_choice not in ('recommended','custom') then raise exception 'INVALID_CHOICE'; end if;
  g := public._ds_trial_guard('trial_issue', extract(epoch from (now() - s.updated_at)) * 1000);
  if g is not null then return jsonb_build_object('error', g); end if;

  if p_choice = 'recommended' then
    svc := public._ds_trial_used(uid);
  else
    foreach x in array coalesce(p_services, '{}') loop
      if not (x = any(allsvc)) then raise exception 'INVALID_SERVICE'; end if;
      if not (x = any(svc)) then svc := array_append(svc, x); end if;
    end loop;
  end if;
  n := coalesce(array_length(svc, 1), 0);
  if n = 0 then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
  tier := public._ds_pick_tier(n);
  select string_agg(coalesce(ds.label, v), ', ' order by coalesce(ds.sort, 999)) into labels from unnest(svc) v left join public.datasmith_services ds on ds.key = v;

  eh := public._ds_trial_email_hash(uid);
  reason := case
    when n > coalesce(cfg.max_pick, 2) then 'tier'
    when eh is not null and exists (select 1 from public.ds_trial_issue_ledger l where l.email_hash = eh) then 'repeat'
    when cfg.require_records and not exists (
      select 1 from public.ds_engage_days g, public._ds_trial_window(uid) w
       where g.user_id = uid and g.day between (w.started at time zone 'Asia/Seoul')::date and (w.ended at time zone 'Asia/Seoul')::date) then 'no_record'
  end;
  if reason is not null then
    update public.ds_trial_survey set choice = 'review', selected_services = svc, review_requested_at = now(), review_reason = reason, review_status = 'pending', updated_at = now() where id = s.id;
    perform public._ds_trial_notify_admins('체험 종료 · 팀 확인 요청',
      format('%s · 서비스 %s개(%s) 요청. 이용 코드 관리 ▸ 체험 종료 승인/철회에서 처리해 주시길 바랍니다.',
        case reason when 'tier' then '자동 발급(서비스 ' || coalesce(cfg.max_pick, 2) || '개까지)보다 많음' when 'repeat' then '같은 이메일로 자동 발급 이력 있음' else '체험 중 저장한 기록 없음' end,
        n, labels), '/admin-codes.html#review');
    return jsonb_build_object('review', true, 'reason', reason, 'tier', tier, 'services', to_jsonb(svc), 'max_pick', coalesce(cfg.max_pick, 2));
  end if;

  loop
    tries := tries + 1;
    code := 'DS-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4))
            || '-' || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 4));
    begin
      insert into public.datasmith_redeem_codes(code, tier, svc_count, max_uses, duration_days, expires_at, note, created_by, bound_user)
      values (code, tier, case when tier = 'master' then null else n end, 1, cfg.duration_days, now() + make_interval(days => cfg.code_valid_days),
        format('[자동 발급] 7일 무료 체험 종료 후 설문 제출에 따른 자동 발급 · 선택: %s · 서비스 %s개 · 대상 서비스: %s · 1회용 · 발급 계정 전용(다른 계정 적용 불가) · 서버에서 직접 적용(코드 비공개) · 이용 기간 %s일 · 코드 사용 기한 %s · 설문 ID %s · 사용 편의 %s/5',
          case p_choice when 'recommended' then '체험 기간에 쓴 서비스 그대로' else '서비스 직접 고름' end,
          n, labels, cfg.duration_days, to_char((now() + make_interval(days => cfg.code_valid_days)) at time zone 'Asia/Seoul', 'YYYY-MM-DD'), s.id, s.ease),
        null, uid)
      returning id into newid;
      exit;
    exception when unique_violation then
      if tries >= 5 then raise exception 'CODE_GEN_FAILED'; end if;
    end;
  end loop;

  update public.ds_trial_survey set choice = p_choice, selected_services = svc, issued_tier = tier, code_id = newid,
         issued_at = now(), review_reason = null, review_status = null, updated_at = now() where id = s.id returning * into s;
  if eh is not null then
    insert into public.ds_trial_issue_ledger(email_hash) values (eh)
    on conflict (email_hash) do update set last_at = now(), issues = public.ds_trial_issue_ledger.issues + 1;
  end if;
  if random() < 0.02 then delete from public.ds_trial_issue_ledger where last_at < now() - interval '2 years'; end if;
  select count(*) into n24 from public.ds_trial_survey where issued_at > now() - interval '24 hours';
  if n24 >= cfg.pause_daily then
    update public.ds_trial_config set enabled = false, last_alert_at = now(), updated_at = now() where id;
    perform public._ds_trial_notify_admins('체험 종료 자동 발급을 멈췄습니다', format('최근 24시간 자동 발급이 %s개로 멈춤 기준(%s개)에 닿았습니다. 악용 여부를 확인한 뒤 서비스 평가 집계에서 다시 켜 주시길 바랍니다.', n24, cfg.pause_daily));
  elsif n24 >= cfg.alert_daily and (cfg.last_alert_at is null or cfg.last_alert_at < now() - interval '6 hours') then
    update public.ds_trial_config set last_alert_at = now() where id;
    perform public._ds_trial_notify_admins('체험 종료 자동 발급이 많습니다', format('최근 24시간 자동 발급 %s개(알림 기준 %s개). 같은 시간대 가입이 몰렸는지 확인해 주시길 바랍니다.', n24, cfg.alert_daily));
  end if;
  return public._ds_trial_issued_json(s, uid) || jsonb_build_object('again', false);
end $function$;

/* ⑧ 팀 확인 승인: 고른 서비스 개수로 코드 발급(p_tier 를 주면 그 등급의 개수) */
create or replace function public.ds_trial_review_decide(p_id uuid, p_action text, p_tier text default null::text, p_note text default null::text)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  me uuid := auth.uid(); s public.ds_trial_survey%rowtype; cfg public.ds_trial_config%rowtype; c public.datasmith_redeem_codes%rowtype;
  tier text; code text; newid uuid; labels text; tries int := 0; eh text; nt text := nullif(btrim(coalesce(p_note, '')), ''); n int;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_action not in ('approve', 'reject', 'revoke', 'reset') then raise exception 'INVALID_ACTION'; end if;
  if nt is not null then nt := left(nt, 200); end if;
  select * into s from public.ds_trial_survey where id = p_id for update;
  if s.id is null then raise exception 'NOT_FOUND'; end if;
  select * into cfg from public.ds_trial_config where id;

  if p_action = 'revoke' then
    if s.review_status <> 'approved' or s.code_id is null then raise exception 'NOT_APPROVED'; end if;
    select * into c from public.datasmith_redeem_codes where id = s.code_id for update;
    if exists (select 1 from public.datasmith_redeem_uses u where u.code_id = s.code_id) then raise exception 'ALREADY_APPLIED'; end if;
    update public.datasmith_redeem_codes set status = 'revoked', note = coalesce(note, '') || ' · [승인 취소 ' || to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD') || ']' where id = s.code_id;
    update public.ds_trial_survey set review_status = 'revoked', review_decided_at = now(), review_decided_by = me, review_note = nt, updated_at = now() where id = s.id;
    return jsonb_build_object('ok', true, 'status', 'revoked');
  end if;
  if p_action = 'reset' then
    if s.review_status is distinct from 'rejected' or s.code_id is not null then raise exception 'NOT_REJECTED'; end if;
    update public.ds_trial_survey set review_status = 'pending', review_decided_at = null, review_decided_by = null, review_note = null, updated_at = now() where id = s.id;
    return jsonb_build_object('ok', true, 'status', 'pending');
  end if;
  if s.choice <> 'review' or s.code_id is not null or coalesce(s.review_status, 'pending') <> 'pending' then raise exception 'NOT_PENDING'; end if;
  if p_action = 'reject' then
    update public.ds_trial_survey set review_status = 'rejected', review_decided_at = now(), review_decided_by = me, review_note = nt, updated_at = now() where id = s.id;
    begin
      insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
      values (s.user_id, 'os', '이용 코드 요청 결과', coalesce(nt, '확인한 결과 이번에는 이용 코드를 발급해 드리기 어렵습니다. 궁금한 점은 메신저로 문의해 주시길 바랍니다.'), '/', true);
    exception when others then perform public._ds_notify_fail('ds_trial_review_decide', sqlerrm); end;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  n := greatest(1, coalesce(array_length(s.selected_services, 1), 1));
  tier := coalesce(p_tier, public._ds_pick_tier(n));
  if tier not in ('plus', 'premium', 'elite', 'master') then raise exception 'INVALID_TIER'; end if;
  if p_tier is not null and p_tier <> 'master' then n := public.tier_slots(p_tier); end if;
  select string_agg(coalesce(ds.label, v), ', ' order by coalesce(ds.sort, 999)) into labels
    from unnest(coalesce(s.selected_services, '{}')) v left join public.datasmith_services ds on ds.key = v;
  loop
    tries := tries + 1;
    code := 'DS-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4))
            || '-' || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 4));
    begin
      insert into public.datasmith_redeem_codes(code, tier, svc_count, max_uses, duration_days, expires_at, note, created_by, bound_user)
      values (code, tier, case when tier = 'master' then null else n end, 1, cfg.duration_days, now() + make_interval(days => cfg.code_valid_days),
        format('[팀 승인] 7일 무료 체험 종료 후 팀 확인 요청 승인 · 요청 사유: %s · %s · 대상 서비스: %s · 1회용 · 발급 계정 전용 · 이용 기간 %s일 · 코드 사용 기한 %s · 설문 ID %s',
          case s.review_reason when 'tier' then '자동 발급 개수보다 많음' when 'repeat' then '같은 이메일 재요청' when 'no_record' then '체험 중 기록 없음' else '기타' end,
          case when tier = 'master' then '모든 서비스' else '서비스 ' || n || '개' end, coalesce(labels, '-'), cfg.duration_days,
          to_char((now() + make_interval(days => cfg.code_valid_days)) at time zone 'Asia/Seoul', 'YYYY-MM-DD'), s.id),
        me, s.user_id)
      returning id into newid;
      exit;
    exception when unique_violation then
      if tries >= 5 then raise exception 'CODE_GEN_FAILED'; end if;
    end;
  end loop;
  update public.ds_trial_survey set code_id = newid, issued_tier = tier, issued_at = now(), review_status = 'approved', review_decided_at = now(),
         review_decided_by = me, review_note = nt, updated_at = now() where id = s.id;
  eh := public._ds_trial_email_hash(s.user_id);
  if eh is not null then
    insert into public.ds_trial_issue_ledger(email_hash) values (eh)
    on conflict (email_hash) do update set last_at = now(), issues = public.ds_trial_issue_ledger.issues + 1;
  end if;
  begin
    insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
    values (s.user_id, 'os', '이용 코드가 준비됐습니다', (case when tier = 'master' then '모든 서비스' else '서비스 ' || n || '개' end) || ' 이용 코드가 이 계정에 발급됐습니다. 화면을 새로 열면 바로 시작할 수 있습니다.', '/', true);
  exception when others then perform public._ds_notify_fail('ds_trial_review_decide', sqlerrm); end;
  return jsonb_build_object('ok', true, 'status', 'approved', 'tier', tier, 'count', n);
end $function$;

/* ⑨ 관리자 코드 만들기: 서비스 개수(p_svc_count)로. 개수가 「모든 서비스」 수 이상이면 master */
drop function if exists public.admin_create_code(text, text, integer, integer, timestamptz, text);
create or replace function public.admin_create_code(p_code text, p_tier text, p_max_uses integer default 1, p_duration_days integer default null,
  p_expires_at timestamptz default null, p_note text default null, p_svc_count integer default null)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare newid uuid; t text := p_tier; n int := p_svc_count; allc int := coalesce(array_length(public.counted_services(), 1), 0);
begin
  if not public.datasmith_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if n is not null then
    if n < 1 or n > 20 then raise exception 'INVALID_COUNT'; end if;
    if n >= allc then t := 'master'; n := null; else t := public._ds_pick_tier(n); end if;
  end if;
  if t not in ('plus','premium','elite','business','master') then raise exception 'INVALID_TIER'; end if;
  if t in ('plus','premium','elite') and n is null then n := public.tier_slots(t); end if;
  if p_code is null or length(btrim(p_code)) < 12 then raise exception 'INVALID_CODE_FORMAT'; end if;
  if p_max_uses is null or p_max_uses < 1 then raise exception 'INVALID_MAX_USES'; end if;
  begin
    insert into public.datasmith_redeem_codes(code, tier, svc_count, max_uses, duration_days, expires_at, note, created_by)
    values (upper(btrim(p_code)), t, n, p_max_uses, p_duration_days, p_expires_at, p_note, auth.uid())
    returning id into newid;
  exception when unique_violation then raise exception 'DUPLICATE_CODE';
  end;
  return json_build_object('id', newid, 'code', upper(btrim(p_code)), 'tier', t, 'count', n);
end $function$;
revoke all on function public.admin_create_code(text, text, integer, integer, timestamptz, text, integer) from public, anon;
grant execute on function public.admin_create_code(text, text, integer, integer, timestamptz, text, integer) to authenticated;

/* 코드 미리 확인: 개수형은 등급 이름이 아니라 개수로 맞춤 */
create or replace function public.redeem_code_info(p_code text)
returns json language plpgsql stable security definer set search_path to 'public' as $function$
declare c public.datasmith_redeem_codes%rowtype;
begin
  if p_code is null or length(btrim(p_code)) < 8 then return json_build_object('ok', false, 'reason', 'CODE_INVALID'); end if;
  select * into c from public.datasmith_redeem_codes where code = upper(btrim(p_code));
  if not found or c.status <> 'active' then return json_build_object('ok', false, 'reason', 'CODE_INVALID'); end if;
  if c.expires_at is not null and c.expires_at < now() then return json_build_object('ok', false, 'reason', 'CODE_EXPIRED'); end if;
  if c.used_count >= c.max_uses then return json_build_object('ok', false, 'reason', 'CODE_USED_UP'); end if;
  if c.bound_user is not null and c.bound_user is distinct from auth.uid() then return json_build_object('ok', false, 'reason', 'CODE_BOUND_OTHER'); end if;
  return json_build_object('ok', true, 'all', c.tier = 'master', 'business_only', c.tier = 'business',
    'count', case when c.tier in ('master', 'business') then null else coalesce(c.svc_count, public.tier_slots(c.tier)) end, 'duration_days', c.duration_days);
end $function$;
revoke all on function public.redeem_code_info(text) from public;
grant execute on function public.redeem_code_info(text) to anon, authenticated;

/* 관리자 코드 목록: 서비스 개수(svc_count)도 함께 */
insert into public.backup_1180_fn(name, def)
select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_functiondef(p.oid)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_list_codes'
on conflict (name) do nothing;
create or replace function public.admin_list_codes()
returns json language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not coalesce(public.datasmith_is_admin(), false) then return '[]'::json; end if;
  return (
    select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
    from (
      select c.id, c.code, c.tier, c.svc_count, c.max_uses, c.used_count, c.duration_days,
             c.expires_at, c.status, c.note, c.created_at,
             (select count(*) from public.datasmith_redeem_uses u where u.code_id = c.id) as use_records,
             (select coalesce(json_agg(json_build_object('email', au.email, 'used_at', u.used_at, 'services', u.services) order by u.used_at desc), '[]'::json)
                from public.datasmith_redeem_uses u join auth.users au on au.id = u.user_id where u.code_id = c.id) as users
      from public.datasmith_redeem_codes c
    ) x);
end $function$;

/* 최고관리자: 체험 종료 자동 발급 개수 바꾸기(기본 2) */
create or replace function public.ds_trial_set_max_pick(p_n int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_n is null or p_n < 1 or p_n > 20 then raise exception 'INVALID_COUNT'; end if;
  update public.ds_trial_config set max_pick = p_n, updated_at = now() where id;
  return jsonb_build_object('ok', true, 'max_pick', p_n);
end $$;
revoke all on function public.ds_trial_set_max_pick(int) from public, anon;
grant execute on function public.ds_trial_set_max_pick(int) to authenticated;
