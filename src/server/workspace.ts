import { DEFAULT_USER_ID } from "./db/schema";
import type { LibraryItem, Workspace } from "./db";
import { getSupabaseAdminClient } from "./supabase";

export type WorkspaceView = {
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
  status: string;
  updatedAt: string | null;
};

function getClient() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase as any;
}

function cleanString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => cleanString(item)).filter(Boolean).slice(0, 20);
}

function asStringRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => [key, cleanString(entry)])
      .filter(([, entry]) => entry),
  );
}

export function toWorkspaceView(workspace: Workspace): WorkspaceView {
  const distributionCopy = asStringRecord(workspace.distribution_copy);

  return {
    id: workspace.id,
    name: workspace.name,
    creationGoal: workspace.creation_goal,
    coreIdea: workspace.core_idea,
    targetAudience: workspace.target_audience,
    contentAngle: workspace.content_angle,
    growthGoal: distributionCopy.growth_goal ?? "",
    threeSecondHook: workspace.three_second_hook,
    sixtySecondScript: workspace.sixty_second_script,
    titleOptions: asStringArray(workspace.title_options),
    distributionCopy,
    privateDomainScript: workspace.private_domain_script,
    seriesTopics: asStringArray(workspace.series_topics),
    monetizationHook: distributionCopy.monetization_hook ?? "",
    riskNote: distributionCopy.risk_note ?? "",
    reviewMetrics: asStringArray(workspace.review_metrics),
    status: workspace.status,
    updatedAt: workspace.updated_at,
  };
}

export async function getCurrentWorkspace() {
  const { data, error } = await getClient()
    .from("workspaces")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ? toWorkspaceView(data as Workspace) : null;
}

export async function saveCurrentWorkspace(input: Record<string, unknown>) {
  const id = cleanString(input.id) || null;
  const distributionCopy = {
    ...asStringRecord(input.distributionCopy),
    growth_goal: cleanString(input.growthGoal),
    monetization_hook: cleanString(input.monetizationHook),
    risk_note: cleanString(input.riskNote),
  };

  const payload = {
    user_id: DEFAULT_USER_ID,
    name: cleanString(input.name) || "当前内容工作区",
    referenced_materials: Array.isArray(input.referencedMaterials) ? input.referencedMaterials : [],
    creation_goal: cleanString(input.creationGoal),
    core_idea: cleanString(input.coreIdea),
    target_audience: cleanString(input.targetAudience),
    content_angle: cleanString(input.contentAngle),
    three_second_hook: cleanString(input.threeSecondHook),
    sixty_second_script: cleanString(input.sixtySecondScript),
    title_options: asStringArray(input.titleOptions),
    distribution_copy: distributionCopy,
    private_domain_script: cleanString(input.privateDomainScript),
    series_topics: asStringArray(input.seriesTopics),
    review_metrics: asStringArray(input.reviewMetrics),
    status: "saved",
  };

  const request = id
    ? getClient().from("workspaces").update(payload).eq("user_id", DEFAULT_USER_ID).eq("id", id).select("*").single()
    : getClient().from("workspaces").insert(payload).select("*").single();

  const { data, error } = await request;
  if (error) throw error;
  return toWorkspaceView(data as Workspace);
}

