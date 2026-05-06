import type { LucideIcon } from "lucide-react";

export type ModuleId =
  | "home"
  | "context"
  | "compose"
  | "workspace"
  | "inspiration"
  | "crm"
  | "reflect";

export type NavItem = {
  id: ModuleId;
  label: string;
  icon: LucideIcon;
};

export type DraftItem = {
  title: string;
  meta: string;
  status: string;
};

export type OnboardingTaskId = "profile" | "guide" | "draft";

export type OnboardingTask = {
  id: OnboardingTaskId;
  title: string;
  detail: string;
};

export type OnboardingStatus = Record<OnboardingTaskId, boolean>;

export type ProfileFieldKey =
  | "creator_background"
  | "interests_preferences"
  | "target_followers"
  | "account_positioning"
  | "content_pillars"
  | "monetization_direction"
  | "boundaries"
  | "historical_performance"
  | "fan_language"
  | "current_stage";

export type ProfileDraft = Record<ProfileFieldKey, string>;

export type ProfileSection = {
  key: ProfileFieldKey;
  title: string;
  subtitle: string;
  label: string;
  placeholder: string;
};

export type RemixLaunch = {
  id: string;
  libraryItemId: string;
  title: string;
  summary: string;
  viralSignal: string;
  structureBreakdown: string;
  personalRemix: string;
  riskNote: string;
};
