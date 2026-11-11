-- 1093 체험 종료 「팀 확인 요청」 승인/철회 대기열 (Super Admin ▸ Redeem Code 관리)
-- 하는 일
--  1) 요청마다 상태(대기·승인·철회·승인 취소)와 처리 기록(누가·언제·사유) 칸 추가
--  2) 팀 확인 요청 알림이 누르면 /admin-codes.html#review 로 이동하게 함(공통 알림 함수 우선, 없으면 알림 표에 직접)
--  3) 승인(코드 발급) · 철회 · 승인 취소 · 목록 함수(최고관리자 전용)
--  4) 이용자 화면용: 철회된 요청은 자동 발급으로 다시 통과되지 않음, 상태·사유를 돌려줌
-- 이용자 기록은 바꾸거나 지우지 않아요(요청 상태 칸만 추가). 되돌리기: 1093-trial-review-queue-rollback.sql
begin;

do $chk$ begin
  if to_regprocedure('public.ds_trial_issue_code(text,text[])') is null then raise exception '먼저 1085 가 필요합니다.'; end if;
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
end $chk$;

-- 1) 상태 칸 ------------------------------------------------------------------
alter table public.ds_trial_survey add column if not exists review_status text;
alter table public.ds_trial_survey add column if not exists review_decided_at timestamptz;
alter table public.ds_trial_survey add column if not exists review_decided_by uuid;
alter table public.ds_trial_survey add column if not exists review_note text;
alter table public.ds_trial_survey drop constraint if exists ds_trial_survey_review_status_chk;
alter table public.ds_trial_survey add constraint ds_trial_survey_review_status_chk
  check (review_status is null or review_status in ('pending','approved','rejected','revoked'));
alter table public.ds_trial_survey drop constraint if exists ds_trial_survey_review_note_chk;
alter table public.ds_trial_survey add constraint ds_trial_survey_review_note_chk check (review_note is null or char_length(review_note) <= 200);
update public.ds_trial_survey set review_status = 'pending' where choice = 'review' and code_id is null and review_status is null;
create index if not exists ds_trial_survey_review_idx on public.ds_trial_survey(review_requested_at desc) where choice = 'review';

-- 2) 최고관리자 알림 ----------------------
drop function if exists public._ds_trial_notify_admins(text, text);
create or replace function public._ds_trial_notify_admins(p_title text, p_body text, p_href text default '/admin-feedback.html')
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare a record; h text := coalesce(p_href, '/admin-feedback.html'); has_fn boolean;
begin
  if to_regclass('public.user_roles') is null then return; end if;
  has_fn := to_regprocedure('public.datasmith_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null;
  for a in select distinct user_id from public.user_roles where role = 'super_admin' loop
    begin
      if has_fn then
        perform public.datasmith_notif_insert(a.user_id, 'os', p_title, p_body, h, '체험 종료', null, null);   -- 공통 알림 함수(서비스 이름 정리 포함)
      elsif to_regclass('public.datasmith_notifications') is not null then
        insert into public.datasmith_notifications(user_id, svc, title, body, href, important) values (a.user_id, 'os', p_title, p_body, h, true);
      end if;
    exception when others then null;
    end;
  end loop;
end $f$;
revoke all on function public._ds_trial_notify_admins(text, text, text) from public, anon, authenticated;

-- 3) ds_trial_issue_code / ds_trial_state / ds_trial_survey_summary 패치(원문 일부만 바꿈, 자리를 못 찾으면 중단) ----
do $p$
declare d text; n text;
begin
  -- 3-1) 발급 함수
  d := pg_get_functiondef('public.ds_trial_issue_code(text,text[])'::regprocedure);
  if position('review_status' in d) = 0 then
    n := replace(d, 'update public.ds_trial_survey set choice = ''review'', selected_services = svc, review_requested_at = now(), review_reason = reason, updated_at = now() where id = s.id;',
                    'update public.ds_trial_survey set choice = ''review'', selected_services = svc, review_requested_at = now(), review_reason = reason, review_status = ''pending'', updated_at = now() where id = s.id;');
    if n = d then raise exception 'ANCHOR_1_NOT_FOUND'; end if; d := n;
    n := replace(d, '메신저 문의가 오면 확인 후 발급해 주세요(서비스 평가 집계 ▸ 체험 종료 설문).', 'Redeem Code 관리 ▸ 체험 종료 승인/철회에서 처리해 주세요.');
    if n = d then raise exception 'ANCHOR_2_NOT_FOUND'; end if; d := n;
    n := replace(d, 'array_length(svc, 1), labels, initcap(tier)));', 'array_length(svc, 1), labels, initcap(tier)), ''/admin-codes.html#review'');');
    if n = d then raise exception 'ANCHOR_3_NOT_FOUND'; end if; d := n;
    n := replace(d, 'issued_at = now(), review_reason = null, updated_at = now() where id = s.id returning * into s;',
                    'issued_at = now(), review_reason = null, review_status = null, updated_at = now() where id = s.id returning * into s;');
    if n = d then raise exception 'ANCHOR_4_NOT_FOUND'; end if; d := n;
    n := replace(d, 'if not coalesce(cfg.enabled, false) then raise exception ''AUTO_ISSUE_OFF''; end if;',
'if s.choice = ''review'' and s.review_status = ''rejected'' then return jsonb_build_object(''review'', true, ''status'', ''rejected'', ''reason'', s.review_reason, ''note'', s.review_note, ''services'', to_jsonb(coalesce(s.selected_services, ''{}''))); end if;  -- 철회된 요청은 자동 발급으로 다시 통과시키지 않음
  if not coalesce(cfg.enabled, false) then raise exception ''AUTO_ISSUE_OFF''; end if;');
    if n = d then raise exception 'ANCHOR_5_NOT_FOUND'; end if; d := n;
    execute d;
  end if;

  -- 3-2) 상태 함수: 요청 상태·사유를 이용자 화면에 돌려줌
  d := pg_get_functiondef('public.ds_trial_state()'::regprocedure);
  if position('review_status' in d) = 0 then
    n := replace(d, '''reason'', s.review_reason) end,', '''reason'', s.review_reason, ''status'', coalesce(s.review_status, ''pending''), ''note'', s.review_note) end,');
    if n = d then raise exception 'ANCHOR_6_NOT_FOUND'; end if;
    execute n;
  end if;

  -- 3-3) 집계: 대기 건수는 대기 상태만
  d := pg_get_functiondef('public.ds_trial_survey_summary()'::regprocedure);
  if position('review_status' in d) = 0 then
    n := replace(d, 'where choice = ''review'' and code_id is null)', 'where choice = ''review'' and code_id is null and coalesce(review_status, ''pending'') = ''pending'')');
    n := replace(n, 'from t where choice = ''review'' and code_id is null group by review_reason', 'from t where choice = ''review'' and code_id is null and coalesce(review_status, ''pending'') = ''pending'' group by review_reason');
    if n = d then raise exception 'ANCHOR_7_NOT_FOUND'; end if;
    execute n;
  end if;
