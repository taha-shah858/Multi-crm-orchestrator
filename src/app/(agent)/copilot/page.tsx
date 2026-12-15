"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BrainCircuit,
  ClipboardPaste,
  Lightbulb,
  Save,
  Sparkles,
  Target,
  Upload,
} from "lucide-react";
import { readApiJson } from "@/lib/http/client-api";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import { useClientAccount } from "@/context/ClientAccountContext";
import {
  EmptyState,
  InlineAlert,
  PageHeader,
  StatusBadge,
  TemperatureBadge,
  UI,
} from "@/components/ui/DesignSystem";
import { AiEngineSelector, type AiEngineChoice } from "@/components/ai/AiEngineSelector";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
}
interface Interaction {
  id: string;
  type: string;
  body: string;
  subject: string | null;
  contact: { id: string; firstName: string; lastName: string } | null;
  occurredAt: string;
}
interface Analysis {
  contactId: string | null;
  id: string;
  provider: "GEMINI" | "FALLBACK_LLM" | "RULES_ENGINE";
  transcript: string;
  summary: string;
  budget: string | null;
  timeline: string | null;
  requirements: string | null;
  intent: string | null;
  objections: string | null;
  leadScore: number;
  temperature: string;
  dealProbability: number;
  isManualOverride: boolean;
  createdAt: string;
  contact: { id: string; firstName: string; lastName: string; company: string | null } | null;
  interaction: { id: string; type: string; occurredAt: string } | null;
}

type EditableAnalysis = Pick<
  Analysis,
  "summary" | "budget" | "timeline" | "requirements" | "intent" | "objections" | "leadScore" | "temperature" | "dealProbability"
>;

const editableFrom = (analysis: Analysis): EditableAnalysis => ({
  summary: analysis.summary,
  budget: analysis.budget,
  timeline: analysis.timeline,
  requirements: analysis.requirements,
  intent: analysis.intent,
  objections: analysis.objections,
  leadScore: analysis.leadScore,
  temperature: analysis.temperature,
  dealProbability: analysis.dealProbability,
});

