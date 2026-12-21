"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  CategoryId,
  RawNewsCandidate,
  VerifiedShortCard,
} from "@/types/news";
import { CATEGORIES, CATEGORY_MAP } from "@/lib/categories";
import { ShortCard } from "@/components/ShortCard";

interface ShortsFeedProps {
  activeQuery: string | null;
  activeCategory: CategoryId;
  selectedCategories: CategoryId[];
  scrappedUrls: Set<string>;
  onSelectCategory: (cat: CategoryId) => void;
  onClearSearch: () => void;
  onOpenSearch: () => void;
  onScrap: (card: VerifiedShortCard) => void;
  onMarkRead: (cardId: string) => void;
}

export function ShortsFeed({
  activeQuery,
  activeCategory,
  selectedCategories,
  scrappedUrls,
  onSelectCategory,
  onClearSearch,
  onOpenSearch,
  onScrap,
  onMarkRead,
}: ShortsFeedProps) {
  const [cards, setCards] = useState<VerifiedShortCard[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [prefetching, setPrefetching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exhausted, setExhausted] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const queueRef = useRef<RawNewsCandidate[]>([]);
  const queryContextRef = useRef<string>("");
  const isFetchingRef = useRef(false);
  const sessionIdRef = useRef(0);

  const feedCategories =
    selectedCategories.length > 0
      ? CATEGORIES.filter((c) => selectedCategories.includes(c.id))
      : CATEGORIES;

  const verifyNextBatch = useCallback(
    async (targetCount: number, sessionId: number) => {
      if (isFetchingRef.current) return;
      if (queueRef.current.length === 0) {
        setExhausted(true);
        return;
      }

      isFetchingRef.current = true;
      setPrefetching(true);

      try {
        // Send up to 6 candidates to the verifier so it can quickly yield `targetCount` verified cards
        const slice = queueRef.current.slice(0, Math.max(targetCount * 3, 5));
        const res = await fetch("/api/news/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidates: slice,
            queryContext: queryContextRef.current,
            targetCount,
          }),
        });

        if (sessionId !== sessionIdRef.current) return;

        if (!res.ok) {
          throw new Error("기사 검증 서버 응답 오류");
        }

        const data = (await res.json()) as {
          cards: VerifiedShortCard[];
          consumedIds: string[];
        };

        if (sessionId !== sessionIdRef.current) return;

        const consumedSet = new Set(data.consumedIds || []);
        queueRef.current = queueRef.current.filter(
          (c) => !consumedSet.has(c.id)
        );

        if (data.cards && data.cards.length > 0) {
          setCards((prev) => {
            const existingUrls = new Set(prev.map((p) => p.url));
            const fresh = data.cards.filter((c) => !existingUrls.has(c.url));
            return [...prev, ...fresh];
          });
        }

        if (queueRef.current.length === 0) {
          setExhausted(true);
        }
      } catch {
        // Silent fail on background prefetch unless we have zero cards
      } finally {
        if (sessionId === sessionIdRef.current) {
          isFetchingRef.current = false;
          setPrefetching(false);
        }
      }
    },
    []
  );

  const loadFeed = useCallback(async () => {
    const mySession = ++sessionIdRef.current;
    isFetchingRef.current = false;
    queueRef.current = [];
    setCards([]);
    setActiveIndex(0);
    setExhausted(false);
    setErrorMsg(null);
    setInitialLoading(true);

    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }

    try {
      const params = new URLSearchParams();
      if (activeQuery) {
        params.set("q", activeQuery);
      } else {
        params.set("category", activeCategory);
      }
      params.set("limit", "24");

      const res = await fetch(`/api/news/candidates?${params.toString()}`);
      if (mySession !== sessionIdRef.current) return;

      if (!res.ok) {
        throw new Error("뉴스 목록을 불러오지 못했습니다.");
      }

      const data = (await res.json()) as {
        queryContext: string;
        candidates: RawNewsCandidate[];
      };

      if (mySession !== sessionIdRef.current) return;

      queryContextRef.current =
        activeQuery || CATEGORY_MAP[activeCategory]?.label || "최신 뉴스";
      queueRef.current = data.candidates || [];

      if (queueRef.current.length === 0) {
        setErrorMsg("검색된 최신 기사가 없습니다. 다른 키워드로 검색해 보세요.");
        setInitialLoading(false);
        return;
      }

      // 1) Quickly load the very first verified card so user doesn't wait
      await verifyNextBatch(1, mySession);
      if (mySession !== sessionIdRef.current) return;
      setInitialLoading(false);

      // 2) Immediately prefetch 2 more cards in the background!
      if (queueRef.current.length > 0) {
        void verifyNextBatch(2, mySession);
      }
    } catch (err) {
      if (mySession !== sessionIdRef.current) return;
      setErrorMsg(
        err instanceof Error ? err.message : "기사를 불러오는 중 오류가 발생했습니다."
      );
      setInitialLoading(false);
    }
  }, [activeCategory, activeQuery, verifyNextBatch]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  // Trigger background prefetch whenever fewer than 2 cards remain ahead of the user
  useEffect(() => {
    const remainingAhead = cards.length - 1 - activeIndex;
    if (
      !initialLoading &&
      !exhausted &&
      remainingAhead < 2 &&
      queueRef.current.length > 0 &&
      !isFetchingRef.current
    ) {
      void verifyNextBatch(2, sessionIdRef.current);
    }
  }, [activeIndex, cards.length, exhausted, initialLoading, verifyNextBatch]);

  // Mark currently viewed card as read
  useEffect(() => {
    const current = cards[activeIndex];
    if (current) {
      onMarkRead(current.id);
    }
  }, [activeIndex, cards, onMarkRead]);

  // Handle scroll snap index tracking
  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const nextIdx = Math.round(el.scrollTop / el.clientHeight);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < cards.length) {
      setActiveIndex(nextIdx);
    }
  };

  const scrollToIndex = useCallback((idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({
      top: idx * el.clientHeight,
      behavior: "smooth",
    });
  }, []);

  // Keyboard navigation for PC users
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.key === "ArrowDown" && activeIndex < cards.length - 1) {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === "ArrowUp" && activeIndex > 0) {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, cards.length, scrollToIndex]);

  const prefetchedAhead = Math.max(0, cards.length - 1 - activeIndex);

  return (
    <div className="relative flex-1 h-full overflow-hidden bg-zinc-950">
      {/* Floating Top Overlay Bar */}
      <div className="absolute top-0 left-0 right-0 z-20 px-3 pt-2.5 pb-2 bg-gradient-to-b from-zinc-950/95 via-zinc-950/75 to-transparent">
        {activeQuery ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex-1 flex items-center gap-2 rounded-full bg-zinc-900/90 border border-sky-500/40 px-3.5 py-1.5 text-left backdrop-blur-md"
            >
              <Search className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="text-xs font-semibold text-white truncate">
                {activeQuery}
              </span>
              <span className="text-[10px] text-sky-300/80 shrink-0">
                검색 쇼츠
              </span>
            </button>
            <button
              type="button"
              onClick={onClearSearch}
              className="inline-flex items-center gap-1 rounded-full bg-zinc-900/90 border border-zinc-700/80 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
              데일리
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {feedCategories.map((cat) => {
              const selected = cat.id === activeCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition backdrop-blur-md border ${
                    selected
                      ? "bg-white text-zinc-950 border-white shadow-sm"
                      : "bg-zinc-900/80 text-zinc-300 border-zinc-700/70 hover:bg-zinc-800"
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Prefetch Status Micro-Indicator */}
        {!initialLoading && cards.length > 0 && (
          <div className="mt-1.5 flex items-center justify-end pointer-events-none">
            {prefetching ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900/85 border border-zinc-700/60 px-2 py-0.5 text-[10px] text-sky-300 backdrop-blur-md">
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                다음 기사 미리 검증 중...
              </span>
            ) : prefetchedAhead > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900/80 border border-zinc-800 px-2 py-0.5 text-[10px] text-emerald-300/90 backdrop-blur-md">
                <CheckCircle2 className="w-2.5 h-2.5" />
                다음 {prefetchedAhead}개 대기 중 · 위로 스와이프
              </span>
            ) : null}
          </div>
        )}
      </div>

      {/* Loading State */}
      {initialLoading && (
        <div className="h-full w-full flex flex-col items-center justify-center px-6 text-center gap-4">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-sky-400 animate-pulse" />
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-white">
              {activeQuery
                ? `'${activeQuery}' 실제 기사 찾는 중...`
                : `${CATEGORY_MAP[activeCategory]?.label || "데일리"} 신문쇼츠 준비 중...`}
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              실제 뉴스 출처가 정상적으로 열리는지 확인하고
              <br />한 페이지 카드로 정리하고 있어요.
            </p>
          </div>
        </div>
      )}

      {/* Error / Empty State */}
      {!initialLoading && (errorMsg || cards.length === 0) && (
        <div className="h-full w-full flex flex-col items-center justify-center px-6 text-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-rose-400" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">
              {errorMsg || "열리는 기사를 찾지 못했습니다."}
            </p>
            <p className="text-xs text-zinc-400">
              다른 기업명이나 키워드로 다시 검색해 보세요.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadFeed()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              다시 시도
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-semibold text-zinc-950"
            >
              <Search className="w-3.5 h-3.5" />
              직접 검색
            </button>
          </div>
        </div>
      )}

      {/* Vertical Shorts Snap Feed */}
      {!initialLoading && cards.length > 0 && (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="h-full w-full overflow-y-auto shorts-container no-scrollbar"
        >
          {cards.map((card, idx) => (
            <ShortCard
              key={card.id}
              card={card}
              index={idx}
              totalLoaded={cards.length}
              isScrapped={scrappedUrls.has(card.url)}
              onScrap={onScrap}
              onCardUpdated={(updated) => {
                setCards((prev) =>
                  prev.map((c) => (c.url === updated.url ? updated : c))
                );
              }}
              hasNext={idx < cards.length - 1}
              onNext={() => scrollToIndex(idx + 1)}
            />
          ))}

          {/* End-of-feed slide when exhausted */}
          {exhausted && (
            <div className="h-full w-full shorts-slide flex flex-col items-center justify-center px-6 text-center gap-4 bg-zinc-950">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-bold text-white">
                  준비된 신문쇼츠를 모두 확인했어요!
                </p>
                <p className="text-xs text-zinc-400">
                  다른 기업이나 카테고리를 선택해 새로운 동향을 살펴보세요.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadFeed()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 px-4 py-2.5 text-xs font-semibold text-white"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  새로고침
                </button>
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-2.5 text-xs font-semibold text-zinc-950"
                >
                  <Search className="w-3.5 h-3.5" />
                  다른 회사 검색
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
