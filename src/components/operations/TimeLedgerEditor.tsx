"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { formatTrackedTime } from "@/lib/operations/time-tracking-policy";
import { InlineAlert, UI } from "@/components/ui/DesignSystem";

interface EditableLog {
  id: string;
  clientAccountId: string;
  clientName: string;
  minutes: number;
  trackedSeconds: number;
  contactId: string | null;
  description: string;
  loggedAt: string;
  source: string;
}
interface Contact { id: string; firstName: string; lastName: string; }

function localDate(value: string) {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

export default function TimeLedgerEditor({
  log,
  onClose,
  onSaved,
}: {
  log: EditableLog | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { activeClientAccount, selectClientAccount } = useClientAccount();
  const [clientId] = useState(log?.clientAccountId ?? activeClientAccount.id);
  const [clientName] = useState(log?.clientName ?? activeClientAccount.name);
  const [description, setDescription] = useState(log?.description ?? "");
  const [minutes, setMinutes] = useState(log ? String(log.minutes) : "");
  const [loggedAt, setLoggedAt] = useState(localDate(log?.loggedAt ?? new Date().toISOString()));
  const [contactId, setContactId] = useState(log?.contactId ?? "");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [selecting, setSelecting] = useState(activeClientAccount.id !== clientId);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (activeClientAccount.id !== clientId) {
          await selectClientAccount(clientId);
        }
        if (cancelled) return;
        setSelecting(false);
        const response = await fetch("/api/contacts?view=summary", {
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
        const payload = await response.json();
        if (!cancelled && response.ok && payload.success) setContacts(payload.contacts);
      } catch (err) {
        if (!cancelled) {
          setSelecting(false);
          setError(err instanceof Error ? err.message : "Client could not be selected.");
        }
      }
    })();
    return () => { cancelled = true; };
    // Select the log's client once when opening; later switches disable saving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setWorking(true);
    setError("");
    try {
      if (activeClientAccount.id !== clientId) {
        throw new Error("Select this log's client before saving, or close and reopen the form.");
      }
      const response = await fetch(log ? `/api/time-logs/${encodeURIComponent(log.id)}` : "/api/time-logs", {
        method: log ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          minutes,
          loggedAt: new Date(loggedAt).toISOString(),
          ...(!log ? { contactId: contactId || undefined } : {}),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error?.message || "Time log could not be saved.");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Time log could not be saved.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="dashboard-overlay flex items-center justify-center overflow-y-auto p-4">
      <form
        onSubmit={save}
        role="dialog"
        aria-modal="true"
        aria-labelledby="time-log-title"
        className="w-full max-w-lg space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 id="time-log-title" className="text-base font-semibold text-slate-900">
              {log ? "Correct time log" : "Add manual time log"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Client: {clientName}. Entries and corrections are saved and audited.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={working}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {log?.source === "AUTO" && (
          <InlineAlert tone="info">
            Measured {formatTrackedTime(log.trackedSeconds)} (mm:ss). Your correction updates report totals while retaining the original measurement.
          </InlineAlert>
        )}
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        {activeClientAccount.id !== clientId && (
          <InlineAlert tone="warning">
            {selecting ? "Selecting this client…" : "The selected client has changed. Reopen this form to continue."}
          </InlineAlert>
        )}

        <label className="block space-y-1">
          <span className={UI.label}>Work description</span>
          <input className={UI.input} required value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className={UI.label}>Minutes</span>
            <input
              className={`${UI.input} tabular-nums`}
              type="number"
              step="1"
              min={log?.source === "AUTO" ? 0 : 1}
              max="1440"
              required
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </label>
          <label className="block space-y-1">
            <span className={UI.label}>When (local time)</span>
            <input
              className={`${UI.input} tabular-nums`}
              type="datetime-local"
              required
              value={loggedAt}
              onChange={(event) => setLoggedAt(event.target.value)}
            />
          </label>
        </div>
        {!log && (
          <label className="block space-y-1">
            <span className={UI.label}>Contact (optional)</span>
            <select className={UI.input} value={contactId} onChange={(event) => setContactId(event.target.value)}>
              <option value="">Account only</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.firstName} {contact.lastName}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
          <button type="button" className={UI.btnSecondary} onClick={onClose} disabled={working}>
            Cancel
          </button>
          <button
            type="submit"
            className={UI.btnPrimary}
            disabled={working || selecting || activeClientAccount.id !== clientId}
          >
            {working ? "Saving…" : log ? "Save correction" : "Save time log"}
          </button>
        </div>
      </form>
    </div>
  );
}
