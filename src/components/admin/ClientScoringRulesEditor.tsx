"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  DEFAULT_INTENT_KEYWORDS,
  DEFAULT_LEAD_SCORING_CONFIG,
  DEFAULT_OBJECTION_KEYWORDS,
  type LeadScoringConfig,
} from "@/lib/ai/lead-scoring-config";

interface Props {
  clientId: string;
  clientName: string;
  initialConfig: LeadScoringConfig | null;
  mutate: (url: string, method: "POST" | "PATCH" | "DELETE", body: Record<string, unknown>, successMessage: string) => Promise<boolean>;
}

export function ClientScoringRulesEditor({ clientId, clientName, initialConfig, mutate }: Props) {
  const [open, setOpen] = useState(false);
  const [hotMinScore, setHotMinScore] = useState(initialConfig?.hotMinScore ?? DEFAULT_LEAD_SCORING_CONFIG.hotMinScore);
  const [warmMinScore, setWarmMinScore] = useState(initialConfig?.warmMinScore ?? DEFAULT_LEAD_SCORING_CONFIG.warmMinScore);
  const [rubricPrompt, setRubricPrompt] = useState(initialConfig?.rubricPrompt ?? "");
  const [intentKeywords, setIntentKeywords] = useState((initialConfig?.intentKeywords ?? DEFAULT_INTENT_KEYWORDS).join(", "));
  const [objectionKeywords, setObjectionKeywords] = useState((initialConfig?.objectionKeywords ?? DEFAULT_OBJECTION_KEYWORDS).join(", "));
  const [saving, setSaving] = useState(false);

  const hasCustom = Boolean(initialConfig);
  const coldMaxScore = Math.max(0, warmMinScore - 1);

  const handleColdMaxChange = (val: number) => {
    const clampedCold = Math.max(0, Math.min(hotMinScore - 2, Math.round(val) || 0));
    setWarmMinScore(clampedCold + 1);
  };

  const handleWarmMinChange = (val: number) => {
    const clampedWarm = Math.max(1, Math.min(hotMinScore - 1, Math.round(val) || 1));
    setWarmMinScore(clampedWarm);
  };

  const handleHotMinChange = (val: number) => {
    const clampedHot = Math.max(2, Math.min(100, Math.round(val) || 2));
    setHotMinScore(clampedHot);
    if (warmMinScore >= clampedHot) setWarmMinScore(clampedHot - 1);
  };

  const save = async () => {
    setSaving(true);
    const ok = await mutate(
      `/api/admin/clients/${clientId}`,
      "PATCH",
      {
        leadScoringConfig: {
          hotMinScore: Number(hotMinScore),
          warmMinScore: Number(warmMinScore),
          rubricPrompt: rubricPrompt.trim() || null,
          intentKeywords,
          objectionKeywords,
        },
      },
      `${clientName} AI scoring rules updated.`,
    );
    setSaving(false);
    if (ok) setOpen(false);
  };

  const resetDefaults = async () => {
    setSaving(true);
    const ok = await mutate(
      `/api/admin/clients/${clientId}`,
      "PATCH",
      { leadScoringConfig: null },
      `${clientName} AI scoring rules reset to defaults.`,
    );
    setSaving(false);
    if (ok) {
      setHotMinScore(DEFAULT_LEAD_SCORING_CONFIG.hotMinScore);
      setWarmMinScore(DEFAULT_LEAD_SCORING_CONFIG.warmMinScore);
      setRubricPrompt("");
      setIntentKeywords(DEFAULT_INTENT_KEYWORDS.join(", "));
      setObjectionKeywords(DEFAULT_OBJECTION_KEYWORDS.join(", "));
      setOpen(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#4F46E5]" />
          AI Lead Scoring Rules
        </span>
        <span className="text-[11px] text-slate-500">
          {hasCustom ? `Custom (Hot ≥ ${initialConfig?.hotMinScore}, Warm ≥ ${initialConfig?.warmMinScore}, Cold ≤ ${Math.max(0, (initialConfig?.warmMinScore ?? 55) - 1)})` : "Default (75 / 55 / ≤54)"}
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-200 p-3 text-xs font-sans">
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-red-700">Hot min ({hotMinScore}–100)</span>
              <input
                type="number"
                min={2}
                max={100}
                value={hotMinScore}
                onChange={(e) => handleHotMinChange(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-amber-700">Warm min ({warmMinScore}–{hotMinScore - 1})</span>
              <input
                type="number"
                min={1}
                max={hotMinScore - 1}
                value={warmMinScore}
                onChange={(e) => handleWarmMinChange(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-blue-700">Cold max (0–{coldMaxScore})</span>
              <input
                type="number"
                min={0}
                max={hotMinScore - 2}
                value={coldMaxScore}
                onChange={(e) => handleColdMaxChange(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-medium text-slate-600">Custom Gemini scoring rubric (optional)</span>
            <textarea
              rows={3}
              value={rubricPrompt}
              onChange={(e) => setRubricPrompt(e.target.value)}
              placeholder="e.g. Score 80+ only if budget >= $10k/mo and timeline is within 30 days. Penalize if no decision-maker is present."
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="block text-[11px] font-medium text-slate-600">Intent keywords (basic rules fallback)</span>
            <input
              type="text"
              value={intentKeywords}
              onChange={(e) => setIntentKeywords(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="block text-[11px] font-medium text-slate-600">Objection keywords (basic rules fallback)</span>
            <input
              type="text"
              value={objectionKeywords}
              onChange={(e) => setObjectionKeywords(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={saving || !hasCustom}
              onClick={() => void resetDefaults()}
              className="rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Reset defaults
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="rounded-[6px] bg-[#0D0E11] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#23262F] disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving…" : "Save rules"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
