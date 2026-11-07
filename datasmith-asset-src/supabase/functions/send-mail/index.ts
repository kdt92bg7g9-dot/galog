// DATASMITH CV 메일 발송 (Supabase Edge Function) — netlify/functions/send-mail.js 를 옮긴 것입니다.
// GitHub Pages 는 서버 코드를 실행하지 못하므로 메일 발송만 Supabase 에서 처리합니다.
//
// Secrets (Supabase 대시보드 ▸ Edge Functions ▸ Secrets):
//   SMTP_HOST (예: smtppro.zoho.com)  SMTP_PORT (465)  SMTP_USER (admin@datasmith.co.kr)  SMTP_PASS (앱 비밀번호)
//   MAIL_FROM_NAME (선택, 기본 "DATASMITH CV")  ADMIN_NOTIFY_TO (선택, 쉼표 구분 — 관리자 알림 수신자 고정)
// 배포: supabase functions deploy send-mail --no-verify-jwt   (config.toml 에 verify_jwt=false 지정됨)
//   · 열람자는 로그인하지 않으므로 JWT 검증을 끕니다. ADMIN_NOTIFY_TO 를 설정하면 수신자를 서버 값으로 고정해 악용을 막습니다.
import nodemailer from 'npm:nodemailer@6.9.13';

const HOST = Deno.env.get('SMTP_HOST') || 'smtp.gmail.com';
const PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const USER = Deno.env.get('SMTP_USER') || '';
const PASS = Deno.env.get('SMTP_PASS') || '';
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const mask = (v: string) => String(v).replace(/^(.).*(@.*)$/, '$1***$2');

const cors: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

const esc = (v: unknown) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]
));

const html = (title: string, body: string) =>
  '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#F7F8FA;">' +
  '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:28px;">' +
  '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">DATASMITH CV</p>' +
  '<h2 style="margin:0 0 16px;font-size:18px;color:#0F172A;">' + title + '</h2>' +
  '<div style="font-size:14px;line-height:1.7;color:#475569;">' + body + '</div>' +
  '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
  '<p style="margin:0;font-size:11px;color:#8A94A6;">이 메일은 DATASMITH CV 서비스에서 자동 발송되었습니다.</p>' +
  '</div></div>';

// deno-lint-ignore no-explicit-any
function buildMail(kind: string, p: any) {
  const item = String(p.item_title || '').trim();
  if (kind === 'receipt') {
    return {
      subject: '[DATASMITH CV] 추가 정보 요청이 접수되었습니다 · ' + (item || '이력서 항목'),
      html: html('추가 정보 요청 접수 (Request Received)',
        '<p><b>' + esc(item || '이력서 항목') + '</b> 항목에 대한 추가 정보 요청이 정상적으로 접수되었습니다.</p>' +
        '<p>관리자가 확인 후 보완이 완료되면 다시 안내 메일을 보내드립니다.</p>'),
    };
  }
  if (kind === 'admin') {
    return {
      subject: '[DATASMITH CV] 추가 정보 요청이 도착했습니다 · ' + (item || '이력서 항목'),
      html: html('추가 정보 요청 (Request Additional Information)',
        '<p><b>' + esc(item || '이력서 항목') + '</b> 항목에 대해 열람자가 추가 정보를 요청했습니다.</p>' +
        '<p><b>요청자:</b> ' + esc(p.requester_email || '') + '<br/><b>요청 내용:</b></p>' +
        '<p style="background:#F7F8FA;border:1px solid #E5E9F1;border-radius:8px;padding:12px;white-space:pre-wrap;">' + esc(p.message || '') + '</p>' +
        '<p>추가 정보를 보완한 뒤 관리자 콘솔 ▸ 정보 요청에서 “추가 정보 보완 완료”를 눌러 요청자에게 알림해 주세요.</p>'),
    };
  }
  return {
    subject: '[DATASMITH CV] 요청한 추가 정보 보완이 완료되었습니다 · ' + (item || '이력서 항목'),
    html: html('추가 정보 보완 완료 (Additional Information Provided)',
      '<p>요청하셨던 <b>' + esc(item || '이력서 항목') + '</b> 항목의 추가 정보 보완이 완료되었습니다.</p>' +
      '<p>이력서를 열람하시어 관련 사항을 확인해 주세요.</p>'),
  };
}

const transport = () => nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const configured = !!(USER && PASS);

  // 상태 점검(GET): 실제 SMTP 로그인까지 검증
  if (req.method === 'GET') {
    const admin = Deno.env.get('ADMIN_NOTIFY_TO') || '';
    const info: Record<string, unknown> = {
      ok: configured, smtp: configured,
      user: USER ? mask(USER) : null,
      admin_to: admin ? admin.split(',').map((x) => x.trim()).filter(Boolean).map(mask).join(', ') : null,
    };
    if (!configured) { info.error = 'SMTP 비밀값(SMTP_USER·SMTP_PASS)이 설정되지 않았습니다.'; return reply(info, 503); }
    try { await transport().verify(); info.verified = true; return reply(info); }
    catch (err) {
      console.error('send-mail verify failed:', (err as Error)?.message || err);
      info.ok = false; info.verified = false;
      info.error = 'SMTP 인증/연결 실패: ' + ((err as Error)?.message || 'unknown');
      return reply(info);
    }
  }
  if (req.method !== 'POST') return reply({ error: 'GET 또는 POST 만 허용합니다.' }, 405);
  if (!configured) return reply({ error: 'SMTP 비밀값(SMTP_USER·SMTP_PASS)이 설정되지 않았습니다.' }, 503);

  try {
    const text = await req.text();
    if (text.length > 20000) return reply({ error: '요청이 너무 큽니다.' }, 413);
    const p = JSON.parse(text || '{}');
    const kind = p.kind === 'requester' ? 'requester' : (p.kind === 'receipt' ? 'receipt' : 'admin');

    // 받는 사람 = 요청자 + 이력서 주인. 이력서 주인: ① ADMIN_NOTIFY_TO ② 프로필 메일(owner_email) ③ SMTP_USER
    const reqMail = String(p.requester_email || '').trim();
    const profMail = String(p.owner_email || '').trim();
    const forceList = String(Deno.env.get('ADMIN_NOTIFY_TO') || '').split(',').map((x) => x.trim()).filter(Boolean);
    const ownerMail = forceList[0] || (EM.test(profMail) ? profMail : '') || USER;

    const seen = new Set<string>(); const recipients: string[] = [];
    const push = (m: string) => { const v = String(m || '').trim(); if (EM.test(v) && !seen.has(v.toLowerCase())) { recipients.push(v); seen.add(v.toLowerCase()); } };
    if (kind === 'admin') push(ownerMail); else { push(reqMail); push(ownerMail); }
    if (!recipients.length) return reply({ error: '수신자 이메일이 올바르지 않습니다.' }, 400);

    const mail = buildMail(kind, p);
    const fromName = Deno.env.get('MAIL_FROM_NAME') || 'DATASMITH CV';
    const replyTo = kind === 'admin' && EM.test(reqMail) ? reqMail : undefined;
    await transport().sendMail({ from: fromName + ' <' + USER + '>', to: recipients, replyTo, subject: mail.subject, html: mail.html });
    return reply({ ok: true });
  } catch (err) {
    console.error('send-mail error:', (err as Error)?.stack || (err as Error)?.message || err);
    return reply({ error: '메일 발송에 실패했습니다. (' + ((err as Error)?.message || 'SMTP 오류') + ')' }, 500);
  }
});
