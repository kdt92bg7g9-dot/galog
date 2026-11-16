-- 1186 Everwalk 관리 화면 통계 (2026-11-16 대표 지시: Everwalk 전용 추적 항목 — 어느 나라에서 가입했는지부터)
-- · 읽기만 합니다. 이용자 데이터를 바꾸지 않습니다. 최고관리자만 부를 수 있고, 부를 때마다 관리자 활동 기록에 남습니다.
-- · 숫자(집계)만 돌려줍니다 — 이메일·계정 번호처럼 누구인지 알 수 있는 값은 넣지 않습니다(법적 문제 방지).
-- · 「Everwalk 가입자」 = everwalk.app 에서 가입해 Everwalk 약관에 동의한 계정(user_metadata.consent_everwalk 가 있는 계정).
--   나라(region)·시간대(tz)는 가입할 때 이용자가 고르거나 기기에서 읽은 값입니다. 위치 조회(IP)는 하지 않습니다.
-- · 재실행 안전. 되돌리기: sql/1186-everwalk-admin-stats-rollback.sql
create or replace function public.everwalk_admin_stats(p_days int default 30) returns jsonb
language plpgsql volatile security definer set search_path = public, auth, pg_temp as $f$   -- 활동 기록을 남기므로(쓰기) stable 이면 안 됨
declare d int := least(greatest(coalesce(p_days, 30), 7), 90); r jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  perform public.datasmith_audit_write('everwalk_stats', null, jsonb_build_object('days', d));
  with ew as (
    select u.id, u.created_at, u.last_sign_in_at, u.email_confirmed_at,
           nullif(u.raw_user_meta_data->>'region', '') region, nullif(u.raw_user_meta_data->>'tz', '') tz,
           coalesce(u.raw_app_meta_data->>'provider', 'email') provider,
           coalesce(u.raw_user_meta_data->'consent_everwalk'->>'ver', '') ver,
           (u.raw_user_meta_data ? 'consent') ds
    from auth.users u where u.raw_user_meta_data ? 'consent_everwalk')
  select jsonb_build_object(
    'days', d,
    'signup', (select jsonb_build_object(
        'total', count(*),
        'today', count(*) filter (where (created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date),
        'd7', count(*) filter (where created_at > now() - interval '7 days'),
        'd30', count(*) filter (where created_at > now() - interval '30 days'),
        'confirmed', count(*) filter (where email_confirmed_at is not null),
        'active7', count(*) filter (where last_sign_in_at > now() - interval '7 days'),
        'saved', count(*) filter (where exists (select 1 from public.everwalk_profiles p where p.user_id = ew.id)),
        'also_datasmith', count(*) filter (where ds)) from ew),
    'by_region', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n, 'n7', n7) order by n desc, k) from (
        select coalesce(region, '(없음)') k, count(*) n, count(*) filter (where created_at > now() - interval '7 days') n7 from ew group by 1) x), '[]'::jsonb),
    'by_tz', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc, k) from (
        select coalesce(tz, '(없음)') k, count(*) n from ew group by 1 order by 2 desc limit 20) x), '[]'::jsonb),
    'by_provider', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (select provider k, count(*) n from ew group by 1) x), '[]'::jsonb),
    'by_ver', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by k desc) from (select ver k, count(*) n from ew group by 1) x), '[]'::jsonb),
    'daily', (select jsonb_agg(jsonb_build_object('d', to_char(g.dy, 'MM-DD'), 'n', (select count(*) from ew where (ew.created_at at time zone 'Asia/Seoul')::date = g.dy)) order by g.dy)
        from (select generate_series((now() at time zone 'Asia/Seoul')::date - (d - 1), (now() at time zone 'Asia/Seoul')::date, interval '1 day')::date as dy) g),
    'use', jsonb_build_object(
        'profiles', (select count(*) from public.everwalk_profiles),
        'profiles7', (select count(*) from public.everwalk_profiles where created_at > now() - interval '7 days'),
        'public', (select count(*) from public.everwalk_profiles where is_public),
        'seen7', (select count(*) from public.everwalk_seen where at > now() - interval '7 days'),
        'seen1', (select count(*) from public.everwalk_seen where at > now() - interval '1 day'),
        'friends', (select count(*) from public.everwalk_friends where status = 'accepted'),
        'gifts7', (select count(*) from public.everwalk_gifts where created_at > now() - interval '7 days'),
        'lanterns7', (select count(*) from public.everwalk_lanterns where created_at > now() - interval '7 days'),
        'lanterns_hidden', (select count(*) from public.everwalk_lanterns where hidden),
        'wallets', (select count(*) from public.everwalk_wallet),
        'stars_avg', (select coalesce(round(avg(stars)), 0) from public.everwalk_wallet)),
    'species', coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (
        select coalesce(nullif(pet->>'sp', ''), '(없음)') k, count(*) n from public.everwalk_profiles group by 1) x), '[]'::jsonb),
    'sky', coalesce((select jsonb_agg(jsonb_build_object('d', to_char(day, 'MM-DD'), 'total', total, 'people', people) order by day) from (
        select day, total, people from public.everwalk_sky order by day desc limit 14) x), '[]'::jsonb)
  ) into r;
  return r;
end $f$;
revoke all on function public.everwalk_admin_stats(int) from public, anon;
grant execute on function public.everwalk_admin_stats(int) to authenticated;
select '1186 ok' as ok;
