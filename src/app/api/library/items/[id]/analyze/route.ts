import { NextRequest, NextResponse } from "next/server";
import { analyzeLibraryItem } from "../../../../../../server/library";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const item = await analyzeLibraryItem(id);

    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to organize library item.",
      },
      { status: 500 },
    );
  }
}
