-- 1160 — 대표 시험 계정 3개(이미 탈퇴함)의 남은 기록 삭제 + (선택) 영상 촬영용 데모 계정 5개의 탈퇴 통계 삭제 (2026-11-15 대표 지시)
--  · 대상 계정: gibhyn@gmail.com · gibum.hyun@glion.ch · admin@datasmith.co.kr (셋 다 11/11~11/13 에 이미 탈퇴, 지금 회원 아님)
--  · 지우는 것
--    ① 탈퇴 통계(public.ds_withdrawals) 중 이 세 계정의 탈퇴 줄 3개 — 탈퇴 기록(datasmith_asset.account_deletions)의 시각과 1초 안으로 맞는 줄
--    ② 재가입 방지용 이메일(datasmith_asset.account_deletions) 3줄 — 지우면 이 세 이메일로 바로 다시 가입할 수 있음
--    ③ 대표 이력서에 gibum.hyun@glion.ch 가 남긴 정보 요청(datasmith_cv.info_requests) 6줄 — 받은 쪽이 대표(최고관리자) 계정
--    ④ (선택, 아래 「데모」 부분) 11/14 영상 촬영 뒤 지운 데모 계정 5개의 탈퇴 줄 5개(같은 시각 2026-11-14 12:21:26 UTC, 이용 0일)
--  · 지우기 전에 bk_20261115 에 그대로 복사해 둡니다(30일 뒤 자동 정리 대상). 되돌리기: sql/1160-remove-dummy-account-records-rollback.sql
--  · 다른 이용자의 데이터는 건드리지 않습니다.
create schema if not exists bk_20261115;
revoke all on schema bk_20261115 from public, anon, authenticated;

create table if not exists bk_20261115.ds_withdrawals as
  select w.* from public.ds_withdrawals w
   where exists (select 1 from datasmith_asset.account_deletions a
                  where lower(a.email) in ('gibhyn@gmail.com', 'gibum.hyun@glion.ch', 'admin@datasmith.co.kr')
                    and abs(extract(epoch from (w.withdrawn_at - a.deleted_at))) < 1)
      or w.withdrawn_at = timestamptz '2026-11-14 12:21:26.37521+00';   -- ④ 데모 5개(빼려면 이 줄을 지우고 실행)
create table if not exists bk_20261115.account_deletions as
  select * from datasmith_asset.account_deletions where lower(email) in ('gibhyn@gmail.com', 'gibum.hyun@glion.ch', 'admin@datasmith.co.kr');
create table if not exists bk_20261115.cv_info_requests as
  select * from datasmith_cv.info_requests where lower(requester_email) in ('gibhyn@gmail.com', 'gibum.hyun@glion.ch', 'admin@datasmith.co.kr');

delete from public.ds_withdrawals w using bk_20261115.ds_withdrawals b where w.id = b.id;
delete from datasmith_asset.account_deletions a using bk_20261115.account_deletions b where lower(a.email) = lower(b.email) and a.deleted_at = b.deleted_at;
delete from datasmith_cv.info_requests r using bk_20261115.cv_info_requests b where r.id = b.id;

select (select count(*) from bk_20261115.ds_withdrawals) backed_withdrawals,
       (select count(*) from bk_20261115.account_deletions) backed_emails,
       (select count(*) from bk_20261115.cv_info_requests) backed_cv_requests,
       (select count(*) from datasmith_asset.account_deletions where lower(email) in ('gibhyn@gmail.com', 'gibum.hyun@glion.ch', 'admin@datasmith.co.kr')) emails_left;
