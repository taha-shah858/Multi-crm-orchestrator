import type { NextRequest } from "next/server";
import { requireRequestContext } from "@/lib/auth/request-context";
import { success, withApiErrorHandling } from "@/lib/http/api-response";
import { runAutoSync, type AutoSyncScope } from "@/lib/sync/auto-sync-service";

export const dynamic = "force-dynamic";

const ALLOWED_SCOPES = new Set<AutoSyncScope>(["agency", "client", "all"]);

export async function POST(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const context = await requireRequestContext(request);
    let body: Record<string, unknown> = {};
    try {
      const parsed = await request.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      // Allow empty body; defaults to agency scope
    }

    const rawScope = typeof body.scope === "string" ? body.scope : "agency";
    const scope: AutoSyncScope = ALLOWED_SCOPES.has(rawScope as AutoSyncScope)
      ? (rawScope as AutoSyncScope)
      : "agency";
    const minAgeSeconds =
      typeof body.minAgeSeconds === "number" && Number.isFinite(body.minAgeSeconds)
        ? body.minAgeSeconds
        : undefined;

    const result = await runAutoSync(context, { scope, minAgeSeconds }, requestId);
    return success({ ...result }, requestId);
  });
}
