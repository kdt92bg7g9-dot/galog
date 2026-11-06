-- 971 — 최초 super_admin 부여·검증 (1회 수동 실행용; 마스터 미포함)
-- 목적: 시드(970)가 on conflict do nothing이라 기존 row를 승격하지 못했을 때 최초 1회 강제 지정.
-- 마스터 재실행 시에도 이 파일은 자동 실행되지 않으며, 이후 권한 판단은 오직 DB role 기준입니다.

-- 1) 현재 상태 확인
SELECT u.email, r.role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE lower(u.email) = 'itsgibum@gmail.com';

-- 2) super_admin 지정 (이미 super_admin이면 변화 없음)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'super_admin' FROM auth.users WHERE lower(email) = 'itsgibum@gmail.com'
ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin'
WHERE public.user_roles.role IS DISTINCT FROM 'super_admin';

-- 3) 검증 — 예상: itsgibum@gmail.com | super_admin
SELECT u.email, r.role
FROM auth.users u
JOIN public.user_roles r ON r.user_id = u.id
WHERE u.email = 'itsgibum@gmail.com';
