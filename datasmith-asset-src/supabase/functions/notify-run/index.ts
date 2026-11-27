// @ts-nocheck
// 가록 알림 채널 발송기 — Supabase Edge Function 판 (2026-11-12, GitHub 예약 실행 대체: Actions 시간 절약)
// · netlify/functions/notify-channels.js 와 같은 동작입니다(알림 줄 만들기 → 설정 확인 → 메일·브라우저 알림 보내기). 규칙을 바꾸면 두 파일을 함께 고칩니다.
// · 부르는 곳: 데이터베이스의 예약 작업(pg_cron, 매시 17분)이 비밀 머리글(x-cron-secret)과 함께 부릅니다. 그 밖의 호출은 거절합니다.
// · 브라우저 알림 개인 키와 예약 비밀값은 데이터베이스 금고(Vault)에 있고, 서비스 키로만 읽습니다(public.ds_notify_secrets). 저장소·대화에 적지 않습니다.
// · 메일 비밀값: send-mail 과 같은 SMTP_HOST · SMTP_PORT · SMTP_USER · SMTP_PASS (없으면 메일은 건너뜀)
// · 배포: verify_jwt=false (예약 작업은 로그인 토큰이 없습니다. 비밀 머리글로 확인합니다)
import nodemailer from 'npm:nodemailer@6.9.13';
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB_URL = Deno.env.get('SUPABASE_URL') || '';
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const SMTP_HOST = Deno.env.get('SMTP_HOST') || 'smtppro.zoho.com';
const SMTP_PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const SMTP_USER = Deno.env.get('SMTP_USER') || '';
const SMTP_FROM = Deno.env.get('SMTP_FROM') || SMTP_USER; /* 보내는 주소(2026-11-23 Zoho → 보내기 전용 서비스): SMTP_USER 가 메일 주소가 아닐 수 있어(예: resend) 보내는 주소는 SMTP_FROM 으로 따로 둠 */
const SMTP_PASS = Deno.env.get('SMTP_PASS') || '';
const MAIL_FROM = (() => { const v = Deno.env.get('MAIL_FROM_NAME') || ''; return !v || /datasmith/i.test(v) ? '가록' : v; })();   /* 2026-11-26 이름 가록으로 */
/* 공개 키는 화면(datasmith-webpush.js)의 VAPID 와 같은 값이어야 합니다 */
const VAPID_PUB = 'BK9fhbfED2DhYQlpg_WBb63ClvY-aOzhc37drsww_k8MEE0_z-toV9aBVqF0uwBDetSHQvKtRiDyk5AULdOUhZo';
const VAPID_SUBJ = 'mailto:admin@datasmith.co.kr';
/* 휴대폰 앱 알림(APNs, 2026-11-24): datasmith_push_subs 의 endpoint 가 'apns:토큰' 인 줄은 Apple 로 보냅니다.
   · 비밀값 APNS_KEY_P8 = Apple 개발자 화면에서 받은 .p8 파일 내용 전체(대표가 Supabase 비밀값 화면에 직접 넣음 — 저장소 · 대화에 적지 않음). 없으면 앱 알림만 건너뜀.
   · 키 ID · 팀 ID 는 비밀이 아니라 기본값으로 둠(바꾸면 APNS_KEY_ID · APNS_TEAM_ID 비밀값으로). 시험 빌드(TestFlight)는 운영 주소로 가고, 운영에서 BadDeviceToken 이면 시험 주소(sandbox)로 한 번 더 */
