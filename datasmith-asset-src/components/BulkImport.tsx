'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BULK_COLUMNS,
  MAX_BULK_ROWS,
  buildAiPrompt,
  buildTemplateCsv,
  duplicateKey,
  normalizeAiJson,
  prepareBulkImport,
  type BulkIssue,
  type BulkRow,
} from '@/lib/bulkImport';
import { awardXp } from '@/lib/gamification';
import { currentScope, loadAssets, loadWorkspace, loadXp, newId, saveAssets, saveXp } from '@/lib/storage';
import { CATEGORY_META, normalizeCategory } from '@/lib/categories';
import { readReceiptFromImage, shrinkImageForOcr } from '@/lib/receiptOcr';
import type { Asset, AssetCategoryKey } from '@/lib/types';
import { formatKrw } from '@/lib/format';
import { setShare } from '@/lib/household';

const TEMPLATE_NAME = 'DATASMITH Asset_일괄등록_양식.csv';

/** 사진에서 읽은 값 — 등록하기 전에 사용자가 확인합니다. */
type QuickDraft = {
  name: string;
  price: string;
  date: string;
  categoryKey: AssetCategoryKey;
  vendor: string;
  brand: string;
  model: string;
};

const reasonLabel: Record<BulkIssue['reason'], string> = {
  missing: '비어 있음',
  invalid: '형식 오류',
  duplicate: '중복',
  header: '머리글 없음',
  limit: '행 수 초과',
};

