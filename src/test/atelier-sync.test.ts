import { beforeEach, describe, expect, it } from "vitest";

import {
  clearUserCache,
  mergeStates,
  readUserCache,
  toTimestamp,
  unionGallery,
  userCacheKey,
  writeUserCache,
} from "@/lib/atelier-sync";
import type { State } from "@/lib/atelier";

type GalleryEntry = State["gallery"][number];

function makeState(overrides: Record<string, unknown> = {}): State {
  return { gallery: [], ...overrides } as unknown as State;
}

function makeEntry(date: string, image: string): GalleryEntry {
  return { date, image, note: "" } as unknown as GalleryEntry;
}

describe("toTimestamp", () => {
  it("parses ISO strings coming from Postgres", () => {
    expect(toTimestamp("2024-05-01T10:00:00.000Z")).toBe(Date.parse("2024-05-01T10:00:00.000Z"));
  });

  it("passes finite numbers through", () => {
    expect(toTimestamp(1714557600000)).toBe(1714557600000);
  });

  it("returns 0 for garbage so it can never win a comparison", () => {
    expect(toTimestamp(undefined)).toBe(0);
    expect(toTimestamp(null)).toBe(0);
    expect(toTimestamp("not-a-date")).toBe(0);
    expect(toTimestamp(Number.NaN)).toBe(0);
  });
});

describe("mergeStates", () => {
  it("returns null when both sides are empty", () => {
    expect(mergeStates(null, 0, null, 0)).toBeNull();
  });

  it("adopts the remote copy on a fresh device", () => {
    const remote = makeState({ skills: { anatomy: 40 }, updatedAt: 1 });
    const result = mergeStates(null, 0, remote, 1000);
    expect(result?.source).toBe("remote");
    expect(result?.state).toEqual(remote);
  });

  it("keeps the local copy when it was edited more recently", () => {
    const local = makeState({ skills: { anatomy: 55 } });
    const remote = makeState({ skills: { anatomy: 40 } });
    const result = mergeStates(local, 2000, remote, 1000);
    expect(result?.source).toBe("local");
    expect((result?.state.skills as Record<string, number>).anatomy).toBe(55);
  });

  it("prefers the remote copy on a timestamp tie, so empty state never overwrites the cloud", () => {
    const local = makeState({ skills: { anatomy: 0 } });
    const remote = makeState({ skills: { anatomy: 70 } });
    const result = mergeStates(local, 1000, remote, 1000);
    expect(result?.source).toBe("remote");
    expect((result?.state.skills as Record<string, number>).anatomy).toBe(70);
  });

  it("uploads local data when the cloud row does not exist yet", () => {
    const local = makeState({ skills: { anatomy: 12 } });
    const result = mergeStates(local, 500, null, 0);
    expect(result?.source).toBe("local");
    expect(result?.state).toEqual(local);
  });

  it("keeps gallery entries from both sides regardless of who wins", () => {
    const local = makeState({ gallery: [makeEntry("2024-05-02", "data:image/png;base64,BBB")] });
    const remote = makeState({ gallery: [makeEntry("2024-05-01", "data:image/png;base64,AAA")] });
    const result = mergeStates(local, 1000, remote, 2000);
    expect(result?.state.gallery).toHaveLength(2);
    expect(result?.state.gallery.map((g) => g.date)).toEqual(["2024-05-01", "2024-05-02"]);
  });
});

describe("unionGallery", () => {
  it("deduplicates identical entries", () => {
    const entry = makeEntry("2024-05-01", "data:image/png;base64,AAA");
    expect(unionGallery(makeState({ gallery: [entry] }), makeState({ gallery: [entry] }))).toHaveLength(1);
  });

  it("survives a malformed gallery field", () => {
    const broken = { gallery: "nope" } as unknown as State;
    expect(unionGallery(broken, null)).toEqual([]);
  });
});

describe("per-user cache", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("round-trips a snapshot", () => {
    const state = makeState({ skills: { anatomy: 33 } });
    writeUserCache("user-a", state, 1234);
    expect(readUserCache("user-a")).toEqual({ state, updatedAt: 1234 });
  });

  it("keeps accounts separated on a shared device", () => {
    writeUserCache("user-a", makeState({ skills: { anatomy: 10 } }), 1);
    writeUserCache("user-b", makeState({ skills: { anatomy: 90 } }), 1);
    expect(readUserCache("user-a")?.state).not.toEqual(readUserCache("user-b")?.state);
    clearUserCache("user-a");
    expect(readUserCache("user-a")).toBeNull();
    expect(readUserCache("user-b")).not.toBeNull();
  });

  it("uses a namespaced key", () => {
    expect(userCacheKey("abc")).toBe("atelier-state:abc");
  });

  it("ignores corrupted cache data instead of crashing", () => {
    window.localStorage.setItem(userCacheKey("user-a"), "{oops");
    expect(readUserCache("user-a")).toBeNull();
  });
});
