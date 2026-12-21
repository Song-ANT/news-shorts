import { VerifiedArticleData } from "@/lib/article-verifier";
import { VerifiedShortCard } from "@/types/news";

function splitKoreanSentences(text: string): string[] {
  return text
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?다요음함])\s+(?=[가-힣A-Za-z0-9"'(\[])|(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 22 && s.length <= 260);
}

function extractKeywords(
  title: string,
  body: string,
  queryContext: string
): string[] {
  const stopWords = new Set([
    "기자",
    "뉴스",
    "오늘",
    "최근",
    "대한",
    "통해",
    "위해",
    "관련",
    "이번",
    "지난",
    "밝혔다",
    "전했다",
    "했다",
    "있다",
    "된다",
    "것으로",
    "에서",
    "으로",
    "까지",
    "부터",
    "하고",
    "하며",
    "하는",
    "되는",
    "있는",
    "없는",
    "가장",
    "함께",
    "가운데",
    "따르면",
  ]);

  const combined = `${title} ${title} ${body.slice(0, 700)}`;
  const tokens = combined.match(/[가-힣A-Za-z0-9]{2,12}/g) || [];
  const freq = new Map<string, number>();

  for (const raw of tokens) {
    const token = raw.replace(
      /(은|는|이|가|을|를|의|에|로|와|과|도|만|서|들)$/,
      ""
    );
    if (token.length < 2 || /^\d+$/.test(token) || stopWords.has(token)) {
      continue;
    }
    freq.set(token, (freq.get(token) || 0) + 1);
  }

  const sorted = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word);

  const result: string[] = [];
  const cleanContext = queryContext.trim();
  if (cleanContext && cleanContext.length <= 12) {
    result.push(cleanContext);
  }

  for (const word of sorted) {
    if (!result.includes(word)) {
      result.push(word);
    }
    if (result.length >= 4) break;
  }

  return result;
}

export function buildExtractiveCard(
  article: VerifiedArticleData,
  queryContext: string
): VerifiedShortCard {
  const sentences = splitKoreanSentences(article.bodyText);
  const summaryPoints: string[] = [];

  if (article.description && article.description.length >= 25) {
    summaryPoints.push(article.description.slice(0, 170));
  }

  for (const s of sentences) {
    const isDuplicate = summaryPoints.some(
      (existing) => existing.slice(0, 20) === s.slice(0, 20)
    );
    if (!isDuplicate) {
      summaryPoints.push(s.slice(0, 170));
    }
    if (summaryPoints.length >= 3) break;
  }

  if (summaryPoints.length === 0) {
    summaryPoints.push(article.title);
  }

  const remainingSentence =
    sentences.find(
      (s) => !summaryPoints.some((p) => p.slice(0, 20) === s.slice(0, 20))
    ) || article.description;

  const keywords = extractKeywords(
    article.title,
    article.bodyText,
    queryContext
  );

  const contextNote =
    remainingSentence && remainingSentence.length > 20
      ? remainingSentence.slice(0, 220)
      : `${article.publisher}에서 보도한 '${queryContext}' 관련 최신 동향 기사입니다.`;

  const interviewTip = `'${queryContext}' 관련 최근 이슈로 "${keywords
    .slice(0, 3)
    .join(
      ", "
    )}" 키워드가 부각되고 있습니다. 이 변화가 해당 기업·산업에 미치는 영향을 정리해 두면 면접 답변에 유용합니다.`;

  return {
    id: article.candidate.id,
    title: article.title,
    source: article.publisher,
    publishedAt: article.publishedAt,
    url: article.finalUrl,
    verified: true,
    httpStatus: article.httpStatus,
    thumbnail: article.thumbnail,
    summaryPoints,
    contextNote,
    interviewTip,
    keywords,
    queryContext,
    summarizedBy: "extractive",
  };
}

export async function summarizeWithGeminiFromRaw(params: {
  baseCard: VerifiedShortCard;
  bodyText: string;
  description: string;
}): Promise<VerifiedShortCard | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const { baseCard, bodyText, description } = params;

  try {
    const prompt = `당신은 취업 준비생과 트렌드 분석가를 위한 한국어 뉴스 쇼츠 에디터입니다.
아래에 제공된 [실제 기사 원문]에 포함된 사실만 근거로 요약하세요. 원문에 없는 수치, 날짜, 사건을 절대 지어내지 마세요.

검색 주제/카테고리: ${baseCard.queryContext}
언론사: ${baseCard.source}
기사 제목: ${baseCard.title}
기사 요약/설명: ${description}
기사 본문 발췌:
${bodyText.slice(0, 2600)}

다음 JSON 스키마로만 응답하세요:
{
  "summaryPoints": ["핵심 요약 1 (60~100자)", "핵심 요약 2 (60~100자)", "핵심 요약 3 (60~100자)"],
  "contextNote": "이 기사가 보여주는 최근 동향/배경 1~2문장 (120자 이내)",
  "interviewTip": "취업 준비나 면접 답변에서 활용할 수 있는 구체적 체크포인트 1문장 (115자 이내)",
  "keywords": ["키워드1", "키워드2", "키워드3", "키워드4"]
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsed = JSON.parse(rawText) as {
      summaryPoints?: string[];
      contextNote?: string;
      interviewTip?: string;
      keywords?: string[];
    };

    if (
      !Array.isArray(parsed.summaryPoints) ||
      parsed.summaryPoints.length === 0
    ) {
      return null;
    }

    return {
      ...baseCard,
      summaryPoints: parsed.summaryPoints.slice(0, 3),
      contextNote: parsed.contextNote || baseCard.contextNote,
      interviewTip: parsed.interviewTip || baseCard.interviewTip,
      keywords:
        Array.isArray(parsed.keywords) && parsed.keywords.length > 0
          ? parsed.keywords.slice(0, 4)
          : baseCard.keywords,
      summarizedBy: "gemini",
    };
  } catch {
    return null;
  }
}

export async function summarizeVerifiedArticle(
  article: VerifiedArticleData,
  queryContext: string
): Promise<VerifiedShortCard> {
  const extractiveCard = buildExtractiveCard(article, queryContext);

  // Token-saving hybrid mode: only auto-call Gemini when AUTO_AI_SUMMARY=true
  if (process.env.AUTO_AI_SUMMARY === "true" && process.env.GEMINI_API_KEY) {
    const geminiCard = await summarizeWithGeminiFromRaw({
      baseCard: extractiveCard,
      bodyText: article.bodyText,
      description: article.description,
    });
    if (geminiCard) return geminiCard;
  }

  return extractiveCard;
}
