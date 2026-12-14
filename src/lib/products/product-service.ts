import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { isAdminWorkspaceRole } from "@/lib/auth/roles";
import type { AuthenticatedUser, RequestContext } from "@/lib/models/canonical";
import { prepareActiveClientSync } from "@/lib/sync/contact-sync-service";

export const DEFAULT_AGENCY_COMMISSION_RATE = 10.0;

export interface DealProductLineInput {
  productId: string;
  quantity?: number;
  unitPrice?: number;
}

export interface PreparedDealProductLine {
  productId: string;
  productNameSnapshot: string;
  skuSnapshot: string | null;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  commissionRateSnapshot: number;
  expectedCommissionCents: number;
}

export interface DealProductDisplay {
  id?: string;
  productId: string | null;
  productNameSnapshot: string;
  skuSnapshot: string | null;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  commissionRateSnapshot: number | null;
  expectedCommissionCents: number | null;
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const nullableText = (value: unknown) => {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  return value.trim() || null;
};

function requireAdmin(actor: AuthenticatedUser) {
  if (actor.role !== "ADMIN") {
    throw new AppError("FORBIDDEN", 403, "Only administrators can manage products.", "Ask an administrator to manage client products.");
  }
}

function requireElevated(actor: AuthenticatedUser) {
  if (!isAdminWorkspaceRole(actor.role)) {
    throw new AppError("FORBIDDEN", 403, "Admin workspace access is required.", "Admin workspace access is required.");
  }
}

function parsePriceCents(value: unknown, fieldLabel = "unit price"): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError("INVALID_DEAL_INPUT", 422, `Invalid ${fieldLabel}.`, `Enter a valid non-negative ${fieldLabel}.`);
  }
  const cents = Math.round(num * 100);
  if (!Number.isSafeInteger(cents) || cents > 2147483647) {
    throw new AppError("INVALID_DEAL_INPUT", 422, `Invalid ${fieldLabel}.`, `Enter a ${fieldLabel} within the supported range.`);
  }
  return cents;
}

function parseNullableRate(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new AppError("INVALID_COMMISSION_INPUT", 422, "Commission rate must be between 0 and 100.", "Enter a percentage between 0 and 100.");
  }
  return Number(num.toFixed(2));
}

function parseCurrency(value: unknown): string {
  const raw = text(value).toUpperCase();
  if (!raw) return "USD";
  if (!/^[A-Z]{3}$/.test(raw)) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Invalid currency code.", "Enter a 3-letter currency code such as USD.");
  }
  return raw;
}

/**
 * Full 7-level non-breaking commission hierarchy:
 * 1. Explicit deal/line override
 * 2. Agent + Client + Product rate (AgentProductCommissionRate)
 * 3. Client Product default rate (ClientProduct.defaultCommissionRate)
 * 4. Agent + Client assignment rate (ClientAssignment.commissionRate)
 * 5. Agent default rate (User.defaultCommissionRate)
 * 6. Client account default rate (ClientAccount.defaultCommissionRate)
 * 7. Agency fallback (10.0%)
 */
export function resolveProductCommissionRate(options: {
  explicitRate?: number | null;
  agentProductRate?: number | null;
  productDefaultRate?: number | null;
  assignmentRate?: number | null;
  agentDefaultRate?: number | null;
  clientDefaultRate?: number | null;
}): number {
  const candidates = [
    options.explicitRate,
    options.agentProductRate,
    options.productDefaultRate,
    options.assignmentRate,
    options.agentDefaultRate,
    options.clientDefaultRate,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return candidate;
    }
  }
  return DEFAULT_AGENCY_COMMISSION_RATE;
}

export function formatDealProductsInline(items: DealProductDisplay[] | null | undefined): string {
  if (!items || items.length === 0) return "";
  return items
    .map((item) => {
      const qty = item.quantity > 1 ? `${item.quantity}x ` : "";
      const sku = item.skuSnapshot ? ` (${item.skuSnapshot})` : "";
      return `${qty}${item.productNameSnapshot}${sku}`;
    })
    .join(", ");
}

