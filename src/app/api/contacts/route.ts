import type { NextRequest } from "next/server";
import { requireRequestContext } from "@/lib/auth/request-context";
import { withApiErrorHandling, success } from "@/lib/http/api-response";
import {
  createAgencyContact,
  getActiveClientContacts,
  getActiveClientContactSummaries,
} from "@/lib/sync/contact-sync-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const context = await requireRequestContext(request);
    const scope = request.nextUrl.searchParams.get("scope");
    const view = request.nextUrl.searchParams.get("view");
    const clientAccountId = request.nextUrl.searchParams.get("clientAccountId") || undefined;
    const options = {
      scope: scope === "agency" ? ("agency" as const) : ("client" as const),
      clientAccountId,
    };
    const contacts =
      view === "summary"
        ? await getActiveClientContactSummaries(context, options)
        : await getActiveClientContacts(context, options);
    return success({ contacts }, requestId);
  });
}

export async function POST(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const context = await requireRequestContext(request);
    const result = await createAgencyContact(context, await request.json(), requestId);
    return success(result, requestId, 201);
  });
}
