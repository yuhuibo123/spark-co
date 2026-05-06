import { NextRequest, NextResponse } from "next/server";
import { saveCollectedItemToLibrary } from "../../../../../../server/inspiration";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const result = await saveCollectedItemToLibrary(id);

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to save item to library.",
      },
      { status: 500 },
    );
  }
}
