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
import CloudBackupPanel from '@/components/CloudBackupPanel';
import AccountSecurityPanel from '@/components/AccountSecurityPanel';
import HouseholdPanel from '@/components/HouseholdPanel';
import AppFooter from '@/components/AppFooter';

export default function SettingsPage() {
  const [primary, setPrimary] = useState<LifestyleModeKey>('light');
  const [secondary, setSecondary] = useState<LifestyleModeKey[]>(['saver']);
  const [notifications, setNotifications] = useState(false);
  const [message, setMessage] = useState('');
  const [goalOpen, setGoalOpen] = useState(false);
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
    setMessage(ok ? '설정을 저장했습니다. 저장 상태는 오른쪽 하단에 잠깐 보입니다.' : '저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');
  }

  return (
    <main className="space-y-3">
      <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">설정</h2>


      <CloudPanel />
      <HouseholdPanel />
      <Link prefetch={false} href="/shared/" className="btn-ghost w-full">함께 보는 항목</Link>
      <AccountSecurityPanel />
      <CloudBackupPanel />
      <Link prefetch={false} href="/reports/" className="btn-ghost w-full">월별 보고서 · 장부 내려받기</Link>

      <BackupPanel />

      <section className="card card-pad">
        <h3 className="h-sec">가장 중요한 목표</h3>
        <p className="sub mt-1">
          고른 목표에 따라 점수를 주는 행동과 홈 화면에 크게 보이는 숫자가 달라집니다.
        </p>
        <div className="gm-chips" role="radiogroup" aria-label="가장 중요한 목표">
          {LIFESTYLE_MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={m.key === primary}
              title={m.name}
              className={'gm-chip' + (m.key === primary ? ' on' : '')}
              onClick={() => { setPrimary(m.key); setGoalOpen(false); }}
            >
              {m.name.split(' · ')[1] || m.name}
            </button>
          ))}
        </div>

        <div className="gm-cur">
          <b>{getMode(primary).name.split(' · ')[0]}</b>
          <button
            type="button"
            className="dsi"
            aria-label="이 목표 설명 보기"
            aria-expanded={goalOpen}
            onClick={() => setGoalOpen((v) => !v)}
          >
            i
          </button>
        </div>
        {goalOpen ? <p className="gm-tip">{preview[primary]?.goal || getMode(primary).goal}</p> : null}

        {preview[primary] ? (
          <>
            <div className="gm-stats">
              <div className="gm-stat">
                <span>현재 등급</span>
                <b>{preview[primary].rank}</b>
                <em>{preview[primary].xp.toLocaleString('ko-KR')}점</em>
              </div>
              <div className="gm-stat">
                <span>홈에 크게 보일 숫자</span>
                <b>{preview[primary].hero.value}</b>
                <em>{preview[primary].hero.label}</em>
              </div>
            </div>
            <div className="gm-earn" aria-label="점수를 주는 행동">
              {preview[primary].earnLine.split(' · ').map((x) => {
                const [k, v] = x.split(' = ');
                return (
                  <span key={x}>
                    {k}
                    {v ? <i>+{v.replace('점', '')}</i> : null}
                  </span>
                );
              })}
            </div>
          </>
        ) : null}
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

      <section className="card card-pad">
        <h3 className="h-sec">약관 · 방침</h3>
        <ul className="mt-1.5">
          <li>
            <Link prefetch={false} href="https://datasmith.co.kr/policies/privacy.html" className="stmt-row">
              <span className="stmt-label">DATASMITH 개인정보 처리방침</span>
              <span className="stmt-value text-slate-400">›</span>
            </Link>
          </li>
          <li>
            <Link prefetch={false} href="https://datasmith.co.kr/policies/terms.html" className="stmt-row">
              <span className="stmt-label">DATASMITH 이용약관</span>
              <span className="stmt-value text-slate-400">›</span>
            </Link>
          </li>
        </ul>
      </section>

      <AppFooter />
    </main>
  );
}
