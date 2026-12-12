"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, PhoneCall, Search, Delete, Headphones, RefreshCw } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import BrowserCallControls from "@/components/BrowserCallControls";
import { EmptyState, InlineAlert, PageHeader, UI } from "@/components/ui/DesignSystem";

interface CommunicationIdentity {
  id: string;
  provider: "TWILIO" | "MOCK";
  label: string;
  phoneNumber: string;
  isDefault: boolean;
  clientAccount: { name: string; brandName: string };
}

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  email: string | null;
  company: string | null;
}

export default function SmartDialerPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [identities, setIdentities] = useState<CommunicationIdentity[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [identityId, setIdentityId] = useState("");
  const [contactId, setContactId] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const requestVersion = useRef(0);
  const currentClientAccountId = useRef(activeClientAccount.id);

  useEffect(() => {
    currentClientAccountId.current = activeClientAccount.id;
  }, [activeClientAccount.id]);

  const loadGateway = useCallback(async (forceRefresh = false) => {
    if (!isClientAccountReady) return;
    const version = ++requestVersion.current;
    const clientAccountId = activeClientAccount.id;
    const cacheScope = `dialer:${clientAccountId}`;
    if (forceRefresh) {
      invalidateApiCache("/api/communications/identities", cacheScope);
      invalidateApiCache("/api/contacts?view=summary", cacheScope);
    }
    const cachedIdentities = !forceRefresh ? getCachedApiValue<{ success: true; identities: CommunicationIdentity[] }>(cacheScope, "/api/communications/identities") : null;
    const cachedContacts = !forceRefresh ? getCachedApiValue<{ success: true; contacts: Contact[] }>(cacheScope, "/api/contacts?view=summary") : null;

    setFeedback(null);
    if (cachedIdentities && cachedContacts) {
      const available = cachedIdentities.identities;
      setIdentities(available);
      setContacts(cachedContacts.contacts);
      setIdentityId((current) =>
        available.some((identity) => identity.id === current)
          ? current
          : available.find((identity) => identity.isDefault)?.id ?? available[0]?.id ?? "",
      );
    } else {
      setIsLoading(true);
      setIdentities([]);
      setContacts([]);
      setIdentityId("");
    }
    setContactId("");
    setPhoneNumber("");
    setContactSearch("");

    try {
      const [identityData, contactData] = await Promise.all([
        fetchCachedApiJson<{ success: true; identities: CommunicationIdentity[] }>(cacheScope, "/api/communications/identities"),
        fetchCachedApiJson<{ success: true; contacts: Contact[] }>(cacheScope, "/api/contacts?view=summary"),
      ]);
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;

      const availableIdentities = identityData.identities as CommunicationIdentity[];
      setIdentities(availableIdentities);
      setContacts(contactData.contacts as Contact[]);
      setIdentityId((current) =>
        availableIdentities.some((identity) => identity.id === current)
          ? current
          : availableIdentities.find((identity) => identity.isDefault)?.id ?? availableIdentities[0]?.id ?? "",
      );
    } catch (error) {
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      if (!cachedIdentities && !cachedContacts) {
        setIdentities([]);
        setContacts([]);
      }
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "The communication gateway could not be loaded.",
      });
    } finally {
      if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) setIsLoading(false);
    }
  }, [isClientAccountReady, activeClientAccount.id]);

  useEffect(() => {
    const timer = setTimeout(() => { void loadGateway(); }, 0);
    return () => clearTimeout(timer);
  }, [loadGateway]);

  const selectedIdentity = identities.find((identity) => identity.id === identityId);
  const selectedContact = contacts.find((contact) => contact.id === contactId);
  const destination = selectedContact?.phone ?? phoneNumber;
  const matchingContacts = useMemo(() => {
    const query = contactSearch.trim().toLowerCase();
    if (!query) return contacts;
    return contacts.filter((contact) =>
      [contact.firstName, contact.lastName, contact.phone, contact.email, contact.company]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(query)),
    );
  }, [contactSearch, contacts]);

  const numberInput = useRef<HTMLInputElement>(null);
  const validDestination = /^\+[1-9]\d{6,14}$/.test(destination.replace(/[\s().-]/g, ""));
  const editNumber = (key: string) => {
    const field = numberInput.current;
    const start = field?.selectionStart ?? phoneNumber.length;
    const end = field?.selectionEnd ?? start;
    const left = key === "delete" && start === end ? Math.max(0, start - 1) : start;
    const value = phoneNumber.slice(0, left) + (key === "delete" ? "" : key) + phoneNumber.slice(end);
    setPhoneNumber(value);
    setContactId("");
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(left + (key === "delete" ? 0 : key.length), left + (key === "delete" ? 0 : key.length));
    });
  };
  const inputCls = UI.input;
  const keyCls = "flex min-h-14 flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 text-slate-900 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/70 active:scale-[0.98] cursor-pointer";

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Smart Dialer"
        description="Choose a contact or dial an international number using your laptop microphone and headset."
        icon={<PhoneCall className="h-4 w-4 text-blue-600" />}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <button type="button" onClick={() => void loadGateway(true)} disabled={isLoading} className={UI.btnSecondary}>
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            {isLoading ? "Loading…" : "Refresh contacts"}
          </button>
        }
      />

      {feedback && (
        <InlineAlert tone={feedback.tone === "success" ? "success" : "error"}>
          {feedback.text}
        </InlineAlert>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200/80 bg-blue-50 text-blue-600"><Building2 className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Calling identity</h2>
                  <p className="text-xs text-slate-500">Client caller ID assigned by your administrator</p>
                </div>
              </div>
              {selectedIdentity && (
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-slate-700">
                  {selectedIdentity.phoneNumber}
                </span>
              )}
            </div>
            <label htmlFor="calling-identity" className="mb-1.5 block text-xs font-medium text-slate-700">Call on behalf of</label>
            <select id="calling-identity" value={identityId} onChange={event => setIdentityId(event.target.value)} disabled={isLoading || !identities.length} className={inputCls}>
              {!identities.length && <option value="">{isLoading ? "Loading identities…" : "No number assigned"}</option>}
              {identities.map(identity => <option key={identity.id} value={identity.id}>{identity.label} · {identity.phoneNumber}</option>)}
            </select>
            {!selectedIdentity && !isLoading && (
              <p className="mt-2.5 text-xs font-medium text-amber-800">Ask your admin to assign a Twilio number to this client.</p>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Contacts</h2>
              <span className="text-xs font-medium tabular-nums text-slate-500">{matchingContacts.length} available</span>
            </div>
            <div className="border-b border-slate-100 p-4">
              <label htmlFor="contact-search" className="sr-only">Search contacts</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input id="contact-search" value={contactSearch} onChange={event => setContactSearch(event.target.value)} placeholder="Search by name, company, or phone…" className={`${inputCls} pl-9`} />
              </div>
            </div>
            <div className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
              {matchingContacts.map(contact => (
                <button
                  key={contact.id}
                  type="button"
                  disabled={!contact.phone}
                  onClick={() => { setContactId(contact.id); setPhoneNumber(contact.phone ?? ""); }}
                  aria-pressed={contactId === contact.id}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
                    contactId === contact.id ? "bg-blue-50/80" : "hover:bg-slate-50"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${
                    contactId === contact.id
                      ? "border-blue-300 bg-blue-600 text-white"
                      : "border-slate-200 bg-slate-100 text-slate-700"
                  }`}>
                    {contact.firstName[0]}{contact.lastName[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{contact.firstName} {contact.lastName}</span>
                    <span className="block truncate text-xs text-slate-500">{contact.company || contact.email || "Contact"}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-600">{contact.phone || "No phone"}</span>
                </button>
              ))}
              {isLoading && (
                <div className="space-y-2.5 p-4">
                  {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}
                </div>
              )}
              {!isLoading && !matchingContacts.length && (
                <div className="p-5">
                  <EmptyState
                    compact
                    title={contactSearch ? "No matching contacts" : "No contacts available yet"}
                    description={contactSearch ? "Try a different name, company, or phone number." : "Import or create contacts for this client to dial directly."}
                  />
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><PhoneCall className="h-4 w-4 text-blue-600" />Dialpad</h2>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Headphones className="h-3.5 w-3.5" />Browser audio</span>
          </div>
          <label htmlFor="dial-number" className="sr-only">Phone number including country code</label>
          <input ref={numberInput} id="dial-number" type="tel" autoComplete="tel" value={phoneNumber}
            onChange={event => { setPhoneNumber(event.target.value); setContactId(""); }} placeholder="+1 555 010 9900"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-3.5 text-center font-mono text-xl font-semibold tracking-wide tabular-nums text-slate-900 outline-none transition-colors focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15" />
          <div className="mb-3 mt-1.5 flex justify-end text-xs">
            <button type="button" onClick={() => { setPhoneNumber(""); setContactId(""); numberInput.current?.focus(); }} className="rounded px-1.5 py-0.5 font-medium text-slate-500 transition-colors hover:text-slate-900 cursor-pointer">Clear</button>
          </div>
          <div className="mb-4 grid grid-cols-3 gap-2" aria-label="Dialpad">
            {[["1", ""], ["2", "ABC"], ["3", "DEF"], ["4", "GHI"], ["5", "JKL"], ["6", "MNO"], ["7", "PQRS"], ["8", "TUV"], ["9", "WXYZ"], ["+", ""], ["0", ""], ["delete", ""]].map(([key, letters]) =>
              <button type="button" key={key} aria-label={key === "delete" ? "Delete previous digit" : key === "+" ? "Plus country code prefix" : key}
                onMouseDown={event => event.preventDefault()} onClick={() => editNumber(key)} className={keyCls}>
                {key === "delete" ? <Delete className="h-4 w-4 text-slate-600" /> : <><span className="text-xl font-semibold tabular-nums">{key}</span><span aria-hidden="true" className="h-3 text-[9px] font-medium tracking-[0.18em] text-slate-400">{letters}</span></>}
              </button>)}
          </div>
          {phoneNumber && !validDestination && <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">Enter a complete international number starting with +.</p>}
          <BrowserCallControls key={`${activeClientAccount.id}:${identityId}`} input={{ clientAccountId: activeClientAccount.id, identityId, contactId: contactId || undefined, phoneNumber: contactId ? undefined : phoneNumber }} destination={destination}
            disabled={isLoading || !isClientAccountReady || !identityId || !validDestination || selectedIdentity?.provider !== "TWILIO"} />
        </section>
      </div>
    </div>
  );
}
