"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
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
  const [loading, setLoading] = useState(
    () => !getCachedApiValue<Dashboard>(cacheScope, "/api/agent-dashboard"),
  );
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
    { title: "Agency leads", value: data?.metrics.agencyLeads, icon: Users, href: "/leads", caption: "HubSpot directory" },
    { title: "Calls today", value: data?.metrics.callsToday, icon: PhoneCall, href: "/timeline", caption: "Outbound logged" },
    { title: "Lead analyses", value: data?.metrics.analyses, icon: Sparkles, href: "/copilot", caption: "Saved scorecards" },
    { title: "Closed deals", value: data?.metrics.closedDeals, icon: CheckCircle2, href: "/operations", caption: "Attributed wins" },
  ];

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title={user ? `Welcome back, ${user.name.split(" ")[0]}` : "Operations Hub"}
        description="Unified status across your agency lead directory, client CRM connections, schedule, and recent activity."
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <>
            <Link className={UI.btnSecondary} href="/integrations">
              Integrations
              <ArrowUpRight className="h-3.5 w-3.5 text-[#868C98]" />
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
          <p className="mt-0.5 text-[12px]">
            Your account is active. Ask an administrator to assign a client workspace before working with leads and records.
          </p>
        </InlineAlert>
      )}

      {/* Swiss Hairline Metric Rail */}
      <section
        aria-label="Saved workspace metrics"
        className="grid grid-cols-2 divide-y divide-[#E5E7EB] overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Link
              key={metric.title}
              href={metric.href}
              className="group flex flex-col justify-between px-4 py-3.5 transition-colors hover:bg-[#F9FAFB]"
            >
              <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-[#606673]">
                <span>{metric.title}</span>
                <Icon className="h-3.5 w-3.5 text-[#9CA3AF] transition-colors group-hover:text-[#4F46E5]" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                {loading && metric.value === undefined ? (
                  <div className="h-7 w-12 animate-pulse rounded bg-[#F1F3F5]" />
                ) : (
                  <p className="text-[24px] font-semibold tracking-[-0.03em] tabular-nums text-[#0D0E11]">
                    {metric.value?.toLocaleString() ?? "—"}
                  </p>
                )}
                <span className="text-[11px] text-[#868C98]">{metric.caption}</span>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Two-Column Operational Feeds */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-[#606673]" />
              <h2 className="text-[13px] font-semibold text-[#0D0E11]">CRM connections</h2>
            </div>
            <Link className="text-[12px] font-medium text-[#4F46E5] hover:text-[#4338CA]" href="/integrations">
              Manage
            </Link>
          </div>
          <div className="border-b border-[#F1F3F5] px-4 py-2 text-[11.5px] text-[#6E7485]">
            HubSpot (agency) · Zoho (assigned clients) · ClickUp (personal tracker)
          </div>
          <div className="divide-y divide-[#F1F3F5]">
            {loading && !data ? (
              <div className="space-y-2.5 p-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-9 animate-pulse rounded-md bg-[#F1F3F5]" />
                ))}
              </div>
            ) : data?.connections.length ? (
              data.connections.map((connection) => (
                <div
                  key={connection.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[#F9FAFB]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-medium text-[#0D0E11]">{connection.provider}</p>
                      <span className="text-[12px] text-[#6E7485]">
                        {connection.clientAccount?.name ??
                          (connection.ownershipType === "COMPANY" ? "Agency" : "Your account")}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] tabular-nums text-[#868C98]">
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
                  title="No CRM connections yet"
                  description="Link HubSpot, Zoho, or ClickUp from the Integrations Hub."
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

        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-[#606673]" />
              <h2 className="text-[13px] font-semibold text-[#0D0E11]">Upcoming schedule</h2>
            </div>
            <Link className="text-[12px] font-medium text-[#4F46E5] hover:text-[#4338CA]" href="/calendar">
              Open Calendar
            </Link>
          </div>
          {data?.calendars.length ? (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#F1F3F5] px-4 py-2">
              {data.calendars.map((calendar) => (
                <StatusBadge
                  key={calendar.id}
                  tone={statusTone(calendar.status)}
                  label={`${calendar.provider} · ${formatLabel(calendar.status)}`}
                />
              ))}
            </div>
          ) : null}
          <div className="divide-y divide-[#F1F3F5]">
            {loading && !data ? (
              <div className="space-y-2.5 p-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-9 animate-pulse rounded-md bg-[#F1F3F5]" />
                ))}
              </div>
            ) : data?.appointments.length ? (
              data.appointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[#F9FAFB]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#0D0E11]">{appointment.title}</p>
                    <p className="mt-0.5 truncate text-[11.5px] tabular-nums text-[#868C98]">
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
                  title="No upcoming meetings"
                  description="Book client-linked appointments in Calendar Planner."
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

      {/* Dense Recent Activity Table */}
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">Recent activity</h2>
          <Link className="text-[12px] font-medium text-[#4F46E5] hover:text-[#4338CA]" href="/timeline">
            View full timeline
          </Link>
        </div>
        {loading && !data ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-8 animate-pulse rounded bg-[#F1F3F5]" />
            ))}
          </div>
        ) : data?.interactions.length ? (
          <div className="crm-table-flush">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Client</th>
                  <th>Channel</th>
                  <th>Source</th>
                  <th className="text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data.interactions.map((interaction) => (
                  <tr key={interaction.id}>
                    <td className="font-medium text-[#0D0E11]">
                      {interaction.subject || (
                        <span className="capitalize">{formatLabel(interaction.type)}</span>
                      )}
                    </td>
                    <td className="text-[#4B5162]">{interaction.clientAccount.name}</td>
                    <td>
                      <StatusBadge dot={false} tone="neutral" label={interaction.type} />
                    </td>
                    <td className="text-[#606673]">{interaction.source}</td>
                    <td className="text-right font-mono text-[11.5px] tabular-nums text-[#6E7485]">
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
              title="No recent activity"
              description="Log an interaction in Timeline or place an outbound call from Smart Dialer."
              action={
                <Link href="/timeline" className={UI.btnSecondary}>
                  Open Timeline
                </Link>
              }
            />
          </div>
        )}
      </section>
    </div>
  );
}
