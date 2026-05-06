import { getServerConfig } from "../config";
import type { AiProvider, GenerateTextInput, GenerateTextResult } from "./types";

function getLastUserMessage(input: GenerateTextInput) {
  return [...input.messages].reverse().find((message) => message.role === "user")?.content ?? "";
}

class MockAiProvider implements AiProvider {
  async generateText(input: GenerateTextInput): Promise<GenerateTextResult> {
    const config = getServerConfig();
    const userMessage = getLastUserMessage(input) || "我想做一条视频号内容";

    return {
      provider: "mock",
      model: config.ai.model,
      mode: "mock",
      text: [
        "这是 mock AI 回复，用来先跑通 Spark Co 的后端链路。",
        `我会围绕「${userMessage}」继续追问：你想让观众看完后产生什么具体行动？`,
        "后续接入真实模型后，这里会返回内容创造 Agent 的结构化建议。",
      ].join("\n"),
    };
  }
}

class OpenAiCompatibleProvider implements AiProvider {
  async generateText(input: GenerateTextInput): Promise<GenerateTextResult> {
    const config = getServerConfig();
    const baseUrl = config.ai.apiBaseUrl ?? "https://api.openai.com/v1";

    if (!config.ai.apiKey) {
      return new MockAiProvider().generateText(input);
    }

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.ai.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.ai.model,
        messages: input.messages,
        temperature: input.temperature ?? 0.7,
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`AI provider responded with ${response.status}: ${detail.slice(0, 300)}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    return {
      provider: config.ai.provider,
      model: config.ai.model,
      mode: "api",
      text: payload.choices?.[0]?.message?.content ?? "",
    };
  }
}

export function getAiProvider(): AiProvider {
  const config = getServerConfig();
  if (config.ai.status !== "configured") return new MockAiProvider();
  return new OpenAiCompatibleProvider();
}
