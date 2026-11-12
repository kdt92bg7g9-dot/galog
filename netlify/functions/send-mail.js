// ============================================================
// netlify/functions/send-mail.js  (v64 — 수신자 분리 · ADMIN_NOTIFY_TO · replyTo)
// 주의: Netlify Functions 는 Drag & Drop 배포에 포함되지 않습니다.
//       Git 연동 배포 또는 `netlify deploy --build --prod` 로 배포해야 동작합니다.
// ------------------------------------------------------------
// 서버 측 메일 발송 (SMTP) — Gmail 앱 비밀번호 기준
// ------------------------------------------------------------
// Netlify 대시보드 → Site configuration → Environment variables:
//   SMTP_USER  = '보내는' 메일 계정 (admin@datasmith.co.kr · Zoho) — 사이트 전체 공통 1개
//                ※ 받는 사람이 아닙니다. 수신자는 요청 본문의 to_email 또는 ADMIN_NOTIFY_TO 입니다.
//   ADMIN_NOTIFY_TO = (선택) kind=admin 알림을 이 주소로 강제 (쉼표 구분). 미설정 시 클라이언트 to_email 사용
//   MAIL_FROM_NAME  = (선택) 발신자 표시 이름 (기본 DATASMITH CV)
//   SMTP_PASS  = Gmail 앱 비밀번호 (2단계 인증 후 app-passwords.google.com 에서 발급)
//   SMTP_HOST  = (기본 smtppro.zoho.com)
//   SMTP_PORT  = (선택, 기본 465)
//
// 프런트엔드(index.html)가 아래 형식으로 POST 합니다:
//   POST /.netlify/functions/send-mail
//   { "kind": "admin" | "requester", "to_email": "...", "item_title": "...", ... }
// kind=admin      → 추가 정보 요청 접수 알림을 이력서 관리자에게 발송
// kind=requester  → 추가 정보 보완 완료 알림을 열람자에게 발송
// ------------------------------------------------------------
// 의존성 설치 (로컬에서 zip 배포 시): netlify/functions 아래에서
//   npm init -y && npm install nodemailer
// Git 연동 배포 시는 package.json 의 dependencies 로 넣어주시길 바랍니다.
// ============================================================

const nodemailer = require("nodemailer");

const HOST = process.env.SMTP_HOST || "smtppro.zoho.com";
const PORT = Number(process.env.SMTP_PORT || 465);

const html = (title, body) =>
  '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;' +
  'max-width:560px;margin:0 auto;padding:32px 24px;background:#F7F8FA;">' +
  '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:28px;">' +
  '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">DATASMITH CV</p>' +
  '<h2 style="margin:0 0 16px;font-size:18px;color:#0F172A;">' + title + '</h2>' +
  '<div style="font-size:14px;line-height:1.7;color:#475569;">' + body + '</div>' +
  '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
  '<p style="margin:0;font-size:11px;color:#8A94A6;">이 메일은 DATASMITH CV 서비스에서 자동 발송되었습니다.</p>' +
  '</div></div>';

function buildMail(kind, p) {
  const item = String(p.item_title || "").trim();
  if (kind === "receipt") {
    return {
      subject: "[DATASMITH CV] 추가 정보 요청이 접수되었습니다 · " + (item || "이력서 항목"),
      html: html(
        "추가 정보 요청 접수 (Request Received)",
        "<p><b>" + esc(item || "이력서 항목") + "</b> 항목에 대한 추가 정보 요청이 정상적으로 접수되었습니다.</p>" +
        "<p>관리자가 확인 후 보완이 완료되면 다시 안내 메일을 보내드립니다.</p>"
      )
    };
  }
  if (kind === "admin") {
    return {
      subject: "[DATASMITH CV] 추가 정보 요청이 도착했습니다 · " + (item || "이력서 항목"),
      html: html(
        "추가 정보 요청 (Request Additional Information)",
        "<p><b>" + esc(item || "이력서 항목") + "</b> 항목에 대해 열람자가 추가 정보를 요청했습니다.</p>" +
        "<p><b>요청자:</b> " + esc(p.requester_email || "") + "<br/>" +
        "<b>요청 내용:</b></p><p style=\"background:#F7F8FA;border:1px solid #E5E9F1;border-radius:8px;padding:12px;white-space:pre-wrap;\">" + esc(p.message || "") + "</p>" +
        "<p>추가 정보를 보완한 뒤 관리자 콘솔 ▸ 정보 요청에서 “추가 정보 보완 완료”를 눌러 요청자에게 알림해 주시길 바랍니다.</p>"
      )
    };
  }
  return {
    subject: "[DATASMITH CV] 요청한 추가 정보 보완이 완료되었습니다 · " + (item || "이력서 항목"),
    html: html(
      "추가 정보 보완 완료 (Additional Information Provided)",
      "<p>요청하셨던 <b>" + esc(item || "이력서 항목") + "</b> 항목의 추가 정보 보완이 완료되었습니다.</p>" +
      "<p>이력서를 열람하시어 관련 사항을 확인해 주시길 바랍니다.</p>"
    )
  };
}

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

