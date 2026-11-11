-- 1096 체험 종료 승인/철회: 철회된 요청을 「대기」로 되돌리는 초기화 (되돌리기: 1096-trial-review-reset-rollback.sql)
-- 철회 처리만 되돌려요. 이미 코드가 발급된 요청과 이용자 기록은 건드리지 않아요.
begin;
do $p$
declare d text; n text;
begin
  d := pg_get_functiondef('public.ds_trial_review_decide(uuid,text,text,text)'::regprocedure);
  if position('NOT_REJECTED' in d) = 0 then
    n := replace(d, 'if p_action not in (''approve'', ''reject'', ''revoke'') then', 'if p_action not in (''approve'', ''reject'', ''revoke'', ''reset'') then');
    if n = d then raise exception 'ANCHOR_1_NOT_FOUND'; end if; d := n;
    n := replace(d, 'if s.choice <> ''review'' or s.code_id is not null or coalesce(s.review_status, ''pending'') <> ''pending'' then raise exception ''NOT_PENDING''; end if;',
'if p_action = ''reset'' then
    if s.review_status is distinct from ''rejected'' or s.code_id is not null then raise exception ''NOT_REJECTED''; end if;
    update public.ds_trial_survey set review_status = ''pending'', review_decided_at = null, review_decided_by = null, review_note = null, updated_at = now() where id = s.id;
    return jsonb_build_object(''ok'', true, ''status'', ''pending'');
  end if;
  if s.choice <> ''review'' or s.code_id is not null or coalesce(s.review_status, ''pending'') <> ''pending'' then raise exception ''NOT_PENDING''; end if;');
    if n = d then raise exception 'ANCHOR_2_NOT_FOUND'; end if;
    execute n;
  end if;
end $p$;
commit;
select '완료: 1096 철회 초기화' as result;
