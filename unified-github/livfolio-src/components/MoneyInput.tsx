'use client';

// 금액을 치는 동안 세 자리 쉼표를 넣어 주는 입력칸.
//
//   <MoneyInput value={price} onChange={setPrice} aria-label="구매 가격" />
//
// 규칙
//   - 부모는 '숫자만 남은 글자'(예: "1550000")를 보관합니다. 저장·계산은 그대로 숫자로 바꿔 씁니다.
//   - 화면에는 "1,550,000" 으로 보입니다.
//   - 쉼표를 넣거나 삭제하도 커서가 엉뚱한 곳으로 튀지 않습니다.
//   - type="text" + inputMode="numeric" → 아이폰에서 숫자 키패드가 뜨고 쉼표를 거부하지 않습니다.
import { useLayoutEffect, useRef } from 'react';
import { caretAfterDigits, digitsBeforeCaret, formatMoney, onlyDigits } from '@/lib/moneyText';

export default function MoneyInput({
  value,
  onChange,
  className = '',
  placeholder,
  ariaLabel,
  disabled,
  maxDigits = 15,
}: {
  /** 숫자만 남은 글자 (예: "1550000") */
  value: string;
  /** 숫자만 남은 글자를 돌려줍니다 */
  onChange: (digits: string) => void;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** 너무 긴 숫자로 계산이 깨지지 않도록 자릿수를 제한합니다 */
  maxDigits?: number;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  // 다음에 그릴 때 커서를 몇 번째 숫자 뒤에 둘지 (null 이면 건드리지 않음)
  const caretPlan = useRef<{ digits: number } | null>(null);
  const shown = formatMoney(value);

  useLayoutEffect(() => {
    const el = ref.current;
    const plan = caretPlan.current;
    if (!el || !plan) return;
    caretPlan.current = null;
    const next = caretAfterDigits(el.value, plan.digits);
    el.setSelectionRange(next, next);
  });

  return (
    <input
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      disabled={disabled}
      value={shown}
      placeholder={placeholder}
      className={className}
      onChange={(e) => {
        const raw = e.target.value;
        const caret = e.target.selectionStart ?? raw.length;
        const wanted = digitsBeforeCaret(raw, caret);
        const digits = onlyDigits(raw).slice(0, maxDigits);
        // 지금 화면에 보이는 숫자보다 늘어난 만큼만 커서를 뒤로 보냅니다.
        const kept = Math.min(wanted, digits.length);
        caretPlan.current = { digits: kept };
        onChange(digits);
      }}
    />
  );
}
