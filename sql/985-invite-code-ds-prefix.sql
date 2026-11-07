-- ============================================================
-- DATASMITH v2.33.0 — 초대코드 접두사 MOA- → DS- 전면 통일
--   1) 기존 계정의 초대코드를 전부 DS-XXXX 로 변경 (뒤 4자리 유지, 재실행 안전)
--   2) 신규 코드 생성기도 DS- 접두사로 교체
--   실행: Supabase SQL Editor 에 전체 붙여넣고 Run.
-- ============================================================
create or replace function moapet.gen_invite_code()
returns text language plpgsql volatile as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out_code text := 'DS-';
  i int;
begin
  for i in 1..4 loop
    out_code := out_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return out_code;
end $$;

update moapet.profiles
   set invite_code = 'DS-' || right(invite_code, 4)
 where invite_code like 'MOA-%';
