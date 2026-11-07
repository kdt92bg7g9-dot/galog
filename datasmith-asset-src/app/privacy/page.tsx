import Link from 'next/link';

export const metadata = { title: 'DATASMITH 개인정보 처리방침' };

export default function PrivacyPage() {
  return (
    <main className="space-y-3">
      <div className="flex items-center gap-2">
        <Link prefetch={false} href="/settings/" aria-label="뒤로" className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600">←</Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">DATASMITH 개인정보 처리방침</h2>
      </div>
      <section className="card card-pad">
        <p className="sub">정책은 DATASMITH로 통합되었습니다. 잠시 후 이동합니다.</p>
        <p className="mt-1.5">
          <a href="https://datasmith.co.kr/policies/privacy.html" className="underline">DATASMITH 개인정보 처리방침</a>
        </p>
      </section>
      <script dangerouslySetInnerHTML={{ __html: "window.location.replace('https://datasmith.co.kr/policies/privacy.html');" }} />
    </main>
  );
}
