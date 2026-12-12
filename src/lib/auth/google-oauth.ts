import "server-only";

import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import { createSession, listAccessibleClientAccounts, toAuthenticatedUser } from "@/lib/auth/auth-service";
import { nameValidator, workspaceValidator } from "@/lib/auth/validations";
import { isWorkspaceRole, workspaceHomeForRole, workspaceRoleForUserRole, type WorkspaceRole } from "@/lib/auth/roles";

export const GOOGLE_OAUTH_COOKIE = "multi_crm_google_oauth";
export const GOOGLE_SIGNUP_PENDING_COOKIE = "multi_crm_google_signup_pending";
const OAUTH_TTL_MS = 10 * 60 * 1000;
const PENDING_SIGNUP_TTL_MS = 15 * 60 * 1000;

export interface GoogleOAuthCookiePayload {
  state: string;
  verifier: string;
  workspace: string;
  flow: "ADMIN_SIGNUP" | "LOGIN";
  workspaceRole?: WorkspaceRole;
  exp: number;
}

export interface PendingGoogleSignupPayload {
  sub: string;
  email: string;
  name: string;
  workspace: string;
  exp: number;
}

export function googleAuthConfig(requestOrigin: string) {
  const clientId =
    process.env.GOOGLE_AUTH_CLIENT_ID?.trim() ||
    process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret =
    process.env.GOOGLE_AUTH_CLIENT_SECRET?.trim() ||
    process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  const baseOrigin = (process.env.APP_URL?.trim() || requestOrigin).replace(/\/$/, "");
  const redirectUri =
    process.env.GOOGLE_AUTH_REDIRECT_URI?.trim() ||
    `${baseOrigin}/api/auth/google/callback`;

  let uri: URL | undefined;
  try {
    uri = new URL(redirectUri);
  } catch {
    // invalid redirect URI
  }

  if (
    !clientId ||
    !clientSecret ||
    !uri ||
    uri.username ||
    uri.password ||
    uri.search ||
    uri.hash ||
    (uri.protocol !== "https:" &&
      !(uri.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(uri.hostname)))
  ) {
    throw new AppError(
      "INTEGRATION_CONFIGURATION_ERROR",
      503,
      "Google OAuth configuration is incomplete.",
      "Google authentication is not configured on the server yet.",
    );
  }

  return { clientId, clientSecret, redirectUri: uri.toString() };
}

function signingSecret(clientSecret: string) {
  return process.env.INTEGRATION_ENCRYPTION_KEY?.trim() || clientSecret;
}

function encodeSignedCookie<T extends object>(payload: T, secret: string) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function decodeSignedCookie<T>(cookieValue: string | undefined, secret: string, errorMessage: string): T {
  if (!cookieValue) {
    throw new AppError("INVALID_OAUTH_STATE", 400, "Missing signed cookie.", errorMessage);
  }
  const [encoded, sig] = cookieValue.split(".");
  if (!encoded || !sig) {
    throw new AppError("INVALID_OAUTH_STATE", 400, "Malformed signed cookie.", errorMessage);
  }
  const expectedSig = createHmac("sha256", secret).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    throw new AppError("INVALID_OAUTH_STATE", 400, "Invalid cookie signature.", errorMessage);
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    throw new AppError("INVALID_OAUTH_STATE", 400, "Unreadable signed cookie.", errorMessage);
  }
}

export function createGoogleOAuthStart(
  requestOrigin: string,
  options: { flow: "ADMIN_SIGNUP" | "LOGIN"; workspace?: string | null; workspaceRole?: string | null },
) {
  const config = googleAuthConfig(requestOrigin);
  if (options.flow === "LOGIN" && !isWorkspaceRole(options.workspaceRole)) {
    throw new AppError("INVALID_CREDENTIALS", 422, "A workspace role is required.", "Choose your workspace role before signing in with Google.");
  }

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const workspace = (options.workspace ?? "").trim().slice(0, 120);

  const payload: GoogleOAuthCookiePayload = {
    state,
    verifier,
    workspace,
    flow: options.flow,
    ...(options.flow === "LOGIN" && isWorkspaceRole(options.workspaceRole)
      ? { workspaceRole: options.workspaceRole }
      : {}),
    exp: Date.now() + OAUTH_TTL_MS,
  };
  const cookieValue = encodeSignedCookie(payload, signingSecret(config.clientSecret));

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");

  return { authorizeUrl: url.toString(), cookieValue };
}

export function verifyGoogleOAuthCookie(
  cookieValue: string | undefined,
  returnedState: string | null,
  requestOrigin: string,
): GoogleOAuthCookiePayload {
  const config = googleAuthConfig(requestOrigin);
  const payload = decodeSignedCookie<GoogleOAuthCookiePayload>(
    cookieValue,
    signingSecret(config.clientSecret),
    "Google authentication session expired. Please try again.",
  );

  const stateBuf = Buffer.from(payload.state || "");
  const retBuf = Buffer.from(returnedState || "");
  if (
    !returnedState ||
    !payload.exp ||
    Date.now() > payload.exp ||
    stateBuf.length !== retBuf.length ||
    !timingSafeEqual(stateBuf, retBuf)
  ) {
    throw new AppError("INVALID_OAUTH_STATE", 400, "Expired or mismatched OAuth state.", "Google authentication session expired. Please try again.");
  }

  return payload;
}

