import { isAxiosError } from "axios";

/**
 * The structured half of a reconciliation error — what the toast's one sentence cannot
 * hold. The backend answers `{ detail: { message, code, … } }`; two codes carry a list
 * the screen should show in full rather than summarise:
 *
 * - `reconciliation_post_blocked` (409) — `lines`: each invoice that can no longer take
 *   its payment, and why. Nothing was applied.
 * - `reconciliation_file_unreadable` (422) — `headers`: the columns the file does have,
 *   so the user can see why none were recognised.
 */
export interface ArReconciliationErrorDetail {
  code: "reconciliation_post_blocked" | "reconciliation_file_unreadable";
  message: string;
  items: string[];
}

export const getArReconciliationErrorDetail = (
  error: unknown,
): ArReconciliationErrorDetail | null => {
  if (!isAxiosError(error)) return null;
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null) return null;

  const { code, message, lines, headers } = detail as {
    code?: unknown;
    message?: unknown;
    lines?: unknown;
    headers?: unknown;
  };
  const text = typeof message === "string" ? message : "";

  if (code === "reconciliation_post_blocked" && Array.isArray(lines)) {
    return {
      code,
      message: text,
      items: lines.map((line: { invoice_number?: string | null; reason?: string }) =>
        [line.invoice_number ?? "Invoice", line.reason].filter(Boolean).join(" — "),
      ),
    };
  }
  if (code === "reconciliation_file_unreadable" && Array.isArray(headers)) {
    return { code, message: text, items: headers.map(String) };
  }
  return null;
};
