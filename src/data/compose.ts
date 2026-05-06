export const templatePrompts: Record<string, string> = {
  爆款脚本: "帮我写一条短视频爆款脚本，主题是：AI 如何帮普通人提高工作效率。",
  热门拆解: "帮我拆解一个热门视频的结构，并给我 3 个可复刻角度。",
  直播话术: "帮我生成一段直播开场话术，目标是提升停留和互动。",
  改写文案: "把这段文案改成更适合短视频口播、更有转发欲的版本。",
};

export const scriptCandidates = [
  {
    name: "方案 A",
    title: "揭秘式开头",
    copy: "直接展示反常识结论，营造“我在教你独门秘籍”的氛围。",
  },
  {
    name: "方案 B",
    title: "情景剧开头",
    copy: "模拟用户痛点对话，用第一视角增强代入感。",
  },
  {
    name: "方案 C",
    title: "清单式开头",
    copy: "先抛出 3 个常见误区，再逐条给出可执行修正。",
  },
];

export type AgentCatalogItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  metricA: string;
  metricB: string;
  rating: string;
  role: string;
  tag: string;
  capabilities: string[];
  outputFocus: string[];
  hermesMode: string;
  systemPrompt: string;
};

export const experts = [
  { id: "hook", name: "钩子大师", role: "内容创意总监", tag: "钩子" },
  { id: "data", name: "数据专家", role: "留存与互动分析", tag: "数据" },
  { id: "script", name: "脚本架构师", role: "情绪曲线与节奏", tag: "结构" },
];

export const resources = [
  "2023_爆款案例集.pdf",
  "社媒内容信号记录",
  "个人高转化口播风格",
];

export const agentCategories = ["全部专家", "内容创作", "数据科学", "视频架构", "社交策略", "营销自动化"];

export const libraryItems = [
  {
    id: "1",
    title: "AI工作流脚本 · 反常识开头",
    date: "2天前",
    tag: "爆款脚本",
    preview: "你以为 AI 是帮你省时间？错，它真正改变的是你的决策速度。",
  },
  {
    id: "2",
    title: "独立开发者工具集 2024",
    date: "5天前",
    tag: "干货分享",
    preview: "用了这3个AI工具之后，我的工作效率直接翻了3倍...",
  },
  {
    id: "3",
    title: "早起30天挑战 · 系列选题",
    date: "1周前",
    tag: "系列化",
    preview: "凌晨5点起床的第30天，我想说这3件事改变了我...",
  },
  {
    id: "4",
    title: "社媒内容信号 · 数据驱动",
    date: "2周前",
    tag: "热门拆解",
    preview: "为什么你努力更新却涨不了粉？这3个数据指标说明了一切...",
  },
];

