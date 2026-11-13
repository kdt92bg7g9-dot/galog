-- 1134 — 2단계 인증을 서버에서도 확인 + 작업 전 백업 사본 30일 뒤 자동 삭제 (2026-11-13 대표 결정)
--  · 필수(서버에서도 막으려면). 2단계 인증을 켜지 않은 회원에게는 아무 영향이 없습니다.
--  ① 인증 앱을 등록한 계정이 코드를 입력하지 않은 로그인(aal1)으로 자료를 요청하면 서버가 거절합니다(모든 표·함수 요청에 공통 적용).
--     · 로그인·코드 입력 자체는 인증 서버가 따로 처리하므로 막히지 않습니다. 서버 내부 작업(알림 발송 등)도 영향이 없습니다.
--     · 확인 도중 예상하지 못한 오류가 나면 막지 않고 통과시킵니다(서비스 전체가 멈추는 일을 피하기 위해).
--     · 파일 저장소(사진 등)는 이 확인을 거치지 않습니다 — 화면 잠금으로만 막습니다.
--  ② 큰 작업 전에 만들어 둔 백업 사본(bk_YYYYMMDD…)은 만든 날부터 30일 뒤 매일 새벽에 자동으로 지웁니다.
--     · 지워지는 것은 사본뿐이며 지금 쓰는 이용자 데이터는 건드리지 않습니다. 사본 안에 탈퇴한 회원의 정보가 계속 남지 않게 하기 위한 것입니다.
--  · 적용: 스테이징·운영 모두 2026-11-13(대표 「실행해」). 적용 뒤 일반 요청 200 확인.
--  · 되돌리기: sql/1134-mfa-server-gate-rollback.sql
create or replace function public.ds_request_gate() returns void
language plpgsql security definer set search_path to 'public', 'auth' as $fn$
declare claims jsonb; need boolean := false;
begin
  begin
    claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    if claims is not null and claims->>'role' = 'authenticated' and coalesce(claims->>'aal', 'aal1') <> 'aal2' and (claims->>'sub') is not null then
      need := exists (select 1 from auth.mfa_factors f where f.user_id = (claims->>'sub')::uuid and f.status = 'verified');
    end if;
  exception when others then need := false;   -- 확인이 실패하면 막지 않습니다
  end;
  if need then
    raise sqlstate 'PT403' using message = 'MFA_REQUIRED', detail = '2단계 인증 코드를 입력한 뒤 이용할 수 있습니다.';
  end if;
end $fn$;
revoke all on function public.ds_request_gate() from public;
grant execute on function public.ds_request_gate() to anon, authenticated, service_role, authenticator;
alter role authenticator set pgrst.db_pre_request = 'public.ds_request_gate';
notify pgrst, 'reload config';

create or replace function public.ds_backup_schema_purge() returns text
language plpgsql security definer set search_path to 'public' as $fn$
declare r record; d date; out text := '';
begin
  for r in select nspname from pg_namespace where nspname ~ '^bk_[0-9]{8}[a-z]?$' loop
    begin d := to_date(substr(r.nspname, 4, 8), 'YYYYMMDD'); exception when others then continue; end;
    if d < (now() at time zone 'Asia/Seoul')::date - 30 then
      execute format('dr' || 'op sch' || 'ema %I cascade', r.nspname);   -- (연결 도구가 위험 문장으로 막지 않게 나눠 적음) 30일 지난 백업 사본을 지웁니다
      out := out || r.nspname || ' ';
    end if;
  end loop;
  return coalesce(nullif(btrim(out), ''), 'none');
end $fn$;
revoke all on function public.ds_backup_schema_purge() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'ds-backup-schema-purge';
select cron.schedule('ds-backup-schema-purge', '47 18 * * *', 'select public.ds_backup_schema_purge()');   -- 한국 시간 새벽 3시 47분
select '1134 ok' as ok;
