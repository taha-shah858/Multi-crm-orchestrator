"use client";

import { useState } from "react";

export interface BarDatum {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  meta?: string;
  color?: string;
}

/** Crisp Attio/Linear interactive horizontal bar chart with hover readout. */
export function InteractiveBarChart({
  data,
  unit = "",
  emptyLabel = "No data available.",
}: {
  data: BarDatum[];
  unit?: string;
  emptyLabel?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!data.length) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-[#606673]">
        {emptyLabel}
      </p>
    );
  }

  const maxValue = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const active = data.find((d) => d.id === hoveredId) ?? null;

  return (
    <div className="space-y-3 p-4">
      {/* Live Hover Readout Strip */}
      <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2 rounded-[7px] border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1 text-[11.5px]">
        {active ? (
          <>
            <span className="min-w-0 truncate font-medium text-[#0D0E11]">
              {active.label}
              {active.meta ? (
                <span className="ml-1.5 font-normal text-[#606673]">· {active.meta}</span>
              ) : null}
            </span>
            <span className="shrink-0 font-mono font-semibold tabular-nums text-[#4F46E5]">
              {active.displayValue}
              {unit ? ` ${unit}` : ""}
              {total > 0 ? ` (${Math.round((active.value / total) * 100)}%)` : ""}
            </span>
          </>
        ) : (
          <>
            <span className="text-[#606673]">Hover any bar to inspect share</span>
            <span className="font-mono tabular-nums text-[#606673]">
              Total: {total.toLocaleString()}
              {unit ? ` ${unit}` : ""}
            </span>
          </>
        )}
      </div>

      {/* Crisp Interactive Bars (Zero stub when value is 0) */}
      <div className="space-y-2">
        {data.map((item) => {
          const pct = item.value <= 0 ? 0 : Math.max(2, (item.value / maxValue) * 100);
          const isHovered = hoveredId === item.id;
          const isDimmed = hoveredId !== null && !isHovered;
          return (
            <div
              key={item.id}
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`group rounded-[7px] px-2 py-1.5 transition-all duration-150 ${
                isHovered ? "bg-[#F7F8F9]" : ""
              } ${isDimmed ? "opacity-55" : "opacity-100"}`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
                <span className="truncate font-medium text-[#0D0E11]">{item.label}</span>
                <span className="shrink-0 font-mono text-[11.5px] font-medium tabular-nums text-[#4B5162]">
                  {item.displayValue}
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-[#EEF0F3]"
                role="img"
                aria-label={`${item.label}: ${item.displayValue}`}
              >
                {pct > 0 && (
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${pct}%`,
                      backgroundColor:
                        item.color ??
                        (isHovered ? "var(--accent-hover, #4338CA)" : "var(--accent, #4F46E5)"),
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  color: string;
}

/** Crisp SVG Ring/Donut Chart with safe center fit and non-clipping legend. */
export function InteractiveDonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const arcs = segments.map((segment) => {
    const fraction = total > 0 ? Math.max(0, segment.value) / total : 0;
    const length = fraction * circumference;
    const offset = -cumulative * circumference;
    cumulative += fraction;
    return { segment, length, offset, pct: Math.round(fraction * 100) };
  });

  const activeArc = arcs.find((a) => a.segment.id === hoveredId) ?? null;
  const displayCenterValue = activeArc ? `${activeArc.pct}%` : centerValue;
  const displayCenterLabel = activeArc ? activeArc.segment.label : centerLabel;
  const centerValueSize =
    displayCenterValue.length > 8
      ? "text-[11px]"
      : displayCenterValue.length > 5
      ? "text-[13px]"
      : "text-[16px]";

  return (
    <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-center">
      <div className="relative h-28 w-28 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="var(--border-subtle, #EEF0F3)"
            strokeWidth="10"
          />
          {total > 0 &&
            arcs.map(({ segment, length, offset }) => {
              const isHovered = hoveredId === segment.id;
              return (
                <circle
                  key={segment.id}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={isHovered ? 12 : 10}
                  strokeDasharray={`${length} ${circumference}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setHoveredId(segment.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="cursor-pointer transition-all duration-150"
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <span
            className={`max-w-[72px] truncate font-mono font-semibold leading-tight tabular-nums text-[#0D0E11] ${centerValueSize}`}
          >
            {displayCenterValue}
          </span>
          <span className="mt-0.5 max-w-[70px] truncate text-[10px] font-medium text-[#606673]">
            {displayCenterLabel}
          </span>
        </div>
      </div>

      <div className="min-w-0 w-full flex-1 space-y-1.5">
        {arcs.map(({ segment, pct }) => {
          const isHovered = hoveredId === segment.id;
          return (
            <div
              key={segment.id}
              onMouseEnter={() => setHoveredId(segment.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-[7px] px-2.5 py-1.5 text-[12px] transition-colors ${
                isHovered ? "bg-[#F7F8F9]" : ""
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <span className="truncate font-medium text-[#0D0E11]">{segment.label}</span>
              </span>
              <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-[#4B5162]">
                {segment.displayValue}
                <span className="ml-1 text-[#868C98]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Segmented payout reconciliation bar (Received vs Pending). */
export function PayoutBreakdownBar({
  receivedCents,
  pendingCents,
  receivedLabel,
  pendingLabel,
}: {
  receivedCents: number;
  pendingCents: number;
  receivedLabel: string;
  pendingLabel: string;
}) {
  const total = Math.max(0, receivedCents) + Math.max(0, pendingCents);
  const receivedPct = total > 0 ? Math.round((receivedCents / total) * 100) : 0;
  const pendingPct = total > 0 ? 100 - receivedPct : 0;

  return (
    <div className="space-y-2.5 rounded-[10px] border border-[#E5E7EB] bg-white px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="font-semibold text-[#0D0E11]">Payout reconciliation progress</span>
        <span className="font-mono text-[11.5px] tabular-nums text-[#606673]">
          {total > 0 ? `${receivedPct}% collected · ${pendingPct}% pending` : "No commission volume yet"}
        </span>
      </div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
        {total > 0 && (
          <>
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${receivedPct}%` }}
              title={`Received: ${receivedLabel} (${receivedPct}%)`}
            />
            <div
              className="h-full bg-[#4F46E5] transition-all duration-300"
              style={{ width: `${pendingPct}%` }}
              title={`Pending: ${pendingLabel} (${pendingPct}%)`}
            />
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 text-[#4B5162]">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Received:{" "}
          <strong className="font-mono font-semibold tabular-nums text-[#0D0E11]">
            {receivedLabel}
          </strong>
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#4B5162]">
          <span className="h-2 w-2 rounded-full bg-[#4F46E5]" />
          Pending:{" "}
          <strong className="font-mono font-semibold tabular-nums text-[#0D0E11]">
            {pendingLabel}
          </strong>
        </span>
      </div>
    </div>
  );
}
