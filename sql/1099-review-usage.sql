-- 1099 체험 종료 승인/철회: 각 요청에 「이 계정의 체험 중 서비스별 이용일·이용 분」 추가 (되돌리기: 1099-review-usage-rollback.sql)
-- · 새로 모으는 정보 없음. 이미 저장된 서비스별 이용 시간(ds_dwell_days, 처리방침 「통계 목적」에 명시)을 체험 기간만큼 묶어 보여 줘요. 최고관리자 화면에서만.
begin;
do $p$
declare d text; n text;
begin
  d := pg_get_functiondef('public.ds_trial_review_list()'::regprocedure);
  if position('as usage' in d) = 0 then
    n := replace(d, 'left(md5(t.user_id::text), 8) as anon,',
'(select coalesce(jsonb_agg(jsonb_build_object(''service'', x.service, ''days'', x.d, ''min'', x.m) order by x.m desc), ''[]''::jsonb)
                from (select dd.service, count(distinct dd.day) filter (where dd.secs > 0)::int as d, round(sum(dd.secs) / 60.0)::int as m
                        from public.ds_dwell_days dd, public._ds_trial_window(t.user_id) w
                       where dd.user_id = t.user_id and dd.day between (w.started at time zone ''Asia/Seoul'')::date and (w.ended at time zone ''Asia/Seoul'')::date
                       group by dd.service) x) as usage,
             left(md5(t.user_id::text), 8) as anon,');
    if n = d then raise exception 'ANCHOR_NOT_FOUND'; end if;
    execute n;
  end if;
end $p$;
commit;
select '완료: 1099 승인/철회 서비스별 이용 요약' as result;
