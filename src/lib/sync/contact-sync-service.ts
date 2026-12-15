import { AppError } from "@/lib/errors/app-error";
import { getCrmAdapter } from "@/lib/integrations/registry";
import type { ContactWriteInput } from "@/lib/integrations/types";
import type { IntegrationConnection } from "@prisma/client";
import type { NormalizedContact } from "@/lib/models/contact";
import type { RequestContext } from "@/lib/models/canonical";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/audit/audit-log";
import { assertClientAccess } from "@/lib/auth/auth-service";
import { isClientAccessVerified, markClientAccessVerified } from "@/lib/auth/request-context";
import {
  activeClientIntegrationWhere,
  agencyIntegrationWhere,
  hubspotConnectionWhere,
} from "@/lib/integrations/connection-resolution";
import { normalizeRichTextToPlainText } from "@/lib/text/plain-text";
import { resolveCallBodyWithTranscript } from "@/lib/communications/call-transcripts";

export interface ContactSyncSummary {
  contacts: NormalizedContact[];
  recordsRead: number;
  recordsCreated: number;
  recordsUpdated: number;
  recordsFailed: number;
  runs: Array<{
    id: string;
    provider: string;
    status: "COMPLETED" | "FAILED";
    error?: string;
  }>;
}

export interface PersistedContactSummary {
  id: string;
  externalId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  sourceCrm: "HubSpot" | "Mock CRM" | "Salesforce" | "Zoho" | "Pipedrive";
  createdAt: Date;
  updatedAt: Date;
  crmOwner: { id: string; displayName: string; email: string | null } | null;
  companyDetails: {
    id: string;
    name: string;
    domain: string | null;
    website: string | null;
    phone: string | null;
    industry: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    address: string | null;
  } | null;
  deals: Array<{
    id: string;
    title: string;
    valueCents: number;
    currency: string;
    status: "OPEN" | "CLOSED_WON" | "CLOSED_LOST";
    pipelineId: string | null;
    pipelineLabel: string | null;
    stageId: string | null;
    stageLabel: string | null;
    expectedCloseAt: Date | null;
    closedAt: Date | null;
    owner: { id: string; displayName: string; email: string | null } | null;
    company: { id: string; name: string } | null;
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
  recentActivities: Array<{
    id: string;
    type: string;
    subject: string | null;
    body: string;
    occurredAt: Date;
    source: string;
  }>;
}

export interface ContactUpdateInput {
  firstName?: unknown;
  lastName?: unknown;
  email?: unknown;
  phone?: unknown;
  company?: unknown;
}

export interface ContactCreateInput {
  name?: unknown;
  firstName?: unknown;
  lastName?: unknown;
  email?: unknown;
  phone?: unknown;
  mobile?: unknown;
  company?: unknown;
  title?: unknown;
  jobTitle?: unknown;
  website?: unknown;
  address?: unknown;
  description?: unknown;
}

export interface OutboundContactSyncResult {
  status: "COMPLETED" | "FAILED" | "NOT_MAPPED";
  provider?: "HUBSPOT";
  retryable: boolean;
  error?: string;
}

function auditSourceForProvider(provider: string): "PLATFORM" | "HUBSPOT" | "MOCK" {
  if (provider === "HUBSPOT") return "HUBSPOT";
  if (provider === "MOCK") return "MOCK";
  return "PLATFORM";
}

function sourceCrmForProvider(
  provider: string,
): PersistedContactSummary["sourceCrm"] {
  switch (provider) {
    case "HUBSPOT":
      return "HubSpot";
    case "MOCK":
      return "Mock CRM";
    case "ZOHO":
      return "Zoho";
    case "PIPEDRIVE":
      return "Pipedrive";
    default:
      return "Salesforce";
  }
}

/**
 * Re-validates the selected client account for service callers that may be
 * invoked outside their normal route handler boundary.
 */
export async function prepareActiveClientSync(context: RequestContext) {
  if (isClientAccessVerified(context, context.activeClientAccountId)) return;
  await assertClientAccess(context.user, context.activeClientAccountId);
  markClientAccessVerified(context, context.activeClientAccountId);
}

function normalizeCompanyKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function matchClientAccountIdByCompany(
  clientAccounts: Array<{ id: string; name: string; brandName: string }>,
  companyName: string | null | undefined,
  fallbackClientAccountId: string,
  email?: string | null,
): string {
  const normalized = companyName?.trim().toLowerCase();
  if (normalized) {
    const exact = clientAccounts.find(
      (client) =>
        client.name.trim().toLowerCase() === normalized ||
        client.brandName.trim().toLowerCase() === normalized,
    );
    if (exact) return exact.id;

    const alphaKey = normalizeCompanyKey(companyName);
    if (alphaKey.length >= 3) {
      const fuzzy = clientAccounts.find((client) => {
        const nameKey = normalizeCompanyKey(client.name);
        const brandKey = normalizeCompanyKey(client.brandName);
        return (
          nameKey === alphaKey ||
          brandKey === alphaKey ||
          (nameKey.length >= 4 && (nameKey.includes(alphaKey) || alphaKey.includes(nameKey)))
        );
      });
      if (fuzzy) return fuzzy.id;
    }
  }

  const domainPart = email?.split("@")[1]?.split(".")[0]?.trim().toLowerCase();
  if (domainPart && domainPart.length >= 4) {
    const byDomain = clientAccounts.find((client) => {
      const nameKey = normalizeCompanyKey(client.name);
      const brandKey = normalizeCompanyKey(client.brandName);
      return nameKey.includes(domainPart) || brandKey.includes(domainPart);
    });
    if (byDomain) return byDomain.id;
  }

  return fallbackClientAccountId;
}

export async function persistContacts(
  context: RequestContext,
  connectionId: string,
  contacts: NormalizedContact[],
) {
  let recordsCreated = 0;
  let recordsUpdated = 0;

  if (contacts.length === 0) {
    return { recordsCreated, recordsUpdated };
  }

  const [existingRecords, orgClients] = await Promise.all([
    prisma.externalRecord.findMany({
      where: {
        connectionId,
        objectType: "CONTACT",
        externalId: { in: contacts.map((contact) => contact.id) },
      },
      select: { id: true, externalId: true, contactId: true },
    }),
    prisma.clientAccount.findMany({
      where: { organizationId: context.user.organizationId },
      select: { id: true, name: true, brandName: true },
    }),
  ]);
  const existingByExternalId = new Map(existingRecords.map((record) => [record.externalId, record]));

  const BATCH_SIZE = 8;
  for (let i = 0; i < contacts.length; i += BATCH_SIZE) {
    const batch = contacts.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (contact) => {
        const existing = existingByExternalId.get(contact.id);
        const resolvedClientAccountId = matchClientAccountIdByCompany(
          orgClients,
          contact.company,
          context.activeClientAccountId,
          contact.email,
        );
        const data = {
          firstName: contact.first_name,
          lastName: contact.last_name,
          email: contact.email || null,
          phone: contact.phone || null,
          company: contact.company || null,
          clientAccountId: resolvedClientAccountId,
        };

        if (existing?.contactId) {
          await prisma.contact.update({ where: { id: existing.contactId }, data });
          await prisma.externalRecord.update({
            where: { id: existing.id },
            data: { clientAccountId: resolvedClientAccountId, lastSyncedAt: new Date() },
          });
          return "updated" as const;
        }

        await prisma.contact.create({
          data: {
            organizationId: context.user.organizationId,
            ...data,
            externalRecords: {
              create: {
                clientAccountId: resolvedClientAccountId,
                connectionId,
                objectType: "CONTACT",
                externalId: contact.id,
                lastSyncedAt: new Date(),
              },
            },
          },
        });
        return "created" as const;
      }),
    );