export function formatDealProductsMultiline(
  items: DealProductDisplay[] | null | undefined,
  currency = "USD",
): string[] {
  if (!items || items.length === 0) return [];
  const fmt = (cents: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(cents / 100);
  return items.map((item) => {
    const sku = item.skuSnapshot ? ` [${item.skuSnapshot}]` : "";
    const ratePart =
      typeof item.commissionRateSnapshot === "number"
        ? ` | Commission: ${item.commissionRateSnapshot}%${typeof item.expectedCommissionCents === "number" ? ` (${fmt(item.expectedCommissionCents)})` : ""}`
        : "";
    return `- ${item.productNameSnapshot}${sku}: ${item.quantity} x ${fmt(item.unitPriceCents)} = ${fmt(item.lineTotalCents)}${ratePart}`;
  });
}

export function parseDealProductInputs(raw: unknown): DealProductLineInput[] | null {
  if (raw === undefined) return null;
  if (!Array.isArray(raw)) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Products must be an array.", "Select valid products for this deal.");
  }
  if (raw.length === 0) return [];
  if (raw.length > 50) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Too many products on one deal.", "Attach up to 50 products per deal.");
  }

  return raw.map((entry) => {
    if (!entry || typeof entry !== "object") {
      throw new AppError("INVALID_DEAL_INPUT", 422, "Invalid product item.", "Each product entry must include a product.");
    }
    const record = entry as Record<string, unknown>;
    const productId = text(record.productId);
    if (!productId) {
      throw new AppError("INVALID_DEAL_INPUT", 422, "Product ID is required.", "Choose a product from the catalog.");
    }
    const rawQty = record.quantity === undefined || record.quantity === "" ? 1 : Number(record.quantity);
    if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 100000) {
      throw new AppError("INVALID_DEAL_INPUT", 422, "Invalid product quantity.", "Quantity must be a whole number of at least 1.");
    }
    const unitPrice =
      record.unitPrice === undefined || record.unitPrice === null || record.unitPrice === ""
        ? undefined
        : Number(record.unitPrice);
    if (unitPrice !== undefined && (!Number.isFinite(unitPrice) || unitPrice < 0)) {
      throw new AppError("INVALID_DEAL_INPUT", 422, "Invalid unit price.", "Unit price must be a non-negative number.");
    }
    return { productId, quantity: rawQty, unitPrice };
  });
}

/**
 * Validates and prepares DealProduct line items for a deal, resolving each line's
 * commission rate for the specified agent and client account.
 */
