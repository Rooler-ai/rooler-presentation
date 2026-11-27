import type {
  DocumentSlotsRead,
  SlotFileRead,
  SlotRead,
  SlotVersionRead,
} from "@/shared/api/generated/models";
import { formatDate, capitalize } from "@/shared/lib/format";
import { DOCUMENT_SLOT_STATUS_PILL, type DocumentSlotPill } from "@/shared/ui/document-slots";

/**
 * An owner's document slots (Documents tab grids, the rail's checklist) over
 * `GET /{trucks|trailers|drivers}/{uuid}/document-slots`
 * (`docs/guides/fleet/09-document-slots.md`): typed slots with the binder's
 * (or the driver file's) status, so the views always agree.
 */

/**
 * The slot's current version: its files, front then back (`files`). Falls back
 * to the deprecated `file` while the backend still sends both — drop the
 * fallback once it removes `file` / `history`.
 */
export const slotFiles = (slot: Pick<SlotRead, "files" | "file">): SlotFileRead[] =>
  slot.files ?? (slot.file ? [slot.file] : []);

/**
 * The slot's earlier versions, newest first (`versions`). Falls back to the
 * deprecated `history`, one file per version — drop the fallback once the
 * backend removes `file` / `history`.
 */
export const slotVersions = (slot: Pick<SlotRead, "versions" | "history">): SlotVersionRead[] =>
  slot.versions ??
  (slot.history ?? []).map((file) => ({
    files: [file],
    issued_on: file.issued_on,
    expires_on: file.expires_on,
    review: file.review,
    extraction: file.extraction,
    dates_source: file.dates_source,
    uploaded_at: file.uploaded_at,
  }));

type OnFileFields = "files" | "file" | "can_open" | "status" | "source";

export interface DocumentSlotGroup {
  key: string;
  title: string;
  slots: SlotRead[];
}

const GROUP_TITLES: Record<string, string> = {
  truck: "This truck",
  trailer: "Hooked-up trailer",
  carrier: "Carrier",
  other: "Other",
  driver: "Driver qualification file",
};

/**
 * A group's card title: the binder's group names, an unknown one capitalised.
 * On a trailer's own tab its slots are "This trailer", not the hooked-up one.
 */
export const documentGroupTitle = (group: string, ownerType: string = "truck"): string => {
  if (ownerType === "trailer" && group === "trailer") return "This trailer";
  return GROUP_TITLES[group] ?? (group ? capitalize(group) : "Other");
};

/** The slots by `group`, in the order the server lists them. */
export const documentSlotGroups = (
  tab: DocumentSlotsRead | null | undefined,
): DocumentSlotGroup[] => {
  const groups = new Map<string, SlotRead[]>();
  for (const slot of tab?.slots ?? []) {
    const list = groups.get(slot.group);
    if (list) list.push(slot);
    else groups.set(slot.group, [slot]);
  }
  const ownerType = tab?.owner ?? "truck";
  return [...groups].map(([key, slots]) => ({
    key,
    title: documentGroupTitle(key, ownerType),
    slots,
  }));
};

/**
 * Whether a slot holds a current version (a `missing` slot can: on file, but
 * without its expiry date). A restricted slot you can't open sends no files —
 * its status says whether something is there; an annual driver slot can be
 * satisfied by a screening check or a resolved compliance item, no file.
 */
export const isSlotOnFile = (slot: Pick<SlotRead, OnFileFields>): boolean => {
  if (slotFiles(slot).length > 0) return true;
  const satisfied =
    slot.status === "valid" || slot.status === "expiring" || slot.status === "expired";
  if (slot.can_open === false) return satisfied;
  return satisfied && slot.source != null && slot.source !== "file";
};

/**
 * "4 of 6 on file" over the required slots; the not-required ones (title,
 * Form 2290…) are added only when some hold a file: "4 of 6 on file · 1 more".
 * A group with no required slot counts its files: "1 on file" / "Nothing on file".
 */
export const documentsOnFileSummary = (slots: readonly SlotRead[]): string => {
  const required = slots.filter((slot) => slot.required);
  const extra = slots.filter((slot) => !slot.required && isSlotOnFile(slot)).length;
  if (required.length === 0) return extra > 0 ? `${extra} on file` : "Nothing on file";
  const base = `${required.filter(isSlotOnFile).length} of ${required.length} on file`;
  return extra > 0 ? `${base} · ${extra} more` : base;
};

/** The current file's dates are being read from it (the server calls a reading over 10 minutes failed). */
export const isSlotReading = (slot: Pick<SlotRead, "extraction" | OnFileFields>): boolean =>
  isSlotOnFile(slot) && slot.extraction === "pending";

/** The current file's dates were read from it and nobody has checked them yet. */
export const isSlotDatesToCheck = (
  slot: Pick<SlotRead, "dates_source" | "review" | OnFileFields>,
): boolean => isSlotOnFile(slot) && slot.dates_source === "extracted" && slot.review === "pending";

/** Reading the current file failed — the slot is missing until someone enters the dates. */
export const isSlotReadingFailed = (
  slot: Pick<SlotRead, "extraction" | "needs_expiry_date" | OnFileFields>,
): boolean => isSlotOnFile(slot) && slot.extraction === "failed" && slot.needs_expiry_date === true;

/**
 * Whether "Read again" fits the current file. The server rereads only the
 * slots it reads (registration / cab card, annual inspection, Form 2290,
 * lease) and refuses hand-typed dates and a reading still running. The slot
 * doesn't say whether it's a read one, so this relies on `extraction`: a file
 * of a read slot carries done / failed, one of an unread slot (title, signed
 * roadside report) or from before readings carries null — and a stray 422 is
 * still shown as the server's sentence.
 */
