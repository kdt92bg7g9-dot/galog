-- [1215 되돌리기] 장부 기록 말풍선 기능을 걷어냅니다.
--   · 남겨진 글을 지우지 않으려면 표는 두고 함수만 지우는 ①만 실행하시길 바랍니다(화면에서 말풍선이 사라짐).
--   · 표까지 지우는 ②는 글이 함께 사라지므로, 백업(아래 첫 줄) 뒤 대표 승인을 받아서만 실행합니다.
-- 백업: create table if not exists bk_20261119.ds_rec_notes as table public.ds_rec_notes;   (먼저 create schema if not exists bk_20261119;)
begin;
-- ①
drop function if exists public.ds_note_delete(uuid);
drop function if exists public.ds_note_resolve(uuid, boolean, text);
drop function if exists public.ds_note_add(text, uuid, uuid, text, uuid, text, uuid[], text);
drop function if exists public.ds_note_counts(text, uuid, uuid);
drop function if exists public.ds_note_list(text, uuid, uuid, text);
drop function if exists public.ds_note_people(text, uuid, uuid);
drop function if exists public._rn_can(text, uuid, uuid);
drop function if exists public._rn_people(text, uuid, uuid);
-- ② (대표 승인 뒤에만 주석을 풀고 실행)
-- drop table if exists public.ds_rec_notes;
commit;
notify pgrst, 'reload schema';
