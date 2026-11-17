'use client';

// 개인 / 공동 이름표 (작은 칩)
//   목록 카드와 '월 고정비' 줄에서, 그 항목이 나만 보는 것인지 함께 보는 것인지
//   글자를 읽기 전에 한눈에 보이도록 이름 앞에 붙입니다.
//   표시 값은 이미 저장된 공유 설정(lib/shareBadge.ts)을 그대로 씁니다.
import { shareBadge, type ShareField } from '@/lib/shareBadge';
import type { ShareScope } from '@/lib/household';

export default function ShareBadge({
  scope,
  field = 'asset',
  className = '',
}: {
  scope?: ShareScope;
  field?: ShareField;
  className?: string;
}) {
  const { shared, label, hint } = shareBadge(scope, field);

  return (
    <span
      title={hint}
      aria-label={hint}
      className={`inline-flex shrink-0 items-center rounded-[4px] px-1 py-[1px] text-[11px] font-bold uppercase tracking-[0.06em] ${className}`}
      style={shared ? { background: '#0C1E36', color: '#fff' } : { background: '#F1F3F6', color: '#69737F' }}
    >
      {label}
    </span>
  );
}
