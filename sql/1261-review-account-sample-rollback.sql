-- 1261 되돌리기: 심사관 계정에 더한 예시 기록(bk_review_*)만 지웁니다. 다른 기록 · 다른 회원은 건드리지 않습니다.
update datasmith_asset.account_sync_state s
   set entries = s.entries - (select coalesce(array_agg(k), '{}') from jsonb_object_keys(s.entries) k where k like 'book/bk_review_%'), revision = revision + 1, updated_at = now()
 where s.user_id = (select id from auth.users where email = 'itsgibum+review@gmail.com');
