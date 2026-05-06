"use client";

import {
  ArrowUp,
  BookOpen,
  ChevronDown,
  Clock,
  Code2,
  ExternalLink,
  FileText,
  Maximize2,
  Paperclip,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import { useMemo, useRef, useEffect, useState } from "react";
import {
  agentCatalog,
  agentCategories,
  experts,
  templatePrompts,
} from "../data/compose";
import { composeSuggestions } from "../data/mock";
import { apiClient } from "../services/apiClient";
import type { RemixLaunch } from "../types";
import "./ComposePage.css";

type ThreadItem = {
  author: string;
  tone?: "orange" | "teal" | "user";
  text: string;
};

type ComposeTab = "chat" | "experts" | "library";
type ChatState = "idle" | "active";
type LibraryStatus = "idle" | "loading" | "ready" | "saving" | "error";

type LibraryItem = {
  id: string;
  itemType: string;
  title: string;
  source: string;
  sourcePlatform: string | null;
  sourceUrl: string | null;
  niche: string;
  tags: string[];
  summary: string;
  rawContent: string;
  aiHooks: unknown;
  aiStructure: unknown;
  aiSharePoints: unknown;
  aiRepeatableAngles: unknown;
  userNote: string;
  aiAccountFit: string;
  usedForCreation: boolean;
  createdAt: string;
  updatedAt: string;
};

type LibraryItemsResponse = {
  ok: boolean;
  items: LibraryItem[];
};

type LibraryItemResponse = {
  ok: boolean;
  item: LibraryItem;
};

type CreationSessionResponse = LibraryItemResponse & {
  session: {
    id: string;
  };
};

type WorkspaceBlock = {
  id: string | null;
  name: string;
  creationGoal: string;
  coreIdea: string;
  targetAudience: string;
  contentAngle: string;
  growthGoal: string;
  threeSecondHook: string;
  sixtySecondScript: string;
  titleOptions: string[];
  distributionCopy: Record<string, string>;
  privateDomainScript: string;
  seriesTopics: string[];
  monetizationHook: string;
  riskNote: string;
  reviewMetrics: string[];
  status?: string;
  updatedAt?: string | null;
};

type CreationChatResponse = {
  ok: boolean;
  sessionId?: string;
  reply: string;
  stage?: string;
  workspace?: WorkspaceBlock;
  provider?: string;
  model?: string;
  raw?: unknown;
  ai?: {
    provider: string;
    model: string;
    mode: "mock" | "api";
  };
};

type WorkspaceResponse = {
  ok: boolean;
  workspace: WorkspaceBlock | null;
};

const CREATION_CHAT_URL = process.env.NEXT_PUBLIC_CREATION_CHAT_URL || "/api/creation/chat";
const IDEA_COACH_SKILL_PREFIX = "/spark-idea-coach";
const COMPOSE_PROMPT_DRAFT_KEY = "spark-compose-prompt-draft";
const COMPOSE_COMMAND_DRAFT_KEY = "spark-compose-command-draft";
const COMPOSE_SESSION_ID_KEY = "spark-compose-session-id";
const COMPOSE_THREAD_KEY = "spark-compose-thread";
const COMPOSE_REFERENCES_KEY = "spark-compose-reference-ids";

const INITIAL_AGENT_MESSAGE = [
  "欢迎！我是 Spark Co，你的创作伙伴。",
  "在开始之前，我该怎么称呼你？你现在主要在做什么，或者遇到的最大困难是什么？",
].join("\n\n");

const itemTypeLabels: Record<string, string> = {
  crawler_result: "采集素材",
  external_inspiration: "外部灵感",
  user_note: "用户笔记",
  script_draft: "脚本草稿",
  ai_breakdown: "AI 拆解",
  review_insight: "复盘结论",
  transcript: "逐字稿",
};

const platformLabels: Record<string, string> = {
  xhs: "小红书",
  dy: "抖音",
  douyin: "抖音",
  bili: "B站",
  bilibili: "B站",
  wb: "微博",
  weibo: "微博",
  zhihu: "知乎",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit" }).format(
    new Date(value),
  );
}

function getLibraryPreview(item: LibraryItem) {
  return item.summary || item.userNote || item.rawContent || item.aiAccountFit || "这条素材还没有摘要。";
}

