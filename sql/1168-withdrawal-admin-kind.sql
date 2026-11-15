-- [1168] 탈퇴 집계 바로잡기 (2026-11-15 대표 지적: 예전에 운영자가 지운 계정까지 탈퇴로 세어짐, 재실행 안전)
--   · 원인: 계정이 지워질 때마다(운영자가 정리한 시험·더미 계정 포함) 무조건 「직접 탈퇴(self)」로 한 줄이 쌓였음.
--   · 이제: 이용자가 직접 탈퇴를 신청한 기록(datasmith_asset.account_deletions 또는 탈퇴 이유 맡김)이 있으면 self, 오래 안 쓴 계정은 dormant, 그 밖은 admin(운영자 정리).
--   · 지난 기록: 직접 신청 기록이 없는 4줄(2026-11-06~07, 사용 기간·플랜이 비어 있는 옛 형식, id 3~6)을 admin 으로 바꿈 → 직접 탈퇴는 2명.
--   · 집계 함수 2개(admin_withdrawals · admin_withdrawal_reasons)는 admin 줄을 탈퇴 수에서 뺌. 통계 줄은 지우지 않음(누구인지 알 수 없는 통계 — 이용자 기록 아님).
--   · 되돌리기: 1168-withdrawal-admin-kind-rollback.sql
create or replace function public.ds_withdrawal_log() returns trigger
language plpgsql security definer set search_path to 'public', 'auth' as $function$
declare t text; sv text[]; rs text[]; nt text; it text[]; mine boolean := false;
begin
  begin
    if public.ds_is_excluded_uid(OLD.id) then return OLD; end if;
    select m.tier into t from public.datasmith_memberships m where m.user_id = OLD.id limit 1;
    select coalesce(array_agg(distinct g.service order by g.service), '{}') into sv from public.ds_engage_days g where g.user_id = OLD.id;
    select p.reasons, p.note into rs, nt from public.ds_withdrawal_pending p where p.user_id = OLD.id;
    select coalesce(array_agg(distinct x order by x), '{}') into it from public.datasmith_user_prefs u, jsonb_array_elements_text(case when jsonb_typeof(u.prefs->'interests') = 'array' then u.prefs->'interests' else '[]'::jsonb end) x
     where u.user_id = OLD.id and x in ('asset', 'pet', 'cv', 'workout', 'envelope', 'business');
    mine := exists (select 1 from public.ds_withdrawal_pending p where p.user_id = OLD.id);
    if not mine and to_regclass('datasmith_asset.account_deletions') is not null then
      execute 'select exists (select 1 from datasmith_asset.account_deletions where user_id = $1)' into mine using OLD.id;
    end if;
    insert into public.ds_withdrawals (days_used, tier, services, kind, reasons, note, interests)
    values (greatest(0, (now()::date - OLD.created_at::date)), coalesce(t, 'free'), coalesce(sv, '{}'),
            case when coalesce(OLD.last_sign_in_at, OLD.created_at) < now() - interval '330 days' then 'dormant' when mine then 'self' else 'admin' end,
            coalesce(rs, '{}'), nt, coalesce(it, '{}'));
  exception when others then null;
  end;
  return OLD;
end $function$;

update public.ds_withdrawals set kind = 'admin' where id in (3, 4, 5, 6) and kind = 'self' and days_used is null;

do $d$ declare f text;
begin
  f := pg_get_functiondef('public.admin_withdrawals'::regproc);
  if position('kind <> ''admin''' in f) = 0 then
    f := replace(f, 'from public.ds_withdrawals where withdrawn_at >= t0', 'from public.ds_withdrawals where withdrawn_at >= t0 and kind <> ''admin''');
    f := replace(f, 'unnest(d.services) sv where d.withdrawn_at >= t0', 'unnest(d.services) sv where d.withdrawn_at >= t0 and d.kind <> ''admin''');
    f := replace(f, 'left join public.ds_withdrawals d on d.withdrawn_at >= t0 and', 'left join public.ds_withdrawals d on d.withdrawn_at >= t0 and d.kind <> ''admin'' and');
    f := replace(f, 'public.ds_withdrawals d where to_char(d.withdrawn_at', 'public.ds_withdrawals d where d.kind <> ''admin'' and to_char(d.withdrawn_at');
    f := replace(f, '''all_time'', (select count(*) from public.ds_withdrawals)', '''all_time'', (select count(*) from public.ds_withdrawals where kind <> ''admin'')');
    execute f;
  end if;
  f := pg_get_functiondef('public.admin_withdrawal_reasons'::regproc);
  if position('kind <> ''admin''' in f) = 0 then
    f := replace(f, 'd.withdrawn_at >= t0 and s.k = any(d.interests))', 'd.withdrawn_at >= t0 and d.kind <> ''admin'' and s.k = any(d.interests))');
    f := replace(f, 'where withdrawn_at >= t0 and cardinality(interests) = 0', 'where withdrawn_at >= t0 and kind <> ''admin'' and cardinality(interests) = 0');
    execute f;
  end if;
  if to_regproc('public.ds_withdraw_alert') is not null then
    f := pg_get_functiondef('public.ds_withdraw_alert'::regproc);
    if position('운영자 정리' in f) = 0 then f := replace(f, 'when ''dormant'' then ''장기 미이용 정리''', 'when ''dormant'' then ''장기 미이용 정리'' when ''admin'' then ''운영자 정리'''); execute f; end if;
  end if;
end $d$;
select (select count(*) from public.ds_withdrawals where kind = 'self') self_n, (select count(*) from public.ds_withdrawals where kind = 'admin') admin_n;
