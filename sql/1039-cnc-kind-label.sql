-- =====================================================================
-- DATASMITH v2.85.0 — 1039-cnc-kind-label.sql  (C&C 「기타」 경조사 직접 입력 이름 — 선택)
-- ■ 하는 일: cnc_entries 에 kind_label(최대 20자) 칸 추가 — 구분이 「기타」일 때 이용자가 적은 이름(예: 상견례·입학식·퇴임식)을 저장.
--   통합 백업(cnc_export/cnc_import)에도 포함. 구분이 기타가 아니면 자동으로 비웁니다.
-- ■ 건드리지 않는 것: 기존 기록(그대로 유지)·다른 표. ■ 선행: 1036(주소록 1038 이 있으면 함께 백업). ■ 재실행 안전. ■ 되돌리기: sql/1039-cnc-kind-label-rollback.sql
-- ■ 이 SQL 이 없어도 직접 입력은 동작합니다(이름이 메모 앞에 「[상견례]」로 저장됨).
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;
alter table public.cnc_entries add column if not exists kind_label text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cnc_entries_kind_label_chk') then
    alter table public.cnc_entries add constraint cnc_entries_kind_label_chk check (kind_label is null or char_length(kind_label) <= 20);
  end if;
end $$;

create or replace function public.cnc_entries_guard() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.cnc_entries where user_id = new.user_id) >= 5000 then raise exception 'cnc_limit_reached'; end if;
  return new;
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), r->>'kind_label', (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, kind_label=excluded.kind_label, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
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
