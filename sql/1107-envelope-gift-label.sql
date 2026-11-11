-- =====================================================================
-- DATASMITH v3.14.30 — 1107-envelope-gift-label.sql  (Envelope 「형태 직접 추가」 — 선택)
-- ■ 하는 일: envelope_entries 에 gift_label(최대 20자) 칸 추가 — 형태가 「기타」일 때 이용자가 직접 적은 이름(예: 상품권·근조기)을 저장.
--   저장할 때 형태가 기타가 아니면 자동으로 비우고, 백업 복원(envelope_import)에서도 함께 되살립니다.
-- ■ 건드리지 않는 것: 기존 기록(한 줄도 바꾸지 않음. 새 칸은 비어 있는 채로 추가)·다른 표.
-- ■ 선행: Envelope 기본 표(envelope_entries)와 1039(kind_label). ■ 재실행 안전. ■ 되돌리기: sql/1107-envelope-gift-label-rollback.sql
-- ■ 이 SQL 이 없으면: 화면에 「직접 추가」 입력칸이 나타나지 않습니다(형태는 현금·선물·화환·조화·기타 네 가지만).
-- =====================================================================
do $$ begin
  if to_regclass('public.envelope_entries') is null then raise exception 'envelope_entries 표가 없습니다. Envelope 기본 SQL 을 먼저 실행해 주세요.'; end if;
end $$;
alter table public.envelope_entries add column if not exists gift_label text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'envelope_entries_gift_label_chk') then
    alter table public.envelope_entries add constraint envelope_entries_gift_label_chk check (gift_label is null or char_length(gift_label) <= 20);
  end if;
end $$;

create or replace function public.envelope_entries_guard() returns trigger language plpgsql set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  new.gift_label := case when new.gift = 'etc' then nullif(btrim(coalesce(new.gift_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.envelope_entries where user_id = new.user_id) >= 5000 then raise exception 'envelope_limit_reached'; end if;
  return new;
end $$;

-- 백업 복원: 기존 함수 본문에 「gift_label 되살리기」 한 줄만 끼워 넣습니다(이미 들어 있으면 건너뜀).
do $$ declare d text; begin
  d := pg_get_functiondef('public.envelope_import(jsonb)'::regprocedure);
  if position('gift_label' in d) = 0 then
    d := replace(d, E'    n := n + 1;', E'    if r ? ''gift_label'' then update public.envelope_entries set gift_label = r->>''gift_label'' where id = (r->>''id'')::uuid and user_id = me; end if;\n    n := n + 1;');
    execute d;
  end if;
end $$;

-- 확인: 칸 1개, 조건 1개, 두 함수에 gift_label 이 들어 있어야 합니다.
select (select count(*) from information_schema.columns where table_schema='public' and table_name='envelope_entries' and column_name='gift_label') as col,
       (select count(*) from pg_constraint where conname='envelope_entries_gift_label_chk') as chk,
       position('gift_label' in pg_get_functiondef('public.envelope_entries_guard()'::regprocedure)) > 0 as guard_ok,
       position('gift_label' in pg_get_functiondef('public.envelope_import(jsonb)'::regprocedure)) > 0 as import_ok;
