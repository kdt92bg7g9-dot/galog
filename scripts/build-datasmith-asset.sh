#!/usr/bin/env bash
# DATASMITH Asset(구 LIVFOLIO) 를 /datasmith-asset/ 하위 경로로 빌드해 통합 사이트에 끼웁니다.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# 소스(datasmith-asset-src)가 저장소에 있으면 빌드하고,
# 없으면 저장소에 커밋된 빌드 결과물(datasmith-asset/)을 그대로 사용합니다.
# (배포 패키지에는 빌드 결과물만 포함됩니다 — Netlify에서도 이 경우 빌드를 건너뜁니다)
if [ -d "$ROOT/datasmith-asset-src" ]; then
  cd "$ROOT/datasmith-asset-src"
  NEXT_PUBLIC_BASE_PATH=/datasmith-asset npm run build
  rm -rf "$ROOT/datasmith-asset"
  cp -r out "$ROOT/datasmith-asset"
  echo "[OK] datasmith-asset 소스 빌드 완료"
elif [ -f "$ROOT/datasmith-asset/index.html" ] || [ -d "$ROOT/datasmith-asset/_next" ]; then
  echo "[SKIP] datasmith-asset-src 가 저장소에 없어, 커밋된 빌드 결과물(datasmith-asset/)을 그대로 사용합니다."
else
  echo "[ERROR] datasmith-asset-src 소스도, 빌드 결과물(datasmith-asset/)도 저장소에 없습니다." >&2
  echo "        배포 패키지(zip)를 저장소 루트에 풀었는지 확인해 주세요." >&2
  exit 1
fi
