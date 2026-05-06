import { NextRequest, NextResponse } from "next/server";
import { analyzeCollectedItem } from "../../../../../../server/inspiration";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const item = await analyzeCollectedItem(id);

    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to analyze inspiration item.",
      },
      { status: 500 },
    );
  }
}
