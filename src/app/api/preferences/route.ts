import { NextRequest, NextResponse } from "next/server";
import { readStore, updatePreferences } from "@/lib/store";
import { UserPreferences } from "@/types/news";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await readStore();
  return NextResponse.json({ preferences: store.preferences });
}

export async function PATCH(request: NextRequest) {
  try {
    const patch = (await request.json()) as Partial<UserPreferences>;
    const preferences = await updatePreferences(patch);
    return NextResponse.json({ preferences });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "설정 저장 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
