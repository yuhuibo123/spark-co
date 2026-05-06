export type CrawlerTaskType = "keyword" | "account" | "link" | "manual";
export type CrawlerTaskStatus = "pending" | "running" | "completed" | "failed" | "login_expired" | "rate_limited";
export type CrawlerResultMode = "mock" | "manual" | "local" | "api";

export type CrawlerCollectInput = {
  taskType?: CrawlerTaskType;
  platform?: "xhs" | "douyin" | "bilibili" | "weibo" | "zhihu" | "shipinhao" | string;
  query?: string;
  account?: string;
  contentUrl?: string;
  manualTitle?: string;
  manualContent?: string;
  manualAuthor?: string;
  limit?: number;
  includeComments?: boolean;
};

export type CrawlerTask = {
  id: string;
  userId: "default_user";
  taskType: CrawlerTaskType;
  platform: string;
  query: string;
  account?: string;
  contentUrl?: string;
  limit: number;
  includeComments: boolean;
  status: CrawlerTaskStatus;
  failureReason?: string;
  startedAt: string;
  endedAt?: string;
  createdAt: string;
};

export type CrawlerCollectedItem = {
  id: string;
  userId: "default_user";
  collectionTaskId: string;
  platform: string;
  title: string;
  author: string;
  authorProfileUrl?: string;
  contentUrl: string;
  publishedAt?: string;
  rawContent?: string;
  summary: string;
  thumbnailUrl?: string;
  likes?: number;
  favorites?: number;
  shares?: number;
  commentsCount?: number;
  commentSamples: string[];
  fanLanguageSamples: string[];
  heatScore: number;
  interactionStrength: string;
  repeatability: string;
  hotReason: string;
  fitReason: string;
  userNote: string;
  savedToLibrary: boolean;
  usedForCreation: boolean;
  createdAt: string;
};

export type CrawlerCollectResult = {
  provider: "MediaCrawler";
  mode: CrawlerResultMode;
  task: CrawlerTask;
  results: CrawlerCollectedItem[];
  message: string;
};
