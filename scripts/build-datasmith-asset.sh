#!/usr/bin/env bash
# DATASMITH Asset(구 LIVFOLIO) 를 /asset/ 하위 경로로 빌드해 통합 사이트에 끼웁니다.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# [v2.34.4] 배포 안전장치: Netlify 는 '#' 또는 비ASCII(한글 깨짐 등) 파일명이 하나라도 있으면 배포 전체를 거부합니다.
# (zip 을 덮어 풀면 옛 파일이 남을 수 있어) 빌드 시작 전에 해당 파일을 제거합니다 — 소스·문서용 파일이며 사이트 동작과 무관합니다.
BAD=$(LC_ALL=C find "$ROOT" \( -path '*/node_modules' -o -path '*/.git' \) -prune -o -type f \( -name '*#*' -o -name '*[! -~]*' \) -print 2>/dev/null || true)
if [ -n "$BAD" ]; then
  echo "[정리] 배포 불가 파일명 제거:"
  echo "$BAD" | while IFS= read -r f; do echo "  - ${f#$ROOT/}"; rm -f -- "$f"; done
fi

# 소스(datasmith-asset-src)가 저장소에 있으면 빌드하고,
# 없으면 저장소에 커밋된 빌드 결과물(datasmith-asset/)을 그대로 사용합니다.
# (배포 패키지에는 빌드 결과물만 포함됩니다 — Netlify에서도 이 경우 빌드를 건너뜁니다)
if [ -d "$ROOT/datasmith-asset-src" ]; then
  cd "$ROOT/datasmith-asset-src"
  # Netlify 등 CI 환경에서는 lockfile 기반으로 항상 새로 설치하고,
  # 로컬에서는 node_modules 가 없을 때만 설치합니다. (next: not found, exit 127 방지)
  if [ -n "$NETLIFY" ] || [ ! -d node_modules ]; then
    echo "[설치] datasmith-asset-src 의존성 설치(npm ci)..."
    npm ci --no-audit --no-fund
  fi
  NODE_OPTIONS=--max-old-space-size=3072 NEXT_PUBLIC_BASE_PATH=/asset npm run build
  rm -rf "$ROOT/asset"
  cp -r out "$ROOT/asset"
  # 예전 토론장(커뮤니티)은 닫음(2026-11-20 대표 지시 — 구글 플레이 심사 대비): 만들 때마다 맨 앞에 장부로 보내는 한 줄을 넣습니다
  node -e "const f=process.argv[1],fs=require('fs');let s=fs.readFileSync(f,'utf8');if(!s.includes('ds-closed-community'))s=s.replace('<head>','<head><script id=\"ds-closed-community\">location.replace(\"/semteo/\")</script>');fs.writeFileSync(f,s)" "$ROOT/asset/community/index.html"
  echo "[OK] datasmith-asset 소스 빌드 완료"
elif [ -f "$ROOT/asset/index.html" ] || [ -d "$ROOT/asset/_next" ]; then
  echo "[SKIP] datasmith-asset-src 가 저장소에 없어, 커밋된 빌드 결과물(datasmith-asset/)을 그대로 사용합니다."
else
  echo "[ERROR] datasmith-asset-src 소스도, 빌드 결과물(datasmith-asset/)도 저장소에 없습니다." >&2
  echo "        배포 패키지(zip)를 저장소 루트에 풀었는지 확인해 주세요." >&2
  exit 1
fi
