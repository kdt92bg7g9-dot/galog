-- 1091 되돌리기 — 1085 원래 정의로 복원
create or replace function public._ds_trial_window(p_uid uuid, out started timestamptz, out ended timestamptz)
language sql stable security definer set search_path = public, pg_temp as $f$
  select f.used_at,
         coalesce((select max(e.expires_at) from public.datasmith_entitlements e
                   where e.user_id = p_uid and e.source = 'free7'), f.used_at + interval '7 days')
  from public.datasmith_free_used f where f.user_id = p_uid;
$f$;
revoke all on function public._ds_trial_window(uuid) from public, anon, authenticated;
select '되돌리기 완료' as result;
