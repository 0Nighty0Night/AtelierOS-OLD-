/**
 * Sync helpers for the per-user copy of Atelier state.
 *
 * The app keeps a fast local cache in localStorage and mirrors it to the
 * `public.user_state` table. These helpers decide which copy wins and how to
 * cache per account, so two devices (or two accounts on one device) can never
 * silently destroy each other's progress.
 *
 * Pure functions only: no network, no Supabase client, so they can be unit
 * tested without a browser session.
 */
import type { State } from "./atelier";

export type SyncSnapshot = { state: State; updatedAt: number };

const CACHE_PREFIX = "atelier-state:";

export function userCacheKey(userId: string): string {
  return `${CACHE_PREFIX}${userId}`;
}

/** Parse the `updated_at` value coming from Postgres (or anything else) into epoch ms. */
export function toTimestamp(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function galleryOf(state: State | null): State["gallery"] {
  const value = (state as { gallery?: unknown } | null)?.gallery;
  return Array.isArray(value) ? (value as State["gallery"]) : [];
}

function galleryKey(entry: State["gallery"][number]): string {
  const e = entry as { date?: unknown; image?: unknown };
  return `${String(e.date ?? "")}|${String(e.image ?? "")}`;
}

/** Union of two galleries: keeps everything from both sides, drops duplicates. */
export function unionGallery(a: State | null, b: State | null): State["gallery"] {
  const seen = new Set<string>();
  const merged: State["gallery"] = [];
  for (const entry of [...galleryOf(a), ...galleryOf(b)]) {
    if (!entry || typeof entry !== "object") continue;
    const key = galleryKey(entry);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }
  return merged;
}

export type MergeResult = { state: State; source: "local" | "remote" };

/**
 * Pick the newer snapshot and keep the gallery from both sides.
 * Ties, and an empty local copy, resolve to the remote one, so a freshly
 * installed app never overwrites real cloud data with its empty state.
 */
export function mergeStates(
  local: State | null,
  localAt: number,
  remote: State | null,
  remoteAt: number,
): MergeResult | null {
  if (!local && !remote) return null;
  if (!local) return { state: { ...remote, gallery: galleryOf(remote) } as State, source: "remote" };
  if (!remote) return { state: { ...local, gallery: galleryOf(local) }, source: "local" };
  const remoteWins = remoteAt >= localAt;
  const base = remoteWins ? remote : local;
  return { state: { ...base, gallery: unionGallery(local, remote) }, source: remoteWins ? "remote" : "local" };
}

export function readUserCache(userId: string): SyncSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(userCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: unknown; updatedAt?: unknown };
    if (!parsed || typeof parsed !== "object" || !parsed.state) return null;
    return { state: parsed.state as State, updatedAt: toTimestamp(parsed.updatedAt) };
  } catch {
    return null;
  }
}

export function writeUserCache(userId: string, state: State, updatedAt: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(userCacheKey(userId), JSON.stringify({ state, updatedAt }));
  } catch {
    /* quota exceeded: the cloud copy is still authoritative, keep going */
  }
}

export function clearUserCache(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(userCacheKey(userId));
  } catch {
    /* ignore */
  }
}
