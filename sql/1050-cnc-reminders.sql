-- ============================================================
-- 1050-cnc-reminders.sql
-- C/C(경조사 장부) 「경조사 일정 알림」 + 「답례 알림」
--
-- ■ 하는 일
--   1) 알림 종류 3가지를 알림 카탈로그(livera_notif_events)에 등록 — 서비스 키 'cnc'
--        · 경조사 일정 / remind.d7 : 경조사 7일 전
--        · 경조사 일정 / remind.d1 : 경조사 하루 전(그날 오전 8시 이후)
--        · 답례          / repay.new : 받은 게 더 많은 분의 새 경조사 일정이 적혔을 때
--      → 내 계정 ▸ 알림 설정에서 서비스·종류별로 끌 수 있어요. 기본값은 「알림 센터(앱 내)만」, 이메일·푸시는 이용자가 켜야 와요.
--   2) 알림 설정 표(livera_notif_prefs)·카탈로그의 service 허용 목록에 'cnc' 추가(기존 값은 그대로 유지).
--   3) 함수 public.cnc_due_notifications(p_now) — 예약 실행기(service_role)만 호출. 내용:
--        · 아직 지나지 않은 「보낼」 경조사(cnc_entries.direction='out', event_date 가 오늘 이후)에 대해
--          D-7 / D-1 알림을 만들고,
--        · 같은 사람에게 받은 경조사비가 보낸 것보다 많으면(오늘 이전 기록 기준) 새 일정 알림에
--          「OO님께 지난번에 받은 N만원, 이번에 답례해요」 를 만들어요.
--        · 날짜 기준은 한국 시간(Asia/Seoul). 같은 일정·같은 날짜·같은 종류는 한 번만(event_id·dedupe_key 로 중복 방지).
--        · 이용자가 그 알림을 껐으면(livera_notif_channel_ok) 만들지 않아요.
--        · 금액·이름은 그 이용자 본인의 알림에만 들어가요(다른 사람 데이터 접근 없음).
--   * 새 컬럼·새 표 없음. cnc_entries 는 읽기만 합니다. 데이터 삭제·변경 없음.
--   * 스키마 이름 변경(1048) 전후 모두 동작: public 개체만 참조합니다.
--
-- ■ 실행 순서: 1036(C/C) · 980(알림) 이후 아무 때나(1048·1049 와 순서 무관). 여러 번 실행해도 안전.
-- ■ 연결: netlify/functions/notify-channels.js(15분마다, GitHub Actions scheduled.yml)가 매번 이 함수를 먼저 호출합니다.
--         (새 비밀값 없음 — 기존 SUPABASE_SERVICE_KEY 사용. 이 SQL 을 아직 안 돌렸다면 호출이 조용히 무시됩니다.)
-- ■ 되돌리기: 1050-cnc-reminders-rollback.sql (함수·카탈로그 행 제거. 이미 만들어진 알림·알림 설정은 보존)
-- ============================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
  if to_regclass('public.livera_notif_events') is null or to_regclass('public.livera_notif_prefs') is null then
    raise exception '먼저 980-unified-activity-notifications.sql 을 실행해 주세요.'; end if;
  if to_regclass('public.livera_notifications') is null then raise exception '알림 표(livera_notifications)가 없어요.'; end if;
end $$;

-- 1) service 허용 목록에 'cnc' 추가 (이미 있으면 그대로, 기존 허용 값은 모두 유지) ----------------
do $$
declare t text; c record; vals text[]; 
begin
  foreach t in array array['livera_notif_events','livera_notif_prefs'] loop
    for c in select con.conname, pg_get_constraintdef(con.oid) def
               from pg_constraint con
              where con.conrelid = ('public.' || t)::regclass and con.contype = 'c'
                and pg_get_constraintdef(con.oid) ~ '\mservice\M' loop
      if c.def like '%''cnc''%' then continue; end if;
      select array_agg(distinct m[1] order by m[1]) into vals from regexp_matches(c.def, '''([a-z_]+)''', 'g') m;
      vals := array(select distinct x from unnest(coalesce(vals, '{}'::text[]) || array['cnc']) x order by x);
      execute format('alter table public.%I drop constraint %I', t, c.conname);
      execute format('alter table public.%I add constraint %I check (service in (%s))', t, c.conname,
        (select string_agg(quote_literal(x), ',') from unnest(vals) x));
    end loop;
  end loop;
end $$;

-- 2) 알림 종류 카탈로그 ------------------------------------------------------------------------
insert into public.livera_notif_events(service, category, event_key, label) values
  ('cnc', '경조사 일정', 'remind.d7', '경조사 7일 전 알림'),
  ('cnc', '경조사 일정', 'remind.d1', '경조사 하루 전 알림'),
  ('cnc', '답례',        'repay.new', '못 갚은 경조사비 답례 알림')
on conflict (service, category, event_key) do update set label = excluded.label;

-- 3) 일정·답례 알림 생성 (예약 실행기 전용) -------------------------------------------------------
create or replace function public.cnc_due_notifications(p_now timestamptz default now())
returns integer
language plpgsql security definer set search_path = public as $fn$
declare
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_hour  int  := extract(hour from (p_now at time zone 'Asia/Seoul'))::int;
  n int := 0; c int; r record; d int; evt text; ttl text; bdy text; kind_ko text; dow text; money text; eid text;
  dows text[] := array['일','월','화','수','목','금','토'];
