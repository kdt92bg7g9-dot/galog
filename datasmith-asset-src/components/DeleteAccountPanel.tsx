'use client';

// =====================================================================
// 회원 탈퇴 (v2.2.4)
//
// v2.2.3이 실패한 이유
//   서버 함수(delete_my_account)가 저장소 파일(storage.objects)을 SQL로 직접 지우려고
//   했습니다. Supabase는 저장소 파일의 SQL 직접 삭제를 금지하고
//   "Direct deletion from storage tables is not allowed. Use the Storage API instead."
//   오류를 돌려서 탈퇴 전체가 실패하고 계정이 그대로 남았습니다.
//
// 지금 동작
//   1) 입력값 확인 → 2) 현재 비밀번호로 본인 확인(서버 로그인) →
//   3) Storage API로 서버 파일 삭제(사진·백업) → 4) 서버 함수 `delete_my_account` 호출
//   (기록·계정 삭제) → 5) 이 기기 자료 삭제 → 6) 로그인 화면으로 이동
//
// 지키는 것
//   - 서버가 "삭제했다"고 확인한 경우에만 완료로 표시합니다. 실패는 실패로 표시합니다.
//   - 서버 파일 삭제가 실패하면 계정 삭제로 나아가지 않습니다
//     (사진·백업 파일이 서버에 남은 채 계정만 없어지는 일이 없도록).
//   - 서버 함수가 없으면(서버 준비 SQL 미실행) 그 사실을 그대로 알리고 계정은 그대로 둡니다.
//   - 비밀번호는 화면에 남기지 않습니다.
// =====================================================================
import { useState } from 'react';
import { goToLogin } from '@/lib/authNavigation';
import { getSupabase } from '@/lib/supabase/client';
import { currentScope, setDataScope } from '@/lib/storage';
import { beginMaintenance } from '@/lib/autosync/maintenance';
import { listAllEvidence, deleteEvidence } from '@/lib/photos';

/** 서버·화면 모두에서 요구하는 확인 문구 */
export const DELETE_CONFIRM_TEXT = '계정 영구 삭제';

// 함수가 아예 없거나, 옛 버전(v2.2.3 — SQL로 저장소 파일을 지우려다 막히던 함수)일 때 모두 이 표현에 걸립니다.
const MISSING_FUNCTION = /could not find the function|does not exist|schema cache|function .* not found|direct deletion from storage tables|use the storage api/i;