end $p$;

-- 4) 최고관리자 함수 ----------------------------------------------------------
-- 4-1) 목록: 대기 전체 + 최근 처리 60건. 이메일은 앞 2글자만(처리에 필요한 최소 정보)
create or replace function public.ds_trial_review_list()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'pending', (select count(*) from public.ds_trial_survey where choice = 'review' and code_id is null and coalesce(review_status, 'pending') = 'pending'),
    'rows', (select coalesce(jsonb_agg(r order by r.sort_at desc), '[]'::jsonb) from (
      select t.id, coalesce(t.review_status, 'pending') as status, t.review_reason as reason, t.review_requested_at as requested_at,
             t.review_decided_at as decided_at, t.review_note as note,
             coalesce(t.review_decided_at, t.review_requested_at) as sort_at,
             t.selected_services as services, t.used_services, t.ease, t.trial_ended_at,
             coalesce(array_length(t.selected_services, 1), 0) as n_services,
             case when coalesce(array_length(t.selected_services, 1), 0) = 0 then null else public._ds_trial_tier_for(array_length(t.selected_services, 1)) end as req_tier,
             t.issued_tier, c.status as code_status, c.expires_at as code_expires_at,
             exists (select 1 from public.datasmith_redeem_uses u where u.code_id = t.code_id and u.user_id = t.user_id) as redeemed,
             (select left(split_part(u.email, '@', 1), 2) || '***@' || split_part(u.email, '@', 2) from auth.users u where u.id = t.user_id) as email_mask,
             left(md5(t.user_id::text), 8) as anon,
             (select count(*) from public.ds_engage_days g, public._ds_trial_window(t.user_id) w
               where g.user_id = t.user_id and g.day between (w.started at time zone 'Asia/Seoul')::date and (w.ended at time zone 'Asia/Seoul')::date) as record_days
        from public.ds_trial_survey t left join public.datasmith_redeem_codes c on c.id = t.code_id
       where (t.choice = 'review' and t.code_id is null and coalesce(t.review_status, 'pending') = 'pending')
          or t.review_status in ('rejected', 'approved', 'revoked')
       order by case when t.code_id is null and coalesce(t.review_status, 'pending') = 'pending' then 0 else 1 end,
                coalesce(t.review_decided_at, t.review_requested_at) desc
       limit 200) r));
