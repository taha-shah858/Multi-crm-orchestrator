import "server-only";

export function stripJsonFences(raw: string) {
  return raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

export function resolveFallbackChatUrl(rawUrl: string | undefined) {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const base = trimmed.replace(/\/+$/, "");
    if (/\/chat\/completions$/i.test(base)) return base;
    if (/\/v1$/i.test(base)) return `${base}/chat/completions`;
    return `${base}/v1/chat/completions`;
  } catch {
    return null;
  }
}

export function getFallbackLlmModel() {
  return process.env.FALLBACK_LLM_MODEL?.trim() || "multicrm-script-writer";
}

export function isFallbackLlmConfigured() {
  return Boolean(resolveFallbackChatUrl(process.env.FALLBACK_LLM_URL));
}

function extractOpenAiContent(payload: unknown): string {
  const choice = (payload as { choices?: Array<{ finish_reason?: string | null; message?: { content?: unknown } }> } | null)?.choices?.[0];
  if (!choice) throw new Error("Our LLM returned no choices.");
  if (choice.finish_reason === "length") throw new Error("Our LLM returned truncated output.");
  const content = choice.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : typeof (part as { text?: unknown })?.text === "string" ? (part as { text: string }).text : ""))
      .join("");
  }
  throw new Error("Our LLM returned empty content.");
}

export async function callFallbackLlmJson(options: {
  systemInstruction: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<{ text: string; model: string }> {
  const url = resolveFallbackChatUrl(process.env.FALLBACK_LLM_URL);
  if (!url) {
    throw Object.assign(new Error("FALLBACK_LLM_URL is not configured."), { status: 503, unconfigured: true });
  }

  const model = getFallbackLlmModel();
  const apiKey = process.env.FALLBACK_LLM_API_KEY?.trim();
  const parsedTimeout = Number(process.env.FALLBACK_LLM_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(parsedTimeout) ? Math.max(1000, Math.min(25000, Math.round(parsedTimeout))) : 15000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "ngrok-skip-browser-warning": "1",
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 2048,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: options.systemInstruction },
          { role: "user", content: options.userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      throw Object.assign(new Error(`Our LLM returned HTTP ${response.status}.`), { status: response.status });
    }
    const payload = await response.json();
    return { text: extractOpenAiContent(payload), model };
  } finally {
    clearTimeout(timer);
  }
}
