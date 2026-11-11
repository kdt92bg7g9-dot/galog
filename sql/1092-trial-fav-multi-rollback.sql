-- 1092 되돌리기 — 관심 서비스를 한 개로만 받던 규칙으로 복원합니다.
-- · 이미 쉼표로 이은 값(예: pet,asset)이 저장돼 있으면 첫 번째 값만 남깁니다(그 외 값은 되돌릴 수 없으니 필요하면 먼저 백업하세요).
update public.ds_trial_survey set fav_service = split_part(fav_service, ',', 1) where fav_service like '%,%';
do $$ declare r record; begin
  for r in select c.conname from pg_constraint c where c.conrelid = 'public.ds_trial_survey'::regclass and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%fav_service%' loop
    execute format('alter table public.ds_trial_survey drop constraint %I', r.conname);
  end loop;
  alter table public.ds_trial_survey add constraint ds_trial_survey_fav_service_check check (fav_service is null or fav_service ~ '^[a-z]{2,20}$');
end $$;
do $$ declare d text; b text := $b$if p_fav is not null and p_fav not in (select key from public.datasmith_services where active) then raise exception 'INVALID_SERVICE'; end if;$b$;
  a text := $a$if p_fav is not null and (p_fav !~ '^[a-z]{2,20}(,[a-z]{2,20}){0,5}$' or exists (select 1 from unnest(string_to_array(p_fav, ',')) k where k not in (select key from public.datasmith_services where active))) then raise exception 'INVALID_SERVICE'; end if;$a$;
begin d := pg_get_functiondef('public.ds_trial_survey_submit(int,text,int,text,text,text)'::regprocedure); if position(a in d) > 0 then execute replace(d, a, b); end if; end $$;
do $$ declare d text; b text := $b$(select coalesce(jsonb_object_agg(coalesce(fav_service, 'none'), c), '{}') from (select fav_service, count(*) c from t group by fav_service) z)$b$;
  a text := $a$(select coalesce(jsonb_object_agg(k, c), '{}') from (select coalesce(u.x, 'none') k, count(*) c from t left join lateral unnest(string_to_array(t.fav_service, ',')) as u(x) on true group by 1) z)$a$;
begin d := pg_get_functiondef('public.ds_trial_survey_summary()'::regprocedure); if position(a in d) > 0 then execute replace(d, a, b); end if; end $$;
select '되돌리기 완료: 관심 서비스 한 개 선택' as result;
