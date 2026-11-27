import type {
  DraftSaved,
  FormDefinitionRead,
  FormField,
  FormPage,
  PublicDraftRead,
  PublicStartRead,
  ReviewRead,
  UploadRead,
} from "@/shared/api/generated/models";

/*
 * The driver application (`/hiring/applications/{token}`). The server owns the
 * form: `GET …/form` returns the 16 pages and their fields, and autosave / review
 * validate against the same definition (backend `applications_form.PAGES`).
 * The page / review items are typed as open dicts by the generated client, so
 * their shapes are spelled out here and cast once in `requests.ts`.
 */

// ── the form definition (`GET …/form`) ─────────────────────────────────────────
/*
 * The generated `FormDefinitionRead` and its nested models, re-exported so the
 * slice imports them from one place. Field notes the generated docs lack:
 *  - `FormField.type` — inputs: `text`, `textarea`, `date`, `month`, `number`,
 *    `state`, `zip`, `tel`, `email`, `ssn`, `license_number`, `choice`, `chips`,
 *    `yesno`; not answers: `group` / `add` (a repeat block and its add button),
 *    `note`, `file`.
 *  - `group` — the repeat group a field belongs to (entries in `values[group]`);
 *    `repeat` — on `group` / `add` items, the values key holding the entries.
 *  - `read_only` — the email, only while the person already has one on file.
 *  - `doc_type` — `file` fields: the `doc_type` for `POST …/files`, a slot key
 *    (`cdl_front`, `cdl_back`, `medical_card`) or `"from:<key>"` when another
 *    answer picks it.
 *  - `FormShowIf.equals` — a yes/no answer compares as a boolean (`true`), a
 *    choice as its value (`"employer"`).
 */
export type {
  FormDefinitionRead,
  FormField,
  FormOption,
  FormPage,
  FormShowIf,
  FormSkipRule,
} from "@/shared/api/generated/models";

// ── the rest of the application's shapes ───────────────────────────────────────

/** One segment of the page bar / one row of the start page's list. */
export interface PageState {
  number: number;
  title: string;
  visited: boolean;
  missing_count: number;
  complete: boolean;
  skipped: boolean;
}

export interface Completeness {
  percent: number;
  pages_left: number;
  pages_complete: number;
  page_count: number;
}

export interface ReviewMissingPage {
  page: number;
  title: string;
  fields: { key: string; label: string }[];
}

export interface ReviewProblem {
  page: number;
  title: string;
  message: string;
}

export interface ReviewInvalid {
  page: number;
  title: string;
  key: string;
  label: string;
  message: string;
}

export interface ReviewWarning {
  page: number;
  key: string;
  message: string;
}

export type ApplicationStart = Omit<PublicStartRead, "completeness" | "pages"> & {
  completeness: Completeness;
  pages: PageState[];
};

export type ApplicationDraft = Omit<PublicDraftRead, "completeness" | "pages"> & {
  completeness: Completeness;
  pages: PageState[];
};

export type ApplicationDraftSaved = Omit<DraftSaved, "completeness" | "pages"> & {
  completeness: Completeness;
  pages: PageState[];
};

export type ApplicationReview = Omit<
  ReviewRead,
  "missing" | "problems" | "invalid" | "warnings"
> & {
  missing: ReviewMissingPage[];
  problems: ReviewProblem[];
  invalid?: ReviewInvalid[];
  warnings: ReviewWarning[];
};

/** The 422 `detail` of a refused sign: what still blocks it, in the `/review` shapes. */
export interface SignRefusal {
  message: string;
  missing_count: number;
  missing: ReviewMissingPage[];
  problems: ReviewProblem[];
  invalid: ReviewInvalid[];
}

export type ApplicationUpload = Pick<
  UploadRead,
  "file_uuid" | "filename" | "doc_type" | "uploaded_at"
>;

/** The page form's values: answer keys → typed values; a repeat key → its entries. */
export type ApplicationValues = Record<string, unknown>;

// ── field kinds ─────────────────────────────────────────────────────────────────

const NON_INPUT = new Set(["group", "add", "note", "file"]);

/** SSN and license numbers: never returned in clear — the draft holds `<key>_last4`. */
const SENSITIVE_TYPES = new Set(["ssn", "license_number"]);

