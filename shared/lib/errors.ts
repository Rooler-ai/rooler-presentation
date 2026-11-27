/**
 * API error classes + normalize Axios → app errors.
 * Lives in shared so shared/api/client does not import @/lib.
 */

import axios, { type AxiosError } from "axios";
import { withComplianceReasons } from "./compliance-warnings";

import { httpStatusOf } from "./monitoring";

/**
 * The one generic fallback shared by `normalizeError`, `getErrorMessage` and
 * `getApiErrorMessage`. Two different sentinels used to coexist, so the
 * "is this message generic?" check in `getApiErrorMessage` never matched and
 * every caller's specific fallback was discarded (F040).
 */
export const GENERIC_ERROR_MESSAGE = "An unexpected error occurred";

/** Message for a response whose body carries nothing human-readable (F039). */
const requestFailedMessage = (status: number) => `Request failed (${status})`;

/** Request identity carried onto the app errors for reporting (F016). */
type RequestInfo = {
  url?: string;
  method?: string;
  code?: string;
};

const requestInfoOf = (error: AxiosError | undefined): RequestInfo => ({
  url: error?.config?.url,
  method: error?.config?.method?.toUpperCase(),
  code: error?.code,
});

/** Narrow shape for error JSON in 4xx/5xx responses (no import from lib/api/types). */
type ApiLikeErrorBody = {
  message?: string;
  error?: string;
  detail?: string;
  statusCode?: number;
  errors?: Record<string, string[]>;
};

export class ApiError extends Error {
  public statusCode?: number;
  public errors?: Record<string, string[]>;
  public originalError?: unknown;
  /** `Content-Type` of the failed response — tells an ingress HTML 502 from a JSON 500 (F039). */
  public contentType?: string;

  constructor(
    message: string,
    statusCode?: number,
    errors?: Record<string, string[]>,
    originalError?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errors = errors;
    this.originalError = originalError;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }
}

/**
 * No HTTP response at all (DNS/CORS/connection). Keeps the AxiosError as
 * `cause` plus its url/method/code so a report still says which call failed —
 * the humanised message alone carried none of that (F016).
 */
export class NetworkError extends Error {
  public url?: string;
  public method?: string;
  public code?: string;

  constructor(
    message: string = "Network error. Please check your internet connection.",
    cause?: AxiosError,
  ) {
    super(message, cause ? { cause } : undefined);
    this.name = "NetworkError";
    Object.assign(this, requestInfoOf(cause));

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, NetworkError);
    }
  }
}

/**
 * The caller (or the user navigating away) aborted the request. A distinct
 * class so it never turns into a "network error" toast or a Sentry event (F038).
 */
export class CanceledError extends Error {
  public url?: string;
  public method?: string;
  public code?: string;

  constructor(cause?: AxiosError) {
    super("Request was canceled", cause ? { cause } : undefined);
    this.name = "CanceledError";
    Object.assign(this, requestInfoOf(cause));

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, CanceledError);
    }
  }
}

export class ValidationError extends ApiError {
  constructor(
    message: string = "Validation failed",
    errors?: Record<string, string[]>,
    originalError?: unknown,
  ) {
    super(message, 422, errors, originalError);
    this.name = "ValidationError";
  }
}

/** 401 — the session is gone or the token is stale. */
export class AuthError extends ApiError {
  constructor(
    message: string = "Authentication failed",
    statusCode: number = 401,
    originalError?: unknown,
  ) {
    super(message, statusCode, undefined, originalError);
    this.name = "AuthError";
  }
}

/**
 * 403 — the session is fine, the user simply lacks the permission. Kept apart
 * from `AuthError` because an RBAC denial is UI state, while a 401 is a dead
 * session; folding both into one class hid the difference from every consumer
 * and from Sentry (F015).
 */
export class ForbiddenError extends ApiError {
  constructor(message: string = "You don't have permission to do that", originalError?: unknown) {
    super(message, 403, undefined, originalError);
    this.name = "ForbiddenError";
  }
}

/** Client-side timeout (axios `ECONNABORTED`); carries the request like `NetworkError` (F016). */
export class TimeoutError extends Error {
  public url?: string;
  public method?: string;
  public code?: string;

