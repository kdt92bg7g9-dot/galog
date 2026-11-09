-- ============================================================
-- DATASMITH 체험용 가짜 데이터(데모) — Business (동네 카페 사업장 1곳)
-- ⚠ 테스트(스테이징) 프로젝트 전용. 먼저 sql/demo/00-header.sql 이 실행되어 있어야 합니다(임시 테이블 _demo_target).
-- 선행 SQL: sql/BUNDLE-A-business.sql (1010→1016) 가 이미 실행되어 있어야 합니다.
--
-- ■ 하는 일(추가만): 내 계정에 사업장 「[데모] 달빛골목 커피」 1개를 새로 만들고, 그 아래에
--   항목 20개(카페 업종 템플릿과 동일) · 최근 12개월 매출/원가/운영비 기록 · 재고 품목 18종과 입출고 ·
--   고정비 6개(+매월 기록) · 비품/자산 5개 · 거래처 8곳 · 미수/미지급 9건 · 월 목표 · 세금 계산 저장 3건을 넣습니다.
-- ■ 기존 데이터는 지우거나 덮어쓰지 않습니다. 이미 같은 이름의 데모 사업장이 있으면 건너뜁니다(두 번 실행해도 중복 없음).
-- ■ 지우기: sql/demo/business-cleanup.sql (이름이 정확히 「[데모] 달빛골목 커피」인 내 사업장과 그 하위 데이터만 삭제)
-- ■ 모든 상호·수치는 가짜이며, 세금 계산 저장분은 앱 계산식에 넣어 본 참고용 숫자입니다(세무·회계 판단 아님).
-- ■ 날짜는 실행일(current_date) 기준 최근 12개월로 만들어져 항상 "지금" 화면에 맞게 보입니다.
-- ============================================================
create or replace function pg_temp._demo_rnd(seed text) returns numeric
language sql immutable as $f$ select (abs(hashtext(seed)) % 1000) / 1000.0 $f$;

do $demo_biz$
declare
  c_name  constant text := '[데모] 달빛골목 커피';
  uid     uuid := (select id from _demo_target);
  pid     uuid;
  iid     uuid;
  cid     uuid;
  v_start date := (date_trunc('month', current_date) - interval '11 months')::date;
  v_season numeric[] := array[0.92,0.90,0.97,1.03,1.06,1.04,1.12,1.15,1.02,1.00,0.98,1.08];
  mi int; m0 date; dim int; dt date; mo int; k int;
  season numeric; grow numeric;
  store numeric; deliv numeric; md numeric; ideal numeric;
  r record; it record;
  prevd int; amt numeric; q numeric; oq numeric; uq numeric; f numeric; take numeric;
  d int; dmax int; off int;
  t_rev numeric; t_cost numeric; t_prev_rev numeric; t_prev_cost numeric;
  n_ent int; n_mv int;
  cov_c numeric; cov_f numeric; kl int[];
  v_sales numeric; v_purch numeric; v_ss numeric; v_st numeric; v_ps numeric; v_pt numeric;
  i_rev numeric; i_exp numeric; i_ded numeric := 4500000; i_gain numeric; i_base numeric; i_rate numeric; i_dd numeric; i_tax numeric; i_dec numeric; i_loc numeric; i_tot numeric;
  w_gross numeric := 600000; w_inc numeric; w_loc numeric;
  has_access boolean := false;
