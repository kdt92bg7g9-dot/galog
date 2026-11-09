-- ============================================================
-- [데모] Asset 체험용 가짜 데이터 정리 — asset.sql 이 넣은 것만 지웁니다.
-- 전제: 00-header.sql 이 _demo_target 에 대상 계정을 넣어 둔 상태.
-- · 기준: id 접두사 demo_<계정앞12자리>_ (asset.sql 이 붙인 것) + 소유자 일치. 내 실제 기록은 건드리지 않습니다.
-- · 표(transactions → disposals → assets)는 실제로 삭제.
-- · account_sync_state.entries 는 앱의 삭제 방식과 같게 "삭제 표시(deleted=true, 새 revision)"로 바꿉니다.
--   (다른 기기·브라우저에 이미 내려간 데모도 다음 동기화 때 함께 사라집니다.)
-- · 개인 공간(workspace)·프로필은 데모 전용이 아니므로 남깁니다. 여러 번 실행해도 안전합니다.
-- ============================================================
do $demo_asset_cleanup$
declare
  v_uid uuid := (select id from _demo_target);
  v_pre text;
  v_entries jsonb;
  v_rev bigint;
  r record;
  n_tx int; n_d int; n_a int; n_e int := 0;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다(00-header.sql 을 먼저 실행하세요).'; end if;
  v_pre := 'demo_' || left(replace(v_uid::text, '-', ''), 12) || '_';

  delete from livfolio.transactions
   where owner_id = v_uid and (left(id, length('tx_' || v_pre)) = 'tx_' || v_pre or left(disposal_id, length(v_pre)) = v_pre or left(asset_id, length(v_pre)) = v_pre);
  get diagnostics n_tx = row_count;
  delete from livfolio.evidence where owner_id = v_uid and (left(id, length(v_pre)) = v_pre or left(disposal_id, length(v_pre)) = v_pre or left(asset_id, length(v_pre)) = v_pre);
  delete from livfolio.disposals where owner_id = v_uid and left(id, length(v_pre)) = v_pre;
  get diagnostics n_d = row_count;
  delete from livfolio.assets where owner_id = v_uid and left(id, length(v_pre)) = v_pre;
  get diagnostics n_a = row_count;

  select entries, revision into v_entries, v_rev from livfolio.account_sync_state where user_id = v_uid for update;
  if found then
    for r in
      select key, e.value as ent from jsonb_each(v_entries) e(key, value)
       where coalesce((e.value->>'deleted')::boolean, false) = false
         and e.value->>'collection' in ('assets', 'disposals', 'tx', 'xp', 'market', 'photos')
         and (left(e.value->>'id', length(v_pre)) = v_pre or left(e.value->>'id', length('tx_' || v_pre)) = 'tx_' || v_pre)
    loop
      v_rev := v_rev + 1; n_e := n_e + 1;
      v_entries := jsonb_set(v_entries, array[r.key], jsonb_build_object('collection', r.ent->>'collection', 'id', r.ent->>'id',
        'value', null, 'deleted', true, 'revision', v_rev, 'change_id', 'demo-del-' || v_rev::text));
    end loop;
    if n_e > 0 then
      update livfolio.account_sync_state set entries = v_entries, revision = v_rev, updated_at = now() where user_id = v_uid;
    end if;
  end if;
  raise notice '[데모] Asset 정리 완료: 거래 % · 처분 % · 자산 % · 동기화 항목 %', n_tx, n_d, n_a, n_e;
end
$demo_asset_cleanup$;
