'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { LifestyleModeKey } from '@/lib/types';
import { loadPrefs, savePrefs } from '@/lib/storage';
import { LIFESTYLE_MODES, getMode } from '@/lib/lifestyle';
import { computeModeProgress } from '@/lib/modeProgress';
import { loadAssets, loadDisposals, loadMarketSamples, loadTransactions } from '@/lib/storage';
import BackupPanel from '@/components/BackupPanel';
import CloudPanel from '@/components/CloudPanel';
import ErrorLogPanel from '@/components/ErrorLogPanel';
import DeleteAccountPanel from '@/components/DeleteAccountPanel';
import CloudBackupPanel from '@/components/CloudBackupPanel';
import AccountSecurityPanel from '@/components/AccountSecurityPanel';
import HouseholdPanel from '@/components/HouseholdPanel';
import AppFooter from '@/components/AppFooter';

export default function SettingsPage() {
  const [primary, setPrimary] = useState<LifestyleModeKey>('light');
  const [secondary, setSecondary] = useState<LifestyleModeKey[]>(['saver']);
  const [notifications, setNotifications] = useState(false);
  const [message, setMessage] = useState('');
  // 목표를 고를 때 "이 모드로 변경하면 화면이 어떻게 달라지는지"를 미리 보여 줍니다.
  const [preview, setPreview] = useState<Record<string, ReturnType<typeof computeModeProgress>>>({});

  useEffect(() => {
    const p = loadPrefs();
    setPrimary(p.primaryMode);
    setSecondary(p.secondaryModes);
    setNotifications(p.notificationsEnabled);
    const data = {
      assets: loadAssets(),
      disposals: loadDisposals(),
      tx: loadTransactions(),
      market: loadMarketSamples(),
    };
    const map: Record<string, ReturnType<typeof computeModeProgress>> = {};
    for (const m of LIFESTYLE_MODES) map[m.key] = computeModeProgress(m.key, data);
    setPreview(map);
  }, []);

  function onSave() {
    const ok = savePrefs({
      primaryMode: primary,
      secondaryModes: secondary.filter((k) => k !== primary),
      notificationsEnabled: notifications,
      updatedAt: new Date().toISOString(),
    });
    setMessage(ok ? '설정을 저장했습니다. 저장 상태는 오른쪽 하단에 일시적으로 표시됩니다.' : '저장하지 못했습니다. 브라우저 저장 공간을 확인하십시오.');
  }

  return (
    <main className="space-y-3">
      <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">설정</h2>


      <CloudPanel />
      <HouseholdPanel />
      <Link href="/shared/" className="btn-ghost w-full">함께 보는 항목</Link>
      <AccountSecurityPanel />
      <CloudBackupPanel />
      <Link href="/reports/" className="btn-ghost w-full">월별 리포트 · 장부 내려받기</Link>

      <BackupPanel />

      <section className="card card-pad">
        <h3 className="h-sec">가장 중요한 목표</h3>
        <p className="sub mt-1">
          고른 목표에 따라 점수를 주는 행동과 홈 화면에 크게 보이는 숫자가 달라집니다.
        </p>
        <select
          value={primary}
          onChange={(e) => setPrimary(e.target.value as LifestyleModeKey)}
          className="mt-2.5 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[15px]"
        >
          {LIFESTYLE_MODES.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name}
            </option>
          ))}
        </select>

        {preview[primary] ? (
          <div className="mt-2.5 rounded-[9px] bg-slate-50 px-3 py-2.5">
            <p className="text-[11.5px] leading-4 text-slate-600">{preview[primary].goal}</p>
            <ul className="mt-1.5">
              <li className="flex items-baseline justify-between border-t border-slate-200 py-[5px]">
                <span className="text-[11px] text-slate-500">현재 등급</span>
                <span className="text-[11.5px] font-extrabold text-[#0C1E36]">
                  {preview[primary].rank} · {preview[primary].xp.toLocaleString('ko-KR')}점
                </span>
              </li>
              <li className="flex items-baseline justify-between border-t border-slate-200 py-[5px]">
                <span className="text-[11px] text-slate-500">홈에 크게 보일 숫자</span>
                <span className="text-[11.5px] font-bold text-slate-800">
                  {preview[primary].hero.label} · {preview[primary].hero.value}
                </span>
              </li>
              <li className="border-t border-slate-200 pt-[5px]">
                <span className="text-[11px] text-slate-500">점수를 주는 행동</span>
                <p className="mt-0.5 text-[11px] font-semibold leading-4 text-slate-800">{preview[primary].earnLine}</p>
              </li>
            </ul>
          </div>
        ) : (
          <p className="sub mt-2 rounded-[8px] bg-slate-50 px-3 py-2.5">{getMode(primary).goal}</p>
        )}
      </section>

      {message ? (
        <p role="status" className="rounded-[8px] border border-green-200 bg-green-50 px-3 py-2 text-[11.5px] text-green-800">
          {message}
        </p>
      ) : null}

      <button type="button" onClick={onSave} className="btn-primary w-full">
        설정 저장
      </button>

      <ErrorLogPanel />
      <DeleteAccountPanel />

      <Link
        href="/community/"
        className="flex min-h-[54px] items-center justify-between rounded-[12px] bg-[#0C1E36] px-4 text-white shadow-[0_3px_12px_rgba(12,30,54,0.3)]"
      >
        <span>
          <span className="block text-[13.5px] font-extrabold">커뮤니티 — 자산 상담 · 기록 공유</span>
          <span className="mt-0.5 block text-[11px] text-slate-300">자산에 대한 조언을 주고받고, 목표 기록을 공유합니다</span>
        </span>
        <span aria-hidden className="text-[15px] text-slate-400">›</span>
      </Link>

      <section className="card card-pad">
        <h3 className="h-sec">약관 · 방침</h3>
        <ul className="mt-1.5">
          <li>
            <Link href="https://livera-project.netlify.app/policies/privacy.html" className="stmt-row">
              <span className="stmt-label">LIVERA 개인정보 처리방침</span>
              <span className="stmt-value text-slate-400">›</span>
            </Link>
          </li>
          <li>
            <Link href="https://livera-project.netlify.app/policies/terms.html" className="stmt-row">
              <span className="stmt-label">LIVERA 이용약관</span>
              <span className="stmt-value text-slate-400">›</span>
            </Link>
          </li>
        </ul>
      </section>

      <AppFooter />
    </main>
  );
}
