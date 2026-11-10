-- 1073 Pet 공동 보호자 연결 점검·복구 (되돌리기: 1073-pet-link-audit-rollback.sql)
-- · 「함께 쓰기」로 서로 연결했는데 Pet 공동 보호자 연결(moapet.pet_members)이 비어 있는 가족을 찾아, 기존 연결 함수로 다시 맞춰요(데이터 삭제 없음).
-- · 누가: 최고관리자만(admin_pet_link_audit = 점검, admin_pet_link_repair = 다시 맞추기). 조회·복구 모두 관리자 감사 기록에 남아요(sql/1045 가 있으면).
-- · 이 SQL 을 실행하면 지금 한 번 자동으로 다시 맞춰요. 이후는 ADMIN CONSOLE ▸ Pet 프로필 조회 ▸ 「가족 연결 점검」에서 확인해요.
-- · 다시 실행해도 안전해요.
begin;
do $$ begin
  if to_regclass('public.ds_links') is null or to_regprocedure('public._ds_sync_service(uuid,text)') is null then raise exception '먼저 sql/1025·1027(함께 쓰기)이 필요합니다.'; end if;
  if to_regclass('moapet.pet_members') is null then raise exception '먼저 Pet 표가 필요합니다.'; end if;
end $$;

-- 연결(양쪽 Pet 공유 켬)인데 공동 보호자 연결이 없는 쌍
create or replace function public._ds_pet_link_missing()
returns table(link_id uuid, user_a uuid, user_b uuid)
language sql stable security definer set search_path = public, moapet, auth, pg_temp as $$
  select l.id, l.user_a, l.user_b from public.ds_links l
   where l.status = 'accepted'
     and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_a and s.service_key = 'moapet' and s.enabled)
     and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_b and s.service_key = 'moapet' and s.enabled)
     and not exists (select 1 from moapet.pet_members m join moapet.pets p on p.id = m.pet_id
                      where (p.owner_id = l.user_a and m.user_id = l.user_b) or (p.owner_id = l.user_b and m.user_id = l.user_a))
$$;
revoke all on function public._ds_pet_link_missing() from public, anon, authenticated;

create or replace function public.admin_pet_link_audit()
returns json language plpgsql volatile security definer set search_path = public, moapet, auth, pg_temp as $fn$
declare res json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select json_build_object(
    'links', (select count(*) from public.ds_links where status = 'accepted'),
    'pet_on', (select count(*) from public.ds_links l where l.status = 'accepted'
                 and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_a and s.service_key = 'moapet' and s.enabled)
                 and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = l.user_b and s.service_key = 'moapet' and s.enabled)),
    'missing', (select count(*) from public._ds_pet_link_missing()),
    'sample', coalesce((select json_agg(x) from (
        select left(ua.email, 2) || '***@' || split_part(ua.email, '@', 2) as a, left(ub.email, 2) || '***@' || split_part(ub.email, '@', 2) as b
          from public._ds_pet_link_missing() m join auth.users ua on ua.id = m.user_a join auth.users ub on ub.id = m.user_b limit 20) x), '[]'::json)
  ) into res;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then perform public.livera_audit_write('pet_link_audit', '', null); end if;
  return res;
end $fn$;
revoke all on function public.admin_pet_link_audit() from public, anon;
grant execute on function public.admin_pet_link_audit() to authenticated;

create or replace function public.admin_pet_link_repair()
returns json language plpgsql volatile security definer set search_path = public, moapet, auth, pg_temp as $fn$
declare r record; fixed int := 0; before_n int; after_n int;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select count(*) into before_n from public._ds_pet_link_missing();
  for r in select link_id from public._ds_pet_link_missing() loop
    begin perform public._ds_sync_service(r.link_id, 'moapet'); exception when others then null; end;
  end loop;
  select count(*) into after_n from public._ds_pet_link_missing();
  fixed := before_n - after_n;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then
    perform public.livera_audit_write('pet_link_repair', '', jsonb_build_object('before', before_n, 'after', after_n));
  end if;
  return json_build_object('before', before_n, 'fixed', fixed, 'remaining', after_n);
end $fn$;
revoke all on function public.admin_pet_link_repair() from public, anon;
grant execute on function public.admin_pet_link_repair() to authenticated;

-- 지금 한 번 다시 맞추기(실패해도 계속)
do $$ declare r record; begin
  for r in select link_id from public._ds_pet_link_missing() loop
    begin perform public._ds_sync_service(r.link_id, 'moapet'); exception when others then null; end;
  end loop;
end $$;
commit;
