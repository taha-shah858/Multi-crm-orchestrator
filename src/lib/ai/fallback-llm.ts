import "server-only";

export function stripJsonFences(raw: string) {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
  if (cleaned.startsWith("{") && cleaned.endsWith("}")) return cleaned;
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) return cleaned.slice(start, end + 1);
  return cleaned;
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

export function describeFallbackLlmError(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  const name = error instanceof Error ? error.name : "";
  const msg = error instanceof Error ? error.message : "";
  if (status === 401 || status === 403) return "Our LLM rejected FALLBACK_LLM_API_KEY (HTTP 401/403).";
  if (status === 404) return "Our LLM endpoint returned HTTP 404 — check FALLBACK_LLM_URL.";
  if (status === 502 || status === 503 || status === 504) return `Our LLM tunnel/server returned HTTP ${status} (is Colab still running?).`;
  if (["AbortError", "TimeoutError"].includes(name) || /aborted|timed out/i.test(msg)) return "Our LLM timed out (increase FALLBACK_LLM_TIMEOUT_MS or retry).";
  if (/returned HTTP \d+/i.test(msg)) return msg;
  if (/invalid|incomplete|sections|section|bounds|Unapproved|qualification|evidence|choices|empty|truncated/i.test(msg)) {
    return `Our LLM returned unexpected output (${msg}).`;
  }
  return "Our LLM server could not be reached — check FALLBACK_LLM_URL and confirm Colab is running.";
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
