-- ============================================================
-- [1219] 보안 보강 (2026-11-20, 대표 「실행해」) — 이용자 데이터는 바꾸거나 지우지 않음 · 재실행 안전
--   함께 적용: sql/1032 (계정 삭제 함수 2개에 「본인 또는 서버 키만」 확인) — 이 날 운영에 처음 적용
--   1) 돌봄 옛 게시판 표 2개(datasmith_pet.posts · post_answers, 걷어낸 기능 · 0건)를
--      로그인 안 한 사람도 읽을 수 있던 규칙 → 로그인한 사람만
--   2) 트리거 전용 함수(직접 부를 일이 없음)의 외부 실행 권한을 거둠 — 트리거는 그대로 작동
--   3) 검색 경로가 고정되지 않은 함수 6개에 경로 고정(public, pg_temp)
-- 되돌리기: 1219-security-hardening-rollback.sql
-- ============================================================

-- 1) 옛 게시판 읽기: 로그인한 사람만
do $$
begin
  if to_regclass('datasmith_pet.posts') is not null then
    alter policy posts_read on datasmith_pet.posts to authenticated;
  end if;
  if to_regclass('datasmith_pet.post_answers') is not null then
    alter policy answers_read on datasmith_pet.post_answers to authenticated;
  end if;
end $$;

-- 2) 트리거 전용 SECURITY DEFINER 함수: 외부(anon · authenticated · public) 실행 권한 회수
--    회수한 목록은 public._ds_sec_1219_revoked 에 남겨 되돌리기에 씀
create table if not exists public._ds_sec_1219_revoked (sig text primary key, at timestamptz default now());
alter table public._ds_sec_1219_revoked enable row level security;
revoke all on public._ds_sec_1219_revoked from anon, authenticated;
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure::text sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type t on t.oid = p.prorettype
    where n.nspname = 'public' and p.prosecdef and t.typname = 'trigger'
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
  loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', r.sig);
    insert into public._ds_sec_1219_revoked(sig) values (r.sig) on conflict do nothing;
  end loop;
end $$;

-- 3) 검색 경로 고정
do $$
declare f text;
begin
  foreach f in array array['public._ds_share_label(text)', 'public._ew_today()', 'public._ew_wallet_json(public.everwalk_wallet)',
                           'public._ds_ws_avkey(text,text)', 'public._ds_rec_name(text)', 'public.ds_fax_due(date,date)'] loop
    if to_regprocedure(f) is not null then
      execute format('alter function %s set search_path = public, pg_temp', f);
    end if;
  end loop;
end $$;
