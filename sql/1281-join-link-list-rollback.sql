-- 1281 되돌리기: 보낸 초대 링크 보기 · 하나씩 끊기 함수를 지웁니다(표 · 링크는 그대로. 이미 끊은 링크는 다시 살아나지 않습니다).
drop function if exists public.biz_join_links_mine(uuid);
drop function if exists public.biz_join_link_revoke_one(uuid);
