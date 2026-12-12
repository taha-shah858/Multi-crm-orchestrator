"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import TimeLedgerEditor from "@/components/operations/TimeLedgerEditor";
import { Clock3, Download, Plus, RefreshCw } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { TIME_LOG_UPDATED_EVENT } from "@/components/operations/ActiveTimeTracker";
import { formatTrackedTime } from "@/lib/operations/time-tracking-policy";
import {
  EmptyState,
  InlineAlert,
  PageHeader,
  StatusBadge,
  TableSkeleton,
  UI,
} from "@/components/ui/DesignSystem";

export interface TimeReport {
  clients: { id: string; name: string; hourlyRateCents: number | null; hourlyRateCurrency: string }[];
  summaries: {
    id: string;
    name: string;
    seconds: number;
    hourlyRateCents: number | null;
    hourlyRateCurrency: string;
    expectedPayCents: number | null;
    logCount: number;
  }[];
  logs: {
    id: string;
    clientAccountId: string;
    clientName: string;
    seconds: number;
    minutes: number;
    trackedSeconds: number;
    contactId: string | null;
    description: string;
    loggedAt: string;
    source: string;
    isManualOverride: boolean;
  }[];
  page: number;
  pageSize: number;
  logCount: number;
  totalSeconds: number;
  totalExpectedPayCents: number | null;
  expectedPayByCurrency: { currency: string; expectedPayCents: number }[];
  unratedClientCount: number;
}

const money = (cents: number | null, currency: string) =>
  cents === null ? "Set hourly rate" : `${currency} ${(cents / 100).toFixed(2)}`;

