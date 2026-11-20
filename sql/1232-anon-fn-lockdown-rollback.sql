-- [1232 되돌리기] 2026-11-20 이전 상태로
begin;
create or replace function public.account_reentry_state(p_email text)
 returns jsonb
 language sql
 stable security definer
 set search_path to 'datasmith_asset', 'public'
as $function$
  select jsonb_build_object(
    'locked', exists(
      select 1 from datasmith_asset.account_deletions d
      where d.email = lower(p_email) and d.deleted_at > now() - interval '7 days'),
    'until', (
      select d.deleted_at + interval '7 days'
      from datasmith_asset.account_deletions d
      where d.email = lower(p_email) and d.deleted_at > now() - interval '7 days'
      limit 1)
  );
$function$;
grant execute on function public.account_reentry_state(text) to public, anon, authenticated, service_role;
grant execute on function public.redeem_code_check(text, text) to public, anon, authenticated, service_role;
commit;
