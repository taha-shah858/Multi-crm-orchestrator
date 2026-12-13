"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Users, Search, Sparkles, Phone, ExternalLink, Building2, Download, Plus, ArrowLeft, Send, Edit3, X, Database, DollarSign, ShieldCheck, RefreshCw, Check, Copy, Mail, Pencil } from "lucide-react";
import { MultiCrmCard, MultiCrmTag } from "@/components/ui/MultiCrmCard";
import {
  DealProductSelector,
  computeProductLinesTotals,
  type CatalogProductOption,
  type SelectedDealProductLine,
} from "@/components/deals/DealProductSelector";
import { Kbd, StatusBadge, TableSkeleton, TemperatureBadge } from "@/components/ui/DesignSystem";
import { useClientAccount } from "@/context/ClientAccountContext";
import { loadAgencyDirectory } from "@/lib/leads/load-directory";
import { useAutoSync } from "@/lib/sync/use-auto-sync";
import { useKeyboardList } from "@/lib/ui/use-keyboard-list";

// Comprehensive Lead Data Structure
interface Lead {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  mobile: string;
  leadSource: string;
  crmSource: "HubSpot" | "Mock CRM" | "Zoho" | "Legacy CRM";
  pulledFrom: string;
  pulledAt: string; // e.g. "2026-08-11 09:30 AM"
  syncStatus: "Synced" | "Pending" | "Conflict";
  leadOwner: string;
  status: string;
  rating: "Hot" | "Warm" | "Cold" | "Unrated";
  score: number | null;
  industry: string;
  annualRevenue: string;
  website: string;
  address: string;
  description: string;
  variant: "cyan" | "purple" | "magenta" | "neutral";
  firstName?: string;
  lastName?: string;
  isPersisted?: boolean;
  analysis?: PersistedLeadAnalysis;
  crmOwner?: PersistedContact["crmOwner"];
  companyDetails?: PersistedContact["companyDetails"];
  deals?: PersistedContact["deals"];
  recentActivities?: PersistedContact["recentActivities"];
}

interface PersistedContact {
  id: string;
  externalId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  sourceCrm: Lead["crmSource"] | "Salesforce" | "Pipedrive";
  createdAt: string;
  updatedAt: string;
  crmOwner: { id: string; displayName: string; email: string | null } | null;
  companyDetails: {
    id: string; name: string; domain: string | null; website: string | null; phone: string | null;
    industry: string | null; city: string | null; state: string | null; country: string | null; address: string | null;
  } | null;
  deals: Array<{
    id: string; title: string; valueCents: number; currency: string; status: "OPEN" | "CLOSED_WON" | "CLOSED_LOST";
    pipelineId: string | null; pipelineLabel: string | null; stageId: string | null; stageLabel: string | null; expectedCloseAt: string | null; closedAt: string | null;
    owner: { id: string; displayName: string; email: string | null } | null; company: { id: string; name: string } | null;
    dealProducts?: Array<{
      id: string;
      productId: string | null;
      productNameSnapshot: string;
      skuSnapshot: string | null;
      quantity: number;
      unitPriceCents: number;
      lineTotalCents: number;
      commissionRateSnapshot: number | null;
      expectedCommissionCents: number | null;
    }>;
  }>;
  recentActivities: Array<{ id: string; type: string; subject: string | null; body: string; occurredAt: string; source: string }>;
}

interface PersistedLeadAnalysis {
  id: string;
  contact: { id: string; firstName: string; lastName: string; company: string | null } | null;
  summary: string;
  budget: string | null;
  timeline: string | null;
  requirements: string | null;
  intent: string | null;
  objections: string | null;
  leadScore: number;
  temperature: "Hot" | "Warm" | "Cold" | string;
  dealProbability: number;
  isManualOverride: boolean;
  updatedAt: string;
}

type AssessmentForm = Pick<PersistedLeadAnalysis, "summary" | "budget" | "timeline" | "requirements" | "intent" | "objections" | "leadScore" | "temperature" | "dealProbability">;
type CompanyForm = { name: string; domain: string; website: string; phone: string; industry: string; city: string; state: string; country: string; address: string };
type DealForm = {
  id: string | null;
  title: string;
  amount: string;
  pipelineLabel: string;
  stageLabel: string;
  expectedCloseAt: string;
  status: "OPEN" | "CLOSED_WON" | "CLOSED_LOST";
  notes: string;
  closeOutcome: string;
  recommendedNextAction: string;
  products: SelectedDealProductLine[];
};

