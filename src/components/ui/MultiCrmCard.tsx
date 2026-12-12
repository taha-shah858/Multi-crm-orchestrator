import React from "react";

interface MultiCrmCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

/** Hairline-bordered structural container — pure white surface, zero muddy drop shadow. */
export function MultiCrmCard({
  children,
  className = "",
  ...props
}: MultiCrmCardProps) {
  return (
    <div
      className={`bg-white border border-[#E5E7EB] rounded-[10px] p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/** Subtle recessed tonal block for grouping metadata without stacked elevation. */
export function MultiCrmInnerPanel({
  children,
  className = "",
  ...props
}: MultiCrmCardProps) {
  return (
    <div
      className={`bg-[#F7F8F9] border border-[#E5E7EB] rounded-lg p-3.5 ${className}`}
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

/** Restrained Linear/Attio semantic pill. */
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
    cyan: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]/70",
    info: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]/70",
    magenta: "bg-violet-50 text-violet-700 border-violet-200/80",
    purple: "bg-violet-50 text-violet-700 border-violet-200/80",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    warning: "bg-amber-50 text-amber-800 border-amber-200/80",
    danger: "bg-rose-50 text-rose-700 border-rose-200/80",
    neutral: "bg-[#F3F4F6] text-[#4B5162] border-[#E5E7EB]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 rounded-md border text-[11px] font-medium leading-4 tabular-nums ${variants[variant] ?? variants.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
