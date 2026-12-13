"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity,
  Calendar,
  ChevronRight,
  GitCommit,
  Layers,
  PhoneCall,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { useAutoSync } from "@/lib/sync/use-auto-sync";
import { useKeyboardList } from "@/lib/ui/use-keyboard-list";
import {
  EmptyState,
  InlineAlert,
  Kbd,
  PageHeader,
  SegmentedControl,
  SlideOverDrawer,
  StatusBadge,
  UI,
} from "@/components/ui/DesignSystem";

export interface FieldDiff {
  field: string;
  oldValue: string;
  newValue: string;
  winningSource: string;
}

export interface TimelineEvent {
  id: string;
  time: string;
  timestamp: string;
  title: string;
  description: string;
  source: "HubSpot" | "Zoho" | "Twilio" | "AI Copilot" | "Manual" | "MOCK" | string;
  type: "sync" | "ai" | "call" | "meeting" | "task" | "deal" | "lead" | "sms" | "email" | "note" | "crm_activity" | string;
  icon: React.ComponentType<{ className?: string }>;
  entity: string;
  entityEmail?: string;
  entityCompany?: string;
  syncStatus: "success" | "warning" | "error";
  latencyMs: number;
  diffs?: FieldDiff[];
  aiReasoning?: string;
  transcript?: string;
}

type InteractionType = "CALL" | "SMS" | "EMAIL" | "MEETING" | "NOTE" | "TASK" | "CRM_ACTIVITY";
type InteractionDirection = "INBOUND" | "OUTBOUND" | "INTERNAL";

interface ContactOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  company: string | null;
}

interface InteractionFormValues {
  type: InteractionType;
  direction: InteractionDirection;
  subject: string;
  body: string;
  contactId: string;
}

const emptyInteractionForm = (): InteractionFormValues => ({
  type: "NOTE",
  direction: "INTERNAL",
  subject: "",
  body: "",
  contactId: "",
});

