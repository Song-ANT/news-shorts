"use client";

import React, { useState } from "react";
import {
  Search,
  Building2,
  Clock,
  Sparkles,
  X,
  Plus,
  TrendingUp,
} from "lucide-react";
import { CATEGORIES, POPULAR_COMPANIES } from "@/lib/categories";
import { CategoryId } from "@/types/news";

interface SearchTabProps {
  favoriteCompanies: string[];
  recentSearches: string[];
  onSearch: (query: string) => void;
  onSelectCategory: (cat: CategoryId) => void;
  onAddFavoriteCompany: (company: string) => void;
  onRemoveRecent: (term: string) => void;
}

type SearchFocus = "all" | "trend" | "context" | "recruit";

const FOCUS_OPTIONS: { id: SearchFocus; label: string; suffix: string }[] = [
  { id: "all", label: "전체", suffix: "" },
  { id: "trend", label: "최근 동향", suffix: "최근 동향" },
  { id: "context", label: "이전 정세·배경", suffix: "실적 전망 전략" },
  { id: "recruit", label: "채용·면접", suffix: "채용 인재상" },
];

export function SearchTab({
  favoriteCompanies,
  recentSearches,
  onSearch,
  onSelectCategory,
  onAddFavoriteCompany,
  onRemoveRecent,
}: SearchTabProps) {
  const [input, setInput] = useState("");
  const [focus, setFocus] = useState<SearchFocus>("all");

  const runSearch = (baseTerm: string) => {
    const clean = baseTerm.trim();
    if (!clean) return;
    const focusOpt = FOCUS_OPTIONS.find((f) => f.id === focus);
    const fullQuery =
      focusOpt && focusOpt.suffix && !clean.includes(focusOpt.suffix)
        ? `${clean} ${focusOpt.suffix}`
        : clean;
    onSearch(fullQuery);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto no-scrollbar bg-zinc-950 px-4 pt-5 pb-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">
          기업 · 이슈 검색
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          회사명이나 키워드를 검색하면 검증된 실제 기사를 쇼츠로 모아드려요.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(input);
        }}
        className="space-y-2.5"
      >
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="회사명, 기업, 키워드 입력 (예: 삼성전자, 넥슨)"
            className="w-full rounded-2xl bg-zinc-900 border border-zinc-700/80 pl-10 pr-20 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="absolute right-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-zinc-950 font-semibold text-xs px-3.5 py-2 transition"
          >
            쇼츠 보기
          </button>
        </div>

        {/* Search Focus Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {FOCUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFocus(opt.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium border transition ${
                focus === opt.id
                  ? "bg-sky-500/20 border-sky-400/40 text-sky-300"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </form>

      {/* Favorite Companies */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-sky-400" />
            내 관심 기업 바로가기
          </h2>
          {input.trim() && !favoriteCompanies.includes(input.trim()) && (
            <button
              type="button"
              onClick={() => onAddFavoriteCompany(input.trim())}
              className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
            >
              <Plus className="w-3 h-3" />
              &apos;{input.trim()}&apos; 즐겨찾기 추가
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {favoriteCompanies.map((company) => (
            <button
              key={company}
              type="button"
              onClick={() => runSearch(company)}
              className="rounded-xl bg-sky-500/12 border border-sky-400/25 hover:bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-200 transition"
            >
              {company}
            </button>
          ))}
        </div>
      </section>

      {/* Recent Searches */}
      {recentSearches.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            최근 검색
          </h2>
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <div
                key={term}
                className="inline-flex items-center rounded-full bg-zinc-900 border border-zinc-800 pl-3 pr-1.5 py-1 text-xs text-zinc-300"
              >
                <button
                  type="button"
                  onClick={() => onSearch(term)}
                  className="hover:text-white pr-1"
                >
                  {term}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveRecent(term)}
                  className="p-0.5 text-zinc-500 hover:text-zinc-200"
                  aria-label="삭제"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Popular Companies for Job Seekers */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          취업 인기 기업 동향
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {POPULAR_COMPANIES.map((company) => (
            <button
              key={company}
              type="button"
              onClick={() => runSearch(company)}
              className="flex items-center justify-between rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 px-3.5 py-2.5 text-left transition"
            >
              <span className="text-xs font-medium text-zinc-200">
                {company}
              </span>
              <Search className="w-3 h-3 text-zinc-500" />
            </button>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          카테고리별 신문쇼츠
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`rounded-2xl bg-gradient-to-br ${cat.accent} border border-zinc-800 hover:border-zinc-600 p-3.5 text-left transition`}
            >
              <div className="text-lg mb-1">{cat.emoji}</div>
              <div className="text-xs font-bold text-white">{cat.label}</div>
              <div className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2 leading-snug">
                {cat.description}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
