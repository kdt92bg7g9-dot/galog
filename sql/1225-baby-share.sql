-- 1225 육아 기록 함께 쓰기 — 2026-12-20 부터(1224 다음에 실행). 실행은 대표 「실행해」 뒤에만.
-- 처리방침 12월 16일판 제2조 3-2 「함께 쓰기」 줄 · 2026-11-20 대표 지시 「12월 20일에 육아에 함께 쓰기를 저절로」.
--   · 내 계정 「함께 쓰기」로 이미 연결한 계정에게만, 회원이 육아 화면에서 직접 켤 때만 보입니다(ds_link_shares 'baby').
--   · 권한은 scope.mode: 'view'(보기만) · 'edit'(함께 기록). 각자 자기 줄(ds_baby_state)에만 쓰고, 받는 쪽 화면이 합칩니다(돌봄 반려동물과 같은 방식).
--   · 12월 20일 전에는 켤 수 없습니다(함수가 막음). 운영자 예외 없음 — 관리 화면 · 관리자 함수에서 읽지 않습니다.
--   · 저장된 기록은 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1225-baby-share-rollback.sql
begin;

alter table public.ds_link_shares drop constraint if exists ds_link_shares_service_key_check;
alter table public.ds_link_shares add constraint ds_link_shares_service_key_check
  check (service_key = any (array['asset','pet','cv','business','workout','calendar','everwalk','baby']));

create or replace function public.ds_link_set_share(p_link uuid, p_service text, p_enabled boolean, p_scope jsonb default null::jsonb)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  p_service := public.ds_svc_norm(p_service);
  if me is null then raise exception 'not_authenticated'; end if;
  if p_scope is not null and length(p_scope::text) > 2000 then raise exception 'INVALID_SCOPE'; end if;
  if not exists (select 1 from public.ds_links where id = p_link and status = 'accepted' and me in (user_a, user_b)) then raise exception 'NOT_LINKED'; end if;
  if p_service not in ('asset','pet','cv','business','workout','calendar','everwalk','baby') then raise exception 'INVALID_SERVICE'; end if;
  if p_service = 'baby' and coalesce(p_enabled, false) then
    if now() < '2026-12-20 00:00:00+09' then raise exception 'NOT_YET'; end if;
    if not exists (select 1 from public.ds_baby_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
    if coalesce(p_scope->>'mode', 'view') not in ('view', 'edit') then raise exception 'INVALID_SCOPE'; end if;
  end if;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope)
  values (p_link, me, p_service, coalesce(p_enabled, false), coalesce(p_scope, '{}'::jsonb))
  on conflict (link_id, owner_id, service_key) do update
    set enabled = excluded.enabled, scope = case when p_scope is null then public.ds_link_shares.scope else excluded.scope end, updated_at = now();
end $function$;

-- 함께 쓰는 사람의 육아 줄 읽기. 넘겨주는 기록장은 둘 사이의 것만 — 제3자의 기록장 사본은 넘기지 않습니다.
--   · 상대가 나에게 켠 경우(보기 · 함께 기록): 상대 자신의 기록장 + 상대가 고친 「내 기록장」 기록.
--   · 내가 상대에게 「함께 기록」만 준 경우: 상대가 고친 「내 기록장」 기록만.
create or replace function public.ds_baby_partner_states()
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); res jsonb;
begin
  if me is null then return '[]'::jsonb; end if;
  if not exists (select 1 from public.ds_baby_state where user_id = me) then return '[]'::jsonb; end if;
  with pr as (
    select case when l.user_a = me then l.user_b else l.user_a end oid, l.id link_id
      from public.ds_links l where l.status = 'accepted' and me in (l.user_a, l.user_b)
  ), x as (
    select pr.oid, pr.link_id,
           (select s.scope->>'mode' from public.ds_link_shares s where s.link_id = pr.link_id and s.owner_id = pr.oid and s.service_key = 'baby' and s.enabled) their_mode,
           (select s.scope->>'mode' from public.ds_link_shares s where s.link_id = pr.link_id and s.owner_id = me and s.service_key = 'baby' and s.enabled) my_mode
      from pr
  ), y as (
    select x.*, b.payload p, b.updated_at,
           coalesce((select jsonb_agg(k) from jsonb_array_elements(coalesce(b.payload->'kids', '[]'::jsonb)) k
                      where (x.their_mode in ('view', 'edit') and coalesce(k->>'own', '') in ('', x.oid::text))
                         or coalesce(k->>'own', '') = me::text), '[]'::jsonb) kids
      from x join public.ds_baby_state b on b.user_id = x.oid
     where x.their_mode in ('view', 'edit') or x.my_mode = 'edit'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'owner_id', y.oid, 'name', public._ds_disp(y.oid), 'link_id', y.link_id,
           'mode', coalesce(y.their_mode, ''), 'my_mode', coalesce(y.my_mode, ''), 'updated_at', y.updated_at,
           'payload', jsonb_build_object('v', 1, 'kids', y.kids,
              'ev', coalesce((select jsonb_agg(e) from jsonb_array_elements(coalesce(y.p->'ev', '[]'::jsonb)) e
                               where exists (select 1 from jsonb_array_elements(y.kids) k where k->'id' = e->'kid')), '[]'::jsonb),
              'del', coalesce(y.p->'del', '{}'::jsonb), 'delk', coalesce(y.p->'delk', '{}'::jsonb)))), '[]'::jsonb)
    into res from y;
  return res;
end $function$;
revoke all on function public.ds_baby_partner_states() from public, anon;
grant execute on function public.ds_baby_partner_states() to authenticated;

commit;
