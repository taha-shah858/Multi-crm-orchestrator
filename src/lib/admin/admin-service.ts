import { Prisma } from "@prisma/client";
import { validateLeadScoringConfigInput } from "@/lib/ai/lead-scoring-config";
import { hashPassword } from "@/lib/auth/auth-service";
import { EMAIL_REQUIREMENTS, PASSWORD_REQUIREMENTS, isValidEmail, isValidNewPassword } from "@/lib/auth/credential-policy";
import { isAdminWorkspaceRole } from "@/lib/auth/roles";
import { prisma } from "@/lib/db/prisma";
import { matchClientAccountIdByCompany } from "@/lib/sync/contact-sync-service";
import { AppError } from "@/lib/errors/app-error";
import type { AuthenticatedUser } from "@/lib/models/canonical";
import { commissionPeriodWhere, reconciliationDateRange, summarizeCommissions, type ReconciliationFilters } from "@/lib/operations/reconciliation";
import { summarizeTime } from "@/lib/operations/time-tracking-policy";

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const email = (value: unknown) => text(value).toLowerCase();

function requireElevated(user: AuthenticatedUser) {
  if (!isAdminWorkspaceRole(user.role)) {
    throw new AppError("FORBIDDEN", 403, "Admin workspace access is required.", "Admin workspace access is required.");
  }
}

function requireAdmin(user: AuthenticatedUser) {
  if (user.role !== "ADMIN") {
    throw new AppError("FORBIDDEN", 403, "Only administrators can manage company access.", "Only administrators can manage company access.");
  }
}