/**
 * Page 10's drug and alcohol answers go to a restricted store: the draft never
 * returns them, only `restricted_answered`. The definition does not mark them,
 * so the keys are named here (backend `applications_form.RESTRICTED`).
 */
export const RESTRICTED_KEYS: ReadonlySet<string> = new Set(["failedTest", "preEmp"]);

/**
 * Repeat groups that need at least one entry while their page applies — the
 * backend's `_GROUP_REQUIRED`, which the definition does not carry.
 */
export const REQUIRED_GROUPS: ReadonlySet<string> = new Set(["addresses", "employers"]);

/** A work-history entry with no `entryType` is an employer (backend `_shown`). */
const ENTRY_TYPE_DEFAULTS: Record<string, unknown> = { entryType: "employer" };

/** Local React key on a repeat entry; never sent. */
export const ENTRY_ID = "_id";

export const isInputField = (field: FormField): boolean => !NON_INPUT.has(field.type);

export const isSensitiveField = (field: FormField): boolean => SENSITIVE_TYPES.has(field.type);

export const last4Key = (key: string): string => `${key}_last4`;

/** Fields the driver sees: never `staff_only`. */
export const visibleFields = (page: FormPage): FormField[] =>
  page.fields.filter((field) => !field.staff_only);

/** The page's own answers — not inside a repeat group, not static items. */
export const topLevelInputs = (page: FormPage): FormField[] =>
  visibleFields(page).filter((field) => field.group == null && isInputField(field));

/** `group` items of the page (each opens one repeat block keyed by `repeat`). */
export const repeatGroups = (page: FormPage): FormField[] =>
  visibleFields(page).filter((field) => field.type === "group" && field.repeat);

export const groupMembers = (page: FormPage, repeat: string): FormField[] =>
  visibleFields(page).filter((field) => field.group === repeat && isInputField(field));

// ── show_if / skip ──────────────────────────────────────────────────────────────

/** Mirrors the backend's `_blank`: `0` and `false` are answers. */
export const isBlank = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0);

/**
 * Is the field shown? `scope` is the whole form for a page field and the entry
 * for a field inside a repeat group.
 */
export const isShown = (field: Pick<FormField, "show_if">, scope: ApplicationValues): boolean => {
  if (!field.show_if) return true;
  const { key, equals } = field.show_if;
  const value = scope[key] ?? ENTRY_TYPE_DEFAULTS[key];
  return value === equals;
};

/** Page 3's `skip_rule`: lived at the current address 3+ years → nothing to add. */
export const isPageSkipped = (page: Pick<FormPage, "skip_rule">, values: ApplicationValues) =>
  page.skip_rule != null && values[page.skip_rule.when.key] === page.skip_rule.when.equals;

// ── what is missing ─────────────────────────────────────────────────────────────

export interface AnswerContext {
  /** `<key>_last4` of the stored SSN / license numbers. */
  last4: Record<string, string | null | undefined>;
  /** Restricted answers the server already holds. */
  restrictedAnswered: readonly string[];
}

const isAnswered = (field: FormField, values: ApplicationValues, ctx: AnswerContext): boolean => {
  if (isSensitiveField(field)) {
    return !isBlank(values[field.key]) || Boolean(ctx.last4[field.key]);
  }
  if (RESTRICTED_KEYS.has(field.key)) {
    return typeof values[field.key] === "boolean" || ctx.restrictedAnswered.includes(field.key);
  }
  return !isBlank(values[field.key]);
};

const entriesOf = (values: ApplicationValues, repeat: string): ApplicationValues[] => {
  const raw = values[repeat];
  return Array.isArray(raw)
    ? raw.filter((entry): entry is ApplicationValues => typeof entry === "object" && entry !== null)
    : [];
};

/** Required answers missing on one page, as the backend's `missing_on_page` counts them. */
export const missingOnPage = (
  page: FormPage,
  values: ApplicationValues,
  ctx: AnswerContext,
): string[] => {
  if (isPageSkipped(page, values)) return [];
  const missing: string[] = [];
  for (const field of visibleFields(page)) {
    if (field.group != null) continue;
    if (field.type === "group" && field.repeat) {
      const repeat = field.repeat;
      let entries = entriesOf(values, repeat);
      if (entries.length === 0) {
        if (!REQUIRED_GROUPS.has(repeat)) continue;
        entries = [{}];
      }
      const required = groupMembers(page, repeat).filter((member) => member.required);
      entries.forEach((entry, index) => {
        for (const member of required) {
          if (isShown(member, entry) && isBlank(entry[member.key])) {
            missing.push(`${repeat}.${index}.${member.key}`);
          }
        }
      });
      continue;
    }
    if (!isInputField(field) || !field.required || !isShown(field, values)) continue;
    if (!isAnswered(field, values, ctx)) missing.push(field.key);
  }
  return missing;
};

