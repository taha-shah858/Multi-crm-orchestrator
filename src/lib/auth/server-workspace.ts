import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { findAuthenticatedUser, listAccessibleClientAccounts } from "@/lib/auth/auth-service";
import { isAdminWorkspaceRole, workspaceHomeForRole } from "@/lib/auth/roles";
import { ACTIVE_CLIENT_ACCOUNT_COOKIE, SESSION_COOKIE } from "@/lib/auth/request-context";

export async function getPageUser() {
  const cookieStore = await cookies();
  return findAuthenticatedUser(cookieStore.get(SESSION_COOKIE)?.value);
}

export async function requireAgentWorkspaceUser() {
  const user = await getPageUser();
  if (!user) redirect("/login");
  return user;
}

export async function getAgentWorkspaceBootstrap() {
  const cookieStore = await cookies();
  const user = await findAuthenticatedUser(cookieStore.get(SESSION_COOKIE)?.value);
  if (!user) redirect("/login");
  const clientAccounts = await listAccessibleClientAccounts(user);
  const selectedId = cookieStore.get(ACTIVE_CLIENT_ACCOUNT_COOKIE)?.value;
  const hasActiveClientCookie = Boolean(
    selectedId && clientAccounts.some((account) => account.id === selectedId),
  );
  const activeClientAccountId = hasActiveClientCookie
    ? selectedId!
    : clientAccounts[0]?.id ?? "";
  return { user, clientAccounts, activeClientAccountId, hasActiveClientCookie };
}

export async function requireAdminWorkspaceUser() {
  const user = await getPageUser();
  if (!user) redirect("/login");
  if (!isAdminWorkspaceRole(user.role)) redirect(workspaceHomeForRole(user.role));
  return user;
}
