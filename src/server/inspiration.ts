import { DEFAULT_USER_ID } from "./db/schema";
import type { CollectedItem, LibraryItem } from "./db";
import { getAiProvider } from "./ai/provider";
import { getOrCreateDefaultProfile } from "./profile";
import { getSupabaseAdminClient } from "./supabase";

export type InspirationItem = {
  id: string;
  platform: string;
  title: string;
  authorName: string;
  contentUrl: string | null;
  summary: string;
  rawContent: string;
  thumbnailUrl: string | null;
  likesCount: number | null;
  favoritesCount: number | null;
  sharesCount: number | null;
  commentsCount: number | null;
  heatScore: number | null;
  interactionStrength: string;
  repeatability: string;
  hotReason: string;
  fitReason: string;
  userNote: string;
  savedToLibrary: boolean;
  createdAt: string;
};

function getClient() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase as any;
}

export function toInspirationItem(item: CollectedItem): InspirationItem {
  return {
    id: item.id,
    platform: item.platform,
    title: item.title,
    authorName: item.author_name,
    contentUrl: item.content_url,
    summary: item.summary,
    rawContent: item.raw_content ?? "",
    thumbnailUrl: item.thumbnail_url,
    likesCount: item.likes_count,
    favoritesCount: item.favorites_count,
    sharesCount: item.shares_count,
    commentsCount: item.comments_count,
    heatScore: item.heat_score,
    interactionStrength: item.interaction_strength,
    repeatability: item.repeatability,
    hotReason: item.hot_reason,
    fitReason: item.fit_reason,
    userNote: item.user_note,
    savedToLibrary: item.saved_to_library,
    createdAt: item.created_at,
  };
}