  constructor(message: string = "Request timeout. Please try again.", cause?: AxiosError) {
    super(message, cause ? { cause } : undefined);
    this.name = "TimeoutError";
    Object.assign(this, requestInfoOf(cause));

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, TimeoutError);
    }
  }
}

/** Column → user-facing label for duplicate-value messages. */
const UNIQUE_FIELD_LABELS: Record<string, string> = {
  vin: "VIN",
  email: "email",
  phone: "phone number",
  license_plate: "license plate",
  internal_id: "internal ID",
};

const fieldLabel = (column: string) => UNIQUE_FIELD_LABELS[column] ?? column.replace(/_/g, " ");

/**
 * Backends occasionally leak raw Postgres unique-violation text into `detail`
 * (e.g. `asyncpg.exceptions.UniqueViolationError: duplicate key value violates
 * unique constraint "trailers_vin_key" DETAIL: Key (vin)=(1ABC) already
 * exists.`). Users should never read that (QF-16) — turn it into a plain
 * "already exists" sentence, extracting the entity/field when the text allows.
 */
export const humanizeUniqueViolation = (raw: string): string | undefined => {
  if (!/UniqueViolationError|duplicate key value violates unique constraint/i.test(raw)) {
    return undefined;
  }

  const keyColumn = raw.match(/Key \((\w+)\)=\(/i)?.[1];
  const constraint = raw
    .match(/unique constraint "?([\w]+)"?/i)?.[1]
    ?.replace(/^(?:uq_|uix_|ix_)/, "")
    .replace(/_key$/, "");

  const constraintTokens = constraint?.split("_") ?? [];
  const entity = constraintTokens.length >= 2 ? constraintTokens[0]!.replace(/s$/, "") : undefined;
  const column =
    keyColumn ?? (constraintTokens.length >= 2 ? constraintTokens.slice(1).join("_") : undefined);

  if (entity && column) return `A ${entity} with this ${fieldLabel(column)} already exists.`;
  if (column) return `A record with this ${fieldLabel(column)} already exists.`;
  return "This record duplicates an existing one — one of its unique fields is already in use.";
};

export const normalizeError = (error: unknown): Error => {
  if (
    error instanceof ApiError ||
    error instanceof NetworkError ||
    error instanceof TimeoutError ||
    error instanceof CanceledError
  ) {
    return error;
  }

  if (isAxiosError(error)) {
    const axiosError = error as AxiosError<ApiLikeErrorBody>;

    // Before the response check: axios rejects a cancelled call without one (F038).
    if (axios.isCancel(axiosError) || axiosError.code === "ERR_CANCELED") {
      return new CanceledError(axiosError);
    }

    if (!axiosError.response) {
      if (axiosError.code === "ECONNABORTED") {
        return new TimeoutError(undefined, axiosError);
      }

      if (axiosError.message?.includes("CORS") || axiosError.message?.includes("Network Error")) {
        return new NetworkError(
          "Unable to connect to the server. Please check your internet connection or contact support if the problem persists.",
          axiosError,
        );
      }

      return new NetworkError(axiosError.message || "Network error occurred", axiosError);
    }

    const { status, data } = axiosError.response;
    const contentType = headerOf(axiosError.response.headers, "content-type");

    const formatDetail = (detail: unknown): string | undefined => {
      if (detail === undefined || detail === null) return undefined;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail)) {
        // FastAPI/Pydantic validation errors are `[{ loc, msg, type }, …]`.
        // Surface the human `msg` (dropping the noisy "Value error, " prefix)
        // instead of dumping raw JSON at the user.
        const parts = detail.map((item) => {
          if (
            typeof item === "object" &&
            item !== null &&
            typeof (item as { msg?: unknown }).msg === "string"
          ) {
            return (item as { msg: string }).msg.replace(/^Value error,\s*/i, "");
          }
          return typeof item === "object" && item !== null ? JSON.stringify(item) : String(item);
        });
        const joined = parts.filter(Boolean).join("; ");
        return joined || undefined;
      }
      if (typeof detail === "object") {
        // Structured errors (`{message, code, …}` — e.g. duplicate_load_number,
        // QF-26, and the duplicate WO number / claim ID this file's
        // `getDuplicateNumberError` reads) carry a ready human sentence; show
        // it, not the JSON dump.
        // A compliance / hiring-guard 409 also carries `reasons` — named
        // when the sentence doesn't already list them.
        const { message, reasons } = detail as { message?: unknown; reasons?: unknown };
        if (typeof message === "string" && message.trim()) {
          return withComplianceReasons(message, reasons);
        }
        const reasonsOnly = withComplianceReasons("", reasons);
        if (reasonsOnly) return reasonsOnly;
        try {
          return JSON.stringify(detail);
        } catch {
          return undefined;
        }
      }
      return String(detail);
    };

    // Ingress HTML (502/504) and empty bodies arrive as strings/undefined, not
    // objects: nothing in them is a message, and the status is the only signal (F039).
    const body = data && typeof data === "object" ? data : undefined;

    const rawBody =
      formatDetail(body?.detail) ??
      (typeof body?.message === "string" ? body.message : undefined) ??
      (typeof body?.error === "string" ? body.error : undefined);

    const fromBody = rawBody ? (humanizeUniqueViolation(rawBody) ?? rawBody) : rawBody;

    const message = fromBody?.trim() || requestFailedMessage(status);

    const withContentType = <E extends ApiError>(apiError: E): E => {
      apiError.contentType = contentType;
      return apiError;
    };

    if (status === 401) {
      return withContentType(new AuthError(message, status, axiosError));
    }

    if (status === 403) {
      return withContentType(
        new ForbiddenError(fromBody?.trim() ? message : undefined, axiosError),
      );
    }

    if (status === 422) {
      return withContentType(new ValidationError(message, body?.errors, axiosError));
    }

    return withContentType(new ApiError(message, status, body?.errors, axiosError));
  }

  if (error instanceof Error) {
    return error;
  }

  // `throw undefined` / `throw ""` would otherwise read "undefined" in a toast.
  const text = typeof error === "string" ? error.trim() : "";
  return new Error(text || GENERIC_ERROR_MESSAGE);
};

