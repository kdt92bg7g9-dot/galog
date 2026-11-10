// DATASMITH Pet 첫 기록 안내 — 하루 1회(00:00 UTC = 09:00 KST) 실행.
//  · SQL 1071 의 datasmith_pet_nudge() 를 호출해, 가입 3일 뒤에도 Pet 기록이 없는 분께 「첫 기록」 앱 알림을 딱 1번만 넣습니다.
//  · 알림 설정에서 「목표·리마인드」를 끈 분께는 보내지 않습니다. (푸시·이메일은 기존 notify-channels 가 설정대로 처리)
//  · 필수 환경변수: SUPABASE_URL, SUPABASE_SERVICE_KEY (없으면 조용히 건너뜁니다). SQL 1071 이 없으면 오류 없이 0건으로 끝납니다.
exports.config = { schedule: "0 0 * * *" };

exports.handler = async function () {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ skipped: "SUPABASE_URL/SUPABASE_SERVICE_KEY 미설정" }) };
  const { createClient } = require("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const P = await require("./_dbnames").dbPrefix(sb);   // 이름 변경(1074) 전/후 자동 선택
  const r = await sb.rpc((P + "pet_nudge"));
  if (r.error) {
    if (/does not exist|Could not find|42883|PGRST202/i.test(String(r.error.message || r.error.code))) return { statusCode: 200, body: JSON.stringify({ sent: 0, note: "SQL 1071 미실행" }) };
    return { statusCode: 200, body: JSON.stringify({ error: r.error.message }) };
  }
  return { statusCode: 200, body: JSON.stringify({ sent: r.data || 0 }) };
};
