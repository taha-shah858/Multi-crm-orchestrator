import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieOptions } from "@/lib/auth/auth-service";
import {
  completeGoogleLogin,
  createPendingGoogleSignupCookie,
  exchangeGoogleProfile,
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_SIGNUP_PENDING_COOKIE,
  verifyGoogleOAuthCookie,
} from "@/lib/auth/google-oauth";
import { ACTIVE_CLIENT_ACCOUNT_COOKIE, SESSION_COOKIE } from "@/lib/auth/request-context";
import { AppError } from "@/lib/errors/app-error";

export const dynamic = "force-dynamic";

function errorRedirect(origin: string, message: string, target: "login" | "signup" = "signup", role = "ADMIN") {
  const url = new URL(target === "login" ? "/login" : "/signup", origin);
  url.searchParams.set("role", role);
  url.searchParams.set("google_error", message);
  const response = NextResponse.redirect(url);
  response.cookies.delete(GOOGLE_OAUTH_COOKIE);
  return response;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const providerError = request.nextUrl.searchParams.get("error");
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  let flow: "ADMIN_SIGNUP" | "LOGIN" = "ADMIN_SIGNUP";
  let role = "ADMIN";

  try {
    const cookieValue = request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value;
    const payload = verifyGoogleOAuthCookie(cookieValue, state, origin);
    flow = payload.flow;
    role = payload.workspaceRole || "ADMIN";

    if (providerError) {
      return errorRedirect(
        origin,
        providerError === "access_denied"
          ? "Google authentication was cancelled."
          : "Google authentication failed. Please try again.",
        flow === "LOGIN" ? "login" : "signup",
        role,
      );
    }

    if (!code) {
      return errorRedirect(
        origin,
        "Missing Google authorization code. Please try again.",
        flow === "LOGIN" ? "login" : "signup",
        role,
      );
    }

    const profile = await exchangeGoogleProfile(origin, code, payload.verifier);

    if (payload.flow === "LOGIN") {
      const { session, defaultClientAccountId, redirectPath } = await completeGoogleLogin(
        profile.email,
        payload.workspaceRole ?? "ADMIN",
      );
      const response = NextResponse.redirect(new URL(redirectPath, origin));
      response.cookies.delete(GOOGLE_OAUTH_COOKIE);
      response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions);
      if (defaultClientAccountId) {
        response.cookies.set(ACTIVE_CLIENT_ACCOUNT_COOKIE, defaultClientAccountId, sessionCookieOptions);
      }
      return response;
    }

    const pendingCookie = await createPendingGoogleSignupCookie(origin, profile, payload.workspace);
    const nextUrl = new URL("/signup", origin);
    nextUrl.searchParams.set("role", "ADMIN");
    nextUrl.searchParams.set("google_complete", "1");
    const response = NextResponse.redirect(nextUrl);
    response.cookies.delete(GOOGLE_OAUTH_COOKIE);
    response.cookies.set(GOOGLE_SIGNUP_PENDING_COOKIE, pendingCookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 900,
    });
    return response;
  } catch (error) {
    const message =
      error instanceof AppError ? error.safeMessage : "Google authentication could not be completed.";
    return errorRedirect(origin, message, flow === "LOGIN" ? "login" : "signup", role);
  }
}
