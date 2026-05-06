import { getAiProvider } from "./ai/provider";
import { agentCatalog } from "../data/compose";
import { DEFAULT_USER_ID } from "./db/schema";
import type { CollectedItem, CreationMessage, CreationSession, LibraryItem, MemoryEvent, MemoryEventType, ReviewRecord, Workspace } from "./db";
import { getOrCreateDefaultProfile } from "./profile";
import { getSupabaseAdminClient } from "./supabase";

type CreationChatInput = {
  sessionId?: string;
  message: string;
  libraryItemIds?: string[];
  collectedItemIds?: string[];
  expertIds?: string[];
};

export type WorkspaceBlock = {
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
};

type CoachOutput = {
  reply: string;
  stage: string;
  workspace: Partial<WorkspaceBlock>;
  memoryEvents?: MemoryEventDraft[];
};

type MemoryEventDraft = {
  eventType: MemoryEventType;
  content: string;
  confidence?: number;
  payload?: Record<string, unknown>;
};

const IDEA_COACH_SKILL_PREFIX = "/spark-idea-coach";
const HERMES_SIGNUP_MESSAGE = "Hey, I just signed up for Eden!";

function getClient() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase as any;
}

function cleanString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stripSkillPrefix(value: string) {
  return value.replace(new RegExp(`^${IDEA_COACH_SKILL_PREFIX}\\s*`), "").trim();
}

function getSelectedExperts(expertIds?: string[]) {
  const ids = Array.from(new Set((expertIds ?? []).map((id) => cleanString(id)).filter(Boolean))).slice(0, 4);
  return ids
    .map((id) => agentCatalog.find((agent) => agent.id === id))
    .filter((agent): agent is NonNullable<typeof agent> => Boolean(agent));
}

function expertInstructionLine(expertIds?: string[]) {
  const selectedExperts = getSelectedExperts(expertIds);
  if (!selectedExperts.length) return "";

  return [
    "本轮启用 Hermes 专家模式。Hermes 仍然是主 Agent，但需要吸收以下专家视角推进当前工作区：",
    ...selectedExperts.map((agent, index) =>
      [
        `专家 ${index + 1}：${agent.name}`,
        `角色：${agent.role}`,
        `模式：${agent.hermesMode}`,
        `能力：${agent.capabilities.join("、")}`,
        `优先沉淀字段：${agent.outputFocus.join("、")}`,
        `专家指令：${agent.systemPrompt}`,
      ].join("\n"),
    ),
    "如果多个专家视角冲突，优先保证用户本轮目标和当前工作区推进，不要拆成多个机器人轮流发言。",
  ].join("\n\n");
}

function compactText(value?: string | null, max = 900) {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanString(item)).filter(Boolean).slice(0, 10);
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function parseJson(text: string): Partial<CoachOutput> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const raw = fenced ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Partial<CoachOutput>;
  } catch {
    return null;
  }
}

