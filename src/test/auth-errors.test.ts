import { describe, expect, it } from "vitest";

import { translateAuthError } from "@/lib/auth-errors";

describe("translateAuthError", () => {
  it("returns a generic message for empty input", () => {
    expect(translateAuthError(null)).toMatch(/spróbuj ponownie/i);
    expect(translateAuthError(undefined)).toMatch(/spróbuj ponownie/i);
    expect(translateAuthError("   ")).toMatch(/spróbuj ponownie/i);
  });

  it("explains when the Google provider is disabled in Supabase", () => {
    expect(translateAuthError("Unsupported provider: provider is not enabled")).toMatch(/Google.*Supabase/i);
  });

  it("maps wrong credentials to a clear Polish message", () => {
    expect(translateAuthError("Invalid login credentials")).toBe("Nieprawidłowy e-mail lub hasło.");
  });

  it("asks the user to confirm their email", () => {
    expect(translateAuthError("Email not confirmed")).toMatch(/potwierdź adres e-mail/i);
  });

  it("handles duplicate registration", () => {
    expect(translateAuthError("User already registered")).toMatch(/już istnieje/i);
  });

  it("maps weak password responses", () => {
    expect(translateAuthError("Password should be at least 6 characters")).toMatch(/zbyt słabe/i);
  });

  it("maps rate limit responses", () => {
    expect(translateAuthError("Email rate limit exceeded")).toMatch(/za dużo prób/i);
  });

  it("falls back to the original text for unknown errors", () => {
    expect(translateAuthError("Something unexpected happened")).toBe("Something unexpected happened");
  });
});
