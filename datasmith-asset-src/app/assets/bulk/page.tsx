import Link from 'next/link';
import BulkImport from '@/components/BulkImport';
import RegisterTabs from '@/components/RegisterTabs';

export default function BulkAssetPage() {
  return (
    <main className="space-y-4">
      <div className="flex items-center gap-2">
        <Link prefetch={false} href="/assets" className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600">
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">자산 등록</h2>
      </div>

      <RegisterTabs active="bulk" />

      <BulkImport />
    </main>
  );
}
