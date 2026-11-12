-- 1126 매시간 알림 보내기를 GitHub 예약 실행에서 데이터 서버로 옮김 (2026-11-12 대표 결정: GitHub Actions 시간 절약)
-- · 데이터베이스의 예약 작업(pg_cron)이 매시 17분에 Edge Function `notify-run` 을 부릅니다(pg_net).
-- · 비밀값 2개(브라우저 알림 개인 키 ds_vapid_private, 예약 비밀값 ds_cron_secret)는 데이터베이스 금고(Vault)에 넣습니다.
--   값은 이 파일·저장소·대화에 적지 않습니다(따로 실행). 이미 있으면 다시 만들지 않습니다.
--     select vault.create_secret('<값>', 'ds_vapid_private', '...') where not exists (select 1 from vault.secrets where name = 'ds_vapid_private');
--     select vault.create_secret('<값>', 'ds_cron_secret', '...')   where not exists (select 1 from vault.secrets where name = 'ds_cron_secret');
-- · 이용자 데이터를 바꾸지 않습니다. 재실행 안전. 되돌리기: sql/1126-notify-run-cron-rollback.sql
-- · <프로젝트 주소>: 스테이징 ocxnznvfunoorxyrfjnl / 운영 rnyfvhttbqkuaixotloc
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 비밀값은 서비스 키로만 읽을 수 있습니다(로그인한 회원·방문자는 실행 불가)
create or replace function public.ds_notify_secrets()
returns jsonb language sql stable security definer set search_path to 'public', 'vault' as $fn$
  select jsonb_build_object('vapid', (select decrypted_secret from vault.decrypted_secrets where name = 'ds_vapid_private'),
                            'cron', (select decrypted_secret from vault.decrypted_secrets where name = 'ds_cron_secret'))
$fn$;
revoke all on function public.ds_notify_secrets() from public, anon, authenticated;
grant execute on function public.ds_notify_secrets() to service_role;

-- 매시 17분 (운영에서는 주소의 프로젝트 이름을 rnyfvhttbqkuaixotloc 로)
select cron.schedule('ds-notify-run', '17 * * * *', $cron$select net.http_post(url := 'https://ocxnznvfunoorxyrfjnl.supabase.co/functions/v1/notify-run', headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='ds_cron_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000)$cron$);
select '1126 ok' as ok;
