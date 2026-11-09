-- 1038 되돌리기: 주소록 표를 지우고(주소록 데이터도 사라집니다 — 먼저 앱에서 CSV 로 내려받으세요) 백업 함수를 1036 상태로 되돌립니다.
drop table if exists public.cnc_contacts;
drop function if exists public.cnc_contacts_guard();
create or replace function public.cnc_export() returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('app','datasmith-cnc','version',1,'exported_at',to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'entries', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.event_date, t.created_at), '[]'::jsonb) from public.cnc_entries t where t.user_id = me));
end $$;
create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; r jsonb;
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
  return jsonb_build_object('entries', n);
end $$;
notify pgrst, 'reload schema';
