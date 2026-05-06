import { NextRequest, NextResponse } from "next/server";
import { createLibraryItem, listLibraryItems } from "../../../../server/library";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const items = await listLibraryItems({
      itemType: params.get("type") ?? undefined,
      platform: params.get("platform") ?? undefined,
      niche: params.get("niche") ?? undefined,
      tag: params.get("tag") ?? undefined,
      query: params.get("q") ?? undefined,
    });

    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to load library items.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const item = await createLibraryItem(await request.json());
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to create library item.",
      },
      { status: 500 },
    );
  }
}
