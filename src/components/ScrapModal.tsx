"use client";

import React, { useState } from "react";
import { FolderPlus, Folder, X, Check } from "lucide-react";
import { ScrapFolder, VerifiedShortCard } from "@/types/news";

interface ScrapModalProps {
  card: VerifiedShortCard | null;
  folders: ScrapFolder[];
  onClose: () => void;
  onSaveToFolder: (folderNameOrId: string, card: VerifiedShortCard) => Promise<void>;
}

export function ScrapModal({
  card,
  folders,
  onClose,
  onSaveToFolder,
}: ScrapModalProps) {
  const [newFolderName, setNewFolderName] = useState("");
  const [saving, setSaving] = useState(false);

  if (!card) return null;

  const suggestedName = card.queryContext.trim() || "관심 뉴스";
  const hasSuggestedFolder = folders.some(
    (f) => f.name.toLowerCase() === suggestedName.toLowerCase()
  );

  const handleSave = async (target: string) => {
    if (!target.trim() || saving) return;
    setSaving(true);
    try {
      await onSaveToFolder(target.trim(), card);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-t-3xl bg-zinc-900 border-t border-x border-zinc-700/80 p-5 pb-7 shadow-2xl animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-white">스크랩 폴더 선택</h3>
            <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">
              {card.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Auto-suggested folder button */}
        {!hasSuggestedFolder && (
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(suggestedName)}
            className="w-full mb-3 flex items-center justify-between rounded-2xl bg-sky-500/15 border border-sky-400/35 px-4 py-3 text-left hover:bg-sky-500/20 transition"
          >
            <div className="flex items-center gap-2.5">
              <FolderPlus className="w-5 h-5 text-sky-400" />
              <div>
                <p className="text-sm font-semibold text-sky-200">
                  &apos;{suggestedName}&apos; 폴더 만들고 바로 저장
                </p>
                <p className="text-[11px] text-sky-300/75">
                  현재 검색/카테고리 기준으로 자동 추천
                </p>
              </div>
            </div>
          </button>
        )}

        {/* Existing Folders */}
        {folders.length > 0 && (
          <div className="max-h-52 overflow-y-auto space-y-1.5 mb-4 pr-0.5">
            {folders.map((folder) => {
              const alreadyIn = folder.items.some(
                (i) => i.card.url === card.url
              );
              return (
                <button
                  key={folder.id}
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(folder.id)}
                  className="w-full flex items-center justify-between rounded-xl bg-zinc-800/80 hover:bg-zinc-800 border border-zinc-700/60 px-3.5 py-2.5 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-sm font-medium text-zinc-100 truncate">
                      {folder.name}
                    </span>
                    <span className="text-xs text-zinc-400">
                      ({folder.items.length})
                    </span>
                  </div>
                  {alreadyIn ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                      <Check className="w-3.5 h-3.5" />
                      저장됨
                    </span>
                  ) : (
                    <span className="text-xs text-sky-400 font-medium">저장</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Create Custom Folder */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(newFolderName);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="새 폴더 이름 입력 (예: 삼성전자, 면접준비)"
            className="flex-1 rounded-xl bg-zinc-950 border border-zinc-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!newFolderName.trim() || saving}
            className="rounded-xl bg-zinc-100 text-zinc-950 font-semibold text-sm px-4 py-2.5 disabled:opacity-40 hover:bg-white transition shrink-0"
          >
            추가
          </button>
        </form>
      </div>
    </div>
  );
}