const isAxiosError = (error: unknown): error is AxiosError => {
  return typeof error === "object" && error !== null && (error as AxiosError).isAxiosError === true;
};

/** Case-insensitive header lookup over the axios headers bag (plain object or AxiosHeaders). */
const headerOf = (headers: unknown, name: string): string | undefined => {
  if (!headers || typeof headers !== "object") return undefined;
  const bag = headers as Record<string, unknown> & { get?: (key: string) => unknown };
  const value =
    typeof bag.get === "function"
      ? bag.get(name)
      : (bag[name] ?? bag[name.toLowerCase()] ?? bag[name.toUpperCase()]);
  return typeof value === "string" ? value : undefined;
};

export const getErrorMessage = (error: unknown): string => {
  const normalizedError = normalizeError(error);

  if (normalizedError instanceof ValidationError) {
    if (normalizedError.errors) {
      const fields = Object.keys(normalizedError.errors);
      if (fields.length > 0) {
        const firstField = fields[0] as string;
        const fieldErrors = normalizedError.errors[firstField];
        const firstError = fieldErrors?.[0];
        if (firstError) return firstError;
      }
    }
  }

  return normalizedError.message || GENERIC_ERROR_MESSAGE;
};

export const isNetworkError = (error: unknown): error is NetworkError => {
  return error instanceof NetworkError;
};

export const isAuthError = (error: unknown): error is AuthError => {
  return error instanceof AuthError;
};

export const isForbiddenError = (error: unknown): error is ForbiddenError => {
  return error instanceof ForbiddenError;
};

export const isValidationError = (error: unknown): error is ValidationError => {
  return error instanceof ValidationError;
};

export const isTimeoutError = (error: unknown): error is TimeoutError => {
  return error instanceof TimeoutError;
};

/** `Request failed (502)` — a status with no words behind it. */
const REQUEST_FAILED_PATTERN = /^Request failed \(\d{3}\)$/;

/**
 * Extract API error message with a fallback.
 * Replaces per-feature `getApiErrorMessage()` copies.
 *
 * The caller's `fallback` wins whenever the message is one of ours rather than
 * the backend's: the generic constant or a bare `Request failed (<status>)` —
 * "Could not save the station." tells the user more than either (F040).
 */
export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  const msg = getErrorMessage(error);
  const isGeneric = !msg || msg === GENERIC_ERROR_MESSAGE || REQUEST_FAILED_PATTERN.test(msg);
  return isGeneric ? fallback : msg;
};

