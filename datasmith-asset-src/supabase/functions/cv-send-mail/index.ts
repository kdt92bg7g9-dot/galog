// DATASMITH CV — 이력서를 메일로 보내기 (Supabase Edge Function)
// · 로그인한 이력서 주인의 토큰으로 서버 함수 datasmith_cv.cv_mail_begin 을 먼저 불러 권한·횟수 한도(한 번 10명, 하루 30명)·보기 코드를 확인합니다.
//   보내는 사람 이름·답장 주소는 요청이 아니라 서버가 돌려준 값만 씁니다(남의 이름으로 보내기 방지).
// · 받는 사람마다 한 통씩 따로 보냅니다(받는 사람끼리 서로의 주소가 보이지 않게). 받는 주소·본문은 저장하지 않습니다.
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
const EM = /^[^\s@<>,;"']+@[^\s@<>,;"']+\.[^\s@<>,;"']{2,}$/;
const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || 'https://datasmith.co.kr,https://www.datasmith.co.kr').split(',').map((x) => x.trim()).filter(Boolean).concat(['https://galog.kr', 'https://www.galog.kr']);
const MAX_PDF_B64 = 4_200_000; // 약 3MB 파일

const esc = (v: unknown) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]
));
const oneLine = (v: unknown, n: number) => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);
const ERR: Record<string, string> = {
  AUTH_REQUIRED: '로그인이 필요합니다.', NO_ACCESS: 'CV 이용 권한이 없습니다.', RESTRICTED: '이용이 제한된 계정입니다.',
  MAIL_TOO_MANY: '한 번에 10명까지 보낼 수 있습니다.', MAIL_DAILY_LIMIT: '하루에 30명까지 보낼 수 있습니다. 내일 다시 보내 주시길 바랍니다.',
  MAIL_NOTHING: '첨부 파일이나 보기 링크 중 하나는 골라야 합니다.', CODE_INVALID: '고른 보기 코드를 쓸 수 없습니다(회수되었거나 기간이 지났습니다).',
  NO_PROFILE: '프로필에 이름을 먼저 적어 주시길 바랍니다.',
};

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
    if (!/^Bearer\s+\S+/.test(auth)) return reply({ error: ERR.AUTH_REQUIRED }, 401);
    const text = await req.text();
    if (text.length > MAX_PDF_B64 + 20000) return reply({ error: '첨부 파일이 너무 큽니다. 보기 링크로 보내 주시길 바랍니다.' }, 413);
    const p = JSON.parse(text || '{}');

    const seen: Record<string, 1> = {};
    const to: string[] = [];
    for (const raw of (Array.isArray(p.to) ? p.to : [])) {
      const a = String(raw || '').trim().toLowerCase().slice(0, 254);
      if (!a) continue;
      if (!EM.test(a)) return reply({ error: '메일 주소를 확인해 주시길 바랍니다: ' + a.slice(0, 60) }, 400);
      if (!seen[a]) { seen[a] = 1; to.push(a); }
    }
    if (!to.length) return reply({ error: '받는 사람 메일 주소를 적어 주시길 바랍니다.' }, 400);
    if (to.length > 10) return reply({ error: ERR.MAIL_TOO_MANY }, 400);
    const subject = oneLine(p.subject, 120);
    const message = String(p.message == null ? '' : p.message).replace(/\r\n/g, '\n').trim().slice(0, 3000);
    if (!subject) return reply({ error: '메일 제목을 적어 주시길 바랍니다.' }, 400);
    if (message.length < 10) return reply({ error: '메일 내용을 10자 이상 적어 주시길 바랍니다.' }, 400);
    const code = oneLine(p.code, 40);
    const pdf = typeof p.pdf === 'string' ? p.pdf : '';
    if (pdf && (pdf.length > MAX_PDF_B64 || !/^[A-Za-z0-9+/]+=*$/.test(pdf.slice(0, 2000)) || pdf.slice(0, 5) !== 'JVBER')) {
      return reply({ error: '첨부 파일을 읽지 못했습니다. 보기 링크로 보내 주시길 바랍니다.' }, 400);
    }

    // 권한·한도·보기 코드 확인 + 발송 기록(몇 명, PDF 여부만)
    const r = await fetch(SB_URL + '/rest/v1/rpc/cv_mail_begin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Profile': 'datasmith_cv', apikey: SB_ANON, Authorization: auth },
      body: JSON.stringify({ p_n: to.length, p_code: code || null, p_pdf: !!pdf }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d || !d.id) {
      const m = String((d && d.message) || '');
      const k = Object.keys(ERR).find((x) => m.includes(x));
      return reply({ error: k ? ERR[k] : '보낼 수 있는지 확인하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.' }, 400);
    }

    const name = oneLine(d.name, 60);
    const role = oneLine(d.role, 120);
    const replyTo = EM.test(String(d.reply_to || '')) ? String(d.reply_to) : '';
    const link = ORIGINS[0] + '/cv/';
    const ref = String(d.id).slice(0, 8);
    const fname = (name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'CV') + '_CV.pdf';
    const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
    const para = esc(message).split(/\n{2,}/).map((x) => '<p style="margin:0 0 16px">' + x.replace(/\n/g, '<br>') + '</p>').join('');
    const linkBox = d.code
      ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;border:1px solid #E3E5EA;border-radius:12px"><tr><td style="padding:22px 24px">' +
        '<p style="margin:0 0 4px;font:600 11px ' + F + ';letter-spacing:.14em;color:#8A8F9A">온라인 이력서</p>' +
        '<p style="margin:0 0 16px;font:400 14px/1.7 ' + F + ';color:#3A3F4A">아래 단추를 누른 뒤 보기 코드를 입력하시면 최신 이력서를 보실 수 있습니다. 가입은 필요 없습니다.</p>' +
        '<table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
        '<td style="border-radius:10px;background:#15171C"><a href="' + esc(link) + '" style="display:inline-block;padding:13px 22px;font:700 14px ' + F + ';color:#FFFFFF;text-decoration:none">이력서 보기</a></td>' +
        '<td style="padding-left:14px;font:400 12px ' + F + ';color:#8A8F9A">보기 코드<br><span style="font:700 17px Menlo,Consolas,monospace;letter-spacing:.14em;color:#15171C">' + esc(d.code) + '</span></td>' +
        '</tr></table></td></tr></table>'
      : '';
    const attachNote = pdf ? '<p style="margin:18px 0 0;font:400 13px/1.7 ' + F + ';color:#6B7080">이력서를 PDF 파일로 첨부했습니다(' + esc(fname) + ').</p>' : '';
    const html =
      '<div style="margin:0;padding:32px 16px;background:#F3F4F6">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E3E5EA;border-radius:16px"><tr><td style="padding:36px 36px 30px">' +
      '<p style="margin:0;font:700 22px/1.3 ' + F + ';color:#15171C;letter-spacing:-.01em">' + esc(name) + '</p>' +
      (role ? '<p style="margin:6px 0 0;font:400 13px/1.5 ' + F + ';color:#6B7080">' + esc(role) + '</p>' : '') +
      '<div style="height:1px;background:#E3E5EA;margin:22px 0 24px"></div>' +
      '<div style="font:400 15px/1.8 ' + F + ';color:#23262E">' + para + '</div>' +
      linkBox + attachNote +
      '</td></tr><tr><td style="padding:18px 36px 24px;border-top:1px solid #E3E5EA">' +
      '<p style="margin:0;font:400 11.5px/1.7 ' + F + ';color:#9A9FAA">이 메일은 ' + esc(name) + ' 님이 DATASMITH CV에서 직접 작성해 보낸 메일입니다. 답장하시면 ' + esc(name) + ' 님에게 전달됩니다.' +
      ' 원하지 않는 메일이면 admin@datasmith.co.kr 로 알려 주시길 바랍니다(발송 번호 ' + esc(ref) + ').</p>' +
      '</td></tr></table></div>';
    const plain = name + (role ? ' · ' + role : '') + '\n\n' + message +
      (d.code ? '\n\n온라인 이력서: ' + link + '\n보기 코드: ' + d.code : '') +
      (pdf ? '\n\n이력서를 PDF 파일로 첨부했습니다.' : '') +
      '\n\n--\n이 메일은 ' + name + ' 님이 DATASMITH CV에서 직접 작성해 보낸 메일입니다. 답장하시면 ' + name + ' 님에게 전달됩니다. 원하지 않는 메일이면 admin@datasmith.co.kr 로 알려 주시길 바랍니다(발송 번호 ' + ref + ').';

    const t = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS }, pool: true, maxConnections: 1 });
    const attachments = pdf ? [{ filename: fname, content: pdf, encoding: 'base64', contentType: 'application/pdf' }] : [];
    const sent: string[] = [], failed: string[] = [];
    for (const a of to) {
      try {
        await t.sendMail({
          from: { name: name + ' (DATASMITH CV)', address: FROM_ADDR },
          ...(replyTo ? { replyTo: { name, address: replyTo } } : {}),
          to: [a], subject, html, text: plain, attachments,
        });
        sent.push(a);
      } catch (e) {
        console.error('cv-send-mail one failed:', (e as Error)?.message || e);
        failed.push(a);
      }
    }
    try { t.close(); } catch (_) { /* 무시 */ }
    if (!sent.length) return reply({ error: '메일을 보내지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.' }, 502);
    return reply({ ok: true, sent: sent.length, failed, left: d.left });
  } catch (err) {
    console.error('cv-send-mail error:', (err as Error)?.message || err);
    return reply({ error: '메일을 보내지 못했습니다.' }, 500);
  }
});
