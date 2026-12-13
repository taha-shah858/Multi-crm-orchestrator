"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Clock3, ExternalLink, FileSpreadsheet, FolderSync, HandCoins, Layers, Plus, ReceiptText, RefreshCw, Sparkles, Unplug, WalletCards, X, Zap } from "lucide-react";
import { MultiCrmCard, MultiCrmTag } from "@/components/ui/MultiCrmCard";
import { InteractiveBarChart, PayoutBreakdownBar } from "@/components/ui/Charts";
import { StatusBadge } from "@/components/ui/DesignSystem";
import { useClientAccount } from "@/context/ClientAccountContext";
import {
  DealProductSelector,
  computeProductLinesTotals,
  type CatalogProductOption,
  type SelectedDealProductLine,
} from "@/components/deals/DealProductSelector";
import type { CurrencyTotals } from "@/lib/operations/reconciliation";
import { ReconciliationControls, currencySummary, downloadCommissionReport, reportQuery, type ReportDates } from "@/components/operations/ReconciliationControls";

type CommissionStatus = "PENDING" | "PARTIALLY_PAID" | "PAID";
type LedgerType = "PAYMENT" | "ADJUSTMENT";
interface Contact { id: string; firstName: string; lastName: string; company: string | null; email?: string | null; }
interface LedgerEntry { id: string; type: "EXPECTED" | LedgerType; amountCents: number; note: string; occurredAt: string; }
interface Commission { id: string; expectedCents: number; receivedCents: number; currency: string; status: CommissionStatus; source: "MANUAL" | "CRM"; notes: string | null; isManualOverride: boolean; deal: { id: string; title: string; valueCents: number; commissionRate: number | null; status: string; contact: Contact | null } | null; ledgerEntries: LedgerEntry[]; }
interface Summary { currencyTotals: CurrencyTotals[]; recordCount: number; expectedCents: number; receivedCents: number; pendingCents: number; dealValueCents: number; closedDeals: number; activeSeconds: number; activeMinutes: number; billableHours: number; }

interface AgentSale {
  id: string;
  title: string;
  valueCents: number;
  currency: string;
  commissionRate: number;
  expectedRevenueCents: number;
  receivedRevenueCents: number;
  closedAt: string;
  status: string;
  clientAccount: { id: string; name: string } | null;
  contact: Contact | null;
  clickUp: {
    status: "SYNCED" | "SYNCING" | "RETRYING" | "PENDING" | "FAILED" | "NOT_CONNECTED";
    taskId: string | null;
    taskUrl: string | null;
    lastSyncedAt: string | null;
    lastSyncError: string | null;
  };
}

interface ClickUpConnectionInfo {
  isConnected: boolean;
  status: string;
  lastSyncAt: string | null;
  destination: {
    teamId?: string;
    teamName?: string;
    listId?: string;
    listName?: string;
  } | null;
}

const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);

const dateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

const contactName = (contact: Contact | null) =>
  contact ? `${contact.firstName} ${contact.lastName}` : "Off-platform / account-level";

const statusVariant = (status: CommissionStatus): "cyan" | "magenta" | "neutral" =>
  status === "PAID" ? "cyan" : status === "PARTIALLY_PAID" ? "magenta" : "neutral";

