-- 1242 되돌리기: 이 파일이 더한 예시 줄만 뺍니다(그 계정 하나).
update datasmith_asset.account_sync_state
   set entries = entries - array['book/bk_ex_13', 'book/bk_ex_14', 'book/bk_ex_15', 'book/bk_ex_16', 'book/bk_ex_17', 'book/bk_ex_18', 'book/bk_ex_19', 'book/bk_ex_20', 'book/bk_ex_21', 'book/bk_ex_22', 'book/bk_ex_23', 'book/bk_ex_24', 'book/bk_ex_25', 'book/bk_ex_26', 'assets/asset_ex_27']::text[],
       revision = revision + 1, updated_at = now()
 where user_id = '785ef37d-5e6c-4d04-873b-ad058c9ffa34';