export async function exchangeGoogleProfile(
  requestOrigin: string,
  code: string,
  verifier: string,
) {
  const config = googleAuthConfig(requestOrigin);

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (!tokenRes.ok) {
    throw new AppError("EXTERNAL_SERVICE_ERROR", 502, `Google token exchange failed (${tokenRes.status}).`, "Google authentication failed. Please try again.");
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new AppError("EXTERNAL_SERVICE_ERROR", 502, "Missing Google access token.", "Google authentication returned an incomplete response.");
  }

  const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokenJson.access_token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!profileRes.ok) {
    throw new AppError("EXTERNAL_SERVICE_ERROR", 502, "Google profile lookup failed.", "Could not verify your Google account. Please try again.");
  }

  const profile = (await profileRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };
  const email = typeof profile.email === "string" ? profile.email.trim().toLowerCase() : "";
  if (!profile.sub || !email || profile.email_verified !== true) {
    throw new AppError("INVALID_SIGNUP", 422, "Google account email is not verified.", "Use a Google account with a verified email address.");
  }

  const name =
    (typeof profile.name === "string" && profile.name.trim()) ||
    email.split("@")[0] ||
    "Workspace administrator";

  return { sub: profile.sub, email, name };
}

export async function createPendingGoogleSignupCookie(
  requestOrigin: string,
  profile: { sub: string; email: string; name: string },
  workspace: string,
) {
  const existing = await prisma.user.findUnique({ where: { email: profile.email }, select: { id: true } });
  if (existing) {
    throw new AppError("EMAIL_IN_USE", 409, "Email already registered.", "An account already exists with this email. Go to Sign in to access your account.");
  }
  const config = googleAuthConfig(requestOrigin);
  const payload: PendingGoogleSignupPayload = {
    sub: profile.sub,
    email: profile.email,
    name: profile.name,
    workspace,
    exp: Date.now() + PENDING_SIGNUP_TTL_MS,
  };
  return encodeSignedCookie(payload, signingSecret(config.clientSecret));
}

export function readPendingGoogleSignup(
  cookieValue: string | undefined,
  requestOrigin: string,
): PendingGoogleSignupPayload {
  const config = googleAuthConfig(requestOrigin);
  const payload = decodeSignedCookie<PendingGoogleSignupPayload>(
    cookieValue,
    signingSecret(config.clientSecret),
    "Your Google sign-up session expired. Please continue with Google again.",
  );
  if (!payload.email || !payload.sub || !payload.exp || Date.now() > payload.exp) {
    throw new AppError("INVALID_OAUTH_STATE", 400, "Expired pending Google signup.", "Your Google sign-up session expired. Please continue with Google again.");
  }
  return payload;
}

export async function finalizeGoogleAdminSignup(
  pending: PendingGoogleSignupPayload,
  input: { workspace?: unknown; name?: unknown },
) {
  const parsedWorkspace = workspaceValidator.safeParse(input.workspace);
  if (!parsedWorkspace.success) {
    const msg = parsedWorkspace.error.issues[0]?.message || "Workspace title must only contain letters and spaces.";
    throw new AppError("INVALID_SIGNUP", 422, msg, msg);
  }
  const parsedName = nameValidator.safeParse(input.name);
  if (!parsedName.success) {
    const msg = parsedName.error.issues[0]?.message || "Administrator name must only contain letters and spaces.";
    throw new AppError("INVALID_SIGNUP", 422, msg, msg);
  }
  const workspace = parsedWorkspace.data;
  const name = parsedName.data;

  const existing = await prisma.user.findUnique({ where: { email: pending.email }, select: { id: true } });
  if (existing) {
    throw new AppError("EMAIL_IN_USE", 409, "Email already registered.", "An account already exists with this email. Go to Sign in to access your account.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({ data: { name: workspace } });
    const user = await tx.user.create({
      data: {
        organizationId: organization.id,
        name,
        email: pending.email,
        passwordHash: null,
        role: "ADMIN",
        status: "ACTIVE",
      },
    });
    const client = await tx.clientAccount.create({
      data: {
        organizationId: organization.id,
        name: `${workspace} primary account`,
        brandName: workspace,
        status: "ACTIVE",
      },
    });
    await tx.clientAssignment.create({ data: { clientAccountId: client.id, userId: user.id } });
    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        action: "USER_CREATED",
        entityType: "USER",
        entityId: user.id,
        source: "PLATFORM",
        metadata: { role: "ADMIN", signup: true, emailVerified: true, provider: "GOOGLE" },
      },
    });
    return { user, client };
  });

  const session = await createSession(result.user.id);
  return {
    user: toAuthenticatedUser(result.user),
    session,
    defaultClientAccountId: result.client.id,
  };
}

export async function completeGoogleLogin(
  email: string,
  workspaceRole: WorkspaceRole,
) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError("INVALID_CREDENTIALS", 401, "Account not found.", "No account exists for this Google email. Sign up first or ask your administrator for an invitation.");
  }
  if (user.status !== "ACTIVE") {
    throw new AppError("ACCOUNT_UNAVAILABLE", 403, "User account is unavailable.", "Ask an administrator to activate your account.");
  }
  if (workspaceRoleForUserRole(user.role) !== workspaceRole) {
    throw new AppError("INVALID_CREDENTIALS", 403, "Account role does not match the selected workspace.", "This account does not have access to the selected workspace. Choose the correct role and try again.");
  }

  const session = await createSession(user.id);
  const authenticated = toAuthenticatedUser(user);
  const clients = await listAccessibleClientAccounts(authenticated);
  await prisma.auditLog.create({
    data: {
      organizationId: user.organizationId,
      userId: user.id,
      action: "AUTH_SIGNED_IN",
      entityType: "AUTH_SESSION",
      source: "PLATFORM",
      metadata: { role: user.role, provider: "GOOGLE" },
    },
  });

  return {
    user: authenticated,
    session,
    defaultClientAccountId: clients[0]?.id ?? null,
    redirectPath: workspaceHomeForRole(user.role),
  };
}
