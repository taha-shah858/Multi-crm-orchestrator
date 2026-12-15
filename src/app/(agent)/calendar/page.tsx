"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
} from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { readApiJson } from "@/lib/http/client-api";
import CalendarConnectionsPanel from "@/components/calendar/CalendarConnectionsPanel";
import CalendarBookingFields from "@/components/calendar/CalendarBookingFields";
import { AiEngineSelector, type AiEngineChoice } from "@/components/ai/AiEngineSelector";
import {
  EmptyState,
  InlineAlert,
  PageHeader,
  SegmentedControl,
  SlideOverDrawer,
  StatusBadge,
  UI,
} from "@/components/ui/DesignSystem";
import type {
  SupportedCalendarProvider,
  CalendarConnectionSummary,
  CalendlyEventType,
} from "@/lib/calendar/calendar-types";

type Provider = SupportedCalendarProvider;
type Status = "SCHEDULED" | "CONFIRMED" | "CANCELLED";
type View = "WEEK" | "DAY" | "MONTH";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
  email?: string | null;
}
interface Appointment {
  id: string;
  userId: string | null;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  status: Status;
  provider: Provider;
  source: "MANUAL" | "INTENT_DETECTED";
  calendarSyncStatus: "LOCAL_ONLY" | "PENDING" | "SYNCED" | "FAILED" | "REVIEW_REQUIRED";
  lastSyncError: string | null;
  externalId: string | null;
  externalMetadata: { eventUrl?: string; rescheduleUrl?: string } | null;
  sendInvite: boolean;
  timeZone: string;
  calendlyEventTypeUri: string | null;
  intentDetected: boolean;
  contact: Contact | null;
  interaction: { id: string; subject: string | null; occurredAt: string } | null;
}
interface Intent {
  id: string;
  contactId: string | null;
  subject: string | null;
  body: string;
  occurredAt: string;
  contact: Contact | null;
  reason: string;
  analysis?: {
    evidence: string;
    proposedTime: string | null;
    startTime: string | null;
    durationMinutes: number;
  };
}
interface FormValues {
  title: string;
  description: string;
  contactId: string;
  interactionId: string;
  startTime: string;
  endTime: string;
  provider: Provider;
  status: Status;
  sendInvite: boolean;
  timeZone: string;
  calendlyEventTypeUri: string;
}

const blankForm = (): FormValues => ({
  title: "",
  description: "",
  contactId: "",
  interactionId: "",
  startTime: "",
  endTime: "",
  provider: "MANUAL",
  status: "SCHEDULED",
  sendInvite: false,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  calendlyEventTypeUri: "",
});
const localDateTime = (value: string) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const displayTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
const displayDateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const contactName = (contact: Contact | null) =>
  contact ? `${contact.firstName} ${contact.lastName}` : "Account-level meeting";
const sameDay = (one: Date, two: Date) =>
  one.getFullYear() === two.getFullYear() &&
  one.getMonth() === two.getMonth() &&
  one.getDate() === two.getDate();
const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const startOfWeek = (date: Date) =>
  addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -date.getDay());
const startOfMonthGrid = (date: Date) =>
  startOfWeek(new Date(date.getFullYear(), date.getMonth(), 1));

const eventSurface = (status: Status) =>
  status === "CONFIRMED"
    ? "border-[#D1D5DB] bg-white text-[#0D0E11] hover:border-[#9CA3AF]"
    : status === "CANCELLED"
    ? "border-[#E5E7EB] bg-[#F7F8F9] text-[#9CA3AF] line-through"
    : "border-[#E5E7EB] bg-[#F7F8F9] text-[#1F2329] hover:border-[#D1D5DB]";