export async function getAdminDashboard(user: AuthenticatedUser, filters: ReconciliationFilters = {}) {
  requireElevated(user);
  const organizationId = user.organizationId;
  const commissionWhere = { organizationId, ...commissionPeriodWhere(filters) };
  const [clients, orgContacts, agents, commissions, timeLogs, audits, syncRuns, balances, timeTotal, products] = await Promise.all([
    prisma.clientAccount.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        brandName: true,
        communicationIdentity: true,
        allowAgentIntegrationManagement: true,
        leadScoringConfig: true,
        status: true,
        createdAt: true,
        integrationConnections: { select: { id: true, provider: true, status: true, updatedAt: true }, orderBy: { provider: "asc" } },
        _count: { select: { contacts: true, agentAssignments: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.contact.findMany({
      where: { organizationId },
      select: {
        clientAccountId: true,
        company: true,
        email: true,
        crmCompany: { select: { name: true } },
      },
    }),
    prisma.user.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        defaultCommissionRate: true,
        clientAccess: { select: { commissionRate: true, clientAccount: { select: { id: true, name: true } } } },
        _count: { select: { commissionRecords: true, timeLogs: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    prisma.commissionRecord.findMany({
      where: commissionWhere,
      select: {
        id: true,
        expectedCents: true,
        receivedCents: true,
        currency: true,
        source: true,
        status: true,
        updatedAt: true,
        clientAccount: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
        deal: { select: { title: true, valueCents: true, commissionRate: true, dealProducts: { select: { id: true, productId: true, productNameSnapshot: true, skuSnapshot: true, quantity: true, unitPriceCents: true, lineTotalCents: true, commissionRateSnapshot: true, expectedCommissionCents: true }, orderBy: { createdAt: "asc" } } } },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.timeLog.findMany({
      where: { organizationId, loggedAt: reconciliationDateRange(filters) },
      select: {
        id: true,
        minutes: true,
        trackedSeconds: true,
        source: true,
        isManualOverride: true,
        description: true,
        loggedAt: true,
        clientAccount: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { loggedAt: "desc" },
      take: 100,
    }),
    prisma.auditLog.findMany({
      where: { organizationId },
      select: {
        id: true,
        action: true,
        entityType: true,
        source: true,
        createdAt: true,
        clientAccount: { select: { name: true } },
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.syncRun.findMany({
      where: { organizationId },
      select: {
        id: true,
        provider: true,
        status: true,
        recordsRead: true,
        recordsCreated: true,
        recordsUpdated: true,
        recordsFailed: true,
        categoryCounts: true,
        errorMessage: true,
        startedAt: true,
        completedAt: true,
        clientAccount: { select: { id: true, name: true } },
      },
      orderBy: { startedAt: "desc" },
      take: 100,
    }),
    prisma.commissionRecord.findMany({ where: commissionWhere, select: { expectedCents: true, receivedCents: true, currency: true, deal: { select: { valueCents: true, status: true } } } }),
    prisma.timeLog.groupBy({ by: ["source", "isManualOverride"], orderBy: { source: "asc" }, where: { organizationId, loggedAt: reconciliationDateRange(filters) }, _sum: { minutes: true, trackedSeconds: true } }),
    prisma.clientProduct.findMany({
      where: { organizationId },
      include: {
        clientAccount: { select: { id: true, name: true } },
        agentCommissionRates: { select: { id: true, userId: true, commissionRate: true } },
        _count: { select: { dealProducts: true } },
      },
      orderBy: [{ clientAccount: { name: "asc" } }, { isActive: "desc" }, { name: "asc" }],
    }),
  ]);


  const contactCountByClient = new Map<string, number>();
  for (const contact of orgContacts) {
    const attributedClientId = matchClientAccountIdByCompany(
      clients,
      contact.crmCompany?.name ?? contact.company,
      contact.clientAccountId,
      contact.email,
    );
    contactCountByClient.set(attributedClientId, (contactCountByClient.get(attributedClientId) ?? 0) + 1);
  }

  const enrichedClients = clients.map((client) => ({
    ...client,
    _count: {
      ...client._count,
      contacts: contactCountByClient.get(client.id) ?? 0,
    },
  }));

  return {
    clients: enrichedClients,
    agents,
    commissions,
    timeLogs,
    audits,
    syncRuns,
    products,
    summary: {
      ...summarizeCommissions(balances),
      ...summarizeTime(timeTotal),
      activeAgents: agents.filter((agent) => agent.role === "AGENT" && agent.status === "ACTIVE").length,
    },
  };
}

export async function createManagedUser(actor: AuthenticatedUser, input: Record<string, unknown>) {
  requireAdmin(actor);
  const name = text(input.name);
  const userEmail = email(input.email);
  const password = typeof input.password === "string" ? input.password : "";
  const role = input.role === "MANAGER" || input.role === "AGENT" ? input.role : null;
  const clientAccountIds = Array.isArray(input.clientAccountIds)
    ? input.clientAccountIds.filter((id): id is string => typeof id === "string")
    : [];
  if (!name || !role) throw new AppError("INVALID_USER_INPUT", 422, "User details are invalid.", "Enter a name and choose a role.");
  if (!isValidEmail(userEmail)) throw new AppError("INVALID_USER_INPUT", 422, "Email format is invalid.", EMAIL_REQUIREMENTS);
  if (!isValidNewPassword(password)) throw new AppError("INVALID_USER_INPUT", 422, "Password does not meet requirements.", PASSWORD_REQUIREMENTS);
  if (await prisma.user.findUnique({ where: { email: userEmail }, select: { id: true } })) {
    throw new AppError("EMAIL_IN_USE", 409, "Email is already registered.", "Choose another email address.");
  }
  const accessible = await prisma.clientAccount.findMany({
    where: { organizationId: actor.organizationId, id: { in: clientAccountIds } },
    select: { id: true },
  });
  if (accessible.length !== new Set(clientAccountIds).size) {
    throw new AppError("INVALID_CLIENT_ASSIGNMENT", 422, "One or more client accounts are invalid.", "Choose client accounts in your company.");
  }
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (transaction) => {
    const created = await transaction.user.create({
      data: {
        organizationId: actor.organizationId,
        name,
        email: userEmail,
        passwordHash,
        role,
        status: "ACTIVE",
        clientAccess: { create: accessible.map((client) => ({ clientAccountId: client.id })) },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        defaultCommissionRate: true,
        clientAccess: { select: { commissionRate: true, clientAccount: { select: { id: true, name: true } } } },
      },
    });
    await transaction.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        userId: actor.id,
        action: "USER_CREATED",
        entityType: "USER",
        entityId: created.id,
        source: "PLATFORM",
        metadata: { role, assignedClientCount: accessible.length },
      },
    });
    return created;
  });
}

export async function updateManagedUser(actor: AuthenticatedUser, id: string, input: Record<string, unknown>) {
  requireAdmin(actor);
  const existing = await prisma.user.findFirst({ where: { id, organizationId: actor.organizationId }, select: { id: true, role: true } });
  if (!existing) throw new AppError("USER_NOT_FOUND", 404, "User was not found.", "Choose a user in your company.");

  const role = input.role === "ADMIN" || input.role === "MANAGER" || input.role === "AGENT" ? input.role : existing.role;
  const status = input.status === "ACTIVE" || input.status === "INVITED" || input.status === "SUSPENDED" ? input.status : undefined;
  const requestedAssignments = Array.isArray(input.clientAccountIds)
    ? input.clientAccountIds.filter((value): value is string => typeof value === "string")
    : null;
  const accounts = requestedAssignments
    ? await prisma.clientAccount.findMany({ where: { organizationId: actor.organizationId, id: { in: requestedAssignments } }, select: { id: true } })
    : [];
  if (requestedAssignments && accounts.length !== new Set(requestedAssignments).size) {
    throw new AppError("INVALID_CLIENT_ASSIGNMENT", 422, "One or more client accounts are invalid.", "Choose client accounts in your company.");
  }

  return prisma.$transaction(async (transaction) => {
    if (requestedAssignments) {
      await transaction.clientAssignment.deleteMany({ where: { userId: id, clientAccountId: { notIn: accounts.map(account => account.id) } } });
      await transaction.clientAssignment.createMany({ data: accounts.map(account => ({ userId: id, clientAccountId: account.id })), skipDuplicates: true });
    }
    const updated = await transaction.user.update({
      where: { id },
      data: {
        role,
        ...(status ? { status } : {}),

      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        defaultCommissionRate: true,
        clientAccess: { select: { commissionRate: true, clientAccount: { select: { id: true, name: true } } } },
      },
    });
    await transaction.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        userId: actor.id,
        action: requestedAssignments ? "CLIENT_ASSIGNMENTS_UPDATED" : "USER_UPDATED",
        entityType: "USER",
        entityId: id,
        source: "PLATFORM",
        metadata: { role, status: status ?? null, assignedClientCount: requestedAssignments?.length ?? null },
      },
    });
    return updated;
  });
}

export async function createManagedClient(actor: AuthenticatedUser, input: Record<string, unknown>) {
  requireAdmin(actor);
  const name = text(input.name);
  const brandName = text(input.brandName) || name;
  const communicationIdentity = text(input.communicationIdentity) || null;
  if (name.length < 2 || brandName.length < 2) {
    throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Client account details are invalid.", "Enter a client account and brand name.");
  }
  return prisma.$transaction(async (transaction) => {
    const client = await transaction.clientAccount.create({
      data: { organizationId: actor.organizationId, name, brandName, communicationIdentity, status: "ACTIVE" },
      select: { id: true, name: true, brandName: true, communicationIdentity: true, status: true },
    });
    await transaction.auditLog.create({
      data: { organizationId: actor.organizationId, userId: actor.id, clientAccountId: client.id, action: "CLIENT_ACCOUNT_CREATED", entityType: "CLIENT_ACCOUNT", entityId: client.id, source: "PLATFORM" },
    });
    return client;
  });
}

export async function updateAssignmentCommissionRate(actor: AuthenticatedUser, input: Record<string, unknown>) {
  requireAdmin(actor);
  const userId = text(input.userId);
  const clientAccountId = text(input.clientAccountId);
  const rawRate = input.commissionRate;
  const commissionRate = rawRate === null || rawRate === "" ? null : Number(rawRate);
  if (!userId || !clientAccountId) {
    throw new AppError("INVALID_COMMISSION_INPUT", 422, "Agent and client account are required.", "Choose an agent and client account.");
  }
  if (commissionRate !== null && (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 100)) {
    throw new AppError("INVALID_COMMISSION_INPUT", 422, "Commission rate must be between 0 and 100.", "Enter a percentage between 0 and 100.");
  }

  const assignment = await prisma.clientAssignment.findFirst({
    where: {
      userId,
      clientAccountId,
      user: { organizationId: actor.organizationId },
      clientAccount: { organizationId: actor.organizationId },
    },
    select: { userId: true, clientAccountId: true },
  });
  if (!assignment) {
    throw new AppError("INVALID_CLIENT_ASSIGNMENT", 404, "Agent is not assigned to this client account.", "Assign the agent to this client account first.");
  }

  return prisma.$transaction(async (transaction) => {
    const updated = await transaction.clientAssignment.update({
      where: { clientAccountId_userId: { clientAccountId, userId } },
      data: { commissionRate },
      select: { clientAccountId: true, userId: true, commissionRate: true },
    });
    await transaction.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        userId: actor.id,
        clientAccountId,
        action: "COMMISSION_UPDATED",
        entityType: "CLIENT_ASSIGNMENT",
        entityId: `${clientAccountId}:${userId}`,
        source: "PLATFORM",
        metadata: { targetUserId: userId, commissionRate },
      },
    });
    return updated;
  });
}

export async function updateManagedClient(actor: AuthenticatedUser, id: string, input: Record<string, unknown>) {
  requireAdmin(actor);
  const existing = await prisma.clientAccount.findFirst({ where: { id, organizationId: actor.organizationId }, select: { id: true } });
  if (!existing) throw new AppError("CLIENT_ACCOUNT_NOT_FOUND", 404, "Client account was not found.", "Choose a client account in your company.");
  const name = input.name === undefined ? undefined : text(input.name);
  const brandName = input.brandName === undefined ? undefined : text(input.brandName);
  const communicationIdentity = input.communicationIdentity === undefined ? undefined : text(input.communicationIdentity) || null;
  const allowAgentIntegrationManagement = typeof input.allowAgentIntegrationManagement === "boolean" ? input.allowAgentIntegrationManagement : undefined;
  const status = input.status === "ACTIVE" || input.status === "INACTIVE" || input.status === "ARCHIVED" ? input.status : undefined;
  const leadScoringConfig = input.leadScoringConfig === undefined ? undefined : validateLeadScoringConfigInput(input.leadScoringConfig);
  if (name === "" || brandName === "") {
    throw new AppError("INVALID_CLIENT_ACCOUNT_INPUT", 422, "Client account details are invalid.", "Names cannot be empty.");
  }
  return prisma.$transaction(async (transaction) => {
    const client = await transaction.clientAccount.update({
      where: { id },
      data: { ...(name !== undefined ? { name } : {}), ...(brandName !== undefined ? { brandName } : {}), ...(communicationIdentity !== undefined ? { communicationIdentity } : {}), ...(status ? { status } : {}), ...(allowAgentIntegrationManagement !== undefined ? { allowAgentIntegrationManagement } : {}), ...(leadScoringConfig !== undefined ? { leadScoringConfig: leadScoringConfig === null ? Prisma.JsonNull : (leadScoringConfig as unknown as Prisma.InputJsonValue) } : {}) },
      select: { id: true, name: true, brandName: true, communicationIdentity: true, status: true, allowAgentIntegrationManagement: true, leadScoringConfig: true },
    });
    await transaction.auditLog.create({
      data: { organizationId: actor.organizationId, userId: actor.id, clientAccountId: client.id, action: "CLIENT_ACCOUNT_UPDATED", entityType: "CLIENT_ACCOUNT", entityId: client.id, source: "PLATFORM", metadata: { status: status ?? null, allowAgentIntegrationManagement: allowAgentIntegrationManagement ?? null, leadScoringUpdated: leadScoringConfig !== undefined } },
    });
    return client;
  });
}
