"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { invalidateApiCache } from "@/lib/http/client-cache";
import type { AuthenticatedUser, ClientAccountSummary } from "@/lib/models/canonical";

const pendingAccount: ClientAccountSummary = {
  id: "",
  organizationId: "",
  name: "Loading workspace",
  brandName: "Loading",
};

export interface InitialWorkspaceSession {
  user: AuthenticatedUser;
  clientAccounts: ClientAccountSummary[];
  activeClientAccountId: string;
  hasActiveClientCookie?: boolean;
}

interface ClientAccountContextValue {
  user: AuthenticatedUser | null;
  clientAccounts: ClientAccountSummary[];
  activeClientAccount: ClientAccountSummary;
  selectClientAccount: (clientAccountId: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  isClientAccountReady: boolean;
}

const ClientAccountContext = createContext<ClientAccountContextValue | undefined>(undefined);

export function ClientAccountProvider({
  children,
  initialSession,
}: {
  children: React.ReactNode;
  initialSession?: InitialWorkspaceSession;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthenticatedUser | null>(initialSession?.user ?? null);
  const [clientAccounts, setClientAccounts] = useState<ClientAccountSummary[]>(
    initialSession?.clientAccounts ?? [],
  );
  const [activeClientAccountId, setActiveClientAccountId] = useState(
    initialSession?.activeClientAccountId ?? initialSession?.clientAccounts[0]?.id ?? "",
  );
  const needsCookieSync = Boolean(
    initialSession?.user &&
      initialSession.clientAccounts.length > 0 &&
      !initialSession.hasActiveClientCookie,
  );
  const [isClientAccountReady, setIsClientAccountReady] = useState(
    Boolean(initialSession?.user && !needsCookieSync),
  );
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const refreshSession = useCallback(async () => {
    const currentPath = pathnameRef.current;
    if (currentPath?.startsWith("/login") || currentPath?.startsWith("/signup")) {
      setIsClientAccountReady(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (response.status === 401) {
        invalidateApiCache();
        setUser(null);
        setClientAccounts([]);
        setActiveClientAccountId("");
        setIsClientAccountReady(false);
        router.replace("/login");
        return;
      }
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("application/json")) {
        console.warn("[ClientAccountContext] Unexpected response fetching session:", response.status);
        return;
      }
      const payload = (await response.json()) as {
        success?: boolean;
        user?: AuthenticatedUser;
        clientAccounts?: ClientAccountSummary[];
        activeClientAccountId?: string | null;
      };
      if (!payload.success || !payload.user) {
        return;
      }
      const accounts = payload.clientAccounts ?? [];
      setUser(payload.user);
      setClientAccounts(accounts);
      setActiveClientAccountId(payload.activeClientAccountId ?? accounts[0]?.id ?? "");
      setIsClientAccountReady(true);
    } catch (err) {
      console.warn("[ClientAccountContext] Error refreshing session:", err);
    }
  }, [router]);

  // Only fetch /api/auth/me on mount when no server-hydrated session was provided
  // or when the active-client cookie still needs to be persisted by /api/auth/me.
  // Never re-fetch on every sidebar navigation.
  useEffect(() => {
    if (initialSession?.user && !needsCookieSync) return;
    void refreshSession();
  }, [initialSession?.user, needsCookieSync, refreshSession]);

  const selectClientAccount = useCallback(async (clientAccountId: string) => {
    if (!clientAccounts.some((account) => account.id === clientAccountId) || clientAccountId === activeClientAccountId) return;
    const response = await fetch("/api/auth/client-account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientAccountId }) });
    const payload = await response.json().catch(() => null) as { success?: boolean; error?: { message?: string } } | null;
    if (!response.ok || !payload?.success) throw new Error(payload?.error?.message ?? "The client account could not be selected.");
    setActiveClientAccountId(clientAccountId);
  }, [activeClientAccountId, clientAccounts]);

  const value = useMemo(() => ({
    user,
    clientAccounts,
    activeClientAccount: clientAccounts.find((account) => account.id === activeClientAccountId) ?? clientAccounts[0] ?? pendingAccount,
    selectClientAccount,
    refreshSession,
    isClientAccountReady,
  }), [activeClientAccountId, clientAccounts, isClientAccountReady, refreshSession, selectClientAccount, user]);

  return <ClientAccountContext.Provider value={value}>{children}</ClientAccountContext.Provider>;
}

export function useClientAccount() {
  const context = useContext(ClientAccountContext);
  if (!context) throw new Error("useClientAccount must be used within a ClientAccountProvider");
  return context;
}
