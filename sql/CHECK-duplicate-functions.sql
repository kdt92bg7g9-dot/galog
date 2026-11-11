-- 같은 이름 함수가 여러 개인 곳 찾기(읽기 전용, 아무것도 바꾸지 않음)
-- 결과가 0행이면 정상. 행이 나오면 그대로 보내 주세요. 「모호함위험=예」 인 것이 접속 통계 때와 같은 문제입니다.
with f as (
  select n.nspname sch, p.proname, p.oid, p.pronargs, p.pronargdefaults dflt,
         pg_get_function_identity_arguments(p.oid) args
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public','datasmith_asset','datasmith_pet','datasmith_cv') and p.prokind = 'f'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
)
select a.sch as 스키마, a.proname as 함수,
       a.args as 인자_A, b.args as 인자_B,
       case when a.pronargs < b.pronargs and (b.pronargs - a.pronargs) <= b.dflt then '예' else '아니오' end as 모호함위험
from f a join f b on a.sch = b.sch and a.proname = b.proname and a.oid < b.oid
order by 5 desc, 1, 2;
