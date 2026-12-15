"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Download,
  FilePenLine,
  FileText,
  Mail,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useClientAccount } from "@/context/ClientAccountContext";
import { readApiJson } from "@/lib/http/client-api";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import { generationLabel, generationMessage } from "@/lib/ai/content-provenance";
import { EmptyState, InlineAlert, PageHeader, StatusBadge, UI } from "@/components/ui/DesignSystem";
import { AiEngineSelector, type AiEngineChoice } from "@/components/ai/AiEngineSelector";

type DocumentType = "PROPOSAL" | "FOLLOW_UP_EMAIL" | "FOLLOW_UP_MESSAGE" | "MANUAL_NOTE" | "FILE_UPLOAD";
type DocumentSource = "GENERATED" | "MANUAL" | "UPLOADED";
interface Contact { id: string; firstName: string; lastName: string; email: string | null; company: string | null; }
interface Analysis { contactId: string | null; id: string; leadScore: number; temperature: string; contact: Contact | null; requirements: string | null; }
interface CallContext { id: string; type: string; subject: string | null; body: string; occurredAt: string; contact: Contact | null; }
interface Deal { id: string; title: string; valueCents: number; currency: string; contact: Contact | null; }
interface DocumentRecord {
  contextSnapshot?: unknown;
  id: string;
  type: DocumentType;
  source: DocumentSource;
  status: "DRAFT" | "FINAL";
  title: string;
  content: string | null;
  fileName: string | null;
  mimeType: string | null;
  isManualOverride: boolean;
  updatedAt: string;
  contact: Contact | null;
  leadAnalysis: Analysis | null;
  deal: Deal | null;
}
interface FormState {
  title: string;
  content: string;
  type: Exclude<DocumentType, "FILE_UPLOAD">;
  status: "DRAFT" | "FINAL";
  contactId: string;
  leadAnalysisId: string;
  dealId: string;
}

const blankForm = (): FormState => ({ title: "", content: "", type: "MANUAL_NOTE", status: "DRAFT", contactId: "", leadAnalysisId: "", dealId: "" });
const contactName = (contact: Contact | null) => (contact ? `${contact.firstName} ${contact.lastName}` : "Account-level");
const stamp = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const typeLabel = (type: DocumentType) => type.replaceAll("_", " ");
const INVALID_EMAILS = new Set(["no-email@crm.invalid", "noemail@crm.invalid"]);

