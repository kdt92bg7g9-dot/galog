#!/usr/bin/env bash
# DATASMITH Asset(구 LIVFOLIO) 를 /datasmith-asset/ 하위 경로로 빌드해 통합 사이트에 끼웁니다.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# 배포 파일명 검사 — Netlify 는 '#' 등 URL 예약문자가 포함된 파일명을 거부합니다.
BAD="$(find "$ROOT" -path "*/node_modules" -prune -o -name '*#*' -print | head -5)"
if [ -n "$BAD" ]; then
  echo "[ERROR] 배포할 수 없는 파일명이 있습니다 (Netlify: Invalid filename):" >&2
  echo "$BAD" >&2
  echo "        파일명에서 '#' 과 비ASCII 문자를 제거하세요." >&2
  exit 1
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
  NODE_OPTIONS=--max-old-space-size=3072 NEXT_PUBLIC_BASE_PATH=/datasmith-asset npm run build
  rm -rf "$ROOT/datasmith-asset"
  cp -r out "$ROOT/datasmith-asset"
  # 재생성된 HTML 에 디자인 시스템 링크를 다시 주입 (주입 누락 방지)
  node "$ROOT/scripts/inject-ds.mjs" "$ROOT/datasmith-asset"
  echo "[OK] datasmith-asset 소스 빌드 완료"
elif [ -f "$ROOT/datasmith-asset/index.html" ] || [ -d "$ROOT/datasmith-asset/_next" ]; then
  echo "[SKIP] datasmith-asset-src 가 저장소에 없어, 커밋된 빌드 결과물(datasmith-asset/)을 그대로 사용합니다."
else
  echo "[ERROR] datasmith-asset-src 소스도, 빌드 결과물(datasmith-asset/)도 저장소에 없습니다." >&2
  echo "        배포 패키지(zip)를 저장소 루트에 풀었는지 확인해 주세요." >&2
  exit 1
fi
