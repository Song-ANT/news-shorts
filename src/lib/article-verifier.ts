import * as cheerio from "cheerio";
import { RawNewsCandidate } from "@/types/news";

export interface VerifiedArticleData {
  candidate: RawNewsCandidate;
  finalUrl: string;
  httpStatus: number;
  title: string;
  description: string;
  thumbnail: string | null;
  bodyText: string;
  publisher: string;
  publishedAt: string;
}

function resolveUrl(maybeRelative: string | undefined, baseUrl: string): string | null {
  if (!maybeRelative) return null;
  const trimmed = maybeRelative.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  try {
    const resolved = new URL(trimmed, baseUrl).toString();
    if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
      return resolved;
    }
    return null;
  } catch {
    return null;
  }
}

function decodeHtmlBuffer(buffer: ArrayBuffer, contentType: string | null): string {
  const ct = (contentType || "").toLowerCase();
  let encoding = "utf-8";
  if (ct.includes("euc-kr") || ct.includes("ks_c_5601") || ct.includes("cp949")) {
    encoding = "euc-kr";
  }

  try {
    const initial = new TextDecoder(encoding, { fatal: false }).decode(buffer);
    if (encoding === "utf-8") {
      // Check meta charset inside HTML if header didn't specify EUC-KR
      const headChunk = initial.slice(0, 2000).toLowerCase();
      if (
        headChunk.includes("charset=euc-kr") ||
        headChunk.includes('charset="euc-kr"') ||
        headChunk.includes("charset=ks_c_5601")
      ) {
        return new TextDecoder("euc-kr", { fatal: false }).decode(buffer);
      }
    }
    return initial;
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  }
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyBoilerplate(text: string): boolean {
  const lower = text.toLowerCase();
  const noisePatterns = [
    "저작권자",
    "무단전재",
    "재배포 금지",
    "구독하기",
    "로그인 후",
    "기자 =",
    "all rights reserved",
    "copyright",
    "cookie",
    "개인정보처리방침",
    "기사제보",
    "댓글을 입력",
  ];
  return noisePatterns.some((p) => lower.includes(p));
}

export async function verifyAndExtractArticle(
  candidate: RawNewsCandidate
): Promise<VerifiedArticleData | null> {
  try {
    const res = await fetch(candidate.rssUrl, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      signal: AbortSignal.timeout(6500),
    });

    if (!res.ok || res.status >= 400) {
      return null;
    }

    const contentType = res.headers.get("content-type");
    if (contentType && !contentType.toLowerCase().includes("text/html") && !contentType.toLowerCase().includes("application/xhtml")) {
      return null;
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength < 500) {
      return null;
    }

    const html = decodeHtmlBuffer(buffer, contentType);
    const finalUrl = res.url || candidate.rssUrl;

    // Reject obvious bot/captcha/access-denied walls
    const lowerHead = html.slice(0, 4000).toLowerCase();
    if (
      lowerHead.includes("cf-browser-verification") ||
      lowerHead.includes("just a moment...") ||
      lowerHead.includes("access denied")
    ) {
      return null;
    }

    const $ = cheerio.load(html);

    const ogTitle = cleanText(
      $('meta[property="og:title"]').attr("content") ||
        $('meta[name="twitter:title"]').attr("content") ||
        $("title").first().text() ||
        ""
    );

    const ogDescription = cleanText(
      $('meta[property="og:description"]').attr("content") ||
        $('meta[name="description"]').attr("content") ||
        $('meta[name="twitter:description"]').attr("content") ||
        ""
    );

    const ogSiteName = cleanText(
      $('meta[property="og:site_name"]').attr("content") || ""
    );

    const rawImage =
      $('meta[property="og:image"]').attr("content") ||
      $('meta[name="twitter:image"]').attr("content") ||
      $('meta[property="og:image:url"]').attr("content") ||
      $("article img").first().attr("src");

    const thumbnail = resolveUrl(rawImage, finalUrl);

    // Strip non-content elements before extracting paragraphs
    $(
      "script, style, noscript, iframe, nav, header, footer, aside, form, button, .ad, .advertisement, .comment, .comments"
    ).remove();

    const paragraphs: string[] = [];
    const seen = new Set<string>();

    // Prefer article/main containers first, then fallback to all p tags
    const selectors = [
      "article p",
      '[itemprop="articleBody"] p',
      "#dic_area",
      "#article-view-content-div p",
      ".article_body p",
      ".news_end p",
      "main p",
      "p",
    ];

    for (const sel of selectors) {
      $(sel).each((_, el) => {
        const txt = cleanText($(el).text());
        if (txt.length >= 35 && txt.length <= 1200 && !isLikelyBoilerplate(txt)) {
          const key = txt.slice(0, 40);
          if (!seen.has(key)) {
            seen.add(key);
            paragraphs.push(txt);
          }
        }
      });
      if (paragraphs.join(" ").length >= 600) break;
    }

    const bodyText = paragraphs.slice(0, 12).join("\n\n").slice(0, 3500);
    const title = candidate.title.length >= 8 ? candidate.title : ogTitle || candidate.title;
    const description = ogDescription || candidate.snippet || "";

    // Ensure we actually have real readable content (either body or description/snippet)
    if (!title || (bodyText.length < 40 && description.length < 30)) {
      return null;
    }

    let publisher = candidate.source;
    if (!publisher || publisher.includes(".")) {
      if (ogSiteName && ogSiteName.length <= 24) {
        publisher = ogSiteName;
      }
    }

    return {
      candidate,
      finalUrl,
      httpStatus: res.status,
      title,
      description,
      thumbnail,
      bodyText: bodyText || description,
      publisher: publisher || "뉴스",
      publishedAt: candidate.pubDate,
    };
  } catch {
    return null;
  }
}
