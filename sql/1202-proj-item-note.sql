-- 1202 — 계획서 할 일에 메모 칸 (2026-11-18 대표 지시 「할 일에 예산 · 메모도 입력할 수 있게」)
--   · 예산은 이미 있는 amount · paid 칸을 그대로 씁니다(새 칸 없음).
--   · 메모만 새 칸: ds_proj_items.note (500자까지, 비워 둘 수 있음). 기존 줄은 그대로(NULL) — 이용자 기록을 바꾸지 않습니다.
--   · 읽고 쓰는 권한은 지금 있는 행 단위 규칙(RLS) 그대로 따릅니다(새 규칙 없음).
--   되돌리기: sql/1202-proj-item-note-rollback.sql
--   적용: 스테이징 2026-11-18 · 운영 2026-11-18(대표 「실행해」) — 기존 12줄 그대로, 메모 칸만 생김
alter table public.ds_proj_items add column if not exists note text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ds_proj_items_note_len') then
    alter table public.ds_proj_items add constraint ds_proj_items_note_len check (note is null or char_length(note) <= 500);
  end if;
end $$;
