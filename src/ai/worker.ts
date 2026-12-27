
import {
  pipeline,
  TextStreamer,
  env,
} from "@huggingface/transformers";

env.useBrowserCache = true;
env.allowLocalModels = false;

const MODEL_ID =
  "onnx-community/SmolLM2-135M-Instruct-ONNX-MHA";

let generator: any = null;
let isLoading = false;
let isGenerating = false;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

self.onmessage = async (event: MessageEvent) => {
  const { type, prompt, history } = event.data;

  try {
    // LOAD AI MODEL
    if (type === "load") {
      if (generator || isLoading) return;

      isLoading = true;

      self.postMessage({
        type: "status",
        message: "Loading Neura AI model...",
      });

      const model = await pipeline(
        "text-generation",
        MODEL_ID,
        {
          device: "wasm",
          dtype: "q8",
          progress_callback: (progress: any) => {
            if (progress.status === "progress") {
              self.postMessage({
                type: "status",
                message: `Downloading model: ${Math.round(
                  progress.progress || 0
                )}%`,
              });
            }
          },
        }
      );

      generator = model;
      isLoading = false;

      self.postMessage({
        type: "loaded",
        device: "wasm",
        message: "Neura AI Ready!",
      });

      return;
    }

    // GENERATE AI RESPONSE
    if (type === "generate") {
      if (!generator) {
        throw new Error("AI model is not ready. Please wait.");
      }

      if (isGenerating) return;

      if (typeof prompt !== "string" || !prompt.trim()) {
        throw new Error("Please enter a message.");
      }

      isGenerating = true;

      self.postMessage({ type: "start" });

      const previousMessages: ChatMessage[] =
        Array.isArray(history)
          ? history
              .filter(
                (item: any) =>
                  (item.role === "user" ||
                    item.role === "assistant") &&
                  typeof item.content === "string"
              )
              .slice(-6)
          : [];

      const messages = [
        {
          role: "system",
          content:
            "You are Neura AI, a helpful and beginner-friendly AI assistant. " +
            "Use conversation history to understand follow-up questions. " +
            "Give accurate, clear and concise answers. " +
            "Explain technical topics in simple language.",
        },
        ...previousMessages,
        {
          role: "user",
          content: prompt.trim(),
        },
      ];

      const streamer = new TextStreamer(
        generator.tokenizer,
        {
          skip_prompt: true,
          skip_special_tokens: true,
          callback_function: (token: string) => {
            if (token) {
              self.postMessage({
                type: "token",
                token,
              });
            }
          },
        }
      );

      await generator(messages, {
        max_new_tokens: 64,
        do_sample: false,
        streamer,
      });

      self.postMessage({ type: "complete" });
      isGenerating = false;
    }
  } catch (error) {
    isLoading = false;
    isGenerating = false;

    console.error("Neura AI Error:", error);

    self.postMessage({
      type: "error",
      message:
        error instanceof Error
          ? error.message
          : "AI model failed. Please try again.",
    });
  }
};