begin
  -- 0) 사전 점검 ------------------------------------------------------------
  if uid is null then raise exception '_demo_target 이 비어 있습니다. 먼저 00-header.sql 을 실행하세요.'; end if;
  if to_regclass('public.biz_profiles') is null or to_regclass('public.biz_categories') is null or to_regclass('public.biz_entries') is null then
    raise exception 'Business 테이블이 없습니다. 먼저 sql/BUNDLE-A-business.sql 을 실행하세요.'; end if;
  if to_regclass('public.biz_items') is null or to_regclass('public.biz_stock_moves') is null
     or to_regclass('public.biz_fixed_costs') is null or to_regclass('public.biz_assets') is null or to_regclass('public.biz_tax_calcs') is null
     or to_regclass('public.biz_partners') is null or to_regclass('public.biz_bills') is null or to_regclass('public.biz_goals') is null then
    raise exception 'Business 1013~1016 테이블이 일부 없습니다. sql/BUNDLE-A-business.sql 전체를 먼저 실행하세요.'; end if;

  -- 이름이 같은 데모 사업장이 있으면 건너뜀(멱등)
  if exists (select 1 from public.biz_profiles where user_id = uid and name = c_name) then
    raise notice 'Business 데모: 이미 있어 건너뜁니다(%).', c_name; return;
  end if;

  -- Business 이용 권한 확인(앱은 사업장 생성·기록 추가에 has_service_access('business') 를 요구) — 권한은 건드리지 않고 안내만
  if to_regclass('public.livera_entitlements') is not null then
    select exists (select 1 from public.livera_entitlements e where e.user_id = uid and e.service_key = 'business' and (e.expires_at is null or e.expires_at > now())) into has_access;
  end if;
  if not has_access and to_regclass('public.livera_memberships') is not null then
    select exists (select 1 from public.livera_memberships m where m.user_id = uid and m.tier = 'super' and m.status in ('active','grandfathered')) into has_access;
  end if;
  if not has_access then
    raise notice 'Business 데모: 이 계정에는 Business 이용 권한이 없습니다. 데이터는 만들어지지만 화면에서 보려면/수정하려면 Business 코드 활성화 또는 관리자 권한 부여가 필요합니다(이 SQL 은 권한을 바꾸지 않습니다).';
  end if;

  -- 1) 사업장 + 항목(카페 업종 템플릿과 동일) ---------------------------------------
  insert into public.biz_profiles(user_id, name, template_key, currency) values (uid, c_name, 'cafe', 'KRW') returning id into pid;

  insert into public.biz_categories(user_id, profile_id, kind, name, behavior, sort)
  select uid, pid, v.kind, v.name, v.beh, v.ord - 1
  from (values
    (1,'revenue','매장 매출','variable'),(2,'revenue','배달·포장 매출','variable'),(3,'revenue','원두·MD 판매','variable'),
    (4,'cogs','원두·커피 재료','variable'),(5,'cogs','우유·유제품','variable'),(6,'cogs','시럽·파우더·토핑','variable'),(7,'cogs','디저트·베이커리 원가','variable'),(8,'cogs','컵·포장재','variable'),
    (9,'expense','임대료','fixed'),(10,'expense','인건비','fixed'),(11,'expense','공과금(전기·수도·가스)','fixed'),(12,'expense','장비 리스·감가','fixed'),
    (13,'expense','배달 수수료','variable'),(14,'expense','카드 수수료','variable'),(15,'expense','보험료','fixed'),(16,'expense','세금·사회보험','fixed'),
    (17,'expense','수리·유지보수','variable'),(18,'expense','소모품·비품','variable'),(19,'expense','마케팅','variable'),(20,'expense','기타 운영비','variable')
  ) v(ord, kind, name, beh);

  -- 2) 12개월 매출·원가·운영비 기록 ---------------------------------------------
  for mi in 0..11 loop
    m0 := (v_start + make_interval(months => mi))::date;
    dim := extract(day from (m0 + interval '1 month' - interval '1 day'))::int;
    mo := extract(month from m0)::int;
    season := v_season[mo];
    grow := 1 + 0.011 * mi;                                           -- 완만한 성장 추세
    store := 21000000 * season * grow;                                -- 매장
    deliv := 3600000 * (1 + 0.025 * mi) * (1 + (1 - season) * 0.6);   -- 배달은 더 빠르게 성장
    md    := 850000 * grow * season * case when mo in (11,12) then 1.6 else 1 end;   -- 연말 선물세트
    ideal := store + deliv + md;
    -- 이번 달(마지막 달)은 아직 지나지 않았으므로 비용성 기록을 경과 일수만큼만 반영(대시보드가 어색한 적자로 보이지 않게)
    cov_c := case when mi = 11 then least(1, 2.0 * extract(day from current_date) / dim) else 1 end;
    cov_f := case when mi = 11 then extract(day from current_date)::numeric / dim else 1 end;

    -- 매장 매출: 5일 단위 합계 6건
    prevd := 0;
    kl := case when mi = 11 then (select array_agg(g) from generate_series(1, dim) g) else array[5,10,15,20,25,dim] end;   -- 이번 달은 하루 단위
    foreach k in array kl loop
      dt := m0 + (k - 1);
      if dt <= current_date then
        amt := store * (k - prevd) / dim * (0.92 + 0.16 * pg_temp._demo_rnd('s' || dt::text));
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(amt, -3), case when k - prevd = 1 then k || '일 매장 매출' else (prevd + 1) || '~' || k || '일 매장 매출 합계' end,
               least(now(), dt::timestamp + interval '21 hours'), least(now(), dt::timestamp + interval '21 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = '매장 매출';
      end if;
      prevd := k;
    end loop;
    -- 배달·포장: 10일 단위 3건
    prevd := 0;
    kl := case when mi = 11 then (select array_agg(g) from generate_series(3, dim, 3) g) || case when dim % 3 = 0 then '{}'::int[] else array[dim] end else array[10,20,dim] end;   -- 이번 달은 3일 단위
    foreach k in array kl loop
      dt := m0 + (k - 1);
      if dt <= current_date then
        amt := deliv * (k - prevd) / dim * (0.9 + 0.2 * pg_temp._demo_rnd('d' || dt::text));
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(amt, -3), (prevd + 1) || '~' || k || '일 배달앱·포장 정산',
               least(now(), dt::timestamp + interval '21 hours'), least(now(), dt::timestamp + interval '21 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = '배달·포장 매출';
      end if;
      prevd := k;
    end loop;
    -- 원두·MD 판매: 매월 15일
    dt := m0 + 14;
    if dt <= current_date then
      insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
      select uid, pid, c.id, dt, round(md * (0.95 + 0.1 * pg_temp._demo_rnd('m' || dt::text)), -3),
             case when mo in (11,12) then '연말 선물세트·드립백 판매' else '원두·드립백·텀블러 판매' end,
             least(now(), dt::timestamp + interval '20 hours'), least(now(), dt::timestamp + interval '20 hours')
      from public.biz_categories c where c.profile_id = pid and c.name = '원두·MD 판매';
    end if;

    -- 원가: 그 달 매출 규모 대비 비율로 8건
    for r in select * from (values
      ('원두·커피 재료', 0.055, 3, '원두 정기 발주(상반)'), ('원두·커피 재료', 0.055, 17, '원두 정기 발주(하반)'),
      ('우유·유제품', 0.045, 4, '우유·유제품 납품(상반)'), ('우유·유제품', 0.045, 18, '우유·유제품 납품(하반)'),
      ('시럽·파우더·토핑', 0.025, 9, '시럽·파우더 보충'),
      ('디저트·베이커리 원가', 0.033, 8, '베이킹 재료·생지(상반)'), ('디저트·베이커리 원가', 0.032, 22, '베이킹 재료·생지(하반)'),
      ('컵·포장재', 0.035, 12, '컵·뚜껑·포장재 발주')
    ) t(cat, share, dd, memo) loop
      dt := m0 + (r.dd - 1);
      if dt <= current_date then
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(ideal * r.share * cov_c * (0.95 + 0.10 * pg_temp._demo_rnd('c' || r.cat || dt::text)), -3), r.memo,
               least(now(), dt::timestamp + interval '15 hours'), least(now(), dt::timestamp + interval '15 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = r.cat;
      end if;
    end loop;

    -- 변동 운영비
    for r in select * from (values
      ('카드 수수료', 8,  cov_f * store * 0.0095 * (0.95 + 0.1 * pg_temp._demo_rnd('cf' || mi)), '카드 결제 수수료(월 정산)'),
      ('배달 수수료', 9,  cov_f * deliv * 0.12 * (0.95 + 0.1 * pg_temp._demo_rnd('df' || mi)),   '배달앱 중개·결제 수수료'),
      ('마케팅', 14,      180000 + 220000 * pg_temp._demo_rnd('mk' || mi),
         (array['인스타그램 광고','쿠폰·전단 제작','신메뉴 시음 행사 재료'])[1 + mi % 3]),
      ('소모품·비품', 6,  90000 + 120000 * pg_temp._demo_rnd('sp1' || mi), '청소용품·영수증 용지'),
      ('소모품·비품', 21, 80000 + 110000 * pg_temp._demo_rnd('sp2' || mi), '냅킨·위생장갑·세제'),
      ('기타 운영비', 25, 55000::numeric, 'POS·키오스크 월 이용료')
    ) t(cat, dd, amt, memo) loop
      dt := m0 + (least(r.dd, dim) - 1);
      if dt <= current_date then
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(r.amt, -3), r.memo, least(now(), dt::timestamp + interval '18 hours'), least(now(), dt::timestamp + interval '18 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = r.cat;
      end if;
    end loop;
    if mi in (2,6,9) then      -- 가끔 생기는 수리비
      dt := m0 + 18;
      if dt <= current_date then
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        select uid, pid, c.id, dt, round(150000 + 230000 * pg_temp._demo_rnd('rp' || mi), -3),
               (array['그라인더 날 교체','제빙기 필터·점검','에스프레소 머신 가스켓 교체'])[1 + (mi / 3) % 3],
               least(now(), dt::timestamp + interval '17 hours'), least(now(), dt::timestamp + interval '17 hours')
        from public.biz_categories c where c.profile_id = pid and c.name = '수리·유지보수';
      end if;
    end if;
  end loop;

  -- 3) 고정비 6개 + 매월 기록(앱의 「[고정비] 이름」 메모 규칙과 동일 → 기록된 달은 「미기록」으로 안 뜸) ----
  for r in select * from (values
    ('월세', '임대료', 3200000::numeric, 1, '상가 임대(관리비 포함)'),
    ('직원 인건비(파트 포함)', '인건비', 7800000::numeric, 10, '정직원 1 · 파트타이머 3'),
    ('전기·수도·가스', '공과금(전기·수도·가스)', 700000::numeric, 20, '계절별로 금액이 달라져요'),
    ('화재·배상책임 보험', '보험료', 185000::numeric, 15, '매장 화재·배상책임 월 납입'),
    ('에스프레소 머신 리스', '장비 리스·감가', 450000::numeric, 5, '머신 렌털(월)'),
    ('4대보험·세금 납부', '세금·사회보험', 640000::numeric, 10, '사업장 4대보험 사업주분 등')
  ) t(nm, cat, amount, dd, memo) loop
    select id into cid from public.biz_categories where profile_id = pid and name = r.cat;
    insert into public.biz_fixed_costs(user_id, profile_id, category_id, name, amount, day_of_month, start_date, active, memo, created_at)
    values (uid, pid, cid, r.nm, r.amount, r.dd, v_start, true, r.memo, v_start::timestamp + interval '10 hours');
    for mi in 0..11 loop
      m0 := (v_start + make_interval(months => mi))::date;
      dim := extract(day from (m0 + interval '1 month' - interval '1 day'))::int;
      mo := extract(month from m0)::int;
      dt := m0 + (least(r.dd, dim) - 1);
      if dt <= current_date then
        amt := r.amount;
        if r.cat = '인건비' and mi < 6 then amt := 7200000; end if;               -- 중간에 파트타이머 1명 충원
        if r.cat = '공과금(전기·수도·가스)' then
          amt := case when mo in (7,8) then 980000 when mo in (6,9) then 780000 when mo in (12,1,2) then 820000 else 640000 end
                 + 30000 * pg_temp._demo_rnd('ut' || mi);
        end if;
        insert into public.biz_entries(user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
        values (uid, pid, cid, dt, round(amt, -3), '[고정비] ' || r.nm, least(now(), dt::timestamp + interval '9 hours'), least(now(), dt::timestamp + interval '9 hours'));
      end if;
    end loop;
  end loop;

  -- 4) 재고 품목 18종 + 입출고(발주→사용·폐기·실사조정을 하루 단위로 시뮬레이션: 재고는 음수가 되지 않음) ----
  dmax := current_date - v_start;
  for it in select row_number() over ()::int as idx, * from (values
    ('원두 하우스 블렌드','kg',6,45,26.0,7,7,1.0,0.5,19500,0),
    ('원두 디카페인','kg',2,45,2.5,28,14,1.0,0.5,26000,0),
    ('우유','L',20,10,110.0,4,4,1.0,1.0,2350,0),
    ('오트음료','L',10,120,12.0,14,14,1.0,1.0,3900,0),
    ('바닐라 시럽','병',3,365,1.5,28,14,1.0,0.5,9800,0),
    ('캐러멜 시럽','병',3,365,1.2,28,14,1.0,0.5,9800,45),
    ('초코 파우더','kg',2,180,1.2,28,14,1.0,0.5,12500,0),
    ('말차 파우더','kg',1,180,0.6,28,14,0.5,0.25,38000,30),
    ('아이스컵 16oz','개',500,0,700.0,14,14,50.0,10.0,62,0),
    ('핫컵 12oz','개',500,0,520.0,14,14,50.0,10.0,55,0),
    ('컵 뚜껑·빨대','개',500,0,700.0,14,14,50.0,10.0,38,0),
    ('설탕·감미료','kg',5,730,4.0,28,14,1.0,0.5,1900,0),
    ('버터(무염)','kg',2,40,3.0,14,14,1.0,0.5,14500,0),
    ('밀가루·베이킹 믹스','kg',10,180,10.0,14,14,5.0,1.0,2400,0),
    ('생크림','L',3,14,6.0,7,7,1.0,0.5,7800,0),
    ('딸기·생과일','kg',2,5,8.0,4,4,1.0,0.5,9500,0),
    ('레몬·자몽','kg',3,14,6.0,7,7,1.0,0.5,6500,0),
    ('포장 박스·종이백','개',200,0,120.0,28,14,50.0,10.0,320,0)
  ) v(name, unit, min_qty, shelf, wk, ord_every, use_every, ostep, ustep, cost, skip_last) loop
    insert into public.biz_items(user_id, profile_id, name, unit, min_qty, shelf_days, created_at)
    values (uid, pid, it.name, it.unit, it.min_qty, nullif(it.shelf, 0), v_start::timestamp + interval '11 hours') returning id into iid;
    q := 0; off := it.idx % it.ord_every;
    for d in 0..dmax loop
      dt := v_start + d;
      mi := (extract(year from dt)::int - extract(year from v_start)::int) * 12 + extract(month from dt)::int - extract(month from v_start)::int;
      f := v_season[extract(month from dt)::int] * (1 + 0.011 * mi);
      -- 입고(발주)
      if d >= off and (d - off) % it.ord_every = 0 and dt <= current_date - it.skip_last then
        oq := it.wk * f * it.ord_every / 7.0 * 1.8 - q;
        oq := greatest(it.ostep, round(oq / it.ostep) * it.ostep);
        insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, unit_cost, expiry_date, memo, created_at)
        values (uid, pid, iid, dt, 'in', oq, round(it.cost * (1 + 0.004 * mi) * (0.98 + 0.04 * pg_temp._demo_rnd(it.name || dt::text)) / 10) * 10,
                case when it.shelf > 0 then dt + it.shelf end, '정기 발주 입고', least(now(), dt::timestamp + interval '9 hours'));
        q := q + oq;
      end if;
      -- 사용(발주 2일 뒤부터 일정 주기)
      if d >= off + 2 and (d - off - 2) % it.use_every = 0 then
        uq := it.wk * f * it.use_every / 7.0 * (0.9 + 0.2 * pg_temp._demo_rnd('u' || it.name || dt::text));
        uq := round(uq / it.ustep) * it.ustep;
        take := least(uq, q);
        if take > 0 then
          insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, memo, created_at)
          values (uid, pid, iid, dt, 'use', take, '매장 사용(기간 합계)', least(now(), dt::timestamp + interval '18 hours'));
          q := q - take;
        end if;
      end if;
      -- 폐기: 유통기한 짧은 품목은 4주마다 소량
      if it.shelf between 1 and 14 and d > 20 and (d - it.idx * 3) % 28 = 0 then
        take := least(greatest(it.ustep, round(it.wk * f * 0.03 / it.ustep) * it.ustep), q * 0.5);
        take := round(take / it.ustep) * it.ustep;
        if take > 0 then
          insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, memo, created_at)
          values (uid, pid, iid, dt, 'waste', take, case when it.idx % 2 = 0 then '유통기한 임박분 폐기' else '품질 저하분 폐기' end, least(now(), dt::timestamp + interval '19 hours'));
          q := q - take;
        end if;
      end if;
      -- 실사 조정: 3분의 1 품목, 분기마다 +/- 소량
      if it.idx % 3 = 0 and d > 30 and (d - it.idx * 5) % 90 = 0 and q > it.ustep * 6 then
        take := it.ustep * case when pg_temp._demo_rnd('a' || it.name || dt::text) > 0.5 then 1 else -1 end;
        insert into public.biz_stock_moves(user_id, profile_id, item_id, move_date, kind, qty, memo, created_at)
        values (uid, pid, iid, dt, 'adjust', take, '분기 실사 후 수량 맞춤', least(now(), dt::timestamp + interval '22 hours'));
        q := q + take;
      end if;
    end loop;
  end loop;

  -- 5) 비품/자산 5개(감가상각: 정액법) ------------------------------------------
  insert into public.biz_assets(user_id, profile_id, name, group_key, purchase_date, cost, life_years, residual, memo, created_at)
  select uid, pid, v.name, v.grp, current_date - v.ago_d, v.cost, v.life, v.res, v.memo, now()
  from (values
    ('에스프레소 머신(2그룹)', 'machine',   780, 9800000::numeric,  5, 500000::numeric, '개업 때 구입 · 월 1회 점검'),
    ('그라인더 2대',           'machine',   780, 2400000::numeric,  5, 0::numeric,      '메인·디카페인 전용'),
    ('제빙기·쇼케이스 냉장고', 'machine',   750, 4200000::numeric,  5, 200000::numeric, '디저트 쇼케이스 포함'),
    ('매장 인테리어 공사',     'interior',  810, 28000000::numeric, 5, 0::numeric,      '철거·조명·바닥·목공'),
    ('테이블·의자 세트',       'furniture', 800, 3600000::numeric,  5, 0::numeric,      '2인석 6 · 4인석 3')
  ) v(name, grp, ago_d, cost, life, res, memo);

  -- 6) 거래처 8곳(가상 상호) ---------------------------------------------------
  insert into public.biz_partners(user_id, profile_id, name, kind, memo, created_at)
  select uid, pid, v.name, v.kind, v.memo, now()
  from (values
    ('별빛원두상회',         'vendor',   '원두 납품(가상 상호 · 데모)'),
    ('초원우유유통',         'vendor',   '우유·생크림 납품(가상 상호 · 데모)'),
    ('푸른들 청과',          'vendor',   '과일·레몬 납품(가상 상호 · 데모)'),
    ('한결 포장자재',        'vendor',   '컵·포장재(가상 상호 · 데모)'),
    ('든든 설비서비스',      'vendor',   '머신·제빙기 점검(가상 상호 · 데모)'),
    ('가온 사무실 단체주문', 'customer', '인근 사무실 정기 커피 납품(가상 상호 · 데모)'),
    ('다온 공방 클래스',     'customer', '클래스 음료·디저트 케이터링(가상 상호 · 데모)'),
    ('소담 디저트 공방',     'both',     '디저트 매입 · 원두 납품(가상 상호 · 데모)')
  ) v(name, kind, memo);

  -- 7) 청구서(미수/미지급) 9건: 연체·임박·진행·완료가 골고루 보이게 -----------------
  insert into public.biz_bills(user_id, profile_id, partner_id, direction, title, amount, paid_amount, issue_date, due_date, last_paid_date, memo, created_at)
  select uid, pid, (select p.id from public.biz_partners p where p.profile_id = pid and p.name = v.partner), v.dir, v.title, v.amount, v.paid,
         current_date + v.i_off, current_date + v.d_off, case when v.paid > 0 then current_date + v.p_off end, v.memo, now()
  from (values
    ('가온 사무실 단체주문', 'receivable', '10월 사무실 정기 커피 납품',        1320000::numeric,       0::numeric, -26,  -5, null::int, '월말 일괄 청구 · 결제 확인 필요'),
    ('다온 공방 클래스',     'receivable', '공방 클래스 음료·디저트 케이터링',   480000::numeric,       0::numeric,  -6,   9, null::int, '행사 후 청구'),
    ('소담 디저트 공방',     'receivable', '원두 납품(11월 1차)',                360000::numeric,  100000::numeric, -10,   4,  -3,       '일부 입금'),
    ('가온 사무실 단체주문', 'receivable', '9월 사무실 정기 커피 납품',         1260000::numeric, 1260000::numeric, -58, -35, -35,       '입금 완료'),
    ('별빛원두상회',         'payable',    '원두 대금(10월 말분)',              1140000::numeric,       0::numeric,  -3,   5, null::int, '월말 결제'),
    ('초원우유유통',         'payable',    '우유·생크림 대금',                   920000::numeric,  400000::numeric, -24,  -3,  -8,       '잔액 결제 예정'),
    ('한결 포장자재',        'payable',    '컵·포장재 대금',                     640000::numeric,       0::numeric,  -4,  21, null::int, '30일 후 결제 조건'),
    ('든든 설비서비스',      'payable',    '제빙기 수리비',                      280000::numeric,  280000::numeric, -20, -10, -12,       '결제 완료'),
    ('푸른들 청과',          'payable',    '과일·레몬 대금',                     410000::numeric,       0::numeric,  -2,  12, null::int, '2주 후 결제')
  ) v(partner, dir, title, amount, paid, i_off, d_off, p_off, memo);

  -- 8) 월 목표: 최근 6개월 + 이번 달(매출·영업이익·지출 한도). 지난 달은 실적 대비 ±몇 % 로 달성/미달이 섞이게 ----
  for mi in 5..11 loop
    m0 := (v_start + make_interval(months => mi))::date;
    select coalesce(sum(e.amount) filter (where c.kind = 'revenue'), 0), coalesce(sum(e.amount) filter (where c.kind <> 'revenue'), 0)
      into t_rev, t_cost
    from public.biz_entries e join public.biz_categories c on c.id = e.category_id
    where e.profile_id = pid and e.entry_date >= m0 and e.entry_date < (m0 + interval '1 month')::date;
    if mi = 11 then      -- 이번 달: 지난달 실적 기준 목표
      t_rev := t_prev_rev * 1.04; t_cost := t_prev_cost * 1.01;
      insert into public.biz_goals(user_id, profile_id, period, metric, target) values
        (uid, pid, to_char(m0, 'YYYY-MM'), 'revenue',  greatest(100000, round(t_rev, -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'profit',   greatest(100000, round(t_rev - t_cost, -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'cost_cap', greatest(100000, round(t_cost, -5)));
    else
      insert into public.biz_goals(user_id, profile_id, period, metric, target) values
        (uid, pid, to_char(m0, 'YYYY-MM'), 'revenue',  greatest(100000, round(t_rev * (0.97 + 0.11 * pg_temp._demo_rnd('gr' || mi)), -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'profit',   greatest(100000, round((t_rev - t_cost) * (0.85 + 0.30 * pg_temp._demo_rnd('gp' || mi)), -5))),
        (uid, pid, to_char(m0, 'YYYY-MM'), 'cost_cap', greatest(100000, round(t_cost * (0.97 + 0.08 * pg_temp._demo_rnd('gc' || mi)), -5)));
      t_prev_rev := t_rev; t_prev_cost := t_cost;
    end if;
  end loop;

  -- 9) 세금 계산 저장 3건 — 앱 계산기(ops.js)와 같은 식으로 계산한 "참고용 숫자"입니다. 세무 판단이 아닙니다. ----
  -- (a) 부가세(일반과세·부가세 포함 금액): 직전 6개월 완료월 합계
  select coalesce(sum(e.amount) filter (where c.kind = 'revenue'), 0),
         coalesce(sum(e.amount) filter (where c.kind = 'cogs' or c.name in ('임대료','공과금(전기·수도·가스)','마케팅','소모품·비품','수리·유지보수','기타 운영비')), 0)
    into v_sales, v_purch
  from public.biz_entries e join public.biz_categories c on c.id = e.category_id
  where e.profile_id = pid and e.entry_date >= (v_start + interval '5 months')::date and e.entry_date < (v_start + interval '11 months')::date;
  v_sales := round(v_sales); v_purch := round(v_purch);
  v_ss := round(v_sales / 1.1); v_st := round(v_sales - v_sales / 1.1);
  v_ps := round(v_purch / 1.1); v_pt := round(v_purch - v_purch / 1.1);
  insert into public.biz_tax_calcs(user_id, profile_id, kind, label, inputs, result, basis, created_at)
  values (uid, pid, 'vat_general', '부가세(일반과세) · 직전 6개월 기록 기준 예상',
    jsonb_build_object('incl', '1', 'sales', v_sales, 'purchases', v_purch),
    jsonb_build_object('salesSupply', v_ss, 'salesTax', v_st, 'purchSupply', v_ps, 'purchTax', v_pt, 'payable', v_st - v_pt),
    '부가가치세법 제30조(세율 10%) · 점검 2026-11-08', now() - interval '12 days');
  -- (b) 종합소득세(올해 기록 기준)
  select coalesce(sum(e.amount) filter (where c.kind = 'revenue'), 0), coalesce(sum(e.amount) filter (where c.kind <> 'revenue'), 0)
    into i_rev, i_exp
  from public.biz_entries e join public.biz_categories c on c.id = e.category_id
  where e.profile_id = pid and e.entry_date >= date_trunc('year', current_date)::date and e.entry_date <= current_date;
  i_rev := round(i_rev); i_exp := round(i_exp);
  i_gain := i_rev - i_exp; i_base := greatest(0, i_gain - i_ded);
  if i_base <= 0 then i_rate := 0; i_dd := 0;
  elsif i_base <= 14000000 then i_rate := 0.06; i_dd := 0;
  elsif i_base <= 50000000 then i_rate := 0.15; i_dd := 1260000;
  elsif i_base <= 88000000 then i_rate := 0.24; i_dd := 5760000;
  elsif i_base <= 150000000 then i_rate := 0.35; i_dd := 15440000;
  elsif i_base <= 300000000 then i_rate := 0.38; i_dd := 19940000;
  elsif i_base <= 500000000 then i_rate := 0.40; i_dd := 25940000;
  elsif i_base <= 1000000000 then i_rate := 0.42; i_dd := 35940000;
  else i_rate := 0.45; i_dd := 65940000; end if;
  i_tax := case when i_base > 0 then greatest(0, floor(i_base * i_rate - i_dd)) else 0 end;
  i_dec := i_tax; i_loc := floor(i_dec * 0.1 / 10) * 10; i_tot := i_dec + i_loc;
  insert into public.biz_tax_calcs(user_id, profile_id, kind, label, inputs, result, basis, created_at)
  values (uid, pid, 'income', '종합소득세 · 올해 기록 기준 예상(소득공제 450만 원 가정)',
    jsonb_build_object('revenue', i_rev, 'expense', i_exp, 'deduct', i_ded, 'credit', 0, 'prepaid', 0),
    jsonb_build_object('gain', i_gain, 'base', i_base, 'calc', i_tax, 'rate', i_rate, 'credit', 0, 'decided', i_dec, 'local', i_loc, 'total', i_tot,
                       'prepaid', 0, 'due', i_dec, 'effective', case when i_gain > 0 then round(i_tot / i_gain, 6) else 0 end),
    '소득세법 제55조(종합소득세 세율) · 점검 2026-11-08', now() - interval '5 days');
  -- (c) 3.3% 원천징수(바리스타 클래스 강사료 60만 원)
  w_inc := floor(w_gross * 0.03); w_loc := floor(w_inc * 0.1 / 10) * 10;
  insert into public.biz_tax_calcs(user_id, profile_id, kind, label, inputs, result, basis, created_at)
  values (uid, pid, 'withhold', '3.3% · 바리스타 클래스 강사료',
    jsonb_build_object('type', 'biz', 'mode', 'gross', 'amount', w_gross),
    jsonb_build_object('type', 'biz', 'gross', w_gross, 'income', w_inc, 'local', w_loc, 'tax', w_inc + w_loc, 'net', w_gross - w_inc - w_loc, 'rate', 0.033),
    '소득세법 제129조(원천징수세율) · 점검 2026-11-08', now() - interval '20 days');

  select count(*) into n_ent from public.biz_entries where profile_id = pid;
  select count(*) into n_mv from public.biz_stock_moves where profile_id = pid;
  raise notice 'Business 데모 완료: 사업장 「%」 · 기록 %건 · 입출고 %건', c_name, n_ent, n_mv;
end
$demo_biz$;
