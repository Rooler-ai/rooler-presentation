import { z } from "zod";

import { formatLongDate, todayIso } from "@/entities/safety/lib/dates";
import type {
  IncidentFileActivityCounts,
  IncidentFileActivityCreate,
  IncidentFileActivityRead,
  IncidentFileRead,
  MatterRead,
  PartyRead,
} from "@/shared/api/generated/models";
import type { ActivityFeedTag, ActivityFeedTone } from "@/shared/ui/activity-feed";

import type { ActivityUploadOwner } from "../api/upload-activity-files";

// ── The list: chips, lines, tags ──────────────────────────────────────────

/** A chip of the file's Activity — the backend's `category` (the key `follow-ups` has a hyphen). */
export type FileActivityChip = keyof IncidentFileActivityCounts;

/** The chips, in the order they show. */
export const FILE_ACTIVITY_CHIPS = [
  { value: "all", label: "All" },
  { value: "calls", label: "Calls" },
  { value: "emails", label: "Emails" },
  { value: "notes", label: "Notes" },
  { value: "documents", label: "Documents" },
  { value: "follow-ups", label: "Follow-ups" },
  { value: "system", label: "System" },
] as const satisfies readonly { value: FileActivityChip; label: string }[];

/** `?activity=` — the chosen chip, so a link can open one. */
export const FILE_ACTIVITY_FILTER_PARAM = "activity";

/**
 * The chips with the backend's counts. A chip with nothing in it is left out,
 * except All and the chip that is chosen (so it never vanishes under the user).
 */
export const fileActivityChips = (
  counts: IncidentFileActivityCounts | undefined,
  chosen: FileActivityChip = "all",
): { value: FileActivityChip; label: string; count: number }[] =>
  FILE_ACTIVITY_CHIPS.map((chip) => ({ ...chip, count: counts?.[chip.value] ?? 0 })).filter(
    (chip) => chip.value === "all" || chip.value === chosen || chip.count > 0,
  );

/** The feed's empty line per chip. */
export const fileActivityEmptyText = (chip: FileActivityChip): string => {
  switch (chip) {
    case "all":
      return "Nothing logged in this file yet.";
    case "calls":
      return "No calls logged yet.";
    case "emails":
      return "No emails logged yet.";
    case "notes":
      return "No notes yet.";
    case "documents":
      return "No documents added yet.";
    case "follow-ups":
      return "No follow-ups scheduled yet.";
    case "system":
      return "Nothing from Rooler yet.";
  }
};

/** What each type is called on the card's tertiary line. */
const TYPE_LABELS: Record<string, string> = {
  call: "Call",
  email: "Email",
  note: "Note",
  document: "Document",
  follow_up: "Follow-up",
  stage: "Stage change",
  payment: "Payment",
  decision: "Decision",
};

/** "Call · by Ana Safety"; Rooler when nobody logged it. */
export const fileActivityMetaLine = (entry: Pick<IncidentFileActivityRead, "type" | "who">) => {
  const who = entry.who?.full_name ?? "Rooler";
  const type = TYPE_LABELS[entry.type];
  return type ? `${type} · by ${who}` : `By ${who}`;
};

const isOverdue = (
  entry: Pick<IncidentFileActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string,
) =>
  entry.type === "follow_up" &&
  !entry.follow_up_done_at &&
  Boolean(entry.follow_up_on) &&
  entry.follow_up_on! < today;

/** The rail glyph's colour: green for money and a done follow-up, orange for an overdue one. */
export const fileActivityTone = (
  entry: Pick<IncidentFileActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string = todayIso(),
): ActivityFeedTone => {
  if (entry.type === "payment") return "done";
  if (entry.type !== "follow_up") return "neutral";
  if (entry.follow_up_done_at) return "done";
  return isOverdue(entry, today) ? "attention" : "neutral";
};

/** "Overdue" on a follow-up past its date. */
export const fileActivityTags = (
  entry: Pick<IncidentFileActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string = todayIso(),
): ActivityFeedTag[] => (isOverdue(entry, today) ? [{ label: "Overdue", tone: "danger" }] : []);

/** A follow-up's line: "Due Nov 30, 2026", "Was due …" once overdue, "Done …". */
export const fileFollowUpLine = (
  entry: Pick<IncidentFileActivityRead, "type" | "follow_up_on" | "follow_up_done_at">,
  today: string = todayIso(),
): string | null => {
  if (entry.type !== "follow_up") return null;
  if (entry.follow_up_done_at) return `Done ${formatLongDate(entry.follow_up_done_at)}`.trim();
  if (!entry.follow_up_on) return null;
  const day = formatLongDate(entry.follow_up_on);
  return isOverdue(entry, today) ? `Was due ${day}` : `Due ${day}`;
};

/**
 * The matter an entry is on, as a link: the claim (`CLM-…`) or, for a review's
 * note, the review (`DSP-…`). Null for an entry on the file itself.
 */
export const fileActivityMatterLink = (
  entry: Pick<
    IncidentFileActivityRead,
    "claim_uuid" | "claim_number" | "dispute_uuid" | "dispute_number"
  >,
): { label: string; href: string } | null => {
  if (entry.claim_uuid)
    return {
      label: entry.claim_number || "Claim",
      href: `/safety/claims/${encodeURIComponent(entry.claim_uuid)}`,
    };
  if (entry.dispute_uuid)
    return {
      label: entry.dispute_number || "Review",
      href: `/safety/disputes/${encodeURIComponent(entry.dispute_uuid)}`,
    };
  return null;
};

// ── The composer ──────────────────────────────────────────────────────────

export type FileActivityKind = "call" | "email" | "note" | "document" | "follow_up";

