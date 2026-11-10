-- ============================================================
-- BACKUP-production-snapshot.sql — 운영 전환 전 「DB 안 복사본」 만들기 (무료 요금제용)
-- · 서비스 표(public·livfolio·moapet·resume_archive)의 모든 행을 새 스키마 bk_20261111b 에 그대로 복사합니다.
--   원본은 읽기만 하며 바꾸지 않습니다. 복사본은 API(앱)로는 아무도 못 봅니다(권한 없음 + RLS).
-- · 안전장치: DB 크기가 350MB 를 넘으면 복사 없이 멈춥니다(무료 한도 500MB 보호). 이미 있으면 멈춥니다.
-- · 포함 안 됨: 로그인 계정 정보(auth 스키마, 비밀번호 해시 포함)·업로드 파일(Storage). 이 둘은 이번 이름 변경이 건드리지 않습니다.
-- · 확인: 마지막에 「표 N개 · 행 M개 복사」가 나옵니다(원본과 같은 수인지 자동 비교, 다르면 오류로 전체 취소).
-- · 복사본 삭제(안정화 후, 약 1주 뒤):  drop schema bk_20261111b cascade;
-- · 복구가 필요하면 저에게 알려 주세요(표 이름은 「스키마__표」 형태로 보관됩니다).
-- ============================================================
do $bk$
declare r record; n int := 0; tot bigint := 0; c bigint; src bigint; sz bigint;
begin
  if to_regnamespace('bk_20261111b') is not null then raise exception '복사본(bk_20261111b)이 이미 있습니다. 중단합니다.'; end if;
  select pg_database_size(current_database()) into sz;
  if sz > 350*1024*1024 then raise exception 'DB 크기 %MB 가 커서 복사본을 만들지 않습니다(한도 보호). 저에게 알려 주세요.', sz/1024/1024; end if;
  create schema bk_20261111b;
  revoke all on schema bk_20261111b from public, anon, authenticated;
  for r in select n.nspname s, c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where c.relkind in ('r','p') and n.nspname in ('public','livfolio','moapet','resume_archive','datasmith_asset','datasmith_pet','datasmith_cv')
              and c.relname !~ '^_bk_' order by 1, 2 loop
    execute format('create table bk_20261111b.%I as table %I.%I', r.s || '__' || r.t, r.s, r.t);
    execute format('alter table bk_20261111b.%I enable row level security', r.s || '__' || r.t);
    execute format('revoke all on bk_20261111b.%I from public, anon, authenticated', r.s || '__' || r.t);
    execute format('select count(*) from bk_20261111b.%I', r.s || '__' || r.t) into c;
    execute format('select count(*) from %I.%I', r.s, r.t) into src;
    if c <> src then raise exception '% . % 복사 행 수 불일치(%/%). 전체 취소.', r.s, r.t, c, src; end if;
    n := n + 1; tot := tot + c;
  end loop;
  raise notice '복사 완료: 표 % 개 · 행 % 개 → 스키마 bk_20261111b (DB 크기 약 %MB)', n, tot, sz/1024/1024;
end $bk$;
