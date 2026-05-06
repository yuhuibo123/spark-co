import { DEFAULT_USER_ID } from "./db/schema";
import type { CreationSession, LibraryItem, LibraryItemType } from "./db";
import { getAiProvider } from "./ai/provider";
import { getOrCreateDefaultProfile } from "./profile";
import { getSupabaseAdminClient } from "./supabase";

export type LibraryItemView = {
  id: string;
  itemType: LibraryItemType;
  title: string;
  source: string;
  sourcePlatform: string | null;
  sourceUrl: string | null;
  niche: string;
  tags: string[];
  summary: string;
  rawContent: string;
  commentOrFanSamples: unknown;
  userNote: string;
  aiHooks: unknown;
  aiStructure: unknown;
  aiSharePoints: unknown;
  aiRepeatableAngles: unknown;
  aiAccountFit: string;
  usedForCreation: boolean;
  sourceCollectedItemId: string | null;
  relatedWorkspaceId: string | null;
  relatedReviewId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LibraryItemFilters = {
  itemType?: string;
  platform?: string;
  niche?: string;
  tag?: string;
  query?: string;
};

function getClient() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase as any;
}

function toLibraryItemView(item: LibraryItem): LibraryItemView {
  return {
    id: item.id,
    itemType: item.item_type,
    title: item.title,
    source: item.source,
    sourcePlatform: item.source_platform,
    sourceUrl: item.source_url,
    niche: item.niche,
    tags: item.tags ?? [],
    summary: item.summary,
    rawContent: item.raw_content,
    commentOrFanSamples: item.comment_or_fan_samples,
    userNote: item.user_note,
    aiHooks: item.ai_hooks,
    aiStructure: item.ai_structure,
    aiSharePoints: item.ai_share_points,
    aiRepeatableAngles: item.ai_repeatable_angles,
    aiAccountFit: item.ai_account_fit,
    usedForCreation: item.used_for_creation,
    sourceCollectedItemId: item.source_collected_item_id,
    relatedWorkspaceId: item.related_workspace_id,
    relatedReviewId: item.related_review_id,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function cleanString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function cleanTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((tag) => cleanString(tag))
    .filter(Boolean)
    .slice(0, 20);
}

function compactText(value?: string | null, max = 1100) {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanString(item)).filter(Boolean).slice(0, 8);
}

