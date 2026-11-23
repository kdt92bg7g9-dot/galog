// 가록 — 통합 백업 파일을 가입 메일로 보내기 (Supabase Edge Function, 2026-11-20)
// · 로그인한 사람의 토큰으로만 동작합니다. 받는 주소는 요청에서 받지 않고 ds_backup_mail_claim() 이 돌려준 가입 메일만 씁니다.
// · 하루 1번(서버 확인). 보내기에 실패하면 ds_backup_mail_undo() 로 기록을 되돌려 다시 시도할 수 있게 합니다.
// · 백업 내용은 내 계정의 「통합 백업 파일 내려받기」와 같은 서버 기록이며, 이 기기에만 있는 사진 · 코스는 담기지 않습니다. 파일 내용은 저장하지 않습니다.
// · Secrets: SMTP_HOST · SMTP_PORT · SMTP_USER · SMTP_PASS (send-mail 과 같음)
// · 배포: verify_jwt=false (본문에서 로그인 토큰을 확인 — 브라우저 사전 요청에 토큰이 없기 때문)
import nodemailer from 'npm:nodemailer@6.9.13';

const HOST = Deno.env.get('SMTP_HOST') || 'smtppro.zoho.com';
const PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const USER = Deno.env.get('SMTP_USER') || '';
const FROM_ADDR = Deno.env.get('SMTP_FROM') || USER; /* 보내는 주소(2026-11-23 Zoho → 보내기 전용 서비스): SMTP_USER 가 메일 주소가 아닐 수 있어(예: resend) 보내는 주소는 SMTP_FROM 으로 따로 둠 */
const PASS = Deno.env.get('SMTP_PASS') || '';
const SB_URL = Deno.env.get('SUPABASE_URL') || '';
const SB_ANON = Deno.env.get('SUPABASE_ANON_KEY') || '';
const ORIGINS = ['https://galog.kr', 'https://www.galog.kr', 'https://datasmith.co.kr', 'https://www.datasmith.co.kr'];
const MAX_BYTES = 18 * 1024 * 1024;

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
  const auth = req.headers.get('Authorization') || '';
  if (!/^Bearer\s+\S+/.test(auth)) return reply({ error: '로그인이 필요합니다.' }, 401);

  const rpc = async (fn: string) => {
    const r = await fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: auth }, body: '{}' });
    const d = await r.json().catch(() => null);
    return { ok: r.ok, d };
  };
  const errMsg = (d: any) => String((d && (d.message || d.error)) || '');

  try {
    // 1) 백업 만들기 — 내 계정 「통합 백업 파일 내려받기」와 같은 서버 기록
    const base = await rpc('export_all_my_data');
    if (!base.ok || !base.d) {
      const m = errMsg(base.d);
      return reply({ error: /MFA_REQUIRED/.test(m) ? '2단계 인증 코드를 먼저 입력해 주시길 바랍니다.' : '백업 파일을 만들지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.' }, 400);
    }
    const data: any = base.d;
    for (const [fn, key] of [['biz_export', 'business'], ['wk_export', 'workout'], ['envelope_export', 'envelope'], ['ds_export_complete', 'complete']]) {
      try { const x = await rpc(fn); if (x.ok && x.d) data[key] = x.d; } catch (_) { /* 없는 함수는 건너뜀 */ }
    }
    data.meta = data.meta || {};
    data.meta.via = 'email';
    data.meta.note = '이 기기에만 있는 장부 사진 · 산책 코스 · 스포츠 코스는 메일 백업에 담기지 않습니다. 내 계정의 「통합 백업 파일 내려받기」로 받으시길 바랍니다.';
    const json = JSON.stringify(data, null, 2);
    const bytes = new TextEncoder().encode(json).length;
    if (bytes > MAX_BYTES) return reply({ error: '백업 파일이 너무 커서 메일로 보낼 수 없습니다. 내 계정의 「통합 백업 파일 내려받기」를 이용해 주시길 바랍니다.' }, 413);

    // 2) 하루 1번 확인 + 받는 주소(가입 메일)
    const c = await rpc('ds_backup_mail_claim');
    if (!c.ok || !c.d || !c.d.email) {
      const m = errMsg(c.d);
      if (/DAILY_LIMIT/.test(m)) return reply({ error: '백업 메일은 하루에 한 번 보낼 수 있습니다. 내일 다시 시도해 주시길 바랍니다.' }, 429);
      return reply({ error: '받을 메일 주소를 확인하지 못했습니다.' }, 400);
    }
    const to = String(c.d.email);

    // 3) 보내기
    const now = new Date(Date.now() + 9 * 3600 * 1000), p2 = (n: number) => (n < 10 ? '0' : '') + n;
    const stamp = now.getUTCFullYear() + p2(now.getUTCMonth() + 1) + p2(now.getUTCDate()) + '-' + p2(now.getUTCHours()) + p2(now.getUTCMinutes());
    const fname = 'galog-backup-' + stamp + '.json';
    const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
    const html =
      '<div style="margin:0;padding:32px 16px;background:#F4EFE6">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#FBF8F2;border:1px solid #E5DDD0;border-radius:16px"><tr><td style="padding:32px 32px 26px;font:400 15px/1.8 ' + F + ';color:#1F1B16">' +
      '<p style="margin:0 0 14px;font:700 19px/1.4 ' + F + '">가록 통합 백업 파일입니다</p>' +
      '<p style="margin:0 0 12px">요청하신 백업 파일(' + fname + ')을 첨부했습니다. 내 계정의 「통합 백업 파일 올리기」로 다시 불러올 수 있습니다.</p>' +
      '<p style="margin:0 0 12px">이 기기에만 있는 장부 사진 · 산책 코스 · 스포츠 코스는 메일 백업에 담기지 않습니다. 필요하면 내 계정에서 「통합 백업 파일 내려받기」를 이용해 주시길 바랍니다.</p>' +
      '<p style="margin:0;color:#685F56;font-size:13px">백업 파일에는 개인 기록이 들어 있습니다. 내려받아 보관하신 뒤 이 메일은 지우셔도 됩니다. 요청하지 않으셨다면 비밀번호를 바꾸시고 hello@galog.kr 로 알려 주시길 바랍니다.</p>' +
      '</td></tr></table></div>';
    const text = '가록 통합 백업 파일입니다.\n\n요청하신 백업 파일(' + fname + ')을 첨부했습니다. 내 계정의 「통합 백업 파일 올리기」로 다시 불러올 수 있습니다.\n이 기기에만 있는 장부 사진 · 산책 코스 · 스포츠 코스는 메일 백업에 담기지 않습니다.\n\n백업 파일에는 개인 기록이 들어 있습니다. 내려받아 보관하신 뒤 이 메일은 지우셔도 됩니다. 요청하지 않으셨다면 비밀번호를 바꾸시고 hello@galog.kr 로 알려 주시길 바랍니다.';
    try {
      const t = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });
      await t.sendMail({ from: { name: '가록', address: FROM_ADDR }, replyTo: 'hello@galog.kr', to: [to], subject: '[가록] 요청하신 통합 백업 파일', html, text, attachments: [{ filename: fname, content: json, contentType: 'application/json' }] });
      try { t.close(); } catch (_) { /* 무시 */ }
    } catch (e) {
      console.error('backup-mail send failed:', (e as Error)?.message || e);
      try { await rpc('ds_backup_mail_undo'); } catch (_) { /* 무시 */ }
      return reply({ error: '메일을 보내지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.' }, 502);
    }
    const masked = to.replace(/^(.{2})[^@]*(@.*)$/, '$1****$2');
    return reply({ ok: true, to: masked, kb: Math.round(bytes / 1024) });
  } catch (err) {
    console.error('backup-mail error:', (err as Error)?.message || err);
    return reply({ error: '백업 메일을 보내지 못했습니다.' }, 500);
  }
});