const APNS_P8 = (Deno.env.get('APNS_KEY_P8') || '').trim();
const APNS_KID = Deno.env.get('APNS_KEY_ID') || 'YMFHZ6M5Z9';
const APNS_TEAM = Deno.env.get('APNS_TEAM_ID') || '7DY9HSLH73';
const APNS_TOPIC = 'kr.galog.app';
let apnsJwt = '', apnsAt = 0, apnsKey = null;
const b64u = (buf) => { let t = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) t += String.fromCharCode(a[i]); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
async function apnsToken() {
  if (apnsJwt && Date.now() - apnsAt < 40 * 60e3) return apnsJwt;
  if (!apnsKey) {
    const pem = APNS_P8.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    apnsKey = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  }
  const enc = new TextEncoder();
  const data = b64u(enc.encode(JSON.stringify({ alg: 'ES256', kid: APNS_KID }))) + '.' + b64u(enc.encode(JSON.stringify({ iss: APNS_TEAM, iat: Math.floor(Date.now() / 1000) })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, apnsKey, enc.encode(data));
  apnsJwt = data + '.' + b64u(sig); apnsAt = Date.now(); return apnsJwt;
}
/* 반환: 'ok' | 'gone'(토큰이 더 이상 쓰이지 않음 — 줄 삭제) | 'err:사유' */
async function apnsSend(token, msg) {
  const body = JSON.stringify({ aps: { alert: { title: msg.title, body: msg.body }, sound: 'default' }, go: msg.url });
  for (const host of ['api.push.apple.com', 'api.sandbox.push.apple.com']) {
    const r = await fetch('https://' + host + '/3/device/' + token, { method: 'POST', body, headers: {
      authorization: 'bearer ' + (await apnsToken()), 'apns-topic': APNS_TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 6 * 3600) } });
    if (r.ok) return 'ok';
    const j = await r.json().catch(() => ({}));
    const why = String((j && j.reason) || r.status);
    if (r.status === 400 && why === 'BadDeviceToken' && host === 'api.push.apple.com') continue;
    if (r.status === 410 || why === 'BadDeviceToken' || why === 'Unregistered') return 'gone';
    if (r.status === 403) apnsJwt = '';
    return 'err:' + why;
  }
  return 'gone';
}

/* 안드로이드 앱 알림(FCM HTTP v1, 2026-11-27): endpoint 가 'fcm:토큰' 인 줄은 Google(Firebase)로 보냅니다.
   · 비밀값 FCM_SA_JSON = Firebase 「서비스 계정」에서 받은 비공개 키 JSON 파일 내용 전체(대표가 Supabase 비밀값 화면에 직접 넣음 — 저장소 · 대화에 적지 않음). 없으면 안드로이드 앱 알림만 건너뜀. */
