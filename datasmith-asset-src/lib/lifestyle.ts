// 생활 방식 모드 11가지 — 개인 사용자 기준, 서로 배타적이지 않고 조합 가능
import type { LifestyleModeKey } from './types';

export type LifestyleMode = {
  key: LifestyleModeKey;
  name: string;
  emoji: string;
  goal: string;
  focus: string[];
};

export const LIFESTYLE_MODES: LifestyleMode[] = [
  {
    key: 'light',
    name: 'Light Mode · 가볍게 관리',
    emoji: '🌤️',
    goal: '자산 관리에 시간을 많이 쓰지 않고 핵심 정보만 빠르게 확인합니다.',
    focus: ['3단계 빠른 등록', '간단한 요약 대시보드', '최소한의 알림'],
  },
  {
    key: 'minimalist',
    name: 'Minimalist Mode · 미니멀 라이프',
    emoji: '🕊️',
    goal: '불필요한 자산과 중복 자산을 살펴보고 필요한 것에 집중합니다.',
    focus: ['중복 자산 확인', '장기 미사용 자산 검토', '정리 제안(사용자 요청 시)'],
  },
  {
    key: 'smart_consumer',
    name: 'Smart Consumer Mode · 합리적 소비',
    emoji: '🧠',
    goal: '새로 사기 전에 이미 가진 자산을 먼저 확인합니다.',
    focus: ['비슷한 자산 검색', '중복 구매 가능성 안내', '기존 제품 활용 제안'],
  },
  {
    key: 'maximizer',
    name: 'Maximizer Mode · 최대 활용',
    emoji: '⚡',
    goal: '보유 자산을 더 효율적으로 활용합니다.',
    focus: ['자산별 사용 목적 기록', '활용 방법 제안', '사용 효율 점검'],
  },
  {
    key: 'saver',
    name: 'Saver Mode · 절약',
    emoji: '💰',
    goal: '구매 비용과 유지 비용을 확인하고 지출 효율을 높입니다.',
    focus: ['구매가·수리비 기록', '자산별 총비용 추적', '비용 리포트'],
  },
  {
    key: 'collector',
    name: 'Collector Mode · 수집가',
    emoji: '🏆',
    goal: '수집품의 버전·상태·희소성·가치 변화를 관리합니다.',
    focus: ['모델·버전 구분', '구성품 확인', '가치 평가 이력'],
  },
  {
    key: 'long_life',
    name: 'Long Life Mode · 오래 사용하기',
    emoji: '🌳',
    goal: '자산을 잘 관리하고 가능한 한 오래 사용합니다.',
    focus: ['정기 점검', '수리 이력', '보증 만료 알림'],
  },
  {
    key: 'life_curator',
    name: 'Life Curator Mode · 삶을 위한 자산',
    emoji: '🫶',
    goal: '경제적 가치뿐 아니라 개인적인 의미와 목표도 함께 관리합니다.',
    focus: ['보유 이유 기록', '개인 메모', '의미 있는 자산 표시'],
  },
  {
    key: 'resell_master',
    name: 'Resell Master Mode · 재판매',
    emoji: '🏷️',
    goal: '판매에 필요한 정보와 준비 과정을 효율적으로 정리합니다.',
    focus: ['중고 시세 참고', '상태 체크리스트', '판매 글 초안'],
  },
  {
    key: 'eco_life',
    name: 'Eco Life Mode · 친환경 생활',
    emoji: '🌱',
    goal: '재사용·수리·기부·재활용으로 자원 낭비를 줄입니다.',
    focus: ['수리 우선 검토', '기부 가능성 확인', '재활용 정보'],
  },
  {
    key: 'business_owner',
    name: 'Business Owner Mode · 자영업자',
    emoji: '🏪',
    goal: '매장·사업 장비와 고정비를 한곳에서 관리하고, 교체·처분 시점을 비용과 손익으로 판단합니다.',
    focus: ['월 고정비 총액', '장비 일일 비용', '보증 만료·교체 시점'],
  },
];

export function getMode(key: LifestyleModeKey): LifestyleMode {
  return LIFESTYLE_MODES.find((m) => m.key === key) ?? LIFESTYLE_MODES[0];
}
