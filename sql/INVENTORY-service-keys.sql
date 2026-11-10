-- INVENTORY-service-keys.sql — 읽기 전용(자동 취소). 모든 표의 모든 글자·배열·JSON 칸을 훑어, 옛 서비스 구분값(livfolio·moapet·resume·cnc)이 실제로 들어 있는 곳과 건수를 보여 줍니다.
-- 서비스 구분값 전환(asset·pet·cv) 설계의 근거 자료입니다. 아무것도 바꾸지 않습니다. 결과 전체를 보내 주세요.
do $inv$
declare r record; n bigint; out text := ''; cols int := 0; hit int := 0; pat text := '(livfolio|moapet|resume|cnc)';
begin
  for r in
    select c.table_schema s, c.table_name t, c.column_name col, c.data_type dt, c.udt_name u
      from information_schema.columns c join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
     where c.table_schema in ('public','datasmith_asset','datasmith_pet','datasmith_cv')
       and c.table_name not like '\_%' and c.table_name !~ '(_backup|_bk_)'
       and (c.data_type in ('text','character varying','jsonb','json') or (c.data_type = 'ARRAY' and c.udt_name in ('_text','_varchar')))
     order by 1, 2, 3
  loop
    cols := cols + 1;
    begin
      if r.dt = 'ARRAY' then
        execute format('select count(*) from %I.%I where array_to_string(%I, '','') ~ %L', r.s, r.t, r.col, pat) into n;
      else
        execute format('select count(*) from %I.%I where %I::text ~ %L', r.s, r.t, r.col, pat) into n;
      end if;
    exception when others then n := -1; end;
    if n <> 0 then
      hit := hit + 1;
      out := out || format(E'\n  %s.%s.%s [%s] : %s행', r.s, r.t, r.col, case when r.dt = 'ARRAY' then 'text[]' else r.dt end, n);
    end if;
  end loop;
  raise exception E'점검 끝(읽기 전용, 자동 취소) — 빨간 표시는 정상입니다.\n칸 %개 검사 · 옛 구분값이 들어 있는 칸 %개%', cols, hit, out;
end $inv$;
