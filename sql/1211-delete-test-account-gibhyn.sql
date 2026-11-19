-- ============================================================
-- [1211] 대표 테스트 계정 gibhyn@gmail.com 을 흔적 없이 지웁니다(2026-11-19 대표 지시 「이거 내역 안남게 삭제해줘. 내 테스트계정이야」).
--   · 이 계정의 기록 · 로그인 기기 · 알림 · 옛 백업 표 안의 줄 · 화면 열람 집계에 남은 주소 줄을 모두 지우고, 마지막에 계정을 지웁니다.
--   · 탈퇴 통계(ds_withdrawals)에 자동으로 생기는 한 줄도 같은 거래 안에서 지웁니다. 재가입 막기(7일)는 남지 않습니다(account_deletions 에 넣지 않음).
--   · 되돌리기 없음: 대표가 「내역 안남게」를 요청해 백업을 남기지 않습니다(이 계정에 한함).
-- ============================================================
begin;
do $$
declare uid uuid; r record; started timestamptz := now();
begin
  select id into uid from auth.users where lower(email) = 'gibhyn@gmail.com';
  if uid is null then raise notice '계정 없음'; return; end if;
  -- 1) 계정 번호(uuid)가 들어 있는 모든 표의 줄
  for r in select c.table_schema s, c.table_name t, c.column_name col from information_schema.columns c
           join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
           where c.data_type = 'uuid' and c.table_schema not in ('pg_catalog','information_schema','storage','realtime','vault','supabase_functions','extensions','graphql','pgsodium','net','cron','auth') loop
    execute format('delete from %I.%I where %I = $1', r.s, r.t, r.col) using uid;
  end loop;
  -- 2) 이메일이 글로 남은 줄(옛 백업 표 · 프로필 · 화면 열람 집계 주소)
  for r in select c.table_schema s, c.table_name t, c.column_name col from information_schema.columns c
           join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
           where c.data_type in ('text','character varying','jsonb') and c.table_schema not in ('pg_catalog','information_schema','storage','realtime','vault','supabase_functions','extensions','graphql','pgsodium','net','cron','auth') loop
    execute format('delete from %I.%I where %I::text ilike %L', r.s, r.t, r.col, '%gibhyn%');
  end loop;
  -- 3) 계정(로그인 수단 · 세션은 함께 지워짐)
  delete from auth.users where id = uid;
  -- 4) 계정을 지울 때 자동으로 생긴 탈퇴 통계 한 줄
  delete from public.ds_withdrawals where withdrawn_at = started;   -- 같은 거래 안에서 생긴 줄만(now() 는 거래마다 하나)
end $$;
commit;
