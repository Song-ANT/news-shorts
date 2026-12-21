"use client";

import React, { useState } from "react";
import {
  Check,
  Plus,
  X,
  SlidersHorizontal,
  Building2,
  RotateCcw,
  Info,
} from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { CategoryId, UserPreferences } from "@/types/news";

interface ProfileTabProps {
  preferences: UserPreferences;
  totalScraps: number;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
}

export function ProfileTab({
  preferences,
  totalScraps,
  onUpdatePreferences,
}: ProfileTabProps) {
  const [newCompany, setNewCompany] = useState("");

  const toggleCategory = async (catId: CategoryId) => {
    const current = preferences.selectedCategories;
    const exists = current.includes(catId);
    let next: CategoryId[];
    if (exists) {
      if (current.length <= 1) return; // Keep at least 1 category
      next = current.filter((c) => c !== catId);
    } else {
      next = [...current, catId];
    }
    await onUpdatePreferences({ selectedCategories: next });
  };

  const addCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCompany.trim();
    if (!clean) return;
    if (!preferences.favoriteCompanies.includes(clean)) {
      await onUpdatePreferences({
        favoriteCompanies: [clean, ...preferences.favoriteCompanies],
      });
    }
    setNewCompany("");
  };

  const removeCompany = async (company: string) => {
    await onUpdatePreferences({
      favoriteCompanies: preferences.favoriteCompanies.filter(
        (c) => c !== company
      ),
    });
  };

  return (
    <div className="flex-1 h-full overflow-y-auto no-scrollbar bg-zinc-950 px-4 pt-5 pb-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">
          개인화 설정
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          나에게 맞는 데일리 신문쇼츠 카테고리와 관심 기업을 설정하세요.
        </p>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3.5">
          <p className="text-[11px] text-zinc-400">읽은 신문쇼츠</p>
          <p className="text-xl font-bold text-white mt-0.5">
            {preferences.readArticleIds.length}
            <span className="text-xs font-normal text-zinc-400 ml-1">편</span>
          </p>
        </div>
        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3.5">
          <p className="text-[11px] text-zinc-400">스크랩한 기사</p>
          <p className="text-xl font-bold text-amber-300 mt-0.5">
            {totalScraps}
            <span className="text-xs font-normal text-zinc-400 ml-1">개</span>
          </p>
        </div>
      </div>

      {/* Interest Categories */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
          데일리 쇼츠 관심 카테고리 (최소 1개)
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((cat) => {
            const active = preferences.selectedCategories.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => void toggleCategory(cat.id)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 border text-left transition ${
                  active
                    ? "bg-sky-500/15 border-sky-400/40 text-white"
                    : "bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-sky-400" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Favorite Companies */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-emerald-400" />
          관심 기업 관리
        </h2>
        <form onSubmit={addCompany} className="flex items-center gap-2">
          <input
            type="text"
            value={newCompany}
            onChange={(e) => setNewCompany(e.target.value)}
            placeholder="관심 회사명 추가 (예: 현대자동차)"
            className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!newCompany.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-zinc-100 text-zinc-950 font-semibold text-xs px-3 py-2 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            추가
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {preferences.favoriteCompanies.map((company) => (
            <span
              key={company}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 border border-zinc-700/80 pl-3 pr-2 py-1 text-xs text-zinc-200"
            >
              {company}
              <button
                type="button"
                onClick={() => void removeCompany(company)}
                className="text-zinc-500 hover:text-rose-400"
                aria-label={`${company} 삭제`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Info & Reset */}
      <section className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div className="text-[11.5px] text-zinc-400 leading-relaxed space-y-1">
            <p className="font-semibold text-zinc-200">
              실제 기사 검증 & 선택형 AI 요약
            </p>
            <p>
              신문쇼츠는 실제 뉴스 RSS에서 기사를 수집하고 원문 링크가 열리는지
              직접 검증한 뒤 표시합니다. <code className="text-sky-300">.env.local</code>에{" "}
              <code className="text-sky-300">GEMINI_API_KEY</code>를 넣으면 AI
              심층 요약이 자동으로 활성화됩니다.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onUpdatePreferences({ readArticleIds: [] })}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 py-2 text-xs font-medium text-zinc-300 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          읽은 기사 기록 초기화
        </button>
      </section>
    </div>
  );
}
