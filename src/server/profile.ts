import { DEFAULT_USER_ID } from "./db/schema";
import type { CreatorProfile } from "./db";
import { getSupabaseAdminClient } from "./supabase";

export const profileFieldKeys = [
  "creator_background",
  "interests_preferences",
  "target_followers",
  "account_positioning",
  "content_pillars",
  "monetization_direction",
  "boundaries",
  "historical_performance",
  "fan_language",
  "current_stage",
] as const;

export type ProfileFieldKey = (typeof profileFieldKeys)[number];
export type CreatorProfileDraft = Pick<CreatorProfile, ProfileFieldKey>;

export const emptyCreatorProfileDraft: CreatorProfileDraft = {
  creator_background: "",
  interests_preferences: "",
  target_followers: "",
  account_positioning: "",
  content_pillars: "",
  monetization_direction: "",
  boundaries: "",
  historical_performance: "",
  fan_language: "",
  current_stage: "",
};

export function sanitizeProfileDraft(input: unknown): CreatorProfileDraft {
  const source = input && typeof input === "object" ? input : {};
  return Object.fromEntries(
    profileFieldKeys.map((key) => [
      key,
      typeof (source as Record<string, unknown>)[key] === "string"
        ? ((source as Record<string, string>)[key] ?? "").trim()
        : "",
    ]),
  ) as CreatorProfileDraft;
}

export function toProfileDraft(profile: CreatorProfile): CreatorProfileDraft {
  return Object.fromEntries(
    profileFieldKeys.map((key) => [key, profile[key] ?? ""]),
  ) as CreatorProfileDraft;
}

export async function getOrCreateDefaultProfile() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data: existing, error: selectError } = await (supabase as any)
    .from("creator_profiles")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (selectError) throw selectError;
  if (existing) return existing;

  const { data: created, error: insertError } = await (supabase as any)
    .from("creator_profiles")
    .insert({ user_id: DEFAULT_USER_ID })
    .select("*")
    .single();

  if (insertError) throw insertError;
  return created;
}

export async function updateDefaultProfile(draft: CreatorProfileDraft) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const existing = await getOrCreateDefaultProfile();
  const { data: updated, error } = await (supabase as any)
    .from("creator_profiles")
    .update({ ...draft, user_id: DEFAULT_USER_ID })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error) throw error;
  return updated;
}
