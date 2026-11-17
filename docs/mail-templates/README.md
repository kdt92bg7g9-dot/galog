# 인증 메일 양식(상황별: DATASMITH 한국어 · DATASMITH 영어 · Everwalk)

만드는 곳: `scripts/build-mail-templates.js` (여기 파일을 직접 고치지 않는다)

고르는 기준: 계정의 `app` 이 `everwalk` 면 Everwalk 영어, `lang` 이 `en` 이면 DATASMITH 영어, 그 밖은 한국어.

| Supabase 양식 | 파일 |
|---|---|
| Confirm sign up | 1-confirm-signup.html |
| Invite user | 2-invite-user.html |
| Magic link or OTP | 3-magic-link.html |
| Change email address | 4-change-email.html |
| Reset password | 5-reset-password.html |
| Reauthentication | 6-reauthentication.html |

제목(Subject)은 `subjects.txt`.
