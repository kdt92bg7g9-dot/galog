-- 1044 되돌리기: invited 칸 제거(미초대 표시값은 사라짐) + 가져오기 함수를 1039 버전으로 복원
alter table public.cnc_entries drop column if exists invited;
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
