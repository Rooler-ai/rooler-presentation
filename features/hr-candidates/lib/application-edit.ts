/*
 * A staff edit of one application section (`PATCH /hr/hiring-cases/{uuid}/application`,
 * `ApplicationSectionEdit` = `{section, values, reason}`), driven by the same 16-page
 * definition the driver fills (`GET …/application/form`, backend
 * `applications_form.PAGES`). One dialog serves every section: the section names its
 * pages, the pages name their fields, and the payload carries only what changed.
 *
 * The definition's shapes mirror `FormDefinitionRead` (backend
 * `schemas/applications.py`); the generated client types `/form` as `unknown`, so
 * they are written here and cast once, in the hook. `features/hiring-public` keeps
 * its own copy for the driver's page — a feature can't import another feature.
 */

// ── the definition (`GET …/application/form`) ─────────────────────────────────

export interface ApplicationFormOption {
  value: string;
  label: string;
}

export interface ApplicationFormShowIf {
  key: string;
  /** A yes/no answer compares as a boolean (`true`), a choice as its value (`"employer"`). */
  equals: unknown;
}

export interface ApplicationFormField {
  key: string;
  label: string;
  /**
   * Inputs: `text`, `textarea`, `date`, `month`, `number`, `state`, `zip`, `tel`,
   * `email`, `ssn`, `license_number`, `choice`, `chips`, `yesno`, `list`. Not
   * answers: `group` / `add`, `note`, `file`.
   */
  type: string;
  required: boolean;
  options?: ApplicationFormOption[];
  hint?: string | null;
  placeholder?: string | null;
  /** The repeat group this field belongs to — its entries live in `values[group]`. */
  group?: string | null;
  /** On `group` / `add` items: the values key holding the entries. */
  repeat?: string | null;
  show_if?: ApplicationFormShowIf | null;
  read_only?: boolean;
  implied?: boolean;
  /** Recruiter-side fields (issue date, restrictions, years with CDL…) — editable here. */
  staff_only?: boolean;
}

export interface ApplicationFormPage {
  number: number;
  slug: string;
  title: string;
  intro?: string | null;
  fields: ApplicationFormField[];
  skip_rule?: { when: ApplicationFormShowIf; message: string } | null;
}

export interface ApplicationFormDefinition {
  pages: ApplicationFormPage[];
  page_count: number;
  certification_version: string;
}

// ── sections → pages ───────────────────────────────────────────────────────────

/**
 * The sections staff may edit and the pages whose answers each covers — the
 * backend's `applications_form.EDIT_SECTIONS`, which the definition does not carry.
 */
export const EDIT_SECTION_PAGES = {
  details: [1],
  address: [2, 3],
  license: [4, 5],
  experience: [6],
  employment: [7],
  accidents_violations: [8],
  questions: [9],
  fmcsr: [10],
  legal: [11],
  education: [12],
  military: [13],
  driving_school: [14],
  orientation: [15],
} as const satisfies Record<string, readonly number[]>;

export type ApplicationEditSection = keyof typeof EDIT_SECTION_PAGES;

/** Drug and alcohol answers (page 10) — never editable here (backend `RESTRICTED`). */
export const RESTRICTED_KEYS: ReadonlySet<string> = new Set(["failedTest", "preEmp"]);

/** Static items that are not answers. */
const NON_INPUT = new Set(["group", "add", "note", "file"]);

/** SSN and license numbers — stored as ciphertext + last 4, never sent back in clear. */
const SENSITIVE_TYPES = new Set(["ssn", "license_number"]);

export const isSensitiveField = (field: Pick<ApplicationFormField, "type">): boolean =>
  SENSITIVE_TYPES.has(field.type);

/** An answer staff can set: an input, not the read-only email, not a drug and alcohol answer. */
const isEditable = (field: ApplicationFormField): boolean =>
  !NON_INPUT.has(field.type) && !field.read_only && !RESTRICTED_KEYS.has(field.key);

export interface ApplicationEditGroup {
  /** The values key holding the entries — `addresses`, `employers`, `accidentRows`… */
  repeat: string;
  /** "Previous address", "Employer", "Accident". */
  label: string;
  members: ApplicationFormField[];
}

export type ApplicationEditItem =
  { kind: "field"; field: ApplicationFormField } | { kind: "group"; group: ApplicationEditGroup };

export interface ApplicationEditPage {
  number: number;
  title: string;
  /** Skipped (nothing to send) while `values[when.key] === when.equals` — page 3 on `years3`. */
  skipRule: ApplicationFormShowIf | null;
  /** What the driver's page says instead of a skipped page's fields. */
  skipMessage: string | null;
  items: ApplicationEditItem[];
}

/**
 * One section's edit form from the definition: its pages in order, each with
 * its own answers and repeat groups — staff-only fields included, files, notes,
 * the read-only email and the drug and alcohol answers left out.
 */
