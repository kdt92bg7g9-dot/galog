-- [1169] 공방 팩스 · 분석 보고서(2026-11-15 대표 지시, 재실행 안전)
--   · 가입한 날을 기준으로 일간·주간·월간·분기·연간 보고서를 만들어 「팩스함」(ds_fax)에 넣고 알림을 보냅니다.
--     주간 = 가입 요일마다 지난 7일, 월간 = 가입한 날(달 끝이면 그 달 마지막 날)마다 지난 한 달, 분기 = 가입 달에서 3개월마다, 연간 = 가입 기념일.
--   · 받는 보고서·알림은 이용자가 고릅니다(ds_fax_prefs). 처음 값: 일간 끔, 나머지 켬, 알림 켬.
--   · 보고서는 이용자 본인 기록을 읽어 숫자만 모읍니다(기록을 바꾸지 않음). 지난 같은 길이 기간과 비교합니다.
--   · 되돌리기: 1169-fax-reports-rollback.sql
create table if not exists public.ds_fax (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  period text not null check (period in ('daily', 'weekly', 'monthly', 'quarterly', 'yearly')),
  p_start date not null, p_end date not null,
  report jsonb not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, period, p_start, p_end)
);
create index if not exists ds_fax_user_idx on public.ds_fax (user_id, created_at desc);
alter table public.ds_fax enable row level security;
drop policy if exists ds_fax_own_read on public.ds_fax;
create policy ds_fax_own_read on public.ds_fax for select using (user_id = auth.uid());

create table if not exists public.ds_fax_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily boolean not null default false, weekly boolean not null default true, monthly boolean not null default true,
  quarterly boolean not null default true, yearly boolean not null default true, notify boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.ds_fax_prefs enable row level security;
drop policy if exists ds_fax_prefs_own on public.ds_fax_prefs;
create policy ds_fax_prefs_own on public.ds_fax_prefs for select using (user_id = auth.uid());

