import {
  Archive,
  ArrowRight,
  Brain,
  ChevronLeft,
  CheckCircle2,
  Database,
  FileText,
  FolderKanban,
  Lightbulb,
  PencilLine,
  Plus,
  UsersRound,
  Video,
  Zap,
} from "lucide-react";
import { useState } from "react";
import type React from "react";
import { drafts, onboardingTasks } from "../data/product";
import { SectionHeader } from "../components/SectionHeader";
import type { OnboardingTaskId, OnboardingStatus } from "../types";

type HomePageProps = {
  taskStatus: OnboardingStatus;
  onOpenProfile: () => void;
  onOpenGuide: () => void;
};

const taskActions: Partial<Record<OnboardingTaskId, string>> = {
  profile: "去完善",
  guide: "去观看",
};

const memoryLayers = [
  {
    num: 1,
    icon: FileText,
    color: "#ff972f",
    title: "Resident Memory",
    subtitle: "永久档案 · MEMORY.md + USER.md",
    desc: "你的身份、风格偏好、账号定位和目标永久在线。每次对话开始，AI 自动读入，不再需要你每次重新介绍自己。",
    tag: "→ 对应 Spark Co：我的档案",
  },
  {
    num: 2,
    icon: Archive,
    color: "#3b82f6",
    title: "Session Archive",
    subtitle: "对话历史 · SQLite 全文检索",
    desc: "每次创作对话全部保存并建立索引。可以问「上次我拆解了哪条视频？」AI 直接找出来，创作记录不再丢失。",
    tag: "→ 对应 Spark Co：每次创作记录",
  },
  {
    num: 3,
    icon: Zap,
    color: "#8b5cf6",
    title: "Skill Store",
    subtitle: "技能库 · 复杂任务完成后自动生成",
    desc: "完成 5 步以上的复杂任务后，Hermes 自动把流程保存为 SKILL 文件。下次同类任务直接调用，越用越快越准。",
    tag: "→ 对应 Spark Co：你的创作方法论",
  },
  {
    num: 4,
    icon: Brain,
    color: "#19b76b",
    title: "User Modeling",
    subtitle: "深层建模 · 跨 session 被动积累",
    desc: "Honcho 系统被动学习你的沟通风格、领域知识和创作习惯，不需要你主动告知，AI 慢慢真正理解你的品味。",
    tag: "→ 越用越懂你的底层逻辑",
  },
];

const workflowSteps = [
  {
    num: "01",
    title: "填写我的档案",
    desc: "告诉 Spark Co 你是谁：账号定位、目标观众、风格偏好、内容边界。这里写得越清楚，AI 每次输出就越像你、越适合你的账号。",
    tip: "入口：我的档案",
    isKey: true,
  },
  {
    num: "02",
    title: "读学习指南",
    desc: "理解视频号「私域撬动公域」的平台逻辑，理解 Hermes 四层记忆如何让系统越用越懂你。",
    tip: "就是现在这里",
    isKey: false,
  },
  {
    num: "03",
    title: "编写第一条草稿",
    desc: "带进来你的想法、灵感、收藏素材和历史笔记，形成私有语料库。草稿不需要完整，一个模糊想法就够。",
    tip: "入口：内容创造",
    isKey: false,
  },
  {
    num: "04",
    title: "选择 Agent 或专家",
    desc: "主 Agent 适合讨论模糊想法、推进项目；专家 Agent 适合完成具体任务（拆解爆款、改标题、做复盘）。",
    tip: "入口：内容创造 → 选择 Agent",
    isKey: false,
  },
  {
    num: "05",
    title: "生成当前工作区",
    desc: "Agent 推进完成后自动生成工作区：核心 idea、素材引用、3 秒钩子、60 秒脚本、标题备选、分发文案、待复盘指标。",
    tip: "入口：当前工作区",
    isKey: false,
  },
  {
    num: "06",
    title: "你来修改最终稿",
    desc: "AI 给版本，你来判断。哪句话像你、哪个观点你认、哪版拍出来最自然——最后的判断必须属于你，不是 AI。",
    tip: "原则：AI 提效，你定质量",
    isKey: true,
  },
  {
    num: "07",
    title: "发布视频号",
    desc: "重点关注前 3 秒直接进主题、观点清楚、有值得收藏或转发的点，表达像你自己而不是 AI 总结稿。",
    tip: "发布后继续下一步，不要停",
    isKey: false,
  },
  {
    num: "08",
    title: "关系链启动",
    desc: "不要只是等平台推荐。规划第一波：谁适合看这条？谁可能评论？谁可能转发？用私域信号帮内容进入公域推荐。",
    tip: "入口：粉丝管理",
    isKey: true,
  },
  {
    num: "09",
    title: "数据复盘",
    desc: "记录真实反馈、自己的感受和下一条想改什么。每次复盘都沉淀到系统，Hermes 四层记忆持续更新，反哺下一次创作。",
    tip: "入口：数据复盘 → 循环重来",
    isKey: true,
  },
];

