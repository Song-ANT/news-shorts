"use client";

import React, { useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Newspaper,
  Share2,
  Sparkles,
  Briefcase,
  Check,
  Loader2,
} from "lucide-react";
import { VerifiedShortCard } from "@/types/news";

interface ShortCardProps {
  card: VerifiedShortCard;
  index: number;
  totalLoaded: number;
  isScrapped: boolean;
  onScrap: (card: VerifiedShortCard) => void;
  onCardUpdated?: (updated: VerifiedShortCard) => void;
  onNext?: () => void;
  hasNext?: boolean;
  isDetailModal?: boolean;
}

function formatRelativeDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "최신";
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "방금 전";
    if (diffMin < 60) return `${diffMin}분 전`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}시간 전`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}일 전`;
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  } catch {
    return "최신";
  }
}

export function ShortCard({
  card,
  index,
  totalLoaded,
  isScrapped,
  onScrap,
  onCardUpdated,
  onNext,
  hasNext,
  isDetailModal = false,
}: ShortCardProps) {
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const handleAiSummarize = async () => {
    if (aiLoading || card.summarizedBy === "gemini") return;
    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await fetch("/api/news/ai-summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card }),
      });
      const data = (await res.json()) as {
        card?: VerifiedShortCard;
        error?: string;
      };
      if (!res.ok || !data.card) {
        setAiNotice(data.error || "AI 요약을 불러오지 못했습니다.");
        return;
      }
      onCardUpdated?.(data.card);
    } catch {
      setAiNotice("서버 연결에 실패했습니다.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: card.title,
          text: card.summaryPoints[0] || card.title,
          url: card.url,
        });
        return;
      }
      await navigator.clipboard.writeText(card.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore cancelled share
    }
  };

  return (
    <article
      className={`relative w-full ${
        isDetailModal ? "min-h-full" : "h-full shorts-slide"
      } flex flex-col bg-zinc-950 text-zinc-100 overflow-hidden select-none`}
    >
      {/* Top Hero Image / Editorial Header */}
      <div className="relative h-[30%] min-h-[175px] max-h-[245px] w-full shrink-0 overflow-hidden bg-zinc-900">
        {card.thumbnail && !imgError ? (
          <img
            src={card.thumbnail}
            alt={card.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-center transition-transform duration-500"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-sky-900/60 via-zinc-900 to-indigo-950 flex flex-col items-center justify-center gap-2 px-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center">
              <Newspaper className="w-6 h-6 text-sky-400" />
            </div>
            <span className="text-xs font-medium text-sky-200/80 tracking-wide">
              {card.source} · {card.queryContext}
            </span>
          </div>
        )}

        {/* Gradient Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/35 to-zinc-950/60" />

        {/* Verified Source & Topic Badge */}
        <div
          className={`absolute left-4 right-4 ${
            isDetailModal ? "top-3" : "top-[82px]"
          } flex items-center justify-between gap-2`}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            실제 기사 검증됨
          </span>

          <div className="flex items-center gap-1.5">
            {card.summarizedBy === "gemini" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/25 border border-violet-400/35 backdrop-blur-md px-2 py-0.5 text-[10px] font-medium text-violet-200">
                <Sparkles className="w-3 h-3" />
                AI 요약
              </span>
            )}
            {!isDetailModal && (
              <span className="rounded-full bg-black/50 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-mono text-zinc-300 border border-white/10">
                {index + 1} / {totalLoaded}
              </span>
            )}
          </div>
        </div>

        {/* Bottom Meta inside Hero */}
        <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between text-xs text-zinc-300">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-sky-300 truncate max-w-[160px]">
              {card.source}
            </span>
            <span className="text-zinc-500">·</span>
            <span className="text-zinc-400 shrink-0">
              {formatRelativeDate(card.publishedAt)}
            </span>
          </div>
          <span className="rounded-md bg-zinc-800/80 border border-zinc-700/60 px-2 py-0.5 text-[11px] text-zinc-300 truncate max-w-[120px]">
            {card.queryContext}
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-3 pb-4 flex flex-col gap-3">
        {/* Headline */}
        <h2 className="text-[18px] leading-[1.35] font-bold tracking-tight text-white">
          {card.title}
        </h2>

        {/* Keywords */}
        {card.keywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {card.keywords.map((kw) => (
              <span
                key={kw}
                className="rounded-full bg-zinc-900 border border-zinc-800 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300"
              >
                #{kw}
              </span>
            ))}
          </div>
        )}

        {/* Core Summary Points */}
        <div className="rounded-2xl bg-zinc-900/85 border border-zinc-800/90 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              {card.summarizedBy === "gemini" ? "AI 심층 요약" : "핵심 요약 (무료 원문)"}
            </span>
            {card.summarizedBy !== "gemini" && onCardUpdated ? (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleAiSummarize()}
                className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/35 px-2.5 py-0.5 text-[10.5px] font-semibold text-violet-200 transition disabled:opacity-50"
              >
                {aiLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {aiLoading ? "요약 중..." : "AI 심층 요약"}
              </button>
            ) : (
              <span className="text-[10px] text-zinc-500">원문 기반</span>
            )}
          </div>
          {aiNotice && (
            <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-400/20 rounded-lg px-2.5 py-1.5">
              {aiNotice}
            </p>
          )}
          <ul className="space-y-2">
            {card.summaryPoints.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-[13.5px] leading-[1.5] text-zinc-200"
              >
                <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-[10px] font-bold text-sky-300">
                  {idx + 1}
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Context / Background Note */}
        {card.contextNote && (
          <div className="rounded-xl bg-zinc-900/50 border border-zinc-800/70 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-zinc-400 mb-1">
              동향 · 배경
            </p>
            <p className="text-[12.5px] leading-[1.55] text-zinc-300">
              {card.contextNote}
            </p>
          </div>
        )}

        {/* Job / Interview Checkpoint */}
        {card.interviewTip && (
          <div className="rounded-xl bg-amber-500/8 border border-amber-400/20 px-3.5 py-2.5 flex items-start gap-2.5">
            <Briefcase className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-semibold text-amber-300 mb-0.5">
                취업 · 면접 포인트
              </p>
              <p className="text-[12px] leading-[1.5] text-amber-100/85">
                {card.interviewTip}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="shrink-0 px-4 py-3 border-t border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md flex items-center justify-between gap-2">
        <a
          href={card.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] transition text-zinc-950 font-semibold text-[13px] py-2.5 px-3"
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          원문 기사 열기
        </a>

        <button
          type="button"
          onClick={() => onScrap(card)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition active:scale-[0.97] border ${
            isScrapped
              ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
              : "bg-zinc-900 border-zinc-700/80 text-zinc-200 hover:bg-zinc-800"
          }`}
          aria-label="스크랩"
        >
          <Bookmark
            className={`w-4 h-4 ${isScrapped ? "fill-amber-400 text-amber-400" : ""}`}
          />
          {isScrapped ? "저장됨" : "스크랩"}
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:bg-zinc-800 p-2.5 transition active:scale-[0.97]"
          aria-label="링크 복사"
          title="원문 링크 복사"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-400" />
          ) : (
            <Share2 className="w-4 h-4" />
          )}
        </button>

        {!isDetailModal && hasNext && onNext && (
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-700/80 text-zinc-300 hover:bg-zinc-800 p-2.5 transition active:scale-[0.97]"
            aria-label="다음 신문"
            title="다음 신문으로 넘기기"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        )}
      </div>
    </article>
  );
}