-- 기간 하나의 숫자 모음(서비스별)
create or replace function public.ds_fax_nums(p_uid uuid, s date, e date) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $f$
declare r jsonb := '{}'::jsonb; v jsonb; st jsonb; pid text; ts timestamptz; e1 timestamptz := (e + 1)::timestamp at time zone 'Asia/Seoul'; s1 timestamptz := s::timestamp at time zone 'Asia/Seoul';
begin
  -- 공통: 기록한 날 · 일기 · 기분 · 캘린더
  r := r || jsonb_build_object('active_days', (select count(distinct day) from ds_engage_days where user_id = p_uid and day between s and e),
    'diary', (select count(*) from ds_diary where user_id = p_uid and day between s and e and coalesce(line, '') <> ''),
    'mood', (select round(avg(mood)::numeric, 1) from ds_diary where user_id = p_uid and day between s and e and mood is not null),
    'cal_done', (select count(*) from ds_calendar_items where user_id = p_uid and day between s and e and done),
    'svc_days', coalesce((select jsonb_object_agg(service, n) from (select service, count(distinct day) n from ds_engage_days where user_id = p_uid and day between s and e group by service) x), '{}'::jsonb));
  -- Asset
  begin
    r := r || jsonb_build_object('asset', jsonb_build_object(
      'new_n', (select count(*) from datasmith_asset.assets where owner_id = p_uid and deleted_at is null and created_at >= s1 and created_at < e1),
      'new_sum', (select coalesce(sum(coalesce(purchase_price, 0) * greatest(coalesce(quantity, 1), 1)), 0) from datasmith_asset.assets where owner_id = p_uid and deleted_at is null and created_at >= s1 and created_at < e1),
      'total_n', (select count(*) from datasmith_asset.assets where owner_id = p_uid and deleted_at is null and created_at < e1),
      'warranty_soon', (select count(*) from datasmith_asset.assets where owner_id = p_uid and deleted_at is null and warranty_end_date between e and e + 30),
      'tx_net', (select coalesce(sum(net), 0) from datasmith_asset.transactions where owner_id = p_uid and occurred_at >= s1 and occurred_at < e1)));
  exception when others then null; end;
  -- Pet: 반려동물마다 저장된 기록(store) 또는 지금 보는 반려동물 기록
  begin
    select payload into st from datasmith_pet.user_state where user_id = p_uid;
    if st is not null then
      v := jsonb_build_object('walk_n', 0, 'walk_min', 0, 'walk_km', 0, 'feed_n', 0, 'water_ml', 0, 'poop_bad', 0, 'behav_n', 0, 'groom_n', 0, 'pets', '[]'::jsonb);
      for pid in select k from jsonb_object_keys(case when jsonb_typeof(st->'store') = 'object' and st->'store' <> '{}'::jsonb then st->'store' else jsonb_build_object('_', st) end) k loop
        declare P jsonb := case when pid = '_' then st else st->'store'->pid end; wn int; wm numeric; wk numeric;
        begin
          select count(*), coalesce(sum((w->>'durationMin')::numeric), 0), coalesce(sum((w->>'distanceKm')::numeric), 0) into wn, wm, wk
            from jsonb_array_elements(case when jsonb_typeof(P->'walks') = 'array' then P->'walks' else '[]' end) w
           where (coalesce(w->>'end', w->>'start'))::timestamptz >= s1 and (coalesce(w->>'end', w->>'start'))::timestamptz < e1;
          v := jsonb_set(v, '{walk_n}', to_jsonb((v->>'walk_n')::int + wn));
          v := jsonb_set(v, '{walk_min}', to_jsonb((v->>'walk_min')::numeric + wm));
          v := jsonb_set(v, '{walk_km}', to_jsonb(round((v->>'walk_km')::numeric + wk, 1)));
          v := jsonb_set(v, '{feed_n}', to_jsonb((v->>'feed_n')::int + (select count(*) from jsonb_array_elements(case when jsonb_typeof(P->'logs') = 'array' then P->'logs' else '[]' end) x where (x->>'ts')::timestamptz >= s1 and (x->>'ts')::timestamptz < e1)));
          v := jsonb_set(v, '{water_ml}', to_jsonb((v->>'water_ml')::numeric + (select coalesce(sum((x->>'ml')::numeric), 0) from jsonb_array_elements(case when jsonb_typeof(P->'waters') = 'array' then P->'waters' else '[]' end) x where (x->>'ts')::timestamptz >= s1 and (x->>'ts')::timestamptz < e1)));
          v := jsonb_set(v, '{poop_bad}', to_jsonb((v->>'poop_bad')::int + (select count(*) from jsonb_array_elements(case when jsonb_typeof(P->'poops') = 'array' then P->'poops' else '[]' end) x where (x->>'ts')::timestamptz >= s1 and (x->>'ts')::timestamptz < e1
              and (coalesce((x->>'shape')::numeric, 0) >= 6 or (x->>'diarrhea')::boolean is true or (x->>'blood')::boolean is true or (x->>'mucus')::boolean is true))));
          v := jsonb_set(v, '{behav_n}', to_jsonb((v->>'behav_n')::int + (select count(*) from jsonb_array_elements(case when jsonb_typeof(P->'behaviors') = 'array' then P->'behaviors' else '[]' end) x where (x->>'ts')::timestamptz >= s1 and (x->>'ts')::timestamptz < e1)));
          v := jsonb_set(v, '{groom_n}', to_jsonb((v->>'groom_n')::int + (select count(*) from jsonb_array_elements(case when jsonb_typeof(P->'grooms') = 'array' then P->'grooms' else '[]' end) x where (x->>'ts')::timestamptz >= s1 and (x->>'ts')::timestamptz < e1)));
        exception when others then null; end;
      end loop;
      v := jsonb_set(v, '{pets}', coalesce((select jsonb_agg(p->>'name') from jsonb_array_elements(case when jsonb_typeof(st->'pets') = 'array' then st->'pets' else '[]' end) p where coalesce(p->>'name', '') <> ''), '[]'::jsonb));
      r := r || jsonb_build_object('pet', v);
    end if;
  exception when others then null; end;
  -- CV
  begin
    r := r || jsonb_build_object('cv', jsonb_build_object(
      'views', (select count(*) from datasmith_cv.access_logs where owner_id = p_uid and created_at >= s1 and created_at < e1),
      'requests', (select count(*) from datasmith_cv.info_requests where owner_id = p_uid and created_at >= s1 and created_at < e1),
      'items_new', (select count(*) from datasmith_cv.items where owner_id = p_uid and created_at >= s1 and created_at < e1),
      'items', (select count(*) from datasmith_cv.items where owner_id = p_uid)));
  exception when others then null; end;
  -- Workout
  begin
    r := r || jsonb_build_object('workout', jsonb_build_object(
      'sessions', (select count(*) from wk_sessions where user_id = p_uid and started_at >= s1 and started_at < e1),
      'minutes', (select coalesce(round(sum(duration_sec) / 60.0), 0) from wk_sessions where user_id = p_uid and started_at >= s1 and started_at < e1),
      'volume', (select coalesce(round(sum(coalesce(reps, 0) * coalesce(weight_kg, 0))), 0) from wk_sets where user_id = p_uid and done_at >= s1 and done_at < e1),
      'top_part', (select part from wk_sets where user_id = p_uid and done_at >= s1 and done_at < e1 and coalesce(part, '') <> '' group by part order by count(*) desc limit 1),
      'meal_days', (select count(distinct eaten_on) from wk_meals where user_id = p_uid and eaten_on between s and e),
      'kcal_day', (select round(avg(k)) from (select sum(kcal) k from wk_meals where user_id = p_uid and eaten_on between s and e group by eaten_on) x),
      'body_n', (select count(*) from wk_body_logs where user_id = p_uid and measured_at between s and e)));
  exception when others then null; end;
  -- Envelope
  begin
    r := r || jsonb_build_object('envelope', jsonb_build_object(
      'out_n', (select count(*) from envelope_entries where user_id = p_uid and direction = 'out' and event_date between s and e),
      'out_sum', (select coalesce(sum(amount), 0) from envelope_entries where user_id = p_uid and direction = 'out' and event_date between s and e),
      'in_n', (select count(*) from envelope_entries where user_id = p_uid and direction = 'in' and event_date between s and e),
      'in_sum', (select coalesce(sum(amount), 0) from envelope_entries where user_id = p_uid and direction = 'in' and event_date between s and e)));
  exception when others then null; end;
  -- Business
  begin
    r := r || jsonb_build_object('business', jsonb_build_object(
      'revenue', (select coalesce(sum(b.amount), 0) from biz_entries b join biz_categories c on c.id = b.category_id where b.user_id = p_uid and c.kind = 'revenue' and b.entry_date between s and e),
      'expense', (select coalesce(sum(b.amount), 0) from biz_entries b join biz_categories c on c.id = b.category_id where b.user_id = p_uid and c.kind = 'expense' and b.entry_date between s and e),
      'entries', (select count(*) from biz_entries where user_id = p_uid and entry_date between s and e),
      'top_exp', (select c.name from biz_entries b join biz_categories c on c.id = b.category_id where b.user_id = p_uid and c.kind = 'expense' and b.entry_date between s and e group by c.name order by sum(b.amount) desc limit 1)));
  exception when others then null; end;
  return r;
