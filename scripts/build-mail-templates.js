#!/usr/bin/env node
// Supabase 인증 메일 6종(한국어·영어 함께) 만들기 — 2026-11-17 대표 지시 「한국어/영어 버전 동시에」
// 결과: docs/mail-templates/*.html (Supabase 메일 양식 화면에 붙여 넣는 글) + mail-preview/templates.ts (시험 발송용, 같은 글)
// 고칠 때는 이 파일의 T 만 고치고 `node scripts/build-mail-templates.js` 를 돌린다.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = '{{ .ConfirmationURL }}';
const WRAP = "max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic','Segoe UI',sans-serif;color:#1F1B16;line-height:1.7;background:#FBF8F2;border:1px solid #E2DACB;border-radius:18px";
const LOGO = '<p style="margin:0 0 28px"><img src="https://galog.kr/brand/datasmith-on-light.png" alt="가록 家.log" width="129" height="28" style="display:block;height:28px;width:auto;border:0"></p>';
const br = (s) => s.replace(/\n/g, '<br>');
const btn = (t) => '<a href="' + URL + '" style="display:block;padding:15px 20px;border-radius:12px;background:#A8432F;color:#FFFDF8;text-decoration:none;font-size:15px;font-weight:700;">' + t + '</a>';
function part(x, lang) {
  const en = lang === 'en';
  let h = '';
  if (en) h += '<p lang="en" style="margin:0 0 14px;padding-top:28px;border-top:1px solid #E2DACB;font-size:12px;font-weight:700;letter-spacing:.08em;color:#685F56;">ENGLISH</p>';
  h += '<h2 lang="' + lang + '" style="margin:0 0 ' + (en ? 14 : 20) + 'px;font-size:' + (en ? 21 : 25) + 'px;line-height:1.4;font-weight:800;letter-spacing:-.5px;color:#1F1B16;">' + br(x.h) + '</h2>';
  h += '<p lang="' + lang + '" style="margin:0 0 ' + (en ? 20 : 24) + 'px;font-size:' + (en ? 14 : 15) + 'px;color:#3A332B;line-height:1.9;">' + br(x.p) + '</p>';
  h += '<div lang="' + lang + '" style="padding:24px 20px;margin-bottom:28px;border-radius:14px;background:#F3EEE3;text-align:center;">';
  if (x.code) {
    h += '<p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#685F56;">' + x.code + '</p><p style="margin:0;font-size:30px;font-weight:800;letter-spacing:.3em;color:#A8432F;">{{ .Token }}</p>';
  } else {
    if (x.box) h += '<p style="margin:0 0 18px;font-size:14px;color:#3A332B;line-height:1.8;">' + br(x.box) + '</p>';
    h += btn(x.btn);
    if (x.after) h += '<p style="margin:16px 0 0;font-size:12px;color:#685F56;">' + x.after + '</p>';
  }
  return h + '</div>';
}
function build(t) {
  let h = '<div style="' + WRAP + '">' + LOGO;
  h += '<p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:.08em;color:#A8432F;">' + t.eyebrow + '</p>';
  h += part(t.ko, 'ko') + part(t.en, 'en');
  if (!t.ko.code) {
    h += '<p style="margin:0 0 8px;font-size:12px;color:#685F56;line-height:1.7;">버튼이 눌리지 않으면 아래 링크를 복사해 브라우저에서 열어 주시길 바랍니다.<br><span lang="en">If the button does not work, copy the link below into your browser.</span></p>';
    h += '<p style="margin:0 0 36px;font-size:12px;line-height:1.7;word-break:break-all;"><a href="' + URL + '" style="color:#A8432F;">' + URL + '</a></p>';
  }
  h += '<div style="padding-top:24px;border-top:1px solid #E2DACB;">';
  h += '<p style="margin:0 0 24px;font-size:12px;color:#685F56;line-height:1.7;">' + t.ko.ignore + '<br><span lang="en">' + t.en.ignore + '</span></p>';
  h += '<p style="margin:0 0 5px;font-size:13px;font-weight:700;color:#3A332B;">소중한 일상을 기록하는 새로운 방식.</p>';
  h += '<p style="margin:0 0 12px;font-size:12px;color:#685F56;">흩어진 기록을 한곳에, 함께 관리하는 공간.</p>';
  h += '<p lang="en" style="margin:0;font-size:12px;color:#685F56;">Scattered records in one place, managed together.</p>';
  h += '<p style="margin:18px 0 0;font-size:13px;font-weight:800;letter-spacing:.04em;color:#1F1B16;">가록 · <a href="https://galog.kr" style="color:#1F1B16;text-decoration:none;">galog.kr</a></p>';
  return h + '</div></div>\n';
}
const T = [
  { file: '1-confirm-signup', name: 'Confirm sign up', subject: '[가록] 이메일 주소 확인 · Confirm your email', eyebrow: 'WELCOME TO GALOG',
    ko: { h: '반갑습니다.\n이제 기록을 시작해 보시길 바랍니다.', p: '가록에 오신 것을 환영합니다.\n일상을 기록하고 하나씩 채워 나갈 공간이 준비되었습니다.', box: '시작하기 전에 이메일 주소를 확인해 주시길 바랍니다.', btn: '이메일 인증하고 시작하기', after: '버튼을 누르면 이메일 인증이 끝납니다.', ignore: '직접 가입을 요청하신 것이 아니라면 이 메일은 무시하셔도 됩니다.' },
    en: { h: 'Welcome.\nYour records start here.', p: 'Thanks for joining Galog.\nYour space for everyday records is ready.', box: 'Please confirm your email address before you start.', btn: 'Confirm email and start', after: 'Selecting the button confirms your email.', ignore: 'If you did not sign up, you can ignore this email.' } },
  { file: '2-invite-user', name: 'Invite user', subject: '[가록] 초대받으셨습니다 · You are invited', eyebrow: "YOU'RE INVITED",
    ko: { h: '반갑습니다.\n가록에 초대받으셨습니다.', p: '일상을 기록하고 하나씩 채워 나갈 공간으로 초대합니다.\n아래 버튼을 눌러 계정을 만들고 시작해 보시길 바랍니다.', box: '흩어진 기록을 한곳에 모아 함께 관리할 수 있습니다.', btn: '초대받고 시작하기', ignore: '초대를 요청하거나 기대하신 적이 없다면 이 메일은 무시하셔도 됩니다.' },
    en: { h: 'Welcome.\nYou are invited to Galog.', p: 'You have been invited to a space for your everyday records.\nSelect the button below to create your account and start.', box: 'Bring scattered records into one place and manage them together.', btn: 'Accept invitation and start', ignore: 'If you were not expecting this invitation, you can ignore this email.' } },
  { file: '3-magic-link', name: 'Magic link or OTP', subject: '[가록] 로그인 링크 · Your sign-in link', eyebrow: 'MAGIC LINK',
    ko: { h: '다시 만나 반갑습니다.\n로그인을 진행해 주시길 바랍니다.', p: '가록 로그인 요청을 받았습니다.\n아래 버튼을 누르면 계정에 로그인할 수 있습니다.', btn: '가록 로그인하기', ignore: '직접 로그인을 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다.' },
    en: { h: 'Welcome back.\nSign in to continue.', p: 'We received a request to sign in to Galog.\nSelect the button below to sign in to your account.', btn: 'Sign in to Galog', ignore: 'If you did not request this, you can ignore this email.' } },
  { file: '4-change-email', name: 'Change email address', subject: '[가록] 이메일 주소 변경 확인 · Confirm your new email', eyebrow: 'EMAIL ADDRESS CHANGE',
    ko: { h: '이메일 주소 변경을\n확인해 주시길 바랍니다.', p: '{{ .Email }} 계정의 로그인 이메일 주소를 변경하려는 요청을 받았습니다.\n아래 버튼을 눌러 변경을 확인해 주시길 바랍니다.', box: '이메일 주소 변경을 마치려면 확인이 필요합니다.', btn: '이메일 변경 확인하기', ignore: '직접 요청하지 않으셨다면 이 메일은 무시하시고, 계정 보안을 위해 비밀번호를 변경해 주시길 바랍니다.' },
    en: { h: 'Confirm your new\nemail address.', p: 'We received a request to change the sign-in email for {{ .Email }}.\nSelect the button below to confirm the change.', box: 'The change is complete once you confirm.', btn: 'Confirm email change', ignore: 'If you did not request this, ignore this email and change your password to keep your account secure.' } },
  { file: '5-reset-password', name: 'Reset password', subject: '[가록] 비밀번호 재설정 · Reset your password', eyebrow: 'PASSWORD RESET',
    ko: { h: '비밀번호를\n새로 정해 주시길 바랍니다.', p: '비밀번호 재설정 요청을 받았습니다.\n아래 버튼을 눌러 새 비밀번호를 정할 수 있습니다.', box: '안전한 계정 이용을 위해 새 비밀번호를 정해 주시길 바랍니다.', btn: '새 비밀번호 정하기', ignore: '직접 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다. 비밀번호는 변경되지 않습니다.' },
    en: { h: 'Set a new password.', p: 'We received a request to reset your password.\nSelect the button below to choose a new one.', box: 'Choose a new password to keep your account secure.', btn: 'Set new password', ignore: 'If you did not request this, you can ignore this email. Your password will not change.' } },
  { file: '6-reauthentication', name: 'Reauthentication', subject: '[가록] 본인 확인 번호 · Your verification code', eyebrow: 'IDENTITY VERIFICATION',
    ko: { h: '본인 확인이 필요합니다.', p: '요청하신 작업을 계속하려면\n아래 본인 확인 번호를 입력해 주시길 바랍니다.', code: '본인 확인 번호', ignore: '직접 요청하지 않으셨다면 이 메일은 무시하시고, 계정 보안을 위해 비밀번호를 변경해 주시길 바랍니다.' },
    en: { h: 'Verify that it is you.', p: 'To continue, enter the verification code below.', code: 'VERIFICATION CODE', ignore: 'If you did not request this, ignore this email and change your password to keep your account secure.' } },
];
const dir = path.join(ROOT, 'docs/mail-templates');
fs.mkdirSync(dir, { recursive: true });
const out = T.map((t) => { const html = build(t); fs.writeFileSync(path.join(dir, t.file + '.html'), html); return [t.name, t.subject, html.trim()]; });
fs.writeFileSync(path.join(dir, 'README.md'), '# 인증 메일 양식(한국어·영어 함께)\n\n만드는 곳: `scripts/build-mail-templates.js` (여기 파일을 직접 고치지 않는다)\n\n| Supabase 양식 | 제목(Subject) | 파일 |\n|---|---|---|\n' + T.map((t) => '| ' + t.name + ' | ' + t.subject + ' | ' + t.file + '.html |').join('\n') + '\n');
fs.writeFileSync(path.join(ROOT, 'datasmith-asset-src/supabase/functions/mail-preview/templates.ts'), '// 만든 파일 — scripts/build-mail-templates.js 가 씁니다. 직접 고치지 않습니다.\nexport const T: string[][] = ' + JSON.stringify(out, null, 1) + ';\n');
console.log('mail templates: ' + T.length);
