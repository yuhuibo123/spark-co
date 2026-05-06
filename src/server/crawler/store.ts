import { DEFAULT_USER_ID } from "../db/schema";
import type { CollectionTask, CollectedItem } from "../db";
import { getSupabaseAdminClient } from "../supabase";
import { collectWithMediaCrawler } from "./client";
import type { CrawlerCollectInput, CrawlerCollectedItem, CrawlerTaskType } from "./types";

const DEFAULT_LIMIT = 20;

function getClient() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase as any;
}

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

function normalizeInput(input: CrawlerCollectInput): CrawlerCollectInput {
  return {
    taskType: normalizeTaskType(input),
    platform: input.platform || "xhs",
    query: input.query?.trim(),
    account: input.account?.trim(),
    contentUrl: input.contentUrl?.trim(),
    manualTitle: input.manualTitle?.trim(),
    manualContent: input.manualContent?.trim(),
    manualAuthor: input.manualAuthor?.trim(),
    limit: normalizeLimit(input.limit),
    includeComments: input.includeComments ?? true,
  };
}

function toCollectionTaskInsert(input: CrawlerCollectInput) {
  const taskType = normalizeTaskType(input);
  const fallbackQuery = input.query?.trim() || input.manualTitle?.trim() || null;

  return {
    user_id: DEFAULT_USER_ID,
    task_type: taskType,
    platform: input.platform || "xhs",
    search_keyword: taskType === "keyword" || taskType === "manual" ? fallbackQuery : null,
    account_name: taskType === "account" ? input.account?.trim() || input.query?.trim() || null : input.manualAuthor?.trim() || null,
    content_url:
      taskType === "link" || taskType === "manual"
        ? input.contentUrl?.trim() || input.query?.trim() || null
        : null,
    limit_count: normalizeLimit(input.limit),
    include_comments: input.includeComments ?? true,
    status: "running",
    started_at: new Date().toISOString(),
  };
}

function toCollectedItemInsert(item: CrawlerCollectedItem, taskId: string) {
  return {
    user_id: DEFAULT_USER_ID,
    collection_task_id: taskId,
    platform: item.platform,
    title: item.title,
    author_name: item.author,
    author_profile_url: item.authorProfileUrl ?? null,
    content_url: item.contentUrl,
    published_at: item.publishedAt ?? null,
    raw_content: item.rawContent ?? "",
    summary: item.summary,
    thumbnail_url: item.thumbnailUrl ?? null,
    likes_count: item.likes ?? null,
    favorites_count: item.favorites ?? null,
    shares_count: item.shares ?? null,
    comments_count: item.commentsCount ?? null,
    comment_samples: item.commentSamples,
    fan_language_samples: item.fanLanguageSamples,
    heat_score: item.heatScore,
    interaction_strength: item.interactionStrength,
    repeatability: item.repeatability,
    hot_reason: item.hotReason,
    fit_reason: item.fitReason,
    user_note: item.userNote,
    saved_to_library: false,
    used_for_creation: false,
    raw_payload: item,
  };
}

export async function collectAndPersist(input: CrawlerCollectInput) {
  const supabase = getClient();
  const normalizedInput = normalizeInput(input);

  const { data: task, error: taskError } = await supabase
    .from("collection_tasks")
    .insert(toCollectionTaskInsert(normalizedInput))
    .select("*")
    .single();

  if (taskError) throw taskError;

  try {
    const collection = await collectWithMediaCrawler(normalizedInput);
    const inserts = collection.results.map((item) => toCollectedItemInsert(item, task.id));
    const { data: items, error: itemsError } = inserts.length
      ? await supabase.from("collected_items").insert(inserts).select("*")
      : { data: [], error: null };

    if (itemsError) throw itemsError;

    const { data: completedTask, error: completeError } = await supabase
      .from("collection_tasks")
      .update({
        status: "completed",
        ended_at: new Date().toISOString(),
        failure_reason: null,
      })
      .eq("id", task.id)
      .select("*")
      .single();

    if (completeError) throw completeError;

    return {
      provider: collection.provider,
      mode: collection.mode,
      message: collection.message,
      task: completedTask as CollectionTask,
      items: (items ?? []) as CollectedItem[],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown crawler collection error.";
    const { data: failedTask } = await supabase
      .from("collection_tasks")
      .update({
        status: "failed",
        failure_reason: message,
        ended_at: new Date().toISOString(),
      })
      .eq("id", task.id)
      .select("*")
      .single();

    return {
      provider: "MediaCrawler" as const,
      mode: "mock" as const,
      message,
      task: (failedTask ?? task) as CollectionTask,
      items: [] as CollectedItem[],
    };
  }
}
