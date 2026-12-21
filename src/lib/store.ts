import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import {
  ScrapFolder,
  StoreData,
  UserPreferences,
  VerifiedShortCard,
} from "@/types/news";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

const DEFAULT_PREFERENCES: UserPreferences = {
  selectedCategories: ["korea", "ai", "game", "tech"],
  favoriteCompanies: ["삼성전자", "네이버", "넥슨"],
  recentSearches: [],
  readArticleIds: [],
  dailyGoal: 1,
  lastDailyDate: "",
};

const DEFAULT_STORE: StoreData = {
  folders: [],
  preferences: DEFAULT_PREFERENCES,
};

async function ensureStoreFile(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.access(STORE_FILE);
  } catch {
    await fs.writeFile(STORE_FILE, JSON.stringify(DEFAULT_STORE, null, 2), "utf-8");
  }
}

export async function readStore(): Promise<StoreData> {
  await ensureStoreFile();
  try {
    const raw = await fs.readFile(STORE_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences || {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

export async function writeStore(data: StoreData): Promise<void> {
  await ensureStoreFile();
  const tempFile = `${STORE_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tempFile, STORE_FILE);
}

export async function createFolder(name: string): Promise<ScrapFolder> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("폴더 이름이 비어 있습니다.");

  const store = await readStore();
  const existing = store.folders.find(
    (f) => f.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) return existing;

  const newFolder: ScrapFolder = {
    id: crypto.randomUUID(),
    name: cleanName,
    createdAt: new Date().toISOString(),
    items: [],
  };

  store.folders.unshift(newFolder);
  await writeStore(store);
  return newFolder;
}

export async function deleteFolder(folderId: string): Promise<StoreData> {
  const store = await readStore();
  store.folders = store.folders.filter((f) => f.id !== folderId);
  await writeStore(store);
  return store;
}

export async function addScrapToFolder(
  folderNameOrId: string,
  card: VerifiedShortCard
): Promise<{ store: StoreData; folder: ScrapFolder }> {
  const store = await readStore();
  const key = folderNameOrId.trim() || card.queryContext || "기본 스크랩";

  let folder = store.folders.find(
    (f) => f.id === key || f.name.toLowerCase() === key.toLowerCase()
  );

  if (!folder) {
    folder = {
      id: crypto.randomUUID(),
      name: key,
      createdAt: new Date().toISOString(),
      items: [],
    };
    store.folders.unshift(folder);
  }

  const alreadySaved = folder.items.some((item) => item.card.url === card.url);
  if (!alreadySaved) {
    folder.items.unshift({
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      card,
    });
  }

  await writeStore(store);
  return { store, folder };
}

export async function removeScrapItem(
  folderId: string,
  itemId: string
): Promise<StoreData> {
  const store = await readStore();
  const folder = store.folders.find((f) => f.id === folderId);
  if (folder) {
    folder.items = folder.items.filter((i) => i.id !== itemId);
  }
  await writeStore(store);
  return store;
}

export async function updatePreferences(
  patch: Partial<UserPreferences>
): Promise<UserPreferences> {
  const store = await readStore();
  store.preferences = {
    ...store.preferences,
    ...patch,
  };
  // Keep readArticleIds bounded to last 300 entries
  if (store.preferences.readArticleIds.length > 300) {
    store.preferences.readArticleIds = store.preferences.readArticleIds.slice(-300);
  }
  // Keep recentSearches bounded to 12 entries
  if (store.preferences.recentSearches.length > 12) {
    store.preferences.recentSearches = store.preferences.recentSearches.slice(0, 12);
  }
  await writeStore(store);
  return store.preferences;
}