export default function LeadsPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCrm, setSelectedCrm] = useState("All");
  const [scoreFilter, setScoreFilter] = useState<number>(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [contactSyncFeedback, setContactSyncFeedback] = useState("");
  const [editContact, setEditContact] = useState({ firstName: "", lastName: "", email: "", phone: "", company: "" });
  const [companyForm, setCompanyForm] = useState<CompanyForm | null>(null);
  const [dealForm, setDealForm] = useState<DealForm | null>(null);
  const [clientProducts, setClientProducts] = useState<CatalogProductOption[]>([]);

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
  const [isSavingCrmEntity, setIsSavingCrmEntity] = useState(false);
  const [crmEntityFeedback, setCrmEntityFeedback] = useState("");
  const [crmRetryTarget, setCrmRetryTarget] = useState<{ type: "companies" | "deals"; id: string } | null>(null);
  const [showAssessmentModal, setShowAssessmentModal] = useState(false);
  const [isSavingAssessment, setIsSavingAssessment] = useState(false);
  const [, setAssessmentFeedback] = useState("");
  const [assessmentForm, setAssessmentForm] = useState<AssessmentForm | null>(null);
  const [inlineEdit, setInlineEdit] = useState<{
    leadId: string;
    field: "company" | "phone";
    value: string;
  } | null>(null);
  const [isSavingInline, setIsSavingInline] = useState(false);
  const [copiedLeadId, setCopiedLeadId] = useState<string | null>(null);

  // CRM Import POC State
  const [isImporting, setIsImporting] = useState(false);
  const [isLoadingContacts, setIsLoadingContacts] = useState(true);
  const contactRequestVersion = useRef(0);
  const [importFeedback, setImportFeedback] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  const mapPersistedContactToLead = useCallback((contact: PersistedContact, analysis?: PersistedLeadAnalysis): Lead => {
    const fullName = `${contact.firstName} ${contact.lastName}`.trim() || "Unnamed Contact";
    const displaySource = contact.sourceCrm === "Salesforce" || contact.sourceCrm === "Pipedrive" ? "Legacy CRM" : contact.sourceCrm;
    return {
      id: contact.id,
      name: fullName,
      firstName: contact.firstName,
      lastName: contact.lastName,
      isPersisted: true,
      analysis,
      crmOwner: contact.crmOwner,
      companyDetails: contact.companyDetails,
      deals: contact.deals,
      recentActivities: contact.recentActivities,
      title: "Contact",
      company: contact.company || "Independent",
      email: contact.email || "no-email@crm.invalid",
      phone: contact.phone || "N/A",
      mobile: "N/A",
      leadSource: `${displaySource} Sync Import`,
      crmSource: displaySource,
      pulledFrom: "Agency HubSpot sync",
      pulledAt: new Date(contact.updatedAt).toLocaleString(),
      syncStatus: "Synced",
      leadOwner: contact.crmOwner?.displayName ?? "Agency HubSpot Integration",
      status: contact.deals.some(deal => deal.status === "CLOSED_WON") ? "Closed Lead" : "Active Lead",
      rating: analysis?.temperature === "Hot" || analysis?.temperature === "Warm" || analysis?.temperature === "Cold" ? analysis.temperature : "Unrated",
      score: analysis?.leadScore ?? null,
      industry: contact.companyDetails?.industry || "General",
      annualRevenue: "N/A",
      website: contact.companyDetails?.website || (contact.companyDetails?.domain ? `https://${contact.companyDetails.domain}` : ""),
      address: [contact.companyDetails?.address, contact.companyDetails?.city, contact.companyDetails?.state, contact.companyDetails?.country].filter(Boolean).join(", ") || "Not provided",
      description: "Imported from Agency HubSpot",
      variant: "neutral",
    };
  }, []);

  const loadPersistedContacts = useCallback(async (resetPendingSync = false, clearSelection = true): Promise<boolean> => {
    if (!isClientAccountReady) return false;

    const requestVersion = ++contactRequestVersion.current;
    if (resetPendingSync) setIsImporting(false);
    setIsLoadingContacts(true);
    if (clearSelection) setSelectedLead(null);

    try {
      const directory = await loadAgencyDirectory<PersistedContact, PersistedLeadAnalysis>();

      if (requestVersion !== contactRequestVersion.current) return false;

      const latestAnalysisByContact = new Map<string, PersistedLeadAnalysis>();
      for (const analysis of directory.analyses) {
        if (analysis.contact && !latestAnalysisByContact.has(analysis.contact.id)) {
          latestAnalysisByContact.set(analysis.contact.id, analysis);
        }
      }
      const mappedLeads = directory.contacts.map((contact) => mapPersistedContactToLead(contact, latestAnalysisByContact.get(contact.id)));
      setLeads(mappedLeads);
      if (!clearSelection) {
        setSelectedLead((current) => (current ? mappedLeads.find((item) => item.id === current.id) ?? current : null));
      }
      if (directory.analysisWarning) setImportFeedback({ type: "error", message: directory.analysisWarning });
      return true;
    } catch (error) {
      if (requestVersion !== contactRequestVersion.current) return false;

      setImportFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Unable to load contacts for the agency sales pipeline.",
      });
      return false;
    } finally {
      if (requestVersion === contactRequestVersion.current) {
        setIsLoadingContacts(false);
      }
    }
  }, [isClientAccountReady, mapPersistedContactToLead]);

  useEffect(() => {
    // Agency data loads once the session is ready; client switching does not replace it.
    queueMicrotask(() => void loadPersistedContacts(false, false));
  }, [loadPersistedContacts]);

  useAutoSync({
    scope: "agency",
    enabled: isClientAccountReady,
    onSynced: async () => {
      await loadPersistedContacts(false, false);
    },
  });

  /**
   * Trigger backend import from HubSpot CRM and merge newly fetched contacts
   * while preventing duplicates based on the unique HubSpot Contact ID.
   */
  const handleManualAgencySync = async () => {
    setIsImporting(true);
    setImportFeedback({ type: null, message: "" });

    try {
      const res = await fetch("/api/contacts/import", { method: "POST" });
      const data = await res.json();

      if (!res.ok || !data.success) {
        const errorMessage =
          typeof data.error === "string" ? data.error : data.error?.message;
        throw new Error(errorMessage || "Failed to sync the agency HubSpot contacts.");
      }

      const contactsLoaded = await loadPersistedContacts();
      if (!contactsLoaded) {
        throw new Error("Sync completed, but the persisted contacts could not be reloaded.");
      }

      const created = data.sync?.recordsCreated ?? 0;
      const updated = data.sync?.recordsUpdated ?? 0;
      const partialError = data.sync?.runs?.find((run: { error?: string }) => run.error)?.error;
      setImportFeedback({
        type: partialError ? "error" : "success",
        message: partialError
          ? `Agency HubSpot sync completed with issues: ${partialError}`
          : `Agency HubSpot sync complete: ${data.count ?? 0} contacts read; ${created} records created, ${updated} updated.`,
      });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Unable to sync the agency HubSpot account.";
      setImportFeedback({
        type: "error",
        message: errMsg,
      });
    } finally {
      setIsImporting(false);
    }
  };

  const openContactEditor = () => {
    if (!selectedLead?.isPersisted) return;
    setContactSyncFeedback("");
    setEditContact({
      firstName: selectedLead.firstName || selectedLead.name.split(" ")[0] || "",
      lastName: selectedLead.lastName || selectedLead.name.split(" ").slice(1).join(" ") || "",
      email: selectedLead.email === "no-email@crm.invalid" ? "" : selectedLead.email,
      phone: selectedLead.phone === "N/A" ? "" : selectedLead.phone,
      company: selectedLead.company === "Independent" ? "" : selectedLead.company,
    });
    setShowEditModal(true);
  };

  const saveContactEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLead) return;
    setIsSavingContact(true);
    setContactSyncFeedback("");
    try {
      const response = await fetch(`/api/contacts/${selectedLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editContact),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Unable to save this contact.");
      }
      const outbound = data.outboundSync;
      setSelectedLead({
        ...selectedLead,
        name: `${editContact.firstName} ${editContact.lastName}`.trim(),
        firstName: editContact.firstName,
        lastName: editContact.lastName,
        email: editContact.email || "no-email@crm.invalid",
        phone: editContact.phone || "N/A",
        company: editContact.company || "Independent",
        pulledAt: new Date().toLocaleString(),
      });
      await loadPersistedContacts(false, false);
      setShowEditModal(false);
      setContactSyncFeedback(
        outbound.status === "COMPLETED"
          ? "Contact saved locally and updated in HubSpot."
          : outbound.status === "FAILED"
            ? `Contact saved locally. HubSpot update failed: ${outbound.error}`
            : "Contact saved locally. This contact has no connected HubSpot mapping.",
      );
    } catch (error) {
      setContactSyncFeedback(error instanceof Error ? error.message : "Unable to save this contact.");
    } finally {
      setIsSavingContact(false);
    }
  };

  const retryHubSpotContactSync = async () => {
    if (!selectedLead?.isPersisted) return;
    setIsSavingContact(true);
    try {
      const response = await fetch(`/api/contacts/${selectedLead.id}/sync`, { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error?.message || "Unable to retry HubSpot sync.");
      setContactSyncFeedback(
        data.outboundSync.status === "COMPLETED"
          ? "HubSpot update completed."
          : data.outboundSync.error || "HubSpot update is still unavailable; your local edit remains saved.",
      );
      await loadPersistedContacts(false, false);
    } catch (error) {
      setContactSyncFeedback(error instanceof Error ? error.message : "Unable to retry HubSpot sync.");
    } finally {
      setIsSavingContact(false);
    }
  };

  const openCompanyEditor = () => {
    const company = selectedLead?.companyDetails;
    if (!company) return;
    setCrmEntityFeedback(""); setCrmRetryTarget(null);
    setCompanyForm({ name: company.name, domain: company.domain || "", website: company.website || "", phone: company.phone || "", industry: company.industry || "", city: company.city || "", state: company.state || "", country: company.country || "", address: company.address || "" });
  };

  const saveCompany = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLead?.companyDetails || !companyForm) return;
    setIsSavingCrmEntity(true); setCrmEntityFeedback("");
    try {
      const response = await fetch(`/api/crm/companies/${selectedLead.companyDetails.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(companyForm) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error?.message || "Unable to save this company.");
      const companyDetails = { ...selectedLead.companyDetails, ...companyForm };
      setSelectedLead({ ...selectedLead, company: companyForm.name, companyDetails, industry: companyForm.industry || "General", website: companyForm.website || (companyForm.domain ? `https://${companyForm.domain}` : ""), address: [companyForm.address, companyForm.city, companyForm.state, companyForm.country].filter(Boolean).join(", ") });
      setCompanyForm(null);
      setCrmRetryTarget(data.outboundSync.status === "FAILED" ? { type: "companies", id: selectedLead.companyDetails.id } : null);
      setCrmEntityFeedback(data.outboundSync.status === "COMPLETED" ? "Company saved locally and updated in HubSpot." : data.outboundSync.status === "FAILED" ? `Company saved locally. ${data.outboundSync.error}` : "Company saved locally; no HubSpot mapping was available.");
      await loadPersistedContacts(false, false);
    } catch (error) { setCrmEntityFeedback(error instanceof Error ? error.message : "Unable to save this company."); }
    finally { setIsSavingCrmEntity(false); }
  };

  const openNewDealEditor = () => {
    if (!selectedLead) return;
    setCrmEntityFeedback("");
    setCrmRetryTarget(null);
    setDealForm({
      id: null,
      title:
        selectedLead.company && selectedLead.company !== "Independent"
          ? `${selectedLead.company} Deal`
          : `${selectedLead.name} Deal`,
      amount: "0",
      pipelineLabel: "Agency Pipeline",
      stageLabel: "Initial Contact",
      expectedCloseAt: "",
      status: "OPEN",
      notes: "",
      closeOutcome: "Client accepted proposal",
      recommendedNextAction: "Begin onboarding",
      products: [],
    });
  };

  const openDealEditor = (
    deal: NonNullable<Lead["deals"]>[number],
    initialStatus?: "OPEN" | "CLOSED_WON" | "CLOSED_LOST",
  ) => {
    setCrmEntityFeedback("");
    setCrmRetryTarget(null);
    setDealForm({
      id: deal.id,
      title: deal.title,
      amount: (deal.valueCents / 100).toFixed(2),
      pipelineLabel: deal.pipelineLabel || "Unassigned pipeline",
      stageLabel: deal.stageLabel || "Unassigned stage",
      expectedCloseAt: deal.expectedCloseAt
        ? new Date(deal.expectedCloseAt).toISOString().slice(0, 10)
        : "",
      status: initialStatus || deal.status || "OPEN",
      notes: (deal as { notes?: string }).notes || "",
      closeOutcome: "Client accepted proposal",
      recommendedNextAction: "Begin onboarding",
      products: (deal.dealProducts ?? [])
        .filter((item): item is typeof item & { productId: string } => Boolean(item.productId))
        .map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: (item.unitPriceCents / 100).toFixed(2),
        })),
    });
  };

  const saveDeal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLead || !dealForm) return;
    setIsSavingCrmEntity(true);
    setCrmEntityFeedback("");
    try {
      const isCreate = !dealForm.id;
      const payload = {
        title: dealForm.title,
        amount: Number(dealForm.amount),
        expectedCloseAt: dealForm.expectedCloseAt || null,
        status: dealForm.status,
        notes: dealForm.notes || null,
        closeOutcome: dealForm.closeOutcome || undefined,
        recommendedNextAction: dealForm.recommendedNextAction || undefined,
        ...(dealForm.products.length > 0
          ? {
              products: dealForm.products.map((line) => ({
                productId: line.productId,
                quantity: line.quantity,
                unitPrice: Number(line.unitPrice),
              })),
            }
          : !isCreate
          ? { products: [] }
          : {}),
        ...(isCreate ? { contactId: selectedLead.id } : {}),
      };
      const response = await fetch(
        isCreate ? "/api/crm/deals" : `/api/crm/deals/${dealForm.id}`,
        {
          method: isCreate ? "POST" : "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await response.json();
      if (!response.ok || !data.success)
        throw new Error(data.error?.message || "Unable to save this deal.");

      const savedDealId = isCreate ? data.deal?.id : dealForm.id;
      if (isCreate && data.deal) {
        const createdDeal: NonNullable<Lead["deals"]>[number] = {
          id: data.deal.id,
          title: data.deal.title,
          valueCents: data.deal.valueCents,
          currency: data.deal.currency || "USD",
          status: data.deal.status,
          pipelineId: data.deal.pipelineId ?? null,
          pipelineLabel: data.deal.pipelineLabel ?? null,
          stageId: data.deal.stageId ?? null,
          stageLabel: data.deal.stageLabel ?? null,
          expectedCloseAt: data.deal.expectedCloseAt ?? null,
          closedAt: data.deal.closedAt ?? null,
          owner: null,
          company: null,
          dealProducts: data.deal.dealProducts ?? [],
        };
        setSelectedLead({
          ...selectedLead,
          deals: [createdDeal, ...(selectedLead.deals ?? [])],
        });
      } else {
        setSelectedLead({
          ...selectedLead,
          deals: selectedLead.deals?.map((deal) =>
            deal.id === dealForm.id
              ? {
                  ...deal,
                  title: dealForm.title,
                  valueCents: Math.round(Number(dealForm.amount) * 100),
                  expectedCloseAt: dealForm.expectedCloseAt || null,
                  status: dealForm.status,
                }
              : deal
          ),
        });
      }
      setDealForm(null);
      setCrmRetryTarget(
        data.outboundSync?.status === "FAILED" && savedDealId
          ? { type: "deals", id: savedDealId }
          : null
      );

      const handoffInfo = data.handoff
        ? ` Deal Handoff created for ${data.handoff.clientCrmProvider} (Status: ${data.handoff.status}, Ext ID: #${data.handoff.clientCrmRecordId || "syncing"}).`
        : "";

      setCrmEntityFeedback(
        (data.outboundSync?.status === "COMPLETED"
          ? isCreate
            ? "Deal created in Client CRM and synced to HubSpot."
            : "Deal saved locally and updated in HubSpot."
          : data.outboundSync?.status === "FAILED"
          ? `Deal saved locally. ${data.outboundSync.error}`
          : isCreate
          ? "Deal created and added to Client CRM."
          : "Deal saved locally.") + handoffInfo
      );
      await loadPersistedContacts(false, false);
    } catch (error) {
      setCrmEntityFeedback(
        error instanceof Error ? error.message : "Unable to save this deal."
      );
    } finally {
      setIsSavingCrmEntity(false);
    }
  };

  const retrySalesEntitySync = async () => {
    if (!crmRetryTarget) return;
    setIsSavingCrmEntity(true);
    try {
      const response = await fetch(`/api/crm/${crmRetryTarget.type}/${crmRetryTarget.id}/sync`, { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error?.message || "Unable to retry HubSpot sync.");
      if (data.outboundSync.status !== "COMPLETED") throw new Error(data.outboundSync.error || "HubSpot is still unavailable; the local edit remains saved.");
      setCrmEntityFeedback("HubSpot update completed."); setCrmRetryTarget(null);
    } catch (error) { setCrmEntityFeedback(error instanceof Error ? error.message : "Unable to retry HubSpot sync."); }
    finally { setIsSavingCrmEntity(false); }
  };

  const openAssessmentEditor = () => {
    const analysis = selectedLead?.analysis;
    if (!analysis) return;
    setAssessmentFeedback("");
    setAssessmentForm({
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
    setShowAssessmentModal(true);
  };

  const saveAssessment = async (event: React.FormEvent) => {
    event.preventDefault();
    const analysis = selectedLead?.analysis;
    if (!analysis || !assessmentForm) return;
    setIsSavingAssessment(true);
    setAssessmentFeedback("");
    try {
      const response = await fetch(`/api/lead-analyses/${analysis.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assessmentForm),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error?.message || "Unable to save the AI assessment.");
      const updatedAnalysis = { ...analysis, ...data.analysis, contact: analysis.contact, isManualOverride: true } as PersistedLeadAnalysis;
      const rating = updatedAnalysis.temperature === "Hot" || updatedAnalysis.temperature === "Warm" || updatedAnalysis.temperature === "Cold" ? updatedAnalysis.temperature : "Unrated";
      setSelectedLead((lead) => lead ? { ...lead, analysis: updatedAnalysis, score: updatedAnalysis.leadScore, rating } : lead);
      setLeads((items) => items.map((lead) => lead.id === selectedLead.id ? { ...lead, analysis: updatedAnalysis, score: updatedAnalysis.leadScore, rating } : lead));
      setShowAssessmentModal(false);
      setAssessmentFeedback("AI assessment saved as a manual override. CRM contact fields were not changed.");
    } catch (error) {
      setAssessmentFeedback(error instanceof Error ? error.message : "Unable to save the AI assessment.");
    } finally {
      setIsSavingAssessment(false);
    }
  };

  // Expanded Create Lead State
  const [newLead, setNewLead] = useState({
    name: "",
    title: "",
    company: "",
    email: "",
    phone: "",
    mobile: "",
    leadSource: "Cold Call",
    crmSource: "HubSpot" as Lead["crmSource"],
    leadOwner: "Muhammad Kashif",
    status: "Attempted to Contact",
    rating: "Warm" as Lead["rating"],
    industry: "Technology",
    annualRevenue: "PKR 0.00",
    website: "http://",
    address: "",
    description: "",
  });

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.name) return;

    const variantMap: Record<Lead["crmSource"], Lead["variant"]> = {
      HubSpot: "neutral",
      "Mock CRM": "magenta",
      Zoho: "purple",
      "Legacy CRM": "magenta",
    };

    const created: Lead = {
      id: `LD-${Math.floor(9000 + Math.random() * 999)}`,
      name: newLead.name,
      title: newLead.title || "Key Prospect",
      company: newLead.company || "Independent",
      email: newLead.email || "noemail@crm.invalid",
      phone: newLead.phone || "N/A",
      mobile: newLead.mobile || "N/A",
      leadSource: newLead.leadSource,
      crmSource: newLead.crmSource,
      pulledFrom: `Direct Manual Entry (${newLead.crmSource})`,
      pulledAt: new Date().toLocaleString(),
      syncStatus: "Synced",
      leadOwner: newLead.leadOwner,
      status: newLead.status,
      rating: newLead.rating,
      score: Math.floor(60 + Math.random() * 35),
      industry: newLead.industry,
      annualRevenue: newLead.annualRevenue,
      website: newLead.website,
      address: newLead.address || "Unspecified Location",
      description: newLead.description || "Manually added unified record.",
      variant: variantMap[newLead.crmSource],
    };

    setLeads([created, ...leads]);
    setShowCreateModal(false);
    setNewLead({
      name: "",
      title: "",
      company: "",
      email: "",
      phone: "",
      mobile: "",
      leadSource: "Cold Call",
      crmSource: "HubSpot",
      leadOwner: "Muhammad Kashif",
      status: "Attempted to Contact",
      rating: "Warm",
      industry: "Technology",
      annualRevenue: "PKR 0.00",
      website: "http://",
      address: "",
      description: "",
    });
  };

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.email.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCrm =
      selectedCrm === "All" ||
      lead.crmSource.toLowerCase() === selectedCrm.toLowerCase();
    const matchesScore =
      scoreFilter === 0 || (lead.score !== null && lead.score >= scoreFilter);

    return matchesSearch && matchesCrm && matchesScore;
  });

  const commitInlineEdit = async (lead: Lead, field: "company" | "phone", rawValue: string) => {
    if (!lead.isPersisted || isSavingInline) {
      setInlineEdit(null);
      return;
    }
    const trimmed = rawValue.trim();
    const currentValue =
      field === "company"
        ? lead.company === "Independent"
          ? ""
          : lead.company
        : lead.phone === "N/A"
        ? ""
        : lead.phone;
    if (trimmed === currentValue) {
      setInlineEdit(null);
      return;
    }
    setIsSavingInline(true);
    try {
      const payload = {
        firstName: lead.firstName || lead.name.split(" ")[0] || "",
        lastName: lead.lastName || lead.name.split(" ").slice(1).join(" ") || "",
        email: ["no-email@crm.invalid", "noemail@crm.invalid"].includes(lead.email) ? "" : lead.email,
        phone: field === "phone" ? trimmed : lead.phone === "N/A" ? "" : lead.phone,
        company: field === "company" ? trimmed : lead.company === "Independent" ? "" : lead.company,
      };
      const response = await fetch(`/api/contacts/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error?.message || "Unable to save inline edit.");
      }
      setLeads((items) =>
        items.map((item) =>
          item.id === lead.id
            ? {
                ...item,
                company: field === "company" ? trimmed || "Independent" : item.company,
                phone: field === "phone" ? trimmed || "N/A" : item.phone,
                pulledAt: new Date().toLocaleString(),
              }
            : item,
        ),
      );
      setImportFeedback({
        type: "success",
        message:
          data.outboundSync?.status === "COMPLETED"
            ? `Updated ${lead.name}'s ${field} locally and in HubSpot.`
            : `Updated ${lead.name}'s ${field} locally.`,
      });
    } catch (error) {
      setImportFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Inline update failed.",
      });
    } finally {
      setIsSavingInline(false);
      setInlineEdit(null);
    }
  };

  const copyLeadEmail = (lead: Lead) => {
    if (!lead.email || ["no-email@crm.invalid", "noemail@crm.invalid"].includes(lead.email)) return;
    void navigator.clipboard.writeText(lead.email).then(() => {
      setCopiedLeadId(lead.id);
      setTimeout(() => setCopiedLeadId((cur) => (cur === lead.id ? null : cur)), 1500);
    });
  };

  const { activeIndex, setActiveIndex } = useKeyboardList({
    count: selectedLead ? 0 : filteredLeads.length,
    disabled: Boolean(showCreateModal || showEditModal || showAssessmentModal || inlineEdit),
    onOpen: (index) => {
      const target = filteredLeads[index];
      if (target) setSelectedLead(target);
    },
    onClose: selectedLead ? () => setSelectedLead(null) : undefined,
  });

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 text-slate-900 font-sans">
      {!selectedLead ? (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-3 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F4F6] text-[#4B5162]">
                <Users className="h-3.5 w-3.5" />
              </span>
              <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#0D0E11]">
                Unified Lead Directory
              </h1>
              <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#606673]">
                {filteredLeads.length}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[11px] font-medium text-[#4B5162]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#525866]" />
                HubSpot Agency CRM
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleManualAgencySync}
                disabled={isImporting}
                className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] disabled:opacity-45 cursor-pointer"
                title="Manually sync contacts from the Agency HubSpot CRM"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[#606673] ${isImporting ? "animate-spin" : ""}`} />
                <span>{isImporting ? "Syncing…" : "Sync HubSpot"}</span>
              </button>

              <button className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer">
                <Download className="h-3.5 w-3.5 text-[#606673]" />
                Export
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New lead
              </button>
            </div>
          </div>

          {/* User-facing Import Feedback Banner */}
          {importFeedback.type && (
            <div
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium transition-all ${
                importFeedback.type === "success"
                  ? "border-[#E5E7EB] bg-[#F9FAFB] text-[#0D0E11]"
                  : "border-rose-200 bg-[#F9FAFB] text-rose-700"
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{importFeedback.message}</span>
              </div>
              <button
                onClick={() => setImportFeedback({ type: null, message: "" })}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Compact Attio-style Inline Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#868C98]" />
              <input
                type="text"
                placeholder="Search leads, companies, emails…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-[6px] border border-[#D1D5DB] bg-white pl-8 pr-3 py-1.5 text-[12.5px] text-[#0D0E11] placeholder:text-[#9CA3AF] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-white p-0.5">
                {["All", "HubSpot"].map((crm) => (
                  <button
                    key={crm}
                    onClick={() => setSelectedCrm(crm)}
                    className={`rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                      selectedCrm === crm
                        ? "bg-[#ECEEF2] text-[#0D0E11]"
                        : "text-[#606673] hover:text-[#0D0E11]"
                    }`}
                  >
                    {crm}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1">
                <span className="text-[11.5px] font-medium text-[#606673]">Min score</span>
                <input
                  type="range"
                  min="0"
                  max="90"
                  step="10"
                  value={scoreFilter}
                  onChange={(e) => setScoreFilter(Number(e.target.value))}
                  className="w-20 accent-[#4F46E5] cursor-pointer"
                />
                <span className="w-6 text-right font-mono text-[11.5px] font-semibold tabular-nums text-[#0D0E11]">
                  {scoreFilter}+
                </span>
              </div>
            </div>
          </div>

          {/* Directory Content Table — Attio Spreadsheet Grade */}
          {isLoadingContacts && leads.length === 0 ? (
            <TableSkeleton rows={6} columns={6} />
          ) : (
            <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
              <div className="overflow-x-auto">
                <table className="crm-table">
                  <thead>
                    <tr>
                      <th className="w-[24%]">Lead</th>
                      <th className="w-[18%]">Company</th>
                      <th className="w-[15%]">Phone</th>
                      <th className="w-[13%]">Source</th>
                      <th className="w-[13%]">Score</th>
                      <th className="w-[10%]">Status</th>
                      <th className="w-[120px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeads.map((lead, index) => {
                      const isKbActive = index === activeIndex;
                      const hasValidEmail =
                        Boolean(lead.email) &&
                        !["no-email@crm.invalid", "noemail@crm.invalid"].includes(lead.email);
                      const isEditingCompany =
                        inlineEdit?.leadId === lead.id && inlineEdit.field === "company";
                      const isEditingPhone =
                        inlineEdit?.leadId === lead.id && inlineEdit.field === "phone";

                      return (
                        <tr
                          key={lead.id}
                          data-kb-active={isKbActive ? "true" : undefined}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => setSelectedLead(lead)}
                          className="group cursor-pointer"
                        >
                          {/* Lead Name + Email */}
                          <td className="max-w-[240px]">
                            <div className="truncate font-medium text-[#0D0E11] group-hover:text-[#4F46E5]">
                              {lead.name}
                            </div>
                            <div className="truncate text-[11.5px] text-[#6E7485]">
                              {hasValidEmail ? lead.email : lead.title}
                            </div>
                          </td>

                          {/* Inline-Editable Company Cell */}
                          <td
                            className="max-w-[190px]"
                            onClick={(e) => {
                              if (isEditingCompany) e.stopPropagation();
                            }}
                            onDoubleClick={(e) => {
                              if (!lead.isPersisted) return;
                              e.stopPropagation();
                              setInlineEdit({
                                leadId: lead.id,
                                field: "company",
                                value: lead.company === "Independent" ? "" : lead.company,
                              });
                            }}
                          >
                            {isEditingCompany ? (
                              <input
                                autoFocus
                                disabled={isSavingInline}
                                value={inlineEdit.value}
                                onChange={(e) =>
                                  setInlineEdit({ ...inlineEdit, value: e.target.value })
                                }
                                onBlur={() =>
                                  void commitInlineEdit(lead, "company", inlineEdit.value)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitInlineEdit(lead, "company", inlineEdit.value);
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    setInlineEdit(null);
                                  }
                                }}
                                className="w-full rounded-[5px] border border-[#4F46E5] bg-white px-2 py-1 text-[12.5px] text-[#0D0E11] outline-none ring-2 ring-[#4F46E5]/20"
                              />
                            ) : (
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-[#4B5162]">
                                  <Building2 className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                                  <span className="truncate">{lead.company}</span>
                                </span>
                                {lead.isPersisted && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setInlineEdit({
                                        leadId: lead.id,
                                        field: "company",
                                        value: lead.company === "Independent" ? "" : lead.company,
                                      });
                                    }}
                                    title="Inline edit company"
                                    aria-label={`Edit company for ${lead.name}`}
                                    className="rounded p-1 text-[#9CA3AF] opacity-0 transition-opacity hover:bg-[#ECEEF2] hover:text-[#0D0E11] group-hover:opacity-100 cursor-pointer"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Inline-Editable Phone Cell */}
                          <td
                            className="whitespace-nowrap"
                            onClick={(e) => {
                              if (isEditingPhone) e.stopPropagation();
                            }}
                            onDoubleClick={(e) => {
                              if (!lead.isPersisted) return;
                              e.stopPropagation();
                              setInlineEdit({
                                leadId: lead.id,
                                field: "phone",
                                value: lead.phone === "N/A" ? "" : lead.phone,
                              });
                            }}
                          >
                            {isEditingPhone ? (
                              <input
                                autoFocus
                                disabled={isSavingInline}
                                value={inlineEdit.value}
                                onChange={(e) =>
                                  setInlineEdit({ ...inlineEdit, value: e.target.value })
                                }
                                onBlur={() =>
                                  void commitInlineEdit(lead, "phone", inlineEdit.value)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitInlineEdit(lead, "phone", inlineEdit.value);
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    setInlineEdit(null);
                                  }
                                }}
                                className="w-36 rounded-[5px] border border-[#4F46E5] bg-white px-2 py-1 font-mono text-[12px] text-[#0D0E11] outline-none ring-2 ring-[#4F46E5]/20"
                              />
                            ) : (
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-mono text-[12px] tabular-nums text-[#4B5162]">
                                  {lead.phone}
                                </span>
                                {lead.isPersisted && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setInlineEdit({
                                        leadId: lead.id,
                                        field: "phone",
                                        value: lead.phone === "N/A" ? "" : lead.phone,
                                      });
                                    }}
                                    title="Inline edit phone"
                                    aria-label={`Edit phone for ${lead.name}`}
                                    className="rounded p-1 text-[#9CA3AF] opacity-0 transition-opacity hover:bg-[#ECEEF2] hover:text-[#0D0E11] group-hover:opacity-100 cursor-pointer"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Source & Sync */}
                          <td>
                            <div className="flex items-center gap-1.5">
                              <StatusBadge
                                dot={false}
                                tone="neutral"
                                label={lead.crmSource}
                              />
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10.5px] tabular-nums text-[#868C98]">
                              {lead.pulledAt}
                            </div>
                          </td>

                          {/* AI Qualification Score */}
                          <td>
                            {lead.score !== null ? (
                              <TemperatureBadge
                                temperature={lead.rating}
                                score={lead.score}
                              />
                            ) : (
                              <span className="font-mono text-[11.5px] text-[#9CA3AF]">
                                Unscored
                              </span>
                            )}
                          </td>

                          {/* Status */}
                          <td>
                            <StatusBadge
                              tone={lead.status === "Closed Lead" ? "success" : "neutral"}
                              label={lead.status}
                            />
                          </td>

                          {/* Hover / Keyboard Quick-Actions */}
                          <td
                            className="text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div
                              className={`inline-flex items-center justify-end gap-1 transition-opacity ${
                                isKbActive ? "opacity-100" : "opacity-60 group-hover:opacity-100"
                              }`}
                            >
                              {hasValidEmail && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => copyLeadEmail(lead)}
                                    title={copiedLeadId === lead.id ? "Copied email" : `Copy ${lead.email}`}
                                    aria-label={`Copy email for ${lead.name}`}
                                    className="rounded-md p-1.5 text-[#606673] transition-colors hover:bg-[#ECEEF2] hover:text-[#0D0E11] cursor-pointer"
                                  >
                                    {copiedLeadId === lead.id ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <a
                                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(lead.email)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Email ${lead.name} in Gmail`}
                                    aria-label={`Email ${lead.name}`}
                                    className="rounded-md p-1.5 text-[#606673] transition-colors hover:bg-[#ECEEF2] hover:text-[#4F46E5]"
                                  >
                                    <Mail className="h-3.5 w-3.5" />
                                  </a>
                                </>
                              )}
                              {lead.phone && lead.phone !== "N/A" && (
                                <Link
                                  href={`/dialer?phone=${encodeURIComponent(lead.phone)}${lead.isPersisted ? `&contactId=${encodeURIComponent(lead.id)}` : ""}`}
                                  title={`Dial ${lead.name} (${lead.phone})`}
                                  aria-label={`Dial ${lead.name}`}
                                  className="rounded-md p-1.5 text-[#606673] transition-colors hover:bg-[#ECEEF2] hover:text-emerald-600"
                                >
                                  <Phone className="h-3.5 w-3.5" />
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedLead(lead)}
                                title="Open full profile (Enter)"
                                aria-label={`Open profile for ${lead.name}`}
                                className="rounded-md border border-[#E5E7EB] bg-white p-1.5 text-[#4B5162] transition-colors hover:border-[#D1D5DB] hover:bg-[#F7F8F9] hover:text-[#0D0E11] cursor-pointer"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!isLoadingContacts && filteredLeads.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[12.5px] text-[#606673]">
                          No leads match the current filter criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 text-[11.5px] text-[#606673]">
                <span className="font-mono tabular-nums">
                  {isLoadingContacts
                    ? `Loading ${activeClientAccount.name} contacts…`
                    : `Showing ${filteredLeads.length} of ${leads.length} records`}
                </span>
                <span className="hidden items-center gap-1.5 text-[11px] text-[#868C98] md:inline-flex">
                  <Kbd>J</Kbd>
                  <Kbd>K</Kbd>
                  <span>navigate</span>
                  <Kbd>↵</Kbd>
                  <span>open</span>
                  <span>· Double-click company or phone to inline edit</span>
                </span>
              </div>
            </section>
          )}
        </div>
      ) : (
        /* ==================== DETAILED SUB-PAGE VIEW ==================== */
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedLead(null)}
                className="p-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shadow-2xs"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900">
                    {selectedLead.name}
                  </h1>
                  <MultiCrmTag variant={selectedLead.variant}>
                    {selectedLead.crmSource}
                  </MultiCrmTag>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pulled via{" "}
                  <strong className="text-slate-700">
                    {selectedLead.pulledFrom}
                  </strong>{" "}
                  on {selectedLead.pulledAt}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {selectedLead.email && !["no-email@crm.invalid", "noemail@crm.invalid"].includes(selectedLead.email) ? (
                <a
                  href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(selectedLead.email)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Direct Email
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  title="No email address on this lead"
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[12.5px] font-medium text-white opacity-45 cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" /> Direct Email
                </button>
              )}
              <button
                onClick={openContactEditor}
                disabled={!selectedLead.isPersisted}
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-medium flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                title={selectedLead.isPersisted ? "Edit canonical contact and sync HubSpot" : "Temporary leads cannot be edited after refresh"}
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Record
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Panel */}
            <MultiCrmCard className="lg:col-span-4 p-5 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-2">
                Origin & Pull Details
              </h3>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3 text-xs">
                <div>
                  <span className="text-slate-500 text-xs block">
                    Source CRM Platform
                  </span>
                  <span className="text-slate-900 font-semibold">
                    {selectedLead.crmSource}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">
                    Integration Endpoint
                  </span>
                  <span className="text-blue-600 font-medium">
                    {selectedLead.pulledFrom}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">
                    Pulled Timestamp
                  </span>
                  <span className="text-slate-900">
                    {selectedLead.pulledAt}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">
                    Sync State
                  </span>
                  <span className="text-emerald-700 font-semibold">
                    {selectedLead.syncStatus}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">AI Score</span>
                  <span className="text-blue-600 font-bold">
                    {selectedLead.score !== null ? `${selectedLead.score}/100` : "Unscored (—)"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Lead Rating</span>
                  <span className="text-amber-700 font-bold">
                    {selectedLead.rating}
                  </span>
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-700 font-semibold">Assessment context</span>
                  {selectedLead.analysis && (
                    <button
                      onClick={openAssessmentEditor}
                      className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 shadow-2xs transition-colors cursor-pointer"
                    >
                      Edit assessment
                    </button>
                  )}
                </div>
                {selectedLead.analysis ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <span className="text-slate-500">Probability</span>
                      <span className="text-right font-bold text-emerald-700">{selectedLead.analysis.dealProbability}%</span>
                      <span className="text-slate-500">Budget</span>
                      <span className="text-right text-slate-900 font-medium">{selectedLead.analysis.budget || "—"}</span>
                      <span className="text-slate-500">Timeline</span>
                      <span className="text-right text-slate-900 font-medium">{selectedLead.analysis.timeline || "—"}</span>
                    </div>
                    <p className="border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600">{selectedLead.analysis.summary}</p>
                    <div className="space-y-1 text-xs leading-relaxed text-slate-600">
                      <p><span className="text-slate-500 font-medium">Intent:</span> {selectedLead.analysis.intent || "—"}</p>
                      <p><span className="text-slate-500 font-medium">Requirements:</span> {selectedLead.analysis.requirements || "—"}</p>
                      <p><span className="text-slate-500 font-medium">Objections:</span> {selectedLead.analysis.objections || "—"}</p>
                    </div>
                    {selectedLead.analysis.isManualOverride && (
                      <span className="inline-flex rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-xs font-medium text-[#374151]">
                        Manual override
                      </span>
                    )}
                  </>
                ) : (
                  <p className="text-xs leading-relaxed text-slate-500">
                    No saved assessment. Create one in Copilot to expose qualification context here.
                  </p>
                )}
              </div>
            </MultiCrmCard>

            {/* Right Main Details Panel */}
            <MultiCrmCard className="lg:col-span-8 p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Complete Lead Profile
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-xs font-sans">
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Full Name
                  </span>
                  <span className="text-slate-900 font-semibold text-sm">
                    {selectedLead.name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Job Title
                  </span>
                  <span className="text-slate-800 text-sm">{selectedLead.title}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">Company</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-900 text-sm font-medium">{selectedLead.company}</span>
                    {selectedLead.companyDetails && (
                      <button type="button" onClick={openCompanyEditor} className="text-xs text-blue-600 hover:underline font-medium">
                        Edit company
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    CRM Owner
                  </span>
                  <span className="text-slate-800 text-sm">{selectedLead.crmOwner?.displayName || selectedLead.leadOwner}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Industry
                  </span>
                  <span className="text-slate-800 text-sm">
                    {selectedLead.industry}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Email
                  </span>
                  <span className="text-blue-600 font-medium text-sm">
                    {selectedLead.email}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Phone / Mobile
                  </span>
                  <span className="text-slate-800 text-sm">
                    {selectedLead.phone} / {selectedLead.mobile}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Annual Revenue
                  </span>
                  <span className="text-slate-800 text-sm">
                    {selectedLead.annualRevenue}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs font-medium">
                    Website
                  </span>
                  <a
                    href={selectedLead.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline text-sm font-medium"
                  >
                    {selectedLead.website}
                  </a>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-700 text-xs font-semibold uppercase tracking-wider">Associated Deals</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-blue-600">{selectedLead.deals?.length ?? 0} linked</span>
                    {selectedLead.isPersisted && (
                      <button
                        type="button"
                        onClick={openNewDealEditor}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#0D0E11] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add Deal
                      </button>
                    )}
                  </div>
                </div>
                {selectedLead.deals?.length ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {selectedLead.deals.map((deal) => (
                      <div key={deal.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <div className="flex items-start justify-between gap-3">
                          <span className="font-semibold text-slate-900">{deal.title}</span>
                          <span className="rounded-md border border-[#E5E7EB] bg-[#F7F8F9] px-2 py-0.5 text-[10.5px] font-medium text-[#374151]">{deal.status.replaceAll("_", " ")}</span>
                        </div>
                        <p className="mt-2 text-sm font-bold text-blue-600">{new Intl.NumberFormat(undefined, { style: "currency", currency: deal.currency }).format(deal.valueCents / 100)}</p>
                        {deal.dealProducts && deal.dealProducts.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {deal.dealProducts.map((item) => (
                              <span
                                key={item.id}
                                className="rounded bg-blue-50 px-1.5 py-0.5 text-[10.5px] font-medium text-blue-700"
                              >
                                {item.quantity > 1 ? `${item.quantity}x ` : ""}
                                {item.productNameSnapshot}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="mt-1 text-slate-500">{[deal.pipelineLabel, deal.stageLabel].filter(Boolean).join(" · ") || "Pipeline metadata unavailable"}</p>
                        <p className="mt-1 text-slate-500">Owner: {deal.owner?.displayName || "Unassigned"}</p>
                        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => openDealEditor(deal)}
                            className="text-blue-600 hover:underline font-medium cursor-pointer"
                          >
                            Edit & sync deal
                          </button>
                          {deal.status !== "CLOSED_WON" && (
                            <button
                              type="button"
                              onClick={() => openDealEditor(deal, "CLOSED_WON")}
                              className="inline-flex items-center gap-1 rounded-[6px] border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                              title="Mark deal as Closed Won and hand off to Zoho CRM"
                            >
                              <Sparkles className="h-3 w-3 text-[#606673]" />
                              <span>Close & Handoff to Zoho</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-xs text-slate-500">No HubSpot deals are associated with this lead.</p>}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-700 text-xs font-semibold uppercase tracking-wider">Recent CRM Activity</span>
                  <span className="text-xs text-slate-500">HubSpot + manual</span>
                </div>
                {selectedLead.recentActivities?.length ? selectedLead.recentActivities.slice(0, 5).map((activity) => (
                  <div key={activity.id} className="flex items-start justify-between gap-4 border-t border-slate-200 pt-2 first:border-0 first:pt-0">
                    <div><p className="text-xs font-semibold text-slate-900">{activity.subject || activity.type.replaceAll("_", " ")}</p><p className="mt-1 line-clamp-2 text-xs text-slate-600">{activity.body}</p></div>
                    <div className="shrink-0 text-right text-xs text-slate-400"><p className="font-medium">{activity.type}</p><p>{new Date(activity.occurredAt).toLocaleDateString()}</p></div>
                  </div>
                )) : <p className="text-xs text-slate-500">No recent activity is associated with this lead.</p>}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                <span className="text-slate-700 text-xs font-semibold uppercase tracking-wider block">
                  Address & Location
                </span>
                <p className="text-xs text-slate-600">
                  {selectedLead.address}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                <span className="text-slate-700 text-xs font-semibold uppercase tracking-wider block">
                  Description / Notes
                </span>
                <p className="text-xs text-slate-600">
                  {selectedLead.description}
                </p>
              </div>
            </MultiCrmCard>
          </div>
          {contactSyncFeedback && (
            <div className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-xs font-medium text-[#1F2329]">
              <span>{contactSyncFeedback}</span>
              {contactSyncFeedback.includes("HubSpot update failed") && (
                <button onClick={retryHubSpotContactSync} disabled={isSavingContact} className="ml-auto rounded-[6px] border border-[#D1D5DB] bg-white px-2.5 py-1 text-[#1F2329] hover:bg-[#F7F8F9] disabled:opacity-50">
                  Retry HubSpot
                </button>
              )}
            </div>
          )}
          {crmEntityFeedback && (
            <div className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-xs font-medium text-[#1F2329]">
              <span>{crmEntityFeedback}</span>
              {crmRetryTarget && (
                <button type="button" onClick={retrySalesEntitySync} disabled={isSavingCrmEntity} className="ml-auto rounded-[6px] border border-[#D1D5DB] bg-white px-2.5 py-1 text-[#1F2329] hover:bg-[#F7F8F9] disabled:opacity-50">
                  Retry HubSpot
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== EXPANDED CREATE LEAD MODAL ==================== */}
      {showCreateModal && (
        <div className="dashboard-overlay bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <MultiCrmCard className="w-full max-w-2xl p-6 space-y-6 relative border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-blue-600" /> Add New Lead Record
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Populate complete enterprise fields and map target CRM destination.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateLead}
              className="space-y-4 text-xs font-sans"
            >
              {/* Basic Info Panel */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600" /> Primary Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sarah Jenkins"
                      value={newLead.name}
                      onChange={(e) =>
                        setNewLead({ ...newLead, name: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. VP of Technology"
                      value={newLead.title}
                      onChange={(e) =>
                        setNewLead({ ...newLead, title: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Acme Corp"
                      value={newLead.company}
                      onChange={(e) =>
                        setNewLead({ ...newLead, company: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Lead Owner
                    </label>
                    <input
                      type="text"
                      value={newLead.leadOwner}
                      onChange={(e) =>
                        setNewLead({ ...newLead, leadOwner: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* Contact & Location Panel */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-blue-600" /> Contact Details & Location
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">Email</label>
                    <input
                      type="email"
                      placeholder="s.jenkins@acme.com"
                      value={newLead.email}
                      onChange={(e) =>
                        setNewLead({ ...newLead, email: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">Phone</label>
                    <input
                      type="text"
                      placeholder="+1 (555) 000-0000"
                      value={newLead.phone}
                      onChange={(e) =>
                        setNewLead({ ...newLead, phone: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">Mobile</label>
                    <input
                      type="text"
                      placeholder="+1 (555) 000-0000"
                      value={newLead.mobile}
                      onChange={(e) =>
                        setNewLead({ ...newLead, mobile: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-slate-700 font-medium block mb-1">
                    Full Address
                  </label>
                  <input
                    type="text"
                    placeholder="Street, City, Country"
                    value={newLead.address}
                    onChange={(e) =>
                      setNewLead({ ...newLead, address: e.target.value })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                  />
                </div>
              </div>

              {/* Source Mapping & Financials */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-blue-600" /> Target CRM & Financial Profile
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      CRM Platform
                    </label>
                    <select
                      value={newLead.crmSource}
                      onChange={(e) =>
                        setNewLead({
                          ...newLead,
                          crmSource: e.target.value as Lead["crmSource"],
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    >
                      <option value="HubSpot">HubSpot</option>
                      <option value="Zoho">Zoho</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Lead Source
                    </label>
                    <select
                      value={newLead.leadSource}
                      onChange={(e) =>
                        setNewLead({ ...newLead, leadSource: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    >
                      <option value="Cold Call">Cold Call</option>
                      <option value="Advertisement">Advertisement</option>
                      <option value="Web Download">Web Download</option>
                      <option value="Seminar Partner">Seminar Partner</option>
                      <option value="Organic Search">Organic Search</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">Rating</label>
                    <select
                      value={newLead.rating}
                      onChange={(e) =>
                        setNewLead({
                          ...newLead,
                          rating: e.target.value as Lead["rating"],
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    >
                      <option value="Hot">Hot</option>
                      <option value="Warm">Warm</option>
                      <option value="Cold">Cold</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Industry
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Fintech"
                      value={newLead.industry}
                      onChange={(e) =>
                        setNewLead({ ...newLead, industry: e.target.value })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-medium block mb-1">
                      Annual Revenue
                    </label>
                    <input
                      type="text"
                      placeholder="PKR 1,000,000.00"
                      value={newLead.annualRevenue}
                      onChange={(e) =>
                        setNewLead({
                          ...newLead,
                          annualRevenue: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Notes / Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Additional contextual details about this prospect..."
                  value={newLead.description}
                  onChange={(e) =>
                    setNewLead({ ...newLead, description: e.target.value })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 shadow-2xs"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium text-sm shadow-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[7px] bg-[#0D0E11] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] cursor-pointer"
                >
                  Save Lead Record
                </button>
              </div>
            </form>
          </MultiCrmCard>
        </div>
      )}

      {showEditModal && selectedLead && (
        <div className="dashboard-overlay bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <MultiCrmCard className="w-full max-w-lg p-6 space-y-5 border border-slate-200 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Edit canonical contact</h2>
                <p className="mt-1 text-xs text-slate-500">Saves locally first, then writes the mapped HubSpot contact.</p>
              </div>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={saveContactEdit} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-2 gap-3">
                {[['firstName', 'First name'], ['lastName', 'Last name']].map(([field, label]) => (
                  <label key={field} className="space-y-1 block text-slate-700 font-medium"><span>{label}</span><input required value={editContact[field as 'firstName' | 'lastName']} onChange={(event) => setEditContact({ ...editContact, [field]: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>
                ))}
              </div>
              {[['email', 'Email'], ['phone', 'Phone'], ['company', 'Company']].map(([field, label]) => (
                <label key={field} className="block space-y-1 text-slate-700 font-medium"><span>{label}</span><input type={field === 'email' ? 'email' : 'text'} value={editContact[field as 'email' | 'phone' | 'company']} onChange={(event) => setEditContact({ ...editContact, [field]: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>
              ))}
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowEditModal(false)} className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors">Cancel</button>
                <button disabled={isSavingContact} className="rounded-[7px] bg-[#0D0E11] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer">{isSavingContact ? 'Saving…' : 'Save & Sync HubSpot'}</button>
              </div>
            </form>
          </MultiCrmCard>
        </div>
      )}

      {companyForm && selectedLead?.companyDetails && (
        <div className="dashboard-overlay bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <MultiCrmCard className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5 border border-slate-200 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3"><div><h2 className="text-base font-bold text-slate-900">Edit canonical company</h2><p className="mt-1 text-xs text-slate-500">Saves locally first, then updates supported HubSpot company properties.</p></div><button type="button" onClick={() => setCompanyForm(null)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button></div>
            <form onSubmit={saveCompany} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {([['name', 'Company name'], ['domain', 'Domain'], ['website', 'Website'], ['phone', 'Phone'], ['industry', 'Industry'], ['city', 'City'], ['state', 'State'], ['country', 'Country']] as const).map(([field, label]) => <label key={field} className="space-y-1 block text-slate-700 font-medium"><span>{label}</span><input required={field === 'name'} value={companyForm[field]} onChange={(event) => setCompanyForm({ ...companyForm, [field]: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>)}
              </div>
              <label className="block space-y-1 text-slate-700 font-medium"><span>Street address</span><input value={companyForm.address} onChange={(event) => setCompanyForm({ ...companyForm, address: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>
              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setCompanyForm(null)} className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors">Cancel</button>
                <button disabled={isSavingCrmEntity} className="rounded-[7px] bg-[#0D0E11] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer">{isSavingCrmEntity ? "Saving…" : "Save & Sync HubSpot"}</button>
              </div>
            </form>
          </MultiCrmCard>
        </div>
      )}

      {dealForm && selectedLead && (
        <div className="dashboard-overlay bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <MultiCrmCard className="w-full max-w-lg p-6 space-y-5 border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-blue-600" />
                  {dealForm.status === "CLOSED_WON"
                    ? "Close Deal & Handoff"
                    : dealForm.id
                    ? "Edit Canonical Deal"
                    : "Add Deal"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {dealForm.status === "CLOSED_WON"
                    ? "Closing this deal triggers an operational Deal Handoff with notes to Zoho CRM."
                    : "Saves locally and syncs safe sales fields with HubSpot."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDealForm(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveDeal} className="space-y-4 text-xs font-sans">
              <label className="block space-y-1 text-slate-700 font-medium">
                <span>Deal name</span>
                <input
                  required
                  value={dealForm.title}
                  onChange={(event) =>
                    setDealForm({ ...dealForm, title: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
              </label>

              <DealProductSelector
                catalog={clientProducts}
                lines={dealForm.products}
                onChange={(nextLines) => {
                  const totals = computeProductLinesTotals(clientProducts, nextLines);
                  setDealForm({
                    ...dealForm,
                    products: nextLines,
                    amount: nextLines.length > 0 ? totals.totalAmount.toFixed(2) : dealForm.amount,
                  });
                }}
              />

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block text-slate-700 font-medium">
                  <span>Amount ($)</span>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={dealForm.amount}
                    onChange={(event) =>
                      setDealForm({ ...dealForm, amount: event.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </label>
                <label className="space-y-1 block text-slate-700 font-medium">
                  <span>Expected close</span>
                  <input
                    type="date"
                    value={dealForm.expectedCloseAt}
                    onChange={(event) =>
                      setDealForm({
                        ...dealForm,
                        expectedCloseAt: event.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </label>
              </div>

              {/* Deal Status Selection */}
              <label className="block space-y-1 text-slate-700 font-medium">
                <span>Deal Status</span>
                <select
                  value={dealForm.status}
                  onChange={(event) =>
                    setDealForm({
                      ...dealForm,
                      status: event.target.value as "OPEN" | "CLOSED_WON" | "CLOSED_LOST",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                >
                  <option value="OPEN">Open (Active in Sales Pipeline)</option>
                  <option value="CLOSED_WON">Closed Won (Win & Trigger Zoho Handoff)</option>
                  <option value="CLOSED_LOST">Closed Lost</option>
                </select>
              </label>

              {/* Closed Won Special Handoff Section */}
              {dealForm.status === "CLOSED_WON" && (
                <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0D0E11]">
                    <Sparkles className="h-3.5 w-3.5 text-[#606673]" />
                    <span>Client Zoho CRM Handoff Details</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    This deal and the customer will be dispatched to the client&apos;s Zoho CRM with a Note containing your closing details.
                  </p>

                  <label className="block space-y-1 text-slate-700 font-medium">
                    <span>Close Outcome / Deal Agreement</span>
                    <input
                      type="text"
                      placeholder="e.g. Client accepted enterprise proposal"
                      value={dealForm.closeOutcome}
                      onChange={(event) =>
                        setDealForm({ ...dealForm, closeOutcome: event.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 text-xs shadow-2xs"
                    />
                  </label>

                  <label className="block space-y-1 text-slate-700 font-medium">
                    <span>What Should The Client Do Next?</span>
                    <input
                      type="text"
                      placeholder="e.g. Schedule onboarding kick-off call"
                      value={dealForm.recommendedNextAction}
                      onChange={(event) =>
                        setDealForm({
                          ...dealForm,
                          recommendedNextAction: event.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 text-xs shadow-2xs"
                    />
                  </label>

                  <label className="block space-y-1 text-slate-700 font-medium">
                    <span>Handoff Notes & Special Instructions</span>
                    <textarea
                      rows={3}
                      placeholder="Enter specific notes for the client (e.g. preferred contact method, deliverables agreed, timeline notes)..."
                      value={dealForm.notes}
                      onChange={(event) =>
                        setDealForm({ ...dealForm, notes: event.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 text-xs shadow-2xs"
                    />
                  </label>
                </div>
              )}

              {dealForm.status !== "CLOSED_WON" && (
                <label className="block space-y-1 text-slate-700 font-medium">
                  <span>Internal Deal Notes</span>
                  <textarea
                    rows={2}
                    placeholder="Internal sales notes..."
                    value={dealForm.notes}
                    onChange={(event) =>
                      setDealForm({ ...dealForm, notes: event.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 text-xs shadow-2xs"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <p className="text-xs uppercase font-semibold text-slate-500">
                    Pipeline
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-900">{dealForm.pipelineLabel}</p>
                </div>
                <div>
                  <p className="text-xs uppercase font-semibold text-slate-500">
                    Stage
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-900">{dealForm.stageLabel}</p>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setDealForm(null)}
                  className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  disabled={isSavingCrmEntity}
                  className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
                >
                  {isSavingCrmEntity ? (
                    "Saving…"
                  ) : dealForm.status === "CLOSED_WON" ? (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Close Deal & Handoff to Zoho</span>
                    </>
                  ) : (
                    "Save & Sync HubSpot"
                  )}
                </button>
              </div>
            </form>
          </MultiCrmCard>
        </div>
      )}

      {showAssessmentModal && selectedLead?.analysis && assessmentForm && (
        <div className="dashboard-overlay bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <MultiCrmCard className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5 border border-slate-200 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div><h2 className="text-base font-bold text-slate-900">Edit AI assessment</h2><p className="mt-1 text-xs text-slate-500">This is a manual internal override. It does not overwrite CRM contact properties.</p></div>
              <button type="button" onClick={() => setShowAssessmentModal(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={saveAssessment} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="space-y-1 block"><span className="text-xs font-semibold text-slate-700">Lead score</span><input required type="number" min="0" max="100" value={assessmentForm.leadScore} onChange={(event) => setAssessmentForm({ ...assessmentForm, leadScore: Number(event.target.value) })} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>
                <label className="space-y-1 block"><span className="text-xs font-semibold text-slate-700">Temperature</span><select value={assessmentForm.temperature} onChange={(event) => setAssessmentForm({ ...assessmentForm, temperature: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600"><option>Hot</option><option>Warm</option><option>Cold</option></select></label>
                <label className="space-y-1 block"><span className="text-xs font-semibold text-slate-700">Deal probability</span><input required type="number" min="0" max="100" value={assessmentForm.dealProbability} onChange={(event) => setAssessmentForm({ ...assessmentForm, dealProbability: Number(event.target.value) })} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>
              </div>
              <label className="block space-y-1"><span className="text-xs font-semibold text-slate-700">Assessment summary</span><textarea required rows={3} value={assessmentForm.summary} onChange={(event) => setAssessmentForm({ ...assessmentForm, summary: event.target.value })} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>
              {[['budget', 'Budget'], ['timeline', 'Timeline'], ['requirements', 'Requirements'], ['intent', 'Intent signals'], ['objections', 'Objections']].map(([field, label]) => <label key={field} className="block space-y-1"><span className="text-xs font-semibold text-slate-700">{label}</span><input value={assessmentForm[field as 'budget' | 'timeline' | 'requirements' | 'intent' | 'objections'] || ""} onChange={(event) => setAssessmentForm({ ...assessmentForm, [field]: event.target.value || null })} className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 shadow-2xs focus:border-blue-600 focus:ring-1 focus:ring-blue-600" /></label>)}
              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setShowAssessmentModal(false)} className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition-colors">Cancel</button>
                <button disabled={isSavingAssessment} className="rounded-[7px] bg-[#0D0E11] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer">{isSavingAssessment ? "Saving…" : "Save manual override"}</button>
              </div>
            </form>
          </MultiCrmCard>
        </div>
      )}
    </div>
  );
}
