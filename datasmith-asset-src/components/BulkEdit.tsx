'use client';
// 일괄 수정 화면
//  1) 내려받기: CSV(글자 표식) + 엑셀(빨간 머리글·칸 메모·사용법 시트)
//  2) 올리기: CSV 와 엑셀 둘 다 받습니다.
//  3) 잠금/가능 표를 화면에도 그대로 보여 줍니다.
import { useState } from 'react';
import {
  buildEditCsv,
  prepareBulkEdit,
  editDifferences,
  EDIT_LIMIT,
  type EditSnapshot,
  type EditPlan,
} from '@/lib/bulkEdit';
import { buildEditXlsx, readEditXlsx } from '@/lib/editXlsx';
import { FREE_COLUMNS, LOCKED_COLUMNS } from '@/lib/editGuide';
import { currentScope, loadAssets, loadDisposals, loadTransactions, saveAssets } from '@/lib/storage';
import { cachedShareMap, loadShareMap, setShare } from '@/lib/household';

function snapshotKey() {
  return `assetly.u.${currentScope()}.bulk-edit-snapshot.v1`;
}

export default function BulkEdit() {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<EditPlan | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  function makeSnapshot(): EditSnapshot {
    const uid = currentScope();
    if (!uid) throw new Error('로그인이 필요합니다.');
    const assets = loadAssets();
    if (!assets.length) throw new Error('내려받을 자산이 없습니다.');
    const snapshot: EditSnapshot = {
      token: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      userId: uid,
      assets,
      exportedAt: new Date().toISOString(),
      share: cachedShareMap(),
    };
    window.localStorage.setItem(snapshotKey(), JSON.stringify(snapshot));
    return snapshot;
  }

  function saveFile(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function downloadCsv() {
    try {
      const snapshot = makeSnapshot();
      saveFile(
        new Blob([buildEditCsv(snapshot, loadDisposals(), loadTransactions())], { type: 'text/csv;charset=utf-8' }),
        'DATASMITH Asset_일괄수정_현재기록.csv',
      );
      setText('');
      setPlan(null);
      setDone(false);
      setMessage(
        'CSV를 생성했습니다. 머리글에 [수정금지] 가 붙은 열은 수정하지 마시길 바랍니다. 새로 내려받으면 이전 파일은 쓸 수 없습니다.',
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '파일을 만들지 못했습니다.');
    }
  }

  async function downloadXlsx() {
    if (busy) return;
    setBusy(true);
    try {
      const snapshot = makeSnapshot();
      const bytes = await buildEditXlsx(snapshot, loadDisposals(), loadTransactions());
      saveFile(
        new Blob([bytes as unknown as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        'DATASMITH Asset_일괄수정_현재기록.xlsx',
      );
      setText('');
      setPlan(null);
      setDone(false);
      setMessage(
        '엑셀을 생성했습니다. 빨간 머리글은 수정하지 마시길 바랍니다. 머리글에 마우스를 올리면 이유가 표시되고, 「사용법」 시트에 전체 표가 있습니다.',
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '엑셀 파일을 만들지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  function inspect(source: string) {
    let snapshot: EditSnapshot | null = null;
    try {
      snapshot = JSON.parse(localStorage.getItem(snapshotKey()) ?? 'null');
    } catch {
      /* 아래 검증에서 오류 처리 */
    }
    return prepareBulkEdit(source, {
      userId: currentScope() ?? '',
      assets: loadAssets(),
      disposals: loadDisposals(),
      transactions: loadTransactions(),
      snapshot,
      now: new Date().toISOString(),
    });
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDone(false);
    setPlan(null);
    setText('');
    setMessage('');
    setBusy(true);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('파일은 5MB 이하로 나눠 업로드해 주시길 바랍니다.');
      const buffer = await file.arrayBuffer();
      const isXlsx = /\.xlsx$/i.test(file.name) || new Uint8Array(buffer.slice(0, 2))[0] === 0x50;
      let source: string;
      if (isXlsx) {
        source = await readEditXlsx(buffer);
      } else {
        source = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
        if (source.includes('\u0000')) throw new Error('CSV 또는 엑셀(.xlsx) 파일을 업로드해 주시길 바랍니다.');
      }
      setText(source);
      setName(file.name);
      setPlan(inspect(source));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '파일을 읽지 못했습니다. UTF-8 CSV로 저장해 주시길 바랍니다.');
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    if (busy || done) return;
    setBusy(true);
    try {
      // 미리보기 이후의 처분 추가·동기화·삭제까지 다시 검사합니다.
      const fresh = inspect(text);
      setPlan(fresh);
      if (fresh.issues.length) {
        setMessage('등록된 정보가 바뀌었거나 오류가 있습니다. 아무것도 반영하지 않았습니다.');
        return;
      }
      if (!fresh.changes.length) {
        setMessage('변경된 값이 없습니다.');
        return;
      }
      const changes = new Map(fresh.changes.map((a) => [a.id, a]));
      if (!saveAssets(loadAssets().map((a) => changes.get(a.id) ?? a)))
        throw new Error('저장하지 못했습니다. 기기 저장 공간과 로그인 상태를 확인해 주시길 바랍니다.');
      // 단일 자산 목록 쓰기. 처분·장부는 변경하지 않습니다.
      const shares = fresh.shareChanges ?? [];
      void (async () => {
        let failed = 0;
        for (const s of shares) {
          const res = await setShare(s.assetId, { asset: s.share, fixedCost: false });
          if (!res.ok) failed += 1;
        }
        if (failed) setMessage(`자산 ${fresh.changes.length}건 반영 · 공유 ${failed}건은 계정에 저장하지 못했습니다.`);
        else void loadShareMap();
      })();
      setDone(true);
      setText('');
      setPlan(null);
      setMessage(`${fresh.changes.length}건을 기기에 반영했습니다. 계정 저장 상태는 오른쪽 하단에 잠깐 보입니다.`);
      localStorage.removeItem(snapshotKey());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '반영하지 못했습니다. 파일을 확인하고 다시 올려 주시길 바랍니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pb-8">
      <section className="card card-pad space-y-3">
        <h3 className="h-sec">1. 현재 기록 내려받기</h3>
        <p className="sub">
          계정 저장이 끝난 뒤 내려받으시길 바랍니다. 파일을 받은 기기·같은 계정에서 업로드해야 합니다.
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button className="btn-mini" type="button" onClick={() => void downloadXlsx()} disabled={busy}>
            {busy ? '생성 중…' : '엑셀 내려받기 (색·설명)'}
          </button>
          <button className="btn-mini-ghost" type="button" onClick={downloadCsv} disabled={busy}>
            CSV 내려받기
          </button>
        </div>
        <p className="sub-2 leading-4">
          엑셀은 <strong className="text-red-700">빨간 머리글</strong>이 수정 불가 항목입니다. 머리글에 마우스를 올리면 이유가
          뜨고, <strong>사용법</strong> 시트에 전체 표가 있습니다. CSV는 색을 담을 수 없어 머리글 앞에{' '}
          <span className="font-bold">[수정금지]</span> 를 붙였습니다.
        </p>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="text-[11.5px] font-bold text-[#0C1E36] underline underline-offset-2"
        >
          {showGuide ? '표 접기' : '어떤 칸을 고쳐도 되는지 보기'}
        </button>
        {showGuide ? (
          <div className="space-y-2 border-t border-slate-200 pt-2">
            <div>
              <p className="h-cap text-red-700">절대 수정 불가 항목</p>
              <ul className="mt-1 space-y-1">
                {LOCKED_COLUMNS.map((c) => (
                  <li key={c.header} className="text-[11.5px] leading-4">
                    <span className="rounded-[4px] bg-red-50 px-1 py-[1px] font-bold text-red-700">{c.header}</span>
                    <span className="ml-1 text-slate-600">{c.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="h-cap">수정 가능 항목</p>
              <ul className="mt-1 space-y-1">
                {FREE_COLUMNS.map((c) => (
                  <li key={c.header} className="text-[11.5px] leading-4">
                    <span className="rounded-[4px] bg-slate-100 px-1 py-[1px] font-bold text-slate-700">{c.header}</span>
                    <span className="ml-1 text-slate-600">{c.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
        <p className="sub-2">
          처분·거래 내역이 있거나 처분 관련 상태인 자산은 일괄 수정할 수 없습니다. 그 행 전체를 파일에서 제외해 주시길 바랍니다. 파일에서
          행을 삭제하도 실제 자산은 삭제되지 않습니다.
        </p>
      </section>

      <section className="card card-pad space-y-3">
        <h3 className="h-sec">2. 수정한 파일 업로드</h3>
        <p className="sub">
          엑셀(.xlsx)과 CSV 둘 다 됩니다. CSV로 저장할 때는 UTF-8을 선택해 주시길 바랍니다. 열 이름·순서는 변경하지 마시길 바랍니다. 한 번에{' '}
          {EDIT_LIMIT}건까지 검사합니다.
        </p>
        <label className="btn-ghost w-full">
          파일 선택
          <input
            aria-label="일괄 수정 파일"
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => void pick(e)}
            disabled={busy}
          />
        </label>
        {name ? <p className="sub-2">{name}</p> : null}
      </section>

      {plan?.issues.length ? (
        <section role="alert" className="card card-pad space-y-2 border-red-200">
          <h3 className="h-sec text-red-700">수정 불가 · 오류 {plan.issues.length}개</h3>
          <p className="sub">아무것도 반영하지 않았습니다. 모든 오류를 수정한 뒤 다시 업로드해 주시길 바랍니다.</p>
          <ul className="space-y-2">
            {plan.issues.map((i, n) => (
              <li className="text-xs text-red-700" key={n}>
                <strong>{i.row ? `엑셀 ${i.row}행` : '전체 파일'} · {i.field}</strong>
                <p>{i.message}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {plan && !plan.issues.length ? (
        <section className="card card-pad space-y-3">
          <h3 className="h-sec">3. 변경 확인</h3>
          <p className="sub">
            검사 {plan.count}건 · 실제 변경 {plan.changes.length}건
          </p>
          <p className="sub-2">
            수정한 자산만 반영합니다. 파일에 없는 자산은 그대로 두며, 처분·거래 기록은 변경하지 않습니다.
          </p>
          <ul className="space-y-2">
            {plan.changes.map((a) => {
              const before = loadAssets().find((x) => x.id === a.id);
              return (
                <li className="text-xs" key={a.id}>
                  <details>
                    <summary className="font-bold">{a.name} · 변경 내용</summary>
                    {before
                      ? editDifferences(before, a).map((d) => (
                          <p className="mt-1 break-all" key={d.field}>
                            {d.field}: {d.before || '값 없음'} → {d.after || '값 없음'}
                          </p>
                        ))
                      : null}
                  </details>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="btn-ghost w-full"
            onClick={apply}
            disabled={busy || done || !plan.changes.length}
          >
            {busy ? '확인 중…' : `${plan.changes.length}건 수정 반영`}
          </button>
        </section>
      ) : null}

      {message ? (
        <p role="status" className="card card-pad text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}