export default function DeleteAccountPanel() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [needsServerSetup, setNeedsServerSetup] = useState(false);

  const ready = password.trim().length >= 8 && confirmation.trim() === DELETE_CONFIRM_TEXT;

  async function remove() {
    const sb = getSupabase();
    const uid = currentScope();
    if (!sb || !uid) {
      setMessage('로그인 정보가 없습니다. 다시 로그인하신 뒤 시도해 주시길 바랍니다.');
      return;
    }
    if (!ready) {
      setMessage('현재 비밀번호(8자 이상)와 확인 문구를 모두 입력해 주시길 바랍니다.');
      return;
    }
    const session = await sb.auth.getSession();
    const email = session.data.session?.user.email;
    if (!email) {
      setMessage('로그인 정보를 확인할 수 없습니다. 다시 로그인하신 뒤 시도해 주시길 바랍니다.');
      return;
    }
    if (
      !window.confirm(
        '계정, 저장된 기록, 첨부 사진, 백업을 삭제합니다. 복원할 수 없습니다. 계속하시겠습니까?',
      )
    ) {
      return;
    }

    setBusy(true);
    setMessage('');
    setNeedsServerSetup(false);
    const finish = beginMaintenance(uid);

    // ② 서버 저장소 파일(사진·백업) 삭제 — Storage API 방식.
    //    Supabase가 저장소 파일의 SQL 직접 삭제를 금지하므로 앱에서 삭제합니다.
    const purgeServerFiles = async (): Promise<number> => {
      const buckets = ['evidence', 'assetly-backups'];
      const pathsByBucket: Record<string, string[]> = {};
      const walk = async (bucket: string, prefix: string): Promise<void> => {
        const listed = await sb.storage.from(bucket).list(prefix, { limit: 1000 });
        if (listed.error) throw new Error(`파일 목록 조회 실패(${bucket}): ${listed.error.message}`);
        for (const item of listed.data ?? []) {
          if (!item.name) continue;
          const path = prefix ? `${prefix}/${item.name}` : item.name;
          if (item.id === null) await walk(bucket, path); // 폴더는 안으로 들어가 조회
          else {
            if (!pathsByBucket[bucket]) pathsByBucket[bucket] = [];
            pathsByBucket[bucket].push(path);
          }
        }
      };
      for (const bucket of buckets) await walk(bucket, uid);
      let count = 0;
      for (const bucket of buckets) {
        const paths = pathsByBucket[bucket] ?? [];
        for (let i = 0; i < paths.length; i += 100) {
          const chunk = paths.slice(i, i + 100);
          const gone = await sb.storage.from(bucket).remove(chunk);
          if (gone.error) throw new Error(`파일 삭제 실패(${bucket}): ${gone.error.message}`);
          count += chunk.length;
        }
      }
      return count;
    };

    try {
      // ① 비밀번호로 본인 확인 (비밀번호가 틀리면 아무것도 삭제하지 않습니다)
      const check = await sb.auth.signInWithPassword({ email, password });
      if (check.error) {
        setMessage('비밀번호가 일치하지 않습니다. 삭제하지 않았습니다.');
        return;
      }

      // ② 서버 저장소 파일(사진·백업) 삭제 — 실패하면 계정 삭제로 나아가지 않습니다
      let purgedFiles = 0;
      try {
        purgedFiles = await purgeServerFiles();
      } catch (purgeError) {
        setMessage(
          `계정에 저장된 사진·백업 파일 정리에 실패해서 삭제를 멈췄어요: ${
            purgeError instanceof Error ? purgeError.message : '원인을 알 수 없습니다'
          }. 계정과 기록은 그대로 유지됩니다.`,
        );
        return;
      }

      // ③ 서버에서 계정과 기록 삭제
      const call = await sb.rpc('delete_my_account', { p_confirm: DELETE_CONFIRM_TEXT });
      if (call.error) {
        if (MISSING_FUNCTION.test(call.error.message ?? '')) {
          setNeedsServerSetup(true);
          setMessage(
            '서버 탈퇴 기능이 없거나 옛 버전이어서 삭제하지 않았습니다. 아래 SQL(11단계)을 실행한 뒤 다시 시도해 주시길 바랍니다. 계정과 기록은 그대로 유지됩니다.',
          );
          return;
        }
        setMessage(`삭제하지 못했어요: ${call.error.message ?? '알 수 없는 오류'}. 계정과 기록은 그대로 유지됩니다.`);
        return;
      }

      const payload = (call.data ?? {}) as { ok?: boolean; photos?: number; audits?: number };
      if (payload.ok !== true) {
        setMessage('삭제 완료를 확인하지 못했습니다. 계정과 기록은 그대로 유지됩니다.');
        return;
      }

      // ④ 이 기기 자료 정리 (서버 삭제는 이미 끝났으므로 실패해도 완료로 표시)
      let cacheFailed = false;
      try {
        for (const row of await listAllEvidence()) await deleteEvidence(row.id, true);
        const prefix = `assetly.u.${uid}.`;
        for (const key of Object.keys(window.localStorage)) {
          if (key.startsWith(prefix)) window.localStorage.removeItem(key);
        }
        window.localStorage.removeItem('assetly.scope.v1');
      } catch {
        cacheFailed = true;
      }

      await sb.auth.signOut({ scope: 'local' });
      setDataScope(null);
      window.alert(
        `회원 탈퇴가 완료됐습니다. 계정과 기록, 사진·백업 파일 ${purgedFiles}개가 삭제됐습니다.` +
          (cacheFailed ? ' 이 기기의 자료 일부를 정리하지 못했으니 브라우저 사이트 데이터를 삭제해 주시길 바랍니다.' : '') +
          ' 내려받은 파일과 다른 기기의 사본은 직접 삭제해 주시길 바랍니다.',
      );
      goToLogin('account_deleted');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : '탈퇴를 처리하지 못했습니다. 계정은 그대로입니다. 연결을 확인하고 다시 눌러 주시길 바랍니다.',
      );
    } finally {
      setPassword('');
      setBusy(false);
      finish();
    }
  }

  return (
    <section className="card card-pad">
      <h3 className="h-sec">회원 탈퇴</h3>
      <p className="sub mt-2">
        계정, 계정에 저장된 기록, 첨부 사진 목록, 계정 백업이 삭제됩니다. 내려받은 파일과 다른 기기의 사본은 직접
        삭제해 주시길 바랍니다.
      </p>
      <button
        type="button"
        className="btn-ghost mt-2 text-red-700"
        onClick={() => {
          setOpen((v) => !v);
          setMessage('');
          setNeedsServerSetup(false);
        }}
        disabled={busy}
      >
        {open ? '닫기' : '탈퇴 절차 열기'}
      </button>

      {open ? (
        <div className="mt-3 space-y-3">
          <p className="sub leading-5 text-red-700">
            진행 전에 파일 백업을 보관해 주시길 바랍니다. 회원 탈퇴를 확인하지 못한 경우 완료로 표시하지 않으며, 계정은
            유지됩니다. 서비스 제공자의 재해 복구용 백업 보관 기간은 별도 정책을 따릅니다.
          </p>
          <label className="block text-xs font-semibold text-slate-700">
            현재 비밀번호
            <input
              aria-label="탈퇴 확인 비밀번호"
              type="password"
              autoComplete="current-password"
              className="mt-1 w-full rounded border p-2 text-[16px]"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            확인 문구: {DELETE_CONFIRM_TEXT}
            <input
              aria-label="탈퇴 확인 문구"
              className="mt-1 w-full rounded border p-2 text-[16px]"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              disabled={busy}
            />
          </label>
          <button
            type="button"
            disabled={busy || !ready}
            className="btn-primary w-full disabled:opacity-40"
            onClick={() => void remove()}
          >
            {busy ? '처리 중입니다.' : '회원 탈퇴 실행'}
          </button>
          {needsServerSetup ? (
            <p className="sub-2 leading-5">
              서버 준비 SQL은 배포 파일의 <strong>supabase/sql-editor/DATASMITH Asset_SQL_11_회원탈퇴_수정.sql</strong>입니다.
              Supabase 대시보드 → SQL Editor에서 실행해 주시길 바랍니다.
            </p>
          ) : null}
        </div>
      ) : null}

      <p role="status" className="sub mt-2 leading-5 text-red-700">
        {message}
      </p>
    </section>
  );
}
