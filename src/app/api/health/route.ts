import { NextResponse } from "next/server";
import { getCrawlerReadiness } from "../../../server/crawler/client";
import { getServerConfig, redactConfig } from "../../../server/config";
import { checkSupabaseConnection } from "../../../server/supabase";

export async function GET() {
  const config = getServerConfig();
  const database = await checkSupabaseConnection();

  return NextResponse.json({
    ok: true,
    service: "spark-co",
    defaultUser: "default_user",
    database,
    ai: {
      ok: config.ai.status === "configured" || config.ai.status === "mock",
      status: config.ai.status,
      provider: config.ai.provider,
      model: config.ai.model,
      message:
        config.ai.status === "configured"
          ? "AI provider is configured."
          : "AI provider is running in mock mode until AI_PROVIDER and AI_API_KEY are set.",
    },
    crawler: getCrawlerReadiness(),
    config: redactConfig(config),
  });
}
