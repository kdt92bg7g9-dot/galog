-- ============================================================
-- 1077-service-keys-rollback.sql — 1077(서비스 구분값 통일)을 되돌립니다.
-- 기록 표(_ds_svcmig_1077*)를 보고: 바꾼 칸의 값을 옛 글자로 복원 · 허용 목록/정책/함수 원본 복원 · 변환 트리거/함수 제거.
-- 1077 이후 새로 생긴 행(새 이름으로 저장된 것)은 그대로 새 이름으로 남습니다(1077 직후 바로 되돌리는 용도).
-- 화면(클라이언트)도 이전 버전으로 되돌려야 합니다. 한 번에 전부 성공하거나 전부 취소. 여러 번 실행해도 안전.
-- ============================================================
begin;
do $rb$
declare r record; tr record; e record; nrows bigint := 0; cnt bigint; tbls text[];
begin
  if to_regclass('public._ds_svcmig_1077') is null then raise notice '1077 기록이 없습니다. 아무것도 하지 않습니다.'; return; end if;

  -- 1) 변환 트리거 제거(복원 중 다시 변환되지 않게)
  for r in select distinct tbl from (select c.relname tbl from pg_trigger t join pg_class c on c.oid = t.tgrelid
            where t.tgname = 'aa_ds_svc_norm' and not t.tgisinternal) s loop
    execute format('drop trigger if exists aa_ds_svc_norm on public.%I', r.tbl);
  end loop;

  -- 2) 새 허용 목록 제거 → 값 복원 → 옛 허용 목록 복원
  for r in select * from public._ds_svcmig_1077_con loop
    execute format('alter table %s drop constraint if exists %I', r.tbl, r.conname);
  end loop;
  select array_agg(distinct tbl) into tbls from public._ds_svcmig_1077;
  for tr in select * from public._ds_svcmig_1077_trg loop
    execute format('alter table public.%I disable trigger %I', tr.tbl, tr.tgname);
  end loop;
  for e in select * from public._ds_svcmig_1077 order by id desc loop   -- 거꾸로(마지막에 바꾼 칸부터)
    execute format('update public.%I t set %I = (jsonb_populate_record(null::public.%I, jsonb_build_object(%L, %L::jsonb))).%I where to_jsonb(t) @> %L::jsonb',
                   e.tbl, e.col, e.tbl, e.col, e.old_val::text, e.col, e.pk_new::text);
    get diagnostics cnt = row_count; nrows := nrows + cnt;
  end loop;
  for tr in select * from public._ds_svcmig_1077_trg loop
    execute format('alter table public.%I enable trigger %I', tr.tbl, tr.tgname);
  end loop;
  for r in select * from public._ds_svcmig_1077_con loop
    execute format('alter table %s add constraint %I %s%s', r.tbl, r.conname, r.def, case when r.validated then '' else ' not valid' end);
  end loop;

  -- 3) 정책·함수 원본 복원
  for r in select * from public._ds_svcmig_1077_pol loop
    execute format('alter policy %I on %s %s %s', r.polname, r.tbl,
      case when r.qual is null then '' else 'using (' || r.qual || ')' end,
      case when r.wcheck is null then '' else 'with check (' || r.wcheck || ')' end);
  end loop;
  for r in select * from public._ds_svcmig_1077_fn loop execute r.def; end loop;

  -- 4) 변환 함수·기록 표 제거
  drop function if exists public.ds_svc_norm_trg();
  drop function if exists public.ds_svc_norm_json(jsonb);
  drop function if exists public.ds_svc_norm_arr(text[]);
  drop function if exists public.ds_svc_norm_path(text);
  drop function if exists public.ds_svc_norm_text(text);
  drop function if exists public.ds_svc_norm(text);
  drop table public._ds_svcmig_1077, public._ds_svcmig_1077_fn, public._ds_svcmig_1077_pol, public._ds_svcmig_1077_con, public._ds_svcmig_1077_trg;
  perform pg_notify('pgrst', 'reload schema');
  raise notice '되돌림 완료: 값 %칸 복원', nrows;
end
$rb$;
commit;
