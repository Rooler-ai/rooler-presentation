import { z } from "zod";

import type {
  PublicDocumentRequestItem,
  PublicDocumentRequestPage,
} from "@/shared/api/generated/models";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";

/*
 * The document request page (`/hiring/documents/{token}`): what the office asked a
 * pre-hire person for. The backend answers only the open (`requested`) rows, so
 * "Received" exists only in this page's cache after a send.
 */

export type DocumentRequestPage = PublicDocumentRequestPage;
export type DocumentRequestItem = PublicDocumentRequestItem;

/** The kinds answered by typing (backend `INFO_KINDS`); the file kinds come with `accepts_file`. */
export type InfoKind = "license_info" | "ssn" | "date_of_birth";
export const INFO_KINDS: ReadonlySet<string> = new Set<InfoKind>([
  "license_info",
  "ssn",
  "date_of_birth",
]);
export const isInfoKind = (kind: string): kind is InfoKind => INFO_KINDS.has(kind);

/** What the backend takes for a file (`documents_rules.check_upload`): PDF, JPG or PNG, 20 MB. */
export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;
const FILE_TYPES = new Set(["application/pdf", "image/jpeg", "image/jpg", "image/png"]);
const FILE_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);
/**
 * The picker's `accept`: the exact types and extensions, so the phone offers the
 * camera and the photo library (iOS hands a HEIC photo over as JPEG) but nothing
 * the server would refuse. No `capture` — that would rule out a PDF or a saved photo.
 */
export const DOCUMENT_ACCEPT = "image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf";

/** `null` when the file can be sent, else the message the card shows (the backend's wording). */
export function documentFileProblem(file: { name: string; type: string; size: number }) {
  const dot = file.name.lastIndexOf(".");
  const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
  const type = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!FILE_TYPES.has(type) && !FILE_EXTENSIONS.has(extension)) {
    return "Upload a PDF, JPG or PNG file.";
  }
  if (file.size > DOCUMENT_MAX_BYTES) return "The file is larger than 20 MB.";
  if (file.size === 0) return "The file is empty.";
  return null;
}

/** `123456789` → `123-45-6789` as it is typed; anything but digits is dropped. */
export function formatSsnInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 9);
  if (digits.length <= 3) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
}

const STATE_CODES = new Set(US_STATE_OPTIONS.map((option) => option.value));

/** Local `yyyy-mm-dd` of today, so a birth date "in the future" means the person's tomorrow. */
const todayIso = (now: Date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export const licenseInfoSchema = z.object({
  license_number: z
    .string()
    .trim()
    .min(1, "Enter the license number")
    .max(40, "A license number has at most 40 characters"),
  license_state: z
    .string()
    .refine((value) => STATE_CODES.has(value), "Pick the state that issued it"),
});

export const ssnSchema = z.object({
  ssn: z
    .string()
    .refine(
      (value) => value.replace(/\D/g, "").length === 9,
      "Enter all 9 digits of your Social Security number",
    ),
});

export const dateOfBirthSchema = z.object({
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth")
    .refine((value) => value <= todayIso(), "The date of birth can't be in the future"),
});

export type LicenseInfoValues = z.infer<typeof licenseInfoSchema>;
export type SsnValues = z.infer<typeof ssnSchema>;
export type DateOfBirthValues = z.infer<typeof dateOfBirthSchema>;

/**
 * Apply a send: the request reads "Received". `stale` when the backend counts a
 * different number of open requests than the page shows (the office added or
 * closed one meanwhile) — the page then reloads its list.
 */
export function applySendResult(
  page: DocumentRequestPage,
  result: { request_uuid: string; remaining: number },
): { page: DocumentRequestPage; stale: boolean } {
  const requests = page.requests.map((request) =>
    request.uuid === result.request_uuid ? { ...request, status: "received" } : request,
  );
  const open = requests.filter((request) => request.status !== "received").length;
  return { page: { ...page, requests }, stale: open !== result.remaining };
}

/**
 * A reload lists only the open requests: keep the ones this visit already sent
 * (on top, still "Received") so the cards do not vanish under the person.
 */
export function keepReceived(
  fresh: DocumentRequestPage,
  previous: DocumentRequestPage | undefined,
): DocumentRequestPage {
  const received = (previous?.requests ?? []).filter(
    (request) =>
      request.status === "received" && !fresh.requests.some((item) => item.uuid === request.uuid),
  );
  return received.length ? { ...fresh, requests: [...received, ...fresh.requests] } : fresh;
}

/** Nothing left to send — also a later visit, when the backend lists no open request. */
export const allReceived = (page: DocumentRequestPage): boolean =>
  page.requests.every((request) => request.status === "received");
