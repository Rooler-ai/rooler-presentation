import type { CdlMatchRead, DocumentRequestSendResult } from "@/shared/api/generated/models";
import { formatDate, titleCase } from "@/shared/lib/format";

/**
 * The comparison's fields, in the order the server always sends them
 * (`rows[].field`, docs/guides/hr/05-cdl-verification.md).
 */
const CDL_FIELD_LABELS: Readonly<Record<string, string>> = {
  side: "Side",
  name: "Name",
  date_of_birth: "Date of birth",
  license_number: "License number",
  state: "State",
  class: "Class",
  endorsements: "Endorsements",
  restrictions: "Restrictions",
  expiry_date: "Expiry date",
};

/** A comparison row's first cell — "Date of birth"; an unknown key reads as its words. */
export const cdlFieldLabel = (field: string): string => CDL_FIELD_LABELS[field] ?? titleCase(field);

/**
 * One cell of the comparison — the application's value or what a photo read.
 * The server masks identity values ("••/••/1988", "•••• 4821"), so strings
 * pass through untouched; only the expiry is a real date. Endorsements and
 * restrictions come as lists ("None" when empty); nothing read is "—".
 */
export const formatCdlValue = (field: string, value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) {
    const items = value.filter((item) => item !== null && item !== "").map(String);
    return items.length > 0 ? items.join(", ") : "None";
  }
  if (typeof value === "string") return field === "expiry_date" ? formatDate(value) : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "—";
};

/**
 * How many upload columns the table draws: the most any row compared. A match
 * that doesn't cover a newer upload yet (the board is "Checking") has fewer
 * than the tiles, so the columns follow the match, not the tiles.
 */
export const cdlUploadColumnCount = (match: CdlMatchRead): number =>
  match.rows.reduce((most, row) => Math.max(most, row.uploads.length), 0);

const DOC_KIND_LABELS: Readonly<Record<string, string>> = {
  cdl_front: "CDL front",
  cdl_back: "CDL back",
};

/** A requested document kind — "CDL front"; any other kind reads as its words. */
export const cdlDocKindLabel = (kind: string): string => DOC_KIND_LABELS[kind] ?? titleCase(kind);

const joinKinds = (kinds: string[]) => kinds.map(cdlDocKindLabel).join(" and ");

/**
 * The toast after "Request front and back photos": what went out new, what was
 * already open and only reminded (asking again never adds a second request).
 */
export const describeCdlPhotoRequest = (result: DocumentRequestSendResult): string => {
  const created = result.created ?? [];
  const reminded = result.reminded ?? [];
  const parts: string[] = [];
  if (created.length > 0) parts.push(`Requested the ${joinKinds(created)}.`);
  if (reminded.length > 0) parts.push(`Reminder sent for the ${joinKinds(reminded)}.`);
  return parts.length > 0 ? parts.join(" ") : "Request sent.";
};
