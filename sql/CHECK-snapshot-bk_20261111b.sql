-- 스냅샷 확인(읽기 전용): 복사본 표 수·행 수 와 원본 비교. mismatch 가 0 이면 정상.
with b as (
  select c.relname t, (xpath('/row/c/text()', query_to_xml(format('select count(*) c from bk_20261111b.%I', c.relname), false, true, '')))[1]::text::bigint n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace
  where s.nspname = 'bk_20261111b' and c.relkind = 'r'
), o as (
  select b.t, b.n bn,
         (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', split_part(b.t,'__',1), substr(b.t, strpos(b.t,'__')+2)), false, true, '')))[1]::text::bigint n
  from b
)
select count(*) as 복사된_표수, coalesce(sum(bn),0) as 복사된_행수, count(*) filter (where bn <> n) as mismatch from o;