function validRecipientEmail(email: string | null | undefined): string | null {
  const trimmed = email?.trim();
  if (!trimmed || INVALID_EMAILS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

function buildGmailComposeUrl(
  to: string | null | undefined,
  title: string,
  content: string,
): string {
  const params = new URLSearchParams({ view: "cm", fs: "1" });
  const recipient = validRecipientEmail(to);
  if (recipient) params.set("to", recipient);

  const trimmedContent = content.trim();
  const subjectMatch = trimmedContent.match(
    /^(?:\*{0,2}subject\s*:\*{0,2}\s*)(.+?)(?:\*{0,2})(?:\r?\n|$)/i,
  );
  const subject = subjectMatch?.[1]?.trim() || title.trim();
  const body = subjectMatch
    ? trimmedContent.slice(subjectMatch[0].length).trimStart()
    : trimmedContent;

  if (subject) params.set("su", subject);
  if (body) params.set("body", body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export default function DocumentsPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [callId, setCallId] = useState("");
  const [calls, setCalls] = useState<CallContext[]>([]);
  const activeRequest = useRef<AbortController | null>(null);
  const [brief, setBrief] = useState("");
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [modal, setModal] = useState<"generate" | "manual" | "upload" | "edit" | null>(null);
  const [selected, setSelected] = useState<DocumentRecord | null>(null);
  const [form, setForm] = useState<FormState>(blankForm());
  const [generateType, setGenerateType] = useState<"PROPOSAL" | "FOLLOW_UP_EMAIL" | "FOLLOW_UP_MESSAGE">("PROPOSAL");
  const [generateEngine, setGenerateEngine] = useState<AiEngineChoice>("AUTO");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string; document?: DocumentRecord } | null>(null);
  const version = useRef(0);
  const currentClientId = useRef(activeClientAccount.id);
  useLayoutEffect(() => { currentClientId.current = activeClientAccount.id; }, [activeClientAccount.id]);

  useEffect(() => {
    if (!isClientAccountReady) return;
    const controller = new AbortController();
    const request = ++version.current;
    const clientId = activeClientAccount.id;
    const cacheScope = `client:${clientId}`;
    const cDocs = getCachedApiValue<{ success: true; documents: DocumentRecord[] }>(cacheScope, "/api/documents");
    const cContacts = getCachedApiValue<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts");
    const cAnalyses = getCachedApiValue<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses");
    const cComm = getCachedApiValue<{ success: true; commissions: { deal: Deal | null }[] }>(cacheScope, "/api/commissions");
    const cInter = getCachedApiValue<{ success: true; interactions: CallContext[] }>(cacheScope, "/api/interactions");
    const hasWarm = Boolean(cDocs && cContacts && cAnalyses && cComm && cInter);

    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      setCallId("");
      setIsWorking(false);
      setMessage(null);
      setModal(null);
      setSelected(null);
      setBrief("");
      if (hasWarm) {
        setCalls(cInter!.interactions.filter(item => item.type === "CALL" && (!item.contact || cContacts!.contacts.some(contact => contact.id === item.contact?.id))));
        setDocuments(cDocs!.documents);
        setContacts(cContacts!.contacts);
        setAnalyses(cAnalyses!.analyses.filter((item: Analysis) => !item.contactId || cContacts!.contacts.some((contact: Contact) => contact.id === item.contactId)));
        setDeals(cComm!.commissions.flatMap((commission: { deal: Deal | null }) => (commission.deal ? [commission.deal] : [])));
        setIsLoading(false);
      } else {
        setIsLoading(true);
        setDocuments([]);
        setContacts([]);
        setAnalyses([]);
        setDeals([]);
        setCalls([]);
      }
    });

    const load = async () => {
      try {
        const [documentPayload, contactPayload, analysisPayload, commissionPayload, interactionPayload] = await Promise.all([
          fetchCachedApiJson<{ success: true; documents: DocumentRecord[] }>(cacheScope, "/api/documents", { signal: controller.signal, timeoutMs: 20000 }),
          fetchCachedApiJson<{ success: true; contacts: Contact[] }>(cacheScope, "/api/ai/contacts", { signal: controller.signal, timeoutMs: 20000 }),
          fetchCachedApiJson<{ success: true; analyses: Analysis[] }>(cacheScope, "/api/lead-analyses", { signal: controller.signal, timeoutMs: 20000 }),
          fetchCachedApiJson<{ success: true; commissions: { deal: Deal | null }[] }>(cacheScope, "/api/commissions", { signal: controller.signal, timeoutMs: 20000 }),
          fetchCachedApiJson<{ success: true; interactions: CallContext[] }>(cacheScope, "/api/interactions", { signal: controller.signal, timeoutMs: 20000 }),
        ]);
        if (controller.signal.aborted || request !== version.current || currentClientId.current !== clientId) return;
        setCalls(interactionPayload.interactions.filter(item => item.type === "CALL" && (!item.contact || contactPayload.contacts.some(contact => contact.id === item.contact?.id))));
        setDocuments(documentPayload.documents);
        setContacts(contactPayload.contacts);
        setAnalyses(analysisPayload.analyses.filter((item: Analysis) => !item.contactId || contactPayload.contacts.some((contact: Contact) => contact.id === item.contactId)));
        setDeals(commissionPayload.commissions.flatMap((commission: { deal: Deal | null }) => (commission.deal ? [commission.deal] : [])));
      } catch (error) {
        if (controller.signal.aborted || request !== version.current || currentClientId.current !== clientId) return;
        setMessage({ tone: "error", text: error instanceof Error ? error.message : "Document workspace could not be loaded." });
      } finally {
        if (!controller.signal.aborted && request === version.current && currentClientId.current === clientId) setIsLoading(false);
      }
    };
    void load();
    return () => {
      controller.abort();
      activeRequest.current?.abort();
    };
  }, [activeClientAccount.id, isClientAccountReady]);

  const selectedContact = contacts.find((contact) => contact.id === form.contactId) ?? null;
  const resolveDocumentRecipient = (document: DocumentRecord): Contact | null =>
    document.contact ??
    document.leadAnalysis?.contact ??
    document.deal?.contact ??
    null;
  const modalRecipientContact =
    modal === "edit"
      ? selected?.contact ?? selectedContact ?? (selected ? resolveDocumentRecipient(selected) : null)
      : selectedContact;
  const modalRecipientEmail = validRecipientEmail(modalRecipientContact?.email);
  const modalGmailUrl =
    (modal === "edit" || modal === "manual") &&
    form.type === "FOLLOW_UP_EMAIL" &&
    form.content.trim().length > 0
      ? buildGmailComposeUrl(modalRecipientEmail, form.title, form.content)
      : null;
  const filteredContacts = useMemo(
    () =>
      contacts
        .filter((contact) =>
          `${contact.firstName} ${contact.lastName} ${contact.company ?? ""} ${contact.email ?? ""}`
            .toLowerCase()
            .includes(contactSearch.toLowerCase()),
        )
        .slice(0, 6),
    [contacts, contactSearch],
  );

  const openGenerate = (type: typeof generateType = "PROPOSAL") => {
    setGenerateType(type);
    setCallId("");
    setForm(blankForm());
    setBrief("");
    setContactSearch("");
    setModal("generate");
  };
  const openManual = () => { setForm(blankForm()); setContactSearch(""); setModal("manual"); };
  const openUpload = () => { setForm(blankForm()); setUploadFile(null); setUploadTitle(""); setContactSearch(""); setModal("upload"); };
  const openEdit = (document: DocumentRecord) => {
    if (document.source === "UPLOADED") return;
    setSelected(document);
    setForm({
      title: document.title,
      content: document.content ?? "",
      type: document.type as Exclude<DocumentType, "FILE_UPLOAD">,
      status: document.status,
      contactId: document.contact?.id ?? "",
      leadAnalysisId: document.leadAnalysis?.id ?? "",
      dealId: document.deal?.id ?? "",
    });
    setContactSearch("");
    setModal("edit");
  };

  const request = async (url: string, method: "POST" | "PATCH", body: BodyInit, multipart = false) => {
    const currentVersion = version.current;
    const clientId = activeClientAccount.id;
    const controller = new AbortController();
    activeRequest.current = controller;
    setIsWorking(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: multipart ? undefined : { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28000)]),
      });
      const data = await readApiJson<{ success: true; document: DocumentRecord }>(response);
      if (currentVersion !== version.current || currentClientId.current !== clientId) return null;
      return data;
    } catch (error) {
      if (currentVersion === version.current && currentClientId.current === clientId)
        setMessage({
          tone: "error",
          text:
            error instanceof Error && error.name === "TimeoutError"
              ? "The request timed out. Your draft inputs are retained. Check the library before retrying; the server may still finish."
              : error instanceof Error
              ? error.message
              : "The document could not be saved.",
        });
      return null;
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      if (currentVersion === version.current && currentClientId.current === clientId) setIsWorking(false);
    }
  };

  const upsert = (document: DocumentRecord) => {
    invalidateApiCache("/api/documents", `client:${currentClientId.current}`);
    setDocuments((items) =>
      (items.some((item) => item.id === document.id)
        ? items.map((item) => (item.id === document.id ? document : item))
        : [document, ...items]
      ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    );
  };

  const submitGenerate = async (event: FormEvent) => {
    event.preventDefault();
    const data = await request(
      "/api/documents/generate",
      "POST",
      JSON.stringify({
        type: generateType,
        brief,
        engine: generateEngine,
        interactionId: callId || undefined,
        contactId: form.contactId || undefined,
        leadAnalysisId: form.leadAnalysisId || undefined,
        dealId: form.dealId || undefined,
      }),
    );
    if (!data) return;
    upsert(data.document);
    setModal(null);
    setMessage({ tone: "success", text: generationMessage(data.document), document: data.document });
  };

  const submitManual = async (event: FormEvent) => {
    event.preventDefault();
    const data = await request(
      "/api/documents",
      "POST",
      JSON.stringify({
        ...form,
        contactId: form.contactId || undefined,
        leadAnalysisId: form.leadAnalysisId || undefined,
        dealId: form.dealId || undefined,
      }),
    );
    if (!data) return;
    upsert(data.document);
    setModal(null);
    setMessage({ tone: "success", text: "Manual document saved.", document: data.document });
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    const data = await request(
      `/api/documents/${selected.id}`,
      "PATCH",
      JSON.stringify({ title: form.title, content: form.content, status: form.status }),
    );
    if (!data) return;
    upsert(data.document);
    setModal(null);
    setMessage({ tone: "success", text: "Document correction saved and audited." });
  };

  const submitUpload = async (event: FormEvent) => {
    event.preventDefault();
    if (!uploadFile) {
      setMessage({ tone: "error", text: "Choose a PDF proposal to upload." });
      return;
    }
    const data = new FormData();
    data.set("file", uploadFile);
    data.set("title", uploadTitle);
    if (form.contactId) data.set("contactId", form.contactId);
    if (form.leadAnalysisId) data.set("leadAnalysisId", form.leadAnalysisId);
    if (form.dealId) data.set("dealId", form.dealId);
    const result = await request("/api/documents/upload", "POST", data, true);
    if (!result) return;
    upsert(result.document);
    setModal(null);
    setMessage({ tone: "success", text: "PDF proposal uploaded and stored for this client." });
  };

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title="Documents & Proposals"
        description="Draft reviewable commercial proposals, call-linked follow-ups, and manage client PDFs."
        icon={<FilePenLine className="h-4 w-4" />}
        count={documents.length}
        clientBadge={activeClientAccount.id ? activeClientAccount.name : null}
        actions={
          <>
            <button type="button" onClick={openUpload} className={UI.btnSecondary}>
              <Upload className="h-3.5 w-3.5" />Upload PDF
            </button>
            <button type="button" onClick={openManual} className={UI.btnSecondary}>
              <Plus className="h-3.5 w-3.5" />Manual document
            </button>
            <button type="button" onClick={() => openGenerate()} className={UI.btnPrimary}>
              <Sparkles className="h-3.5 w-3.5" />Generate draft
            </button>
          </>
        }
      />

      {!modal && message && (
        <InlineAlert tone={message.tone === "success" ? "success" : "error"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{message.text}</span>
            {message.tone === "success" &&
              message.document?.type === "FOLLOW_UP_EMAIL" &&
              message.document.content?.trim() && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(message.document!)}
                    className={UI.btnSecondary}
                  >
                    <FilePenLine className="h-3.5 w-3.5" />Review draft
                  </button>
                  <a
                    href={buildGmailComposeUrl(
                      resolveDocumentRecipient(message.document)?.email,
                      message.document.title,
                      message.document.content,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={UI.btnPrimary}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {validRecipientEmail(resolveDocumentRecipient(message.document)?.email)
                      ? `Open in Gmail (${validRecipientEmail(resolveDocumentRecipient(message.document)?.email)})`
                      : "Open in Gmail"}
                  </a>
                </div>
              )}
          </div>
        </InlineAlert>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="space-y-5 xl:col-span-8">
          {/* Quick Draft Starters */}
          <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
                <h2 className="text-[13px] font-semibold text-[#0D0E11]">Draft from client context</h2>
              </div>
              <span className="text-[11.5px] text-[#606673]">Review required before sending</span>
            </div>
            <div className="grid grid-cols-1 divide-y divide-[#E5E7EB] md:grid-cols-3 md:divide-x md:divide-y-0">
              <button
                type="button"
                onClick={() => openGenerate("PROPOSAL")}
                className="group p-4 text-left transition-colors hover:bg-[#F7F8F9] cursor-pointer"
              >
                <FileText className="h-4 w-4 text-[#4F46E5]" />
                <p className="mt-2 text-[13px] font-semibold text-[#0D0E11] group-hover:text-[#4F46E5]">Proposal</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#606673]">Reviewable commercial and delivery scope draft.</p>
              </button>
              <button
                type="button"
                onClick={() => openGenerate("FOLLOW_UP_EMAIL")}
                className="group p-4 text-left transition-colors hover:bg-[#F7F8F9] cursor-pointer"
              >
                <Send className="h-4 w-4 text-[#4F46E5]" />
                <p className="mt-2 text-[13px] font-semibold text-[#0D0E11] group-hover:text-[#4F46E5]">Follow-up email</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#606673]">Ready-to-edit email draft, never auto-sent.</p>
              </button>
              <button
                type="button"
                onClick={() => openGenerate("FOLLOW_UP_MESSAGE")}
                className="group p-4 text-left transition-colors hover:bg-[#F7F8F9] cursor-pointer"
              >
                <Paperclip className="h-4 w-4 text-[#4B5162]" />
                <p className="mt-2 text-[13px] font-semibold text-[#0D0E11] group-hover:text-[#4F46E5]">Follow-up message</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#606673]">Concise agent-reviewed next-step message.</p>
              </button>
            </div>
          </div>

          {/* Client Library */}
          <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-[#606673]" />
                <h2 className="text-[13px] font-semibold text-[#0D0E11]">Client library</h2>
              </div>
              <span className="font-mono text-[11.5px] font-medium tabular-nums text-[#606673]">
                {isLoading ? "Loading…" : `${documents.length} records`}
              </span>
            </div>

            {isLoading && !documents.length ? (
              <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-32 animate-pulse rounded-lg bg-[#F1F3F5]" />
                ))}
              </div>
            ) : documents.length ? (
              <div className="divide-y divide-[#F1F3F5]">
                {documents.map((document) => (
                  <div
                    key={document.id}
                    className="flex flex-col justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#F7F8F9]/80 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          dot={false}
                          tone={
                            document.source === "GENERATED"
                              ? "info"
                              : document.source === "UPLOADED"
                              ? "neutral"
                              : "success"
                          }
                          label={generationLabel(document)}
                        />
                        <StatusBadge
                          dot={false}
                          tone={document.status === "FINAL" ? "success" : "warning"}
                          label={document.status}
                        />
                        <span className="text-[11.5px] font-medium text-[#606673]">{typeLabel(document.type)}</span>
                        {document.isManualOverride && (
                          <span className="text-[11px] font-medium text-[#4F46E5]">Edited</span>
                        )}
                      </div>
                      <p className="truncate text-[13.5px] font-semibold text-[#0D0E11]">{document.title}</p>
                      <p className="line-clamp-2 text-[12px] leading-relaxed text-[#4B5162]">
                        {document.source === "UPLOADED"
                          ? `${document.fileName} · Stored PDF for this client account`
                          : document.content}
                      </p>
                      <p className="text-[11.5px] tabular-nums text-[#6E7485]">
                        {contactName(document.contact)}
                        {validRecipientEmail(document.contact?.email)
                          ? ` (${validRecipientEmail(document.contact?.email)})`
                          : ""}
                        {" · Updated "}
                        {stamp(document.updatedAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {document.source === "UPLOADED" ? (
                        <a
                          href={`/api/documents/${document.id}/download`}
                          className={UI.btnSecondary}
                        >
                          <Download className="h-3.5 w-3.5" />Download
                        </a>
                      ) : (
                        <>
                          {document.type === "FOLLOW_UP_EMAIL" && document.content?.trim() && (
                            <a
                              href={buildGmailComposeUrl(
                                resolveDocumentRecipient(document)?.email,
                                document.title,
                                document.content,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                validRecipientEmail(resolveDocumentRecipient(document)?.email)
                                  ? `Open exact draft in Gmail for ${validRecipientEmail(resolveDocumentRecipient(document)?.email)}`
                                  : "Open exact draft in Gmail"
                              }
                              className={UI.btnSecondary}
                            >
                              <Mail className="h-3.5 w-3.5" />Open in Gmail
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(document)}
                            className={UI.btnSecondary}
                          >
                            <FilePenLine className="h-3.5 w-3.5" />Review
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="No documents saved for this client"
                  description="Generate a proposal from existing sales context, write one manually, or upload the client's existing PDF."
                  action={
                    <button type="button" onClick={() => openGenerate("PROPOSAL")} className={UI.btnPrimary}>
                      <Sparkles className="h-3.5 w-3.5" />Generate first draft
                    </button>
                  }
                />
              </div>
            )}
          </div>
        </section>

        {/* Right Context Rail */}
        <aside className="space-y-5 xl:col-span-4">
          <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
              <div>
                <h2 className="text-[13px] font-semibold text-[#0D0E11]">Available context</h2>
                <p className="text-[11.5px] text-[#606673]">Scoped to active client</p>
              </div>
              <StatusBadge dot={false} tone="info" label={`${contacts.length} contacts`} />
            </div>
            <dl className="divide-y divide-[#F1F3F5] px-4 text-[12.5px]">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#4B5162]">Lead analyses</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0D0E11]">{analyses.length}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#4B5162]">Linked calls</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0D0E11]">{calls.length}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#4B5162]">Closed deals</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0D0E11]">{deals.length}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#4B5162]">Stored PDFs</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#0D0E11]">
                  {documents.filter((document) => document.source === "UPLOADED").length}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {/* Modal */}
      {modal && (
        <div className="dashboard-overlay flex items-start justify-center overflow-y-auto p-4 sm:items-center">
          <form
            onSubmit={
              modal === "generate"
                ? submitGenerate
                : modal === "manual"
                ? submitManual
                : modal === "upload"
                ? submitUpload
                : submitEdit
            }
            className="my-auto w-full max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {modal === "generate"
                    ? "Generate a context-aware draft"
                    : modal === "manual"
                    ? "Create manual document"
                    : modal === "upload"
                    ? "Upload existing PDF"
                    : "Review and edit document"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Scoped to {activeClientAccount.name}.
                </p>
              </div>
              <button
                type="button"
                disabled={isWorking}
                onClick={() => setModal(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal === "generate" && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className={UI.label}>Draft type</span>
                  <select
                    value={generateType}
                    onChange={(event) => setGenerateType(event.target.value as typeof generateType)}
                    className={UI.input}
                  >
                    <option value="PROPOSAL">Proposal</option>
                    <option value="FOLLOW_UP_EMAIL">Follow-up email</option>
                    <option value="FOLLOW_UP_MESSAGE">Follow-up message</option>
                  </select>
                </label>
                <AiEngineSelector
                  value={generateEngine}
                  onChange={setGenerateEngine}
                  fallbackMode="TEMPLATE"
                  disabled={isWorking}
                  compact
                />
              </div>
            )}

            {(modal === "manual" || modal === "edit") && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 sm:col-span-2">
                    <span className={UI.label}>Title</span>
                    <input
                      required
                      value={form.title}
                      onChange={(event) => setForm({ ...form, title: event.target.value })}
                      className={UI.input}
                    />
                  </label>
                  {modal === "manual" && (
                    <label className="space-y-1">
                      <span className={UI.label}>Document type</span>
                      <select
                        value={form.type}
                        onChange={(event) => setForm({ ...form, type: event.target.value as FormState["type"] })}
                        className={UI.input}
                      >
                        <option value="MANUAL_NOTE">Manual note</option>
                        <option value="PROPOSAL">Proposal</option>
                        <option value="FOLLOW_UP_EMAIL">Follow-up email</option>
                        <option value="FOLLOW_UP_MESSAGE">Follow-up message</option>
                      </select>
                    </label>
                  )}
                  <label className="space-y-1">
                    <span className={UI.label}>Status</span>
                    <select
                      value={form.status}
                      onChange={(event) => setForm({ ...form, status: event.target.value as FormState["status"] })}
                      className={UI.input}
                    >
                      <option value="DRAFT">Draft</option>
                      <option value="FINAL">Final</option>
                    </select>
                  </label>
                </div>
                {(modal === "edit" || modal === "manual") && form.type === "FOLLOW_UP_EMAIL" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] px-3 py-2 text-xs text-[#4B5162]">
                    <span className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-[#4F46E5]" />
                      <strong className="font-semibold text-[#0D0E11]">Gmail recipient:</strong>{" "}
                      {modalRecipientEmail
                        ? `${contactName(modalRecipientContact)} <${modalRecipientEmail}>`
                        : modalRecipientContact
                        ? `${contactName(modalRecipientContact)} (no email address saved on contact)`
                        : "Select a contact to pre-fill the To address"}
                    </span>
                  </div>
                )}
                <label className="block space-y-1">
                  <span className={UI.label}>Content</span>
                  <textarea
                    required
                    rows={12}
                    value={form.content}
                    onChange={(event) => setForm({ ...form, content: event.target.value })}
                    placeholder="Write the document or proposal content…"
                    className={`${UI.input} leading-relaxed`}
                  />
                </label>
              </>
            )}

            {modal === "upload" && (
              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className={UI.label}>Proposal title (optional)</span>
                  <input
                    value={uploadTitle}
                    onChange={(event) => setUploadTitle(event.target.value)}
                    placeholder="Defaults to the PDF filename"
                    className={UI.input}
                  />
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed border-[#C7D2FE] bg-[#EEF2FF]/40 px-5 py-8 text-center transition-colors hover:bg-[#EEF2FF]/70">
                  <Upload className="h-5 w-5 text-[#4F46E5]" />
                  <span className="mt-2.5 text-[13px] font-semibold text-[#0D0E11]">
                    {uploadFile ? uploadFile.name : "Select a PDF proposal"}
                  </span>
                  <span className="mt-1 text-[12px] text-[#606673]">PDF only · maximum 5 MB</span>
                  <input
                    required
                    type="file"
                    accept="application/pdf"
                    onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
              </div>
            )}

            {modal === "generate" && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className={UI.label}>Specific call outcome</span>
                  <select
                    value={callId}
                    onChange={(event) => {
                      const nextId = event.target.value;
                      setCallId(nextId);
                      const chosen = calls.find((item) => item.id === nextId);
                      if (chosen?.contact?.id && !form.contactId) {
                        setForm((prev) => ({ ...prev, contactId: chosen.contact!.id }));
                      }
                    }}
                    className={UI.input}
                  >
                    <option value="">Use selected analysis, or no call</option>
                    {calls
                      .filter((call) => !form.contactId || call.contact?.id === form.contactId)
                      .map((call) => (
                        <option key={call.id} value={call.id}>
                          {call.subject || "Call"} · {stamp(call.occurredAt)}
                        </option>
                      ))}
                  </select>
                </label>
                {(() => {
                  const activeCall = calls.find((item) => item.id === callId);
                  if (!activeCall?.body) return null;
                  return (
                    <div className="rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 space-y-1.5">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#606673]">
                        Call transcript
                      </span>
                      <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-[#1F2329]">
                        {activeCall.body}
                      </pre>
                    </div>
                  );
                })()}
                <p className="text-xs leading-relaxed text-slate-500">
                  For follow-ups, select a call or lead analysis. A selected call excludes unrelated conversations.
                </p>
                <label className="block space-y-1">
                  <span className={UI.label}>Writing brief (optional)</span>
                  <textarea
                    value={brief}
                    maxLength={4000}
                    rows={4}
                    onChange={(event) => setBrief(event.target.value)}
                    placeholder="Describe the service, proposed scope, tone, and desired next step. Prices and commitments must be confirmed in review."
                    className={UI.input}
                  />
                </label>
              </div>
            )}

            {modal && message?.tone === "error" && (
              <InlineAlert tone="error">{message.text}</InlineAlert>
            )}

            {modal !== "edit" && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Context links (optional)</span>
                  {selectedContact && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, contactId: "" })}
                      className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
                    >
                      Use account only
                    </button>
                  )}
                </div>
                <input
                  value={contactSearch}
                  onChange={(event) => setContactSearch(event.target.value)}
                  placeholder="Search active-client contacts by name, company, or email"
                  className={UI.input}
                />
                {selectedContact ? (
                  <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] px-3 py-2 text-xs text-[#0D0E11]">
                    <span className="font-medium">
                      {contactName(selectedContact)}
                      {selectedContact.company ? ` · ${selectedContact.company}` : ""}
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                  </div>
                ) : (
                  contactSearch && (
                    <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-1">
                      {filteredContacts.map((contact) => (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => {
                            setForm({ ...form, contactId: contact.id });
                            setContactSearch("");
                          }}
                          className="block w-full rounded-md px-3 py-1.5 text-left text-xs text-slate-800 hover:bg-white cursor-pointer"
                        >
                          {contactName(contact)}
                          {contact.company && <span className="ml-2 text-slate-500">{contact.company}</span>}
                        </button>
                      ))}
                    </div>
                  )
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className={UI.label}>Lead analysis</span>
                    <select
                      value={form.leadAnalysisId}
                      onChange={(event) => setForm({ ...form, leadAnalysisId: event.target.value })}
                      className={UI.input}
                    >
                      <option value="">None selected</option>
                      {analyses.map((analysis) => (
                        <option key={analysis.id} value={analysis.id}>
                          {contactName(analysis.contact)} · {analysis.temperature} · {analysis.leadScore}/100
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className={UI.label}>Deal</span>
                    <select
                      value={form.dealId}
                      onChange={(event) => setForm({ ...form, dealId: event.target.value })}
                      className={UI.input}
                    >
                      <option value="">None selected</option>
                      {deals.map((deal) => (
                        <option key={deal.id} value={deal.id}>{deal.title}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
              {modalGmailUrl && (
                <a
                  href={modalGmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={
                    modalRecipientEmail
                      ? `Open this exact draft in Gmail to ${modalRecipientEmail}`
                      : "Open this exact draft in Gmail"
                  }
                  className="mr-auto inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#4F46E5]" />
                  Open in Gmail
                </a>
              )}
              <button type="button" disabled={isWorking} onClick={() => setModal(null)} className={UI.btnSecondary}>
                Cancel
              </button>
              <button type="submit" disabled={isWorking} className={UI.btnPrimary}>
                {isWorking
                  ? "Saving…"
                  : modal === "generate"
                  ? generateEngine === "FALLBACK_LLM"
                    ? "Generate with Our LLM"
                    : generateEngine === "TEMPLATE"
                    ? "Generate from Template"
                    : "Generate draft"
                  : modal === "upload"
                  ? "Upload PDF"
                  : modal === "edit"
                  ? "Save changes"
                  : "Save document"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
