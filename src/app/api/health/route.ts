import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "news-shorts",
    aiEnabled: Boolean(process.env.GEMINI_API_KEY),
    naverEnabled: Boolean(
      process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET
    ),
    timestamp: new Date().toISOString(),
  });
}
