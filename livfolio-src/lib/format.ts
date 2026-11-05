// 원화 금액·날짜 표시를 안전하게 처리하는 도우미 함수 모음

export function formatKrw(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return '-';
  return `${n.toLocaleString('ko-KR')}원`;
}

/** 손익처럼 부호가 중요한 금액: +1,000원 / -1,000원 / 0원 */
export function formatSignedKrw(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return '-';
  if (n === 0) return '0원';
  const sign = n > 0 ? '+' : '-';
  return `${sign}${Math.abs(n).toLocaleString('ko-KR')}원`;
}

export function formatKrwShort(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return '-';
  if (Math.abs(n) >= 100000000) return `${(n / 100000000).toFixed(1)}억원`;
  if (Math.abs(n) >= 10000) return `${Math.round(n / 10000).toLocaleString('ko-KR')}만원`;
  return `${n.toLocaleString('ko-KR')}원`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return '-';
  return `${m[1]}.${m[2]}.${m[3]}`;
}

export function daysSince(value: string | null | undefined, now: Date = new Date()): number | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return Math.round((today.getTime() - d.getTime()) / 86400000);
}
