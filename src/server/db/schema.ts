export const DEFAULT_USER_ID = "default_user" as const;
export const DEFAULT_PLATFORM = "xhs" as const;
export const DEFAULT_COLLECTION_LIMIT = 20;
export const DEFAULT_COMMENT_LIMIT = 20;

export const coreTables = [
  "creator_profiles",
  "collection_tasks",
  "collected_items",
  "library_items",
  "creation_sessions",
  "creation_messages",
  "creation_session_collected_items",
  "creation_session_library_items",
  "workspaces",
  "review_records",
] as const;

export const mvpCollectionRules = {
  platform: DEFAULT_PLATFORM,
  maxItemsPerTask: DEFAULT_COLLECTION_LIMIT,
  maxCommentsPerItem: DEFAULT_COMMENT_LIMIT,
  manualTriggerOnly: true,
  scheduledCollection: false,
} as const;
