# GitHub 저장소로 배포 전환 (v1.9.2)

1. GitHub에서 **Private** 저장소를 만듭니다. (이름 예: assetly)
2. 코드를 올립니다. 아이폰만 있으면 Codespaces, 컴퓨터가 있으면 GitHub Desktop 사용.
3. Netlify > 기존 사이트(leafy-phoenix-ebf722) > Site configuration > Build & deploy > Link repository 로 **기존 사이트에 연결**합니다. 새 사이트를 만들면 주소와 설정이 바뀝니다.
4. Netlify > Site configuration > Environment variables 에 공개 값 2개를 넣습니다.
5. Deploys > Trigger deploy > Clear cache and deploy site 로 첫 배포를 실행합니다.

이 저장소에는 GitHub Actions 배포 파일을 넣지 않았습니다. Netlify가 직접 빌드하므로 한 번만 배포됩니다.
