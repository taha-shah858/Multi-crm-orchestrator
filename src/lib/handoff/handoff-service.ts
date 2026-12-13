import "server-only";
import type { DealHandoff } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { recordAuditEvent } from "@/lib/audit/audit-log";
import { syncHandoffToActiveCampaign } from "@/lib/integrations/activecampaign/client";
import { syncHandoffToZoho } from "@/lib/integrations/zoho/client";
import { assertClientAccess } from "@/lib/auth/auth-service";
import { assertClientMutationTarget, isClientCrmProvider, resolveClientCrmConnection, type ClientCrmProvider } from "@/lib/client-crm/connection";
import type { RequestContext, DealHandoffSummary } from "@/lib/models/canonical";
import { ensureClosedDealCommission } from "@/lib/operations/closed-deal-commission";

export interface CreateHandoffOptions {
  clientCrmProvider?: ClientCrmProvider;
  closeOutcome?: string;
  recommendedNextAction?: string;
  notes?: string;
}

export async function createDealHandoffFromAgencyDeal(
  context: RequestContext,
  dealId: string,
  options?: CreateHandoffOptions,
): Promise<DealHandoffSummary> {
  const deal = await prisma.deal.findFirst({
    where: {
      id: dealId,
      organizationId: context.user.organizationId,
    },
    include: {
      clientAccount: { select: { id: true, name: true } },
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (!deal) {
    throw new AppError("DEAL_NOT_FOUND", 404, "Agency deal was not found.", "Select a valid agency deal.");
  }

  const clientAccountId = deal.clientAccountId;
  if (!clientAccountId) {
    throw new AppError("CLIENT_CONTEXT_REQUIRED", 422, "Deal has no associated client account.", "Associate the deal with a client account before handing off.");
  }
  await assertClientAccess(context.user, clientAccountId);

  await assertClientMutationTarget(context, clientAccountId);
  const previousHandoff = await prisma.dealHandoff.findUnique({
    where: { agencyDealId_clientAccountId: { agencyDealId: deal.id, clientAccountId } },
  });
  if (previousHandoff && options?.clientCrmProvider && options.clientCrmProvider !== previousHandoff.clientCrmProvider) {
    throw new AppError("HANDOFF_TARGET_CONFLICT", 409, "Existing handoff targets a different CRM.", "This deal already has a handoff to another CRM. Review its existing destination before migrating it to Zoho.");
  }
  // Existing explicitly legacy handoffs retain their provider. New handoffs default to Zoho.
  const clientCrmProvider = options?.clientCrmProvider ?? previousHandoff?.clientCrmProvider ?? "ZOHO";
  if (!isClientCrmProvider(clientCrmProvider)) {
    throw new AppError("CRM_PROVIDER_UNAVAILABLE", 422, "Unsupported handoff provider.", "Choose a supported client CRM provider.");
  }
  const closeOutcome = options?.closeOutcome || "Client accepted proposal";
  const recommendedNextAction = options?.recommendedNextAction || "Begin onboarding";
  const notes = options?.notes || deal.notes || null;

  // Financial state is committed before attempting any external handoff.
  const commission = await prisma.$transaction(async (tx) => {
    await tx.deal.update({
      where: { id: deal.id },
      data: {
        status: "CLOSED_WON",
        closedAt: deal.closedAt || new Date(),
        notes: notes ?? deal.notes,
      },
    });
    return ensureClosedDealCommission(tx, context, deal.id);
  });
  const effectiveAgentId = commission.userId || deal.userId || context.user.id;

  // Idempotent upsert by (agencyDealId, clientAccountId)
  const handoff = await prisma.dealHandoff.upsert({
    where: {
      agencyDealId_clientAccountId: {
        agencyDealId: deal.id,
        clientAccountId,
      },
    },
    update: {
      dealName: deal.title,
      dealAmountCents: deal.valueCents,
      currency: deal.currency,
      closeStatus: "CLOSED_WON",
      closeDate: deal.closedAt || new Date(),
      closeOutcome,
      recommendedNextAction,
      notes,
      clientCrmProvider,
      lastAttemptedAt: new Date(),
    },
    create: {
      organizationId: context.user.organizationId,
      clientAccountId,
      agencyDealId: deal.id,
      agentId: effectiveAgentId,
      dealName: deal.title,
      dealAmountCents: deal.valueCents,
      currency: deal.currency,
      closeStatus: "CLOSED_WON",
      closeDate: deal.closedAt || new Date(),
      closeOutcome,
      recommendedNextAction,
      notes,
      clientCrmProvider,
      status: "PENDING",
      lastAttemptedAt: new Date(),
    },
    include: {
      clientAccount: { select: { id: true, name: true } },
      agencyDeal: { select: { id: true, title: true, valueCents: true } },
      agent: { select: { id: true, name: true, email: true } },
    },
  });

  await recordAuditEvent(context, {
    action: "DEAL_HANDOFF_CREATED",
    entityType: "DEAL_HANDOFF",
    entityId: handoff.id,
    requestId: `handoff-created-${handoff.id}`,
    source: "PLATFORM",
    clientAccountId,
    metadata: {
      agencyDealId: deal.id,
      dealName: deal.title,
      clientAccountId,
      amountCents: deal.valueCents,
      provider: clientCrmProvider,
    },
  });

  // Trigger ClickUp sync for agent's personal CRM tracker (fault isolated)
  try {
    const { syncDealToClickUp } = await import("@/lib/agent-crm/agent-sales-service");
    await syncDealToClickUp(deal.id, effectiveAgentId);
  } catch (clickUpErr) {
    console.warn("[Deal Handoff] ClickUp sync non-blocking error:", clickUpErr);
  }

  // Attempt synchronous dispatch to Client CRM
  return dispatchHandoffToClientCrm(context, handoff.id);
}

export async function dispatchHandoffToClientCrm(
  context: RequestContext,
  handoffId: string,
): Promise<DealHandoffSummary> {
  const handoff = await prisma.dealHandoff.findUnique({
    where: { id: handoffId },
    include: {
      clientAccount: { select: { id: true, name: true } },
      agencyDeal: {
        select: {
          id: true,
          title: true,
          valueCents: true,
          contactId: true,
          status: true,
          dealProducts: { orderBy: { createdAt: "asc" } },
        },
      },
      agent: { select: { id: true, name: true, email: true } },
    },
  });

  if (!handoff || handoff.organizationId !== context.user.organizationId) {
    throw new AppError("HANDOFF_NOT_FOUND", 404, "Deal handoff was not found.", "Select a valid deal handoff.");
  }
  await assertClientAccess(context.user, handoff.clientAccountId);
  if (handoff.agencyDeal.status === "CLOSED_WON") {
    await prisma.$transaction((tx) => ensureClosedDealCommission(tx, context, handoff.agencyDeal.id));
  }

  await assertClientMutationTarget(context, handoff.clientAccountId);

  if (handoff.status === "SYNCED") return formatHandoff(handoff);

  await prisma.dealHandoff.update({
    where: { id: handoff.id },
    data: { status: "SYNCING", lastAttemptedAt: new Date() },
  });

  await recordAuditEvent(context, {
    action: "DEAL_HANDOFF_SYNC_STARTED",
    entityType: "DEAL_HANDOFF",
    entityId: handoff.id,
    requestId: `handoff-sync-${handoff.id}`,
    source: "PLATFORM",
    clientAccountId: handoff.clientAccountId,
  });

  try {
    if (!isClientCrmProvider(handoff.clientCrmProvider)) {
      throw new Error("This handoff does not target a supported client CRM provider.");
    }
    const connection = await resolveClientCrmConnection(context, handoff.clientAccountId, handoff.clientCrmProvider);
    if (!connection) {
      throw new Error(`Client CRM (${handoff.clientCrmProvider}) is not connected for this client account.`);
    }

    let externalId: string;

    if (connection.provider === "ZOHO") {
      // Resolve associated contact details if available
      let customerInfo: { firstName?: string; lastName?: string; email?: string; phone?: string; company?: string; agencyContactId?: string } | undefined;
      if (handoff.agencyDeal.contactId) {
        const contact = await prisma.contact.findFirst({
          where: { id: handoff.agencyDeal.contactId, organizationId: context.user.organizationId },
        });
        if (contact) {
          customerInfo = {
            firstName: contact.firstName,
            lastName: contact.lastName,
            email: contact.email || undefined,
            phone: contact.phone || undefined,
            company: contact.company || undefined,
            agencyContactId: contact.id,
          };
        }
      }

      const result = await syncHandoffToZoho(connection, {
        agencyDealId: handoff.agencyDealId,
        clientAccountId: handoff.clientAccountId,
        dealName: handoff.dealName,
        amountCents: handoff.dealAmountCents,
        currency: handoff.currency,
        closeStatus: handoff.closeStatus,
        closeDate: handoff.closeDate.toISOString(),
        closeOutcome: handoff.closeOutcome || "Client accepted proposal",
        recommendedNextAction: handoff.recommendedNextAction || "Begin onboarding",
        agentName: handoff.agent?.name || context.user.name,
        notes: handoff.notes || undefined,
        customer: customerInfo,
        products: handoff.agencyDeal.dealProducts.map((item) => ({
          name: item.productNameSnapshot,
          sku: item.skuSnapshot,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          lineTotalCents: item.lineTotalCents,
        })),
      });

      externalId = result.externalId;
    } else {
      const result = await syncHandoffToActiveCampaign(connection, {
        agencyDealId: handoff.agencyDealId,
        clientAccountId: handoff.clientAccountId,
        dealName: handoff.dealName,
        amountCents: handoff.dealAmountCents,
        currency: handoff.currency,
        closeStatus: handoff.closeStatus,
        closeDate: handoff.closeDate.toISOString(),
        closeOutcome: handoff.closeOutcome || "Client accepted proposal",
        recommendedNextAction: handoff.recommendedNextAction || "Begin onboarding",
        agentName: handoff.agent?.name || context.user.name,
        notes: handoff.notes || undefined,
      });

      externalId = result.externalId;
    }

    if (!externalId?.trim()) {
      throw new Error("Client CRM did not confirm a record identifier for this handoff.");
    }
    const customFields = {
      source: "DEAL_HANDOFF", providerRecordId: externalId, handoffId: handoff.id,
      dealId: handoff.agencyDealId, contactId: handoff.agencyDeal.contactId,
    };

    // Persist the verified mapping before reporting the handoff as synchronized.
    await prisma.clientCrmRecord.upsert({
      where: { connectionId_recordType_externalId: { connectionId: connection.id, recordType: "DEAL", externalId } },
      update: {
        name: handoff.dealName, amount: (handoff.dealAmountCents / 100).toFixed(2),
        status: "Won", stage: "Closed Won", details: handoff.recommendedNextAction,
        customFields, lastSyncedAt: new Date(),
      },
      create: {
        organizationId: context.user.organizationId, clientAccountId: handoff.clientAccountId,
        connectionId: connection.id, provider: connection.provider, recordType: "DEAL", externalId,
        name: handoff.dealName, amount: (handoff.dealAmountCents / 100).toFixed(2),
        status: "Won", stage: "Closed Won", details: handoff.recommendedNextAction,
        customFields, lastSyncedAt: new Date(),
      },
    });

    const updated = await prisma.dealHandoff.update({
      where: { id: handoff.id },
      data: {
        status: "SYNCED",
        clientCrmProvider: connection.provider,
        clientCrmRecordId: externalId,
        lastSuccessfulSyncAt: new Date(),
        lastError: null,
      },
      include: {
        clientAccount: { select: { id: true, name: true } },
        agencyDeal: { select: { id: true, title: true, valueCents: true } },
        agent: { select: { id: true, name: true, email: true } },
      },
    });

    const auditSource = connection.provider === "ZOHO" ? "ZOHO" : "ACTIVECAMPAIGN";
    await recordAuditEvent(context, {
      action: "DEAL_HANDOFF_SYNC_COMPLETED",
      entityType: "DEAL_HANDOFF",
      entityId: handoff.id,
      requestId: `handoff-completed-${handoff.id}`,
      source: auditSource,
      clientAccountId: handoff.clientAccountId,
      metadata: { clientCrmRecordId: externalId, provider: connection.provider },
    });

    return formatHandoff(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Client CRM sync failed.";
    const failed = await prisma.dealHandoff.update({
      where: { id: handoff.id },
      data: {
        status: "FAILED",
        lastError: message,
        retryCount: { increment: 1 },
      },
      include: {
        clientAccount: { select: { id: true, name: true } },
        agencyDeal: { select: { id: true, title: true, valueCents: true } },
        agent: { select: { id: true, name: true, email: true } },
      },
    });

    await recordAuditEvent(context, {
      action: "DEAL_HANDOFF_SYNC_FAILED",
      entityType: "DEAL_HANDOFF",
      entityId: handoff.id,
      requestId: `handoff-failed-${handoff.id}`,
      source: "PLATFORM",
      clientAccountId: handoff.clientAccountId,
      metadata: { error: message },
    });

    return formatHandoff(failed);
  }
}

export async function retryDealHandoff(
  context: RequestContext,
  handoffId: string,
): Promise<DealHandoffSummary> {
  const handoff = await prisma.dealHandoff.findUnique({
    where: { id: handoffId },
  });

  if (!handoff || handoff.organizationId !== context.user.organizationId) {
    throw new AppError("HANDOFF_NOT_FOUND", 404, "Deal handoff was not found.", "Select a valid deal handoff.");
  }

  await assertClientMutationTarget(context, handoff.clientAccountId);

  if (handoff.status === "SYNCED") return dispatchHandoffToClientCrm(context, handoffId);

  await prisma.dealHandoff.update({
    where: { id: handoffId },
    data: { status: "RETRYING" },
  });

  return dispatchHandoffToClientCrm(context, handoffId);
}

export async function listDealHandoffs(
  context: RequestContext,
  options?: { clientAccountId?: string; clientCrmProvider?: ClientCrmProvider },
): Promise<DealHandoffSummary[]> {
  const targetClientAccountId = options?.clientAccountId ?? context.activeClientAccountId;
  await assertClientAccess(context.user, targetClientAccountId);
  const where = {
    organizationId: context.user.organizationId,
    clientAccountId: targetClientAccountId,
    ...(options?.clientCrmProvider ? { clientCrmProvider: options.clientCrmProvider } : {}),
  };

  const handoffs = await prisma.dealHandoff.findMany({
    where,
    include: {
      clientAccount: { select: { id: true, name: true } },
      agencyDeal: { select: { id: true, title: true, valueCents: true } },
      agent: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return handoffs.map(formatHandoff);
}

function formatHandoff(handoff: DealHandoff & {
  clientAccount?: DealHandoffSummary["clientAccount"];
  agencyDeal?: DealHandoffSummary["agencyDeal"];
  agent?: DealHandoffSummary["agent"];
}): DealHandoffSummary {
  return {
    id: handoff.id,
    agencyDealId: handoff.agencyDealId,
    clientAccountId: handoff.clientAccountId,
    agentId: handoff.agentId,
    dealName: handoff.dealName,
    dealAmountCents: handoff.dealAmountCents,
    currency: handoff.currency,
    closeStatus: handoff.closeStatus,
    closeDate: handoff.closeDate.toISOString(),
    closeOutcome: handoff.closeOutcome,
    recommendedNextAction: handoff.recommendedNextAction,
    notes: handoff.notes,
    clientCrmProvider: handoff.clientCrmProvider,
    clientCrmRecordId: handoff.clientCrmRecordId,
    status: handoff.status,
    retryCount: handoff.retryCount,
    lastAttemptedAt: handoff.lastAttemptedAt?.toISOString() ?? null,
    lastSuccessfulSyncAt: handoff.lastSuccessfulSyncAt?.toISOString() ?? null,
    lastError: handoff.lastError,
    createdAt: handoff.createdAt.toISOString(),
    updatedAt: handoff.updatedAt.toISOString(),
    clientAccount: handoff.clientAccount,
    agencyDeal: handoff.agencyDeal,
    agent: handoff.agent,
  };
}
