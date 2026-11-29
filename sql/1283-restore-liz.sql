-- 1283 리즈 프로필 · 기록 되살리기 (2026-11-29 대표 「리즈 어디갔어?」)
-- · 무슨 일: 11-29 17:43 가족 수정 창 「프로필 삭제」가 번호만 보고 반려동물 화면을 열어(콩이 = 다른 계정의 p1, 리즈 = 대표 계정의 p1) 리즈(p1)가 지워짐.
-- · 사본: bk_20261129.liz_pet_state(대표 · JIN · 고현 세 계정의 지금 상태, 11-29 21:5x). 고현 계정에 남아 있던 리즈(11-28 21:32 판)에서 되살림.
-- · 방법: 대표 계정 payload 에 리즈를 새 번호(plz7k2m9q)로 넣음 — 기기에 남은 삭제 표시(pets:p1)에 다시 지워지지 않게. 다른 프로필 · 기록은 건드리지 않음.
-- · 되살아나지 않는 것: 11-28 21:32 ~ 11-29 17:43 사이 리즈 기록(서버 어디에도 남지 않음).
-- 되돌리기: sql/1283-restore-liz-rollback.sql
update datasmith_pet.user_state o
   set payload = jsonb_set(jsonb_set(jsonb_set(o.payload, '{pets}', (o.payload->'pets') || jsonb_build_array(lp.pet || jsonb_build_object('id', 'plz7k2m9q', '_u', (extract(epoch from now()) * 1000)::bigint))),
                 '{store,plz7k2m9q}', b.payload->'store'->'p1'), '{_w}', '"restore-1283:1"'),
       updated_at = now()
  from bk_20261129.liz_pet_state b,
       lateral (select x pet from jsonb_array_elements(b.payload->'pets') x where x->>'id' = 'p1' and x->>'name' = '리즈') lp
 where b.user_id = '1ddc550f-e276-4c09-9274-a6a533496fb9' and o.user_id = '5451aaef-d72d-472b-a63e-29bcc792d5b9'
   and not exists (select 1 from jsonb_array_elements(o.payload->'pets') y where y->>'name' = '리즈');