export default function CopilotPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [contactId, setContactId] = useState("");
  const [interactionId, setInteractionId] = useState("");
  const [transcript, setTranscript] = useState("");
  const [engine, setEngine] = useState<AiEngineChoice>("AUTO");
  const [selectedAnalysis, setSelectedAnalysis] = useState<Analysis | null>(null);
  const [edit, setEdit] = useState<EditableAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const analysisAbort = useRef<AbortController | null>(null);
  const requestVersion = useRef(0);
  const currentClientAccountId = useRef(activeClientAccount.id);

  useLayoutEffect(() => {
    currentClientAccountId.current = activeClientAccount.id;
  }, [activeClientAccount.id]);

  const load = useCallback(
    async (preserveDraft = false) => {
      if (!isClientAccountReady) return;
      analysisAbort.current?.abort();
      setIsAnalyzing(false);
      setIsSaving(false);
      const version = ++requestVersion.current;
      const clientAccountId = activeClientAccount.id;
      const cacheScope = `client:${clientAccountId}`;
      const cachedContacts = !preserveDraft
        ? getCachedApiValue<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts")
        : null;
      const cachedInteractions = !preserveDraft
        ? getCachedApiValue<{ success: true; interactions: Interaction[] }>(cacheScope, "/api/interactions")
        : null;
      const cachedAnalyses = !preserveDraft
        ? getCachedApiValue<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses")
        : null;
      const hasWarmCache = Boolean(cachedContacts && cachedInteractions && cachedAnalyses);
      if (!preserveDraft) {
        setContactId("");
        setInteractionId("");
        setTranscript("");
      }
      setSelectedAnalysis(null);
      setEdit(null);
      setMessage(null);
      if (hasWarmCache) {
        const allowed = new Set(cachedContacts!.contacts.map((contact) => contact.id));
        setContacts(cachedContacts!.contacts);
        setInteractions(
          cachedInteractions!.interactions.filter(
            (item: Interaction) => !item.contact?.id || allowed.has(item.contact.id),
          ),
        );
        setAnalyses(
          cachedAnalyses!.analyses.filter((item) => !item.contactId || allowed.has(item.contactId)),
        );
        setIsLoading(false);
      } else {
        setIsLoading(true);
        setContacts([]);
        setInteractions([]);
        setAnalyses([]);
      }
      try {
        const [cd, id, ad] = await Promise.all([
          fetchCachedApiJson<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts", {
            timeoutMs: 20000,
          }),
          fetchCachedApiJson<{ success: true; interactions: Interaction[] }>(cacheScope, "/api/interactions", {
            timeoutMs: 20000,
          }),
          fetchCachedApiJson<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses", {
            timeoutMs: 20000,
          }),
        ]);
        if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
        const allowed = new Set(cd.contacts.map((contact) => contact.id));
        const visibleAnalyses = ad.analyses.filter((item) => !item.contactId || allowed.has(item.contactId));
        setContacts(cd.contacts);
        setInteractions(
          id.interactions.filter((item: Interaction) => !item.contact?.id || allowed.has(item.contact.id)),
        );
        setAnalyses(visibleAnalyses);
      } catch (error) {
        if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
          setMessage({
            tone: "error",
            text: error instanceof Error ? error.message : "AI workspace data could not be loaded.",
          });
        }
      } finally {
        if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
          setIsLoading(false);
        }
      }
    },
    [activeClientAccount.id, isClientAccountReady],
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
      analysisAbort.current?.abort();
    };
  }, [load]);

  const selectInteraction = (id: string) => {
    setInteractionId(id);
    const interaction = interactions.find((item) => item.id === id);
    if (interaction) {
      setTranscript(interaction.body);
      setContactId(interaction.contact?.id ?? "");
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result;
      if (typeof content !== "string") return;
      let text = content;
      if (file.name.endsWith(".vtt")) {
        text = content
          .replace(/^WEBVTT.*$/m, "")
          .replace(/^\d{2}:\d{2}[:\d.]*\s*-->\s*\d{2}:\d{2}[:\d.]*.*$/gm, "")
          .replace(/^\s*\d+\s*$/gm, "")
          .trim();
      }
      if (file.name.endsWith(".json")) {
        try {
          const parsed = JSON.parse(content) as unknown;
          if (typeof parsed === "object" && parsed !== null) {
            const obj = parsed as Record<string, unknown>;
            text =
              typeof obj.transcript === "string"
                ? obj.transcript
                : typeof obj.text === "string"
                ? obj.text
                : typeof obj.body === "string"
                ? obj.body
                : JSON.stringify(parsed, null, 2);
          }
        } catch {
          /* keep raw */
        }
      }
      setTranscript(text);
      setInteractionId("");
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const analyze = async () => {
    if (!transcript.trim() || isAnalyzing || isLoading || !isClientAccountReady) return;
    const version = requestVersion.current;
    const clientAccountId = activeClientAccount.id;
    const controller = new AbortController();
    analysisAbort.current = controller;
    const timer = setTimeout(() => controller.abort(), 28000);
    setIsAnalyzing(true);
    setMessage(null);
    try {
      const response = await fetch("/api/lead-analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          engine,
          transcript,
          contactId: contactId || undefined,
          interactionId: interactionId || undefined,
        }),
      });
      const data = await readApiJson<{ success: true; analysis: Analysis }>(response);
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      const created = data.analysis as Analysis;
      invalidateApiCache("/api/lead-analyses", `client:${clientAccountId}`);
      setAnalyses((c) => [created, ...c]);
      setSelectedAnalysis(created);
      setEdit(editableFrom(created));
      setMessage({
        tone: "success",
        text:
          created.provider === "GEMINI"
            ? "Gemini analysis saved. Review the extracted fields."
            : created.provider === "FALLBACK_LLM"
            ? "Our LLM analysis saved. Review the extracted fields."
            : "Basic rule-based analysis saved (fallback or selected). Review its limitations before use.",
      });
    } catch (error) {
      if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
        setMessage({
          tone: "error",
          text: controller.signal.aborted
            ? "The request timed out. Your text is retained. Refresh saved analyses before retrying: the server may still finish this request."
            : error instanceof Error
            ? error.message
            : "The transcript could not be analyzed.",
        });
      }
    } finally {
      clearTimeout(timer);
      if (analysisAbort.current === controller) analysisAbort.current = null;
      if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
        setIsAnalyzing(false);
      }
    }
  };

  const selectAnalysis = (analysis: Analysis) => {
    setSelectedAnalysis(analysis);
    setEdit(editableFrom(analysis));
  };

  const saveCorrection = async () => {
    if (!selectedAnalysis || !edit) return;
    const version = requestVersion.current;
    const clientAccountId = activeClientAccount.id;
    setIsSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/lead-analyses/${selectedAnalysis.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(edit),
      });
      const data = await response.json();
      if (version !== requestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      if (!response.ok || !data.success) throw new Error(data?.error?.message ?? "The analysis could not be saved.");
      const updated = data.analysis as Analysis;
      invalidateApiCache("/api/lead-analyses", `client:${clientAccountId}`);
      setAnalyses((c) => c.map((item) => (item.id === updated.id ? updated : item)));
      setSelectedAnalysis(updated);
      setEdit(editableFrom(updated));
      setMessage({ tone: "success", text: "Assessment correction saved and audited." });
    } catch (error) {
      if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
        setMessage({
          tone: "error",
          text: error instanceof Error ? error.message : "The analysis could not be saved.",
        });
      }
    } finally {
      if (version === requestVersion.current && currentClientAccountId.current === clientAccountId) {
        setIsSaving(false);
      }
    }
  };

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="AI Lead Intelligence"
        description="Extract budget, timeline, requirements, objections, and qualification scores from sales transcripts."
        icon={<BrainCircuit className="h-3.5 w-3.5" />}
        count={analyses.length}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
      />

      {message && (
        <InlineAlert tone={message.tone === "success" ? "success" : "error"}>{message.text}</InlineAlert>
      )}

      {/* Two-Pane Intelligence Studio */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Transcript Intake */}
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-[#0D0E11]">
              <ClipboardPaste className="h-3.5 w-3.5 text-[#606673]" />
              Transcript intake
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.vtt,.json"
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11.5px] font-medium text-[#4B5162] hover:bg-[#F7F8F9] hover:text-[#0D0E11] cursor-pointer"
            >
              <Upload className="h-3 w-3" />
              Import .txt/.vtt
            </button>
          </div>

          <div className="space-y-3.5 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className={UI.label}>Associated contact</span>
                <select
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
                  className={UI.inputCompact}
                >
                  <option value="">Account-level</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                      {c.company ? ` · ${c.company}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className={UI.label}>Load from interaction</span>
                <select
                  value={interactionId}
                  onChange={(e) => selectInteraction(e.target.value)}
                  className={UI.inputCompact}
                >
                  <option value="">Manual paste</option>
                  {interactions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.type} · {i.contact ? `${i.contact.firstName} ${i.contact.lastName}` : "Client"} ·{" "}
                      {new Date(i.occurredAt).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className={UI.label}>Transcript text</span>
              <textarea
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  setInteractionId("");
                }}
                rows={11}
                placeholder="Paste a call transcript, customer conversation, or discovery notes…"
                className={`${UI.input} resize-y leading-relaxed`}
              />
            </label>

            <AiEngineSelector
              value={engine}
              onChange={setEngine}
              fallbackMode="RULES_ENGINE"
              disabled={isLoading || isAnalyzing}
            />

            <button
              type="button"
              onClick={() => void analyze()}
              disabled={isLoading || !isClientAccountReady || isAnalyzing || !transcript.trim()}
              className={`${UI.btnAccent} w-full py-2`}
            >
              <Sparkles className={`h-3.5 w-3.5 ${isAnalyzing ? "animate-spin" : ""}`} />
              {isAnalyzing
                ? "Analyzing transcript…"
                : engine === "FALLBACK_LLM"
                ? "Analyze with Our LLM"
                : engine === "RULES_ENGINE"
                ? "Analyze with Basic Rules"
                : "Analyze transcript (Auto)"}
            </button>
          </div>
        </section>

        {/* Right: Structured Qualification Scorecard */}
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-[#0D0E11]">
              <Target className="h-3.5 w-3.5 text-[#606673]" />
              Qualification scorecard
            </span>
            {!isAnalyzing && selectedAnalysis && (
              <StatusBadge
                dot={false}
                tone={selectedAnalysis.isManualOverride ? "warning" : "info"}
                label={
                  selectedAnalysis.isManualOverride
                    ? "Manually edited"
                    : selectedAnalysis.provider === "GEMINI"
                    ? "Gemini AI"
                    : selectedAnalysis.provider === "FALLBACK_LLM"
                    ? "Our LLM"
                    : "Rules engine"
                }
              />
            )}
          </div>

          <div className="p-4">
            {isAnalyzing && (
              <div className="flex min-h-72 flex-col items-center justify-center gap-2.5 text-center">
                <Sparkles className="h-6 w-6 animate-spin text-[#4F46E5]" />
                <p className="text-[13.5px] font-semibold text-[#0D0E11]">Analyzing transcript…</p>
                <p className="text-[12px] text-[#606673]">
                  Extracting budget, timeline, requirements, intent, and objections.
                </p>
              </div>
            )}

            {!isAnalyzing && selectedAnalysis && edit && (
              <div className="space-y-4">
                {/* Inline Metric Bar */}
                <div className="grid grid-cols-3 divide-x divide-[#E5E7EB] rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                  <div className="p-3 text-center">
                    <p className="text-[11px] font-medium text-[#606673]">Lead score</p>
                    <div className="mt-1 flex items-baseline justify-center gap-0.5">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label="Lead score"
                        value={edit.leadScore}
                        onChange={(e) => setEdit({ ...edit, leadScore: Number(e.target.value) })}
                        className="w-12 bg-transparent text-center font-mono text-[20px] font-semibold tabular-nums text-[#0D0E11] focus:outline-none"
                      />
                      <span className="font-mono text-[11px] text-[#868C98]">/100</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center p-3">
                    <p className="mb-1.5 text-[11px] font-medium text-[#606673]">Temperature</p>
                    <TemperatureBadge temperature={edit.temperature} />
                    <input
                      aria-label="Temperature"
                      value={edit.temperature}
                      onChange={(e) => setEdit({ ...edit, temperature: e.target.value })}
                      placeholder="Hot / Warm / Cold"
                      className="mt-1 w-20 bg-transparent text-center text-[11px] text-[#606673] focus:outline-none"
                    />
                  </div>

                  <div className="p-3 text-center">
                    <p className="text-[11px] font-medium text-[#606673]">Deal probability</p>
                    <div className="mt-1 flex items-baseline justify-center gap-0.5">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label="Deal probability"
                        value={edit.dealProbability}
                        onChange={(e) => setEdit({ ...edit, dealProbability: Number(e.target.value) })}
                        className="w-12 bg-transparent text-center font-mono text-[20px] font-semibold tabular-nums text-emerald-700 focus:outline-none"
                      />
                      <span className="font-mono text-[12px] font-medium text-emerald-700">%</span>
                    </div>
                    <div className="mx-auto mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-[#E5E7EB]">
                      <div
                        className="h-full rounded-full bg-[#0D0E11] transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, edit.dealProbability))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Structured Attributes Grid */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 sm:col-span-2">
                    <span className={UI.label}>Assessment summary</span>
                    <input
                      value={edit.summary ?? ""}
                      onChange={(e) => setEdit({ ...edit, summary: e.target.value })}
                      className={UI.input}
                    />
                  </label>
                  {(
                    [
                      { key: "budget", label: "Budget" },
                      { key: "timeline", label: "Timeline / urgency" },
                      { key: "requirements", label: "Requirements & pain points" },
                      { key: "intent", label: "Intent signals" },
                      { key: "objections", label: "Objections / blockers" },
                    ] as const
                  ).map(({ key, label }) => (
                    <label
                      key={key}
                      className={`block space-y-1 ${key === "objections" ? "sm:col-span-2" : ""}`}
                    >
                      <span className={UI.label}>{label}</span>
                      <input
                        value={(edit[key] as string | null) ?? ""}
                        onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                        className={UI.input}
                      />
                    </label>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                  <span className="font-mono text-[11px] tabular-nums text-[#868C98]">
                    {selectedAnalysis.contact
                      ? `${selectedAnalysis.contact.firstName} ${selectedAnalysis.contact.lastName}`
                      : "Account-level"}{" "}
                    · {new Date(selectedAnalysis.createdAt).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => void saveCorrection()}
                    disabled={isSaving}
                    className={UI.btnPrimary}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {isSaving ? "Saving…" : "Save assessment"}
                  </button>
                </div>
              </div>
            )}

            {!isAnalyzing && !selectedAnalysis && (
              <div className="py-12">
                <EmptyState
                  compact
                  icon={<Lightbulb className="h-4 w-4" />}
                  title="No assessment open"
                  description="Analyze a transcript on the left or click any saved scorecard below to review and edit its fields."
                />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Saved Analyses Spreadsheet Table */}
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">Saved analyses</h2>
          <span className="font-mono text-[11px] tabular-nums text-[#6E7485]">
            {isLoading ? "Loading…" : `${analyses.length} records`}
          </span>
        </div>

        {analyses.length ? (
          <div className="crm-table-flush">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Lead / Contact</th>
                  <th>Summary</th>
                  <th>Warmth</th>
                  <th>Score</th>
                  <th>Probability</th>
                  <th className="text-right">Created</th>
                </tr>
              </thead>
              <tbody>
                {analyses.map((analysis) => {
                  const isSelected = selectedAnalysis?.id === analysis.id;
                  return (
                    <tr
                      key={analysis.id}
                      onClick={() => selectAnalysis(analysis)}
                      className={`cursor-pointer ${isSelected ? "bg-[#EEF2FF]/60" : ""}`}
                    >
                      <td className="font-medium text-[#0D0E11]">
                        {analysis.contact
                          ? `${analysis.contact.firstName} ${analysis.contact.lastName}`
                          : "Client account"}
                      </td>
                      <td className="max-w-md truncate text-[#4B5162]">{analysis.summary}</td>
                      <td>
                        <TemperatureBadge temperature={analysis.temperature} />
                      </td>
                      <td className="font-mono font-semibold tabular-nums text-[#0D0E11]">
                        {analysis.leadScore}/100
                      </td>
                      <td className="font-mono tabular-nums text-emerald-700">
                        {analysis.dealProbability}%
                      </td>
                      <td className="text-right font-mono text-[11.5px] tabular-nums text-[#868C98]">
                        {new Date(analysis.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              compact
              title="No saved analyses yet"
              description="Run your first transcript analysis to build qualification history for this client."
            />
          </div>
        )}
      </section>
    </div>
  );
}
