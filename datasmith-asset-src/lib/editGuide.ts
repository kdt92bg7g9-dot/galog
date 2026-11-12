// =====================================================================
// 일괄 수정 — 어떤 칸을 고쳐도 되고, 어떤 칸은 절대 건드리면 되지 않는지
//
// 왜 이 파일이 필요한가
//   사용자 지적: "csv 다운받으면 뭘 건드려야 하고 뭘 건드리지 말아야 하는지 모르겠어."
//   → 표의 열 하나하나에 '수정 가능 / 수정 금지'와 그 이유를 붙여 두고,
//     CSV·엑셀·화면 세 곳에서 같은 기준을 씁니다.
//
// 원칙
//   · 여기 적힌 목록은 lib/bulkEdit.ts 의 실제 검사 규칙(EDITABLE)과 같아야 합니다.
//     (검사로 확인합니다 — tests/edit-guide.test.ts)
//   · '수정 금지' 칸은 값이 아니라 '표를 알아보는 표식'입니다. 변경하면 그 줄은 거부됩니다.
// =====================================================================

/** 엑셀·CSV의 잠긴 열 이름 앞에 붙는 표식. CSV에는 색을 넣을 수 없어 글자로 표시합니다. */
export const LOCK_MARK = '[수정금지] ';

/** 수정 가능 표식(엑셀에서 색이 없을 때를 대비한 글자 표식). CSV에는 붙이지 않습니다. */
export const FREE_MARK = '[수정가능] ';

export type ColumnGuide = {
  /** 표의 열 이름(양식 그대로) */
  header: string;
  /** true = 절대 건드리면 안 됨 */
  locked: boolean;
  /** 왜 그런지, 건드리면 어떻게 되는지 (사용자에게 그대로 보여 줍니다) */
  reason: string;
};

/** 수정 불가 항목 — 표를 알아보는 값·다른 표와 이어지는 값·기록 시각 */
export const LOCKED_COLUMNS: ColumnGuide[] = [
  { header: '수정파일번호', locked: true, reason: '이 파일이 언제·누구 계정에서 나왔는지 확인하는 표식입니다. 변경하면 전체가 거부됩니다.' },
  { header: '자산번호', locked: true, reason: '자산을 가리키는 고유 번호입니다. 변경하면 다른 자산을 덮어쓰거나 "없는 번호"로 거부됩니다.' },
  { header: '상태', locked: true, reason: '처분·대여 결과와 연결됩니다. 상태는 자산 상세나 처분 화면에서 바꿔야 장부가 맞습니다.' },
  { header: '사진주소', locked: true, reason: '사진은 앱의 사진 저장소와 연결되어 있습니다. 주소를 변경하면 사진이 깨집니다.' },
  { header: '공간번호', locked: true, reason: '자산이 속한 공간(개인/공동) 표식입니다. 변경하면 남의 공간으로 옮겨집니다.' },
  { header: '묶음자산', locked: true, reason: '묶음 구성 정보입니다. 묶음은 앱에서 직접 만들어야 합니다.' },
  { header: '상위자산번호', locked: true, reason: '묶음의 부모 자산 번호입니다. 직접 변경하면 연결이 끊깁니다.' },
  { header: '등록시각', locked: true, reason: '처음 등록한 시각입니다. 기록의 신뢰도에 쓰이므로 바꾸지 않습니다.' },
  { header: '수정시각', locked: true, reason: '마지막 수정 시각은 앱이 자동으로 남깁니다.' },
  { header: '등록자', locked: true, reason: '누가 등록했는지 남기는 값입니다. 변경하면 기록이 틀어집니다.' },
  { header: '수정자', locked: true, reason: '누가 마지막으로 고쳤는지 남기는 값입니다.' },
  { header: '수정제한', locked: true, reason: '처분·거래 내역이 있어 일괄 수정할 수 없는 줄을 알려 주는 칸입니다.' },
];

/** 수정 가능 항목 */
export const FREE_COLUMNS: ColumnGuide[] = [
  { header: '자산이름', locked: false, reason: '자산 이름. 비우면 되지 않아요(필수).' },
  { header: '카테고리', locked: false, reason: '양식에 있는 이름 그대로(예: 전자기기). 비우면 되지 않아요(필수).' },
  { header: '브랜드', locked: false, reason: '제조사·브랜드' },
  { header: '모델명', locked: false, reason: '정확한 제품 이름. 시세 검색에 쓰입니다.' },
  { header: '구매일', locked: false, reason: 'YYYY-MM-DD 형식' },
  { header: '구매가격', locked: false, reason: '숫자만. 비우면 그 값이 삭제됩니다.' },
  { header: '구매처', locked: false, reason: '산 곳 이름' },
  { header: '보증종료일', locked: false, reason: 'YYYY-MM-DD 형식' },
  { header: '사용시작일', locked: false, reason: 'YYYY-MM-DD 형식' },
  { header: '수량', locked: false, reason: '1 이상의 정수. 비우면 되지 않아요(필수).' },
  { header: '보관위치', locked: false, reason: '집·사무실 어디에 두었는지' },
  { header: '메모', locked: false, reason: '자유롭게 적는 칸' },
  { header: '공유', locked: false, reason: '1 = 함께 보기(공동), 0 = 나만 보기(개인). 변경하면 상대 화면에 즉시 반영됩니다.' },
  { header: '세부카테고리', locked: false, reason: '분류를 더 자세히' },
  { header: '제품식별정보', locked: false, reason: '일련번호 등' },
  { header: '설명', locked: false, reason: '자세한 설명' },
  { header: '감가상각기간', locked: false, reason: '1~100 사이의 년 수' },
  { header: '잔존가치', locked: false, reason: '구매가격보다 클 수 없습니다.' },
  { header: '감가방식', locked: false, reason: '정액 · 정률 · 직접 입력. 비우면 정액입니다. 정률·직접 입력은 아래 칸도 함께 채워 주시길 바랍니다.' },
  { header: '연감가율', locked: false, reason: '정률일 때만. 0보다 크고 100보다 작은 %' },
  { header: '현재시세', locked: false, reason: '직접 입력일 때만. 지금 시세(원)' },
  { header: '시세입력일', locked: false, reason: '직접 입력일 때만. YYYY-MM-DD 형식' },
  { header: '담당자이메일', locked: false, reason: '쓰는 사람의 이메일' },
];

export const ALL_GUIDES: ColumnGuide[] = [...LOCKED_COLUMNS, ...FREE_COLUMNS];

const LOCKED_SET = new Set(LOCKED_COLUMNS.map((c) => c.header));

/** 이 열이 잠긴 열인가 */
export function isLockedHeader(header: string): boolean {
  return LOCKED_SET.has(header.trim());
}

/** 잠긴 열이면 CSV에 붙일 표식을 붙인 머리글을 돌려줍니다. */
export function markedHeader(header: string): string {
  return isLockedHeader(header) ? LOCK_MARK + header : header;
}

/** CSV에서 읽은 머리글에서 표식을 떼어 냅니다(엑셀·옛 파일·표식 없는 파일 모두 대응). */
export function stripMark(header: string): string {
  return header
    .trim()
    .replace(/^\[수정\s*금지\]\s*/, '')
    .replace(/^\[수정\s*가능\]\s*/, '')
    .trim();
}

/** 표식이 붙은 머리글 줄을 정식 머리글로 되돌립니다. */
export function stripMarkRow(row: string[]): string[] {
  return row.map(stripMark);
}
