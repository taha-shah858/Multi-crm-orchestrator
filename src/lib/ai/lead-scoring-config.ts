import { AppError } from "@/lib/errors/app-error";

export interface LeadScoringConfig {
  hotMinScore: number;
  warmMinScore: number;
  rubricPrompt: string | null;
  intentKeywords: string[];
  objectionKeywords: string[];
}

export const DEFAULT_INTENT_KEYWORDS = [
  "ready",
  "approved",
  "proposal",
  "demo",
  "next step",
  "buy",
  "move forward",
];

export const DEFAULT_OBJECTION_KEYWORDS = [
  "concern",
  "budget",
  "expensive",
  "delay",
  "risk",
  "not sure",
  "objection",
];

export const DEFAULT_LEAD_SCORING_CONFIG: LeadScoringConfig = {
  hotMinScore: 75,
  warmMinScore: 55,
  rubricPrompt: null,
  intentKeywords: DEFAULT_INTENT_KEYWORDS,
  objectionKeywords: DEFAULT_OBJECTION_KEYWORDS,
};

function normalizeKeywords(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  const cleaned = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0 && item.length <= 80);
  const unique = Array.from(new Set(cleaned)).slice(0, 30);
  return unique.length > 0 ? unique : [...fallback];
}

export function normalizeLeadScoringConfig(raw: unknown): LeadScoringConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_LEAD_SCORING_CONFIG, intentKeywords: [...DEFAULT_INTENT_KEYWORDS], objectionKeywords: [...DEFAULT_OBJECTION_KEYWORDS] };
  }
  const obj = raw as Record<string, unknown>;
  const rawHot = typeof obj.hotMinScore === "number" && Number.isFinite(obj.hotMinScore) ? Math.round(obj.hotMinScore) : DEFAULT_LEAD_SCORING_CONFIG.hotMinScore;
  const hotMinScore = Math.max(2, Math.min(100, rawHot));
  const rawWarm = typeof obj.warmMinScore === "number" && Number.isFinite(obj.warmMinScore) ? Math.round(obj.warmMinScore) : DEFAULT_LEAD_SCORING_CONFIG.warmMinScore;
  const warmMinScore = Math.max(1, Math.min(hotMinScore - 1, rawWarm));
  const rubricPrompt = typeof obj.rubricPrompt === "string" && obj.rubricPrompt.trim()
    ? obj.rubricPrompt.trim().slice(0, 2000)
    : null;

  return {
    hotMinScore,
    warmMinScore,
    rubricPrompt,
    intentKeywords: normalizeKeywords(obj.intentKeywords, DEFAULT_INTENT_KEYWORDS),
    objectionKeywords: normalizeKeywords(obj.objectionKeywords, DEFAULT_OBJECTION_KEYWORDS),
  };
}

export function validateLeadScoringConfigInput(raw: unknown): LeadScoringConfig | null {
  if (raw === null) return null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Lead scoring rules must be an object.", "Provide valid lead scoring rules.");
  }
  const obj = raw as Record<string, unknown>;
  const hotRaw = obj.hotMinScore === undefined ? DEFAULT_LEAD_SCORING_CONFIG.hotMinScore : Number(obj.hotMinScore);
  const warmRaw = obj.warmMinScore === undefined ? DEFAULT_LEAD_SCORING_CONFIG.warmMinScore : Number(obj.warmMinScore);
  if (!Number.isInteger(hotRaw) || hotRaw < 2 || hotRaw > 100) {
    throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Hot minimum score is invalid.", "Hot minimum score must be an integer between 2 and 100.");
  }
  if (!Number.isInteger(warmRaw) || warmRaw < 1 || warmRaw >= hotRaw) {
    throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Warm minimum score is invalid.", "Warm minimum score must be an integer between 1 and less than Hot minimum score.");
  }
  const rubricPrompt = obj.rubricPrompt === undefined || obj.rubricPrompt === null
    ? null
    : typeof obj.rubricPrompt === "string"
      ? obj.rubricPrompt.trim().slice(0, 2000) || null
      : (() => { throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Scoring rubric must be text.", "Provide text for custom scoring instructions."); })();

  const parseKeywordInput = (val: unknown, fallback: string[]): string[] => {
    if (val === undefined) return [...fallback];
    if (typeof val === "string") {
      const items = val.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 30);
      return items.length > 0 ? Array.from(new Set(items)) : [...fallback];
    }
    if (Array.isArray(val)) return normalizeKeywords(val, fallback);
    throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Keyword list is invalid.", "Provide keywords as a comma-separated list or array.");
  };

  return {
    hotMinScore: hotRaw,
    warmMinScore: warmRaw,
    rubricPrompt,
    intentKeywords: parseKeywordInput(obj.intentKeywords, DEFAULT_INTENT_KEYWORDS),
    objectionKeywords: parseKeywordInput(obj.objectionKeywords, DEFAULT_OBJECTION_KEYWORDS),
  };
}

export function temperatureFromScore(score: number, config: LeadScoringConfig): "Hot" | "Warm" | "Cold" {
  if (score >= config.hotMinScore) return "Hot";
  if (score >= config.warmMinScore) return "Warm";
  return "Cold";
}
