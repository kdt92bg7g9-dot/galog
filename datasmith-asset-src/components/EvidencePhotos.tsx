'use client';
import { confirmTwice } from '@/lib/confirmTwice';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

// 증빙 사진 첨부 화면
// - 아이폰에서 "사진 찍기" 또는 "앨범에서 선택"가 열립니다.
// - 고른 사진은 브라우저 안에서 줄인 뒤(압축) IndexedDB 에 저장합니다.
// - 사진마다 SHA-256 지문과 첨부 시각을 남겨서 "나중에 바뀌지 않았다"를 확인할 수 있게 합니다.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidencePhoto } from '@/lib/types';
import { compressImage, formatDateTime, humanBytes, sha256Hex, shortHash } from '@/lib/evidence';
import { deleteEvidence, listEvidence, saveEvidence, storageUsage } from '@/lib/photos';
import { MAX_PHOTOS_PER_RECORD } from '@/lib/limits';
import { loadPrefs } from '@/lib/storage';

type View = { photo: EvidencePhoto; url: string };

export default function EvidencePhotos({
  disposalId,
  assetId,
  readOnly = false,
}: {
  disposalId: string;
  assetId: string;
  readOnly?: boolean;
}) {
  const [items, setItems] = useState<View[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [usage, setUsage] = useState<{ usedMB: number; quotaMB: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const urlsRef = useRef<string[]>([]);

  const releaseUrls = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  };

  const load = useCallback(async () => {
    const rows = await listEvidence(disposalId);
    const next = rows.map((r) => ({ photo: r as EvidencePhoto, url: URL.createObjectURL(r.blob) }));
    releaseUrls();
    urlsRef.current = next.map((n) => n.url);
    setItems(next);
    setUsage(await storageUsage());
  }, [disposalId]);

  useEffect(() => {
    void load();
    return () => releaseUrls();
  }, [load]);

  useRemoteRefresh(()=>{void load();});

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError('');
    const limit = MAX_PHOTOS_PER_RECORD;
    const room = Math.max(0, limit - items.length);
    if (room === 0) {
      setBusy(false);
      setError(`안정적인 저장을 위해 한 기록에 사진 ${limit}장까지 첨부할 수 있습니다.`);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    const picked = Array.from(files).slice(0, room);
    let failed = 0;

    for (const file of picked) {
      try {
        const { blob, width, height } = await compressImage(file);
        const buffer = await blob.arrayBuffer();
        // https 가 아닌 주소에서는 지문을 만들 수 없습니다. 사진은 그대로 저장합니다.
        const sha256 = await sha256Hex(buffer).catch(() => '');
        const photo: EvidencePhoto = {
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          disposalId,
          assetId,
          fileName: file.name || 'photo.jpg',
          mime: blob.type || 'image/jpeg',
          bytes: blob.size,
          originalBytes: file.size,
          width,
          height,
          sha256,
          capturedAt: new Date().toISOString(),
        };
        const ok = await saveEvidence(photo, blob);
        if (!ok) failed += 1;
      } catch (e) {
        failed += 1;
        setError(e instanceof Error ? e.message : '사진을 저장하지 못했습니다.');
      }
    }

    await load();
    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
    if (failed > 0) setError(`사진 ${failed}장을 저장하지 못했습니다. 기기 저장 공간을 확인해 주시길 바랍니다.`);
  }

  async function onRemove(id: string) {
    if (!confirmTwice('이 증빙 사진')) return;
    await deleteEvidence(id);
    await load();
  }

  const totalBytes = items.reduce((s, v) => s + v.photo.bytes, 0);

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">증빙 사진</h3>
        <span className="num sub-2">
          {items.length}장 · {humanBytes(totalBytes)}
        </span>
      </div>

      {readOnly ? null : (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void onFiles(e.target.files)}
            className="sr-only"
            id={`evidence-input-${disposalId}`}
          />
          <label
            htmlFor={`evidence-input-${disposalId}`}
            className={`mt-2.5 flex min-h-[46px] cursor-pointer items-center justify-center rounded-[9px] bg-blue-700 text-[13px] font-bold text-white ${
              busy ? 'opacity-60' : ''
            }`}
          >
            {busy ? '저장 중…' : '사진 추가 — 앨범 · 카메라'}
          </label>
          <p className="sub-2 mt-2 leading-4">
            누르면 “사진 보관함 / 사진 찍기 / 파일 선택”이 나옵니다. 자동으로 줄여서 저장합니다.
          </p>

        </>
      )}

      {error ? (
        <p role="alert" className="mt-2 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] leading-5 text-red-700">
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="sub mt-2.5">
          {readOnly ? '첨부된 사진이 없습니다.' : '영수증 · 인계 사진 · 신고필증을 남겨 두면 나중에 근거가 됩니다.'}
        </p>
      ) : (
        <ul className="mt-2.5 space-y-2">
          {items.map(({ photo, url }) => (
            <li key={photo.id} className="flex gap-2.5 rounded-[9px] border border-slate-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <a href={url} target="_blank" rel="noreferrer" aria-label="증빙 사진 크게 보기"><img
                src={url}
                alt={`증빙 사진 ${photo.fileName}`}
                className="h-[62px] w-[62px] shrink-0 rounded-[7px] object-cover"
              /></a>
              <div className="min-w-0 flex-1">
                <p className="num text-[11px] font-bold text-slate-700">
                  {photo.width}×{photo.height} · {humanBytes(photo.bytes)}
                  {photo.originalBytes && photo.originalBytes > photo.bytes ? (
                    <span className="ml-1 font-normal text-slate-400">원본 {humanBytes(photo.originalBytes)}</span>
                  ) : null}
                </p>
                <p className="num sub-2 mt-0.5" title={photo.sha256 || undefined}>
                  {photo.sha256 ? `지문 ${shortHash(photo.sha256)}` : '지문 없음 (https 접속 필요)'}
                </p>
                <p className="num sub-2">{formatDateTime(photo.capturedAt)}</p><a href={url} download={`evidence-${photo.id}.jpg`} className="text-xs text-blue-700">사진 내려받기</a>
              </div>
              {readOnly ? null : (
                <button
                  type="button"
                  onClick={() => void onRemove(photo.id)}
                  aria-label="이 사진 삭제"
                  className="shrink-0 self-start rounded-[7px] border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-500"
                >
                  삭제
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="sub-2 mt-2.5 border-t border-slate-200 pt-2">
        사진은 먼저 이 기기에 저장되며 설정의 사진 포함 계정 백업으로 따로 보관할 수 있습니다. 지문(SHA-256)은 사진이 바뀌지 않았는지 확인하는 값이며, 법적 효력을
        보증하지는 않습니다.
        {usage ? ` 저장 공간 ${usage.usedMB}MB / ${usage.quotaMB}MB 사용 중.` : ''}
      </p>
    </section>
  );
}
