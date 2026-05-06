-- ============================================================
-- Spark Co · 初始化建表脚本
-- 在 Supabase SQL Editor 里完整执行一次即可
-- ============================================================

-- 启用 UUID 扩展
create extension if not exists "pgcrypto";

-- ────────────────────────────────────────────────────────────
-- 1. 创作者档案
-- ────────────────────────────────────────────────────────────
create table if not exists creator_profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null default 'default_user',
  creator_background      text not null default '',
  interests_preferences   text not null default '',
  target_followers        text not null default '',
  account_positioning     text not null default '',
  content_pillars         text not null default '',
  monetization_direction  text not null default '',
  boundaries              text not null default '',
  historical_performance  text not null default '',
  fan_language            text not null default '',
  current_stage           text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 2. 爬取任务
-- ────────────────────────────────────────────────────────────
create table if not exists collection_tasks (
  id              uuid primary key default gen_random_uuid(),
  user_id         text not null default 'default_user',
  task_type       text not null check (task_type in ('keyword','account','link','manual')),
  platform        text not null default 'xhs',
  search_keyword  text,
  account_name    text,
  content_url     text,
  limit_count     int  not null default 20,
  include_comments boolean not null default true,
  status          text not null default 'pending'
                  check (status in ('pending','running','completed','failed','login_expired','rate_limited')),
  failure_reason  text,
  started_at      timestamptz,
  ended_at        timestamptz,
  created_at      timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 3. 爬取结果（灵感素材原始数据）
-- ────────────────────────────────────────────────────────────
create table if not exists collected_items (
  id                    uuid primary key default gen_random_uuid(),
  user_id               text not null default 'default_user',
  collection_task_id    uuid references collection_tasks(id) on delete set null,
  platform              text not null default 'xhs',
  platform_item_id      text,
  platform_author_id    text,
  title                 text not null default '',
  author_name           text not null default '',
  author_profile_url    text,
  content_url           text,
  published_at          timestamptz,
  raw_content           text,
  summary               text not null default '',
  thumbnail_url         text,
  likes_count           int,
  favorites_count       int,
  shares_count          int,
  comments_count        int,
  comment_samples       jsonb not null default '[]',
  fan_language_samples  jsonb not null default '[]',
  heat_score            numeric,
  interaction_strength  text not null default '',
  repeatability         text not null default '',
  hot_reason            text not null default '',
  fit_reason            text not null default '',
  user_note             text not null default '',
  saved_to_library      boolean not null default false,
  used_for_creation     boolean not null default false,
  raw_payload           jsonb not null default '{}',
  created_at            timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 4. 图书馆素材
-- ────────────────────────────────────────────────────────────
create table if not exists library_items (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 text not null default 'default_user',
  item_type               text not null
                          check (item_type in ('crawler_result','external_inspiration','user_note',
                                               'script_draft','ai_breakdown','review_insight','transcript')),
  title                   text not null default '',
  source                  text not null default '',
  source_platform         text,
  source_url              text,
  niche                   text not null default '',
  tags                    text[] not null default '{}',
  summary                 text not null default '',
  raw_content             text not null default '',
  comment_or_fan_samples  jsonb not null default '[]',
  user_note               text not null default '',
  ai_hooks                jsonb not null default '[]',
  ai_structure            jsonb not null default '{}',
  ai_share_points         jsonb not null default '[]',
  ai_repeatable_angles    jsonb not null default '[]',
  ai_account_fit          text not null default '',
  used_for_creation       boolean not null default false,
  source_collected_item_id uuid references collected_items(id) on delete set null,
  related_workspace_id    uuid,
  related_review_id       uuid,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 5. 内容创造会话
-- ────────────────────────────────────────────────────────────
create table if not exists creation_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null default 'default_user',
  title         text not null default '新建创作',
  status        text not null default 'active'
                check (status in ('active','archived','completed')),
  source        text not null default 'direct_input'
                check (source in ('direct_input','collected_item','library_item','review_insight')),
  current_stage text not null default 'idea_discovery'
                check (current_stage in ('idea_discovery','angle_refinement','hook_generation',
                                         'script_generation','distribution_generation',
                                         'series_generation','review_preparation')),
  workspace_id  uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 6. 创造消息
-- ────────────────────────────────────────────────────────────
create table if not exists creation_messages (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null references creation_sessions(id) on delete cascade,
  role              text not null check (role in ('user','assistant','system')),
  content           text not null default '',
  structured_blocks jsonb not null default '{}',
  created_at        timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 7. 会话 ↔ 爬取结果 关联表
-- ────────────────────────────────────────────────────────────
create table if not exists creation_session_collected_items (
  session_id          uuid not null references creation_sessions(id) on delete cascade,
  collected_item_id   uuid not null references collected_items(id) on delete cascade,
  primary key (session_id, collected_item_id)
);

-- ────────────────────────────────────────────────────────────
-- 8. 会话 ↔ 图书馆素材 关联表
-- ────────────────────────────────────────────────────────────
create table if not exists creation_session_library_items (
  session_id      uuid not null references creation_sessions(id) on delete cascade,
  library_item_id uuid not null references library_items(id) on delete cascade,
  primary key (session_id, library_item_id)
);

-- ────────────────────────────────────────────────────────────
-- 9. 当前工作区
-- ────────────────────────────────────────────────────────────
create table if not exists workspaces (
  id                    uuid primary key default gen_random_uuid(),
  user_id               text not null default 'default_user',
  name                  text not null default '未命名工作区',
  creation_session_id   uuid references creation_sessions(id) on delete set null,
  referenced_materials  jsonb not null default '[]',
  creation_goal         text not null default '',
  core_idea             text not null default '',
  target_audience       text not null default '',
  content_angle         text not null default '',
  three_second_hook     text not null default '',
  sixty_second_script   text not null default '',
  title_options         jsonb not null default '[]',
  distribution_copy     jsonb not null default '{}',
  private_domain_script text not null default '',
  series_topics         jsonb not null default '[]',
  review_metrics        jsonb not null default '[]',
  status                text not null default 'draft'
                        check (status in ('draft','saved','published','reviewed')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- 补全外键（creation_sessions.workspace_id → workspaces）
alter table creation_sessions
  add constraint fk_creation_sessions_workspace
  foreign key (workspace_id) references workspaces(id) on delete set null;

-- 补全外键（library_items.related_workspace_id → workspaces）
alter table library_items
  add constraint fk_library_items_workspace
  foreign key (related_workspace_id) references workspaces(id) on delete set null;

-- ────────────────────────────────────────────────────────────
-- 10. 数据复盘
-- ────────────────────────────────────────────────────────────
create table if not exists review_records (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 text not null default 'default_user',
  workspace_id            uuid references workspaces(id) on delete set null,
  content_title           text not null default '',
  publish_platform        text not null default '',
  published_date          date,
  likes_count             int,
  favorites_count         int,
  shares_count            int,
  comments_count          int,
  private_messages_count  int,
  completion_observation  text not null default '',
  user_feeling            text not null default '',
  effective_parts         text not null default '',
  ineffective_parts       text not null default '',
  ai_analysis             text not null default '',
  next_creation_suggestions text not null default '',
  saved_to_library        boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- 补全外键（library_items.related_review_id → review_records）
alter table library_items
  add constraint fk_library_items_review
  foreign key (related_review_id) references review_records(id) on delete set null;

-- ────────────────────────────────────────────────────────────
-- updated_at 自动更新触发器
-- ────────────────────────────────────────────────────────────
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_creator_profiles_updated
  before update on creator_profiles
  for each row execute function update_updated_at();

create trigger trg_library_items_updated
  before update on library_items
  for each row execute function update_updated_at();

create trigger trg_creation_sessions_updated
  before update on creation_sessions
  for each row execute function update_updated_at();

create trigger trg_workspaces_updated
  before update on workspaces
  for each row execute function update_updated_at();

create trigger trg_review_records_updated
  before update on review_records
  for each row execute function update_updated_at();
