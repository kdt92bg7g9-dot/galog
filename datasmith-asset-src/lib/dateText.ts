// 날짜를 화면에서 읽기 간편하게 바꾸는 작은 도우미.
// 2026-11-02 → 2026년 11월 2일
// 형식이 다르면 지어내지 않고 그대로 돌려줍니다.
export function koreanDate(value: string | null | undefined): string {
  const text = (value ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return text;
  return `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일`;
}

// 화면에 보이는 날짜 글자: 2026-11-02 → 2026.11.2 (앞자리 0은 떼고, 사이 띄어쓰기와 끝의 점은 넣지 않습니다 — 2026-11-13 대표 지적: 「2026. 11. 13.」은 어색함)
export function dateText(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[1]}.${Number(m[2])}.${Number(m[3])}`;
}
