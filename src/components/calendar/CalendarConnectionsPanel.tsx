"use client";

import { useEffect, useState } from "react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { readApiJson } from "@/lib/http/client-api";
import { MultiCrmCard } from "@/components/ui/MultiCrmCard";
import { StatusBadge, UI } from "@/components/ui/DesignSystem";
import type { CalendarConnectionSummary, CalendlyEventType, RemoteCalendarProvider } from "@/lib/calendar/calendar-types";
import CalendlyEventTypeManager from "./CalendlyEventTypeManager";

const labels = { GOOGLE: "Google Calendar", OUTLOOK: "Outlook Calendar", CALENDLY: "Calendly" };

export default function CalendarConnectionsPanel({
  onConnections,
  onEventTypes,
}: {
  onConnections: (connections: CalendarConnectionSummary[]) => void;
  onEventTypes: (eventTypes: CalendlyEventType[]) => void;
}) {
  const { user, activeClientAccount, isClientAccountReady } = useClientAccount();
  const [connections, setConnections] = useState<CalendarConnectionSummary[]>([]);
  const [busy, setBusy] = useState<RemoteCalendarProvider | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!user?.id || !isClientAccountReady) return;
    const abort = new AbortController();
    const load = async () => {
      try {
        const payload = await readApiJson<{ success: true; connections: CalendarConnectionSummary[] }>(
          await fetch("/api/calendar/connections", { cache: "no-store", signal: abort.signal }),
        );
        if (abort.signal.aborted) return;
        setConnections(payload.connections);
        onConnections(payload.connections);
        onEventTypes([]);
        if (new URLSearchParams(window.location.search).has("calendarError")) {
          setNotice("The calendar connection did not finish. Try connecting again.");
        }
        if (payload.connections.some((item) => item.provider === "CALENDLY" && item.connected)) {
          const data = await readApiJson<{ success: true; eventTypes: CalendlyEventType[]; error?: string }>(
            await fetch("/api/calendar/connections/CALENDLY/event-types", { cache: "no-store", signal: abort.signal }),
          );
          if (abort.signal.aborted) return;
          onEventTypes(data.eventTypes);
          if (data.error) setNotice(data.error);
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          setNotice(error instanceof Error ? error.message : "Calendar connections could not be loaded.");
        }
      }
    };
    void load();
    return () => abort.abort();
  }, [user?.id, isClientAccountReady, activeClientAccount.id, refreshKey, onConnections, onEventTypes]);

  const act = async (provider: RemoteCalendarProvider, disconnect: boolean) => {
    setBusy(provider);
    setNotice(null);
    try {
      const data = await readApiJson<{ success: true; authorizationUrl?: string }>(
        await fetch(`/api/calendar/connections/${provider}/${disconnect ? "disconnect" : "connect"}`, { method: "POST" }),
      );
      if (data.authorizationUrl) window.location.assign(data.authorizationUrl);
      else {
        setRefreshKey((value) => value + 1);
        setNotice(`${labels[provider]} disconnected. Existing meetings stay in your ledger.`);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Calendar connection failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <MultiCrmCard className="space-y-3.5 p-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <h2 className="text-sm font-semibold text-slate-900">Connected calendars</h2>
        <span className="text-xs text-slate-500">Agent-owned OAuth</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {connections
          .filter((connection) => connection.provider !== "OUTLOOK")
          .map((connection) => (
            <div
              key={connection.provider}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">{labels[connection.provider]}</span>
                  <StatusBadge
                    tone={connection.connected ? "success" : connection.configured ? "neutral" : "warning"}
                    label={connection.connected ? "Connected" : connection.configured ? "Disconnected" : "Needs setup"}
                  />
                </div>
                {connection.connected && connection.accountName && (
                  <p className="mt-1 truncate text-xs text-slate-500">{connection.accountName}</p>
                )}
              </div>
              <button
                type="button"
                disabled={Boolean(busy) || (!connection.connected && !connection.configured)}
                onClick={() => void act(connection.provider, connection.connected)}
                className={connection.connected ? UI.btnSecondary : UI.btnPrimary}
              >
                {busy === connection.provider ? "Working…" : connection.connected ? "Disconnect" : "Connect"}
              </button>
            </div>
          ))}
      </div>
      {notice && (
        <p role="status" className="text-xs font-medium text-slate-600">
          {notice}
        </p>
      )}
      {connections.some((connection) => connection.provider === "CALENDLY" && connection.connected) && (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => void act("CALENDLY", false)}
            className={UI.btnSecondary}
          >
            Reconnect Calendly to update permissions
          </button>
          <CalendlyEventTypeManager
            key={user?.id + activeClientAccount.id}
            onSaved={() => setRefreshKey((value) => value + 1)}
          />
        </div>
      )}
    </MultiCrmCard>
  );
}
