"use client";

import { Cpu, SlidersHorizontal, Sparkles } from "lucide-react";

export type AiEngineChoice = "AUTO" | "FALLBACK_LLM" | "RULES_ENGINE" | "TEMPLATE";

interface Props {
  value: AiEngineChoice;
  onChange: (value: AiEngineChoice) => void;
  fallbackMode: "RULES_ENGINE" | "TEMPLATE";
  disabled?: boolean;
  compact?: boolean;
}

export function AiEngineSelector({ value, onChange, fallbackMode, disabled = false, compact = false }: Props) {
  const basicLabel = fallbackMode === "RULES_ENGINE" ? "Basic Rules" : "Template";
  const options: Array<{ id: AiEngineChoice; label: string; icon: typeof Sparkles }> = [
    { id: "AUTO", label: "Auto (Gemini first)", icon: Sparkles },
    { id: "FALLBACK_LLM", label: "Use Our LLM", icon: Cpu },
    { id: fallbackMode, label: basicLabel, icon: SlidersHorizontal },
  ];

  const hint =
    value === "AUTO"
      ? `Priority: Gemini → Our LLM → ${basicLabel}`
      : value === "FALLBACK_LLM"
      ? "Skips Gemini and uses your fine-tuned LLM directly."
      : `Runs offline ${basicLabel.toLowerCase()} without calling Gemini or Our LLM.`;

  return (
    <div className={compact ? "space-y-1" : "space-y-1.5"}>
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#606673]">AI Engine</span>
        <div
          role="radiogroup"
          aria-label="AI Engine"
          className="inline-flex rounded-[7px] border border-[#E5E7EB] bg-[#F7F8F9] p-0.5"
        >
          {options.map((opt) => {
            const Icon = opt.icon;
            const active = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => onChange(opt.id)}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? opt.id === "FALLBACK_LLM"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-[#4F46E5] text-white shadow-2xs"
                    : "text-[#4B5162] hover:bg-white hover:text-[#0D0E11]"
                }`}
              >
                <Icon className="h-3 w-3" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[11px] text-[#606673]">{hint}</p>
    </div>
  );
}