export default function BulkImport() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // 사진으로 빠르게 등록 — 사진 한 장을 읽어 확인 뒤 바로 저장합니다. 여러 장을 반복하면 일괄 등록이 됩니다.
  const [quickDraft, setQuickDraft] = useState<QuickDraft | null>(null);
  const [quickCount, setQuickCount] = useState(0);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [photoNote, setPhotoNote] = useState('');
  const quickRef = useRef<HTMLInputElement>(null);

  async function onQuickPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || photoBusy) return;
    setPhotoBusy(true);
    setPhotoProgress(0);
    setPhotoNote('사진을 준비하는 중입니다.');
    setQuickDraft(null);
    try {
      const dataUrl = await shrinkImageForOcr(file);
      setPhotoNote('글자를 읽는 중입니다. 사진에 따라 30초 정도 걸릴 수 있습니다.');
      const { fields } = await readReceiptFromImage(dataUrl, (ratio) => setPhotoProgress(ratio));
      if (!fields.name) {
        setPhotoNote('사진에서 읽을 수 있는 값이 없습니다. 직접 입력하십시오.');
        return;
      }
      setQuickDraft({
        name: fields.name,
        price: fields.price != null ? String(fields.price) : '',
        date: fields.date ?? '',
        categoryKey: normalizeCategory(fields.category ?? 'other'),
        vendor: fields.vendor ?? '',
        brand: fields.brand ?? '',
        model: fields.model ?? '',
      });
      setPhotoNote('사진에서 읽은 값입니다. 확인하고 등록하십시오.');
    } catch {
      setPhotoNote('글자를 읽지 못했습니다. 사진을 다시 고르거나 아래 표로 입력하십시오.');
    } finally {
      setPhotoBusy(false);
    }
  }

  function saveQuick() {
    if (!quickDraft || !quickDraft.name.trim()) return;
    const now = new Date().toISOString();
    const priceNum = quickDraft.price.trim() === '' ? null : Number(quickDraft.price.replace(/,/g, ''));
    const record: Asset = {
      id: newId('asset'),
      workspaceId: loadWorkspace().id,
      name: quickDraft.name.trim(),
      category: quickDraft.categoryKey,
      quantity: 1,
      status: 'in_use',
      isPackage: false,
      purchaseDate: quickDraft.date || undefined,
      purchasePrice:
        priceNum !== null && Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : undefined,
      purchaseVendor: quickDraft.vendor || undefined,
      brand: quickDraft.brand || undefined,
      model: quickDraft.model || undefined,
      createdAt: now,
      updatedAt: now,
      createdBy: currentScope() ?? '',
      updatedBy: currentScope() ?? '',
    };
    if (!saveAssets([record, ...loadAssets()])) {
      setPhotoNote('저장하지 못했습니다. 아이폰 사파리 저장 공간이 가득 찼을 수 있습니다.');
      return;
    }
    const ledger = awardXp(loadXp(), {
      workspaceId: record.workspaceId,
      reason: 'asset_created',
      subjectId: record.id,
      now: record.createdAt,
    }).ledger;
    saveXp(ledger);
    setQuickCount((c) => c + 1);
    setQuickDraft(null);
    setPhotoNote(`${record.name} 등록했습니다. 다음 사진을 계속 읽을 수 있습니다.`);
  }

  const result = useMemo(() => {
    if (!text.trim()) return null;
    return prepareBulkImport(normalizeAiJson(text), {
      workspaceId: loadWorkspace().id,
      userId: currentScope() ?? '',
      now: new Date().toISOString(),
      existingKeys: loadAssets().map((a) => duplicateKey(a)),
      allowDuplicate,
    });
  }, [text, allowDuplicate]);

  const blocked = Boolean(result && (result.fatal || result.issues.length > 0));
  const visibleIssues = result ? (showAll ? result.issues : result.issues.slice(0, 15)) : [];

  function downloadTemplate() {
    const blob = new Blob([buildTemplateCsv()], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = TEMPLATE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /** 기존 자료를 AI로 정리할 때 쓰는 지시문을 복사합니다. */
  async function copyAiPrompt() {
    try {
      await navigator.clipboard.writeText(buildAiPrompt());
      setFailed(false);
      setMessage('AI 데이터 변환 지시문을 복사했습니다. 기존 자료와 함께 AI에 전달하고, 돌아온 JSON을 아래 표 입력 칸에 붙여넣으십시오. 붙여넣은 데이터는 미리보기에서 검증한 뒤에만 저장됩니다.');
    } catch {
      setFailed(true);
      setMessage('복사하지 못했습니다. 브라우저 클립보드 설정을 확인하십시오.');
    }
  }

  async function onPickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage('');
    setFailed(false);
    setShowAll(false);
    try {
      const buffer = await file.arrayBuffer();
      let decoded = new TextDecoder('utf-8').decode(buffer);
      // 엑셀에서 저장한 파일은 글자가 깨질 수 있어, 깨지면 한국어 방식(euc-kr)으로 다시 읽습니다.
      if (decoded.includes('\uFFFD')) {
        try {
          decoded = new TextDecoder('euc-kr').decode(buffer);
        } catch {
          // 다시 읽지 못하면 처음 읽은 그대로 씁니다.
        }
      }
      setText(decoded);
      setFileName(file.name);
    } catch {
      setFailed(true);
      setMessage('파일을 읽지 못했습니다. CSV 형식으로 저장했는지 확인하십시오.');
    }
  }

  async function onImport() {
    if (!result || blocked) return;
    const targets = result.rows.map((row) => row.asset).filter((a): a is NonNullable<typeof a> => a !== null);
    if (targets.length === 0) {
      setFailed(true);
      setMessage('등록할 수 있는 줄이 없습니다.');
      return;
    }

    if (!saveAssets([...targets, ...loadAssets()])) {
      setFailed(true);
      setMessage('저장하지 못했습니다. 아이폰 사파리 저장 공간이 가득 찼을 수 있습니다.');
      return;
    }

    // 경험치는 자산 1건마다 한 번만 지급합니다(같은 자산 번호로 중복 지급되지 않음).
    const workspaceId = loadWorkspace().id;
    let ledger = loadXp();
    for (const asset of targets) {
      ledger = awardXp(ledger, {
        workspaceId,
        reason: 'asset_created',
        subjectId: asset.id,
        now: asset.createdAt,
      }).ledger;
    }
    saveXp(ledger);

    // 공유 칸이 1인 줄만 함께 보기(공동)로 설정합니다. 실패해도 등록은 유지하고 따로 알려 줍니다.
    const shareTargets = result.rows.filter((row) => row.asset && row.share).map((row) => row.asset!);
    let shareFailed = 0;
    for (const asset of shareTargets) {
      const res = await setShare(asset.id, { asset: true, fixedCost: asset.category === 'loan' || asset.category === 'fixedcost' || asset.category === 'subscription' });
      if (!res.ok) shareFailed += 1;
    }

    setFailed(false);
    setMessage(
      `${targets.length}건을 등록했습니다.` +
        (shareTargets.length ? ` 함께 보기 ${shareTargets.length - shareFailed}건 설정.` : '') +
        (shareFailed ? ` 공유 설정 ${shareFailed}건은 계정에 저장하지 못했습니다(로그인·연결 확인 필요).` : '') +
        ' 계정 저장 상태는 오른쪽 하단에 일시적으로 표시됩니다.',
    );
    setText('');
    setFileName('');
    router.push('/assets/');
  }

  return (
    <div className="space-y-4 pb-8">
      {/* 1단계 — 양식 내려받기 */}
      <section className="card card-pad">
        <h3 className="h-sec">1. 양식 내려받기</h3>
        <p className="sub mt-1">
          엑셀이나 아이폰 &lsquo;Numbers&rsquo;에서 열 수 있는 표 파일입니다. 한 번 받아 두고 계속 쓰시면 됩니다.
        </p>
        <button
          type="button"
          onClick={downloadTemplate}
          className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-[9px] border border-blue-700 bg-white text-[13.5px] font-bold text-blue-700"
        >
          {TEMPLATE_NAME} 내려받기
        </button>

        <button
          type="button"
          onClick={copyAiPrompt}
          className="mt-2 flex min-h-[46px] w-full items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13px] font-semibold text-slate-700"
        >
          AI 데이터 변환 지시문 복사
        </button>
        <p className="mt-2 text-[11.5px] leading-5 text-slate-500">
          기존에 관리하던 엑셀·CSV·문서 자료를 AI에 전달해 위 지시문과 함께 정리하면, 돌아온 JSON을 아래 표 입력 칸에 그대로
          붙여넣어 등록할 수 있습니다. AI가 임의로 만든 값은 저장되지 않고, 검증 결과가 미리보기로 표시됩니다.
        </p>

        <div className="mt-3 rounded-[9px] bg-slate-50 p-2.5">
          <p className="text-[11.5px] font-bold text-slate-700">필수 입력 항목</p>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-600">
            {BULK_COLUMNS.filter((c) => c.required)
              .map((c) => c.header)
              .join(' · ')}
          </p>
          <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">
            이 칸이 비었거나 잘못되면 <span className="font-semibold text-slate-700">아무것도 저장되지 않고</span>, 어느 줄
            어느 칸이 왜 잘못됐는지 안내합니다. 값을 대신 입력하지 않습니다.
          </p>
        </div>

        <details className="mt-3">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-slate-600">각 칸에 무엇을 적나요?</summary>
          <ul className="mt-2 space-y-1.5">
            {BULK_COLUMNS.map((column) => (
              <li key={column.key} className="text-[12px] leading-5 text-slate-500">
                <span className="font-semibold text-slate-700">
                  {column.header}
                  {column.required ? ' *' : ''}
                </span>{' '}
                — {column.help}
              </li>
            ))}
          </ul>
        </details>
      </section>

      {/* 2단계 — 표 채우기 안내 */}
      <section className="card card-pad">
        <h3 className="h-sec">2. 표 입력</h3>
        <ol className="mt-1 space-y-1 text-[12.5px] leading-5 text-slate-600">
          <li>① 내려받은 파일을 엑셀·Numbers로 엽니다.</li>
          <li>② 예시 두 줄은 삭제하고, 보유 자산을 한 줄에 하나씩 입력합니다.</li>
          <li>③ 파일을 &lsquo;CSV&rsquo; 형식 그대로 저장합니다.</li>
        </ol>
      </section>

      {/* 사진으로 빠르게 등록 — 표 없이 사진 한 장씩 등록합니다 */}
      <section className="card card-pad">
        <h3 className="h-sec">사진으로 빠르게 등록</h3>
        <p className="sub mt-1">
          구매 내역·영수증·상품 화면 사진 한 장을 읽어 바로 등록합니다. 사진을 여러 장 반복해서 읽히면 일괄 등록이
          됩니다. 사진은 이 기기 안에서만 읽으며 어디에도 저장하지 않습니다.
        </p>
        <input ref={quickRef} type="file" accept="image/*" className="hidden" onChange={onQuickPhoto} />
        <button
          type="button"
          onClick={() => quickRef.current?.click()}
          disabled={photoBusy}
          className="mt-2 flex min-h-[46px] w-full items-center justify-center rounded-[9px] border border-blue-700 bg-white text-[13.5px] font-bold text-blue-700 disabled:opacity-60"
        >
          {photoBusy ? `글자를 읽는 중… ${Math.round(photoProgress * 100)}%` : '사진 업로드'}
        </button>
        {photoNote ? <p className="sub-2 mt-2">{photoNote}</p> : null}
        {quickCount > 0 && !quickDraft ? (
          <p className="sub-2 mt-1">사진으로 {quickCount}건을 등록했습니다.</p>
        ) : null}
        {quickDraft ? (
          <div className="mt-2 space-y-2 rounded-[9px] border border-slate-200 p-2.5">
            <p className="text-[12.5px] font-bold text-slate-900">{quickDraft.name}</p>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px] text-slate-600">
              <div>
                <dt className="inline text-slate-400">분류 </dt>
                <dd className="inline">{CATEGORY_META[quickDraft.categoryKey].label}</dd>
              </div>
              <div>
                <dt className="inline text-slate-400">구매일 </dt>
                <dd className="inline num">{quickDraft.date || '—'}</dd>
              </div>
              <div>
                <dt className="inline text-slate-400">구매 가격 </dt>
                <dd className="inline num">
                  {quickDraft.price ? formatKrw(Number(quickDraft.price.replace(/,/g, ''))) : '—'}
                </dd>
              </div>
              <div>
                <dt className="inline text-slate-400">구매처 </dt>
                <dd className="inline">{quickDraft.vendor || '—'}</dd>
              </div>
              <div>
                <dt className="inline text-slate-400">브랜드 </dt>
                <dd className="inline">{quickDraft.brand || '—'}</dd>
              </div>
              <div>
                <dt className="inline text-slate-400">모델명 </dt>
                <dd className="inline">{quickDraft.model || '—'}</dd>
              </div>
            </dl>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setQuickDraft(null);
                  setPhotoNote('등록하지 않고 버렸습니다. 다음 사진을 고르십시오.');
                }}
                className="btn-ghost flex-1 text-[12.5px]"
              >
                버리기
              </button>
              <button type="button" onClick={saveQuick} className="btn-primary flex-1 text-[12.5px]">
                등록
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* 3단계 — 파일 업로드 */}
      <section className="card card-pad">
        <h3 className="h-sec">3. 파일 업로드</h3>
        <label className="mt-2 flex min-h-[48px] cursor-pointer items-center justify-center rounded-[9px] border border-dashed border-slate-300 bg-slate-50 text-[13px] font-semibold text-slate-700">
          CSV 파일 선택
          <input type="file" accept=".csv,text/csv,text/plain" onChange={onPickFile} className="sr-only" />
        </label>
        {fileName ? <p className="mt-2 text-[12px] text-slate-500">선택한 파일: {fileName}</p> : null}
        <details className="mt-3">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-slate-600">
            파일 없이 표를 붙여넣고 싶어요
          </summary>
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setFileName('');
              setShowAll(false);
            }}
            rows={6}
            aria-label="표 붙여넣기"
            placeholder={'자산이름\t카테고리\t수량\t상태\n아이폰 16 프로\t전자기기\t1\t사용 중'}
            className="mt-2 w-full rounded-[9px] border border-slate-300 p-2.5 text-[12.5px] leading-5 outline-none focus:border-blue-500"
          />
          <p className="mt-1 text-[11.5px] text-slate-400">엑셀에서 표를 복사해 그대로 붙여입력해도 됩니다.</p>
        </details>
      </section>

      {/* 전체 파일를 읽을 수 없을 때 */}
      {result?.fatal ? (
        <p
          role="alert"
          className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3 text-[12.5px] leading-5 text-red-700"
        >
          {result.fatal}
        </p>
      ) : null}

      {/* 오류 상세 — 한 칸씩 전부 보여 줍니다 */}
      {result && !result.fatal && result.issues.length > 0 ? (
        <section className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3.5" role="alert">
          <p className="text-[13px] font-bold text-red-700">
            등록하지 못했습니다 · 수정할 곳 {result.issues.length}개
          </p>
          <p className="mt-1 text-[11.5px] leading-5 text-red-700">
            한 줄이라도 문제가 있으면 <span className="font-bold">전부 저장하지 않습니다.</span> 아래 내용을 수정한 뒤 파일을
            다시 업로드하십시오. 기존에 등록된 자산은 그대로 있습니다.
          </p>

          <ul className="mt-2.5 space-y-2">
            {visibleIssues.map((issue, index) => (
              <li
                key={`${issue.rowNumber}-${issue.field}-${index}`}
                className="rounded-[8px] border border-red-200 bg-white px-2.5 py-2"
              >
                <p className="text-[11px] font-bold text-red-700">
                  {issue.rowNumber === 0 ? '전체 파일' : `${issue.rowNumber}번째 줄`}
                  <span className="ml-1 font-semibold text-slate-500">
                    · {issue.field}
                    {issue.column ? ` (${issue.column})` : ''} · {reasonLabel[issue.reason]}
                  </span>
                </p>
                <p className="mt-0.5 text-[12px] leading-5 text-slate-700">{issue.message}</p>
                {issue.reason !== 'missing' && issue.reason !== 'header' && issue.rawValue ? (
                  <p className="mt-0.5 break-all text-[11px] text-slate-400">적은 값: “{issue.rawValue}”</p>
                ) : null}
              </li>
            ))}
          </ul>

          {result.issues.length > visibleIssues.length ? (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-2 min-h-[36px] w-full rounded-[8px] border border-red-200 bg-white text-[12px] font-bold text-red-700"
            >
              나머지 {result.issues.length - visibleIssues.length}개 더 보기
            </button>
          ) : null}
        </section>
      ) : null}

      {/* 문제 없음 — 미리보기 + 등록 */}
      {result && !result.fatal && result.issues.length === 0 ? (
        <section className="card card-pad">
          <h3 className="h-sec">4. 확인하고 등록</h3>
          <p className="mt-1 text-[12.5px] text-slate-600">
            모두 <span className="font-bold text-slate-900">{result.summary.total}건</span> · 문제 없음{' '}
            <span className="font-bold text-green-700">{result.summary.ok}건</span>
          </p>

          <div className="mt-3 -mx-1 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-[11.5px]">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="border-b border-slate-200 px-1.5 py-1.5 font-semibold">#</th>
                  <th className="border-b border-slate-200 px-1.5 py-1.5 font-semibold">자산이름</th>
                  <th className="border-b border-slate-200 px-1.5 py-1.5 font-semibold">카테고리</th>
                  <th className="border-b border-slate-200 px-1.5 py-1.5 font-semibold">구매일</th>
                  <th className="border-b border-slate-200 px-1.5 py-1.5 text-right font-semibold">구매가격</th>
                  <th className="border-b border-slate-200 px-1.5 py-1.5 font-semibold">수량</th>
                  <th className="border-b border-slate-200 px-1.5 py-1.5 font-semibold">상태</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <PreviewRow key={row.rowNumber} row={row} />
                ))}
              </tbody>
            </table>
          </div>

          <label className="mt-3 flex items-start gap-2 rounded-[9px] bg-slate-50 p-2.5">
            <input
              type="checkbox"
              checked={allowDuplicate}
              onChange={(event) => setAllowDuplicate(event.target.checked)}
              className="mt-0.5"
            />
            <span className="text-[11.5px] leading-5 text-slate-600">
              같은 이름·브랜드·모델이어도 그대로 등록합니다 (같은 자산을 두 개 가진 경우)
            </span>
          </label>

          <button
            type="button"
            onClick={() => void onImport()}
            className="mt-3 flex min-h-[52px] w-full items-center justify-center rounded-[10px] bg-blue-700 text-[15px] font-bold text-white"
          >
            {result.summary.total}건 등록하기
          </button>
        </section>
      ) : null}

      {message ? (
        <p
          role="status"
          className={`rounded-[10px] border px-3.5 py-3.5 text-[13px] leading-5 ${
            failed ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          {message}
        </p>
      ) : null}

      <p className="text-[11px] leading-5 text-slate-400">
        한 번에 최대 {MAX_BULK_ROWS}줄까지 등록할 수 있습니다.
      </p>

      <Link href="/assets/" className="btn-ghost w-full">
        자산 목록으로
      </Link>
    </div>
  );
}

function PreviewRow({ row }: { row: BulkRow }) {
  return (
    <tr>
      <td className="border-b border-slate-100 px-1.5 py-1.5 tabular-nums text-slate-400">{row.rowNumber}</td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 font-semibold text-slate-900">{row.name}</td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 text-slate-600">{row.categoryLabel}</td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 tabular-nums text-slate-600">{row.purchaseDate || '—'}</td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 text-right tabular-nums text-slate-600">
        {row.purchasePrice === null ? '—' : formatKrw(row.purchasePrice)}
      </td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 tabular-nums text-slate-600">{row.quantity ?? '—'}</td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 text-slate-600">{row.statusLabel}</td>
      <td className="border-b border-slate-100 px-1.5 py-1.5 text-slate-600">{row.share ? '1' : '0'}</td>
    </tr>
  );
}
