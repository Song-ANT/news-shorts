import { XMLParser } from "fast-xml-parser";
import crypto from "crypto";
import { RawNewsCandidate } from "@/types/news";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
});

function makeId(url: string): string {
  return crypto.createHash("sha256").update(url).digest("hex").slice(0, 14);
}

function stripHtml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'")
    .replace(/&middot;/g, "·")
    .replace(/&nbsp;/g, " ")
    .replace(/&hellip;/g, "…")
    .replace(/&lsquo;|&rsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractDirectUrlFromBing(bingLink: string): string {
  try {
    const parsed = new URL(bingLink);
    const direct = parsed.searchParams.get("url");
    if (direct && (direct.startsWith("http://") || direct.startsWith("https://"))) {
      return direct;
    }
  } catch {
    // ignore malformed URL
  }
  return bingLink;
}

function getSourceName(item: Record<string, unknown>, fallbackUrl: string): string {
  const newsSource = item["News:Source"];
  if (typeof newsSource === "string" && newsSource.trim()) {
    return newsSource.trim();
  }
  const source = item["source"];
  if (typeof source === "string" && source.trim()) {
    return source.trim();
  }
  if (source && typeof source === "object" && "#text" in source) {
    const txt = (source as Record<string, unknown>)["#text"];
    if (typeof txt === "string" && txt.trim()) return txt.trim();
  }
  try {
    const host = new URL(fallbackUrl).hostname.replace(/^www\./, "");
    return host;
  } catch {
    return "뉴스";
  }
}

async function fetchNaverNews(query: string, limit: number): Promise<RawNewsCandidate[]> {
  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;
  if (!clientId || !clientSecret) return [];

  try {
    const url = `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(
      query
    )}&display=${Math.min(limit, 30)}&sort=date`;
    const res = await fetch(url, {
      headers: {
        "X-Naver-Client-Id": clientId,
        "X-Naver-Client-Secret": clientSecret,
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: Array<{
        title: string;
        originallink: string;
        link: string;
        description: string;
        pubDate: string;
      }>;
    };
    return (data.items || []).map((item) => {
      const targetUrl = item.originallink || item.link;
      let source = "네이버뉴스";
      try {
        source = new URL(targetUrl).hostname.replace(/^www\./, "");
      } catch {
        // fallback
      }
      return {
        id: makeId(targetUrl),
        title: stripHtml(item.title),
        rssUrl: targetUrl,
        source,
        pubDate: item.pubDate || new Date().toISOString(),
        snippet: stripHtml(item.description || ""),
      };
    });
  } catch {
    return [];
  }
}

async function fetchBingNewsRss(query: string, limit: number): Promise<RawNewsCandidate[]> {
  try {
    const url = `https://www.bing.com/news/search?q=${encodeURIComponent(
      query
    )}&format=rss&mkt=ko-KR&setlang=ko`;
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const parsed = parser.parse(xml);
    const channel = parsed?.rss?.channel;
    if (!channel?.item) return [];
    const items: Record<string, unknown>[] = Array.isArray(channel.item)
      ? channel.item
      : [channel.item];

    const candidates: RawNewsCandidate[] = [];
    for (const item of items.slice(0, limit)) {
      const rawLink = typeof item.link === "string" ? item.link : "";
      if (!rawLink) continue;
      const directUrl = extractDirectUrlFromBing(rawLink);
      const rawTitle = typeof item.title === "string" ? stripHtml(item.title) : "";
      if (!rawTitle) continue;

      candidates.push({
        id: makeId(directUrl),
        title: rawTitle,
        rssUrl: directUrl,
        source: getSourceName(item, directUrl),
        pubDate:
          typeof item.pubDate === "string" ? item.pubDate : new Date().toISOString(),
        snippet:
          typeof item.description === "string" ? stripHtml(item.description) : "",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

async function fetchGoogleNewsRss(query: string, limit: number): Promise<RawNewsCandidate[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query
    )}&hl=ko&gl=KR&ceid=KR:ko`;
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const parsed = parser.parse(xml);
    const channel = parsed?.rss?.channel;
    if (!channel?.item) return [];
    const items: Record<string, unknown>[] = Array.isArray(channel.item)
      ? channel.item
      : [channel.item];

    const candidates: RawNewsCandidate[] = [];
    for (const item of items.slice(0, limit)) {
      const rawLink = typeof item.link === "string" ? item.link : "";
      if (!rawLink) continue;
      const rawTitle = typeof item.title === "string" ? stripHtml(item.title) : "";
      if (!rawTitle) continue;
      // Google News titles often end with " - 언론사"
      const cleanTitle = rawTitle.replace(/\s+-\s+[^-]+$/, "").trim();
      candidates.push({
        id: makeId(rawLink),
        title: cleanTitle || rawTitle,
        rssUrl: rawLink,
        source: getSourceName(item, rawLink),
        pubDate:
          typeof item.pubDate === "string" ? item.pubDate : new Date().toISOString(),
        snippet:
          typeof item.description === "string" ? stripHtml(item.description) : "",
      });
    }
    return candidates;
  } catch {
    return [];
  }
}

export async function searchNewsCandidates(
  query: string,
  limit = 20
): Promise<RawNewsCandidate[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // Run Naver (if configured) and Bing News RSS in parallel; Bing gives direct publisher URLs!
  const [naverResults, bingResults] = await Promise.all([
    fetchNaverNews(trimmed, limit),
    fetchBingNewsRss(trimmed, limit),
  ]);

  let combined = [...naverResults, ...bingResults];

  // Fallback to Google News RSS if we got fewer than 6 candidates
  if (combined.length < 6) {
    const googleResults = await fetchGoogleNewsRss(trimmed, limit);
    combined = [...combined, ...googleResults];
  }

  // Deduplicate by URL and near-identical titles
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: RawNewsCandidate[] = [];

  for (const item of combined) {
    const normTitle = item.title.replace(/\s+/g, "").slice(0, 28);
    if (seenUrls.has(item.rssUrl) || seenTitles.has(normTitle)) continue;
    seenUrls.add(item.rssUrl);
    seenTitles.add(normTitle);
    unique.push(item);
    if (unique.length >= limit) break;
  }

  return unique;
}
