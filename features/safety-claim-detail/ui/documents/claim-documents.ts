import { z } from "zod";

import type { SafetyTone } from "@/entities/safety";
import type {
  ClaimDetailRead,
  DocumentFileRead,
  DocumentLetterRead,
  FolderRead,
  RecordRead,
} from "@/shared/api/generated/models";
import { titleCase } from "@/shared/lib/format";

import { LETTER_KIND_LABELS } from "../../lib/claim-labels";
import { formatLongDate } from "../../lib/dates";
import { parseAmount } from "../../model/schemas";

/** Demand letters are listed here but sent from the Recovery demand card. */
const DEMAND_KINDS = new Set(["demand", "demand_update", "recovery_demand"]);

/** A letter's title: the backend's, else the kind's label. */
export const letterTitle = (letter: DocumentLetterRead): string =>
  letter.title?.trim() || LETTER_KIND_LABELS[letter.kind] || "Letter";

/** The line under the title: who it goes to, then the rule it answers ("49 CFR 370.5: within 30 days"). */
export const letterSubline = (letter: DocumentLetterRead): string => {
  const sentTo = letter.sent_to?.name;
  return [typeof sentTo === "string" ? sentTo : letter.recipient_name, letter.rule]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(" · ");
};

/** The chip: "Sent {date}", "Draft", "Not needed", else "Not sent". */
export const letterChip = (letter: DocumentLetterRead): { label: string; tone: SafetyTone } => {
  if (letter.status === "sent" || (!letter.status && letter.sent_on)) {
    const day = formatLongDate(letter.sent_on ?? letter.sent_at ?? null);
    return { label: day ? `Sent ${day}` : "Sent", tone: "success" };
  }
  if (letter.status === "draft") return { label: "Draft", tone: "info" };
  if (letter.status === "not_needed") return { label: "Not needed", tone: "muted" };
  return { label: "Not sent", tone: "warning" };
};

/**
 * "Send to {name}" shows when the backend says the letter can go out from here
 * — never for a demand letter (the Recovery demand card sends those) or the
 * "not needed" row (no uuid).
 */
export const canSendLetter = (letter: DocumentLetterRead): boolean =>
  Boolean(letter.uuid) && letter.can_send === true && !DEMAND_KINDS.has(letter.kind);

export const sendLetterLabel = (letter: DocumentLetterRead): string =>
  letter.recipient_name?.trim() ? `Send to ${letter.recipient_name.trim()}` : "Send";

/**
 * The letter's text as the backend keeps it (`body`, strings only), in reading
 * order. Anything that isn't a non-empty string is left out.
 */
const LETTER_BODY_KEYS = [
  "heading",
  "letter_date",
  "recipient",
  "opening",
  "status_text",
  "reason",
  "closing",
  "signer",
] as const;

export const letterParagraphs = (response: Record<string, unknown> | undefined): string[] => {
  const body = response?.body;
  if (!body || typeof body !== "object") return [];
  const record = body as Record<string, unknown>;
  return LETTER_BODY_KEYS.map((key) => record[key]).filter(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );
};

/** A folder's name as the file manager labels it, else its name in title case. */
export const folderTitle = (folder: Pick<FolderRead, "name" | "label">): string =>
  folder.label?.trim() || titleCase(folder.name);

/** The Files list under the chosen folder (`null` = every file), newest first as sent. */
export const filesInFolder = (
  files: readonly DocumentFileRead[],
  folder: Pick<FolderRead, "files"> | null,
): DocumentFileRead[] => {
  if (!folder) return [...files];
  const inFolder = new Set((folder.files ?? []).map((file) => file.uuid));
  return files.filter((file) => inFolder.has(file.uuid));
};

/** What an empty Files list says. */
export const RESTRICTED_EMPTY_TEXT =
  "Only the claim owner and people with medical access see these files.";

export const filesEmptyText = (folder: Pick<FolderRead, "restricted"> | null): string => {
  if (!folder) return "No files on this claim yet.";
  return folder.restricted ? RESTRICTED_EMPTY_TEXT : "Nothing in this folder yet.";
};

/* ── Drafting letters ────────────────────────────────────────────────────── */

/** The kinds `POST /claims/{uuid}/letters` drafts (demand letters come from the Recovery demand card). */
export type LetterDraftKind = "acknowledgment" | "status" | "decision" | "first_report_of_injury";

/** The toast's name for a drafted letter. */
export const DRAFT_KIND_LABELS: Record<LetterDraftKind, string> = {
  acknowledgment: "Acknowledgment letter",
  status: "Status letter",
  decision: "Decision letter",
  first_report_of_injury: "First report of injury",
};