/**
 * A 409 raised because a human-readable number is already taken — a work
 * order's `work_order_number`, a claim's `claim_id`. The backend answers with
 * the field to mark, a written message and the record already holding it:
 *
 * ```json
 * { "detail": { "message": "…", "code": "duplicate_claim_id",
 *               "field": "claim_id", "existing_claim_uuid": "…" } }
 * ```
 */
export type DuplicateNumberError = {
  /** Form field the number was typed into. */
  field: string;
  /** Sentence to show against it. */
  message: string;
  code: string;
};

/** Read {@link DuplicateNumberError} off an error, or `null` if it is not one. */
export const getDuplicateNumberError = (error: unknown): DuplicateNumberError | null => {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;

  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null) return null;

  const { field, message, code } = detail as Record<string, unknown>;
  if (typeof field !== "string" || typeof message !== "string") return null;

  return { field, message, code: typeof code === "string" ? code : "" };
};

/**
 * The 409 an assignment gets when the truck / trailer is held by another
 * driver (`assign-driver`, driver create/update without `override: true`).
 * Nothing was written, and `detail` names the holder — returned without the
 * developer hint it ends with ("Send override=true to …"), or `null` for any
 * other error. A structured 409 (duplicate number) carries an object
 * `detail`, so it never reads as one of these.
 */
export const getReassignConflict = (error: unknown): string | null => {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;

  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "string" || !detail.trim()) return null;

  // Drops only the sentence that talks about the flag, so a reworded or
  // hint-free detail passes through untouched.
  const sentences = detail.match(/[^.!?]+[.!?]*/g) ?? [detail];
  const shown = sentences
    .filter((sentence) => !/override/i.test(sentence))
    .join("")
    .trim();
  return shown || detail.trim();
};

/**
 * The `402` a plan-gated endpoint answers (ADR 0005 §8): the company's plan
 * does not include the feature, or a plan cap is reached. Read off an error,
 * or `null` for anything else — the shared error toast turns it into the
 * upgrade prompt instead of a message. Keys are plain strings here: an older
 * bundle must keep working when the backend adds a feature it does not know.
 */
export type PlanGateError =
  | { code: "plan_required"; feature: string | null; requiredPlan: string | null }
  | { code: "limit_reached"; limit: string; max: number | null };

export const getPlanGateError = (error: unknown): PlanGateError | null => {
  if (!isAxiosError(error) || error.response?.status !== 402) return null;

  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null) return null;
  const { code, feature, required_plan, limit, max } = detail as Record<string, unknown>;

  if (code === "plan_required") {
    return {
      code,
      feature: typeof feature === "string" ? feature : null,
      requiredPlan: typeof required_plan === "string" ? required_plan : null,
    };
  }
  if (code === "limit_reached" && typeof limit === "string") {
    return { code, limit, max: typeof max === "number" ? max : null };
  }
  return null;
};

// ---------------------------------------------------------------------------
// Company selection errors (organization tenancy, ADR 0007)
// ---------------------------------------------------------------------------

/**
 * The raw `detail` of a response with `status`, read off the AxiosError or
 * off an `ApiError` the interceptor chain already shaped (without the
 * original error its message IS the detail). `undefined` for any other
 * error or status.
 */
const rawDetailOf = (error: unknown, status: number): unknown => {
  if (isAxiosError(error)) {
    if (error.response?.status !== status) return undefined;
    return (error.response.data as { detail?: unknown } | undefined)?.detail;
  }
  if (error instanceof ApiError) {
    if (error.statusCode !== status) return undefined;
    if (isAxiosError(error.originalError)) return rawDetailOf(error.originalError, status);
    return error.message;
  }
  return undefined;
};

/**
 * A selection refusal's `detail`, whichever build answered it: the object
 * `{code, message, selected?, company_uuid?}` (backend 34d46696) or the
 * bare sentence of an older build (`code: null`, the sentence as `message`).
 * `null` for an empty detail, for a FastAPI validation 422 — a list, never a
 * selection error — and for any other object without a string `code`.
 */
type SelectionDetail = {
  code: string | null;
  message: string;
  selected: number | null;
  companyUuid: string | null;
};

