#!/usr/bin/env bash
# DATASMITH Asset(구 LIVFOLIO) 를 /datasmith-asset/ 하위 경로로 빌드해 통합 사이트에 끼웁니다.
set -e
cd "$(dirname "$0")/../datasmith-asset-src"
NEXT_PUBLIC_BASE_PATH=/datasmith-asset npm run build
rm -rf ../datasmith-asset
cp -r out ../datasmith-asset
echo "[OK] datasmith-asset 빌드 완료"
