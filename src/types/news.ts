export type CategoryId = "korea" | "ai" | "game" | "tech" | "economy" | "job";

export interface CategoryDef {
  id: CategoryId;
  label: string;
  emoji: string;
  query: string;
  description: string;
  accent: string;
}

export interface RawNewsCandidate {
  id: string;
  title: string;
  rssUrl: string;
  source: string;
  pubDate: string;
  snippet: string;
}

export interface VerifiedShortCard {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  url: string;
  verified: boolean;
  httpStatus: number;
  thumbnail: string | null;
  summaryPoints: string[];
  contextNote: string;
  interviewTip: string;
  keywords: string[];
  queryContext: string;
  summarizedBy: "gemini" | "extractive";
}

export interface ScrapItem {
  id: string;
  savedAt: string;
  card: VerifiedShortCard;
}

export interface ScrapFolder {
  id: string;
  name: string;
  createdAt: string;
  items: ScrapItem[];
}

export interface UserPreferences {
  selectedCategories: CategoryId[];
  favoriteCompanies: string[];
  recentSearches: string[];
  readArticleIds: string[];
  dailyGoal: number;
  lastDailyDate: string;
}

export interface StoreData {
  folders: ScrapFolder[];
  preferences: UserPreferences;
}
