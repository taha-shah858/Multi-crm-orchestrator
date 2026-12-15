"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Briefcase, Users, DollarSign, FileText, RefreshCw, Search, ShieldCheck, Edit3, CheckCircle2, X, Layers, Sparkles, Plus } from "lucide-react";
import { MultiCrmCard } from "@/components/ui/MultiCrmCard";
import { useClientAccount } from "@/context/ClientAccountContext";
import { useAutoSync } from "@/lib/sync/use-auto-sync";
import {
  DealProductSelector,
  computeProductLinesTotals,
  type CatalogProductOption,
  type SelectedDealProductLine,
} from "@/components/deals/DealProductSelector";
import type { ClientCrmRecordSummary, DealHandoffSummary } from "@/lib/models/canonical";

type TabType = "CONTACT" | "DEAL" | "NOTE" | "HANDOFFS";

interface DealHandoffTarget {
  id: string;
  title: string;
  amount: string;
  contactName?: string;
  clientCrmRecordId?: string;
  status?: string | null;
}

export default function ClientCrmPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [activeTab, setActiveTab] = useState<TabType>("CONTACT");
  const [records, setRecords] = useState<ClientCrmRecordSummary[]>([]);
  const [handoffs, setHandoffs] = useState<DealHandoffSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  // Record Editing State
  const [editingRecord, setEditingRecord] = useState<ClientCrmRecordSummary | null>(null);
  const [editFormData, setEditFormData] = useState<{
    name: string;
    email: string;
    phone: string;
    companyName: string;
    status: string;
    stage: string;
    amount: string;
    details: string;
  }>({
    name: "",
    email: "",
    phone: "",
    companyName: "",
    status: "",
    stage: "",
    amount: "",
    details: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [retryingHandoffId, setRetryingHandoffId] = useState<string | null>(null);

  // Deal Close & Handoff State
  const [handoffModalDeal, setHandoffModalDeal] = useState<DealHandoffTarget | null>(null);
  const [isHandoffModalOpen, setIsHandoffModalOpen] = useState(false);
  const [availableDeals, setAvailableDeals] = useState<DealHandoffTarget[]>([]);
  const [selectedAgencyDealId, setSelectedAgencyDealId] = useState<string>("");
  const [handoffForm, setHandoffForm] = useState({
    status: "CLOSED_WON",
    closeOutcome: "Client accepted enterprise proposal",
    recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
    notes: "Client preferred WhatsApp contact; requested invoice sent to accounting@company.com",
  });
  const [isSubmittingHandoff, setIsSubmittingHandoff] = useState(false);

  // Client Contacts State for Deal Association
  const [clientContacts, setClientContacts] = useState<{
    id: string;
    name: string;
    email?: string;
    companyName?: string;
  }[]>([]);
  const [contactsClientId, setContactsClientId] = useState("");
  const applicableClientContacts = contactsClientId === activeClientAccount.id ? clientContacts : [];
  const recordsRequestVersion = useRef(0);
  const contactsRequestVersion = useRef(0);

  // Create Deal Modal State
  const [isCreateDealModalOpen, setIsCreateDealModalOpen] = useState(false);
  const [dealContactTarget, setDealContactTarget] = useState<{
    id: string;
    name: string;
    companyName?: string;
    email?: string;
  } | null>(null);
  const [createDealForm, setCreateDealForm] = useState({
    title: "",
    amount: "5000.00",
    stage: "Initial Contact",
    status: "OPEN",
    expectedCloseAt: "",
    notes: "",
    closeOutcome: "Client accepted enterprise proposal",
    recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
  });
  const [isSubmittingNewDeal, setIsSubmittingNewDeal] = useState(false);
  const [clientProducts, setClientProducts] = useState<CatalogProductOption[]>([]);
  const [createDealProducts, setCreateDealProducts] = useState<SelectedDealProductLine[]>([]);

  useEffect(() => {
    if (!isClientAccountReady || !activeClientAccount.id) return;
    let cancelled = false;
    fetch("/api/products", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { success?: boolean; products?: CatalogProductOption[] }) => {
        if (!cancelled && data.success && Array.isArray(data.products)) {
          setClientProducts(data.products);
        }
      })
      .catch(() => {
        if (!cancelled) setClientProducts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeClientAccount.id, isClientAccountReady]);

  const fetchClientContacts = useCallback(async (): Promise<{ id: string; name: string; email?: string; companyName?: string }[]> => {
    if (!isClientAccountReady) return [];
    const version = ++contactsRequestVersion.current;
    try {
      const res = await fetch("/api/client-crm/contacts", { cache: "no-store" });
      const data = await res.json();
      if (version !== contactsRequestVersion.current) return [];
      if (res.ok && data.success && Array.isArray(data.records)) {
        const contactCandidates = data.records.map((r: ClientCrmRecordSummary) => ({
          id: (typeof r.customFields === "object" && r.customFields && "contactId" in r.customFields ? String(r.customFields.contactId) : null) || r.id,
          name: r.name || r.email || "Unnamed Contact",
          email: r.email || undefined,
          companyName: r.companyName || undefined,
        }));
        setClientContacts(contactCandidates);
        setContactsClientId(activeClientAccount.id);
        return contactCandidates;
      }
    } catch {
      // Ignore background contact fetch error
    }
    return [];
  }, [activeClientAccount.id, isClientAccountReady]);

  const fetchRecords = useCallback(async (silent = false) => {
    if (!isClientAccountReady) return;
    const version = ++recordsRequestVersion.current;
    if (!silent) setIsLoading(true);
    try {
      if (activeTab === "HANDOFFS") {
        const res = await fetch(`/api/handoffs?clientAccountId=${encodeURIComponent(activeClientAccount.id)}`, { cache: "no-store" });
        const data = await res.json();
        if (version !== recordsRequestVersion.current) return;
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || "Failed to load handoffs");
        }
        setHandoffs(data.handoffs || []);
      } else {
        const res = await fetch(activeTab === "CONTACT" ? "/api/client-crm/contacts" : `/api/client-crm/records?type=${activeTab}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (version !== recordsRequestVersion.current) return;
        if (!res.ok || !data.success) {
          throw new Error(data.error?.message || "Failed to load client CRM records");
        }
        const recs = data.records || [];
        setRecords(recs);
        if (activeTab === "CONTACT") {
          const contactCandidates = recs.map((r: ClientCrmRecordSummary) => ({
            id: (typeof r.customFields === "object" && r.customFields && "contactId" in r.customFields ? String(r.customFields.contactId) : null) || r.id,
            name: r.name || r.email || "Unnamed Contact",
            email: r.email || undefined,
            companyName: r.companyName || undefined,
          }));
          setClientContacts(contactCandidates);
          setContactsClientId(activeClientAccount.id);
        }
      }
    } catch (err: unknown) {
      if (version !== recordsRequestVersion.current) return;
      const errMsg = err instanceof Error ? err.message : "Failed to load data";
      setFeedback({ type: "error", message: errMsg });
    } finally {
      if (version === recordsRequestVersion.current) setIsLoading(false);
    }
  }, [activeTab, isClientAccountReady, activeClientAccount.id]);

  useEffect(() => {
    void fetchRecords();
    if (activeTab !== "CONTACT") void fetchClientContacts();
    return () => { recordsRequestVersion.current++; contactsRequestVersion.current++; };
  }, [fetchRecords, fetchClientContacts, activeClientAccount.id, activeTab]);

  useEffect(() => {
    if (activeTab !== "CONTACT" || !isClientAccountReady) return;
    const refresh = () => { if (!document.hidden) void fetchRecords(true); };
    const timer = window.setInterval(refresh, 15_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [activeTab, isClientAccountReady, fetchRecords]);

  useAutoSync({
    scope: "client",
    scopeKey: activeClientAccount.id,
    enabled: isClientAccountReady && Boolean(activeClientAccount.id),
    onSynced: async () => {
      await fetchRecords(true);
      if (activeTab !== "CONTACT") await fetchClientContacts();
    },
  });

  const handleSyncClientCrm = async () => {
    setIsSyncing(true);
    setFeedback({ type: null, message: "" });
    try {
      const res = await fetch("/api/client-crm/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientAccountId: activeClientAccount.id, provider: "ZOHO" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Client CRM sync failed");
      }
      const count = data.count ?? data.sync?.recordsCreated ?? 0;
      setFeedback({
        type: "success",
        message: `Client CRM synced: ${count} record${count === 1 ? "" : "s"} processed.`,
      });
      await fetchRecords();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Sync error";
      setFeedback({ type: "error", message: errMsg });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRetryHandoff = async (handoffId: string) => {
    setRetryingHandoffId(handoffId);
    setFeedback({ type: null, message: "" });
    try {
      const res = await fetch(`/api/handoffs/${handoffId}/retry`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to retry handoff");
      }
      setFeedback({
        type: data.handoff?.status === "SYNCED" ? "success" : "error",
        message: data.handoff?.status === "SYNCED"
          ? "Handoff synchronized with the client CRM."
          : `Handoff remains ${data.handoff?.status || "pending"}. ${data.handoff?.lastError || "Retry when the client CRM is available."}`,
      });
      await fetchRecords();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Retry error";
      setFeedback({ type: "error", message: errMsg });
    } finally {
      setRetryingHandoffId(null);
    }
  };

  const fetchDealsForHandoff = useCallback(async (): Promise<DealHandoffTarget[]> => {
    try {
      const res = await fetch("/api/client-crm/records?type=DEAL", { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.records)) {
        const dealTargets: DealHandoffTarget[] = data.records.map((r: ClientCrmRecordSummary) => ({
          id:
            (r.customFields?.dealId as string) ||
            (r.externalId?.startsWith("deal-") ? r.externalId.replace("deal-", "") : r.id),
          title: r.name || "Untitled Deal",
          amount: r.amount || "0.00",
          contactName: (r.customFields?.contactName as string) || undefined,
          clientCrmRecordId: r.id,
          status: r.status,
        }));
        setAvailableDeals(dealTargets);
        return dealTargets;
      }
    } catch (err) {
      console.error("Failed to load deals for handoff:", err);
    }
    return [];
  }, []);

  const openHandoffForDeal = (record: ClientCrmRecordSummary) => {
    const dealId =
      (record.customFields?.dealId as string) ||
      (record.externalId?.startsWith("deal-") ? record.externalId.replace("deal-", "") : record.id);
    const target: DealHandoffTarget = {
      id: dealId,
      title: record.name || "Untitled Deal",
      amount: record.amount || "0.00",
      contactName: (record.customFields?.contactName as string) || undefined,
      clientCrmRecordId: record.id,
      status: record.status,
    };
    setHandoffModalDeal(target);
    setSelectedAgencyDealId(dealId);
    setAvailableDeals([target]);
    setHandoffForm({
      status: "CLOSED_WON",
      closeOutcome: "Client accepted enterprise proposal",
      recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
      notes: "Client preferred WhatsApp contact; requested invoice sent to accounting@company.com",
    });
    setIsHandoffModalOpen(true);
  };

  const openHandoffForContactDeal = (
    deal: { id: string; title: string; amount?: string; status?: string },
    contactName?: string,
  ) => {
    const target: DealHandoffTarget = {
      id: deal.id,
      title: deal.title,
      amount: deal.amount || "0.00",
      contactName,
      status: deal.status,
    };
    setHandoffModalDeal(target);
    setSelectedAgencyDealId(deal.id);
    setAvailableDeals([target]);
    setHandoffForm({
      status: "CLOSED_WON",
      closeOutcome: "Client accepted enterprise proposal",
      recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
      notes: "Client preferred WhatsApp contact; requested invoice sent to accounting@company.com",
    });
    setIsHandoffModalOpen(true);
  };

  const openGeneralHandoff = async () => {
    setIsLoading(true);
    const targets = await fetchDealsForHandoff();
    setIsLoading(false);
    const openDeals = targets.filter(
      (d) => d.status !== "Won" && d.status !== "CLOSED_WON",
    );
    const firstChoice = openDeals[0] || targets[0] || null;
    setHandoffModalDeal(firstChoice);
    setSelectedAgencyDealId(firstChoice?.id || "");
    setHandoffForm({
      status: "CLOSED_WON",
      closeOutcome: "Client accepted enterprise proposal",
      recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
      notes: "Client preferred WhatsApp contact; requested invoice sent to accounting@company.com",
    });
    setIsHandoffModalOpen(true);
  };

  const handleSubmitHandoff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgencyDealId) {
      setFeedback({ type: "error", message: "Please select an agency deal to hand off." });
      return;
    }
    setIsSubmittingHandoff(true);
    setFeedback({ type: null, message: "" });
    try {
      const res = await fetch("/api/handoffs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencyDealId: selectedAgencyDealId,
          closeOutcome: handoffForm.closeOutcome,
          recommendedNextAction: handoffForm.recommendedNextAction,
          notes: handoffForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to close and hand off deal");
      }

      const handoff = data.handoff;
      const dealTitle = handoff?.dealName || handoffModalDeal?.title || "Deal";
      const isSynced = handoff?.status === "SYNCED";
      const extId = handoff?.clientCrmRecordId ? ` (Zoho Ext ID: #${handoff.clientCrmRecordId})` : "";

      setFeedback({
        type: isSynced ? "success" : "error",
        message: isSynced
          ? `Deal "${dealTitle}" successfully marked as Closed Won and handed off to Zoho CRM!${extId}`
          : `Deal "${dealTitle}" marked as Closed Won. Handoff status: ${handoff?.status || "PENDING"}${handoff?.lastError ? ` (${handoff.lastError})` : ""}`,
      });

      setIsHandoffModalOpen(false);
      setHandoffModalDeal(null);
      setActiveTab("HANDOFFS");
      await fetchRecords();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Handoff error";
      setFeedback({ type: "error", message: errMsg });
    } finally {
      setIsSubmittingHandoff(false);
    }
  };

  const openCreateDealForContact = (record: ClientCrmRecordSummary) => {
    const canonicalId =
      (typeof record.customFields === "object" && record.customFields && "contactId" in record.customFields
        ? String(record.customFields.contactId)
        : null) || record.id;
    const contactObj = {
      id: canonicalId,
      name: record.name || record.email || "Unnamed Contact",
      companyName: record.companyName || undefined,
      email: record.email || undefined,
    };
    setDealContactTarget(contactObj);
    setCreateDealForm({
      title: `${record.name || "Client"} - Expansion Deal`,
      amount: "5000.00",
      stage: "Initial Contact",
      status: "OPEN",
      expectedCloseAt: "",
      notes: "",
      closeOutcome: "Client accepted enterprise proposal",
      recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
    });
    setCreateDealProducts([]);
    setIsCreateDealModalOpen(true);
  };

  const openCreateDealGeneral = async () => {
    let contactsList = applicableClientContacts;
    if (contactsList.length === 0) {
      contactsList = await fetchClientContacts();
    }
    const defaultContact = contactsList[0] || null;
    setDealContactTarget(defaultContact);
    setCreateDealForm({
      title: defaultContact ? `${defaultContact.name} - New Deal` : "New Deal",
      amount: "5000.00",
      stage: "Initial Contact",
      status: "OPEN",
      expectedCloseAt: "",
      notes: "",
      closeOutcome: "Client accepted enterprise proposal",
      recommendedNextAction: "Schedule onboarding kick-off call for Tuesday",
    });
    setCreateDealProducts([]);
    setIsCreateDealModalOpen(true);
  };

  const handleCreateDealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealContactTarget?.id) {
      setFeedback({ type: "error", message: "Please select a contact for this deal." });
      return;
    }
    if (!createDealForm.title.trim()) {
      setFeedback({ type: "error", message: "Please provide a deal title." });
      return;
    }
    const numAmount = parseFloat(createDealForm.amount);
    if (isNaN(numAmount) || numAmount < 0) {
      setFeedback({ type: "error", message: "Please enter a valid deal amount." });
      return;
    }

    setIsSubmittingNewDeal(true);
    setFeedback({ type: null, message: "" });
    try {
      const res = await fetch("/api/crm/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientAccountId: activeClientAccount.id,
          contactId: dealContactTarget.id,
          title: createDealForm.title.trim(),
          amount: numAmount,
          stage: createDealForm.stage,
          status: createDealForm.status,
          expectedCloseAt: createDealForm.expectedCloseAt || undefined,
          notes: createDealForm.notes.trim() || undefined,
          closeOutcome: createDealForm.status === "CLOSED_WON" ? createDealForm.closeOutcome : undefined,
          recommendedNextAction:
            createDealForm.status === "CLOSED_WON" ? createDealForm.recommendedNextAction : undefined,
          ...(createDealProducts.length > 0
            ? {
                products: createDealProducts.map((line) => ({
                  productId: line.productId,
                  quantity: line.quantity,
                  unitPrice: Number(line.unitPrice),
                })),
              }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to create deal");
      }

      setFeedback({
        type: createDealForm.status === "CLOSED_WON" && data.handoff?.status !== "SYNCED" ? "error" : "success",
        message: createDealForm.status === "CLOSED_WON"
          ? data.handoff?.status === "SYNCED"
            ? `Deal "${createDealForm.title}" closed and synchronized with the client CRM.`
            : `Deal "${createDealForm.title}" saved as Closed Won. ${data.handoff?.lastError || "Client CRM handoff is pending."}`
          : `Deal "${createDealForm.title}" saved for ${dealContactTarget.name}.`,
      });

      setIsCreateDealModalOpen(false);
      if (createDealForm.status === "CLOSED_WON") {
        setActiveTab("HANDOFFS");
      } else {
        setActiveTab("DEAL");
      }
      await fetchRecords();
      await fetchClientContacts();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Error creating deal";
      setFeedback({ type: "error", message: errMsg });
    } finally {
      setIsSubmittingNewDeal(false);
    }
  };

  const openEditor = (record: ClientCrmRecordSummary) => {
    setEditingRecord(record);
    setEditFormData({
      name: record.name || "",
      email: record.email || "",
      phone: record.phone || "",
      companyName: record.companyName || "",
      status: record.status || "",
      stage: record.stage || "",
      amount: record.amount || "",
      details: record.details || "",
    });
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setIsSaving(true);
    setFeedback({ type: null, message: "" });
    try {
      const res = await fetch(`/api/client-crm/records/${editingRecord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Failed to save record");
      }
      setFeedback({
        type: data.outboundStatus === "FAILED" ? "error" : "success",
        message: data.outboundStatus === "COMPLETED"
          ? "Record saved and synchronized with the client CRM."
          : data.outboundStatus === "FAILED"
          ? "Record saved locally. The client CRM update failed; your edit was retained."
          : data.outboundStatus === "NOT_CONNECTED"
          ? "Record saved locally. Reconnect the client CRM to synchronize changes."
          : data.outboundStatus === "UNSUPPORTED"
          ? "Record saved locally. CRM updates are unavailable for this record type."
          : "Record saved locally. It is not linked to a verified client CRM record.",
      });
      setEditingRecord(null);
      await fetchRecords();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Save error";
      setFeedback({ type: "error", message: errMsg });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredRecords = records.filter((r) => {
    if (r.clientAccountId !== activeClientAccount.id) return false;
    if (r.recordType !== activeTab) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.email && r.email.toLowerCase().includes(q)) ||
      (r.phone && r.phone.toLowerCase().includes(q)) ||
      (r.companyName && r.companyName.toLowerCase().includes(q)) ||
      (r.externalId && r.externalId.toLowerCase().includes(q)) ||
      (r.details && r.details.toLowerCase().includes(q)) ||
      (r.status && r.status.toLowerCase().includes(q)) ||
      (r.stage && r.stage.toLowerCase().includes(q))
    );
  });

  const filteredHandoffs = handoffs.filter((h) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (h.dealName && h.dealName.toLowerCase().includes(q)) ||
      (h.agencyDeal?.title && h.agencyDeal.title.toLowerCase().includes(q)) ||
      (h.closeOutcome && h.closeOutcome.toLowerCase().includes(q)) ||
      (h.recommendedNextAction && h.recommendedNextAction.toLowerCase().includes(q)) ||
      (h.notes && h.notes.toLowerCase().includes(q)) ||
      (h.agent?.name && h.agent.name.toLowerCase().includes(q)) ||
      (h.clientCrmRecordId && h.clientCrmRecordId.toLowerCase().includes(q)) ||
      (h.status && h.status.toLowerCase().includes(q))
    );
  });

  const providerDisplayName = "Zoho CRM";

  return (
    <div className="space-y-6 text-slate-900 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F4F6] text-[#4B5162]">
              <Briefcase className="h-3.5 w-3.5" />
            </span>
            <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#0D0E11]">
              Client CRM Operations
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab !== "CONTACT" && <button
            onClick={handleSyncClientCrm}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
            title={`Sync records with ${providerDisplayName} for this client`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isSyncing ? "animate-spin" : ""
              }`}
            />
            <span>{isSyncing ? `Syncing ${providerDisplayName}…` : `Sync ${providerDisplayName}`}</span>
          </button>}
          <button
            onClick={() => void fetchRecords()}
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#606673]" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback.type && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium transition-all ${
            feedback.type === "success"
              ? "border-[#E5E7EB] bg-[#F9FAFB] text-[#0D0E11]"
              : "border-rose-200 bg-[#F9FAFB] text-rose-700"
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#606673]" />
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback({ type: null, message: "" })}
            className="p-1 text-[#6E7485] hover:text-[#0D0E11] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Architectural Banner */}
      <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F7F8F9] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#4B5162]">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <p className="text-[13px] font-semibold text-[#0D0E11]">
            Matched Contacts
          </p>
        </div>
      </div>

      {/* Navigation Tabs and Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
        <div className="inline-flex flex-wrap items-center rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-0.5">
          {[
            { id: "CONTACT", label: "Contacts", icon: Users },
            { id: "DEAL", label: "Deals", icon: DollarSign },
            { id: "NOTE", label: "Notes", icon: FileText },
            { id: "HANDOFFS", label: "Deal Handoffs", icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as TabType);
                  setSearchQuery("");
                }}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all cursor-pointer ${
                  isActive
                    ? "bg-white text-[#0D0E11] ring-1 ring-[#E5E7EB]"
                    : "text-[#606673] hover:text-[#0D0E11]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {activeTab === "DEAL" && (
            <button
              type="button"
              onClick={openCreateDealGeneral}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
              title="Create a new deal for this client account"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create deal</span>
            </button>
          )}

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#868C98]" />
            <input
              type="text"
              placeholder={`Search ${activeTab.toLowerCase()}…`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-[6px] border border-[#D1D5DB] bg-white pl-8 pr-3 py-1.5 text-[12.5px] text-[#0D0E11] placeholder:text-[#9CA3AF] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 p-12 text-center text-xs text-[#606673]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#4B5162]" />
          {activeTab === "CONTACT" ? "Loading matching Unified Lead Directory contacts…" : `Loading records for ${activeClientAccount.name}…`}
        </div>
      ) : activeTab === "HANDOFFS" ? (
        // Deal Handoffs View
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8F9] p-4">
            <div>
              <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-[#0D0E11]">
                <Sparkles className="h-4 w-4 text-[#4B5162]" />
                <span>{providerDisplayName} Deal Handoff Pipeline</span>
              </h3>
              <p className="mt-0.5 text-[12px] text-[#606673]">
                Close agency sales deals and automatically dispatch the deal, customer contact, and closing notes into {activeClientAccount.name}&apos;s {providerDisplayName}.
              </p>
            </div>
            <button
              type="button"
              onClick={openGeneralHandoff}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Close & Handoff Deal</span>
            </button>
          </div>

          {filteredHandoffs.length === 0 ? (
            <MultiCrmCard className="p-8 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-slate-500 mx-auto opacity-50" />
              <div>
                <p className="text-sm font-semibold text-slate-900">No Deal Handoffs Found</p>
                <p className="text-xs text-slate-500 font-sans mt-1">
                  When an Agency Deal is set to CLOSED_WON for {activeClientAccount.name}, it will appear here and sync to {providerDisplayName}.
                </p>
              </div>
              <button
                type="button"
                onClick={openGeneralHandoff}
                className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Close & Handoff Deal</span>
              </button>
            </MultiCrmCard>
          ) : (
            <div className="space-y-3">
              {filteredHandoffs.map((handoff) => {
                const dotColor =
                  handoff.status === "SYNCED"
                    ? "bg-[#10B981]"
                    : handoff.status === "FAILED"
                    ? "bg-[#E11D48]"
                    : handoff.status === "SYNCING"
                    ? "bg-[#525866]"
                    : "bg-[#D97706]";

                return (
                  <MultiCrmCard key={handoff.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#606673]">Handoff #{handoff.id.slice(0, 8)}</span>
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[11px] font-medium text-[#374151]">
                          <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                          {handoff.status}
                        </span>
                        <span className="text-[11px] text-[#606673]">
                          Provider: {handoff.clientCrmProvider}
                        </span>
                        {handoff.clientCrmRecordId && (
                          <span className="font-mono text-[11px] text-[#4B5162]">
                            Ext ID: #{handoff.clientCrmRecordId}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {handoff.status === "FAILED" && (
                          <button
                            onClick={() => handleRetryHandoff(handoff.id)}
                            disabled={retryingHandoffId === handoff.id}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] disabled:opacity-45 cursor-pointer"
                          >
                            <RefreshCw className={`h-3 w-3 ${retryingHandoffId === handoff.id ? "animate-spin" : ""}`} />
                            Retry handoff
                          </button>
                        )}
                        <span className="font-mono text-[11px] tabular-nums text-[#606673]">
                          {new Date(handoff.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-sans">
                      <div>
                        <span className="block text-[11px] text-[#606673]">Agency Deal Title</span>
                        <span className="font-semibold text-[#0D0E11]">
                          {handoff.dealName || handoff.agencyDeal?.title || "Untitled Deal"}
                        </span>
                        {handoff.dealAmountCents != null && (
                          <span className="block font-mono text-[11.5px] font-medium tabular-nums text-[#4B5162]">
                            ${(handoff.dealAmountCents / 100).toFixed(2)} {handoff.currency || "USD"}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#606673]">Outcome & Next Action</span>
                        <span className="block text-[#0D0E11]">
                          {handoff.closeOutcome || "Client Won"}
                        </span>
                        {handoff.recommendedNextAction && (
                          <span className="block text-[11px] text-[#606673]">
                            Action: {handoff.recommendedNextAction}
                          </span>
                        )}
                        {handoff.agent?.name && (
                          <span className="block text-[11px] text-[#606673]">
                            Agent: {handoff.agent.name}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-500 text-[10px] block">Sync Status:</span>
                        <span className="text-slate-900 text-[11px] block">
                          {handoff.lastSuccessfulSyncAt
                            ? `Synced: ${new Date(handoff.lastSuccessfulSyncAt).toLocaleTimeString()}`
                            : handoff.lastAttemptedAt
                            ? `Attempted: ${new Date(handoff.lastAttemptedAt).toLocaleTimeString()}`
                            : "Pending Dispatch"}
                        </span>
                        {handoff.lastError && (
                          <span className="text-rose-700 text-[10px] block font-sans">
                            Error: {handoff.lastError}
                          </span>
                        )}
                      </div>
                    </div>
                  </MultiCrmCard>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        // Standard Records List (CONTACT, DEAL, NOTE)
        filteredRecords.length === 0 ? (
          <MultiCrmCard className="p-8 text-center space-y-3">
            <Briefcase className="w-8 h-8 text-slate-500 mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold text-slate-900">
              No {activeTab.toLowerCase()} records found for {activeClientAccount.name}
            </p>
            <p className="text-xs text-slate-500 font-sans mt-1">
              {activeTab === "CONTACT" ? (searchQuery.trim() ? "No matching contacts for this search. Clear the search to see all company matches." : `No Unified Lead Directory contacts match ${activeClientAccount.name}'s company or brand name yet. Add or update contacts in the directory, then refresh here.`) : activeTab === "DEAL"
                ? "Create a deal directly for one of this client's contacts or wait for inbound sync."
                : `Click "Sync Client CRM" to import records from ${providerDisplayName} or wait for deal handoffs.`}
            </p>
            {activeTab === "DEAL" && (
              <button
                type="button"
                onClick={openCreateDealGeneral}
                className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create first deal</span>
              </button>
            )}
          </MultiCrmCard>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredRecords.map((record) => {
              const contactDeals =
                record.recordType === "CONTACT" && Array.isArray(record.customFields?.deals)
                  ? (record.customFields.deals as { id: string; title: string; amount?: string; status?: string; stage?: string }[])
                  : [];

              return (
                <div
                  key={record.id}
                  className="rounded-lg border border-slate-200 bg-white px-5 py-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-sans font-bold text-slate-900">
                          {record.recordType === "CONTACT"
                            ? record.name || record.email || "Unnamed Contact"
                            : record.recordType === "DEAL"
                            ? record.name || "Untitled Deal"
                            : record.name || "Untitled Note"}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-sans bg-slate-100 text-slate-600 border border-slate-200">
                          {record.provider || "ZOHO"}
                        </span>
                        {record.customFields?.source === "LOCAL_AGENCY_DEAL" && <span className="text-[10px] text-slate-500">Agency deal · Local record</span>}
                      </div>

                      <div className="flex items-center gap-4 text-xs font-sans text-slate-500 flex-wrap">
                        {record.recordType === "CONTACT" && (
                          <>
                            {record.email && <span>Email: {record.email}</span>}
                            {record.phone && <span>Phone: {record.phone}</span>}
                            {record.companyName && <span>Company: {record.companyName}</span>}
                            {record.status && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-50 text-emerald-800 border border-slate-200 text-[10px]">
                                {record.status}
                              </span>
                            )}
                          </>
                        )}
                        {record.recordType === "DEAL" && (
                          <>
                            {record.amount && <span>Amount: ${record.amount}</span>}
                            {record.stage && <span>Stage: {record.stage}</span>}
                            {record.status && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-50 text-emerald-800 border border-slate-200 text-[10px]">
                                {record.status}
                              </span>
                            )}
                            {record.customFields?.contactName && (
                              <span className="text-[10px] font-sans text-slate-500">
                                Contact: {String(record.customFields.contactName)}
                              </span>
                            )}
                          </>
                        )}
                        {record.recordType === "NOTE" && (
                          <span className="truncate max-w-md">{record.details || "No details"}</span>
                        )}
                        <span>Updated: {new Date(record.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {record.recordType === "CONTACT" && (
                        <button
                          type="button"
                          onClick={() => openCreateDealForContact(record)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-sans text-slate-800 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer font-semibold"
                          title={`Create a new deal for ${record.name || record.email || "this contact"}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create Deal</span>
                        </button>
                      )}

                      {!(record.recordType === "CONTACT" && record.customFields?.source === "UNIFIED_DIRECTORY") && <button
                        onClick={() => openEditor(record)}
                        className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-sans text-slate-900 hover:text-emerald-800 hover:border-emerald-500/50 transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3 text-slate-400" />
                        <span>Edit & Sync</span>
                      </button>}

                      {record.recordType === "DEAL" && (
                        record.status !== "Won" ? (
                          <button
                            type="button"
                            onClick={() => openHandoffForDeal(record)}
                            className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
                            title={`Mark deal as Closed Won and hand off to ${providerDisplayName}`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Close & Handoff to {providerDisplayName}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab("HANDOFFS");
                              setSearchQuery(record.name || "");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                            title="View deal handoff details in Deal Handoffs tab"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                            <span>Won · View handoff</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Associated Deals for Contact */}
                  {record.recordType === "CONTACT" && (
                    <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-sans text-slate-500 flex items-center gap-1">
                          <DollarSign className="w-3 h-3 text-slate-400" /> Associated Deals:
                        </span>
                        {contactDeals.length === 0 ? (
                          <span className="text-[11px] font-sans text-slate-500 italic">
                            No deals linked yet
                          </span>
                        ) : (
                          contactDeals.map((deal) => (
                            <div
                              key={deal.id}
                              className="flex items-center gap-2 py-1 text-xs font-sans flex-wrap"
                            >
                              <span className="font-semibold text-slate-900">{deal.title}</span>
                              <span className="text-slate-700 font-semibold tabular-nums">${deal.amount}</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded border ${
                                  deal.status === "CLOSED_WON"
                                    ? "bg-slate-100 text-slate-700 border-slate-200"
                                    : "bg-slate-50 text-slate-600 border-slate-200"
                                }`}
                              >
                                {deal.status === "CLOSED_WON" ? "Won" : deal.status || "Open"}
                              </span>
                              {deal.status !== "CLOSED_WON" && (
                                <button
                                  type="button"
                                  onClick={() => openHandoffForContactDeal(deal, record.name)}
                                  className="ml-1 px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
                                  title={`Close and hand off ${deal.title} to ${providerDisplayName}`}
                                >
                                  <Sparkles className="w-2.5 h-2.5 text-slate-500" />
                                  <span>Close & Handoff to {providerDisplayName}</span>
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Edit Record Modal */}
      {editingRecord && (
        <div className="dashboard-overlay flex items-center justify-center p-4">
          <div className="w-full max-w-lg space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="h-4 w-4 text-[#4B5162]" />
                <h3 className="text-[14px] font-semibold text-[#0D0E11]">
                  Edit {editingRecord.recordType} in {providerDisplayName}
                </h3>
              </div>
              <button
                onClick={() => setEditingRecord(null)}
                className="rounded-md p-1 text-[#606673] hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRecord} className="space-y-4">
              <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-2.5 text-[12px] text-[#4B5162]">
                <Users className="h-3.5 w-3.5 shrink-0 text-[#606673]" />
                <span>
                  Edits save directly to this Client&apos;s CRM and keep the agency Unified Lead Directory synchronized.
                </span>
              </div>

              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {/* Name Field */}
                <div className="space-y-1">
                  <label className="text-[11px] font-sans text-slate-500 capitalize">
                    {editingRecord.recordType === "CONTACT"
                      ? "Full Name"
                      : editingRecord.recordType === "DEAL"
                      ? "Deal Title"
                      : "Note Subject / Title"}
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.name}
                    onChange={(e) =>
                      setEditFormData((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                {/* Contact specific fields */}
                {editingRecord.recordType === "CONTACT" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Email</label>
                      <input
                        type="email"
                        value={editFormData.email}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, email: e.target.value }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Phone</label>
                      <input
                        type="text"
                        value={editFormData.phone}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, phone: e.target.value }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Company Name</label>
                      <input
                        type="text"
                        value={editFormData.companyName}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, companyName: e.target.value }))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Status</label>
                      <input
                        type="text"
                        value={editFormData.status}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, status: e.target.value }))
                        }
                        placeholder="e.g. Active Customer, Lead"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                  </>
                )}

                {/* Deal specific fields */}
                {editingRecord.recordType === "DEAL" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Amount ($)</label>
                      <input
                        type="text"
                        value={editFormData.amount}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, amount: e.target.value }))
                        }
                        placeholder="15000.00"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Stage</label>
                      <input
                        type="text"
                        value={editFormData.stage}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, stage: e.target.value }))
                        }
                        placeholder="e.g. Onboarding, Closed Won"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-sans text-slate-500">Status</label>
                      <input
                        type="text"
                        value={editFormData.status}
                        onChange={(e) =>
                          setEditFormData((prev) => ({ ...prev, status: e.target.value }))
                        }
                        placeholder="Won, Lost, Open"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                  </>
                )}

                {/* Note specific fields */}
                {editingRecord.recordType === "NOTE" && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-sans text-slate-500">Content / Details</label>
                    <textarea
                      rows={4}
                      value={editFormData.details}
                      onChange={(e) =>
                        setEditFormData((prev) => ({ ...prev, details: e.target.value }))
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] pt-3">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="rounded-[7px] border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
                >
                  {isSaving ? `Pushing to ${providerDisplayName}…` : `Save & sync ${providerDisplayName}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Close & Handoff to Zoho Modal */}
      {isHandoffModalOpen && (
        <div className="dashboard-overlay flex items-center justify-center p-4">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex shrink-0 items-start justify-between border-b border-[#E5E7EB] px-6 py-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#4B5162]" />
                  <h3 className="text-[15px] font-semibold text-[#0D0E11]">
                    Close Deal & Handoff to {providerDisplayName}
                  </h3>
                  <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[11px] font-medium text-[#4B5162]">
                    {providerDisplayName}
                  </span>
                </div>
                <p className="text-[12px] text-[#606673]">
                  Client: <span className="font-semibold text-[#0D0E11]">{activeClientAccount.name}</span> · Dispatches winning deal, customer details, and notes into client CRM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsHandoffModalOpen(false);
                  setHandoffModalDeal(null);
                }}
                className="rounded-md p-1 text-[#606673] hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitHandoff} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {/* Target Deal Selection / Display */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-sans text-slate-500 uppercase tracking-wider block">
                  Target Agency Deal
                </label>
                {availableDeals.length > 1 ? (
                  <select
                    value={selectedAgencyDealId}
                    onChange={(e) => {
                      const dealId = e.target.value;
                      setSelectedAgencyDealId(dealId);
                      const found = availableDeals.find((d) => d.id === dealId);
                      if (found) setHandoffModalDeal(found);
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/60"
                  >
                    {availableDeals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} — ${d.amount} {d.contactName ? `(${d.contactName})` : ""} {d.status ? `[${d.status}]` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-sans">
                    <div>
                      <span className="font-bold text-slate-900 block">{handoffModalDeal?.title || "Selected Deal"}</span>
                      {handoffModalDeal?.contactName && (
                        <span className="text-[10px] text-slate-500">Contact: {handoffModalDeal.contactName}</span>
                      )}
                    </div>
                    <span className="text-emerald-800 font-semibold text-sm">${handoffModalDeal?.amount || "0.00"}</span>
                  </div>
                )}
              </div>

              {/* Deal Status Selection */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  Deal Status
                </label>
                <select
                  value={handoffForm.status}
                  onChange={(e) => setHandoffForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-full bg-slate-50 border border-emerald-500/40 rounded-xl px-3 py-2 text-xs font-sans text-emerald-300 focus:outline-none focus:border-blue-600"
                >
                  <option value="CLOSED_WON">Closed Won (Win & Trigger {providerDisplayName} Handoff)</option>
                </select>
                <p className="text-[10px] text-slate-500 font-sans">
                  Marks the agency sales pipeline deal as won and dispatches full handoff payload.
                </p>
              </div>

              {/* Close Outcome */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  Close Outcome
                </label>
                <input
                  type="text"
                  required
                  value={handoffForm.closeOutcome}
                  onChange={(e) => setHandoffForm((prev) => ({ ...prev, closeOutcome: e.target.value }))}
                  placeholder='e.g., "Client accepted enterprise proposal"'
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                />
                <p className="text-[10px] text-slate-500 font-sans">
                  Summary agreement or reason the client signed.
                </p>
              </div>

              {/* What Should The Client Do Next */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  What Should The Client Do Next?
                </label>
                <input
                  type="text"
                  required
                  value={handoffForm.recommendedNextAction}
                  onChange={(e) => setHandoffForm((prev) => ({ ...prev, recommendedNextAction: e.target.value }))}
                  placeholder='e.g., "Schedule onboarding kick-off call for Tuesday"'
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                />
                <p className="text-[10px] text-slate-500 font-sans">
                  Actionable next steps recommended for the client team.
                </p>
              </div>

              {/* Handoff Notes & Special Instructions */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  Handoff Notes & Special Instructions
                </label>
                <textarea
                  rows={3}
                  value={handoffForm.notes}
                  onChange={(e) => setHandoffForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder='e.g., "Client preferred WhatsApp contact; requested invoice sent to accounting@company.com"'
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                />
                <p className="text-[10px] text-slate-500 font-sans">
                  Attached automatically as a Note in {providerDisplayName} under the created Deal.
                </p>
              </div>

              {/* Zoho CRM Handoff Callout Box */}
              <div className="space-y-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-3 text-[11.5px] text-[#4B5162]">
                <div className="flex items-center gap-1.5 font-semibold text-[#0D0E11]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#606673]" />
                  <span>{providerDisplayName} handoff contents</span>
                </div>
                <p className="pl-5 text-[11px] leading-relaxed text-[#606673]">
                  Creates/Updates Deal in {providerDisplayName} (Stage: Closed Won), associates Contact profile, and attaches Note titled &quot;Deal Handoff: {handoffModalDeal?.title || "Deal"}&quot;.
                </p>
              </div>

              </div>

              {/* Footer Actions */}
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E5E7EB] bg-white px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsHandoffModalOpen(false);
                    setHandoffModalDeal(null);
                  }}
                  className="rounded-[7px] border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingHandoff || !selectedAgencyDealId}
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-4 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
                >
                  {isSubmittingHandoff ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Dispatching to {providerDisplayName}...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Close & Handoff to {providerDisplayName}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Deal Modal */}
      {isCreateDealModalOpen && (
        <div className="dashboard-overlay flex items-center justify-center p-4">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex shrink-0 items-start justify-between border-b border-[#E5E7EB] px-6 py-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-[#4B5162]" />
                  <h3 className="text-[15px] font-semibold text-[#0D0E11]">
                    Create new deal
                  </h3>
                  <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[11px] font-medium text-[#4B5162]">
                    {providerDisplayName}
                  </span>
                </div>
                <p className="text-[12px] text-[#606673]">
                  Client Account: <span className="font-semibold text-[#0D0E11]">{activeClientAccount.name}</span> · Create and assign directly to a contact in this account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreateDealModalOpen(false);
                  setDealContactTarget(null);
                }}
                className="rounded-md p-1 text-[#606673] hover:bg-[#F2F4F7] hover:text-[#0D0E11] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDealSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {/* Target Contact Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-sans text-slate-500 uppercase tracking-wider block">
                  Assign To Contact *
                </label>
                {applicableClientContacts.length > 0 ? (
                  <select
                    value={dealContactTarget?.id || ""}
                    onChange={(e) => {
                      const found = applicableClientContacts.find((c) => c.id === e.target.value);
                      if (found) {
                        setDealContactTarget(found);
                        if (!createDealForm.title || createDealForm.title.includes(" - ")) {
                          setCreateDealForm((prev) => ({
                            ...prev,
                            title: `${found.name} - Expansion Deal`,
                          }));
                        }
                      }
                    }}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/60"
                  >
                    {dealContactTarget && !applicableClientContacts.some((c) => c.id === dealContactTarget.id) && (
                      <option value={dealContactTarget.id}>
                        {dealContactTarget.name} {dealContactTarget.companyName ? `(${dealContactTarget.companyName})` : ""}
                      </option>
                    )}
                    {applicableClientContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.companyName ? `(${c.companyName})` : ""} {c.email ? `<${c.email}>` : ""}
                      </option>
                    ))}
                  </select>
                ) : dealContactTarget ? (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-sans text-slate-900">
                    <span className="font-bold">{dealContactTarget.name}</span>
                    {dealContactTarget.companyName && (
                      <span className="text-slate-500 ml-2">({dealContactTarget.companyName})</span>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-3 text-xs text-[#4B5162]">
                    No contacts found for {activeClientAccount.name}. Please ensure contacts matching this client exist before creating a deal.
                  </div>
                )}
              </div>

              {/* Deal Title */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  Deal Title *
                </label>
                <input
                  type="text"
                  required
                  value={createDealForm.title}
                  onChange={(e) => setCreateDealForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder='e.g., "Enterprise Platform Modernization"'
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {/* Products Selector */}
              <DealProductSelector
                catalog={clientProducts}
                lines={createDealProducts}
                onChange={(nextLines) => {
                  setCreateDealProducts(nextLines);
                  if (nextLines.length > 0) {
                    const totals = computeProductLinesTotals(clientProducts, nextLines);
                    setCreateDealForm((prev) => ({ ...prev, amount: totals.totalAmount.toFixed(2) }));
                  }
                }}
              />

              {/* Amount and Stage Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Amount */}
                <div className="space-y-1">
                  <label className="text-[11px] font-sans text-slate-500 block">
                    Amount ($ USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={createDealForm.amount}
                    onChange={(e) => setCreateDealForm((prev) => ({ ...prev, amount: e.target.value }))}
                    placeholder="10000.00"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                {/* Pipeline Stage / Status */}
                <div className="space-y-1">
                  <label className="text-[11px] font-sans text-slate-500 block">
                    Pipeline Stage & Status
                  </label>
                  <select
                    value={`${createDealForm.status}::${createDealForm.stage}`}
                    onChange={(e) => {
                      const [status, stage] = e.target.value.split("::");
                      setCreateDealForm((prev) => ({ ...prev, status, stage }));
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="OPEN::Initial Contact">Initial Contact (Open)</option>
                    <option value="OPEN::Needs Analysis">Needs Analysis (Open)</option>
                    <option value="OPEN::Proposal / Quote">Proposal / Quote (Open)</option>
                    <option value="OPEN::Negotiation">Negotiation (Open)</option>
                    <option value="CLOSED_WON::Closed Won">Closed Won (Triggers {providerDisplayName} Handoff)</option>
                    <option value="CLOSED_LOST::Closed Lost">Closed Lost</option>
                  </select>
                </div>
              </div>

              {/* Expected Close Date */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  Expected Close Date (Optional)
                </label>
                <input
                  type="date"
                  value={createDealForm.expectedCloseAt}
                  onChange={(e) => setCreateDealForm((prev) => ({ ...prev, expectedCloseAt: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {/* Deal Notes */}
              <div className="space-y-1">
                <label className="text-[11px] font-sans text-slate-500 block">
                  Deal Notes & Requirements
                </label>
                <textarea
                  rows={2}
                  value={createDealForm.notes}
                  onChange={(e) => setCreateDealForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Client requirements, payment terms, or sales context..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {/* If Closed Won: show Handoff Details */}
              {createDealForm.status === "CLOSED_WON" && (
                <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-3.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[#4B5162]" />
                    <span className="text-[12.5px] font-semibold text-[#0D0E11]">
                      Automatic {providerDisplayName} handoff configuration
                    </span>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-sans text-slate-500 block">
                      Close Outcome
                    </label>
                    <input
                      type="text"
                      required
                      value={createDealForm.closeOutcome}
                      onChange={(e) => setCreateDealForm((prev) => ({ ...prev, closeOutcome: e.target.value }))}
                      placeholder='e.g., "Client accepted enterprise proposal"'
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-sans text-slate-500 block">
                      What Should The Client Do Next?
                    </label>
                    <input
                      type="text"
                      required
                      value={createDealForm.recommendedNextAction}
                      onChange={(e) => setCreateDealForm((prev) => ({ ...prev, recommendedNextAction: e.target.value }))}
                      placeholder='e.g., "Schedule onboarding kick-off call for Tuesday"'
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-sans text-slate-900 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                  <p className="text-[10px] font-sans text-emerald-800/80">
                    • Creates winning Deal in {providerDisplayName} with Stage: Closed Won
                    <br />
                    • Connects Contact & creates attached Handoff Note
                  </p>
                </div>
              )}

              </div>

              {/* Footer Actions */}
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E5E7EB] bg-white px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateDealModalOpen(false);
                    setDealContactTarget(null);
                  }}
                  className="rounded-[7px] border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingNewDeal || !dealContactTarget?.id}
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-4 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
                >
                  {isSubmittingNewDeal ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Deal...</span>
                    </>
                  ) : createDealForm.status === "CLOSED_WON" ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Close & Handoff to {providerDisplayName}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Deal</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
