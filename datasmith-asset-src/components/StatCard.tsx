'use client';

type Props = {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'warn' | 'good';
};

const TONE: Record<string, string> = {
  default: 'text-slate-900',
  warn: 'text-amber-800',
  good: 'text-green-700',
};

export default function StatCard({ label, value, hint, tone = 'default' }: Props) {
  return (
    <div className="card px-3.5 py-3">
      <div className="h-cap">{label}</div>
      <div className={`num mt-1 text-[15px] font-bold tracking-[-0.02em] ${TONE[tone]}`}>{value}</div>
      {hint ? <div className="sub-2 mt-0.5">{hint}</div> : null}
    </div>
  );
}
