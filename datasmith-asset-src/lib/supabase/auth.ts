// 로그인 · 가입 · 비밀번호 재설정
// 비밀번호를 이메일로 보내지 않습니다. 항상 "한 번만 쓰는 링크"를 보냅니다.
import { getSupabase } from './client';

export type AuthResult = { ok: boolean; message: string; needsConfirm?: boolean };

function friendly(error: { message?: string; code?: string; status?: number } | null): string {
  const m = (error?.message ?? '').toLowerCase();
  if(error?.code==='email_address_not_authorized'||m.includes('email address not authorized'))return '기본 메일 서비스가 이 주소로 발송을 허용하지 않습니다. 운영자가 SMTP 메일 발송 서비스를 연결해야 합니다.';
  if(error?.code==='over_email_send_rate_limit'||m.includes('email rate limit'))return '메일 발송 한도를 넘었습니다. 반복 요청을 멈추고 Supabase 메일 발송 설정·로그를 확인해 주시길 바랍니다.';
  if(m.includes('error sending confirmation email'))return '가입 확인 메일을 보내지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다. 계속되면 운영자가 메일 발송 설정을 확인해야 합니다.';
  if (m.includes('invalid login credentials')) return '이메일 또는 비밀번호가 일치하지 않습니다.';
  if (m.includes('email not confirmed')) return '이메일 확인이 아직 되지 않았습니다. 받은 편지함의 확인 링크를 눌러 주시길 바랍니다.';
  if (m.includes('already registered') || m.includes('already been registered')) return '이미 가입된 이메일입니다. 로그인하거나 비밀번호를 재설정해 주시길 바랍니다.';
  if (m.includes('password should be at least')) return '비밀번호가 너무 짧습니다. 8자 이상으로 입력해 주시길 바랍니다.';
  if (m.includes('rate limit') || m.includes('too many')) return '요청이 너무 잦습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
  if (m.includes('unable to validate email')) return '이메일 주소 형식이 올바르지 않습니다.';
  if (m.includes('weak password')) return '너무 쉬운 비밀번호입니다. 다른 비밀번호를 써 주시길 바랍니다.';
  return error?.message ?? '원인을 알 수 없습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
}

export async function signUp(email: string, password: string, displayName?: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { app: 'asset', display_name: displayName?.trim() || undefined },
      emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login/` : undefined,
    },
  });
  if (error) return { ok: false, message: friendly(error) };
  if (data.user && !data.session) {
    return { ok: true, message: '가입 확인 요청을 접수했습니다. 메일 도착·계정 활성화 완료를 의미하지는 않습니다. 메일이 없으면 스팸함·발송 설정을 확인해 주시길 바랍니다.', needsConfirm: true };
  }
  if (!data.session) return {ok:false,message:'로그인이 완료되지 않았습니다. 가입 확인 상태를 확인해 주시길 바랍니다.'};
  return { ok: true, message: '가입과 로그인이 완료됐습니다.' };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const target=email.trim().toLowerCase();
  const { data, error } = await sb.auth.signInWithPassword({ email: target, password });
  if(error){await sb.auth.signOut({scope:'local'});return {ok:false,message:friendly(error)};}
  const verified=await sb.auth.getUser();
  if(!data.session||!verified.data.user||verified.error||verified.data.user.id!==data.user?.id||verified.data.user.email?.toLowerCase()!==target){await sb.auth.signOut({scope:'local'});return {ok:false,message:'입력한 계정의 인증을 확인하지 못했습니다. 다시 로그인해 주시길 바랍니다.'};}
  if(!verified.data.user.email_confirmed_at){await sb.auth.signOut({scope:'local'});return {ok:false,message:'가입 확인 메일의 링크를 먼저 눌러 주시길 바랍니다.'};}
  return { ok: true, message: '로그인했습니다.' };
}

export async function signOut(): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const { error } = await sb.auth.signOut({scope:'local'});
  if (error) return { ok: false, message: friendly(error) };
  return { ok: true, message: '로그아웃했습니다. 기기에 저장된 기록은 그대로 남아 있습니다.' };
}

/** 비밀번호를 "새 비밀번호가 담긴 이메일"로 보내지 않습니다. 재설정 링크만 보냅니다. */
export async function sendResetLink(email: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: typeof window !== 'undefined' ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/reset/` : undefined,
  });
  if (error) return { ok: false, message: friendly(error) };
  // 가입되지 않은 이메일이어도 같은 안내를 합니다. (어떤 이메일이 가입되어 있는지 알려 주지 않기 위해)
  return { ok: true, message: '재설정 요청을 접수했습니다. 가입된 주소라면 메일이 도착할 수 있습니다. 수신함·스팸함을 확인해 주시길 바랍니다.' };
}

