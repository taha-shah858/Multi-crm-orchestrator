"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PasswordInput from "@/components/auth/PasswordInput";
import { PASSWORD_REQUIREMENTS, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/lib/auth/credential-policy";
import {
  Activity,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Clock3,
  DatabaseZap,
  Mail,
  Network,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { AdminDashboardData } from "@/lib/admin/admin-types";
import {
  EmptyState,
  InlineAlert,
  PageHeader,
  SegmentedControl,
  SlideOverDrawer,
  StatusBadge,
  TableSkeleton,
  UI,
} from "@/components/ui/DesignSystem";
import { useAdminWorkspaceUser } from "@/components/admin/AdminWorkspaceShell";
import { readApiJson } from "@/lib/http/client-api";
import { fetchCachedApiJson, getCachedApiValue, invalidateApiCache } from "@/lib/http/client-cache";
import {
  InteractiveBarChart,
  InteractiveDonutChart,
  PayoutBreakdownBar,
} from "@/components/ui/Charts";
import { AdminIntegrationManager } from "@/components/admin/AdminIntegrationManager";
import { AdminProductsView } from "@/components/admin/AdminProductsView";
import { ClientScoringRulesEditor } from "@/components/admin/ClientScoringRulesEditor";
import TwilioSetup from "@/components/admin/TwilioSetup";
import ZohoConnectionRequests from "@/components/admin/ZohoConnectionRequests";
import {
  ReconciliationControls,
  currencySummary,
  downloadCommissionReport,
  reportQuery,
  type ReportDates,
} from "@/components/operations/ReconciliationControls";
import { effectiveTimeSeconds, formatTrackedTime } from "@/lib/operations/time-tracking-policy";

export type AdminView =
  | "dashboard"
  | "agents"
  | "clients"
  | "products"
  | "assignments"
  | "operations"
  | "commissions"
  | "analytics"
  | "integrations"
  | "audit";

const headings: Record<AdminView, { title: string; description?: string }> = {
  dashboard: {
    title: "Company Command Center",
    description: "Real-time overview of team capacity, CRM sync health, and company audit activity.",
  },
  agents: {
    title: "Agents & Team",
    description: "Invite team members, manage workspace roles, and control active access.",
  },
  clients: {
    title: "Client Accounts",
    description: "Manage multi-tenant client workspaces, scoring rubrics, and integration permissions.",
  },
  products: {
    title: "Client Products",
    description: "Manage each client's sellable products, pricing, and default commission rates.",
  },
  assignments: {
    title: "Client Assignments",
    description: "Control which sales agents can access each client account.",
  },
  operations: {
    title: "Company Sales Operations",
    description: "Monitor tracked time coverage and operational work logs across all clients.",
  },
  commissions: {
    title: "Commissions & Reconciliation",
    description: "Set per-client commission rates, reconcile payouts, and export ledger reports.",
  },
  analytics: {
    title: "Business Analytics",
    description: "Compare canonical contact footprint and assigned capacity across client tenants.",
  },
  integrations: {
    title: "Integrations & Sync Health",
    description: "Connect HubSpot and Zoho CRM accounts, configure Twilio numbers, and audit sync runs.",
  },
  audit: {
    title: "Audit Logs",
    description: "Review security, administration, synchronization, and manual-override activity.",
  },
};

const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(
    cents / 100,
  );
const dateTime = (value: string | null) => (value ? new Date(value).toLocaleString() : "—");

export default function AdminWorkspacePage({ view }: { view: AdminView }) {
  const user = useAdminWorkspaceUser();
  const [reportDates, setReportDates] = useState<ReportDates>({ from: "", to: "" });
  const dashboardUrl = `/api/admin/dashboard?${
    view === "commissions" ? reportQuery({ from: reportDates.from, to: reportDates.to }) : ""
  }`;
  const adminCacheScope = `admin:${user.organizationId}`;
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(() =>
    getCachedApiValue<AdminDashboardData>(adminCacheScope, dashboardUrl),
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    invalidateApiCache("/api/admin/dashboard", adminCacheScope);
    setRefreshKey((value) => value + 1);
  }, [adminCacheScope]);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null);
    const cached = getCachedApiValue<AdminDashboardData>(adminCacheScope, dashboardUrl);
    if (cached) setDashboard(cached);
    const load = async () => {
      try {
        const payload = await fetchCachedApiJson<AdminDashboardData & { success: true }>(
          adminCacheScope,
          dashboardUrl,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setDashboard(payload);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "The admin workspace could not be loaded.");
        }
      }
    };
    void load();
    return () => controller.abort();
  }, [refreshKey, adminCacheScope, dashboardUrl]);

  const mutate = useCallback(
    async (
      url: string,
      method: "POST" | "PATCH" | "DELETE",
      body: Record<string, unknown>,
      successMessage: string,
    ) => {
      setError(null);
      setNotice(null);
      try {
        const response = await fetch(url, {
          method,
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        await readApiJson(response);
        setNotice(successMessage);
        refresh();
        return true;
      } catch (reason) {
        setError(
          reason instanceof Error ? reason.message : "The administrative change could not be saved.",
        );
        return false;
      }
    },
    [refresh],
  );

  const heading = headings[view];

  return (
    <div className={UI.pageContainer}>
      <PageHeader
        title={heading.title}
        description={heading.description}
        icon={<ShieldCheck className="h-4 w-4" />}
        actions={
          <button type="button" onClick={refresh} className={UI.btnSecondary}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {view === "commissions" && (
        <ReconciliationControls dates={reportDates} onChange={setReportDates}>
          <button
            type="button"
            disabled={!dashboard?.summary.recordCount}
            onClick={async () => {
              try {
                await downloadCommissionReport(
                  `/api/admin/commissions/export?${reportQuery(reportDates)}`,
                );
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Report export failed.");
              }
            }}
            className={UI.btnSecondary}
          >
            Export commissions CSV
          </button>
        </ReconciliationControls>
      )}

      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {notice && <InlineAlert tone="success">{notice}</InlineAlert>}
      {!dashboard && !error && <LoadingState />}
      {dashboard && (
        <ViewContent
          view={view}
          dashboard={dashboard}
          canManage={user.role === "ADMIN"}
          mutate={mutate}
        />
      )}
    </div>
  );
}

function ViewContent({
  view,
  dashboard,
  canManage,
  mutate,
}: {
  view: AdminView;
  dashboard: AdminDashboardData;
  canManage: boolean;
  mutate: (
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body: Record<string, unknown>,
    successMessage: string,
  ) => Promise<boolean>;
}) {
  if (view === "agents") return <AgentsView dashboard={dashboard} canManage={canManage} mutate={mutate} />;
  if (view === "clients") return <ClientsView dashboard={dashboard} canManage={canManage} mutate={mutate} />;
  if (view === "products") return <AdminProductsView dashboard={dashboard} canManage={canManage} mutate={mutate} />;
  if (view === "assignments") return <AssignmentsView dashboard={dashboard} canManage={canManage} mutate={mutate} />;
  if (view === "operations") return <OperationsView dashboard={dashboard} />;
  if (view === "commissions") return <CommissionsView dashboard={dashboard} canManage={canManage} mutate={mutate} />;
  if (view === "analytics") return <AnalyticsView dashboard={dashboard} />;
  if (view === "integrations") return <IntegrationsView dashboard={dashboard} />;
  if (view === "audit") return <AuditView dashboard={dashboard} />;
  return <DashboardView dashboard={dashboard} />;
}

function DashboardView({ dashboard }: { dashboard: AdminDashboardData }) {
  return (
    <div className="space-y-5">
      <Metrics dashboard={dashboard} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          className="xl:col-span-7"
          icon={Users}
          title="Team and client coverage"
          detail={`${dashboard.summary.activeAgents} active agents across ${dashboard.clients.length} client accounts`}
        >
          <div className="divide-y divide-[#F1F3F5]">
            {dashboard.agents.slice(0, 8).map((agent) => (
              <AgentRow key={agent.id} agent={agent} />
            ))}
            {dashboard.agents.length === 0 && <Empty text="No team members yet." />}
          </div>
        </Panel>
        <Panel className="xl:col-span-5" icon={Network} title="Latest sync health">
          <div className="divide-y divide-[#F1F3F5]">
            {dashboard.syncRuns.slice(0, 8).map((run) => (
              <SyncRunRow key={run.id} run={run} />
            ))}
            {dashboard.syncRuns.length === 0 && (
              <Empty text="No synchronization runs recorded." />
            )}
          </div>
        </Panel>
      </div>
      <Panel icon={Activity} title="Recent administrative activity" detail="Company audit trail">
        <AuditRows audits={dashboard.audits.slice(0, 10)} />
      </Panel>
    </div>
  );
}

function AgentsView({ dashboard, canManage, mutate }: AdminManageProps) {
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [invitations, setInvitations] = useState<
    Array<{ id: string; email: string; role: string; expiresAt: string; isExpired: boolean }>
  >([]);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [tableFilter, setTableFilter] = useState<"all" | "active" | "invites">("all");
  const user = useAdminWorkspaceUser();

  const loadInvitations = useCallback(async () => {
    setLoadingInvites(true);
    try {
      const response = await fetch("/api/members", { cache: "no-store" });
      const data = await readApiJson<{
        success: boolean;
        invitations: Array<{ id: string; email: string; role: string; expiresAt: string; isExpired: boolean }>;
      }>(response);
      if (data?.invitations) setInvitations(data.invitations);
    } catch {
      // Ignore background load error
    } finally {
      setLoadingInvites(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInvitations();
  }, [loadInvitations]);

  const handleRevokeUser = async (userId: string, userName: string) => {
    if (!confirm(`Are you sure you want to revoke all access and terminate active sessions for ${userName}?`)) return;
    const success = await mutate(`/api/members/${userId}`, "DELETE", {}, `Revoked access for ${userName}.`);
    if (success) {
      void loadInvitations();
    }
  };

  const handleRevokeInvitation = async (invitationId: string, email: string) => {
    if (!confirm(`Cancel pending invitation for ${email}?`)) return;
    try {
      const res = await fetch(`/api/members/invitations/${invitationId}`, { method: "DELETE" });
      await readApiJson(res);
      void loadInvitations();
    } catch {
      // Handled
    }
  };

  const pendingInvitesCount = invitations.filter((i) => !i.isExpired).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<"all" | "active" | "invites">
          value={tableFilter}
          onChange={setTableFilter}
          options={[
            { value: "all", label: "All members", count: dashboard.agents.length + pendingInvitesCount },
            { value: "active", label: "Active", count: dashboard.agents.filter((a) => a.status === "ACTIVE").length },
            { value: "invites", label: "Pending invites", count: pendingInvitesCount },
          ]}
        />
        {canManage && (
          <button type="button" onClick={() => setIsInviteModalOpen(true)} className={UI.btnPrimary}>
            <UserPlus className="h-3.5 w-3.5" />
            Invite member
          </button>
        )}
      </div>

      {loadingInvites && (
        <p role="status" className="text-[12px] text-[#606673]">
          Loading invitations…
        </p>
      )}

      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="overflow-x-auto">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Assigned clients</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tableFilter !== "invites" &&
                dashboard.agents.map((agent) => {
                  const isSelf = agent.id === user.id;
                  return (
                    <tr key={agent.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-[#F7F8F9] text-[11px] font-semibold text-[#0D0E11]">
                            {agent.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-medium text-[#0D0E11]">
                              <span className="truncate">{agent.name}</span>
                              {isSelf && (
                                <span className="rounded border border-[#C7D2FE] bg-[#EEF2FF] px-1.5 py-0.2 text-[10px] font-medium text-[#3730A3]">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11.5px] text-[#606673]">{agent.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge
                          dot={false}
                          tone={agent.role === "ADMIN" ? "info" : agent.role === "MANAGER" ? "warning" : "neutral"}
                          label={
                            agent.role === "ADMIN"
                              ? "Admin"
                              : agent.role === "MANAGER"
                              ? "Manager"
                              : "Sales Agent"
                          }
                        />
                      </td>
                      <td>
                        <StatusBadge
                          tone={agent.status === "ACTIVE" ? "success" : "danger"}
                          label={agent.status === "ACTIVE" ? "Active" : agent.status}
                        />
                      </td>
                      <td>
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {agent.clientAccess.length > 0 ? (
                            agent.clientAccess.map((access) => (
                              <span
                                key={access.clientAccount.id}
                                className="rounded border border-[#E5E7EB] bg-[#F7F8F9] px-1.5 py-0.5 text-[11px] font-medium text-[#4B5162]"
                              >
                                {access.clientAccount.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11.5px] text-[#9CA3AF]">No assigned clients</span>
                          )}
                        </div>
                      </td>
                      <td className="text-right">
                        {canManage && !isSelf ? (
                          <button
                            type="button"
                            onClick={() => handleRevokeUser(agent.id, agent.name)}
                            title="Revoke member access and terminate all sessions"
                            className={UI.btnDanger}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Revoke access
                          </button>
                        ) : isSelf ? (
                          <span className="text-[11.5px] text-[#9CA3AF]">Current session</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}

              {tableFilter !== "active" &&
                invitations.map((inv) => (
                  <tr key={inv.id} className="bg-[#F9FAFB]/60">
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-[#F7F8F9] text-[#4B5162]">
                          <Mail className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#0D0E11]">{inv.email}</p>
                          <p className="text-[11px] tabular-nums text-[#606673]">
                            Expires {new Date(inv.expiresAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        dot={false}
                        tone={inv.role === "ADMIN" ? "info" : inv.role === "MANAGER" ? "warning" : "neutral"}
                        label={
                          inv.role === "ADMIN"
                            ? "Admin"
                            : inv.role === "MANAGER"
                            ? "Manager"
                            : "Sales Agent"
                        }
                      />
                    </td>
                    <td>
                      <StatusBadge
                        dot={false}
                        tone="warning"
                        label={
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Pending invite
                          </span>
                        }
                      />
                    </td>
                    <td className="text-[11.5px] text-[#606673]">
                      Invitation link dispatched · Awaiting acceptance
                    </td>
                    <td className="text-right">
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleRevokeInvitation(inv.id, inv.email)}
                          title="Revoke / Cancel Invitation"
                          className={UI.btnSecondary}
                        >
                          <X className="h-3.5 w-3.5" />
                          Revoke invite
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {dashboard.agents.length === 0 && invitations.length === 0 && (
            <div className="p-5">
              <EmptyState compact title="No members or invitations" />
            </div>
          )}
        </div>
      </section>

      <SlideOverDrawer
        open={isInviteModalOpen}
        onClose={() => {
          setIsInviteModalOpen(false);
          void loadInvitations();
        }}
        title="Add team member"
        subtitle="Send an expiring invitation link or provision credentials directly."
      >
        <InviteMemberContent
          clients={dashboard.clients}
          mutate={mutate}
          onClose={() => {
            setIsInviteModalOpen(false);
            void loadInvitations();
          }}
        />
      </SlideOverDrawer>
    </div>
  );
}

function InviteMemberContent({
  clients,
  mutate,
  onClose,
}: {
  clients: AdminDashboardData["clients"];
  mutate: AdminManageProps["mutate"];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"invite" | "provision">("invite");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"AGENT" | "MANAGER" | "ADMIN">("AGENT");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingInvite(true);
    setInviteError(null);
    setInviteNotice(null);

    try {
      const response = await fetch("/api/members/invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await readApiJson<{ success?: boolean; message?: string }>(response);
      if (data?.success) {
        setInviteNotice(data.message || `Invitation dispatched to ${inviteEmail}.`);
        setInviteEmail("");
        setTimeout(() => onClose(), 1200);
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Failed to send invitation.");
    } finally {
      setSendingInvite(false);
    }
  };

  return (
    <div className="space-y-4">
      <SegmentedControl<"invite" | "provision">
        value={tab}
        onChange={setTab}
        options={[
          { value: "invite", label: "Send email invite" },
          { value: "provision", label: "Manual provisioning" },
        ]}
      />

      {tab === "invite" ? (
        <form onSubmit={handleSendInvite} className="space-y-4">
          <p className="text-[12.5px] leading-relaxed text-[#606673]">
            Send an encrypted invitation link valid for 48 hours. The invitee will set up their name and password to join your workspace.
          </p>

          {inviteError && <InlineAlert tone="error">{inviteError}</InlineAlert>}
          {inviteNotice && <InlineAlert tone="success">{inviteNotice}</InlineAlert>}

          <label className="block space-y-1">
            <span className={UI.label}>Email address</span>
            <input
              type="email"
              required
              placeholder="teammate@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className={UI.input}
            />
          </label>

          <label className="block space-y-1">
            <span className={UI.label}>Role</span>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MANAGER" | "AGENT")}
              className={UI.input}
            >
              <option value="AGENT">Sales Agent</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Administrator</option>
            </select>
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] pt-4">
            <button type="button" onClick={onClose} className={UI.btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={sendingInvite} className={UI.btnPrimary}>
              <Send className="h-3.5 w-3.5" />
              {sendingInvite ? "Sending…" : "Send email invite"}
            </button>
          </div>
        </form>
      ) : (
        <NewUserForm clients={clients} mutate={mutate} onComplete={onClose} />
      )}
    </div>
  );
}

function ClientsView({ dashboard, canManage, mutate }: AdminManageProps) {
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editBrandName, setEditBrandName] = useState("");
  const [isSavingRename, setIsSavingRename] = useState(false);

  const startRename = (client: AdminDashboardData["clients"][number]) => {
    setEditingClientId(client.id);
    setEditName(client.name);
    setEditBrandName(client.brandName);
  };

  const cancelRename = () => {
    setEditingClientId(null);
    setEditName("");
    setEditBrandName("");
  };

  const saveRename = async (client: AdminDashboardData["clients"][number]) => {
    const trimmedName = editName.trim();
    const trimmedBrand = editBrandName.trim();
    if (!trimmedName) return;
    if (trimmedName === client.name && (!trimmedBrand || trimmedBrand === client.brandName)) {
      cancelRename();
      return;
    }
    setIsSavingRename(true);
    try {
      const ok = await mutate(
        `/api/admin/clients/${client.id}`,
        "PATCH",
        {
          name: trimmedName,
          ...(trimmedBrand ? { brandName: trimmedBrand } : {}),
        },
        `Client account renamed to ${trimmedName}.`,
      );
      if (ok) cancelRename();
    } finally {
      setIsSavingRename(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <Panel
        className="xl:col-span-8"
        icon={Building2}
        title="Client portfolio"
        detail={`${dashboard.clients.length} configured tenant workspaces`}
      >
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
          {dashboard.clients.map((client) => {
            const isEditing = editingClientId === client.id;
            return (
            <div
              key={client.id}
              className="space-y-3 rounded-[9px] border border-[#E5E7EB] bg-[#F9FAFB]/70 p-3.5"
            >
              {isEditing ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveRename(client);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") cancelRename();
                  }}
                  className="space-y-2"
                >
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#606673]">
                      Client account name
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      autoFocus
                      required
                      placeholder="Client account name"
                      className={UI.inputCompact}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#606673]">
                      Brand name
                    </label>
                    <input
                      type="text"
                      value={editBrandName}
                      onChange={(event) => setEditBrandName(event.target.value)}
                      placeholder="Brand name"
                      className={UI.inputCompact}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="submit"
                      disabled={isSavingRename || !editName.trim()}
                      className={`${UI.btnPrimary} !px-2.5 !py-1 !text-[11.5px]`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isSavingRename ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelRename}
                      disabled={isSavingRename}
                      className={`${UI.btnSecondary} !px-2.5 !py-1 !text-[11.5px]`}
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[13.5px] font-semibold text-[#0D0E11]">{client.name}</p>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => startRename(client)}
                          aria-label={`Edit name for ${client.name}`}
                          title="Edit client name"
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#9CA3AF] transition-colors hover:bg-[#E5E7EB]/70 hover:text-[#0D0E11] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="truncate text-[12px] text-[#606673]">{client.brandName}</p>
                  </div>
                  <StatusBadge
                    tone={client.status === "ACTIVE" ? "success" : "neutral"}
                    label={client.status}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5 text-[11.5px] tabular-nums text-[#4B5162]">
                <span>{client._count.contacts} contacts</span>
                <span>{client._count.agentAssignments} assignments</span>
                <span>{client.integrationConnections.length} integrations</span>
                <span className="truncate">{client.communicationIdentity || "No comms identity"}</span>
              </div>
              {canManage && (
                <div className="space-y-2 border-t border-[#E5E7EB] pt-2.5">
                  <select
                    aria-label={`Status for ${client.name}`}
                    value={client.status}
                    onChange={(event) =>
                      void mutate(
                        `/api/admin/clients/${client.id}`,
                        "PATCH",
                        { status: event.target.value },
                        `${client.name} status updated.`,
                      )
                    }
                    className={UI.inputCompact}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                  <label className="flex items-center gap-2 rounded-[7px] border border-[#E5E7EB] bg-white px-2.5 py-2 text-[12px] text-[#4B5162] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={client.allowAgentIntegrationManagement}
                      onChange={(event) =>
                        void mutate(
                          `/api/admin/clients/${client.id}`,
                          "PATCH",
                          { allowAgentIntegrationManagement: event.target.checked },
                          `${client.name} integration permission updated.`,
                        )
                      }
                      className="rounded border-[#D1D5DB] text-[#4F46E5] focus:ring-[#4F46E5]"
                    />
                    Allow assigned agents to connect integrations
                  </label>
                  <ClientScoringRulesEditor
                    clientId={client.id}
                    clientName={client.name}
                    initialConfig={client.leadScoringConfig}
                    mutate={mutate}
                  />
                </div>
              )}
            </div>
            );
          })}
        </div>
      </Panel>
      <Panel
        className="xl:col-span-4"
        icon={Building2}
        title={canManage ? "Add client account" : "Portfolio governance"}
        detail={canManage ? undefined : "Only Administrators can create or change clients"}
      >
        <div className="p-4">
          {canManage ? <NewClientForm mutate={mutate} /> : <ReadOnlyNotice />}
        </div>
      </Panel>
    </div>
  );
}

function AssignmentsView({ dashboard, canManage, mutate }: AdminManageProps) {
  const assignable = dashboard.agents.filter((agent) => agent.role === "AGENT");
  return (
    <Panel icon={CheckCircle2} title="Agent-to-client access matrix">
      <div className="divide-y divide-[#F1F3F5]">
        {assignable.map((agent) => (
          <AssignmentRow
            key={agent.id}
            agent={agent}
            clients={dashboard.clients}
            canManage={canManage}
            mutate={mutate}
          />
        ))}
        {assignable.length === 0 && <Empty text="No sales agents have been created." />}
      </div>
    </Panel>
  );
}

function OperationsView({ dashboard }: { dashboard: AdminDashboardData }) {
  const byAgent = useMemo(() => {
    const totals = new Map<string, number>();
    dashboard.timeLogs.forEach((log) =>
      totals.set(
        log.user?.name ?? "Unassigned",
        (totals.get(log.user?.name ?? "Unassigned") ?? 0) + log.minutes,
      ),
    );
    return Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  }, [dashboard.timeLogs]);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <Panel
        className="xl:col-span-4"
        icon={Clock3}
        title="Time coverage"
        detail="Company totals by agent"
      >
        <div className="divide-y divide-[#F1F3F5]">
          {byAgent.map(([name, minutes]) => (
            <div key={name} className="flex items-center justify-between px-4 py-2.5 text-[12.5px]">
              <span className="font-medium text-[#0D0E11]">{name}</span>
              <span className="font-mono font-semibold tabular-nums text-[#4F46E5]">
                {(minutes / 60).toFixed(1)}h
              </span>
            </div>
          ))}
          {byAgent.length === 0 && <Empty text="No time logs recorded yet." />}
        </div>
      </Panel>
      <Panel
        className="xl:col-span-8"
        icon={BarChart3}
        title="Recent operational logs"
        detail="Automatic work sessions and manual entries across all clients"
      >
        <DataTable
          headers={["Agent", "Client", "Description", "Duration (mm:ss)", "Source", "Logged"]}
          rows={dashboard.timeLogs.map((log) => [
            log.user?.name ?? "Unassigned",
            log.clientAccount.name,
            log.description,
            formatTrackedTime(effectiveTimeSeconds(log)),
            `${log.source === "AUTO" ? "Automatic" : "Manual"}${
              log.isManualOverride ? " · Corrected" : ""
            }`,
            dateTime(log.loggedAt),
          ])}
        />
      </Panel>
    </div>
  );
}

function CommissionsView({ dashboard, canManage, mutate }: AdminManageProps) {
  const agents = useMemo(
    () =>
      dashboard.agents.filter(
        (agent) => agent.role === "AGENT" && agent.clientAccess.length > 0,
      ),
    [dashboard.agents],
  );
  const [selectedAgentId, setSelectedAgentId] = useState(agents[0]?.id ?? "");
  const activeAgent = agents.find((agent) => agent.id === selectedAgentId) ?? agents[0] ?? null;

  const totalReceivedCents = dashboard.summary.currencyTotals.reduce(
    (sum, t) => sum + t.receivedCents,
    0,
  );
  const totalPendingCents = dashboard.summary.currencyTotals.reduce(
    (sum, t) => sum + t.pendingCents,
    0,
  );

  return (
    <div className="space-y-5">
      <Metrics dashboard={dashboard} />
      <PayoutBreakdownBar
        receivedCents={totalReceivedCents}
        pendingCents={totalPendingCents}
        receivedLabel={currencySummary(dashboard.summary.currencyTotals, "receivedCents")}
        pendingLabel={currencySummary(dashboard.summary.currencyTotals, "pendingCents")}
      />
      <section className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
        <div className="flex flex-col gap-2.5 border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <CircleDollarSign className="h-4 w-4 text-[#4B5162]" />
            <h2 className="text-[13px] font-semibold text-[#0D0E11]">Agent commission rates</h2>
          </div>
          {agents.length > 0 && (
            <select
              aria-label="Select agent"
              value={activeAgent?.id ?? ""}
              onChange={(event) => setSelectedAgentId(event.target.value)}
              className={`${UI.inputCompact} w-52`}
            >
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name} ({agent.clientAccess.length})
                </option>
              ))}
            </select>
          )}
        </div>
        {!activeAgent ? (
          <Empty text="No agent-to-client assignments yet. Assign agents to clients first." />
        ) : (
          <div className="divide-y divide-[#F1F3F5] px-4">
            {activeAgent.clientAccess.map((access) => (
              <CommissionRateRow
                key={`${activeAgent.id}:${access.clientAccount.id}`}
                agent={activeAgent}
                access={access}
                clientProducts={(dashboard.products ?? []).filter(
                  (p) => p.clientAccountId === access.clientAccount.id && p.isActive,
                )}
                canManage={canManage}
                mutate={mutate}
              />
            ))}
          </div>
        )}
      </section>

      <Panel
        icon={CircleDollarSign}
        title="Company commission ledger"
        detail={`Showing ${dashboard.commissions.length} of ${dashboard.summary.recordCount} records. Totals and CSV export include every matching commission.`}
      >
        <DataTable
          headers={[
            "Agent",
            "Client",
            "Deal",
            "Products",
            "Deal value",
            "Rate",
            "Source",
            "Expected",
            "Received",
            "Status",
          ]}
          rows={dashboard.commissions.map((record) => [
            record.user?.name ?? "Unassigned",
            record.clientAccount.name,
            record.deal?.title ?? "Manual commission",
            record.deal?.dealProducts?.length
              ? record.deal.dealProducts
                  .map((p) => `${p.quantity > 1 ? `${p.quantity}x ` : ""}${p.productNameSnapshot}`)
                  .join(", ")
              : "—",
            money(record.deal?.valueCents ?? 0, record.currency),
            record.deal?.commissionRate == null ? "—" : `${record.deal.commissionRate}%`,
            record.source === "CRM" ? "CRM Closed Won" : "Manual",
            money(record.expectedCents, record.currency),
            money(record.receivedCents, record.currency),
            record.status,
          ])}
        />
      </Panel>
    </div>
  );
}

function CommissionRateRow({
  agent,
  access,
  clientProducts,
  canManage,
  mutate,
}: {
  agent: AdminDashboardData["agents"][number];
  access: AdminDashboardData["agents"][number]["clientAccess"][number];
  clientProducts: AdminDashboardData["products"];
  canManage: boolean;
  mutate: AdminManageProps["mutate"];
}) {
  const [rate, setRate] = useState(
    access.commissionRate == null ? "" : String(access.commissionRate),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRate(access.commissionRate == null ? "" : String(access.commissionRate));
  }, [access.commissionRate]);

  const save = async (nextRate: string) => {
    setSaving(true);
    await mutate(
      "/api/admin/commissions/rates",
      "PATCH",
      {
        userId: agent.id,
        clientAccountId: access.clientAccount.id,
        commissionRate: nextRate.trim() === "" ? null : Number(nextRate),
      },
      nextRate.trim() === ""
        ? `Cleared custom commission rate for ${agent.name} on ${access.clientAccount.name}.`
        : `Updated commission rate to ${nextRate}% for ${agent.name} on ${access.clientAccount.name}.`,
    );
    setSaving(false);
  };

  const fallbackRate = agent.defaultCommissionRate ?? 10;
  const clientEffectiveRate = access.commissionRate ?? fallbackRate;

  return (
    <div className="py-3 space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="truncate text-[12.5px] font-semibold text-[#0D0E11]">
            {access.clientAccount.name}
          </p>
          <p className="text-[11px] text-[#606673]">
            Client fallback rate for {agent.name}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              disabled={!canManage || saving}
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              placeholder={`Default (${fallbackRate}%)`}
              aria-label={`Commission percentage for ${agent.name} on ${access.clientAccount.name}`}
              className={`${UI.inputCompact} w-32 pr-6 tabular-nums`}
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11.5px] text-[#9CA3AF]">
              %
            </span>
          </div>
          <button
            type="button"
            disabled={!canManage || saving}
            onClick={() => void save(rate)}
            className={UI.btnPrimary}
          >
            {saving ? "Saving…" : "Save"}
          </button>
          {access.commissionRate != null && canManage && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save("")}
              className={UI.btnSecondary}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {clientProducts.length > 0 && (
        <div className="ml-3 space-y-1.5 border-l-2 border-[#E5E7EB] pl-3">
          {clientProducts.map((product) => (
            <ProductCommissionRateRow
              key={`${agent.id}:${product.id}`}
              agent={agent}
              product={product}
              fallbackRate={product.defaultCommissionRate ?? clientEffectiveRate}
              canManage={canManage}
              mutate={mutate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductCommissionRateRow({
  agent,
  product,
  fallbackRate,
  canManage,
  mutate,
}: {
  agent: AdminDashboardData["agents"][number];
  product: AdminDashboardData["products"][number];
  fallbackRate: number;
  canManage: boolean;
  mutate: AdminManageProps["mutate"];
}) {
  const existingOverride = product.agentCommissionRates.find((r) => r.userId === agent.id);
  const [rate, setRate] = useState(
    existingOverride == null ? "" : String(existingOverride.commissionRate),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRate(existingOverride == null ? "" : String(existingOverride.commissionRate));
  }, [existingOverride]);

  const save = async (nextRate: string) => {
    setSaving(true);
    await mutate(
      "/api/admin/commissions/product-rates",
      "PATCH",
      {
        userId: agent.id,
        productId: product.id,
        commissionRate: nextRate.trim() === "" ? null : Number(nextRate),
      },
      nextRate.trim() === ""
        ? `Reset ${product.name} commission rate for ${agent.name}.`
        : `Set ${product.name} commission to ${nextRate}% for ${agent.name}.`,
    );
    setSaving(false);
  };

  return (
    <div className="flex flex-col gap-1.5 py-1 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate text-[12px] font-medium text-[#374151]">
          {product.name}
          {product.sku ? <span className="ml-1.5 font-mono text-[10.5px] text-[#6B7280]">({product.sku})</span> : null}
        </p>
        <p className="text-[11px] text-[#606673]">
          {money(product.unitPriceCents, product.currency)}
          {product.defaultCommissionRate != null ? ` · Product default ${product.defaultCommissionRate}%` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="relative">
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            disabled={!canManage || saving}
            value={rate}
            onChange={(event) => setRate(event.target.value)}
            placeholder={`Inherits (${fallbackRate}%)`}
            aria-label={`Commission percentage for ${agent.name} on ${product.name}`}
            className={`${UI.inputCompact} w-32 pr-6 tabular-nums`}
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11.5px] text-[#9CA3AF]">
            %
          </span>
        </div>
        <button
          type="button"
          disabled={!canManage || saving}
          onClick={() => void save(rate)}
          className={UI.btnSecondary}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {existingOverride != null && canManage && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void save("")}
            className={UI.btnSecondary}
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

function AnalyticsView({ dashboard }: { dashboard: AdminDashboardData }) {
  const contactBars = [...dashboard.clients]
    .sort((a, b) => b._count.contacts - a._count.contacts)
    .map((client) => ({
      id: client.id,
      label: client.name,
      value: client._count.contacts,
      displayValue: client._count.contacts.toLocaleString(),
      meta: `${client._count.agentAssignments} assigned agent${client._count.agentAssignments === 1 ? "" : "s"}`,
    }));

  const coveredClients = dashboard.clients.filter((c) => c._count.agentAssignments > 0).length;
  const uncoveredClients = Math.max(0, dashboard.clients.length - coveredClients);

  const totalReceivedCents = dashboard.summary.currencyTotals.reduce(
    (sum, t) => sum + t.receivedCents,
    0,
  );
  const totalPendingCents = dashboard.summary.currencyTotals.reduce(
    (sum, t) => sum + t.pendingCents,
    0,
  );
  const totalExpectedCents = totalReceivedCents + totalPendingCents;
  const collectedPct =
    totalExpectedCents > 0 ? Math.round((totalReceivedCents / totalExpectedCents) * 100) : 0;

  return (
    <div className="space-y-5">
      <Metrics dashboard={dashboard} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          className="xl:col-span-7"
          icon={BarChart3}
          title="Contact footprint by client"
          detail="Canonical contacts across each tenant workspace"
        >
          <InteractiveBarChart
            data={contactBars}
            unit="contacts"
            emptyLabel="No client accounts configured yet."
          />
        </Panel>
        <div className="space-y-5 xl:col-span-5">
          <Panel
            icon={CircleDollarSign}
            title="Commission realization"
            detail={`Expected ${currencySummary(dashboard.summary.currencyTotals, "expectedCents")}`}
          >
            <InteractiveDonutChart
              centerLabel="Collected"
              centerValue={`${collectedPct}%`}
              segments={[
                {
                  id: "received",
                  label: "Received",
                  value: totalReceivedCents,
                  displayValue: currencySummary(dashboard.summary.currencyTotals, "receivedCents"),
                  color: "#10B981",
                },
                {
                  id: "pending",
                  label: "Pending",
                  value: totalPendingCents,
                  displayValue: currencySummary(dashboard.summary.currencyTotals, "pendingCents"),
                  color: "#4F46E5",
                },
              ]}
            />
          </Panel>
          <Panel
            icon={Users}
            title="Client coverage split"
            detail="Active agent assignment health"
          >
            <InteractiveDonutChart
              centerLabel="Clients"
              centerValue={String(dashboard.clients.length)}
              segments={[
                {
                  id: "covered",
                  label: "Assigned",
                  value: coveredClients,
                  displayValue: `${coveredClients} clients`,
                  color: "#10B981",
                },
                {
                  id: "uncovered",
                  label: "Unassigned",
                  value: uncoveredClients,
                  displayValue: `${uncoveredClients} clients`,
                  color: "#F59E0B",
                },
              ]}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}

function IntegrationsView({ dashboard }: { dashboard: AdminDashboardData }) {
  return (
    <div className="space-y-5">
      <AdminIntegrationManager
        clients={dashboard.clients.map(({ id, name }) => ({ id, name }))}
      />
      <TwilioSetup />
      <ZohoConnectionRequests />
      <Panel
        icon={DatabaseZap}
        title="Synchronization runs"
        detail="Provider outcomes and record counts"
      >
        <div className="divide-y divide-[#F1F3F5]">
          {dashboard.syncRuns.map((run) => (
            <SyncRunRow key={run.id} run={run} />
          ))}
          {dashboard.syncRuns.length === 0 && (
            <Empty text="No synchronization runs recorded." />
          )}
        </div>
      </Panel>
    </div>
  );
}

function AuditView({ dashboard }: { dashboard: AdminDashboardData }) {
  return (
    <Panel
      icon={Activity}
      title="Company audit stream"
      detail="Administrative and operational events, newest first"
    >
      <AuditRows audits={dashboard.audits} />
    </Panel>
  );
}

type AdminManageProps = {
  dashboard: AdminDashboardData;
  canManage: boolean;
  mutate: (
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body: Record<string, unknown>,
    successMessage: string,
  ) => Promise<boolean>;
};

function NewUserForm({
  clients,
  mutate,
  onComplete,
}: {
  clients: AdminDashboardData["clients"];
  mutate: AdminManageProps["mutate"];
  onComplete?: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "AGENT" as "AGENT" | "MANAGER",
    clientAccountIds: [] as string[],
  });
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const saved = await mutate(
      "/api/admin/users",
      "POST",
      form,
      `${form.name} was added to the company.`,
    );
    if (saved) {
      setForm({ name: "", email: "", password: "", role: "AGENT", clientAccountIds: [] });
      if (onComplete) onComplete();
    }
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <AdminInput
        label="Full name (letters & spaces only)"
        value={form.name}
        onChange={(value) => setForm({ ...form, name: value })}
      />
      <AdminInput
        label="Email address"
        type="email"
        value={form.email}
        onChange={(value) => setForm({ ...form, email: value })}
      />
      <PasswordInput
        label="Temporary password"
        value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
        required
        placeholder="Min 8 chars (upper, lower, num, symbol)"
      />
      <label className="block space-y-1">
        <span className={UI.label}>Role</span>
        <select
          value={form.role}
          onChange={(event) => setForm({ ...form, role: event.target.value as "AGENT" | "MANAGER" })}
          className={UI.input}
        >
          <option value="AGENT">Sales Agent</option>
          <option value="MANAGER">Manager</option>
        </select>
      </label>
      <fieldset className="space-y-1.5">
        <legend className={UI.label}>Initial client access</legend>
        <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-[8px] border border-[#E5E7EB] bg-[#F7F8F9] p-2.5">
          {clients.map((client) => (
            <label
              key={client.id}
              className="flex items-center gap-2 text-[12px] text-[#4B5162] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={form.clientAccountIds.includes(client.id)}
                onChange={(event) =>
                  setForm({
                    ...form,
                    clientAccountIds: event.target.checked
                      ? [...form.clientAccountIds, client.id]
                      : form.clientAccountIds.filter((id) => id !== client.id),
                  })
                }
                className="rounded border-[#D1D5DB] text-[#4F46E5] focus:ring-[#4F46E5]"
              />
              {client.name}
            </label>
          ))}
          {clients.length === 0 && (
            <span className="text-[11.5px] text-[#9CA3AF]">No client accounts available.</span>
          )}
        </div>
      </fieldset>
      <button type="submit" disabled={saving} className={`${UI.btnPrimary} w-full`}>
        {saving ? "Provisioning…" : "Provision team member"}
      </button>
    </form>
  );
}

function NewClientForm({ mutate }: { mutate: AdminManageProps["mutate"] }) {
  const [form, setForm] = useState({ name: "", brandName: "", communicationIdentity: "" });
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const saved = await mutate(
      "/api/admin/clients",
      "POST",
      form,
      `${form.name} was added to the client portfolio.`,
    );
    if (saved) setForm({ name: "", brandName: "", communicationIdentity: "" });
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <AdminInput
        label="Client company"
        value={form.name}
        onChange={(value) => setForm({ ...form, name: value })}
      />
      <AdminInput
        label="Brand name"
        value={form.brandName}
        onChange={(value) => setForm({ ...form, brandName: value })}
      />
      <AdminInput
        label="Communication identity (optional)"
        required={false}
        value={form.communicationIdentity}
        onChange={(value) => setForm({ ...form, communicationIdentity: value })}
      />
      <button type="submit" disabled={saving} className={`${UI.btnPrimary} w-full`}>
        {saving ? "Creating…" : "Create client account"}
      </button>
    </form>
  );
}

function AssignmentRow({
  agent,
  clients,
  canManage,
  mutate,
}: {
  agent: AdminDashboardData["agents"][number];
  clients: AdminDashboardData["clients"];
  canManage: boolean;
  mutate: AdminManageProps["mutate"];
}) {
  const initial = useMemo(
    () => agent.clientAccess.map((access) => access.clientAccount.id),
    [agent.clientAccess],
  );
  const [selected, setSelected] = useState(initial);
  const [saving, setSaving] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setSelected(initial), [initial]);

  const save = async () => {
    setSaving(true);
    await mutate(
      `/api/admin/users/${agent.id}`,
      "PATCH",
      { clientAccountIds: selected },
      `${agent.name}'s client access was updated.`,
    );
    setSaving(false);
  };

  const unchanged = JSON.stringify([...selected].sort()) === JSON.stringify([...initial].sort());

  return (
    <div className="space-y-3 px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-[#0D0E11]">{agent.name}</p>
          <p className="text-[11.5px] text-[#606673]">{agent.email}</p>
        </div>
        <StatusBadge
          tone={agent.status === "ACTIVE" ? "success" : "danger"}
          label={agent.status}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {clients.map((client) => {
          const checked = selected.includes(client.id);
          return (
            <label
              key={client.id}
              className={`flex items-center gap-2 rounded-[7px] border px-2.5 py-1.5 text-[12px] transition-colors cursor-pointer ${
                checked
                  ? "border-[#C7D2FE] bg-[#EEF2FF] font-medium text-[#312E81]"
                  : "border-[#E5E7EB] bg-white text-[#4B5162] hover:bg-[#F7F8F9]"
              }`}
            >
              <input
                type="checkbox"
                disabled={!canManage}
                checked={checked}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...selected, client.id]
                      : selected.filter((id) => id !== client.id),
                  )
                }
                className="rounded border-[#D1D5DB] text-[#4F46E5] focus:ring-[#4F46E5]"
              />
              {client.name}
            </label>
          );
        })}
      </div>
      {canManage && (
        <button
          type="button"
          disabled={saving || unchanged}
          onClick={save}
          className={UI.btnPrimary}
        >
          {saving ? "Saving…" : "Save assignments"}
        </button>
      )}
    </div>
  );
}

function Metrics({ dashboard }: { dashboard: AdminDashboardData }) {
  const received = currencySummary(dashboard.summary.currencyTotals, "receivedCents");
  const pending = currencySummary(dashboard.summary.currencyTotals, "pendingCents");
  return (
    <section className="grid grid-cols-1 divide-y divide-[#E5E7EB] overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-y-0">
      <div className="px-4 py-3.5">
        <p className="text-[11.5px] font-medium text-[#606673]">Expected commission</p>
        <p className="mt-1 text-[19px] font-semibold tracking-[-0.02em] tabular-nums text-[#0D0E11]">
          {currencySummary(dashboard.summary.currencyTotals, "expectedCents")}
        </p>
      </div>
      <div className="px-4 py-3.5">
        <p className="text-[11.5px] font-medium text-[#606673]">Received / pending</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[15px] font-semibold tracking-[-0.015em] tabular-nums">
          <span className="whitespace-nowrap text-emerald-700">{received}</span>
          <span className="text-[#9CA3AF]">/</span>
          <span className="whitespace-nowrap text-[#0D0E11]">{pending}</span>
        </div>
      </div>
      <div className="px-4 py-3.5">
        <p className="text-[11.5px] font-medium text-[#606673]">Company time</p>
        <p className="mt-1 font-mono text-[19px] font-semibold tracking-[-0.02em] tabular-nums text-[#0D0E11]">
          {(dashboard.summary.activeMinutes / 60).toFixed(1)}h
        </p>
      </div>
      <div className="px-4 py-3.5">
        <p className="text-[11.5px] font-medium text-[#606673]">Active sales agents</p>
        <p className="mt-1 font-mono text-[19px] font-semibold tracking-[-0.02em] tabular-nums text-[#0D0E11]">
          {String(dashboard.summary.activeAgents)}
        </p>
      </div>
    </section>
  );
}

function Panel({
  icon: Icon,
  title,
  detail,
  className = "",
  children,
}: {
  icon: typeof Users;
  title: string;
  detail?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white ${className}`}
    >
      <div className="flex items-start gap-2 border-b border-[#E5E7EB] bg-[#F7F8F9] px-4 py-2.5">
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B5162]" />
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-[#0D0E11]">{title}</h2>
          {detail && <p className="text-[11.5px] text-[#606673]">{detail}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function AgentRow({ agent }: { agent: AdminDashboardData["agents"][number] }) {
  return (
    <div className="flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-[#F7F8F9]/70 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13px] font-medium text-[#0D0E11]">{agent.name}</p>
          <StatusBadge
            dot={false}
            tone={agent.role === "ADMIN" ? "info" : agent.role === "MANAGER" ? "warning" : "neutral"}
            label={agent.role}
          />
        </div>
        <p className="mt-0.5 truncate text-[11.5px] text-[#606673]">
          {agent.email} ·{" "}
          {agent.clientAccess.map((access) => access.clientAccount.name).join(", ") ||
            "No assigned clients"}
        </p>
      </div>
      <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-[#606673]">
        {agent._count.commissionRecords} comm · {agent._count.timeLogs} logs
      </span>
    </div>
  );
}

function SyncRunRow({ run }: { run: AdminDashboardData["syncRuns"][number] }) {
  const categories =
    run.categoryCounts && typeof run.categoryCounts === "object"
      ? Object.entries(
          run.categoryCounts as Record<
            string,
            { read?: number; created?: number; updated?: number; failed?: number }
          >,
        )
      : [];
  return (
    <div className="space-y-1.5 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-semibold text-[#0D0E11]">
            {run.clientAccount.name}
          </p>
          <p className="text-[11px] tabular-nums text-[#606673]">
            {["SALESFORCE", "PIPEDRIVE"].includes(run.provider) ? "Legacy CRM" : run.provider} ·{" "}
            {dateTime(run.startedAt)}
          </p>
        </div>
        <StatusBadge
          tone={run.status === "COMPLETED" ? "success" : "danger"}
          label={run.status}
        />
      </div>
      <p className="font-mono text-[11px] tabular-nums text-[#4B5162]">
        Read {run.recordsRead} · Created {run.recordsCreated} · Updated {run.recordsUpdated} · Failed{" "}
        {run.recordsFailed}
      </p>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {categories.map(([name, count]) => (
            <span
              key={name}
              className="rounded border border-[#E5E7EB] bg-[#F7F8F9] px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-[#4B5162]"
            >
              {name}: {count.read ?? 0} read · {count.failed ?? 0} failed
            </span>
          ))}
        </div>
      )}
      {run.errorMessage && <p className="text-[11.5px] font-medium text-rose-700">{run.errorMessage}</p>}
    </div>
  );
}

function AuditRows({ audits }: { audits: AdminDashboardData["audits"] }) {
  return (
    <div className="divide-y divide-[#F1F3F5]">
      {audits.map((audit) => (
        <div
          key={audit.id}
          className="flex flex-col gap-1 px-4 py-2.5 transition-colors hover:bg-[#F7F8F9]/70 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[#0D0E11]">
              {audit.action.replaceAll("_", " ")}
            </p>
            <p className="text-[11.5px] text-[#606673]">
              {audit.user?.name ?? "System"} · {audit.clientAccount?.name ?? "Company"} · {audit.source}
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#606673]">
            {dateTime(audit.createdAt)}
          </span>
        </div>
      ))}
      {audits.length === 0 && <Empty text="No audit activity recorded." />}
    </div>
  );
}

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  if (rows.length === 0) return <Empty text="No records are available." />;
  return (
    <div className="overflow-x-auto">
      <table className="crm-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row[0]}-${index}`}>
              {row.map((cell, cellIndex) => (
                <td
                  key={`${cell}-${cellIndex}`}
                  className={cellIndex === 0 ? "font-medium text-[#0D0E11]" : "text-[#4B5162]"}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AdminInput({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  if (type === "password") {
    return (
      <div className="space-y-1">
        <PasswordInput
          label={label}
          labelClassName={UI.label}
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          autoComplete="new-password"
          className={UI.input}
        />
        <p className="text-[11.5px] text-[#606673]">{PASSWORD_REQUIREMENTS}</p>
      </div>
    );
  }
  return (
    <label className="block space-y-1">
      <span className={UI.label}>{label}</span>
      <input
        required={required}
        type={label === "Email" ? "email" : type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={UI.input}
      />
    </label>
  );
}

function ReadOnlyNotice() {
  return (
    <InlineAlert tone="info">
      Manager access is intentionally read-only. An Administrator must perform role, assignment, or client-account changes.
    </InlineAlert>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-4 py-8 text-center text-[12.5px] text-[#606673]">{text}</p>;
}

function LoadingState() {
  return <TableSkeleton rows={5} columns={5} />;
}
