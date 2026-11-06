/** @type {import('next').NextConfig} */
// Supabase 연결값 2개는 "공개되어도 되는" 값입니다.
// 브라우저에 그대로 내려가는 값이라 저장소에 있어도 안전합니다(실제 보안은 서버의 RLS가 담당).
// 이렇게 기본값을 넣어두면, 배포 화면에서 환경 변수를 따로 입력하지 않아도 앱이 서버에 연결됩니다.
// 다른 프로젝트로 옮길 때는 환경 변수(NEXT_PUBLIC_*)를 넣으면 그 값이 항상 우선합니다.
const DEFAULT_SUPABASE_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';

const nextConfig = {
  reactStrictMode: true,
  // 정적 내보내기: `npm run build` 하면 out/ 폴더에 완성된 웹사이트 파일이 생깁니다.
  // 이 폴더를 그대로 올리면 서버 없이도 인터넷에 공개할 수 있습니다.
  output: 'export',
  // /datasmith-asset/ 하위 경로 배포용 (통합 사이트). 루트 배포 시 NEXT_PUBLIC_BASE_PATH 를 비우면 됩니다.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_KEY,
  },
};

export default nextConfig;
