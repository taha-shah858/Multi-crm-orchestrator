"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FilePenLine, FileText, Mail, Plus, Save, Sparkles, UserRound } from "lucide-react";
import { MultiCrmCard, MultiCrmTag } from "@/components/ui/MultiCrmCard";
import { useClientAccount } from "@/context/ClientAccountContext";
import { readApiJson } from "@/lib/http/client-api";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import { generationLabel, generationMessage } from "@/lib/ai/content-provenance";

type Channel = "CALL" | "SMS" | "EMAIL";
interface Contact { id: string; firstName: string; lastName: string; email: string | null; company: string | null; }
interface Analysis { contactId: string | null; id: string; leadScore: number; temperature: string; contact: { firstName: string; lastName: string } | null; }
interface Template { key: string; name: string; channel: Channel; purpose: string; }
interface Script { id: string; title: string; purpose: string; content: string; channel: Channel; source: "GENERATED" | "MANUAL" | "TEMPLATE"; contextSnapshot?: unknown; isManualOverride: boolean; contact: { id?: string; firstName: string; lastName: string; email?: string | null; company: string | null } | null; leadAnalysis?: { id: string; leadScore: number; temperature: string } | null; }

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

function ScriptWarmthBadge({ temperature, score }: { temperature: string; score: number }) {
  const t = temperature.toLowerCase();
  if (t === "hot") return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">🔴 Hot · {score}/100</span>;
  if (t === "warm") return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">🟡 Warm · {score}/100</span>;
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">🔵 Cold · {score}/100</span>;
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
  const [selected, setSelected] = useState<Script | null>(null);
  const [draft, setDraft] = useState({ title: "", purpose: "", content: "", channel: "EMAIL" as Channel });
  const [isLoading, setIsLoading] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const clientRequestVersion = useRef(0);
  const currentClientAccountId = useRef(activeClientAccount.id);
  useLayoutEffect(() => { currentClientAccountId.current = activeClientAccount.id; }, [activeClientAccount.id]);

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
      setAnalyses(cachedAnalyses!.analyses.filter(item => !item.contactId || cachedContacts!.contacts.some(contact => contact.id === item.contactId)));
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
          fetchCachedApiJson<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts", { signal: controller.signal }),
          fetchCachedApiJson<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses", { signal: controller.signal }),
          fetchCachedApiJson<{ success: true; scripts: Script[] }>(cacheScope, "/api/scripts", { signal: controller.signal }),
          fetchCachedApiJson<{ success: true; templates: Template[] }>(cacheScope, "/api/scripts/templates", { signal: controller.signal }),
        ]);
        if (controller.signal.aborted || requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
        setContacts(contactsPayload.contacts);
        setAnalyses(analysesPayload.analyses.filter(item => !item.contactId || contactsPayload.contacts.some(contact => contact.id === item.contactId)));
        setScripts(scriptsPayload.scripts);
        setTemplates(templatesPayload.templates);
      } catch (error) {
        if (controller.signal.aborted || requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
        setMessage({ tone: "error", text: error instanceof Error ? error.message : "Script workspace data could not be loaded." });
      } finally {
        if (!controller.signal.aborted && requestVersion === clientRequestVersion.current && currentClientAccountId.current === clientAccountId) {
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
        body: JSON.stringify({ contactId: contactId || undefined, leadAnalysisId: leadAnalysisId || undefined, templateKey, channel, purpose, brief }),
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
        body: JSON.stringify({ ...draft, contactId: contactId || undefined, leadAnalysisId: leadAnalysisId || undefined }),
      });
      const data = await readApiJson<{ success: true; script: Script }>(response);
      if (requestVersion !== clientRequestVersion.current || currentClientAccountId.current !== clientAccountId) return;
      const script = data.script;
      invalidateApiCache("/api/scripts", `client:${clientAccountId}`);
      setScripts((current) => current.some((item) => item.id === script.id) ? current.map((item) => item.id === script.id ? script : item) : [script, ...current]);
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

  const activeRecipientEmail =
    selected?.contact?.email ??
    contacts.find((contact) => contact.id === contactId)?.email ??
    null;
  const gmailComposeUrl =
    draft.channel === "EMAIL" && draft.content.trim()
      ? buildGmailComposeUrl(activeRecipientEmail, draft.title, draft.purpose, draft.content)
      : null;

  const inputCls = "w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600";
  const labelCls = "block text-xs font-semibold uppercase tracking-wider text-slate-700";

  return (
    <div className="space-y-6 text-slate-900 font-sans">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-2">
          <FilePenLine className="w-5 h-5 text-blue-600" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sales Script Architect</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <MultiCrmCard className="xl:col-span-2 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Generate with context</h2>
          </div>

          <div className="space-y-1.5">
            <label className={labelCls}>Reusable template</label>
            <select value={templateKey} onChange={(event) => applyTemplate(event.target.value)} className={inputCls}>
              <option value="">Custom generation</option>
              {templates.map((template) => <option key={template.key} value={template.key}>{template.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={labelCls}>Channel</label>
            <select value={channel} onChange={(event) => setChannel(event.target.value as Channel)} className={inputCls}>
              <option value="CALL">Call script</option>
              <option value="SMS">SMS follow-up</option>
              <option value="EMAIL">Email follow-up</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={labelCls}>Contact context</label>
            <select value={contactId} onChange={(event) => setContactId(event.target.value)} className={inputCls}>
              <option value="">Account-level script</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.firstName} {contact.lastName}{contact.company ? ` · ${contact.company}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={labelCls}>Lead-analysis context</label>
            <select value={leadAnalysisId} onChange={(event) => setLeadAnalysisId(event.target.value)} className={inputCls}>
              <option value="">No analysis selected</option>
              {analyses.map((analysis) => (
                <option key={analysis.id} value={analysis.id}>
                  {analysis.contact ? `${analysis.contact.firstName} ${analysis.contact.lastName}` : "Account"} · {analysis.temperature} · {analysis.leadScore}/100
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={labelCls}>Purpose</label>
            <input value={purpose} onChange={(event) => setPurpose(event.target.value)} className={inputCls} placeholder="e.g. Discovery follow-up" />
          </div>

          <label className="block space-y-1.5">
            <span className={labelCls}>Writing brief (optional)</span>
            <textarea value={brief} maxLength={4000} rows={4} onChange={event => setBrief(event.target.value)} className={inputCls} placeholder="Describe the service, desired tone, relevant facts and next step. Leave unknown facts for confirmation." />
          </label>
          <button
            onClick={() => void generate()}
            disabled={isWorking}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isWorking ? "Generating…" : "Generate and save script"}
          </button>
        </MultiCrmCard>

        <MultiCrmCard className="xl:col-span-3 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">Full manual editor</h2>
            </div>
            {selected && <div className="flex items-center gap-2">{selected.leadAnalysis && <ScriptWarmthBadge temperature={selected.leadAnalysis.temperature} score={selected.leadAnalysis.leadScore} />}<MultiCrmTag variant={selected.isManualOverride ? "magenta" : "cyan"}>{selected.isManualOverride ? "EDITED" : generationLabel(selected)}</MultiCrmTag></div>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Title</label>
              <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="e.g. Discovery follow-up" className={`mt-1 ${inputCls}`} />
            </div>
            <div>
              <label className={labelCls}>Purpose</label>
              <input value={draft.purpose} onChange={(event) => setDraft({ ...draft, purpose: event.target.value })} placeholder="What should this achieve?" className={`mt-1 ${inputCls}`} />
            </div>
          </div>

          <div className="space-y-1">
            <label className={labelCls}>Script content</label>
            <textarea
              rows={14}
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              placeholder="Write a script manually or generate one from the context panel…"
              className="w-full bg-white border border-slate-300 rounded-lg p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-slate-200">
            {gmailComposeUrl && (
              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm shadow-xs transition-colors inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />Open in Gmail
              </a>
            )}
            <button
              onClick={() => { setSelected(null); setDraft({ title: "", purpose: "", content: "", channel }); }}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium text-sm shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="inline w-3.5 h-3.5 mr-1" />New manual
            </button>
            <button
              onClick={() => void save(!selected)}
              disabled={isWorking}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="inline w-3.5 h-3.5 mr-1" />{isWorking ? "Saving…" : "Save script"}
            </button>
          </div>
        </MultiCrmCard>
      </div>

      {message && (
        <div role="status" className={`rounded-lg border px-4 py-3 text-sm ${message.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}>
          {message.text}
        </div>
      )}

      <MultiCrmCard className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <UserRound className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Saved scripts</h2>
          </div>
          <span className="text-xs text-slate-500">{isLoading ? "Loading…" : `${scripts.length} records`}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {scripts.map((script) => (
            <button
              key={script.id}
              onClick={() => chooseScript(script)}
              className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                selected?.id === script.id ? "border-blue-500 bg-blue-50/50 shadow-xs ring-1 ring-blue-500" : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
              }`}
            >
              <div className="flex justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 truncate">{script.title}</span>
                <span className="text-xs font-semibold text-blue-600 uppercase">{script.channel}</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 line-clamp-2">{script.content}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>{script.contact ? `${script.contact.firstName} ${script.contact.lastName}` : "Account"} · {script.isManualOverride ? "Edited" : generationLabel(script)}</span>
                {script.leadAnalysis && <ScriptWarmthBadge temperature={script.leadAnalysis.temperature} score={script.leadAnalysis.leadScore} />}
              </div>
            </button>
          ))}
        </div>
        {!isLoading && !scripts.length && <p className="py-6 text-center text-sm text-slate-500">No scripts have been saved for this client account.</p>}
      </MultiCrmCard>
    </div>
  );
}
