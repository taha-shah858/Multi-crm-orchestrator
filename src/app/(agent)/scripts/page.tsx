"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FilePenLine, FileText, Mail, Plus, Save, Sparkles } from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { readApiJson } from "@/lib/http/client-api";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import { generationLabel, generationMessage } from "@/lib/ai/content-provenance";
import { AiEngineSelector, type AiEngineChoice } from "@/components/ai/AiEngineSelector";
import {
  EmptyState,
  InlineAlert,
  PageHeader,
  SegmentedControl,
  StatusBadge,
  TemperatureBadge,
  UI,
} from "@/components/ui/DesignSystem";

type Channel = "CALL" | "SMS" | "EMAIL";
interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  company: string | null;
}
interface Analysis {
  contactId: string | null;
  id: string;
  summary: string | null;
  budget: string | null;
  timeline: string | null;
  requirements: string | null;
  intent: string | null;
  objections: string | null;
  leadScore: number;
  temperature: string;
  dealProbability: number | null;
  transcript?: string | null;
  contact: { id?: string; firstName: string; lastName: string; company?: string | null } | null;
}
interface Template {
  key: string;
  name: string;
  channel: Channel;
  purpose: string;
}
interface Script {
  id: string;
  title: string;
  purpose: string;
  content: string;
  channel: Channel;
  source: "GENERATED" | "MANUAL" | "TEMPLATE";
  contextSnapshot?: unknown;
  isManualOverride: boolean;
  contact: {
    id?: string;
    firstName: string;
    lastName: string;
    email?: string | null;
    company: string | null;
  } | null;
  leadAnalysis?: { id: string; leadScore: number; temperature: string } | null;
}

const INVALID_EMAILS = new Set(["no-email@crm.invalid", "noemail@crm.invalid"]);

