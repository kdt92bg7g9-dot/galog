'use client';

// 날짜 입력칸: 아이폰 기본 날짜칸은 글자를 상자 위쪽에 붙여 그립니다.
// 그래서 보이는 글자는 직접 세로 가운데에 그리고, 진짜 날짜칸은 투명하게 덮어 누르면 달력이 열리게 합니다.
import type { ChangeEvent } from 'react';
import { dateText } from '@/lib/dateText';

type Props = {
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  ariaLabel?: string;
  disabled?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  className?: string;
};

export default function DateField({ value, onChange, ariaLabel, disabled, min, max, placeholder = '날짜 선택', className }: Props) {
  return (
    <span className={'date-field num ' + (disabled ? 'date-field-off ' : '') + (className ?? '')}>
      <span className={'date-field-text' + (value ? '' : ' date-field-empty')}>{value ? dateText(value) : placeholder}</span>
      <input type="date" aria-label={ariaLabel} value={value} onChange={onChange} disabled={disabled} min={min} max={max} />
    </span>
  );
}
