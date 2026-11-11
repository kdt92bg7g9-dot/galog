import Link from 'next/link';
import { DISPOSAL_METHODS, DISPOSAL_METHOD_ORDER, DISPOSAL_REASONS } from '@/lib/disposal';

// 서버에서 그리는 안내 페이지입니다(자바스크립트 없이도 내용이 보입니다).
export const metadata = {
  title: '처분 방법 · DATASMITH Asset',
};

const FAMILY_LABEL: Record<string, string> = {
  paid: '유상 처분',
  free: '값 없이 양도',
  institution: '기관에 기부',
  reuse: '고쳐 쓰기',
  waste: '버리기',
  reverse: '되돌리기',
};

const DIRECTION: Record<string, { sign: string; label: string }> = {
  in: { sign: 'IN', label: '수입' },
  out: { sign: 'OUT', label: '지출' },
  held: { sign: 'HOLD', label: '보증금' },
  back: { sign: 'BACK', label: '환불금' },
};

export default function DisposalMethodsPage() {
  return (
    <main className="space-y-3">
      <div className="flex items-center gap-2">
        <Link prefetch={false}
          href="/disposals/"
          aria-label="뒤로"
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600"
        >
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">처분 방법</h2>
      </div>

      <section className="card card-pad">
        <h3 className="h-sec">기록 규칙</h3>
        <ul className="mt-2 space-y-1">
          <Rule sign="IN" label="수입" desc="판매금 · 양도금 · 대여료 · 보상금" />
          <Rule sign="OUT" label="지출" desc="배송비 · 수수료 · 수리비 · 폐기료" />
          <Rule sign="HOLD" label="보증금" desc="반환 예정 금액 · 차액 제외" />
          <Rule sign="BACK" label="환불금" desc="지불 금액의 반환 · 차액 제외" />
        </ul>
        <p className="sub-2 mt-2 border-t border-slate-200 pt-2">
          어떤 방법이든 마지막에 사용자가 직접 승인해야 완료됩니다.
        </p>
      </section>

      {DISPOSAL_METHOD_ORDER.map((key, i) => {
        const m = DISPOSAL_METHODS[key];
        return (
          <section key={key} className="card card-pad">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[13.5px] font-extrabold tracking-[-0.02em] text-slate-900">
                <span className="num mr-1.5 text-slate-400">{i + 1}</span>
                {m.label}
              </h3>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.07em] text-blue-600">
                {FAMILY_LABEL[m.family]}
              </span>
            </div>

            <p className="sub mt-1.5">{m.oneLiner}</p>

            <div className="mt-2.5">
              <div className="h-cap">기록하는 금액</div>
              {key === 'private_transfer' ? (
                <ul className="mt-1">
                  <li className="stmt-row">
                    <span>
                      <span className="stmt-label">무상 양도</span>
                      <span className="sub-2 mt-0.5 block">나가는 비용만 · 선택</span>
                    </span>
                    <span className="stmt-value num text-slate-400">0원</span>
                  </li>
                  <li className="stmt-row">
                    <span>
                      <span className="stmt-label">유상 양도</span>
                      <span className="sub-2 mt-0.5 block">받은 금액 필수</span>
                    </span>
                    <span className="stmt-value num text-green-700">필수</span>
                  </li>
                </ul>
              ) : (
                <ul className="mt-1">
                  {m.moneyFields.map((f) => (
                    <li key={f.key} className="stmt-row">
                      <span>
                        <span className="stmt-label">{f.label}</span>
                        <span className="sub-2 mt-0.5 block">
                          {DIRECTION[f.direction]?.label}
                          {f.required ? ' · 필수' : ' · 선택'}
                        </span>
                      </span>
                      <span className={`stmt-value num ${f.direction === 'in' ? 'text-green-700' : 'text-slate-500'}`}>
                        {DIRECTION[f.direction]?.sign}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <dl className="mt-2.5 space-y-1 border-t border-slate-200 pt-2.5">
              <Pair label="상대방" value={m.recipientLabel} />
              <Pair label="증빙" value={m.proofOptions.map((p) => p.label).join(' · ')} />
              <Pair
                label="인계"
                value={m.pickupOptions
                  .filter((p) => p.value !== 'none')
                  .map((p) => p.label)
                  .join(' · ')}
              />
            </dl>

            <p className="sub mt-2.5 rounded-[8px] bg-amber-50 px-2.5 py-2 text-amber-800">{m.cautions[0]}</p>
          </section>
        );
      })}

      <section className="card card-pad">
        <h3 className="h-sec">내보내는 이유</h3>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {DISPOSAL_REASONS.map((r) => (
            <li key={r.key} className="chip">
              {r.label}
            </li>
          ))}
        </ul>
      </section>

      <p className="sub-2 pb-2 text-center">
        세금·법적 판단(증여세·양도소득·기부금영수증 요건·반품 기한)은 DATASMITH Asset가 정하지 않습니다.
      </p>
    </main>
  );
}

function Rule({ sign, label, desc }: { sign: string; label: string; desc: string }) {
  return (
    <li className="stmt-row">
      <span>
        <span className="stmt-label">{label}</span>
        <span className="sub-2 mt-0.5 block">{desc}</span>
      </span>
      <span className="stmt-value num text-slate-400">{sign}</span>
    </li>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-[11px] text-slate-400">{label}</dt>
      <dd className="text-right text-[11.5px] font-semibold text-slate-700">{value}</dd>
    </div>
  );
}