export async function prepareDealProductLines(
  tx: Prisma.TransactionClient,
  options: {
    organizationId: string;
    clientAccountId: string;
    agentUserId: string;
    items: DealProductLineInput[];
  },
): Promise<{
  lines: PreparedDealProductLine[];
  totalValueCents: number;
  totalExpectedCommissionCents: number;
  blendedCommissionRate: number;
}> {
  const uniqueIds = Array.from(new Set(options.items.map((item) => item.productId)));
  const [products, agentProductRates, assignment, agent, client] = await Promise.all([
    tx.clientProduct.findMany({
      where: {
        id: { in: uniqueIds },
        organizationId: options.organizationId,
        clientAccountId: options.clientAccountId,
      },
    }),
    tx.agentProductCommissionRate.findMany({
      where: {
        organizationId: options.organizationId,
        clientAccountId: options.clientAccountId,
        userId: options.agentUserId,
        productId: { in: uniqueIds },
      },
    }),
    tx.clientAssignment.findUnique({
      where: {
        clientAccountId_userId: {
          clientAccountId: options.clientAccountId,
          userId: options.agentUserId,
        },
      },
      select: { commissionRate: true },
    }),
    tx.user.findUnique({
      where: { id: options.agentUserId },
      select: { defaultCommissionRate: true },
    }),
    tx.clientAccount.findUnique({
      where: { id: options.clientAccountId },
      select: { defaultCommissionRate: true },
    }),
  ]);

  const productMap = new Map(products.map((p) => [p.id, p]));
  if (productMap.size !== uniqueIds.length) {
    throw new AppError(
      "INVALID_DEAL_INPUT",
      404,
      "One or more products were not found for this client account.",
      "Choose active products belonging to the selected client account.",
    );
  }

  const agentRateMap = new Map(agentProductRates.map((r) => [r.productId, r.commissionRate]));
  const lines: PreparedDealProductLine[] = [];
  let totalValueCents = 0;
  let totalExpectedCommissionCents = 0;

  for (const item of options.items) {
    const product = productMap.get(item.productId)!;
    const quantity = item.quantity ?? 1;
    const unitPriceCents =
      item.unitPrice !== undefined ? parsePriceCents(item.unitPrice, "product unit price") : product.unitPriceCents;
    const lineTotalCents = unitPriceCents * quantity;
    if (!Number.isSafeInteger(lineTotalCents) || lineTotalCents > 2147483647) {
      throw new AppError("INVALID_DEAL_INPUT", 422, "Deal line total exceeds supported range.", "Reduce the product quantity or unit price.");
    }
    const commissionRateSnapshot = resolveProductCommissionRate({
      agentProductRate: agentRateMap.get(product.id),
      productDefaultRate: product.defaultCommissionRate,
      assignmentRate: assignment?.commissionRate,
      agentDefaultRate: agent?.defaultCommissionRate,
      clientDefaultRate: client?.defaultCommissionRate,
    });
    const expectedCommissionCents = Math.round((lineTotalCents * commissionRateSnapshot) / 100);
    totalValueCents += lineTotalCents;
    totalExpectedCommissionCents += expectedCommissionCents;

    lines.push({
      productId: product.id,
      productNameSnapshot: product.name,
      skuSnapshot: product.sku,
      quantity,
      unitPriceCents,
      lineTotalCents,
      commissionRateSnapshot,
      expectedCommissionCents,
    });
  }

  if (!Number.isSafeInteger(totalValueCents) || totalValueCents > 2147483647) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Total deal value exceeds supported range.", "Enter a smaller total deal value.");
  }

  const blendedCommissionRate =
    totalValueCents > 0
      ? Number(((totalExpectedCommissionCents / totalValueCents) * 100).toFixed(2))
      : lines[0]?.commissionRateSnapshot ?? DEFAULT_AGENCY_COMMISSION_RATE;

  return { lines, totalValueCents, totalExpectedCommissionCents, blendedCommissionRate };
}

export async function listOrganizationProducts(actor: AuthenticatedUser, clientAccountId?: string) {
  requireElevated(actor);
  return prisma.clientProduct.findMany({
    where: {
      organizationId: actor.organizationId,
      ...(clientAccountId ? { clientAccountId } : {}),
    },
    include: {
      clientAccount: { select: { id: true, name: true } },
      agentCommissionRates: {
        select: { id: true, userId: true, commissionRate: true },
      },
      _count: { select: { dealProducts: true } },
    },
    orderBy: [{ clientAccount: { name: "asc" } }, { isActive: "desc" }, { name: "asc" }],
  });
}