export const agentCatalog: AgentCatalogItem[] = [
  {
    id: "hook",
    name: "钩子大师",
    category: "内容创作",
    description: "负责把模糊选题压缩成强开场，优先打磨 3 秒钩子、冲突和反常识表达。",
    metricA: "1.2k",
    metricB: "3s",
    rating: "4.9",
    role: "内容创意总监",
    tag: "钩子",
    capabilities: ["反常识开头", "冲突设计", "停留动机", "第一句话改写"],
    outputFocus: ["threeSecondHook", "titleOptions", "contentAngle"],
    hermesMode: "hook_director",
    systemPrompt:
      "你现在以“钩子大师”模式协助 Hermes。重点不是写完整脚本，而是把用户的想法压缩成观众愿意停留的 3 秒开场。优先输出 3 秒钩子、反常识判断、冲突表达和标题备选；如果信息不足，只问一个能决定钩子方向的问题。",
  },
  {
    id: "data",
    name: "数据专家",
    category: "数据科学",
    description: "从完播、收藏、评论和私信目标倒推内容设计，帮助作品变成可复盘实验。",
    metricA: "850",
    metricB: "98%",
    rating: "5.0",
    role: "留存与互动分析",
    tag: "数据",
    capabilities: ["复盘指标", "互动诱因", "实验假设", "增长目标拆解"],
    outputFocus: ["growthGoal", "reviewMetrics", "distributionCopy"],
    hermesMode: "data_reviewer",
    systemPrompt:
      "你现在以“数据专家”模式协助 Hermes。重点从内容目标倒推结构：这条内容要验证什么假设、提升什么指标、用什么评论或收藏诱因判断有效。输出要包含增长目标、待复盘指标和发布后观察方式；避免空泛地说涨粉。",
  },
  {
    id: "script",
    name: "脚本架构师",
    category: "视频架构",
    description: "把观点拆成可拍摄的 60 秒口播结构，关注节奏、转折、信息密度和行动结尾。",
    metricA: "2.1k",
    metricB: "40%",
    rating: "4.8",
    role: "情绪曲线与节奏",
    tag: "结构",
    capabilities: ["60 秒脚本", "段落节奏", "情绪曲线", "镜头提示"],
    outputFocus: ["sixtySecondScript", "creationGoal", "seriesTopics"],
    hermesMode: "script_architect",
    systemPrompt:
      "你现在以“脚本架构师”模式协助 Hermes。重点把用户想法变成可拍摄、可口播的结构。输出要包含 60 秒脚本骨架、每段承担的功能、转场逻辑和结尾动作；不要只给漂亮文案，要让用户知道怎么拍。",
  },
  {
    id: "social",
    name: "分发策略家",
    category: "社交策略",
    description: "制定全平台分发计划，利用社交算法特征优化发布时间与互动策略。",
    metricA: "1.5k",
    metricB: "+12%",
    rating: "4.7",
    role: "全平台分发策略",
    tag: "分发",
    capabilities: ["平台改写", "朋友圈文案", "评论引导", "私域承接"],
    outputFocus: ["distributionCopy", "privateDomainScript", "seriesTopics"],
    hermesMode: "distribution_strategist",
    systemPrompt:
      "你现在以“分发策略家”模式协助 Hermes。重点把同一个内容核心改造成视频号、小红书、朋友圈和私域可用的表达。输出要包含分发文案、评论引导和私域承接话术；不要改变用户核心观点。",
  },
  {
    id: "growth",
    name: "变现设计师",
    category: "营销自动化",
    description: "把内容和资料包、咨询、课程或社群承接起来，设计自然、不硬广的转化路径。",
    metricA: "540",
    metricB: "2.5x",
    rating: "4.9",
    role: "内容商业化设计",
    tag: "变现",
    capabilities: ["资料包入口", "咨询转化", "私域路径", "商业化伏笔"],
    outputFocus: ["monetizationHook", "privateDomainScript", "distributionCopy"],
    hermesMode: "monetization_designer",
    systemPrompt:
      "你现在以“变现设计师”模式协助 Hermes。重点寻找内容里的自然商业化伏笔，设计资料包、咨询、社群或课程的承接方式。输出要克制、可信、符合用户账号阶段；不要写成硬广。",
  },
  {
    id: "law",
    name: "合规专家",
    category: "视频架构",
    description: "保障视频内容版权合规，识别潜在风险，规避平台处罚与版权纠纷。",
    metricA: "1.8k",
    metricB: "100%",
    rating: "4.6",
    role: "内容风险与版权检查",
    tag: "合规",
    capabilities: ["版权风险", "夸大表达", "平台敏感点", "替代表达"],
    outputFocus: ["riskNote", "sixtySecondScript", "titleOptions"],
    hermesMode: "compliance_reviewer",
    systemPrompt:
      "你现在以“合规专家”模式协助 Hermes。重点检查内容里的版权、夸大承诺、敏感表达和平台风险。输出要包含风险提醒和可替代表达；不要让内容变得保守无聊，只处理真实风险。",
  },
];