    for (const outcome of results) {
      if (outcome === "updated") recordsUpdated += 1;
      else recordsCreated += 1;
    }
  }

  return { recordsCreated, recordsUpdated };
}

/** Manually syncs every connected CRM attached to the active client account. */
export async function syncActiveClientContacts(
  context: RequestContext,
  requestId: string,
): Promise<ContactSyncSummary> {
  await prepareActiveClientSync(context);

  const connections = await prisma.integrationConnection.findMany({
    where: activeClientIntegrationWhere(context),
    orderBy: { provider: "asc" },
  });

  if (connections.length === 0) {
    throw new AppError(
      "SYNC_CONNECTION_NOT_FOUND",
      409,
      "No connected CRM was found for the active client account.",
      "Connect a CRM for the selected client account before syncing.",
    );
  }

  const summary: ContactSyncSummary = {
    contacts: [],
    recordsRead: 0,
    recordsCreated: 0,
    recordsUpdated: 0,
    recordsFailed: 0,
    runs: [],
  };

  for (const connection of connections) {
    const result = await syncSingleConnectionContacts(context, connection, requestId);
    summary.contacts.push(...result.contacts);
    summary.recordsRead += result.recordsRead;
    summary.recordsCreated += result.recordsCreated;
    summary.recordsUpdated += result.recordsUpdated;
    summary.recordsFailed += result.recordsFailed;
    summary.runs.push(...result.runs);
  }

  if (summary.runs.every((run) => run.status === "FAILED")) {
    const firstFailure = summary.runs.find((run) => run.error)?.error;
    throw new AppError(
      "SYNC_FAILED",
      502,
      "All CRM sync runs failed.",
      firstFailure ?? "The sync could not be completed. Review sync history and retry manually.",
    );
  }

  return summary;
}

