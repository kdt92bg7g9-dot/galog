// DATASMITH 휴면 계정 점검 (v2.68.0) — 하루 1회 실행(GitHub Actions).
//  1) ds_dormancy_sweep: 상태 전환(사전 안내 → 휴면 → 삭제 안내) · 안내 메일 대기열 생성
//     ※ 관리자 화면에서 「사용」을 켜기 전에는 아무것도 바꾸지 않고 대상 수만 계산합니다(안전 모드).
//  2) 대기 중인 안내 메일 발송(SMTP). 발송 실패 시 다음 단계로 넘어가지 않습니다(5회까지 재시도).
//  3) 삭제 대상(삭제 안내 메일 발송 + 안내 기간 경과 + 「삭제 사용」 켬)만 영구 삭제. 1회 최대 20명.
//     저장소 파일을 모두 지운 뒤에만 계정을 지웁니다(하나라도 실패하면 그 계정은 건드리지 않음).
//  필수 환경변수: SUPABASE_URL, SUPABASE_SERVICE_KEY, SMTP_USER, SMTP_PASS (없으면 건너뜀)
exports.config = { schedule: "30 0 * * *" };

const SITE = "https://datasmith.co.kr";
const MAX_DELETE = 20;

const wrap = (title, body) =>
  '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,\'Malgun Gothic\',sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#F7F8FA;">' +
  '<div style="background:#fff;border:1px solid #E5E9F1;border-radius:12px;padding:28px;">' +
  '<p style="margin:0 0 4px;font-size:11px;letter-spacing:.2em;color:#8A94A6;">DATASMITH</p>' +
  '<h2 style="margin:0 0 16px;font-size:18px;color:#0F172A;">' + title + '</h2>' +
  '<div style="font-size:14px;line-height:1.7;color:#475569;">' + body + '</div>' +
  '<hr style="border:none;border-top:1px solid #E5E9F1;margin:24px 0 12px;" />' +
  '<p style="margin:0;font-size:11px;color:#8A94A6;">이 메일은 계정 이용 안내를 위해 자동 발송되었습니다. 문의: admin@datasmith.co.kr</p>' +
  '</div></div>';

function build(kind, due) {
  const d = String(due || "").slice(0, 10);
  const btn = '<p style="margin:20px 0"><a href="' + SITE + '/dormant.html" style="background:#2563EB;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-size:14px">계정 이용 재개하기</a></p>';
  if (kind === "notice") return {
    subject: "[DATASMITH] 장기간 미이용 안내 — " + d + " 이후 휴면 전환 예정",
    html: wrap("오랫동안 접속하지 않으셨습니다", "회원님의 DATASMITH 계정이 오랫동안 이용되지 않았습니다.<br>" + d + " 까지 로그인하시면 계정은 그대로 유지됩니다. 그때까지 이용이 없으면 계정이 <b>휴면 상태</b>로 전환되며, 휴면 중에도 저장하신 자료는 삭제되지 않고 보관됩니다.<br>이메일 본인 확인 후 언제든 다시 이용하실 수 있습니다." + btn)
  };
  if (kind === "dormant") return {
    subject: "[DATASMITH] 계정이 휴면 상태로 전환되었습니다",
    html: wrap("휴면 상태로 전환되었습니다", "장기간 이용이 없어 계정이 휴면 상태가 되었습니다. 저장하신 자료는 삭제되지 않고 보관됩니다.<br>아래 버튼에서 <b>이메일 본인 확인</b>을 하시면 바로 다시 이용할 수 있습니다.<br>휴면이 계속되면 " + d + " 이후 계정과 자료가 영구 삭제될 수 있으며, 삭제 전에 한 번 더 안내드립니다." + btn)
  };
  return {
    subject: "[DATASMITH] 계정 영구 삭제 예정 안내 — " + d,
    html: wrap("계정이 곧 삭제됩니다", "휴면 상태가 계속되어 <b>" + d + "</b> 이후 계정과 저장된 모든 자료가 영구 삭제될 예정입니다. 삭제 후에는 복구할 수 없습니다.<br>계속 이용을 원하시면 그 전에 이메일 본인 확인으로 휴면을 해제해 주시길 바랍니다." + btn)
  };
}