const agentRoles = [
  {
    title: "主 Agent",
    label: "核心",
    desc: "长期创作搭子，处理模糊想法、整理思路、推进创作项目，贯穿全链路。四层记忆让它越来越懂你。",
    color: "#ff972f",
  },
  {
    title: "选题教练",
    label: "策略",
    desc: "判断一个想法值不值得拍，适合谁看，有没有传播点和关系链触发点。",
    color: "#3b82f6",
  },
  {
    title: "爆款拆解专家",
    label: "分析",
    desc: "深度拆解一条内容为什么有效：钩子、结构、互动点，哪里可以复用到你的账号。",
    color: "#8b5cf6",
  },
  {
    title: "脚本专家",
    label: "创作",
    desc: "把模糊想法改成 60 秒视频号口播脚本，专注优化前 3 秒钩子和完播率结构。",
    color: "#19b76b",
  },
  {
    title: "标题专家",
    label: "传播",
    desc: "优化标题的点击欲望、转发欲望和评论欲望，适配视频号关系链传播逻辑。",
    color: "#f59e0b",
  },
  {
    title: "关系链专家",
    label: "私域",
    desc: "判断这条内容适合先给谁看，如何规划第一波私域启动，哪些人会成为传播节点。",
    color: "#ef4444",
  },
  {
    title: "复盘专家",
    label: "迭代",
    desc: "从发布数据和你的真实感受里总结经验，提炼你专属的内容爆款规律。",
    color: "#06b6d4",
  },
];

const loopNodes = [
  { emoji: "📚", label: "灵感发现" },
  { emoji: "✍️", label: "创作工作区" },
  { emoji: "📱", label: "发布 + 关系链" },
  { emoji: "📊", label: "复盘沉淀" },
];

const summaryItems = [
  { strong: "每次灵感", span: "沉淀素材资产" },
  { strong: "每次对话", span: "Hermes 更懂你" },
  { strong: "每次复杂任务", span: "自动生成 Skill" },
  { strong: "每次复盘", span: "反哺下次创作" },
];

