-- 1195 everwalk.app 트래픽 분석 (2026-11-17 대표 지시: DATASMITH 최고관리자 화면에서 모으던 지표를 everwalk.app 관리 화면에도 — 트래킹부터)
-- · DATASMITH 개인정보 처리방침 「화면 열람 횟수 집계」와 같은 범위만 셉니다: 영역 · 화면 이름 · 시간 · 기기 종류 · 로그인 여부,
--   새 방문의 유입 경로(이전 사이트 도메인 또는 utm_source 값)와 브라우저 종류, 마지막으로 본 화면 · 머문 시간(초), 단계별 횟수.
--   계정 · 이메일 · IP · 쿠키 · 기기 식별값은 저장하지 않습니다. 숫자만 합산하고 400일 뒤 자동 삭제합니다.
-- · DATASMITH 숫자와 섞이지 않게 표를 따로 둡니다(ew_*). 최고관리자와 「분석에서 빼기」 계정은 세지 않습니다.
-- · 새 표와 새 함수만 만듭니다. 이용자 데이터는 바꾸거나 지우지 않습니다. 다시 실행해도 안전합니다.
-- · 되돌리기: sql/1195-everwalk-traffic-rollback.sql
begin;
do $$ begin
  if to_regprocedure('public.datasmith_scrub(text,integer)') is null then raise exception '먼저 글 가리기 함수(datasmith_scrub)가 필요합니다.'; end if;
  if to_regprocedure('public.ds_is_excluded_uid(uuid)') is null then raise exception '먼저 sql/1161 이 필요합니다.'; end if;
end $$;

create table if not exists public.ew_traffic_hourly (
  hour timestamptz not null, area text not null, path text not null, device text not null check (device in ('mobile','desktop')), authed boolean not null,
  views int not null default 0, visits int not null default 0,
  primary key (hour, area, path, device, authed));
create table if not exists public.ew_traffic_visit (
  day date not null, src text not null, browser text not null, device text not null, visits int not null default 0,
  primary key (day, src, browser, device));
create table if not exists public.ew_traffic_exit (
  day date not null, area text not null, path text not null, device text not null check (device in ('mobile','desktop')),
  exits int not null default 0, bounces int not null default 0, secs bigint not null default 0,
  primary key (day, area, path, device));
create table if not exists public.ew_event_daily (
  day date not null, area text not null, event text not null, n int not null default 0,
  primary key (day, area, event));
alter table public.ew_traffic_hourly enable row level security;
alter table public.ew_traffic_visit enable row level security;
alter table public.ew_traffic_exit enable row level security;
alter table public.ew_event_daily enable row level security;
revoke all on public.ew_traffic_hourly, public.ew_traffic_visit, public.ew_traffic_exit, public.ew_event_daily from anon, authenticated;

-- 세기(익명 허용). p_kind: view(화면 열림) · visit(새 방문) · exit(나감) · event(단계)
create or replace function public.ew_track(p_kind text, p_area text default null, p_path text default null, p_device text default null, p_authed boolean default false,
  p_new boolean default false, p_src text default null, p_browser text default null, p_screens int default 0, p_secs int default 0, p_undo boolean default false, p_event text default null)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare d date := (now() at time zone 'Asia/Seoul')::date; h timestamptz := date_trunc('hour', now());
        ar text := case when p_area in ('first','meadow','game','care','account') then p_area else null end;
        dv text := case when p_device = 'mobile' then 'mobile' else 'desktop' end; pg text; s text; b text; ev text;
        sg int := case when coalesce(p_undo, false) then -1 else 1 end; sc int := greatest(0, least(coalesce(p_secs, 0), 1800));
        bn int := case when coalesce(p_screens, 0) <= 1 then 1 else 0 end;
