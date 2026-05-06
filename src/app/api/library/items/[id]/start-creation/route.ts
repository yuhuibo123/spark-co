import { NextRequest, NextResponse } from "next/server";
import { startCreationFromLibraryItem } from "../../../../../../server/library";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const result = await startCreationFromLibraryItem(id);

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to start creation.",
      },
      { status: 500 },
    );
  }
}
