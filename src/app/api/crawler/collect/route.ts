import { NextRequest, NextResponse } from "next/server";
import { collectAndPersist } from "../../../../server/crawler/store";
import type { CrawlerCollectInput } from "../../../../server/crawler/types";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "AI 创业";
  const platform = request.nextUrl.searchParams.get("platform") ?? "xhs";
  const limit = Number(request.nextUrl.searchParams.get("limit") ?? "20");
  const includeComments = request.nextUrl.searchParams.get("includeComments") !== "false";
  const result = await collectAndPersist({
    taskType: "keyword",
    platform,
    query,
    limit,
    includeComments,
  });

  return NextResponse.json({ ok: true, ...result });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as CrawlerCollectInput;
  const result = await collectAndPersist(body);

  return NextResponse.json({ ok: true, ...result });
}
