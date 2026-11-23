// 가록 — 「의견 · 오류 보내기」에 붙인 화면 사진을 운영 메일로 보내기 (Supabase Edge Function, 2026-11-20)
// · 로그인한 사람이 방금(10분 안) 접수한 본인 보고(ds_error_reports)에만 사진을 붙일 수 있습니다. 사진은 서버에 저장하지 않고 메일로만 보냅니다.
// · 한 번에 3장까지, 장마다 약 600KB(기기에서 줄여서 보냄) 이하 JPEG · PNG 만.
// · Secrets: SMTP_HOST · SMTP_PORT · SMTP_USER · SMTP_PASS, SUPABASE_SERVICE_ROLE_KEY(기본 제공)
// · 배포: verify_jwt=false (본문에서 로그인 토큰을 확인)
import nodemailer from 'npm:nodemailer@6.9.13';

const HOST = Deno.env.get('SMTP_HOST') || 'smtppro.zoho.com';
const PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const USER = Deno.env.get('SMTP_USER') || '';
const FROM_ADDR = Deno.env.get('SMTP_FROM') || USER; /* 보내는 주소(2026-11-23 Zoho → 보내기 전용 서비스): SMTP_USER 가 메일 주소가 아닐 수 있어(예: resend) 보내는 주소는 SMTP_FROM 으로 따로 둠 */
const PASS = Deno.env.get('SMTP_PASS') || '';
const SB_URL = Deno.env.get('SUPABASE_URL') || '';
const SB_ANON = Deno.env.get('SUPABASE_ANON_KEY') || '';
const SB_SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const TO = 'hello@galog.kr';
const ORIGINS = ['https://galog.kr', 'https://www.galog.kr', 'https://datasmith.co.kr', 'https://www.datasmith.co.kr'];
const MAX_ONE = 820_000; // base64 글자 수(약 600KB)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('Origin') || '';
  const ok = !!origin && ORIGINS.includes(origin);
  const cors: Record<string, string> = {
    ...(ok ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store', 'Content-Type': 'application/json',
  };
  const reply = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: cors });
  if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: cors });
  if (!ok) return reply({ error: 'origin' }, 403);
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  if (!USER || !PASS || !SB_URL || !SB_ANON || !SB_SR) return reply({ error: '메일 설정이 없습니다.' }, 503);
  const auth = req.headers.get('Authorization') || '';
  if (!/^Bearer\s+\S+/.test(auth)) return reply({ error: '로그인이 필요합니다.' }, 401);
  try {
    const text = await req.text();
    if (text.length > MAX_ONE * 3 + 4000) return reply({ error: '사진이 너무 큽니다.' }, 413);
    const p = JSON.parse(text || '{}');
    const id = String(p.id || '');
    if (!UUID.test(id)) return reply({ error: '보고 번호가 없습니다.' }, 400);
    const shots: { name: string; type: string; data: string }[] = [];
    for (const x of (Array.isArray(p.photos) ? p.photos : []).slice(0, 3)) {
      const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(x || ''));
      if (!m || m[2].length > MAX_ONE) return reply({ error: '사진 형식이나 크기를 확인해 주시길 바랍니다.' }, 400);
      shots.push({ name: '화면사진-' + (shots.length + 1) + (m[1] === 'image/png' ? '.png' : '.jpg'), type: m[1], data: m[2] });
    }
    if (!shots.length) return reply({ error: '사진이 없습니다.' }, 400);

    const u = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_ANON, Authorization: auth } });
    const ud = await u.json().catch(() => null);
    if (!u.ok || !ud || !ud.id) return reply({ error: '로그인이 필요합니다.' }, 401);
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const q = await fetch(SB_URL + '/rest/v1/ds_error_reports?select=id,service,page,version,message,created_at&id=eq.' + id + '&user_id=eq.' + ud.id + '&created_at=gte.' + encodeURIComponent(since), { headers: { apikey: SB_SR, Authorization: 'Bearer ' + SB_SR } });
    const rows = await q.json().catch(() => []);
    const r = Array.isArray(rows) && rows[0];
    if (!r) return reply({ error: '방금 보낸 보고에만 사진을 붙일 수 있습니다.' }, 400);

    const ref = id.slice(0, 8);
    const body = '「의견 · 오류 보내기」 보고(' + ref + ')에 붙은 화면 사진입니다.\n\n서비스: ' + String(r.service || '') + '\n화면: ' + String(r.page || '') + '\n버전: ' + String(r.version || '') + '\n내용: ' + String(r.message || '').slice(0, 300) + '\n계정: ' + String(ud.id).slice(0, 8) + '\n\n사진에는 개인정보가 담길 수 있습니다. 확인 뒤 필요 없으면 메일을 지워 주시길 바랍니다.';
    const t = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });
    await t.sendMail({ from: { name: '가록 보고', address: FROM_ADDR }, to: [TO], subject: '[가록 보고 사진] ' + ref + ' · ' + String(r.message || '').replace(/[\r\n]+/g, ' ').slice(0, 40), text: body, attachments: shots.map((s) => ({ filename: s.name, content: s.data, encoding: 'base64', contentType: s.type })) });
    try { t.close(); } catch (_) { /* 무시 */ }
    return reply({ ok: true, n: shots.length });
  } catch (err) {
    console.error('report-photo error:', (err as Error)?.message || err);
    return reply({ error: '사진을 보내지 못했습니다.' }, 500);
  }
});