export const canReadSlotAgain = (
  slot: Pick<SlotRead, "extraction" | "dates_source" | OnFileFields>,
): boolean =>
  slotFiles(slot).length > 0 &&
  slot.dates_source !== "manual" &&
  (slot.extraction === "done" || slot.extraction === "failed");

/**
 * A slot's pill. A reading in progress first ("Reading dates"), then
 * problems: expired → Expired; on file without the expiry date it needs →
 * "Couldn't read" when reading the file failed, else "Needs date"; a rejected
 * file → Rejected; then missing → Pending (a not-required slot without a file
 * → "Not required"); expiring → Expiring; dates read from the file and not
 * yet checked → "Check dates"; a file waiting on compliance → "Needs review";
 * otherwise Uploaded.
 */
export const documentSlotPill = (
  slot: Pick<
    SlotRead,
    "needs_expiry_date" | "review" | "extraction" | "dates_source" | OnFileFields
  >,
): DocumentSlotPill => {
  if (isSlotReading(slot)) return { label: "Reading dates", tone: "waiting" };
  if (slot.status === "expired") return DOCUMENT_SLOT_STATUS_PILL.expired;
  if (isSlotReadingFailed(slot)) return { label: "Couldn't read", tone: "failed" };
  if (slot.needs_expiry_date) return { label: "Needs date", tone: "failed" };
  if (slot.review === "rejected") return { label: "Rejected", tone: "failed" };
  if (slot.status === "missing") return DOCUMENT_SLOT_STATUS_PILL.pending;
  if (slot.status === "not_required" && !isSlotOnFile(slot)) {
    return { label: "Not required", tone: "waiting" };
  }
  if (slot.status === "expiring") return DOCUMENT_SLOT_STATUS_PILL.expiring;
  if (isSlotDatesToCheck(slot)) return { label: "Check dates", tone: "warning" };
  if (slot.review === "pending") return { label: "Needs review", tone: "warning" };
  return DOCUMENT_SLOT_STATUS_PILL.uploaded;
};

/**
 * A slot's second line: the server's status line ("On file · reading the
 * dates" while it reads), plus where the dates stand — "read from the file,
 * please check", "couldn't read the dates" — or the review stage when it
 * isn't approved.
 */
export const documentSlotSubline = (
  slot: Pick<
    SlotRead,
    "status_line" | "review" | "extraction" | "dates_source" | "needs_expiry_date" | OnFileFields
  >,
): string => {
  if (isSlotReading(slot)) return slot.status_line;
  if (isSlotReadingFailed(slot)) return `${slot.status_line} · couldn't read the dates`;
  if (isSlotDatesToCheck(slot)) return `${slot.status_line} · read from the file, please check`;
  const onFile = isSlotOnFile(slot);
  if (onFile && slot.review === "pending") return `${slot.status_line} · Awaiting review`;
  if (onFile && slot.review === "rejected") return `${slot.status_line} · Rejected in review`;
  return slot.status_line;
};

/** The rail's checklist: every slot in order, minus not-required ones with nothing on file. */
export const railDocumentSlots = (tab: DocumentSlotsRead | null | undefined): SlotRead[] =>
  (tab?.slots ?? []).filter((slot) => slot.status !== "not_required" || isSlotOnFile(slot));

/**
 * An earlier version's line: "Uploaded Oct 02, 2026 by Dana Ruiz · issued … ·
 * expires …" (the uploader from its first file, when you may see it).
 */
export const slotVersionLine = (version: SlotVersionRead): string => {
  const first = version.files?.[0];
  const when = version.uploaded_at ?? first?.uploaded_at;
  const uploaded = when
    ? `Uploaded ${formatDate(when)}${first?.uploaded_by?.name ? ` by ${first.uploaded_by.name}` : ""}`
    : null;
  const dates = [
    version.issued_on ? `issued ${formatDate(version.issued_on)}` : null,
    version.expires_on ? `expires ${formatDate(version.expires_on)}` : null,
  ];
  return (
    [uploaded, ...dates].filter((part): part is string => part !== null).join(" · ") ||
    "Earlier version"
  );
};

/** A history row's second line: "Uploaded Oct 02, 2026 by Dana Ruiz · expires Oct 02, 2027". */
export const slotHistoryLine = (
  file: Pick<SlotFileRead, "issued_on" | "expires_on" | "uploaded_at" | "uploaded_by">,
): string => {
  const uploaded = `Uploaded ${formatDate(file.uploaded_at)}${
    file.uploaded_by?.name ? ` by ${file.uploaded_by.name}` : ""
  }`;
  const dates = [
    file.issued_on ? `issued ${formatDate(file.issued_on)}` : null,
    file.expires_on ? `expires ${formatDate(file.expires_on)}` : null,
  ].filter((part): part is string => part !== null);
  return [uploaded, ...dates].join(" · ");
};

/** Why a slot can't take a file here — the dialog's read-only note; null when it can. */
export const slotReadOnlyNote = (
  slot: Pick<SlotRead, "can_upload" | "owner" | "filed_on_hiring_case" | "can_open">,
  ownerNoun: string = "truck",
): string | null => {
  if (slot.can_open === false) {
    return "You can see this document's status, but opening or changing its files needs a permission you don't have.";
  }
  if (slot.filed_on_hiring_case) return "Filed on the hiring case — change it there.";
  if (slot.can_upload) return null;
  if (slot.owner === "company") {
    return "Carrier document — shared by every truck; change it in the company's documents.";
  }
  return `This document doesn't apply to this ${ownerNoun} right now, so it can't take a file here.`;
};
