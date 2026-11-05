# ASSETLY 자동 배포 연결 안내

## 준비된 것 / 아직 안 된 것
코드 변경 → GitHub main에 반영 → 자동 검사 → 성공한 빌드만 기존 Netlify 사이트에 게시하는 파일이 준비돼 있습니다.
현재 이 대화에는 GitHub 코드 쓰기 권한과 Netlify 게시 권한이 없습니다. 등록한 사이트 ID는 주소표이지 비밀번호가 아닙니다. 자동 반영이나 실제 배포가 활성화됐다는 뜻이 아닙니다. Genspark GitHub 커넥터도 현재 연결되지 않았고, 해당 커넥터가 코드 commit/push까지 지원한다고 확인한 상태가 아닙니다. 단순 연결만으로 이 대화의 변경이 GitHub에 자동 저장되지는 않습니다.

## 추천 구성
- 비공개 GitHub 저장소에 이 소스의 assetly 폴더 **안에 있는 내용**을 저장소 최상위에 넣습니다. package.json과 .github 폴더가 최상위여야 합니다.
- 코드 쓰기가 가능한 개발 작업공간에서 해당 저장소를 연결하고, 그 공간에 안전한 인증을 한 번 설정합니다. 이 대화가 그 권한을 자동 상속한다고 가정하지 않습니다.
- GitHub Actions가 검사와 Netlify 게시를 담당합니다. Netlify의 Git 자동 빌드까지 함께 활성화하면 중복 배포될 수 있으므로 둘 중 한 방식만 사용합니다.
- 화면 변경은 검증/배포가 끝난 뒤 반영됩니다. 타이핑 중인 요구사항이 테스트 없이 즉시 운영에 반영되는 구조는 아닙니다.

## 기존 Netlify 대상
- 이름: leafy-phoenix-ebf722
- Site ID: 797a3e0b-f84d-4e40-88a4-fcf75193c4d6
- 배포 스크립트는 이 ID와 이름을 대조하며 새 사이트를 만들지 않습니다.

## GitHub Actions를 쓰는 경우
저장소 Settings → Secrets and variables → Actions에서 설정합니다.
Variables 탭:
- NEXT_PUBLIC_SUPABASE_URL: 기존 Supabase Project URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY: 기존 publishable 키
Secrets 탭:
- NETLIFY_AUTH_TOKEN: 사용자가 Netlify에서 발급한 게시 권한 토큰

토큰은 GitHub Secret 입력창에만 넣으세요. 채팅, 코드, .env.example, NEXT_PUBLIC_ 변수에 넣지 마세요. 배포 권한은 서비스 요금/사용량 증가와 운영 사이트 변경을 허용하므로 승인 대상을 확인해야 합니다.

`.github/workflows/release.yml`은 main push/수동 실행에서 검사 후 게시합니다. PR은 검사만 수행합니다. 타입·단위 테스트·SQL 회귀·빌드·비밀 키 검사·브라우저 테스트·운영 의존성 보안 검사 실패 시 게시하지 않습니다. 첫 실행에서는 브라우저 설치가 필요해 시간이 더 걸립니다. CI는 로컬 DB와 테스트용 인증/사진 저장소를 사용하며 실제 운영 계정 보안 검증은 별도입니다.

## 대안: Netlify Git 자동 빌드
기존 프로젝트 → Project configuration → Developer settings → Continuous deployment → Repository → Link repository.
GitHub 저장소와 main을 선택하고 빌드 명령 `npm run deploy:check`, 게시 폴더 `out`을 지정합니다. Supabase 공개 환경변수 2개를 Netlify에 설정합니다.
이 대안을 선택하면 GitHub Actions의 게시 단계를 비활성화해 중복 게시를 막아야 합니다. 아직 어느 경로도 실제 권한 연결·운영 게시를 검증하지 않았습니다.

## 안전한 운영
- DB 구조 변경 SQL은 웹 배포와 구분합니다. 파괴적 마이그레이션을 승인 없이 자동 실행하지 않습니다.
- 이전 Netlify 배포로 되돌리기는 가능하지만 DB 변경까지 저절로 되돌아가지 않습니다. 데이터와 하위 호환성을 확인해야 합니다.
- 운영 메일/비밀번호·DB 비밀번호·Supabase 관리자 키를 채팅에 보내지 마세요.

공식 근거:
https://docs.netlify.com/build/git-workflows/repo-permissions-linking/
https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/