const selectionDetailOf = (error: unknown, status: number): SelectionDetail | null => {
  const detail = rawDetailOf(error, status);
  if (typeof detail === "string") {
    const message = detail.trim();
    return message ? { code: null, message, selected: null, companyUuid: null } : null;
  }
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  const { code, message, selected, company_uuid } = detail as Record<string, unknown>;
  if (typeof code !== "string") return null;
  return {
    code,
    message: typeof message === "string" ? message.trim() : "",
    selected: typeof selected === "number" && Number.isFinite(selected) ? selected : null,
    companyUuid: typeof company_uuid === "string" ? company_uuid.toLowerCase() : null,
  };
};

/**
 * The refusals the backend raises about the company selection. Since backend
 * 34d46696 each carries a machine code in an object `detail` —
 * `needs_one_company` / `no_company_selected` (422), `company_forbidden`
 * (403), `company_header_misuse` (400) — and the code is read FIRST; the
 * sentence regexes below are the fallback for an older build (the message
 * is the same sentence either way). This is the ONE place that reads them;
 * a call site never regexes a sentence.
 *
 * - `needs-one-company` (422): the selection spans several companies (or
 *   none) and the operation is kept per company — `selectedCount` is the
 *   number the backend counted (`detail.selected`, else the sentence's,
 *   `null` when neither carries one) and `what` the thing kept per company
 *   when the sentence names one ("Invoice settings").
 * - `company-forbidden` (403): a selected id the user cannot access — the
 *   backend fails the request rather than dropping the id; `companyUuid`
 *   (`detail.company_uuid`, else the sentence's) is `null` when unnamed.
 * - `header-misuse` (400): both scope headers, or a non-uuid in one — a
 *   frontend bug, never a user state.
 */
export type CompanySelectionError =
  | { kind: "needs-one-company"; selectedCount: number | null; what?: string }
  | { kind: "company-forbidden"; companyUuid: string | null }
  | { kind: "header-misuse" };

/** The 422 codes that ask for exactly one company; `code: null` falls back to the sentence. */
const NEEDS_ONE_COMPANY_CODES = new Set(["needs_one_company", "no_company_selected"]);
const COMPANY_FORBIDDEN_CODE = "company_forbidden";
const HEADER_MISUSE_CODE = "company_header_misuse";

const NEEDS_ONE_COMPANY =
  /needs exactly one company|is kept per company and .* companies are selected; pass company_uuid|belongs to one company/i;
const SELECTED_COUNT = /(\d+) companies are selected/i;
// Both spellings of "nothing selected": the create rule's "No company is
// selected; …" and the singleton rule's "… and no companies are selected; …".
const NO_COMPANY_SELECTED = /\bno companies are selected\b|^No company is selected/i;
const KEPT_PER_COMPANY_WHAT = /^(.+?) is kept per company and/i;
const IMPORT_BELONGS = /^An import belongs to one company/i;
const FORBIDDEN_COMPANY = /You do not have access to (?:company ([0-9a-f-]{36})|this company)/i;
const HEADER_MISUSE =
  /Send X-Company-IDs or X-Company-ID, not both|is not a company uuid|X-Company-IDs? header is required/i;

/** Is this 422 detail the "needs one company" refusal — by code, else by sentence? */
const isNeedsOneCompany = ({ code, message }: SelectionDetail): boolean =>
  code === null ? NEEDS_ONE_COMPANY.test(message) : NEEDS_ONE_COMPANY_CODES.has(code);

/** Read {@link CompanySelectionError} off an error, or `null` if it is not one. */
export const getCompanySelectionError = (error: unknown): CompanySelectionError | null => {
  const needsOne = selectionDetailOf(error, 422);
  if (needsOne && isNeedsOneCompany(needsOne)) {
    const { code, message, selected } = needsOne;
    const count = message.match(SELECTED_COUNT)?.[1];
    const what = message.match(KEPT_PER_COMPANY_WHAT)?.[1];
    const fromSentence =
      count !== undefined ? Number(count) : NO_COMPANY_SELECTED.test(message) ? 0 : null;
    return {
      kind: "needs-one-company",
      selectedCount: selected ?? (code === "no_company_selected" ? 0 : fromSentence),
      ...(what ? { what } : IMPORT_BELONGS.test(message) ? { what: "An import" } : {}),
    };
  }

  const forbidden = selectionDetailOf(error, 403);
  if (forbidden) {
    const named = forbidden.message.match(FORBIDDEN_COMPANY)?.[1]?.toLowerCase() ?? null;
    if (forbidden.code === COMPANY_FORBIDDEN_CODE) {
      return { kind: "company-forbidden", companyUuid: forbidden.companyUuid ?? named };
    }
    if (forbidden.code === null && FORBIDDEN_COMPANY.test(forbidden.message)) {
      return { kind: "company-forbidden", companyUuid: named };
    }
  }

  const misuse = selectionDetailOf(error, 400);
  if (misuse) {
    if (misuse.code === HEADER_MISUSE_CODE) return { kind: "header-misuse" };
    if (misuse.code === null && HEADER_MISUSE.test(misuse.message))
      return { kind: "header-misuse" };
  }

  return null;
};