end $f$;
revoke all on function public.ds_trial_review_list() from public, anon;
grant execute on function public.ds_trial_review_list() to authenticated;

-- 4-2) 처리: approve(코드 발급) · reject(철회) · revoke(승인 취소: 아직 적용 전인 코드만)
create or replace function public.ds_trial_review_decide(p_id uuid, p_action text, p_tier text default null, p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare
  me uuid := auth.uid(); s public.ds_trial_survey%rowtype; cfg public.ds_trial_config%rowtype; c public.datasmith_redeem_codes%rowtype;
  tier text; code text; newid uuid; labels text; tries int := 0; eh text; nt text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_action not in ('approve', 'reject', 'revoke') then raise exception 'INVALID_ACTION'; end if;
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

  if s.choice <> 'review' or s.code_id is not null or coalesce(s.review_status, 'pending') <> 'pending' then raise exception 'NOT_PENDING'; end if;

  if p_action = 'reject' then
    update public.ds_trial_survey set review_status = 'rejected', review_decided_at = now(), review_decided_by = me, review_note = nt, updated_at = now() where id = s.id;
    begin
      insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
      values (s.user_id, 'os', 'Redeem Code 요청 결과', coalesce(nt, '확인한 결과 이번에는 Redeem Code를 발급해 드리기 어려워요. 궁금한 점은 메신저로 문의해 주세요.'), '/', true);
    exception when others then null; end;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  -- approve
  tier := coalesce(p_tier, case when coalesce(array_length(s.selected_services, 1), 0) = 0 then 'plus' else public._ds_trial_tier_for(array_length(s.selected_services, 1)) end);
  if tier not in ('plus', 'premium', 'elite', 'master') then raise exception 'INVALID_TIER'; end if;
  select string_agg(coalesce(ds.label, v), ', ' order by coalesce(ds.sort, 999)) into labels
    from unnest(coalesce(s.selected_services, '{}')) v left join public.datasmith_services ds on ds.key = v;
  loop
    tries := tries + 1;
    code := 'DS-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4))
            || '-' || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 4));
    begin
      insert into public.datasmith_redeem_codes(code, tier, max_uses, duration_days, expires_at, note, created_by, bound_user)
      values (code, tier, 1, cfg.duration_days, now() + make_interval(days => cfg.code_valid_days),
        format('[팀 승인] 7일 무료 체험 종료 후 팀 확인 요청 승인 · 요청 사유: %s · 등급: %s(서비스 %s개까지) · 대상 서비스: %s · 1회용 · 발급 계정 전용 · 이용 기간 %s일 · 코드 사용 기한 %s · 설문 ID %s',
          case s.review_reason when 'tier' then 'Elite 이상 요청' when 'repeat' then '같은 이메일 재요청' when 'no_record' then '체험 중 기록 없음' else '기타' end,
          initcap(tier), public.tier_slots(tier), coalesce(labels, '-'), cfg.duration_days,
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
    values (s.user_id, 'os', 'Redeem Code가 준비됐어요', initcap(tier) || ' 멤버십 코드가 이 계정에 발급됐어요. 화면을 새로 열면 바로 시작할 수 있어요.', '/', true);
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'status', 'approved', 'tier', tier);
end $f$;
revoke all on function public.ds_trial_review_decide(uuid, text, text, text) from public, anon;
grant execute on function public.ds_trial_review_decide(uuid, text, text, text) to authenticated;

-- 5) 읽지 않은 예전 팀 확인 알림의 이동 주소를 새 화면으로 바꾸고, 쌓인 대기 요청이 있으면 알림 1개로 알려 줌(중복 방지)
update public.datasmith_notifications set href = '/admin-codes.html#review' where title = '체험 종료 · 팀 확인 요청' and read_at is null and href = '/admin-feedback.html';
do $n$ declare k int;
begin
  select count(*) into k from public.ds_trial_survey where choice = 'review' and code_id is null and coalesce(review_status, 'pending') = 'pending';
  if k > 0 and not exists (select 1 from public.datasmith_notifications where title = '체험 종료 · 팀 확인 요청' and read_at is null and href = '/admin-codes.html#review') then
    perform public._ds_trial_notify_admins('체험 종료 · 팀 확인 요청', format('승인을 기다리는 요청이 %s건 있어요. Redeem Code 관리 ▸ 체험 종료 승인/철회에서 처리해 주세요.', k), '/admin-codes.html#review');
  end if;
end $n$;

commit;
select '완료: 1093 체험 종료 승인/철회 대기열' as result;
