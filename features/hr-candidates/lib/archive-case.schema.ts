import { z } from "zod";

import type { ArchivePreviewRead, ArchiveRequest } from "@/shared/api/generated/models";

import { NOTE_REQUIRED_REASONS } from "../model/archive-reasons";
import { tomorrowIsoDate } from "./resurface";

/**
 * "Archive" — `POST /hr/hiring-cases/{uuid}/archive` (guide 01): a reason and
 * a note up to 2000 characters. The note is required for the two "Other"
 * reasons and Do not rehire (the backend's `NOTE_REQUIRED_REASONS`, 422
 * otherwise). The server masks the note of a drug-and-alcohol reason on read,
 * so nothing is withheld here.
 *
 * When the person comes back as "Eligible again" (`GET …/archive-preview`
 * shows the computed date): `eligibleAgainOn` is another date the recruiter
 * picked ("" = keep the computed one), after today — the backend's 422
 * otherwise; `resurface: false` is "Don't resurface".
 */
export const archiveCaseSchema = z
  .object({
    reason: z.string().min(1, "Pick why the case is archived."),
    note: z.string().trim().max(2000, "Keep the note under 2000 characters."),
    eligibleAgainOn: z.string().optional(),
    resurface: z.boolean().optional(),
  })
  .refine((values) => !NOTE_REQUIRED_REASONS.has(values.reason) || values.note !== "", {
    path: ["note"],
    message: "Add a note for this reason.",
  })
  .refine(
    (values) =>
      values.resurface === false ||
      !values.eligibleAgainOn ||
      values.eligibleAgainOn >= tomorrowIsoDate(),
    { path: ["eligibleAgainOn"], message: "Pick an eligible-again date after today." },
  );

export type ArchiveCaseInput = z.input<typeof archiveCaseSchema>;
export type ArchiveCaseValues = z.output<typeof archiveCaseSchema>;

/**
 * The archive body. The eligible-again fields only go when they mean
 * something for the reason the preview answered: never both, nothing for a
 * reason that never resurfaces (a date picked before switching to Do not
 * rehire stays in the hidden field), no date without a preview to change.
 */
export const toArchiveRequest = (
  values: ArchiveCaseValues,
  preview?: Pick<ArchivePreviewRead, "reason" | "never"> | null,
): ArchiveRequest => {
  const body: ArchiveRequest = {
    reason: values.reason as ArchiveRequest["reason"],
    note: values.note === "" ? null : values.note,
  };
  const answered = preview != null && preview.reason === values.reason && !preview.never;
  if (!answered) return body;
  if (values.resurface === false) return { ...body, resurface: false };
  if (values.eligibleAgainOn) return { ...body, eligible_again_on: values.eligibleAgainOn };
  return body;
};