/**
 * The 422 that asks the caller to name a company: `create` is the create rule
 * (doc 12 §1.3 — a row is created in exactly one company), `singleton` the
 * per-company singleton rule (§2.15 / §2.18 — settings, an import). Create
 * forms set it as the `company_uuid` field error; singleton pages render the
 * `RequireSingleCompany` card with `detail`. Everything else → `showApiErrorToast`.
 *
 * Both rules answer the same codes, so the kind still comes from the sentence
 * ("pass company_uuid to choose one" = singleton); a coded refusal worded in
 * a way this build does not know reads as the create rule, the general one.
 */
export type CompanyChoiceRequired = { kind: "create" | "singleton"; detail: string };

const SINGLETON_RULE = /pass company_uuid to choose one/i;
const CREATE_RULE = /needs exactly one company/i;
const CHOICE_REQUIRED_FALLBACK = "This operation needs exactly one company";

export const getCompanyChoiceRequired = (error: unknown): CompanyChoiceRequired | null => {
  const detail = selectionDetailOf(error, 422);
  if (!detail) return null;
  const message = detail.message || CHOICE_REQUIRED_FALLBACK;
  if (SINGLETON_RULE.test(message)) return { kind: "singleton", detail: message };
  if (CREATE_RULE.test(message)) return { kind: "create", detail: message };
  if (detail.code !== null && NEEDS_ONE_COMPANY_CODES.has(detail.code)) {
    return { kind: "create", detail: message };
  }
  return null;
};

/**
 * A 404 — under a company selection it has two meanings (doc 14 §1.6): the
 * record is gone, or it belongs to a company that is not selected (never a
 * 403). A detail page answers it with `NotInSelectionFallback`.
 */
export const isNotFoundError = (error: unknown): boolean => httpStatusOf(error) === 404;

/**
 * The API understood the write and said no: 403 (not allowed — nobody changes
 * their own pay), 404 (the record is gone or outside the selection) or 409
 * (its state moved on: already paid, the run was reviewed, someone else saved
 * first). What the screen holds is then older than the server's, so a mutation
 * re-reads it — otherwise the control that was just refused stays on screen
 * until the cache goes stale. Not 422 (the form's own fault) and not a 5xx.
 */
export const isRefusedWriteError = (error: unknown): boolean => {
  const status = httpStatusOf(error);
  return status === 403 || status === 404 || status === 409;
};

/**
 * The machine code of an API refusal — `detail.code` when the backend answers
 * with an object detail (`{ "detail": { "code": "already_invited", "message": "…" } }`),
 * whatever the status. `null` for a string detail, a FastAPI validation list,
 * a network error or anything else without a string `code`. Use it to pick
 * the field an error belongs to; the text shown is still the backend's
 * `message` via `getApiErrorMessage` / `showApiErrorToast`.
 */
export const getApiErrorCode = (error: unknown): string | null => {
  const code = getApiErrorDetail(error)?.code;
  return typeof code === "string" && code ? code : null;
};

/**
 * The object `detail` of an API refusal, for what it carries beside `code` and
 * `message` — the `records` a 409 `already_enrolled` names, so a form can mark
 * them. `null` for a string detail, a FastAPI validation list or an error with
 * no response. The values are the backend's own: narrow them before use.
 */
export function getApiErrorDetail(error: unknown): Record<string, unknown> | null {
  const status = httpStatusOf(error);
  if (status === undefined) return null;
  const detail = rawDetailOf(error, status);
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  return detail as Record<string, unknown>;
}