begin
  if public.ds_is_excluded_uid(auth.uid()) then return; end if;
  if p_kind = 'visit' then
    s := lower(left(regexp_replace(coalesce(p_src, ''), '[^A-Za-z0-9._-]', '', 'g'), 30)); if s = '' then s := 'direct'; end if;
    b := case when p_browser in ('instagram','kakaotalk','facebook','naver','line','samsung','chrome','safari','edge','firefox','other') then p_browser else 'other' end;
    if not exists (select 1 from public.ew_traffic_visit where day = d and src = s and browser = b and device = dv)
       and (select count(*) from public.ew_traffic_visit where day = d) > 600 then return; end if;
    insert into public.ew_traffic_visit(day, src, browser, device, visits) values (d, s, b, dv, 1)
    on conflict (day, src, browser, device) do update set visits = ew_traffic_visit.visits + 1;
    if random() < 0.01 then delete from public.ew_traffic_visit where day < d - 400; end if;
    return;
  end if;
  if ar is null then return; end if;
  if p_kind = 'event' then
    ev := lower(coalesce(p_event, '')); if ev !~ '^[a-z][a-z0-9_]{1,23}$' then return; end if;
    if not exists (select 1 from public.ew_event_daily where day = d and area = ar and event = ev)
       and (select count(*) from public.ew_event_daily where day = d) > 120 then return; end if;
    insert into public.ew_event_daily(day, area, event, n) values (d, ar, ev, 1)
    on conflict (day, area, event) do update set n = ew_event_daily.n + 1;
    if random() < 0.01 then delete from public.ew_event_daily where day < d - 400; end if;
    return;
  end if;
  pg := public.datasmith_scrub(split_part(split_part(coalesce(p_path, '/'), '?', 1), '#', 1), 80); if pg = '' then pg := '/'; end if;
  if p_kind = 'view' then
    if not exists (select 1 from public.ew_traffic_hourly where hour = h and area = ar and path = pg and device = dv and authed = coalesce(p_authed, false))
       and (select count(*) from public.ew_traffic_hourly where hour = h) > 800 then return; end if;
    insert into public.ew_traffic_hourly(hour, area, path, device, authed, views, visits)
    values (h, ar, pg, dv, coalesce(p_authed, false), 1, case when p_new then 1 else 0 end)
    on conflict (hour, area, path, device, authed) do update set views = ew_traffic_hourly.views + 1, visits = ew_traffic_hourly.visits + case when p_new then 1 else 0 end;
    if random() < 0.01 then delete from public.ew_traffic_hourly where hour < now() - interval '400 days'; end if;
  elsif p_kind = 'exit' then
    if not exists (select 1 from public.ew_traffic_exit where day = d and area = ar and path = pg and device = dv)
       and (select count(*) from public.ew_traffic_exit where day = d) > 800 then return; end if;
    insert into public.ew_traffic_exit(day, area, path, device, exits, bounces, secs)
    values (d, ar, pg, dv, greatest(sg, 0), greatest(sg * bn, 0), sc * greatest(sg, 0))
    on conflict (day, area, path, device) do update
      set exits = greatest(ew_traffic_exit.exits + sg, 0), bounces = greatest(ew_traffic_exit.bounces + sg * bn, 0), secs = greatest(ew_traffic_exit.secs + sg * sc, 0);
    if random() < 0.01 then delete from public.ew_traffic_exit where day < d - 400; end if;
  end if;
end $fn$;
revoke all on function public.ew_track(text,text,text,text,boolean,boolean,text,text,int,int,boolean,text) from public;
grant execute on function public.ew_track(text,text,text,text,boolean,boolean,text,text,int,int,boolean,text) to anon, authenticated;

