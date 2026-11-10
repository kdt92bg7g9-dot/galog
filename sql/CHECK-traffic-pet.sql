-- Pet 트래픽이 실제로 쌓이고 있는지 확인 (읽기 전용 · 아무것도 바꾸지 않아요)
-- Supabase SQL Editor 에서 실행 → 결과 표가 나오면 Pet 집계는 정상, 비어 있으면 아래 설명 참고

-- 1) 서비스별 최근 24시간 열람 수 (pet 줄이 보이면 정상)
select service, sum(views) as views, sum(visits) as visits, max(hour) as last_hour
from public.ds_traffic_hourly where hour > now() - interval '24 hours'
group by service order by views desc;

-- 2) Pet 상세 (최근 20줄)
select hour, path, device, authed, views, visits
from public.ds_traffic_hourly where service = 'pet'
order by hour desc, views desc limit 20;

-- 3) 함수가 있는지
select proname from pg_proc where proname in ('ds_traffic_hit','admin_traffic_summary');
