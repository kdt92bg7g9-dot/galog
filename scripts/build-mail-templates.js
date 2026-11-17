#!/usr/bin/env node
// Supabase 인증 메일 6종(한국어·영어 함께) 만들기 — 2026-11-17 대표 지시 「한국어/영어 버전 동시에」
// 결과: docs/mail-templates/*.html (Supabase 메일 양식 화면에 붙여 넣는 글) + mail-preview/templates.ts (시험 발송용, 같은 글)
// 고칠 때는 이 파일의 T 만 고치고 `node scripts/build-mail-templates.js` 를 돌린다.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = '{{ .ConfirmationURL }}';
const WRAP = "max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic','Segoe UI',sans-serif;color:#25232B;line-height:1.7;background:#FFFFFF";
const LOGO = '<p style="margin:0 0 28px"><img src="https://datasmith.co.kr/brand/datasmith-on-light.png" alt="DATASMITH" width="101" height="22" style="display:block;height:22px;width:auto;border:0"></p>';
const br = (s) => s.replace(/\n/g, '<br>');
const BR = { ds: { acc: '#8B73E0', soft: '#F8F6FC' }, ew: { acc: '#0F4A3F', soft: '#EEF4F2' } };
const LOGO_EW = '<p style="margin:0 0 28px;font-size:20px;font-weight:800;letter-spacing:-.3px;color:#0F4A3F;">Everwalk</p>';
// 상황 셋: ko = DATASMITH 한국어(기본) · en = DATASMITH 영어(계정의 lang 이 en) · ew = Everwalk 에서 만든 계정(영어, DATASMITH 이름 없음)
function build(t, v) {
  const ew = v === 'ew', ko = v === 'ko', c = ew ? BR.ew : BR.ds, lang = ko ? 'ko' : 'en';
  const x = ew ? Object.assign({}, t.en, t.ew || {}) : t[v];
  let h = '<div lang="' + lang + '" style="' + WRAP + '">' + (ew ? LOGO_EW : LOGO);
  h += '<p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:.08em;color:' + c.acc + ';">' + (ew && t.ewEyebrow ? t.ewEyebrow : t.eyebrow) + '</p>';
  h += '<h2 style="margin:0 0 20px;font-size:25px;line-height:1.4;font-weight:800;letter-spacing:-.5px;color:#25232B;">' + br(x.h) + '</h2>';
  h += '<p style="margin:0 0 24px;font-size:15px;color:#66636D;line-height:1.9;">' + br(x.p) + '</p>';
  h += '<div style="padding:24px 20px;margin-bottom:28px;border-radius:14px;background:' + c.soft + ';text-align:center;">';
  if (x.code) {
    h += '<p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#898591;">' + x.code + '</p><p style="margin:0;font-size:30px;font-weight:800;letter-spacing:.3em;color:' + c.acc + ';">{{ .Token }}</p>';
  } else {
    if (x.box) h += '<p style="margin:0 0 18px;font-size:14px;color:#55515F;line-height:1.8;">' + br(x.box) + '</p>';
    h += '<a href="' + URL + '" style="display:block;padding:15px 20px;border-radius:9px;background:' + c.acc + ';color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;">' + x.btn + '</a>';
    if (x.after) h += '<p style="margin:16px 0 0;font-size:12px;color:#96919F;">' + x.after + '</p>';
  }
  h += '</div>';
  if (!x.code) {
    h += '<p style="margin:0 0 8px;font-size:12px;color:#898591;">' + (ko ? '버튼이 눌리지 않으면 아래 링크를 복사해 브라우저에서 열어 주시길 바랍니다.' : 'If the button does not work, copy the link below into your browser.') + '</p>';
    h += '<p style="margin:0 0 36px;font-size:12px;line-height:1.7;word-break:break-all;"><a href="' + URL + '" style="color:' + c.acc + ';">' + URL + '</a></p>';
  }
  h += '<div style="padding-top:24px;border-top:1px solid #ECEAF0;"><p style="margin:0 0 24px;font-size:12px;color:#898591;line-height:1.7;">' + x.ignore + '</p>';
  if (ew) h += '<p style="margin:0;font-size:13px;font-weight:800;color:#0F4A3F;">Everwalk</p>';
  else {
    if (ko) h += '<p style="margin:0 0 5px;font-size:13px;font-weight:700;color:#494550;">내 일상의 기록을 만드는 장인, 바로 나.</p><p style="margin:0;font-size:12px;color:#96919F;">흩어진 일상의 기록을, 더욱 즐겁게. 단 한 줄로.</p>';
    else h += '<p style="margin:0;font-size:12px;color:#96919F;">Your everyday records, more enjoyable, in a single line.</p>';
    h += '<p style="margin:18px 0 0;font-size:13px;font-weight:800;letter-spacing:.08em;color:#25232B;">DATASMITH</p>';
  }
  return h + '</div></div>';
}
// Supabase 양식 글: 계정에 적힌 값(.Data = user_metadata)으로 상황을 고른다. printf 로 감싸 값이 없어도 오류가 나지 않게 한다.
const IF_EW = '{{ if eq (printf "%v" .Data.app) "everwalk" }}', IF_EN = '{{ else if eq (printf "%v" .Data.lang) "en" }}';
const pick = (ew, en, ko) => IF_EW + ew + IF_EN + en + '{{ else }}' + ko + '{{ end }}';
const T = [
  { file: '1-confirm-signup', name: 'Confirm sign up', subj: { ko: '[DATASMITH] 이메일 주소를 확인해 주시길 바랍니다', en: '[DATASMITH] Confirm your email', ew: '[Everwalk] Confirm your email' }, ewEyebrow: 'WELCOME TO EVERWALK', ew: { h: 'Welcome to Everwalk.', p: 'Thanks for joining Everwalk.\nYour space is ready.' }, eyebrow: 'WELCOME TO DATASMITH',
    ko: { h: '반갑습니다.\n이제 기록을 시작해 보시길 바랍니다.', p: 'DATASMITH에 오신 것을 환영합니다.\n일상을 기록하고 하나씩 채워 나갈 공간이 준비되었습니다.', box: '시작하기 전에 이메일 주소를 확인해 주시길 바랍니다.', btn: '이메일 인증하고 시작하기', after: '버튼을 누르면 이메일 인증이 끝납니다.', ignore: '직접 가입을 요청하신 것이 아니라면 이 메일은 무시하셔도 됩니다.' },
    en: { h: 'Welcome.\nYour records start here.', p: 'Thanks for joining DATASMITH.\nYour space for everyday records is ready.', box: 'Please confirm your email address before you start.', btn: 'Confirm email and start', after: 'Selecting the button confirms your email.', ignore: 'If you did not sign up, you can ignore this email.' } },
  { file: '2-invite-user', name: 'Invite user', subj: { ko: '[DATASMITH] DATASMITH에 초대받으셨습니다', en: '[DATASMITH] You are invited', ew: '[Everwalk] You are invited' }, ew: { h: 'Welcome.\nYou are invited to Everwalk.', p: 'Select the button below to create your account and start.', box: '' }, eyebrow: "YOU'RE INVITED",
    ko: { h: '반갑습니다.\nDATASMITH에 초대받으셨습니다.', p: '일상을 기록하고 하나씩 채워 나갈 공간으로 초대합니다.\n아래 버튼을 눌러 계정을 만들고 시작해 보시길 바랍니다.', box: '흩어진 일상의 기록을 한 줄로 시작할 수 있습니다.', btn: '초대받고 시작하기', ignore: '초대를 요청하거나 기대하신 적이 없다면 이 메일은 무시하셔도 됩니다.' },
    en: { h: 'Welcome.\nYou are invited to DATASMITH.', p: 'You have been invited to a space for your everyday records.\nSelect the button below to create your account and start.', box: 'Start your everyday records in a single line.', btn: 'Accept invitation and start', ignore: 'If you were not expecting this invitation, you can ignore this email.' } },
  { file: '3-magic-link', name: 'Magic link or OTP', subj: { ko: '[DATASMITH] 로그인 링크', en: '[DATASMITH] Your sign-in link', ew: '[Everwalk] Your sign-in link' }, ew: { p: 'We received a request to sign in to Everwalk.\nSelect the button below to sign in to your account.', btn: 'Sign in to Everwalk' }, eyebrow: 'MAGIC LINK',
    ko: { h: '다시 만나 반갑습니다.\n로그인을 진행해 주시길 바랍니다.', p: 'DATASMITH 로그인 요청을 받았습니다.\n아래 버튼을 누르면 계정에 로그인할 수 있습니다.', btn: 'DATASMITH 로그인하기', ignore: '직접 로그인을 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다.' },
    en: { h: 'Welcome back.\nSign in to continue.', p: 'We received a request to sign in to DATASMITH.\nSelect the button below to sign in to your account.', btn: 'Sign in to DATASMITH', ignore: 'If you did not request this, you can ignore this email.' } },
  { file: '4-change-email', name: 'Change email address', subj: { ko: '[DATASMITH] 이메일 주소 변경 확인', en: '[DATASMITH] Confirm your new email', ew: '[Everwalk] Confirm your new email' },  eyebrow: 'EMAIL ADDRESS CHANGE',
    ko: { h: '이메일 주소 변경을\n확인해 주시길 바랍니다.', p: '{{ .Email }} 계정의 로그인 이메일 주소를 변경하려는 요청을 받았습니다.\n아래 버튼을 눌러 변경을 확인해 주시길 바랍니다.', box: '이메일 주소 변경을 마치려면 확인이 필요합니다.', btn: '이메일 변경 확인하기', ignore: '직접 요청하지 않으셨다면 이 메일은 무시하시고, 계정 보안을 위해 비밀번호를 변경해 주시길 바랍니다.' },
    en: { h: 'Confirm your new\nemail address.', p: 'We received a request to change the sign-in email for {{ .Email }}.\nSelect the button below to confirm the change.', box: 'The change is complete once you confirm.', btn: 'Confirm email change', ignore: 'If you did not request this, ignore this email and change your password to keep your account secure.' } },
  { file: '5-reset-password', name: 'Reset password', subj: { ko: '[DATASMITH] 비밀번호 재설정 안내', en: '[DATASMITH] Reset your password', ew: '[Everwalk] Reset your password' },  eyebrow: 'PASSWORD RESET',
    ko: { h: '비밀번호를\n새로 정해 주시길 바랍니다.', p: '비밀번호 재설정 요청을 받았습니다.\n아래 버튼을 눌러 새 비밀번호를 정할 수 있습니다.', box: '안전한 계정 이용을 위해 새 비밀번호를 정해 주시길 바랍니다.', btn: '새 비밀번호 정하기', ignore: '직접 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다. 비밀번호는 변경되지 않습니다.' },
    en: { h: 'Set a new password.', p: 'We received a request to reset your password.\nSelect the button below to choose a new one.', box: 'Choose a new password to keep your account secure.', btn: 'Set new password', ignore: 'If you did not request this, you can ignore this email. Your password will not change.' } },
  { file: '6-reauthentication', name: 'Reauthentication', subj: { ko: '[DATASMITH] 본인 확인 번호', en: '[DATASMITH] Your verification code', ew: '[Everwalk] Your verification code' },  eyebrow: 'IDENTITY VERIFICATION',
    ko: { h: '본인 확인이 필요합니다.', p: '요청하신 작업을 계속하려면\n아래 본인 확인 번호를 입력해 주시길 바랍니다.', code: '본인 확인 번호', ignore: '직접 요청하지 않으셨다면 이 메일은 무시하시고, 계정 보안을 위해 비밀번호를 변경해 주시길 바랍니다.' },
    en: { h: 'Verify that it is you.', p: 'To continue, enter the verification code below.', code: 'VERIFICATION CODE', ignore: 'If you did not request this, ignore this email and change your password to keep your account secure.' } },
];
const dir = path.join(ROOT, 'docs/mail-templates');
fs.mkdirSync(dir, { recursive: true });
const out = T.map((t) => {
  const v = { ko: build(t, 'ko'), en: build(t, 'en'), ew: build(t, 'ew') };
  const body = pick(v.ew, v.en, v.ko), subject = pick(t.subj.ew, t.subj.en, t.subj.ko);
  fs.writeFileSync(path.join(dir, t.file + '.html'), body + '\n');
  return { name: t.name, file: t.file, subject, body, subj: t.subj, v };
});
fs.writeFileSync(path.join(dir, 'README.md'), '# 인증 메일 양식(상황별: DATASMITH 한국어 · DATASMITH 영어 · Everwalk)\n\n만드는 곳: `scripts/build-mail-templates.js` (여기 파일을 직접 고치지 않는다)\n\n고르는 기준: 계정의 `app` 이 `everwalk` 면 Everwalk 영어, `lang` 이 `en` 이면 DATASMITH 영어, 그 밖은 한국어.\n\n| Supabase 양식 | 파일 |\n|---|---|\n' + out.map((t) => '| ' + t.name + ' | ' + t.file + '.html |').join('\n') + '\n\n제목(Subject)은 `subjects.txt`.\n');
fs.writeFileSync(path.join(dir, 'subjects.txt'), out.map((t) => t.name + '\n' + t.subject).join('\n\n') + '\n');
fs.writeFileSync(path.join(dir, 'all.json'), JSON.stringify(out));
fs.writeFileSync(path.join(ROOT, 'datasmith-asset-src/supabase/functions/mail-preview/templates.ts'), '// 만든 파일 — scripts/build-mail-templates.js 가 씁니다. 직접 고치지 않습니다. 상황 셋(한국어·영어·Everwalk)을 각각 한 통씩.\nexport const T: string[][] = ' + JSON.stringify([].concat.apply([], out.map((t) => [['ko', '한국어'], ['en', 'English'], ['ew', 'Everwalk']].map((k) => [t.name + ' · ' + k[1], t.subj[k[0]], t.v[k[0]]]))), null, 1) + ';\n');
console.log('mail templates: ' + out.length + ' x 3');
