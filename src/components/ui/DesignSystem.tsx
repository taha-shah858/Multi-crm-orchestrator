import React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";

/** Flagship Swiss-minimalist control tokens (Monochrome Linear / Vercel discipline). */
export const UI = {
  /** Near-black crisp primary CTA — unified across every module, zero color clutter. */
  btnPrimary:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-[#0D0E11] hover:bg-[#23262F] active:translate-y-px text-white font-medium text-[13px] px-3 py-1.5 transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
  /** Unified monochrome primary CTA for AI & highlight actions (no loud blue/purple buttons). */
  btnAccent:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-[#0D0E11] hover:bg-[#23262F] active:translate-y-px text-white font-medium text-[13px] px-3 py-1.5 transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
  /** Crisp hairline secondary button. */
  btnSecondary:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-white hover:bg-[#F7F8F9] active:translate-y-px text-[#1F2329] border border-[#D1D5DB] hover:border-[#B8BFC9] font-medium text-[13px] px-3 py-1.5 transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
  /** Quiet ghost button for inline table & toolbar actions. */
  btnGhost:
    "inline-flex items-center justify-center gap-1.5 rounded-[6px] text-[#4B5162] hover:text-[#0D0E11] hover:bg-[#F2F4F7] font-medium text-[12.5px] px-2.5 py-1.5 transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
  /** Quiet destructive action — neutral hairline at rest, subtle muted rose only on hover. */
  btnDanger:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-white hover:bg-rose-50/50 text-[#4B5162] hover:text-rose-700 border border-[#D1D5DB] hover:border-rose-300/80 font-medium text-[13px] px-3 py-1.5 transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
  input:
    "w-full rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] text-[#0D0E11] placeholder:text-[#9CA3AF] transition-colors duration-150 hover:border-[#B8BFC9] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 disabled:bg-[#F7F8F9] disabled:text-[#6E7485]",
  inputCompact:
    "w-full rounded-[6px] border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-[12.5px] text-[#0D0E11] placeholder:text-[#9CA3AF] transition-colors duration-150 hover:border-[#B8BFC9] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15 disabled:bg-[#F7F8F9] disabled:text-[#6E7485]",
  label: "block text-[12px] font-medium text-[#4B5162]",
  sectionTitle: "text-[13px] font-semibold text-[#0D0E11] tracking-[-0.01em]",
  pageContainer: "mx-auto max-w-[1440px] space-y-5 text-[#0D0E11] font-sans",
  flushPage: "flex min-h-full flex-col bg-white text-[#0D0E11] font-sans",
} as const;

export type SemanticTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_BADGE_STYLES: Record<SemanticTone, { badge: string; dot: string }> = {
  success: {
    badge: "bg-[#F7F8F9] text-[#374151] border-[#E5E7EB]",
    dot: "bg-[#10B981]",
  },
  warning: {
    badge: "bg-[#F7F8F9] text-[#374151] border-[#E5E7EB]",
    dot: "bg-[#D97706]",
  },
  danger: {
    badge: "bg-[#F7F8F9] text-[#374151] border-[#E5E7EB]",
    dot: "bg-[#E11D48]",
  },
  info: {
    badge: "bg-[#F7F8F9] text-[#374151] border-[#E5E7EB]",
    dot: "bg-[#525866]",
  },
  neutral: {
    badge: "bg-[#F7F8F9] text-[#4B5162] border-[#E5E7EB]",
    dot: "bg-[#9CA3AF]",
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
      label={score != null ? `${label} · ${score}` : label}
    />
  );
}

/** Keyboard shortcut keycap badge. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-[#D1D5DB] bg-white px-1 font-mono text-[10px] font-medium text-[#606673]">
      {children}
    </kbd>
  );
}

/** Attio / Linear-style compact workspace view header with crisp hairline bottom rule. */
export function PageHeader({
  title,
  description,
  icon,
  clientBadge,
  count,
  actions,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  clientBadge?: string | null;
  count?: number | string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {icon && (
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F3F4F6] text-[#4B5162]">
              {icon}
            </span>
          )}
          <h1 className="text-[19px] font-semibold tracking-[-0.025em] text-[#0D0E11] sm:text-[21px]">
            {title}
          </h1>
          {count !== undefined && (
            <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#606673]">
              {count}
            </span>
          )}
          {clientBadge && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[11.5px] font-medium text-[#4B5162]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#4F46E5]" />
              {clientBadge}
            </span>
          )}
        </div>
        {description && (
          <p className="max-w-2xl text-[13px] text-[#606673]">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}

/** Linear-style segmented control bar for tabs & view switches. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<{ value: T; label: string; count?: number }>;
}) {
  return (
    <div
      role="tablist"
      className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all duration-150 cursor-pointer ${
              active
                ? "bg-white text-[#0D0E11] shadow-[0_1px_2px_rgba(13,14,17,0.06)] ring-1 ring-[#E5E7EB]"
                : "text-[#606673] hover:text-[#0D0E11]"
            }`}
          >
            <span>{option.label}</span>
            {option.count !== undefined && (
              <span
                className={`font-mono text-[10.5px] tabular-nums ${
                  active ? "text-[#4F46E5]" : "text-[#9CA3AF]"
                }`}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Attio-style right-side slide-over inspector drawer. */
export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerActions,
  widthClass = "max-w-xl",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  widthClass?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="dashboard-overlay flex justify-end" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`animate-drawer-in flex h-dvh w-full ${widthClass} flex-col border-l border-[#E5E7EB] bg-white shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-[#0D0E11]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-[12px] text-[#606673]">{subtitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#606673] transition-colors hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-16">{children}</div>
      </aside>
    </div>
  );
}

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
    success: "border-[#E5E7EB] bg-[#F9FAFB] text-[#1F2329]",
    error: "border-rose-200/80 bg-[#F9FAFB] text-[#1F2329]",
    warning: "border-[#E5E7EB] bg-[#F9FAFB] text-[#1F2329]",
    info: "border-[#E5E7EB] bg-[#F9FAFB] text-[#1F2329]",
  };
  const iconColors = {
    success: "text-[#10B981]",
    error: "text-[#E11D48]",
    warning: "text-[#D97706]",
    info: "text-[#606673]",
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
      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[12.5px] leading-relaxed ${styles[tone]} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColors[tone]}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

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
      className={`flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[#D1D5DB] bg-[#F9FAFB]/70 text-center ${
        compact ? "px-4 py-8" : "px-6 py-12"
      }`}
    >
      {icon && (
        <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#606673]">
          {icon}
        </div>
      )}
      <p className="text-[13.5px] font-semibold text-[#0D0E11]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-[#606673]">
          {description}
        </p>
      )}
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
      <div className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, index) => (
            <div key={index} className="h-3 w-16 animate-pulse rounded bg-[#E5E7EB]" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-[#F1F3F5]">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid items-center gap-4 px-4 py-3"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div
                key={colIndex}
                className={`h-3 animate-pulse rounded bg-[#F1F3F5] ${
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
