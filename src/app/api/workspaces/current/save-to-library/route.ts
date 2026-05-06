import { NextRequest, NextResponse } from "next/server";
import { saveWorkspaceToLibrary } from "../../../../../server/workspace";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { workspaceId?: string };
    if (!body.workspaceId) throw new Error("workspaceId is required.");

    const item = await saveWorkspaceToLibrary(body.workspaceId);
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to save workspace to library.",
      },
      { status: 500 },
    );
  }
}
