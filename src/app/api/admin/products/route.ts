import type { NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/request-context";
import { success, withApiErrorHandling } from "@/lib/http/api-response";
import { createClientProduct, listOrganizationProducts } from "@/lib/products/product-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const user = await requireAuthenticatedUser(request);
    const clientAccountId = request.nextUrl.searchParams.get("clientAccountId") || undefined;
    const products = await listOrganizationProducts(user, clientAccountId);
    return success({ products }, requestId);
  });
}

export async function POST(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const user = await requireAuthenticatedUser(request);
    const body = (await request.json()) as Record<string, unknown>;
    const product = await createClientProduct(user, body);
    return success({ product }, requestId, 201);
  });
}