/** Unified Leads imports only the agency's HubSpot, regardless of selected client. */
export async function syncAgencyHubSpotContacts(
  context: RequestContext,
  requestId: string,
): Promise<ContactSyncSummary> {
  await prepareActiveClientSync(context);
  const connection = await prisma.integrationConnection.findFirst({
    where: agencyIntegrationWhere(context, "HUBSPOT"),
    orderBy: { updatedAt: "desc" },
  });
  if (!connection) {
    throw new AppError("SYNC_CONNECTION_NOT_FOUND", 409, "No usable agency HubSpot connection was found.", "Ask an Admin or Manager to connect the agency HubSpot account in Admin Integrations. Client CRM connections do not populate Unified Leads.");
  }
  const result = await syncSingleConnectionContacts(context, connection, requestId);
  if (result.runs.length === 0 || result.runs.every((run) => run.status === "FAILED")) {
    throw new AppError("SYNC_FAILED", 502, "Agency HubSpot sync failed.", result.runs.find((run) => run.error)?.error || "HubSpot sync failed. Existing agency contacts were retained; check the integration and retry.");
  }
  return result;
}

/** Runs one authorized agency/client connection through its provider pipeline. */
export async function syncSingleConnectionContacts(
  context: RequestContext,
  connection: IntegrationConnection,
  requestId: string,
): Promise<ContactSyncSummary> {
  await prepareActiveClientSync(context);
  const isCompanyConnection = connection.ownershipType === "COMPANY" && connection.organizationId === context.user.organizationId;
  const isClientConnection = connection.ownershipType === "CLIENT_ACCOUNT" && connection.organizationId === context.user.organizationId && connection.clientAccountId === context.activeClientAccountId;

  if (!isCompanyConnection && !isClientConnection) {
    throw new AppError("CLIENT_ACCESS_DENIED", 403, "Connection is outside the active client account.", "Choose an integration connected to the active client account.");
  }

  if (connection.provider === "HUBSPOT") {
    const { syncHubSpotSalesCrm } = await import("@/lib/sync/hubspot-sales-sync-service");
    return syncHubSpotSalesCrm(context, connection, requestId);
  }

  if (connection.provider === "ACTIVECAMPAIGN") {
    const { syncClientCrm } = await import("@/lib/client-crm/client-crm-service");
    const syncRes = await syncClientCrm(context, "ACTIVECAMPAIGN", connection.id);
    return {
      contacts: [],
      recordsRead: syncRes.count,
      recordsCreated: syncRes.count,
      recordsUpdated: 0,
      recordsFailed: 0,
      runs: [{ id: connection.id, provider: "ACTIVECAMPAIGN", status: "COMPLETED" }],
    };
  }

  const adapter = getCrmAdapter(connection.provider);
  if (!adapter.listContacts) {
    throw new AppError("CRM_PROVIDER_UNAVAILABLE", 422, `${connection.provider} does not support contact imports.`, "This provider cannot synchronize contacts.");
  }

  const syncRun = await prisma.syncRun.create({
    data: {
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
      connectionId: connection.id,
      userId: context.user.id,
      provider: connection.provider,
      trigger: "MANUAL",
      status: "RUNNING",
    },
  });

  await recordAuditEvent(context, {
    action: "CONTACT_SYNC_STARTED",
    entityType: "SYNC_RUN",
    entityId: syncRun.id,
    requestId,
    source: "PLATFORM",
    metadata: { provider: connection.provider },
  });

  try {
    const contacts = await adapter.listContacts(connection, { limit: 100 });
    const persisted = await persistContacts(context, connection.id, contacts);

      await prisma.$transaction([
        prisma.syncRun.update({
          where: { id: syncRun.id },
          data: {
            status: "COMPLETED",
            recordsRead: contacts.length,
            recordsCreated: persisted.recordsCreated,
            recordsUpdated: persisted.recordsUpdated,
            completedAt: new Date(),
          },
        }),
        prisma.integrationConnection.update({ where: { id: connection.id }, data: { lastSyncAt: new Date(), lastError: null, status: "CONNECTED" } }),
      ]);

      await recordAuditEvent(context, {
        action: "CONTACT_SYNC_COMPLETED",
        entityType: "SYNC_RUN",
        entityId: syncRun.id,
        requestId,
        source: auditSourceForProvider(connection.provider),
        metadata: {
          provider: connection.provider,
          recordsRead: contacts.length,
          recordsCreated: persisted.recordsCreated,
          recordsUpdated: persisted.recordsUpdated,
        },
      });

    return {
      contacts,
      recordsRead: contacts.length,
      recordsCreated: persisted.recordsCreated,
      recordsUpdated: persisted.recordsUpdated,
      recordsFailed: 0,
      runs: [{ id: syncRun.id, provider: connection.provider, status: "COMPLETED" }],
    };
  } catch (error) {
      const message = error instanceof Error ? error.message : "CRM sync failed.";
      await prisma.$transaction([
        prisma.syncRun.update({
          where: { id: syncRun.id },
          data: { status: "FAILED", recordsFailed: 1, errorMessage: message, completedAt: new Date() },
        }),
        prisma.integrationConnection.update({ where: { id: connection.id }, data: { lastError: message, status: "DEGRADED" } }),
      ]);
      await recordAuditEvent(context, {
        action: "CONTACT_SYNC_FAILED",
        entityType: "SYNC_RUN",
        entityId: syncRun.id,
        requestId,
        source: auditSourceForProvider(connection.provider),
        metadata: { provider: connection.provider },
      });

      const safeError = error instanceof AppError
        ? error.safeMessage
        : "The CRM sync failed. Review sync history and retry manually.";

    return {
      contacts: [], recordsRead: 0, recordsCreated: 0, recordsUpdated: 0, recordsFailed: 1,
      runs: [{ id: syncRun.id, provider: connection.provider, status: "FAILED", error: safeError }],
    };
  }
}

