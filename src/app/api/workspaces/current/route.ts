import { NextRequest, NextResponse } from "next/server";
import { getCurrentWorkspace, saveCurrentWorkspace } from "../../../../server/workspace";

export async function GET() {
  try {
    const workspace = await getCurrentWorkspace();
    return NextResponse.json({ ok: true, workspace });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to load current workspace.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const workspace = await saveCurrentWorkspace(await request.json());
    return NextResponse.json({ ok: true, workspace });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to save current workspace.",
      },
      { status: 500 },
    );
  }
}
