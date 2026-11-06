#!/usr/bin/env bash
# LIVFOLIO 를 /livfolio/ 하위 경로로 빌드해 통합 사이트에 끼웁니다.
# Netlify Git 연동 배포 시 netlify.toml 의 build.command 가 이 스크립트를 실행합니다.
set -euo pipefail
cd "$(dirname "$0")/../livfolio-src"
npm ci
NEXT_PUBLIC_BASE_PATH=/livfolio npm run build
cd ..
rm -rf livfolio
cp -r livfolio-src/out livfolio
