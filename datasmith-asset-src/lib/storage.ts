// ⚠️ 데모/기기 저장소 (localStorage)
// 서버(Supabase)에 로그인하면 계정별로 저장 공간이 분리됩니다.
//   로그아웃 상태 → 기록 접근 차단 (기존 데모 키는 보존하되 읽지 않음)
//   로그인 상태   → assetly.u.<내 id>.*   (계정마다 따로)
// 이렇게 나누는 이유: 한 기기를 여러 사람이 써도 서로의 자산이 섞이지 않게 하기 위해서입니다.
import { cleanHistory, isValidDateKey, todayKey } from './amountHistory';
import { LIFESTYLE_MODES } from './lifestyle';
import { favoriteAssets, withFavoriteToggled } from './favorite';
import { migrateAssetCategory } from './categories';
import {enqueueDiff,syncMuted,type Collection} from './autosync/journal';
import { isBookRow, type BookRow } from './book';
import {setNoticeScope,notifyFromAssetList,notifyFromDisposalList,type Notice} from './notifications';
import type {
  Asset,
  MarketSample,
  DisposalCase,
  DisposalTransaction,
  LifestylePreference,
  Workspace,
  XpEntry,
} from './types';

const BASE = {
  assets: 'assetly.demo.assets.v1',
  disposals: 'assetly.demo.disposals.v2',
  tx: 'assetly.demo.transactions.v1',
  xp: 'assetly.demo.xp.v1',
  prefs: 'assetly.demo.prefs.v1',
  workspace: 'assetly.demo.workspace.v1',
  market: 'assetly.demo.market.v1',
  templates: 'assetly.demo.templates.v1',
  book: 'assetly.demo.book.v1',
} as const;

type KeyName = keyof typeof BASE;

const SCOPE_KEY = 'assetly.scope.v1';

// 마지막으로 로그인한 계정을 기억합니다. 새로고침해도 계정별 저장 공간을 다시 찾기 위해서입니다.
let scope: string | null = null;
// 브라우저 저장 값은 계정 인증 근거가 아닙니다. AuthGate가 서버 확인 후 지정합니다.

/** 로그인/로그아웃 시 호출합니다. null 이면 로그아웃(기존 데모 저장소). */
export function setDataScope(userId: string | null): void {
  scope = userId;
  // 알림함도 계정마다 따로 보관합니다(로그아웃하면 새 알림을 만들지 않음).
  setNoticeScope(userId);
  if (typeof window === 'undefined') return;
  try {
    if (userId) window.localStorage.setItem(SCOPE_KEY, userId);
    else window.localStorage.removeItem(SCOPE_KEY);
  } catch {
    // 기억하지 못하면 이번 화면에서만 적용됩니다.
  }
}

export function currentScope(): string | null {
  return scope;
}

export function scopeLabel(): string {
  return scope ? '계정 저장' : '이 기기 저장';
}

function keyOf(name: KeyName): string {
  return scope ? `assetly.u.${scope}.${name}` : BASE[name];
}

const LIFESTYLE_KEYS = new Set(LIFESTYLE_MODES.map((m) => m.key));

export const DEMO_WORKSPACE: Workspace = {
  id: 'ws_personal_demo',
  type: 'personal',
  name: '내 개인 공간',
  createdAt: '2026-10-30T00:00:00.000Z',
};

const isBrowser = () => typeof window !== 'undefined';

