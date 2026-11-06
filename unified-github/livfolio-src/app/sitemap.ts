import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

// 정적 사이트맵: 공개해서 검색에 노출해도 되는 화면만 입력합니다.
// 개인 자산·처분 화면은 검색에 나오면 되지 않므로 제외합니다.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (!base) return [];
  const lastModified = new Date('2026-10-30');
  return [
    { url: `${base}/`, lastModified, changeFrequency: 'monthly', priority: 1 },
    { url: `${base}/disposals/methods/`, lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: 'https://livera-project.netlify.app/policies/privacy.html', lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: 'https://livera-project.netlify.app/policies/terms.html', lastModified, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
