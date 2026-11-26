-- 1256 부모님 돌봄 기록 계정 저장 · 함께 쓰기(선택) — 2026-12-28 부터. 실행은 대표 「실행해」 뒤에만(아직 실행하지 않음).
-- 2026-11-27 대표 지시 「우선 기기 저장으로 하다가 서버 저장되게」. 처리방침 12월 16일판 제2조 3-4 · 2026-11-27 보완 공지(30일 전).
--   · 이용자가 부모님 돌봄 화면에서 켜고 세 가지(일반 · 건강 정보(민감정보) · 부모님께 알림)에 따로 동의한 경우에만 저장합니다.
--   · 본인만 읽고 씁니다(운영자 예외 없음). 함께 쓰기는 ds_link_shares 'parent'(scope.mode 'view' 보기만 · 'edit' 함께 기록).
--   · 12월 28일 전에는 저장 · 켜기를 함수 · 규칙이 막습니다(시험 계정 ds_early_tester() 만 먼저 — sql/1247 과 같은 기준).
--   · 저장된 기록은 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: sql/1256-parent-sync-rollback.sql
-- 실행 전 확인: ds_baby_state · ds_early_tester() · ds_link_set_share 가 있어야 합니다(1224 · 1225 · 1247 다음).
begin;

create table if not exists public.ds_parent_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 5000000),
  consent_basic_at timestamptz not null,
  consent_health_at timestamptz not null,
  consent_notice_at timestamptz not null,
  consent_version text not null,
  updated_at timestamptz not null default now()
);
alter table public.ds_parent_state enable row level security;
drop policy if exists parent_own_select on public.ds_parent_state;
create policy parent_own_select on public.ds_parent_state for select using (user_id = auth.uid());
drop policy if exists parent_own_insert on public.ds_parent_state;
create policy parent_own_insert on public.ds_parent_state for insert
  with check (user_id = auth.uid() and (now() >= '2026-12-28 00:00:00+09' or public.ds_early_tester()));
drop policy if exists parent_own_update on public.ds_parent_state;
create policy parent_own_update on public.ds_parent_state for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists parent_own_delete on public.ds_parent_state;
create policy parent_own_delete on public.ds_parent_state for delete using (user_id = auth.uid());
revoke all on public.ds_parent_state from anon;
grant select, insert, update, delete on public.ds_parent_state to authenticated;

alter table public.ds_link_shares drop constraint if exists ds_link_shares_service_key_check;
alter table public.ds_link_shares add constraint ds_link_shares_service_key_check
  check (service_key = any (array['asset','pet','cv','business','workout','calendar','everwalk','baby','parent']));

create or replace function public.ds_link_set_share(p_link uuid, p_service text, p_enabled boolean, p_scope jsonb default null::jsonb)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  p_service := public.ds_svc_norm(p_service);
  if me is null then raise exception 'not_authenticated'; end if;
  if p_scope is not null and length(p_scope::text) > 2000 then raise exception 'INVALID_SCOPE'; end if;
  if not exists (select 1 from public.ds_links where id = p_link and status = 'accepted' and me in (user_a, user_b)) then raise exception 'NOT_LINKED'; end if;
  if p_service not in ('asset','pet','cv','business','workout','calendar','everwalk','baby','parent') then raise exception 'INVALID_SERVICE'; end if;
  if p_service = 'baby' and coalesce(p_enabled, false) then
    if (now() < '2026-12-20 00:00:00+09' and not public.ds_early_tester()) then raise exception 'NOT_YET'; end if;
    if not exists (select 1 from public.ds_baby_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
    if coalesce(p_scope->>'mode', 'view') not in ('view', 'edit') then raise exception 'INVALID_SCOPE'; end if;
  end if;
  if p_service = 'parent' and coalesce(p_enabled, false) then
    if (now() < '2026-12-28 00:00:00+09' and not public.ds_early_tester()) then raise exception 'NOT_YET'; end if;
    if not exists (select 1 from public.ds_parent_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
    if coalesce(p_scope->>'mode', 'view') not in ('view', 'edit') then raise exception 'INVALID_SCOPE'; end if;
  end if;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope)
  values (p_link, me, p_service, coalesce(p_enabled, false), coalesce(p_scope, '{}'::jsonb))
  on conflict (link_id, owner_id, service_key) do update
    set enabled = excluded.enabled, scope = case when p_scope is null then public.ds_link_shares.scope else excluded.scope end, updated_at = now();
end $function$;

-- 함께 쓰는 사람의 부모님 줄 읽기(육아 ds_baby_partner_states 와 같은 방식). 넘겨주는 것은 둘 사이의 것만 — 제3자의 사본은 넘기지 않습니다.
create or replace function public.ds_parent_partner_states()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); res jsonb;
begin
  if me is null then return '[]'::jsonb; end if;
  if not exists (select 1 from public.ds_parent_state where user_id = me) then return '[]'::jsonb; end if;
  with pr as (
    select case when l.user_a = me then l.user_b else l.user_a end oid, l.id link_id
      from public.ds_links l where l.status = 'accepted' and me in (l.user_a, l.user_b)
  ), x as (
    select pr.oid, pr.link_id,
           (select s.scope->>'mode' from public.ds_link_shares s where s.link_id = pr.link_id and s.owner_id = pr.oid and s.service_key = 'parent' and s.enabled) their_mode,
           (select s.scope->>'mode' from public.ds_link_shares s where s.link_id = pr.link_id and s.owner_id = me and s.service_key = 'parent' and s.enabled) my_mode
      from pr
  ), y as (
    select x.*, b.payload p, b.updated_at,
           coalesce((select jsonb_agg(k) from jsonb_array_elements(coalesce(b.payload->'ps', '[]'::jsonb)) k
                      where (x.their_mode in ('view', 'edit') and coalesce(k->>'own', '') in ('', x.oid::text))
                         or coalesce(k->>'own', '') = me::text), '[]'::jsonb) ps
      from x join public.ds_parent_state b on b.user_id = x.oid
     where x.their_mode in ('view', 'edit') or x.my_mode = 'edit'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'owner_id', y.oid, 'name', public._ds_disp(y.oid), 'link_id', y.link_id,
           'mode', coalesce(y.their_mode, ''), 'my_mode', coalesce(y.my_mode, ''), 'updated_at', y.updated_at,
           'payload', jsonb_build_object('v', 1, 'ps', y.ps,
              'ev', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(y.p->'ev', '[]'::jsonb)) e
                               where exists (select 1 from jsonb_array_elements(y.ps) k where k->'id' = e->'p')), '[]'::jsonb),
              'del', coalesce(y.p->'del', '{}'::jsonb), 'delp', coalesce(y.p->'delp', '{}'::jsonb)))), '[]'::jsonb)
    into res from y;
  return res;
end $function$;
revoke all on function public.ds_parent_partner_states() from anon;
grant execute on function public.ds_parent_partner_states() to authenticated;

commit;
