-- ============================================================
-- 900 · 기존 public 스키마의 livfolio 데이터 → livfolio 스키마로 이동 (선택)
-- 언제 쓰나요: 통합 프로젝트(rnyfvhttbqkuaixotloc)의 public 스키마에
-- 예전 livfolio 테이블/데이터가 이미 있을 때. 없었다면 실행해도 안전(아무 것도 안 함).
-- 실행 시점: datasmith-asset-schema.sql 실행 "후"에 한 번.
-- ============================================================
do $$
declare fn text;
begin
  select p.proname into fn from pg_trigger t join pg_proc p on p.oid = t.tgfoid
  where t.tgrelid = 'auth.users'::regclass and t.tgname = 'on_auth_user_created' and not t.tgisinternal
  limit 1;
  if fn = 'handle_new_user' then
    raise notice '구 livfolio 가입 트리거(on_auth_user_created)를 제거합니다.';
    drop trigger on_auth_user_created on auth.users;
  end if;
end $$;
drop function if exists public.handle_new_user() cascade;

do $$
declare t text;
begin
  -- [가드] legacy public livfolio 테이블이 없으면(통합 신규 프로젝트면) 이전할 것이 없으니 아무 것도 하지 않음
  if to_regclass('public.profiles') is null then
    raise notice '이전할 legacy 데이터가 없습니다 — 안전하게 종료합니다.';
    return;
  end if;
  foreach t in array array[
    'profiles',
    'workspaces',
    'workspace_members',
    'assets',
    'disposals',
    'transactions',
    'evidence',
    'user_prefs',
    'xp_entries',
    'audit_logs',
    'market_samples',
    'research_usage',
    'account_sync_state',
    'household_invites',
    'household_links',
    'shared_items',
    'asset_comments',
    'comment_notifications',
    'asset_transfers',
    'community_posts',
    'community_replies',
    'notifications'
  ] loop
    if to_regclass(format('public.%I', t)) is not null
       and to_regclass(format('livfolio.%I', t)) is not null then
      execute format('truncate livfolio.%I cascade', t);
      execute format('insert into livfolio.%I select * from public.%I', t, t);
      raise notice 'migrated %', t;
    end if;
  end loop;
end $$;

-- ⚠ 데이터 확인 후 구 public 테이블들은 수동으로 drop 하세요(여기서 자동 삭제하지 않음).
--   예) drop table if exists public.assets cascade;
