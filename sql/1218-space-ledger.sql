-- 1218 · 공간마다 따로 쓰는 장부(2026-11-20 대표 지시 「각 공간은 완전히 새로운 가계부 · 내 장부에서 고른 건만 공유 · 초대 수락하면 함께 사용」)
-- 가족 공간도 사업 공간과 같은 틀(biz_profiles · biz_entries · biz_members · biz_invites)을 씁니다. 종류는 template_key = 'family'.
-- 이 파일은 칸 하나와 찾기표 하나만 더합니다. 이용자 기록을 바꾸거나 지우지 않습니다.
--   source_ref : 내 장부에서 공유해 온 기록이면 'book:<내 장부 기록 번호>' — 공유한 사람(created_by)이 고치거나 지우면 함께 따라가게 하는 표시
-- 되돌리기: sql/1218-space-ledger-rollback.sql
begin;
alter table public.biz_entries add column if not exists source_ref text;
alter table public.biz_entries drop constraint if exists biz_entries_source_ref_chk;
alter table public.biz_entries add constraint biz_entries_source_ref_chk check (source_ref is null or (char_length(source_ref) between 6 and 200 and source_ref like 'book:%'));
create unique index if not exists biz_entries_source_ref_uq on public.biz_entries (profile_id, source_ref);   -- 비어 있는(null) 줄끼리는 겹쳐도 됨
commit;
