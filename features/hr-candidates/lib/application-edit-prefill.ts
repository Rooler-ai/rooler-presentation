/*
 * Where a staff edit's form starts: the shown version's stored answers
 * (`ApplicationTabRead.values`, keyed by form key), picked down to one section's
 * keys from the definition. The server leaves out what staff never get back:
 * SSN and license numbers come only as `<key>_last4`, the drug and alcohol
 * answers never, `dob` only with `person:read_pii`. A key that isn't there starts
 * blank, and the payload (a diff against this baseline) never touches it unless
 * something is typed.
 */

import type { ApplicationTabReadValues } from "@/shared/api/generated/models";

import {
  buildSectionForm,
  isSensitiveField,
  sectionGroups,
  sectionTopFields,
  type ApplicationAnswers,
  type ApplicationEditSection,
  type ApplicationFormDefinition,
} from "./application-edit";

export interface ApplicationEditPrefill {
  /** The section's answers as stored (booleans, numbers, ISO dates, lists of entries). */
  answers: ApplicationAnswers;
  /** Last 4 of a masked number on file, by form key (`ssn`, `licNumber`, `prevLicNumber`). */
  last4: Record<string, string>;
}

/**
 * One section's stored answers — the baseline the edit dialog starts from and
 * diffs against. Repeat groups come as stored (their order kept); answers a
 * `show_if` hides now are kept too, so showing the field again brings them back.
 */
export function prefillSection(
  section: ApplicationEditSection,
  values: ApplicationTabReadValues | null | undefined,
  definition: ApplicationFormDefinition,
): ApplicationEditPrefill {
  const answers: ApplicationAnswers = {};
  const last4: Record<string, string> = {};
  if (!values) return { answers, last4 };

  const pages = buildSectionForm(definition, section);
  for (const field of sectionTopFields(pages)) {
    if (isSensitiveField(field)) {
      const tail = values[`${field.key}_last4`];
      if (typeof tail === "string" && tail) last4[field.key] = tail;
      continue;
    }
    if (field.key in values) answers[field.key] = values[field.key];
  }
  for (const group of sectionGroups(pages)) {
    if (group.repeat in values) answers[group.repeat] = values[group.repeat];
  }
  return { answers, last4 };
}