function normalizeContactUpdate(input: ContactUpdateInput): ContactWriteInput {
  const fields = ["firstName", "lastName", "email", "phone", "company"] as const;
  const provided = fields.filter((field) => input[field] !== undefined);
  if (provided.length === 0) {
    throw new AppError("INVALID_CONTACT_INPUT", 422, "No editable contact fields were supplied.", "Enter at least one contact field to save.");
  }

  const readRequired = (field: "firstName" | "lastName") => {
    const value = input[field];
    if (typeof value !== "string" || !value.trim()) {
      throw new AppError("INVALID_CONTACT_INPUT", 422, `${field} must be a non-empty string.`, "First and last name are required.");
    }
    return value.trim();
  };
  const readNullable = (field: "email" | "phone" | "company") => {
    const value = input[field];
    if (value === null) return null;
    if (typeof value !== "string") {
      throw new AppError("INVALID_CONTACT_INPUT", 422, `${field} must be a string or null.`, "Contact details must contain valid text.");
    }
    return value.trim() || null;
  };

  return {
    firstName: readRequired("firstName"),
    lastName: readRequired("lastName"),
    email: readNullable("email"),
    phone: readNullable("phone"),
    company: readNullable("company"),
  };
}

async function syncContactToHubSpot(
  context: RequestContext,
  contact: { id: string; firstName: string; lastName: string; email: string | null; phone: string | null; company: string | null },
  requestId: string,
): Promise<OutboundContactSyncResult> {
  const mappings = await prisma.externalRecord.findMany({
    where: {
      contactId: contact.id,
      objectType: "CONTACT",
      connection: hubspotConnectionWhere(context),
    },
    include: { connection: true },
  });

  if (mappings.length === 0) {
    return { status: "NOT_MAPPED", retryable: false };
  }

  const mapping = mappings[0];
  const syncRun = await prisma.syncRun.create({
    data: {
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
      connectionId: mapping.connectionId,
      userId: context.user.id,
      provider: "HUBSPOT",
      trigger: "MANUAL",
      status: "RUNNING",
    },
  });

  try {
    const adapter = getCrmAdapter("HUBSPOT");
    if (!adapter.updateContact) {
      throw new AppError("CRM_PROVIDER_UNAVAILABLE", 422, "HubSpot contact writes are unavailable.", "HubSpot cannot update this contact right now.");
    }
    await adapter.updateContact(mapping.connection, mapping.externalId, contact);
    await prisma.$transaction([
      prisma.externalRecord.update({ where: { id: mapping.id }, data: { lastSyncedAt: new Date() } }),
      prisma.syncRun.update({
        where: { id: syncRun.id },
        data: { status: "COMPLETED", recordsUpdated: 1, completedAt: new Date() },
      }),
    ]);
    await recordAuditEvent(context, {
      action: "CONTACT_OUTBOUND_SYNC_COMPLETED",
      entityType: "CONTACT",
      entityId: contact.id,
      requestId,
      source: "HUBSPOT",
      metadata: { provider: "HUBSPOT", direction: "OUTBOUND", externalId: mapping.externalId },
    });
    return { status: "COMPLETED", provider: "HUBSPOT", retryable: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : "HubSpot contact update failed.";
    const safeMessage = error instanceof AppError
      ? error.safeMessage
      : "HubSpot could not update this contact. Your local edit is saved; retry when the connection is available.";
    await prisma.syncRun.update({
      where: { id: syncRun.id },
      data: { status: "FAILED", recordsFailed: 1, errorMessage: message, completedAt: new Date() },
    });
    await recordAuditEvent(context, {
      action: "CONTACT_OUTBOUND_SYNC_FAILED",
      entityType: "CONTACT",
      entityId: contact.id,
      requestId,
      source: "HUBSPOT",
      metadata: { provider: "HUBSPOT", direction: "OUTBOUND", externalId: mapping.externalId },
    });
    return { status: "FAILED", provider: "HUBSPOT", retryable: true, error: safeMessage };
  }
}

function readOptionalText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new AppError("INVALID_CONTACT_INPUT", 422, "Contact fields must be valid text.", "Contact details must contain valid text.");
  }
  const trimmed = value.trim();
  return trimmed || null;
}

