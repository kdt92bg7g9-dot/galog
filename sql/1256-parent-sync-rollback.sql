-- 1256 되돌리기: 부모님 기록 계정 저장 · 함께 쓰기를 거둡니다.
-- 주의: ds_parent_state 를 지우면 계정에 저장된 부모님 기록도 지워집니다. 12월 28일 뒤라면 실행 전 백업 필수(대표 승인 뒤에만).
--       ds_link_shares 의 'parent' 줄(켜고 끈 설정)만 지우고, 다른 서비스 설정은 그대로 둡니다.
begin;
drop function if exists public.ds_parent_partner_states();
delete from public.ds_link_shares where service_key = 'parent';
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
    if (now() < '2026-12-20 00:00:00+09' and not public.ds_early_tester()) then raise exception 'NOT_YET'; end if;
    if not exists (select 1 from public.ds_baby_state where user_id = me) then raise exception 'NEED_CONSENT'; end if;
    if coalesce(p_scope->>'mode', 'view') not in ('view', 'edit') then raise exception 'INVALID_SCOPE'; end if;
  end if;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope)
  values (p_link, me, p_service, coalesce(p_enabled, false), coalesce(p_scope, '{}'::jsonb))
  on conflict (link_id, owner_id, service_key) do update
    set enabled = excluded.enabled, scope = case when p_scope is null then public.ds_link_shares.scope else excluded.scope end, updated_at = now();
end $function$;
drop table if exists public.ds_parent_state;
commit;