function workspaceToMarkdown(workspace: WorkspaceView) {
  return [
    `# ${workspace.name}`,
    "",
    "## 当前 idea",
    workspace.coreIdea,
    "",
    "## 创作目标",
    workspace.creationGoal,
    "",
    "## 内容角度",
    workspace.contentAngle,
    "",
    workspace.growthGoal ? `## 增长目标\n${workspace.growthGoal}` : "",
    workspace.threeSecondHook ? `## 3 秒钩子\n${workspace.threeSecondHook}` : "",
    workspace.sixtySecondScript ? `## 60 秒脚本\n${workspace.sixtySecondScript}` : "",
    workspace.titleOptions.length ? `## 标题备选\n${workspace.titleOptions.map((title) => `- ${title}`).join("\n")}` : "",
    Object.keys(workspace.distributionCopy).length
      ? `## 分发文案\n${Object.entries(workspace.distributionCopy)
          .filter(([key]) => !["growth_goal", "monetization_hook", "risk_note"].includes(key))
          .map(([key, value]) => `- ${key}: ${value}`)
          .join("\n")}`
      : "",
    workspace.privateDomainScript ? `## 私域话术\n${workspace.privateDomainScript}` : "",
    workspace.seriesTopics.length ? `## 系列选题\n${workspace.seriesTopics.map((topic) => `- ${topic}`).join("\n")}` : "",
    workspace.monetizationHook ? `## 商业化伏笔\n${workspace.monetizationHook}` : "",
    workspace.riskNote ? `## 风险提醒\n${workspace.riskNote}` : "",
    workspace.reviewMetrics.length ? `## 待复盘指标\n${workspace.reviewMetrics.map((metric) => `- ${metric}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function saveWorkspaceToLibrary(workspaceId: string) {
  const { data: workspace, error: workspaceError } = await getClient()
    .from("workspaces")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", workspaceId)
    .single();

  if (workspaceError) throw workspaceError;

  const view = toWorkspaceView(workspace as Workspace);
  const payload = {
    user_id: DEFAULT_USER_ID,
    item_type: "script_draft",
    title: view.name || "当前工作区",
    source: "当前工作区",
    niche: "内容创作",
    tags: ["当前工作区", "脚本草稿", "Idea Coach"],
    summary: view.creationGoal || view.coreIdea || "从当前工作区保存的内容资产。",
    raw_content: workspaceToMarkdown(view),
    user_note: "从当前工作区保存，可继续在图书馆复用或进入下一次创作。",
    related_workspace_id: view.id,
  };

  const { data, error } = await getClient().from("library_items").insert(payload).select("*").single();
  if (error) throw error;
  return data as LibraryItem;
}

type StudentWorkspaceFile = {
  title: string;
  folder: string;
  itemType: "script_draft" | "user_note";
  summary: string;
  body: string;
  extraTags?: string[];
};

function formatList(items: string[]) {
  return items.length ? items.map((item) => `- ${item}`).join("\n") : "- 待补充";
}

function firstTitle(workspace: WorkspaceView) {
  return workspace.titleOptions[0] || "大学生 AI 自救：第一条视频脚本";
}

function buildStudentWorkspaceFiles(workspace: WorkspaceView): StudentWorkspaceFile[] {
  const topic = workspace.name || "大学生 AI 自救指南";
  const hook = workspace.threeSecondHook || "小组汇报最痛苦的不是做 PPT，而是不知道先整理什么。";
  const script =
    workspace.sixtySecondScript ||
    [
      "0-3 秒：用一个学生真实痛点开场。",
      "3-15 秒：讲清楚你为什么会卡住。",
      "15-45 秒：给出 3 个可以照做的步骤。",
      "45-60 秒：给一个模板/评论关键词，让观众能继续行动。",
    ].join("\n");
  const seriesTopics = workspace.seriesTopics.length
    ? workspace.seriesTopics
    : ["AI 小组汇报 PPT", "AI 实习简历", "课程汇报神器", "AI 学习整理流程", "每周投喂系统"];
  const source = workspace.coreIdea || "用户是大三学生，准备找实习，也想做视频号。她适合用普通学生视角分享 AI 自救方法。";
  const risk = workspace.riskNote || "不代写论文，不代做作业，不虚构实习经历；所有 AI 输出都需要本人核对。";

  return [
    {
      title: "✅ 今日可做：写出第1条视频脚本（20分钟版）",
      folder: "🎥 视频号作品集",
      itemType: "script_draft",
      summary: "把当前对话里的第一条选题整理成 20 分钟可执行写作清单。",
      body: [
        "# ✅ 今日可做：写出第1条视频脚本（20分钟版）",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / 🎥 视频号作品集",
        "",
        "## 对话来源",
        source,
        "",
        "## 20分钟写作清单（照做就行）",
        "1. 选一个主题：学习整理 / 汇报准备 / 求职实习 / 时间管理",
        `- 当前建议主题：${topic}`,
        "",
        "2. 写30秒钩子（只写 1 个关键句 + 1 个承诺）",
        `- 关键句：${hook}`,
        "- 承诺：给普通学生一个今天就能照做的 AI 模板",
        "",
        "3. 给出 1 个示例模板（让观众能直接用）",
        "- 模板标题：学生场景 AI 自救模板",
        "- 输入字段：课程/岗位/资料 + 目标 + 当前卡点",
        "- 输出字段：步骤清单 + 可复制提示词 + 下一步动作",
        "",
        "4. 正文用“痛点→过程→模板→行动”拼起来（不超过 6 段）",
        script,
        "",
        "5. 结尾 CTA",
        "- 评论区：把你的输入发我，或评论关键词领取模板",
        "- 下期：我用你的输入做示例",
      ].join("\n"),
    },
    {
      title: "🎬 视频号栏目结构（草案）",
      folder: "🎥 视频号作品集",
      itemType: "user_note",
      summary: "大学生 AI 自救指南的视频号栏目结构。",
      body: [
        "# 🎬 视频号栏目结构（草案）",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / 🎥 视频号作品集",
        "",
        "## 栏目目标",
        "- 让大学生用 AI：学习整理、汇报准备、实习求职、时间管理",
        "- 每期给“可直接照做”的模板与行动清单",
        "",
        "## 3个固定栏目想法",
        "1. 学习整理：把课程/阅读变成可复习输出",
        "2. 汇报准备：从资料到提纲到演讲稿",
        "3. 求职实习&面试：信息提取→匹配→改稿→复盘（不作弊）",
        "4. 时间管理：每周投喂系统（任务→产出→回顾）",
        "",
        "## 每期标准结构（痛点→过程→模板→行动）",
        "- 开头痛点：用一句话点燃“我为什么学不会/准备不充分”",
        "- 过程演示：给 3 步“怎么做”",
        "- 模板交付：提供可复制的模板",
        "- 行动收口：1个小任务 + 截止时间",
        "",
        "## 从当前工作区延展的系列选题",
        formatList(seriesTopics),
      ].join("\n"),
    },
    {
      title: "🧰 提示词库（先给我这5类）",
      folder: "🧰 AI提示词与模板",
      itemType: "user_note",
      summary: "大学生 AI 自救指南的基础提示词分类。",
      body: [
        "# 🧰 提示词库（先给我这5类）",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / 🧰 AI提示词与模板",
        "",
        "## 这5类先够用",
        "1. 课程/汇报提纲",
        "- 输入：课程名+你要讲的角度+时长",
        "- 输出：3层提纲（标题-要点-例子）+讲稿开头/结尾",
        "",
        "2. 笔记总结",
        "- 输入：原文/截图要点+你的目标（期末/复试/考试）",
        "- 输出：核心概念+易错点+复习触发器",
        "",
        "3. 面试问答",
        "- 输入：岗位JD+你的经历证据",
        "- 输出：问题清单+追问脚本+STAR组织模板",
        "",
        "4. 简历优化",
        "- 输入：简历文本+目标岗位+你最想强调的2项",
        "- 输出：改写版本+关键词自然嵌入建议+1页/2页适配",
        "",
        "5. 时间计划",
        "- 输入：截止日+每周可用时间+优先级",
        "- 输出：周计划+每日任务拆解+复盘改进点",
      ].join("\n"),
    },
    {
      title: "⏱️ 时间管理：每周投喂系统",
      folder: "⏱️ 时间管理",
      itemType: "user_note",
      summary: "学生创作者的每周任务投喂和复盘系统。",
      body: [
        "# ⏱️ 时间管理：每周投喂系统",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / ⏱️ 时间管理",
        "",
        "## 每周投喂系统（5步）",
        "1. 周一：盘点投入（10分钟）",
        "- 本周要交付/要投递的截止日",
        "- 本周必须学的 1 件事",
        "- 本周必须做的 1 个输出",
        "",
        "2. 周二-周三：学习块（每晚 40-60 分钟）",
        "- 每个块只做一个目标（收集→理解→整理）",
        "- 把学习整理成可复用输出",
        "",
        "3. 周四：汇报准备/求职实战（1个主任务）",
        "- 汇报：提纲→讲稿→练习",
        "- 求职：岗位提取→匹配点→改稿",
        "",
        "4. 周五：输出发布（小步快跑）",
        "- 产出至少 1 条：脚本/提纲/一页纸/面试稿",
        "",
        "5. 周末：复盘与下一周触发器（20分钟）",
        "- 这周最有效的动作是什么？",
        "- 下周要砍掉的是什么？",
        "- 给自己写触发条件",
      ].join("\n"),
    },
    {
      title: "🧑‍💼 实习求职：AI怎么用（不作弊版）",
      folder: "🧑‍💼 实习求职",
      itemType: "user_note",
      summary: "大学生求职场景下 AI 的安全使用边界和操作清单。",
      body: [
        "# 🧑‍💼 实习求职：AI怎么用（不作弊版）",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / 🧑‍💼 实习求职",
        "",
        "## 使用原则（先守住边界）",
        "- 不把 AI 当答案机：你负责真实经历与表达",
        "- AI 只做：提取信息 / 结构化 / 改写润色 / 给训练题",
        `- 当前边界：${risk}`,
        "",
        "## Checklist",
        "1. 岗位信息提取（从 JD 变成可匹配清单）",
        "- 核心职责：",
        "- 必要技能：",
        "- 加分项：",
        "- 量化指标（如有）：",
        "",
        "2. 匹配点（把“我的经历”对齐到“岗位需求”）",
        "- 我最相关的 3 段经历：",
        "- 对应岗位技能：",
        "- 我能量化的结果：",
        "",
        "3. 改简历（用结构让 HR 看懂）",
        "- 每段经历：背景→动作→结果（STAR）",
        "- 关键词自然嵌入（不堆砌）",
        "",
        "4. 准备面试/自我介绍",
        "- 自我介绍：30秒/60秒/90秒版本",
        "- 常见追问：为什么你做这个/怎么学会的/怎么处理失败",
        "",
        "5. 复盘",
        "- 高频薄弱点：",
        "- 下次要改的表达/证据：",
      ].join("\n"),
    },
    {
      title: "🔗 求职：投简历SOP与模板（引用）",
      folder: "🎯 求职：投简历",
      itemType: "user_note",
      summary: "投简历前的 SOP 和引用卡。",
      body: [
        "# 🔗 求职：投简历SOP与模板（引用）",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / 🎯 求职：投简历",
        "",
        "## 现有 SOP（不要重复造轮子）",
        "1. 投简历SOP（大学生版）",
        "2. 岗位匹配模板",
        "",
        "## 这张“引用卡”怎么用",
        "你每次投递前：先用岗位匹配模板抽取匹配点，再按投简历SOP执行投递流程。",
        "",
        "## 输出物（每次投递至少拿到）",
        "- 1段岗位匹配理由（可直接贴到简历/自我介绍）",
        "- 1版简历改写方向（你要改哪些句子/证据）",
        "- 复盘 3 行：赢点 / 卡点 / 下次要改的表达",
      ].join("\n"),
    },
    {
      title: "🧠 AI学习整理流程（3步）",
      folder: "🧠 学习整理方法",
      itemType: "user_note",
      summary: "把原始课程/阅读素材整理成可复习资产的 3 步流程。",
      body: [
        "# 🧠 AI学习整理流程（3步）",
        "日期：2026-05-06",
        "归档：大学生 AI 自救指南 / 🧠 学习整理方法",
        "",
        "## 第1步：输入（把原始素材喂给 AI）",
        "- 课程/文章标题：",
        "- 主题关键词（3-8个）：",
        "- 原文/笔记摘录（可分段）：",
        "- 你的目标（会/能/做什么）：",
        "- 你的难点（你在哪卡住）：",
        "",
        "## 第2步：整理（让 AI 变成结构化学习助手）",
        "- 核心结论（3条以内）：",
        "- 关键概念（表格：概念-解释-例子）：",
        "- 常见误区（2条）：",
        "- 适用场景（何时用）：",
        "- 学习路径（下一步怎么学）：",
        "",
        "## 第3步：输出（把它变成可复习资产）",
        "- 一页纸速记（要点+图示描述）",
        "- 问答卡片（Q/A，至少5组）",
        "- 可复用模板",
        "- 下一次复习触发器",
      ].join("\n"),
    },
  ];
}

async function upsertWorkspaceFile(workspace: WorkspaceView, file: StudentWorkspaceFile) {
  const supabase = getClient();
  const tags = Array.from(
    new Set(["大学生 AI 自救指南", file.folder, "工作区文件", ...(file.extraTags ?? [])]),
  );
  const payload = {
    user_id: DEFAULT_USER_ID,
    item_type: file.itemType,
    title: file.title,
    source: "Hermes 对话工作区",
    niche: file.folder,
    tags,
    summary: file.summary,
    raw_content: file.body,
    user_note: "由学生与 Hermes 的对话自动沉淀，可继续作为创作资产复用。",
    related_workspace_id: workspace.id,
  };

  const { data: existing, error: existingError } = await supabase
    .from("library_items")
    .select("id")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("related_workspace_id", workspace.id)
    .eq("title", file.title)
    .maybeSingle();

  if (existingError) throw existingError;

  const request = existing
    ? supabase.from("library_items").update(payload).eq("id", existing.id).select("*").single()
    : supabase.from("library_items").insert(payload).select("*").single();

  const { data, error } = await request;
  if (error) throw error;
  return data as LibraryItem;
}

export async function generateStudentWorkspaceFiles(workspaceId: string) {
  const { data: workspace, error: workspaceError } = await getClient()
    .from("workspaces")
    .select("*")
    .eq("user_id", DEFAULT_USER_ID)
    .eq("id", workspaceId)
    .single();

  if (workspaceError) throw workspaceError;
  const view = toWorkspaceView(workspace as Workspace);
  const files = buildStudentWorkspaceFiles(view);
  const items = await Promise.all(files.map((file) => upsertWorkspaceFile(view, file)));
  return items;
}
