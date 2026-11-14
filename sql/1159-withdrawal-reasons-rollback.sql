-- [1159] 되돌리기 — 탈퇴 이유·관심 서비스 기능만 걷어 냅니다. 이미 쌓인 탈퇴 통계 줄은 남기고(reasons·note·interests 칸이 남아 있어도 무해), 트리거는 1129 내용으로 돌립니다.
create or replace function public.ds_withdrawal_log() returns trigger
language plpgsql security definer set search_path to 'public', 'auth' as $fn$
declare t text; sv text[];
begin
  begin
    if public.ds_is_super_uid(OLD.id) then return OLD; end if;
    select m.tier into t from public.datasmith_memberships m where m.user_id = OLD.id limit 1;
    select coalesce(array_agg(distinct g.service order by g.service), '{}') into sv from public.ds_engage_days g where g.user_id = OLD.id;
    insert into public.ds_withdrawals (days_used, tier, services, kind)
    values (greatest(0, (now()::date - OLD.created_at::date)), coalesce(t, 'free'), coalesce(sv, '{}'),
            case when coalesce(OLD.last_sign_in_at, OLD.created_at) < now() - interval '330 days' then 'dormant' else 'self' end);
  exception when others then null;
  end;
  return OLD;
end $fn$;
drop function if exists public.admin_withdrawal_reasons(integer);
drop function if exists public.ds_withdrawal_reason(text[], text);
drop table if exists public.ds_withdrawal_pending;
notify pgrst, 'reload schema';
select '1159 rollback ok' as ok;