export async function updatePassword(newPassword: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, message: friendly(error) };
  const revoked=await sb.auth.signOut({scope:'others'});
  return {ok:true,message:revoked.error?'비밀번호를 변경했습니다. 다른 기기 로그아웃은 확인하지 못했습니다.':'비밀번호를 변경하고 다른 기기의 로그인도 종료했습니다.'};
}

/**
 * 비밀번호 변경 — 지금 쓰는 비밀번호로 한 번 더 확인한 뒤 바꿉니다.
 * (폰을 잡고 있던 다른 사람이 몰래 바꾸는 일을 막기 위해서입니다)
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const { data: sess } = await sb.auth.getSession();
  const email = sess.session?.user.email;
  if (!email) return { ok: false, message: '먼저 로그인해 주시길 바랍니다.' };
  if (!currentPassword) return { ok: false, message: '지금 쓰는 비밀번호를 입력해 주시길 바랍니다.' };
  if (newPassword.length < 8) return { ok: false, message: '새 비밀번호는 8자 이상으로 입력해 주시길 바랍니다.' };

  const check = await sb.auth.signInWithPassword({ email, password: currentPassword });
  if (check.error) return { ok: false, message: '지금 쓰는 비밀번호가 일치하지 않습니다.' };

  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, message: friendly(error) };
  const revoked = await sb.auth.signOut({ scope: 'others' });
  return {
    ok: true,
    message: revoked.error
      ? '비밀번호를 변경했습니다. 다른 기기 로그아웃은 확인하지 못했습니다.'
      : '비밀번호를 변경하고 다른 기기의 로그인도 종료했습니다.',
  };
}

/**
 * 이메일 변경 — 바로 바뀌지 않습니다.
 * 새 주소로 온 확인 메일의 링크를 눌러야 바뀝니다. (메일 발송 한도에 걸릴 수 있습니다)
 * 이메일을 바꾸는 것은 "계정 주소"를 바꾸는 일이라 비밀번호를 한 번 더 확인합니다.
 */
export async function changeEmail(currentPassword: string, newEmail: string): Promise<AuthResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.' };
  const { data: sess } = await sb.auth.getSession();
  const email = sess.session?.user.email;
  if (!email) return { ok: false, message: '먼저 로그인해 주시길 바랍니다.' };
  const target = newEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return { ok: false, message: '이메일 주소 형식이 올바르지 않습니다.' };
  if (!currentPassword) return { ok: false, message: '본인 확인을 위해 지금 쓰는 비밀번호를 입력해 주시길 바랍니다.' };

  const check = await sb.auth.signInWithPassword({ email, password: currentPassword });
  if (check.error) return { ok: false, message: '지금 쓰는 비밀번호가 일치하지 않습니다.' };

  const { error } = await sb.auth.updateUser(
    { email: target },
    { emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/auth/confirm/` : undefined },
  );
  if (error) {
    if ((error.message ?? '').toLowerCase().includes('already')) {
      return { ok: false, message: '이미 다른 계정에서 쓰는 이메일입니다.' };
    }
    return { ok: false, message: friendly(error) };
  }
  return {
    ok: true,
    message:
      `새 주소로 확인 메일을 보냈습니다. 메일의 링크를 눌러야 변경이 완료됩니다. 메일이 없으면 스팸함을 확인하고, 그래도 없으면 발송 한도 때문일 수 있으니 몇 분 뒤 다시 시도해 주시길 바랍니다. 예전 주소로도 안내 메일이 발송될 수 있습니다.` + (typeof target === 'string' ? '' : ''),
  };
}

/** 변경 확인 메일을 보낸 뒤 아직 링크를 누르지 않은 새 주소(변경 대기). 없으면 null */
export async function pendingEmailChange(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const user = data.session?.user as { new_email?: string | null } | undefined;
  return user?.new_email ?? null;
}

export async function currentSession(): Promise<{ userId: string; email: string } | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return { userId: user.id, email: user.email ?? '' };
}

/** 기존 이메일 입력으로 확인 링크를 다시 요청합니다. 수신까지 보장하지 않습니다. */
export async function resendConfirmation(email:string):Promise<AuthResult>{
 const sb=getSupabase();if(!sb)return {ok:false,message:'연결 설정이 없습니다.'};
 const {error}=await sb.auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:typeof window!=='undefined'?`${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/login/`:undefined}});
 if(error)return {ok:false,message:friendly(error)};
 return {ok:true,message:'확인 메일 재요청을 접수했습니다. 수신되지 않으면 재요청을 반복하지 말고 SMTP 설정·로그를 확인해 주시길 바랍니다.'};
}