function toTextList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function getStructureValue(item: LibraryItem, key: string) {
  if (!item.aiStructure || typeof item.aiStructure !== "object" || Array.isArray(item.aiStructure)) {
    return "";
  }
  const value = (item.aiStructure as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

function getStructureList(item: LibraryItem, key: string) {
  if (!item.aiStructure || typeof item.aiStructure !== "object" || Array.isArray(item.aiStructure)) {
    return [];
  }
  return toTextList((item.aiStructure as Record<string, unknown>)[key]);
}

function withIdeaCoachSkill(message: string) {
  const trimmed = message.trim();
  if (trimmed.startsWith(IDEA_COACH_SKILL_PREFIX)) return trimmed;
  return `${IDEA_COACH_SKILL_PREFIX} ${trimmed}`;
}

function stripSkillPrefix(message: string) {
  return message.replace(new RegExp(`^${IDEA_COACH_SKILL_PREFIX}\\s*`), "").trim();
}

function readDraft(key: string) {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(key) ?? "";
}

function readJsonDraft<T>(key: string, fallback: T) {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(key);
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function isThreadItem(value: unknown): value is ThreadItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Partial<ThreadItem>;
  return typeof item.author === "string" && typeof item.text === "string";
}

function readSavedThread() {
  const saved = readJsonDraft<unknown>(COMPOSE_THREAD_KEY, null);
  if (!Array.isArray(saved) || !saved.every(isThreadItem)) {
    return [{ author: "Spark Co", tone: "teal" as const, text: INITIAL_AGENT_MESSAGE }];
  }
  return saved.length
    ? saved
    : [{ author: "Spark Co", tone: "teal" as const, text: INITIAL_AGENT_MESSAGE }];
}

function readSavedReferences() {
  const saved = readJsonDraft<unknown>(COMPOSE_REFERENCES_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function isStaleRemixChoiceReply(current: ThreadItem, previous?: ThreadItem) {
  if (current.tone === "user" || previous?.tone !== "user") return false;
  return (
    /你更想拍哪一种|你选 A 或 B|我先不会直接写完稿/.test(current.text) &&
    /我选\s*B|教程版|小组汇报\s*PPT|脚本架构师|钩子大师/i.test(previous.text)
  );
}

function buildDemoWorkspaceReadyReply(previousUserMessage: string) {
  const scenario = /简历|实习/i.test(previousUserMessage)
    ? "AI 实习简历"
    : /课程|笔记/i.test(previousUserMessage)
      ? "课程汇报神器"
      : "小组汇报 PPT";

  return [
    `收到，我们就把这条 Remix 改成「${scenario}」的教程版。`,
    "我已经把这次对话沉淀成结构化工作区文件：对话来源、内容方向、3 秒钩子、60 秒视频结构、标题备选、同学反馈话术和复盘指标都已经整理好。",
    "你可以直接打开右侧完整工作区查看。下一步如果要继续细化，我建议先让脚本架构师负责 60 秒结构，再让钩子大师打磨前 3 秒开头。",
    "",
    "工作区文件已生成：",
    `1. 今日可做：写出第 1 条视频脚本（${scenario}）`,
    "2. 视频号栏目结构（大学生 AI 自救指南）",
    "3. 提示词库（PPT / 简历 / 课程汇报）",
    "4. 时间管理：每周投喂系统",
    "5. 学习整理流程（3 步）",
  ].join("\n");
}

function buildDemoWorkspace(previousUserMessage: string): WorkspaceBlock {
  const isResume = /简历|实习/i.test(previousUserMessage);
  const isCourse = /课程|笔记/i.test(previousUserMessage);
  const title = isResume ? "AI 实习简历" : isCourse ? "课程汇报神器" : "小组汇报 PPT";
  const hook = isResume
    ? "你不是没有实习经历，你是还没把学生经历翻译成岗位语言。"
    : isCourse
      ? "课程汇报最难的不是资料太少，而是资料太多时不知道讲什么。"
      : "小组汇报最痛苦的不是做 PPT，而是不知道先整理什么。";

  return {
    id: null,
    name: `${title} · 对话生成脚本`,
    creationGoal: "把学生与 Hermes 聊出来的方向，整理成第一条可拍摄的视频号脚本。",
    coreIdea: [
      "从对话沉淀出的方向：大学生 AI 自救指南。",
      "用户不是以专家身份教学，而是以普通学生视角分享刚试过、能照做的方法。",
      `本条场景：${title}。`,
    ].join("\n"),
    targetAudience: "被小组作业、课程汇报、实习求职压着走的普通大学生",
    contentAngle: `把爆款里的“可复制模板”结构 Remix 成学生自己的「${title}」教程版。`,
    growthGoal: "先验证同龄人是否会收藏模板，并观察评论区是否出现“求 prompt / 求模板 / 能不能出下一版”。",
    threeSecondHook: hook,
    sixtySecondScript: [
      `0-3 秒：${hook}`,
      "3-12 秒：我以前会直接打开工具硬做，结果越做越乱。",
      "12-28 秒：现在我先让 AI 帮我拆任务，而不是直接替我完成。",
      "28-44 秒：再把每一步变成可以自己检查和修改的清单。",
      "44-60 秒：最后我自己核对内容，整理成模板。想要 prompt，可以评论关键词。",
    ].join("\n"),
    titleOptions: [`${title}别硬做，先让 AI 拆任务`, `大学生 AI 自救：${title}这样整理`, `${title}教程版，我用这 3 步做完`],
    distributionCopy: {
      "对话来源": previousUserMessage,
      "朋友圈": "我做了第一条学生 AI 自救视频，不教代写，只讲怎么整理思路。帮我看看前 3 秒能不能抓住你。",
    },
    privateDomainScript: "我做了一版大学生 AI 自救视频，你帮我看它像不像真的学生会用的方法？",
    seriesTopics: ["AI 小组汇报 PPT", "AI 实习简历", "课程汇报神器", "AI 整理论文笔记", "AI 面试准备清单"],
    monetizationHook: "现阶段不急着商业化，先用 prompt 模板和评论互动验证需求。",
    riskNote: "不代写论文，不代做作业，不虚构实习经历；所有 AI 输出都要学生本人核对和修改。",
    reviewMetrics: ["3 秒留存", "收藏", "评论关键词", "私信模板需求", "同学反馈"],
    status: "saved",
    updatedAt: new Date().toISOString(),
  };
}

function cleanMarkdownLabel(value: string) {
  return value.replace(/\*\*/g, "").replace(/^#+\s*/, "").trim();
}

function parseLabeledValue(text: string, labels: string[]) {
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = text.match(new RegExp(`\\*\\*${escaped}\\*\\*\\s*[:：]\\s*([^\\n#]+)`, "i"));
    if (match?.[1]) return cleanMarkdownLabel(match[1]);
  }
  return "";
}

function parseTitleOptions(text: string) {
  const matches = Array.from(text.matchAll(/(?:标题选项|Title options?)[:：]?\s*([\s\S]{0,360})/gi));
  const source = matches[0]?.[1] ?? "";
  return source
    .split(/\n|；|;/)
    .map((line) => cleanMarkdownLabel(line.replace(/^[-*\d.、\s]+/, "")))
    .filter(Boolean)
    .slice(0, 5);
}

function parseWorkspaceFromReply(reply: string, userMessage: string): WorkspaceBlock {
  const currentIdea = parseLabeledValue(reply, ["Current idea", "当前想法"]) || userMessage;
  const whatStrong = parseLabeledValue(reply, ["What is strong", "亮点"]);
  const missing = parseLabeledValue(reply, ["What is still missing", "还缺什么"]);
  const nextQuestion = parseLabeledValue(reply, ["Recommended next question", "推荐下一问"]);
  const targetAudience = parseLabeledValue(reply, ["Target audience", "目标受众", "目标观众"]);
  const corePain = parseLabeledValue(reply, ["Core pain point", "核心痛点"]);
  const contentAngle = parseLabeledValue(reply, ["Content angle", "内容角度"]);
  const growthGoal = parseLabeledValue(reply, ["Growth goal", "增长目标"]);
  const commercializationHint = parseLabeledValue(reply, ["Commercialization hint", "商业化伏笔"]);
  const threeSecondHook = parseLabeledValue(reply, ["3-second hook", "3 秒钩子", "三秒钩子"]);
  const script = parseLabeledValue(reply, ["60-second script", "60 秒脚本", "60 秒口播脚本"]);
  const riskNote = parseLabeledValue(reply, ["Risk reminder", "风险提醒"]);
  const titles = parseTitleOptions(reply);

  return {
    id: null,
    name: `${currentIdea.slice(0, 28)} · Idea 工作区`,
    creationGoal: nextQuestion ? `下一步先回答：${nextQuestion}` : "继续把模糊想法收敛成可创作的内容项目。",
    coreIdea: currentIdea,
    targetAudience,
    contentAngle: contentAngle || whatStrong,
    growthGoal,
    threeSecondHook,
    sixtySecondScript: script,
    titleOptions: titles,
    distributionCopy: {},
    privateDomainScript: "",
    seriesTopics: [],
    monetizationHook: commercializationHint,
    riskNote: riskNote || missing,
    reviewMetrics: ["点赞", "收藏", "评论", "私信", "完播"],
  };
}

function renderMarkdownLite(text: string) {
  return text
    .split(/\n{2,}/)
    .map((block, index) => {
      const trimmed = block.trim();
      if (!trimmed) return null;
      const lines = trimmed.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.every((line) => /^[-*]\s+/.test(line))) {
        return (
          <ul key={index}>
            {lines.map((line) => (
              <li key={line}>{cleanMarkdownLabel(line.replace(/^[-*]\s+/, ""))}</li>
            ))}
          </ul>
        );
      }
      if (lines.every((line) => /^\d+[.)、]\s+/.test(line))) {
        return (
          <ol key={index}>
            {lines.map((line) => (
              <li key={line}>{cleanMarkdownLabel(line.replace(/^\d+[.)、]\s+/, ""))}</li>
            ))}
          </ol>
        );
      }
      if (/^#{1,4}\s+/.test(trimmed)) {
        return <h4 key={index}>{cleanMarkdownLabel(trimmed)}</h4>;
      }
      return <p key={index}>{cleanMarkdownLabel(trimmed)}</p>;
    });
}

async function requestCreationChat(payload: {
  sessionId?: string;
  message: string;
  libraryItemIds: string[];
  expertIds?: string[];
}) {
  const response = await fetch(CREATION_CHAT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as CreationChatResponse & {
    message?: string;
  };

  if (!response.ok || data.ok === false) {
    throw new Error(data.message || `内容创造请求失败：${response.status}`);
  }

  return data;
}

type ComposePageProps = {
  onOpenWorkspace?: () => void;
  remixLaunch?: RemixLaunch | null;
};

export function ComposePage({ onOpenWorkspace, remixLaunch }: ComposePageProps) {
  const [tab, setTab] = useState<ComposeTab>("chat");
  const [chatState, setChatState] = useState<ChatState>("active");
  const [prompt, setPrompt] = useState(() => readDraft(COMPOSE_PROMPT_DRAFT_KEY));
  const [selected, setSelected] = useState("方案 A");
  const [category, setCategory] = useState("全部专家");
  const [command, setCommand] = useState(() => readDraft(COMPOSE_COMMAND_DRAFT_KEY));
  const [activeExperts, setActiveExperts] = useState(["hook", "data"]);
  const [thread, setThread] = useState<ThreadItem[]>(() => readSavedThread());
  const [sessionId, setSessionId] = useState(() => readDraft(COMPOSE_SESSION_ID_KEY));
  const [referencedLibraryItemIds, setReferencedLibraryItemIds] = useState<string[]>(() => readSavedReferences());
  const [workspace, setWorkspace] = useState<WorkspaceBlock | null>(null);
  const [workspacePersistStatus, setWorkspacePersistStatus] = useState<
    "idle" | "loading" | "saving" | "saved" | "error"
  >("idle");
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [libraryStatus, setLibraryStatus] = useState<LibraryStatus>("idle");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryType, setLibraryType] = useState("");
  const [libraryPlatform, setLibraryPlatform] = useState("");
  const [libraryNiche, setLibraryNiche] = useState("");
  const [libraryTag, setLibraryTag] = useState("");
  const [selectedLibraryItem, setSelectedLibraryItem] = useState<LibraryItem | null>(null);
  const [libraryDraft, setLibraryDraft] = useState({ tags: "", userNote: "", niche: "" });
  const [libraryError, setLibraryError] = useState("");
  const [organizingIds, setOrganizingIds] = useState<string[]>([]);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newNoteDraft, setNewNoteDraft] = useState({
    title: "",
    rawContent: "",
    niche: "",
    tags: "",
    userNote: "",
  });
  const [workspaceSaveStatus, setWorkspaceSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  // Right panel state
  const [rightOpen, setRightOpen] = useState(true);

  const threadEndRef = useRef<HTMLDivElement>(null);
  const lastRemixLaunchIdRef = useRef("");

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread]);

  useEffect(() => {
    window.localStorage.setItem(COMPOSE_PROMPT_DRAFT_KEY, prompt);
  }, [prompt]);

  useEffect(() => {
    window.localStorage.setItem(COMPOSE_COMMAND_DRAFT_KEY, command);
  }, [command]);

  useEffect(() => {
    window.localStorage.setItem(COMPOSE_SESSION_ID_KEY, sessionId);
  }, [sessionId]);

  useEffect(() => {
    window.localStorage.setItem(COMPOSE_THREAD_KEY, JSON.stringify(thread));
  }, [thread]);

  useEffect(() => {
    window.localStorage.setItem(COMPOSE_REFERENCES_KEY, JSON.stringify(referencedLibraryItemIds));
  }, [referencedLibraryItemIds]);

  useEffect(() => {
    const staleIndex = thread.findIndex((item, index) => isStaleRemixChoiceReply(item, thread[index - 1]));
    if (staleIndex < 0) return;
    const previousUserMessage = thread[staleIndex - 1]?.text ?? "";
    setWorkspace(buildDemoWorkspace(previousUserMessage));
    setWorkspacePersistStatus("saved");
    setWorkspaceSaveStatus("saved");
    setThread((current) =>
      current.map((item, index) =>
        index === staleIndex
          ? { ...item, text: buildDemoWorkspaceReadyReply(previousUserMessage) }
          : item,
      ),
    );
  }, [thread]);

  useEffect(() => {
    setWorkspacePersistStatus("loading");
    apiClient<WorkspaceResponse>("/api/workspaces/current")
      .then(({ data }) => {
        if (data.workspace) setWorkspace(data.workspace);
        setWorkspacePersistStatus("idle");
      })
      .catch(() => {
        setWorkspacePersistStatus("error");
      });
  }, []);

  const loadLibrary = (overrides: Partial<{
    query: string;
    itemType: string;
    platform: string;
    niche: string;
    tag: string;
  }> = {}) => {
    setLibraryStatus("loading");
    setLibraryError("");
    const params = new URLSearchParams();
    const query = overrides.query ?? libraryQuery;
    const itemType = overrides.itemType ?? libraryType;
    const platform = overrides.platform ?? libraryPlatform;
    const niche = overrides.niche ?? libraryNiche;
    const tag = overrides.tag ?? libraryTag;
    if (query.trim()) params.set("q", query.trim());
    if (itemType) params.set("type", itemType);
    if (platform) params.set("platform", platform);
    if (niche.trim()) params.set("niche", niche.trim());
    if (tag.trim()) params.set("tag", tag.trim());

    const path = params.size ? `/api/library/items?${params.toString()}` : "/api/library/items";
    apiClient<LibraryItemsResponse>(path)
      .then(({ data }) => {
        setLibrary(data.items);
        setLibraryStatus("ready");
      })
      .catch((error) => {
        setLibraryError(error instanceof Error ? error.message : "图书馆读取失败");
        setLibraryStatus("error");
      });
  };

  useEffect(() => {
    if (tab !== "library" || libraryStatus !== "idle") return;
    loadLibrary();
  }, [tab, libraryStatus]);

  useEffect(() => {
    if (!selectedLibraryItem) return;
    setLibraryDraft({
      tags: selectedLibraryItem.tags.join("，"),
      userNote: selectedLibraryItem.userNote,
      niche: selectedLibraryItem.niche,
    });
  }, [selectedLibraryItem]);

  const typeOptions = useMemo(
    () => Array.from(new Set(library.map((item) => item.itemType).filter(Boolean))),
    [library],
  );

  const platformOptions = useMemo(
    () => Array.from(new Set(library.map((item) => item.sourcePlatform).filter(Boolean))) as string[],
    [library],
  );

  const tagOptions = useMemo(
    () => Array.from(new Set(library.flatMap((item) => item.tags))).filter(Boolean).slice(0, 24),
    [library],
  );

  const titleCandidates = useMemo(() => {
    if (!workspace?.titleOptions?.length) return [];
    return workspace.titleOptions.slice(0, 3).map((title, index) => ({
      name: `方案 ${String.fromCharCode(65 + index)}`,
      title,
      copy: index === 0 ? "优先版本" : index === 1 ? "备选角度" : "补充角度",
    }));
  }, [workspace]);

  const hasCurrentAssistantReply = useMemo(
    () => thread.some((message) => message.tone !== "user" && message.author !== "系统"),
    [thread],
  );

  const shouldShowGeneratedBlocks = Boolean(workspace && hasCurrentAssistantReply && !chatSending);

  const scriptPreview = useMemo(() => {
    if (workspace?.sixtySecondScript) {
      return workspace.sixtySecondScript
        .split(/\n+/)
        .map((line) => line.replace(/^\d+[.)、-]?\s*/, "").trim())
        .filter(Boolean);
    }
    return [];
  }, [workspace]);

  const persistWorkspace = (nextWorkspace = workspace, libraryItemIds = referencedLibraryItemIds) => {
    if (!nextWorkspace) return Promise.resolve(null);
    setWorkspacePersistStatus("saving");
    return apiClient<WorkspaceResponse>("/api/workspaces/current", {
      method: "POST",
      body: JSON.stringify({
        ...nextWorkspace,
        referencedMaterials: libraryItemIds.map((id) => ({ type: "library_item", id })),
      }),
    })
      .then(({ data }) => {
        if (data.workspace) setWorkspace(data.workspace);
        setWorkspacePersistStatus("saved");
        window.setTimeout(() => setWorkspacePersistStatus("idle"), 1800);
        return data.workspace;
      })
      .catch((error) => {
        setWorkspacePersistStatus("error");
        throw error;
      });
  };

  const resetConversation = () => {
    setChatState("active");
    setSessionId("");
    setPrompt("");
    setCommand("");
    window.localStorage.removeItem(COMPOSE_PROMPT_DRAFT_KEY);
    window.localStorage.removeItem(COMPOSE_COMMAND_DRAFT_KEY);
    window.localStorage.removeItem(COMPOSE_SESSION_ID_KEY);
    window.localStorage.removeItem(COMPOSE_THREAD_KEY);
    window.localStorage.removeItem(COMPOSE_REFERENCES_KEY);
    setChatError("");
    setChatSending(false);
    setWorkspace(null);
    setWorkspacePersistStatus("idle");
    setWorkspaceSaveStatus("idle");
    setThread([{ author: "Spark Co", tone: "teal", text: INITIAL_AGENT_MESSAGE }]);
    setReferencedLibraryItemIds([]);
  };

  const sendCreationMessage = (
    message: string,
    expertIds = activeExperts,
    options: {
      sessionIdOverride?: string;
      libraryItemIdsOverride?: string[];
      displayMessage?: string;
      resetWorkspace?: boolean;
    } = {},
  ) => {
    const trimmed = message.trim();
    if (!trimmed || chatSending) return;
    const effectiveSessionId = options.sessionIdOverride ?? sessionId;
    const effectiveLibraryItemIds = options.libraryItemIdsOverride ?? referencedLibraryItemIds;
    const isNewConversation = !effectiveSessionId && !thread.some((item) => item.tone === "user");
    const displayMessage = options.displayMessage ?? stripSkillPrefix(trimmed);
    setChatState("active");
    setChatSending(true);
    setChatError("");
    if (message === prompt) {
      setPrompt("");
      window.localStorage.removeItem(COMPOSE_PROMPT_DRAFT_KEY);
    }
    if (message === command) {
      setCommand("");
      window.localStorage.removeItem(COMPOSE_COMMAND_DRAFT_KEY);
    }
    if (isNewConversation || options.resetWorkspace) {
      setWorkspace(null);
      setWorkspacePersistStatus("idle");
      setWorkspaceSaveStatus("idle");
    }
    setThread((prev) => [...prev, { author: "我", tone: "user", text: displayMessage }]);

    requestCreationChat({
        sessionId: effectiveSessionId || undefined,
        message: withIdeaCoachSkill(trimmed),
        libraryItemIds: effectiveLibraryItemIds,
        expertIds,
      })
      .then((data) => {
        if (data.sessionId) setSessionId(data.sessionId);
        const nextWorkspace = data.workspace ?? parseWorkspaceFromReply(data.reply, displayMessage);
        setWorkspace(nextWorkspace);
        persistWorkspace(nextWorkspace, effectiveLibraryItemIds).catch(() => undefined);
        setThread((prev) => [
          ...prev,
          {
            author:
              data.provider === "hermes" || data.ai?.provider === "hermes"
                ? "Hermes Idea Coach"
                : data.ai?.mode === "mock"
                  ? "Idea Coach · mock"
                  : "Idea Coach",
            tone: "teal",
            text: data.reply,
          },
        ]);
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : "内容创造请求失败";
        setChatError(message);
        setThread((prev) => [
          ...prev,
          {
            author: "系统",
            tone: "orange",
            text: `内容创造 API 暂时失败：${message}`,
          },
        ]);
      })
      .finally(() => {
        setChatSending(false);
      });
  };

  useEffect(() => {
    if (!remixLaunch || remixLaunch.id === lastRemixLaunchIdRef.current || chatSending) return;
    lastRemixLaunchIdRef.current = remixLaunch.id;
    const libraryIds = Array.from(new Set([...referencedLibraryItemIds, remixLaunch.libraryItemId]));
    const remixPrompt = [
      "我想基于这条 Remix 继续聊，但先不要直接生成最终脚本。",
      "请作为主 Hermes，先结合我的学生身份、这条灵感拆解和我的表达边界，帮我确认这个方向是否适合我；如果信息还不够，先问 1 个关键问题。",
      "",
      `灵感素材：${remixLaunch.title}`,
      remixLaunch.summary ? `素材摘要：${remixLaunch.summary}` : "",
      `爆款信号 Agent：${remixLaunch.viralSignal || "待补充"}`,
      `结构拆解 Agent：${remixLaunch.structureBreakdown || "待补充"}`,
      `个人 Remix Agent：${remixLaunch.personalRemix || "待补充"}`,
      remixLaunch.riskNote ? `风险提醒：${remixLaunch.riskNote}` : "",
      "",
      "工作区要求：请把这次 Remix 的来源、你的判断和下一步追问沉淀到工作区；后续等我回答后，再更新成结构化脚本文件。",
    ]
      .filter(Boolean)
      .join("\n");

    setTab("chat");
    setChatState("active");
    setReferencedLibraryItemIds(libraryIds);
    setPrompt("");
    setCommand("");
    setChatError("");
    setThread((current) => [
      ...current,
      {
        author: "Remix Agent",
        tone: "orange",
        text: [
          `已选择灵感素材：「${remixLaunch.title}」。`,
          "我会把爆款信号、结构拆解和个人 Remix 交给主 Hermes，由它继续和你聊，并把过程沉淀到工作区。",
        ].join("\n\n"),
      },
    ]);

    sendCreationMessage(remixPrompt, activeExperts, {
      libraryItemIdsOverride: libraryIds,
      displayMessage: `带着 Remix 继续聊：${remixLaunch.title}`,
    });
  }, [remixLaunch, chatSending, referencedLibraryItemIds, activeExperts]);

  const handleGenerate = () => {
    if (!prompt.trim()) return;
    sendCreationMessage(prompt);
  };

  const startHermesOnboarding = () => {
    if (chatSending) return;
    resetConversation();
  };

  const handleSamplePrompt = (text: string) => {
    setPrompt(templatePrompts[text] ?? text);
  };

  const handleTemplateSelect = (agentName: string) => {
    setPrompt(`请使用「${agentName}」的能力，帮我完成一条短视频脚本。`);
  };

  const sendCommand = () => {
    if (!command.trim()) return;
    sendCreationMessage(command);
    setCommand("");
  };

  const saveLibraryDetail = () => {
    if (!selectedLibraryItem) return;
    setLibraryStatus("saving");
    apiClient<LibraryItemResponse>(`/api/library/items/${selectedLibraryItem.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        niche: libraryDraft.niche,
        tags: libraryDraft.tags
          .split(/[，,]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
        userNote: libraryDraft.userNote,
      }),
    })
      .then(({ data }) => {
        setLibrary((current) => current.map((item) => (item.id === data.item.id ? data.item : item)));
        setSelectedLibraryItem(data.item);
        setLibraryStatus("ready");
      })
      .catch((error) => {
        setLibraryError(error instanceof Error ? error.message : "素材保存失败");
        setLibraryStatus("error");
      });
  };

  const deleteSelectedLibraryItem = () => {
    if (!selectedLibraryItem) return;
    const confirmed = window.confirm(`确定删除「${selectedLibraryItem.title}」吗？这个操作不能撤销。`);
    if (!confirmed) return;
    setLibraryStatus("saving");
    apiClient<{ ok: boolean }>(`/api/library/items/${selectedLibraryItem.id}`, { method: "DELETE" })
      .then(() => {
        setLibrary((current) => current.filter((item) => item.id !== selectedLibraryItem.id));
        setSelectedLibraryItem(null);
        setLibraryStatus("ready");
      })
      .catch((error) => {
        setLibraryError(error instanceof Error ? error.message : "素材删除失败");
        setLibraryStatus("error");
      });
  };

  const createLibraryNote = () => {
    if (!newNoteDraft.title.trim() && !newNoteDraft.rawContent.trim()) return;
    setLibraryStatus("saving");
    apiClient<LibraryItemResponse>("/api/library/items", {
      method: "POST",
      body: JSON.stringify({
        itemType: "user_note",
        title: newNoteDraft.title || "未命名笔记",
        source: "手动记录",
        niche: newNoteDraft.niche,
        tags: newNoteDraft.tags
          .split(/[，,]/)
          .map((tag) => tag.trim())
          .filter(Boolean),
        summary: newNoteDraft.rawContent.slice(0, 160),
        rawContent: newNoteDraft.rawContent,
        userNote: newNoteDraft.userNote,
      }),
    })
      .then(({ data }) => {
        setLibrary((current) => [data.item, ...current]);
        setSelectedLibraryItem(data.item);
        setNewNoteOpen(false);
        setNewNoteDraft({ title: "", rawContent: "", niche: "", tags: "", userNote: "" });
        setLibraryStatus("ready");
      })
      .catch((error) => {
        setLibraryError(error instanceof Error ? error.message : "笔记保存失败");
        setLibraryStatus("error");
      });
  };

  const organizeLibraryItem = (item: LibraryItem) => {
    setOrganizingIds((current) => [...current, item.id]);
    setLibraryError("");
    apiClient<LibraryItemResponse>(`/api/library/items/${item.id}/analyze`, { method: "POST" })
      .then(({ data }) => {
        setLibrary((current) => current.map((entry) => (entry.id === data.item.id ? data.item : entry)));
        setSelectedLibraryItem((current) => (current?.id === data.item.id ? data.item : current));
      })
      .catch((error) => {
        setLibraryError(error instanceof Error ? error.message : "素材整理失败");
        setLibraryStatus("error");
      })
      .finally(() => {
        setOrganizingIds((current) => current.filter((id) => id !== item.id));
      });
  };

  const startCreationFromLibrary = (item: LibraryItem) => {
    setLibraryStatus("saving");
    apiClient<CreationSessionResponse>(`/api/library/items/${item.id}/start-creation`, { method: "POST" })
      .then(({ data }) => {
        setLibrary((current) => current.map((entry) => (entry.id === data.item.id ? data.item : entry)));
        setSelectedLibraryItem(null);
        setSessionId(data.session.id);
        setReferencedLibraryItemIds((current) => Array.from(new Set([...current, item.id])));
        setPrompt(`请基于图书馆素材「${item.title}」，先帮我拆解它适合我的账号的可复刻角度，再生成一条内容方案。`);
        setThread([
          { author: "我", tone: "user", text: `引用图书馆素材：${item.title}` },
          {
            author: "Idea Coach",
            tone: "teal",
            text: "已把这条素材加入本次创作引用。下一步会结合素材信号、你的档案和创作目标来拆解可复刻角度。",
          },
        ]);
        setChatState("active");
        setTab("chat");
        setLibraryStatus("ready");
      })
      .catch((error) => {
        setLibraryError(error instanceof Error ? error.message : "进入创作失败");
        setLibraryStatus("error");
      });
  };

  const saveWorkspaceScriptToLibrary = () => {
    if (!workspace) return;
    setWorkspaceSaveStatus("saving");
    const savePromise = workspace.id
      ? Promise.resolve(workspace)
      : persistWorkspace(workspace).then((saved) => saved ?? workspace);

    savePromise.then((savedWorkspace) => apiClient<{ ok: boolean; items: LibraryItem[] }>("/api/workspaces/current/generate-files", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: savedWorkspace.id,
      }),
    }))
      .then(({ data }) => {
        setLibrary((current) => [...data.items, ...current]);
        setWorkspaceSaveStatus("saved");
        window.setTimeout(() => setWorkspaceSaveStatus("idle"), 1800);
      })
      .catch(() => {
        setWorkspaceSaveStatus("error");
      });
  };

  const visibleAgents =
    category === "全部专家"
      ? agentCatalog
      : agentCatalog.filter((a) => a.category === category);

  return (
    <div className="compose-shell">
      {/* ── LEFT: main content ── */}
      <div className="compose-body">
        {/* Tab bar */}
        <div className="compose-tabbar">
          <div className="compose-tabs">
            {(
              [
                { id: "chat", label: "聊天", icon: <Sparkles size={14} /> },
                { id: "experts", label: "专家库", icon: <Star size={14} /> },
                { id: "library", label: "我的图书馆", icon: <BookOpen size={14} /> },
              ] as const
            ).map((t) => (
              <button
                className={`compose-tab ${tab === t.id ? "active" : ""}`}
                key={t.id}
                onClick={() => setTab(t.id)}
                type="button"
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
          {chatState === "active" && tab === "chat" && (
            <button
              className="compose-reset"
              onClick={resetConversation}
              type="button"
            >
              <Plus size={14} />
              新建对话
            </button>
          )}
        </div>

        {/* ── Tab: 聊天 · idle ── */}
        {tab === "chat" && chatState === "idle" && (
          <div className="chat-idle">
            <div className="eden-star">✦</div>
            <h1 className="eden-title">今天想创作什么？</h1>
            <p className="eden-sub">描述你的想法，AI 创作团队将协助你打造可复用的内容脚本。</p>

            <div className="eden-input-wrap">
              <textarea
                className="eden-textarea"
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="描述你的创意，或粘贴一个参考链接..."
                value={prompt}
                rows={4}
              />
              <div className="eden-input-footer">
                <div className="eden-input-tools">
                  <button type="button" aria-label="附件"><Paperclip size={17} /></button>
                </div>
                <button
                  className={`eden-send ${prompt.trim() ? "active" : ""}`}
                  disabled={chatSending}
                  onClick={handleGenerate}
                  type="button"
                  aria-label="生成"
                >
                  <ArrowUp size={17} />
                </button>
              </div>
            </div>

            <button className="eden-link" onClick={startHermesOnboarding} type="button">
              或者连接到 <span>Hermes Agent</span> 开始实时协作
            </button>

            {/* Sample prompts */}
            <div className="eden-section-label">示例提示 Sample prompts</div>
            <div className="eden-prompts">
              {composeSuggestions.map((item) => (
                <button
                  className="eden-prompt-card"
                  key={item}
                  onClick={() => handleSamplePrompt(item)}
                  type="button"
                >
                  {templatePrompts[item] ?? item}
                </button>
              ))}
            </div>

            {/* Templates */}
            <div className="eden-section-label">选择模板 Choose a template</div>
            <div className="eden-templates">
              {agentCatalog.slice(0, 4).map((agent, i) => (
                <button
                  className="eden-template-card"
                  key={agent.id}
                  onClick={() => handleTemplateSelect(agent.name)}
                  type="button"
                >
                  <div className="eden-template-top">
                    <div className="eden-template-avatar">{agent.name[0]}</div>
                    {i < 2 && (
                      <span className="eden-template-badge">
                        {i === 0 ? "Creator's Choice 创作者之选" : "Founder's Choice 创始人之选"}
                      </span>
                    )}
                  </div>
                  <div className="eden-template-cat">{agent.category}</div>
                  <div className="eden-template-name">{agent.name}</div>
                  <p className="eden-template-desc">{agent.description}</p>
                  <span className="eden-template-cta">召唤专家推进 →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Tab: 聊天 · active ── */}
        {tab === "chat" && chatState === "active" && (
          <div className="chat-active">
            <div className="chat-thread">
              {thread.map((msg, i) => (
                <div
                  className={`chat-msg ${msg.tone === "user" ? "chat-msg-user" : ""}`}
                  key={i}
                >
                  <div className={`chat-avatar chat-avatar-${msg.tone}`}>
                    {msg.author[0]}
                  </div>
                  <div className="chat-msg-body">
                    <div className="chat-msg-name">{msg.author}</div>
                    <div className={`chat-bubble ${msg.tone === "orange" ? "highlighted" : ""}`}>
                      {msg.tone === "user" ? msg.text : renderMarkdownLite(msg.text)}
                    </div>
                  </div>
                </div>
              ))}

              {chatSending ? (
                <div className="chat-msg">
                  <div className="chat-avatar chat-avatar-teal">H</div>
                  <div className="chat-msg-body">
                    <div className="chat-msg-name">Hermes Idea Coach</div>
                    <div className="chat-bubble">正在回复中。内测模式可能会慢一点，请稍等。</div>
                  </div>
                </div>
              ) : null}

              {chatError ? (
                <div className="chat-msg">
                  <div className="chat-avatar chat-avatar-orange">!</div>
                  <div className="chat-msg-body">
                    <div className="chat-msg-name">系统</div>
                    <div className="chat-bubble highlighted">{chatError}</div>
                  </div>
                </div>
              ) : null}

              {shouldShowGeneratedBlocks && titleCandidates.length > 0 ? (
                <div className="candidate-row">
                  {titleCandidates.map((item) => (
                  <button
                    className={`candidate-card ${selected === item.name ? "selected" : ""}`}
                    key={item.name}
                    onClick={() => setSelected(item.name)}
                    type="button"
                  >
                    <span className="candidate-label">{item.name}</span>
                    <b>{item.title}</b>
                    <p>{item.copy}</p>
                  </button>
                  ))}
                </div>
              ) : null}

              {shouldShowGeneratedBlocks && scriptPreview.length > 0 ? (
                <div className="script-preview">
                  <div className="script-preview-head">
                    <WandSparkles size={18} />
                    <b>{selected} 脚本草稿</b>
                  </div>
                  <ol>
                    {scriptPreview.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                </div>
              ) : null}

              <div ref={threadEndRef} />
            </div>

            {/* Active experts sidebar strip */}
            <div className="active-experts-strip">
              {experts.map((e) => (
                <button
                  className={`expert-chip ${activeExperts.includes(e.id) ? "on" : ""}`}
                  key={e.id}
                  onClick={() =>
                    setActiveExperts((prev) =>
                      prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id]
                    )
                  }
                  type="button"
                >
                  {e.name}
                </button>
              ))}
              <span className="expert-chip-hint">@ 召唤专家</span>
            </div>

            {/* Command input */}
            <div className="chat-input-wrap">
              <div className="chat-input-box">
                <textarea
                  className="chat-input-textarea"
                  onChange={(e) => setCommand(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendCommand();
                    }
                  }}
                  placeholder="输入指令，@ 召唤特定专家，/ 调用命令..."
                  rows={1}
                  value={command}
                />
                <div className="chat-input-actions">
                  <button type="button" aria-label="附件"><Paperclip size={16} /></button>
                  <button
                    className={`chat-send-btn ${command.trim() ? "active" : ""}`}
                    disabled={chatSending}
                    onClick={sendCommand}
                    type="button"
                    aria-label="发送"
                  >
                    <ArrowUp size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Tab: 专家库 ── */}
        {tab === "experts" && (
          <div className="experts-view">
            <div className="experts-header">
              <div>
                <h2>Hermes 专家库</h2>
                <p>选择适合当前创作任务的专家模式，让 Hermes 以对应视角推进工作区。</p>
              </div>
            </div>
            <div className="agent-tabs">
              {agentCategories.map((item) => (
                <button
                  className={category === item ? "active" : ""}
                  key={item}
                  onClick={() => setCategory(item)}
                  type="button"
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="agent-grid">
              {visibleAgents.map((agent) => (
                <article className="agent-card" key={agent.id}>
                  <div className="agent-preview" />
                  <span className="agent-rating">
                    <Star size={14} />
                    {agent.rating}
                  </span>
                  <h3>{agent.name}</h3>
                  <p>{agent.description}</p>
                  <div className="agent-metrics">
                    <div><small>已完成任务</small><b>{agent.metricA}</b></div>
                    <div><small>关键指标</small><b>{agent.metricB}</b></div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const expertPrompt = `请使用「${agent.name}」的能力，帮我完成一条短视频脚本。`;
                      setPrompt(expertPrompt);
                      setTab("chat");
                      sendCreationMessage(expertPrompt, [agent.id]);
                    }}
                  >
                    召唤专家
                  </button>
                </article>
              ))}
            </div>
            <div className="custom-agent-banner">
              <div>
                <h3>需要新的专家模式？</h3>
                <p>可以把你的工作流沉淀成新的 Hermes 专家指令，并接入当前内容工作区。</p>
                <div className="banner-actions">
                  <button type="button">新增专家模式</button>
                  <button type="button" className="ghost">
                    <Code2 size={16} />
                    查看 API 文档
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Tab: Library ── */}
        {tab === "library" && (
          <div className="library-view">
            <div className="library-header">
              <div>
                <h2>我的图书馆</h2>
                <p>收藏的采集素材、用户笔记、AI 拆解和复盘结论，都会沉淀到这里。</p>
              </div>
              <div className="library-header-actions">
                <button type="button" className="library-new-btn" onClick={() => setNewNoteOpen(true)}>
                  <Plus size={15} />
                  新建笔记
                </button>
                <button type="button" className="library-new-btn" onClick={() => loadLibrary()}>
                  <Sparkles size={15} />
                  刷新
                </button>
              </div>
            </div>

            <div className="library-filters">
              <input
                onChange={(event) => setLibraryQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") loadLibrary();
                }}
                placeholder="搜索标题、摘要、正文、备注"
                value={libraryQuery}
              />
              <select onChange={(event) => setLibraryType(event.target.value)} value={libraryType}>
                <option value="">全部类型</option>
                {typeOptions.map((type) => (
                  <option key={type} value={type}>{itemTypeLabels[type] ?? type}</option>
                ))}
              </select>
              <select onChange={(event) => setLibraryPlatform(event.target.value)} value={libraryPlatform}>
                <option value="">全部平台</option>
                {platformOptions.map((platform) => (
                  <option key={platform} value={platform}>{platformLabels[platform] ?? platform}</option>
                ))}
              </select>
              <input
                onChange={(event) => setLibraryNiche(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") loadLibrary();
                }}
                placeholder="赛道"
                value={libraryNiche}
              />
              <button type="button" onClick={() => loadLibrary()}>筛选</button>
            </div>

            {tagOptions.length > 0 ? (
              <div className="library-tag-filter">
                <button
                  className={!libraryTag ? "active" : ""}
                  onClick={() => {
                    setLibraryTag("");
                    loadLibrary({ tag: "" });
                  }}
                  type="button"
                >
                  全部标签
                </button>
                {tagOptions.map((tag) => (
                  <button
                    className={libraryTag === tag ? "active" : ""}
                    key={tag}
                    onClick={() => {
                      setLibraryTag(tag);
                      loadLibrary({ tag });
                    }}
                    type="button"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            ) : null}

            {libraryStatus === "error" ? (
              <div className="library-state">
                <b>图书馆读取失败</b>
                <span>{libraryError || "请确认 Supabase 配置和后端服务状态。"}</span>
              </div>
            ) : null}

            <div className="library-grid">
              {libraryStatus === "loading" ? (
                <div className="library-state">
                  <b>正在读取图书馆</b>
                  <span>稍等一下，正在从后端取回你的素材资产。</span>
                </div>
              ) : null}

              {libraryStatus !== "loading" && library.length === 0 ? (
                <div className="library-state">
                  <b>图书馆还没有素材</b>
                  <span>先从灵感发现收藏几条采集结果，或者后面从工作区保存脚本和复盘结论。</span>
                </div>
              ) : null}

              {library.map((item) => (
                <article className="library-card" key={item.id}>
                  <div className="library-card-top">
                    <span className="library-tag">{itemTypeLabels[item.itemType] ?? item.itemType}</span>
                    <span className="library-date">
                      <Clock size={12} />
                      {formatDate(item.updatedAt)}
                    </span>
                  </div>
                  <div className="library-card-meta">
                    <span>{platformLabels[item.sourcePlatform ?? ""] ?? item.sourcePlatform ?? "无平台"}</span>
                    {item.niche ? <span>{item.niche}</span> : null}
                    {item.usedForCreation ? <span>已用于创作</span> : null}
                  </div>
                  <h3>{item.title}</h3>
                  <p>{getLibraryPreview(item)}</p>
                  {item.tags.length > 0 ? (
                    <div className="library-card-tags">
                      {item.tags.slice(0, 4).map((tag) => <span key={tag}>{tag}</span>)}
                    </div>
                  ) : null}
                  <div className="library-card-actions">
                    <button type="button" onClick={() => startCreationFromLibrary(item)}>继续创作</button>
                    <button
                      type="button"
                      className="ghost-sm"
                      disabled={organizingIds.includes(item.id)}
                      onClick={() => organizeLibraryItem(item)}
                    >
                      {organizingIds.includes(item.id) ? "整理中" : "整理"}
                    </button>
                    <button type="button" className="ghost-sm" onClick={() => setSelectedLibraryItem(item)}>
                      详情
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedLibraryItem ? (
        <div className="library-detail-backdrop" onClick={() => setSelectedLibraryItem(null)}>
          <section className="library-detail" onClick={(event) => event.stopPropagation()}>
            <div className="library-detail-head">
              <div>
                <span>{itemTypeLabels[selectedLibraryItem.itemType] ?? selectedLibraryItem.itemType}</span>
                <h3>{selectedLibraryItem.title}</h3>
                <p>
                  {(platformLabels[selectedLibraryItem.sourcePlatform ?? ""] ??
                    selectedLibraryItem.sourcePlatform ??
                    "无平台")} · {selectedLibraryItem.source || "未知来源"}
                </p>
              </div>
              <button aria-label="关闭" onClick={() => setSelectedLibraryItem(null)} type="button">
                <X size={20} />
              </button>
            </div>

            <div className="library-detail-actions">
              <button type="button" onClick={() => startCreationFromLibrary(selectedLibraryItem)}>
                <Sparkles size={15} />
                用它创作
              </button>
              <button
                type="button"
                onClick={() => organizeLibraryItem(selectedLibraryItem)}
                disabled={organizingIds.includes(selectedLibraryItem.id)}
              >
                <WandSparkles size={15} />
                {organizingIds.includes(selectedLibraryItem.id) ? "整理中" : "整理素材"}
              </button>
              {selectedLibraryItem.sourceUrl ? (
                <a href={selectedLibraryItem.sourceUrl} rel="noreferrer" target="_blank">
                  <ExternalLink size={15} />
                  原文
                </a>
              ) : null}
              <button className="danger" type="button" onClick={deleteSelectedLibraryItem}>
                <Trash2 size={15} />
                删除
              </button>
            </div>

            <div className="library-detail-section">
              <h4>摘要</h4>
              <p>{selectedLibraryItem.summary || selectedLibraryItem.rawContent || "这条素材还没有摘要。"}</p>
            </div>

            {selectedLibraryItem.aiAccountFit ? (
              <div className="library-detail-section">
                <h4>账号适配</h4>
                <p>{selectedLibraryItem.aiAccountFit}</p>
              </div>
            ) : null}

            <div className="library-detail-section">
              <h4>素材拆解</h4>
              <div className="library-breakdown-grid">
                {toTextList(selectedLibraryItem.aiHooks).length > 0 ? (
                  <div>
                    <b>钩子</b>
                    <ul>{toTextList(selectedLibraryItem.aiHooks).map((text) => <li key={text}>{text}</li>)}</ul>
                  </div>
                ) : null}
                {getStructureValue(selectedLibraryItem, "content_structure") ? (
                  <div>
                    <b>内容结构</b>
                    <p>{getStructureValue(selectedLibraryItem, "content_structure")}</p>
                  </div>
                ) : null}
                {toTextList(selectedLibraryItem.aiSharePoints).length > 0 ? (
                  <div>
                    <b>值得借鉴</b>
                    <ul>{toTextList(selectedLibraryItem.aiSharePoints).map((text) => <li key={text}>{text}</li>)}</ul>
                  </div>
                ) : null}
                {toTextList(selectedLibraryItem.aiRepeatableAngles).length > 0 ? (
                  <div>
                    <b>可复刻角度</b>
                    <ul>{toTextList(selectedLibraryItem.aiRepeatableAngles).map((text) => <li key={text}>{text}</li>)}</ul>
                  </div>
                ) : null}
                {getStructureList(selectedLibraryItem, "use_cases").length > 0 ? (
                  <div>
                    <b>适合产出</b>
                    <div className="library-use-cases">
                      {getStructureList(selectedLibraryItem, "use_cases").map((text) => <span key={text}>{text}</span>)}
                    </div>
                  </div>
                ) : null}
                {getStructureValue(selectedLibraryItem, "risk_note") ? (
                  <div>
                    <b>风险提醒</b>
                    <p>{getStructureValue(selectedLibraryItem, "risk_note")}</p>
                  </div>
                ) : null}
              </div>
              {!selectedLibraryItem.aiAccountFit &&
              toTextList(selectedLibraryItem.aiHooks).length === 0 &&
              toTextList(selectedLibraryItem.aiRepeatableAngles).length === 0 ? (
                <p>这条素材还没有整理。点上方「整理素材」后，会补充钩子、结构、可复刻角度和使用建议。</p>
              ) : null}
            </div>

            <div className="library-detail-form">
              <label>
                赛道
                <input
                  onChange={(event) => setLibraryDraft((draft) => ({ ...draft, niche: event.target.value }))}
                  placeholder="例如 AI 工具、职场成长、视频号"
                  value={libraryDraft.niche}
                />
              </label>
              <label>
                标签
                <input
                  onChange={(event) => setLibraryDraft((draft) => ({ ...draft, tags: event.target.value }))}
                  placeholder="用逗号分隔"
                  value={libraryDraft.tags}
                />
              </label>
              <label>
                我的备注
                <textarea
                  onChange={(event) => setLibraryDraft((draft) => ({ ...draft, userNote: event.target.value }))}
                  placeholder="这条素材为什么值得留？下次创作怎么用？"
                  rows={4}
                  value={libraryDraft.userNote}
                />
              </label>
              <button disabled={libraryStatus === "saving"} onClick={saveLibraryDetail} type="button">
                {libraryStatus === "saving" ? "保存中" : "保存标签和备注"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {newNoteOpen ? (
        <div className="library-detail-backdrop" onClick={() => setNewNoteOpen(false)}>
          <section className="library-detail library-note-modal" onClick={(event) => event.stopPropagation()}>
            <div className="library-detail-head">
              <div>
                <span>用户笔记</span>
                <h3>新建图书馆笔记</h3>
                <p>记录你自己的想法、素材链接、粉丝原话或选题备忘。</p>
              </div>
              <button aria-label="关闭" onClick={() => setNewNoteOpen(false)} type="button">
                <X size={20} />
              </button>
            </div>

            <div className="library-detail-form">
              <label>
                标题
                <input
                  onChange={(event) => setNewNoteDraft((draft) => ({ ...draft, title: event.target.value }))}
                  placeholder="例如：视频号 AI 工具选题备忘"
                  value={newNoteDraft.title}
                />
              </label>
              <label>
                正文
                <textarea
                  onChange={(event) => setNewNoteDraft((draft) => ({ ...draft, rawContent: event.target.value }))}
                  placeholder="把原文、想法、用户问题或链接贴在这里"
                  rows={8}
                  value={newNoteDraft.rawContent}
                />
              </label>
              <label>
                赛道
                <input
                  onChange={(event) => setNewNoteDraft((draft) => ({ ...draft, niche: event.target.value }))}
                  placeholder="例如 AI 工具、职场成长、视频号"
                  value={newNoteDraft.niche}
                />
              </label>
              <label>
                标签
                <input
                  onChange={(event) => setNewNoteDraft((draft) => ({ ...draft, tags: event.target.value }))}
                  placeholder="用逗号分隔"
                  value={newNoteDraft.tags}
                />
              </label>
              <label>
                我的备注
                <textarea
                  onChange={(event) => setNewNoteDraft((draft) => ({ ...draft, userNote: event.target.value }))}
                  placeholder="这条笔记以后怎么用？"
                  rows={3}
                  value={newNoteDraft.userNote}
                />
              </label>
              <div className="library-form-actions">
                <button
                  disabled={libraryStatus === "saving" || (!newNoteDraft.title.trim() && !newNoteDraft.rawContent.trim())}
                  onClick={createLibraryNote}
                  type="button"
                >
                  {libraryStatus === "saving" ? "保存中" : "保存到图书馆"}
                </button>
                <button className="ghost-sm" onClick={() => setNewNoteOpen(false)} type="button">
                  取消
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* ── RIGHT: workspace panel ── */}
      {rightOpen ? (
        <aside className="compose-right">
          <div className="right-header">
            <button className="right-session-btn" type="button">
              当前工作区
              <ChevronDown size={13} />
            </button>
            <div className="right-header-actions">
              <button
                disabled={!workspace || workspacePersistStatus === "saving"}
                onClick={() => persistWorkspace().catch(() => undefined)}
                type="button"
                aria-label="保存"
                title="保存当前工作区"
              >
                <Save size={15} />
              </button>
              <button type="button" aria-label="收起" onClick={() => setRightOpen(false)}>
                <Maximize2 size={15} />
              </button>
            </div>
          </div>

          <div className="right-body">
            <div className="workspace-simple">
              <div className="workspace-icon">
                <Sparkles size={24} />
              </div>
              <h3>{workspace ? "对话已沉淀成工作区" : "等待对话沉淀"}</h3>
              <p>
                {workspace
                  ? "Hermes 会把学生身份、困难、选择和素材引用整理成文件。点开完整工作区查看。"
                  : chatSending
                    ? "正在回复中，新的对话内容会继续写入工作区。"
                    : "先和 Hermes 聊你的身份、阶段和困难，工作区会从对话里长出来。"}
              </p>
              {workspace ? (
                <span className={`workspace-save-chip ${workspacePersistStatus}`}>
                  {workspacePersistStatus === "saving"
                    ? "保存中"
                    : workspacePersistStatus === "saved" || workspace.status === "saved"
                      ? "已保存"
                      : workspacePersistStatus === "error"
                        ? "保存异常"
                        : "草稿"}
                </span>
              ) : null}
            </div>

            <div className="workspace-simple-section">
              <h4>Agent 文件</h4>
              {workspace ? (
                <button className="workspace-file-link" onClick={onOpenWorkspace} type="button">
                  <FileText size={16} />
                  <span>{workspace.name || "当前内容工作区"}</span>
                </button>
              ) : (
                <div className="workspace-file-link is-empty">
                  <FileText size={16} />
                  <span>等待对话沉淀文件</span>
                </div>
              )}
              {referencedLibraryItemIds.length > 0 ? (
                <div className="workspace-file-link is-empty">
                  <BookOpen size={16} />
                  <span>引用素材 · {referencedLibraryItemIds.length} 条</span>
                </div>
              ) : null}
            </div>

            <div className="workspace-simple-actions">
              <button disabled={!workspace} onClick={onOpenWorkspace} type="button">打开完整工作区</button>
              <button
                className="secondary"
                disabled={!workspace || workspaceSaveStatus === "saving"}
                onClick={saveWorkspaceScriptToLibrary}
                type="button"
              >
                {workspaceSaveStatus === "saving"
                  ? "生成中"
                  : workspaceSaveStatus === "saved"
                    ? "已生成文件集"
                    : workspaceSaveStatus === "error"
                      ? "生成失败，重试"
                      : "生成工作区文件集"}
              </button>
            </div>
          </div>
        </aside>
      ) : (
        /* Collapsed panel tab */
        <button
          className="compose-right-collapsed"
          onClick={() => setRightOpen(true)}
          type="button"
          aria-label="展开 AI 面板"
        >
          <Sparkles size={18} />
        </button>
      )}
    </div>
  );
}
