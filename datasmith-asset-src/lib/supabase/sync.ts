// =====================================================================
// 기기 저장(localStorage) ↔ 서버(Supabase) 동기화
//
// 원칙
// 1. 앱은 로그인 없이도 그대로 동작합니다. (기기 저장이 기본)
// 2. 로그인하면 "올리기"로 서버에 복사본을 만들고, "내려받기"로 다른 기기에서 이어 씁니다.
// 3. 사진(증빙)은 용량이 커서 이번 단계에서는 서버로 올리지 않습니다. (다음 단계)
// 4. 서버에서 삭제하진 것을 기기에서 임의로 삭제하지 않습니다. 사용자가 고른 동작만 합니다.
// =====================================================================
import { cleanHistory } from '../amountHistory';
import type { Asset, DisposalCase, DisposalTransaction } from '../types';
import {
  loadAssets,
  loadDisposals,
  loadTransactions,
  loadWorkspace,
  saveAssets,
  saveDisposals,
  saveTransactions,
  saveWorkspace,
  currentScope,
} from '../storage';
import { getSupabase } from './client';

export type SyncResult = { ok: boolean; message: string; counts?: Record<string, number> };

type Who = { ok: true; sb: NonNullable<ReturnType<typeof getSupabase>>; uid: string } | { ok: false; error: string };

async function requireUser(): Promise<Who> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: '연결 설정이 없습니다.' };
  const { data, error } = await sb.auth.getUser();
  const user = error ? null : data.user;
  if (!user) return { ok: false, error: '먼저 로그인해 주시길 바랍니다.' };
  if(currentScope()!==user.id) return {ok:false,error:'로그인 계정과 기기 저장 공간이 다릅니다. 설정에서 새로 확인해 주시길 바랍니다.'};
  return { ok: true, sb, uid: user.id };
}

/** 자산 → DB 한 줄 */
export function assetRow(a: Asset, uid: string) {
  return {
    id: a.id,
    workspace_id: a.workspaceId,
    owner_id: uid,
    name: a.name,
    category: a.category,
    sub_category: a.subCategory ?? null,
    brand: a.brand ?? null,
    model: a.model ?? null,
    serial_number: a.serialNumber ?? null,
    purchase_date: a.purchaseDate ?? null,
    purchase_date_unknown: a.purchaseDateUnknown === true,
    amount_variability: a.amountVariability === 'variable' ? 'variable' : 'same',
    monthly_amounts: encodeAmounts(a),
    purchase_price: a.purchasePrice ?? null,
    purchase_vendor: a.purchaseVendor ?? null,
    warranty_end_date: a.warrantyEndDate ?? null,
    use_start_date: a.useStartDate ?? null,
    quantity: a.quantity ?? 1,
    location: a.location ?? null,
    assignee_email: a.assigneeEmail ?? null,
    status: a.status,
    useful_life_years: a.usefulLifeYears ?? null,
    residual_value: a.residualValue ?? null,
    is_package: a.isPackage ?? false,
    parent_asset_id: a.parentAssetId ?? null,
    memo: a.memo ?? null,
    created_at: a.createdAt,
    updated_at: a.updatedAt,
    created_by: a.createdBy ?? uid,
    updated_by: a.updatedBy ?? uid,
  };
}

