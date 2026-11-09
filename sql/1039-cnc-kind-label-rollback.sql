-- 1039 되돌리기: kind_label 칸을 지웁니다(직접 입력한 이름이 사라집니다). 백업 함수는 1038/1036 상태와 호환되므로 그대로 둡니다.
alter table public.cnc_entries drop constraint if exists cnc_entries_kind_label_chk;
alter table public.cnc_entries drop column if exists kind_label;
create or replace function public.cnc_entries_guard() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  if tg_op = 'INSERT' and (select count(*) from public.cnc_entries where user_id = new.user_id) >= 5000 then raise exception 'cnc_limit_reached'; end if;
  return new;
end $$;
create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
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
notify pgrst, 'reload schema';