async function purgeStorage(sb, uid) {
  const b = await sb.storage.listBuckets();
  if (b.error) throw new Error("storage_inventory");
  for (const bucket of b.data) {
    const q = [uid]; let folders = 0;
    while (q.length) {
      if (++folders > 5000) throw new Error("storage_limit");
      const prefix = q.shift(); const files = [];
      for (let off = 0; ; off += 100) {
        const l = await sb.storage.from(bucket.id).list(prefix, { limit: 100, offset: off, sortBy: { column: "name", order: "asc" } });
        if (l.error) throw new Error("storage_list");
        for (const it of l.data) { if (it.id) files.push(prefix + "/" + it.name); else q.push(prefix + "/" + it.name); }
        if (l.data.length < 100 || off > 100000) break;
      }
      for (let i = 0; i < files.length; i += 100) {
        const r = await sb.storage.from(bucket.id).remove(files.slice(i, i + 100));
        if (r.error) throw new Error("storage_remove");
      }
    }
  }
}

exports.handler = async function () {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ skipped: "SUPABASE_URL/SUPABASE_SERVICE_KEY 미설정" }) };
  const { createClient } = require("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const sw = await sb.rpc("ds_dormancy_sweep");
  if (sw.error) return { statusCode: 200, body: JSON.stringify({ error: "sweep: " + sw.error.message }) };
  const out = { sweep: { enabled: sw.data.enabled, delete_enabled: sw.data.delete_enabled, done: sw.data.done, would: sw.data.would, no_email: sw.data.no_email }, mail: { sent: 0, failed: 0 }, deleted: 0, delete_failed: 0 };
  if (!sw.data.enabled) return { statusCode: 200, body: JSON.stringify(out) };

  // 안내 메일 발송
  const pend = await sb.rpc("ds_dormancy_mail_pending");
  const list = (pend.data || []);
  if (list.length) {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) { out.mail.skipped = "SMTP_USER/SMTP_PASS 미설정"; }
    else {
      const nodemailer = require("nodemailer");
      const tr = nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtppro.zoho.com", port: Number(process.env.SMTP_PORT || 465), secure: Number(process.env.SMTP_PORT || 465) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
      const from = '"' + (process.env.MAIL_FROM_NAME || "DATASMITH") + '" <' + process.env.SMTP_USER + ">";
      for (const m of list) {
        try { const c = build(m.kind, m.due_date); await tr.sendMail({ from, to: m.email, subject: c.subject, html: c.html }); await sb.rpc("ds_dormancy_mail_done", { p_id: m.id, p_ok: true }); out.mail.sent++; }
        catch (e) { await sb.rpc("ds_dormancy_mail_done", { p_id: m.id, p_ok: false, p_err: String(e && e.message || e) }); out.mail.failed++; }
      }
    }
  }

  // 영구 삭제(삭제 사용을 켠 경우만, 안내 메일이 실제 발송된 계정만 sweep 이 돌려줌)
  for (const t of (sw.data.delete_due || []).slice(0, MAX_DELETE)) {
    try {
      const re = await sb.rpc("ds_dormancy_sweep"); // 직전 상태 재확인: 그 사이 복귀한 계정은 목록에서 빠짐
      if (re.error || !(re.data.delete_due || []).some((x) => x.user_id === t.user_id)) continue;
      await purgeStorage(sb, t.user_id);
      const p = await sb.rpc("purge_account_services", { p_uid: t.user_id });
      if (p.error) throw new Error("purge: " + p.error.message);
      const d = await sb.auth.admin.deleteUser(t.user_id);
      if (d.error) throw new Error("deleteUser: " + d.error.message);
      out.deleted++;
    } catch (e) { out.delete_failed++; console.error("삭제 실패(계정 유지):", t.user_id, e && e.message); }
  }
  return { statusCode: 200, body: JSON.stringify(out) };
};