exports.handler = async (event) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: cors };

  const configured = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

  // 상태 점검 전용 (프런트의 "메일 설정 점검" 버튼이 GET 으로 호출)
  // v65: 환경 변수 존재만 보지 않고, 실제 SMTP 로그인(verify)까지 검증해서
  // "정상"이 곧 "발송 가능"을 의미하도록 바꿨습니다.
  if (event.httpMethod === "GET") {
    const info = {
      ok: configured,
      smtp: configured,
      user: process.env.SMTP_USER ? String(process.env.SMTP_USER).replace(/^(.).*(@.*)$/, "$1***$2") : null,
      admin_to: process.env.ADMIN_NOTIFY_TO ? String(process.env.ADMIN_NOTIFY_TO).split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/^(.).*(@.*)$/, "$1***$2")).join(", ") : null
    };
    if (!configured) {
      info.error = "SMTP 환경 변수(SMTP_USER·SMTP_PASS)가 설정되지 않았습니다.";
      return { statusCode: 503, headers: cors, body: JSON.stringify(info) };
    }
    try {
      const t = nodemailer.createTransport({
        host: HOST,
        port: PORT,
        secure: PORT === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });
      await t.verify();
      info.verified = true;
      return { statusCode: 200, headers: cors, body: JSON.stringify(info) };
    } catch (err) {
      console.error("send-mail verify failed:", err && (err.message || err));
      info.ok = false;
      info.verified = false;
      info.error = "SMTP 인증/연결 실패: " + (err && err.message ? err.message : "unknown");
      return { statusCode: 200, headers: cors, body: JSON.stringify(info) };
    }
  }

  if (!configured) {
    return { statusCode: 503, headers: cors, body: JSON.stringify({ error: "SMTP 환경 변수(SMTP_USER·SMTP_PASS)가 설정되지 않았습니다." }) };
  }

  try {
    const p = JSON.parse(event.body || "{}");
    if (!["admin", "requester", "receipt"].includes(String(p.kind))) return { statusCode: 400, headers: cors, body: JSON.stringify({ error: "알 수 없는 메일 종류입니다." }) };
    const kind = String(p.kind);

    // v64: 관리자 알림 수신자 결정
    //   ADMIN_NOTIFY_TO 가 설정되어 있으면 kind=admin 일 때 클라이언트가 보낸 to_email 을 무시하고
    //   서버 설정 주소로만 발송합니다(오픈 엔드포인트 악용 방지). 미설정 시 클라이언트 값 사용.
    // [RECIPIENTS] 받는 사람 = 요청자 + 이력서 주인. 숨은참조는 쓰지 않는다.
    //   이력서 주인 이메일 결정: ① ADMIN_NOTIFY_TO(수동) ② 이력서 프로필의 메일(p.owner_email) ③ SMTP_USER(최후)
    const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const reqMail = String(p.requester_email || "").trim();
    const profMail = String(p.owner_email || "").trim();
    const forceList = String(process.env.ADMIN_NOTIFY_TO || "").split(",").map((x) => x.trim()).filter(Boolean);
    const ownerMail = forceList[0] || (EM.test(profMail) ? profMail : "") || String(process.env.SMTP_USER || "").trim();

    const seen = new Set();
    const recipients = [];
    const push = (m2) => { const v = String(m2 || "").trim(); if (EM.test(v) && !seen.has(v.toLowerCase())) { recipients.push(v); seen.add(v.toLowerCase()); } };
    if (kind === "admin") push(ownerMail);
    else { push(reqMail); push(ownerMail); }
    if (!recipients.length) {
      return { statusCode: 400, headers: cors, body: JSON.stringify({ error: "수신자 이메일이 올바르지 않습니다." }) };
    }

    const mail = buildMail(kind, p);

    const transporter = nodemailer.createTransport({
      host: HOST,
      port: PORT,
      secure: PORT === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });

    // 발신자 표시 이름은 환경 변수로 바꿀 수 있고, 실제 발신 주소는 SMTP_USER(인증 계정)로 고정됩니다.
    // Gmail 은 인증 계정과 다른 주소를 From 으로 쓰는 것을 허용하지 않습니다(별칭 등록 필요).
    const fromName = process.env.MAIL_FROM_NAME || "DATASMITH CV";
    const replyTo = kind === "admin" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reqMail) ? reqMail : undefined;


    await transporter.sendMail({
      from: fromName + " <" + process.env.SMTP_USER + ">",
      to: recipients,
      replyTo,
      subject: mail.subject,
      html: mail.html
    });

    return { statusCode: 200, headers: cors, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error("send-mail error:", err && (err.stack || err.message || err));
    // v65: 실패 원인(예: 535 인증 오류)을 프런트 토스트까지 전달해서 진단이 바로 보이게 합니다.
    return { statusCode: 500, headers: cors, body: JSON.stringify({ error: "메일 발송에 실패했습니다. (" + ((err && err.message) || "SMTP 오류") + ")" }) };
  }
};