/** The Category select, the body's label and the toast once saved — the claim composer's. */
export const FILE_ACTIVITY_KINDS: Record<
  FileActivityKind,
  { label: string; textLabel: string; toast: string }
> = {
  call: { label: "Log call", textLabel: "What was said", toast: "Call logged" },
  email: { label: "Log email", textLabel: "Summary", toast: "Email logged" },
  note: { label: "Add note", textLabel: "Note", toast: "Note added" },
  document: {
    label: "Upload document",
    textLabel: "What is it (optional)",
    toast: "Document added",
  },
  follow_up: {
    label: "Schedule follow-up",
    textLabel: "What needs to happen",
    toast: "Follow-up scheduled",
  },
};

/** A select item can't carry `""`: the whole file has its own value, and sends no `claim_uuid`. */
export const ON_WHOLE_FILE = "whole_file";

export interface SelectOption {
  value: string;
  label: string;
}

type OnMatter = Pick<MatterRead, "uuid" | "kind" | "number" | "title" | "kind_label">;

/** "On": the whole file, then each claim of the file ("{number} · {title}"). Reviews take no entries here. */
export const fileActivityOnOptions = (matters: readonly OnMatter[]): SelectOption[] => [
  { value: ON_WHOLE_FILE, label: "The whole file" },
  ...matters
    .filter((matter) => matter.kind === "claim")
    .map((matter) => ({
      value: matter.uuid,
      label:
        [matter.number, matter.title].filter((part) => part?.trim()).join(" · ") ||
        matter.kind_label,
    })),
];

/**
 * "With" on a call or an email: the file's stakeholders that are real rows —
 * the driver and owner the page derives aren't, and the backend refuses them.
 */
export const fileActivityWithOptions = (
  parties: readonly Pick<PartyRead, "uuid" | "derived" | "name" | "organization" | "role_label">[],
): SelectOption[] =>
  parties
    .filter((party): party is typeof party & { uuid: string } =>
      Boolean(party.uuid && !party.derived && (party.name || party.organization)),
    )
    .map((party) => ({
      value: party.uuid,
      label: party.name
        ? `${party.name}, ${party.organization ?? party.role_label.toLowerCase()}`
        : (party.organization ?? ""),
    }));

/**
 * Where an uploaded document is filed: on a claim → the claim's documents; on
 * the whole file → the file's crash. A file with neither has nowhere the file
 * manager takes it (`incident_files` isn't an owner it accepts) → null.
 */
export const fileActivityUploadOwner = (
  on: string,
  file: Pick<IncidentFileRead, "crash">,
): ActivityUploadOwner | null => {
  if (on && on !== ON_WHOLE_FILE) return { ownerType: "claims", ownerUuid: on };
  if (file.crash?.uuid) return { ownerType: "carrier_crashes", ownerUuid: file.crash.uuid };
  return null;
};

/** On a file with no crash, a document must go on a claim. */
export const DOCUMENT_NEEDS_CLAIM = "Choose the claim to file this document under.";

export const fileActivitySchema = z
  .object({
    kind: z.union([z.enum(["call", "email", "note", "document", "follow_up"]), z.literal("")]),
    on: z.string(),
    with_party_uuid: z.string(),
    body: z.string(),
    follow_up_on: z.string(),
    has_file: z.boolean(),
    /** Set by the form from the file: a whole-file document has a crash to go to. */
    whole_file_uploads: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "") {
      ctx.addIssue({ code: "custom", path: ["kind"], message: "Choose a category." });
      return;
    }
    if (v.kind === "document") {
      if ((v.on === "" || v.on === ON_WHOLE_FILE) && !v.whole_file_uploads)
        ctx.addIssue({ code: "custom", path: ["on"], message: DOCUMENT_NEEDS_CLAIM });
      if (!v.has_file)
        ctx.addIssue({ code: "custom", path: ["has_file"], message: "Choose a file." });
      return;
    }
    if (v.kind === "follow_up" && !v.follow_up_on)
      ctx.addIssue({ code: "custom", path: ["follow_up_on"], message: "Choose a date." });
    if (v.body.trim().length < 3)
      ctx.addIssue({ code: "custom", path: ["body"], message: "Write a few words." });
  });
export type FileActivityValues = z.input<typeof fileActivitySchema>;

/**
 * The POST body (`IncidentFileActivityCreate`). The title is left to the
 * backend (it names the entry by kind); "With" only on a call or an email;
 * the date only on a follow-up; `claim_uuid` only when a claim is picked.
 */
export const fileActivityBody = (
  values: Omit<FileActivityValues, "kind" | "has_file" | "whole_file_uploads"> & {
    kind: FileActivityKind;
  },
  fileUuids: readonly string[] = [],
): IncidentFileActivityCreate => {
  const contact = values.kind === "call" || values.kind === "email";
  const claim = values.on && values.on !== ON_WHOLE_FILE ? values.on : null;
  return {
    type: values.kind,
    title: null,
    with_party_uuid: contact && values.with_party_uuid ? values.with_party_uuid : null,
    body: values.body.trim() || null,
    file_uuids: values.kind === "document" ? [...fileUuids] : [],
    follow_up_on: values.kind === "follow_up" ? values.follow_up_on || null : null,
    claim_uuid: claim,
  };
};

/** The form field a backend 422 belongs on; null → the form's own message. */
export const fileActivityErrorField = (
  message: string,
): "on" | "with_party_uuid" | "follow_up_on" | "body" | null => {
  if (/that matter isn['’]t in this file/i.test(message)) return "on";
  if (/that person isn['’]t in this file/i.test(message)) return "with_party_uuid";
  if (/^choose a date/i.test(message)) return "follow_up_on";
  if (/^write a few words/i.test(message)) return "body";
  return null;
};
