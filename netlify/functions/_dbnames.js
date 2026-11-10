// DB 이름 자동 선택 — 이름 변경(SQL 1074) 전/후 어느 쪽 DB 든 동작합니다.
// 새 이름(datasmith_notifications)이 있으면 datasmith_ , 없으면 옛 이름 livera_ 를 씁니다(최초 1회 확인 후 기억).
let prefix = null;
async function dbPrefix(sb) {
  if (prefix) return prefix;
  try {
    const r = await sb.from("datasmith_notifications").select("id").limit(1);
    prefix = r && r.error ? "livera_" : "datasmith_";
  } catch (e) { prefix = "livera_"; }
  return prefix;
}
module.exports = { dbPrefix };
