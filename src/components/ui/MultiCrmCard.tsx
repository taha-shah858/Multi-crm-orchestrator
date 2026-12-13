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

/** Unified quiet monochrome hairline pill (zero rainbow clutter). */
export function MultiCrmTag({
  children,
  className = "",
}: {
  children: React.ReactNode;
  variant?: MultiCrmTagVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 rounded-md border border-[#E5E7EB] bg-[#F7F8F9] text-[#374151] text-[11px] font-medium leading-4 tabular-nums ${className}`}
    >
      {children}
    </span>
  );
}
