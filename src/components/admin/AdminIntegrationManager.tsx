"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, DatabaseZap, Link2, RefreshCw, ShieldCheck, Trash2, Unplug } from "lucide-react";
import { readApiJson } from "@/lib/http/client-api";
import { isSyncableConnectionStatus } from "@/lib/integrations/connection-resolution";
import type { IntegrationConnectionSummary, IntegrationOwnershipType } from "@/lib/models/canonical";
import { InlineAlert, StatusBadge, UI } from "@/components/ui/DesignSystem";

export function AdminIntegrationManager({ clients }: { clients: Array<{ id: string; name: string }> }) {
  const [connections, setConnections] = useState<IntegrationConnectionSummary[]>([]);
  const [targetProvider, setTargetProvider] = useState<"HUBSPOT" | "ZOHO">("HUBSPOT");
  const [zohoDc, setZohoDc] = useState<string>("https://accounts.zoho.com");
  const [scope, setScope] = useState<IntegrationOwnershipType>("CLIENT_ACCOUNT");
  const [clientAccountId, setClientAccountId] = useState(clients[0]?.id ?? "");
  const [working, setWorking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/integrations", { cache: "no-store" });
      const data = await readApiJson<{ success: true; connections: IntegrationConnectionSummary[] }>(response);
      setConnections(data.connections);
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Connections could not be loaded." });
    }
  }, []);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("integration")) return;
    const connected = params.get("integration") === "connected";
    const review = params.get("integration") === "review";
    const providerName = params.get("provider") === "zoho" ? "Zoho CRM" : "HubSpot";
    queueMicrotask(() => {
      setMessage({
        tone: connected || review ? "success" : "error",
        text: review ? "Zoho organization verified. Review and approve it under Client Zoho authorization below. No connection has changed yet." : connected
          ? `${providerName} connected successfully.`
          : params.get("message") || `${providerName} authorization did not complete.`,
      });
      window.history.replaceState({}, "", window.location.pathname);
      void load();
    });
  }, [load]);

  const connect = async () => {
    setWorking("connect");
    setMessage(null);
    try {
      if (targetProvider === "ZOHO") {
        const response = await fetch("/api/integrations/zoho/connect", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ clientAccountId, accountsUrl: zohoDc }),
        });
        const data = await readApiJson<{ success: true; authorizationUrl: string }>(response);
        window.location.assign(data.authorizationUrl);
      } else {
        const response = await fetch("/api/integrations/hubspot/connect", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ownershipType: scope,
            clientAccountId: scope === "CLIENT_ACCOUNT" ? clientAccountId : undefined,
          }),
        });
        const data = await readApiJson<{ success: true; authorizationUrl: string }>(response);
        window.location.assign(data.authorizationUrl);
      }
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : `${targetProvider === "ZOHO" ? "Zoho CRM" : "HubSpot"} authorization could not be started.`,
      });
      setWorking(null);
    }
  };

  const action = async (connection: IntegrationConnectionSummary, operation: "sync" | "retry" | "disconnect" | "remove") => {
    setWorking(connection.id);
    setMessage(null);
    try {
      const response = await fetch(
        operation === "disconnect" ? `/api/integrations/${connection.id}` : `/api/integrations/${connection.id}/${operation}`,
        {
          method: operation === "disconnect" ? "DELETE" : "POST",
          ...(operation === "remove" ? { headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmedConnectionId: connection.id }) } : {}),
        },
      );
      await readApiJson(response);
      setMessage({
        tone: "success",
        text: operation === "remove" ? "Connection removed. Imported records and mapping history were kept." : operation === "disconnect" ? "Integration disconnected." : "CRM synchronization completed.",
      });
      setRemoving(null);
      await load();
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "The integration action failed." });
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="space-y-5">
      {message && (
        <InlineAlert tone={message.tone === "success" ? "success" : "error"}>
          {message.text}
        </InlineAlert>
      )}

      <div className="grid gap-5 xl:grid-cols-12">
        <section className="space-y-4 rounded-[10px] border border-[#E5E7EB] bg-white p-5 xl:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
            <Link2 className="h-4 w-4 text-[#4B5162]" />
            <h2 className="text-[13.5px] font-semibold text-[#0D0E11]">
              {targetProvider === "ZOHO" ? "Connect Zoho CRM (Client CRM)" : "Connect HubSpot (Agency CRM)"}
            </h2>
          </div>

          <label className="block space-y-1">
            <span className={UI.label}>Target CRM provider</span>
            <select
              value={targetProvider}
              onChange={(e) => {
                const val = e.target.value as "HUBSPOT" | "ZOHO";
                setTargetProvider(val);
                if (val === "ZOHO") setScope("CLIENT_ACCOUNT");
              }}
              className={UI.input}
            >
              <option value="HUBSPOT">HubSpot — Agency Sales CRM</option>
              <option value="ZOHO">Zoho CRM — Client Operations CRM</option>
            </select>
          </label>

          {targetProvider === "HUBSPOT" && (
            <label className="block space-y-1">
              <span className={UI.label}>Ownership scope</span>
              <select
                value={scope}
                onChange={(event) => setScope(event.target.value as IntegrationOwnershipType)}
                className={UI.input}
              >
                <option value="CLIENT_ACCOUNT">Client account</option>
                <option value="COMPANY">Company</option>
                <option value="USER">My admin user</option>
              </select>
            </label>
          )}

          {(targetProvider === "ZOHO" || scope === "CLIENT_ACCOUNT") && (
            <label className="block space-y-1">
              <span className={UI.label}>Client account</span>
              <select
                value={clientAccountId}
                onChange={(event) => setClientAccountId(event.target.value)}
                className={UI.input}
              >
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {targetProvider === "ZOHO" && (
            <label className="block space-y-1">
              <span className={UI.label}>Zoho data center / region</span>
              <select
                value={zohoDc}
                onChange={(e) => setZohoDc(e.target.value)}
                className={UI.input}
              >
                <option value="https://accounts.zoho.com">United States & Global (.com)</option>
                <option value="https://accounts.zoho.in">India (.in)</option>
                <option value="https://accounts.zoho.eu">Europe (.eu)</option>
                <option value="https://accounts.zoho.com.au">Australia (.com.au)</option>
                <option value="https://accounts.zoho.jp">Japan (.jp)</option>
                <option value="https://accounts.zohocloud.ca">Canada (.ca)</option>
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => void connect()}
            disabled={working !== null || ((targetProvider === "ZOHO" || scope === "CLIENT_ACCOUNT") && !clientAccountId)}
            className={`${UI.btnPrimary} w-full`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {targetProvider === "ZOHO" ? "Authorize with Zoho CRM" : "Authorize with HubSpot"}
          </button>
        </section>

        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
            <h2 className="flex items-center gap-2 text-[13px] font-semibold text-[#0D0E11]">
              <Building2 className="h-3.5 w-3.5 text-[#4B5162]" />
              Managed connections
            </h2>
            <button type="button" onClick={() => void load()} className={UI.btnGhost} aria-label="Refresh connections">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#F1F3F5]">
            {connections.filter(connection => !["SALESFORCE", "PIPEDRIVE"].includes(connection.provider)).map((connection) => {
              const isAgencyCrm = connection.provider === "HUBSPOT";
              const isClientCrm = connection.provider === "ZOHO";
              return (
                <div key={connection.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold text-[#0D0E11]">
                          {connection.providerAccountName || connection.provider}
                        </p>
                        <StatusBadge
                          dot={false}
                          tone={isAgencyCrm ? "warning" : isClientCrm ? "success" : "info"}
                          label={isAgencyCrm ? "Agency CRM" : isClientCrm ? "Client CRM (Zoho)" : connection.provider}
                        />
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#606673]">
                        {connection.ownershipType.replaceAll("_", " ")} · {connection.clientAccount?.name || connection.owner?.email || "Company-wide"}
                      </p>
                    </div>
                    <StatusBadge
                      tone={connection.status === "CONNECTED" ? "success" : connection.status === "DEGRADED" ? "warning" : "neutral"}
                      label={connection.status}
                    />
                  </div>

                  {connection.lastError && (
                    <InlineAlert tone="warning">{connection.lastError}</InlineAlert>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {connection.ownershipType === "CLIENT_ACCOUNT" && isSyncableConnectionStatus(connection.status) && connection.permissions.canSync && (
                      <button
                        type="button"
                        onClick={() => void action(connection, connection.status === "DEGRADED" ? "retry" : "sync")}
                        disabled={working === connection.id}
                        className={UI.btnSecondary}
                      >
                        <DatabaseZap className="h-3.5 w-3.5" />
                        {connection.status === "DEGRADED" ? "Retry" : "Sync now"}
                      </button>
                    )}
                    {connection.status !== "DISCONNECTED" && connection.permissions.canDisconnect && (
                      <button
                        type="button"
                        onClick={() => void action(connection, "disconnect")}
                        disabled={working === connection.id}
                        className={UI.btnDanger}
                      >
                        <Unplug className="h-3.5 w-3.5" />
                        Disconnect
                      </button>
                    )}
                    {(isAgencyCrm || isClientCrm) && connection.permissions.canManage && (
                      <button
                        type="button"
                        onClick={() => setRemoving(connection.id)}
                        disabled={working !== null}
                        className={UI.btnGhost}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove connection
                      </button>
                    )}
                  </div>
                  {removing === connection.id && (
                    <div className="space-y-3 rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] p-3" role="group" aria-label="Confirm connection removal">
                      <p className="text-[12px] leading-relaxed text-[#4B5162]">
                        Remove {connection.providerAccountName || connection.provider} from {connection.clientAccount?.name || connection.owner?.name || "the agency"}?
                        {" "}This stops access through this connection, deletes its stored credentials, and removes it from this list. Imported records and mapping history stay in the app. The account in Zoho or HubSpot is not deleted.
                        {isClientCrm && " Existing records will still prevent switching this client to a different or unverified Zoho organization. Use a new client account for a different organization."}
                        {isAgencyCrm && connection.ownershipType === "COMPANY" && " Agency HubSpot synchronization will stop until you reconnect."}
                      </p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void action(connection, "remove")} disabled={working !== null} className={UI.btnDanger}>Confirm removal</button>
                        <button type="button" onClick={() => setRemoving(null)} disabled={working !== null} className={UI.btnSecondary}>Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {connections.length === 0 && (
              <p className="py-10 text-center text-[12.5px] text-[#606673]">
                No integrations connected yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
