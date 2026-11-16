-- 1191(처음 이름 1190 — 같은 번호를 Everwalk 탈퇴 사유가 써서 바꿈) · 매출·손익 ↔ 가계부 연동 설정(2026-11-17 대표 지시)
--   · biz_profiles 에 link_settings(jsonb) 칸 하나를 더합니다. 이미 있는 줄은 빈 설정 '{}' 으로 시작합니다(기존 값·기록은 바꾸지 않음).
--   · 담는 값(모두 선택, 사업장 주인이 매출·손익 「설정」에서 고름):
--       entity        'sole'(개인사업자) | 'corp'(법인)
--       entity_since  'YYYY-MM-DD'  — 이 형태가 언제부터인지
--       vat_kind      'general'(일반) | 'simple'(간이) | 'exempt'(면세)
--       vat_incl      true | false  — 적은 금액에 부가세가 들어 있는지
--       share         1~100         — 내 몫(%)
--   · 읽기·고치기 권한은 지금의 biz_profiles 규칙 그대로(본인 사업장만 고침).
--   · 되돌리기: 1191-biz-link-settings-rollback.sql (이 칸에 적은 연동 설정만 사라짐 — 매출·손익 기록은 그대로)
alter table public.biz_profiles add column if not exists link_settings jsonb not null default '{}'::jsonb;
alter table public.biz_profiles drop constraint if exists biz_profiles_link_settings_chk;
alter table public.biz_profiles add constraint biz_profiles_link_settings_chk check (
  jsonb_typeof(link_settings) = 'object' and pg_column_size(link_settings) < 2000
  and (not link_settings ? 'entity' or link_settings->>'entity' in ('sole', 'corp'))
  and (not link_settings ? 'vat_kind' or link_settings->>'vat_kind' in ('general', 'simple', 'exempt'))
  and (not link_settings ? 'entity_since' or link_settings->>'entity_since' ~ '^\d{4}-\d{2}-\d{2}$')
  and (not link_settings ? 'vat_incl' or jsonb_typeof(link_settings->'vat_incl') = 'boolean')
  and (not link_settings ? 'share' or (jsonb_typeof(link_settings->'share') = 'number' and (link_settings->>'share')::numeric between 1 and 100))
);
notify pgrst, 'reload schema';