let FCM_SA = null; try { const raw = (Deno.env.get('FCM_SA_JSON') || '').trim(); if (raw) FCM_SA = JSON.parse(raw); } catch (e) { FCM_SA = null; }
let fcmTok = '', fcmAt = 0, fcmKey = null;
async function fcmAccess() {
  if (fcmTok && Date.now() - fcmAt < 45 * 60e3) return fcmTok;
  if (!fcmKey) {
    const pem = String(FCM_SA.private_key || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    fcmKey = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  }
  const enc = new TextEncoder(), now = Math.floor(Date.now() / 1000);
  const data = b64u(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))) + '.' + b64u(enc.encode(JSON.stringify({ iss: FCM_SA.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const sig = await crypto.subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, fcmKey, enc.encode(data));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + data + '.' + b64u(sig) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('fcm auth ' + r.status + ' ' + String(j.error || '').slice(0, 40));
  fcmTok = j.access_token; fcmAt = Date.now(); return fcmTok;
}
/* 반환: 'ok' | 'gone'(토큰이 더 이상 쓰이지 않음 — 줄 삭제) | 'err:사유'. dry = 보내지 않고 확인만 */
async function fcmSend(token, msg, dry = false) {
  const body = JSON.stringify({ validate_only: dry, message: { token, notification: { title: msg.title, body: msg.body }, data: { go: String(msg.url || '/') }, android: { priority: 'HIGH', ttl: '21600s' } } });
  const r = await fetch('https://fcm.googleapis.com/v1/projects/' + FCM_SA.project_id + '/messages:send', { method: 'POST', body, headers: { authorization: 'Bearer ' + (await fcmAccess()), 'Content-Type': 'application/json' } });
  if (r.ok) return 'ok';
  const j = await r.json().catch(() => ({}));
  const st = String((j && j.error && j.error.status) || r.status), det = JSON.stringify((j && j.error && j.error.details) || []);
  if (r.status === 404 || st === 'NOT_FOUND' || /UNREGISTERED/.test(det)) return 'gone';
  if (r.status === 400 && /INVALID_ARGUMENT/.test(det + st) && /token/i.test(String((j && j.error && j.error.message) || ''))) return 'gone';
  if (r.status === 401) fcmTok = '';
  return 'err:' + st;
}

// ── 알림 메일 양식: 서비스·종류에 맞는 제목과 본문 ──
const SVC_LABEL = { asset: "장부", ledger: "장부", pet: "돌봄", baby: "돌봄", cv: "이력서", business: "장부", workout: "스포츠", envelope: "장부", os: "내 계정" };
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 광고성(마케팅) 알림: 마케팅 정보 수신에 동의한 이용자에게만 이메일로 보내고, 메일에 수신 거부 링크를 넣습니다(정보통신망법 제50조).
const MARKETING = { "os:team.announced": 1, "os:engage.goal": 1, "os:engage.comeback": 1, "pet:everwalk.sky": 1, "pet:everwalk.miss": 1 };   // Everwalk 별빛 무지개·오랜만 안내(sql/1146)
const SITE = "https://galog.kr";
function notifMail(n, svc, unsub) {
  const label = SVC_LABEL[svc] || "가록";
  const title = String(n.title || "새 알림").trim();
  const u0 = n.url || n.href;
  const link = u0 ? (/^https?:\/\//.test(u0) ? u0 : SITE + (String(u0).startsWith("/") ? "" : "/") + u0) : SITE + "/";
  /* 오류 보고(관리자에게 가는 보고 양식)는 알림 문구·설정 안내 없이 보고 내용만 보냅니다 */
  if (title.indexOf("[오류 보고]") === 0) {
    const rb = String(n.body || "");
    const rhtml = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:640px;margin:0 auto;padding:24px 16px;background:#F7F8FA;">' +
      '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:24px;">' +
      '<h2 style="margin:0 0 14px;font-size:17px;line-height:1.4;color:#0F172A;">' + esc(title) + '</h2>' +
      '<div style="font-size:13px;line-height:1.75;color:#334155;white-space:pre-wrap;word-break:break-all;">' + esc(rb) + '</div>' +
      '</div></div>';
    return { subject: "[가록] " + title, text: title + "\n\n" + rb, html: rhtml };
  }
  const subject = (unsub ? "(광고) " : "") + "[가록 " + label + "] " + title;
  const unsubText = unsub ? "\n\n보낸 곳: 가록 (hello@galog.kr)\n마케팅 정보 수신 거부: " + unsub : "";
  const unsubHtml = unsub ? '<p style="margin:8px 0 0;font-size:11px;line-height:1.6;color:#8A94A6;">보낸 곳: 가록 (hello@galog.kr). 이 메일은 마케팅 정보 수신에 동의하신 분께 보내는 광고성 정보입니다. 더 받고 싶지 않으면 <a href="' + esc(unsub) + '" style="color:#475569;">수신 거부</a>를 눌러 주시길 바랍니다.</p>' : "";
  const text = "[가록 " + label + "] " + title + "\n\n" + (n.body ? n.body + "\n\n" : "") + "바로 가기: " + link + "\n\n알림 종류는 내 계정 ▸ 알림 설정에서 바꿀 수 있습니다." + unsubText;
  const html = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:28px 16px;background:#F7F8FA;">' +
    '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:26px;">' +
    '<p style="margin:0 0 6px;font-size:11px;letter-spacing:.04em;color:#8A94A6;">가록 · ' + esc(label) + '</p>' +
    '<h2 style="margin:0 0 14px;font-size:18px;line-height:1.4;color:#0F172A;">' + esc(title) + '</h2>' +
    (n.body ? '<div style="font-size:14px;line-height:1.7;color:#475569;white-space:pre-wrap;">' + esc(n.body) + '</div>' : '') +
    '<p style="margin:22px 0 0;"><a href="' + esc(link) + '" style="display:inline-block;padding:11px 20px;border-radius:10px;background:#0F172A;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">바로 확인하기</a></p>' +
    '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
    '<p style="margin:0;font-size:11px;line-height:1.6;color:#8A94A6;">받고 싶은 알림만 골라 받으려면 내 계정 ▸ 알림 설정에서 서비스·종류별로 켜고 끌 수 있습니다.</p>' + unsubHtml +
    '</div></div>';
  return { subject, text, html };
}

Deno.serve(async (req: Request) => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return reply({ error: 'POST 만 허용합니다.' }, 405);
  if (!SB_URL || !SB_KEY) return reply({ skipped: '서버 설정 없음' });
  const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
  const sec = await sb.rpc('ds_notify_secrets');
  const want = sec && !sec.error && sec.data ? String(sec.data.cron || '') : '';
  const got = req.headers.get('x-cron-secret') || '';
  if (!want || got.length !== want.length || got !== want) return reply({ error: '허용되지 않은 요청입니다.' }, 403);
  const VAPID_PRIV = String((sec.data && sec.data.vapid) || '').trim();
  if (VAPID_PRIV) { try { webpush.setVapidDetails(VAPID_SUBJ, VAPID_PUB, VAPID_PRIV); } catch (e) { return reply({ error: 'push key: ' + String((e && e.message) || e).slice(0, 80) }, 500); } }
  /* 앱 알림 열쇠 점검(2026-11-24): 비밀 머리글 + {"apnsCheck":true} 이면 가짜 토큰으로 Apple 에 물어 열쇠가 맞는지만 봅니다(알림은 아무에게도 가지 않음). BadDeviceToken = 열쇠 정상 */
  let body0 = null; try { body0 = await req.json(); } catch (e) {}
  if (body0 && body0.apnsCheck) {
    if (!APNS_P8) return reply({ apns: 'no_key' });
    try {
      const r = await fetch('https://api.sandbox.push.apple.com/3/device/' + '0'.repeat(64), { method: 'POST', body: JSON.stringify({ aps: { alert: 'check' } }), headers: {
        authorization: 'bearer ' + (await apnsToken()), 'apns-topic': APNS_TOPIC, 'apns-push-type': 'alert' } });
      const j = await r.json().catch(() => ({}));
      return reply({ apns: r.status, reason: (j && j.reason) || '', key_ok: (j && j.reason) === 'BadDeviceToken' });
    } catch (e) { return reply({ apns: 'error', reason: String((e && e.message) || e).slice(0, 120) }); }
  }
  /* 안드로이드 앱 알림 열쇠 점검(2026-11-27): {"fcmCheck":true} 이면 가짜 토큰으로 「보내지 않고 확인만」(validate_only) — 인증이 되고 토큰만 틀리면 열쇠 정상 */
  if (body0 && body0.fcmCheck) {
    if (!FCM_SA) return reply({ fcm: 'no_key' });
    try { const r = await fcmSend('x'.repeat(40), { title: 'check', body: 'check', url: '/' }, true); return reply({ fcm: r, project: FCM_SA.project_id, key_ok: r === 'gone' || r === 'err:INVALID_ARGUMENT' }); }
    catch (e) { return reply({ fcm: 'error', reason: String((e && e.message) || e).slice(0, 120) }); }
  }
  const P = 'datasmith_';
  const summary: Record<string, unknown> = { email: 0, push: 0, fail: 0 };
  try {
    // Envelope 경조사 일정·답례 알림 생성(sql/1050): 서비스 키로만 호출 · 멱등 · 함수가 아직 없거나 실패해도 아래 발송은 그대로 진행
    try { const due = await sb.rpc("envelope_due_notifications"); if (!due.error && typeof due.data === "number") summary.envelope = due.data; } catch (e) { /* 무시 */ }

    // 홈 캘린더 내 일정 알림 생성(sql/1116): 전날 정한 시각에 한 번, 당일에 한 번. 함수가 아직 없거나 실패해도 아래 발송은 그대로 진행
    try { const cal = await sb.rpc("ds_calendar_due_notifications"); if (!cal.error && typeof cal.data === "number") summary.calendar = cal.data; } catch (e) { /* 무시 */ }

    // Pet 투약 시각 알림 생성(sql/1120): 곧 다가오는 투약 시각인데 「먹였습니다」 기록이 없으면 한 번. 함수가 아직 없거나 실패해도 아래 발송은 그대로 진행
    try { const md = await sb.rpc("ds_pet_med_due_notifications"); if (!md.error && typeof md.data === "number") summary.petMed = md.data; } catch (e) { /* 무시 */ }

    // 사용 목표 알림 생성(sql/1060): 금요일 목표 남음 · 7일 이상 쉼. 함수가 없거나 실패해도 아래 발송은 그대로 진행
    try { const eg = await sb.rpc("engage_due_notifications"); if (!eg.error && typeof eg.data === "number") summary.engage = eg.data; } catch (e) { /* 무시 */ }
    // Everwalk 별빛 무지개·오랜만 안내 알림 생성(sql/1146): 함수가 아직 없거나 실패해도 아래 발송은 그대로 진행
    try { const ew = await sb.rpc("everwalk_due_notifications"); if (!ew.error && typeof ew.data === "number") summary.everwalk = ew.data; } catch (e) { /* 무시 */ }

    const { data: rows, error } = await sb.from((P + "notifications"))
      .select("*").or("emailed_at.is.null,pushed_at.is.null")
      .order("created_at", { ascending: false }).limit(100);
    if (error) return reply({ error: error.message });

    for (const n of rows || []) {
      // event_id 형식: service:event_key:entity
      const parts = String(n.event_id || "").split(":");
      const svc = n.svc || parts[0] || "os";
      const evt = parts[1] || "*";
      const cat = n.category || "*";
      const gate = async (ch) => {
        const r = await sb.rpc((P + "notif_channel_ok"), { p_user: n.user_id, p_service: svc, p_category: cat, p_event: evt, p_channel: ch });
        return !(r.error) ? !!r.data : false;
      };
      const patch = {};
      // 실시간 문의 답변(sql/1053)은 회원이 직접 요청한 답이라 이메일을 기본으로 보냅니다(다른 알림은 설정을 따름).
      const transactional = svc === "os" && (evt === "chat.reply" || evt === "report.error");
      if (!n.emailed_at && (transactional || (await gate("email")))) {
        try {
          if (SMTP_USER && SMTP_PASS) {
            const u = await sb.auth.admin.getUserById(n.user_id);
            /* 오류 보고 · 의견(report.error)은 최고관리자 계정 메일이 아니라 운영 문의함 hello@galog.kr 로 보냅니다(2026-11-20 대표 지시) */
            const mail = evt === "report.error" ? "hello@galog.kr" : (u && u.data && u.data.user && u.data.user.email);
            let unsub = null, skipMkt = false;
            if (MARKETING[svc + ":" + evt]) {   // 마케팅 동의(consent.marketing === true)가 있는 이용자만. 동의 없음·확인 불가면 보내지 않음
              const um = u && u.data && u.data.user && u.data.user.user_metadata;
              /* 정보통신망법 제50조: 동의 후 2년이 지나 다시 확인하지 않았으면 보내지 않음(보수적 처리) */
              const mAt = um && um.consent && Date.parse(um.consent.marketing_at || um.consent.reconsent_at || "");
              const fresh = !mAt || (Date.now() - mAt) < 730 * 864e5;
              const agreed = !!(um && um.consent && um.consent.marketing === true && fresh);
              /* 야간(오후 9시~오전 8시, 한국 시간) 광고성 메일은 별도 동의가 필요 → 보내지 않고 다음 실행(오전 8시 이후)으로 미룸 */
              const kh = (new Date().getUTCHours() + 9) % 24;
              if (agreed && (kh >= 21 || kh < 8)) { summary.mkt_night_deferred = (summary.mkt_night_deferred || 0) + 1; continue; }
              const tk = agreed ? await sb.rpc("ds_marketing_token", { p_uid: n.user_id }) : null;
              if (agreed && tk && !tk.error && tk.data) unsub = SITE + "/unsubscribe.html?u=" + encodeURIComponent(n.user_id) + "&t=" + encodeURIComponent(tk.data);
              else { skipMkt = true; summary.mkt_skipped = (summary.mkt_skipped || 0) + 1; patch.emailed_at = new Date().toISOString(); }
            }
            if (mail && !skipMkt) {
              const t = nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: true, auth: { user: SMTP_USER, pass: SMTP_PASS } });
              const m = notifMail(n, svc, unsub);
              await t.sendMail({ from: MAIL_FROM + " <" + SMTP_FROM + ">", to: mail, subject: m.subject, text: m.text, html: m.html,
                headers: unsub ? { "List-Unsubscribe": "<" + unsub + ">" } : undefined });
              patch.emailed_at = new Date().toISOString(); summary.email++;
            }
          }
        } catch (e) { summary.fail++; }
      }
      /* 푸시: 만든 지 6시간이 지난 알림은 보내지 않고 처리 완료로만 표시(쌓인 옛 알림이 한꺼번에 오지 않게 — 알림 센터에는 그대로 있음) */
      const stale = !n.pushed_at && (Date.now() - Date.parse(n.created_at || 0)) > 6 * 3600e3;
      if (stale) { patch.pushed_at = new Date().toISOString(); summary.push_stale = (summary.push_stale || 0) + 1; }
      else if (!n.pushed_at && (await gate("push"))) {
        try {
          let send = true;
          if (MARKETING[svc + ":" + evt]) {   // 광고성 푸시도 메일과 같은 기준: 마케팅 동의(2년 이내) + 야간(21~08시) 미룸
            const u = await sb.auth.admin.getUserById(n.user_id);
            const um = u && u.data && u.data.user && u.data.user.user_metadata;
            const mAt = um && um.consent && Date.parse(um.consent.marketing_at || um.consent.reconsent_at || "");
            const agreed = !!(um && um.consent && um.consent.marketing === true && (!mAt || (Date.now() - mAt) < 730 * 864e5));
            const kh = (new Date().getUTCHours() + 9) % 24;
            if (!agreed) { send = false; patch.pushed_at = new Date().toISOString(); summary.push_mkt_skipped = (summary.push_mkt_skipped || 0) + 1; }
            else if (kh >= 21 || kh < 8) { send = false; summary.push_night_deferred = (summary.push_night_deferred || 0) + 1; }
          }
          if (send && (VAPID_PRIV || APNS_P8 || FCM_SA)) {
            const { data: subs } = await sb.from((P + "push_subs")).select("*").eq("user_id", n.user_id);
            for (const s of subs || []) {
              if (String(s.endpoint).indexOf("apns:") === 0) {   /* 휴대폰 앱 알림 */
                if (!APNS_P8) { summary.apns_nokey = true; continue; }
                try {
                  const mk = !!MARKETING[svc + ":" + evt];
                  const u0 = n.url || n.href || "/";
                  const r = await apnsSend(String(s.endpoint).slice(5), { title: (mk ? "(광고) " : "") + (n.title || "가록"), body: (n.body || "") + (mk ? "\n수신 거부: 내 계정 › 알림 설정" : ""), url: /^\//.test(u0) ? u0 : "/" });
                  if (r === "ok") summary.apns_sent = (summary.apns_sent || 0) + 1;
                  else if (r === "gone") { await sb.from((P + "push_subs")).delete().eq("endpoint", s.endpoint); summary.apns_gone = (summary.apns_gone || 0) + 1; }
                  else { summary.apns_err = (summary.apns_err || 0) + 1; summary.apns_err_code = r.slice(0, 60); }
                } catch (e) { summary.apns_err = (summary.apns_err || 0) + 1; summary.apns_err_code = String((e && e.message) || e).slice(0, 80); }
                continue;
              }
              if (String(s.endpoint).indexOf("fcm:") === 0) {   /* 안드로이드 앱 알림 */
                if (!FCM_SA) { summary.fcm_nokey = true; continue; }
                try {
                  const mk = !!MARKETING[svc + ":" + evt];
                  const u0 = n.url || n.href || "/";
                  const r = await fcmSend(String(s.endpoint).slice(4), { title: (mk ? "(광고) " : "") + (n.title || "가록"), body: (n.body || "") + (mk ? "\n수신 거부: 내 계정 › 알림 설정" : ""), url: /^\//.test(u0) ? u0 : "/" });
                  if (r === "ok") summary.fcm_sent = (summary.fcm_sent || 0) + 1;
                  else if (r === "gone") { await sb.from((P + "push_subs")).delete().eq("endpoint", s.endpoint); summary.fcm_gone = (summary.fcm_gone || 0) + 1; }
                  else { summary.fcm_err = (summary.fcm_err || 0) + 1; summary.fcm_err_code = r.slice(0, 60); }
                } catch (e) { summary.fcm_err = (summary.fcm_err || 0) + 1; summary.fcm_err_code = String((e && e.message) || e).slice(0, 80); }
                continue;
              }
              if (!VAPID_PRIV) continue;
              try {
                await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, JSON.stringify(MARKETING[svc + ":" + evt] ? { title: "(광고) " + (n.title || "가록"), body: (n.body || "") + "\n수신 거부: 가록 내 계정 › 알림 설정", url: n.url || n.href || "/" } : { title: n.title || "가록", body: n.body || "", url: n.url || n.href || "/" }), { TTL: 6 * 3600 });
                summary.push_sent = (summary.push_sent || 0) + 1;
              } catch (e) {
                if (e && (e.statusCode === 404 || e.statusCode === 410)) { await sb.from((P + "push_subs")).delete().eq("endpoint", s.endpoint); summary.push_gone = (summary.push_gone || 0) + 1; }
                else { summary.push_err = (summary.push_err || 0) + 1; summary.push_err_code = String((e && e.statusCode) || (e && e.message) || "?").slice(0, 60); summary.push_err_detail = (String(s.endpoint).split("/")[2] || "?") + " " + String((e && e.body) || "").slice(0, 80); }
              }
            }
            patch.pushed_at = new Date().toISOString(); summary.push++;
          } else if (send) summary.push_nokey = true;
        } catch (e) { summary.fail++; summary.push_setup_err = String((e && e.message) || e).slice(0, 120); }
      }
      if (Object.keys(patch).length) await sb.from((P + "notifications")).update(patch).eq("id", n.id);
    }
    return reply(summary);
  } catch (e) {
    console.error('notify-run error:', (e && e.message) || e);
    return reply({ error: '알림 발송 중 오류', summary }, 500);
  }
});