function normalizeContactCreate(input: ContactCreateInput): {
  writeInput: ContactWriteInput;
  description: string | null;
} {
  let firstName = readOptionalText(input.firstName) ?? "";
  let lastName = readOptionalText(input.lastName) ?? "";

  if (!firstName) {
    const fullName = readOptionalText(input.name);
    if (fullName) {
      const parts = fullName.split(/\s+/);
      firstName = parts[0] ?? "";
      lastName = parts.slice(1).join(" ");
    }
  }

  if (!firstName) {
    throw new AppError("INVALID_CONTACT_INPUT", 422, "Lead name is required.", "Enter the lead's name before saving.");
  }

  const email = readOptionalText(input.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError("INVALID_CONTACT_INPUT", 422, "Email address format is invalid.", "Enter a valid email address or leave email blank.");
  }

  const rawPhone = readOptionalText(input.phone);
  const mobilePhone = readOptionalText(input.mobile);
  const phone = rawPhone ?? mobilePhone;
  const company = readOptionalText(input.company);
  const jobTitle = readOptionalText(input.jobTitle) ?? readOptionalText(input.title);
  const rawWebsite = readOptionalText(input.website);
  const website = rawWebsite && !/^https?:\/\/$/i.test(rawWebsite) ? rawWebsite : null;
  const address = readOptionalText(input.address);
  const description = readOptionalText(input.description);

  return {
    writeInput: {
      firstName,
      lastName,
      email,
      phone,
      company,
      jobTitle,
      mobilePhone,
      website,
      address,
    },
    description,
  };
}

