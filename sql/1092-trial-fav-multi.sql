-- 1092 체험 종료 설문 「가장 관심 있는 서비스는?」 중복 선택 — 값을 쉼표로 이어 저장(예: pet,asset). 기존 한 개 값(pet)은 그대로 유효합니다.
-- · ds_trial_survey.fav_service 검사 규칙을 「영문 소문자 서비스 이름 1~6개를 쉼표로 이음」으로 넓힘(기존 데이터는 그대로 통과)
-- · ds_trial_survey_submit : 쉼표로 이은 각 서비스가 활성 서비스인지 확인
-- · ds_trial_survey_summary : 관심 서비스를 쉼표로 쪼개 선택 횟수로 집계(중복 선택이라 합계가 응답자 수보다 클 수 있음)
-- 이미 적용돼 있어도 다시 실행해도 안전합니다. 되돌리기: sql/1092-trial-fav-multi-rollback.sql
do $$ begin
  if to_regclass('public.ds_trial_survey') is null then raise exception '먼저 sql/1085 (체험 종료 설문)이 필요합니다.'; end if;
end $$;

do $$ declare r record; begin
  for r in select c.conname from pg_constraint c where c.conrelid = 'public.ds_trial_survey'::regclass and c.contype = 'c'
                and pg_get_constraintdef(c.oid) like '%fav_service%' loop
    execute format('alter table public.ds_trial_survey drop constraint %I', r.conname);
  end loop;
  alter table public.ds_trial_survey add constraint ds_trial_survey_fav_service_check
    check (fav_service is null or fav_service ~ '^[a-z]{2,20}(,[a-z]{2,20}){0,5}$');
end $$;

do $$ declare d text; a text := $a$if p_fav is not null and p_fav not in (select key from public.datasmith_services where active) then raise exception 'INVALID_SERVICE'; end if;$a$;
  b text := $b$if p_fav is not null and (p_fav !~ '^[a-z]{2,20}(,[a-z]{2,20}){0,5}$' or exists (select 1 from unnest(string_to_array(p_fav, ',')) k where k not in (select key from public.datasmith_services where active))) then raise exception 'INVALID_SERVICE'; end if;$b$;
begin
  d := pg_get_functiondef('public.ds_trial_survey_submit(int,text,int,text,text,text)'::regprocedure);
  if position(b in d) > 0 then null;
  elsif position(a in d) = 0 then raise exception 'ds_trial_survey_submit 의 예상 위치를 찾지 못해 중단합니다(다른 변경이 있었는지 확인 필요).';
  else execute replace(d, a, b); end if;
end $$;

do $$ declare d text; a text := $a$(select coalesce(jsonb_object_agg(coalesce(fav_service, 'none'), c), '{}') from (select fav_service, count(*) c from t group by fav_service) z)$a$;
  b text := $b$(select coalesce(jsonb_object_agg(k, c), '{}') from (select coalesce(u.x, 'none') k, count(*) c from t left join lateral unnest(string_to_array(t.fav_service, ',')) as u(x) on true group by 1) z)$b$;
begin
  d := pg_get_functiondef('public.ds_trial_survey_summary()'::regprocedure);
  if position(b in d) > 0 then null;
  elsif position(a in d) = 0 then raise exception 'ds_trial_survey_summary 의 예상 위치를 찾지 못해 중단합니다(다른 변경이 있었는지 확인 필요).';
  else execute replace(d, a, b); end if;
end $$;
select '완료: 관심 서비스 중복 선택' as result;
