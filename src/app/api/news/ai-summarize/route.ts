import { NextRequest, NextResponse } from "next/server";
import { verifyAndExtractArticle } from "@/lib/article-verifier";
import { summarizeWithGeminiFromRaw } from "@/lib/summarizer";
import {
  getPersistedAiCard,
  savePersistedAiCard,
  setCachedCard,
} from "@/lib/cache";
import { VerifiedShortCard } from "@/types/news";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { card?: VerifiedShortCard };
    const card = body.card;
    if (!card || !card.url) {
      return NextResponse.json(
        { error: "요약할 기사 카드가 없습니다." },
        { status: 400 }
      );
    }

    // 1. Check persisted AI cache first (0 tokens!)
    const cachedAi = await getPersistedAiCard(card.url);
    if (cachedAi) {
      setCachedCard(card.url, cachedAi);
      return NextResponse.json({ card: cachedAi, fromCache: true });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "미니PC의 .env.local에 GEMINI_API_KEY를 설정하면 AI 심층 요약이 활성화됩니다.",
          code: "NO_API_KEY",
        },
        { status: 400 }
      );
    }

    // 2. Re-extract full article text from the verified URL for high-accuracy grounding
    const extracted = await verifyAndExtractArticle({
      id: card.id,
      title: card.title,
      rssUrl: card.url,
      source: card.source,
      pubDate: card.publishedAt,
      snippet: card.contextNote,
    });

    const bodyText =
      extracted?.bodyText ||
      [...card.summaryPoints, card.contextNote].filter(Boolean).join("\n");

    const upgraded = await summarizeWithGeminiFromRaw({
      baseCard: card,
      bodyText,
      description: extracted?.description || card.contextNote,
    });

    if (!upgraded) {
      return NextResponse.json(
        { error: "AI 요약 생성에 실패했습니다. 잠시 후 다시 시도해 주세요." },
        { status: 502 }
      );
    }

    setCachedCard(card.url, upgraded);
    await savePersistedAiCard(card.url, upgraded);

    return NextResponse.json({ card: upgraded, fromCache: false });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "AI 요약 처리 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
