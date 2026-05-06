import { NextRequest, NextResponse } from "next/server";
import { collectAndPersist } from "../../../../../server/crawler/store";
import type { CrawlerCollectInput } from "../../../../../server/crawler/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as CrawlerCollectInput;
    const result = await collectAndPersist(body);

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to collect inspiration items.",
      },
      { status: 500 },
    );
  }
}