begin
  -- 금액 표기: 50000 → 5만원 · 55000 → 5만 5,000원 · 3000 → 3,000원 (아래에서 인라인 계산)

  -- A) 경조사 일정: D-7 / D-1 (오전 8시 이후부터, 지난 일정·날짜 모름(1990-01-01)은 제외)
  if v_hour >= 8 then
    for r in
      select e.id, e.user_id, e.person, e.kind, e.kind_label, e.event_date, e.amount
        from public.cnc_entries e
       where e.direction = 'out' and e.event_date in (v_today + 7, v_today + 1)
    loop
      d := r.event_date - v_today;
      evt := 'remind.d' || d;
      if not public.livera_notif_channel_ok(r.user_id, 'cnc', '경조사 일정', evt, 'in_app') then continue; end if;
      kind_ko := case r.kind when 'wedding' then '결혼식' when 'funeral' then '장례식' when 'baby' then '돌잔치·출산'
                             when 'birthday' then '생신·환갑' when 'housewarm' then '집들이·개업'
                             else coalesce(nullif(btrim(r.kind_label), ''), '경조사') end;
      dow := dows[extract(dow from r.event_date)::int + 1];
      money := case when r.amount >= 10000 then (r.amount / 10000)::text || '만' || case when r.amount % 10000 > 0 then ' ' || to_char(r.amount % 10000, 'FM999,999') || '원' else '원' end
                    when r.amount > 0 then to_char(r.amount, 'FM999,999') || '원' else null end;
      ttl := case d when 1 then '내일 ' else '7일 뒤 ' end || r.person || '님 ' || kind_ko || ' 일정이 있어요';
      bdy := extract(month from r.event_date)::int || '월 ' || extract(day from r.event_date)::int || '일(' || dow || ')'
             || case when money is not null then ' · 보내기로 적어 둔 경조사비는 ' || money || '이에요.'
                     else ' · 경조사비를 아직 안 적었어요. 장부의 「준비」에서 참고 금액을 볼 수 있어요.' end;
      eid := 'cnc:' || evt || ':' || r.id || ':' || r.event_date;
      insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.user_id, 'cnc', 'event', ttl, bdy, '/datasmith-cnc/', false, '경조사 일정', eid, eid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end if;

  -- B) 답례: 오늘 이전 기록에서 받은 게 더 많은 사람의 새(오늘 이후) 일정이 있으면 한 번만
  for r in
    with bal as (
      select user_id, lower(regexp_replace(person, '\s', '', 'g')) pk,
             sum(case when direction = 'in' then amount else -amount end)::bigint net
        from public.cnc_entries
       where event_date < v_today
       group by 1, 2
      having sum(case when direction = 'in' then amount else -amount end) >= 1000),
    up as (
      select e.*, lower(regexp_replace(e.person, '\s', '', 'g')) pk,
             sum(e.amount) over (partition by e.user_id, lower(regexp_replace(e.person, '\s', '', 'g'))) planned
        from public.cnc_entries e
       where e.direction = 'out' and e.event_date >= v_today)
    select up.id, up.user_id, up.person, up.kind, up.kind_label, up.event_date, bal.net
      from up join bal on bal.user_id = up.user_id and bal.pk = up.pk
     where up.planned < bal.net
  loop
    if not public.livera_notif_channel_ok(r.user_id, 'cnc', '답례', 'repay.new', 'in_app') then continue; end if;
    kind_ko := case r.kind when 'wedding' then '결혼식' when 'funeral' then '장례식' when 'baby' then '돌잔치·출산'
                           when 'birthday' then '생신·환갑' when 'housewarm' then '집들이·개업'
                           else coalesce(nullif(btrim(r.kind_label), ''), '경조사') end;
    money := case when r.net >= 10000 then (r.net / 10000)::text || '만' || case when r.net % 10000 > 0 then ' ' || to_char(r.net % 10000, 'FM999,999') || '원' else '원' end
                  else to_char(r.net, 'FM999,999') || '원' end;
    ttl := r.person || '님께 지난번에 받은 ' || money || ', 이번에 답례해요';
    bdy := extract(month from r.event_date)::int || '월 ' || extract(day from r.event_date)::int || '일 ' || kind_ko
           || ' 일정을 적어 두셨어요. 받은 경조사비가 보낸 것보다 ' || money || ' 많아요.';
    eid := 'cnc:repay.new:' || r.id;
    insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (r.user_id, 'cnc', 'event', ttl, bdy, '/datasmith-cnc/', false, '답례', eid, eid)
    on conflict do nothing;
    get diagnostics c = row_count; n := n + c;
  end loop;

  return n;
end $fn$;

revoke all on function public.cnc_due_notifications(timestamptz) from public;
do $$ begin
  begin revoke all on function public.cnc_due_notifications(timestamptz) from anon, authenticated; exception when undefined_object then null; end;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.cnc_due_notifications(timestamptz) to service_role;
  end if;
end $$;
