"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Flame,
  Search,
  Bookmark,
  SlidersHorizontal,
} from "lucide-react";
import {
  CategoryId,
  ScrapFolder,
  StoreData,
  UserPreferences,
  VerifiedShortCard,
} from "@/types/news";
import { ShortsFeed } from "@/components/ShortsFeed";
import { SearchTab } from "@/components/SearchTab";
import { ScrapTab } from "@/components/ScrapTab";
import { ProfileTab } from "@/components/ProfileTab";
import { ScrapModal } from "@/components/ScrapModal";

type TabId = "shorts" | "search" | "scrap" | "profile";

const DEFAULT_PREFS: UserPreferences = {
  selectedCategories: ["korea", "ai", "game", "tech"],
  favoriteCompanies: ["삼성전자", "네이버", "넥슨"],
  recentSearches: [],
  readArticleIds: [],
  dailyGoal: 1,
  lastDailyDate: "",
};

export function NewsShortsApp() {
  const [activeTab, setActiveTab] = useState<TabId>("shorts");
  const [activeQuery, setActiveQuery] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryId>("korea");

  const [folders, setFolders] = useState<ScrapFolder[]>([]);
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFS);
  const [scrapTarget, setScrapTarget] = useState<VerifiedShortCard | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  // Load persisted folders & preferences
  useEffect(() => {
    fetch("/api/scraps")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StoreData | null) => {
        if (!data) return;
        setFolders(data.folders || []);
        if (data.preferences) {
          setPreferences(data.preferences);
          if (data.preferences.selectedCategories?.length > 0) {
            setActiveCategory(data.preferences.selectedCategories[0]);
          }
        }
      })
      .catch(() => {
        // ignore initial fetch error
      });
  }, []);

  const scrappedUrls = useMemo(() => {
    const set = new Set<string>();
    for (const folder of folders) {
      for (const item of folder.items) {
        set.add(item.card.url);
      }
    }
    return set;
  }, [folders]);

  const totalScraps = useMemo(
    () => folders.reduce((sum, f) => sum + f.items.length, 0),
    [folders]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      try {
        const res = await fetch("/api/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const data = (await res.json()) as { preferences: UserPreferences };
          setPreferences(data.preferences);
        }
      } catch {
        // keep optimistic state
      }
    },
    []
  );

  const handleSearch = useCallback(
    (query: string) => {
      const clean = query.trim();
      if (!clean) return;
      setActiveQuery(clean);
      setActiveTab("shorts");

      const nextRecent = [
        clean,
        ...preferences.recentSearches.filter((r) => r !== clean),
      ].slice(0, 10);
      void updatePreferences({ recentSearches: nextRecent });
    },
    [preferences.recentSearches, updatePreferences]
  );

  const handleSelectCategory = useCallback((cat: CategoryId) => {
    setActiveQuery(null);
    setActiveCategory(cat);
    setActiveTab("shorts");
  }, []);

  const handleMarkRead = useCallback(
    (cardId: string) => {
      if (preferences.readArticleIds.includes(cardId)) return;
      const today = new Date().toISOString().slice(0, 10);
      const nextRead = [...preferences.readArticleIds, cardId].slice(-300);
      void updatePreferences({
        readArticleIds: nextRead,
        lastDailyDate: today,
      });
    },
    [preferences.readArticleIds, updatePreferences]
  );

  const handleSaveToFolder = useCallback(
    async (folderNameOrId: string, card: VerifiedShortCard) => {
      const res = await fetch("/api/scraps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "scrap",
          folderNameOrId,
          card,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          store: StoreData;
          folder: ScrapFolder;
        };
        setFolders(data.store.folders);
        showToast(`'${data.folder.name}' 폴더에 스크랩했어요`);
      }
    },
    [showToast]
  );

  const handleCreateFolder = useCallback(
    async (name: string) => {
      const res = await fetch("/api/scraps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "createFolder", name }),
      });
      if (res.ok) {
        const data = (await res.json()) as { store: StoreData };
        setFolders(data.store.folders);
        showToast(`'${name}' 폴더를 만들었어요`);
      }
    },
    [showToast]
  );

  const handleDeleteFolder = useCallback(
    async (folderId: string) => {
      const res = await fetch(
        `/api/scraps?folderId=${encodeURIComponent(folderId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const data = (await res.json()) as { store: StoreData };
        setFolders(data.store.folders);
        showToast("폴더를 삭제했어요");
      }
    },
    [showToast]
  );

  const handleDeleteItem = useCallback(
    async (folderId: string, itemId: string) => {
      const res = await fetch(
        `/api/scraps?folderId=${encodeURIComponent(
          folderId
        )}&itemId=${encodeURIComponent(itemId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const data = (await res.json()) as { store: StoreData };
        setFolders(data.store.folders);
        showToast("스크랩을 삭제했어요");
      }
    },
    [showToast]
  );

  const navItems: {
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "shorts", label: "쇼츠", icon: Flame },
    { id: "search", label: "검색", icon: Search },
    {
      id: "scrap",
      label: "스크랩",
      icon: Bookmark,
      badge: totalScraps > 0 ? totalScraps : undefined,
    },
    { id: "profile", label: "마이", icon: SlidersHorizontal },
  ];

  return (
    <div className="h-[100dvh] w-full bg-black flex justify-center overflow-hidden">
      {/* Mobile-First App Shell */}
      <div className="relative w-full max-w-[460px] h-full flex flex-col bg-zinc-950 sm:border-x sm:border-zinc-800/80 shadow-2xl overflow-hidden">
        {/* Main Tab Content */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeTab === "shorts" && (
            <ShortsFeed
              activeQuery={activeQuery}
              activeCategory={activeCategory}
              selectedCategories={preferences.selectedCategories}
              scrappedUrls={scrappedUrls}
              onSelectCategory={handleSelectCategory}
              onClearSearch={() => setActiveQuery(null)}
              onOpenSearch={() => setActiveTab("search")}
              onScrap={(card) => setScrapTarget(card)}
              onMarkRead={handleMarkRead}
            />
          )}

          {activeTab === "search" && (
            <SearchTab
              favoriteCompanies={preferences.favoriteCompanies}
              recentSearches={preferences.recentSearches}
              onSearch={handleSearch}
              onSelectCategory={handleSelectCategory}
              onAddFavoriteCompany={(company) => {
                if (!preferences.favoriteCompanies.includes(company)) {
                  void updatePreferences({
                    favoriteCompanies: [company, ...preferences.favoriteCompanies],
                  });
                  showToast(`'${company}' 관심 기업에 추가됨`);
                }
              }}
              onRemoveRecent={(term) => {
                void updatePreferences({
                  recentSearches: preferences.recentSearches.filter(
                    (r) => r !== term
                  ),
                });
              }}
            />
          )}

          {activeTab === "scrap" && (
            <ScrapTab
              folders={folders}
              onCreateFolder={handleCreateFolder}
              onDeleteFolder={handleDeleteFolder}
              onDeleteItem={handleDeleteItem}
              onOpenScrapModal={(card) => setScrapTarget(card)}
            />
          )}

          {activeTab === "profile" && (
            <ProfileTab
              preferences={preferences}
              totalScraps={totalScraps}
              onUpdatePreferences={updatePreferences}
            />
          )}
        </main>

        {/* Bottom Mobile Tab Navigation */}
        <nav className="shrink-0 h-16 bg-zinc-950/95 backdrop-blur-lg border-t border-zinc-800/90 px-2 flex items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 px-4 py-1.5 rounded-xl transition ${
                  active ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      active ? "text-sky-400" : "text-current"
                    }`}
                  />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-bold flex items-center justify-center px-1">
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10.5px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Toast Notification */}
        {toast && (
          <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-zinc-800/95 border border-zinc-600/80 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
            {toast}
          </div>
        )}

        {/* Scrap Folder Picker Modal */}
        <ScrapModal
          card={scrapTarget}
          folders={folders}
          onClose={() => setScrapTarget(null)}
          onSaveToFolder={handleSaveToFolder}
        />
      </div>
    </div>
  );
}
