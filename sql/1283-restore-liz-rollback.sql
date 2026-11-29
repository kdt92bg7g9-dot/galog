-- 1283 되돌리기: 되살린 리즈(plz7k2m9q)를 대표 계정 서버 상태에서 다시 뺍니다(사본 bk_20261129.liz_pet_state 는 그대로).
update datasmith_pet.user_state
   set payload = jsonb_set(payload, '{pets}', coalesce((select jsonb_agg(x) from jsonb_array_elements(payload->'pets') x where x->>'id' <> 'plz7k2m9q'), '[]'::jsonb)) #- '{store,plz7k2m9q}', updated_at = now()
 where user_id = '5451aaef-d72d-472b-a63e-29bcc792d5b9';