export default function TimelinePage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSource, setFilterSource] = useState("All");
  const [filterType, setFilterType] = useState("All");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [drawerEvent, setDrawerEvent] = useState<TimelineEvent | null>(null);
  const [drawerTab, setDrawerTab] = useState<"overview" | "diffs">("overview");
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [interactionForm, setInteractionForm] = useState<InteractionFormValues>(emptyInteractionForm);
  const [interactionError, setInteractionError] = useState<string | null>(null);
  const [isSavingInteraction, setIsSavingInteraction] = useState(false);
  const [drawerNotice, setDrawerNotice] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const currentClientAccountId = useRef(activeClientAccount.id);

  useEffect(() => {
    currentClientAccountId.current = activeClientAccount.id;
  }, [activeClientAccount.id]);

  const loadInteractions = useCallback(
    async (clearWorkspace = false) => {
      if (!isClientAccountReady) return;
      const version = ++requestVersion.current;
      const clientAccountId = activeClientAccount.id;
      if (clearWorkspace) {
        setIsInitialLoading(true);
        setEvents([]);
        setContacts([]);
        setIsLogModalOpen(false);
        setDrawerEvent(null);
        setIsSavingInteraction(false);
      }
      try {
        const response = await fetch("/api/interactions", { cache: "no-store" });
        const data = await response.json();
        if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
        if (!response.ok || !data.success) return;
        setEvents(
          data.interactions.map(
            (interaction: {
              id: string;
              type: string;
              direction: string;
              source: string;
              subject: string | null;
              body: string;
              occurredAt: string;
              contact: { id: string; firstName: string; lastName: string; company: string | null; email: string | null } | null;
              companyLinks: Array<{ company: { id: string; name: string } }>;
              dealLinks: Array<{ deal: { id: string; title: string; stageLabel: string | null } }>;
            }) => {
              const type = interaction.type.toLowerCase();
              const icon =
                interaction.type === "CALL"
                  ? PhoneCall
                  : interaction.type === "MEETING"
                  ? Calendar
                  : interaction.type === "NOTE"
                  ? Zap
                  : interaction.type === "EMAIL"
                  ? Activity
                  : interaction.type === "SMS"
                  ? Radio
                  : Layers;
              const contactName = interaction.contact
                ? `${interaction.contact.firstName} ${interaction.contact.lastName}`
                : interaction.companyLinks[0]?.company.name || interaction.dealLinks[0]?.deal.title || "";
              return {
                id: interaction.id,
                time: new Date(interaction.occurredAt).toLocaleString(),
                timestamp: new Date(interaction.occurredAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                }),
                title: interaction.subject || `${interaction.type.replace("_", " ")} logged`,
                description: interaction.body,
                source: interaction.source === "MANUAL" ? "Manual" : interaction.source,
                type,
                icon,
                entity: contactName,
                entityEmail: interaction.contact?.email || undefined,
                entityCompany:
                  interaction.contact?.company || interaction.companyLinks[0]?.company.name || undefined,
                syncStatus: "success",
                latencyMs: 0,
              } as TimelineEvent;
            },
          ),
        );
      } finally {
        if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
          setIsInitialLoading(false);
        }
      }
    },
    [activeClientAccount.id, isClientAccountReady],
  );

  useEffect(() => {
    void loadInteractions(true);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void loadInteractions().catch(() => {});
    }, 15000);
    return () => clearInterval(interval);
  }, [loadInteractions]);

  useAutoSync({
    scope: "agency",
    enabled: isClientAccountReady,
    onSynced: () => loadInteractions(false),
  });

  const openManualLog = async () => {
    const version = requestVersion.current;
    const clientAccountId = activeClientAccount.id;
    setInteractionForm(emptyInteractionForm());
    setContactSearch("");
    setInteractionError(null);
    setIsLogModalOpen(true);
    setIsLoadingContacts(true);
    try {
      const response = await fetch("/api/contacts?view=summary", { cache: "no-store" });
      const data = await response.json();
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      if (!response.ok || !data.success) {
        setContacts([]);
        setInteractionError(data?.error?.message ?? "Contacts could not be loaded for this client account.");
        return;
      }
      setContacts(data.contacts ?? []);
    } catch {
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      setContacts([]);
      setInteractionError("Contacts could not be loaded for this client account.");
    } finally {
      if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
        setIsLoadingContacts(false);
      }
    }
  };

  const handleManualLog = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const version = requestVersion.current;
    const clientAccountId = activeClientAccount.id;
    setInteractionError(null);
    setIsSavingInteraction(true);
    try {
      const response = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: interactionForm.type,
          direction: interactionForm.direction,
          subject: interactionForm.subject || undefined,
          body: interactionForm.body,
          contactId: interactionForm.contactId || undefined,
        }),
      });
      const data = await response.json();
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      if (!response.ok || !data.success) {
        setInteractionError(data?.error?.message ?? "The interaction could not be saved.");
        return;
      }
      setIsLogModalOpen(false);
      await loadInteractions();
    } catch {
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      setInteractionError("The interaction could not be saved. Try again.");
    } finally {
      setIsSavingInteraction(false);
    }
  };

  const handleRefreshStream = async () => {
    setIsRefreshing(true);
    await loadInteractions();
    setIsRefreshing(false);
  };

  const filteredEvents = events.filter((evt) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      evt.title.toLowerCase().includes(q) ||
      evt.description.toLowerCase().includes(q) ||
      evt.entity.toLowerCase().includes(q) ||
      evt.id.toLowerCase().includes(q);
    const matchesSource =
      filterSource === "All" || evt.source.toLowerCase() === filterSource.toLowerCase();
    const matchesType =
      filterType === "All" || evt.type.toLowerCase() === filterType.toLowerCase();
    return matchesSearch && matchesSource && matchesType;
  });

  const matchingContacts = contacts.filter((contact) => {
    const query = contactSearch.trim().toLowerCase();
    if (!query) return true;
    return [contact.firstName, contact.lastName, contact.email, contact.company]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase().includes(query));
  });

  const selectedContact = contacts.find((contact) => contact.id === interactionForm.contactId);
  const callsCount = events.filter((e) => e.type === "call").length;
  const messagesCount = events.filter((e) => e.type === "sms" || e.type === "email").length;
  const notesCount = events.filter((e) => e.type === "note" || e.type === "meeting" || e.type === "task").length;

  const { activeIndex, setActiveIndex } = useKeyboardList({
    count: filteredEvents.length,
    disabled: isLogModalOpen,
    onStep: (nextIndex) => {
      if (drawerEvent && filteredEvents[nextIndex]) {
        setDrawerEvent(filteredEvents[nextIndex]);
        setDrawerTab("overview");
        setDrawerNotice(null);
      }
    },
    onOpen: (index) => {
      const target = filteredEvents[index];
      if (!target) return;
      setDrawerEvent(target);
      setDrawerTab("overview");
      setDrawerNotice(null);
    },
    onClose: drawerEvent
      ? () => {
          setDrawerEvent(null);
          setDrawerNotice(null);
        }
      : undefined,
  });

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Aggregation Timeline"
        description="Chronological activity stream across HubSpot imports, Twilio calls/SMS, and manual notes."
        icon={<GitCommit className="h-3.5 w-3.5" />}
        count={events.length}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleRefreshStream()}
              disabled={isRefreshing}
              className={UI.btnSecondary}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button type="button" onClick={() => void openManualLog()} className={UI.btnPrimary}>
              <Plus className="h-3.5 w-3.5" />
              Log interaction
            </button>
          </>
        }
      />

      {/* Compact Metric Strip */}
      <section className="grid grid-cols-2 divide-y divide-[#E5E7EB] overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: "Total records", value: events.length },
          { label: "Calls logged", value: callsCount },
          { label: "Emails & SMS", value: messagesCount },
          { label: "Notes & meetings", value: notesCount },
        ].map((metric) => (
          <div key={metric.label} className="px-4 py-3">
            <p className="text-[11.5px] font-medium text-[#606673]">{metric.label}</p>
            <p className="mt-1 text-[20px] font-semibold tracking-[-0.025em] tabular-nums text-[#0D0E11]">
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      {/* Inline Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#868C98]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search events, contacts, or content…"
            className={`${UI.inputCompact} pl-8`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={filterSource}
            onChange={setFilterSource}
            options={[
              { value: "All", label: "All" },
              { value: "HubSpot", label: "HubSpot" },
              { value: "Twilio", label: "Twilio" },
              { value: "Manual", label: "Manual" },
            ]}
          />
          <select
            aria-label="Filter by activity type"
            value={filterType}
            onChange={(event) => setFilterType(event.target.value)}
            className={`${UI.inputCompact} w-auto`}
          >
            <option value="All">All types</option>
            <option value="call">Calls</option>
            <option value="sms">SMS</option>
            <option value="email">Emails</option>
            <option value="meeting">Meetings</option>
            <option value="note">Notes</option>
            <option value="task">Tasks</option>
          </select>
        </div>
      </div>

      {/* Dense Chronological Activity Feed */}
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 text-[11.5px] font-medium text-[#606673]">
          <div className="flex items-center gap-3">
            <span>Chronological feed</span>
            <span className="hidden items-center gap-1 text-[11px] font-normal text-[#868C98] md:inline-flex">
              <Kbd>J</Kbd>
              <Kbd>K</Kbd>
              <span>step</span>
              <Kbd>↵</Kbd>
              <span>inspect</span>
            </span>
          </div>
          <span className="font-mono tabular-nums">
            Showing {filteredEvents.length} of {events.length}
          </span>
        </div>

        {isInitialLoading ? (
          <div className="divide-y divide-[#F1F3F5] p-4 space-y-2.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-md bg-[#F1F3F5]" />
            ))}
          </div>
        ) : filteredEvents.length ? (
          <div className="divide-y divide-[#F1F3F5]">
            {filteredEvents.map((evt, index) => {
              const Icon = evt.icon;
              const isKbActive = index === activeIndex || drawerEvent?.id === evt.id;
              return (
                <button
                  key={evt.id}
                  type="button"
                  data-kb-active={isKbActive ? "true" : undefined}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    setActiveIndex(index);
                    setDrawerEvent(evt);
                    setDrawerTab("overview");
                    setDrawerNotice(null);
                  }}
                  className={`group flex w-full items-start gap-3.5 px-4 py-3 text-left transition-colors cursor-pointer ${
                    isKbActive
                      ? "bg-[#EEF2FF]/70 ring-1 ring-inset ring-[#C7D2FE]"
                      : "hover:bg-[#F9FAFB]"
                  }`}
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-[#F7F8F9] text-[#4B5162] group-hover:border-[#D1D5DB] group-hover:bg-white group-hover:text-[#4F46E5]">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-[#0D0E11]">
                        {evt.title}
                      </span>
                      <StatusBadge dot={false} tone="neutral" label={evt.source} />
                      <span className="text-[11px] uppercase tracking-wide text-[#868C98]">
                        {evt.type}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-[#4B5162]">
                      {evt.description}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-[#6E7485]">
                      {evt.entity && <span className="font-medium text-[#374151]">{evt.entity}</span>}
                      {evt.entityCompany && <span>· {evt.entityCompany}</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pt-0.5">
                    <time className="font-mono text-[11.5px] tabular-nums text-[#868C98]">
                      {evt.time}
                    </time>
                    <ChevronRight className="h-4 w-4 text-[#C4C9D4] transition-transform group-hover:translate-x-0.5 group-hover:text-[#4B5162]" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-6">
            <EmptyState
              compact
              icon={<GitCommit className="h-4 w-4" />}
              title={
                events.length
                  ? "No events match your current filters"
                  : "No interactions recorded for this client yet"
              }
              description={
                events.length
                  ? "Clear the search query or source filter to see all recorded activity."
                  : "Log a call, note, email, or sync your connected CRM to populate this timeline."
              }
              action={
                events.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setFilterSource("All");
                      setFilterType("All");
                    }}
                    className={UI.btnSecondary}
                  >
                    Reset filters
                  </button>
                ) : (
                  <button type="button" onClick={() => void openManualLog()} className={UI.btnPrimary}>
                    <Plus className="h-3.5 w-3.5" />
                    Log first interaction
                  </button>
                )
              }
            />
          </div>
        )}
      </section>

      {/* Attio-Style Right Slide-Over Inspector */}
      <SlideOverDrawer
        open={Boolean(drawerEvent)}
        onClose={() => {
          setDrawerEvent(null);
          setDrawerNotice(null);
        }}
        title={drawerEvent?.title ?? ""}
        subtitle={drawerEvent ? `${drawerEvent.source} · ${drawerEvent.time}` : undefined}
        headerActions={
          drawerEvent && <StatusBadge tone="success" label={drawerEvent.syncStatus} />
        }
      >
        {drawerEvent && (
          <div className="space-y-4">
            {drawerEvent.diffs && drawerEvent.diffs.length > 0 && (
              <SegmentedControl
                value={drawerTab}
                onChange={setDrawerTab}
                options={[
                  { value: "overview", label: "Overview" },
                  { value: "diffs", label: "Field diffs", count: drawerEvent.diffs.length },
                ]}
              />
            )}

            {drawerTab === "overview" && (
              <div className="space-y-4">
                <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                  <p className="text-[11px] font-medium text-[#6E7485]">Activity body</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-[#0D0E11]">
                    {drawerEvent.description}
                  </p>
                </div>

                <dl className="divide-y divide-[#F1F3F5] rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-[12.5px]">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6E7485]">Entity</dt>
                    <dd className="font-medium text-[#0D0E11]">{drawerEvent.entity || "Account-level"}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6E7485]">Company</dt>
                    <dd className="text-[#374151]">{drawerEvent.entityCompany || "—"}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6E7485]">Email</dt>
                    <dd className="font-mono text-[12px] text-[#4F46E5]">{drawerEvent.entityEmail || "—"}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6E7485]">Type</dt>
                    <dd className="uppercase text-[#374151]">{drawerEvent.type}</dd>
                  </div>
                </dl>

                {drawerEvent.aiReasoning && (
                  <div className="rounded-lg border border-[#C7D2FE] bg-[#EEF2FF]/60 p-3.5">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#3730A3]">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI reasoning
                    </p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#1E1B4B]">
                      {drawerEvent.aiReasoning}
                    </p>
                  </div>
                )}

                {drawerEvent.transcript && (
                  <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                    <p className="text-[12px] font-semibold text-[#0D0E11]">Transcript excerpt</p>
                    <p className="mt-1.5 text-[12.5px] italic leading-relaxed text-[#4B5162]">
                      &ldquo;{drawerEvent.transcript}&rdquo;
                    </p>
                  </div>
                )}
              </div>
            )}

            {drawerTab === "diffs" && drawerEvent.diffs && (
              <div className="space-y-2.5">
                {drawerEvent.diffs.map((diff, i) => (
                  <div key={i} className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-[12px]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0D0E11]">{diff.field}</span>
                      <StatusBadge dot={false} tone="success" label={`Winner: ${diff.winningSource}`} />
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="rounded border border-rose-200 bg-white p-2">
                        <span className="block text-[10.5px] text-[#6E7485]">Previous</span>
                        <span className="text-rose-700 line-through">{diff.oldValue}</span>
                      </div>
                      <div className="rounded border border-emerald-200 bg-white p-2">
                        <span className="block text-[10.5px] text-[#6E7485]">Updated</span>
                        <span className="font-medium text-emerald-700">{diff.newValue}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {drawerNotice && <InlineAlert tone="info">{drawerNotice}</InlineAlert>}

            <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-4">
              <button
                type="button"
                onClick={() => {
                  setDrawerEvent(null);
                  setDrawerNotice(null);
                }}
                className={UI.btnSecondary}
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  setDrawerNotice(
                    "Event re-triggering belongs to Telemetry & Logs and is not available from the interaction timeline.",
                  )
                }
                className={UI.btnGhost}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Re-trigger info
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Log Interaction Modal */}
      {isLogModalOpen && (
        <div
          className="dashboard-overlay flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-interaction-title"
          onClick={() => setIsLogModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-palette-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-[#E5E7EB] pb-3">
              <div>
                <h2 id="log-interaction-title" className="text-[15px] font-semibold text-[#0D0E11]">
                  Log manual interaction
                </h2>
                <p className="mt-0.5 text-[12px] text-[#606673]">
                  Scoped to {activeClientAccount.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="rounded-md p-1 text-[#6E7485] hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
                aria-label="Close interaction form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleManualLog} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className={UI.label}>Interaction type</span>
                  <select
                    value={interactionForm.type}
                    onChange={(event) => {
                      const type = event.target.value as InteractionType;
                      setInteractionForm((current) => ({
                        ...current,
                        type,
                        direction: type === "NOTE" ? "INTERNAL" : current.direction,
                      }));
                    }}
                    className={UI.input}
                  >
                    <option value="CALL">Call</option>
                    <option value="SMS">SMS</option>
                    <option value="EMAIL">Email</option>
                    <option value="MEETING">Meeting</option>
                    <option value="NOTE">Note</option>
                    <option value="TASK">Task</option>
                    <option value="CRM_ACTIVITY">CRM activity</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className={UI.label}>Direction</span>
                  <select
                    value={interactionForm.direction}
                    onChange={(event) =>
                      setInteractionForm((current) => ({
                        ...current,
                        direction: event.target.value as InteractionDirection,
                      }))
                    }
                    className={UI.input}
                  >
                    <option value="OUTBOUND">Outbound</option>
                    <option value="INBOUND">Inbound</option>
                    <option value="INTERNAL">Internal</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className={UI.label}>Subject</span>
                <input
                  type="text"
                  value={interactionForm.subject}
                  onChange={(event) =>
                    setInteractionForm((current) => ({ ...current, subject: event.target.value }))
                  }
                  placeholder="Optional summary"
                  className={UI.input}
                />
              </label>

              <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={UI.label}>Associate contact (optional)</span>
                  {selectedContact && (
                    <button
                      type="button"
                      onClick={() => setInteractionForm((current) => ({ ...current, contactId: "" }))}
                      className="text-[11.5px] font-medium text-[#4F46E5] hover:underline cursor-pointer"
                    >
                      Clear selection
                    </button>
                  )}
                </div>
                <input
                  type="search"
                  value={contactSearch}
                  onChange={(event) => setContactSearch(event.target.value)}
                  placeholder="Search contacts by name, email, or company…"
                  className={UI.inputCompact}
                />
                {selectedContact && (
                  <div className="rounded-md border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-1.5 text-[12px] font-medium text-[#3730A3]">
                    Selected: {selectedContact.firstName} {selectedContact.lastName}
                    {selectedContact.company ? ` · ${selectedContact.company}` : ""}
                  </div>
                )}
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {isLoadingContacts ? (
                    <p className="py-2 text-center text-[12px] text-[#6E7485]">Loading contacts…</p>
                  ) : matchingContacts.length ? (
                    matchingContacts.map((contact) => (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() =>
                          setInteractionForm((current) => ({ ...current, contactId: contact.id }))
                        }
                        className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                          interactionForm.contactId === contact.id
                            ? "border-[#4F46E5] bg-[#EEF2FF]/60 font-medium text-[#0D0E11]"
                            : "border-transparent bg-white hover:border-[#E5E7EB]"
                        }`}
                      >
                        <span className="truncate font-medium text-[#0D0E11]">
                          {contact.firstName} {contact.lastName}
                        </span>
                        <span className="ml-2 truncate text-[11px] text-[#6E7485]">
                          {contact.company || contact.email || ""}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="py-2 text-center text-[12px] text-[#6E7485]">
                      No matching contacts.
                    </p>
                  )}
                </div>
              </div>

              <label className="block space-y-1">
                <span className={UI.label}>Details</span>
                <textarea
                  required
                  rows={4}
                  value={interactionForm.body}
                  onChange={(event) =>
                    setInteractionForm((current) => ({ ...current, body: event.target.value }))
                  }
                  placeholder="Record the outcome, context, or next step…"
                  className={UI.input}
                />
              </label>

              {interactionError && <InlineAlert tone="error">{interactionError}</InlineAlert>}

              <div className="flex justify-end gap-2 border-t border-[#E5E7EB] pt-3.5">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  disabled={isSavingInteraction}
                  className={UI.btnSecondary}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingInteraction || !interactionForm.body.trim()}
                  className={UI.btnPrimary}
                >
                  {isSavingInteraction ? "Saving…" : "Save interaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
