"use client";

import type { SupportedCalendarProvider, CalendarConnectionSummary, CalendlyEventType } from "@/lib/calendar/calendar-types";
import { UI } from "@/components/ui/DesignSystem";

export interface BookingFields {
  provider: SupportedCalendarProvider;
  sendInvite: boolean;
  timeZone: string;
  calendlyEventTypeUri: string;
}

export default function CalendarBookingFields({
  value,
  onChange,
  connections,
  eventTypes,
  editing,
  contactEmail,
}: {
  value: BookingFields;
  onChange: (patch: Partial<BookingFields>) => void;
  connections: CalendarConnectionSummary[];
  eventTypes: CalendlyEventType[];
  editing: boolean;
  contactEmail?: string | null;
}) {
  const selected = eventTypes.find((type) => type.uri === value.calendlyEventTypeUri);

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
      <label className="block space-y-1">
        <span className={UI.label}>Calendar provider</span>
        <select
          aria-label="Calendar provider"
          disabled={editing}
          value={value.provider}
          onChange={(event) =>
            onChange({
              provider: event.target.value as SupportedCalendarProvider,
              sendInvite: false,
              calendlyEventTypeUri: "",
            })
          }
          className={UI.inputCompact}
        >
          <option value="MANUAL">Manual calendar</option>
          {value.provider === "MOCK" && <option value="MOCK">Local test calendar</option>}
          {(["GOOGLE", "OUTLOOK", "CALENDLY"] as const)
            .filter((provider) => provider !== "OUTLOOK" || (editing && value.provider === "OUTLOOK"))
            .map((provider) => (
              <option
                key={provider}
                value={provider}
                disabled={!connections.some((connection) => connection.provider === provider && connection.connected)}
              >
                {provider === "GOOGLE"
                  ? "Google Calendar"
                  : provider === "OUTLOOK"
                  ? "Outlook Calendar"
                  : "Calendly"}
                {!connections.some((connection) => connection.provider === provider && connection.connected)
                  ? " — connect first"
                  : ""}
              </option>
            ))}
        </select>
      </label>

      {value.provider === "CALENDLY" && (
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className={UI.label}>Event type</span>
            <select
              aria-label="Calendly event type"
              required
              disabled={editing}
              value={value.calendlyEventTypeUri}
              onChange={(event) => onChange({ calendlyEventTypeUri: event.target.value })}
              className={UI.inputCompact}
            >
              <option value="">Choose an event type</option>
              {eventTypes.map((type) => (
                <option key={type.uri} value={type.uri}>
                  {type.name} · {type.duration} min
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs leading-relaxed text-slate-500">
            Direct booking uses a paid Calendly plan. Choose an available slot and match the event duration.
          </p>
          {selected?.schedulingUrl && (
            <a
              href={selected.schedulingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
            >
              Open Calendly scheduling page
            </a>
          )}
        </div>
      )}

      {!["MANUAL", "MOCK"].includes(value.provider) && (
        <label className="flex items-start gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={value.sendInvite}
            disabled={editing || !contactEmail}
            required={value.provider === "CALENDLY"}
            onChange={(event) => onChange({ sendInvite: event.target.checked })}
            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <span>
            Send a calendar invitation
            {contactEmail ? ` to ${contactEmail}` : " (select a contact with an email)"}.
          </span>
        </label>
      )}
    </div>
  );
}
