import { NextRequest, NextResponse } from "next/server";
import { verifyAndExtractArticle } from "@/lib/article-verifier";
import { summarizeVerifiedArticle } from "@/lib/summarizer";
import {
  getCachedCard,
  getPersistedAiCard,
  setCachedCard,
} from "@/lib/cache";
import { RawNewsCandidate, VerifiedShortCard } from "@/types/news";

export const dynamic = "force-dynamic";

interface VerifyRequestBody {
  candidates: RawNewsCandidate[];
  queryContext: string;
  targetCount?: number;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as VerifyRequestBody;
    const candidates = Array.isArray(body.candidates) ? body.candidates : [];
    const queryContext = body.queryContext?.trim() || "최신 뉴스";
    const targetCount = Math.min(Math.max(body.targetCount ?? 2, 1), 4);

    if (candidates.length === 0) {
      return NextResponse.json({ cards: [], consumedIds: [] });
    }

    const cards: VerifiedShortCard[] = [];
    const consumedIds: string[] = [];

    const batchSize = 3;
    for (
      let i = 0;
      i < candidates.length && cards.length < targetCount;
      i += batchSize
    ) {
      const batch = candidates.slice(i, i + batchSize);
      batch.forEach((c) => consumedIds.push(c.id));

      const results = await Promise.all(
        batch.map(async (candidate): Promise<VerifiedShortCard | null> => {
          // 1. Check persisted AI cache or memory cache first (0 network + 0 tokens)
          const persistedAi = await getPersistedAiCard(candidate.rssUrl);
          if (persistedAi) {
            return { ...persistedAi, queryContext };
          }
          const memCached = getCachedCard(candidate.rssUrl);
          if (memCached) {
            return { ...memCached, queryContext };
          }

          // 2. Verify URL & extract article
          const verified = await verifyAndExtractArticle(candidate);
          if (!verified) return null;

          // Also check persisted AI cache under final redirected URL
          const persistedFinal = await getPersistedAiCard(verified.finalUrl);
          if (persistedFinal) {
            setCachedCard(candidate.rssUrl, persistedFinal);
            setCachedCard(verified.finalUrl, persistedFinal);
            return { ...persistedFinal, queryContext };
          }

          const card = await summarizeVerifiedArticle(verified, queryContext);
          setCachedCard(candidate.rssUrl, card);
          setCachedCard(verified.finalUrl, card);
          return card;
        })
      );

      for (const card of results) {
        if (card && cards.length < targetCount) {
          cards.push(card);
        }
      }
    }

    return NextResponse.json({
      cards,
      consumedIds,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "기사 검증 및 요약 중 오류가 발생했습니다.",
        detail: error instanceof Error ? error.message : String(error),
        cards: [],
        consumedIds: [],
      },
      { status: 500 }
    );
  }
}
