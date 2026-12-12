"use client";

import { useCallback, useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { readApiJson } from "@/lib/http/client-api";
import { InlineAlert, StatusBadge, UI } from "@/components/ui/DesignSystem";

export default function TwilioSetup() {
  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [identities, setIdentities] = useState<
    Array<{ id: string; label: string; phoneNumber: string; isEnabled: boolean; clientAccount: { name: string } }>
  >([]);
  const [clientAccountId, setClient] = useState("");
  const [label, setLabel] = useState("");
  const [phoneNumber, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await readApiJson<{
      success: true;
      clients: typeof clients;
      identities: typeof identities;
      configured: boolean;
      browserVoiceConfigured: boolean;
    }>(await fetch("/api/admin/communications"));
    setClients(data.clients);
    setIdentities(data.identities);
    if (!data.configured) {
      setMessage("Server setup required: Twilio account SID, auth token, and public HTTPS URL.");
    } else if (!data.browserVoiceConfigured) {
      setMessage(
        "Laptop calling setup required: Twilio API key SID/secret and TwiML App SID. Configure the TwiML App Voice URL to /api/communications/twilio/browser on your public HTTPS address.",
      );
    } else {
      setMessage("Twilio server settings are present. Confirm the TwiML App webhooks and test a call before live use.");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load().catch((error) => setMessage(error.message));
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-3">
        <div className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-[#4B5162]" />
          <div>
            <h2 className="text-[13px] font-semibold text-[#0D0E11]">Twilio client numbers</h2>
            <p className="text-[11.5px] text-[#606673]">Assign a Twilio number to each client for Smart Dialer selection.</p>
          </div>
        </div>
        <StatusBadge dot={false} tone="neutral" label={`${identities.length} assigned`} />
      </div>

      <div className="space-y-4 p-5">
        <form
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            try {
              await readApiJson(
                await fetch("/api/admin/communications", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ clientAccountId, label, phoneNumber }),
                }),
              );
              await load();
              setLabel("");
              setPhone("");
              setMessage("Number assigned.");
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Setup failed.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <select
            required
            aria-label="Client"
            value={clientAccountId}
            onChange={(event) => setClient(event.target.value)}
            className={UI.inputCompact}
          >
            <option value="">Choose client</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
          <input
            required
            aria-label="Identity label"
            placeholder="Brand label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className={UI.inputCompact}
          />
          <input
            required
            type="tel"
            aria-label="Twilio number"
            placeholder="+1 555 010 9900"
            value={phoneNumber}
            onChange={(event) => setPhone(event.target.value)}
            className={`${UI.inputCompact} font-mono tabular-nums`}
          />
          <button disabled={busy} type="submit" className={UI.btnPrimary}>
            {busy ? "Saving…" : "Assign number"}
          </button>
        </form>

        {message && (
          <InlineAlert tone={message.includes("required") || message.includes("failed") ? "warning" : "info"}>
            {message}
          </InlineAlert>
        )}

        {identities.length > 0 && (
          <div className="crm-table-wrap">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Label</th>
                  <th>Phone number</th>
                  <th className="text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {identities.map((identity) => (
                  <tr key={identity.id}>
                    <td className="font-medium text-slate-900">{identity.clientAccount.name}</td>
                    <td className="text-slate-700">{identity.label}</td>
                    <td className="font-mono text-xs tabular-nums text-slate-700">{identity.phoneNumber}</td>
                    <td className="text-right">
                      <StatusBadge
                        tone={identity.isEnabled ? "success" : "neutral"}
                        label={identity.isEnabled ? "Enabled" : "Disabled"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
