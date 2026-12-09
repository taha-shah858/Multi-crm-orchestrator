import type { NextRequest } from "next/server";
import { updateAssignmentCommissionRate } from "@/lib/admin/admin-service";
import { requireAuthenticatedUser } from "@/lib/auth/request-context";
import { success, withApiErrorHandling } from "@/lib/http/api-response";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) =>
    success(
      { assignment: await updateAssignmentCommissionRate(await requireAuthenticatedUser(request), await request.json()) },
      requestId,
    ),
  );
}
