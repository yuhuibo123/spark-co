import { getServerConfig } from "../config";
import type {
  CrawlerCollectInput,
  CrawlerCollectResult,
  CrawlerCollectedItem,
  CrawlerTask,
  CrawlerTaskType,
} from "./types";

const DEFAULT_LIMIT = 20;
const CRAWLER_POLL_INTERVAL_MS = 2000;
const CRAWLER_TIMEOUT_MS = 180000;

type MediaCrawlerStatus = {
  status: "idle" | "running" | "stopping" | "error";
  platform?: string | null;
  crawler_type?: string | null;
  started_at?: string | null;
  error_message?: string | null;
};

type MediaCrawlerFile = {
  name: string;
  path: string;
  size: number;
  modified_at: number;
  record_count?: number;
  type?: string;
};

type MediaCrawlerFileList = {
  files?: MediaCrawlerFile[];
};

type MediaCrawlerFileContent = {
  data?: unknown[];
  total?: number;
};

function normalizeLimit(limit?: number) {
  if (!limit || Number.isNaN(limit)) return DEFAULT_LIMIT;
  return Math.max(1, Math.min(20, Math.floor(limit)));
}

function normalizeTaskType(input: CrawlerCollectInput): CrawlerTaskType {
  if (input.taskType) return input.taskType;
  if (input.contentUrl) return "link";
  if (input.account) return "account";
  return "keyword";
}

function buildTask(input: CrawlerCollectInput, status: CrawlerTask["status"] = "completed"): CrawlerTask {
  const now = new Date().toISOString();
  const taskType = normalizeTaskType(input);
  const query =
    input.query?.trim() ||
    input.account?.trim() ||
    input.contentUrl?.trim() ||
    input.manualTitle?.trim() ||
    "AI 创业";

  return {
    id: `mock-crawler-task-${Date.now()}`,
    userId: "default_user" as const,
    taskType,
    platform: input.platform || "xhs",
    query,
    account: input.account,
    contentUrl: input.contentUrl,
    limit: normalizeLimit(input.limit),
    includeComments: input.includeComments ?? true,
    status,
    startedAt: now,
    endedAt: status === "completed" ? now : undefined,
    createdAt: now,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeApiBaseUrl(url: string) {
  return url.replace(/\/+$/, "");
}

function mapPlatform(platform?: string) {
  const value = platform || "xhs";
  const map: Record<string, string> = {
    douyin: "dy",
    bilibili: "bili",
    weibo: "wb",
  };
  return map[value] ?? value;
}

function mapCrawlerType(input: CrawlerCollectInput) {
  const taskType = normalizeTaskType(input);
  if (taskType === "account") return "creator";
  if (taskType === "link") return "detail";
  return "search";
}

function buildMediaCrawlerStartRequest(input: CrawlerCollectInput) {
  const crawlerType = mapCrawlerType(input);
  const query = input.query?.trim() || "";
  const account = input.account?.trim() || query;
  const contentUrl = input.contentUrl?.trim() || query;

  return {
    platform: mapPlatform(input.platform),
    login_type: "qrcode",
    crawler_type: crawlerType,
    keywords: crawlerType === "search" ? query || "AI 创业" : "",
    specified_ids: crawlerType === "detail" ? contentUrl : "",
    creator_ids: crawlerType === "creator" ? account : "",
    start_page: 1,
    enable_comments: input.includeComments ?? true,
    enable_sub_comments: false,
    save_option: "json",
    headless: false,
  };
}

function headers(apiKey?: string) {
  return {
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    "Content-Type": "application/json",
  };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`MediaCrawler API responded with ${response.status}: ${detail.slice(0, 300)}`);
  }
  return (await response.json()) as T;
}

async function listMediaCrawlerFiles(apiBaseUrl: string, platform: string) {
  const payload = await fetchJson<MediaCrawlerFileList>(
    `${apiBaseUrl}/api/data/files?platform=${encodeURIComponent(platform)}&file_type=json`,
  );
  return payload.files ?? [];
}