export default function CalendarPage() {
  const { user, activeClientAccount, isClientAccountReady } = useClientAccount();
  const [connections, setConnections] = useState<CalendarConnectionSummary[]>([]);
  const [eventTypes, setEventTypes] = useState<CalendlyEventType[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [intents, setIntents] = useState<Intent[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [view, setView] = useState<View>("WEEK");
  const [focusDate, setFocusDate] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState<"ALL" | Status>("ALL");
  const [isLoading, setIsLoading] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [form, setForm] = useState<FormValues>(blankForm());
  const [contactSearch, setContactSearch] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [script, setScript] = useState("");
  const [scriptContact, setScriptContact] = useState("");
  const [signalEngine, setSignalEngine] = useState<AiEngineChoice>("AUTO");
  const [analyzing, setAnalyzing] = useState(false);
  const [showAnalyzer, setShowAnalyzer] = useState(false);
  const [showConnections, setShowConnections] = useState(false);

  const requestVersion = useRef(0);
  const currentClientId = useRef(activeClientAccount.id);
  useEffect(() => {
    currentClientId.current = activeClientAccount.id;
  }, [activeClientAccount.id]);

  useEffect(() => {
    if (!isClientAccountReady) return;
    const controller = new AbortController();
    const version = ++requestVersion.current;
    const clientId = activeClientAccount.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScript("");
    setScriptContact("");
    setAnalyzing(false);
    setIsLoading(true);
    setAppointments([]);
    setIntents([]);
    setContacts([]);
    setMessage(null);
    setIsModalOpen(false);
    setEditing(null);
    const load = async () => {
      try {
        const [calendarResponse, contactsResponse] = await Promise.all([
          fetch("/api/calendar/events", { cache: "no-store", signal: controller.signal }),
          fetch("/api/contacts?view=summary", { cache: "no-store", signal: controller.signal }),
        ]);
        const [calendar, contactsPayload] = await Promise.all([
          readApiJson<{ success: true; appointments: Appointment[]; intents: Intent[] }>(calendarResponse),
          readApiJson<{ success: true; contacts: Contact[] }>(contactsResponse),
        ]);
        if (controller.signal.aborted || version !== requestVersion.current || currentClientId.current !== clientId) return;
        setAppointments(calendar.appointments);
        setIntents(calendar.intents);
        setContacts(contactsPayload.contacts);
      } catch (error) {
        if (controller.signal.aborted || version !== requestVersion.current || currentClientId.current !== clientId) return;
        setMessage({
          tone: "error",
          text: error instanceof Error ? error.message : "The calendar could not be loaded.",
        });
      } finally {
        if (!controller.signal.aborted && version === requestVersion.current && currentClientId.current === clientId) {
          setIsLoading(false);
        }
      }
    };
    void load();
    return () => controller.abort();
  }, [activeClientAccount.id, isClientAccountReady]);

  const visibleAppointments = useMemo(
    () =>
      appointments.filter(
        (appointment) => statusFilter === "ALL" || appointment.status === statusFilter,
      ),
    [appointments, statusFilter],
  );
  const weekDays = useMemo(
    () =>
      Array.from({ length: view === "DAY" ? 1 : 7 }, (_, index) =>
        addDays(view === "DAY" ? focusDate : startOfWeek(focusDate), index),
      ),
    [focusDate, view],
  );
  const monthDays = useMemo(
    () => Array.from({ length: 42 }, (_, index) => addDays(startOfMonthGrid(focusDate), index)),
    [focusDate],
  );
  const selectedContact = contacts.find((contact) => contact.id === form.contactId) ?? null;
  const filteredContacts = contacts
    .filter((contact) =>
      `${contact.firstName} ${contact.lastName} ${contact.company ?? ""}`
        .toLowerCase()
        .includes(contactSearch.toLowerCase()),
    )
    .slice(0, 6);
  const externalMeeting = editing && !["MANUAL", "MOCK"].includes(editing.provider);
  const readOnly = Boolean(externalMeeting && editing.userId !== user?.id);
  const lockedCalendly = Boolean(editing?.provider === "CALENDLY" && editing.externalId);
  const connectedCount = connections.filter((c) => c.connected).length;

  const saveMeetingState = (appointment: Appointment) => {
    setAppointments((items) =>
      items.some((item) => item.id === appointment.id)
        ? items.map((item) => (item.id === appointment.id ? appointment : item))
        : [...items, appointment].sort(
            (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
          ),
    );
    setMessage({
      tone:
        appointment.calendarSyncStatus === "FAILED" ||
        appointment.calendarSyncStatus === "REVIEW_REQUIRED"
          ? "error"
          : "success",
      text:
        appointment.lastSyncError ??
        (appointment.calendarSyncStatus === "SYNCED"
          ? "Meeting saved and synchronized with your calendar."
          : "Meeting saved in the local calendar."),
    });
  };

  const syncMeeting = async (mode: "PUSH" | "PULL") => {
    if (!editing) return;
    const clientId = activeClientAccount.id;
    const version = requestVersion.current;
    setIsWorking(true);
    try {
      const payload = await readApiJson<{ success: true; appointment: Appointment }>(
        await fetch(`/api/calendar/events/${editing.id}/sync`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode }),
        }),
      );
      if (currentClientId.current !== clientId || requestVersion.current !== version) return;
      saveMeetingState(payload.appointment);
      setIsModalOpen(false);
    } catch (error) {
      if (currentClientId.current === clientId && requestVersion.current === version) {
        setMessage({
          tone: "error",
          text: error instanceof Error ? error.message : "Calendar sync failed.",
        });
      }
    } finally {
      if (currentClientId.current === clientId && requestVersion.current === version) {
        setIsWorking(false);
      }
    }
  };

  const openCreate = (intent?: Intent, selectedSlot?: Date) => {
    const start =
      selectedSlot ?? (intent?.analysis?.startTime ? new Date(intent.analysis.startTime) : new Date());
    if (!intent?.analysis?.startTime) start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0);
    const end = new Date(start.getTime() + (intent?.analysis?.durationMinutes ?? 30) * 60_000);
    setEditing(null);
    setMessage(null);
    setContactSearch("");
    setForm({
      ...blankForm(),
      provider:
        intent && connections.some((c) => c.provider === "GOOGLE" && c.connected)
          ? "GOOGLE"
          : "MANUAL",
      title: intent ? `Meeting with ${contactName(intent.contact)}` : "",
      description: intent?.analysis?.evidence ?? "",
      contactId: intent?.contactId ?? "",
      interactionId: intent?.id ?? "",
      startTime: localDateTime(start.toISOString()),
      endTime: localDateTime(end.toISOString()),
    });
    setIsModalOpen(true);
  };

  const openEdit = (appointment: Appointment) => {
    setEditing(appointment);
    setMessage(null);
    setContactSearch("");
    setForm({
      title: appointment.title,
      description: appointment.description ?? "",
      contactId: appointment.contact?.id ?? "",
      interactionId: appointment.interaction?.id ?? "",
      startTime: localDateTime(appointment.startTime),
      endTime: localDateTime(appointment.endTime),
      provider: appointment.provider,
      status: appointment.status,
      sendInvite: appointment.sendInvite,
      timeZone: appointment.timeZone,
      calendlyEventTypeUri: appointment.calendlyEventTypeUri ?? "",
    });
    setIsModalOpen(true);
  };

  const slotDate = (day: Date, hour: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
  const moveCalendar = (direction: number) =>
    setFocusDate((current) =>
      view === "MONTH"
        ? new Date(current.getFullYear(), current.getMonth() + direction, 1)
        : addDays(current, direction * (view === "DAY" ? 1 : 7)),
    );

  const analyzeScript = async () => {
    const clientId = activeClientAccount.id;
    const version = requestVersion.current;
    setAnalyzing(true);
    setMessage(null);
    try {
      const payload = await readApiJson<{ success: true; signal: Intent | null; message: string }>(
        await fetch("/api/calendar/signals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: script,
            contactId: scriptContact,
            engine: signalEngine,
            clientAccountId: clientId,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        }),
      );
      if (version !== requestVersion.current || currentClientId.current !== clientId) return;
      if (payload.signal) {
        setIntents((items) => [payload.signal!, ...items]);
        setScript("");
      }
      setMessage({ tone: "success", text: payload.message });
    } catch (error) {
      if (version === requestVersion.current && currentClientId.current === clientId) {
        setMessage({
          tone: "error",
          text: error instanceof Error ? error.message : "Analysis failed.",
        });
      }
    } finally {
      if (version === requestVersion.current && currentClientId.current === clientId) {
        setAnalyzing(false);
      }
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const version = requestVersion.current;
    const clientId = activeClientAccount.id;
    const parsedStart = new Date(form.startTime);
    const parsedEnd = new Date(form.endTime);
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
      setMessage({ tone: "error", text: "Enter a valid start and end date and time." });
      return;
    }
    if (parsedEnd <= parsedStart) {
      setMessage({ tone: "error", text: "End time must be after the start time." });
      return;
    }
    const isReschedulingTime = Boolean(
      editing && parsedStart.getTime() !== new Date(editing.startTime).getTime(),
    );
    if ((!editing || (isReschedulingTime && form.status !== "CANCELLED")) && parsedStart.getTime() < Date.now()) {
      setMessage({
        tone: "error",
        text: "Meetings cannot be booked in the past. Choose a future date and time.",
      });
      return;
    }
    setIsWorking(true);
    setMessage(null);
    try {
      const submittedInteractionId = form.interactionId;
      const response = await fetch(
        editing ? `/api/calendar/events/${editing.id}` : "/api/calendar/schedule",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            startTime: new Date(form.startTime).toISOString(),
            endTime: new Date(form.endTime).toISOString(),
            contactId: form.contactId || undefined,
            interactionId: form.interactionId || undefined,
          }),
        },
      );
      const data = await readApiJson<{ success: true; appointment: Appointment }>(response);
      if (version !== requestVersion.current || currentClientId.current !== clientId) return;
      const appointment = data.appointment;
      setIntents((items) => items.filter((intent) => intent.id !== submittedInteractionId));
      setIsModalOpen(false);
      saveMeetingState(appointment);
    } catch (error) {
      if (version !== requestVersion.current || currentClientId.current !== clientId) return;
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "The appointment could not be saved.",
      });
    } finally {
      if (version === requestVersion.current && currentClientId.current === clientId) {
        setIsWorking(false);
      }
    }
  };

  const renderAppointment = (appointment: Appointment, compact = false) => (
    <button
      key={appointment.id}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        openEdit(appointment);
      }}
      className={`w-full rounded-[6px] border px-2 py-1 text-left transition-colors cursor-pointer ${eventSurface(
        appointment.status,
      )} ${compact ? "text-[10.5px]" : "text-[11.5px]"}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="truncate font-semibold">{appointment.title}</span>
        {appointment.intentDetected && <Sparkles className="h-3 w-3 shrink-0 text-[#4F46E5]" />}
      </div>
      <span className="mt-0.5 block truncate opacity-80 tabular-nums text-[10.5px]">
        {displayTime(appointment.startTime)} · {contactName(appointment.contact)}
      </span>
      {!compact && (
        <span className="mt-0.5 block truncate text-[10px] opacity-70">
          {appointment.provider} ·{" "}
          {appointment.calendarSyncStatus === "SYNCED"
            ? "Synced"
            : appointment.calendarSyncStatus === "LOCAL_ONLY"
            ? "Local"
            : appointment.calendarSyncStatus === "REVIEW_REQUIRED"
            ? "Check booking"
            : "Sync pending"}
        </span>
      )}
    </button>
  );

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Calendar & Scheduling"
        description="Book confirmed meetings, inspect AI scheduling signals, and sync with Google Calendar or Calendly."
        icon={<CalendarIcon className="h-4 w-4" />}
        count={visibleAppointments.length}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowAnalyzer((prev) => !prev)}
              className={UI.btnSecondary}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
              {showAnalyzer ? "Hide analyzer" : "Detect from transcript"}
            </button>
            <button
              type="button"
              onClick={() => setShowConnections((prev) => !prev)}
              className={UI.btnSecondary}
            >
              <span>Calendars ({connectedCount})</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#606673] transition-transform ${
                  showConnections ? "rotate-180" : ""
                }`}
              />
            </button>
            <button type="button" onClick={() => openCreate()} className={UI.btnPrimary}>
              <Plus className="h-3.5 w-3.5" />
              Schedule slot
            </button>
          </>
        }
      />

      {message && !isModalOpen && (
        <InlineAlert tone={message.tone === "success" ? "success" : "error"}>
          {message.text}
        </InlineAlert>
      )}

      {/* Keep CalendarConnectionsPanel mounted so connections/eventTypes stay loaded, collapse visual drawer */}
      <div className={showConnections ? "block" : "hidden"}>
        <CalendarConnectionsPanel onConnections={setConnections} onEventTypes={setEventTypes} />
      </div>

      {showAnalyzer && (
        <section className="rounded-[10px] border border-[#E5E7EB] bg-[#F7F8F9]/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={UI.sectionTitle}>Analyze a conversation for scheduling intent</h2>
              <p className="text-[12px] text-[#606673]">
                Paste a transcript to extract proposed meeting times. Nothing is booked until you confirm.
              </p>
            </div>
            <label className="flex items-center gap-2 text-[12px] text-[#4B5162]">
              <span>Prospect</span>
              <select
                disabled={analyzing || isLoading}
                aria-label="Script prospect"
                value={scriptContact}
                onChange={(e) => setScriptContact(e.target.value)}
                className={`${UI.inputCompact} w-48`}
              >
                <option value="">Account-level meeting</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {contactName(c)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <textarea
            disabled={analyzing || isLoading}
            aria-label="Conversation script"
            value={script}
            onChange={(e) => setScript(e.target.value)}
            maxLength={12000}
            rows={4}
            className={UI.input}
            placeholder="Agent: Would you like to meet? Prospect: Yes, October 15 at 2pm works for me…"
          />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <AiEngineSelector
              value={signalEngine}
              onChange={setSignalEngine}
              fallbackMode="RULES_ENGINE"
              disabled={analyzing || isLoading}
              compact
            />
            <button
              type="button"
              disabled={analyzing || !script.trim() || !isClientAccountReady || isLoading}
              onClick={analyzeScript}
              className={UI.btnAccent}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzing
                ? "Analyzing…"
                : signalEngine === "FALLBACK_LLM"
                ? "Detect with Our LLM"
                : signalEngine === "RULES_ENGINE"
                ? "Detect with Basic Rules"
                : "Generate scheduling signal"}
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Signals & Upcoming Rail */}
        <aside className="order-2 space-y-4 xl:order-1 xl:col-span-3">
          <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
                <h2 className="text-[12.5px] font-semibold text-[#0D0E11]">Scheduling signals</h2>
              </div>
              <StatusBadge dot={false} tone={intents.length ? "info" : "neutral"} label={intents.length} />
            </div>
            <div className="divide-y divide-[#F1F3F5]">
              {intents.map((intent) => (
                <div key={intent.id} className="space-y-2 p-3.5">
                  <p className="text-[12.5px] font-semibold text-[#0D0E11] line-clamp-2">
                    {intent.subject || "Meeting request detected"}
                  </p>
                  <p className="text-[11.5px] tabular-nums text-[#606673]">
                    {contactName(intent.contact)} · {displayDateTime(intent.occurredAt)}
                  </p>
                  <p className="text-[12px] leading-relaxed text-[#4B5162] line-clamp-2">
                    {intent.analysis?.evidence ?? intent.body}
                  </p>
                  {intent.analysis && (
                    <p className="rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2.5 py-1.5 text-[11px] text-[#374151]">
                      {intent.analysis.startTime
                        ? displayDateTime(intent.analysis.startTime)
                        : intent.analysis.proposedTime ?? "Confirm date & time"}{" "}
                      · {intent.analysis.durationMinutes} min
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => openCreate(intent)}
                    className={`${UI.btnSecondary} w-full`}
                  >
                    Choose a slot
                  </button>
                </div>
              ))}
              {!isLoading && !intents.length && (
                <div className="p-4">
                  <EmptyState
                    compact
                    title="No pending signals"
                    description="Meeting intent extracted from calls or transcripts appears here."
                  />
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-[#4B5162]" />
                <h2 className="text-[12.5px] font-semibold text-[#0D0E11]">Upcoming</h2>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#606673]">
                {visibleAppointments.filter((a) => a.status !== "CANCELLED").length}
              </span>
            </div>
            <div className="divide-y divide-[#F1F3F5]">
              {visibleAppointments
                .filter((appointment) => appointment.status !== "CANCELLED")
                .slice(0, 5)
                .map((appointment) => (
                  <button
                    key={appointment.id}
                    type="button"
                    onClick={() => openEdit(appointment)}
                    className="block w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                  >
                    <p className="truncate text-[12.5px] font-medium text-[#0D0E11]">
                      {appointment.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] tabular-nums text-[#606673]">
                      {displayDateTime(appointment.startTime)}
                    </p>
                  </button>
                ))}
              {!isLoading && !visibleAppointments.length && (
                <p className="px-3.5 py-6 text-center text-[12px] text-[#606673]">
                  No client appointments yet.
                </p>
              )}
            </div>
          </section>
        </aside>

        {/* Main Calendar Surface */}
        <section className="order-1 space-y-3 xl:order-2 xl:col-span-9">
          <div className="flex flex-col gap-2.5 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8F9]/60 px-3.5 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-[7px] border border-[#D1D5DB] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => moveCalendar(-1)}
                  aria-label="Previous period"
                  className="rounded-[5px] p-1 text-[#4B5162] transition-colors hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-36 px-2 text-center text-[12.5px] font-semibold text-[#0D0E11]">
                  {new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
                    focusDate,
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => moveCalendar(1)}
                  aria-label="Next period"
                  className="rounded-[5px] p-1 text-[#4B5162] transition-colors hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setFocusDate(new Date())}
                className={UI.btnSecondary}
              >
                Today
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl<View>
                value={view}
                onChange={setView}
                options={[
                  { value: "WEEK", label: "Week" },
                  { value: "DAY", label: "Day" },
                  { value: "MONTH", label: "Month" },
                ]}
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as "ALL" | Status)}
                className={`${UI.inputCompact} w-36`}
              >
                <option value="ALL">All meetings</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          {(view === "WEEK" || view === "DAY") && (
            <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
              <div className="overflow-x-auto">
                <div style={{ minWidth: view === "DAY" ? 420 : 820 }}>
                  <div
                    className="grid border-b border-[#E5E7EB] bg-[#F7F8F9] text-center text-[11.5px]"
                    style={{
                      gridTemplateColumns: `60px repeat(${weekDays.length}, minmax(${
                        view === "DAY" ? "350px" : "110px"
                      }, 1fr))`,
                    }}
                  >
                    <div className="px-2 py-2.5 text-[10.5px] font-medium uppercase tracking-wider text-[#606673]">
                      Local
                    </div>
                    {weekDays.map((day) => {
                      const isToday = sameDay(day, new Date());
                      return (
                        <div
                          key={day.toISOString()}
                          className="space-y-1 border-l border-[#E5E7EB] py-2"
                        >
                          <span className="block text-[10.5px] font-medium uppercase tracking-wider text-[#606673]">
                            {new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day)}
                          </span>
                          <span
                            className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${
                              isToday ? "bg-[#0D0E11] text-white" : "text-[#0D0E11]"
                            }`}
                          >
                            {day.getDate()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="max-h-[640px] overflow-y-auto">
                    {Array.from({ length: 12 }, (_, index) => index + 7).map((hour) => (
                      <div
                        key={hour}
                        className="grid min-h-16 border-b border-[#F1F3F5]"
                        style={{
                          gridTemplateColumns: `60px repeat(${weekDays.length}, minmax(${
                            view === "DAY" ? "350px" : "110px"
                          }, 1fr))`,
                        }}
                      >
                        <div className="border-r border-[#E5E7EB] px-2 pt-2 text-right font-mono text-[10.5px] tabular-nums text-[#6E7485]">
                          {new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(
                            slotDate(focusDate, hour),
                          )}
                        </div>
                        {weekDays.map((day) => {
                          const slots = visibleAppointments.filter((appointment) => {
                            const start = new Date(appointment.startTime);
                            return sameDay(start, day) && start.getHours() === hour;
                          });
                          return (
                            <div
                              key={`${day.toISOString()}-${hour}`}
                              onClick={() => openCreate(undefined, slotDate(day, hour))}
                              className="min-h-16 space-y-1 border-r border-[#F1F3F5] p-1 transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                            >
                              {slots.map((appointment) => renderAppointment(appointment))}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === "MONTH" && (
            <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
              <div className="grid grid-cols-7 border-b border-[#E5E7EB] bg-[#F7F8F9] py-2 text-center text-[11px] font-medium uppercase tracking-wider text-[#606673]">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-[#E5E7EB]">
                {monthDays.map((day) => {
                  const daysAppointments = visibleAppointments.filter((appointment) =>
                    sameDay(new Date(appointment.startTime), day),
                  );
                  const outside = day.getMonth() !== focusDate.getMonth();
                  const isToday = sameDay(day, new Date());
                  return (
                    <div
                      key={day.toISOString()}
                      onClick={() => openCreate(undefined, slotDate(day, 9))}
                      className={`min-h-28 space-y-1 p-2 transition-colors hover:bg-[#F7F8F9] cursor-pointer ${
                        outside ? "bg-[#F9FAFB] text-[#9CA3AF]" : "bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11.5px] font-semibold tabular-nums ${
                          isToday ? "bg-[#0D0E11] text-white" : "text-[#0D0E11]"
                        }`}
                      >
                        {day.getDate()}
                      </span>
                      <div className="space-y-1">
                        {daysAppointments.slice(0, 3).map((appointment) =>
                          renderAppointment(appointment, true),
                        )}
                        {daysAppointments.length > 3 && (
                          <p className="px-1 text-[10.5px] font-medium text-[#4F46E5]">
                            +{daysAppointments.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-center text-[11.5px] text-[#606673]">
            Click an open slot to schedule a meeting, or click an event to inspect, confirm, or sync.
          </p>
        </section>
      </div>

      {/* Attio-style Slide-Over Drawer for Creating / Editing Meetings */}
      <SlideOverDrawer
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? "Edit meeting" : "Schedule meeting"}
        subtitle="All times and calendar invites are confirmed by the agent before booking."
      >
        <form onSubmit={submit} className="space-y-4">
          <CalendarBookingFields
            value={form}
            onChange={(patch) => {
              const chosen = eventTypes.find((type) => type.uri === patch.calendlyEventTypeUri);
              setForm((previous) => ({
                ...previous,
                ...patch,
                ...(chosen && previous.startTime
                  ? {
                      endTime: localDateTime(
                        new Date(
                          new Date(previous.startTime).getTime() + chosen.duration * 60000,
                        ).toISOString(),
                      ),
                    }
                  : {}),
              }));
            }}
            connections={connections}
            eventTypes={eventTypes}
            editing={Boolean(editing)}
            contactEmail={selectedContact?.email}
          />

          <label className="block space-y-1">
            <span className={UI.label}>Meeting title</span>
            <input
              required
              disabled={readOnly || lockedCalendly}
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              className={UI.input}
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className={UI.label}>Start</span>
              <input
                required
                disabled={readOnly || lockedCalendly}
                type="datetime-local"
                min={!editing ? localDateTime(new Date().toISOString()) : undefined}
                value={form.startTime}
                onChange={(event) => setForm({ ...form, startTime: event.target.value })}
                className={`${UI.input} tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className={UI.label}>End</span>
              <input
                required
                disabled={readOnly || lockedCalendly}
                type="datetime-local"
                min={form.startTime || (!editing ? localDateTime(new Date().toISOString()) : undefined)}
                value={form.endTime}
                onChange={(event) => setForm({ ...form, endTime: event.target.value })}
                className={`${UI.input} tabular-nums`}
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className={UI.label}>Contact</span>
              {selectedContact && !editing && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, contactId: "" })}
                  className="text-[12px] font-medium text-[#4F46E5] hover:underline cursor-pointer"
                >
                  Use account only
                </button>
              )}
            </div>
            <input
              disabled={Boolean(editing)}
              value={contactSearch}
              onChange={(event) => setContactSearch(event.target.value)}
              placeholder="Search active-client contacts by name or company"
              className={UI.input}
            />
            {selectedContact ? (
              <div className="flex items-center justify-between rounded-[7px] border border-[#E5E7EB] bg-[#F7F8F9] px-3 py-2">
                <span className="text-[12.5px] font-medium text-[#0D0E11]">
                  {contactName(selectedContact)}
                  {selectedContact.company ? ` · ${selectedContact.company}` : ""}
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
            ) : contactSearch ? (
              <div className="max-h-32 space-y-1 overflow-y-auto rounded-[7px] border border-[#E5E7EB] bg-white p-1">
                {filteredContacts.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => {
                      setForm({ ...form, contactId: contact.id });
                      setContactSearch("");
                    }}
                    className="block w-full rounded-md px-2.5 py-1.5 text-left text-[12px] text-[#0D0E11] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                  >
                    {contactName(contact)}
                    {contact.company ? (
                      <span className="ml-2 text-[#606673]">{contact.company}</span>
                    ) : null}
                  </button>
                ))}
                {!filteredContacts.length && (
                  <p className="p-2 text-[12px] text-[#606673]">No active-client contacts found.</p>
                )}
              </div>
            ) : null}
          </div>

          <label className="block space-y-1">
            <span className={UI.label}>Notes</span>
            <textarea
              disabled={readOnly || lockedCalendly}
              rows={3}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Purpose, agenda, or joining details"
              className={UI.input}
            />
          </label>

          {editing && (
            <label className="block space-y-1">
              <span className={UI.label}>Status</span>
              <select
                disabled={readOnly}
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value as Status })}
                className={UI.input}
              >
                <option value="SCHEDULED">Scheduled</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </label>
          )}

          {editing && externalMeeting && (
            <div className="space-y-2 rounded-[8px] border border-[#E5E7EB] bg-[#F7F8F9] p-3 text-[12px] text-[#4B5162]">
              <p>
                {editing.calendarSyncStatus === "SYNCED"
                  ? "Synchronized with your calendar."
                  : editing.lastSyncError ?? "Calendar sync is pending."}
              </p>
              {readOnly && <p>Only the booking agent can update this external meeting.</p>}
              {lockedCalendly && (
                <p>Reschedule in Calendly, then refresh the meeting here.</p>
              )}
              {editing.externalMetadata?.rescheduleUrl && (
                <a
                  href={editing.externalMetadata.rescheduleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block font-medium text-[#4F46E5] hover:underline"
                >
                  Reschedule in Calendly
                </a>
              )}
              {editing.externalMetadata?.eventUrl && (
                <a
                  href={editing.externalMetadata.eventUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block font-medium text-[#4F46E5] hover:underline"
                >
                  Open external meeting
                </a>
              )}
              {!readOnly && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {["FAILED", "PENDING"].includes(editing.calendarSyncStatus) && (
                    <button
                      type="button"
                      disabled={isWorking}
                      onClick={() => void syncMeeting("PUSH")}
                      className={UI.btnSecondary}
                    >
                      Retry calendar sync
                    </button>
                  )}
                  {editing.externalId && editing.calendarSyncStatus === "SYNCED" && (
                    <button
                      type="button"
                      disabled={isWorking}
                      onClick={() => void syncMeeting("PULL")}
                      className={UI.btnSecondary}
                    >
                      Refresh from calendar
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {message?.tone === "error" && <InlineAlert tone="error">{message.text}</InlineAlert>}

          <div className="flex justify-start gap-2 border-t border-[#E5E7EB] pt-4">
            <button type="submit" disabled={isWorking || readOnly} className={UI.btnPrimary}>
              {isWorking ? "Saving…" : editing ? "Save changes" : "Schedule meeting"}
            </button>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className={UI.btnSecondary}
            >
              Close
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </div>
  );
}