export async function createClientProduct(actor: AuthenticatedUser, input: Record<string, unknown>) {
  requireAdmin(actor);
  const clientAccountId = text(input.clientAccountId);
  const name = text(input.name);
  if (!clientAccountId || name.length < 2 || name.length > 120) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Client account and product name are required.", "Choose a client account and enter a product name (2–120 characters).");
  }
  const client = await prisma.clientAccount.findFirst({
    where: { id: clientAccountId, organizationId: actor.organizationId },
    select: { id: true },
  });
  if (!client) {
    throw new AppError("CLIENT_ACCOUNT_NOT_FOUND", 404, "Client account was not found.", "Choose a client account in your company.");
  }

  const unitPriceCents = parsePriceCents(input.unitPrice ?? 0, "unit price");
  const defaultCommissionRate = parseNullableRate(input.defaultCommissionRate);
  const currency = parseCurrency(input.currency);
  const sku = nullableText(input.sku);
  const description = nullableText(input.description);
  const category = nullableText(input.category);

  return prisma.$transaction(async (tx) => {
    const product = await tx.clientProduct.create({
      data: {
        organizationId: actor.organizationId,
        clientAccountId,
        name,
        sku,
        description,
        category,
        unitPriceCents,
        currency,
        defaultCommissionRate,
        isActive: true,
      },
      include: {
        clientAccount: { select: { id: true, name: true } },
        agentCommissionRates: { select: { id: true, userId: true, commissionRate: true } },
      },
    });
    await tx.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        clientAccountId,
        userId: actor.id,
        action: "PRODUCT_CREATED",
        entityType: "CLIENT_PRODUCT",
        entityId: product.id,
        source: "PLATFORM",
        metadata: { name, sku, unitPriceCents, currency, defaultCommissionRate },
      },
    });
    return product;
  });
}

export async function deleteClientProduct(actor: AuthenticatedUser, id: string) {
  requireAdmin(actor);
  const existing = await prisma.clientProduct.findFirst({
    where: { id, organizationId: actor.organizationId },
    select: { id: true, clientAccountId: true, name: true, sku: true },
  });
  if (!existing) {
    throw new AppError("INVALID_DEAL_INPUT", 404, "Product was not found.", "Choose a product in your company.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.clientProduct.delete({ where: { id: existing.id } });
    await tx.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        clientAccountId: existing.clientAccountId,
        userId: actor.id,
        action: "PRODUCT_UPDATED",
        entityType: "CLIENT_PRODUCT",
        entityId: existing.id,
        source: "PLATFORM",
        metadata: { deleted: true, name: existing.name, sku: existing.sku },
      },
    });
    return { id: existing.id, name: existing.name };
  });
}

export async function updateClientProduct(actor: AuthenticatedUser, id: string, input: Record<string, unknown>) {
  requireAdmin(actor);
  const existing = await prisma.clientProduct.findFirst({
    where: { id, organizationId: actor.organizationId },
  });
  if (!existing) {
    throw new AppError("INVALID_DEAL_INPUT", 404, "Product was not found.", "Choose a product in your company.");
  }

  const name = input.name === undefined ? existing.name : text(input.name);
  if (name.length < 2 || name.length > 120) {
    throw new AppError("INVALID_DEAL_INPUT", 422, "Invalid product name.", "Enter a product name (2–120 characters).");
  }
  const unitPriceCents =
    input.unitPrice === undefined ? existing.unitPriceCents : parsePriceCents(input.unitPrice, "unit price");
  const defaultCommissionRate =
    input.defaultCommissionRate === undefined
      ? existing.defaultCommissionRate
      : parseNullableRate(input.defaultCommissionRate);
  const currency = input.currency === undefined ? existing.currency : parseCurrency(input.currency);
  const sku = input.sku === undefined ? existing.sku : nullableText(input.sku);
  const description = input.description === undefined ? existing.description : nullableText(input.description);
  const category = input.category === undefined ? existing.category : nullableText(input.category);
  const isActive = typeof input.isActive === "boolean" ? input.isActive : existing.isActive;

  return prisma.$transaction(async (tx) => {
    const product = await tx.clientProduct.update({
      where: { id: existing.id },
      data: { name, sku, description, category, unitPriceCents, currency, defaultCommissionRate, isActive },
      include: {
        clientAccount: { select: { id: true, name: true } },
        agentCommissionRates: { select: { id: true, userId: true, commissionRate: true } },
      },
    });
    await tx.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        clientAccountId: existing.clientAccountId,
        userId: actor.id,
        action: "PRODUCT_UPDATED",
        entityType: "CLIENT_PRODUCT",
        entityId: product.id,
        source: "PLATFORM",
        metadata: { name, unitPriceCents, defaultCommissionRate, isActive },
      },
    });
    return product;
  });
}

