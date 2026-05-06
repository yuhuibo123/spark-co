import { NextResponse } from "next/server";
import { getCrawlerReadiness } from "../../../../server/crawler/client";

export function GET() {
  return NextResponse.json({ ok: true, crawler: getCrawlerReadiness() });
}
