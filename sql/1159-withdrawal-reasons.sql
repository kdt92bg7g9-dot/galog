-- 1159 — 탈퇴 이유 듣기(보기 선택, 선택 사항) + 가입 때 고른 관심 서비스별 탈퇴 분석 (2026-11-15 대표 지시)
--  · 필수(탈퇴 화면의 「탈퇴 이유」가 저장되려면). 이용자 데이터는 바꾸거나 지우지 않습니다.
--  · 탈퇴 직전 이용자가 고른 이유를 잠깐 맡아 두었다가(ds_withdrawal_pending, 계정 번호와 함께),
--    계정이 지워지는 순간 누구인지 알 수 없는 탈퇴 통계(ds_withdrawals)로 옮기고 맡아 둔 줄은 계정과 함께 사라집니다.
--  · 탈퇴를 그만둔 분의 맡아 둔 줄은 2일 뒤 지웁니다(다음 사람이 이유를 낼 때 함께 정리).
--  · 되돌리기: sql/1159-withdrawal-reasons-rollback.sql
alter table public.ds_withdrawals add column if not exists reasons text[] not null default '{}';
alter table public.ds_withdrawals add column if not exists note text;
alter table public.ds_withdrawals add column if not exists interests text[] not null default '{}';   -- 가입 직후 고른 관심 서비스(datasmith_user_prefs.prefs.interests)

create table if not exists public.ds_withdrawal_pending (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reasons text[] not null default '{}',
  note text,
  at timestamptz not null default now()
);
alter table public.ds_withdrawal_pending enable row level security;
revoke all on public.ds_withdrawal_pending from anon, authenticated;

create or replace function public.ds_withdrawal_reason(p_reasons text[], p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); rs text[]; nt text;
begin
  if me is null then return json_build_object('ok', false, 'why', 'login'); end if;
  select coalesce(array_agg(distinct r), '{}') into rs from unnest(coalesce(p_reasons, '{}')) r
   where r in ('feature', 'hard', 'idle', 'other_app', 'bug', 'price', 'privacy', 'noti', 'rejoin', 'etc');
  nt := nullif(left(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), 200), '');
  delete from public.ds_withdrawal_pending where at < now() - interval '2 days';
  insert into public.ds_withdrawal_pending (user_id, reasons, note, at) values (me, rs, nt, now())
    on conflict (user_id) do update set reasons = excluded.reasons, note = excluded.note, at = now();
  return json_build_object('ok', true);
end $fn$;
revoke all on function public.ds_withdrawal_reason(text[], text) from public, anon;
grant execute on function public.ds_withdrawal_reason(text[], text) to authenticated;

-- 탈퇴 통계 트리거: 기존 내용 그대로 + 맡아 둔 이유를 함께 옮김
create or replace function public.ds_withdrawal_log() returns trigger
language plpgsql security definer set search_path to 'public', 'auth' as $fn$
declare t text; sv text[]; rs text[]; nt text; it text[];
begin
  begin
    if public.ds_is_super_uid(OLD.id) then return OLD; end if;
    select m.tier into t from public.datasmith_memberships m where m.user_id = OLD.id limit 1;
    select coalesce(array_agg(distinct g.service order by g.service), '{}') into sv from public.ds_engage_days g where g.user_id = OLD.id;
    select p.reasons, p.note into rs, nt from public.ds_withdrawal_pending p where p.user_id = OLD.id;
    select coalesce(array_agg(distinct x order by x), '{}') into it from public.datasmith_user_prefs u, jsonb_array_elements_text(case when jsonb_typeof(u.prefs->'interests') = 'array' then u.prefs->'interests' else '[]'::jsonb end) x
     where u.user_id = OLD.id and x in ('asset', 'pet', 'cv', 'workout', 'envelope', 'business');
    insert into public.ds_withdrawals (days_used, tier, services, kind, reasons, note, interests)
    values (greatest(0, (now()::date - OLD.created_at::date)), coalesce(t, 'free'), coalesce(sv, '{}'),
            case when coalesce(OLD.last_sign_in_at, OLD.created_at) < now() - interval '330 days' then 'dormant' else 'self' end,
            coalesce(rs, '{}'), nt, coalesce(it, '{}'));
  exception when others then null;   -- 통계가 실패해도 탈퇴는 막지 않습니다
  end;
  return OLD;
end $fn$;

-- 관리자 화면: 탈퇴 이유 모음
create or replace function public.admin_withdrawal_reasons(p_days integer default 90)
returns json language plpgsql stable security definer set search_path to 'public' as $fn$
declare t0 timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 90), 730)));
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'total', (select count(*) from public.ds_withdrawals where withdrawn_at >= t0 and kind = 'self'),
    'answered', (select count(*) from public.ds_withdrawals where withdrawn_at >= t0 and cardinality(reasons) > 0),
    'by_reason', (select coalesce(json_agg(x), '[]'::json) from (select r k, count(*)::int n from public.ds_withdrawals d, unnest(d.reasons) r where d.withdrawn_at >= t0 group by 1 order by 2 desc) x),
    'notes', (select coalesce(json_agg(x order by x.at desc), '[]'::json) from (select withdrawn_at at, note, reasons, interests from public.ds_withdrawals where withdrawn_at >= t0 and note is not null order by withdrawn_at desc limit 50) x),
    -- 관심 서비스별: 지금 회원 중 고른 수 / 기간 중 탈퇴한 사람 중 고른 수 / 그 탈퇴의 이유
    'interest', (select coalesce(json_agg(x order by x.ord), '[]'::json) from (
        select s.ord, s.k,
          (select count(*) from public.datasmith_user_prefs u where jsonb_typeof(u.prefs->'interests') = 'array' and u.prefs->'interests' ? s.k and not public.ds_is_super_uid(u.user_id))::int members,
          (select count(*) from public.ds_withdrawals d where d.withdrawn_at >= t0 and s.k = any(d.interests))::int withdrawn,
          (select coalesce(json_object_agg(q.r, q.n), '{}'::json) from (select r, count(*)::int n from public.ds_withdrawals d, unnest(d.reasons) r where d.withdrawn_at >= t0 and s.k = any(d.interests) group by r) q) reasons
        from (values (1, 'asset'), (2, 'pet'), (3, 'cv'), (4, 'workout'), (5, 'envelope'), (6, 'business')) s(ord, k)) x),
    'picked_members', (select count(*) from public.datasmith_user_prefs u where jsonb_typeof(u.prefs->'interests') = 'array' and jsonb_array_length(u.prefs->'interests') > 0 and not public.ds_is_super_uid(u.user_id)),
    'no_interest_withdrawn', (select count(*) from public.ds_withdrawals where withdrawn_at >= t0 and cardinality(interests) = 0)
  );
end $fn$;
revoke all on function public.admin_withdrawal_reasons(integer) from public, anon;
grant execute on function public.admin_withdrawal_reasons(integer) to authenticated;
notify pgrst, 'reload schema';
select '1159 ok' as ok;
