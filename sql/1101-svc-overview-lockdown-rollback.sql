-- 1101 되돌리기 (권장하지 않음: 다시 로그인 없이 보이게 됨)
alter view public.svc_overview set (security_invoker = false);
grant select on public.svc_overview to authenticated;
grant select on public.svc_overview to anon;
