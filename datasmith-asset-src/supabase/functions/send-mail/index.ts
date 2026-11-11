// DATASMITH 메일 발송 (Supabase Edge Function) — 종류(kind)별 양식: admin·receipt·requester(CV 추가 정보 요청) / consult(컨설팅 문의) / bug(저장 실패 보고)
// (옛 제목: DATASMITH CV 메일 발송) — netlify/functions/send-mail.js 를 옮긴 것입니다.
// GitHub Pages 는 서버 코드를 실행하지 못하므로 메일 발송만 Supabase 에서 처리합니다.
//
// Secrets (Supabase 대시보드 ▸ Edge Functions ▸ Secrets):
//   SMTP_HOST (예: smtppro.zoho.com)  SMTP_PORT (465)  SMTP_USER (admin@datasmith.co.kr)  SMTP_PASS (앱 비밀번호)
//   MAIL_FROM_NAME (선택, 기본 "DATASMITH CV")  ADMIN_NOTIFY_TO (선택, 쉼표 구분 — 관리자 알림 수신자 고정)
// 배포: supabase functions deploy send-mail --no-verify-jwt   (config.toml 에 verify_jwt=false 지정됨)
//   · 열람자는 로그인하지 않으므로 JWT 검증을 끕니다. ADMIN_NOTIFY_TO 를 설정하면 수신자를 서버 값으로 고정해 악용을 막습니다.
import nodemailer from 'npm:nodemailer@6.9.13';

const HOST = Deno.env.get('SMTP_HOST') || 'smtppro.zoho.com';
const PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const USER = Deno.env.get('SMTP_USER') || '';
const PASS = Deno.env.get('SMTP_PASS') || '';
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const mask = (v: string) => String(v).replace(/^(.).*(@.*)$/, '$1***$2');

// [보안] 허용된 사이트 주소에서 온 요청만 받습니다(기본: datasmith.co.kr). 다른 주소를 쓰려면 ALLOWED_ORIGINS 비밀값을 설정하세요.
const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || 'https://datasmith.co.kr,https://www.datasmith.co.kr').split(',').map((x) => x.trim()).filter(Boolean);
let cors: Record<string, string> = {};
const buildCors = (origin: string): Record<string, string> => ({
  ...(origin && ORIGINS.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'content-type, authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

// [보안] 메일 폭탄·스팸 중계 악용 방지 — 같은 접속지/같은 받는 사람에게 짧은 시간에 반복 발송을 제한합니다(인스턴스 단위, 최선 노력).
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) { for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k); }
  return false;
}
const clip = (v: unknown, n: number) => String(v == null ? '' : v).slice(0, n);

const esc = (v: unknown) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]
));

const html = (title: string, body: string, brand = 'DATASMITH CV') =>
  '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#F7F8FA;">' +
  '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:28px;">' +
  '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">' + brand + '</p>' +
  '<h2 style="margin:0 0 16px;font-size:18px;color:#0F172A;">' + title + '</h2>' +
  '<div style="font-size:14px;line-height:1.7;color:#475569;">' + body + '</div>' +
  '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
  '<p style="margin:0;font-size:11px;color:#8A94A6;">이 메일은 ' + brand + ' 서비스에서 자동 발송되었습니다.</p>' +
  '</div></div>';

