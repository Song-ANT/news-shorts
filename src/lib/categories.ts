import { CategoryDef, CategoryId } from "@/types/news";

export const CATEGORIES: CategoryDef[] = [
  {
    id: "korea",
    label: "국내 정세",
    emoji: "🇰🇷",
    query: "대한민국 주요 뉴스 정책 경제 사회",
    description: "오늘 우리나라 핵심 이슈와 사회·정책 흐름",
    accent: "from-sky-500/30 via-blue-600/20 to-slate-950",
  },
  {
    id: "ai",
    label: "AI 동향",
    emoji: "🤖",
    query: "인공지능 AI 최신 기술 동향 모델",
    description: "생성형 AI, LLM, 빅테크 AI 경쟁과 신기술",
    accent: "from-violet-500/30 via-fuchsia-600/20 to-slate-950",
  },
  {
    id: "game",
    label: "게임 산업",
    emoji: "🎮",
    query: "게임 업계 신작 동향 넥슨 크래프톤 엔씨",
    description: "국내외 게임사 실적, 신작, 플랫폼 트렌드",
    accent: "from-emerald-500/30 via-teal-600/20 to-slate-950",
  },
  {
    id: "tech",
    label: "IT·기술",
    emoji: "⚡",
    query: "IT 기술 반도체 클라우드 빅테크 트렌드",
    description: "반도체, 클라우드, 소프트웨어, 모빌리티 혁신",
    accent: "from-amber-500/30 via-orange-600/20 to-slate-950",
  },
  {
    id: "economy",
    label: "경제·기업",
    emoji: "📈",
    query: "한국 경제 기업 실적 산업 동향",
    description: "거시경제, 금리, 주요 대기업·스타트업 동향",
    accent: "from-rose-500/30 via-pink-600/20 to-slate-950",
  },
  {
    id: "job",
    label: "취업·채용",
    emoji: "💼",
    query: "대기업 채용 취업 시장 공채 트렌드",
    description: "기업 채용 동향, 직무 트렌드, 취업 시장 변화",
    accent: "from-indigo-500/30 via-cyan-600/20 to-slate-950",
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryDef> = CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  },
  {} as Record<CategoryId, CategoryDef>
);

export const POPULAR_COMPANIES = [
  "삼성전자",
  "SK하이닉스",
  "네이버",
  "카카오",
  "현대자동차",
  "넥슨",
  "크래프톤",
  "토스",
  "쿠팡",
  "LG에너지솔루션",
];