export default function OperationsPage() {
  const { activeClientAccount, isClientAccountReady } = useClientAccount();
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [reportDates, setReportDates] = useState<ReportDates>({ from: "", to: "" });
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [agentSales, setAgentSales] = useState<AgentSale[]>([]);
  const [clickUpInfo, setClickUpInfo] = useState<ClickUpConnectionInfo>({
    isConnected: false,
    status: "DISCONNECTED",
    lastSyncAt: null,
    destination: null,
  });
  const [summary, setSummary] = useState<Summary>({
    currencyTotals: [],
    recordCount: 0,
    expectedCents: 0,
    receivedCents: 0,
    pendingCents: 0,
    dealValueCents: 0,
    closedDeals: 0,
    activeSeconds: 0,
    activeMinutes: 0,
    billableHours: 0,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [syncingDealId, setSyncingDealId] = useState<string | null>(null);
  const [modal, setModal] = useState<"deal" | "ledger" | "workspace" | null>(null);
  const [selectedCommission, setSelectedCommission] = useState<Commission | null>(null);
  const [contactSearch, setContactSearch] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Forms
  const [dealForm, setDealForm] = useState({ dealTitle: "", dealValue: "", expectedCommission: "", receivedCommission: "", currency: "USD", contactId: "", notes: "" });
  const [clientProducts, setClientProducts] = useState<CatalogProductOption[]>([]);
  const [dealProducts, setDealProducts] = useState<SelectedDealProductLine[]>([]);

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
  const [ledgerForm, setLedgerForm] = useState({ type: "PAYMENT" as LedgerType, amount: "", note: "" });
  const [workspacesData, setWorkspacesData] = useState<{ teams: any[]; currentDestination: any } | null>(null);
  const [selectedListId, setSelectedListId] = useState("");

  const version = useRef(0);
  const currentClientId = useRef(activeClientAccount.id);
  currentClientId.current = activeClientAccount.id;

  const loadAll = async (controller?: AbortController, reportErrors = true) => {
    const clientId = currentClientId.current;
    try {
      const signal = controller?.signal;
      const [commissionsRes, contactsRes, salesRes] = await Promise.all([
        fetch(`/api/commissions?${reportQuery(reportDates)}`, { cache: "no-store", signal }),
        fetch("/api/contacts?view=summary", { cache: "no-store", signal }),
        fetch(`/api/agent-sales?${reportQuery(reportDates)}`, { cache: "no-store", signal }),
      ]);

      const [commData, contactsPayload, salesData] = await Promise.all([
        commissionsRes.json(),
        contactsRes.json(),
        salesRes.json(),
      ]);

      if (signal?.aborted || clientId !== currentClientId.current) return;
      if (commData.success) {
        setCommissions(commData.commissions);
        setSummary(commData.summary);
      } else if (reportErrors) {
        setMessage({ tone: "error", text: commData.error?.message ?? "Commission data could not be loaded." });
      }
      if (contactsPayload.success) {
        setContacts(contactsPayload.contacts);
      }
      if (salesData.success) {
        setAgentSales(salesData.sales || []);
        if (salesData.clickUpConnection) {
          setClickUpInfo(salesData.clickUpConnection);
        }
      }
    } catch (error) {
      if (controller?.signal.aborted) return;
      console.warn("[Operations] Error loading operations:", error);
    }
  };

  useEffect(() => {
    if (!isClientAccountReady) return;
    const controller = new AbortController();
    const request = ++version.current;
    const clientId = activeClientAccount.id;
    setIsLoading(true);

    const init = async () => {
      await loadAll(controller);
      if (!controller.signal.aborted && request === version.current && currentClientId.current === clientId) {
        setIsLoading(false);
      }
    };

    void init();
    return () => controller.abort();
  }, [activeClientAccount.id, isClientAccountReady, reportDates.from, reportDates.to]);

  const selectedContact = contacts.find((contact) => contact.id === dealForm.contactId) ?? null;
  const filteredContacts = useMemo(
    () => contacts.filter((contact) => `${contact.firstName} ${contact.lastName} ${contact.company ?? ""}`.toLowerCase().includes(contactSearch.toLowerCase())).slice(0, 6),
    [contacts, contactSearch]
  );

  const openDeal = () => {
    setDealForm({ dealTitle: "", dealValue: "", expectedCommission: "", receivedCommission: "", currency: "USD", contactId: "", notes: "" });
    setDealProducts([]);
    setContactSearch("");
    setModal("deal");
  };

  const openWorkspaceModal = async () => {
    setIsWorking(true);
    try {
      const res = await fetch("/api/integrations/clickup/workspaces", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setWorkspacesData(data);
        if (data.currentDestination?.listId) {
          setSelectedListId(data.currentDestination.listId);
        }
        setModal("workspace");
      } else {
        setMessage({ tone: "error", text: data?.error?.message || "Failed to load ClickUp workspaces." });
      }
    } catch {
      setMessage({ tone: "error", text: "Failed to load ClickUp workspaces." });
    } finally {
      setIsWorking(false);
    }
  };

  const saveWorkspaceList = async () => {
    if (!selectedListId) {
      setMessage({ tone: "error", text: "Please select a ClickUp destination list." });
      return;
    }
    setIsWorking(true);
    try {
      const res = await fetch("/api/integrations/clickup/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId: selectedListId }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ tone: "success", text: "ClickUp destination list updated successfully." });
        setModal(null);
        await loadAll();
      } else {
        setMessage({ tone: "error", text: data?.error?.message || "Failed to save destination list." });
      }
    } catch {
      setMessage({ tone: "error", text: "Failed to save destination list." });
    } finally {
      setIsWorking(false);
    }
  };

  const syncSingleDeal = async (saleId: string) => {
    setSyncingDealId(saleId);
    setMessage(null);
    try {
      const res = await fetch(`/api/agent-sales/${encodeURIComponent(saleId)}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dealId: saleId }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ tone: "success", text: "Deal successfully synced to ClickUp!" });
        await loadAll(undefined, false);
      } else {
        setMessage({ tone: "error", text: data?.error?.message || "Failed to sync deal to ClickUp." });
      }
    } catch {
      setMessage({ tone: "error", text: "Failed to sync deal to ClickUp." });
    } finally {
      setSyncingDealId(null);
    }
  };

  const syncAllClickUp = async () => {
    setIsWorking(true);
    setMessage(null);
    try {
      const res = await fetch("/api/agent-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncAll: true }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ tone: data.failedCount ? "error" : "success", text: `Sync finished. Synced: ${data.syncedCount}. Needs attention: ${data.failedCount}.` });
        await loadAll(undefined, false);
      } else {
        setMessage({ tone: "error", text: data?.error?.message || "Sync failed." });
      }
    } catch {
      setMessage({ tone: "error", text: "Sync failed." });
    } finally {
      setIsWorking(false);
    }
  };

  const connectClickUpOAuth = async () => {
    setIsWorking(true);
    setMessage(null);
    try {
      const res = await fetch("/api/integrations/clickup/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnPath: "/operations" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.authorizationUrl) {
        throw new Error(data?.error?.message || "Failed to initiate ClickUp authorization.");
      }
      window.location.assign(data.authorizationUrl);
    } catch (err: any) {
      setMessage({ tone: "error", text: err.message || "Failed to initiate ClickUp OAuth." });
      setIsWorking(false);
    }
  };

  const connectClickUpDirect = async () => {
    setIsWorking(true);
    try {
      const res = await fetch("/api/integrations/clickup/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: "mock-clickup-agent-token",
          destination: {
            teamId: "mock-team-1",
            teamName: "Sales Workspace",
            listId: "mock-list-1",
            listName: "My Closed Deals",
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ tone: "success", text: "ClickUp connected for your agent sales tracker." });
        await loadAll();
      }
    } catch (err: any) {
      setMessage({ tone: "error", text: err.message || "Failed to connect ClickUp." });
    } finally {
      setIsWorking(false);
    }
  };

  const disconnectClickUpAction = async () => {
    if (!confirm("Are you sure you want to disconnect ClickUp? Existing tasks in ClickUp will remain.")) return;
    setIsWorking(true);
    try {
      const res = await fetch("/api/integrations/clickup/disconnect", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setClickUpInfo({ isConnected: false, status: "DISCONNECTED", lastSyncAt: null, destination: null });
        setMessage({ tone: "success", text: "ClickUp disconnected." });
        await loadAll();
      }
    } catch {
      setMessage({ tone: "error", text: "Failed to disconnect ClickUp." });
    } finally {
      setIsWorking(false);
    }
  };

  const request = async (url: string, method: "POST" | "PATCH", body: Record<string, unknown>) => {
    setIsWorking(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data?.error?.message ?? "The record could not be saved.");
      return data;
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "The record could not be saved." });
      return null;
    } finally {
      setIsWorking(false);
    }
  };

  const submitDeal = async (event: FormEvent) => {
    event.preventDefault();
    const data = await request("/api/commissions", "POST", {
      ...dealForm,
      contactId: dealForm.contactId || undefined,
      ...(dealProducts.length > 0
        ? {
            products: dealProducts.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              unitPrice: Number(line.unitPrice),
            })),
          }
        : {}),
    });
    if (!data) return;
    setModal(null);
    setMessage({ tone: "success", text: "Manual deal and commission record saved. Synced to ClickUp." });
    await loadAll();
  };

  const submitLedger = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedCommission) return;
    const data = await request(`/api/commissions/${selectedCommission.id}`, "PATCH", { action: "LEDGER", ...ledgerForm });
    if (!data) return;
    setModal(null);
    setMessage({ tone: "success", text: ledgerForm.type === "PAYMENT" ? "Payment posted to the commission ledger." : "Commission adjustment saved and audited." });
    await loadAll();
  };

  const exportCsv = async () => {
    try {
      await downloadCommissionReport(`/api/commissions/export?${reportQuery(reportDates)}`);
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Report export failed." });
    }
  };

  const labelCls = "block text-[12px] font-medium text-[#4B5162]";
  const inputCls = "w-full rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] text-[#0D0E11] placeholder:text-[#9CA3AF] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/15";

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 font-sans text-[#0D0E11]">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-[#E5E7EB] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3F4F6] text-[#4B5162]">
              <WalletCards className="h-3.5 w-3.5" />
            </span>
            <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#0D0E11]">Sales Operations & Commissions</h1>
          </div>
          <p className="mt-1 text-[13px] text-[#606673]">
            Personal closed-deal tracker, commission reconciliation ledger, and ClickUp sync.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCsv}
            disabled={!summary.recordCount || isLoading}
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] disabled:opacity-45 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#606673]" />
            Export CSV
          </button>
          <a
            href="/time-audit"
            className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9]"
          >
            <Clock3 className="h-3.5 w-3.5 text-[#606673]" />
            Time Audit
          </a>
          <button
            onClick={openDeal}
            className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#0D0E11] hover:bg-[#23262F] px-3 py-1.5 text-[13px] font-medium text-white transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add closed deal
          </button>
        </div>
      </header>

      <ReconciliationControls dates={reportDates} onChange={setReportDates} />

      {message && (
        <p
          role="status"
          className={`rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium ${
            message.tone === "success"
              ? "border-[#E5E7EB] bg-[#F9FAFB] text-[#0D0E11]"
              : "border-rose-200 bg-[#F9FAFB] text-rose-700"
          }`}
        >
          {message.text}
        </p>
      )}

      {/* Top 3 Metric Strip */}
      <section className="grid grid-cols-1 divide-y divide-[#E5E7EB] overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="px-4 py-3.5">
          <p className="text-[11.5px] font-medium text-[#606673]">Expected payout</p>
          <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-[#0D0E11]">{currencySummary(summary.currencyTotals, "expectedCents")}</p>
          <p className="mt-0.5 text-[11.5px] text-[#6E7485]">Across {summary.closedDeals} closed deals</p>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-[11.5px] font-medium text-[#606673]">Received</p>
          <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-emerald-700">{currencySummary(summary.currencyTotals, "receivedCents")}</p>
          <p className="mt-0.5 text-[11.5px] text-[#6E7485]">Posted payments</p>
        </div>

        <div className="px-4 py-3.5">
          <p className="text-[11.5px] font-medium text-[#606673]">Still pending</p>
          <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-[#4F46E5]">{currencySummary(summary.currencyTotals, "pendingCents")}</p>
          <p className="mt-0.5 text-[11.5px] text-[#6E7485]">Unpaid balance summed per deal</p>
        </div>
      </section>

      {/* Visual Reconciliation & Top Deals Breakdown */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <PayoutBreakdownBar
            receivedCents={summary.receivedCents}
            pendingCents={summary.pendingCents}
            receivedLabel={currencySummary(summary.currencyTotals, "receivedCents")}
            pendingLabel={currencySummary(summary.currencyTotals, "pendingCents")}
          />
        </div>
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2">
            <h2 className="text-[12.5px] font-semibold text-[#0D0E11]">Top closed deals by expected commission</h2>
            <span className="font-mono text-[11px] tabular-nums text-[#606673]">
              {agentSales.length} deals
            </span>
          </div>
          <InteractiveBarChart
            data={[...agentSales]
              .sort((a, b) => b.expectedRevenueCents - a.expectedRevenueCents)
              .slice(0, 5)
              .map((sale) => ({
                id: sale.id,
                label: sale.title,
                value: sale.expectedRevenueCents,
                displayValue: money(sale.expectedRevenueCents, sale.currency),
                meta: `${sale.clientAccount?.name ?? "Account"} · ${sale.commissionRate}%`,
              }))}
            emptyLabel="Add or sync closed deals to see commission distribution."
          />
        </section>
      </div>

      {/* Main Section: My Closed Deals Table & ClickUp Integration Card */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Column: My Closed Deals */}
        <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white xl:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
            <div>
              <p className="text-[13px] font-semibold text-[#0D0E11]">My closed deals</p>
              <p className="text-[11.5px] text-[#606673]">
                Snapshotted commission rate, expected revenue, and ClickUp sync status.
              </p>
            </div>
            <Zap className="h-4 w-4 text-[#4F46E5]" />
          </div>

          <div className="overflow-x-auto">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Client</th>
                  <th>Deal</th>
                  <th className="text-right">Value</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Expected</th>
                  <th className="text-center">ClickUp</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {agentSales.map((sale) => (
                  <tr key={sale.id}>
                    <td>
                      <div className="font-medium text-[#0D0E11]">{sale.contact ? `${sale.contact.firstName} ${sale.contact.lastName}` : "Direct Customer"}</div>
                      {sale.contact?.email && (
                        <div className="text-[11px] text-[#6E7485]">{sale.contact.email}</div>
                      )}
                    </td>
                    <td>
                      <StatusBadge dot={false} tone="neutral" label={sale.clientAccount?.name || "Account"} />
                    </td>
                    <td className="max-w-[160px] truncate text-[#4B5162]" title={sale.title}>
                      {sale.title}
                    </td>
                    <td className="text-right font-mono text-[12px] font-medium tabular-nums text-[#0D0E11]">
                      {money(sale.valueCents, sale.currency)}
                    </td>
                    <td className="text-right font-mono text-[12px] font-semibold tabular-nums text-[#4F46E5]">
                      {sale.commissionRate}%
                    </td>
                    <td className="text-right font-mono text-[12px] font-semibold tabular-nums text-emerald-700">
                      {money(sale.expectedRevenueCents, sale.currency)}
                    </td>
                    <td className="text-center">
                      {sale.clickUp.status === "SYNCED" ? (
                        <StatusBadge tone="success" label="Synced" />
                      ) : sale.clickUp.status === "FAILED" ? (
                        <span title={sale.clickUp.lastSyncError || "Failed"}>
                          <StatusBadge tone="danger" label={sale.clickUp.taskId ? "Update failed" : "Failed"} />
                        </span>
                      ) : ["PENDING", "SYNCING", "RETRYING"].includes(sale.clickUp.status) ? (
                        <StatusBadge tone="warning" label="Pending" />
                      ) : (
                        <StatusBadge tone="neutral" label="Not connected" />
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {sale.clickUp.taskUrl && (
                          <a
                            href={sale.clickUp.taskUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-md p-1 text-[#6E7485] transition-colors hover:bg-[#ECEEF2] hover:text-[#0D0E11]"
                            title="Open ClickUp Task"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => syncSingleDeal(sale.id)}
                          disabled={syncingDealId === sale.id || isWorking}
                          className="rounded-[6px] border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] disabled:opacity-40 cursor-pointer"
                          title="Sync or Retry ClickUp Task"
                        >
                          {syncingDealId === sale.id ? (
                            <RefreshCw className="inline h-3 w-3 animate-spin" />
                          ) : sale.clickUp.status === "SYNCED" ? (
                            "Re-sync"
                          ) : (
                            "Sync"
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!isLoading && !agentSales.length && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[12.5px] text-[#606673]">
                      No closed deals recorded yet. Add a closed deal or win a deal in HubSpot/Unified Leads to populate.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Column: Agent CRM / ClickUp Work-Management Card */}
        <aside className="space-y-6 xl:col-span-4">
          <MultiCrmCard className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-base font-semibold text-slate-900">Agent CRM / ClickUp</p>
                <p className="mt-1 text-xs text-slate-500">
                  Personal sales tracker & workflow mirror
                </p>
              </div>
              <Layers className="h-4 w-4 text-[#606673]" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Connection Status</span>
                {clickUpInfo.isConnected ? (
                  <StatusBadge tone="success" label="Connected" />
                ) : (
                  <StatusBadge tone="neutral" label="Disconnected" />
                )}
              </div>

              {clickUpInfo.isConnected && (
                <>
                  <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8F9] p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#606673]">Workspace:</span>
                      <span className="font-semibold text-[#0D0E11]">{clickUpInfo.destination?.teamName || "Personal Workspace"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#606673]">Destination List:</span>
                      <span className="font-semibold text-[#0D0E11]">{clickUpInfo.destination?.listName || "My Closed Deals"}</span>
                    </div>
                    {clickUpInfo.lastSyncAt && (
                      <div className="flex justify-between text-xs text-[#6E7485]">
                        <span>Last sync:</span>
                        <span>{dateTime(clickUpInfo.lastSyncAt)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={syncAllClickUp}
                      disabled={isWorking}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[#0D0E11] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-40 cursor-pointer"
                    >
                      <FolderSync className="h-3.5 w-3.5" />
                      Sync all deals
                    </button>
                    <button
                      onClick={openWorkspaceModal}
                      disabled={isWorking}
                      className="rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                    >
                      Change list
                    </button>
                    <button
                      onClick={disconnectClickUpAction}
                      disabled={isWorking}
                      className="rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#4B5162] transition-colors hover:border-rose-300 hover:bg-rose-50/50 hover:text-rose-700 cursor-pointer"
                      title="Disconnect ClickUp"
                    >
                      <Unplug className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              )}

              {!clickUpInfo.isConnected && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-[#606673]">
                    Connect your personal ClickUp account to mirror your closed deals into your personal workspace without mixing with client CRMs.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={connectClickUpOAuth}
                      disabled={isWorking}
                      className="rounded-[7px] bg-[#0D0E11] px-4 py-2 text-center text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
                    >
                      {isWorking ? "Connecting to ClickUp…" : "Connect ClickUp via OAuth"}
                    </button>
                    <button
                      onClick={connectClickUpDirect}
                      disabled={isWorking}
                      className="rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-2 text-center text-xs font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
                    >
                      Quick connect (test mode)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </MultiCrmCard>

        </aside>
      </section>

      {/* Commission Ledger Section */}
      <section className="grid grid-cols-1 gap-6">
        <MultiCrmCard className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <p className="text-sm font-semibold">Commission ledger</p>
              <p className="mt-1 text-[10px] font-sans text-slate-500">
                Showing {commissions.length} of {summary.recordCount} records. Export CSV includes every matching commission.
              </p>
            </div>
            <HandCoins className="h-4 w-4 text-[#606673]" />
          </div>

          <div className="space-y-3">
            {commissions.map((commission) => {
              const pending = Math.max(0, commission.expectedCents - commission.receivedCents);
              const progress = commission.expectedCents
                ? Math.min(100, Math.round((commission.receivedCents / commission.expectedCents) * 100))
                : 0;

              return (
                <div key={commission.id} className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {commission.deal?.title ?? "Manual commission entry"}
                        </p>
                        <MultiCrmTag variant={statusVariant(commission.status)}>
                          {commission.status.replaceAll("_", " ")}
                        </MultiCrmTag>
                        <MultiCrmTag variant="cyan">
                          {commission.source === "CRM" ? "CRM CLOSED WON" : "MANUAL"}
                        </MultiCrmTag>
                        {commission.isManualOverride && (
                          <span className="text-[11px] font-medium text-[#606673]">Manually corrected</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {contactName(commission.deal?.contact ?? null)} · Deal value{" "}
                        {commission.currency} {money(commission.deal?.valueCents ?? 0, commission.currency)}
                        {commission.deal?.commissionRate != null && ` · Commission ${commission.deal.commissionRate}%`}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedCommission(commission);
                        setLedgerForm({ type: "PAYMENT", amount: "", note: "" });
                        setModal("ledger");
                      }}
                      className="shrink-0 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors cursor-pointer"
                    >
                      <ReceiptText className="mr-1 inline h-3.5 w-3.5 text-slate-500" />
                      Ledger entry
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="block text-xs text-slate-500">Expected</span>
                      <span className="font-semibold text-slate-900">{money(commission.expectedCents, commission.currency)}</span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Received</span>
                      <span className="font-semibold text-emerald-700">
                        {money(commission.receivedCents, commission.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Pending</span>
                      <span className="font-semibold text-slate-700">
                        {money(pending, commission.currency)}
                      </span>
                    </div>
                  </div>

                  <div className="h-1.5 overflow-hidden rounded-full bg-[#E5E7EB]">
                    <div
                      className="h-full rounded-full bg-[#0D0E11] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                    {commission.ledgerEntries.slice(0, 3).map((entry) => (
                      <span key={entry.id} className="rounded bg-white border border-slate-200 px-2 py-1">
                        {entry.type} {entry.amountCents < 0 ? "−" : "+"}
                        {money(Math.abs(entry.amountCents), commission.currency)} · {entry.note}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}

            {!isLoading && !commissions.length && (
              <div className="rounded-[10px] border border-dashed border-[#D1D5DB] px-6 py-12 text-center">
                <Sparkles className="mx-auto h-4 w-4 text-[#606673]" />
                <p className="mt-2.5 text-[13px] font-semibold text-[#0D0E11]">Start with a closed deal</p>
                <button onClick={openDeal} className="mt-3 rounded-[7px] bg-[#0D0E11] px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#23262F] cursor-pointer">
                  Add first deal
                </button>
              </div>
            )}
          </div>
        </MultiCrmCard>
      </section>

      {/* Modals */}
      {modal && (
        <div className="dashboard-overlay flex items-start justify-center overflow-y-auto bg-slate-900/40 backdrop-blur-xs p-4 sm:items-center z-50">
          <form
            onSubmit={
              modal === "deal"
                ? submitDeal
                : modal === "ledger"
                ? submitLedger
                : (e) => { e.preventDefault(); void saveWorkspaceList(); }
            }
            className="my-auto w-full max-w-xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {modal === "deal"
                    ? "Add closed deal"
                    : modal === "ledger"
                    ? "Post commission ledger entry"
                    : modal === "workspace"
                    ? "Select ClickUp Destination List"
                    : "Select ClickUp Destination List"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Manual entries are persisted and audited.
                </p>
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {modal === "workspace" && workspacesData && (
              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className={labelCls}>Select Destination List</span>
                  <select
                    value={selectedListId}
                    onChange={(e) => setSelectedListId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- Choose a ClickUp list --</option>
                    {workspacesData.teams.map((team) => (
                      <optgroup key={team.id} label={`Workspace: ${team.name}`}>
                        {(team.spaces || []).map((space: any) =>
                          (space.lists || []).map((list: any) => (
                            <option key={list.id} value={list.id}>
                              {space.name} › {list.name}
                            </option>
                          ))
                        )}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {modal === "deal" && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1 sm:col-span-2 block">
                    <span className={labelCls}>Deal title</span>
                    <input
                      required
                      value={dealForm.dealTitle}
                      onChange={(event) => setDealForm({ ...dealForm, dealTitle: event.target.value })}
                      placeholder="e.g. Northstar annual renewal"
                      className={inputCls}
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <DealProductSelector
                      compact
                      catalog={clientProducts}
                      lines={dealProducts}
                      onChange={(nextLines) => {
                        setDealProducts(nextLines);
                        if (nextLines.length > 0) {
                          const totals = computeProductLinesTotals(clientProducts, nextLines);
                          setDealForm((prev) => ({
                            ...prev,
                            dealValue: totals.totalAmount.toFixed(2),
                            expectedCommission: totals.totalCommission.toFixed(2),
                          }));
                        }
                      }}
                    />
                  </div>
                  <label className="space-y-1 block">
                    <span className={labelCls}>Deal value</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={dealForm.dealValue}
                      onChange={(event) => setDealForm({ ...dealForm, dealValue: event.target.value })}
                      className={inputCls}
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className={labelCls}>Expected commission</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={dealForm.expectedCommission}
                      onChange={(event) => setDealForm({ ...dealForm, expectedCommission: event.target.value })}
                      className={inputCls}
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className={labelCls}>Already received (optional)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={dealForm.receivedCommission}
                      onChange={(event) => setDealForm({ ...dealForm, receivedCommission: event.target.value })}
                      className={inputCls}
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className={labelCls}>Currency</span>
                    <input
                      value={dealForm.currency}
                      maxLength={3}
                      onChange={(event) => setDealForm({ ...dealForm, currency: event.target.value.toUpperCase() })}
                      className={inputCls}
                    />
                  </label>
                </div>
              </>
            )}

            {modal === "ledger" && (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-900">{selectedCommission?.deal?.title ?? "Manual commission"}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Expected {selectedCommission && money(selectedCommission.expectedCents, selectedCommission.currency)} · Received{" "}
                    {selectedCommission && money(selectedCommission.receivedCents, selectedCommission.currency)}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <label className="space-y-1 block">
                    <span className={labelCls}>Entry type</span>
                    <select
                      value={ledgerForm.type}
                      onChange={(event) => setLedgerForm({ ...ledgerForm, type: event.target.value as LedgerType })}
                      className={inputCls}
                    >
                      <option value="PAYMENT">Received payment</option>
                      <option value="ADJUSTMENT">Expected adjustment</option>
                    </select>
                  </label>
                  <label className="space-y-1 block">
                    <span className={labelCls}>Amount</span>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min={ledgerForm.type === "PAYMENT" ? "0" : undefined}
                      value={ledgerForm.amount}
                      onChange={(event) => setLedgerForm({ ...ledgerForm, amount: event.target.value })}
                      className={inputCls}
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className={labelCls}>Reason / reference</span>
                  <input
                    required
                    value={ledgerForm.note}
                    onChange={(event) => setLedgerForm({ ...ledgerForm, note: event.target.value })}
                    placeholder="Payment reference or adjustment reason"
                    className={inputCls}
                  />
                </label>
              </>
            )}

            {modal === "deal" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Contact (optional)</span>
                  {selectedContact && (
                    <button
                      type="button"
                      onClick={() => setDealForm({ ...dealForm, contactId: "" })}
                      className="text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      Use account only
                    </button>
                  )}
                </div>
                <input
                  value={contactSearch}
                  onChange={(event) => setContactSearch(event.target.value)}
                  placeholder="Search active-client contacts by name or company"
                  className={inputCls}
                />
                {selectedContact ? (
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                    <span className="text-xs font-medium text-slate-800">
                      {contactName(selectedContact)}
                      {selectedContact.company ? ` · ${selectedContact.company}` : ""}
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                ) : (
                  contactSearch && (
                    <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1">
                      {filteredContacts.map((contact) => (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => {
                            setDealForm({ ...dealForm, contactId: contact.id });
                            setContactSearch("");
                          }}
                          className="block w-full rounded-md px-3 py-2 text-left text-xs hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          {contactName(contact)}
                          {contact.company && <span className="ml-2 text-slate-500">{contact.company}</span>}
                        </button>
                      ))}
                    </div>
                  )
                )}
              </div>
            )}

            {modal === "deal" && (
              <label className="block space-y-1">
                <span className={labelCls}>Notes</span>
                <textarea
                  rows={3}
                  value={dealForm.notes}
                  onChange={(event) => setDealForm({ ...dealForm, notes: event.target.value })}
                  className={inputCls}
                />
              </label>
            )}

            <div className="flex justify-end gap-2 border-t border-[#E5E7EB] pt-4">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-[7px] border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#1F2329] transition-colors hover:bg-[#F7F8F9] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isWorking}
                className="rounded-[7px] bg-[#0D0E11] px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#23262F] disabled:opacity-45 cursor-pointer"
              >
                {isWorking
                  ? "Saving…"
                  : modal === "deal"
                  ? "Save deal"
                  : modal === "ledger"
                  ? "Post entry"
                  : "Save destination"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