/** 매년 변동 금액·약정 개월 수는 DB 구조를 바꾸지 않기 위해 기존 monthly_amounts(JSON)에 'y_mode'·'yYYYY'·'c_months' 키로 함께 담습니다. */
function encodeAmounts(a: Asset): Record<string, number> {
  const out: Record<string, number> = {};
  if (a.amountVariability === 'variable' && a.monthlyAmounts) Object.assign(out, a.monthlyAmounts);
  if (typeof a.contractMonths === 'number' && a.contractMonths > 0) out.c_months = a.contractMonths;
  for (const [d, v] of Object.entries(cleanHistory(a.amountHistory))) out['h' + d] = v;
  if (a.amountVariability === 'yearly') {
    out.y_mode = 1;
    for (const [y, v] of Object.entries(a.yearlyAmounts ?? {})) if (/^\d{4}$/.test(y) && Number.isFinite(v) && v > 0) out['y' + y] = v;
  }
  return out;
}
function decodeAmounts(variability: unknown, raw: unknown): Pick<Asset, 'amountVariability' | 'monthlyAmounts' | 'yearlyAmounts' | 'contractMonths' | 'amountHistory'> {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, number>) : undefined;
  const contractMonths = obj && typeof obj.c_months === 'number' && obj.c_months > 0 ? obj.c_months : undefined;
  const hist: Record<string, number> = {};
  if (obj) for (const [k, v] of Object.entries(obj)) if (/^h\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number') hist[k.slice(1)] = v;
  const amountHistory = Object.keys(cleanHistory(hist)).length ? cleanHistory(hist) : undefined;
  if (obj && obj.y_mode === 1) {
    const yearly: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj)) if (/^y\d{4}$/.test(k) && typeof v === 'number') yearly[k.slice(1)] = v;
    return { amountVariability: 'yearly', yearlyAmounts: yearly, monthlyAmounts: undefined, contractMonths, amountHistory };
  }
  let monthly: Record<string, number> | undefined;
  if (obj) {
    const rest = Object.fromEntries(Object.entries(obj).filter(([k]) => /^(0[1-9]|1[0-2])$/.test(k)));
    monthly = Object.keys(rest).length ? rest : (variability === 'variable' ? {} : undefined);
  }
  return { amountVariability: variability === 'variable' ? 'variable' : undefined, monthlyAmounts: monthly, contractMonths, amountHistory };
}
export function assetFromRow(r: Record<string, unknown>): Asset {
  return {
    id: String(r.id),
    workspaceId: String(r.workspace_id),
    name: String(r.name),
    category: r.category as Asset['category'],
    subCategory: (r.sub_category as string) ?? undefined,
    brand: (r.brand as string) ?? undefined,
    model: (r.model as string) ?? undefined,
    serialNumber: (r.serial_number as string) ?? undefined,
    purchaseDate: (r.purchase_date as string) ?? undefined,
    purchasePrice: r.purchase_price === null ? undefined : Number(r.purchase_price),
    purchaseVendor: (r.purchase_vendor as string) ?? undefined,
    ...decodeAmounts(r.amount_variability, r.monthly_amounts),
    warrantyEndDate: (r.warranty_end_date as string) ?? undefined,
    useStartDate: (r.use_start_date as string) ?? undefined,
    quantity: Number(r.quantity ?? 1),
    location: (r.location as string) ?? undefined,
    assigneeEmail: (r.assignee_email as string) ?? undefined,
    status: r.status as Asset['status'],
    usefulLifeYears: r.useful_life_years === null ? undefined : Number(r.useful_life_years),
    residualValue: r.residual_value === null ? undefined : Number(r.residual_value),
    isPackage: Boolean(r.is_package),
    parentAssetId: (r.parent_asset_id as string) ?? null,
    memo: (r.memo as string) ?? undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    createdBy: (r.created_by as string) ?? '',
    updatedBy: (r.updated_by as string) ?? '',
  };
}

export function disposalRow(d: DisposalCase, uid: string) {
  return {
    id: d.id,
    workspace_id: d.workspaceId,
    asset_id: d.assetId,
    owner_id: uid,
    method: d.method,
    stage: d.stage,
    reason: d.reason ?? null,
    reason_note: d.reasonNote ?? null,
    transfer_kind: d.transferKind ?? null,
    money: d.money ?? {},
    recipient_name: d.recipientName ?? null,
    recipient_type: d.recipientType ?? null,
    channel: d.channel ?? null,
    pickup_method: d.pickupMethod ?? null,
    scheduled_at: d.scheduledAt ?? null,
    proof_type: d.proofType ?? null,
    proof_note: d.proofNote ?? null,
    condition_score: d.conditionScore ?? null,
    condition_notes: d.conditionNotes ?? null,
    listing_draft: d.listingDraft ?? null,
    purchase_channel: d.purchaseChannel ?? null,
    owner_stage: d.ownerStage ?? null,
    includes: d.includes ?? null,
    place: d.place ?? null,
    trade_method: d.tradeMethod ?? null,
    delivery_note: d.deliveryNote ?? null,
    keep_instead: d.keepInstead ?? false,
    new_asset_id: d.newAssetId ?? null,
    approved_by_user: d.approvedByUser ?? false,
    approved_at: d.approvedAt ?? null,
    completed_at: d.completedAt ?? null,
    memo: d.memo ?? null,
    edit_history: d.editHistory ?? [],
    edited_at: d.editedAt ?? null,
    edit_count: d.editCount ?? 0,
    created_at: d.createdAt,
    updated_at: d.updatedAt,
  };
}

