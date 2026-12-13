import "server-only";

import { prisma } from "@/lib/db/prisma";
import type { RequestContext } from "@/lib/models/canonical";
import { syncAgencyHubSpotContacts } from "@/lib/sync/contact-sync-service";
import { syncClientCrm } from "@/lib/client-crm/client-crm-service";

export type AutoSyncScope = "agency" | "client" | "all";

export interface AutoSyncTargetResult {
  provider: "HUBSPOT" | "ZOHO";
  status: "synced" | "fresh" | "in_progress" | "not_connected" | "error";
  synced: boolean;
  lastSyncAt: string | null;
  recordsCreated?: number;
  recordsUpdated?: number;
  error?: string;
}

export interface AutoSyncResponse {
  synced: boolean;
  agency?: AutoSyncTargetResult;
  client?: AutoSyncTargetResult;
}

const DEFAULT_MIN_AGE_SECONDS = 45;
const MIN_ALLOWED_AGE_SECONDS = 30;
const MAX_ALLOWED_AGE_SECONDS = 600;
const IN_FLIGHT_LOCK_MS = 2 * 60_000;

function clampMinAgeSeconds(value?: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_MIN_AGE_SECONDS;
  return Math.max(MIN_ALLOWED_AGE_SECONDS, Math.min(MAX_ALLOWED_AGE_SECONDS, Math.round(value)));
}

function isFresh(lastSyncAt: Date | null, minAgeMs: number): boolean {
  if (!lastSyncAt) return false;
  return Date.now() - lastSyncAt.getTime() < minAgeMs;
}

async function hasInFlightSync(connectionId: string): Promise<boolean> {
  const running = await prisma.syncRun.findFirst({
    where: {
      connectionId,
      status: "RUNNING",
      startedAt: { gt: new Date(Date.now() - IN_FLIGHT_LOCK_MS) },
    },
    select: { id: true },
  });
  return Boolean(running);
}

async function autoSyncAgencyHubSpot(
  context: RequestContext,
  minAgeMs: number,
  requestId: string,
): Promise<AutoSyncTargetResult> {
  const connection = await prisma.integrationConnection.findFirst({
    where: {
      organizationId: context.user.organizationId,
      ownershipType: "COMPANY",
      provider: "HUBSPOT",
      removedAt: null,
      status: { in: ["CONNECTED", "DEGRADED"] },
    },
    orderBy: { updatedAt: "desc" },
    select: { id: true, lastSyncAt: true },
  });

  if (!connection) {
    return { provider: "HUBSPOT", status: "not_connected", synced: false, lastSyncAt: null };
  }

  if (isFresh(connection.lastSyncAt, minAgeMs)) {
    return {
      provider: "HUBSPOT",
      status: "fresh",
      synced: false,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
    };
  }

  if (await hasInFlightSync(connection.id)) {
    return {
      provider: "HUBSPOT",
      status: "in_progress",
      synced: false,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
    };
  }

  try {
    const summary = await syncAgencyHubSpotContacts(context, requestId);
    return {
      provider: "HUBSPOT",
      status: "synced",
      synced: true,
      lastSyncAt: new Date().toISOString(),
      recordsCreated: summary.recordsCreated,
      recordsUpdated: summary.recordsUpdated,
    };
  } catch (error) {
    return {
      provider: "HUBSPOT",
      status: "error",
      synced: false,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
      error: error instanceof Error ? error.message : "HubSpot auto-sync failed.",
    };
  }
}

async function autoSyncClientZoho(
  context: RequestContext,
  minAgeMs: number,
): Promise<AutoSyncTargetResult> {
  const connection = await prisma.integrationConnection.findFirst({
    where: {
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
      ownershipType: "CLIENT_ACCOUNT",
      provider: "ZOHO",
      removedAt: null,
      status: { in: ["CONNECTED", "DEGRADED"] },
    },
    orderBy: { updatedAt: "desc" },
    select: { id: true, lastSyncAt: true },
  });

  if (!connection) {
    return { provider: "ZOHO", status: "not_connected", synced: false, lastSyncAt: null };
  }

  if (isFresh(connection.lastSyncAt, minAgeMs)) {
    return {
      provider: "ZOHO",
      status: "fresh",
      synced: false,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
    };
  }

  if (await hasInFlightSync(connection.id)) {
    return {
      provider: "ZOHO",
      status: "in_progress",
      synced: false,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
    };
  }

  const syncRun = await prisma.syncRun.create({
    data: {
      organizationId: context.user.organizationId,
      clientAccountId: context.activeClientAccountId,
      connectionId: connection.id,
      userId: context.user.id,
      provider: "ZOHO",
      status: "RUNNING",
    },
  });

  try {
    const result = await syncClientCrm(context, "ZOHO", connection.id);
    await prisma.syncRun.update({
      where: { id: syncRun.id },
      data: {
        status: "COMPLETED",
        recordsRead: result.count,
        recordsUpdated: result.count,
        completedAt: new Date(),
      },
    });
    return {
      provider: "ZOHO",
      status: "synced",
      synced: true,
      lastSyncAt: new Date().toISOString(),
      recordsUpdated: result.count,
    };
  } catch (error) {
    await prisma.syncRun.update({
      where: { id: syncRun.id },
      data: {
        status: "FAILED",
        recordsFailed: 1,
        errorMessage: error instanceof Error ? error.message : "Zoho auto-sync failed.",
        completedAt: new Date(),
      },
    });
    return {
      provider: "ZOHO",
      status: "error",
      synced: false,
      lastSyncAt: connection.lastSyncAt?.toISOString() ?? null,
      error: error instanceof Error ? error.message : "Zoho auto-sync failed.",
    };
  }
}

export async function runAutoSync(
  context: RequestContext,
  options: { scope?: AutoSyncScope; minAgeSeconds?: number },
  requestId: string,
): Promise<AutoSyncResponse> {
  const scope: AutoSyncScope = options.scope ?? "agency";
  const minAgeMs = clampMinAgeSeconds(options.minAgeSeconds) * 1000;

  const [agency, client] = await Promise.all([
    scope === "agency" || scope === "all"
      ? autoSyncAgencyHubSpot(context, minAgeMs, requestId)
      : Promise.resolve(undefined),
    scope === "client" || scope === "all"
      ? autoSyncClientZoho(context, minAgeMs)
      : Promise.resolve(undefined),
  ]);

  return {
    synced: Boolean(agency?.synced || client?.synced),
    ...(agency ? { agency } : {}),
    ...(client ? { client } : {}),
  };
}