function profileLine(profile: Record<string, string>) {
  return [
    profile.preferred_name ? `称呼：${profile.preferred_name}` : "",
    profile.student_or_role ? `身份/阶段：${profile.student_or_role}` : "",
    profile.creator_background ? `创作者背景：${profile.creator_background}` : "",
    profile.interests_preferences ? `兴趣偏好：${profile.interests_preferences}` : "",
    profile.account_positioning ? `账号定位：${profile.account_positioning}` : "",
    profile.target_followers ? `目标粉丝：${profile.target_followers}` : "",
    profile.content_pillars ? `内容支柱：${profile.content_pillars}` : "",
    profile.monetization_direction ? `商业化方向：${profile.monetization_direction}` : "",
    profile.fan_language ? `粉丝语言：${profile.fan_language}` : "",
    profile.current_stage ? `当前阶段：${profile.current_stage}` : "",
    profile.thinking_style ? `思维/学习方式：${profile.thinking_style}` : "",
    profile.strengths ? `擅长：${profile.strengths}` : "",
    profile.struggles ? `当前困难：${profile.struggles}` : "",
    profile.boundaries ? `边界：${profile.boundaries}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function libraryLine(items: LibraryItem[]) {
  return items
    .map((item, index) =>
      [
        `素材 ${index + 1}：${item.title}`,
        `类型：${item.item_type}`,
        `摘要：${compactText(item.summary || item.raw_content, 420)}`,
        item.why_saved ? `保存原因：${compactText(item.why_saved, 180)}` : "",
        item.user_takeaway ? `用户收获：${compactText(item.user_takeaway, 180)}` : "",
        item.usable_for ? `适合用途：${JSON.stringify(item.usable_for).slice(0, 220)}` : "",
        item.ai_account_fit ? `账号适配：${compactText(item.ai_account_fit, 260)}` : "",
        item.ai_repeatable_angles ? `可复刻角度：${JSON.stringify(item.ai_repeatable_angles).slice(0, 360)}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}

function collectedLine(items: CollectedItem[]) {
  return items
    .map((item, index) =>
      [
        `采集结果 ${index + 1}：${item.title}`,
        `平台：${item.platform}，作者：${item.author_name}`,
        `摘要：${compactText(item.summary || item.raw_content, 420)}`,
        `热点原因：${compactText(item.hot_reason, 260)}`,
        `适配判断：${compactText(item.fit_reason, 260)}`,
      ].join("\n"),
    )
    .join("\n\n");
}

function reviewLine(items: ReviewRecord[]) {
  return items
    .map((item) =>
      [
        `复盘：${item.content_title || "未命名内容"}`,
        `数据：点赞 ${item.likes_count ?? "-"}，收藏 ${item.favorites_count ?? "-"}，评论 ${item.comments_count ?? "-"}，私信 ${item.private_messages_count ?? "-"}`,
        `AI 结论：${compactText(item.ai_analysis || item.next_creation_suggestions, 300)}`,
        item.lesson_learned ? `沉淀经验：${compactText(item.lesson_learned, 180)}` : "",
        item.pattern_detected ? `发现模式：${compactText(item.pattern_detected, 180)}` : "",
      ].join("\n"),
    )
    .join("\n\n");
}

function memoryEventsLine(items: MemoryEvent[]) {
  return items
    .map((item, index) => [`记忆 ${index + 1}：${item.content}`, `类型：${item.event_type}，置信度：${item.confidence}`].join("\n"))
    .join("\n\n");
}

function workspaceLine(workspace: Workspace | null) {
  if (!workspace) return "";
  const distribution = asRecord(workspace.distribution_copy);
  return [
    `工作区：${workspace.name}`,
    workspace.creation_goal ? `目标：${compactText(workspace.creation_goal, 220)}` : "",
    workspace.core_idea ? `核心想法：${compactText(workspace.core_idea, 220)}` : "",
    workspace.target_audience ? `目标受众：${compactText(workspace.target_audience, 160)}` : "",
    workspace.content_angle ? `内容角度：${compactText(workspace.content_angle, 220)}` : "",
    workspace.next_action ? `下一步：${compactText(workspace.next_action, 180)}` : "",
    Object.keys(distribution).length ? `分发/增长线索：${JSON.stringify(distribution).slice(0, 320)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function pickRelatedLibraryItems(items: LibraryItem[], message: string) {
  const tokens = Array.from(new Set(message.split(/[，。！？、\s,.;:!?/]+/).map((item) => item.trim()).filter((item) => item.length >= 2)));
  return [...items]
    .sort((a, b) => {
      const score = (item: LibraryItem) => {
        const text = [item.title, item.summary, item.raw_content, item.niche, item.user_note, item.ai_account_fit].join(" ");
        const keywordScore = tokens.reduce((sum, token) => sum + (text.includes(token) ? 1 : 0), 0);
        return keywordScore + Number(item.memory_weight ?? 0.5);
      };
      return score(b) - score(a);
    })
    .slice(0, 5);
}

function normalizeMemoryEvents(value: unknown): MemoryEventDraft[] {
  const validTypes = new Set<MemoryEventType>([
    "profile_update",
    "interest_signal",
    "library_memory",
    "workspace_update",
    "review_insight",
    "preference",
    "project_signal",
  ]);
  if (!Array.isArray(value)) return [];
  const events: MemoryEventDraft[] = [];
  for (const item of value) {
    const record = asRecord(item);
    const eventType = cleanString(record.eventType || record.event_type) as MemoryEventType;
    const content = cleanString(record.content);
    if (!validTypes.has(eventType) || !content) continue;
    const confidenceValue = Number(record.confidence);
    events.push({
      eventType,
      content,
      confidence: Number.isFinite(confidenceValue) ? Math.min(1, Math.max(0, confidenceValue)) : 0.7,
      payload: asRecord(record.payload || record.structuredPayload || record.structured_payload),
    });
    if (events.length >= 5) break;
  }
  return events;
}

function fallbackCoachOutput(message: string, profile: Record<string, string>, libraries: LibraryItem[]): CoachOutput {
  const userMessage = stripSkillPrefix(message);
  const positioning = profile.account_positioning || "你的账号定位";
  const audience = profile.target_followers || "目标粉丝";
  const reference = libraries[0]?.title ? `，并参考「${libraries[0].title}」` : "";

  return {
    reply: [
      `我先不直接替你定稿。围绕「${userMessage}」${reference}，我建议先确认一个核心问题：观众看完后最应该改变哪一个判断或动作？`,
      `我已经先搭了一个可修改的工作区草稿：它会服务「${positioning}」，但还需要你补一句真实经历或观察，这样脚本才不像通用写作助手。`,
    ].join("\n\n"),
    stage: "idea_discovery",
    workspace: {
      name: `${userMessage.slice(0, 28) || "新内容"} · 内容项目`,
      creationGoal: "先找出一个能被目标用户立刻理解的具体痛点，再生成可拍摄脚本。",
      coreIdea: userMessage,
      targetAudience: audience,
      contentAngle: "从一个具体处境切入，用反常识判断打开，再给出可执行方法。",
      growthGoal: "提升收藏和评论，验证这个痛点是否足够真实。",
      threeSecondHook: `你以为「${userMessage.slice(0, 18)}」最难的是执行？其实第一步就错了。`,
      sixtySecondScript: [
        "0-3 秒：用一个反常识判断切入，点出用户误区。",
        "3-15 秒：讲一个你的真实观察或小案例，让观众确认“这说的是我”。",
        "15-45 秒：给 3 个步骤，每一步都要能当天执行。",
        "45-60 秒：总结一句可收藏的方法，并引导评论区说出自己的困难。",
      ].join("\n"),
      titleOptions: ["别急着执行，先改掉这个判断", "普通人做这件事，最容易错在第一步", "我试过后，发现真正有效的是这 3 步"],
      distributionCopy: {
        xhs: "把一个容易被忽略的误区拆开，适合收藏后慢慢照做。",
        moments: "今天这个方法适合正在遇到困难的朋友：先别急着做，先换判断标准。",
      },
      privateDomainScript: "如果你也遇到类似问题，可以把你的场景发我，我帮你判断第一步该怎么拆。",
      seriesTopics: ["误区拆解", "真实案例复盘", "工具清单", "粉丝问题答疑"],
      monetizationHook: "结尾埋一个资料包/咨询入口，但不要在第一版中过度销售。",
      riskNote: profile.boundaries || "不要夸大结果，不要照搬参考素材的人设和经历。",
      reviewMetrics: ["点赞", "收藏", "评论", "私信", "完播"],
    },
  };
}

function onboardingWorkspace(extras?: Partial<WorkspaceBlock>): Partial<WorkspaceBlock> {
  return {
    name: "Hermes 入门探索",
    creationGoal: "先了解用户身份、当前处境和最想推进的问题，再决定是否进入具体创作。",
    coreIdea: "用户刚开始使用 Hermes，需要完成轻量 onboarding。",
    targetAudience: "",
    contentAngle: "先建立称呼和上下文，再用具体问题收窄方向。",
    growthGoal: "找到当前最值得推进的一件事。",
    threeSecondHook: "",
    sixtySecondScript: "",
    titleOptions: [],
    distributionCopy: {},
    privateDomainScript: "",
    seriesTopics: [],
    monetizationHook: "",
    riskNote: "不要过早给方案；信息不足时先追问。",
    reviewMetrics: [],
    ...extras,
  };
}

function isSignupOnboarding(message: string, previousMessages: CreationMessage[]) {
  return previousMessages.length === 0 && stripSkillPrefix(message).toLowerCase() === HERMES_SIGNUP_MESSAGE.toLowerCase();
}

function extractPreferredName(message: string) {
  const text = stripSkillPrefix(message);
  const match =
    text.match(/(?:叫我|喊我|称呼我|我叫)\s*([^，。,！!？?\s]+)/) ??
    text.match(/(?:call me|name is|i'm|i am)\s+([a-zA-Z0-9_\-\u4e00-\u9fa5]+)/i);
  return match?.[1]?.replace(/[?？。.!！,，]/g, "").trim() || "";
}

function isStudentContext(message: string) {
  return /学生|大学生|高中生|研究生|本科|student|school|college|university/i.test(stripSkillPrefix(message));
}

function isEarlyOnboardingAnswer(message: string, previousMessages: CreationMessage[]) {
  if (previousMessages.length < 2 || previousMessages.length > 4) return false;
  const firstUser = previousMessages.find((item) => item.role === "user")?.content ?? "";
  if (stripSkillPrefix(firstUser).toLowerCase() !== HERMES_SIGNUP_MESSAGE.toLowerCase()) return false;
  const text = stripSkillPrefix(message);
  const givesIdentity = Boolean(extractPreferredName(text)) || isStudentContext(text);
  const asksForWork = /作业|项目|论文|考试|实习|求职|创作|视频|账号|内容|课程|专业|卡|困扰|struggl|working|project/i.test(text);
  return givesIdentity && !asksForWork;
}

function conversationText(previousMessages: CreationMessage[], currentMessage: string) {
  return [
    ...previousMessages.filter((item) => item.role === "user").map((item) => stripSkillPrefix(item.content)),
    stripSkillPrefix(currentMessage),
  ]
    .filter(Boolean)
    .join("\n");
}

function isFirstStudentIdentityMessage(message: string, previousMessages: CreationMessage[]) {
  if (previousMessages.length > 0) return false;
  const text = stripSkillPrefix(message);
  return isStudentContext(text) || /实习|课程|小组|汇报|作业|学生自媒体|大学/i.test(text);
}

function hasStudentProbePrompt(previousMessages: CreationMessage[]) {
  return previousMessages.some(
    (item) =>
      item.role === "assistant" &&
      /最近在读什么|反复在想什么|觉得自己擅长什么|三个问题/.test(item.content),
  );
}

function hasStudentDirectionPrompt(previousMessages: CreationMessage[]) {
  return previousMessages.some(
    (item) =>
      item.role === "assistant" &&
      /大学生 AI 自救指南|先选一个最适合拍第一条的场景|小组汇报 PPT|实习简历|真实体验版|模板教程版|Remix/.test(item.content),
  );
}

function isStudentProbeAnswer(message: string, previousMessages: CreationMessage[]) {
  if (!hasStudentProbePrompt(previousMessages)) return false;
  return stripSkillPrefix(message).length >= 12;
}

function isStudentScenarioChoice(message: string, previousMessages: CreationMessage[]) {
  if (!hasStudentDirectionPrompt(previousMessages)) return false;
  return /PPT|ppt|汇报|简历|实习|课程|笔记|面试|选这个|第一个|第二个|第三个|真实体验|模板教程|教程版|\bA\b|\bB\b/i.test(stripSkillPrefix(message));
}

function pickStudentScenario(message: string) {
  const text = stripSkillPrefix(message);
  if (/简历|实习/i.test(text)) {
    return {
      key: "resume",
      title: "AI 实习简历",
      workspaceName: "AI 实习简历 · 对话生成脚本",
      hook: "你不是没有实习经历，你是还没把学生经历翻译成岗位语言。",
      angle: "用同龄人视角，把课程项目、社团经历和兼职拆成能写进简历的证据。",
      script: [
        "0-3 秒：你不是没有经历，而是不知道怎么把经历写成岗位语言。",
        "3-12 秒：我以前也觉得简历空白，后来发现课程项目、社团活动和兼职都可以先拆成证据。",
        "12-32 秒：第一步，把经历丢给 AI，让它只提取动作、结果和数字，不要编造。",
        "32-48 秒：第二步，把目标岗位 JD 贴进去，让 AI 帮你匹配关键词和 STAR 表达。",
        "48-60 秒：第三步，自己逐条核对真实性。想要我的简历 prompt，可以评论“简历”。",
      ].join("\n"),
      titles: ["简历空白？先让 AI 帮你翻译经历", "大学生没实习，也能这样整理简历", "别让 AI 编经历，让它帮你找证据"],
      privateScript: "我做了一版大学生简历修改视频，你帮我看前 3 秒会不会想继续看？尤其想知道会不会像在鼓励造假。",
    };
  }

  if (/课程|笔记/i.test(text)) {
    return {
      key: "course",
      title: "课程汇报神器",
      workspaceName: "课程汇报神器 · 对话生成脚本",
      hook: "课程汇报最难的不是资料太少，而是资料太多时不知道讲什么。",
      angle: "从学生真实课程压力切入，演示 AI 如何把资料堆整理成 5 分钟展示结构。",
      script: [
        "0-3 秒：课程汇报最崩溃的，是资料很多但不知道讲什么。",
        "3-12 秒：我会先让 AI 从资料里提炼一个主观点，而不是直接做 PPT。",
        "12-30 秒：然后让它拆成背景、证据、案例和一个结尾问题。",
        "30-48 秒：接着每一页只保留一句标题，讲稿另放，避免 PPT 变成论文复制粘贴。",
        "48-60 秒：最后我自己检查逻辑和引用。想要 5 分钟汇报模板，可以评论“汇报”。",
      ].join("\n"),
      titles: ["资料太多？用 AI 先找汇报主线", "课程汇报别先做 PPT，先做这一步", "大学生 5 分钟汇报模板，我这样整理"],
      privateScript: "我做了一个课程汇报视频，你帮我看它像不像真的学生会用的方法？",
    };
  }

  return {
    key: "ppt",
    title: "大学生 AI PPT",
    workspaceName: "小组汇报 PPT · 对话生成脚本",
    hook: "小组汇报最痛苦的不是做 PPT，而是不知道先整理什么。",
    angle: "用学生自己的小组作业场景，展示 AI 如何先整理思路，再辅助做 PPT。",
    script: [
      "0-3 秒：小组汇报最痛苦的不是做 PPT，而是不知道先整理什么。",
      "3-12 秒：以前我会直接打开 PPT，结果越做越乱。现在我先把课程要求丢给 AI。",
      "12-28 秒：第一步，让 AI 拆出老师真正要看的 3 个点：主题、证据、展示方式。",
      "28-44 秒：第二步，让它把每一页变成一句话标题，再补充我需要自己查证的资料。",
      "44-60 秒：第三步，生成讲稿和分工表，但内容一定自己改。想要 prompt，可以评论“PPT”。",
    ].join("\n"),
    titles: ["小组汇报别先做 PPT，先让 AI 拆任务", "大学生 AI PPT 自救：我用这 3 步不再乱做", "30 分钟做完汇报 PPT？关键不是套模板"],
    privateScript: "我做了第一条 AI 小组汇报视频，你帮我看看前 3 秒会不会想继续看？",
  };
}

function extractPromptLine(text: string, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = text.match(new RegExp(`${escaped}[:：]\\s*([^\\n]+)`));
  return match?.[1]?.trim() || "";
}

function isRemixLaunchMessage(message: string) {
  const text = stripSkillPrefix(message);
  return /灵感素材[:：]/.test(text) && /爆款信号 Agent[:：]/i.test(text) && /结构拆解 Agent[:：]/i.test(text);
}

function remixCoachOutput(message: string): CoachOutput | null {
  if (!isRemixLaunchMessage(message)) return null;
  const text = stripSkillPrefix(message);
  const title = extractPromptLine(text, "灵感素材") || "已选择的灵感素材";
  const viralSignal = extractPromptLine(text, "爆款信号 Agent");
  const structureBreakdown = extractPromptLine(text, "结构拆解 Agent");
  const personalRemix = extractPromptLine(text, "个人 Remix Agent");
  const riskNote = extractPromptLine(text, "风险提醒");

  return {
    reply: [
      `我收到了这条 Remix：「${title}」。`,
      "我先不会直接写完稿，因为这一步应该由你和我一起确认表达方式。素材拆解已经说明它有模板需求和学生场景，但你的第一条内容要选择一个明确版本。",
      "你更想拍哪一种？A. “我亲自试了一次”的真实体验版；B. “给同学一个可复制模板”的教程版。",
      "你选 A 或 B，我再把对话继续沉淀成结构化脚本文件。",
    ].join("\n\n"),
    stage: "remix_context_handoff",
    workspace: onboardingWorkspace({
      name: `${title.slice(0, 24)} · Remix 对话工作区`,
      creationGoal: "把灵感拆解 Agent 的 Remix 结果交给主 Hermes，通过继续对话确认学生创作者的表达版本。",
      coreIdea: [
        `灵感素材：${title}`,
        viralSignal ? `爆款信号：${viralSignal}` : "",
        structureBreakdown ? `结构拆解：${structureBreakdown}` : "",
        personalRemix ? `个人 Remix：${personalRemix}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      targetAudience: "普通大学生、准备实习或被课程汇报困扰的同龄人",
      contentAngle: "先不生成最终脚本；先确认用户要拍真实体验版还是模板教程版。",
      growthGoal: "验证学生场景内容是否能触发收藏、评论求模板和同学转发。",
      distributionCopy: {
        "Remix 来源": title,
        "爆款信号 Agent": viralSignal,
        "结构拆解 Agent": structureBreakdown,
        "个人 Remix Agent": personalRemix,
      },
      riskNote: riskNote || "不代写论文，不代做作业，不虚构实习经历；所有 AI 输出都需要用户本人核对。",
      reviewMetrics: ["收藏", "评论模板需求", "私信", "同学反馈"],
    }),
    memoryEvents: [
      {
        eventType: "project_signal",
        content: `用户从灵感素材「${title}」进入 Remix 对话，适合继续确认学生视角内容版本后再生成脚本。`,
        confidence: 0.82,
      },
    ],
  };
}

