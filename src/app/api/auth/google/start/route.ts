import { NextResponse, type NextRequest } from "next/server";
import { createGoogleOAuthStart, GOOGLE_OAUTH_COOKIE } from "@/lib/auth/google-oauth";
import { AppError } from "@/lib/errors/app-error";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const flowParam = request.nextUrl.searchParams.get("flow");
  const flow = flowParam === "login" ? "LOGIN" : "ADMIN_SIGNUP";
  const workspace = request.nextUrl.searchParams.get("workspace");
  const workspaceRole = request.nextUrl.searchParams.get("role");

  try {
    const { authorizeUrl, cookieValue } = createGoogleOAuthStart(origin, {
      flow,
      workspace,
      workspaceRole,
    });
    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(GOOGLE_OAUTH_COOKIE, cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    const message =
      error instanceof AppError ? error.safeMessage : "Google authentication could not be started.";
    const fallback = new URL(flow === "LOGIN" ? "/login" : "/signup", origin);
    fallback.searchParams.set("role", flow === "LOGIN" && workspaceRole ? workspaceRole : "ADMIN");
    fallback.searchParams.set("google_error", message);
    return NextResponse.redirect(fallback);
  }
}