-- 최고관리자 집계(숫자만). 부를 때마다 관리자 활동 기록에 남습니다.
create or replace function public.everwalk_admin_traffic(p_days int default 14) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare nn int := least(greatest(coalesce(p_days, 14), 1), 90); t0 timestamptz := now() - make_interval(days => nn); tp timestamptz := now() - make_interval(days => nn * 2);
        tday date := (now() at time zone 'Asia/Seoul')::date; d0 date; r jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  perform public.datasmith_audit_write('everwalk_traffic', null, jsonb_build_object('days', nn));
  d0 := tday - (nn - 1);
  select jsonb_build_object(
    'days', nn,
    'total', (select jsonb_build_object('views', coalesce(sum(views), 0), 'visits', coalesce(sum(visits), 0),
        'authed', coalesce(sum(views) filter (where authed), 0), 'mobile', coalesce(sum(views) filter (where device = 'mobile'), 0)) from public.ew_traffic_hourly where hour >= t0),
    'prev', (select jsonb_build_object('views', coalesce(sum(views), 0), 'visits', coalesce(sum(visits), 0)) from public.ew_traffic_hourly where hour >= tp and hour < t0),
    'today', (select jsonb_build_object('views', coalesce(sum(views), 0), 'visits', coalesce(sum(visits), 0)) from public.ew_traffic_hourly where (hour at time zone 'Asia/Seoul')::date = tday),
    'daily', (select jsonb_agg(jsonb_build_object('d', to_char(g.dy, 'MM-DD'),
        'views', (select coalesce(sum(views), 0) from public.ew_traffic_hourly where (hour at time zone 'Asia/Seoul')::date = g.dy),
        'visits', (select coalesce(sum(visits), 0) from public.ew_traffic_hourly where (hour at time zone 'Asia/Seoul')::date = g.dy)) order by g.dy)
        from (select generate_series(d0, tday, interval '1 day')::date dy) g),
    'hours', (select jsonb_agg(jsonb_build_object('h', g.h, 'views', (select coalesce(sum(views), 0) from public.ew_traffic_hourly where hour >= t0 and extract(hour from hour at time zone 'Asia/Seoul')::int = g.h)) order by g.h)
        from generate_series(0, 23) g(h)),
    'dow', (select jsonb_agg(jsonb_build_object('k', g.w, 'views', (select coalesce(sum(views), 0) from public.ew_traffic_hourly where hour >= t0 and extract(dow from hour at time zone 'Asia/Seoul')::int = g.w)) order by g.w)
        from generate_series(0, 6) g(w)),
    'by_area', coalesce((select jsonb_agg(x order by x.views desc) from (select area k, sum(views) views, sum(visits) visits, sum(views) filter (where authed) authed, sum(views) filter (where device = 'mobile') mobile
        from public.ew_traffic_hourly where hour >= t0 group by 1) x), '[]'::jsonb),
    'paths', coalesce((select jsonb_agg(x order by x.views desc) from (
        select v.area, v.path k, v.views, v.visits, coalesce(e.exits, 0) exits, coalesce(e.bounces, 0) bounces, coalesce(e.secs, 0) secs
        from (select area, path, sum(views) views, sum(visits) visits from public.ew_traffic_hourly where hour >= t0 group by 1, 2) v
        left join (select area, path, sum(exits) exits, sum(bounces) bounces, sum(secs) secs from public.ew_traffic_exit where day >= d0 group by 1, 2) e on e.area = v.area and e.path = v.path
        order by v.views desc limit 40) x), '[]'::jsonb),
    'src', coalesce((select jsonb_agg(x order by x.n desc) from (select src k, sum(visits) n from public.ew_traffic_visit where day >= d0 group by 1 order by 2 desc limit 25) x), '[]'::jsonb),
    'browser', coalesce((select jsonb_agg(x order by x.n desc) from (select browser k, sum(visits) n from public.ew_traffic_visit where day >= d0 group by 1) x), '[]'::jsonb),
    'device', coalesce((select jsonb_agg(x order by x.n desc) from (select device k, sum(visits) n from public.ew_traffic_visit where day >= d0 group by 1) x), '[]'::jsonb),
    'exit', (select jsonb_build_object('exits', coalesce(sum(exits), 0), 'bounces', coalesce(sum(bounces), 0), 'secs', coalesce(sum(secs), 0)) from public.ew_traffic_exit where day >= d0),
    'events', coalesce((select jsonb_agg(x order by x.n desc) from (select area, event k, sum(n) n, coalesce(sum(n) filter (where day = tday), 0) today from public.ew_event_daily where day >= d0 group by 1, 2) x), '[]'::jsonb),
    'events_daily', coalesce((select jsonb_agg(x order by x.d) from (select to_char(day, 'MM-DD') d, sum(n) n from public.ew_event_daily where day >= d0 group by day) x), '[]'::jsonb)
  ) into r;
  return r;
end $fn$;
revoke all on function public.everwalk_admin_traffic(int) from public, anon;
grant execute on function public.everwalk_admin_traffic(int) to authenticated;
commit;
notify pgrst, 'reload schema';
select '1195 ok' as ok;
