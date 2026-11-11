'use client';

// 개별 등록 화면 본문: 「기존 항목 불러오기」를 열면 아래의 새 자산 입력 칸은 숨겨 헷갈리지 않게 합니다.
// (숨기는 것일 뿐 입력하던 내용은 AssetForm 안에 그대로 남아 있고, 닫으면 다시 보입니다.)
import { useState } from 'react';
import AssetForm from '@/components/AssetForm';
import LoadExistingPanel from '@/components/LoadExistingPanel';

export default function NewAssetBody() {
  const [loading, setLoading] = useState(false);
  return (
    <>
      <LoadExistingPanel onOpenChange={setLoading} />
      <div hidden={loading} className="space-y-4">
        <p className="rounded-[9px] bg-white p-3 text-[12px] leading-5 text-slate-500">
          이름만 입력해도 저장할 수 있습니다. 구매 정보는 나중에 추가해도 됩니다.
        </p>
        <AssetForm />
      </div>
    </>
  );
}
