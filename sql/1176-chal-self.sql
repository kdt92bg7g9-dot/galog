-- ============================================================
-- [1176] 기록 챌린지 「어제보다 더 나은 오늘」 1차안 (2026-11-16 대표 지시, 스테이징 먼저)
--   · 정해진 7일·30일 챌린지에 더해, 이용자 자신의 지난 기록보다 한 걸음 위 목표를 제안합니다.
--     ① 서비스별 주간 기록일: 지난 4주 주 평균 기록일 + 1일(최대 7일)을 7일 안에
--     ② 최고 연속 넘기기: 지난 180일 가장 길게 이어 간 연속 기록일 + 1일(최대 30일)
--     ③ 운동 시간: 지난 4주 주 평균 운동 시간의 1.1배(10분 단위 올림)를 7일 안에(운동 기록이 있을 때만)
--   · 목표는 서버가 지난 기록으로 계산합니다(화면에서 바꿀 수 없음). 1차안은 크레딧·칭호 보상 없이 달성 표시와 「연속으로 나를 넘은 횟수」만 보여 줍니다.
--   · ds_chal 에 칸 5개를 더하고(비어 있는 칸, 기존 기록 그대로), 함수 2개를 만듭니다. 기존 ds_chal_list·ds_chal_join 은 바꾸지 않습니다.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1176-chal-self-rollback.sql
-- ============================================================
alter table public.ds_chal add column if not exists metric text;
alter table public.ds_chal add column if not exists svc text;
alter table public.ds_chal add column if not exists target int;
alter table public.ds_chal add column if not exists win int;
alter table public.ds_chal add column if not exists base numeric;

