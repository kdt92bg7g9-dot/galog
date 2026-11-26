-- 1256 인스타그램 올리기용 공개 보관함(ig-media) — 2026-11-26 대표 승인 「만들어」
-- 가록 홍보물(포스터 · 릴스)만 담는다. 이용자 기록은 넣지 않는다. 올린 지 30일이 지나면 ig-media 갈래의 작업이 지운다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ig-media', 'ig-media', true, 104857600, array['image/jpeg','image/png','video/mp4'])
on conflict (id) do nothing;
