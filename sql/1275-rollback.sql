-- 1275 되돌리기 · 세 함수의 조건을 예전 그대로
begin;
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('datasmith_pet.pet_activity_notify()'::regprocedure);
  execute replace(d, $b$g.svc = 'pet' and (g.can_view = false or k = any(g.hide_kinds)));$b$, $a$g.svc = 'pet' and g.can_view = false);$a$);
  d := pg_get_functiondef('public._ds_biz_entry_notify()'::regprocedure);
  n := replace(d, $b$      continue when r.u <> prof.user_id and not exists (select 1 from public.biz_members m where m.profile_id = prof.id and m.user_id = r.u and m.perms ? 'entry');
$b$, '');
  n := replace(n, $b$      continue when public._biz_entry_hidden_u(new.id, r.u);
$b$, '');
  execute n;
  d := pg_get_functiondef('public.ds_note_remind_tick()'::regprocedure);
  n := replace(d, $b$select root.id, root.record_id, root.scope,$b$, $a$select root.id, root.scope,$a$);
  n := replace(n, $b$      continue when r.scope = 'biz' and public._biz_rec_hidden(r.record_id::text, u);
$b$, '');
  execute n;
end $do$;
commit;
