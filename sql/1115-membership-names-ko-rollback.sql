-- 1115 되돌리기: 서버 함수 3곳의 멤버십 이름을 영어 표기로 되돌립니다(등급 값·데이터는 건드리지 않음).
do $do$
declare r record; src text; nw text;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('os_notify_membership_upd', 'ds_trial_issue_code', 'ds_trial_review_decide') loop
    src := pg_get_functiondef(r.oid); nw := src;
    nw := replace(nw, $b$when 'free' then '입문' when 'plus' then '견습' when 'premium' then '숙련'$b$, $a$when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'$a$);
    nw := replace(nw, $b$when 'elite' then '장인' when 'master' then '명장' when 'super' then '대장' when 'business' then 'Business' else$b$, $a$when 'elite' then 'Elite' else$a$);
    nw := replace(nw, $b$'장인 이상(자동 발급 상한 ' || (case cfg.max_custom_tier when 'plus' then '견습' when 'premium' then '숙련' when 'elite' then '장인' when 'master' then '명장' else cfg.max_custom_tier end) || ' 초과)'$b$, $a$'Elite 이상(자동 발급 상한 ' || initcap(cfg.max_custom_tier) || ' 초과)'$a$);
    nw := replace(nw, $b$'장인 이상 요청'$b$, $a$'Elite 이상 요청'$a$);
    if nw <> src then execute nw; end if;
  end loop;
end $do$;
