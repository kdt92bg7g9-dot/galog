// @ts-nocheck
// 산책 전 날씨 — Supabase Edge Function (2026-11-17 대표 지시: 돈 드는 날씨 서비스 없이, 위치를 모으지 않고)
// · 화면(pet/js/walkweather.js)이 이용자가 직접 고른 동네의 「대표 좌표」(목록에 들어 있는 값)만 보냅니다. 이용자의 실제 위치·계정 정보는 받지도 넘기지도 않습니다.
// · 날씨 자료: 노르웨이 기상청 MET Norway Locationforecast(무료, CC BY 4.0 — 화면에 출처 표시). 이 함수가 대신 불러 오므로 이용자 기기의 주소(IP)는 그쪽에 남지 않습니다.
// · 그쪽 이용 조건: 누가 부르는지 밝히기(User-Agent), 같은 자료를 되풀이해 묻지 않기(여기서 좌표별로 잠시 보관), 좌표는 소수 넷째 자리까지.
// · 배포: verify_jwt=false (로그인 없이도 보는 화면 정보). 우리 사이트에서 부른 것만 받습니다(Origin 확인).
const UA = 'DATASMITH-Pet/1.0 (https://datasmith.co.kr; admin@datasmith.co.kr)';
const ALLOW = ['https://galog.kr', 'https://www.galog.kr', 'https://datasmith.co.kr', 'https://www.datasmith.co.kr', 'https://everwalk.app', 'https://www.everwalk.app'];
const KEEP_MS = 30 * 60 * 1000, MAX_KEYS = 600;
const store = new Map();   // 'lat,lon' → { at, exp, body }

function cors(origin) {
  const h = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' };
  if (ALLOW.indexOf(origin) >= 0) h['Access-Control-Allow-Origin'] = origin;
  return h;
}
function out(obj, status, origin, extra) {
  return new Response(JSON.stringify(obj), { status: status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors(origin), extra || {}) });
}
function slim(j) {
  const ts = (j && j.properties && j.properties.timeseries) || [];
  const hours = [];
  for (let i = 0; i < ts.length && hours.length < 12; i++) {
    const d = ts[i].data || {}, ins = (d.instant && d.instant.details) || {}, n1 = d.next_1_hours;
    if (!n1) break;   // 한 시간 단위 예보가 끝나면 멈춤
    hours.push({ h: ts[i].time, t: ins.air_temperature, w: ins.wind_speed, p: (n1.details && n1.details.precipitation_amount) || 0, s: (n1.summary && n1.summary.symbol_code) || '' });
  }
  return { ok: true, at: (j && j.properties && j.properties.meta && j.properties.meta.updated_at) || '', hours: hours };
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) });
  if (req.method !== 'GET') return out({ ok: false, error: 'method' }, 405, origin);
  if (ALLOW.indexOf(origin) < 0) return out({ ok: false, error: 'origin' }, 403, origin);
  const u = new URL(req.url);
  if (u.searchParams.get('ping')) return out({ ok: true, ping: true }, 200, origin, { 'Cache-Control': 'public, max-age=600' });
  const lat = Number(u.searchParams.get('lat')), lon = Number(u.searchParams.get('lon'));
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !u.searchParams.get('lat')) return out({ ok: false, error: 'place' }, 400, origin);
  const la = lat.toFixed(2), lo = lon.toFixed(2), key = la + ',' + lo, now = Date.now();
  const hit = store.get(key);
  if (hit && now < hit.exp) return out(hit.body, 200, origin, { 'Cache-Control': 'public, max-age=900' });
  try {
    const r = await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + la + '&lon=' + lo, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
    if (!r.ok) {
      if (hit) return out(hit.body, 200, origin);   // 새로 못 받으면 조금 전 자료를 그대로
      return out({ ok: false, error: 'source', status: r.status }, 502, origin);
    }
    const body = slim(await r.json());
    let exp = now + KEEP_MS;
    const ex = Date.parse(r.headers.get('expires') || '');
    if (isFinite(ex) && ex > exp) exp = Math.min(ex, now + 2 * 60 * 60 * 1000);
    if (store.size >= MAX_KEYS) { const first = store.keys().next().value; store.delete(first); }
    store.set(key, { at: now, exp: exp, body: body });
    return out(body, 200, origin, { 'Cache-Control': 'public, max-age=900' });
  } catch (e) {
    if (hit) return out(hit.body, 200, origin);
    return out({ ok: false, error: 'network' }, 502, origin);
  }
});