export function buildSectionForm(
  definition: ApplicationFormDefinition,
  section: ApplicationEditSection,
): ApplicationEditPage[] {
  const numbers: readonly number[] = EDIT_SECTION_PAGES[section];
  return definition.pages
    .filter((page) => numbers.includes(page.number))
    .map((page) => ({
      number: page.number,
      title: page.title,
      skipRule: page.skip_rule?.when ?? null,
      skipMessage: page.skip_rule?.message ?? null,
      items: page.fields.flatMap((field): ApplicationEditItem[] => {
        if (field.type === "group" && field.repeat) {
          const repeat = field.repeat;
          return [
            {
              kind: "group",
              group: {
                repeat,
                label: field.label,
                members: page.fields.filter(
                  (member) => member.group === repeat && isEditable(member),
                ),
              },
            },
          ];
        }
        return field.group == null && isEditable(field) ? [{ kind: "field", field }] : [];
      }),
    }));
}

/** Every top-level (not grouped) answer of a section form. */
export const sectionTopFields = (pages: readonly ApplicationEditPage[]): ApplicationFormField[] =>
  pages.flatMap((page) =>
    page.items.flatMap((item) => (item.kind === "field" ? [item.field] : [])),
  );

/** Every repeat group of a section form. */
export const sectionGroups = (pages: readonly ApplicationEditPage[]): ApplicationEditGroup[] =>
  pages.flatMap((page) =>
    page.items.flatMap((item) => (item.kind === "group" ? [item.group] : [])),
  );

// ── answers ⇄ form values ──────────────────────────────────────────────────────

/** Stored answers keyed by form key: booleans, numbers, ISO dates, lists of entries. */
export type ApplicationAnswers = Record<string, unknown>;

/** What the inputs edit: strings (`"yes"` / `"no"` for a yes/no), `string[]` for chips. */
export type ApplicationEditValues = Record<string, unknown>;

/** A work-history entry with no `entryType` is an employer (backend `_shown`). */
const ENTRY_DEFAULTS: Record<string, unknown> = { entryType: "employer" };

/** A stored answer as its input holds it. */
export function toInputValue(field: Pick<ApplicationFormField, "type">, raw: unknown): unknown {
  switch (field.type) {
    case "yesno":
      return raw === true ? "yes" : raw === false ? "no" : "";
    case "chips":
      return Array.isArray(raw) ? raw.map(String) : [];
    case "list":
      return Array.isArray(raw) ? raw.map(String).join(", ") : typeof raw === "string" ? raw : "";
    default:
      return raw === null || raw === undefined ? "" : String(raw);
  }
}

/**
 * An input's value as the answer it sends: trimmed, blank → `null` (clears the
 * answer), a yes/no as a boolean, a list split on commas.
 */
export function toAnswer(field: Pick<ApplicationFormField, "type">, value: unknown): unknown {
  switch (field.type) {
    case "yesno":
      return value === "yes" || value === true
        ? true
        : value === "no" || value === false
          ? false
          : null;
    case "chips": {
      const picked = Array.isArray(value) ? value.map(String) : [];
      return picked.length ? picked : null;
    }
    case "list": {
      const items = (Array.isArray(value) ? value.map(String) : String(value ?? "").split(","))
        .map((item) => item.trim())
        .filter(Boolean);
      return items.length ? items : null;
    }
    default: {
      if (value === null || value === undefined) return null;
      const text = String(value).trim();
      return text === "" ? null : text;
    }
  }
}

/** A blank repeat entry: every member present (an absent path would pull a removed entry's default). */
export const emptyEntry = (members: readonly ApplicationFormField[]): ApplicationEditValues =>
  Object.fromEntries(
    members.map((member) => [
      member.key,
      member.key in ENTRY_DEFAULTS ? ENTRY_DEFAULTS[member.key] : toInputValue(member, undefined),
    ]),
  );

