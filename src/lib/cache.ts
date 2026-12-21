import fs from "fs/promises";
import path from "path";
import { VerifiedShortCard } from "@/types/news";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCardCache = new Map<string, CacheEntry<VerifiedShortCard>>();
const CARD_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

const DATA_DIR = path.join(process.cwd(), "data");
const AI_CACHE_FILE = path.join(DATA_DIR, "ai-cache.json");

export function getCachedCard(url: string): VerifiedShortCard | null {
  const entry = memoryCardCache.get(url);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCardCache.delete(url);
    return null;
  }
  return entry.value;
}

export function setCachedCard(url: string, card: VerifiedShortCard): void {
  if (memoryCardCache.size > 400) {
    const firstKey = memoryCardCache.keys().next().value;
    if (firstKey) memoryCardCache.delete(firstKey);
  }
  memoryCardCache.set(url, {
    value: card,
    expiresAt: Date.now() + CARD_TTL_MS,
  });
}

async function readAiCacheMap(): Promise<Record<string, VerifiedShortCard>> {
  try {
    const raw = await fs.readFile(AI_CACHE_FILE, "utf-8");
    return JSON.parse(raw) as Record<string, VerifiedShortCard>;
  } catch {
    return {};
  }
}

export async function getPersistedAiCard(
  url: string
): Promise<VerifiedShortCard | null> {
  const map = await readAiCacheMap();
  return map[url] || null;
}

export async function savePersistedAiCard(
  url: string,
  card: VerifiedShortCard
): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const map = await readAiCacheMap();
    map[url] = card;

    // Keep persisted AI cache bounded to latest 300 URLs
    const keys = Object.keys(map);
    if (keys.length > 300) {
      for (const oldKey of keys.slice(0, keys.length - 300)) {
        delete map[oldKey];
      }
    }

    const tmp = `${AI_CACHE_FILE}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(map, null, 2), "utf-8");
    await fs.rename(tmp, AI_CACHE_FILE);
  } catch {
    // Non-fatal cache write error
  }
}
