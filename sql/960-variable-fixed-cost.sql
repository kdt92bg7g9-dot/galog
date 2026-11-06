-- ============================================================
-- [960] 변동형 고정비 — 고정비 자산에 "금액 방식"과 "월별 금액" 추가
--   · 고정성(발생 주기)과 변동성(금액이 동일한지)을 분리합니다.
--   · 기존 자산은 전부 'same'(매월 동일)로 취급 → 기존 화면·계산 그대로 호환.
--   · monthly_amounts 예: {"01":52000,"02":67000} — 입력 없은 달은 키 자체가 없음.
--   · 데이터 삭제 없음. 여러 번 실행해도 안전합니다.
-- ============================================================
alter table livfolio.assets add column if not exists amount_variability text not null default 'same';
alter table livfolio.assets add column if not exists monthly_amounts jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'assets_amount_variability_chk'
                 and conrelid = 'livfolio.assets'::regclass) then
    alter table livfolio.assets add constraint assets_amount_variability_chk
      check (amount_variability in ('same','variable'));
  end if;
end $$;

comment on column livfolio.assets.amount_variability is '고정비 금액 방식 — same: 매월 동일(정액형), variable: 매월 변동(변동형 고정비)';
comment on column livfolio.assets.monthly_amounts is '변동형 고정비의 월별 금액(원) — 키 01~12, 미입력 달은 키 없음';
