// 금액 입력칸에서 쓰는 글자 처리 (쉼표 넣기 / 숫자만 남기기)
//
// 왜 필요한가
//   아이폰에서 1550000 을 그대로 치면 자릿수를 세기 어렵습니다. 입력하는 동안
//   화면에는 1,550,000 처럼 보이고, 저장할 때는 숫자 1550000 만 남깁니다.
//   (type="number" 는 쉼표를 거부하므로 type="text" + inputMode="numeric" 을 씁니다)

/** 숫자만 남깁니다. "1,550,000원" → "1550000" */
export function onlyDigits(text: string | null | undefined): string {
  return (text ?? '').replace(/[^0-9]/g, '');
}

/** 숫자 글자에 세 자리 쉼표를 입력합니다. "1550000" → "1,550,000" */
export function formatMoney(digits: string | null | undefined): string {
  const raw = onlyDigits(digits).replace(/^0+(?=\d)/, '');
  if (!raw) return '';
  return raw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 커서 앞에 숫자가 몇 개 있었는지 (쉼표를 다시 넣은 뒤 커서를 되돌리기 위해) */
export function digitsBeforeCaret(text: string, caret: number): number {
  const upto = (text ?? '').slice(0, Math.max(0, caret));
  return onlyDigits(upto).length;
}

/** 쉼표가 들어간 글자에서 'n번째 숫자 바로 뒤' 위치 */
export function caretAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    if (formatted[i] >= '0' && formatted[i] <= '9') {
      seen += 1;
      if (seen === digitCount) return i + 1;
    }
  }
  return formatted.length;
}

/** 화면 글자 → 저장할 숫자. 비어 있으면 null (0으로 지어내지 않음) */
export function moneyToNumber(digits: string | null | undefined): number | null {
  const raw = onlyDigits(digits);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}