const entriesOf = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter(
        (entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null,
      )
    : [];

/**
 * The form's starting values from the stored answers. A masked number (SSN,
 * license number) starts blank — only its last 4 is known, and a blank never
 * replaces it.
 */
export function toEditValues(
  pages: readonly ApplicationEditPage[],
  answers: ApplicationAnswers,
): ApplicationEditValues {
  const values: ApplicationEditValues = {};
  for (const field of sectionTopFields(pages)) {
    values[field.key] = isSensitiveField(field) ? "" : toInputValue(field, answers[field.key]);
  }
  for (const group of sectionGroups(pages)) {
    values[group.repeat] = entriesOf(answers[group.repeat]).map((entry) => {
      const next = emptyEntry(group.members);
      for (const member of group.members) {
        if (entry[member.key] !== undefined && entry[member.key] !== null) {
          next[member.key] = toInputValue(member, entry[member.key]);
        }
      }
      return next;
    });
  }
  return values;
}

// ── show_if / skip ──────────────────────────────────────────────────────────────

/**
 * Is the field shown? `scope` holds answers (booleans for yes/no) — the whole
 * section for a page field, the entry for a field inside a repeat group.
 */
export const isShownIn = (
  field: Pick<ApplicationFormField, "show_if">,
  scope: Record<string, unknown>,
): boolean => {
  if (!field.show_if) return true;
  const { key, equals } = field.show_if;
  return (scope[key] ?? ENTRY_DEFAULTS[key]) === equals;
};

/** The section's top-level values as answers — the scope page fields' `show_if` reads. */
export const sectionScope = (
  pages: readonly ApplicationEditPage[],
  values: ApplicationEditValues,
): Record<string, unknown> =>
  Object.fromEntries(
    sectionTopFields(pages).map((field) => [field.key, toAnswer(field, values[field.key])]),
  );

/** One entry's values as answers — the scope its members' `show_if` reads. */
export const entryScope = (
  members: readonly ApplicationFormField[],
  entry: Record<string, unknown>,
): Record<string, unknown> =>
  Object.fromEntries(members.map((member) => [member.key, toAnswer(member, entry[member.key])]));

/** Is a page skipped by its rule (page 3 while the driver has lived 3+ years at the current address)? */
export const isPageSkippedIn = (
  page: Pick<ApplicationEditPage, "skipRule">,
  scope: Record<string, unknown>,
): boolean => page.skipRule != null && scope[page.skipRule.key] === page.skipRule.equals;

/** A field's answer for the payload: `null` while its `show_if` hides it. */
const shownAnswer = (
  field: ApplicationFormField,
  value: unknown,
  scope: Record<string, unknown>,
): unknown => (isShownIn(field, scope) ? toAnswer(field, value) : null);

const groupAnswers = (group: ApplicationEditGroup, value: unknown): Record<string, unknown>[] =>
  entriesOf(value).map((entry) => {
    const scope = entryScope(group.members, entry);
    return Object.fromEntries(
      group.members.map((member) => [member.key, shownAnswer(member, entry[member.key], scope)]),
    );
  });

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

// ── form → PATCH ────────────────────────────────────────────────────────────────

/**
 * The `values` of the PATCH: only what differs from where the form started
 * (`baseline`, the stored `values` as inputs), so a field the server withholds
 * (a `dob` without `person:read_pii`) — left blank — is never sent and keeps its
 * stored answer.
 *  - an SSN / license number only when one was typed (a blank keeps the stored one);
 *  - a field its `show_if` now hides as `null`, so a stale answer does not linger;
 *  - a repeat group as the whole list (the server replaces it) — only when any entry changed;
 *  - nothing from a skipped page (page 3's address history once `years3` is yes).
 * An empty object means nothing changed — the server would answer "Nothing changed".
 */
export function buildEditPayload(
  pages: readonly ApplicationEditPage[],
  values: ApplicationEditValues,
  baseline: ApplicationEditValues,
): ApplicationAnswers {
  const scope = sectionScope(pages, values);
  const baseScope = sectionScope(pages, baseline);
  const payload: ApplicationAnswers = {};

  for (const page of pages) {
    if (isPageSkippedIn(page, scope)) continue;
    for (const item of page.items) {
      if (item.kind === "group") {
        const { group } = item;
        const next = groupAnswers(group, values[group.repeat]);
        if (!same(next, groupAnswers(group, baseline[group.repeat]))) payload[group.repeat] = next;
        continue;
      }
      const { field } = item;
      if (isSensitiveField(field)) {
        const typed = toAnswer(field, values[field.key]);
        if (typed !== null) payload[field.key] = typed;
        continue;
      }
      const next = shownAnswer(field, values[field.key], scope);
      if (!same(next, shownAnswer(field, baseline[field.key], baseScope)))
        payload[field.key] = next;
    }
  }
  return payload;
}

// ── refusals ────────────────────────────────────────────────────────────────────

/** The masked number's hint: "Leave blank to keep ••1234" — or that none is on file. */
export const maskedHint = (last4: string | null | undefined): string =>
  last4 ? `Leave blank to keep ••${last4}` : "None on file";

/**
 * The 422 field errors of a refused edit — `{detail: {message, errors: {key: message}}}`,
 * keys as form paths (`licExp`, `employers.1.empFrom`) — or null for any other body.
 */
export function editFieldErrors(
  data: unknown,
): { message: string; errors: Record<string, string> } | null {
  const detail = (data as { detail?: unknown } | null | undefined)?.detail;
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  const { message, errors } = detail as { message?: unknown; errors?: unknown };
  if (typeof errors !== "object" || errors === null || Array.isArray(errors)) return null;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(errors)) {
    if (typeof value === "string") out[key] = value;
  }
  return {
    message: typeof message === "string" ? message : "Some values are not valid",
    errors: out,
  };
}

/** Does an error key name an input of the form (a top-level key, or `group.index.member`)? */
export function isFormPath(pages: readonly ApplicationEditPage[], key: string): boolean {
  const [root, index, member] = key.split(".");
  if (index === undefined) return sectionTopFields(pages).some((field) => field.key === root);
  const group = sectionGroups(pages).find((candidate) => candidate.repeat === root);
  return Boolean(group?.members.some((field) => field.key === member));
}