// ── 컨설팅 문의 접수 전용 양식 (CV 요청 양식과 별도) ──
// deno-lint-ignore no-explicit-any
function consultMail(p: any, item: string) {
  const when = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
  const svcs = String(p.services || '').split(',').map((x) => x.trim()).filter(Boolean);
  const chips = svcs.map((x) => '<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 12px;border:1px solid #D9C48F;border-radius:999px;background:#FBF6E8;color:#6B4E0E;font-size:12px;font-weight:600;">' + esc(x.replace('DATASMITH ', '')) + '</span>').join('');
  const row = (k: string, v: string) => '<tr><td style="padding:12px 0;border-bottom:1px solid #EEE9DC;width:104px;vertical-align:top;font-size:12px;color:#8A8576;letter-spacing:.04em;">' + k + '</td><td style="padding:12px 0;border-bottom:1px solid #EEE9DC;font-size:14px;color:#1A1A1D;line-height:1.6;">' + v + '</td></tr>';
  const mail = esc(p.requester_email || '');
  const body =
    '<div style="margin:0;padding:28px 12px;background:#F4F3EF;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E2D3;border-radius:16px;overflow:hidden;">' +
    '<tr><td style="padding:26px 28px 22px;background:#15130E;">' +
      '<div style="font-size:11px;letter-spacing:.3em;color:#E3C98F;font-weight:700;">DATASMITH CONSULTING</div>' +
      '<div style="margin-top:10px;font-size:22px;line-height:1.35;color:#F4F3EF;font-weight:700;">컨설팅 문의가 접수되었습니다</div>' +
      '<div style="margin-top:6px;font-size:12.5px;color:#B9B3A2;">' + esc(when) + ' (KST) 접수</div></td></tr>' +
    '<tr><td style="padding:8px 28px 4px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
      row('회신 이메일', '<a href="mailto:' + mail + '" style="color:#8A5F10;font-weight:600;text-decoration:none;">' + mail + '</a>') +
      row('컨설팅 서비스', chips || '-') +
      row('제목', '<b>' + esc(item) + '</b>') +
    '</table></td></tr>' +
    '<tr><td style="padding:10px 28px 6px;"><div style="font-size:12px;color:#8A8576;letter-spacing:.04em;margin-bottom:8px;">문의 내용</div>' +
      '<div style="padding:16px 18px;border-radius:12px;background:#FAF8F3;border:1px solid #EEE9DC;font-size:14px;line-height:1.8;color:#1A1A1D;white-space:pre-wrap;">' + esc(p.message || '') + '</div></td></tr>' +
    '<tr><td style="padding:20px 28px 26px;"><div style="padding:14px 16px;border-radius:12px;background:#FBF6E8;border:1px solid #EBDDB4;font-size:12.5px;line-height:1.8;color:#6B4E0E;">' +
      '<b>처리 안내</b><br>이 메일에 <b>회신</b>하면 문의자(' + mail + ')에게 전달됩니다. 컨설팅은 전문 인력이 1:1로 진행하며, 범위·일정·비용은 소통 과정에서 안내합니다.</div></td></tr>' +
    '<tr><td style="padding:14px 28px;background:#FAF8F3;border-top:1px solid #EEE9DC;font-size:11px;color:#8A8576;line-height:1.7;">DATASMITH 컨설팅 문의 화면에서 자동 발송된 메일입니다. 문의 내용은 서비스 데이터베이스에 저장되지 않습니다.</td></tr>' +
    '</table></div>';
  const text = '[DATASMITH 컨설팅 문의 접수]\n접수: ' + when + ' (KST)\n회신 이메일: ' + (p.requester_email || '') + '\n컨설팅 서비스: ' + (p.services || '') + '\n제목: ' + item + '\n\n문의 내용\n' + (p.message || '') + '\n\n이 메일에 회신하면 문의자에게 전달됩니다.';
  return { subject: '[컨설팅 문의] ' + (item || '제목 없음'), html: body, text };
}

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
  if (kind === 'consult') return consultMail(p, item);
  if (kind === 'bug') {
    const when = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
    const msg = String(p.message || '');
    const pick = (k: string) => { const m = msg.match(new RegExp('^' + k + ': (.*)$', 'm')); return m ? m[1].trim() : ''; };
    const rows: [string, string][] = [['서비스', pick('서비스')], ['발생 시각', pick('시각')], ['화면', pick('화면')], ['저장 대상', pick('저장 대상')], ['종류', pick('종류')], ['오류 내용', pick('오류 내용')], ['원인 안내', pick('원인 안내')], ['앱 버전', pick('앱 버전')], ['브라우저', pick('브라우저')], ['온라인 상태', pick('온라인 상태')]];
    const row = (k: string, v: string) => '<tr><td style="padding:10px 0;border-bottom:1px solid #EEE9DC;width:96px;vertical-align:top;font-size:12px;color:#8A8576;">' + k + '</td><td style="padding:10px 0;border-bottom:1px solid #EEE9DC;font-size:13.5px;color:#1A1A1D;line-height:1.6;word-break:break-all;">' + (esc(v) || '-') + '</td></tr>';
    const who = esc(p.requester_email || '');
    const bodyHtml =
      '<div style="margin:0;padding:28px 12px;background:#F4F3EF;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E2D3;border-radius:16px;overflow:hidden;">' +
      '<tr><td style="padding:24px 28px 20px;background:#15130E;"><div style="font-size:11px;letter-spacing:.3em;color:#E3C98F;font-weight:700;">DATASMITH 오류 알림</div>' +
      '<div style="margin-top:10px;font-size:20px;line-height:1.4;color:#F4F3EF;font-weight:700;">저장 실패가 접수되었습니다</div>' +
      '<div style="margin-top:6px;font-size:12.5px;color:#B9B3A2;">' + esc(when) + ' (KST) 접수 · ' + esc(pick('서비스') || 'DATASMITH') + '</div></td></tr>' +
      '<tr><td style="padding:8px 28px 4px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
      row('이용자', p.requester_email || '(로그인 정보 없음)') + rows.map((r) => row(r[0], r[1])).join('') + '</table></td></tr>' +
      '<tr><td style="padding:18px 28px 24px;"><div style="padding:14px 16px;border-radius:12px;background:#FBF6E8;border:1px solid #EBDDB4;font-size:12.5px;line-height:1.8;color:#6B4E0E;"><b>처리 안내</b><br>일시적인 인터넷 끊김이면 이용자 화면에서 자동으로 다시 저장됩니다. 같은 오류가 반복될 때만 확인해 주세요. 이 메일에 <b>회신</b>하면 이용자(' + who + ')에게 전달됩니다.</div></td></tr>' +
      '<tr><td style="padding:14px 28px;background:#FAF8F3;border-top:1px solid #EEE9DC;font-size:11px;color:#8A8576;line-height:1.7;">DATASMITH 저장 실패 자동 보고에서 발송된 메일입니다.</td></tr></table></div>';
    return {
      subject: item || '[저장 실패] DATASMITH',
      html: bodyHtml,
      text: '[DATASMITH 저장 실패]\n' + when + ' (KST)\n이용자: ' + (p.requester_email || '') + '\n\n' + msg,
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
  const origin = req.headers.get('Origin') || '';
  cors = buildCors(origin);
  if (req.method === 'OPTIONS') return new Response(null, { status: origin && ORIGINS.includes(origin) ? 204 : 403, headers: cors });
  // 브라우저가 보낸 허용 주소의 요청만 처리(주소 확인 없이 직접 호출하는 스크립트는 차단)
  if (!origin || !ORIGINS.includes(origin)) return reply({ error: '허용되지 않은 요청 출처입니다.' }, 403);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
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
    if (limited('ip:' + ip, 8, 10 * 60_000) || limited('ip-h:' + ip, 40, 60 * 60_000)) return reply({ error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' }, 429);
    const text = await req.text();
    if (text.length > 20000) return reply({ error: '요청이 너무 큽니다.' }, 413);
    const p = JSON.parse(text || '{}');
    // 입력 길이 제한(메일 본문 악용·과대 요청 방지)
    p.item_title = clip(p.item_title, 200); p.message = clip(p.message, 2000);
    p.requester_email = clip(p.requester_email, 254); p.services = clip(p.services, 300); p.owner_email = clip(p.owner_email, 254);
    // Business 메일 초대: 받는 사람·내용을 요청에서 받지 않습니다. 로그인한 마스터의 토큰으로 서버 함수(biz_invite_mail_payload)를 불러
    // 「이 사람이 방금 만든 초대」가 맞을 때만, 서버가 돌려준 주소로 보냅니다(임의 주소로 메일을 보내는 악용 방지).
    if (p.kind === 'biz_invite') {
      const auth = req.headers.get('Authorization') || '';
      const SB_URL = Deno.env.get('SUPABASE_URL') || '', SB_ANON = Deno.env.get('SUPABASE_ANON_KEY') || '';
      if (!/^Bearer\s+\S+/.test(auth) || !SB_URL || !SB_ANON) return reply({ error: '로그인이 필요합니다.' }, 401);
      const r = await fetch(SB_URL + '/rest/v1/rpc/biz_invite_mail_payload', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_ANON, Authorization: auth },
        body: JSON.stringify({ p_invite: clip(p.invite_id, 40) }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d || !EM.test(String(d.email || ''))) {
        const m = String((d && d.message) || '');
        return reply({ error: /MAIL_TOO_SOON/.test(m) ? '방금 보냈습니다. 10분 뒤에 다시 보낼 수 있습니다.' : '초대를 확인하지 못했습니다.' }, 400);
      }
      if (limited('to:' + String(d.email).toLowerCase(), 5, 60 * 60_000)) return reply({ error: '같은 받는 사람에게 짧은 시간에 너무 많이 발송되었습니다.' }, 429);
      const link = (ORIGINS[0] || 'https://datasmith.co.kr') + '/login.html?family=1&email=' + encodeURIComponent(d.email);
      const wp = String(d.workplace || '사업장').slice(0, 60);
      const box =
        '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#F7F8FA;">' +
        '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:28px;">' +
        '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">DATASMITH BUSINESS</p>' +
        '<h2 style="margin:0 0 16px;font-size:18px;color:#0F172A;">사업장 멤버 초대</h2>' +
        '<div style="font-size:14px;line-height:1.7;color:#475569;">' +
        '<p><b>' + esc(wp) + '</b> 사업장에 함께 기록할 멤버로 초대되었습니다.</p>' +
        '<p>이 메일 주소(' + esc(d.email) + ')로 DATASMITH에 가입하거나 로그인하면 바로 참여됩니다. 따로 입력할 코드는 없습니다.</p>' +
        '<p style="margin:20px 0"><a href="' + esc(link) + '" style="display:inline-block;background:#0F172A;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:700">DATASMITH Business 열기</a></p>' +
        '<p style="font-size:12px;color:#8A94A6">초대는 30일 동안 유효합니다. 초대한 분을 모르시면 이 메일을 무시해 주십시오. 가입하지 않으면 아무 일도 일어나지 않습니다.</p>' +
        '</div><hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
        '<p style="margin:0;font-size:11px;color:#8A94A6;">이 메일은 사업장 마스터의 요청으로 DATASMITH에서 한 번 발송되었습니다. 광고 메일이 아닙니다.</p>' +
        '</div></div>';
      await transport().sendMail({ from: 'DATASMITH <' + USER + '>', to: [d.email], subject: '[DATASMITH Business] ' + wp + ' 사업장에 초대되었습니다', html: box });
      return reply({ ok: true });
    }
    // 메일 종류는 아래 5가지만 허용합니다. 알 수 없는 종류를 CV「추가 정보 요청」양식으로 대신 보내지 않습니다(엉뚱한 양식 발송 방지).
    const KINDS = ['admin', 'requester', 'receipt', 'bug', 'consult'];
    if (!KINDS.includes(String(p.kind))) return reply({ error: '알 수 없는 메일 종류입니다.' }, 400);
    const kind = String(p.kind);

    // 받는 사람 = 요청자 + 이력서 주인. 이력서 주인: ① ADMIN_NOTIFY_TO ② 프로필 메일(owner_email) ③ SMTP_USER
    const reqMail = String(p.requester_email || '').trim();
    const profMail = String(p.owner_email || '').trim();
    const forceList = String(Deno.env.get('ADMIN_NOTIFY_TO') || '').split(',').map((x) => x.trim()).filter(Boolean);
    const ownerMail = forceList[0] || (EM.test(profMail) ? profMail : '') || USER;

    const seen = new Set<string>(); const recipients: string[] = [];
    const push = (m: string) => { const v = String(m || '').trim(); if (EM.test(v) && !seen.has(v.toLowerCase())) { recipients.push(v); seen.add(v.toLowerCase()); } };
    if (kind === 'admin' || kind === 'bug' || kind === 'consult') push(ownerMail); else { push(reqMail); push(ownerMail); }
    if (!recipients.length) return reply({ error: '수신자 이메일이 올바르지 않습니다.' }, 400);
    // 같은 받는 사람에게 1시간에 5통까지만
    for (const r of recipients) if (limited('to:' + r.toLowerCase(), 5, 60 * 60_000)) return reply({ error: '같은 받는 사람에게 짧은 시간에 너무 많이 발송되었습니다.' }, 429);

    if (kind === 'consult' && !EM.test(reqMail)) return reply({ error: '회신받을 이메일을 정확히 입력해 주세요.' }, 400);
    const mail = buildMail(kind, p);
    const fromName = kind === 'consult' ? 'DATASMITH 컨설팅' : (kind === 'bug' ? 'DATASMITH 알림' : (Deno.env.get('MAIL_FROM_NAME') || 'DATASMITH CV'));
    const replyTo = (kind === 'admin' || kind === 'bug' || kind === 'consult') && EM.test(reqMail) ? reqMail : undefined;
    await transport().sendMail({ from: fromName + ' <' + USER + '>', to: recipients, replyTo, subject: mail.subject, html: mail.html, ...((mail as { text?: string }).text ? { text: (mail as { text?: string }).text } : {}) });
    return reply({ ok: true });
  } catch (err) {
    console.error('send-mail error:', (err as Error)?.stack || (err as Error)?.message || err);
    return reply({ error: '메일 발송에 실패했습니다. (' + ((err as Error)?.message || 'SMTP 오류') + ')' }, 500);
  }
});
