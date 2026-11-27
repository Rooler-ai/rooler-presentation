/**
 * A setting whose value is picked from a list the provider keeps — a QuickBooks
 * account or item. Its catalog row carries `options_path`: an endpoint of ours
 * that reads the list live from the provider and answers
 * `{ "items": [{ "id", "name", … }] }`. The form shows `name` and saves `id`.
 *
 * Nothing here knows which lists exist: the path comes from the schema, so a
 * provider that adds a list needs no change on this side.
 */
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

export interface SettingOption {
  /** What the setting stores. */
  id: string;
  /** What the dropdown shows. */
  name: string;
  /** A second line under the name — the account's or the item's type. */
  hint?: string;
}

const CONNECTION_PLACEHOLDER = "{connection_uuid}";

/**
 * `/api/v1/<segment>/<segment>…` with an optional plain query, and nothing else.
 * Every segment starts with a letter, a digit, `_`, `~`, `-` or the `{` of the
 * placeholder — so there is no empty segment (`//host`, which the client would
 * read as another origin once it strips the prefix), no `.` / `..`, no `\`,
 * `@` or `:`.
 */
const OPTIONS_PATH_PATTERN =
  /^\/api\/v1(?:\/[A-Za-z0-9_~{}-][A-Za-z0-9._~{}-]*)+(?:\?[A-Za-z0-9._~{}=&%+-]*)?$/;

/**
 * Only a path on our own API is a list the form may read — the request carries
 * the session, so nothing that could point it at another origin is followed.
 */
export const toOptionsPath = (raw: unknown): string | undefined =>
  typeof raw === "string" && OPTIONS_PATH_PATTERN.test(raw) ? raw : undefined;

export const resolveOptionsPath = (path: string, connectionUuid: string): string =>
  path.replaceAll(CONNECTION_PLACEHOLDER, encodeURIComponent(connectionUuid));

/**
 * The lists a form reads, each once — several settings share one (every Expense
 * account). Takes any row that may carry a path, not `SettingField` by name:
 * the schema parser imports this module for the path guard, and the two must
 * not import each other.
 */
export const distinctOptionsPaths = (fields: readonly { optionsPath?: string }[]): string[] => [
  ...new Set(fields.flatMap((field) => (field.optionsPath ? [field.optionsPath] : []))),
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

/** `{ items: [{ id, name, account_type | item_type }] }` → the dropdown's rows, one per id. */
export const parseSettingOptions = (data: unknown): SettingOption[] => {
  if (!isRecord(data) || !Array.isArray(data.items)) return [];
  const seen = new Set<string>();
  return data.items.flatMap((item): SettingOption[] => {
    if (!isRecord(item)) return [];
    const id =
      typeof item.id === "number" && Number.isFinite(item.id) ? String(item.id) : text(item.id);
    if (!id || seen.has(id)) return [];
    seen.add(id);
    return [{ id, name: text(item.name) ?? id, hint: text(item.account_type ?? item.item_type) }];
  });
};

/**
 * The dropdown's rows for one setting: the list, and ahead of it the stored
 * value when the list no longer holds it (an account made inactive since). It
 * shows as its raw id and stays selected, so the row never reads as empty.
 */
export const optionsWithCurrent = (
  options: readonly SettingOption[],
  current: string,
): SettingOption[] =>
  current === "" || options.some((option) => option.id === current)
    ? [...options]
    : [{ id: current, name: current, hint: "Not in the list any more" }, ...options];

/**
 * Why a list could not be read, in the backend's own words where it has any: a
 * connection that is not active or was never completed with the provider (409),
 * a provider that refused the request (400) or did not answer (502) — each of
 * those says what to do about it. Anything else (a 500, no network) has no
 * sentence worth showing: `null`, and the notice keeps its own.
 */
export const optionsFailureReason = (error: unknown): string | null => {
  const status = httpStatusOf(error);
  if (status === undefined || (status >= 500 && status !== 502)) return null;
  const sentence = getApiErrorMessage(error, "").trim();
  if (sentence === "") return null;
  return /[.!?…]$/.test(sentence) ? sentence : `${sentence}.`;
};
