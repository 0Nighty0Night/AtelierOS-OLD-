/**
 * Thin wrapper around console reporting for the root error boundary.
 * Used to be a Lovable-editor bridge; kept as a named export so the boundary
 * does not need to change, but the Lovable telemetry hooks are gone.
 */

const MAX_SERIALIZED_LENGTH = 2000;

export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  console.error(error, context);
}

// Loaders and server fns throw raw Responses and plain objects (a Supabase
// `{ message, code, details }`), which String() reduces to "[object ...]".
export function describeThrown(error: unknown): string {
  if (error instanceof Response) {
    return `Response ${error.status}${error.url ? ` at ${error.url}` : ""}`;
  }
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  const { message } = (error ?? {}) as { message?: unknown };
  if (typeof message === "string" && message.length > 0) return message;
  try {
    return JSON.stringify(error)?.slice(0, MAX_SERIALIZED_LENGTH) ?? String(error);
  } catch {
    return String(error);
  }
}
