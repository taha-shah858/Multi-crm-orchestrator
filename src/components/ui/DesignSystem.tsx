import React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";

/** Shared design-system class tokens for consistent interactive controls across all modules. */
export const UI = {
  btnPrimary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:translate-y-px text-white font-medium text-xs sm:text-sm px-3.5 py-2 transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  btnSecondary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 active:translate-y-px text-slate-700 hover:text-slate-900 border border-slate-300 font-medium text-xs sm:text-sm px-3.5 py-2 transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  btnGhost:
    "inline-flex items-center justify-center gap-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium text-xs sm:text-sm px-2.5 py-1.5 transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  btnDanger:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-medium text-xs sm:text-sm px-3.5 py-2 transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
  input:
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50 disabled:text-slate-500",
  inputCompact:
    "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 transition-colors duration-150 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50 disabled:text-slate-500",
  label: "block text-xs font-medium text-slate-700",
  sectionTitle: "text-sm font-semibold text-slate-900 tracking-tight",
  pageContainer: "mx-auto max-w-[1440px] space-y-5 text-slate-900 font-sans",
} as const;

export type SemanticTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_BADGE_STYLES: Record<SemanticTone, { badge: string; dot: string }> = {
  success: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  warning: {
    badge: "bg-amber-50 text-amber-800 border-amber-200/80",
    dot: "bg-amber-500",
  },
  danger: {
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
  },
  info: {
    badge: "bg-blue-50 text-blue-700 border-blue-200/80",
    dot: "bg-blue-500",
  },
  neutral: {
    badge: "bg-slate-100 text-slate-700 border-slate-200/80",
    dot: "bg-slate-400",
  },
};

export function StatusBadge({
  label,
  tone = "neutral",
  dot = true,
  className = "",
}: {
  label: React.ReactNode;
  tone?: SemanticTone;
  dot?: boolean;
  className?: string;
}) {
  const style = TONE_BADGE_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 tabular-nums ${style.badge} ${className}`}
    >
      {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />}
      {label}
    </span>
  );
}

/** Semantic lead temperature badge (replaces raw emoji indicators). */
export function TemperatureBadge({
  temperature,
  score,
}: {
  temperature: string;
  score?: number | null;
}) {
  const normalized = temperature?.toLowerCase();
  const tone: SemanticTone =
    normalized === "hot" ? "danger" : normalized === "warm" ? "warning" : "info";
  const label =
    normalized === "hot" ? "Hot" : normalized === "warm" ? "Warm" : "Cold";
  return (
    <StatusBadge
      tone={tone}
      label={score != null ? `${label} · ${score}/100` : label}
    />
  );
}

/** Standard utilitarian page header without decorative eyebrows or kickers. */
export function PageHeader({
  title,
  description,
  icon,
  clientBadge,
  actions,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  clientBadge?: string | null;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          {icon && (
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80">
              {icon}
            </span>
          )}
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            {title}
          </h1>
          {clientBadge && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              {clientBadge}
            </span>
          )}
        </div>
        {description && (
          <p className="max-w-2xl text-sm text-slate-500">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}

/** Unified high-contrast inline feedback banner. */
export function InlineAlert({
  tone,
  children,
  className = "",
}: {
  tone: "success" | "error" | "warning" | "info";
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-rose-200 bg-rose-50 text-rose-800",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  };
  const Icon =
    tone === "success"
      ? CheckCircle2
      : tone === "error"
      ? AlertCircle
      : tone === "warning"
      ? AlertTriangle
      : Info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm ${styles[tone]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Composed empty state with icon, guidance, and optional CTA. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-center ${
        compact ? "px-4 py-8" : "px-6 py-12"
      }`}
    >
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500">
          {icon}
        </div>
      )}
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** High-density skeleton table rows for loading states. */
export function TableSkeleton({
  rows = 5,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, index) => (
            <div key={index} className="h-3 w-20 animate-pulse rounded bg-slate-200" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid items-center gap-4 px-4 py-3.5"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div
                key={colIndex}
                className={`h-3.5 animate-pulse rounded bg-slate-100 ${
                  colIndex === 0 ? "w-4/5" : "w-3/5"
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
