import { NextRequest, NextResponse } from "next/server";
import { getAiProvider } from "../../../../server/ai/provider";

export async function GET() {
  const provider = getAiProvider();
  const result = await provider.generateText({
    messages: [
      {
        role: "system",
        content: "你是 Spark Co 的内容创造 Agent，帮助创作者发现自己的 idea。",
      },
      {
        role: "user",
        content: "我想做一条关于视频号口播的内容。",
      },
    ],
  });

  return NextResponse.json({ ok: true, result });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { prompt?: string };
  const provider = getAiProvider();
  const result = await provider.generateText({
    messages: [
      {
        role: "system",
        content: "你是 Spark Co 的内容创造 Agent，回复要帮助用户沉淀可复用内容资产。",
      },
      {
        role: "user",
        content: body.prompt ?? "帮我测试 AI 后端是否可用。",
      },
    ],
  });

  return NextResponse.json({ ok: true, result });
}
