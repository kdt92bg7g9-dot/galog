import Link from 'next/link';
import RegisterTabs from '@/components/RegisterTabs';
import BulkEdit from '@/components/BulkEdit';
export default function BulkEditPage(){
 return <main className="space-y-4">
  <div className="flex items-center gap-2"><Link prefetch={false} href="/assets/" className="btn-ghost">←</Link><h2 className="text-[16px] font-extrabold">자산 일괄 수정</h2></div>
  <RegisterTabs active="edit"/>
  <BulkEdit/>
 </main>;
}