async function waitForMediaCrawler(apiBaseUrl: string) {
  const started = Date.now();

  while (Date.now() - started < CRAWLER_TIMEOUT_MS) {
    const status = await fetchJson<MediaCrawlerStatus>(`${apiBaseUrl}/api/crawler/status`);
    if (status.status === "error") {
      throw new Error(status.error_message || "MediaCrawler task failed.");
    }
    if (status.status === "idle") return status;
    await sleep(CRAWLER_POLL_INTERVAL_MS);
  }

  throw new Error("MediaCrawler task timed out.");
}

function pickLatestResultFile(files: MediaCrawlerFile[], startedAt: number) {
  const candidates = files
    .filter(
      (file) =>
        file.path.includes("/json/") &&
        file.name.includes("contents") &&
        file.modified_at * 1000 >= startedAt - 5000,
    )
    .sort((a, b) => b.modified_at - a.modified_at);

  return (
    candidates[0] ??
    files
      .filter((file) => file.path.includes("/json/") && file.name.includes("contents"))
      .sort((a, b) => b.modified_at - a.modified_at)[0]
  );
}

function parseCount(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return undefined;

  const normalized = value.trim().replace(/,/g, "");
  if (!normalized) return undefined;
  const match = normalized.match(/([\d.]+)/);
  if (!match) return undefined;

  const base = Number(match[1]);
  if (Number.isNaN(base)) return undefined;
  if (normalized.includes("万")) return Math.round(base * 10000);
  if (normalized.toLowerCase().includes("k")) return Math.round(base * 1000);
  if (normalized.toLowerCase().includes("w")) return Math.round(base * 10000);
  return Math.round(base);
}

