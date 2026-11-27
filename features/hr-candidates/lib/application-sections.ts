import type { ApplicationTabRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

import type {
  ApplicationAccidentsSection,
  ApplicationAddressSection,
  ApplicationDetailsRow,
  ApplicationDraftProgress,
  ApplicationEmploymentSection,
  ApplicationExperienceSection,
  ApplicationFieldRow,
  ApplicationLicenseSection,
  ApplicationSidebarDetails,
  ApplicationVersionMeta,
  ApplicationWarning,
  CandidateApplication,
} from "../model/candidate-application";

const SOURCES = ["signed", "draft", "empty"] as const;

interface SectionByKey {
  address: ApplicationAddressSection;
  license: ApplicationLicenseSection;
  employment: ApplicationEmploymentSection;
  accidents_violations: ApplicationAccidentsSection;
  experience: ApplicationExperienceSection;
}

/**
 * One section of the tab by its key, typed. The generated client types the
 * sections as untyped dicts, so this is the one place their shapes (from the
 * backend's `applications_build.py`) are trusted; a section the server leaves
 * out is `null`.
 */
const pickSection = <K extends keyof SectionByKey>(
  read: ApplicationTabRead,
  key: K,
): SectionByKey[K] | null =>
  (read.sections.find((section) => section.key === key) as SectionByKey[K] | undefined) ?? null;

/** `details.fields` (typed as open dicts) → rows; a value that isn't text or a number reads as unanswered. */
const toDetailsRows = (fields: unknown): ApplicationDetailsRow[] =>
  Array.isArray(fields)
    ? fields.flatMap((field): ApplicationDetailsRow[] => {
        if (typeof field !== "object" || field === null) return [];
        const { key, label, value } = field as Record<string, unknown>;
        if (typeof key !== "string") return [];
        return [
          {
            key,
            label: typeof label === "string" ? label : key,
            value:
              typeof value === "string" ? value : typeof value === "number" ? String(value) : null,
          },
        ];
      })
    : [];

/** `GET …/application` → what the Application tab and the application step read. */
export function toCandidateApplication(read: ApplicationTabRead): CandidateApplication {
  const details = (read.sidebar.details ?? {}) as Partial<ApplicationSidebarDetails>;
  return {
    source: SOURCES.find((source) => source === read.source) ?? "empty",
    version: (read.version ?? null) as ApplicationVersionMeta | null,
    newer_draft: (read.newer_draft ?? null) as ApplicationVersionMeta | null,
    draft_progress: (read.draft_progress ?? null) as ApplicationDraftProgress | null,
    warnings: (read.warnings ?? []) as unknown as ApplicationWarning[],
    sidebar: {
      applied_at: details.applied_at ?? null,
      cdl_class: details.cdl_class ?? null,
      app_link_sent_at: details.app_link_sent_at ?? null,
    },
    details: toDetailsRows(read.details?.fields),
    address: pickSection(read, "address"),
    license: pickSection(read, "license"),
    employment: pickSection(read, "employment"),
    accidents: pickSection(read, "accidents_violations"),
    experience: pickSection(read, "experience"),
    values: read.values ?? null,
  };
}

/**
 * The server's rows laid out in the frame's columns, by key — the server
 * lists filled rows first, which would reshuffle the drawn grid. A key the
 * server doesn't send is skipped; a row the layout doesn't name joins the
 * shortest column, so a new field still shows.
 */
export function arrangeFieldColumns(
  fields: ApplicationFieldRow[],
  layout: readonly (readonly string[])[],
): ApplicationFieldRow[][] {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const columns = layout.map((keys) =>
    keys.flatMap((key) => {
      const field = byKey.get(key);
      byKey.delete(key);
      return field ? [field] : [];
    }),
  );
  for (const field of byKey.values()) {
    const shortest = columns.reduce((min, column) => (column.length < min.length ? column : min));
    shortest.push(field);
  }
  return columns;
}

const US_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/**
 * The server prints application dates as MM/DD/YYYY; the app reads dates as
 * "May 14, 2029" (`formatDate`, Q12 in docs/tasks/candidate-detail-redesign.md).
 * Anything else passes through as the server wrote it.
 */
export function reprintUsDate<T>(value: T): T | string {
  if (typeof value !== "string") return value;
  const match = US_DATE_PATTERN.exec(value);
  return match ? formatDate(`${match[3]}-${match[1]}-${match[2]}`) : value;
}
