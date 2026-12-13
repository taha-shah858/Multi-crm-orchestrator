"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AutoSyncScope = "agency" | "client" | "all";

interface UseAutoSyncOptions {
  scope: AutoSyncScope;
  enabled: boolean;
  /** Re-triggers on-mount check when this key changes (e.g., active client ID). */
  scopeKey?: string;
  /** Server-side staleness threshold in seconds (default 45s). */
  minAgeSeconds?: number;
  /** Minimum client-side gap between auto-sync pings in ms (default 30s). */
  minCheckIntervalMs?: number;
  /** Background refresh interval while tab is visible in ms (default 180s). */
  intervalMs?: number;
  /** Called silently whenever the server reports fresh synced records. */
  onSynced: () => void | Promise<void>;
}

export function useAutoSync({
  scope,
  enabled,
  scopeKey = "",
  minAgeSeconds = 45,
  minCheckIntervalMs = 30_000,
  intervalMs = 180_000,
  onSynced,
}: UseAutoSyncOptions) {
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const onSyncedRef = useRef(onSynced);

  useEffect(() => {
    onSyncedRef.current = onSynced;
  }, [onSynced]);

  const trigger = useCallback(
    async (forceCheck = false) => {
      if (!enabled || inFlightRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;

      const now = Date.now();
      if (!forceCheck && now - lastCheckAtRef.current < minCheckIntervalMs) return;

      inFlightRef.current = true;
      lastCheckAtRef.current = now;
      setIsAutoSyncing(true);

      try {
        const res = await fetch("/api/sync/auto", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scope, minAgeSeconds }),
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          success?: boolean;
          synced?: boolean;
          agency?: { lastSyncAt?: string | null };
          client?: { lastSyncAt?: string | null };
        };
        if (!data.success) return;

        const newestTimestamp = data.agency?.lastSyncAt || data.client?.lastSyncAt || null;
        if (newestTimestamp) setLastSyncedAt(newestTimestamp);

        if (data.synced) {
          await onSyncedRef.current();
        }
      } catch {
        // Silent background failure — manual Sync remains available as failsafe
      } finally {
        inFlightRef.current = false;
        setIsAutoSyncing(false);
      }
    },
    [enabled, minAgeSeconds, minCheckIntervalMs, scope],
  );

  // Trigger once on mount or when scopeKey changes (e.g., switching clients)
  useEffect(() => {
    if (!enabled) return;
    lastCheckAtRef.current = 0;
    void trigger(true);
  }, [enabled, scopeKey, trigger]);

  // Trigger on tab visibility / focus return + gentle interval while active
  useEffect(() => {
    if (!enabled) return;

    const handleVisible = () => {
      if (document.visibilityState === "visible") {
        void trigger(false);
      }
    };
    const handleFocus = () => {
      void trigger(false);
    };

    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("focus", handleFocus);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void trigger(false);
      }
    }, intervalMs);

    return () => {
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
    };
  }, [enabled, intervalMs, trigger]);

  return { isAutoSyncing, lastSyncedAt };
}
