-- 1118 서버가 만드는 글(알림·안내·오류 문구)을 합니다체로 (2026-11-12 대표 지시)
-- · 바꾸는 것: 함수 안의 글만(「~됐어요」→「~됐습니다」, 「~해 주세요」→「~해 주십시오」 등)과 「Redeem Code」→「이용 코드」. 계산·조건·표는 그대로입니다.
-- · 건드리지 않는 것: 샘플 데이터 함수(_ds_sample_src — 예시 메모·낱말이 들어 있음). 이용자 데이터와 이미 보낸 알림은 바뀌지 않습니다(새로 만들어지는 알림부터 적용).
-- · 실행 전 원래 함수 내용을 public._ds_fn_backup 에 담아 둡니다(관리용 표, 이용자 접근 불가). 재실행 안전(이미 바뀐 함수는 건너뜀).
-- · 되돌리기: sql/1118-server-text-hapnida-rollback.sql
create table if not exists public._ds_fn_backup (tag text not null, fn text not null, def text not null, saved_at timestamptz not null default now(), primary key (tag, fn));
alter table public._ds_fn_backup enable row level security;
revoke all on public._ds_fn_backup from public, anon, authenticated;
do $do$
declare r record; d text; n int := 0;
begin
  for r in
    select p.oid, n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' fn, pg_get_functiondef(p.oid) def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'datasmith_asset', 'datasmith_cv', 'datasmith_pet') and p.prokind = 'f'
       and p.proname <> '_ds_sample_src'
       and (p.prosrc ~ '(세요|어요|해요|까요|이에요|아요|돼요|워요|져요)' or (p.proname in ('ds_trial_issue_code', 'ds_trial_review_decide') and p.prosrc like '%Redeem Code%'))
  loop
    d := r.def;
    d := replace(d, '주세요', '주십시오');
    d := replace(d, '보세요', '보십시오');
    d := regexp_replace(d, '(됐|했|왔|렸|었|웠|았|겼|봤|췄|셨|있|없)어요', '\1습니다', 'g');
    d := replace(d, '볼까요', '보시겠습니까');
    d := replace(d, '괜찮아요', '괜찮습니다');
    d := replace(d, '많아요', '많습니다');
    d := replace(d, '않아요', '않습니다');
    d := replace(d, '어려워요', '어렵습니다');
    d := replace(d, '환영해요', '환영합니다');
    d := replace(d, '필요해요', '필요합니다');
    d := replace(d, '답례해요', '답례합니다');
    d := replace(d, '반영돼요', '반영됩니다');
    d := replace(d, '보여요', '보입니다');
    d := replace(d, '정확해져요', '정확해집니다');
    d := replace(d, '바뀌어요', '바뀝니다');
    d := replace(d, '전이에요', '전입니다');
    d := replace(d, '이에요', '입니다');
    if r.fn like 'public.ds_trial_%' then d := replace(d, 'Redeem Code', '이용 코드'); end if;
    if d is distinct from r.def then
      insert into public._ds_fn_backup(tag, fn, def) values ('1118', r.fn, r.def) on conflict do nothing;
      execute d; n := n + 1;
    end if;
  end loop;
  raise notice '1118: % functions updated', n;
end $do$;
select '1118 ok' as ok;
