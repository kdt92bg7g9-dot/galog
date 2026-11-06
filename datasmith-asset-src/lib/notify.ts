// =====================================================================
// DATASMITH 통합 알림 연동 (v1.9.0)
// 실제 이벤트만: 보증기간 임박(30일 이내)·만료 — 기기의 자산 기록에서 계산합니다.
// 서버에는 push_service_notification(본인 알림, 중복 키)으로만 기록하므로
// 같은 자산·같은 만료일 이벤트가 두 번 알림이 되지 않습니다.
// =====================================================================
import { getSupabase, isConfigured } from './supabase/client';
import type { Asset } from './types';

async function pushServiceNotice(o: {
  type: string; title: string; body?: string; href?: string; dedupe: string; important?: boolean;
}): Promise<void> {
  try {
    if (!isConfigured()) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.rpc('push_service_notification', {
      p_svc: 'livfolio', p_type: o.type, p_title: o.title, p_body: o.body ?? '',
      p_href: o.href ?? '/datasmith-asset/assets', p_dedupe: o.dedupe, p_important: !!o.important,
    });
    if (error) console.warn('[livfolio-notify]', error.message);
  } catch {
    // 알림 전송 실패가 앱 사용을 막지 않습니다.
  }
}

export async function warrantyAlerts(assets: Asset[]): Promise<void> {
  try {
    if (!Array.isArray(assets) || assets.length === 0) return;
    if (!isConfigured()) return;
    const sb = getSupabase();
    if (!sb) return;
    const { data: s } = await sb.auth.getSession();
    if (!s?.session) return;                 // 미로그인 — 서버 알림 없음
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const pad = (n: number) => (n < 10 ? '0' : '') + n;
    assets.forEach((a) => {
      if (!a || !a.id || !a.warrantyEndDate) return;
      const d = new Date(a.warrantyEndDate);
      if (isNaN(d.getTime())) return;
      d.setHours(0, 0, 0, 0);
      const days = Math.round((d.getTime() - now.getTime()) / 864e5);
      if (days > 30) return;                 // 임박(30일 이내)·만료만
      const ymd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const title = days < 0
        ? `${a.name} 자산의 보증기간이 만료되었습니다`
        : `${a.name} 자산의 보증기간이 ${days}일 남았습니다`;
      void pushServiceNotice({
        type: days < 0 ? 'warranty_expired' : 'warranty_soon',
        title,
        body: `보증 종료일 ${ymd} — DATASMITH Asset 자산 목록에서 확인하세요.`,
        href: '/datasmith-asset/assets',
        dedupe: `livfolio:warranty:${a.id}:${ymd}`,
        important: days < 0,
      });
    });
  } catch {
    // 조용히 — 알림 계산 실패가 홈 화면을 막지 않습니다.
  }
}
