-- ============================================================
-- DATASMITH v2.34.1 — 초대코드 접두사 MOA- → DS- 전면 통일 (재실행 안전 · 중복 안전)
--   1) 코드 생성기를 DS- 접두사로 교체 (신규 가입·코드 재발급 모두 DS-)
--   2) 기존 계정의 MOA-XXXX 를 DS-XXXX 로 일괄 변경 (뒤 4자리 유지, 이미 같은 코드가 있으면 새 DS- 코드 발급)
--   3) 이후 어떤 경로로도 MOA- 가 저장되지 않도록 트리거로 차단 (INSERT/UPDATE 시 자동 DS- 변환)
--   실행: Supabase SQL Editor 에 전체 붙여넣고 Run. 테이블·컬럼·RLS·RPC 구조는 변경하지 않습니다.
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

-- 사용 가능한(중복 없는) DS- 코드 하나를 만들어 돌려줌
create or replace function moapet._unique_ds_code(_preferred text default null)
returns text language plpgsql volatile as $$
declare c text := _preferred; n int := 0;
begin
  if c is null or exists (select 1 from moapet.profiles where invite_code = c) then
    loop
      c := moapet.gen_invite_code();
      n := n + 1;
      exit when not exists (select 1 from moapet.profiles where invite_code = c) or n > 50;
    end loop;
  end if;
  return c;
end $$;

-- (3) 저장 시점 방어: MOA- 로 들어오면 DS- 로 자동 변환
create or replace function moapet._force_ds_invite_prefix()
returns trigger language plpgsql as $$
begin
  if new.invite_code is not null and upper(new.invite_code) like 'MOA-%' then
    new.invite_code := moapet._unique_ds_code('DS-' || right(new.invite_code, 4));
  end if;
  return new;
end $$;

drop trigger if exists trg_force_ds_invite_prefix on moapet.profiles;
create trigger trg_force_ds_invite_prefix
  before insert or update of invite_code on moapet.profiles
  for each row execute function moapet._force_ds_invite_prefix();

-- (2) 기존 데이터 일괄 전환 — 행마다 처리해 중복(unique) 충돌을 피함 (트리거가 변환·중복 회피)
do $$
declare r record;
begin
  for r in select id, invite_code from moapet.profiles where upper(invite_code) like 'MOA-%' loop
    update moapet.profiles set invite_code = invite_code where id = r.id;
  end loop;
end $$;

-- 확인용: 아래 결과가 0 이어야 정상
select count(*) as remaining_moa_codes from moapet.profiles where upper(invite_code) like 'MOA-%';