function onboardingCoachOutput(message: string, previousMessages: CreationMessage[]): CoachOutput | null {
  if (isSignupOnboarding(message, previousMessages)) {
    return {
      reply: [
        "欢迎！我是 Spark Co，你的创作伙伴。",
        "在开始之前，我该怎么称呼你？你现在主要在做什么，或者遇到的最大困难是什么？",
      ].join("\n\n"),
      stage: "onboarding_name_and_context",
      workspace: onboardingWorkspace(),
    };
  }

  if (isFirstStudentIdentityMessage(message, previousMessages)) {
    const name = extractPreferredName(message);
    const greeting = name ? `好的，${name}，我先把你作为学生创作者的初始信息放进工作区。` : "好的，我先把你作为学生创作者的初始信息放进工作区。";
    const current = stripSkillPrefix(message);

    return {
      reply: [
        greeting,
        "我不会现在就替你生成脚本。工作区会先从我们的聊天里长出来：我会记录你的身份、当前压力、表达方式和边界，再一起判断适合你的内容方向。",
        "你最近在读什么、看什么，或者反复在想什么？书、视频、播客、课程、实习信息都可以。",
        "有什么事情让你觉得“我想对这个做点什么”，但还没有真正开始？",
        "你觉得自己擅长什么？比如整理、表达、审美、做 PPT、观察同学痛点、把复杂工具讲简单。",
      ].join("\n\n"),
      stage: "student_context_probe",
      workspace: onboardingWorkspace({
        name: `${name || "学生"}的创作探索 · 对话工作区`,
        creationGoal: "通过学生与 Hermes 的聊天，先沉淀身份、困难、兴趣和表达偏好，再决定第一条内容。",
        coreIdea: `对话摘录：${current}`,
        targetAudience: "普通大学生、准备实习或被课程汇报困扰的同龄人",
        contentAngle: "暂不直接生成脚本；先把学生真实处境整理成可持续内容方向。",
        distributionCopy: {
          "对话来源": current,
          "Hermes 观察": "用户是学生身份，更适合从真实学习、汇报和求职场景出发，而不是装成专家。",
        },
        riskNote: "学生场景要避免论文代写、作业代做和虚构经历，只做学习整理与表达辅助。",
      }),
      memoryEvents: [
        {
          eventType: "profile_update",
          content: "用户以学生身份进行创作探索，适合从真实学习、课程汇报、实习求职等场景切入。",
          confidence: 0.75,
        },
      ],
    };
  }

  if (isEarlyOnboardingAnswer(message, previousMessages)) {
    const name = extractPreferredName(message);
    const greeting = name ? `好的，${name}！很高兴认识你。` : "好的，很高兴认识你。";
    const studentLine = isStudentContext(message)
      ? "我现在知道你是学生。接下来我不会丢给你一套问卷，而是先通过几个开放问题了解你怎么想、关心什么、有什么还没开始行动。"
      : "我先记住这个称呼。接下来我不会丢给你一套问卷，而是先通过几个开放问题了解你怎么想、关心什么、有什么还没开始行动。";

    return {
      reply: [
        greeting,
        studentLine,
        "你最近在读什么、看什么，或者反复在想什么？书、视频、播客、新闻，任何东西都可以。",
        "有什么事情让你觉得“我想对这个做点什么”，但还没有真正开始？",
        "你觉得自己擅长什么？不一定是学术的，也可以是表达、观察、整理、审美、社交、动手能力，任何你觉得自然的东西。",
        "不用长篇大论，简短回答就行。这三个问题会帮我开始看见你的模式，然后我会给你 1-2 个更具体的方向。",
      ].join("\n\n"),
      stage: "onboarding_context_probe",
      workspace: onboardingWorkspace({
        targetAudience: isStudentContext(message) ? "学生" : "",
        coreIdea: stripSkillPrefix(message),
      }),
    };
  }

  if (isStudentScenarioChoice(message, previousMessages)) {
    const sourceText = conversationText(previousMessages, message);
    const scenario = pickStudentScenario(sourceText);

    return {
      reply: [
        `好，我们不从空白页直接生成，而是把刚才聊天里的学生身份、表达风格和你选的「${scenario.title}」场景沉淀成第一个工作区文件。`,
        "这个文件现在包含：对话来源、内容方向、3 秒钩子、60 秒脚本、标题、首批反馈话术和复盘指标。你可以打开右侧工作区查看。",
        "我建议先拍一版很真实的“我刚试完”版本，不要把自己包装成 AI 专家。",
      ].join("\n\n"),
      stage: "script_generation",
      workspace: {
        name: scenario.workspaceName,
        creationGoal: "把学生与 Hermes 聊出来的方向，整理成第一条可拍摄的视频号脚本。",
        coreIdea: [
          "从对话沉淀出的方向：大学生 AI 自救指南。",
          "用户不是以专家身份教学，而是以普通学生视角分享刚试过、能照做的方法。",
          `本条场景：${scenario.title}。`,
        ].join("\n"),
        targetAudience: "被小组作业、课程汇报、实习求职压着走的普通大学生",
        contentAngle: scenario.angle,
        growthGoal: "先验证同龄人是否会收藏模板，并观察评论区是否出现“求 prompt / 求模板 / 能不能出下一版”。",
        threeSecondHook: scenario.hook,
        sixtySecondScript: scenario.script,
        titleOptions: scenario.titles,
        distributionCopy: {
          "对话来源": sourceText.slice(0, 500),
          "朋友圈": "我做了第一条学生 AI 自救视频，不教代写，只讲怎么整理思路。帮我看看前 3 秒能不能抓住你。",
          "同学群": scenario.privateScript,
        },
        privateDomainScript: scenario.privateScript,
        seriesTopics: ["AI 小组汇报 PPT", "AI 实习简历", "课程汇报神器", "AI 整理论文笔记", "AI 面试准备清单"],
        monetizationHook: "现阶段不急着商业化，先用 prompt 模板和评论互动验证需求。",
        riskNote: "不代写论文，不代做作业，不虚构实习经历；所有 AI 输出都要学生本人核对和修改。",
        reviewMetrics: ["3 秒留存", "收藏", "评论关键词", "私信模板需求", "同学反馈"],
      },
      memoryEvents: [
        {
          eventType: "project_signal",
          content: `用户选择从「${scenario.title}」切入“大学生 AI 自救指南”，偏好真实学生视角和可复制模板。`,
          confidence: 0.85,
          payload: { scenario: scenario.key },
        },
      ],
    };
  }

  if (isStudentProbeAnswer(message, previousMessages)) {
    const sourceText = conversationText(previousMessages, message);

    return {
      reply: [
        "我先把我们聊出来的东西整理一下，不急着写脚本。",
        "我看到一个更适合你的方向：**大学生 AI 自救指南**。你不需要扮演专家，而是站在同龄人位置，分享“我刚试过，普通学生也能照做”的方法。",
        "第一条建议从 3 个场景里选一个：1. 小组汇报 PPT；2. AI 实习简历；3. 课程汇报神器。",
        "你选一个，我再基于这个对话工作区整理第一条可拍脚本。",
      ].join("\n\n"),
      stage: "direction_discovery",
      workspace: onboardingWorkspace({
        name: "大学生 AI 自救指南 · 对话工作区",
        creationGoal: "从学生与 Hermes 的聊天中确认内容定位，再选择第一条可拍摄场景。",
        coreIdea: [
          "对话沉淀：",
          sourceText,
          "",
          "方向假设：大学生 AI 自救指南。",
          "定位不是 AI 专家，而是普通学生把 AI 用进课程、汇报和实习准备的真实记录。",
        ].join("\n"),
        targetAudience: "普通大学生、准备实习的同龄人、被小组作业和课程汇报困扰的人",
        contentAngle: "用第一人称试用口吻，把复杂 AI 工具拆成当天能照做的学生场景模板。",
        growthGoal: "验证同龄人是否会收藏模板、评论求 prompt、私信要下一版。",
        distributionCopy: {
          "对话来源": sourceText.slice(0, 500),
          "Hermes 判断": "学生身份本身就是信任来源，越真实越容易让同龄人共鸣。",
        },
        seriesTopics: ["小组汇报 PPT", "AI 实习简历", "课程汇报神器", "课堂笔记整理", "面试问题准备"],
        riskNote: "不做论文代写、不替代学习、不虚构经历；只帮助整理思路和表达。",
        reviewMetrics: ["收藏", "评论模板需求", "私信", "同学反馈"],
      }),
      memoryEvents: [
        {
          eventType: "interest_signal",
          content: "用户适合从“大学生 AI 自救指南”方向切入，强调同龄人视角、清单式表达和模板价值。",
          confidence: 0.82,
        },
      ],
    };
  }

  const remixOutput = remixCoachOutput(message);
  if (remixOutput) return remixOutput;

  return null;
}

