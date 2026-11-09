-- 1052-sample-data-rpc.sql 되돌리기: 「샘플로 둘러보기」 함수만 지웁니다(이미 들어간 샘플 데이터·내 기록은 그대로).
-- 샘플 데이터까지 지우려면 롤백 전에 앱에서 「샘플 지우기」를 먼저 누르세요.
drop function if exists public.ds_sample_seed();
drop function if exists public.ds_sample_clear();
drop function if exists public._ds_sample_run(text);
drop function if exists public._ds_sample_prepare(uuid);
drop function if exists public._ds_sample_counts(uuid);
drop function if exists public._ds_sample_n(text);
drop function if exists public._ds_sample_installed(text);
drop function if exists public._ds_sample_schema(text, text);
drop function if exists public._ds_sample_src(text);
