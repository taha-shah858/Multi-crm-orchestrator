"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Layers,
  PhoneCall,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import { EmptyState, InlineAlert, PageHeader, StatusBadge, UI } from "@/components/ui/DesignSystem";

interface Dashboard {
  success: boolean;
  updatedAt: string;
  clients: { id: string; name: string }[];
  metrics: { agencyLeads: number; callsToday: number; analyses: number; closedDeals: number };
  connections: {
    id: string;
    provider: string;
    ownershipType: string;
    status: string;
    lastSyncAt: string | null;
    clientAccount: { name: string } | null;
  }[];
  calendars: { id: string; provider: string; status: string }[];
  appointments: {
    id: string;
    title: string;
    startTime: string;
    provider: string;
    calendarSyncStatus: string;
    clientAccount: { name: string };
  }[];
  interactions: {
    id: string;
    subject: string | null;
    type: string;
    source: string;
    occurredAt: string;
    clientAccount: { name: string };
  }[];
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const formatLabel = (value: string) => value.replaceAll("_", " ").toLowerCase();

function statusTone(value: string): "success" | "warning" | "danger" | "neutral" {
  if (["CONNECTED", "SYNCED"].includes(value)) return "success";
  if (["LOCAL_ONLY"].includes(value)) return "neutral";
  if (["FAILED", "ERROR", "DISCONNECTED"].includes(value)) return "danger";
  return "warning";
}

export default function HomeDashboard() {
  const { user, activeClientAccount } = useClientAccount();
  const cacheScope = `agent:${user?.id ?? ""}:${activeClientAccount.id}`;
  const [data, setData] = useState<Dashboard | null>(() =>
    getCachedApiValue<Dashboard>(cacheScope, "/api/agent-dashboard"),
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => !getCachedApiValue<Dashboard>(cacheScope, "/api/agent-dashboard"));
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const cached = getCachedApiValue<Dashboard>(cacheScope, "/api/agent-dashboard");
    if (cached) setData(cached);
    const load = async () => {
      if (!cached) setLoading(true);
      setError(null);
      try {
        const payload = await fetchCachedApiJson<Dashboard>(cacheScope, "/api/agent-dashboard", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setData(payload);
      } catch (reason) {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Your dashboard could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [refreshKey, cacheScope]);

  const metrics = [
    { title: "Unified agency leads", value: data?.metrics.agencyLeads, icon: Users, href: "/leads" },
    { title: "Calls today", value: data?.metrics.callsToday, icon: PhoneCall, href: "/timeline" },
    { title: "Lead analyses", value: data?.metrics.analyses, icon: Sparkles, href: "/copilot" },
    { title: "Closed deals", value: data?.metrics.closedDeals, icon: CheckCircle2, href: "/operations" },
  ];

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Operations Hub"
        description={user ? `Welcome back, ${user.name}.` : "Your multi-CRM operational overview."}
        icon={<Activity className="h-4 w-4 text-blue-600" />}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <>
            <Link className={UI.btnSecondary} href="/integrations">
              Integrations
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </Link>
            <button
              type="button"
              className={UI.btnSecondary}
              disabled={loading}
              onClick={() => {
                invalidateApiCache("/api/agent-dashboard", cacheScope);
                setRefreshKey((value) => value + 1);
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          </>
        }
      />

      {error && (
        <InlineAlert tone="error">
          {error}
          {data ? " Showing your last loaded data." : ""}
        </InlineAlert>
      )}

      {data?.clients.length === 0 && (
        <InlineAlert tone="warning">
          <p className="font-semibold">Waiting for client assignment</p>
          <p className="mt-0.5 text-xs">
            Your account is active. An administrator needs to assign a client account before you can work with agency leads and client records.
          </p>
        </InlineAlert>
      )}

      {/* High-density KPI Strip (single divided container instead of 4 floating heavy cards) */}
      <section
        aria-label="Saved workspace metrics"
        className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Link
              key={metric.title}
              href={metric.href}
              className="group flex flex-col justify-between p-4 transition-colors hover:bg-slate-50/80"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <span className="truncate">{metric.title}</span>
                <Icon className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-blue-600" />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                {loading && metric.value === undefined ? (
                  <div className="h-7 w-14 animate-pulse rounded bg-slate-100" />
                ) : (
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {metric.value?.toLocaleString() ?? "—"}
                  </p>
                )}
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-colors group-hover:text-blue-600" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Main 2-column operational panels */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">CRM connections</h2>
            </div>
            <Link className="text-xs font-medium text-blue-600 hover:text-blue-700" href="/integrations">
              Manage
            </Link>
          </div>
          <div className="border-b border-slate-100 bg-white px-4 py-2 text-xs text-slate-500">
            HubSpot: agency · Zoho: assigned clients · ClickUp: your account
          </div>
          <div className="divide-y divide-slate-100">
            {loading && !data ? (
              <div className="space-y-3 p-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : data?.connections.length ? (
              data.connections.map((connection) => (
                <div
                  key={connection.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">{connection.provider}</p>
                      <span className="text-xs text-slate-500">
                        {connection.clientAccount?.name ??
                          (connection.ownershipType === "COMPANY" ? "Agency" : "Your account")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                      {connection.lastSyncAt
                        ? `Last sync ${formatDate(connection.lastSyncAt)}`
                        : "No completed sync recorded"}
                    </p>
                  </div>
                  <StatusBadge
                    tone={statusTone(connection.status)}
                    label={<span className="capitalize">{formatLabel(connection.status)}</span>}
                  />
                </div>
              ))
            ) : (
              <div className="p-4">
                <EmptyState
                  compact
                  title="No CRM connections available"
                  description="Connect your personal ClickUp account or ask an administrator to link HubSpot and Zoho."
                  action={
                    <Link href="/integrations" className={UI.btnSecondary}>
                      Open Integrations
                    </Link>
                  }
                />
              </div>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">Upcoming meetings</h2>
            </div>
            <Link className="text-xs font-medium text-blue-600 hover:text-blue-700" href="/calendar">
              Calendar Planner
            </Link>
          </div>
          {data?.calendars.length ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2">
              {data.calendars.map((calendar) => (
                <StatusBadge
                  key={calendar.id}
                  tone={statusTone(calendar.status)}
                  label={`${calendar.provider} · ${formatLabel(calendar.status)}`}
                />
              ))}
            </div>
          ) : null}
          <div className="divide-y divide-slate-100">
            {loading && !data ? (
              <div className="space-y-3 p-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : data?.appointments.length ? (
              data.appointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{appointment.title}</p>
                    <p className="mt-0.5 truncate text-xs tabular-nums text-slate-500">
                      {formatDate(appointment.startTime)} · {appointment.clientAccount.name} · {appointment.provider}
                    </p>
                  </div>
                  <StatusBadge
                    tone={statusTone(appointment.calendarSyncStatus)}
                    label={<span className="capitalize">{formatLabel(appointment.calendarSyncStatus)}</span>}
                  />
                </div>
              ))
            ) : (
              <div className="p-4">
                <EmptyState
                  compact
                  title="No upcoming saved meetings"
                  description="Schedule client-linked appointments in Calendar Planner."
                  action={
                    <Link href="/calendar" className={UI.btnSecondary}>
                      Schedule meeting
                    </Link>
                  }
                />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Recent Interactions Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Recent interactions</h2>
          <Link className="text-xs font-medium text-blue-600 hover:text-blue-700" href="/timeline">
            Open timeline
          </Link>
        </div>
        {loading && !data ? (
          <div className="space-y-2.5 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : data?.interactions.length ? (
          <div className="overflow-x-auto">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Client</th>
                  <th>Type</th>
                  <th>Source</th>
                  <th className="text-right">Occurred</th>
                </tr>
              </thead>
              <tbody>
                {data.interactions.map((interaction) => (
                  <tr key={interaction.id}>
                    <td className="font-medium text-slate-900">
                      {interaction.subject || (
                        <span className="capitalize">{formatLabel(interaction.type)}</span>
                      )}
                    </td>
                    <td className="text-slate-600">{interaction.clientAccount.name}</td>
                    <td>
                      <StatusBadge dot={false} tone="info" label={interaction.type} />
                    </td>
                    <td className="text-slate-600">{interaction.source}</td>
                    <td className="text-right text-xs tabular-nums text-slate-500">
                      <time>{formatDate(interaction.occurredAt)}</time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <EmptyState
              compact
              title="No saved interactions yet"
              description="Log an interaction in the timeline or place a call using the Smart Dialer."
              action={
                <Link href="/timeline" className={UI.btnSecondary}>
                  Open Timeline
                </Link>
              }
            />
          </div>
        )}
      </section>

      {/* Quick workspace shortcuts */}
      <nav className="flex flex-wrap gap-2" aria-label="Workspace shortcuts">
        <Link className={UI.btnSecondary} href="/leads">Unified Lead Directory</Link>
        <Link className={UI.btnSecondary} href="/dialer">Smart Dialer</Link>
        <Link className={UI.btnSecondary} href="/time-audit">Time Audit</Link>
        <Link className={UI.btnSecondary} href="/operations">Sales Operations</Link>
        <Link className={UI.btnSecondary} href="/documents">Documents</Link>
      </nav>
    </div>
  );
}