export function disposalFromRow(r: Record<string, unknown>): DisposalCase {
  return {
    id: String(r.id),
    assetId: String(r.asset_id),
    workspaceId: String(r.workspace_id),
    method: r.method as DisposalCase['method'],
    stage: r.stage as DisposalCase['stage'],
    reason: (r.reason as DisposalCase['reason']) ?? undefined,
    reasonNote: (r.reason_note as string) ?? undefined,
    transferKind: (r.transfer_kind as DisposalCase['transferKind']) ?? undefined,
    money: (r.money as DisposalCase['money']) ?? {},
    recipientName: (r.recipient_name as string) ?? undefined,
    recipientType: (r.recipient_type as DisposalCase['recipientType']) ?? undefined,
    channel: (r.channel as string) ?? undefined,
    pickupMethod: (r.pickup_method as DisposalCase['pickupMethod']) ?? undefined,
    scheduledAt: (r.scheduled_at as string) ?? undefined,
    recoveredAt: (r.recovered_at as string) ?? undefined,
    proofType: (r.proof_type as DisposalCase['proofType']) ?? undefined,
    proofNote: (r.proof_note as string) ?? undefined,
    conditionScore: r.condition_score === null ? undefined : Number(r.condition_score),
    conditionNotes: (r.condition_notes as string) ?? undefined,
    listingDraft: (r.listing_draft as string) ?? undefined,
    purchaseChannel: (r.purchase_channel as string) ?? undefined,
    ownerStage: (r.owner_stage as string) ?? undefined,
    includes: (r.includes as string) ?? undefined,
    place: (r.place as string) ?? undefined,
    tradeMethod: (r.trade_method as DisposalCase['tradeMethod']) ?? undefined,
    deliveryNote: (r.delivery_note as string) ?? undefined,
    keepInstead: Boolean(r.keep_instead),
    newAssetId: (r.new_asset_id as string) ?? undefined,
    approvedByUser: Boolean(r.approved_by_user),
    approvedAt: (r.approved_at as string) ?? undefined,
    completedAt: (r.completed_at as string) ?? undefined,
    memo: (r.memo as string) ?? undefined,
    editHistory: (r.edit_history as DisposalCase['editHistory']) ?? [],
    editedAt: (r.edited_at as string) ?? undefined,
    editCount: Number(r.edit_count ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function txRow(t: DisposalTransaction, uid: string) {
  return {
    id: t.id,
    disposal_id: t.disposalId,
    asset_id: t.assetId,
    workspace_id: t.workspaceId,
    owner_id: uid,
    method: t.method,
    transfer_kind: t.transferKind ?? null,
    occurred_at: t.occurredAt,
    income: t.income,
    cost: t.cost,
    deposit: t.deposit,
    refund: t.refund,
    net: t.net,
    purchase_price: t.purchasePrice ?? null,
    realized_amount: t.realizedAmount ?? null,
    realized_kind: t.realizedKind,
  };
}

export function txFromRow(r: Record<string, unknown>): DisposalTransaction {
  return {
    id: String(r.id),
    disposalId: String(r.disposal_id),
    assetId: String(r.asset_id),
    workspaceId: String(r.workspace_id),
    method: r.method as DisposalTransaction['method'],
    transferKind: (r.transfer_kind as DisposalTransaction['transferKind']) ?? undefined,
    occurredAt: String(r.occurred_at),
    purchaseDate: (r.purchase_date as string) ?? undefined,
    recoveredAt: (r.recovered_at as string) ?? undefined,
    income: Number(r.income ?? 0),
    cost: Number(r.cost ?? 0),
    deposit: Number(r.deposit ?? 0),
    refund: Number(r.refund ?? 0),
    net: Number(r.net ?? 0),
    purchasePrice: r.purchase_price === null ? undefined : Number(r.purchase_price),
    realizedAmount: r.realized_amount === null ? undefined : Number(r.realized_amount),
    realizedKind: r.realized_kind as DisposalTransaction['realizedKind'],
  };
}

/** 기기 → 서버 */
export async function pushToCloud(): Promise<SyncResult> {
  const who = await requireUser();
  if (!who.ok) return { ok: false, message: who.error };
  const { sb, uid } = who;

  const ws = {...loadWorkspace(),id:`ws_${uid}`,type:'personal' as const};
  const assets = loadAssets().map(a=>({...a,workspaceId:ws.id}));
  const disposals = loadDisposals().map(d=>({...d,workspaceId:ws.id}));
  const txs = loadTransactions().map(t=>({...t,workspaceId:ws.id}));

  // 워크스페이스가 없으면 만들고, 있으면 내 것인지 확인합니다.
  const wsUpsert = await sb
    .from('workspaces')
    .upsert({ id: ws.id, owner_id: uid, type: ws.type, name: ws.name }, { onConflict: 'id' });
  if (wsUpsert.error) return { ok: false, message: `워크스페이스 저장 실패: ${wsUpsert.error.message}` };

  try {
    const m=await sb.from('workspace_members').upsert({ workspace_id: ws.id, user_id: uid, role: 'owner' }, { onConflict: 'workspace_id,user_id' });
    if(m.error)return {ok:false,message:`개인 공간 권한 생성 실패: ${m.error.message}`};
  } catch {
    // 이미 있으면 무시
  }

  if (assets.length > 0) {
    const r = await sb.from('assets').upsert(assets.map((a) => assetRow(a, uid)), { onConflict: 'id' });
    if (r.error) return { ok: false, message: `자산 저장 실패: ${r.error.message}` };
  }
  if (disposals.length > 0) {
    const r = await sb.from('disposals').upsert(disposals.map((d) => disposalRow(d, uid)), { onConflict: 'id' });
    if (r.error) return { ok: false, message: `처분 기록 저장 실패: ${r.error.message}` };
  }
  if (txs.length > 0) {
    const r = await sb.from('transactions').upsert(txs.map((t) => txRow(t, uid)), { onConflict: 'id' });
    if (r.error) return { ok: false, message: `거래 기록 저장 실패: ${r.error.message}` };
  }

  return {
    ok: true,
    message: '계정에 저장했습니다.',
    counts: { assets: assets.length, disposals: disposals.length, transactions: txs.length },
  };
}

/** 서버 → 기기 (이 기기 내용을 서버 내용으로 바꿉니다) */
export async function pullFromCloud(): Promise<SyncResult> {
  const who = await requireUser();
  if (!who.ok) return { ok: false, message: who.error };
  const { sb, uid } = who;

  const [a, d, t] = await Promise.all([
    sb.from('assets').select('*').order('created_at', { ascending: false }),
    sb.from('disposals').select('*').order('created_at', { ascending: false }),
    sb.from('transactions').select('*').order('occurred_at', { ascending: false }),
  ]);
  const firstError = a.error ?? d.error ?? t.error;
  if (firstError) return { ok: false, message: `내려받기 실패: ${firstError.message}` };

  const assets = (a.data ?? []).map(assetFromRow);
  const disposals = (d.data ?? []).map(disposalFromRow);
  const txs = (t.data ?? []).map(txFromRow);

  if(currentScope()!==uid)return {ok:false,message:'계정이 바뀌어 내려받기를 중단했습니다.'};
  if(!saveAssets(assets)||!saveDisposals(disposals)||!saveTransactions(txs))return {ok:false,message:'이 기기에 저장하지 못했습니다. 계정 기록은 그대로 있습니다. 저장 공간을 확인하고 다시 시도해 주시길 바랍니다.'};

  return {
    ok: true,
    message: '계정 내용을 이 기기로 내려받았습니다.',
    counts: { assets: assets.length, disposals: disposals.length, transactions: txs.length },
  };
}

/** 서버에 있는 개수만 확인 (올리기 전에 무엇이 덮어써질지 알려 주기 위해) */
export async function cloudCounts(): Promise<{ assets: number; disposals: number; transactions: number } | null> {
  const who = await requireUser();
  if (!who.ok) return null;
  const { sb } = who;
  const [a, d, t] = await Promise.all([
    sb.from('assets').select('id', { count: 'exact', head: true }),
    sb.from('disposals').select('id', { count: 'exact', head: true }),
    sb.from('transactions').select('id', { count: 'exact', head: true }),
  ]);
  return { assets: a.count ?? 0, disposals: d.count ?? 0, transactions: t.count ?? 0 };
}
