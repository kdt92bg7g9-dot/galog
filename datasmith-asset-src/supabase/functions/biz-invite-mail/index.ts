// 가록 장부 초대 메일 — 사업 공간 · 가족 공간 (Supabase Edge Function)
// · 받는 주소와 내용을 요청에서 받지 않습니다. 로그인한 마스터의 토큰으로 서버 함수 biz_invite_mail_payload 를 불러
//   「이 사람이 만든 초대」가 맞을 때만, 서버가 돌려준 주소로 한 통 보냅니다(임의 주소로 메일을 보내는 악용 방지, 10분에 1통).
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
    const id = String(p.invite_id || '').slice(0, 40);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: '초대를 확인하지 못했습니다.' }, 400);

    const r = await fetch(SB_URL + '/rest/v1/rpc/biz_invite_mail_payload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: auth },
      body: JSON.stringify({ p_invite: id }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d || !EM.test(String(d.email || ''))) {
      const m = String((d && d.message) || '');
      return reply({ error: /MAIL_TOO_SOON/.test(m) ? '방금 보냈습니다. 10분 뒤에 다시 보낼 수 있습니다.' : '초대를 확인하지 못했습니다.' }, 400);
    }

    // 가족 공간 장부인지(biz_profiles.template_key = 'family') — 초대를 만든 분의 토큰으로 읽습니다(2026-11-20, 가록 이름으로)
    let fam = false;
    try {
      const h = { apikey: SB_ANON, Authorization: auth };
      const iv = await fetch(SB_URL + '/rest/v1/biz_invites?select=profile_id&id=eq.' + id, { headers: h }).then((x) => x.json());
      const pid = Array.isArray(iv) && iv[0] && iv[0].profile_id;
      if (pid) { const pf = await fetch(SB_URL + '/rest/v1/biz_profiles?select=template_key&id=eq.' + pid, { headers: h }).then((x) => x.json()); fam = Array.isArray(pf) && pf[0] && pf[0].template_key === 'family'; }
    } catch (_) { fam = false; }
    const wp = String(d.workplace || (fam ? '우리 가족' : '사업장')).slice(0, 60);
    const link = 'https://galog.kr/login.html?family=1&email=' + encodeURIComponent(d.email);
    const what = fam ? '가족 장부' : '사업 장부';
    const line = fam ? '「' + wp + '」 가족 장부에 함께 기록할 가족으로 초대되었습니다.' : '「' + wp + '」 사업 장부에 함께 기록할 구성원으로 초대되었습니다.';
    const body =
      '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#F3EEE3;">' +
      '<div style="background:#FBF8F2;border:1px solid #E4DCCF;border-radius:16px;padding:28px;">' +
      '<p style="margin:0 0 4px;font-size:12px;letter-spacing:.12em;color:#A8432F;font-weight:700;">가록 · 家.log</p>' +
      '<h2 style="margin:0 0 16px;font-size:19px;color:#1F1B16;">' + what + ' 초대</h2>' +
      '<div style="font-size:15px;line-height:1.75;color:#3D362E;">' +
      '<p>' + esc(line) + '</p>' +
      '<p>이 메일 주소(' + esc(d.email) + ')로 가록에 가입하거나 로그인한 뒤 장부를 열면 참여됩니다. 따로 입력할 코드는 없습니다.</p>' +
      '<p style="margin:20px 0"><a href="' + esc(link) + '" style="display:inline-block;background:#A8432F;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700">가록 열기</a></p>' +
      '<p style="font-size:13px;color:#6B6359">초대는 30일 동안 유효합니다. 초대한 분을 모르시면 이 메일을 무시해 주시길 바랍니다. 로그인하지 않으면 아무 일도 일어나지 않습니다.</p>' +
      '</div><hr style="border:none;border-top:1px solid #E4DCCF;margin:24px 0 12px;" />' +
      '<p style="margin:0;font-size:12px;color:#6B6359;">이 메일은 장부를 만든 분의 요청으로 가록에서 한 번 발송되었습니다. 광고 메일이 아닙니다. 문의 hello@galog.kr</p>' +
      '</div></div>';
    const t = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });
    await t.sendMail({
      from: '가록 <' + FROM_ADDR + '>', to: [d.email],
      subject: '[가록] ' + wp + ' ' + what + '에 초대되었습니다',
      html: body,
      text: line + '\n이 메일 주소로 가록에 가입하거나 로그인한 뒤 장부를 열면 참여됩니다.\n' + link + '\n\n초대는 30일 동안 유효합니다. 초대한 분을 모르시면 이 메일을 무시해 주시길 바랍니다.',
    });
    return reply({ ok: true });
  } catch (err) {
    console.error('biz-invite-mail error:', (err as Error)?.message || err);
    return reply({ error: '메일 발송에 실패했습니다.' }, 500);
  }
});
