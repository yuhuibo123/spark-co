export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type CollectionTaskType = "keyword" | "account" | "link" | "manual";
export type CollectionTaskStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "login_expired"
  | "rate_limited";
export type LibraryItemType =
  | "crawler_result"
  | "external_inspiration"
  | "user_note"
  | "script_draft"
  | "ai_breakdown"
  | "review_insight"
  | "transcript";
export type CreationSessionStatus = "active" | "archived" | "completed";
export type CreationSessionSource = "direct_input" | "collected_item" | "library_item" | "review_insight";
export type CreationStage =
  | "idea_discovery"
  | "angle_refinement"
  | "hook_generation"
  | "script_generation"
  | "distribution_generation"
  | "series_generation"
  | "review_preparation";
export type MessageRole = "user" | "assistant" | "system";
export type WorkspaceStatus = "draft" | "saved" | "published" | "reviewed";
export type MemoryEventType =
  | "profile_update"
  | "interest_signal"
  | "library_memory"
  | "workspace_update"
  | "review_insight"
  | "preference"
  | "project_signal";
export type MemoryEventSource = "chat" | "profile" | "library" | "workspace" | "review" | "manual";
export type MemoryEventStatus = "pending" | "accepted" | "rejected" | "applied";

export type CreatorProfile = {
  id: string;
  user_id: "default_user";
  preferred_name: string;
  student_or_role: string;
  creator_background: string;
  interests_preferences: string;
  target_followers: string;
  account_positioning: string;
  content_pillars: string;
  monetization_direction: string;
  boundaries: string;
  historical_performance: string;
  fan_language: string;
  current_stage: string;
  thinking_style: string;
  strengths: string;
  struggles: string;
  interest_signals: Json;
  active_projects: Json;
  created_at: string;
  updated_at: string;
};

export type CollectionTask = {
  id: string;
  user_id: "default_user";
  task_type: CollectionTaskType;
  platform: string;
  search_keyword: string | null;
  account_name: string | null;
  content_url: string | null;
  limit_count: number;
  include_comments: boolean;
  status: CollectionTaskStatus;
  failure_reason: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
};

export type CollectedItem = {
  id: string;
  user_id: "default_user";
  collection_task_id: string | null;
  platform: string;
  platform_item_id: string | null;
  platform_author_id: string | null;
  title: string;
  author_name: string;
  author_profile_url: string | null;
  content_url: string | null;
  published_at: string | null;
  raw_content: string | null;
  summary: string;
  thumbnail_url: string | null;
  likes_count: number | null;
  favorites_count: number | null;
  shares_count: number | null;
  comments_count: number | null;
  comment_samples: Json;
  fan_language_samples: Json;
  heat_score: number | null;
  interaction_strength: string;
  repeatability: string;
  hot_reason: string;
  fit_reason: string;
  user_note: string;
  saved_to_library: boolean;
  used_for_creation: boolean;
  raw_payload: Json;
  created_at: string;
};

export type LibraryItem = {
  id: string;
  user_id: "default_user";
  item_type: LibraryItemType;
  title: string;
  source: string;
  source_platform: string | null;
  source_url: string | null;
  niche: string;
  tags: string[];
  summary: string;
  raw_content: string;
  comment_or_fan_samples: Json;
  user_note: string;
  ai_hooks: Json;
  ai_structure: Json;
  ai_share_points: Json;
  ai_repeatable_angles: Json;
  ai_account_fit: string;
  memory_weight: number;
  why_saved: string;
  user_takeaway: string;
  usable_for: Json;
  used_for_creation: boolean;
  source_collected_item_id: string | null;
  related_workspace_id: string | null;
  related_review_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CreationSession = {
  id: string;
  user_id: "default_user";
  title: string;
  status: CreationSessionStatus;
  source: CreationSessionSource;
  current_stage: CreationStage;
  workspace_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CreationMessage = {
  id: string;
  session_id: string;
  role: MessageRole;
  content: string;
  structured_blocks: Json;
  created_at: string;
};

export type Workspace = {
  id: string;
  user_id: "default_user";
  name: string;
  creation_session_id: string | null;
  referenced_materials: Json;
  creation_goal: string;
  core_idea: string;
  target_audience: string;
  content_angle: string;
  three_second_hook: string;
  sixty_second_script: string;
  title_options: Json;
  distribution_copy: Json;
  private_domain_script: string;
  series_topics: Json;
  review_metrics: Json;
  canvas_blocks: Json;
  next_action: string;
  status: WorkspaceStatus;
  created_at: string;
  updated_at: string;
};

export type ReviewRecord = {
  id: string;
  user_id: "default_user";
  workspace_id: string | null;
  content_title: string;
  publish_platform: string;
  published_date: string | null;
  likes_count: number | null;
  favorites_count: number | null;
  shares_count: number | null;
  comments_count: number | null;
  private_messages_count: number | null;
  completion_observation: string;
  user_feeling: string;
  effective_parts: string;
  ineffective_parts: string;
  ai_analysis: string;
  next_creation_suggestions: string;
  lesson_learned: string;
  pattern_detected: string;
  profile_updates: Json;
  saved_to_library: boolean;
  created_at: string;
  updated_at: string;
};

export type MemoryEvent = {
  id: string;
  user_id: "default_user";
  event_type: MemoryEventType;
  source_type: MemoryEventSource;
  source_id: string | null;
  content: string;
  structured_payload: Json;
  confidence: number;
  status: MemoryEventStatus;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      creator_profiles: {
        Row: CreatorProfile;
        Insert: Partial<Omit<CreatorProfile, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<CreatorProfile, "id" | "created_at" | "updated_at">>;
      };
      collection_tasks: {
        Row: CollectionTask;
        Insert: Partial<Omit<CollectionTask, "id" | "created_at">> & Pick<CollectionTask, "task_type">;
        Update: Partial<Omit<CollectionTask, "id" | "created_at">>;
      };
      collected_items: {
        Row: CollectedItem;
        Insert: Partial<Omit<CollectedItem, "id" | "created_at">>;
        Update: Partial<Omit<CollectedItem, "id" | "created_at">>;
      };
      library_items: {
        Row: LibraryItem;
        Insert: Partial<Omit<LibraryItem, "id" | "created_at" | "updated_at">> & Pick<LibraryItem, "item_type">;
        Update: Partial<Omit<LibraryItem, "id" | "created_at" | "updated_at">>;
      };
      creation_sessions: {
        Row: CreationSession;
        Insert: Partial<Omit<CreationSession, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<CreationSession, "id" | "created_at" | "updated_at">>;
      };
      creation_messages: {
        Row: CreationMessage;
        Insert: Partial<Omit<CreationMessage, "id" | "created_at">> & Pick<CreationMessage, "session_id" | "role" | "content">;
        Update: Partial<Omit<CreationMessage, "id" | "created_at">>;
      };
      workspaces: {
        Row: Workspace;
        Insert: Partial<Omit<Workspace, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<Workspace, "id" | "created_at" | "updated_at">>;
      };
      review_records: {
        Row: ReviewRecord;
        Insert: Partial<Omit<ReviewRecord, "id" | "created_at" | "updated_at">>;
        Update: Partial<Omit<ReviewRecord, "id" | "created_at" | "updated_at">>;
      };
      memory_events: {
        Row: MemoryEvent;
        Insert: Partial<Omit<MemoryEvent, "id" | "created_at" | "updated_at">> & Pick<MemoryEvent, "event_type" | "content">;
        Update: Partial<Omit<MemoryEvent, "id" | "created_at" | "updated_at">>;
      };
    };
  };
};