export async function upsertAgentProductCommissionRate(
  actor: AuthenticatedUser,
  input: Record<string, unknown>,
) {
  requireAdmin(actor);
  const userId = text(input.userId);
  const productId = text(input.productId);
  const commissionRate = parseNullableRate(input.commissionRate);
  if (!userId || !productId) {
    throw new AppError("INVALID_COMMISSION_INPUT", 422, "Agent and product are required.", "Choose an agent and a product.");
  }

  const product = await prisma.clientProduct.findFirst({
    where: { id: productId, organizationId: actor.organizationId },
    select: { id: true, clientAccountId: true, name: true },
  });
  if (!product) {
    throw new AppError("INVALID_COMMISSION_INPUT", 404, "Product was not found.", "Choose a valid product.");
  }

  const assignment = await prisma.clientAssignment.findFirst({
    where: {
      userId,
      clientAccountId: product.clientAccountId,
      user: { organizationId: actor.organizationId },
    },
    select: { userId: true },
  });
  if (!assignment) {
    throw new AppError(
      "INVALID_CLIENT_ASSIGNMENT",
      404,
      "Agent is not assigned to this product's client account.",
      "Assign the agent to this client account first.",
    );
  }

  return prisma.$transaction(async (tx) => {
    if (commissionRate === null) {
      await tx.agentProductCommissionRate.deleteMany({
        where: { userId, productId },
      });
    } else {
      await tx.agentProductCommissionRate.upsert({
        where: { userId_productId: { userId, productId } },
        create: {
          organizationId: actor.organizationId,
          clientAccountId: product.clientAccountId,
          userId,
          productId,
          commissionRate,
        },
        update: { commissionRate },
      });
    }
    await tx.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        clientAccountId: product.clientAccountId,
        userId: actor.id,
        action: "COMMISSION_UPDATED",
        entityType: "AGENT_PRODUCT_COMMISSION_RATE",
        entityId: `${userId}:${productId}`,
        source: "PLATFORM",
        metadata: { targetUserId: userId, productId, productName: product.name, commissionRate },
      },
    });
    return { userId, productId, clientAccountId: product.clientAccountId, commissionRate };
  });
}

/** Lists active products for the agent's currently selected client with resolved commission rates. */
export async function listActiveClientProducts(context: RequestContext) {
  await prepareActiveClientSync(context);
  const [products, agentRates, assignment, user, client] = await Promise.all([
    prisma.clientProduct.findMany({
      where: {
        organizationId: context.user.organizationId,
        clientAccountId: context.activeClientAccountId,
        isActive: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.agentProductCommissionRate.findMany({
      where: {
        organizationId: context.user.organizationId,
        clientAccountId: context.activeClientAccountId,
        userId: context.user.id,
      },
    }),
    prisma.clientAssignment.findUnique({
      where: {
        clientAccountId_userId: {
          clientAccountId: context.activeClientAccountId,
          userId: context.user.id,
        },
      },
      select: { commissionRate: true },
    }),
    prisma.user.findUnique({
      where: { id: context.user.id },
      select: { defaultCommissionRate: true },
    }),
    prisma.clientAccount.findUnique({
      where: { id: context.activeClientAccountId },
      select: { defaultCommissionRate: true },
    }),
  ]);

  const rateMap = new Map(agentRates.map((r) => [r.productId, r.commissionRate]));
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    description: product.description,
    category: product.category,
    unitPriceCents: product.unitPriceCents,
    currency: product.currency,
    defaultCommissionRate: product.defaultCommissionRate,
    effectiveCommissionRate: resolveProductCommissionRate({
      agentProductRate: rateMap.get(product.id),
      productDefaultRate: product.defaultCommissionRate,
      assignmentRate: assignment?.commissionRate,
      agentDefaultRate: user?.defaultCommissionRate,
      clientDefaultRate: client?.defaultCommissionRate,
    }),
  }));
}
