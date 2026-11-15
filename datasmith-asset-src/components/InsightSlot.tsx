'use client';
// 기록 조합 분석 자리(2026-11-16 대표 지시): 화면이 다 그려진 뒤에만 빈 자리를 만들고, /asset-insight.js 가 채웁니다(서버 그림과 어긋나지 않게).
import { useEffect, useState } from 'react';

export default function InsightSlot({ svc }: { svc: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(true); }, []);
  if (!on) return null;
  return <section className="card card-pad" data-ds-ins={svc} suppressHydrationWarning />;
}
