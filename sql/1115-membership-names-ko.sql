-- 1115 멤버십 이름 한글 표기(입문·견습·숙련·장인·명장·대장) — 서버가 만들어 보내는 글 3곳
-- · 화면 표기는 v3.14.55 에서 바꿨고, 여기서는 서버 함수가 알림·관리자 안내에 적는 이름만 맞춥니다.
-- · 등급 값(free/plus/premium/elite/master/super)과 권한 판정은 그대로입니다. 이용자 데이터는 바꾸지 않습니다(함수 본문의 글자만 바꿈).
-- · 되돌리기: 1115-membership-names-ko-rollback.sql
do $do$
declare r record; src text; nw text;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('os_notify_membership_upd', 'ds_trial_issue_code', 'ds_trial_review_decide') loop
    src := pg_get_functiondef(r.oid); nw := src;
    nw := replace(nw, $a$when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'$a$, $b$when 'free' then '입문' when 'plus' then '견습' when 'premium' then '숙련'$b$);
    nw := replace(nw, $a$when 'elite' then 'Elite' else$a$, $b$when 'elite' then '장인' when 'master' then '명장' when 'super' then '대장' when 'business' then 'Business' else$b$);
    nw := replace(nw, $a$'Elite 이상(자동 발급 상한 ' || initcap(cfg.max_custom_tier) || ' 초과)'$a$, $b$'장인 이상(자동 발급 상한 ' || (case cfg.max_custom_tier when 'plus' then '견습' when 'premium' then '숙련' when 'elite' then '장인' when 'master' then '명장' else cfg.max_custom_tier end) || ' 초과)'$b$);
    nw := replace(nw, $a$'Elite 이상 요청'$a$, $b$'장인 이상 요청'$b$);
    if nw <> src then execute nw; raise notice '바꿈: %', r.proname; end if;
  end loop;
end $do$;
