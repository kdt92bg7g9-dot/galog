// 가록 함께 쓰기(계정 연결) 요청 메일 (Supabase Edge Function) — sql/1235
// · 받는 주소와 내용을 요청에서 받지 않습니다. 요청한 회원의 토큰으로 서버 함수 ds_link_mail_payload 를 불러
//   「이 사람이 보낸 대기 중인 요청」이 맞을 때만, 서버가 돌려준 주소(가입한 회원)로 보냅니다.
//   처음 한 번 + 재전송한 때마다 한 번(재전송은 하루 1번 · 30일 3번 — 서버가 셈). 가입하지 않은 분에게는 보내지 않습니다.
// · Secrets: send-mail 과 같은 SMTP_HOST · SMTP_PORT · SMTP_USER · SMTP_PASS, (선택) ALLOWED_ORIGINS
// · 배포: verify_jwt=false (본문에서 직접 로그인 토큰을 확인합니다. 브라우저 사전 요청(OPTIONS)에 토큰이 없기 때문)
import nodemailer from 'npm:nodemailer@6.9.13';

const HOST = Deno.env.get('SMTP_HOST') || 'smtppro.zoho.com';
const PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const USER = Deno.env.get('SMTP_USER') || '';
const FROM_ADDR = Deno.env.get('SMTP_FROM') || USER; /* 보내는 주소(2026-11-23 Zoho → 보내기 전용 서비스): SMTP_USER 가 메일 주소가 아닐 수 있어(예: resend) 보내는 주소는 SMTP_FROM 으로 따로 둠 */
const PASS = Deno.env.get('SMTP_PASS') || '';
const SB_URL = Deno.env.get('SUPABASE_URL') || '';
const SB_ANON = Deno.env.get('SUPABASE_ANON_KEY') || '';
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || 'https://datasmith.co.kr,https://www.datasmith.co.kr').split(',').map((x) => x.trim()).filter(Boolean).concat(['https://galog.kr', 'https://www.galog.kr']);

const esc = (v: unknown) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]
));

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('Origin') || '';
  const ok = !!origin && ORIGINS.includes(origin);
  const cors: Record<string, string> = {
    ...(ok ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
  };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
  if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: cors });
  if (!ok) return reply({ error: '허용되지 않은 요청 출처입니다.' }, 403);
  if (req.method !== 'POST') return reply({ error: 'POST 만 허용합니다.' }, 405);
  if (!USER || !PASS || !SB_URL || !SB_ANON) return reply({ error: '메일 설정이 없습니다.' }, 503);

  try {
    const auth = req.headers.get('Authorization') || '';
    if (!/^Bearer\s+\S+/.test(auth)) return reply({ error: '로그인이 필요합니다.' }, 401);
    const text = await req.text();
    if (text.length > 2000) return reply({ error: '요청이 너무 큽니다.' }, 413);
    const p = JSON.parse(text || '{}');
    const id = String(p.link_id || '').slice(0, 40);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: '요청을 확인하지 못했습니다.' }, 400);
    const r = await fetch(SB_URL + '/rest/v1/rpc/ds_link_mail_payload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: auth },
      body: JSON.stringify({ p_link: id }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d || !EM.test(String(d.email || ''))) {
      const m = String((d && d.message) || '');
      return reply({ error: /MAIL_TOO_SOON/.test(m) ? '이미 보냈습니다.' : '요청을 확인하지 못했습니다.' }, 400);
    }
    const who = String(d.from || '가록 회원').slice(0, 40);
    const link = 'https://galog.kr/login.html?next=' + encodeURIComponent('/account.html#share');
    const line = who + ' 님이 가록에서 함께 쓰기를 ' + (d.again ? '다시 ' : '') + '요청했습니다.';
    const html =
      '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#F3EEE3;">' +
      '<div style="background:#FBF8F2;border:1px solid #E4DCCF;border-radius:16px;padding:28px;">' +
      '<p style="margin:0 0 4px;font-size:12px;letter-spacing:.12em;color:#A8432F;font-weight:700;">가록 · 家.log</p>' +
      '<h2 style="margin:0 0 16px;font-size:19px;color:#1F1B16;">함께 쓰기 요청</h2>' +
      '<div style="font-size:15px;line-height:1.75;color:#3D362E;">' +
      '<p>' + esc(line) + '</p>' +
      '<p>수락하면 서로 고른 서비스만 함께 씁니다. 수락하기 전에는 아무것도 공유되지 않습니다. 가록에 로그인한 뒤 「내 계정 › 함께 쓰기」에서 수락하거나 거절하실 수 있습니다.</p>' +
      '<p style="margin:20px 0"><a href="' + esc(link) + '" style="display:inline-block;background:#A8432F;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">함께 쓰기 열기</a></p>' +
      '<p style="font-size:13px;color:#6B6359">요청한 분을 모르시면 거절하시거나 이 메일을 무시해 주시길 바랍니다.</p>' +
      '</div><hr style="border:none;border-top:1px solid #E4DCCF;margin:24px 0 12px;" />' +
      '<p style="margin:0;font-size:12px;color:#6B6359;">이 메일은 가록 회원님께 다른 회원의 요청을 알려 드리는 안내 메일입니다. 광고 메일이 아닙니다. 문의 hello@galog.kr</p>' +
      '</div></div>';
    const t = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });
    await t.sendMail({ from: '가록 <' + FROM_ADDR + '>', to: [d.email], subject: '[가록] ' + line, html,
      text: line + '\n수락하기 전에는 아무것도 공유되지 않습니다. 가록 「내 계정 › 함께 쓰기」에서 수락하거나 거절하실 수 있습니다.\n' + link + '\n\n요청한 분을 모르시면 이 메일을 무시해 주시길 바랍니다.' });
    return reply({ ok: true });
  } catch (err) {
    console.error('link-mail error:', (err as Error)?.message || err);
    return reply({ error: '메일 발송에 실패했습니다.' }, 500);
  }
});
