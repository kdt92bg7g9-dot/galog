// @ts-nocheck
// 기본 통화 · 원화 환산 환율 — Supabase Edge Function (2026-11-24 대표 지시 「다른 통화도 설정 · 원화 환산 금액도 · 무료이고 법적으로 문제없는 환율」)
// · 자료: Frankfurter(frankfurter.dev, 무료 · 상업 이용 가능 · 키 없음) v1 — 유럽중앙은행(ECB) 기준 환율(영업일마다 하루 한 번). 실시간 시세가 아닌 「기준 환율」입니다.
// · 이 함수가 대신 불러 오므로 이용자 기기의 주소(IP)는 그쪽에 가지 않습니다. 계정 · 기록은 받지도 보내지도 않습니다.
// · 6시간 동안 보관해 같은 자료를 되풀이해 묻지 않습니다. 배포: verify_jwt=false(로그인 정보 없이 환율만). 우리 사이트에서 부른 것만 받습니다(Origin 확인).
const ALLOW = ['https://galog.kr', 'https://www.galog.kr', 'https://datasmith.co.kr', 'https://www.datasmith.co.kr'];
const CURS = ['USD', 'EUR', 'JPY', 'CNY', 'GBP', 'CHF', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'THB', 'PHP', 'IDR', 'MYR', 'INR', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'TRY', 'MXN', 'BRL', 'ZAR', 'ILS'];
const KEEP_MS = 6 * 3600 * 1000;
let cache = null;   // { at, body }

function cors(origin) {
  const h = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' };
  if (ALLOW.indexOf(origin) >= 0) h['Access-Control-Allow-Origin'] = origin;
  return h;
}
function out(obj, status, origin) {
  return new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }, cors(origin)) });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  if (origin && ALLOW.indexOf(origin) < 0) return out({ error: 'origin' }, 403, origin);
  if (cache && Date.now() - cache.at < KEEP_MS) return out(cache.body, 200, origin);
  try {
    const r = await fetch('https://api.frankfurter.dev/v1/latest?base=KRW&symbols=' + CURS.join(','), { headers: { 'User-Agent': 'Galog/1.0 (https://galog.kr; hello@galog.kr)' } });
    const j = await r.json();
    if (!r.ok || !j || !j.rates) throw new Error('bad ' + r.status);
    /* krw[cur] = 1 통화가 원화로 얼마인지(예: CHF → 1800) */
    const krw = {};
    for (const c of CURS) { const v = +j.rates[c]; if (v > 0) krw[c] = Number((1 / v).toPrecision(8)); }
    const body = { base: 'KRW', date: j.date || '', krw, src: 'Frankfurter · 유럽중앙은행 기준 환율' };
    cache = { at: Date.now(), body };
    return out(body, 200, origin);
  } catch (e) {
    if (cache) return out(Object.assign({ stale: true }, cache.body), 200, origin);
    return out({ error: '환율을 불러오지 못했습니다' }, 502, origin);
  }
});
