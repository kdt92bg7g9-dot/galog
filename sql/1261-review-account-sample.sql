-- 1261 앱 심사관 계정(itsgibum+review@gmail.com) 살림 예시 기록 더하기(2026-11-27 대표 「실행해」)
-- ✔ 운영 적용 2026-11-27 — 롤백 시험(44건 · 충돌 0) 뒤 실행, 심사관 계정 살림 기록 27 → 71건(6월 ~ 11월)
-- · 이 계정에는 이미 10~11월 예시 기록(bk_ex_*)이 있어, 통계 흐름 그래프가 채워지게 6~9월만 더합니다.
-- · 심사관이 살림 화면을 빈 화면이 아니라 실제처럼 볼 수 있게, 꾸며 낸 지출 · 수입 기록을 이 계정에만 넣습니다(메모에 「(예시)」).
-- · 앱이 쓰는 저장 길(datasmith_asset.sync_account_changes)을 그 계정으로 그대로 불러 넣습니다 — 다른 회원 기록은 건드리지 않습니다.
-- · 기록 번호는 bk_review_… 로 시작합니다. 되돌리기: sql/1261-review-account-sample-rollback.sql
-- · 반려동물 예시 기록은 이미 있고(user_state — (예시) 콩이), 육아 · 부모님 기록은 기기에만 저장돼 서버에 넣을 수 없습니다.
do $$
declare uid uuid; ops jsonb := '[]'::jsonb; r record; d date; i int := 0;
  E text[][] := array[
    ['food','(예시) 장보기','68000'],['cafe','(예시) 커피','5500'],['transport','(예시) 교통카드 충전','30000'],
    ['living','(예시) 생활용품','24000'],['pet','(예시) 반려동물 사료','42000'],['health','(예시) 동네 내과','15000'],
    ['baby','(예시) 기저귀','32000'],['food','(예시) 외식','46000'],['housing','(예시) 관리비','180000'],['education','(예시) 학습지','90000']];
begin
  select id into uid from auth.users where email = 'itsgibum+review@gmail.com';
  if uid is null then raise exception 'review account not found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  for m in 2..5 loop
    for k in 1..array_length(E, 1) loop
      d := (date_trunc('month', current_date) - make_interval(months => m))::date + ((k * 3 + m) % 26);
      if d > current_date then d := current_date - (k % 5); end if;
      i := i + 1;
      ops := ops || jsonb_build_array(jsonb_build_object('collection', 'book', 'id', 'bk_review_' || i, 'deleted', false, 'base', 0, 'change_id', gen_random_uuid(),
        'value', jsonb_build_object('id', 'bk_review_' || i, 'type', 'entry', 'kind', 'expense', 'date', to_char(d, 'YYYY-MM-DD'),
          'amount', (E[k][3])::int + (m * 1000 * (k % 3)), 'category', E[k][1], 'memo', E[k][2], 'createdAt', now())));
    end loop;
    i := i + 1;
    ops := ops || jsonb_build_array(jsonb_build_object('collection', 'book', 'id', 'bk_review_' || i, 'deleted', false, 'base', 0, 'change_id', gen_random_uuid(),
      'value', jsonb_build_object('id', 'bk_review_' || i, 'type', 'entry', 'kind', 'income', 'date', to_char((date_trunc('month', current_date) - make_interval(months => m))::date + 24, 'YYYY-MM-DD'),
        'amount', 2800000, 'category', 'salary', 'memo', '(예시) 급여', 'createdAt', now())));
  end loop;
  perform datasmith_asset.sync_account_changes(ops);
end $$;
select count(*) as review_book_rows from datasmith_asset.account_sync_state s, jsonb_object_keys(s.entries) k
 where s.user_id = (select id from auth.users where email = 'itsgibum+review@gmail.com') and k like 'book/bk_review_%';