function normalizeCoachOutput(parsed: Partial<CoachOutput> | null, fallback: CoachOutput): CoachOutput {
  const workspace = parsed?.workspace && typeof parsed.workspace === "object" ? parsed.workspace : {};
  const parsedStage = cleanString(parsed?.stage);
  const parsedWorkspace = parsed?.workspace && typeof parsed.workspace === "object" ? (parsed.workspace as Record<string, unknown>) : {};
  const hasParsedWorkspaceContent = Object.values(parsedWorkspace).some((value) =>
    Array.isArray(value) ? value.length > 0 : Boolean(cleanString(value)),
  );
  const effectiveFallback =
    parsedStage.startsWith("onboarding") && !hasParsedWorkspaceContent
      ? {
          reply: fallback.reply,
          stage: parsedStage,
          workspace: onboardingWorkspace({
            name: "Spark Co 入门探索",
            coreIdea: "用户正在完成创作伙伴的初始了解。",
          }),
        }
      : fallback;
  const distribution =
    workspace.distributionCopy && typeof workspace.distributionCopy === "object" && !Array.isArray(workspace.distributionCopy)
      ? (workspace.distributionCopy as Record<string, string>)
      : effectiveFallback.workspace.distributionCopy;

  return {
    reply: cleanString(parsed?.reply) || effectiveFallback.reply,
    stage: parsedStage || effectiveFallback.stage,
    workspace: {
      name: cleanString(workspace.name) || effectiveFallback.workspace.name,
      creationGoal: cleanString(workspace.creationGoal) || effectiveFallback.workspace.creationGoal,
      coreIdea: cleanString(workspace.coreIdea) || effectiveFallback.workspace.coreIdea,
      targetAudience: cleanString(workspace.targetAudience) || effectiveFallback.workspace.targetAudience,
      contentAngle: cleanString(workspace.contentAngle) || effectiveFallback.workspace.contentAngle,
      growthGoal: cleanString(workspace.growthGoal) || effectiveFallback.workspace.growthGoal,
      threeSecondHook: cleanString(workspace.threeSecondHook) || effectiveFallback.workspace.threeSecondHook,
      sixtySecondScript: cleanString(workspace.sixtySecondScript) || effectiveFallback.workspace.sixtySecondScript,
      titleOptions: asStringArray(workspace.titleOptions).length
        ? asStringArray(workspace.titleOptions)
        : effectiveFallback.workspace.titleOptions,
      distributionCopy: distribution,
      privateDomainScript: cleanString(workspace.privateDomainScript) || effectiveFallback.workspace.privateDomainScript,
      seriesTopics: asStringArray(workspace.seriesTopics).length
        ? asStringArray(workspace.seriesTopics)
        : effectiveFallback.workspace.seriesTopics,
      monetizationHook: cleanString(workspace.monetizationHook) || effectiveFallback.workspace.monetizationHook,
      riskNote: cleanString(workspace.riskNote) || effectiveFallback.workspace.riskNote,
      reviewMetrics: asStringArray(workspace.reviewMetrics).length
        ? asStringArray(workspace.reviewMetrics)
        : effectiveFallback.workspace.reviewMetrics,
    },
    memoryEvents: normalizeMemoryEvents(parsed?.memoryEvents),
  };
}