export default function TimeAuditPage() {
  const { user, activeClientAccount, isClientAccountReady } = useClientAccount();
  const [allClients, setAllClients] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<TimeReport | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hourlyRate, setHourlyRate] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [editingLog, setEditingLog] = useState<TimeReport["logs"][number] | null>(null);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const generation = useRef(0);
  const rateLoaded = useRef("");
  const [rateClientId, setRateClientId] = useState("");

  const query = useCallback(
    (wholeAgency = false) => {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (!wholeAgency && !allClients) params.set("clientId", activeClientAccount.id);
      params.set("page", String(page));
      return params;
    },
    [from, to, allClients, activeClientAccount.id, page],
  );

  const load = useCallback(
    async (silent = false) => {
      if (!isClientAccountReady || user?.role !== "AGENT") return;
      const current = ++generation.current;
      if (!silent) setLoading(true);
      try {
        const response = await fetch(`/api/time-audit?${query()}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        });
        const payload = await response.json();
        if (!response.ok || !payload.success) {
          throw new Error(payload.error?.message || "Time audit could not be loaded.");
        }
        if (current !== generation.current) return;
        setReport(payload.report);
        setError("");
        if (rateLoaded.current !== activeClientAccount.id) {
          const rate = payload.report.clients.find(
            (client: TimeReport["clients"][number]) => client.id === activeClientAccount.id,
          );
          setHourlyRate(rate?.hourlyRateCents == null ? "" : (rate.hourlyRateCents / 100).toFixed(2));
          setCurrency(rate?.hourlyRateCurrency ?? "USD");
          rateLoaded.current = activeClientAccount.id;
          setRateClientId(activeClientAccount.id);
        }
      } catch (err) {
        if (current === generation.current) {
          setError(err instanceof Error ? err.message : "Time audit could not be loaded.");
        }
      } finally {
        if (current === generation.current) setLoading(false);
      }
    },
    [isClientAccountReady, user?.role, query, activeClientAccount.id],
  );

  useEffect(() => {
    queueMicrotask(() => void load());
    const refresh = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    window.addEventListener(TIME_LOG_UPDATED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 20000);
    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener(TIME_LOG_UPDATED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);

  async function saveRate(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/time-audit", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hourlyRate, currency, clientAccountId: rateClientId }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.error?.message || "Hourly rate could not be saved.");
      }
      setNotice(`Hourly rate saved for ${activeClientAccount.name}. Expected pay has been recalculated.`);
      window.dispatchEvent(new Event(TIME_LOG_UPDATED_EVENT));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hourly rate could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (user && user.role !== "AGENT") {
    return (
      <div className={UI.pageContainer}>
        <InlineAlert tone="info">Open Time Audit from the agent workspace.</InlineAlert>
      </div>
    );
  }

  const visibleReport =
    loading || (!allClients && report?.summaries.some((client) => client.id !== activeClientAccount.id))
      ? null
      : report;
  const scope = allClients ? "All assigned clients" : activeClientAccount.name;
  const exportParams = query(true);
  exportParams.set("format", "csv");
  exportParams.delete("page");
  const unavailable = loading || !isClientAccountReady ? "Loading…" : error ? "Unavailable" : "No data";

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Time Audit"
        description="Track active work sessions, manage per-client hourly rates, and reconcile logged time."
        icon={<Clock3 className="h-4 w-4" />}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <>
            <button type="button" className={UI.btnSecondary} onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh
            </button>
            <a
              className={UI.btnSecondary}
              href={isClientAccountReady ? `/api/time-audit?${exportParams}` : undefined}
              download="all-client-time-audit.csv"
              aria-disabled={!isClientAccountReady}
            >
              <Download className="h-3.5 w-3.5" />Export CSV
            </a>
            <button
              type="button"
              className={UI.btnPrimary}
              disabled={!isClientAccountReady}
              onClick={() => {
                setEditingLog(null);
                setLedgerOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />Add time log
            </button>
          </>
        }
      />

      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {notice && <InlineAlert tone="success">{notice}</InlineAlert>}

      {/* Summary KPI Strip */}
      <section className="grid grid-cols-1 divide-y divide-[#E5E7EB] overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
        {[
          { label: "Client scope", value: scope },
          {
            label: "Total time spent",
            value: visibleReport ? formatTrackedTime(visibleReport.totalSeconds) : unavailable,
            mono: true,
          },
          {
            label: "Expected pay",
            value: visibleReport
              ? visibleReport.expectedPayByCurrency
                  .map((total) => money(total.expectedPayCents, total.currency))
                  .join(" + ") || "Set client hourly rate"
              : unavailable,
          },
        ].map((metric) => (
          <div key={metric.label} className="px-4 py-3.5">
            <p className="text-[11.5px] font-medium text-[#606673]">{metric.label}</p>
            <p
              className={`mt-1 text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-[#0D0E11] ${
                metric.mono ? "font-mono" : ""
              }`}
            >
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      {/* Filters & Rate Settings Row */}
      <div className="grid gap-4 xl:grid-cols-12">
        <form onSubmit={saveRate} className="rounded-[10px] border border-[#E5E7EB] bg-white p-4 xl:col-span-5">
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">Hourly rate · {activeClientAccount.name}</h2>
          <div className="mt-3 flex flex-wrap items-end gap-2.5">
            <label className="min-w-[120px] flex-1 space-y-1">
              <span className={UI.label}>Rate</span>
              <input
                className={`${UI.inputCompact} tabular-nums`}
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                required
                value={hourlyRate}
                onChange={(event) => setHourlyRate(event.target.value)}
                placeholder="30.00"
              />
            </label>
            <label className="w-24 space-y-1">
              <span className={UI.label}>Currency</span>
              <input
                className={`${UI.inputCompact} uppercase`}
                maxLength={3}
                pattern="[A-Za-z]{3}"
                required
                value={currency}
                onChange={(event) => setCurrency(event.target.value.toUpperCase())}
              />
            </label>
            <button
              type="submit"
              className={UI.btnPrimary}
              disabled={saving || !isClientAccountReady || rateClientId !== activeClientAccount.id}
            >
              {saving ? "Saving…" : "Save rate"}
            </button>
          </div>
        </form>

        <section
          className="rounded-[10px] border border-[#E5E7EB] bg-white p-4 xl:col-span-7"
          aria-label="Report filters"
        >
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">Report filters</h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="space-y-1">
              <span className={UI.label}>Client view</span>
              <select
                className={UI.inputCompact}
                value={allClients ? "ALL" : "CURRENT"}
                onChange={(event) => {
                  setAllClients(event.target.value === "ALL");
                  setPage(1);
                }}
              >
                <option value="CURRENT">Current: {activeClientAccount.name}</option>
                <option value="ALL">All assigned clients</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className={UI.label}>From (UTC)</span>
              <input
                className={`${UI.inputCompact} tabular-nums`}
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="space-y-1">
              <span className={UI.label}>To (UTC)</span>
              <input
                className={`${UI.inputCompact} tabular-nums`}
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
        </section>
      </div>

      {/* Time per client table */}
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">Time per client</h2>
        </div>
        {loading && !visibleReport ? (
          <div className="p-4"><TableSkeleton rows={3} columns={6} /></div>
        ) : visibleReport?.summaries.length ? (
          <div className="overflow-x-auto">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Time (mm:ss)</th>
                  <th>Hours</th>
                  <th>Hourly rate</th>
                  <th>Expected pay</th>
                  <th className="text-right">Logs</th>
                </tr>
              </thead>
              <tbody>
                {visibleReport.summaries.map((client) => (
                  <tr key={client.id}>
                    <td className="font-medium text-slate-900">{client.name}</td>
                    <td className="font-mono text-xs tabular-nums">{formatTrackedTime(client.seconds)}</td>
                    <td className="tabular-nums text-slate-600">{(client.seconds / 3600).toFixed(4)}</td>
                    <td className="tabular-nums text-slate-600">
                      {money(client.hourlyRateCents, client.hourlyRateCurrency)}
                    </td>
                    <td className="font-medium tabular-nums text-slate-900">
                      {money(client.expectedPayCents, client.hourlyRateCurrency)}
                    </td>
                    <td className="text-right tabular-nums text-slate-600">{client.logCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <EmptyState compact title="No client summaries yet" description="Active and manual time entries appear here once recorded." />
          </div>
        )}
      </section>

      {/* Time ledger table */}
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-semibold text-[#0D0E11]">Time ledger</h2>
            <StatusBadge dot={false} tone="neutral" label={`${visibleReport?.logCount ?? 0} logs`} />
          </div>
          <button
            type="button"
            className={UI.btnSecondary}
            disabled={!isClientAccountReady}
            onClick={() => {
              setEditingLog(null);
              setLedgerOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />Add manual time log
          </button>
        </div>

        {loading && !visibleReport ? (
          <div className="p-4"><TableSkeleton rows={5} columns={6} /></div>
        ) : visibleReport?.logs.length ? (
          <div className="overflow-x-auto">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Logged at (UTC)</th>
                  <th>Description</th>
                  <th>Source</th>
                  <th>Duration</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleReport.logs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-medium text-slate-900">{log.clientName}</td>
                    <td className="whitespace-nowrap font-mono text-xs tabular-nums text-slate-600">
                      {log.loggedAt.slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="max-w-xs truncate text-slate-700">{log.description}</td>
                    <td>
                      <StatusBadge
                        dot={false}
                        tone={log.isManualOverride ? "warning" : log.source === "AUTO" ? "success" : "info"}
                        label={`${log.source === "AUTO" ? "Automatic" : "Manual"}${log.isManualOverride ? " · Corrected" : ""}`}
                      />
                    </td>
                    <td className="font-mono text-xs font-medium tabular-nums text-slate-900">
                      {formatTrackedTime(log.seconds)}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className={UI.btnGhost}
                        onClick={() => {
                          setEditingLog(log);
                          setLedgerOpen(true);
                        }}
                      >
                        Correct
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              compact
              icon={<Clock3 className="h-5 w-5" />}
              title="No work logs in this period"
              description="Automatic work tracking logs time while you work, or add a manual entry."
            />
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs">
          <span className="font-medium tabular-nums text-slate-600">Page {page}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={UI.btnSecondary}
              disabled={page === 1 || loading}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className={UI.btnSecondary}
              disabled={!visibleReport || page * visibleReport.pageSize >= visibleReport.logCount}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {ledgerOpen && (
        <TimeLedgerEditor
          log={editingLog}
          onClose={() => setLedgerOpen(false)}
          onSaved={() => {
            setLedgerOpen(false);
            window.dispatchEvent(new Event("crm:time-ledger-changed"));
            window.dispatchEvent(new Event(TIME_LOG_UPDATED_EVENT));
          }}
        />
      )}
    </div>
  );
}
