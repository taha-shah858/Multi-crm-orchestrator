import type { CurrencyTotals } from "@/lib/operations/reconciliation";
import type { LeadScoringConfig } from "@/lib/ai/lead-scoring-config";

export type AdminRole = "ADMIN" | "MANAGER" | "AGENT";

export interface AdminDashboardData {
  clients: Array<{
    id: string;
    name: string;
    brandName: string;
    communicationIdentity: string | null;
    allowAgentIntegrationManagement: boolean;
    leadScoringConfig: LeadScoringConfig | null;
    status: string;
    createdAt: string;
    integrationConnections: Array<{ id: string; provider: string; status: string; updatedAt: string }>;
    _count: { contacts: number; agentAssignments: number };
  }>;
  agents: Array<{
    id: string;
    name: string;
    email: string;
    role: AdminRole;
    status: string;
    defaultCommissionRate: number | null;
    createdAt: string;
    clientAccess: Array<{ commissionRate: number | null; clientAccount: { id: string; name: string } }>;
    _count: { commissionRecords: number; timeLogs: number };
  }>;
  commissions: Array<{
    id: string;
    expectedCents: number;
    receivedCents: number;
    currency: string;
    source: "MANUAL" | "CRM";
    status: string;
    updatedAt: string;
    clientAccount: { id: string; name: string };
    user: { id: string; name: string } | null;
    deal: {
      title: string;
      valueCents: number;
      commissionRate: number | null;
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
    } | null;
  }>;
  timeLogs: Array<{
    id: string;
    minutes: number;
    trackedSeconds: number;
    source: "MANUAL" | "AUTO";
    isManualOverride: boolean;
    description: string;
    loggedAt: string;
    clientAccount: { id: string; name: string };
    user: { id: string; name: string } | null;
  }>;
  audits: Array<{
    id: string;
    action: string;
    entityType: string;
    source: string;
    createdAt: string;
    clientAccount: { name: string } | null;
    user: { name: string; email: string } | null;
  }>;
  syncRuns: Array<{
    id: string;
    provider: string;
    status: string;
    recordsRead: number;
    recordsCreated: number;
    recordsUpdated: number;
    recordsFailed: number;
    categoryCounts: unknown;
    errorMessage: string | null;
    startedAt: string;
    completedAt: string | null;
    clientAccount: { id: string; name: string };
  }>;
  products: Array<{
    id: string;
    clientAccountId: string;
    name: string;
    sku: string | null;
    description: string | null;
    category: string | null;
    unitPriceCents: number;
    currency: string;
    defaultCommissionRate: number | null;
    isActive: boolean;
    createdAt: string;
    clientAccount: { id: string; name: string };
    agentCommissionRates: Array<{ id: string; userId: string; commissionRate: number }>;
    _count: { dealProducts: number };
  }>;
  summary: {
    currencyTotals: CurrencyTotals[];
    recordCount: number;
    expectedCents: number;
    receivedCents: number;
    pendingCents: number;
    dealValueCents: number;
    activeMinutes: number;
    activeSeconds: number;
    activeAgents: number;
  };
}
