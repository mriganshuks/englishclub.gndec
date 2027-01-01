/**
 * Safely copies plain text to the clipboard using the programmatic Clipboard API,
 * stripping control characters, newlines, and hidden directionality/zero-width overrides
 * to prevent Pastejacking attacks.
 */
export async function safeCopyText(rawText: string): Promise<void> {
  const sanitized = String(rawText ?? "")
    .replace(/[\r\n\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();

  if (!sanitized) {
    throw new Error("Nothing to copy");
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    await navigator.clipboard.writeText(sanitized);
    return;
  }

  throw new Error("Clipboard API unavailable in this browser context");
}