function profileLine(profile: Record<string, string>) {
  return [
    profile.account_positioning ? `账号定位：${profile.account_positioning}` : "",
    profile.target_followers ? `目标粉丝：${profile.target_followers}` : "",
    profile.content_pillars ? `内容支柱：${profile.content_pillars}` : "",
    profile.monetization_direction ? `商业化方向：${profile.monetization_direction}` : "",
    profile.fan_language ? `粉丝语言：${profile.fan_language}` : "",
    profile.boundaries ? `边界：${profile.boundaries}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

type LibraryBreakdown = {
  summary: string;
  niche: string;
  tags: string[];
  hooks: string[];
  contentStructure: string;
  sharePoints: string[];
  repeatableAngles: string[];
  accountFit: string;
  riskNote: string;
  useCases: string[];
  fanLanguage: string[];
};

function fallbackLibraryBreakdown(item: LibraryItem, profile: Record<string, string>): LibraryBreakdown {
  const positioning = profile.account_positioning || "你的账号定位";
  const audience = profile.target_followers || "目标粉丝";
  const baseTags = [item.source_platform, item.item_type, item.niche].filter(Boolean) as string[];

  return {
    summary:
      item.summary ||
      compactText(item.raw_content, 240) ||
      "这条素材还没有足够正文，先作为待补充参考保留。",
    niche: item.niche || "待确认赛道",
    tags: Array.from(new Set([...baseTags, "待复用", "待拆解"])).slice(0, 6),
    hooks: [
      "用具体结果或强场景开头，先让目标用户意识到这和自己有关。",
      "把原素材的表达换成你的真实观察，保留结构，不照搬人设。",
    ],
    contentStructure: "开头给具体处境，中段拆 2 到 3 个关键步骤，结尾引导用户评论自己的问题。",
    sharePoints: [
      "可沉淀为清单、教程或案例复盘。",
      `适合服务「${audience}」对具体方法的需求。`,
    ],
    repeatableAngles: [
      `改成「${positioning}」相关的真实案例。`,
      "抽取标题结构、问题结构和评论区语言，再替换成你的经历。",
    ],
    accountFit: `如果目标粉丝是「${audience}」，这条素材可作为痛点入口；创作时要补上你的个人经验和边界。`,
    riskNote: profile.boundaries || "不要照搬标题、人设和具体经历；优先复用结构、用户痛点和信息组织方式。",
    useCases: ["60 秒口播", "清单帖", "避坑帖", "案例拆解"],
    fanLanguage: [],
  };
}

function extractJson(text: string) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const raw = fenced ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Partial<LibraryBreakdown>;
  } catch {
    return null;
  }
}

export async function listLibraryItems(filters: LibraryItemFilters = {}) {
  let request = getClient()
    .from("library_items")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .order("updated_at", { ascending: false })
    .limit(120);

  if (filters.itemType) request = request.eq("item_type", filters.itemType);
  if (filters.platform) request = request.eq("source_platform", filters.platform);
  if (filters.niche) request = request.ilike("niche", `%${filters.niche}%`);
  if (filters.tag) request = request.contains("tags", [filters.tag]);

  const keyword = filters.query?.trim();
  if (keyword) {
    const pattern = `%${keyword}%`;
    request = request.or(
      `title.ilike.${pattern},summary.ilike.${pattern},raw_content.ilike.${pattern},source.ilike.${pattern},source_platform.ilike.${pattern},niche.ilike.${pattern},user_note.ilike.${pattern},ai_account_fit.ilike.${pattern}`,
    );
  }

  const { data, error } = await request;
  if (error) throw error;

  return ((data ?? []) as LibraryItem[]).map(toLibraryItemView);
}

export async function getLibraryItem(id: string) {
  const { data, error } = await getClient()
    .from("library_items")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", id)
    .single();

  if (error) throw error;
  return toLibraryItemView(data as LibraryItem);
}

export async function createLibraryItem(input: Record<string, unknown>) {
  const payload = {
    user_id: DEFAULT_USER_ID,
    item_type: cleanString(input.itemType) || "user_note",
    title: cleanString(input.title) || "未命名素材",
    source: cleanString(input.source) || "手动记录",
    source_platform: cleanString(input.sourcePlatform) || null,
    source_url: cleanString(input.sourceUrl) || null,
    niche: cleanString(input.niche),
    tags: cleanTags(input.tags),
    summary: cleanString(input.summary),
    raw_content: cleanString(input.rawContent),
    user_note: cleanString(input.userNote),
  };

  const { data, error } = await getClient()
    .from("library_items")
    .insert(payload)
    .select("*")
    .single();

  if (error) throw error;
  return toLibraryItemView(data as LibraryItem);
}

export async function updateLibraryItem(id: string, input: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};
  if ("title" in input) payload.title = cleanString(input.title) || "未命名素材";
  if ("source" in input) payload.source = cleanString(input.source);
  if ("sourcePlatform" in input) payload.source_platform = cleanString(input.sourcePlatform) || null;
  if ("sourceUrl" in input) payload.source_url = cleanString(input.sourceUrl) || null;
  if ("niche" in input) payload.niche = cleanString(input.niche);
  if ("tags" in input) payload.tags = cleanTags(input.tags);
  if ("summary" in input) payload.summary = cleanString(input.summary);
  if ("rawContent" in input) payload.raw_content = cleanString(input.rawContent);
  if ("userNote" in input) payload.user_note = cleanString(input.userNote);

  const { data, error } = await getClient()
    .from("library_items")
    .update(payload)
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return toLibraryItemView(data as LibraryItem);
}

export async function deleteLibraryItem(id: string) {
  const { error } = await getClient()
    .from("library_items")
    .delete()
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", id);

  if (error) throw error;
}

export async function analyzeLibraryItem(id: string) {
  const item = await getLibraryItem(id);
  const dbItem = {
    item_type: item.itemType,
    source_platform: item.sourcePlatform,
    niche: item.niche,
    summary: item.summary,
    raw_content: item.rawContent,
  } as LibraryItem;
  const profile = (await getOrCreateDefaultProfile()) as Record<string, string>;
  let breakdown = fallbackLibraryBreakdown(dbItem, profile);

  const provider = getAiProvider();
  const aiResult = await provider.generateText({
    temperature: 0.25,
    messages: [
      {
        role: "system",
        content:
          "你是 Spark Co 的图书馆素材整理助手。只输出 JSON，不要 markdown。字段：summary, niche, tags, hooks, contentStructure, sharePoints, repeatableAngles, accountFit, riskNote, useCases, fanLanguage。所有字段都要服务于创作者下次复用素材，不要写空泛套话。",
      },
      {
        role: "user",
        content: [
          "请把这条图书馆素材整理成可复用的创作资产。",
          "",
          "创作者档案：",
          profileLine(profile) || "暂无完整档案。",
          "",
          "素材信息：",
          `类型：${item.itemType}`,
          `标题：${item.title}`,
          `来源：${item.source}`,
          `平台：${item.sourcePlatform ?? ""}`,
          `原备注：${item.userNote}`,
          `正文/摘要：${compactText(item.rawContent || item.summary)}`,
        ].join("\n"),
      },
    ],
  });

  if (aiResult.mode === "api") {
    const parsed = extractJson(aiResult.text);
    if (parsed?.summary && parsed.accountFit) {
      breakdown = {
        summary: cleanString(parsed.summary) || breakdown.summary,
        niche: cleanString(parsed.niche) || breakdown.niche,
        tags: asStringArray(parsed.tags).length ? asStringArray(parsed.tags) : breakdown.tags,
        hooks: asStringArray(parsed.hooks).length ? asStringArray(parsed.hooks) : breakdown.hooks,
        contentStructure: cleanString(parsed.contentStructure) || breakdown.contentStructure,
        sharePoints: asStringArray(parsed.sharePoints).length
          ? asStringArray(parsed.sharePoints)
          : breakdown.sharePoints,
        repeatableAngles: asStringArray(parsed.repeatableAngles).length
          ? asStringArray(parsed.repeatableAngles)
          : breakdown.repeatableAngles,
        accountFit: cleanString(parsed.accountFit) || breakdown.accountFit,
        riskNote: cleanString(parsed.riskNote) || breakdown.riskNote,
        useCases: asStringArray(parsed.useCases).length ? asStringArray(parsed.useCases) : breakdown.useCases,
        fanLanguage: asStringArray(parsed.fanLanguage),
      };
    }
  }

  const mergedTags = Array.from(new Set([...item.tags, ...breakdown.tags])).filter(Boolean).slice(0, 20);
  const { data, error } = await getClient()
    .from("library_items")
    .update({
      summary: breakdown.summary,
      niche: breakdown.niche,
      tags: mergedTags,
      user_note: breakdown.riskNote,
      ai_hooks: breakdown.hooks,
      ai_structure: {
        content_structure: breakdown.contentStructure,
        risk_note: breakdown.riskNote,
        use_cases: breakdown.useCases,
        fan_language: breakdown.fanLanguage,
        analyzed_by: aiResult.mode,
      },
      ai_share_points: breakdown.sharePoints,
      ai_repeatable_angles: breakdown.repeatableAngles,
      ai_account_fit: breakdown.accountFit,
    })
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return toLibraryItemView(data as LibraryItem);
}

export async function startCreationFromLibraryItem(id: string) {
  const item = await getLibraryItem(id);
  const supabase = getClient();

  const { data: session, error: sessionError } = await supabase
    .from("creation_sessions")
    .insert({
      user_id: DEFAULT_USER_ID,
      title: `基于素材：${item.title}`.slice(0, 80),
      source: "library_item",
      current_stage: "idea_discovery",
    })
    .select("*")
    .single();

  if (sessionError) throw sessionError;

  const { error: relationError } = await supabase.from("creation_session_library_items").insert({
    session_id: session.id,
    library_item_id: item.id,
  });

  if (relationError) throw relationError;

  const { data: updatedItem, error: updateError } = await supabase
    .from("library_items")
    .update({ used_for_creation: true })
    .eq("id", item.id)
    .select("*")
    .single();

  if (updateError) throw updateError;

  return {
    session: session as CreationSession,
    item: toLibraryItemView(updatedItem as LibraryItem),
  };
}
