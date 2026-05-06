import {
  BarChart3,
  Database,
  FolderKanban,
  Home,
  Lightbulb,
  PencilLine,
  UsersRound,
} from "lucide-react";
import type { DraftItem, NavItem, OnboardingTask, ProfileSection } from "../types";

export const navItems: NavItem[] = [
  { id: "home", label: "首页", icon: Home },
  { id: "context", label: "我的档案", icon: Database },
  { id: "compose", label: "内容创造", icon: PencilLine },
  { id: "workspace", label: "当前工作区", icon: FolderKanban },
  { id: "inspiration", label: "灵感发现", icon: Lightbulb },
  { id: "crm", label: "粉丝管理", icon: UsersRound },
  { id: "reflect", label: "数据复盘", icon: BarChart3 },
];

export const onboardingTasks: OnboardingTask[] = [
  { id: "profile", title: "完善我的档案", detail: "设置你的 AI 个性与视频调性偏好" },
  { id: "guide", title: "观看使用指南", detail: "了解基本操作逻辑" },
  { id: "draft", title: "创建第一条草稿", detail: "从想法开始生成口播脚本" },
];

export const drafts: DraftItem[] = [
  {
    title: "关于 AI 工作流的内容簇",
    meta: "最后编辑于 2 小时前 · 5 个脚本待生成",
    status: "草稿",
  },
  {
    title: "2024 独立开发者工具集",
    meta: "待发布 · 计划于明日 10:00",
    status: "计划中",
  },
];

export const profileSections: ProfileSection[] = [
  {
    key: "creator_background",
    title: "个人信息",
    subtitle: "告诉 AI 你是谁、你的背景和账号定位。",
    label: "个人介绍",
    placeholder: "例如：我是 AI 工具实践者，关注效率提升和真实业务场景，希望用普通人听得懂的话分享 AI 方法。",
  },
  {
    key: "interests_preferences",
    title: "创作风格",
    subtitle: "定义你的文字语气、结构习惯和表达边界。",
    label: "风格描述",
    placeholder: "例如：语言自然、有观点但不端着，先讲人话再给方法，少用口号，多用具体场景和真实案例。",
  },
  {
    key: "monetization_direction",
    title: "目标产品",
    subtitle: "说明你想推广的产品、服务或近期转化目标。",
    label: "产品或目标描述",
    placeholder: "例如：希望推广 AI 咨询、训练营或效率工具，也想把内容引导到私域，筛选真正有需求的用户。",
  },
];
