"use client";
import { useCallback, useEffect, useState } from "react";
import { readApiJson } from "@/lib/http/client-api";
import { InlineAlert, StatusBadge, UI } from "@/components/ui/DesignSystem";

type ConnectionRequest = { id: string; clientAccountId: string; clientAccount: { name: string }; status: string; source: string; expiresAt: string; providerOrganizationId: string | null; providerOrganizationName: string | null; providerUserName: string | null };
type Data = { requests: ConnectionRequest[]; clients: { id: string; name: string }[]; connections: { id: string; clientAccountId: string | null; providerAccountId: string | null; providerAccountName: string | null }[] };
const statusLabels: Record<string, string> = { PENDING: "Invitation ready", AUTHORIZING: "Awaiting Zoho consent", PROCESSING: "Verifying organization", REVIEW: "Needs agency approval", APPROVED: "Approved", REVOKED: "Revoked", FAILED: "Authorization failed", EXPIRED: "Expired" };
export default function ZohoConnectionRequests() {
  const [data, setData] = useState<Data | null>(null);
  const [client, setClient] = useState("");
  const [link, setLink] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Record<string, { identity?: boolean; replacement?: boolean }>>({});
  const load = useCallback(async () => {
    const response = await fetch("/api/integrations/zoho/requests", { cache: "no-store" });
    setData(await readApiJson<Data & { success: true }>(response));
  }, []);
  useEffect(() => { queueMicrotask(() => { void load().catch(reason => setError(reason instanceof Error ? reason.message : "Requests could not be loaded.")); }); }, [load]);
  async function create() {
    if (!client) return;
    setBusy("create"); setError(""); setNotice(""); setLink("");
    try {
      const response = await fetch("/api/integrations/zoho/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientAccountId: client }) });
      const result = await readApiJson<{ success: true; invitationUrl: string }>(response);
      setLink(result.invitationUrl);
      setNotice("Invitation created. Share this link with the client's authorized Zoho representative. It expires in 24 hours.");
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Invitation could not be created."); }
    finally { setBusy(null); }
  }
  async function action(request: ConnectionRequest, kind: "approve" | "revoke") {
    setBusy(request.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/integrations/zoho/requests/${request.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
        action: kind,
        confirmedClientId: confirmation[request.id]?.identity ? request.clientAccountId : undefined,
        confirmedOrganizationId: confirmation[request.id]?.identity ? request.providerOrganizationId : undefined,
        confirmReplacement: confirmation[request.id]?.replacement === true,
      }) });
      await readApiJson(response);
      setNotice(kind === "approve" ? "Verified Zoho connection activated. Refresh Managed Connections above to see its organization name." : "Request revoked. Existing CRM connections were preserved.");
      setConfirmation({});
      setLink("");
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The request could not be updated."); }
    finally { setBusy(null); }
  }
  return <section className="my-5 space-y-4 rounded-[10px] border border-[#E5E7EB] bg-white p-5" id="zoho-connection-requests">
    <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-3"><div><h2 className="text-[14px] font-semibold text-[#0D0E11]">Client Zoho authorization</h2><p className="mt-0.5 text-[12.5px] text-[#606673]">Invite a client representative to connect from their own browser, then review the verified organization. Agent assignments are managed separately.</p></div>
      <button type="button" onClick={() => { setError(""); void load().catch(() => setError("Requests could not be refreshed.")); }} className={UI.btnSecondary}>Refresh requests</button></div>
    {error && <InlineAlert tone="error">{error}</InlineAlert>}
    {notice && <InlineAlert tone="info">{notice}</InlineAlert>}
    <div className="flex flex-wrap items-end gap-3"><label className="min-w-60 flex-1 space-y-1"><span className={UI.label}>Client account</span><select value={client} onChange={event => setClient(event.target.value)} className={UI.input}><option value="">Select a client</option>{data?.clients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <button type="button" disabled={!client || busy !== null} onClick={() => void create()} className={UI.btnPrimary}>Create client invitation</button></div>
    {link && <div className="space-y-2 rounded-[8px] border border-[#E5E7EB] bg-[#F7F8F9] p-3"><label className="block space-y-1"><span className={UI.label}>Copy and share this private, single-use link</span><input readOnly value={link} onFocus={event => event.target.select()} className={`${UI.input} font-mono text-[12px]`} /></label><button type="button" onClick={() => { void navigator.clipboard.writeText(link).then(() => setNotice("Invitation link copied."), () => setError("Select and copy the invitation link from the field above.")); }} className="text-[12px] font-medium text-[#4F46E5] hover:underline cursor-pointer">Copy invitation link</button></div>}
    {!data && !error && <p className="text-[12.5px] text-[#606673]">Loading requests…</p>}
    {data?.requests.length === 0 && <p className="text-[12.5px] text-[#606673]">No Zoho authorization requests yet.</p>}
    <div className="space-y-3">{data?.requests.map(request => {
      const existing = data.connections.find(connection => connection.clientAccountId === request.clientAccountId);
      const selected = confirmation[request.id] || {};
      const pending = ["PENDING", "AUTHORIZING", "PROCESSING", "REVIEW"].includes(request.status);
      return <article key={request.id} className="space-y-2.5 rounded-[9px] border border-[#E5E7EB] bg-[#F9FAFB]/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[13px] font-semibold text-[#0D0E11]">{request.clientAccount.name}</h3><StatusBadge dot={false} tone={request.status === "APPROVED" ? "success" : request.status === "REVIEW" ? "warning" : "neutral"} label={statusLabels[request.status] || request.status} /></div>
        {request.providerOrganizationId && <p className="text-[12.5px] text-[#4B5162]">Verified organization: <strong className="text-[#0D0E11]">{request.providerOrganizationName || "Zoho organization"}</strong><br />Authorized by: {request.providerUserName}</p>}
        <p className="text-[11.5px] tabular-nums text-[#606673]">{request.source === "DIRECT" ? "Direct authorization" : "Client invitation"} · Request expires {new Date(request.expiresAt).toLocaleString()}</p>
        {request.status === "REVIEW" && <>
          <label className="flex items-start gap-2 text-[12.5px] text-[#4B5162]"><input type="checkbox" checked={selected.identity || false} onChange={event => setConfirmation(previous => ({ ...previous, [request.id]: { ...previous[request.id], identity: event.target.checked } }))} />I confirm that {request.providerOrganizationName || "the verified Zoho organization"} belongs to {request.clientAccount.name}.</label>
          {existing && <label className="flex items-start gap-2 text-[12.5px] text-amber-900"><input type="checkbox" checked={selected.replacement || false} onChange={event => setConfirmation(previous => ({ ...previous, [request.id]: { ...previous[request.id], replacement: event.target.checked } }))} />Replace the existing connection: {existing.providerAccountName || "Unverified Zoho organization"}. Organization changes with existing record mappings are blocked.</label>}
          <div className="flex items-center gap-2 pt-1">
            <button type="button" disabled={busy !== null || !selected.identity || Boolean(existing && !selected.replacement)} onClick={() => void action(request, "approve")} className={UI.btnPrimary}>Approve verified connection</button>
            {pending && <button type="button" disabled={busy !== null} onClick={() => void action(request, "revoke")} className={UI.btnDanger}>Revoke request</button>}
          </div>
        </>}
        {pending && request.status !== "REVIEW" && <button type="button" disabled={busy !== null} onClick={() => void action(request, "revoke")} className={UI.btnDanger}>Revoke request</button>}
      </article>;
    })}</div>
  </section>;
}
