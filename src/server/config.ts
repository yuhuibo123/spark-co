export type ServiceStatus = "configured" | "mock" | "manual" | "not_configured";

export type CrawlerMode = "mock" | "manual" | "local" | "api";

export type ServerConfig = {
  supabase: {
    url?: string;
    serviceRoleKey?: string;
    status: ServiceStatus;
  };
  ai: {
    provider: string;
    apiKey?: string;
    apiBaseUrl?: string;
    model: string;
    status: ServiceStatus;
  };
  crawler: {
    provider: "MediaCrawler";
    mode: CrawlerMode;
    apiUrl?: string;
    apiKey?: string;
    projectDir?: string;
    status: ServiceStatus;
  };
};

function optionalEnv(name: string) {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function getCrawlerMode(): CrawlerMode {
  const value = optionalEnv("MEDIACRAWLER_MODE");
  if (value === "api" || value === "local" || value === "manual" || value === "mock") {
    return value;
  }
  return "mock";
}

export function getServerConfig(): ServerConfig {
  const supabaseUrl = optionalEnv("SUPABASE_URL");
  const supabaseServiceRoleKey = optionalEnv("SUPABASE_SERVICE_ROLE_KEY");
  const aiProvider = optionalEnv("AI_PROVIDER") ?? "mock";
  const aiApiKey = optionalEnv("AI_API_KEY");
  const aiBaseUrl = optionalEnv("AI_BASE_URL");
  const aiModel = optionalEnv("AI_MODEL") ?? "mock-idea-coach";
  const crawlerMode = getCrawlerMode();
  const crawlerApiUrl = optionalEnv("MEDIACRAWLER_API_URL");
  const crawlerApiKey = optionalEnv("MEDIACRAWLER_API_KEY");
  const crawlerProjectDir = optionalEnv("MEDIACRAWLER_PROJECT_DIR");

  return {
    supabase: {
      url: supabaseUrl,
      serviceRoleKey: supabaseServiceRoleKey,
      status: supabaseUrl && supabaseServiceRoleKey ? "configured" : "not_configured",
    },
    ai: {
      provider: aiProvider,
      apiKey: aiApiKey,
      apiBaseUrl: aiBaseUrl,
      model: aiModel,
      status: aiProvider !== "mock" && aiApiKey ? "configured" : "mock",
    },
    crawler: {
      provider: "MediaCrawler",
      mode: crawlerMode,
      apiUrl: crawlerApiUrl,
      apiKey: crawlerApiKey,
      projectDir: crawlerProjectDir,
      status:
        crawlerMode === "api" && crawlerApiUrl
          ? "configured"
          : crawlerMode === "local" && crawlerProjectDir
            ? "configured"
            : crawlerMode === "manual"
              ? "manual"
              : "mock",
    },
  };
}

export function redactConfig(config = getServerConfig()) {
  return {
    supabase: {
      url: config.supabase.url ? "set" : "missing",
      serviceRoleKey: config.supabase.serviceRoleKey ? "set" : "missing",
      status: config.supabase.status,
    },
    ai: {
      provider: config.ai.provider,
      apiKey: config.ai.apiKey ? "set" : "missing",
      apiBaseUrl: config.ai.apiBaseUrl ? "set" : "missing",
      model: config.ai.model,
      status: config.ai.status,
    },
    crawler: {
      provider: config.crawler.provider,
      mode: config.crawler.mode,
      apiUrl: config.crawler.apiUrl ? "set" : "missing",
      apiKey: config.crawler.apiKey ? "set" : "missing",
      projectDir: config.crawler.projectDir ? "set" : "missing",
      status: config.crawler.status,
    },
  };
}
