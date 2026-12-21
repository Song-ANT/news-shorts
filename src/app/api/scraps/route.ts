import { NextRequest, NextResponse } from "next/server";
import {
  addScrapToFolder,
  createFolder,
  deleteFolder,
  readStore,
  removeScrapItem,
} from "@/lib/store";
import { VerifiedShortCard } from "@/types/news";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await readStore();
  return NextResponse.json(store);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action: "scrap" | "createFolder";
      name?: string;
      folderNameOrId?: string;
      card?: VerifiedShortCard;
    };

    if (body.action === "createFolder") {
      if (!body.name?.trim()) {
        return NextResponse.json(
          { error: "폴더 이름을 입력해 주세요." },
          { status: 400 }
        );
      }
      const folder = await createFolder(body.name);
      const store = await readStore();
      return NextResponse.json({ folder, store });
    }

    if (body.action === "scrap") {
      if (!body.card) {
        return NextResponse.json(
          { error: "스크랩할 카드 정보가 없습니다." },
          { status: 400 }
        );
      }
      const result = await addScrapToFolder(
        body.folderNameOrId || body.card.queryContext || "기본 스크랩",
        body.card
      );
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "지원하지 않는 요청입니다." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "요청 처리에 실패했습니다.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId");
    const itemId = searchParams.get("itemId");

    if (!folderId) {
      return NextResponse.json(
        { error: "folderId가 필요합니다." },
        { status: 400 }
      );
    }

    const store = itemId
      ? await removeScrapItem(folderId, itemId)
      : await deleteFolder(folderId);

    return NextResponse.json({ store });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "삭제 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