export function HomePage({ taskStatus, onOpenProfile, onOpenGuide }: HomePageProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const completedCount = onboardingTasks.filter((task) => taskStatus[task.id]).length;

  const openGuide = () => {
    onOpenGuide();
    setGuideOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTaskClick = (id: OnboardingTaskId) => {
    if (id === "profile") onOpenProfile();
    if (id === "guide") openGuide();
  };

  if (guideOpen) {
    return (
      <main className="page home-page guide-page">
        <div className="home-inner">
          <button className="guide-back" onClick={() => setGuideOpen(false)} type="button">
            <ChevronLeft size={18} />
            返回首页
          </button>

          <div className="gv2">
            {/* ── Hero ── */}
            <div className="gv2-hero">
              <div className="gv2-hero-label">Spark Co 使用指南</div>
              <h2>
                Hermes × Spark Co
                <br />
                越用越懂你的视频号创作系统
              </h2>
              <p>
                Spark Co 不是帮你批量生成 AI 文案的工具。它对接 Hermes 主 Agent，把你的档案、灵感、素材、每次对话和发布复盘，全部沉淀成 AI 越来越理解你的上下文——你不需要每次重新介绍自己。
              </p>
            </div>

            {/* ── 核心信念 ── */}
            <div className="gv2-belief">
              <strong>核心信念</strong>
              <p>
                AI 不应该替你成为创作者。AI 负责处理繁杂但必要的工作——整理资料、拆解案例、生成初稿、组织项目。但最后哪个角度值得拍、哪句话像你、哪版内容可以发布，仍然应该由你决定。别人很容易看出来一条内容是不是"AI 味"太重。
              </p>
            </div>

            {/* ── 01 视频号逻辑 ── */}
            <section className="gv2-section">
              <div className="gv2-sec-head">
                <span className="gv2-sec-num">01</span>
                <div>
                  <h3>先理解视频号：私域撬动公域</h3>
                  <p>
                    视频号长在微信生态里，天然受关系链影响。一条内容能不能走出去，先取决于第一波关系链有没有反应，再争取进入更大的公域推荐。所以做视频号，你要同时考虑内容质量和关系链启动。
                  </p>
                </div>
              </div>

              <div className="gv2-hflow">
                <div className="gv2-hflow-node">
                  <span className="gv2-hflow-emoji">📹</span>
                  <b>你的内容</b>
                  <small>脚本·拍摄·发布</small>
                </div>
                <span className="gv2-hflow-sep">→</span>
                <div className="gv2-hflow-node">
                  <span className="gv2-hflow-emoji">👥</span>
                  <b>朋友关系链</b>
                  <small>点赞·评论·转发·收藏</small>
                </div>
                <span className="gv2-hflow-sep">→</span>
                <div className="gv2-hflow-node">
                  <span className="gv2-hflow-emoji">📊</span>
                  <b>早期互动信号</b>
                  <small>完播率·收藏率·转发率</small>
                </div>
                <span className="gv2-hflow-sep">→</span>
                <div className="gv2-hflow-node gv2-hflow-node--end">
                  <span className="gv2-hflow-emoji">🚀</span>
                  <b>公域推荐机会</b>
                  <small>新粉丝·私信·扩散</small>
                </div>
              </div>

              <div className="gv2-metrics">
                <div className="gv2-metric">
                  <strong>&gt;50%</strong>
                  <span>
                    3秒播放率
                    <br />
                    进入推荐池
                  </span>
                </div>
                <div className="gv2-metric">
                  <strong>&gt;45%</strong>
                  <span>
                    完播率
                    <br />
                    触发二次推流
                  </span>
                </div>
                <div className="gv2-metric">
                  <strong>&gt;3%</strong>
                  <span>
                    收藏率
                    <br />
                    社交热点池
                  </span>
                </div>
                <div className="gv2-metric">
                  <strong>周更3+</strong>
                  <span>
                    频次
                    <br />
                    获流量倾斜
                  </span>
                </div>
              </div>
            </section>

            {/* ── 02 Hermes 四层记忆 ── */}
            <section className="gv2-section">
              <div className="gv2-sec-head">
                <span className="gv2-sec-num">02</span>
                <div>
                  <h3>Hermes 四层记忆：AI 为什么越用越懂你</h3>
                  <p>
                    Spark Co 的主 Agent 对接 Hermes——它有四层记忆架构，每一层都在持续积累对你的理解。普通 AI 工具每次都像第一次见你，Hermes 不会。
                  </p>
                </div>
              </div>

              <div className="gv2-memory-grid">
                {memoryLayers.map((layer) => {
                  const Icon = layer.icon;
                  return (
                    <div
                      className="gv2-memory-card"
                      key={layer.num}
                      style={{ "--layer-color": layer.color } as React.CSSProperties}
                    >
                      <div className="gv2-memory-top">
                        <span className="gv2-memory-badge">Layer {layer.num}</span>
                        <div className="gv2-memory-icon">
                          <Icon size={15} />
                        </div>
                      </div>
                      <h4>{layer.title}</h4>
                      <p className="gv2-memory-sub">{layer.subtitle}</p>
                      <p className="gv2-memory-desc">{layer.desc}</p>
                      <div className="gv2-memory-tag">{layer.tag}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* ── 03 Skill 自动生成 ── */}
            <section className="gv2-section">
              <div className="gv2-sec-head">
                <span className="gv2-sec-num">03</span>
                <div>
                  <h3>Skill 自动生成：沉淀你的专属创作方法论</h3>
                  <p>
                    每当 Hermes 完成一项 5 步以上的复杂任务，它会自动把这套流程保存成 SKILL 文件。下次遇到同类任务，AI 直接调用，速度更快、结果更准。你的创作效率会随使用次数指数增长。
                  </p>
                </div>
              </div>

              <div className="gv2-skill-flow">
                <div className="gv2-skill-node">
                  <div className="gv2-skill-icon">⚙️</div>
                  <b>完成复杂任务</b>
                  <small>如：灵感→完整脚本</small>
                </div>
                <span className="gv2-skill-sep">→</span>
                <div className="gv2-skill-node">
                  <div className="gv2-skill-icon">📄</div>
                  <b>自动生成 SKILL</b>
                  <small>流程·踩坑·验证步骤</small>
                </div>
                <span className="gv2-skill-sep">→</span>
                <div className="gv2-skill-node">
                  <div className="gv2-skill-icon">⚡</div>
                  <b>下次直接调用</b>
                  <small>同类任务更快更准</small>
                </div>
                <span className="gv2-skill-sep">→</span>
                <div className="gv2-skill-node gv2-skill-node--loop">
                  <div className="gv2-skill-icon">🔄</div>
                  <b>持续自我优化</b>
                  <small>每次执行都在更新</small>
                </div>
              </div>

              <div className="gv2-skill-example">
                <strong>举个例子：</strong>你经常做"爆款拆解 → 提炼结构 → 改写脚本"这套流程。Hermes 会把它保存成你的专属技能，以后你的创作效率随使用次数指数增长。
              </div>
            </section>

            {/* ── 04 完整创作链路 ── */}
            <section className="gv2-section">
              <div className="gv2-sec-head">
                <span className="gv2-sec-num">04</span>
                <div>
                  <h3>完整创作链路：9 步从想法到内容系统</h3>
                  <p>
                    完整链路不是从写脚本开始，而是从理解你、理解平台、整理素材开始。跑完一轮，你得到的不是一条视频，而是一个可以持续迭代的内容系统。
                  </p>
                </div>
              </div>

              <div className="gv2-workflow">
                {workflowSteps.map((step, i) => (
                  <div
                    className={`gv2-wf-step${step.isKey ? " gv2-wf-step--key" : ""}`}
                    key={step.num}
                  >
                    <div className="gv2-wf-left">
                      <div className="gv2-wf-circle">{step.num}</div>
                      {i < workflowSteps.length - 1 && <div className="gv2-wf-line" />}
                    </div>
                    <div className="gv2-wf-body">
                      <h4>{step.title}</h4>
                      <p>{step.desc}</p>
                      <span className="gv2-wf-tip">{step.tip}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ── 05 专家 Agent ── */}
            <section className="gv2-section">
              <div className="gv2-sec-head">
                <span className="gv2-sec-num">05</span>
                <div>
                  <h3>专家 Agent 生态：对的任务找对的 Agent</h3>
                  <p>
                    刚开始只需要和主 Agent 聊。等你发现某个任务反复出现（每次都要拆爆款、每次都要改标题），再调用对应专家。每个专家调用越多，Hermes 对这类任务的 Skill 积累就越深。
                  </p>
                </div>
              </div>

              <div className="gv2-agent-grid">
                {agentRoles.map((agent) => (
                  <div
                    className="gv2-agent-card"
                    key={agent.title}
                    style={{ "--agent-color": agent.color } as React.CSSProperties}
                  >
                    <div className="gv2-agent-head">
                      <b>{agent.title}</b>
                      <span className="gv2-agent-label">{agent.label}</span>
                    </div>
                    <p>{agent.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* ── 越用越懂你 ── */}
            <div className="gv2-finale">
              <div className="gv2-finale-text">
                <h3>最终你会得到什么</h3>
                <p>
                  用 Spark Co 跑完一轮，你得到的不是一篇 AI 文案，而是一个越用越懂你的内容操作系统。每次灵感、对话、复杂任务和复盘，都在让 Hermes 的四层记忆更完整、更像你。
                </p>
              </div>

              <div className="gv2-loop">
                {loopNodes.map((node, i) => (
                  <div className="gv2-loop-row" key={node.label}>
                    <div className="gv2-loop-node">
                      <span className="gv2-loop-emoji">{node.emoji}</span>
                      <span>{node.label}</span>
                    </div>
                    {i < loopNodes.length - 1 && <div className="gv2-loop-line" />}
                  </div>
                ))}
                <div className="gv2-loop-row">
                  <div className="gv2-loop-node gv2-loop-node--center">
                    <span className="gv2-loop-emoji">🧠</span>
                    <span>
                      更懂你的 Agent
                      <small>四层记忆持续积累</small>
                    </span>
                  </div>
                </div>
                <div className="gv2-loop-return">↑ 反哺下一次创作，形成你的个人内容方法</div>
              </div>

              <div className="gv2-summary-grid">
                {summaryItems.map((item) => (
                  <div className="gv2-summary-item" key={item.strong}>
                    <strong>{item.strong}</strong>
                    <span>{item.span}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page home-page">
      <div className="home-inner">
        <SectionHeader
          title="欢迎回来，开始创作"
          description="在这里管理你的 AI 视频创作流程，从灵感到发布。"
        />

        <section className="panel task-panel">
          <div className="task-title">
            <CheckCircle2 size={26} />
            <h3>完成这些任务，即可熟悉平台并获得免费积分</h3>
            <strong>{completedCount}/3 已完成</strong>
          </div>
          <div className="task-grid">
            {onboardingTasks.map((task) => (
              <button
                className={`task-item ${taskStatus[task.id] ? "is-complete" : ""}`}
                key={task.title}
                onClick={() => handleTaskClick(task.id)}
                type="button"
              >
                <CheckCircle2 className={taskStatus[task.id] ? "done" : ""} size={22} />
                <div>
                  <b>{task.title}</b>
                  <p>{task.detail}</p>
                </div>
                {taskActions[task.id] ? <span>{taskActions[task.id]}</span> : null}
              </button>
            ))}
          </div>
        </section>

        <section className="guide-block">
          <h3>
            <Video size={23} />
            学习如何使用 Spark Co
          </h3>
          <div className="video-card">
            <div>
              <span>完整指南</span>
              <h2>Hermes × Spark Co 全能使用指南</h2>
              <p>理解四层记忆架构、Skill 自动生成，掌握从档案到复盘的完整创作闭环。</p>
              <button className="guide-link" onClick={openGuide} type="button">
                立即学习 <ArrowRight size={20} />
              </button>
            </div>
          </div>
        </section>

        <section className="panel drafts-panel">
          <div className="panel-heading">
            <h3>即将发布 / 草稿</h3>
            <button type="button">管理全部</button>
          </div>
          {drafts.map((draft) => (
            <div className="draft-row" key={draft.title}>
              <div className="draft-icon">
                <Video size={20} />
              </div>
              <div>
                <b>{draft.title}</b>
                <p>{draft.meta}</p>
              </div>
              <span>{draft.status}</span>
            </div>
          ))}
          <button className="new-draft" type="button">
            <Plus size={19} />
            新建创作草稿
          </button>
        </section>
      </div>
    </main>
  );
}
