import { NextRequest, NextResponse } from "next/server";
import { sendCreationMessage } from "../../../../server/creation";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      sessionId?: string;
      message?: string;
      libraryItemIds?: string[];
      collectedItemIds?: string[];
      expertIds?: string[];
    };

    const result = await sendCreationMessage({
      sessionId: body.sessionId,
      message: body.message ?? "",
      libraryItemIds: body.libraryItemIds,
      collectedItemIds: body.collectedItemIds,
      expertIds: body.expertIds,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to send creation message.",
      },
      { status: 500 },
    );
  }
}
