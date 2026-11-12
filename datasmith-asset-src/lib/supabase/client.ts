// =====================================================================
// Supabase 연결 (브라우저 전용)
// 정적 사이트라서 서버가 없습니다. 그래서 "공개 키"만 사용합니다.
// 공개 키는 누구나 볼 수 있는 값이므로, 실제 보안은 전부 RLS(행 단위 접근 제어)가 담당합니다.
//   → supabase/migrations/202610300001_init.sql 참고
// =====================================================================
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** 설정이 들어 있으면 true. 없으면 앱은 기기 저장 모드로만 동작합니다. */
export function isConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

let cached: SupabaseClient | null = null;

/** 필요한 순간에만 만듭니다. (빌드 단계에서 오류가 나지 않게) */
export function getSupabase(): SupabaseClient | null {
  if (!isConfigured()) return null;
  if (cached) return cached;
  if (typeof window === 'undefined') return null;
  cached = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
    db: { schema: 'datasmith_asset' },
  }) as unknown as SupabaseClient;
  return cached;
}

/** 설정이 없다고 앱을 멈추지 않고, 이유를 알려 주기만 합니다. */
export function configProblem(): string | null {
  if (!SUPABASE_URL) return 'NEXT_PUBLIC_SUPABASE_URL 이 비어 있습니다.';
  if (!SUPABASE_KEY) return 'NEXT_PUBLIC_SUPABASE_ANON_KEY 가 비어 있습니다.';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SUPABASE_URL)) {
    return 'URL 형식이 https://프로젝트.supabase.co 가 아닙니다.';
  }
  if (/service_role|secret/i.test(SUPABASE_KEY)) {
    return 'secret/service_role 로 보이는 키가 들어 있습니다. 공개 키(publishable/anon)로 변경해 주시길 바랍니다.';
  }
  return null;
}