end $f$;
revoke all on function public.ds_fax_nums(uuid, date, date) from public, anon, authenticated;

-- 보고서 한 장 만들기: 이번 기간 + 바로 앞 같은 길이 기간
create or replace function public.ds_fax_make(p_uid uuid, p_period text, s date, e date) returns bigint
language plpgsql security definer set search_path to 'public', 'auth' as $f$
declare cur jsonb; prev jsonb; len int := e - s + 1; nm text; id0 bigint; lab text;
begin
  lab := case p_period when 'daily' then '일간 보고서' when 'weekly' then '주간 보고서' when 'monthly' then '월간 보고서' when 'quarterly' then '분기 보고서' else '연간 보고서' end;
  select coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), nullif(u.raw_user_meta_data->>'name', ''), nullif(u.raw_user_meta_data->>'full_name', ''), nullif(w.name, ''), '이용자') into nm
    from auth.users u left join public.ds_ws_profile w on w.user_id = u.id where u.id = p_uid;
  cur := public.ds_fax_nums(p_uid, s, e); prev := public.ds_fax_nums(p_uid, s - len, s - 1);
  insert into public.ds_fax (user_id, period, p_start, p_end, report)
  values (p_uid, p_period, s, e, jsonb_build_object('to', nm, 'from', 'DATASMITH', 'label', lab, 'cur', cur, 'prev', prev, 'issued', now()))
  on conflict (user_id, period, p_start, p_end) do nothing returning id into id0;
  return id0;
