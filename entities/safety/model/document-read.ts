import type { DriverCheck } from "@/shared/api/generated/models";

/*
 * Reading a ticket photo or an MVR into a draft (company sites + Safety 14
 * follow-ups, "Item 5"): `POST /safety/citations/extract` and
 * `POST /safety/citations/from-mvr/extract`. Both take 1–6 PDFs or photos and
 * the driver the person picked; the document never picks the driver, and
 * `driver_check` says whether the name / license number on it agree. Pure, so
 * the file rules and the wording of the check are unit-tested.
 */

/** `MAX_FILES` in the backend's `api/extract.py` (more is a 422). */
export const DOCUMENT_READ_MAX_FILES = 6;

/** `MAX_FILE_BYTES` in the backend's `services/document_extraction.py` (more is a 400). */
export const DOCUMENT_READ_MAX_BYTES = 20 * 1024 * 1024;

/** What the reader takes: a PDF, JPEG, PNG, WEBP or TIFF (anything else is a 400). */
export const DOCUMENT_READ_ACCEPT =
  "application/pdf,image/jpeg,image/png,image/webp,image/tiff,image/heic,.pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,.heic";

const READABLE_EXTENSIONS = /\.(pdf|jpe?g|png|webp|tiff?|heic)$/i;
const READABLE_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/tiff",
  "image/heic",
]);

/** Whether the backend can read the file: by its type, else its name (camera captures often lack one). */
export const isReadableFile = (file: Pick<File, "name" | "type">): boolean =>
  READABLE_TYPES.has(file.type.toLowerCase()) || READABLE_EXTENSIONS.test(file.name);

/**
 * The files picked so far plus a new pick: unreadable, too large and
 * duplicate (same name and size) files are left out, and the list stops at
 * six. `refused` is one sentence saying what was left out, or null.
 */
export function addReadFiles(
  current: readonly File[],
  picked: readonly File[],
): { files: File[]; refused: string | null } {
  const files = [...current];
  const problems = new Set<string>();
  for (const file of picked) {
    if (!isReadableFile(file)) {
      problems.add("Only PDFs and JPEG, PNG, WEBP, TIFF or HEIC photos can be read.");
      continue;
    }
    if (file.size > DOCUMENT_READ_MAX_BYTES) {
      problems.add("A file over 20 MB was left out.");
      continue;
    }
    if (files.some((f) => f.name === file.name && f.size === file.size)) continue;
    if (files.length >= DOCUMENT_READ_MAX_FILES) {
      problems.add(`At most ${DOCUMENT_READ_MAX_FILES} files.`);
      continue;
    }
    files.push(file);
  }
  return { files, refused: problems.size > 0 ? [...problems].join(" ") : null };
}

export type DriverCheckTone = "match" | "differs" | "unknown";

export interface DriverCheckView {
  tone: DriverCheckTone;
  title: string;
  /** The backend's reason ("The license number on the document isn't this driver's."), when it gave one. */
  detail: string | null;
  /** "On the document: JOHN SMITH · License D1234567", or null when it shows neither. */
  onDocument: string | null;
}

/** `driver_check` → what the notice says. "differs" is the one that must stop the person. */
export function driverCheckView(check: DriverCheck, noun: string): DriverCheckView {
  const parts = [
    check.name_on_document?.trim(),
    check.license_on_document?.trim() ? `License ${check.license_on_document.trim()}` : null,
  ].filter(Boolean);
  const onDocument = parts.length > 0 ? `On the ${noun}: ${parts.join(" · ")}` : null;
  switch (check.result) {
    case "matches":
      return {
        tone: "match",
        title: `The ${noun} matches this driver.`,
        detail: null,
        onDocument,
      };
    case "differs":
      return {
        tone: "differs",
        title: `This ${noun} may be another driver's.`,
        detail:
          check.message ??
          `The name or license number on the ${noun} isn't this driver's. Check the driver before you save.`,
        onDocument,
      };
    default:
      return {
        tone: "unknown",
        title: `Couldn't confirm the driver from the ${noun}.`,
        detail:
          check.message ?? "It shows no name or license number to compare. Check it yourself.",
        onDocument,
      };
  }
}

/** `max_length` of `ExtractDiscard.file_uuids` in the backend's `api/extract.py`. */
export const DOCUMENT_READ_DISCARD_BATCH = 12;

/** The files to discard as request bodies: blanks and repeats out, at most 12 each. */
export function discardBatches(fileUuids: readonly string[]): string[][] {
  const unique = [...new Set(fileUuids.filter(Boolean))];
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += DOCUMENT_READ_DISCARD_BATCH) {
    batches.push(unique.slice(i, i + DOCUMENT_READ_DISCARD_BATCH));
  }
  return batches;
}

/** The files stored by the latest read that nothing has saved yet. */
export interface ReadUploads {
  /** A new read stored these: the earlier read's files go, unless it stored nothing. */
  replace: (fileUuids: readonly string[]) => void;
  /** The person dropped the read (another driver, closed the dialog). */
  discard: () => void;
  /** The form was saved: the files are the record's now. */
  keep: () => void;
}

/**
 * Tracks an unsaved read's files so each is discarded at most once: `discard`
 * and `replace` empty the list before they send, and `keep` empties it with
 * nothing sent. A read that stored nothing leaves the form on the earlier
 * file, so that file stays.
 */
export function createReadUploads(send: (fileUuids: string[]) => void): ReadUploads {
  let held: string[] = [];
  return {
    replace: (fileUuids) => {
      const next = [...new Set(fileUuids.filter(Boolean))];
      if (next.length === 0) return;
      const replaced = held.filter((uuid) => !next.includes(uuid));
      held = next;
      if (replaced.length > 0) send(replaced);
    },
    discard: () => {
      const dropped = held;
      held = [];
      if (dropped.length > 0) send(dropped);
    },
    keep: () => {
      held = [];
    },
  };
}

/** The read's statuses the form answers in place (the rest are toasted). */
export const DOCUMENT_READ_INLINE_STATUSES: ReadonlySet<number> = new Set([400, 404, 422]);

/** Fallback sentence per inline status, used only when the server sent none. */
export function documentReadErrorFallback(status: number | undefined): string {
  switch (status) {
    case 400:
      return "Couldn't read it. Retake the photos in better light, or upload a clearer scan.";
    case 404:
      return "That driver isn't in the selected companies.";
    case 422:
      return `Attach 1 to ${DOCUMENT_READ_MAX_FILES} files.`;
    default:
      return "Couldn't read the document.";
  }
}
