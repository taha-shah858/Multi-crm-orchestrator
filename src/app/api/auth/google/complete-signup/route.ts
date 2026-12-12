import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieOptions } from "@/lib/auth/auth-service";
import {
  finalizeGoogleAdminSignup,
  GOOGLE_SIGNUP_PENDING_COOKIE,
  readPendingGoogleSignup,
} from "@/lib/auth/google-oauth";
import { ACTIVE_CLIENT_ACCOUNT_COOKIE, SESSION_COOKIE } from "@/lib/auth/request-context";
import { withApiErrorHandling } from "@/lib/http/api-response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const pending = readPendingGoogleSignup(
      request.cookies.get(GOOGLE_SIGNUP_PENDING_COOKIE)?.value,
      request.nextUrl.origin,
    );
    return NextResponse.json({
      success: true,
      pending: {
        email: pending.email,
        name: pending.name,
        workspace: pending.workspace,
      },
      requestId,
    });
  });
}

export async function POST(request: NextRequest) {
  return withApiErrorHandling(request, async (requestId) => {
    const pending = readPendingGoogleSignup(
      request.cookies.get(GOOGLE_SIGNUP_PENDING_COOKIE)?.value,
      request.nextUrl.origin,
    );
    const body = (await request.json()) as { workspace?: unknown; name?: unknown };
    const { user, session, defaultClientAccountId } = await finalizeGoogleAdminSignup(pending, body);

    const response = NextResponse.json({ success: true, user, requestId }, { status: 201 });
    response.cookies.delete(GOOGLE_SIGNUP_PENDING_COOKIE);
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions);
    response.cookies.set(ACTIVE_CLIENT_ACCOUNT_COOKIE, defaultClientAccountId, sessionCookieOptions);
    return response;
  });
}