export const DRAFT_BUTTON_LABELS: Record<LetterDraftKind, string> = {
  acknowledgment: "Draft the acknowledgment",
  status: "Draft a status letter",
  decision: "Draft a decision letter",
  first_report_of_injury: "Draft the first report of injury",
};

/**
 * What the claim can draft from the Documents tab: on a cargo claim the
 * acknowledgment (once; 49 CFR 370.5), a status letter (one every 60 days
 * after day 120, so always) and a decision letter; on a driver injury the
 * first report of injury (once, and only for medical readers — the backend
 * hides it from everyone else). Other kinds draft none.
 */
export const letterDraftKinds = (
  claim: Pick<ClaimDetailRead, "claim_type">,
  letters: readonly Pick<DocumentLetterRead, "kind" | "uuid">[],
  { canSeeMedical }: { canSeeMedical: boolean },
): LetterDraftKind[] => {
  const has = (kind: string) => letters.some((l) => l.kind === kind && l.uuid);
  if (claim.claim_type === "cargo")
    return [...(has("acknowledgment") ? [] : (["acknowledgment"] as const)), "status", "decision"];
  if (claim.claim_type === "driver_injury" && canSeeMedical && !has("first_report_of_injury"))
    return ["first_report_of_injury"];
  return [];
};

/** What an empty Letters section says, by the claim's kind. */
export const lettersEmptyText = (claimType: string | null | undefined): string => {
  if (claimType === "cargo")
    return "No letters on this claim yet. A cargo claim gets an acknowledgment within 30 days, status letters from day 120 until it’s decided, and a decision letter.";
  if (claimType === "driver_injury")
    return "No letters on this claim yet. A driver injury gets the first report of injury to the workers’ comp insurer.";
  return "No letters on this claim. Cargo claims get acknowledgment, decision and status letters; driver injuries get the first report of injury. A recovery demand is sent from the Recovery demand card.";
};

/** "Draft a decision letter": pay, decline or a firm offer (an amount above $0), and an optional reason. */
export const decisionLetterSchema = z
  .object({
    decision: z.enum(["pay", "decline", "offer", ""]),
    amount: z.string(),
    reason: z.string().max(2000, "Keep the reason under 2,000 characters."),
  })
  .superRefine((v, ctx) => {
    if (v.decision === "")
      ctx.addIssue({ code: "custom", path: ["decision"], message: "Choose the decision." });
    if (v.decision === "offer" && !(parseAmount(v.amount) > 0))
      ctx.addIssue({ code: "custom", path: ["amount"], message: "Enter the amount offered." });
  });
export type DecisionLetterValues = z.input<typeof decisionLetterSchema>;

/* ── The incident file's records ─────────────────────────────────────────── */

/** A row of the incident file's records in the claim's Files list. */
export interface IncidentRecordFile {
  key: string;
  /** The stored file; `null` for a record on file with no copy uploaded (no View / Download). */
  uuid: string | null;
  /** The record's title ("Lawyer's letter"), numbered when it holds several files. */
  name: string;
  from: string;
}

export const FROM_INCIDENT_FILE = "From the incident file";
export const NO_COPY_UPLOADED = "no copy uploaded";

/**
 * The incident file's records in the claim's Files list (FRONTEND-320 #7,
 * `IncidentFileRead.records`): one row per stored file, labelled "From the
 * incident file", leaving out files the claim already lists (`/documents`);
 * and a record someone entered as on file (`status: ok`, not one Rooler
 * derives from the crash) with no file, marked "no copy uploaded".
 */
export const incidentRecordFiles = (
  records: readonly Pick<
    RecordRead,
    "uuid" | "title" | "line" | "file_uuids" | "status" | "derived"
  >[],
  claimFiles: readonly Pick<DocumentFileRead, "uuid">[],
): IncidentRecordFile[] => {
  const seen = new Set(claimFiles.map((f) => f.uuid));
  const out: IncidentRecordFile[] = [];
  records.forEach((record, recordIndex) => {
    const title = record.title?.trim() || "Record";
    const line = record.line?.trim();
    const all = record.file_uuids ?? [];
    if (all.length === 0) {
      if (record.status === "ok" && !record.derived)
        out.push({
          key: `record-${record.uuid ?? recordIndex}`,
          uuid: null,
          name: title,
          from: [FROM_INCIDENT_FILE, line, NO_COPY_UPLOADED].filter(Boolean).join(" · "),
        });
      return;
    }
    const uuids = all.filter((uuid) => !seen.has(uuid));
    uuids.forEach((uuid, index) => {
      seen.add(uuid);
      out.push({
        key: `file-${uuid}`,
        uuid,
        name: uuids.length > 1 ? `${title} (${index + 1})` : title,
        from: [FROM_INCIDENT_FILE, line].filter(Boolean).join(" · "),
      });
    });
  });
  return out;
};
