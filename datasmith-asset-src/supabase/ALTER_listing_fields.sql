-- 이미 표를 만든 뒤 판매 글 항목을 추가할 때만 실행하세요.
-- (새로 설치하는 경우 202610300001_init.sql 에 이미 들어 있어 필요 없습니다.)
alter table public.disposals add column if not exists purchase_channel text;
alter table public.disposals add column if not exists owner_stage text;
alter table public.disposals add column if not exists includes text;
alter table public.disposals add column if not exists place text;
alter table public.disposals add column if not exists trade_method text;
alter table public.disposals add column if not exists delivery_note text;
