-- 1187 되돌리기(표시만 되돌립니다 — 되돌리면 목록이 다시 열리지 않습니다)
alter function public.everwalk_admin_list() stable;
select '1187 rollback ok' as ok;