/**
 * One page's bar state, worked out from the form — the open page follows the
 * driver's typing instead of the last save. A page with nothing required counts
 * once visited; the skipped page 3 always counts (backend `page_states`).
 */
export const pageStateOf = (
  page: FormPage,
  values: ApplicationValues,
  ctx: AnswerContext,
  visited: boolean,
): PageState => {
  const missing = missingOnPage(page, values, ctx);
  const skipped = isPageSkipped(page, values);
  const hasRequired = visibleFields(page).some((field) => field.required);
  return {
    number: page.number,
    title: page.title,
    visited,
    missing_count: missing.length,
    complete: skipped || (missing.length === 0 && (hasRequired || visited)),
    skipped,
  };
};

// ── draft → form ────────────────────────────────────────────────────────────────

const newEntryId = () => Math.random().toString(36).slice(2, 10);

/**
 * A new repeat entry. Every member key starts as `null`, not missing: a blank
 * (undefined) path is filled from the form's default values when its input
 * mounts, which after a removal would pull in the removed entry's answers.
 */
export const emptyEntry = (members: readonly FormField[] = []): ApplicationValues => ({
  [ENTRY_ID]: newEntryId(),
  ...Object.fromEntries(
    members.map((member) => [member.key, ENTRY_TYPE_DEFAULTS[member.key] ?? null]),
  ),
});

const toInputValue = (value: unknown): unknown => {
  if (value === null || value === undefined) return undefined;
  // Inputs edit text; the backend parses "12" back into 12.
  if (typeof value === "number") return String(value);
  return value;
};

/**
 * The form's starting values from the saved draft. Sensitive numbers start empty
 * (only their last 4 is known; a typed value replaces them), restricted answers
 * stay unset (the draft never returns them), and a required repeat group with no
 * entries opens with one empty entry.
 */
export const toFormValues = (
  definition: FormDefinitionRead,
  draftValues: ApplicationValues,
): ApplicationValues => {
  const values: ApplicationValues = {};
  for (const page of definition.pages) {
    for (const field of topLevelInputs(page)) {
      if (isSensitiveField(field) || RESTRICTED_KEYS.has(field.key)) continue;
      const value = toInputValue(draftValues[field.key]);
      if (value !== undefined) values[field.key] = value;
    }
    for (const group of repeatGroups(page)) {
      const repeat = group.repeat as string;
      const members = groupMembers(page, repeat);
      const entries = entriesOf(draftValues, repeat).map((entry) => {
        const next = emptyEntry(members);
        for (const member of members) {
          const value = toInputValue(entry[member.key]);
          if (value !== undefined) next[member.key] = value;
        }
        return next;
      });
      values[repeat] =
        entries.length === 0 && REQUIRED_GROUPS.has(repeat) ? [emptyEntry(members)] : entries;
    }
  }
  return values;
};

/** `<key>_last4` of every sensitive field from the draft's values. */
export const last4Of = (
  definition: FormDefinitionRead,
  draftValues: ApplicationValues,
): Record<string, string | null> => {
  const out: Record<string, string | null> = {};
  for (const page of definition.pages) {
    for (const field of topLevelInputs(page)) {
      if (!isSensitiveField(field)) continue;
      const value = draftValues[last4Key(field.key)];
      out[field.key] = typeof value === "string" && value ? value : null;
    }
  }
  return out;
};

// ── form → PATCH ────────────────────────────────────────────────────────────────

const cleanScalar = (value: unknown): unknown => {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (Array.isArray(value)) return value.length === 0 ? null : value;
  return value === undefined ? null : value;
};

