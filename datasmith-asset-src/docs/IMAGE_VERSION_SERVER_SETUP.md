# 이메일 변경이 동작하는 데 필요한 서버 설정 (운영자 확인용)

앱 화면은 v2.2.8부터 정상입니다. 메일 변경이 여전히 완료되지 않으면 아래 순서로 확인하시길 바랍니다.

1. **URL Configuration** — Supabase 대시보드 → Authentication → URL Configuration
   - Site URL: 실제 배포 주소(예: `https://<배포도메인>`)인지 확인합니다. `localhost`로 되어 있으면 메일 링크가 폰에서 열리지 않습니다.
   - Redirect URLs: 다음 세 가지가 있어야 합니다.
     - `https://<배포도메인>/auth/confirm/` (이메일 변경 완료 화면)
     - `https://<배포도메인>/reset/` (비밀번호 재설정)
     - `https://<배포도메인>/login/` (가입 확인)
2. **Confirm email changes** — Authentication → Providers → Email
   - 「Confirm email changes」가 켜져 있어야 확인 링크 방식으로 변경됩니다(권장).
   - 「Secure email change」가 켜져 있으면 **예전 주소 메일의 링크까지 눌러야** 완료됩니다. 예전 주소를 더 쓸 수 없다면 이 설정을 끄고 새 주소 링크만으로 완료하시길 바랍니다.
3. **SMTP** — Project Settings → Authentication → SMTP
   - 기본 발송 서비스는 시간당 발송 수가 적어 메일이 누락될 수 있습니다. 외부 SMTP(예: Resend, Postmark)를 연결하면 안정적입니다.
4. **메일 템플릿** — Authentication → Emails → 「Confirm email change」
   - 기본 값(`{{ .ConfirmationURL }}`)을 유지하면 됩니다. 앱이 완료 화면(`/auth/confirm/`)까지 처리합니다.
