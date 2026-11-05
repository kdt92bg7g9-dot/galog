# ASSETLY · Supabase 연결 안내 (v1.1)

## 0. 절대 하지 말 것
- 데이터베이스 비밀번호(`postgresql://postgres:[YOUR-PASSWORD]@...` 의 `[YOUR-PASSWORD]`)를 채팅·메신저·깃허브에 붙여넣지 마세요.
- `secret key` / `service_role` 키를 `.env.local` 에 넣지 마세요. 브라우저에 들어가면 모든 데이터에 접근할 수 있게 됩니다.
- 브라우저에 넣어도 되는 값은 딱 두 개입니다: Project URL, publishable(또는 legacy anon) 키.

## 1. 준비된 파일
- `supabase/migrations/202610300001_init.sql` — 표 생성 + RLS + 사진 저장소
- `supabase/SQL_EDITOR_init.sql` — 위와 같은 내용(붙여넣기용 사본)
- `.env.local` — 실제 값이 들어 있음 (커밋 금지)
- `.env.example` — 빈칸 양식

## 2. 방법 A — 대시보드에 붙여넣기 (가장 쉬움, 추천)
1. https://supabase.com/dashboard → 프로젝트 선택
2. 왼쪽 SQL Editor → New query
3. `supabase/SQL_EDITOR_init.sql` 전체 복사 → 붙여넣기 → Run
4. 성공하면 표 10개 + `evidence` 저장소가 만들어집니다.
5. 앱 → 설정 → 서버 연결 → 진단에서 "데이터 표 정상", "사진 저장소 정상" 확인

## 3. 방법 B — CLI (내 컴퓨터에서 직접)
```bash
# 1) 설치 (한 번만)
brew install supabase/tap/supabase        # 맥
# 또는 npm i -g supabase

# 2) 로그인 (브라우저가 열립니다. 비밀번호를 채팅에 쓰지 마세요)
supabase login

# 3) 이 프로젝트 폴더에서
cd assetly
supabase init          # 이미 supabase/ 폴더가 있으면 건너뜁니다
supabase link --project-ref rnyfvhttbqkuaixotloc
#   → DB 비밀번호를 물으면 직접 입력합니다. (화면에만, 대화창에는 절대 금지)

# 4) SQL 적용
supabase db push
```
`supabase db push` 는 `supabase/migrations/` 안의 SQL 을 순서대로 적용합니다.

## 4. Vercel 에 올릴 때 환경 변수
Vercel 프로젝트 → Settings → Environment Variables 에 2개 추가:
| 이름 | 값 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://rnyfvhttbqkuaixotloc.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_...` (publishable 키) |

- Environment: Production / Preview / Development 모두 체크
- 넣은 뒤 **Redeploy** 해야 반영됩니다. (NEXT_PUBLIC_ 값은 빌드할 때 코드에 박히기 때문)
- Netlify 라면 Site configuration → Environment variables 에 같은 2개를 넣고 Deploys → Trigger deploy.

## 5. 인증(로그인) 설정 확인
Supabase 대시보드 → Authentication → URL Configuration
- Site URL: 실제 서비스 주소 (예: `https://assetly.netlify.app`)
- Redirect URLs 에 추가:
  - `https://내주소/login/`
  - `https://내주소/reset/`
  - `http://localhost:3000/**` (개발용)
이 두 주소가 빠지면 메일 확인·비밀번호 재설정 링크가 엉뚱한 곳으로 갑니다.

이메일 확인을 끄고 싶으면 Authentication → Providers → Email → "Confirm email" 을 끕니다.
(운영에서는 켜 두는 것을 권합니다.)

## 6. 확인 체크리스트
- [ ] 앱 → 설정 → 서버 연결 → 진단: 5줄 모두 정상
- [ ] 로그인 화면에서 가입 → 받은 메일의 링크 클릭 → 로그인됨
- [ ] 설정에서 "이 기기 기록을 서버로 올리기" → 서버 자산 수가 기기와 같음
- [ ] 다른 기기(또는 시크릿 창)에서 로그인 → "서버 기록을 이 기기로 내려받기" → 목록 보임
- [ ] Supabase → Table Editor → assets 표에 내 자산이 보임
- [ ] 로그아웃 상태에서 다른 사람 계정으로 로그인하면 앞 사람 자산이 안 보임 (RLS 확인)

## 7. 지금 단계에서 안 되는 것 (정직하게)
- 증빙 사진의 서버 업로드: 표(`evidence`)와 저장소(`evidence` 버킷)는 만들어지지만, 앱은 아직 사진을 기기에만 저장합니다.
- 요금제(베이직/프로) 실제 결제: 화면만 있고 결제는 미연결.
- 자동 동기화(실시간 반영): 지금은 사용자가 "올리기/내려받기"를 누를 때만 됩니다.
