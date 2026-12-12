"use client";

import { readApiJson } from "@/lib/http/client-api";

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const DEFAULT_TTL_MS = 60_000;
const MAX_ENTRIES = 120;

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function makeKey(scope: string, url: string) {
  return `${scope}::${url}`;
}

function pruneCache() {
  if (responseCache.size <= MAX_ENTRIES) return;
  const oldestKey = responseCache.keys().next().value;
  if (oldestKey !== undefined) responseCache.delete(oldestKey);
}

/** Returns a fresh cached payload immediately for instant UI paint (0ms navigation). */
export function getCachedApiValue<T>(scope: string, url: string, maxAgeMs = DEFAULT_TTL_MS): T | null {
  const key = makeKey(scope, url);
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > maxAgeMs) {
    responseCache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setCachedApiValue<T>(scope: string, url: string, data: T) {
  const key = makeKey(scope, url);
  responseCache.delete(key);
  responseCache.set(key, { data, updatedAt: Date.now() });
  pruneCache();
}

/**
 * Fetches JSON with in-flight deduplication and populates the scoped SWR cache.
 * Mutations should call `invalidateApiCache` so subsequent reads stay fresh.
 */
export async function fetchCachedApiJson<T extends { success?: boolean; error?: { message?: string } }>(
  scope: string,
  url: string,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<T> {
  const key = makeKey(scope, url);
  const existing = inFlightRequests.get(key);
  if (existing && !options?.signal) {
    return existing as Promise<T>;
  }

  const run = (async () => {
    const signal = options?.timeoutMs
      ? options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(options.timeoutMs)])
        : AbortSignal.timeout(options.timeoutMs)
      : options?.signal;
    const response = await fetch(url, { cache: "no-store", signal });
    const data = await readApiJson<T>(response);
    setCachedApiValue(scope, url, data);
    return data;
  })();

  if (!options?.signal) {
    inFlightRequests.set(key, run);
  }
  try {
    return await run;
  } finally {
    if (inFlightRequests.get(key) === run) {
      inFlightRequests.delete(key);
    }
  }
}

export function invalidateApiCache(urlPrefix?: string, scope?: string) {
  if (!urlPrefix && !scope) {
    responseCache.clear();
    inFlightRequests.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    const sep = key.indexOf("::");
    const keyScope = sep >= 0 ? key.slice(0, sep) : "";
    const keyUrl = sep >= 0 ? key.slice(sep + 2) : key;
    const scopeMatch = !scope || keyScope === scope;
    const urlMatch = !urlPrefix || keyUrl.startsWith(urlPrefix);
    if (scopeMatch && urlMatch) {
      responseCache.delete(key);
    }
  }
}
