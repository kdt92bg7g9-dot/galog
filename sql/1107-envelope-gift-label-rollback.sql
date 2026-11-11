-- =====================================================================
-- 1107-envelope-gift-label-rollback.sql — 1107 되돌리기
-- ■ 하는 일: 저장 규칙(guard)과 백업 복원 함수를 1107 이전 모양으로 되돌립니다. 화면의 「직접 추가」 입력칸도 함께 사라지게 하려면 맨 아래 칸 삭제까지 해야 합니다.
-- ■ 주의: gift_label 칸을 지우면 이용자가 직접 적은 형태 이름이 사라집니다(OPERATING_RULES 18). 그래서 칸 삭제 줄은 주석으로 막아 두었습니다.
--   꼭 지워야 하면 먼저 백업하세요:  create table public._bak_envelope_gift_label as select id, user_id, gift_label from public.envelope_entries where gift_label is not null;
-- =====================================================================
create or replace function public.envelope_entries_guard() returns trigger language plpgsql set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.envelope_entries where user_id = new.user_id) >= 5000 then raise exception 'envelope_limit_reached'; end if;
  return new;
end $$;
do $$ declare d text; begin
  d := pg_get_functiondef('public.envelope_import(jsonb)'::regprocedure);
  d := replace(d, E'    if r ? ''gift_label'' then update public.envelope_entries set gift_label = r->>''gift_label'' where id = (r->>''id'')::uuid and user_id = me; end if;\n', '');
  execute d;
end $$;
-- alter table public.envelope_entries drop constraint if exists envelope_entries_gift_label_chk;
-- alter table public.envelope_entries drop column if exists gift_label;
