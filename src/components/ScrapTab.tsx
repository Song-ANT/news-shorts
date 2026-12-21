"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Folder,
  FolderPlus,
  Newspaper,
  Trash2,
  Bookmark,
  ChevronRight,
} from "lucide-react";
import { ScrapFolder, ScrapItem, VerifiedShortCard } from "@/types/news";
import { ShortCard } from "@/components/ShortCard";

interface ScrapTabProps {
  folders: ScrapFolder[];
  onCreateFolder: (name: string) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  onDeleteItem: (folderId: string, itemId: string) => Promise<void>;
  onOpenScrapModal: (card: VerifiedShortCard) => void;
}

export function ScrapTab({
  folders,
  onCreateFolder,
  onDeleteFolder,
  onDeleteItem,
  onOpenScrapModal,
}: ScrapTabProps) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<ScrapItem | null>(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");

  const activeFolder =
    folders.find((f) => f.id === selectedFolderId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    await onCreateFolder(folderName.trim());
    setFolderName("");
    setShowNewFolder(false);
  };

  // Level 3: Full Saved News Card Detail View
  if (selectedItem && activeFolder) {
    return (
      <div className="flex-1 h-full flex flex-col bg-zinc-950 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-3 py-2.5 border-b border-zinc-800/80 bg-zinc-950">
          <button
            type="button"
            onClick={() => setSelectedItem(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white px-2 py-1 rounded-lg hover:bg-zinc-900"
          >
            <ArrowLeft className="w-4 h-4" />
            {activeFolder.name} 목록으로
          </button>
          <button
            type="button"
            onClick={async () => {
              await onDeleteItem(activeFolder.id, selectedItem.id);
              setSelectedItem(null);
            }}
            className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 px-2.5 py-1 rounded-lg hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
            스크랩 삭제
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          <ShortCard
            card={selectedItem.card}
            index={0}
            totalLoaded={1}
            isScrapped={true}
            onScrap={onOpenScrapModal}
            isDetailModal={true}
          />
        </div>
      </div>
    );
  }

  // Level 2: Inside a Folder (Thumbnail + Title List View)
  if (activeFolder) {
    return (
      <div className="flex-1 h-full flex flex-col bg-zinc-950 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-zinc-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className="rounded-full p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              aria-label="뒤로가기"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-white truncate">
                {activeFolder.name}
              </h1>
              <p className="text-[11px] text-zinc-400">
                스크랩한 신문 {activeFolder.items.length}개 · 누르면 상세 보기
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await onDeleteFolder(activeFolder.id);
              setSelectedFolderId(null);
            }}
            className="rounded-lg p-2 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
            title="폴더 삭제"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-2.5">
          {activeFolder.items.length === 0 ? (
            <div className="h-60 flex flex-col items-center justify-center text-center gap-2 text-zinc-400">
              <Bookmark className="w-8 h-8 text-zinc-600" />
              <p className="text-sm font-medium text-zinc-300">
                아직 저장된 기사가 없어요
              </p>
              <p className="text-xs text-zinc-500">
                쇼츠 피드에서 스크랩 버튼을 눌러 기사를 담아보세요.
              </p>
            </div>
          ) : (
            activeFolder.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedItem(item)}
                className="w-full flex items-center gap-3 rounded-2xl bg-zinc-900/85 hover:bg-zinc-800/90 border border-zinc-800/90 p-2.5 text-left transition group"
              >
                {/* Thumbnail */}
                <div className="w-20 h-16 rounded-xl overflow-hidden bg-zinc-800 shrink-0 flex items-center justify-center">
                  {item.card.thumbnail ? (
                    <img
                      src={item.card.thumbnail}
                      alt={item.card.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Newspaper className="w-5 h-5 text-zinc-500" />
                  )}
                </div>

                {/* Title & Meta */}
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-semibold text-zinc-100 line-clamp-2 leading-snug group-hover:text-sky-200 transition">
                    {item.card.title}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span className="truncate max-w-[110px]">
                      {item.card.source}
                    </span>
                    <span>·</span>
                    <span className="shrink-0">
                      {new Date(item.savedAt).toLocaleDateString("ko-KR", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  // Level 1: Folder List View
  return (
    <div className="flex-1 h-full overflow-y-auto no-scrollbar bg-zinc-950 px-4 pt-5 pb-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            스크랩 폴더
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            회사별·주제별로 모아둔 신문쇼츠를 한눈에 복습하세요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewFolder((v) => !v)}
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 px-3 py-2 text-xs font-semibold text-zinc-200"
        >
          <FolderPlus className="w-3.5 h-3.5 text-sky-400" />
          새 폴더
        </button>
      </div>

      {showNewFolder && (
        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="폴더 이름 (예: 삼성전자, 네이버, AI)"
            className="flex-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!folderName.trim()}
            className="rounded-xl bg-sky-500 text-zinc-950 font-semibold text-xs px-4 py-2.5 disabled:opacity-40"
          >
            생성
          </button>
        </form>
      )}

      {folders.length === 0 ? (
        <div className="mt-16 flex flex-col items-center justify-center text-center gap-3 px-6">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            <Folder className="w-7 h-7 text-amber-400/80" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-zinc-200">
              아직 만든 스크랩 폴더가 없어요
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              신문쇼츠를 보다가 마음에 드는 기사에서 &apos;스크랩&apos;을 누르면
              <br />
              회사명 폴더로 자동 정리해 드려요.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {folders.map((folder) => {
            const coverThumb = folder.items.find((i) => i.card.thumbnail)?.card
              .thumbnail;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFolderId(folder.id)}
                className="group rounded-2xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-600 overflow-hidden text-left transition flex flex-col"
              >
                <div className="h-24 w-full bg-zinc-800/80 relative overflow-hidden flex items-center justify-center">
                  {coverThumb ? (
                    <img
                      src={coverThumb}
                      alt={folder.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <Folder className="w-8 h-8 text-amber-400/70" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-transparent to-transparent" />
                  <span className="absolute bottom-2 right-2 rounded-full bg-black/65 backdrop-blur-sm px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                    {folder.items.length}개
                  </span>
                </div>
                <div className="p-3">
                  <div className="flex items-center gap-1.5">
                    <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-sm font-bold text-white truncate">
                      {folder.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                    {folder.items[0]?.card.title || "비어 있는 폴더"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
