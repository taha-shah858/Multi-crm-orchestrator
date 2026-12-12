import type { NextRequest } from "next/server";
import { AppError } from "@/lib/errors/app-error";
import { findAuthenticatedUser, findAuthenticatedUserWithClientAccess } from "@/lib/auth/auth-service";
import type { RequestContext } from "@/lib/models/canonical";

export const SESSION_COOKIE = "multi_crm_session";
export const ACTIVE_CLIENT_ACCOUNT_COOKIE = "multi_crm_active_client";

const verifiedClientAccessByContext = new WeakMap<RequestContext, Set<string>>();

export function markClientAccessVerified(context: RequestContext, clientAccountId: string) {
  let verified = verifiedClientAccessByContext.get(context);
  if (!verified) {
    verified = new Set<string>();
    verifiedClientAccessByContext.set(context, verified);
  }
  verified.add(clientAccountId);
}

export function isClientAccessVerified(context: RequestContext, clientAccountId: string) {
  return verifiedClientAccessByContext.get(context)?.has(clientAccountId) ?? false;
}

/**
 * Resolves the persisted server session and validates both organization and
 * active-client access before domain services perform any query.
 */
export async function requireAuthenticatedUser(request: NextRequest) {
  const user = await findAuthenticatedUser(request.cookies.get(SESSION_COOKIE)?.value);
  if (!user) {
    throw new AppError(
      "UNAUTHENTICATED",
      401,
      "Missing or invalid session cookie.",
      "Please sign in before continuing.",
    );
  }

  return user;
}

export async function requireRequestContext(request: NextRequest): Promise<RequestContext> {
  const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
  const activeClientAccountId = request.cookies.get(ACTIVE_CLIENT_ACCOUNT_COOKIE)?.value;

  if (!activeClientAccountId) {
    await requireAuthenticatedUser(request);
    throw new AppError(
      "CLIENT_CONTEXT_REQUIRED",
      409,
      "No active client account was provided.",
      "Select a client account before performing this action.",
    );
  }

  const resolved = await findAuthenticatedUserWithClientAccess(sessionToken, activeClientAccountId);
  if (!resolved) {
    throw new AppError(
      "UNAUTHENTICATED",
      401,
      "Missing or invalid session cookie.",
      "Please sign in before continuing.",
    );
  }

  if (!resolved.hasClientAccess) {
    throw new AppError(
      "CLIENT_ACCESS_DENIED",
      403,
      "Client account access is denied.",
      "Choose a client account assigned to your user.",
    );
  }

  const context: RequestContext = { user: resolved.user, activeClientAccountId };
  markClientAccessVerified(context, activeClientAccountId);
  return context;
}

export function requireRole(context: RequestContext, roles: Array<RequestContext["user"]["role"]>) {
  if (!roles.includes(context.user.role)) {
    throw new AppError("FORBIDDEN", 403, "This action requires elevated access.", "Ask an administrator or manager for access.");
  }
}
