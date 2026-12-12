import React from "react";

interface MultiCrmCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

/** Utilitarian surface container — crisp 1px slate border on white elevated surface. */
export function MultiCrmCard({
  children,
  className = "",
  ...props
}: MultiCrmCardProps) {
  return (
    <div
      className={`bg-white border border-slate-200/90 rounded-xl p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/** Recessed structural panel — subtle slate-50 surface for nested grouping without stacked shadows. */
export function MultiCrmInnerPanel({
  children,
  className = "",
  ...props
}: MultiCrmCardProps) {
  return (
    <div
      className={`bg-slate-50/80 border border-slate-200/80 rounded-lg p-3.5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export type MultiCrmTagVariant =
  | "cyan"
  | "magenta"
  | "purple"
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

/** Unified semantic status badge — single-line, accessible contrast, crisp hairline border. */
export function MultiCrmTag({
  children,
  variant = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  variant?: MultiCrmTagVariant;
  className?: string;
}) {
  const variants: Record<MultiCrmTagVariant, string> = {
    cyan: "bg-blue-50 text-blue-700 border-blue-200/80",
    info: "bg-blue-50 text-blue-700 border-blue-200/80",
    magenta: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    purple: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    warning: "bg-amber-50 text-amber-800 border-amber-200/80",
    danger: "bg-rose-50 text-rose-700 border-rose-200/80",
    neutral: "bg-slate-100 text-slate-700 border-slate-200/80",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 rounded-md border text-[11px] font-medium leading-4 tabular-nums ${variants[variant] ?? variants.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
