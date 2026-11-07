import Link from 'next/link';
import AssetForm from '@/components/AssetForm';
import RegisterTabs from '@/components/RegisterTabs';
import LoadExistingPanel from '@/components/LoadExistingPanel';

export default function NewAssetPage() {
  return (
    <main className="space-y-4">
      <div className="flex items-center gap-2">
        <Link prefetch={false} href="/assets" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600">
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">자산 등록</h2>
      </div>

      <RegisterTabs active="single" />

      <LoadExistingPanel />

      <p className="rounded-[9px] bg-white p-3 text-[12px] leading-5 text-slate-500">
        이름만 입력해도 저장할 수 있습니다. 구매 정보는 나중에 추가해도 됩니다.
      </p>
      <AssetForm />
    </main>
  );
}
