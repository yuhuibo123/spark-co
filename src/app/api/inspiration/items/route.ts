import { NextRequest, NextResponse } from "next/server";
import { listInspirationItems } from "../../../../server/inspiration";

export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams.get("q") ?? undefined;
    const items = await listInspirationItems(query);

    return NextResponse.json(
      { ok: true, items },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to load inspiration items.",
      },
      { status: 500 },
    );
  }
}
