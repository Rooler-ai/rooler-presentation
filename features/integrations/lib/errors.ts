import axios from "axios";

import { breadcrumb } from "@/shared/lib/monitoring";

/**
 * Extract a human-readable message from an unknown error. Understands:
 *   - Axios errors with FastAPI-style `{ detail: string | Array<{ msg }> }`
 *   - The schema validator's `422 { errors: string[] }`, shown as-is
 *   - Nested Nango error payloads under `detail.nango` / `detail.error`
 *   - Plain `Error` instances
 *
 * Leaves a breadcrumb with the status and the body so an integrations failure
 * can be read off the trail of the report the interceptor already filed.
 */
export const resolveIntegrationsError = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as unknown;
    breadcrumb(
      "integrations",
      "request failed",
      { status: error.response?.status, url: error.config?.url, body: data },
      "warning",
    );
    const fromDetail = readDetail(data);
    if (fromDetail) return fromDetail;
    if (error.message) return error.message;
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

const readDetail = (data: unknown): string | null => {
  if (!data || typeof data !== "object") return null;
  const { detail, errors } = data as { detail?: unknown; errors?: unknown };

  if (Array.isArray(errors)) {
    const messages = errors.filter(
      (item): item is string => typeof item === "string" && item.trim() !== "",
    );
    if (messages.length > 0) return messages.join("\n");
  }

  if (typeof detail === "string" && detail.trim()) return detail;

  if (Array.isArray(detail)) {
    const first = detail.find(
      (item): item is { msg?: unknown } =>
        typeof item === "object" && item !== null && "msg" in item,
    );
    const msg = first?.msg;
    if (typeof msg === "string" && msg.trim()) return msg;
  }

  if (detail && typeof detail === "object") {
    const record = detail as Record<string, unknown>;
    for (const key of ["message", "error", "nango", "reason"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }

  const topLevel = data as Record<string, unknown>;
  for (const key of ["message", "error"]) {
    const value = topLevel[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
};