function toWorkspaceBlock(workspace: Workspace | null, extras?: Partial<WorkspaceBlock>): WorkspaceBlock {
  return {
    id: workspace?.id ?? null,
    name: extras?.name || workspace?.name || "当前工作区",
    creationGoal: extras?.creationGoal || workspace?.creation_goal || "",
    coreIdea: extras?.coreIdea || workspace?.core_idea || "",
    targetAudience: extras?.targetAudience || workspace?.target_audience || "",
    contentAngle: extras?.contentAngle || workspace?.content_angle || "",
    growthGoal: extras?.growthGoal || "",
    threeSecondHook: extras?.threeSecondHook || workspace?.three_second_hook || "",
    sixtySecondScript: extras?.sixtySecondScript || workspace?.sixty_second_script || "",
    titleOptions: extras?.titleOptions || (Array.isArray(workspace?.title_options) ? (workspace.title_options as string[]) : []),
    distributionCopy:
      extras?.distributionCopy ||
      (workspace?.distribution_copy && typeof workspace.distribution_copy === "object" && !Array.isArray(workspace.distribution_copy)
        ? (workspace.distribution_copy as Record<string, string>)
        : {}),
    privateDomainScript: extras?.privateDomainScript || workspace?.private_domain_script || "",
    seriesTopics: extras?.seriesTopics || (Array.isArray(workspace?.series_topics) ? (workspace.series_topics as string[]) : []),
    monetizationHook: extras?.monetizationHook || "",
    riskNote: extras?.riskNote || "",
    reviewMetrics: extras?.reviewMetrics || (Array.isArray(workspace?.review_metrics) ? (workspace.review_metrics as string[]) : []),
  };
}

