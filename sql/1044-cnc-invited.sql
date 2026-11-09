-- =====================================================================
-- DATASMITH v2.96.0 — 1044-cnc-invited.sql  (C/C 「초대 / 미초대」 구분 — 선택)
-- ■ 하는 일: cnc_entries 에 invited(초대 여부, 기본 true) 칸 추가. 미초대(false)는 목록에 「미초대」 라벨로 표시.
--   · 받은 마음: 내가 초대하지 않았는데 보내준 분 / 보낸 마음: 초대받지 않고 마음만 전한 경우
--   통합 백업(cnc_export 는 열 전체를 담아 자동 포함, cnc_import 는 이 SQL 에서 invited 를 받도록 교체).
-- ■ 건드리지 않는 것: 기존 기록(모두 「초대」로 유지)·다른 표. ■ 선행: 1036(1038·1039 가 있으면 그 내용 그대로 이어받음). ■ 재실행 안전.
-- ■ 되돌리기: sql/1044-cnc-invited-rollback.sql (미초대 표시값은 사라집니다)
-- ■ 이 SQL 이 없으면 「미초대」를 골라도 「초대」로 저장되고 화면에 안내가 뜹니다.
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;
alter table public.cnc_entries add column if not exists invited boolean not null default true;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb; has_label boolean := exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'cnc_entries' and column_name = 'kind_label');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    if has_label then
      insert into public.cnc_entries(id,user_id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,invited,memo)
      values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), r->>'kind_label', (r->>'event_date')::date, r->>'person',
              coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), coalesce((r->>'invited')::boolean,true), r->>'memo')
      on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, kind_label=excluded.kind_label, event_date=excluded.event_date, person=excluded.person,
        relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, invited=excluded.invited, memo=excluded.memo
        where public.cnc_entries.user_id = me;
    else
      insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,invited,memo)
      values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
              coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), coalesce((r->>'invited')::boolean,true), r->>'memo')
      on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
        relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, invited=excluded.invited, memo=excluded.memo
        where public.cnc_entries.user_id = me;
    end if;
    n := n + 1;
  end loop;
  if to_regclass('public.cnc_contacts') is not null then
    for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
      insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
      values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
      on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
        account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
        where public.cnc_contacts.user_id = me;
      nc := nc + 1;
    end loop;
  end if;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $$;
grant execute on function public.cnc_import(jsonb) to authenticated;
notify pgrst, 'reload schema';
