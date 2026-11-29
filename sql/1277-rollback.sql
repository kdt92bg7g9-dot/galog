-- 1277 되돌리기 · 새 함수 삭제 · 알림 조건 한 줄 뺌 · 'who' 줄(프로필 목록 사본)만 지우고 종류 제한을 예전대로. 가계부 기록 · 「볼 수 있는 사람」 설정은 그대로
begin;
drop function if exists public.biz_entry_add_vis(uuid, uuid, date, numeric, text, uuid[]);
do $do$
declare d text;
begin
  d := pg_get_functiondef('public._ds_biz_entry_notify()'::regprocedure);
  execute replace(d, $b$
      continue when coalesce(current_setting('ds.entry_vis', true), '') like 'on,%' and r.u <> prof.user_id and not (r.u::text = any(string_to_array(substr(current_setting('ds.entry_vis', true), 4), ',')));$b$, '');
end $do$;
delete from public.ds_space_share where kind = 'who';
alter table public.ds_space_share drop constraint if exists ds_space_share_kind_check;
alter table public.ds_space_share add constraint ds_space_share_kind_check check (kind = any (array['event'::text, 'asset'::text, 'draw'::text]));
commit;
notify pgrst, 'reload schema';