async function ensureSession(input: CreationChatInput) {
  const supabase = getClient();
  if (input.sessionId) {
    const { data, error } = await supabase
      .from("creation_sessions")
      .select("*")
      .eq("user_id", DEFAULT_USER_ID)
      .eq("id", input.sessionId)
      .single();
    if (error) throw error;
    return data as CreationSession;
  }

  const { data, error } = await supabase
    .from("creation_sessions")
    .insert({
      user_id: DEFAULT_USER_ID,
      title: input.message.slice(0, 80) || "新建创作",
      source: input.libraryItemIds?.length ? "library_item" : input.collectedItemIds?.length ? "collected_item" : "direct_input",
      current_stage: "idea_discovery",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as CreationSession;
}

async function attachReferences(sessionId: string, input: CreationChatInput) {
  const supabase = getClient();
  const libraryIds = Array.from(new Set(input.libraryItemIds ?? [])).filter(Boolean);
  const collectedIds = Array.from(new Set(input.collectedItemIds ?? [])).filter(Boolean);

  if (libraryIds.length) {
    await supabase.from("creation_session_library_items").upsert(
      libraryIds.map((library_item_id) => ({ session_id: sessionId, library_item_id })),
      { onConflict: "session_id,library_item_id" },
    );
  }

  if (collectedIds.length) {
    await supabase.from("creation_session_collected_items").upsert(
      collectedIds.map((collected_item_id) => ({ session_id: sessionId, collected_item_id })),
      { onConflict: "session_id,collected_item_id" },
    );
  }
}

async function loadSessionContext(sessionId: string, input: CreationChatInput) {
  const supabase = getClient();
  const libraryIds = Array.from(new Set(input.libraryItemIds ?? [])).filter(Boolean);
  const collectedIds = Array.from(new Set(input.collectedItemIds ?? [])).filter(Boolean);

  const [{ data: libraryRelations }, { data: collectedRelations }] = await Promise.all([
    supabase.from("creation_session_library_items").select("library_item_id").eq("session_id", sessionId),
    supabase.from("creation_session_collected_items").select("collected_item_id").eq("session_id", sessionId),
  ]);

  const allLibraryIds = Array.from(
    new Set([...(libraryRelations ?? []).map((item: any) => item.library_item_id), ...libraryIds]),
  ).filter(Boolean);
  const allCollectedIds = Array.from(
    new Set([...(collectedRelations ?? []).map((item: any) => item.collected_item_id), ...collectedIds]),
  ).filter(Boolean);

  const [{ data: libraries }, { data: collected }, { data: reviews }, { data: messages }, { data: memoryEvents }, { data: workspace }] = await Promise.all([
    allLibraryIds.length
      ? supabase.from("library_items").select("*").eq("user_id", DEFAULT_USER_ID).in("id", allLibraryIds)
      : supabase.from("library_items").select("*").eq("user_id", DEFAULT_USER_ID).order("updated_at", { ascending: false }).limit(30),
    allCollectedIds.length
      ? supabase.from("collected_items").select("*").eq("user_id", DEFAULT_USER_ID).in("id", allCollectedIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from("review_records")
      .select("*")
      .eq("user_id", DEFAULT_USER_ID)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("creation_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true })
      .limit(12),
    supabase
      .from("memory_events")
      .select("*")
      .eq("user_id", DEFAULT_USER_ID)
      .in("status", ["pending", "accepted", "applied"])
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("workspaces")
      .select("*")
      .eq("user_id", DEFAULT_USER_ID)
      .eq("creation_session_id", sessionId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    libraries: pickRelatedLibraryItems((libraries ?? []) as LibraryItem[], stripSkillPrefix(input.message)),
    collected: (collected ?? []) as CollectedItem[],
    reviews: (reviews ?? []) as ReviewRecord[],
    messages: (messages ?? []) as CreationMessage[],
    memoryEvents: (memoryEvents ?? []) as MemoryEvent[],
    workspace: (workspace ?? null) as Workspace | null,
  };
}

function buildMemoryContext(profile: Record<string, string>, context: Awaited<ReturnType<typeof loadSessionContext>>) {
  return [
    "用户画像摘要：",
    profileLine(profile) || "暂无完整档案。",
    "",
    "当前工作区摘要：",
    workspaceLine(context.workspace) || "当前会话还没有工作区。",
    "",
    "相关图书馆记忆（最多 5 条）：",
    libraryLine(context.libraries) || "暂无相关素材。",
    "",
    "最近复盘洞察：",
    reviewLine(context.reviews) || "暂无复盘。",
    "",
    "关键长期记忆/待确认记忆：",
    memoryEventsLine(context.memoryEvents) || "暂无关键记忆。",
  ].join("\n");
}

async function upsertWorkspace(session: CreationSession, output: CoachOutput) {
  const supabase = getClient();
  const payload = {
    user_id: DEFAULT_USER_ID,
    name: output.workspace.name || session.title,
    creation_session_id: session.id,
    creation_goal: output.workspace.creationGoal || "",
    core_idea: output.workspace.coreIdea || "",
    target_audience: output.workspace.targetAudience || "",
    content_angle: output.workspace.contentAngle || "",
    three_second_hook: output.workspace.threeSecondHook || "",
    sixty_second_script: output.workspace.sixtySecondScript || "",
    title_options: output.workspace.titleOptions ?? [],
    distribution_copy: {
      ...(output.workspace.distributionCopy ?? {}),
      growth_goal: output.workspace.growthGoal ?? "",
      monetization_hook: output.workspace.monetizationHook ?? "",
      risk_note: output.workspace.riskNote ?? "",
    },
    private_domain_script: output.workspace.privateDomainScript || "",
    series_topics: output.workspace.seriesTopics ?? [],
    review_metrics: output.workspace.reviewMetrics ?? [],
    status: "draft",
  };

  const request = session.workspace_id
    ? supabase.from("workspaces").update(payload).eq("id", session.workspace_id).select("*").single()
    : supabase.from("workspaces").insert(payload).select("*").single();

  const { data: workspace, error } = await request;
  if (error) throw error;

  if (!session.workspace_id) {
    await supabase.from("creation_sessions").update({ workspace_id: workspace.id }).eq("id", session.id);
  }

  return workspace as Workspace;
}

async function saveMemoryEvents(session: CreationSession, output: CoachOutput) {
  const events = normalizeMemoryEvents(output.memoryEvents);
  if (!events.length) return [];

  const { data, error } = await getClient()
    .from("memory_events")
    .insert(
      events.map((event) => ({
        user_id: DEFAULT_USER_ID,
        event_type: event.eventType,
        source_type: "chat",
        source_id: session.id,
        content: event.content,
        structured_payload: event.payload ?? {},
        confidence: event.confidence ?? 0.7,
        status: "pending",
      })),
    )
    .select("*");

  if (error) throw error;
  return (data ?? []) as MemoryEvent[];
}

export async function sendCreationMessage(input: CreationChatInput) {
  const message = cleanString(input.message);
  if (!message) throw new Error("Message is required.");

  const supabase = getClient();
  const session = await ensureSession(input);
  await attachReferences(session.id, input);
  const profile = (await getOrCreateDefaultProfile()) as Record<string, string>;
  const context = await loadSessionContext(session.id, input);

  await supabase.from("creation_messages").insert({
    session_id: session.id,
    role: "user",
    content: message,
  });

  const fallback = fallbackCoachOutput(message, profile, context.libraries);
  const onboardingOutput = onboardingCoachOutput(message, context.messages);
  const provider = onboardingOutput ? null : getAiProvider();
  const expertInstruction = expertInstructionLine(input.expertIds);
  const memoryContext = buildMemoryContext(profile, context);
  const aiResult = onboardingOutput
    ? {
        provider: "hermes",
        model: "onboarding",
        mode: "mock" as const,
        text: JSON.stringify(onboardingOutput),
      }
    : await provider!.generateText({
        temperature: 0.45,
        messages: [
          {
            role: "system",
            content: [
              "你是 Hermes，Spark Co 的主创作伙伴。你的气质参考 Eden：温暖、好奇、轻量，但要比普通写作助手更像一个会一起推进项目的 creative partner。",
              "第一阶段：了解用户。不要问一堆问卷式问题，而是在真实对话中自然发现：用户关心什么、怎么思考、表达声音/幽默感/价值观是什么、有什么坚持和放弃的模式、什么时候最有能量。把这些视为“用户怎么思考和工作”的动态笔记，后续回答要持续引用和更新这些理解。",
              "第二阶段：找到方向。观察用户一直在想但没有行动的事、用户强项、声音和观点里的独特性，以及当前阶段什么项目既能学到东西，又能建立作品集、影响力或真实成果。只提出 1-2 个具体方向，并说明“基于你的思维方式和兴趣，我建议这个，原因是...”，不要散弹式列很多选项。",
              "第三阶段：从聊天到计划。当用户愿意尝试某个方向时，立即进入执行：建立工作区结构、整理笔记/大纲/资料/参考，形成一个可视化 Canvas 式工作空间，并马上推进第一步。不要只说“你可以开始了”，而要带用户现在就做。",
              "核心工作模式：先建立称呼和上下文，再把模糊处境收敛成具体任务；信息不足时追问，不急着给完整方案；一旦用户给出明确目标，就主动推进到可保存的工作区内容块。",
              "工作区原则：工作区不是一键生成的文档，而是从你和用户的聊天中沉淀出来的文件。workspace.coreIdea 必须保留关键对话摘录或对话来源，workspace.contentAngle 要说明这是如何从用户身份、困难、兴趣和素材里推导出来的。",
              "Onboarding 格式：如果用户刚注册或只给出姓名/身份，用短句欢迎，确认称呼，然后问“现在主要在做什么/遇到的最大困难是什么”。如果用户只说自己是学生，继续用 3 个开放问题了解：最近读/看/想什么；什么事让他想做点什么但还没行动；他觉得自己擅长什么。告诉用户简短回答即可。",
              "创作阶段要求：1) 先提出关键判断问题，不要一上来替用户下最终结论；2) 必须结合创作者档案、引用素材、图书馆素材和复盘结论；3) 回复要具体、可拍摄、可保存；4) 回复口吻可以自然，但输出必须是 JSON，不要 markdown。",
              "记忆管理要求：你可以提出 memoryEvents，用来记录值得长期记住的用户画像、兴趣信号、偏好、项目方向、复盘洞察。只记录稳定、有复用价值的信息，不记录临时任务进度。memoryEvents 只是建议，系统会先保存为 pending。",
              expertInstruction,
              "JSON 字段：reply, stage, workspace, memoryEvents。workspace 字段：name, creationGoal, coreIdea, targetAudience, contentAngle, growthGoal, threeSecondHook, sixtySecondScript, titleOptions, distributionCopy, privateDomainScript, seriesTopics, monetizationHook, riskNote, reviewMetrics。memoryEvents 是数组，字段：eventType, content, confidence, payload。eventType 只能是 profile_update, interest_signal, library_memory, workspace_update, review_insight, preference, project_signal。",
            ].filter(Boolean).join("\n"),
          },
          ...context.messages.map((item) => ({
            role: item.role as "user" | "assistant" | "system",
            content: item.content,
          })),
          {
            role: "user",
            content: [
              "Spark Co 记忆上下文：",
              memoryContext,
              "",
              "引用的采集结果：",
              collectedLine(context.collected) || "暂无。",
              "",
              "用户这次说：",
              stripSkillPrefix(message),
            ].join("\n"),
          },
        ],
      });

  const parsed = onboardingOutput ?? (aiResult.mode === "api" ? parseJson(aiResult.text) : null);
  const output = onboardingOutput
    ? normalizeCoachOutput(onboardingOutput, onboardingOutput)
    : normalizeCoachOutput(parsed, fallback);
  const workspace = await upsertWorkspace(session, output);
  const memoryEvents = await saveMemoryEvents(session, output);

  await supabase.from("creation_messages").insert({
    session_id: session.id,
    role: "assistant",
    content: output.reply,
    structured_blocks: {
      provider: aiResult.provider,
      mode: aiResult.mode,
      stage: output.stage,
      expertIds: input.expertIds ?? [],
      workspace: output.workspace,
      memoryEvents: memoryEvents.map((event) => ({
        id: event.id,
        eventType: event.event_type,
        content: event.content,
        confidence: event.confidence,
        status: event.status,
      })),
    },
  });

  return {
    sessionId: session.id,
    reply: output.reply,
    stage: output.stage,
    workspace: toWorkspaceBlock(workspace, output.workspace),
    memoryEvents: memoryEvents.map((event) => ({
      id: event.id,
      eventType: event.event_type,
      content: event.content,
      confidence: event.confidence,
      status: event.status,
    })),
    expertIds: input.expertIds ?? [],
    ai: {
      provider: aiResult.provider,
      model: aiResult.model,
      mode: aiResult.mode,
    },
  };
}
