import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateDefaultProfile,
  sanitizeProfileDraft,
  toProfileDraft,
  updateDefaultProfile,
} from "../../../server/profile";

export async function GET() {
  try {
    const profile = await getOrCreateDefaultProfile();
    return NextResponse.json({ ok: true, profile: toProfileDraft(profile), meta: profile });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to load creator profile.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const draft = sanitizeProfileDraft(body);
    const profile = await updateDefaultProfile(draft);

    return NextResponse.json({ ok: true, profile: toProfileDraft(profile), meta: profile });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to save creator profile.",
      },
      { status: 500 },
    );
  }
}
