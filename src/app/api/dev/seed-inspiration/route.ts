import { NextResponse } from "next/server";
import { DEFAULT_USER_ID } from "../../../../server/db/schema";
import { getSupabaseAdminClient } from "../../../../server/supabase";

export async function POST() {
  try {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { ok: false, message: "Seed endpoint is disabled in production." },
        { status: 404 },
      );
    }

    const supabase = getSupabaseAdminClient() as any;
    if (!supabase) throw new Error("Supabase is not configured.");

    const now = new Date().toISOString();
    const samples = [
      {
        user_id: DEFAULT_USER_ID,
        platform: "xhs",
        title: "我用 AI 30 分钟做完小组汇报 PPT",
        author_name: "普通大学生样本",
        content_url: "https://example.com/inspiration/student-ai-ppt",
        published_at: now,
        raw_content:
          "小组汇报最崩溃的不是做 PPT，而是不知道先整理什么。我这次让 AI 先把课程要求拆成大纲，再把每页 PPT 变成一句话标题，最后补了讲稿和分工表。",
        summary: "把小组汇报从混乱任务拆成课程要求、大纲、页面标题、讲稿和分工表，收藏动机强。",
        likes_count: 3260,
        favorites_count: 1840,
        shares_count: 420,
        comments_count: 238,
        comment_samples: ["求 prompt", "小组作业真的需要这个", "能不能出一个汇报模板"],
        fan_language_samples: ["求模板", "小组作业救命", "普通学生也能照做吗"],
        heat_score: 94,
        interaction_strength: "收藏和评论都很高，说明模板需求强，适合做系列内容入口。",
        repeatability: "高：保留「学生痛点 + AI 拆步骤 + 可复制模板」结构，可扩展到简历、笔记、面试。",
        hot_reason: "场景具体、结果承诺清晰，评论区出现大量模板索取，具备强收藏和私信转化信号。",
        fit_reason: "适合“大学生 AI 自救指南”用第一人称试用口吻复刻，强调不代做作业，只教整理思路。",
        user_note: "学生场景 seed 数据，可用于明天 demo 的灵感发现和爆款拆解。",
      },
      {
        user_id: DEFAULT_USER_ID,
        platform: "xhs",
        title: "空白实习简历，被 AI 改成能投递的版本",
        author_name: "求职互助样本",
        content_url: "https://example.com/inspiration/student-ai-resume",
        published_at: now,
        raw_content:
          "很多大学生不是没有经历，而是不知道怎么把课程项目、社团经历和兼职写成岗位语言。我用 AI 先提取经历，再匹配 JD，最后改成 STAR 表达。",
        summary: "把学生经历翻译成岗位语言，适合实习求职焦虑人群收藏。",
        likes_count: 2180,
        favorites_count: 1690,
        shares_count: 330,
        comments_count: 186,
        comment_samples: ["没有项目经历怎么办", "求简历 prompt", "能不能出运营岗版本"],
        fan_language_samples: ["没经历怎么写", "应届生太难了", "求岗位版模板"],
        heat_score: 91,
        interaction_strength: "收藏占比极高，评论集中在细分岗位和模板需求。",
        repeatability: "高：同一结构可以拆成运营岗、产品岗、设计岗、教培岗等系列选题。",
        hot_reason: "求职压力强、结果可感知，标题直接承诺“能投递”，触发收藏和转发。",
        fit_reason: "适合学生身份创作者用同龄人视角讲清楚方法，边界是辅助表达，不虚构经历。",
        user_note: "学生场景 seed 数据，可用于 AI 实习简历关键词演示。",
      },
      {
        user_id: DEFAULT_USER_ID,
        platform: "xhs",
        title: "课程汇报神器：把一堆资料变成 5 分钟展示",
        author_name: "课堂效率样本",
        content_url: "https://example.com/inspiration/student-course-report",
        published_at: now,
        raw_content:
          "期末课程汇报前，资料太多反而不知道讲什么。我的做法是让 AI 先提炼一个主观点，再拆成背景、证据、案例和结尾问题，最后输出一页讲稿。",
        summary: "从资料堆里提炼主观点和 5 分钟展示结构，适合课程汇报场景。",
        likes_count: 1420,
        favorites_count: 1120,
        shares_count: 260,
        comments_count: 132,
        comment_samples: ["明天就汇报了救命", "这个适合文科课吗", "求 5 分钟模板"],
        fan_language_samples: ["资料太多", "不知道讲什么", "不擅长表达"],
        heat_score: 87,
        interaction_strength: "收藏强，评论有明显时间压力和场景迁移需求。",
        repeatability: "中高：需要结合真实课程场景，否则容易像通用工具教程。",
        hot_reason: "期末/小组汇报是高频学生痛点，标题里的“神器”降低理解成本。",
        fit_reason: "适合做成“我刚试完”的真实实验型内容，强调 AI 帮整理，不替学生完成学习。",
        user_note: "学生场景 seed 数据，可用于课程汇报神器关键词演示。",
      },
      {
        user_id: DEFAULT_USER_ID,
        platform: "xhs",
        title: "AI 工作流为什么突然火了？",
        author_name: "知识创作者样本",
        content_url: "https://example.com/inspiration/ai-workflow",
        published_at: now,
        raw_content: "把复杂工作拆成提示词、素材库和复盘系统，适合做知识型内容选题。",
        summary: "复杂工作流被拆成提示词、素材库和复盘系统，适合做知识型口播。",
        likes_count: 2400,
        favorites_count: 980,
        shares_count: 260,
        comments_count: 120,
        comment_samples: ["这个能不能给模板", "终于知道怎么开始了"],
        fan_language_samples: ["有没有模板", "小白能不能用"],
        heat_score: 88,
        interaction_strength: "收藏和评论都高，说明有强工具需求。",
        repeatability: "高：可替换为任意垂类工作流案例。",
        hot_reason: "AI 工具热度叠加普通人效率焦虑，标题承诺明确。",
        fit_reason: "适合用你的个人经验改成真实案例拆解。",
        user_note: "开发期 seed 数据，可用于验证灵感库读写。",
      },
      {
        user_id: DEFAULT_USER_ID,
        platform: "xhs",
        title: "普通人做内容，第一条爆款往往不是干货",
        author_name: "增长账号样本",
        content_url: "https://example.com/inspiration/first-hit",
        published_at: now,
        raw_content: "情绪共鸣和身份认同更容易触发转发，干货要放在第二层承接。",
        summary: "情绪共鸣先建立身份认同，再用干货承接收藏和关注。",
        likes_count: 860,
        favorites_count: 430,
        shares_count: 190,
        comments_count: 76,
        comment_samples: ["这说的就是我", "干货太多反而没人看"],
        fan_language_samples: ["我也这样", "别太理论"],
        heat_score: 79,
        interaction_strength: "转发占比高，身份标签明显。",
        repeatability: "中高：需要加入个人经历，避免空泛鸡汤。",
        hot_reason: "反常识观点降低创作焦虑，容易引发新手共鸣。",
        fit_reason: "适合做成创作者阶段复盘类内容。",
        user_note: "开发期 seed 数据，可用于验证搜索和收藏。",
      },
    ];

    const { data, error } = await supabase.from("collected_items").insert(samples).select("*");
    if (error) throw error;

    return NextResponse.json({ ok: true, inserted: data?.length ?? 0, items: data });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : "Failed to seed inspiration items.",
      },
      { status: 500 },
    );
  }
}
