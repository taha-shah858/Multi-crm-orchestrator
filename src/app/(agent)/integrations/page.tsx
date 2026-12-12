"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Briefcase, Building2, DatabaseZap, LockKeyhole, Network, RefreshCw } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { readApiJson } from "@/lib/http/client-api";
import type { IntegrationConnectionSummary } from "@/lib/models/canonical";
import { InlineAlert, PageHeader, StatusBadge, UI } from "@/components/ui/DesignSystem";

interface IntegrationPayload {
  success: true;
  connections: IntegrationConnectionSummary[];
  permissions: { canConnectCompany: boolean; canConnectClient: boolean; canConnectUser: boolean };
}

function connectionTone(status: IntegrationConnectionSummary["status"]): "success" | "warning" | "danger" {
  if (status === "CONNECTED") return "success";
  if (status === "DEGRADED") return "warning";
  return "danger";
}

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "Not yet";

export default function IntegrationsAppCenter() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [connections, setConnections] = useState<IntegrationConnectionSummary[]>([]);
  const [canConnectCompany, setCanConnectCompany] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const requestVersion = useRef(0);

  const loadConnections = useCallback(async () => {
    if (!isClientAccountReady || !activeClientAccount.id) return;
    const version = ++requestVersion.current;
    setIsLoading(true);
    try {
      const response = await fetch("/api/integrations", { cache: "no-store" });
      const data = await readApiJson<IntegrationPayload>(response);
      if (version !== requestVersion.current) return;
      setConnections(data.connections);
      setCanConnectCompany(data.permissions.canConnectCompany);
    } catch (error) {
      if (version === requestVersion.current) {
        setMessage({
          tone: "error",
          text: error instanceof Error ? error.message : "Integrations could not be loaded.",
        });
      }
    } finally {
      if (version === requestVersion.current) setIsLoading(false);
    }
  }, [activeClientAccount.id, isClientAccountReady]);

  useEffect(() => {
    queueMicrotask(() => void loadConnections());
  }, [loadConnections]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const state = params.get("integration");
    if (!state) return;
    const provider = params.get("provider") === "zoho" ? "Zoho CRM" : "HubSpot";
    const text =
      state === "review"
        ? "Zoho organization verified and submitted for agency approval. Your administrator must confirm the organization before the connection changes."
        : state === "connected"
        ? `${provider} connected successfully.`
        : state === "denied"
        ? `${provider} authorization was cancelled.`
        : params.get("message") || `${provider} could not be connected.`;
    queueMicrotask(() => {
      setMessage({
        tone: state === "connected" ? "success" : state === "denied" || state === "review" ? "info" : "error",
        text,
      });
      window.history.replaceState({}, "", window.location.pathname);
    });
  }, []);

  const connectHubSpot = async () => {
    setWorkingId("connect-hubspot");
    setMessage(null);
    try {
      const response = await fetch("/api/integrations/hubspot/connect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ownershipType: "COMPANY" }),
      });
      const data = await readApiJson<{ success: true; authorizationUrl: string }>(response);
      window.location.assign(data.authorizationUrl);
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "HubSpot authorization could not be started.",
      });
      setWorkingId(null);
    }
  };

  const runSync = async (connection: IntegrationConnectionSummary, retry = false) => {
    setWorkingId(connection.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/integrations/${connection.id}/${retry ? "retry" : "sync"}`, {
        method: "POST",
      });
      const data = await readApiJson<{
        success: true;
        sync: { recordsRead: number; recordsCreated: number; recordsUpdated: number };
      }>(response);
      setMessage({
        tone: "success",
        text: `Sync complete: ${data.sync.recordsRead} read, ${data.sync.recordsCreated} created, ${data.sync.recordsUpdated} updated.`,
      });
      await loadConnections();
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "The integration could not be synchronized.",
      });
      await loadConnections();
    } finally {
      setWorkingId(null);
    }
  };

  const clientConnections = connections.filter(
    (item) => item.ownershipType === "CLIENT_ACCOUNT" && item.clientAccountId === activeClientAccount.id,
  );
  const hubSpot = connections.find((item) => item.provider === "HUBSPOT" && item.ownershipType === "COMPANY");
  const zoho = clientConnections.find((item) => item.provider === "ZOHO");

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Integrations"
        description="Manage agency-wide HubSpot sync and client-scoped Zoho CRM connections."
        icon={<Network className="h-3.5 w-3.5" />}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <button
            type="button"
            onClick={() => void loadConnections()}
            disabled={isLoading}
            className={UI.btnSecondary}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh status
          </button>
        }
      />

      {message && <InlineAlert tone={message.tone}>{message.text}</InlineAlert>}

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Agency CRM: HubSpot */}
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-orange-600">
                <Building2 className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="text-[13.5px] font-semibold text-[#0D0E11]">HubSpot Sales CRM</h2>
                <p className="text-[11.5px] text-[#6E7485]">Agency-owned shared lead directory</p>
              </div>
            </div>
            {hubSpot ? (
              <StatusBadge
                tone={connectionTone(hubSpot.status)}
                label={hubSpot.status.replaceAll("_", " ")}
              />
            ) : (
              <StatusBadge tone="neutral" label="Not connected" />
            )}
          </div>

          <div className="p-4 space-y-4">
            {hubSpot ? (
              <>
                <dl className="grid grid-cols-1 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 sm:grid-cols-3">
                  <Metric label="Account" value={hubSpot.providerAccountName || "HubSpot account"} />
                  <Metric label="Connected" value={formatDate(hubSpot.connectedAt)} />
                  <Metric label="Last sales sync" value={formatDate(hubSpot.lastSyncAt)} />
                </dl>

                {hubSpot.lastError && <InlineAlert tone="warning">{hubSpot.lastError}</InlineAlert>}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void runSync(hubSpot)}
                    disabled={workingId === hubSpot.id || !hubSpot.permissions.canSync}
                    className={UI.btnPrimary}
                  >
                    <DatabaseZap className="h-3.5 w-3.5" />
                    {workingId === hubSpot.id ? "Syncing…" : "Sync agency leads"}
                  </button>
                  {(hubSpot.status === "DEGRADED" || hubSpot.status === "ERROR") && (
                    <button
                      type="button"
                      onClick={() => void runSync(hubSpot, true)}
                      disabled={workingId === hubSpot.id || !hubSpot.permissions.canRetry}
                      className={UI.btnSecondary}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry failed sync
                    </button>
                  )}
                  {canConnectCompany && (
                    <button
                      type="button"
                      onClick={() => void connectHubSpot()}
                      disabled={workingId !== null}
                      className={UI.btnSecondary}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Reconnect OAuth
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-[#0D0E11]">No HubSpot account connected</p>
                  <p className="mt-0.5 text-[12px] text-[#606673]">
                    An Admin or Manager must connect the agency HubSpot CRM to populate unified leads.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void connectHubSpot()}
                  disabled={!canConnectCompany || workingId !== null}
                  className={UI.btnPrimary}
                >
                  <LockKeyhole className="h-3.5 w-3.5" />
                  Connect HubSpot
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Client CRM: Zoho */}
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-emerald-600">
                <Briefcase className="h-3.5 w-3.5" />
              </span>
              <div>
                <h2 className="text-[13.5px] font-semibold text-[#0D0E11]">Zoho CRM</h2>
                <p className="text-[11.5px] text-[#6E7485]">Client-scoped records & Closed Won handoffs</p>
              </div>
            </div>
            {zoho ? (
              <StatusBadge tone={connectionTone(zoho.status)} label={zoho.status.replaceAll("_", " ")} />
            ) : (
              <StatusBadge tone="neutral" label="Not configured" />
            )}
          </div>

          <div className="p-4 space-y-4">
            {zoho ? (
              <>
                <dl className="grid grid-cols-1 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 sm:grid-cols-3">
                  <Metric label="Client org" value={zoho.providerAccountName || "Zoho Account"} />
                  <Metric label="Connected" value={formatDate(zoho.connectedAt)} />
                  <Metric label="Last sync" value={formatDate(zoho.lastSyncAt)} />
                </dl>

                {zoho.lastError && <InlineAlert tone="warning">{zoho.lastError}</InlineAlert>}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void runSync(zoho)}
                    disabled={workingId === zoho.id || !zoho.permissions.canSync}
                    className={UI.btnPrimary}
                  >
                    <DatabaseZap className="h-3.5 w-3.5" />
                    {workingId === zoho.id ? "Syncing…" : "Sync Zoho CRM"}
                  </button>
                  {(zoho.status === "DEGRADED" || zoho.status === "ERROR") && (
                    <button
                      type="button"
                      onClick={() => void runSync(zoho, true)}
                      disabled={workingId === zoho.id || !zoho.permissions.canRetry}
                      className={UI.btnSecondary}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry sync
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-[#0D0E11]">No Zoho CRM connected for this client</p>
                  <p className="mt-0.5 text-[12px] text-[#606673]">
                    An Administrator connects Zoho CRM in Admin Settings to enable deal handoffs.
                  </p>
                </div>
                <StatusBadge dot={false} tone="neutral" label="Admin configured" />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium text-[#6E7485]">{label}</dt>
      <dd className="mt-1 truncate text-[12.5px] font-medium tabular-nums text-[#0D0E11]" title={value}>
        {value}
      </dd>
    </div>
  );
}
