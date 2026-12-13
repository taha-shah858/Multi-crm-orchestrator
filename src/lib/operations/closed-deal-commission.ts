import "server-only";

import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors/app-error";
import type { RequestContext } from "@/lib/models/canonical";
import { formatDealProductsInline, resolveProductCommissionRate } from "@/lib/products/product-service";

/** Run in the transaction that closes the deal, before any provider calls. */
export async function ensureClosedDealCommission(
  tx: Prisma.TransactionClient,
  context: RequestContext,
  dealId: string,
) {
  // Serialize closure/retry operations for this deal. The unique dealId on
  // CommissionRecord also enforces one commission per deal at database level.
  await tx.$queryRaw`SELECT "id" FROM "Deal"
    WHERE "id" = ${dealId} AND "organizationId" = ${context.user.organizationId}
    FOR UPDATE`;
  const deal = await tx.deal.findFirst({
    where: { id: dealId, organizationId: context.user.organizationId },
    include: {
      user: { select: { organizationId: true, defaultCommissionRate: true } },
      clientAccount: { select: { defaultCommissionRate: true } },
      dealProducts: {
        include: {
          product: { select: { id: true, defaultCommissionRate: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!deal) throw new AppError("DEAL_NOT_FOUND", 404, "Deal was not found.", "Choose a valid deal.");
  const accessibleClient = await tx.clientAccount.findFirst({
    where: {
      id: deal.clientAccountId,
      organizationId: context.user.organizationId,
      status: "ACTIVE",
      ...(context.user.role === "AGENT" ? { agentAssignments: { some: { userId: context.user.id } } } : {}),
    },
    select: { id: true },
  });
  if (!accessibleClient) {
    throw new AppError("CLIENT_ACCESS_DENIED", 403, "Client account access is denied.", "Choose a client account assigned to your user.");
  }
  if (deal.status !== "CLOSED_WON") {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Only won deals earn commission.", "Close the deal as won first.");
  }
  if (deal.user && deal.user.organizationId !== context.user.organizationId) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Deal agent is outside this agency.", "Assign an agent from this agency.");
  }

  const existing = await tx.commissionRecord.findUnique({ where: { dealId } });
  // A retry must preserve payments, adjustments, notes, and manual overrides.
  if (existing) return existing;

  const userId = deal.userId ?? context.user.id;
  const [agent, assignment] = await Promise.all([
    deal.user ?? tx.user.findUniqueOrThrow({
      where: { id: userId }, select: { defaultCommissionRate: true },
    }),
    tx.clientAssignment.findUnique({
      where: { clientAccountId_userId: { clientAccountId: deal.clientAccountId, userId } },
      select: { commissionRate: true },
    }),
  ]);

  let commissionRate: number;
  let expectedCents: number;
  let ledgerNote: string;

  if (deal.dealProducts.length > 0) {
    const productIds = deal.dealProducts
      .map((item) => item.productId)
      .filter((id): id is string => Boolean(id));
    const agentProductRates = productIds.length
      ? await tx.agentProductCommissionRate.findMany({
          where: {
            organizationId: deal.organizationId,
            clientAccountId: deal.clientAccountId,
            userId,
            productId: { in: productIds },
          },
        })
      : [];
    const agentProductRateMap = new Map(agentProductRates.map((r) => [r.productId, r.commissionRate]));

    let totalValueCents = 0;
    let totalCommissionCents = 0;

    for (const item of deal.dealProducts) {
      const lineRate = resolveProductCommissionRate({
        explicitRate: item.commissionRateSnapshot,
        agentProductRate: item.productId ? agentProductRateMap.get(item.productId) : null,
        productDefaultRate: item.product?.defaultCommissionRate,
        assignmentRate: assignment?.commissionRate,
        agentDefaultRate: agent.defaultCommissionRate,
        clientDefaultRate: deal.clientAccount.defaultCommissionRate,
      });
      const lineCommission =
        item.expectedCommissionCents ?? Math.round((item.lineTotalCents * lineRate) / 100);
      totalValueCents += item.lineTotalCents;
      totalCommissionCents += lineCommission;

      if (item.commissionRateSnapshot !== lineRate || item.expectedCommissionCents !== lineCommission) {
        await tx.dealProduct.update({
          where: { id: item.id },
          data: { commissionRateSnapshot: lineRate, expectedCommissionCents: lineCommission },
        });
      }
    }

    expectedCents = totalCommissionCents;
    const baseValue = totalValueCents || deal.valueCents;
    commissionRate =
      baseValue > 0
        ? Number(((expectedCents / baseValue) * 100).toFixed(2))
        : deal.commissionRate ?? assignment?.commissionRate ?? agent.defaultCommissionRate ?? 10;
    const productSummary = formatDealProductsInline(deal.dealProducts);
    ledgerNote = `Closed Won commission (${commissionRate}%) · Products: ${productSummary}`;
  } else {
    commissionRate =
      deal.commissionRate ??
      assignment?.commissionRate ??
      agent.defaultCommissionRate ??
      deal.clientAccount.defaultCommissionRate ??
      10;
    expectedCents = deal.expectedRevenueCents ?? Math.round((deal.valueCents * commissionRate) / 100);
    ledgerNote = `Closed Won commission at ${commissionRate}%`;
  }

  if (
    !Number.isFinite(commissionRate) ||
    commissionRate < 0 ||
    commissionRate > 100 ||
    !Number.isSafeInteger(expectedCents) ||
    expectedCents < 0 ||
    expectedCents > 2147483647
  ) {
    throw new AppError("INVALID_COMMISSION_INPUT", 422, "Deal commission is invalid.", "Set a valid commission rate and deal value.");
  }

  await tx.deal.update({
    where: { id: dealId },
    data: { userId, commissionRate, expectedRevenueCents: expectedCents },
  });
  const commission = await tx.commissionRecord.create({
    data: {
      organizationId: deal.organizationId,
      clientAccountId: deal.clientAccountId,
      dealId,
      userId,
      expectedCents,
      receivedCents: 0,
      currency: deal.currency,
      status: "PENDING",
      source: "CRM",
      ledgerEntries: {
        create: {
          organizationId: deal.organizationId,
          clientAccountId: deal.clientAccountId,
          userId,
          type: "EXPECTED",
          amountCents: expectedCents,
          note: ledgerNote,
          occurredAt: deal.closedAt ?? new Date(),
        },
      },
    },
  });
  await tx.auditLog.create({
    data: {
      organizationId: deal.organizationId,
      clientAccountId: deal.clientAccountId,
      userId: context.user.id,
      action: "COMMISSION_CREATED",
      entityType: "COMMISSION_RECORD",
      entityId: commission.id,
      source: "PLATFORM",
      requestId: `closed-deal-commission-${dealId}`,
      metadata: {
        dealId,
        userId,
        commissionRate,
        expectedCents,
        source: "CRM",
        productCount: deal.dealProducts.length,
      },
    },
  });
  return commission;
}
