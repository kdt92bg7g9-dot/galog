-- [1160] 되돌리기 — bk_20261115 에 복사해 둔 줄을 그대로 돌려놓습니다(이미 있으면 건너뜀).
insert into public.ds_withdrawals overriding system value select b.* from bk_20261115.ds_withdrawals b where not exists (select 1 from public.ds_withdrawals w where w.id = b.id);
insert into datasmith_asset.account_deletions select b.* from bk_20261115.account_deletions b where not exists (select 1 from datasmith_asset.account_deletions a where lower(a.email) = lower(b.email) and a.deleted_at = b.deleted_at);
insert into datasmith_cv.info_requests select b.* from bk_20261115.cv_info_requests b where not exists (select 1 from datasmith_cv.info_requests r where r.id = b.id);
select '1160 rollback ok' as ok;
