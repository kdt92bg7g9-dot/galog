// 사진 증빙: 원본을 그대로 두면 저장 공간이 즉시 차기 때문에
// ① 기기에서 고른 사진을 ② 브라우저 안에서 줄이고(압축) ③ IndexedDB 에 보관합니다.
// localStorage 는 약 5MB 를 넘으면 조용히 실패하므로 사진은 절대 넣지 않습니다.

export type CompressedImage = {
  blob: Blob;
  width: number;
  height: number;
};

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('사진을 읽지 못했습니다. HEIC 형식이면 아이폰 설정에서 "높은 호환성"으로 변경해 주시길 바랍니다.'));
    };
    img.src = url;
  });
}

/** 사진을 긴 변 기준으로 줄이고 JPEG 로 다시 저장합니다. */
export async function compressImage(
  file: File,
  opts: { maxSize?: number; quality?: number } = {},
): Promise<CompressedImage> {
  if (typeof document === 'undefined') throw new Error('사진 처리는 브라우저에서만 됩니다.');
  if(file.size>20*1024*1024)throw new Error('사진 한 장은 20MB 이하로 선택해 주시길 바랍니다.');
  if(file.type&&(!file.type.startsWith('image/')||file.type==='image/svg+xml'))throw new Error('일반 사진 파일만 첨부할 수 있습니다.');
  const maxSize = opts.maxSize ?? 1280;
  const quality = opts.quality ?? 0.72;

  const img = await loadImage(file);
  if(!img.width||!img.height||img.width*img.height>100000000)throw new Error('사진 크기가 너무 크거나 손상됐습니다. 작은 사진을 선택해 주시길 바랍니다.');
  const longest = Math.max(img.width, img.height) || 1;
  const scale = Math.min(1, maxSize / longest);
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('사진을 변환하지 못했습니다.');
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
  });
  if (!blob) throw new Error('사진을 변환하지 못했습니다.');
  return { blob, width, height };
}

/** 사진 내용이 바뀌었는지 확인할 수 있는 지문(SHA-256)을 만듭니다. */
export async function sha256Hex(input: ArrayBuffer): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('이 브라우저에서는 사진 지문을 만들 수 없습니다.');
  const digest = await subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** 지문 앞 12자만 화면에 보여 줍니다. */
export function shortHash(hash: string): string {
  if (!hash) return '-';
  return `${hash.slice(0, 12)}…`;
}

export function humanBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0KB';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

export function formatDateTime(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[1]}.${m[2]}.${m[3]} ${m[4]}:${m[5]}`;
}
