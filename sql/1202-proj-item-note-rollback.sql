-- 1202 되돌리기 — 주의: 이 칸에 적힌 할 일 메모가 함께 지워집니다. 실행 전에 백업(create table bk_... as select id, note from public.ds_proj_items where note is not null)부터.
alter table public.ds_proj_items drop constraint if exists ds_proj_items_note_len;
alter table public.ds_proj_items drop column if exists note;
