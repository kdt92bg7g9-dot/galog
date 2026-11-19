-- 1218 되돌리기 — 공유 표시 칸만 뺍니다(공간에 올라간 기록 줄은 그대로 남고, 「내 장부에서 공유됨」 표시만 사라집니다)
begin;
create table if not exists public._bk_1218_source_ref as select id, profile_id, source_ref from public.biz_entries where source_ref is not null;
drop index if exists public.biz_entries_source_ref_uq;
alter table public.biz_entries drop constraint if exists biz_entries_source_ref_chk;
alter table public.biz_entries drop column if exists source_ref;
commit;