/** Creates a new agency lead in HubSpot first, then persists the mapped canonical Contact locally. */
export async function createAgencyContact(
  context: RequestContext,
  input: ContactCreateInput,
  requestId: string,
) {
  await prepareActiveClientSync(context);
  const { writeInput, description } = normalizeContactCreate(input);

  const connection = await prisma.integrationConnection.findFirst({
    where: agencyIntegrationWhere(context, "HUBSPOT"),
    orderBy: { updatedAt: "desc" },
  });
  if (!connection) {
    throw new AppError(
      "SYNC_CONNECTION_NOT_FOUND",
      409,
      "No usable agency HubSpot connection was found.",
      "Connect the agency HubSpot account in Admin Integrations before creating a lead in Unified Lead Directory.",
    );
  }

  const adapter = getCrmAdapter("HUBSPOT");
  if (!adapter.createContact) {
    throw new AppError(
      "CRM_PROVIDER_UNAVAILABLE",
      422,
      "HubSpot contact creation is unavailable.",
      "HubSpot cannot create contacts right now.",
    );
  }

  const [orgClients, matchedCompany] = await Promise.all([
    prisma.clientAccount.findMany({
      where: { organizationId: context.user.organizationId },
      select: { id: true, name: true, brandName: true },
    }),
    writeInput.company
      ? prisma.crmCompany.findFirst({
          where: {
            organizationId: context.user.organizationId,
            name: { equals: writeInput.company, mode: "insensitive" },
          },
          include: {
            externalRecords: {
              where: { connectionId: connection.id, objectType: "COMPANY" },
              select: { externalId: true },
              take: 1,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  const resolvedClientAccountId = matchClientAccountIdByCompany(
    orgClients,
    matchedCompany?.name ?? writeInput.company,
    context.activeClientAccountId,
    writeInput.email,
  );
  const companyExternalId = matchedCompany?.externalRecords[0]?.externalId;

  const syncRun = await prisma.syncRun.create({
    data: {
      organizationId: context.user.organizationId,
      clientAccountId: resolvedClientAccountId,
      connectionId: connection.id,
      userId: context.user.id,
      provider: "HUBSPOT",
      trigger: "MANUAL",
      status: "RUNNING",
    },
  });

  try {
    const externalCreated = await adapter.createContact(connection, writeInput, companyExternalId);
    const syncedAt = new Date();

    const contact = await prisma.contact.create({
      data: {
        organizationId: context.user.organizationId,
        clientAccountId: resolvedClientAccountId,
        assignedAgentId: context.user.id,
        firstName: writeInput.firstName,
        lastName: writeInput.lastName,
        email: writeInput.email,
        phone: writeInput.phone,
        company: matchedCompany?.name ?? writeInput.company,
        crmCompanyId: matchedCompany?.id ?? null,
        externalRecords: {
          create: {
            clientAccountId: resolvedClientAccountId,
            connectionId: connection.id,
            objectType: "CONTACT",
            externalId: externalCreated.id,
            lastSyncedAt: syncedAt,
          },
        },
      },
    });

    if (description) {
      await prisma.interaction.create({
        data: {
          organizationId: context.user.organizationId,
          clientAccountId: resolvedClientAccountId,
          contactId: contact.id,
          userId: context.user.id,
          type: "NOTE",
          direction: "INTERNAL",
          source: "MANUAL",
          subject: "Lead creation note",
          body: description,
          occurredAt: syncedAt,
        },
      });
    }

    await prisma.$transaction([
      prisma.syncRun.update({
        where: { id: syncRun.id },
        data: { status: "COMPLETED", recordsCreated: 1, completedAt: new Date() },
      }),
      prisma.integrationConnection.update({
        where: { id: connection.id },
        data: { status: "CONNECTED", lastError: null },
      }),
    ]);

    await recordAuditEvent(context, {
      action: "CONTACT_OUTBOUND_SYNC_COMPLETED",
      entityType: "CONTACT",
      entityId: contact.id,
      requestId,
      source: "HUBSPOT",
      clientAccountId: resolvedClientAccountId,
      metadata: {
        provider: "HUBSPOT",
        direction: "OUTBOUND",
        operation: "CREATE",
        externalId: externalCreated.id,
      },
    });

    return {
      contact,
      externalId: externalCreated.id,
      outboundSync: { status: "COMPLETED", provider: "HUBSPOT", retryable: false } as OutboundContactSyncResult,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "HubSpot contact creation failed.";
    await prisma.syncRun.update({
      where: { id: syncRun.id },
      data: { status: "FAILED", recordsFailed: 1, errorMessage: message, completedAt: new Date() },
    });
    await recordAuditEvent(context, {
      action: "CONTACT_OUTBOUND_SYNC_FAILED",
      entityType: "CONTACT",
      entityId: connection.id,
      requestId,
      source: "HUBSPOT",
      clientAccountId: resolvedClientAccountId,
      metadata: { provider: "HUBSPOT", direction: "OUTBOUND", operation: "CREATE" },
    });
    if (error instanceof AppError) throw error;
    throw new AppError(
      "EXTERNAL_SERVICE_ERROR",
      502,
      message,
      "HubSpot could not create this contact. Check the HubSpot connection and try again.",
    );
  }
}

/** Saves the canonical record first, then best-effort writes its mapped HubSpot record. */
export async function updateActiveClientContact(
  context: RequestContext,
  contactId: string,
  input: ContactUpdateInput,
  requestId: string,
) {
  await prepareActiveClientSync(context);
  const existing = await prisma.contact.findFirst({
    where: {
      id: contactId,
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
    },
  });
  if (!existing) {
    throw new AppError("CONTACT_NOT_FOUND", 404, "Contact is outside active client.", "This contact is not available for the selected client account.");
  }

  const data = normalizeContactUpdate({ ...existing, ...input });
  const persisted = await prisma.contact.update({ where: { id: contactId }, data });
  await recordAuditEvent(context, {
    action: "CONTACT_UPDATED",
    entityType: "CONTACT",
    entityId: contactId,
    requestId,
    source: "PLATFORM",
  });
  const outboundSync = await syncContactToHubSpot(context, persisted, requestId);
  return { contact: persisted, outboundSync };
}

/** Retries a previously failed outbound write without changing the canonical record. */
export async function retryActiveClientContactOutboundSync(
  context: RequestContext,
  contactId: string,
  requestId: string,
) {
  await prepareActiveClientSync(context);
  const contact = await prisma.contact.findFirst({
    where: {
      id: contactId,
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
    },
  });
  if (!contact) {
    throw new AppError("CONTACT_NOT_FOUND", 404, "Contact is outside active client.", "This contact is not available for the selected client account.");
  }
  return { contact, outboundSync: await syncContactToHubSpot(context, contact, requestId) };
}

export async function getActiveClientSyncHistory(context: RequestContext) {
  await prepareActiveClientSync(context);

  return prisma.syncRun.findMany({
    where: {
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
    },
    orderBy: { startedAt: "desc" },
    take: 25,
    select: {
      id: true,
      provider: true,
      trigger: true,
      status: true,
      recordsRead: true,
      recordsCreated: true,
      recordsUpdated: true,
      recordsFailed: true,
      categoryCounts: true,
      errorMessage: true,
      startedAt: true,
      completedAt: true,
    },
  });
}

/** Lightweight contact summary query for dropdown pickers (dialer, calendar, timeline, operations). */
export async function getActiveClientContactSummaries(
  context: RequestContext,
  options?: { scope?: "agency" | "client"; clientAccountId?: string },
) {
  await prepareActiveClientSync(context);
  if (options?.clientAccountId) {
    await assertClientAccess(context.user, options.clientAccountId);
  }

  const whereCondition: Record<string, unknown> = {
    organizationId: context.user.organizationId,
  };

  if (options?.scope === "agency") {
    whereCondition.externalRecords = {
      some: {
        objectType: "CONTACT",
        connection: { organizationId: context.user.organizationId, ownershipType: "COMPANY", provider: "HUBSPOT" },
      },
    };
    if (options.clientAccountId) {
      whereCondition.clientAccountId = options.clientAccountId;
    }
  } else {
    whereCondition.clientAccountId = options?.clientAccountId || context.activeClientAccountId;
  }

  return prisma.contact.findMany({
    where: whereCondition,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      company: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });
}

/** Returns canonical contacts persisted for the currently selected client only. */
export async function getActiveClientContacts(
  context: RequestContext,
  options?: { scope?: "agency" | "client"; clientAccountId?: string },
): Promise<PersistedContactSummary[]> {
  await prepareActiveClientSync(context);
  if (options?.clientAccountId) {
    await assertClientAccess(context.user, options.clientAccountId);
  }

  const whereCondition: Record<string, unknown> = {
    organizationId: context.user.organizationId,
  };

  if (options?.scope === "agency") {
    whereCondition.externalRecords = {
      some: {
        objectType: "CONTACT",
        connection: { organizationId: context.user.organizationId, ownershipType: "COMPANY", provider: "HUBSPOT" },
      },
    };
    if (options.clientAccountId) {
      whereCondition.clientAccountId = options.clientAccountId;
    }
  } else {
    whereCondition.clientAccountId = options?.clientAccountId || context.activeClientAccountId;
  }

  const activitySelect = { id: true, type: true, subject: true, body: true, occurredAt: true, source: true } as const;

  const contacts = await prisma.contact.findMany({
    where: whereCondition,
    include: {
      crmOwner: { select: { id: true, displayName: true, email: true } },
      crmCompany: {
        select: {
          id: true,
          name: true,
          domain: true,
          website: true,
          phone: true,
          industry: true,
          city: true,
          state: true,
          country: true,
          address: true,
          interactionLinks: {
            where: { interaction: { contactId: null, contactLinks: { none: {} } } },
            include: { interaction: { select: activitySelect } },
            orderBy: { interaction: { occurredAt: "desc" } },
            take: 10,
          },
        },
      },
      dealLinks: {
        include: {
          deal: {
            include: {
              crmOwner: { select: { id: true, displayName: true, email: true } },
              company: { select: { id: true, name: true } },
              dealProducts: { orderBy: { createdAt: "asc" } },
              interactionLinks: {
                where: { interaction: { contactId: null, contactLinks: { none: {} } } },
                include: { interaction: { select: activitySelect } },
                orderBy: { interaction: { occurredAt: "desc" } },
                take: 10,
              },
            },
          },
        },
      },
      deals: {
        include: {
          crmOwner: { select: { id: true, displayName: true, email: true } },
          company: { select: { id: true, name: true } },
          dealProducts: { orderBy: { createdAt: "asc" } },
          interactionLinks: {
            where: { interaction: { contactId: null, contactLinks: { none: {} } } },
            include: { interaction: { select: activitySelect } },
            orderBy: { interaction: { occurredAt: "desc" } },
            take: 10,
          },
        },
      },
      interactions: { orderBy: { occurredAt: "desc" }, take: 10, select: activitySelect },
      interactionLinks: {
        include: { interaction: { select: activitySelect } },
        orderBy: { interaction: { occurredAt: "desc" } },
        take: 10,
      },
      externalRecords: {
        ...(options?.scope === "agency" ? {
          where: { objectType: "CONTACT", connection: { organizationId: context.user.organizationId, ownershipType: "COMPANY", provider: "HUBSPOT" } },
        } : {}),
        include: { connection: { select: { provider: true } } },
        orderBy: { updatedAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return contacts.flatMap((contact) => {
    const externalRecord = contact.externalRecords[0];
    if (!externalRecord) return [];

    const allDeals = [...contact.dealLinks.map((link) => link.deal), ...contact.deals]
      .filter((deal, index, all) => all.findIndex((candidate) => candidate.id === deal.id) === index);

    const deals = allDeals
      .map((deal) => ({ id: deal.id, title: deal.title, valueCents: deal.valueCents, currency: deal.currency, status: deal.status, pipelineId: deal.pipelineId, pipelineLabel: deal.pipelineLabel, stageId: deal.stageId, stageLabel: deal.stageLabel, expectedCloseAt: deal.expectedCloseAt, closedAt: deal.closedAt, owner: deal.crmOwner, company: deal.company, dealProducts: deal.dealProducts }));

    const mergedActivityMap = new Map<string, typeof contact.interactions[number]>();
    for (const interaction of [
      ...contact.interactions,
      ...contact.interactionLinks.map((link) => link.interaction),
      ...(contact.crmCompany?.interactionLinks.map((link) => link.interaction) ?? []),
      ...allDeals.flatMap((deal) => deal.interactionLinks.map((link) => link.interaction)),
    ]) {
      if (!mergedActivityMap.has(interaction.id)) {
        mergedActivityMap.set(interaction.id, interaction);
      }
    }
    const recentActivities = [...mergedActivityMap.values()]
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, 10)
      .map((interaction) => {
        const normalized = interaction.source === "HUBSPOT"
          ? normalizeRichTextToPlainText(interaction.body) ?? "Activity logged in HubSpot"
          : interaction.body;
        return {
          ...interaction,
          body: resolveCallBodyWithTranscript({
            id: interaction.id,
            type: interaction.type,
            body: normalized,
            subject: interaction.subject,
            contact: { firstName: contact.firstName, lastName: contact.lastName, company: contact.company },
          }),
        };
      });

    const companyDetails = contact.crmCompany
      ? {
          id: contact.crmCompany.id,
          name: contact.crmCompany.name,
          domain: contact.crmCompany.domain,
          website: contact.crmCompany.website,
          phone: contact.crmCompany.phone,
          industry: contact.crmCompany.industry,
          city: contact.crmCompany.city,
          state: contact.crmCompany.state,
          country: contact.crmCompany.country,
          address: contact.crmCompany.address,
        }
      : null;

    return [{
      id: contact.id,
      externalId: externalRecord.externalId,
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email,
      phone: contact.phone,
      company: contact.company,
      sourceCrm: sourceCrmForProvider(externalRecord.connection.provider),
      createdAt: contact.createdAt,
      updatedAt: contact.updatedAt,
      crmOwner: contact.crmOwner,
      companyDetails,
      deals,
      recentActivities,
    }];
  });
}

export const getUnifiedLeads = (
  context: RequestContext,
  filter?: { clientAccountId?: string },
) => getActiveClientContacts(context, { scope: "agency", clientAccountId: filter?.clientAccountId });

export const updateAgencyContact = updateActiveClientContact;
