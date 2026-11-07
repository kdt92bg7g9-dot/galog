import Link from 'next/link';

/** 등록 화면 상단쪽의 두 갈래 — 개별 등록 / 일괄 등록 */
export default function RegisterTabs({ active }: { active: 'single' | 'bulk' | 'edit' }) {
  const tabs = [
    { key: 'single' as const, href: '/assets/new/', label: '개별 등록', desc: '한 개씩' },
    { key: 'bulk' as const, href: '/assets/bulk/', label: '일괄 등록', desc: '표로 일괄' },
    { key: 'edit' as const, href: '/assets/bulk-edit/', label: '일괄 수정', desc: '기존 기록 수정' },
  ];
  return (
    <div role="tablist" aria-label="등록 방식" className="grid grid-cols-3 gap-2">
      {tabs.map((tab) => {
        const on = tab.key === active;
        return (
          <Link prefetch={false}
            key={tab.key}
            role="tab"
            aria-selected={on}
            href={tab.href}
            className={`flex min-h-[52px] flex-col items-center justify-center rounded-[10px] border text-[13px] font-bold ${
              on
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`mt-0.5 text-[11px] font-medium ${on ? 'text-blue-100' : 'text-slate-400'}`}>
              {tab.desc}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
