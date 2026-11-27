import {
  AttachmentCreateKind,
  LinkWriteTargetType,
  SopCreateCategory,
  SopReadStatus,
} from "@/shared/api/generated/models";

import type {
  SopAttachmentKind,
  SopCategory,
  SopDiffChange,
  SopLinkTargetType,
  SopStatus,
  SopUpdate,
} from "./types";
import { capitalize } from "@/shared/lib/format";

/** The categories the backend keeps (`SopCreateCategory`), in its order. */
export const SOP_CATEGORIES = Object.values(SopCreateCategory) as readonly SopCategory[];

export const SOP_CATEGORY_LABELS: Record<SopCategory, string> = {
  driver_policy: "Driver policy",
  safety: "Safety",
  fleet: "Fleet",
  dispatch: "Dispatch",
  logbook: "Logbook",
  hr: "HR",
  accounting: "Accounting",
  claims: "Claims",
  other: "Other",
};

/** `{ value, label }` for a category select, in the backend's order. */
export const SOP_CATEGORY_OPTIONS: ReadonlyArray<{ value: SopCategory; label: string }> =
  SOP_CATEGORIES.map((value) => ({ value, label: SOP_CATEGORY_LABELS[value] }));

export const SOP_STATUSES = Object.values(SopReadStatus) as readonly SopStatus[];

export const SOP_STATUS_LABELS: Record<SopStatus, string> = {
  draft: "Draft",
  published: "Published",
  retired: "Retired",
};

/** A status's dot / text colour as a token (`var(--…)` for a `StatusBadge` dot). */
export const SOP_STATUS_DOT_COLOR: Record<SopStatus, string> = {
  draft: "var(--accent-orange)",
  published: "var(--accent-green)",
  retired: "var(--label-tertiary)",
};

/** The same colour as a text class (an `OutlineStatusBadge` label). */
export const SOP_STATUS_TEXT_CLASS: Record<SopStatus, string> = {
  draft: "text-accent-orange",
  published: "text-accent-green",
  retired: "text-label-tertiary",
};

export const SOP_DIFF_CHANGE_LABELS: Record<SopDiffChange, string> = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
  same: "Unchanged",
};

const titleCase = (value: string) =>
  value
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => capitalize(word))
    .join(" ");

const isKey = <K extends string>(map: Record<K, string>, value: string): value is K =>
  Object.prototype.hasOwnProperty.call(map, value);

/** A category's words; the read types `category` as a string, so an unknown one is title-cased. */
export const sopCategoryLabel = (category: string | null | undefined): string => {
  if (!category) return "";
  return isKey(SOP_CATEGORY_LABELS, category) ? SOP_CATEGORY_LABELS[category] : titleCase(category);
};

export const sopStatusLabel = (status: string | null | undefined): string => {
  if (!status) return "";
  return isKey(SOP_STATUS_LABELS, status) ? SOP_STATUS_LABELS[status] : titleCase(status);
};

/** Narrow a read's `category` string to the enum (forms default an unknown one to `other`). */
export const toSopCategory = (category: string | null | undefined): SopCategory =>
  category && isKey(SOP_CATEGORY_LABELS, category) ? category : "other";

/** What an SOP attachment is (`AttachmentCreate.kind`), in the backend's order. */
export const SOP_ATTACHMENT_KINDS = Object.values(
  AttachmentCreateKind,
) as readonly SopAttachmentKind[];

export const SOP_ATTACHMENT_KIND_LABELS: Record<SopAttachmentKind, string> = {
  slides: "Slides",
  pdf: "PDF",
  video: "Video",
  link: "Link",
};

export const sopAttachmentKindLabel = (kind: string | null | undefined): string => {
  if (!kind) return "";
  return isKey(SOP_ATTACHMENT_KIND_LABELS, kind)
    ? SOP_ATTACHMENT_KIND_LABELS[kind]
    : titleCase(kind);
};

/** What an SOP links to (`LinkWrite.target_type`), in the backend's order. */
export const SOP_LINK_TARGET_TYPES = Object.values(
  LinkWriteTargetType,
) as readonly SopLinkTargetType[];

export const SOP_LINK_TARGET_LABELS: Record<SopLinkTargetType, string> = {
  training_lesson: "Training lesson",
  pti_template: "PTI template",
  onboarding_template: "Onboarding template",
  offboarding_template: "Offboarding template",
  signature_template: "E-sign template",
  binder_document_type: "Binder document type",
  sop: "SOP",
  regulation: "Regulation",
};

export const sopLinkTargetLabel = (type: string | null | undefined): string => {
  if (!type) return "";
  return isKey(SOP_LINK_TARGET_LABELS, type) ? SOP_LINK_TARGET_LABELS[type] : titleCase(type);
};

/** Narrow a read's `target_type` string to the enum; `null` for one this build doesn't know. */
export const toSopLinkTargetType = (type: string | null | undefined): SopLinkTargetType | null =>
  type && isKey(SOP_LINK_TARGET_LABELS, type) ? type : null;

/** `regulatory_kind`: the drug and alcohol policy materials (49 CFR 382.601), or nothing special. */
export const SOP_REGULATORY_KINDS = [
  "none",
  "part382_materials",
] as const satisfies readonly NonNullable<SopUpdate["regulatory_kind"]>[];
export type SopRegulatoryKind = (typeof SOP_REGULATORY_KINDS)[number];

export const SOP_REGULATORY_KIND_LABELS: Record<SopRegulatoryKind, string> = {
  none: "None",
  part382_materials: "Drug and alcohol policy (Part 382)",
};

/** Narrow a read's `regulatory_kind` string (absent or unknown = `none`). */
export const toSopRegulatoryKind = (kind: string | null | undefined): SopRegulatoryKind =>
  kind === "part382_materials" ? "part382_materials" : "none";
