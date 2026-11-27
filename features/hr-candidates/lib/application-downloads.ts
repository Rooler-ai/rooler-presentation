import type { ApplicationTabRead, ApplicationVersionRead } from "@/shared/api/generated/models";

import type {
  ApplicationDownloads,
  ApplicationPdfFormat,
  CandidateApplication,
  CandidateApplicationView,
} from "../model/candidate-application";
import { toCandidateApplication } from "./application-sections";

const PDF_FORMATS: readonly ApplicationPdfFormat[] = ["regular", "secondary"];

/** The Download menu's item per format, in the menu's order. */
export const APPLICATION_PDF_FORMAT_LABELS: Record<ApplicationPdfFormat, string> = {
  regular: "Application (full)",
  secondary: "Application (summary)",
};

/** `downloads` is typed as an open dict — keep the flag and the two formats the route knows. */
export function toApplicationDownloads(downloads: ApplicationTabRead["downloads"] | undefined) {
  const formats = Array.isArray(downloads?.application_formats)
    ? (downloads.application_formats as unknown[])
    : [];
  return {
    consents: downloads?.consents === true,
    application_formats: PDF_FORMATS.filter((format) => formats.includes(format)),
  } satisfies ApplicationDownloads;
}

/** The query's `select`: the cards' narrowing plus what the toolbar reads. */
export function toCandidateApplicationView(read: ApplicationTabRead): CandidateApplicationView {
  return { ...toCandidateApplication(read), downloads: toApplicationDownloads(read.downloads) };
}

/**
 * "Version history" is worth a button once there is more than one version
 * (a signed one and a newer draft count) or the shown one is a staff edit.
 */
export function hasVersionHistory(
  application: Pick<CandidateApplication, "version" | "newer_draft">,
): boolean {
  const latest = Math.max(application.version?.version ?? 0, application.newer_draft?.version ?? 0);
  return latest > 1 || application.version?.edited_by_staff === true;
}

/** Today as YYYY-MM-DD in the viewer's time zone (`toISOString` would be UTC's day). */
export function localIsoDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Marcus O'Reed Jr." → "marcus-o-reed-jr"; nothing usable → "candidate". */
const slug = (name: string | null | undefined): string =>
  (name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "candidate";

/**
 * `application-marcus-reed-2026-10-23.pdf`; the summary adds `-summary`, a
 * picked version `-v2`, so two downloads of one day don't overwrite each other.
 */
export function applicationPdfFilename({
  name,
  format,
  version,
  date = localIsoDate(),
}: {
  name: string | null | undefined;
  format: ApplicationPdfFormat;
  version?: number | null;
  date?: string;
}): string {
  const kind = format === "secondary" ? "application-summary" : "application";
  const versionPart = version ? `-v${version}` : "";
  return `${kind}-${slug(name)}${versionPart}-${date}.pdf`;
}

/** Who made a version: the driver, a staff edit (with its reason), or a draft not signed yet. */
export function versionSourceLabel(
  version: Pick<ApplicationVersionRead, "status" | "edited_by_staff" | "edit_reason">,
): string {
  if (version.edited_by_staff) {
    const reason = version.edit_reason?.trim();
    return reason ? `Edited by staff · ${reason}` : "Edited by staff";
  }
  return version.status === "signed" ? "Driver" : "Driver · draft, not signed yet";
}

/** A diff side (`before` / `after` are raw answers): empty → "—", booleans → Yes / No, lists joined. */
export function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    const parts = value.map(formatChangeValue).filter((part) => part !== "—");
    return parts.length ? parts.join(", ") : "—";
  }
  if (typeof value === "object") {
    const parts = Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => [key, formatChangeValue(item)] as const)
      .filter(([, item]) => item !== "—")
      .map(([key, item]) => `${key}: ${item}`);
    return parts.length ? parts.join("; ") : "—";
  }
  return String(value);
}
