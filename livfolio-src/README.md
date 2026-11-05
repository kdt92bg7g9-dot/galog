# LIVFOLIO (리브폴리오)

개인 자산을 등록하고, 감가상각·일일 사용 비용·처분 손익·중고 판매글까지 한 곳에서 관리하는 모바일 우선 웹 애플리케이션입니다.
슬로건: **Every Asset. One Place.**

- 현재 버전: 2.1.10
- 기술: Next.js 15 (정적 내보내기) · TypeScript · Tailwind CSS · Supabase(Auth/DB/Storage)
- 배포: Netlify (이 저장소와 연결하면 `main` 브랜치에 커밋할 때 자동 빌드·배포)

## 올리는 방법 (한 번만)

1. 이 zip 파일 하나만 압축을 풉니다.
2. GitHub 저장소(`kdt92bg7g9-dot/assetly`) **루트**에 내용물을 올리고 Commit 합니다.
   - 컴퓨터: 폴더째 끌어다 놓기 / 아이폰: Codespaces에서 업로드 후 `git add -A && git commit -m "LIVFOLIO v2.1.10" && git push`
   - `out/`, `node_modules/`, `.env.local`은 이 zip에 들어 있지 않습니다(올릴 필요 없음).
3. Netlify(`leafy-phoenix-ebf722`)가 저장소를 감지해 자동으로 `npm run build` → `out` 폴더를 배포합니다. ZIP을 따로 끌어다 놓을 필요가 없습니다.

> 앞으로 모든 버전은 이 **zip 한 개**로만 전달됩니다.

## 꼭 필요한 환경 변수 (Netlify 화면에 입력)

| 이름 | 설명 | 공개 여부 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://프로젝트.supabase.co` | 공개 (브라우저에 들어가는 것이 정상) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable(anon) 키 | 공개 |

**절대 저장소에 넣으면 안 되는 값:** 데이터베이스 비밀번호, `service_role`/secret 키, `postgres://` 연결 문자열, Netlify 토큰.
`.env.local` 파일은 `.gitignore`에 의해 커밋되지 않습니다.

## 로컬에서 확인 (컴퓨터가 있을 때)

```bash
npm ci
npm run dev        # http://localhost:3000
npm run verify     # 타입 검사 + 테스트 + 빌드 + 비밀 값 검사
```

## 폴더

- `app/` 화면 (Next.js App Router)
- `components/` 화면 부품
- `lib/` 계산·저장·동기화 로직
- `supabase/` 서버 SQL과 함수
- `tests/` 자동 테스트
- `docs/` 버전별 작업 기록
