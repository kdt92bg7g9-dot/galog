// ============================================================
// netlify/functions/send-mail.js  (v64 — 수신자 분리 · ADMIN_NOTIFY_TO · replyTo)
// 주의: Netlify Functions 는 Drag & Drop 배포에 포함되지 않습니다.
//       Git 연동 배포 또는 `netlify deploy --build --prod` 로 배포해야 동작합니다.
// ------------------------------------------------------------
// 서버 측 메일 발송 (SMTP) — Gmail 앱 비밀번호 기준
// ------------------------------------------------------------
// Netlify 대시보드 → Site configuration → Environment variables:
//   SMTP_USER  = '보내는' Gmail 계정 (예: resume.archive.notifications@gmail.com) — 사이트 전체 공통 1개
//                ※ 받는 사람이 아닙니다. 수신자는 요청 본문의 to_email 또는 ADMIN_NOTIFY_TO 입니다.
//   ADMIN_NOTIFY_TO = (선택) kind=admin 알림을 이 주소로 강제 (쉼표 구분). 미설정 시 클라이언트 to_email 사용
//   MAIL_FROM_NAME  = (선택) 발신자 표시 이름 (기본 RÉSUMÉ ARCHIVE)
//   SMTP_PASS  = Gmail 앱 비밀번호 (2단계 인증 후 app-passwords.google.com 에서 발급)
//   SMTP_HOST  = (선택, 기본 smtp.gmail.com)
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
// Git 연동 배포 시는 package.json 의 dependencies 로 넣어주세요.
// ============================================================

const nodemailer = require("nodemailer");

const HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const PORT = Number(process.env.SMTP_PORT || 465);

const html = (title, body) =>
  '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;' +
  'max-width:560px;margin:0 auto;padding:32px 24px;background:#F7F8FA;">' +
  '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:28px;">' +
  '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">R\u00c9SUM\u00c9 ARCHIVE</p>' +
  '<h2 style="margin:0 0 16px;font-size:18px;color:#0F172A;">' + title + '</h2>' +
  '<div style="font-size:14px;line-height:1.7;color:#475569;">' + body + '</div>' +
  '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
  '<p style="margin:0;font-size:11px;color:#8A94A6;">\uc774 \uba54\uc77c\uc740 R\u00c9SUM\u00c9 ARCHIVE \uc11c\ube44\uc2a4\uc5d0\uc11c \uc790\ub3d9 \ubc1c\uc1a1\ub418\uc5c8\uc2b5\ub2c8\ub2e4.</p>' +
  '</div></div>';

