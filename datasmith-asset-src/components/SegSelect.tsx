'use client';

// 고를 것이 정해진 드롭다운을 한눈에 보이는 버튼 줄로 보여 줍니다(다른 서비스의 버튼 줄과 같은 모양).
// <select> 와 쓰는 법이 같습니다: value · onChange(e.target.value) · 안에 <option> 을 그대로 둡니다.
// 목록이 계속 늘어나는 것(자산 고르기·조회 월 등)은 드롭다운(<select>) 그대로 둡니다.
import { Children, isValidElement, type ChangeEvent, type ReactNode } from 'react';

type Opt = { value: string; label: ReactNode };

function collect(nodes: ReactNode, out: Opt[]) {
  Children.forEach(nodes, (c) => {
    if (!isValidElement(c)) return;
    const p = c.props as { value?: string | number; children?: ReactNode };
    if (c.type === 'option') out.push({ value: String(p.value ?? ''), label: p.children });
    else if (p.children) collect(p.children, out);
  });
}

export default function SegSelect(props: {
  value?: string | number | null;
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  children?: ReactNode;
}) {
  const opts: Opt[] = [];
  collect(props.children, opts);
  const cur = String(props.value ?? '');
  return (
    <div className="gm-chips seg-sel" role="radiogroup" aria-label={props['aria-label']}>
      {opts.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === cur}
          disabled={props.disabled}
          className={'gm-chip' + (o.value === cur ? ' on' : '')}
          onClick={() => {
            if (o.value === cur || !props.onChange) return;
            props.onChange({ target: { value: o.value }, currentTarget: { value: o.value } } as unknown as ChangeEvent<HTMLSelectElement>);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
