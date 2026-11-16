// DATASMITH 알림 채널 발송기 (v2.26.0) — 15분마다 실행되는 예약 함수.
//  · 서비스 내 알림은 DB 트리거가 즉시 생성하고, 이 함수는 이메일·브라우저 푸시 채널을 담당합니다.
//  · 개인 설정(datasmith_notif_prefs)과 카탈로그(datasmith_notif_events)를 반드시 거쳐 허용된 경우만 발송.
//  · 필수 환경변수(Netlify 대시보드에 등록): SUPABASE_URL, SUPABASE_SERVICE_KEY,
//    VAPID_PRIVATE_KEY, VAPID_SUBJECT (예: mailto:admin@datasmith.co.kr)
//    SMTP_USER·SMTP_PASS 는 기존 send-mail.js와 동일 값을 재사용합니다.
//  · 환경변수가 없으면 오류를 내지 않고 조용히 건너뜁니다(스킵).
const nodemailer = require("nodemailer");

// ── 알림 메일 양식: 서비스·종류에 맞는 제목과 본문 ──
const SVC_LABEL = { asset: "Asset", pet: "Pet", cv: "CV", business: "Business", workout: "Workout", envelope: "Envelope", project: "계획서", os: "내 계정" };
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// 광고성(마케팅) 알림: 마케팅 정보 수신에 동의한 이용자에게만 이메일로 보내고, 메일에 수신 거부 링크를 넣습니다(정보통신망법 제50조).
const MARKETING = { "os:team.announced": 1, "os:engage.goal": 1, "os:engage.comeback": 1, "pet:everwalk.sky": 1, "pet:everwalk.miss": 1 };   // Everwalk 별빛 무지개·오랜만 안내(sql/1146)
const SITE = "https://datasmith.co.kr";
/* 영어판 이용자(user_metadata.lang === "en", 2026-11-16)에게는 메일 틀도 영어로. 알림 제목·본문은 서버(sql/1179)가 이미 영어로 저장합니다. */
const LANG_CACHE = new Map();
async function langOf(sb, uid) {
  if (LANG_CACHE.has(uid)) return LANG_CACHE.get(uid);
  let l = "kr";
  try { const u = await sb.auth.admin.getUserById(uid); const um = u && u.data && u.data.user && u.data.user.user_metadata; if (um && um.lang === "en") l = "en"; } catch (e) {}
  LANG_CACHE.set(uid, l); return l;
}
function notifMail(n, svc, unsub, en) {
  const label = en && svc === "os" ? "Account" : (SVC_LABEL[svc] || "DATASMITH");
  const title = String(n.title || (en ? "New notification" : "새 알림")).trim();
  const u0 = n.url || n.href;
  const lp = en ? "/en" : "";
  const link = u0 ? (/^https?:\/\//.test(u0) ? u0 : "https://datasmith.co.kr" + lp + (String(u0).startsWith("/") ? "" : "/") + u0) : "https://datasmith.co.kr" + lp + "/";
  /* 오류 보고(관리자에게 가는 보고 양식)는 알림 문구·설정 안내 없이 보고 내용만 보냅니다 */
  if (title.indexOf("[오류 보고]") === 0) {
    const rb = String(n.body || "");
    const rhtml = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:640px;margin:0 auto;padding:24px 16px;background:#F7F8FA;">' +
      '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:24px;">' +
      '<h2 style="margin:0 0 14px;font-size:17px;line-height:1.4;color:#0F172A;">' + esc(title) + '</h2>' +
      '<div style="font-size:13px;line-height:1.75;color:#334155;white-space:pre-wrap;word-break:break-all;">' + esc(rb) + '</div>' +
      '</div></div>';
    return { subject: "[DATASMITH] " + title, text: title + "\n\n" + rb, html: rhtml };
  }
  if (en) {
    const subjectE = (unsub ? "(Ad) " : "") + "[DATASMITH " + label + "] " + title;
    const unsubHtmlE = unsub ? '<p style="margin:8px 0 0;font-size:11px;line-height:1.6;color:#8A94A6;">Sent by DATASMITH (admin@datasmith.co.kr). You are receiving this promotional email because you agreed to marketing emails. To stop receiving them, select <a href="' + esc(unsub) + '" style="color:#475569;">Unsubscribe</a>.</p>' : "";
    const textE = "[DATASMITH " + label + "] " + title + "\n\n" + (n.body ? n.body + "\n\n" : "") + "Open: " + link + "\n\nYou can choose which notifications you get in Account > Notification settings." + (unsub ? "\n\nSent by DATASMITH (admin@datasmith.co.kr)\nUnsubscribe from marketing emails: " + unsub : "");
    const htmlE = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:28px 16px;background:#F7F8FA;">' +
      '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:26px;">' +
      '<p style="margin:0 0 6px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">DATASMITH ' + esc(label.toUpperCase()) + '</p>' +
      '<h2 style="margin:0 0 14px;font-size:18px;line-height:1.4;color:#0F172A;">' + esc(title) + '</h2>' +
      (n.body ? '<div style="font-size:14px;line-height:1.7;color:#475569;white-space:pre-wrap;">' + esc(n.body) + '</div>' : '') +
      '<p style="margin:22px 0 0;"><a href="' + esc(link) + '" style="display:inline-block;padding:11px 20px;border-radius:10px;background:#0F172A;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">View now</a></p>' +
      '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
      '<p style="margin:0;font-size:11px;line-height:1.6;color:#8A94A6;">To get only the notifications you want, turn them on or off by service and type in Account &gt; Notification settings.</p>' + unsubHtmlE +
      '</div></div>';
    return { subject: subjectE, text: textE, html: htmlE };
  }
  const subject = (unsub ? "(광고) " : "") + "[DATASMITH " + label + "] " + title;
  const unsubText = unsub ? "\n\n보낸 곳: DATASMITH (admin@datasmith.co.kr)\n마케팅 정보 수신 거부: " + unsub : "";
  const unsubHtml = unsub ? '<p style="margin:8px 0 0;font-size:11px;line-height:1.6;color:#8A94A6;">보낸 곳: DATASMITH (admin@datasmith.co.kr). 이 메일은 마케팅 정보 수신에 동의하신 분께 보내는 광고성 정보입니다. 더 받고 싶지 않으면 <a href="' + esc(unsub) + '" style="color:#475569;">수신 거부</a>를 눌러 주시길 바랍니다.</p>' : "";
  const text = "[DATASMITH " + label + "] " + title + "\n\n" + (n.body ? n.body + "\n\n" : "") + "바로 가기: " + link + "\n\n알림 종류는 내 계정 ▸ 알림 설정에서 바꿀 수 있습니다." + unsubText;
  const html = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:28px 16px;background:#F7F8FA;">' +
    '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:26px;">' +
    '<p style="margin:0 0 6px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">DATASMITH ' + esc(label.toUpperCase()) + '</p>' +
    '<h2 style="margin:0 0 14px;font-size:18px;line-height:1.4;color:#0F172A;">' + esc(title) + '</h2>' +
    (n.body ? '<div style="font-size:14px;line-height:1.7;color:#475569;white-space:pre-wrap;">' + esc(n.body) + '</div>' : '') +
    '<p style="margin:22px 0 0;"><a href="' + esc(link) + '" style="display:inline-block;padding:11px 20px;border-radius:10px;background:#0F172A;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">바로 확인하기</a></p>' +
    '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
    '<p style="margin:0;font-size:11px;line-height:1.6;color:#8A94A6;">받고 싶은 알림만 골라 받으려면 내 계정 ▸ 알림 설정에서 서비스·종류별로 켜고 끌 수 있습니다.</p>' + unsubHtml +
    '</div></div>';
  return { subject, text, html };
}

exports.config = { schedule: "*/15 * * * *" };

exports.handler = async function () {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ skipped: "SUPABASE_URL/SUPABASE_SERVICE_KEY 미설정" }) };
  const { createClient } = require("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const P = await require("./_dbnames").dbPrefix(sb);   // 이름 변경(1074) 전/후 자동 선택
  const summary = { email: 0, push: 0, fail: 0 };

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
  if (error) return { statusCode: 200, body: JSON.stringify({ error: error.message }) };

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
        if (process.env.SMTP_USER && process.env.SMTP_PASS) {
          const u = await sb.auth.admin.getUserById(n.user_id);
          const mail = u && u.data && u.data.user && u.data.user.email;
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
            const t = nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtppro.zoho.com", port: Number(process.env.SMTP_PORT || 465), secure: true, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
            const m = notifMail(n, svc, unsub, (await langOf(sb, n.user_id)) === "en");
            await t.sendMail({ from: (process.env.MAIL_FROM_NAME || "DATASMITH") + " <" + process.env.SMTP_USER + ">", to: mail, subject: m.subject, text: m.text, html: m.html,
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
        if (send && process.env.VAPID_PRIVATE_KEY) {
          const webpush = require("web-push");
          /* 공개 키는 화면(datasmith-webpush.js)과 같은 값이어야 합니다. 비밀값이 비어 있으면 화면의 공개 키를 씀. 연락처는 mailto: 또는 https: 형식이어야 합니다 */
          const pub = (process.env.VAPID_PUBLIC_KEY || "").trim() || "BHB0raJJKss_mwywRSTJrTFRQUX_LY1vbKGlwRgOoPavLgAm6JIw__MIF3Ttb-YVkwAEBJIfNkis9u8xOxWY5J4";
          let subj = (process.env.VAPID_SUBJECT || "").trim() || "mailto:admin@datasmith.co.kr";
          if (!/^(mailto:|https:)/.test(subj)) subj = subj.includes("@") ? "mailto:" + subj : "mailto:admin@datasmith.co.kr";
          webpush.setVapidDetails(subj, pub, process.env.VAPID_PRIVATE_KEY.trim());
          const { data: subs } = await sb.from((P + "push_subs")).select("*").eq("user_id", n.user_id);
          for (const s of subs || []) {
            try {
              await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, JSON.stringify(MARKETING[svc + ":" + evt] ? ((await langOf(sb, n.user_id)) === "en" ? { title: "(Ad) " + (n.title || "DATASMITH"), body: (n.body || "") + "\nUnsubscribe: DATASMITH Account > Notification settings", url: n.url || n.href || "/" } : { title: "(광고) " + (n.title || "DATASMITH"), body: (n.body || "") + "\n수신 거부: DATASMITH 내 계정 › 알림 설정", url: n.url || n.href || "/" }) : { title: n.title || "DATASMITH", body: n.body || "", url: n.url || n.href || "/" }), { TTL: 6 * 3600 });
              summary.push_sent = (summary.push_sent || 0) + 1;
            } catch (e) {
              if (e && (e.statusCode === 404 || e.statusCode === 410)) { await sb.from((P + "push_subs")).delete().eq("endpoint", s.endpoint); summary.push_gone = (summary.push_gone || 0) + 1; }
              else { summary.push_err = (summary.push_err || 0) + 1; summary.push_err_code = String((e && e.statusCode) || (e && e.message) || "?").slice(0, 60); summary.push_err_detail = (String(s.endpoint).split("/")[2] || "?") + " " + String((e && e.body) || "").slice(0, 80); }
            }
          }
          patch.pushed_at = new Date().toISOString(); summary.push++;
        } else if (send && !process.env.VAPID_PRIVATE_KEY) summary.push_nokey = true;
      } catch (e) { summary.fail++; summary.push_setup_err = String((e && e.message) || e).slice(0, 120); }
    }
    if (Object.keys(patch).length) await sb.from((P + "notifications")).update(patch).eq("id", n.id);
  }
  return { statusCode: 200, body: JSON.stringify(summary) };
};