/**
 * The `values` of `PATCH …/draft` for one page. Only the page's own keys go out
 * (anything else comes back as "Not a question on this page"):
 *  - a `read_only` field (the email on file), staff-only and static items never;
 *  - an SSN / license number only when one was typed (a blank never clears it);
 *  - a drug and alcohol answer only when picked here (`null` would erase the stored one);
 *  - an answer its `show_if` hides as `null`, so a stale answer does not linger;
 *  - repeat entries with only their fields (the local id dropped);
 *  - `""` / `[]` as `null` (clears the answer).
 * A skipped page sends nothing; the PATCH still marks it visited.
 */
export const pagePayload = (page: FormPage, values: ApplicationValues): ApplicationValues => {
  if (isPageSkipped(page, values)) return {};
  const payload: ApplicationValues = {};

  for (const field of topLevelInputs(page)) {
    const value = values[field.key];
    if (field.read_only) continue;
    if (isSensitiveField(field)) {
      if (!isBlank(value)) payload[field.key] = String(value).trim();
      continue;
    }
    if (RESTRICTED_KEYS.has(field.key)) {
      if (typeof value === "boolean") payload[field.key] = value;
      continue;
    }
    payload[field.key] = isShown(field, values) ? cleanScalar(value) : null;
  }

  for (const group of repeatGroups(page)) {
    const repeat = group.repeat as string;
    const members = groupMembers(page, repeat);
    payload[repeat] = entriesOf(values, repeat).map((entry) => {
      const out: ApplicationValues = {};
      for (const member of members) {
        out[member.key] = isShown(member, entry) ? cleanScalar(entry[member.key]) : null;
      }
      return out;
    });
  }
  return payload;
};

// ── uploads ─────────────────────────────────────────────────────────────────────

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** What a slot upload takes when its item names no `accept` (supporting documents also take DOC / DOCX). */
export const SLOT_ACCEPT = ["application/pdf", "image/jpeg", "image/png"];

const FROM_ANSWER = "from:";

/** A `file` item whose doc type is picked by another answer (page 16's supporting document). */
export const isPickedDocType = (field: Pick<FormField, "doc_type">): boolean =>
  Boolean(field.doc_type?.startsWith(FROM_ANSWER));

/**
 * The `doc_type` a `file` item uploads as: its own (`cdl_front`, `medical_card`…),
 * or for `"from:<key>"` the answer of `<key>` — `null` until that is picked, and
 * for an item that names none.
 */
export const fileDocType = (
  field: Pick<FormField, "doc_type">,
  values: ApplicationValues,
): string | null => {
  const docType = field.doc_type;
  if (!docType) return null;
  if (!docType.startsWith(FROM_ANSWER)) return docType;
  const picked = values[docType.slice(FROM_ANSWER.length)];
  return typeof picked === "string" && picked.trim() ? picked : null;
};

/** Doc types that fill a one-file slot: every `file` item's own (not answer-picked) type. */
export const slotDocTypes = (definition: FormDefinitionRead): ReadonlySet<string> =>
  new Set(
    definition.pages.flatMap((page) =>
      page.fields.flatMap((field) =>
        field.type === "file" && field.doc_type && !isPickedDocType(field) ? [field.doc_type] : [],
      ),
    ),
  );

/** The slot uploads and supporting documents already on the draft. */
export const uploadsOf = (draftValues: ApplicationValues) => {
  const slots: Record<string, ApplicationUpload> = {};
  const rawSlots = draftValues.uploads;
  if (rawSlots && typeof rawSlots === "object" && !Array.isArray(rawSlots)) {
    for (const [docType, entry] of Object.entries(rawSlots)) {
      if (entry && typeof entry === "object") slots[docType] = entry as ApplicationUpload;
    }
  }
  const supporting = Array.isArray(draftValues.supportingDocs)
    ? (draftValues.supportingDocs.filter(
        (entry) => entry && typeof entry === "object",
      ) as ApplicationUpload[])
    : [];
  return { slots, supporting };
};

// ── save on tab close ──────────────────────────────────────────────────────────

/**
 * A page payload's fingerprint for the "anything unsent?" check. `pagePayload`
 * builds its keys in definition order, so the same answers give the same string.
 */
export const payloadSignature = (payload: ApplicationValues): string => JSON.stringify(payload);

/** Does the page hold answers not yet sent (`lastSent` = the last payload dispatched for it)? */
export const hasUnsentChanges = (
  payload: ApplicationValues,
  lastSent: string | undefined,
): boolean => lastSent === undefined || payloadSignature(payload) !== lastSent;
