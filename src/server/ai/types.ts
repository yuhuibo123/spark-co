export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type GenerateTextInput = {
  messages: AiMessage[];
  temperature?: number;
};

export type GenerateTextResult = {
  provider: string;
  model: string;
  mode: "mock" | "api";
  text: string;
};

export type AiProvider = {
  generateText(input: GenerateTextInput): Promise<GenerateTextResult>;
};
