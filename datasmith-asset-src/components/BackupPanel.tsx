'use client';

// 백업 / 복구 / 초기화
// 이 앱은 서버가 없어서 데이터가 이 브라우저에만 있습니다.
// 그래서 "파일로 내려받기"가 유일한 안전장치입니다.
import { useEffect, useRef, useState } from 'react';
import { backupFileName, clearAllData, collectBackup, parseBackup, restoreBackup, serializeBackup } from '@/lib/backup';
import { storageUsage } from '@/lib/photos';
import { humanBytes } from '@/lib/evidence';
import { loadAssets, loadDisposals, loadTransactions } from '@/lib/storage';

export default function BackupPanel() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [usage, setUsage] = useState<{ usedMB: number; quotaMB: number } | null>(null);
  const [counts, setCounts] = useState({ assets: 0, disposals: 0, transactions: 0 });
  const [pendingText, setPendingText] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  const refresh = () => {
    setCounts({
      assets: loadAssets().length,
      disposals: loadDisposals().length,
      transactions: loadTransactions().length,
    });
    void storageUsage().then(setUsage);
  };

  useEffect(() => {
    refresh();
  }, []);

  async function onExport() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const payload = await collectBackup();
      const blob = new Blob([serializeBackup(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setMessage(
        `내려받았습니다 — 자산 ${payload.counts.assets} · 처분 ${payload.counts.disposals} · 사진 ${payload.counts.photos}장`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : '내보내지 못했습니다. 잠시 뒤 다시 눌러 주시길 바랍니다.');
    } finally {
      setBusy(false);
    }
  }

  async function onPickFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    if(file.size>25*1024*1024){setError('백업 파일은 25MB 이하만 불러올 수 있습니다.');return;}
    let text:string;try{text=await file.text();}catch{setError('파일을 읽지 못했습니다. 다시 선택해 주시길 바랍니다.');return;}
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setError(parsed.error);
      setPendingText('');
      return;
    }
    setPendingText(text);
    setMessage(
      `파일 확인 완료 — 자산 ${parsed.payload.counts.assets} · 처분 ${parsed.payload.counts.disposals} · 사진 ${parsed.payload.counts.photos}장. 아래에서 복구 방식을 선택해 주시길 바랍니다.`,
    );
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onRestore(mode: 'replace' | 'merge') {
    if (!pendingText) return;
    if(mode==='replace'&&!window.confirm('현재 기록을 백업 내용으로 교체합니다. 이 변경은 계정과 다른 기기에도 반영됩니다. 계속하시겠습니까?'))return;
    const parsed = parseBackup(pendingText);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = await restoreBackup(parsed.payload, mode);
      setMessage(
        `${mode === 'replace' ? '교체' : '합치기'} 완료 — 자산 ${r.assets} · 처분 ${r.disposals} · 거래 ${r.transactions} · 사진 ${r.photos}장` +
          (r.photoFailures > 0 ? ` (사진 ${r.photoFailures}장은 복구하지 못했습니다)` : ''),
      );
      setPendingText('');
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : '복구하지 못했습니다. 파일을 확인하고 다시 눌러 주시길 바랍니다.');
    } finally {
      setBusy(false);
    }
  }

  async function onWipe() {
    if (!confirmWipe) {
      setConfirmWipe(true);
      return;
    }
    if(!window.confirm('계정의 현재 기록을 모두 삭제합니다. 계정과 다른 기기에도 반영됩니다. 별도 백업 파일은 남습니다. 계속하시겠습니까?'))return;
    setBusy(true);setError('');
    try{await clearAllData();setConfirmWipe(false);setMessage('기록 삭제를 요청했습니다. 「계정에 저장됨」 표시를 확인해 주시길 바랍니다. 별도 백업은 남습니다.');refresh();}
    catch(e){setError(e instanceof Error?e.message:'삭제하지 못했습니다. 기록은 그대로입니다. 연결을 확인하고 다시 눌러 주시길 바랍니다.');}finally{setBusy(false);}
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">백업 · 복구</h3>
        <span className="num sub-2">
          자산 {counts.assets} · 처분 {counts.disposals}
        </span>
      </div>

      <p className="sub mt-1.5">
        변경은 계정에 자동 저장됩니다. 다만 사진과 기록은 파일로 한 번 더 백업해 두시길 바랍니다.
      </p>

      <button type="button" onClick={() => void onExport()} className="btn-primary mt-2.5 w-full" disabled={busy}>
        {busy ? '처리 중입니다.' : '파일로 내려받기 (사진 포함)'}
      </button>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={(e) => void onPickFile(e.target.files)}
        className="sr-only"
        id="backup-file"
      />
      <label
        htmlFor="backup-file"
        className="btn-ghost mt-2 flex min-h-[46px] w-full cursor-pointer items-center justify-center"
      >
        백업 파일 불러오기
      </label>

      {pendingText ? (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void onRestore('merge')}
            className="min-h-[44px] rounded-[9px] border border-slate-300 bg-white text-[12.5px] font-bold text-slate-700"
            disabled={busy}
          >
            합치기
          </button>
          <button
            type="button"
            onClick={() => void onRestore('replace')}
            className="min-h-[44px] rounded-[9px] border border-amber-300 bg-amber-50 text-[12.5px] font-bold text-amber-800"
            disabled={busy}
          >
            전부 교체
          </button>
        </div>
      ) : null}

      {message ? (
        <p role="status" className="mt-2 rounded-[8px] border border-green-200 bg-green-50 px-2.5 py-2 text-[11.5px] leading-5 text-green-800">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-2 text-[11.5px] leading-5 text-red-700">
          {error}
        </p>
      ) : null}

      <div className="mt-3 border-t border-slate-200 pt-2.5">
        <p className="sub-2">
          저장 공간 {usage ? `${usage.usedMB}MB / 약 ${usage.quotaMB}MB` : '확인 불가'} · 이 기기 기준
        </p>
        <button
          type="button"
          onClick={() => void onWipe()}
          className={`mt-2 min-h-[40px] w-full rounded-[8px] border px-3 text-[11.5px] font-bold ${
            confirmWipe ? 'border-red-400 bg-red-600 text-white' : 'border-red-200 bg-white text-red-600'
          }`}
          disabled={busy}
        >
          {confirmWipe ? '정말 전부 삭제합니다 — 한 번 더 누르시길 바랍니다' : '계정 기록 전체 삭제'}
        </button>
        <p className="sub-2 mt-1.5">
          계정과 다른 기기의 현재 기록에도 반영됩니다. 회원 탈퇴나 별도 계정 백업 삭제는 아닙니다. 먼저 파일 백업을 보관해 주시길 바랍니다.
        </p>
      </div>
    </section>
  );
}
