"use client";

import type { ReactNode } from "react";
import type { CurrencyTotals } from "@/lib/operations/reconciliation";

export interface ReportDates { from: string; to: string; }
export function reportQuery(dates: ReportDates) {
  const params = new URLSearchParams();
  if (dates.from) params.set("from", dates.from);
  if (dates.to) params.set("to", dates.to);
  return params.toString();
}

export function currencySummary(totals: CurrencyTotals[], field: "expectedCents" | "receivedCents" | "pendingCents") {
  return totals.map(total => `${total.currency} ${new Intl.NumberFormat(undefined, { style: "currency", currency: total.currency }).format(total[field] / 100)}`).join(" · ") || "—";
}

export async function downloadCommissionReport(url: string) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error?.message ?? "The commission report could not be exported.");
  }
  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "commission-reconciliation.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function ReconciliationControls({
  dates,
  onChange,
  children,
}: {
  dates: ReportDates;
  onChange: (dates: ReportDates) => void;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-xs font-medium text-slate-600">
          <span className="block">Closed from (UTC)</span>
          <input
            type="date"
            value={dates.from}
            max={dates.to || undefined}
            onChange={(event) => onChange({ ...dates, from: event.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600">
          <span className="block">Closed through (UTC)</span>
          <input
            type="date"
            value={dates.to}
            min={dates.from || undefined}
            onChange={(event) => onChange({ ...dates, to: event.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </label>
        {(dates.from || dates.to) && (
          <button
            type="button"
            onClick={() => onChange({ from: "", to: "" })}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
          >
            Reset dates
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