/* 지난 기록으로 계산한 「한 걸음 위」 제안 목록 */
create or replace function public._ds_chal_self_suggest(me uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; out jsonb := '[]'::jsonb; r record; best int := 0; run int := 0; prev date; d date; wk numeric; nm text;
begin
  /* ① 서비스별 주간 기록일 */
  for r in select service, count(distinct day)::numeric / 4 avg from public.ds_engage_days where user_id = me and day between today - 28 and today - 1 group by service having count(distinct day) >= 2 loop
    if r.avg >= 7 then continue; end if;
    nm := case r.service when 'asset' then '가계부' when 'pet' then '반려동물' when 'cv' then '이력서' when 'workout' then '운동' when 'business' then '매출·손익' when 'cnc' then '경조사' else r.service end;
    out := out || jsonb_build_object('metric', 'days', 'svc', r.service, 'base', round(r.avg, 1), 'target', least(7, ceil(r.avg)::int + 1), 'win', 7,
      'n', nm || ' 주 ' || least(7, ceil(r.avg)::int + 1) || '일 기록', 'why', '지난 4주 동안 주 평균 ' || round(r.avg, 1) || '일 기록했습니다');
  end loop;
  /* ② 최고 연속 넘기기(서비스 상관없이 기록한 날) */
  for d in select distinct day from public.ds_engage_days where user_id = me and day between today - 180 and today - 1 order by day loop
    if prev is not null and d = prev + 1 then run := run + 1; else run := 1; end if; prev := d; if run > best then best := run; end if;
  end loop;
  if best >= 2 and best < 30 then
    out := out || jsonb_build_object('metric', 'streak', 'svc', 'any', 'base', best, 'target', best + 1, 'win', best + 1,
      'n', (best + 1) || '일 연속 기록', 'why', '지금까지 가장 길게 이어 간 연속 기록은 ' || best || '일입니다');
  end if;
  /* ③ 운동 시간 */
  if to_regclass('public.wk_sessions') is not null then
    select coalesce(sum(duration_sec), 0) / 60.0 / 4 into wk from public.wk_sessions where user_id = me and ended_at is not null and (started_at at time zone 'Asia/Seoul')::date between today - 28 and today - 1;
    if wk >= 10 then
      out := out || jsonb_build_object('metric', 'wkmin', 'svc', 'workout', 'base', round(wk), 'target', (ceil(wk * 1.1 / 10) * 10)::int, 'win', 7,
        'n', '7일 동안 운동 ' || (ceil(wk * 1.1 / 10) * 10)::int || '분', 'why', '지난 4주 동안 주 평균 ' || round(wk) || '분 운동했습니다');
    end if;
  end if;
  return out;
end $$;
revoke all on function public._ds_chal_self_suggest(uuid) from public, anon, authenticated;

/* 진행값: 기록한 날 수(서비스별·연속) 또는 운동 분 */
create or replace function public._ds_chal_self_val(me uuid, p_metric text, p_svc text, p_from date, p_to date) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int := 0; d date; run int := 0; prev date;
begin
  if p_to < p_from then return 0; end if;
  if p_metric = 'days' then
    select count(distinct day) into n from public.ds_engage_days where user_id = me and service = p_svc and day between p_from and p_to;
  elsif p_metric = 'streak' then   /* 시작한 날부터 끊기지 않고 이어진 날 수 */
    for d in select distinct day from public.ds_engage_days where user_id = me and day between p_from and p_to order by day loop
      if (prev is null and d = p_from) or (prev is not null and d = prev + 1) then run := run + 1; prev := d; else exit; end if;
    end loop; n := run;
  elsif p_metric = 'wkmin' and to_regclass('public.wk_sessions') is not null then
    select coalesce(sum(duration_sec), 0) / 60 into n from public.wk_sessions where user_id = me and ended_at is not null and (started_at at time zone 'Asia/Seoul')::date between p_from and p_to;
  end if;
  return coalesce(n, 0);
end $$;
revoke all on function public._ds_chal_self_val(uuid, text, text, date, date) from public, anon, authenticated;

/* 목록: 제안 + 내가 도전 중·끝난 「나를 넘기」 (끝난 것 정리 포함) */
create or replace function public.ds_chal_self() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date; r record; v int; endd date; mine jsonb := '[]'::jsonb; sug jsonb; run int := 0; won jsonb := '[]'::jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform pg_advisory_xact_lock(hashtext('ds_chal:' || me::text));
  for r in select * from public.ds_chal where user_id = me and metric is not null and status = 'on' loop
    endd := r.started_on + r.win - 1;
    v := public._ds_chal_self_val(me, r.metric, r.svc, r.started_on, least(endd, today));
    if v >= r.target then
      update public.ds_chal set status = 'done', done_on = today where user_id = me and key = r.key and started_on = r.started_on;
      won := won || jsonb_build_object('key', r.key, 'target', r.target, 'base', r.base);
    elsif today > endd or (r.metric = 'streak' and v < (today - r.started_on))
       or (r.metric = 'days' and v + (endd - today) + (case when exists (select 1 from public.ds_engage_days where user_id = me and service = r.svc and day = today) then 0 else 1 end) < r.target) then
      update public.ds_chal set status = 'missed' where user_id = me and key = r.key and started_on = r.started_on;
    end if;
  end loop;
  for r in select * from public.ds_chal where user_id = me and metric is not null order by started_on desc, created_at desc limit 12 loop
    endd := r.started_on + r.win - 1;
    mine := mine || jsonb_build_object('key', r.key, 'metric', r.metric, 'svc', r.svc, 'target', r.target, 'base', r.base, 'win', r.win, 'status', r.status, 'started_on', r.started_on, 'ends_on', endd, 'done_on', r.done_on,
      'val', public._ds_chal_self_val(me, r.metric, r.svc, r.started_on, least(endd, today)));
  end loop;
  /* 연속으로 나를 넘은 횟수(가장 최근부터 done 이 이어진 수, 진행 중인 것은 건너뜀) */
  for r in select status from public.ds_chal where user_id = me and metric is not null and status in ('done', 'missed', 'quit') order by started_on desc, created_at desc loop
    if r.status = 'done' then run := run + 1; else exit; end if;
  end loop;
  sug := public._ds_chal_self_suggest(me);
  return jsonb_build_object('suggest', sug, 'mine', mine, 'beat', run, 'won', won, 'today', today);
end $$;
revoke all on function public.ds_chal_self() from public, anon;
grant execute on function public.ds_chal_self() to authenticated;

/* 도전하기: 목표는 서버가 다시 계산(화면 값은 믿지 않음) */
create or replace function public.ds_chal_self_join(p_metric text, p_svc text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date; s jsonb; k text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select x into s from jsonb_array_elements(public._ds_chal_self_suggest(me)) x where x->>'metric' = p_metric and x->>'svc' = p_svc limit 1;
  if s is null then return jsonb_build_object('ok', false, 'why', 'none'); end if;
  k := 'self:' || p_metric || ':' || p_svc;
  if exists (select 1 from public.ds_chal where user_id = me and key = k and status = 'on') then return jsonb_build_object('ok', false, 'why', 'on'); end if;
  if (select count(*) from public.ds_chal where user_id = me and status = 'on') >= 3 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  insert into public.ds_chal(user_id, key, started_on, metric, svc, target, win, base) values (me, k, today, p_metric, p_svc, (s->>'target')::int, (s->>'win')::int, (s->>'base')::numeric)
    on conflict (user_id, key, started_on) do update set status = 'on', done_on = null, target = excluded.target, win = excluded.win, base = excluded.base;
  return jsonb_build_object('ok', true, 'target', (s->>'target')::int);
end $$;
revoke all on function public.ds_chal_self_join(text, text) from public, anon;
grant execute on function public.ds_chal_self_join(text, text) to authenticated;
