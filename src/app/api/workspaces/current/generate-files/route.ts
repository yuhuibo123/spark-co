import { NextRequest, NextResponse } from "next/server";
import { generateStudentWorkspaceFiles } from "../../../../../server/workspace";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { workspaceId?: string };
    if (!body.workspaceId) throw new Error("workspaceId is required.");

    const items = await generateStudentWorkspaceFiles(body.workspaceId);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to generate workspace files.",
      },
      { status: 500 },
    );
  }
}