end $f$;
revoke all on function public.ds_fax_make(uuid, text, date, date) from public, anon, authenticated;

-- 오늘 받을 보고서 정하기(가입한 날 기준, 한국 시간)
create or replace function public.ds_fax_due(p_join date, d date) returns table(period text, s date, e date)
language sql immutable as $f$
  with m0 as (select ((extract(year from d) - extract(year from p_join)) * 12 + extract(month from d) - extract(month from p_join))::int mon),
       m as (select mon, (p_join + make_interval(months => mon))::date anchor from m0)   -- 달 끝 가입(예: 31일)은 짧은 달의 마지막 날이 기준일
  select 'daily', d - 1, d - 1 where d > p_join
  union all select 'weekly', d - 7, d - 1 where d - p_join >= 7 and (d - p_join) % 7 = 0
  union all select 'monthly', (p_join + make_interval(months => m.mon - 1))::date, d - 1 from m where m.mon >= 1 and m.anchor = d
  union all select 'quarterly', (p_join + make_interval(months => m.mon - 3))::date, d - 1 from m where m.mon >= 3 and m.mon % 3 = 0 and m.anchor = d
  union all select 'yearly', (p_join + make_interval(months => m.mon - 12))::date, d - 1 from m where m.mon >= 12 and m.mon % 12 = 0 and m.anchor = d
$f$;

-- 매일 아침: 받을 보고서를 만들고 알림
create or replace function public.ds_fax_tick() returns int
language plpgsql security definer set search_path to 'public', 'auth' as $f$
declare u record; q record; pf public.ds_fax_prefs; d date := (now() at time zone 'Asia/Seoul')::date; n int := 0; nid bigint; lab text;
begin
  for u in select id, (created_at at time zone 'Asia/Seoul')::date j from auth.users where deleted_at is null and not public.ds_is_excluded_uid(id) loop
    begin
      pf := null; select * into pf from public.ds_fax_prefs where user_id = u.id;
      for q in select * from public.ds_fax_due(u.j, d) loop
        if (q.period = 'daily' and not coalesce(pf.daily, false)) or (q.period = 'weekly' and not coalesce(pf.weekly, true)) or (q.period = 'monthly' and not coalesce(pf.monthly, true))
           or (q.period = 'quarterly' and not coalesce(pf.quarterly, true)) or (q.period = 'yearly' and not coalesce(pf.yearly, true)) then continue; end if;
        nid := public.ds_fax_make(u.id, q.period, q.s, q.e);
        if nid is not null then
          n := n + 1; lab := case q.period when 'daily' then '일간' when 'weekly' then '주간' when 'monthly' then '월간' when 'quarterly' then '분기' else '연간' end;
          if coalesce(pf.notify, true) and public.datasmith_notif_channel_ok(u.id, 'os', '분석 보고서', 'fax.' || q.period, 'in_app') then
            insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
            values (u.id, 'os', 'event', lab || ' 보고서가 팩스로 도착했습니다', to_char(q.s, 'FMMM월 FMDD일') || case when q.s = q.e then '' else ' ~ ' || to_char(q.e, 'FMMM월 FMDD일') end || ' 기록을 모아 봤습니다. 공방의 팩스에서 볼 수 있습니다.',
                    '/?fax=' || nid, false, '분석 보고서', 'os:fax:' || nid, 'os:fax:' || nid) on conflict do nothing;
          end if;
        end if;
      end loop;
    exception when others then null; end;
  end loop;
  return n;
end $f$;
revoke all on function public.ds_fax_tick() from public, anon, authenticated;

