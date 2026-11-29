-- 1273 되돌리기 · 이번에 새로 생긴 연결 1줄(가족을 만든 사람 ↔ 구성원 bd388a3d…)과 그 반려동물 함께 쓰기 2줄만 지움. 그 전부터 있던 연결(3f7af06c…)은 건드리지 않음.
begin;
update public.ds_link_shares s set enabled = false, updated_at = now()
  from public.ds_links l where l.id = s.link_id and s.service_key = 'pet'
  and l.user_a = least('5451aaef-d72d-472b-a63e-29bcc792d5b9'::uuid, 'bd388a3d-cb87-4678-97f4-2cc4149fe376'::uuid)
  and l.user_b = greatest('5451aaef-d72d-472b-a63e-29bcc792d5b9'::uuid, 'bd388a3d-cb87-4678-97f4-2cc4149fe376'::uuid);   -- 먼저 꺼서 pet_members 를 정리(ds_share_sync)
delete from public.ds_links l
  where l.user_a = least('5451aaef-d72d-472b-a63e-29bcc792d5b9'::uuid, 'bd388a3d-cb87-4678-97f4-2cc4149fe376'::uuid)
  and l.user_b = greatest('5451aaef-d72d-472b-a63e-29bcc792d5b9'::uuid, 'bd388a3d-cb87-4678-97f4-2cc4149fe376'::uuid)
  and l.created_at >= '2026-11-29';
commit;
