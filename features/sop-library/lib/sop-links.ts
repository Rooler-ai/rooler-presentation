import { z } from "zod";

// Deep: the barrel pulls the UI into vitest graphs.
import { sopHref } from "@/entities/sop/lib/hrefs";
import {
  SOP_LINK_TARGET_TYPES,
  toSopLinkTargetType,
  type SopLink,
  type SopLinkTargetType,
  type SopLinkWrite,
} from "@/entities/sop/model";

/** An SOP links to up to 50 things (backend handoff 22). */
export const SOP_MAX_LINKS = 50;

/** The target types named by a `ref` (a regulation's citation, a binder document type's key), not a uuid. */
const REF_TYPES: ReadonlySet<SopLinkTargetType> = new Set(["regulation", "binder_document_type"]);

export const sopLinkTakesRef = (type: SopLinkTargetType): boolean => REF_TYPES.has(type);

/**
 * Where a link opens inside Rooler, app-relative (for `ScopedLink`); `null`
 * for a target with no page of its own (an e-sign template, a binder
 * document type, a regulation) or a link this build doesn't know.
 */
export function sopLinkHref(link: SopLink): string | null {
  const id = link.target_uuid;
  if (!id) return null;
  switch (link.target_type) {
    case "training_lesson":
      return `/company-settings/training/lessons/${id}`;
    case "pti_template":
      return `/fleet/pti/templates/${id}`;
    case "onboarding_template":
      return `/company-settings/boarding-templates/onboarding/${id}`;
    case "offboarding_template":
      return `/company-settings/boarding-templates/offboarding/${id}`;
    case "sop":
      return sopHref(id);
    default:
      return null;
  }
}

/** What a link reads as: its label, else its citation / key, else its type's words. */
export const sopLinkText = (link: SopLink): string =>
  link.label?.trim() || link.ref?.trim() || link.target_uuid || link.target_type;

export const sopLinkRowSchema = z
  .object({
    target_type: z.enum(SOP_LINK_TARGET_TYPES as [SopLinkTargetType, ...SopLinkTargetType[]]),
    /** The target's uuid, or (a regulation, a binder document type) its `ref`. */
    target: z.string().trim(),
    /** The picked target's name, shown in its picker before (or without) the list. */
    target_name: z.string(),
    label: z.string().trim().max(255, "Keep the label under 255 characters."),
  })
  .superRefine((row, ctx) => {
    if (!row.target) {
      ctx.addIssue({
        code: "custom",
        path: ["target"],
        message:
          row.target_type === "regulation"
            ? "Name the regulation, like 49 CFR 392.9."
            : "Pick what to link to.",
      });
    }
  });
export type SopLinkRow = z.infer<typeof sopLinkRowSchema>;

export const sopLinksFormSchema = z.object({
  links: z.array(sopLinkRowSchema).max(SOP_MAX_LINKS, `Up to ${SOP_MAX_LINKS} links.`),
});
export type SopLinksFormValues = z.infer<typeof sopLinksFormSchema>;

/** A new row: a regulation to type in (it needs no list to load). */
export const emptySopLinkRow = (): SopLinkRow => ({
  target_type: "regulation",
  target: "",
  target_name: "",
  label: "",
});

/**
 * The read's links → the editor's rows. A link of a type this build doesn't
 * know is dropped from the rows: saving would lose it, so the editor says so
 * (`unknownSopLinks`).
 */
export function sopLinksToForm(links: readonly SopLink[] | null | undefined): SopLinksFormValues {
  const rows: SopLinkRow[] = [];
  for (const link of links ?? []) {
    const type = toSopLinkTargetType(link.target_type);
    if (!type) continue;
    const target = (sopLinkTakesRef(type) ? link.ref : link.target_uuid) ?? "";
    rows.push({
      target_type: type,
      target,
      target_name: link.label ?? "",
      label: link.label ?? "",
    });
  }
  return { links: rows };
}

/** Links the editor can't show (an unknown `target_type`). */
export const unknownSopLinks = (links: readonly SopLink[] | null | undefined): SopLink[] =>
  (links ?? []).filter((link) => !toSopLinkTargetType(link.target_type));

/** The rows → `PUT …/links`; an empty label is left to the backend (the target's own name). */
export function sopLinksFormToWrite(values: SopLinksFormValues): SopLinkWrite[] {
  return values.links.map((row) => {
    const label = row.label.trim() || null;
    return sopLinkTakesRef(row.target_type)
      ? { target_type: row.target_type, ref: row.target.trim(), label }
      : { target_type: row.target_type, target_uuid: row.target.trim(), label };
  });
}
