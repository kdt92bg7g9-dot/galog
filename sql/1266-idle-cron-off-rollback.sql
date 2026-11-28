-- 1266 되돌리기: 두 예약 작업을 예전 시각 · 명령 그대로 다시 등록하고 공지를 다시 올림
select cron.schedule('ds-pool-due', '7 1 * * *', $$select public.ds_pool_due_notifications()$$);
select cron.schedule('ds-parent-med-due', '*/5 * * * *', $$select case when public.ds_parent_med_due_notifications() > 0 then net.http_post(url := 'https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/notify-run', headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='ds_cron_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000) end$$);
update public.announcements set is_active = true where id = 'c8fd0e27-ae1b-43d6-9ef4-17e57d291be5';
