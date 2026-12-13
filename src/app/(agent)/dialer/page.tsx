"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, Delete, Headphones, PhoneCall, RefreshCw, Search } from "lucide-react";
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
  return (
    <Suspense fallback={<div className={UI.pageContainer} />}>
      <SmartDialerContent />
    </Suspense>
  );
}

function SmartDialerContent() {
  const searchParams = useSearchParams();
  const initialPrefill = useRef({
    phone: searchParams.get("phone")?.trim() ?? "",
    contactId: searchParams.get("contactId")?.trim() ?? "",
  });
  const prefillApplied = useRef(false);
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [identities, setIdentities] = useState<CommunicationIdentity[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [identityId, setIdentityId] = useState("");
  const [contactId, setContactId] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [phoneNumber, setPhoneNumber] = useState(() => initialPrefill.current.phone);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const requestVersion = useRef(0);
  const currentClientAccountId = useRef(activeClientAccount.id);

  useEffect(() => {
    currentClientAccountId.current = activeClientAccount.id;
  }, [activeClientAccount.id]);

  const loadGateway = useCallback(
    async (forceRefresh = false) => {
      if (!isClientAccountReady) return;
      const version = ++requestVersion.current;
      const clientAccountId = activeClientAccount.id;
      const cacheScope = `dialer:${clientAccountId}`;
      const { phone: prefillPhone, contactId: prefillContactId } = initialPrefill.current;
      const shouldApplyPrefill = !prefillApplied.current && Boolean(prefillPhone || prefillContactId);
      if (forceRefresh) {
        invalidateApiCache("/api/communications/identities", cacheScope);
        invalidateApiCache("/api/contacts?view=summary", cacheScope);
      }
      const cachedIdentities = !forceRefresh
        ? getCachedApiValue<{ success: true; identities: CommunicationIdentity[] }>(
            cacheScope,
            "/api/communications/identities",
          )
        : null;
      const cachedContacts = !forceRefresh
        ? getCachedApiValue<{ success: true; contacts: Contact[] }>(
            cacheScope,
            "/api/contacts?view=summary",
          )
        : null;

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
      if (!shouldApplyPrefill) {
        setContactId("");
        setPhoneNumber("");
        setContactSearch("");
      } else {
        setPhoneNumber(prefillPhone);
      }

      try {
        const [identityData, contactData] = await Promise.all([
          fetchCachedApiJson<{ success: true; identities: CommunicationIdentity[] }>(
            cacheScope,
            "/api/communications/identities",
          ),
          fetchCachedApiJson<{ success: true; contacts: Contact[] }>(
            cacheScope,
            "/api/contacts?view=summary",
          ),
        ]);
        if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;

        const availableIdentities = identityData.identities as CommunicationIdentity[];
        const loadedContacts = contactData.contacts as Contact[];
        setIdentities(availableIdentities);
        setContacts(loadedContacts);
        setIdentityId((current) =>
          availableIdentities.some((identity) => identity.id === current)
            ? current
            : availableIdentities.find((identity) => identity.isDefault)?.id ?? availableIdentities[0]?.id ?? "",
        );
        if (shouldApplyPrefill) {
          prefillApplied.current = true;
          const matched = prefillContactId
            ? loadedContacts.find((c) => c.id === prefillContactId)
            : loadedContacts.find(
                (c) =>
                  c.phone &&
                  c.phone.replace(/[\s().-]/g, "") === prefillPhone.replace(/[\s().-]/g, ""),
              );
          if (matched) {
            setContactId(matched.id);
            setPhoneNumber(matched.phone ?? prefillPhone);
          } else if (prefillPhone) {
            setContactId("");
            setPhoneNumber(prefillPhone);
          }
        }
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
        if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
          setIsLoading(false);
        }
      }
    },
    [isClientAccountReady, activeClientAccount.id],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadGateway();
    }, 0);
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
      field?.setSelectionRange(
        left + (key === "delete" ? 0 : key.length),
        left + (key === "delete" ? 0 : key.length),
      );
    });
  };

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Smart Dialer"
        description="Outbound browser calling through your assigned client Twilio caller ID."
        icon={<PhoneCall className="h-3.5 w-3.5" />}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <button
            type="button"
            onClick={() => void loadGateway(true)}
            disabled={isLoading}
            className={UI.btnSecondary}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            {isLoading ? "Loading…" : "Refresh"}
          </button>
        }
      />

      {feedback && (
        <InlineAlert tone={feedback.tone === "success" ? "success" : "error"}>
          {feedback.text}
        </InlineAlert>
      )}

      {/* Split Calling Studio: Left Queue + Caller ID | Right Precision Dialpad */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {/* Caller Identity Bar */}
          <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#4F46E5]">
                  <Building2 className="h-3.5 w-3.5" />
                </span>
                <div>
                  <label htmlFor="calling-identity" className="block text-[12px] font-semibold text-[#0D0E11]">
                    Outbound caller ID
                  </label>
                  <p className="text-[11px] text-[#6E7485]">Assigned client Twilio identity</p>
                </div>
              </div>
              <div className="w-full sm:w-72">
                <select
                  id="calling-identity"
                  value={identityId}
                  onChange={(event) => setIdentityId(event.target.value)}
                  disabled={isLoading || !identities.length}
                  className={UI.inputCompact}
                >
                  {!identities.length && (
                    <option value="">{isLoading ? "Loading identities…" : "No number assigned"}</option>
                  )}
                  {identities.map((identity) => (
                    <option key={identity.id} value={identity.id}>
                      {identity.label} · {identity.phoneNumber}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {!selectedIdentity && !isLoading && (
              <p className="mt-2.5 text-[12px] font-medium text-amber-800">
                Ask your administrator to assign a Twilio number to this client before calling.
              </p>
            )}
          </div>

          {/* Searchable Contact Queue */}
          <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5">
              <div className="relative min-w-0 flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#868C98]" />
                <input
                  id="contact-search"
                  aria-label="Search contacts"
                  value={contactSearch}
                  onChange={(event) => setContactSearch(event.target.value)}
                  placeholder="Search contacts by name, company, or phone…"
                  className={`${UI.inputCompact} pl-8`}
                />
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#6E7485]">
                {matchingContacts.length} contacts
              </span>
            </div>

            <div className="max-h-[460px] divide-y divide-[#F1F3F5] overflow-y-auto">
              {matchingContacts.map((contact) => {
                const selected = contactId === contact.id;
                return (
                  <button
                    key={contact.id}
                    type="button"
                    disabled={!contact.phone}
                    onClick={() => {
                      setContactId(contact.id);
                      setPhoneNumber(contact.phone ?? "");
                    }}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
                      selected ? "bg-[#EEF2FF]/75" : "hover:bg-[#F9FAFB]"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold ${
                        selected
                          ? "bg-[#0D0E11] text-white"
                          : "border border-[#E5E7EB] bg-[#F7F8F9] text-[#4B5162]"
                      }`}
                    >
                      {contact.firstName[0]}
                      {contact.lastName[0]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[#0D0E11]">
                        {contact.firstName} {contact.lastName}
                      </span>
                      <span className="block truncate text-[11.5px] text-[#6E7485]">
                        {contact.company || contact.email || "Contact"}
                      </span>
                    </span>
                    <span className="font-mono text-[12px] tabular-nums text-[#4B5162]">
                      {contact.phone || "No phone"}
                    </span>
                  </button>
                );
              })}

              {isLoading && (
                <div className="space-y-2 p-4">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded-md bg-[#F1F3F5]" />
                  ))}
                </div>
              )}

              {!isLoading && !matchingContacts.length && (
                <div className="p-5">
                  <EmptyState
                    compact
                    title={contactSearch ? "No matching contacts" : "No contacts in this client"}
                    description={
                      contactSearch
                        ? "Try a different search term or dial a number directly."
                        : "Import contacts or dial an international number using the keypad."
                    }
                  />
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Precision Hardware-Inspired Dialpad Deck */}
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 lg:sticky lg:top-6">
          <div className="mb-3 flex items-center justify-between border-b border-[#F1F3F5] pb-2.5">
            <span className="text-[13px] font-semibold text-[#0D0E11]">Dialpad</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F7F8F9] px-2 py-0.5 text-[11px] font-medium text-[#606673]">
              <Headphones className="h-3 w-3" />
              Laptop audio
            </span>
          </div>

          <label htmlFor="dial-number" className="sr-only">
            Phone number including country code
          </label>
          <input
            ref={numberInput}
            id="dial-number"
            type="tel"
            autoComplete="tel"
            value={phoneNumber}
            onChange={(event) => {
              setPhoneNumber(event.target.value);
              setContactId("");
            }}
            placeholder="+1 555 010 9900"
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-3 text-center font-mono text-[19px] font-semibold tracking-wide tabular-nums text-[#0D0E11] outline-none transition-colors focus:border-[#4F46E5] focus:bg-white focus:ring-2 focus:ring-[#4F46E5]/15"
          />

          <div className="mb-3 mt-1.5 flex items-center justify-between text-[11.5px]">
            <span className="truncate text-[#6E7485]">
              {selectedContact ? `${selectedContact.firstName} ${selectedContact.lastName}` : "Direct dial"}
            </span>
            <button
              type="button"
              onClick={() => {
                setPhoneNumber("");
                setContactId("");
                numberInput.current?.focus();
              }}
              className="font-medium text-[#6E7485] transition-colors hover:text-[#0D0E11] cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-1.5" aria-label="Dialpad">
            {[
              ["1", ""],
              ["2", "ABC"],
              ["3", "DEF"],
              ["4", "GHI"],
              ["5", "JKL"],
              ["6", "MNO"],
              ["7", "PQRS"],
              ["8", "TUV"],
              ["9", "WXYZ"],
              ["+", ""],
              ["0", ""],
              ["delete", ""],
            ].map(([key, letters]) => (
              <button
                type="button"
                key={key}
                aria-label={
                  key === "delete"
                    ? "Delete previous digit"
                    : key === "+"
                    ? "Plus country code prefix"
                    : key
                }
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => editNumber(key)}
                className="flex h-12 flex-col items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-[#0D0E11] transition-colors hover:border-[#D1D5DB] hover:bg-[#F2F4F7] active:scale-[0.97] cursor-pointer"
              >
                {key === "delete" ? (
                  <Delete className="h-4 w-4 text-[#606673]" />
                ) : (
                  <>
                    <span className="text-[17px] font-semibold leading-none tabular-nums">{key}</span>
                    {letters && (
                      <span aria-hidden="true" className="mt-0.5 text-[8.5px] font-medium tracking-[0.16em] text-[#868C98]">
                        {letters}
                      </span>
                    )}
                  </>
                )}
              </button>
            ))}
          </div>

          {phoneNumber && !validDestination && (
            <p className="mb-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] px-2.5 py-1.5 text-[11.5px] text-[#4B5162]">
              Enter a full international E.164 number starting with +.
            </p>
          )}

          <BrowserCallControls
            key={`${activeClientAccount.id}:${identityId}`}
            input={{
              clientAccountId: activeClientAccount.id,
              identityId,
              contactId: contactId || undefined,
              phoneNumber: contactId ? undefined : phoneNumber,
            }}
            destination={destination}
            disabled={
              isLoading ||
              !isClientAccountReady ||
              !identityId ||
              !validDestination ||
              selectedIdentity?.provider !== "TWILIO"
            }
          />
        </section>
      </div>
    </div>
  );
}
