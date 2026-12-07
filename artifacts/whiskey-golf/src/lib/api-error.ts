/** Strip the `HTTP 403 Forbidden: ` prefix Orval/customFetch adds. */
function stripHttpPrefix(message: string): string {
  return message.replace(/^HTTP \d+ [^:]+:\s*/, "").trim();
}

/**
 * Human-readable message for mutation failures, with clear 401/403 copy.
 */
export function getApiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  const status =
    err && typeof err === "object" && "status" in err && typeof (err as { status: unknown }).status === "number"
      ? (err as { status: number }).status
      : null;

  const raw =
    err instanceof Error && err.message
      ? stripHttpPrefix(err.message)
      : typeof err === "string"
        ? stripHttpPrefix(err)
        : "";

  if (status === 401) {
    return raw && !/^unauthorized$/i.test(raw) ? raw : "Please log in to continue.";
  }
  if (status === 403) {
    return raw || "You don't have permission to do that.";
  }
  return raw || fallback;
}

/** Parse a non-OK fetch Response into an Error with a sensible message. */
export async function errorFromResponse(res: Response): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  const message =
    res.status === 401
      ? (data.error ?? "Please log in to continue.")
      : res.status === 403
        ? (data.error ?? "You don't have permission to do that.")
        : (data.error ?? `HTTP ${res.status}`);
  const err = new Error(message) as Error & { status: number };
  err.status = res.status;
  return err;
}
