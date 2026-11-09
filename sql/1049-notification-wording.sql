-- ============================================================
-- 1049-notification-wording.sql  (v3.02.3)
-- 알림 문구를 쉬운 말로 · 서비스 이름 표기 통일
--   · 「cnc 이용 권한이 추가되었습니다」 → 「C/C 이용 권한이 추가됐어요」 (Asset·Pet·CV·Business·Workout·C/C 모두 같은 형식)
--   · 「~되었습니다」 → 「~됐어요」 등 알림을 만드는 함수 속 문구와, 이미 쌓인 알림 제목을 함께 정리
-- 표·데이터 구조·알림 종류 값(event_key 등)은 바꾸지 않습니다. 글자만 바뀝니다.
-- 여러 번 실행해도 안전합니다. 되돌리기: 1049-notification-wording-rollback.sql(서비스 이름 표기만 복원, 문장은 원문 파일에서 재설치)
-- ============================================================
do $w$
declare
  pairs text[][] := array[
    ['DATASMITH에 가입하신 것을 환영합니다','DATASMITH에 오신 것을 환영해요'],
    ['이력서가 열람되었습니다','이력서를 누군가 봤어요'],
    ['운영자가 이용 권한을 부여했습니다','운영자가 이용 권한을 추가했어요'],
    ['이용 가능 범위는 무료 기준으로 변경됩니다','이용 범위가 무료 기준으로 바뀌어요'],
    ['상태로 변경되었습니다','상태로 바뀌었어요'],
    ['멤버십 연장이 완료되었습니다','멤버십이 연장됐어요'],
    ['상세 내용을 확인할 수 있습니다','자세한 내용을 확인할 수 있어요'],
    ['되었습니다','됐어요'],
    ['됩니다','돼요'],
    ['달렸습니다','달렸어요'],
    ['올렸습니다','올렸어요'],
    ['수락했습니다','수락했어요'],
    ['초대했습니다','초대했어요'],
    ['요청했습니다','요청했어요'],
    ['수 있습니다','수 있어요']
  ];
  n_spec int := 7;           -- 앞의 7개는 본문(body)에도 적용하는 구체적 문구
  f record; d text; i int; n_fn int := 0; n_rows int := 0; c int;
begin
  -- 1) 이용 권한 알림 함수: 6개 서비스 이름을 같은 형식으로 (옛 함수는 Asset·Pet·CV 만 알고 있어 나머지는 영문 키가 그대로 보였음)
  create or replace function public.os_notify_entitlement() returns trigger
  language plpgsql security definer set search_path to 'public' as $fn$
  declare lbl text;
  begin
    lbl := case new.service_key when 'livfolio' then 'Asset' when 'moapet' then 'Pet' when 'resume' then 'CV'
                                when 'business' then 'Business' when 'workout' then 'Workout' when 'cnc' then 'C/C'
                                else new.service_key end;
    insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
    values (new.user_id, new.service_key, 'entitlement',
      lbl || ' 이용 권한이 추가됐어요.',
      case new.source when 'free7' then '7일 무료 체험이 시작됐어요.'
                      when 'admin' then '운영자가 이용 권한을 추가했어요.'
                      else '이용 권한이 활성화됐어요.' end
      || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
      '/', new.source = 'admin',
      'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
    on conflict do nothing;
    return new;
  end $fn$;

  -- 2) 알림을 만드는 다른 함수들의 문구 정리 (함수 본문 중 알림 관련 함수만)
  for f in
    select p.oid, pg_get_functiondef(p.oid) def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname not in ('pg_catalog','information_schema','extensions','auth','storage','realtime')
       and p.prokind = 'f' and p.proname <> 'os_notify_entitlement'
       and p.prosrc ~* '(notif)'
       and p.prosrc !~* 'raise exception'
       and p.prosrc ~ '(되었습니다|됩니다|달렸습니다|올렸습니다|수락했습니다|초대했습니다|요청했습니다|수 있습니다|가입하신 것을 환영)'
  loop
    d := f.def;
    for i in 1..array_length(pairs,1) loop d := replace(d, pairs[i][1], pairs[i][2]); end loop;
    if d <> f.def then execute d; n_fn := n_fn + 1; end if;
  end loop;

  -- 3) 이미 쌓인 알림 정리: 서비스 이름 표기 + 제목 문구(본문은 구체적 문구만)
  update public.livera_notifications set title =
      regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(title,
        '^DATASMITH Asset 이용 권한', 'Asset 이용 권한'), '^DATASMITH Pet 이용 권한', 'Pet 이용 권한'), '^DATASMITH CV 이용 권한', 'CV 이용 권한'),
        '^(business|Business) 이용 권한', 'Business 이용 권한'), '^(workout|Workout) 이용 권한', 'Workout 이용 권한'), '^(cnc|CNC) 이용 권한', 'C/C 이용 권한')
   where notification_type = 'entitlement' and title ~ '^(DATASMITH (Asset|Pet|CV)|business|Business|workout|Workout|cnc|CNC) 이용 권한';
  get diagnostics c = row_count; n_rows := n_rows + c;

  for i in 1..array_length(pairs,1) loop
    update public.livera_notifications set title = replace(title, pairs[i][1], pairs[i][2]) where title like '%' || pairs[i][1] || '%';
    get diagnostics c = row_count; n_rows := n_rows + c;
    if i <= n_spec then
      update public.livera_notifications set body = replace(body, pairs[i][1], pairs[i][2]) where body like '%' || pairs[i][1] || '%';
      get diagnostics c = row_count; n_rows := n_rows + c;
    end if;
  end loop;
  -- 이용 권한 알림 본문(고정 문구)
  update public.livera_notifications set body = replace(replace(body, '7일 무료 체험이 시작되었습니다', '7일 무료 체험이 시작됐어요'), '이용 권한이 활성화되었습니다', '이용 권한이 활성화됐어요')
   where notification_type = 'entitlement' and (body like '%시작되었습니다%' or body like '%활성화되었습니다%');

  raise notice '완료: 알림 함수 %개 문구 정리, 기존 알림 %건 갱신', n_fn, n_rows;
end
$w$;
