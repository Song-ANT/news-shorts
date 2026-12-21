import { NextRequest, NextResponse } from "next/server";
import { searchNewsCandidates } from "@/lib/news-fetcher";
import { CATEGORY_MAP } from "@/lib/categories";
import { CategoryId } from "@/types/news";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q")?.trim() || "";
  const category = searchParams.get("category") as CategoryId | null;
  const limit = Math.min(Number(searchParams.get("limit") || "24"), 36);

  let effectiveQuery = rawQuery;
  let queryContext = rawQuery;

  if (!effectiveQuery && category && CATEGORY_MAP[category]) {
    effectiveQuery = CATEGORY_MAP[category].query;
    queryContext = CATEGORY_MAP[category].label;
  }

  if (!effectiveQuery) {
    effectiveQuery = CATEGORY_MAP.korea.query;
    queryContext = CATEGORY_MAP.korea.label;
  }

  try {
    const candidates = await searchNewsCandidates(effectiveQuery, limit);
    return NextResponse.json({
      query: effectiveQuery,
      queryContext,
      candidates,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "뉴스 후보를 불러오는 중 오류가 발생했습니다.",
        detail: error instanceof Error ? error.message : String(error),
        candidates: [],
      },
      { status: 500 }
    );
  }
}