function buildMail(kind, p) {
  const item = String(p.item_title || "").trim();
  if (kind === "receipt") {
    return {
      subject: "[RÉSUMÉ ARCHIVE] 추가 정보 요청이 접수되었습니다 · " + (item || "이력석 항목"),
      html: html(
        "추가 정보 요청 접수 (Request Received)",
        "<p><b>" + esc(item || "이력석 항목") + "</b> 항목에 대한 추가 정보 요청이 정상적으로 접수되었습니다.</p>" +
        "<p>관리자가 확인 후 보완이 완료되면 다시 안내 메일을 보내드립니다.</p>"
      )
    };
  }
  if (kind === "admin") {
    return {
      subject: "[R\u00c9SUM\u00c9 ARCHIVE] \ucd94\uac00 \uc815\ubcf4 \uc694\uccad\uc774 \ub3c4\ucc29\ud588\uc2b5\ub2c8\ub2e4 \u00b7 " + (item || "\uc774\ub825\uc11d \ud56d\ubaa9"),
      html: html(
        "\ucd94\uac00 \uc815\ubcf4 \uc694\uccad (Request Additional Information)",
        "<p><b>" + esc(item || "\uc774\ub825\uc11d \ud56d\ubaa9") + "</b> \ud56d\ubaa9\uc5d0 \ub300\ud574 \uc5f4\ub9bc\uc790\uac00 \ucd94\uac00 \uc815\ubcf4\ub97c \uc694\uccad\ud588\uc2b5\ub2c8\ub2e4.</p>" +
        "<p><b>\uc694\uccad\uc790:</b> " + esc(p.requester_email || "") + "<br/>" +
        "<b>\uc694\uccad \ub0b4\uc6a9:</b></p><p style=\"background:#F7F8FA;border:1px solid #E5E9F1;border-radius:8px;padding:12px;white-space:pre-wrap;\">" + esc(p.message || "") + "</p>" +
        "<p>\ucd94\uac00 \uc815\ubcf4\ub97c \ubcf4\uc644\ud55c \ub4a4 \uad00\ub9ac\uc790 \ucf58\uc1a4 \u25b8 \uc815\ubcf4 \uc694\uccad\uc5d0\uc11c \u201c\ucd94\uac00 \uc815\ubcf4 \ubcf4\uc644 \uc644\ub8cc\u201d\ub97c \ub20c\ub7ec \uc694\uccad\uc790\uc5d0\uac8c \uc54c\ub9bc\ud574 \uc8fc\uc138\uc694.</p>"
      )
    };
  }
  return {
    subject: "[R\u00c9SUM\u00c9 ARCHIVE] \uc694\uccad\ud55c \ucd94\uac00 \uc815\ubcf4 \ubcf4\uc644\uc774 \uc644\ub8cc\ub418\uc5c8\uc2b5\ub2c8\ub2e4 \u00b7 " + (item || "\uc774\ub825\uc11d \ud56d\ubaa9"),
    html: html(
      "\ucd94\uac00 \uc815\ubcf4 \ubcf4\uc644 \uc644\ub8cc (Additional Information Provided)",
      "<p>\uc694\uccad\ud558\uc168\ub358 <b>" + esc(item || "\uc774\ub825\uc11d \ud56d\ubaa9") + "</b> \ud56d\ubaa9\uc758 \ucd94\uac00 \uc815\ubcf4 \ubcf4\uc644\uc774 \uc644\ub8cc\ub418\uc5c8\uc2b5\ub2c8\ub2e4.</p>" +
      "<p>\uc774\ub825\uc11c\ub97c \ub2e4\uc2dc \uc5f4\uc5b4 \ubcf4\uc2ed\uc2dc\uc628 \ud6c4 \uad00\ub828 \uc0ac\ud56d\uc744 \ud655\uc778\ud574 \uc8fc\uc138\uc694.</p>"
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
      info.error = "SMTP \ud658\uacbd \ubcc0\uc218(SMTP_USER\u00b7SMTP_PASS)\uac00 \uc124\uc815\ub418\uc9c0 \uc54a\uc558\uc2b5\ub2c8\ub2e4.";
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
      info.error = "SMTP \uc778\uc99d/\uc5f0\uacb0 \uc2e4\ud328: " + (err && err.message ? err.message : "unknown");
      return { statusCode: 200, headers: cors, body: JSON.stringify(info) };
    }
  }

  if (!configured) {
    return { statusCode: 503, headers: cors, body: JSON.stringify({ error: "SMTP \ud658\uacbd \ubcc0\uc218(SMTP_USER\u00b7SMTP_PASS)\uac00 \uc124\uc815\ub418\uc9c0 \uc54a\uc558\uc2b5\ub2c8\ub2e4." }) };
  }

  try {
    const p = JSON.parse(event.body || "{}");
    const kind = p.kind === "requester" ? "requester" : (p.kind === "receipt" ? "receipt" : "admin");

    // v64: 관리자 알림 수신자 결정
    //   ADMIN_NOTIFY_TO 가 설정되어 있으면 kind=admin 일 때 클라이언트가 보낸 to_email 을 무시하고
    //   서버 설정 주소로만 발송합니다(오픈 엔드포인트 악용 방지). 미설정 시 클라이언트 값 사용.
    let to = String(p.to_email || "").trim();

    // [OWNER] 이력서 주인(관리자) 이메일 결정:
    //   ① ADMIN_NOTIFY_TO (수동 지정, 최우선)
    //   ② 열람 코드로 소유자 자동 조회 — SUPABASE_URL + SUPABASE_SERVICE_ROLE 필요
    //   ③ SMTP_USER (서비스 프로바이더 계정, 최후 폴백)
    let ownerMail = "";
    const forceList = String(process.env.ADMIN_NOTIFY_TO || "").split(",").map((x) => x.trim()).filter(Boolean);
    if (forceList.length) {
      ownerMail = forceList[0];
    } else if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE) {
      try {
        const lk = String(p.code || "").trim();
        const ah = { apikey: process.env.SUPABASE_SERVICE_ROLE, Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE };
        if (lk) {
          const cr = await fetch(process.env.SUPABASE_URL + "/rest/v1/access_codes?code=eq." + encodeURIComponent(lk) + "&select=owner_id", { headers: ah });
          const cj = await cr.json();
          const oid = Array.isArray(cj) && cj[0] && cj[0].owner_id;
          if (oid) {
            const ur = await fetch(process.env.SUPABASE_URL + "/auth/v1/admin/users/" + oid, { headers: ah });
            if (ur.ok) { const ud = await ur.json(); ownerMail = String((ud && ud.email) || "").trim(); }
          }
        }
      } catch (e) { console.error("owner lookup failed:", e && (e.message || e)); }
    }
    if (!ownerMail) ownerMail = String(process.env.SMTP_USER || "").trim();

    if (kind === "admin") {
      // 열람자 화면은 로그인이 없어 수신자가 비므로, 이력서 주인에게 발송한다
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) to = ownerMail;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return { statusCode: 400, headers: cors, body: JSON.stringify({ error: "\uc218\uc2e0\uc790 \uc774\uba54\uc77c\uc774 \uc62c\ubc14\ub974\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4." }) };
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
    const fromName = process.env.MAIL_FROM_NAME || "R\u00c9SUM\u00c9 ARCHIVE";
    const reqMail = String(p.requester_email || "").trim();
    const replyTo = kind === "admin" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reqMail) ? reqMail : undefined;

    // [BCC] 요청자 + 이력서 주인(관리자)에게 숨은참조 사본 발송 — 수신자 본인과 중복되는 주소는 제외
    const bccSet = [];
    const seen = new Set([String(to).toLowerCase()]);
    [reqMail, ownerMail].forEach((m) => {
      const v = String(m || "").trim();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && !seen.has(v.toLowerCase())) { bccSet.push(v); seen.add(v.toLowerCase()); }
    });
    const bccList = bccSet.length ? bccSet : undefined;

    await transporter.sendMail({
      from: fromName + " <" + process.env.SMTP_USER + ">",
      to,
      bcc: bccList,
      replyTo,
      subject: mail.subject,
      html: mail.html
    });

    return { statusCode: 200, headers: cors, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error("send-mail error:", err && (err.stack || err.message || err));
    // v65: 실패 원인(예: 535 인증 오류)을 프런트 토스트까지 전달해서 진단이 바로 보이게 합니다.
    return { statusCode: 500, headers: cors, body: JSON.stringify({ error: "\uba54\uc77c \ubc1c\uc1a1\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4. (" + ((err && err.message) || "SMTP \uc624\ub958") + ")" }) };
  }
};
