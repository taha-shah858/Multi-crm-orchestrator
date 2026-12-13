import type { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/request-context";
import { success, withApiErrorHandling } from "@/lib/http/api-response";
import { upsertAgentProductCommissionRate } from "@/lib/products/product-service";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const user = await requireAuthenticatedUser(request);
    const body = (await request.json()) as Record<string, unknown>;
    const rate = await upsertAgentProductCommissionRate(user, body);
    return success({ rate }, requestId);
  });
}