function parsePublishedAt(value: unknown) {
  if (typeof value === "number") return new Date(value).toISOString();
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value);
    if (!Number.isNaN(numeric)) return new Date(numeric).toISOString();
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return undefined;
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function normalizeKeyword(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function getItemSourceKeyword(raw: Record<string, unknown>) {
  return firstString(raw.source_keyword, raw.keyword, raw.search_keyword);
}

function filterRowsForCurrentInput(rows: unknown[], input: CrawlerCollectInput, task: CrawlerTask) {
  const crawlerType = mapCrawlerType(input);
  if (crawlerType !== "search") return rows;

  const expectedKeyword = normalizeKeyword(input.query?.trim() || task.query);
  if (!expectedKeyword) return rows;

  const matched = rows.filter((row) => {
    if (!row || typeof row !== "object") return false;
    const raw = row as Record<string, unknown>;
    return normalizeKeyword(getItemSourceKeyword(raw)) === expectedKeyword;
  });

  return matched.length ? matched : rows;
}

function mediaCrawlerItemToCollectedItem(
  raw: Record<string, unknown>,
  task: CrawlerTask,
  index: number,
): CrawlerCollectedItem {
  const title = firstString(raw.title, raw.note_title, raw.desc, raw.content, "未命名素材");
  const rawContent = firstString(raw.desc, raw.content, raw.text, raw.title);
  const likes = parseCount(raw.liked_count ?? raw.likes_count ?? raw.likes);
  const favorites = parseCount(raw.collected_count ?? raw.favorites_count ?? raw.collects);
  const shares = parseCount(raw.share_count ?? raw.shares_count ?? raw.shares);
  const commentsCount = parseCount(raw.comment_count ?? raw.comments_count ?? raw.comments);
  const interactionTotal = (likes ?? 0) + (favorites ?? 0) + (shares ?? 0) + (commentsCount ?? 0);

  return {
    id: `${task.id}-mediacrawler-${firstString(raw.note_id, raw.aweme_id, raw.id) || index}`,
    userId: "default_user" as const,
    collectionTaskId: task.id,
    platform: task.platform,
    title,
    author: firstString(raw.nickname, raw.author_name, raw.user_nickname, raw.user_id, "未知作者"),
    authorProfileUrl: firstString(raw.author_profile_url, raw.user_link) || undefined,
    contentUrl: firstString(raw.note_url, raw.content_url, raw.url, raw.video_url),
    publishedAt: parsePublishedAt(raw.time ?? raw.publish_time ?? raw.published_at),
    rawContent,
    summary: rawContent.slice(0, 220) || title,
    thumbnailUrl: firstString(raw.image_list, raw.cover_url, raw.avatar) || undefined,
    likes,
    favorites,
    shares,
    commentsCount,
    commentSamples: [],
    fanLanguageSamples: [],
    heatScore: Math.min(100, Math.round(Math.log10(interactionTotal + 1) * 20)),
    interactionStrength:
      interactionTotal > 0
        ? `点赞 ${likes ?? 0}，收藏 ${favorites ?? 0}，评论 ${commentsCount ?? 0}，转发 ${shares ?? 0}。`
        : "MediaCrawler 未返回互动数据。",
    repeatability: "待 AI 拆解：已完成原始采集，可进入素材分析。",
    hotReason: firstString(raw.source_keyword)
      ? `来自关键词「${firstString(raw.source_keyword)}」的采集结果。`
      : "来自 MediaCrawler 的真实采集结果。",
    fitReason: "待结合创作者档案判断账号适配度。",
    userNote: "MediaCrawler 真实采集结果，待 AI 补充适配判断。",
    savedToLibrary: false,
    usedForCreation: false,
    createdAt: new Date().toISOString(),
  };
}

async function collectFromMediaCrawlerApi(
  input: CrawlerCollectInput,
  task: CrawlerTask,
): Promise<CrawlerCollectResult> {
  const config = getServerConfig();
  if (!config.crawler.apiUrl) throw new Error("MEDIACRAWLER_API_URL is missing.");

  const apiBaseUrl = normalizeApiBaseUrl(config.crawler.apiUrl);
  const platform = mapPlatform(input.platform);
  const startedAt = Date.now();

  await fetchJson(`${apiBaseUrl}/api/crawler/start`, {
    method: "POST",
    headers: headers(config.crawler.apiKey),
    body: JSON.stringify(buildMediaCrawlerStartRequest(input)),
  });

  await waitForMediaCrawler(apiBaseUrl);

  const files = await listMediaCrawlerFiles(apiBaseUrl, platform);
  const latestFile = pickLatestResultFile(files, startedAt);
  if (!latestFile) {
    return {
      provider: "MediaCrawler",
      mode: "api",
      task,
      results: [],
      message: "MediaCrawler completed but no JSON result file was found.",
    };
  }

  const filePath = encodeURIComponent(latestFile.path);
  const payload = await fetchJson<MediaCrawlerFileContent>(
    `${apiBaseUrl}/api/data/files/${filePath}?preview=true&limit=500`,
  );
  const rows = filterRowsForCurrentInput(Array.isArray(payload.data) ? payload.data : [], input, task);

  return {
    provider: "MediaCrawler",
    mode: "api",
    task,
    results: rows
      .slice(0, task.limit)
      .map((item, index) => mediaCrawlerItemToCollectedItem(item as Record<string, unknown>, task, index)),
    message: `MediaCrawler API collection completed. Source file: ${latestFile.path}`,
  };
}

function buildMockItems(task: CrawlerTask): CrawlerCollectedItem[] {
  const keyword = task.query || "AI 创业";
  const now = new Date().toISOString();
  const studentItems: CrawlerCollectedItem[] = [
    {
      id: `${task.id}-student-ppt`,
      userId: "default_user" as const,
      collectionTaskId: task.id,
      platform: task.platform,
      title: "我用 AI 30 分钟做完小组汇报 PPT",
      author: "普通大学生样本",
      authorProfileUrl: "https://example.com/mediacrawler/mock/student-ppt-author",
      contentUrl: "https://example.com/mediacrawler/mock/student-ppt",
      publishedAt: now,
      rawContent:
        "小组汇报最崩溃的不是做 PPT，而是不知道先整理什么。我这次让 AI 先把课程要求拆成大纲，再把每页 PPT 变成一句话标题，最后补了讲稿和分工表。评论区很多人问 prompt 和模板。",
      summary: "把小组汇报从混乱任务拆成课程要求、大纲、页面标题、讲稿和分工表，收藏动机强。",
      thumbnailUrl: "https://example.com/mediacrawler/mock/student-ppt-cover.jpg",
      likes: 3260,
      favorites: 1840,
      shares: 420,
      commentsCount: 238,
      commentSamples: ["求 prompt", "小组作业真的需要这个", "能不能出一个汇报模板"],
      fanLanguageSamples: ["求模板", "小组作业救命", "普通学生也能照做吗"],
      heatScore: 94,
      interactionStrength: "收藏和评论都很高，说明模板需求强，适合做系列内容入口。",
      repeatability: "高：保留「学生痛点 + AI 拆步骤 + 可复制模板」结构，可扩展到简历、笔记、面试。",
      hotReason: "场景具体、结果承诺清晰，评论区出现大量模板索取，具备强收藏和私信转化信号。",
      fitReason: "适合“大学生 AI 自救指南”用第一人称试用口吻复刻，强调不代做作业，只教整理思路。",
      userNote: "学生场景 mock 数据，可用于明天 demo 的灵感发现和爆款拆解。",
      savedToLibrary: false,
      usedForCreation: false,
      createdAt: now,
    },
    {
      id: `${task.id}-student-resume`,
      userId: "default_user" as const,
      collectionTaskId: task.id,
      platform: task.platform,
      title: "空白实习简历，被 AI 改成能投递的版本",
      author: "求职互助样本",
      authorProfileUrl: "https://example.com/mediacrawler/mock/student-resume-author",
      contentUrl: "https://example.com/mediacrawler/mock/student-resume",
      publishedAt: new Date(Date.now() - 86400000).toISOString(),
      rawContent:
        "很多大学生不是没有经历，而是不知道怎么把课程项目、社团经历和兼职写成岗位语言。我用 AI 先提取经历，再匹配 JD，最后改成 STAR 表达。评论区都在问应届生没项目怎么办。",
      summary: "把学生经历翻译成岗位语言，适合实习求职焦虑人群收藏。",
      thumbnailUrl: "https://example.com/mediacrawler/mock/student-resume-cover.jpg",
      likes: 2180,
      favorites: 1690,
      shares: 330,
      commentsCount: 186,
      commentSamples: ["没有项目经历怎么办", "求简历 prompt", "能不能出运营岗版本"],
      fanLanguageSamples: ["没经历怎么写", "应届生太难了", "求岗位版模板"],
      heatScore: 91,
      interactionStrength: "收藏占比极高，评论集中在细分岗位和模板需求。",
      repeatability: "高：同一结构可以拆成运营岗、产品岗、设计岗、教培岗等系列选题。",
      hotReason: "求职压力强、结果可感知，标题直接承诺“能投递”，触发收藏和转发。",
      fitReason: "适合学生身份创作者用同龄人视角讲清楚方法，边界是辅助表达，不虚构经历。",
      userNote: "学生场景 mock 数据，可用于 AI 实习简历关键词演示。",
      savedToLibrary: false,
      usedForCreation: false,
      createdAt: now,
    },
    {
      id: `${task.id}-student-report`,
      userId: "default_user" as const,
      collectionTaskId: task.id,
      platform: task.platform,
      title: "课程汇报神器：把一堆资料变成 5 分钟展示",
      author: "课堂效率样本",
      authorProfileUrl: "https://example.com/mediacrawler/mock/student-report-author",
      contentUrl: "https://example.com/mediacrawler/mock/student-report",
      publishedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      rawContent:
        "期末课程汇报前，资料太多反而不知道讲什么。我的做法是让 AI 先提炼一个主观点，再拆成背景、证据、案例和结尾问题，最后输出一页讲稿。适合不擅长表达的同学。",
      summary: "从资料堆里提炼主观点和 5 分钟展示结构，适合课程汇报场景。",
      thumbnailUrl: "https://example.com/mediacrawler/mock/student-report-cover.jpg",
      likes: 1420,
      favorites: 1120,
      shares: 260,
      commentsCount: 132,
      commentSamples: ["明天就汇报了救命", "这个适合文科课吗", "求 5 分钟模板"],
      fanLanguageSamples: ["资料太多", "不知道讲什么", "不擅长表达"],
      heatScore: 87,
      interactionStrength: "收藏强，评论有明显时间压力和场景迁移需求。",
      repeatability: "中高：需要结合真实课程场景，否则容易像通用工具教程。",
      hotReason: "期末/小组汇报是高频学生痛点，标题里的“神器”降低理解成本。",
      fitReason: "适合做成“我刚试完”的真实实验型内容，强调 AI 帮整理，不替学生完成学习。",
      userNote: "学生场景 mock 数据，可用于课程汇报神器关键词演示。",
      savedToLibrary: false,
      usedForCreation: false,
      createdAt: now,
    },
  ];

  if (/大学生|学生|ppt|PPT|简历|实习|课程|汇报|小组|作业/i.test(keyword)) {
    return studentItems.slice(0, task.limit);
  }

  return [
    {
      id: `${task.id}-item-1`,
      userId: "default_user" as const,
      collectionTaskId: task.id,
      platform: task.platform,
      title: `${keyword}：普通人也能复用的 3 秒开场`,
      author: "成长型创作者样本 A",
      authorProfileUrl: "https://example.com/mediacrawler/mock/author-a",
      contentUrl: "https://example.com/mediacrawler/mock/content-1",
      publishedAt: now,
      rawContent:
        "用一个强冲突问题开场，再接个人经历和可执行清单，评论区互动集中在“我也遇到过”。",
      summary: "强冲突开场 + 个人经历 + 可执行清单，适合转成视频号口播脚本。",
      thumbnailUrl: "https://example.com/mediacrawler/mock/cover-1.jpg",
      likes: 1280,
      favorites: 640,
      shares: 212,
      commentsCount: 96,
      commentSamples: ["我也卡在第一步", "这个模板能不能展开讲", "普通人版本很有用"],
      fanLanguageSamples: ["不知道怎么开始", "想要能直接照做的", "别太理论"],
      heatScore: 86,
      interactionStrength: "收藏和转发占比高，说明工具感强。",
      repeatability: "高：结构清晰，素材门槛低，可替换成不同赛道案例。",
      hotReason: "关键词和痛点贴合，钩子明确，评论区有二创空间。",
      fitReason: "适合用来训练普通创作者把个人经历转成低门槛方法论。",
      userNote: "mock 数据，等待接入 MediaCrawler 后替换。",
      savedToLibrary: false,
      usedForCreation: false,
      createdAt: now,
    },
    {
      id: `${task.id}-item-2`,
      userId: "default_user" as const,
      collectionTaskId: task.id,
      platform: task.platform,
      title: `${keyword}：从焦虑到行动的内容拆解`,
      author: "内容观察样本 B",
      authorProfileUrl: "https://example.com/mediacrawler/mock/author-b",
      contentUrl: "https://example.com/mediacrawler/mock/content-2",
      publishedAt: new Date(Date.now() - 86400000).toISOString(),
      rawContent: "标题使用结果承诺，正文用三个误区承接，适合作为内容启动包的选题入口。",
      summary: "结果承诺标题 + 三个误区结构，适合做收藏型内容。",
      thumbnailUrl: "https://example.com/mediacrawler/mock/cover-2.jpg",
      likes: 920,
      favorites: 780,
      shares: 156,
      commentsCount: 72,
      commentSamples: ["收藏了慢慢看", "这个误区我一直有", "能不能给个清单"],
      fanLanguageSamples: ["怕做错", "想要清单", "有没有案例"],
      heatScore: 81,
      interactionStrength: "收藏强，评论中有大量二次问题。",
      repeatability: "中高：需要补充个人经历，否则容易像泛知识。",
      hotReason: "有明确转发点，可用于生成系列选题。",
      fitReason: "适合根据创作者档案改成“我的真实试错经历”。",
      userNote: "mock 数据，适合第一版流程联调。",
      savedToLibrary: false,
      usedForCreation: false,
      createdAt: now,
    },
  ].slice(0, task.limit);
}

function buildManualItem(input: CrawlerCollectInput, task: CrawlerTask): CrawlerCollectedItem {
  const now = new Date().toISOString();
  const title = input.manualTitle?.trim() || input.query?.trim() || "手动导入素材";
  const rawContent = input.manualContent?.trim() || input.query?.trim() || title;
  const author = input.manualAuthor?.trim() || input.account?.trim() || "手动导入";

  return {
    id: `${task.id}-manual-item`,
    userId: "default_user",
    collectionTaskId: task.id,
    platform: task.platform,
    title,
    author,
    authorProfileUrl: undefined,
    contentUrl: input.contentUrl?.trim() || "",
    publishedAt: now,
    rawContent,
    summary: rawContent.slice(0, 220) || title,
    thumbnailUrl: undefined,
    likes: undefined,
    favorites: undefined,
    shares: undefined,
    commentsCount: undefined,
    commentSamples: [],
    fanLanguageSamples: [],
    heatScore: 0,
    interactionStrength: "手动导入素材暂未包含互动数据。",
    repeatability: "待 AI 拆解：已手动导入，可进入素材分析。",
    hotReason: "来自用户手动导入，待 AI 判断热点原因。",
    fitReason: "待结合创作者档案判断账号适配度。",
    userNote: "手动导入素材，建议补充原文链接和评论样本。",
    savedToLibrary: false,
    usedForCreation: false,
    createdAt: now,
  };
}

export async function collectWithMediaCrawler(
  input: CrawlerCollectInput,
): Promise<CrawlerCollectResult> {
  const config = getServerConfig();
  const task = buildTask(input);

  if (config.crawler.mode === "manual") {
    if ((input.taskType ?? "manual") === "manual") {
      return {
        provider: "MediaCrawler",
        mode: "manual",
        task: { ...task, taskType: "manual" },
        results: [buildManualItem(input, task)],
        message: "Manual inspiration item imported. No crawler process was executed.",
      };
    }

    return {
      provider: "MediaCrawler",
      mode: "manual",
      task: { ...task, taskType: input.taskType ?? "manual" },
      results: buildMockItems(task).map((item) => ({
        ...item,
        userNote: "当前为 manual 模式：用户可手动导入或补充采集字段。",
      })),
      message: "MediaCrawler manual mode is ready. No crawler process was executed.",
    };
  }

  if (input.taskType === "manual") {
    return {
      provider: "MediaCrawler",
      mode: "manual",
      task: { ...task, taskType: "manual" },
      results: [buildManualItem(input, task)],
      message: "Manual inspiration item imported. No crawler process was executed.",
    };
  }

  if (config.crawler.mode === "api" && config.crawler.apiUrl) {
    return collectFromMediaCrawlerApi(input, task);
  }

  if (config.crawler.mode === "local" && config.crawler.projectDir) {
    return {
      provider: "MediaCrawler",
      mode: "local",
      task: {
        ...task,
        status: "failed",
        failureReason:
          "Local MediaCrawler project directory is configured, but local execution is intentionally disabled until install/login/command details are confirmed.",
      },
      results: [],
      message:
        "MediaCrawler local mode detected. Confirm installation, login state, and execution command before enabling local collection.",
    };
  }

  return {
    provider: "MediaCrawler",
    mode: "mock",
    task,
    results: buildMockItems(task),
    message: "MediaCrawler is running in mock mode until MEDIACRAWLER_* settings are configured.",
  };
}

export function getCrawlerReadiness() {
  const config = getServerConfig();

  return {
    provider: "MediaCrawler" as const,
    ok: true,
    status: config.crawler.status,
    mode: config.crawler.mode,
    message:
      config.crawler.status === "configured"
        ? `MediaCrawler ${config.crawler.mode} mode is configured.`
        : `MediaCrawler is running in ${config.crawler.status} mode.`,
  };
}