function read<T>(name: KeyName, fallback: T): T {
  if (!isBrowser() || !scope) return fallback;
  try {
    const raw = window.localStorage.getItem(keyOf(name));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(name: KeyName, value: unknown): boolean {
  if (!isBrowser() || !scope) return false;
  try {
    const previous=window.localStorage.getItem(keyOf(name));
    const journalKey=`assetly.u.${scope}.outbox.v1`;const oldJournal=window.localStorage.getItem(journalKey);
    try{
    const quiet=syncMuted();
    if(!quiet)enqueueDiff(scope,name as Collection,previous?JSON.parse(previous):null,value);
    window.localStorage.setItem(keyOf(name), JSON.stringify(value));
    window.dispatchEvent(new Event('assetly-data-change'));
    // 내가 이 기기에서 저장한 것만 알림으로 남깁니다(서버에서 내려온 반영은 제외).
    if(!quiet){
      if(name==='assets')notifyFromAssetList((previous?JSON.parse(previous):null) as Asset[]|null, value as Asset[]);
      else if(name==='disposals')notifyFromDisposalList((previous?JSON.parse(previous):null) as DisposalCase[]|null, value as DisposalCase[],(id)=>loadAssets().find(a=>a.id===id)?.name?.trim()||'자산');
    }
    return true;
    }catch(e){try{if(oldJournal===null)window.localStorage.removeItem(journalKey);else window.localStorage.setItem(journalKey,oldJournal);}catch{}throw e;}
  } catch {
    return false;
  }
}

// ---------------- 자산 ----------------
export function loadAssets(): Asset[] {
  const list = read<Asset[]>('assets', []);
  if (!Array.isArray(list)) return [];
  // 예전 카테고리 이름('clothing')으로 저장된 자산도 잃지 않고 새 이름으로 열립니다.
  return list.map((a) => migrateAssetCategory(a));
}

export function saveAssets(list: Asset[]): boolean {
  return write('assets', list);
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// 매달 같은 금액이 나가는 항목 — 금액이 바뀌면 그 이력을 남깁니다.
const RECURRING_CATEGORIES = new Set(['fixedcost', 'subscription', 'loan']);

/**
 * 자산 저장.
 * 고정비·대출의 금액이 바뀌면 costHistory 에 '언제, 얼마에서 얼마로' 한 줄 남깁니다.
 * (값을 지어내지 않고, 이전에 저장된 값과 새 값이 다를 때만 남깁니다)
 */
export function upsertAsset(asset: Asset): { assets: Asset[]; saved: boolean } {
  const list = loadAssets();
  const idx = list.findIndex((a) => a.id === asset.id);
  let record = asset;
  if (idx >= 0) {
    const prev = list[idx];
    const prevLog = Array.isArray(prev.costHistory) ? prev.costHistory : [];
    const prevPrice = Number(prev.purchasePrice ?? 0);
    const nextPrice = Number(asset.purchasePrice ?? 0);
    if (RECURRING_CATEGORIES.has(asset.category) && prevPrice > 0 && nextPrice > 0 && prevPrice !== nextPrice) {
      record = {
        ...asset,
        costHistory: [...prevLog, { at: new Date().toISOString(), from: prevPrice, to: nextPrice }].slice(-24),
      };
    } else if (prevLog.length > 0 && (!Array.isArray(asset.costHistory) || asset.costHistory.length === 0)) {
      // 다른 칸만 고친 경우에도 이력이 사라지지 않게 그대로 이어 줍니다.
      record = { ...asset, costHistory: prevLog };
    }
  }
  // 금액 내역(날짜별): 다른 칸만 고친 경우에도 사라지지 않게 이어 주고,
  // 현금·투자자산은 잔액·확인일을 고치면 그 값이 내역에도 한 줄 남습니다(처음 한 번은 이전 값도 함께 남김).
  record = carryAmountHistory(idx >= 0 ? list[idx] : undefined, record);
  const next = idx >= 0 ? list.map((a) => (a.id === asset.id ? record : a)) : [record, ...list];
  return { assets: next, saved: saveAssets(next) };
}

const HISTORY_VALUE_CATEGORIES = new Set(['cash', 'investment']);

/** 저장 직전, 금액 내역을 정리합니다. (순수 함수 — 테스트 가능) */
export function carryAmountHistory(prev: Asset | undefined, next: Asset): Asset {
  let hist = cleanHistory(next.amountHistory);
  // 값을 아예 안 넘긴 경우(undefined)에만 이전 내역을 이어 줍니다. 빈 값({})은 '모두 지움'으로 봅니다.
  if (next.amountHistory === undefined && prev) hist = cleanHistory(prev.amountHistory);
  if (HISTORY_VALUE_CATEGORIES.has(next.category) && !next.purchaseDateUnknown) {
    const price = Number(next.purchasePrice ?? 0);
    const date = isValidDateKey(next.purchaseDate) ? next.purchaseDate : todayKey();
    if (Number.isFinite(price) && price > 0 && hist[date] !== Math.round(price)) {
      const prevPrice = Number(prev?.purchasePrice ?? 0);
      const prevDate = prev && isValidDateKey(prev.purchaseDate) ? prev.purchaseDate : undefined;
      if (!Object.keys(hist).length && prev && prevPrice > 0 && prevDate && prevDate !== date) {
        hist = { ...hist, [prevDate]: Math.round(prevPrice) };
      }
      const changed = !prev || prevPrice !== price || prev.purchaseDate !== next.purchaseDate;
      if (changed) hist = { ...hist, [date]: Math.round(price) };
    }
  }
  return Object.keys(hist).length ? { ...next, amountHistory: hist } : { ...next, amountHistory: undefined };
}

/**
 * 즐겨찾기 켜기/끄기.
 * 저장에 실패하면 saved=false 를 돌려주고 화면은 "실패"로 알립니다(성공으로 꾸미지 않음).
 */
export function toggleFavorite(id: string): { assets: Asset[]; saved: boolean; favorite: boolean } {
  const list = loadAssets();
  if (!list.some((a) => a.id === id)) return { assets: list, saved: false, favorite: false };
  const next = withFavoriteToggled(list, id);
  const favorite = next.find((a) => a.id === id)?.favorite === true;
  return { assets: next, saved: saveAssets(next), favorite };
}

/** 즐겨찾기한 자산만 — 저장된 값이 없으면 빈 목록입니다(지어내지 않음). */
export function loadFavoriteAssets(): Asset[] {
  return favoriteAssets(loadAssets());
}

export function removeAsset(id: string): { assets: Asset[]; saved: boolean } {
  const next = loadAssets().filter((a) => a.id !== id);
  return { assets: next, saved: saveAssets(next) };
}

// ---------------- 처분 기록 ----------------
export function loadDisposals(): DisposalCase[] {
  const list = read<DisposalCase[]>('disposals', []);
  return Array.isArray(list) ? list : [];
}

export function saveDisposals(list: DisposalCase[]): boolean {
  return write('disposals', list);
}

export function upsertDisposal(item: DisposalCase): { list: DisposalCase[]; saved: boolean } {
  const list = loadDisposals();
  const idx = list.findIndex((d) => d.id === item.id);
  const next = idx >= 0 ? list.map((d) => (d.id === item.id ? item : d)) : [item, ...list];
  return { list: next, saved: saveDisposals(next) };
}

export function removeDisposal(id: string): { list: DisposalCase[]; saved: boolean } {
  const next = loadDisposals().filter((d) => d.id !== id);
  return { list: next, saved: saveDisposals(next) };
}

export function findDisposal(id: string): DisposalCase | null {
  return loadDisposals().find((d) => d.id === id) ?? null;
}

// ---------------- 거래 기록(장부) ----------------
export function loadTransactions(): DisposalTransaction[] {
  const list = read<DisposalTransaction[]>('tx', []);
  return Array.isArray(list) ? list : [];
}

export function saveTransactions(list: DisposalTransaction[]): boolean {
  return write('tx', list);
}

/** 같은 처분에 대한 거래 기록은 1건만 유지합니다(중복 계산 방지). */
export function upsertTransaction(tx: DisposalTransaction): { list: DisposalTransaction[]; saved: boolean } {
  const list = loadTransactions();
  const idx = list.findIndex((t) => t.disposalId === tx.disposalId);
  const next = idx >= 0 ? list.map((t) => (t.disposalId === tx.disposalId ? tx : t)) : [tx, ...list];
  return { list: next, saved: saveTransactions(next) };
}

export function removeTransactionByDisposal(disposalId: string): { list: DisposalTransaction[]; saved: boolean } {
  const next = loadTransactions().filter((t) => t.disposalId !== disposalId);
  return { list: next, saved: saveTransactions(next) };
}

// ---------------- 경험치 / 설정 ----------------
export function loadXp(): XpEntry[] {
  const list = read<XpEntry[]>('xp', []);
  return Array.isArray(list) ? list : [];
}

export function saveXp(list: XpEntry[]): boolean {
  return write('xp', list);
}

export const DEFAULT_PREFS: LifestylePreference = {
  primaryMode: 'light',
  secondaryModes: ['saver'],
  notificationsEnabled: false,
  updatedAt: '2026-10-30T00:00:00.000Z',
};

/** 예전 버전에서 저장된 없어진 모드 값이 남아 있어도 앱이 깨지지 않게 정리합니다. */
function normalizePrefs(raw: Partial<LifestylePreference> | null): LifestylePreference {
  const valid = new Set(LIFESTYLE_KEYS);
  const primary = raw?.primaryMode && valid.has(raw.primaryMode) ? raw.primaryMode : DEFAULT_PREFS.primaryMode;
  const secondary = (Array.isArray(raw?.secondaryModes) ? raw.secondaryModes : []).filter((k) => valid.has(k) && k !== primary);
  return {
    primaryMode: primary,
    secondaryModes: raw ? secondary : DEFAULT_PREFS.secondaryModes.filter((k) => valid.has(k)),
    notificationsEnabled: Boolean(raw?.notificationsEnabled),
    updatedAt: raw?.updatedAt ?? DEFAULT_PREFS.updatedAt,
  };
}

export function loadPrefs(): LifestylePreference {
  return normalizePrefs(read<Partial<LifestylePreference> | null>('prefs', null));
}

export function savePrefs(prefs: LifestylePreference): boolean {
  return write('prefs', normalizePrefs(prefs));
}

export function loadWorkspace(): Workspace {
  return read<Workspace>('workspace', DEMO_WORKSPACE);
}

export function saveWorkspace(workspace: Workspace): boolean {
  return write('workspace', workspace);
}

// ---------- 중고 시세 샘플 ----------
export function loadMarketSamples(): MarketSample[] {
  const rows=read<MarketSample[]>('market', []);return Array.isArray(rows)?rows:[];
}

export function saveMarketSamples(rows: MarketSample[]): boolean {
  return write('market', rows);
}

export function upsertMarketSample(sample: MarketSample): boolean {
  const rows = loadMarketSamples();
  const i = rows.findIndex((r) => r.id === sample.id);
  if (i >= 0) rows[i] = sample;
  else rows.push(sample);
  return saveMarketSamples(rows);
}

export function removeMarketSample(id: string): boolean {
  return saveMarketSamples(loadMarketSamples().filter((r) => r.id !== id));
}

export function marketSamplesFor(assetId: string): MarketSample[] {
  return loadMarketSamples()
    .filter((r) => r.assetId === assetId)
    .sort((a, b) => (a.collectedAt < b.collectedAt ? 1 : -1));
}

export type ListingTemplate = { id:string; name:string; place?:string; tradeMethod?:DisposalCase['tradeMethod']; deliveryNote?:string; includes?:string };
export function loadListingTemplates():ListingTemplate[]{const rows=read<ListingTemplate[]>('templates',[]);return Array.isArray(rows)?rows:[];}
export function saveListingTemplates(rows:ListingTemplate[]):boolean{return write('templates',rows);}

// ---------------- 가계부(수입·지출·예산) ----------------
export function loadBook(): BookRow[] {
  const rows = read<BookRow[]>('book', []);
  return Array.isArray(rows) ? rows.filter(isBookRow) : [];
}
export function saveBook(rows: BookRow[]): boolean {
  return write('book', rows);
}
export function upsertBookRow(row: BookRow): { rows: BookRow[]; saved: boolean } {
  if (!isBookRow(row)) return { rows: loadBook(), saved: false };
  const cur = loadBook();
  const rows = cur.some((r) => r.id === row.id) ? cur.map((r) => (r.id === row.id ? row : r)) : [row, ...cur];
  return { rows, saved: saveBook(rows) };
}
export function removeBookRow(id: string): { rows: BookRow[]; saved: boolean } {
  const rows = loadBook().filter((r) => r.id !== id);
  return { rows, saved: saveBook(rows) };
}

export function commitRecords(changes: Partial<Record<Collection,unknown>>):boolean {
 if(!scope||!isBrowser())return false;
 const uid=scope, keys=[...Object.keys(changes).map(c=>`assetly.u.${uid}.${c}`),`assetly.u.${uid}.outbox.v1`];
 const old=new Map(keys.map(k=>[k,window.localStorage.getItem(k)]));
 try{
  for(const [c,value] of Object.entries(changes)){const key=`assetly.u.${uid}.${c}`;const prev=window.localStorage.getItem(key);enqueueDiff(uid,c as Collection,prev?JSON.parse(prev):null,value);window.localStorage.setItem(key,JSON.stringify(value));}
  window.dispatchEvent(new Event('assetly-data-change'));return true;
 }catch{for(const [k,v]of old){try{if(v===null)window.localStorage.removeItem(k);else window.localStorage.setItem(k,v);}catch{}}return false;}
}
