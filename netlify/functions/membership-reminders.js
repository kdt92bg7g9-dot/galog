// DATASMITH 플랜 만료 예정 알림 (v2.26.0) — 하루 1회(00:00 UTC = 09:00 KST) 실행.
//  · 실제 저장된 datasmith_memberships.current_period_end 기준으로 D-30/14/7/3/1/0·당일을 계산합니다.
//  · 멱등: event_id = os:expiry.d{N}:{user}:{period_end} — 같은 대상·같은 만료일엔 절대 중복 발송 안 함.
//  · 사용자가 플랜 알림을 끈 경우(datasmith_notif_channel_ok) 발송하지 않습니다.
//  · 페이지를 열 때마다 발송하는 구조가 아니며, 예약 함수가 유일한 발송 경로입니다.
//  · 필수 환경변수: SUPABASE_URL, SUPABASE_SERVICE_KEY (없으면 조용히 건너뜁니다).
exports.config = { schedule: "0 0 * * *" };

const DAYS = [30, 14, 7, 3, 1, 0];
const TITLE = {
  30: "플랜 만료 30일 전입니다. 이용 기간을 확인해 주시길 바랍니다.",
  14: "플랜 만료 14일 전입니다. 이용 기간을 확인해 주시길 바랍니다.",
  7: "플랜 만료 7일 전입니다. 이용 기간을 확인해 주시길 바랍니다.",
  3: "플랜 만료 3일 전입니다. 이용 기간을 확인해 주시길 바랍니다.",
  1: "플랜 만료 1일 전입니다. 이용 기간을 확인해 주시길 바랍니다.",
  0: "플랜이 오늘 만료됩니다. 이용 기간을 확인해 주시길 바랍니다."
};

exports.handler = async function () {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ skipped: "SUPABASE_URL/SUPABASE_SERVICE_KEY 미설정" }) };
  const { createClient } = require("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const P = await require("./_dbnames").dbPrefix(sb);   // 이름 변경(1074) 전/후 자동 선택
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const { data: rows, error } = await sb.from((P + "memberships"))
    .select("user_id,tier,status,current_period_end").neq("tier", "free").eq("status", "active").not("current_period_end", "is", null);
  if (error) return { statusCode: 200, body: JSON.stringify({ error: error.message }) };
  let sent = 0;
  for (const m of rows || []) {
    const end = new Date(m.current_period_end);
    const endDay = new Date(end); endDay.setUTCHours(0, 0, 0, 0);
    const dLeft = Math.round((endDay - today) / 86400000);
    if (DAYS.indexOf(dLeft) === -1) continue;
    const evt = "expiry.d" + dLeft;
    const gate = await sb.rpc((P + "notif_channel_ok"), { p_user: m.user_id, p_service: "os", p_category: "계정 및 멤버십", p_event: evt, p_channel: "in_app" });
    if (gate.error || !gate.data) continue;
    const dup = await sb.from((P + "notifications")).select("id").eq("event_id", "os:" + evt + ":" + m.user_id + ":" + m.current_period_end).limit(1);
    if (dup.error || (dup.data && dup.data.length)) continue;
    const ins = await sb.from((P + "notifications")).insert({
      user_id: m.user_id, svc: "os", title: TITLE[dLeft],
      body: "플랜 만료일: " + end.toISOString().slice(0, 10) + " (tier: " + m.tier + ")",
      category: "계정 및 멤버십", event_id: "os:" + evt + ":" + m.user_id + ":" + m.current_period_end, is_read: false
    });
    if (!ins.error) sent++;
  }
  return { statusCode: 200, body: JSON.stringify({ sent: sent }) };
};