function buildGmailComposeUrl(to: string | null | undefined, title: string, purpose: string, content: string) {
  const params = new URLSearchParams({ view: "cm", fs: "1" });
  const recipient = to?.trim();
  if (recipient && !INVALID_EMAILS.has(recipient.toLowerCase())) {
    params.set("to", recipient);
  }
  const trimmedContent = content.trim();
  const subjectMatch = trimmedContent.match(/^(?:subject\s*:\s*)(.+)(?:\r?\n|$)/i);
  const subject = subjectMatch?.[1]?.trim() || title.trim() || purpose.trim();
  const body = subjectMatch ? trimmedContent.slice(subjectMatch[0].length).trimStart() : trimmedContent;
  if (subject) params.set("su", subject);
  if (body) params.set("body", body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export default function ScriptsPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [contactId, setContactId] = useState("");
  const [leadAnalysisId, setLeadAnalysisId] = useState("");
  const [templateKey, setTemplateKey] = useState("FOLLOW_UP");
  const [channel, setChannel] = useState<Channel>("EMAIL");
  const [purpose, setPurpose] = useState("Follow up after a discovery conversation");
  const [brief, setBrief] = useState("");
  const [engine, setEngine] = useState<AiEngineChoice>("AUTO");
  const [selected, setSelected] = useState<Script | null>(null);
  const [draft, setDraft] = useState({ title: "", purpose: "", content: "", channel: "EMAIL" as Channel });
  const [isLoading, setIsLoading] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const clientRequestVersion = useRef(0);
  const currentClientAccountId = useRef(activeClientAccount.id);
  useLayoutEffect(() => {
    currentClientAccountId.current = activeClientAccount.id;
  }, [activeClientAccount.id]);

  useEffect(() => {
    if (!isClientAccountReady) return;
    const controller = new AbortController();
    const requestVersion = ++clientRequestVersion.current;
    const clientAccountId = activeClientAccount.id;
    const cacheScope = `client:${clientAccountId}`;
    const cachedContacts = getCachedApiValue<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts");
    const cachedAnalyses = getCachedApiValue<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses");
    const cachedScripts = getCachedApiValue<{ success: true; scripts: Script[] }>(cacheScope, "/api/scripts");
    const cachedTemplates = getCachedApiValue<{ success: true; templates: Template[] }>(cacheScope, "/api/scripts/templates");
    const hasWarmCache = Boolean(cachedContacts && cachedAnalyses && cachedScripts && cachedTemplates);

    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      setMessage(null);
      setSelected(null);
      setContactId("");
      setBrief("");
      setLeadAnalysisId("");
      setDraft({ title: "", purpose: "", content: "", channel: "EMAIL" });
      if (hasWarmCache) {
        setContacts(cachedContacts!.contacts);
        setAnalyses(
          cachedAnalyses!.analyses.filter(
            (item) => !item.contactId || cachedContacts!.contacts.some((contact) => contact.id === item.contactId),
          ),
        );
        setScripts(cachedScripts!.scripts);
        setTemplates(cachedTemplates!.templates);
        setIsLoading(false);
      } else {
        setIsLoading(true);
        setContacts([]);
        setAnalyses([]);
        setTemplates([]);
        setScripts([]);
      }
    });

    const load = async () => {
      try {
        const [contactsPayload, analysesPayload, scriptsPayload, templatesPayload] = await Promise.all([
          fetchCachedApiJson<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts", {
            signal: controller.signal,
          }),
          fetchCachedApiJson<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses", {
            signal: controller.signal,
          }),
          fetchCachedApiJson<{ success: true; scripts: Script[] }>(cacheScope, "/api/scripts", {
            signal: controller.signal,
          }),
          fetchCachedApiJson<{ success: true; templates: Template[] }>(cacheScope, "/api/scripts/templates", {
            signal: controller.signal,
          }),
        ]);
        if (
          controller.signal.aborted ||
          requestVersion !== clientRequestVersion.current ||
          currentClientAccountId.current !== clientAccountId
        )
          return;
        setContacts(contactsPayload.contacts);
        setAnalyses(
          analysesPayload.analyses.filter(
            (item) => !item.contactId || contactsPayload.contacts.some((contact) => contact.id === item.contactId),
          ),
        );
        setScripts(scriptsPayload.scripts);
        setTemplates(templatesPayload.templates);
      } catch (error) {
        if (
          controller.signal.aborted ||
          requestVersion !== clientRequestVersion.current ||
          currentClientAccountId.current !== clientAccountId
        )
          return;
        setMessage({
          tone: "error",
          text: error instanceof Error ? error.message : "Script workspace data could not be loaded.",
        });
      } finally {
        if (
          !controller.signal.aborted &&
          requestVersion === clientRequestVersion.current &&
          currentClientAccountId.current === clientAccountId
        ) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => controller.abort();
  }, [activeClientAccount.id, isClientAccountReady]);

  const applyTemplate = (key: string) => {
    const template = templates.find((item) => item.key === key);
    setTemplateKey(key);
    if (template) {
      setChannel(template.channel);
      setPurpose(template.purpose);
    }
  };

  const chooseScript = (script: Script) => {
    setSelected(script);
    setDraft({ title: script.title, purpose: script.purpose, content: script.content, channel: script.channel });
  };

  const generate = async () => {
    const requestVersion = clientRequestVersion.current;
    const clientAccountId = activeClientAccount.id;
    setIsWorking(true);
    setMessage(null);
    try {
      const response = await fetch("/api/scripts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: contactId || undefined,
          leadAnalysisId: leadAnalysisId || undefined,
          templateKey,
          channel,
          purpose,
          brief,
          engine,
        }),
      });
      const data = await readApiJson<{ success: true; script: Script }>(response);
      if (requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      const script = data.script;
      invalidateApiCache("/api/scripts", `client:${clientAccountId}`);
      setScripts((current) => [script, ...current]);
      chooseScript(script);
      setMessage({ tone: "success", text: generationMessage(script) });
    } catch (error) {
      if (requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "The script could not be generated." });
    } finally {
      if (requestVersion === clientRequestVersion.current && currentClientAccountId.current === clientAccountId) {
        setIsWorking(false);
      }
    }
  };

  const save = async (manual = false) => {
    if (!draft.title.trim() || !draft.purpose.trim() || !draft.content.trim()) {
      setMessage({ tone: "error", text: "Enter a title, purpose, and content before saving." });
      return;
    }
    const requestVersion = clientRequestVersion.current;
    const clientAccountId = activeClientAccount.id;
    setIsWorking(true);
    setMessage(null);
    try {
      const endpoint = selected && !manual ? `/api/scripts/${selected.id}` : "/api/scripts";
      const method = selected && !manual ? "PATCH" : "POST";
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          contactId: contactId || undefined,
          leadAnalysisId: leadAnalysisId || undefined,
        }),
      });
      const data = await readApiJson<{ success: true; script: Script }>(response);
      if (requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      const script = data.script;
      invalidateApiCache("/api/scripts", `client:${clientAccountId}`);
      setScripts((current) =>
        current.some((item) => item.id === script.id)
          ? current.map((item) => (item.id === script.id ? script : item))
          : [script, ...current],
      );
      chooseScript(script);
      setMessage({ tone: "success", text: manual ? "Manual script saved." : "Script correction saved and audited." });
    } catch (error) {
      if (requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "The script could not be saved." });
    } finally {
      if (requestVersion === clientRequestVersion.current && currentClientAccountId.current === clientAccountId) {
        setIsWorking(false);
      }
    }
  };

  const selectedAnalysis = analyses.find((item) => item.id === leadAnalysisId) ?? null;

  const handleSelectAnalysis = (nextAnalysisId: string) => {
    setLeadAnalysisId(nextAnalysisId);
    const chosen = analyses.find((item) => item.id === nextAnalysisId);
    if (chosen?.contactId && contacts.some((c) => c.id === chosen.contactId)) {
      setContactId(chosen.contactId);
    }
  };

  const handleSelectContact = (nextContactId: string) => {
    setContactId(nextContactId);
    if (leadAnalysisId) {
      const current = analyses.find((item) => item.id === leadAnalysisId);
      if (current?.contactId && nextContactId && current.contactId !== nextContactId) {
        setLeadAnalysisId("");
      }
    }
  };

  const copyAnalysisIntoBrief = () => {
    if (!selectedAnalysis) return;
    const parts = [
      selectedAnalysis.summary ? `Summary: ${selectedAnalysis.summary}` : null,
      selectedAnalysis.requirements ? `Requirements: ${selectedAnalysis.requirements}` : null,
      selectedAnalysis.budget ? `Budget: ${selectedAnalysis.budget}` : null,
      selectedAnalysis.timeline ? `Timeline: ${selectedAnalysis.timeline}` : null,
      selectedAnalysis.intent ? `Intent: ${selectedAnalysis.intent}` : null,
      selectedAnalysis.objections && selectedAnalysis.objections !== "None detected"
        ? `Objections: ${selectedAnalysis.objections}`
        : null,
    ].filter(Boolean);
    if (parts.length === 0) return;
    setBrief((prev) => (prev.trim() ? `${prev.trim()}\n\n${parts.join("\n")}` : parts.join("\n")));
  };

  const activeRecipientEmail =
    selected?.contact?.email ??
    contacts.find((contact) => contact.id === contactId)?.email ??
    null;
  const gmailComposeUrl =
    draft.channel === "EMAIL" && draft.content.trim()
      ? buildGmailComposeUrl(activeRecipientEmail, draft.title, draft.purpose, draft.content)
      : null;

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Sales Script Architect"
        description="Compose call, SMS, and email scripts tailored to client branding and saved lead intelligence."
        icon={<FilePenLine className="h-3.5 w-3.5" />}
        count={scripts.length}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
      />

      {message && (
        <InlineAlert tone={message.tone === "success" ? "success" : "error"}>{message.text}</InlineAlert>
      )}

      {/* Split Writing Studio */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Context Generator Rail */}
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-[#0D0E11]">
              <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
              Context generator
            </span>
            <SegmentedControl
              value={channel}
              onChange={(next) => {
                setChannel(next);
                if (!selected) setDraft((d) => ({ ...d, channel: next }));
              }}
              options={[
                { value: "CALL", label: "Call" },
                { value: "SMS", label: "SMS" },
                { value: "EMAIL", label: "Email" },
              ]}
            />
          </div>

          <div className="space-y-3.5 p-4">
            <label className="block space-y-1">
              <span className={UI.label}>Reusable template</span>
              <select
                value={templateKey}
                onChange={(event) => applyTemplate(event.target.value)}
                className={UI.inputCompact}
              >
                <option value="">Custom generation</option>
                {templates.map((template) => (
                  <option key={template.key} value={template.key}>
                    {template.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className={UI.label}>Contact</span>
                <select
                  value={contactId}
                  onChange={(event) => handleSelectContact(event.target.value)}
                  className={UI.inputCompact}
                >
                  <option value="">Account-level</option>
                  {contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.firstName} {contact.lastName}
                      {contact.company ? ` · ${contact.company}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className={UI.label}>Lead analysis</span>
                <select
                  value={leadAnalysisId}
                  onChange={(event) => handleSelectAnalysis(event.target.value)}
                  className={UI.inputCompact}
                >
                  <option value="">None</option>
                  {analyses.map((analysis) => (
                    <option key={analysis.id} value={analysis.id}>
                      {analysis.contact ? `${analysis.contact.firstName} ${analysis.contact.lastName}` : "Account"} ·{" "}
                      {analysis.temperature} ({analysis.leadScore})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {selectedAnalysis && (
              <div className="space-y-2.5 rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0D0E11]">Lead intelligence attached</span>
                    <TemperatureBadge
                      temperature={selectedAnalysis.temperature}
                      score={selectedAnalysis.leadScore}
                    />
                    {typeof selectedAnalysis.dealProbability === "number" && (
                      <span className="text-[11px] tabular-nums text-[#606673]">
                        {selectedAnalysis.dealProbability}% close prob.
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={copyAnalysisIntoBrief}
                    className="rounded-[5px] border border-[#D1D5DB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#1F2329] transition-colors hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Copy into brief
                  </button>
                </div>

                {selectedAnalysis.summary && (
                  <p className="leading-relaxed text-[#374151]">{selectedAnalysis.summary}</p>
                )}

                <div className="grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2 text-[11.5px]">
                  {selectedAnalysis.requirements && (
                    <div className="sm:col-span-2">
                      <span className="font-medium text-[#606673]">Requirements: </span>
                      <span className="text-[#1F2329]">{selectedAnalysis.requirements}</span>
                    </div>
                  )}
                  {selectedAnalysis.budget && (
                    <div>
                      <span className="font-medium text-[#606673]">Budget: </span>
                      <span className="text-[#1F2329]">{selectedAnalysis.budget}</span>
                    </div>
                  )}
                  {selectedAnalysis.timeline && (
                    <div>
                      <span className="font-medium text-[#606673]">Timeline: </span>
                      <span className="text-[#1F2329]">{selectedAnalysis.timeline}</span>
                    </div>
                  )}
                  {selectedAnalysis.intent && (
                    <div className="sm:col-span-2">
                      <span className="font-medium text-[#606673]">Intent: </span>
                      <span className="text-[#1F2329]">{selectedAnalysis.intent}</span>
                    </div>
                  )}
                  {selectedAnalysis.objections && selectedAnalysis.objections !== "None detected" && (
                    <div className="sm:col-span-2">
                      <span className="font-medium text-[#606673]">Objections: </span>
                      <span className="text-[#1F2329]">{selectedAnalysis.objections}</span>
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-[#606673]">
                  All extracted fields{selectedAnalysis.transcript ? " and the source transcript" : ""} will be sent automatically when generating the script.
                </p>
              </div>
            )}

            <label className="block space-y-1">
              <span className={UI.label}>Purpose</span>
              <input
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                className={UI.input}
                placeholder="e.g. Discovery follow-up"
              />
            </label>

            <label className="block space-y-1">
              <span className={UI.label}>Writing brief (optional)</span>
              <textarea
                value={brief}
                maxLength={4000}
                rows={4}
                onChange={(event) => setBrief(event.target.value)}
                className={UI.input}
                placeholder="Describe the offer, tone, key facts, and desired next step…"
              />
            </label>

            <AiEngineSelector
              value={engine}
              onChange={setEngine}
              fallbackMode="TEMPLATE"
              disabled={isWorking}
            />

            <button
              type="button"
              onClick={() => void generate()}
              disabled={isWorking}
              className={`${UI.btnAccent} w-full py-2`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isWorking
                ? "Generating…"
                : engine === "FALLBACK_LLM"
                ? "Generate with Our LLM"
                : engine === "TEMPLATE"
                ? "Generate from Template"
                : "Generate & save script"}
            </button>
          </div>
        </section>

        {/* Right: Clean Document Editor Canvas */}
        <section className="flex flex-col overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-[#0D0E11]">
              <FileText className="h-3.5 w-3.5 text-[#606673]" />
              Editor
              <StatusBadge dot={false} tone="neutral" label={draft.channel} />
            </span>
            {selected && (
              <div className="flex items-center gap-1.5">
                {selected.leadAnalysis && (
                  <TemperatureBadge
                    temperature={selected.leadAnalysis.temperature}
                    score={selected.leadAnalysis.leadScore}
                  />
                )}
                <StatusBadge
                  dot={false}
                  tone={selected.isManualOverride ? "warning" : "info"}
                  label={selected.isManualOverride ? "Edited" : generationLabel(selected)}
                />
              </div>
            )}
          </div>

          <div className="flex-1 space-y-3.5 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className={UI.label}>Title</span>
                <input
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  placeholder="e.g. Discovery follow-up"
                  className={UI.input}
                />
              </label>
              <label className="block space-y-1">
                <span className={UI.label}>Purpose</span>
                <input
                  value={draft.purpose}
                  onChange={(event) => setDraft({ ...draft, purpose: event.target.value })}
                  placeholder="What should this script achieve?"
                  className={UI.input}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className={UI.label}>Script content</span>
              <textarea
                rows={13}
                value={draft.content}
                onChange={(event) => setDraft({ ...draft, content: event.target.value })}
                placeholder="Write a script manually or generate one from the context panel…"
                className={`${UI.input} leading-relaxed`}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setDraft({ title: "", purpose: "", content: "", channel });
              }}
              className={UI.btnSecondary}
            >
              <Plus className="h-3.5 w-3.5" />
              New manual
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {gmailComposeUrl && (
                <a
                  href={gmailComposeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Open in Gmail
                </a>
              )}
              <button
                type="button"
                onClick={() => void save(!selected)}
                disabled={isWorking}
                className={UI.btnPrimary}
              >
                <Save className="h-3.5 w-3.5" />
                {isWorking ? "Saving…" : "Save script"}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Saved Scripts Table */}
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">Saved scripts</h2>
          <span className="font-mono text-[11px] tabular-nums text-[#6E7485]">
            {isLoading ? "Loading…" : `${scripts.length} records`}
          </span>
        </div>

        {scripts.length ? (
          <div className="crm-table-flush">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Channel</th>
                  <th>Contact</th>
                  <th>Preview</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {scripts.map((script) => (
                  <tr
                    key={script.id}
                    onClick={() => chooseScript(script)}
                    className={`cursor-pointer ${selected?.id === script.id ? "bg-[#EEF2FF]/60" : ""}`}
                  >
                    <td className="font-medium text-[#0D0E11]">{script.title}</td>
                    <td>
                      <StatusBadge dot={false} tone="neutral" label={script.channel} />
                    </td>
                    <td className="text-[#4B5162]">
                      {script.contact ? `${script.contact.firstName} ${script.contact.lastName}` : "Account"}
                    </td>
                    <td className="max-w-md truncate text-[#606673]">{script.content}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge
                          dot={false}
                          tone={script.isManualOverride ? "warning" : "info"}
                          label={script.isManualOverride ? "Edited" : generationLabel(script)}
                        />
                        {script.leadAnalysis && (
                          <TemperatureBadge
                            temperature={script.leadAnalysis.temperature}
                            score={script.leadAnalysis.leadScore}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              compact
              icon={<FileText className="h-4 w-4" />}
              title="No scripts saved yet"
              description="Generate a call, SMS, or email script above or draft one manually."
            />
          </div>
        )}
      </section>
    </div>
  );
}
