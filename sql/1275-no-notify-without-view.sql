-- 1275 · 볼 권한이 없는 사람에게는 알림도 보내지 않음 (2026-11-29 대표 「권한 없는 기능 알림 가면 안 돼 절대 · 산책 기록 이런 것도」)
-- 바뀌는 것(함수 3개의 조건만 — 이용자 기록 · 이미 간 알림은 바꾸지 않음):
--   ① datasmith_pet.pet_activity_notify: 내가 그 사람에게 가린 종류(ds_share_perms.hide_kinds — sql/1274)의 「○○님이 △△의 산책 기록을 남겼습니다」 알림을 보내지 않음
--   ② public._ds_biz_entry_notify: 가계부 「보기」가 꺼진 구성원 · 그 기록을 볼 수 없게 정해진 구성원에게 「○○님이 … 원을 올렸습니다」 알림을 보내지 않음
--   ③ public.ds_note_remind_tick: 볼 수 없게 정해진 기록의 댓글 다시 알림을 보내지 않음
-- 되돌리기: 1275-rollback.sql
begin;
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('datasmith_pet.pet_activity_notify()'::regprocedure);
  n := replace(d, $a$g.svc = 'pet' and g.can_view = false);$a$, $b$g.svc = 'pet' and (g.can_view = false or k = any(g.hide_kinds)));$b$);
  if n = d then raise exception '1275: pet_activity_notify 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;

  d := pg_get_functiondef('public._ds_biz_entry_notify()'::regprocedure);
  n := replace(d, $a$      continue when not public.datasmith_notif_channel_ok(r.u, 'asset', '공유 및 협업', 'space.add', 'in_app');$a$,
    $b$      continue when r.u <> prof.user_id and not exists (select 1 from public.biz_members m where m.profile_id = prof.id and m.user_id = r.u and m.perms ? 'entry');
      continue when public._biz_entry_hidden_u(new.id, r.u);
      continue when not public.datasmith_notif_channel_ok(r.u, 'asset', '공유 및 협업', 'space.add', 'in_app');$b$);
  if n = d then raise exception '1275: _ds_biz_entry_notify 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;

  d := pg_get_functiondef('public.ds_note_remind_tick()'::regprocedure);
  n := replace(d, $a$select root.id, root.scope,$a$, $b$select root.id, root.record_id, root.scope,$b$);
  n := replace(n, $a$      eid := 'recnote-remind:'$a$, $b$      continue when r.scope = 'biz' and public._biz_rec_hidden(r.record_id::text, u);
      eid := 'recnote-remind:'$b$);
  if n = d or position('_biz_rec_hidden' in n) = 0 or position('root.record_id' in n) = 0 then raise exception '1275: ds_note_remind_tick 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
end $do$;
commit;