-- 이용자용: 목록 · 읽음 · 설정 · 지금 받아 보기
create or replace function public.ds_fax_list(p_limit int default 30) returns jsonb
language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'period', period, 's', p_start, 'e', p_end, 'report', report, 'at', created_at, 'read', read_at is not null) order by created_at desc)
      from (select * from public.ds_fax where user_id = auth.uid() order by created_at desc limit least(greatest(p_limit, 1), 100)) x), '[]'::jsonb),
    'unread', (select count(*) from public.ds_fax where user_id = auth.uid() and read_at is null),
    'prefs', coalesce((select to_jsonb(p) - 'user_id' - 'updated_at' from public.ds_fax_prefs p where user_id = auth.uid()), '{"daily":false,"weekly":true,"monthly":true,"quarterly":true,"yearly":true,"notify":true}'::jsonb),
    'join', (select (created_at at time zone 'Asia/Seoul')::date from auth.users where id = auth.uid()))
$f$;
create or replace function public.ds_fax_read(p_id bigint) returns void
language sql security definer set search_path to 'public' as $f$ update public.ds_fax set read_at = now() where id = p_id and user_id = auth.uid() and read_at is null $f$;
create or replace function public.ds_fax_set_prefs(p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() is null then raise exception 'login'; end if;
  insert into public.ds_fax_prefs (user_id, daily, weekly, monthly, quarterly, yearly, notify, updated_at)
  values (auth.uid(), coalesce((p->>'daily')::boolean, false), coalesce((p->>'weekly')::boolean, true), coalesce((p->>'monthly')::boolean, true), coalesce((p->>'quarterly')::boolean, true), coalesce((p->>'yearly')::boolean, true), coalesce((p->>'notify')::boolean, true), now())
  on conflict (user_id) do update set daily = excluded.daily, weekly = excluded.weekly, monthly = excluded.monthly, quarterly = excluded.quarterly, yearly = excluded.yearly, notify = excluded.notify, updated_at = now();
  return (select to_jsonb(x) - 'user_id' - 'updated_at' from public.ds_fax_prefs x where user_id = auth.uid());
end $f$;
-- 지금 받아 보기: 고른 종류의 가장 최근 「끝난」 기간(가입일 기준)으로 한 장(같은 기간은 한 번만 만듭니다).
create or replace function public.ds_fax_now(p_period text) returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $f$
declare j date; d date := (now() at time zone 'Asia/Seoul')::date; s date; e date; k int; a int; nid bigint;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  if p_period not in ('daily', 'weekly', 'monthly', 'quarterly', 'yearly') then raise exception 'period'; end if;
  select (created_at at time zone 'Asia/Seoul')::date into j from auth.users where id = auth.uid();
  if p_period = 'daily' then e := d - 1; s := e;
  elsif p_period = 'weekly' then
    k := ((d - j) / 7) * 7;   -- 가입일부터 7일씩 끊은 가장 최근 경계
    if k < 7 then s := j; e := d - 1; else e := j + k - 1; s := e - 6; end if;
  else
    k := case p_period when 'monthly' then 1 when 'quarterly' then 3 else 12 end;
    a := (((extract(year from d) - extract(year from j)) * 12 + extract(month from d) - extract(month from j))::int / k) * k;
    if (j + make_interval(months => a))::date > d then a := a - k; end if;
    if a <= 0 then s := j; e := d - 1;
    else e := (j + make_interval(months => a))::date - 1; s := (j + make_interval(months => a - k))::date; end if;
  end if;
  if s < j then s := j; end if; if e < s then e := s; end if;
  nid := public.ds_fax_make(auth.uid(), p_period, s, e);
  if nid is null then select id into nid from public.ds_fax where user_id = auth.uid() and period = p_period and p_start = s and p_end = e; end if;
  return jsonb_build_object('id', nid, 's', s, 'e', e);
end $f$;
grant execute on function public.ds_fax_list(int), public.ds_fax_read(bigint), public.ds_fax_set_prefs(jsonb), public.ds_fax_now(text) to authenticated;
revoke execute on function public.ds_fax_list(int), public.ds_fax_read(bigint), public.ds_fax_set_prefs(jsonb), public.ds_fax_now(text) from anon;

-- 매일 한국 시각 오전 7시 7분(UTC 22:07)
do $c$ begin
  if exists (select 1 from cron.job where jobname = 'ds-fax-tick') then perform cron.unschedule('ds-fax-tick'); end if;
  perform cron.schedule('ds-fax-tick', '7 22 * * *', 'select public.ds_fax_tick()');
end $c$;
select '1169 ok' as ok;
