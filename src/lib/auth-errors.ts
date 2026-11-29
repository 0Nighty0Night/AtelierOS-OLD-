/**
 * Supabase auth errors come back in English and are often cryptic.
 * Map the ones we actually hit to short, actionable Polish messages.
 * Unknown errors fall through unchanged so they stay debuggable.
 */
export function translateAuthError(message: string | null | undefined): string {
  const raw = typeof message === "string" ? message.trim() : "";
  if (!raw) return "Nie udało się wykonać operacji. Spróbuj ponownie.";
  const lower = raw.toLowerCase();

  if (lower.includes("provider is not enabled") || lower.includes("unsupported provider")) {
    return "Logowanie przez Google nie jest włączone w panelu Supabase.";
  }
  if (lower.includes("invalid login credentials")) {
    return "Nieprawidłowy e-mail lub hasło.";
  }
  if (lower.includes("email not confirmed")) {
    return "Najpierw potwierdź adres e-mail — sprawdź skrzynkę i kliknij link z wiadomości.";
  }
  if (lower.includes("user already registered")) {
    return "Konto z tym adresem już istnieje. Zaloguj się lub zresetuj hasło.";
  }
  if (lower.includes("password should be at least") || lower.includes("weak password")) {
    return "Hasło jest zbyt słabe. Użyj co najmniej 6 znaków.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Za dużo prób. Odczekaj chwilę i spróbuj ponownie.";
  }
  if (lower.includes("invalid email") || lower.includes("unable to validate email")) {
    return "To nie wygląda na poprawny adres e-mail.";
  }
  return raw;
}