function normalizeSearchText(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function itemMatchesNormalizedQuery(item: CollectedItem, normalizedQuery: string) {
  if (!normalizedQuery) return true;

  return [
    item.title,
    item.summary,
    item.raw_content,
    item.author_name,
    item.platform,
    item.hot_reason,
    item.fit_reason,
    item.repeatability,
    item.user_note,
  ].some((value) => normalizeSearchText(value ?? "").includes(normalizedQuery));
}

export async function listInspirationItems(query?: string) {
  const supabase = getClient();
  let request = supabase
    .from("collected_items")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .order("created_at", { ascending: false })
    .limit(100);

  const keyword = query?.trim();
  if (keyword) {
    const pattern = `%${keyword}%`;
    request = request.or(
      `title.ilike.${pattern},summary.ilike.${pattern},raw_content.ilike.${pattern},author_name.ilike.${pattern},platform.ilike.${pattern},hot_reason.ilike.${pattern},fit_reason.ilike.${pattern},repeatability.ilike.${pattern},user_note.ilike.${pattern}`,
    );
  }

  const { data, error } = await request;
  if (error) throw error;

  if (keyword && !data?.length) {
    const normalizedKeyword = normalizeSearchText(keyword);
    const { data: fallbackData, error: fallbackError } = await supabase
      .from("collected_items")
      .select("*")
      .eq("user_id", DEFAULT_USER_ID)
      .order("created_at", { ascending: false })
      .limit(300);

    if (fallbackError) throw fallbackError;

    return ((fallbackData ?? []) as CollectedItem[])
      .filter((item) => itemMatchesNormalizedQuery(item, normalizedKeyword))
      .map(toInspirationItem);
  }

  return ((data ?? []) as CollectedItem[]).map(toInspirationItem);
}

export async function saveCollectedItemToLibrary(itemId: string) {
  const supabase = getClient();
  const { data: item, error: itemError } = await supabase
    .from("collected_items")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", itemId)
    .single();

  if (itemError) throw itemError;
  if (!item) throw new Error("Collected item not found.");

  const { data: existing, error: existingError } = await supabase
    .from("library_items")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("source_collected_item_id", item.id)
    .maybeSingle();

  if (existingError) throw existingError;

  const libraryPayload = {
    user_id: DEFAULT_USER_ID,
    item_type: "crawler_result",
    title: item.title,
    source: item.author_name || item.platform,
    source_platform: item.platform,
    source_url: item.content_url,
    niche: "",
    tags: [item.platform, "爆款拆解", item.repeatability].filter(Boolean),
    summary: item.summary || item.raw_content || "",
    raw_content: item.raw_content || "",
    comment_or_fan_samples: item.fan_language_samples,
    user_note: item.user_note,
    ai_hooks: [],
    ai_structure: {
      viral_signal_agent: item.hot_reason,
      structure_breakdown_agent: item.repeatability,
      personal_remix_agent: item.fit_reason,
      interaction_strength: item.interaction_strength,
      risk_note: item.user_note,
    },
    ai_share_points: item.hot_reason ? [item.hot_reason] : [],
    ai_repeatable_angles: item.repeatability ? [item.repeatability] : [],
    ai_account_fit: item.fit_reason,
    source_collected_item_id: item.id,
  };

  const { data: libraryItem, error: saveError } = existing
    ? await supabase
        .from("library_items")
        .update(libraryPayload)
        .eq("id", existing.id)
        .select("*")
        .single()
    : await supabase.from("library_items").insert(libraryPayload).select("*").single();

  if (saveError) throw saveError;

  const { data: updatedItem, error: updateError } = await supabase
    .from("collected_items")
    .update({ saved_to_library: true })
    .eq("id", item.id)
    .select("*")
    .single();

  if (updateError) throw updateError;

  return {
    item: toInspirationItem(updatedItem as CollectedItem),
    libraryItem: libraryItem as LibraryItem,
  };
}

type Breakdown = {
  summary: string;
  viralSignal: string;
  structureBreakdown: string;
  personalRemix: string;
  riskNote: string;
};

function compactText(value?: string | null, max = 900) {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function profileLine(profile: Record<string, string>) {
  return [
    profile.account_positioning ? `账号定位：${profile.account_positioning}` : "",
    profile.target_followers ? `目标粉丝：${profile.target_followers}` : "",
    profile.content_pillars ? `内容支柱：${profile.content_pillars}` : "",
    profile.monetization_direction ? `商业化方向：${profile.monetization_direction}` : "",
    profile.boundaries ? `边界：${profile.boundaries}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function fallbackBreakdown(item: CollectedItem, profile: Record<string, string>): Breakdown {
  const likes = item.likes_count ?? 0;
  const favorites = item.favorites_count ?? 0;
  const comments = item.comments_count ?? 0;
  const shares = item.shares_count ?? 0;
  const savedBias = favorites >= likes * 0.35;
  const shareBias = shares >= comments;
  const positioning = profile.account_positioning || "你的账号定位";
  const audience = profile.target_followers || "目标粉丝";

  return {
    summary: [
      `钩子：${item.title} 用明确场景或强结果把用户拉进来。`,
      `结构：先抛出身份/处境，再给出经历或方法，最后用评论区可继续追问的问题承接。`,
      `可用方向：把它改成「${positioning}」里的真实案例，而不是照搬原作者经历。`,
    ].join("\n"),
    viralSignal: [
      `爆款信号 Agent：点赞 ${likes}、收藏 ${favorites}、评论 ${comments}、转发 ${shares}。`,
      savedBias ? "收藏占比较高，说明用户把它当成可复用方法或清单。" : "点赞较高，说明标题和情绪抓人。",
      shareBias ? "转发不弱，说明它带有身份表达或资料价值。" : "评论更值得看，说明选题容易引发用户追问。",
    ].join(" "),
    structureBreakdown: [
      "结构拆解 Agent：保留「具体人群 + 具体处境 + 一个反常识/结果承诺」的结构。",
      "中段用 2 到 3 个步骤承接，结尾给可评论、可领取或可复用的动作。",
      "产出：适合改成 60 秒口播、清单帖、避坑帖或案例复盘。",
    ].join("\n"),
    personalRemix: [
      `个人 Remix Agent：如果你的目标粉丝是「${audience}」，这条素材可以作为痛点入口。`,
      `改法：开头用你的真实观察，正文给 3 个可执行步骤，结尾引导用户评论自己的处境。`,
      `账号适配：改成「${positioning}」相关的真实案例，而不是照搬原作者经历。`,
      profile.boundaries ? `注意边界：${profile.boundaries}` : "注意边界：不要夸大收益，不要制造焦虑。",
    ].join("\n"),
    riskNote: "风险提醒：不要照搬标题、人设和具体经历；要抽取结构和用户痛点，再换成自己的案例。",
  };
}

function extractJson(text: string) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const raw = fenced ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Partial<Breakdown>;
  } catch {
    return null;
  }
}

function legacyBreakdownValue(parsed: Partial<Breakdown> | null, key: "hotReason" | "repeatability" | "fitReason") {
  if (!parsed) return "";
  return cleanLegacyString((parsed as Partial<Breakdown> & Record<string, unknown>)[key]);
}

function cleanLegacyString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function analyzeCollectedItem(itemId: string) {
  const supabase = getClient();
  const { data: item, error: itemError } = await supabase
    .from("collected_items")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", itemId)
    .single();

  if (itemError) throw itemError;
  if (!item) throw new Error("Collected item not found.");

  const profile = await getOrCreateDefaultProfile();
  let breakdown = fallbackBreakdown(item as CollectedItem, profile as Record<string, string>);

  const provider = getAiProvider();
  const aiResult = await provider.generateText({
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content:
          "你是 Spark Co 的爆款拆解 Agent 编排器。只输出 JSON，不要 markdown。字段：summary, viralSignal, structureBreakdown, personalRemix, riskNote。viralSignal 以“爆款信号 Agent：”开头，分析人群痛点、互动信号、收藏/转发原因；structureBreakdown 以“结构拆解 Agent：”开头，拆 0-3 秒钩子、正文节奏、结尾动作；personalRemix 以“个人 Remix Agent：”开头，结合创作者档案给出可复刻版本。内容要具体、克制、可执行。",
      },
      {
        role: "user",
        content: [
          "请拆解这条社媒素材，结合创作者档案判断是否适合复刻。",
          "",
          "创作者档案：",
          profileLine(profile as Record<string, string>) || "暂无完整档案。",
          "",
          "素材：",
          `标题：${item.title}`,
          `作者：${item.author_name}`,
          `正文：${compactText(item.raw_content || item.summary)}`,
          `互动：点赞 ${item.likes_count ?? 0}，收藏 ${item.favorites_count ?? 0}，评论 ${item.comments_count ?? 0}，转发 ${item.shares_count ?? 0}`,
        ].join("\n"),
      },
    ],
  });

  if (aiResult.mode === "api") {
    const parsed = extractJson(aiResult.text);
    const viralSignal = cleanLegacyString(parsed?.viralSignal) || legacyBreakdownValue(parsed, "hotReason");
    const structureBreakdown =
      cleanLegacyString(parsed?.structureBreakdown) || legacyBreakdownValue(parsed, "repeatability");
    const personalRemix = cleanLegacyString(parsed?.personalRemix) || legacyBreakdownValue(parsed, "fitReason");
    if (parsed?.summary && viralSignal && structureBreakdown && personalRemix) {
      breakdown = {
        summary: parsed.summary,
        viralSignal,
        structureBreakdown,
        personalRemix,
        riskNote: parsed.riskNote || breakdown.riskNote,
      };
    }
  }

  const { data: updatedItem, error: updateError } = await supabase
    .from("collected_items")
    .update({
      summary: breakdown.summary,
      hot_reason: breakdown.viralSignal,
      repeatability: breakdown.structureBreakdown,
      fit_reason: breakdown.personalRemix,
      user_note: breakdown.riskNote,
    })
    .eq("id", item.id)
    .select("*")
    .single();

  if (updateError) throw updateError;

  return toInspirationItem(updatedItem as CollectedItem);
}
