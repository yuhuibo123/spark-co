import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerConfig } from "./config";
import type { Database } from "./db";

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseAdminClient() {
  const config = getServerConfig();
  if (!config.supabase.url || !config.supabase.serviceRoleKey) return null;

  cachedClient ??= createClient<Database>(config.supabase.url, config.supabase.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}

export async function checkSupabaseConnection() {
  const config = getServerConfig();
  if (!config.supabase.url || !config.supabase.serviceRoleKey) {
    return {
      ok: false,
      status: "not_configured" as const,
      message: "SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing.",
    };
  }

  try {
    const response = await fetch(`${config.supabase.url}/rest/v1/`, {
      headers: {
        apikey: config.supabase.serviceRoleKey,
        Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
      },
      cache: "no-store",
    });

    return {
      ok: response.ok,
      status: response.ok ? ("configured" as const) : ("error" as const),
      message: response.ok
        ? "Supabase REST endpoint is reachable."
        : `Supabase responded with ${response.status}.`,
    };
  } catch (error) {
    return {
      ok: false,
      status: "error" as const,
      message: error instanceof Error ? error.message : "Unknown Supabase connection error.",
    };
  }
}
