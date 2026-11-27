/**
 * A connection's page edits both halves of its payload in one list of rows
 * (`connectionFormFields`), and saves each half to its own PATCH field:
 *
 * - `auth` — how to reach the provider. `auth.config_schema` rows (subdomain, MC
 *   number, host) read from `auth.config` and save as `config`, which replaces
 *   the whole object: send every connect field. `auth.credentials_schema` rows
 *   are write-only secrets sent as `credentials`, which merges — a blank secret
 *   keeps its stored value.
 * - `capabilities` — how it behaves. `capabilities.settings_schema` rows (sync
 *   interval, attach rate-con) read from `effective_settings` (the defaults
 *   with this row's overrides on top) and save as `settings`, which replaces
 *   the row's overrides: a setting left out falls back to `default_settings`.
 *   `settings` never touches `config`, so saving a setting can't break the
 *   connection.
 *
 * Settings entries carry `name`, `label`, `type` (`string | integer | boolean |
 * multiselect`) and optionally `min` / `max` / `choices` / `help` / `advanced` /
 * `group` / `options_path`, never a default. What the catalog can't say (a
 * choice's label, a setting that is never a row) comes from
 * `lib/provider-settings`.
 *
 * - `multiselect` is a list of `choices` — a checkbox each. `[]` is a real
 *   answer ("none"), not "no override": the list is saved as picked, and only a
 *   list equal to the provider's default drops the key, so the default applies.
 * - `options_path` makes the row a dropdown over a list read live from the
 *   provider (a QuickBooks account or item) — see `lib/setting-options`.
 * - `group` is the titled card the row sits in — see `settingsCards`.
 *
 * In both halves only the fields the user changed are written over the stored
 * object, and a cleared field is dropped from it. Untouched fields are never
 * written — the form's rendering of a missing value (an unchecked box, a blank
 * select) is not an override.
 */
import { z } from "zod";

import {
  resolveIntegrationConfigSchema,
  type IntegrationField,
} from "@/shared/lib/integrations-config-schema";

import type { ConnectionAuth, ConnectionCapabilities } from "../api/integrations-requests";
import { settingsPresentationOf, type SettingsPresentation } from "./provider-settings";
import { toOptionsPath } from "./setting-options";

export type SettingType = "string" | "integer" | "number" | "boolean" | "multiselect";

/** Where a row is read from and saved to — see the module comment. */
export type SettingSection = "config" | "settings" | "credentials";

export interface SettingChoice {
  value: string | number | boolean;
  label: string;
}

export interface SettingField {
  name: string;
  section: SettingSection;
  label: string;
  type: SettingType;
  min?: number;
  max?: number;
  choices?: SettingChoice[];
  help?: string;
  /** An `auth.config_schema` field that can't be saved empty. Never set on a secret. */
  required?: boolean;
  /** A write-only credential: shown blank, sent in `credentials` only when typed. */
  secret?: boolean;
  /** Safe to tuck behind an "Advanced" disclosure. */
  advanced?: boolean;
  /**
   * The value is an id from a list the provider keeps, read from this path of
   * our API (`{connection_uuid}` filled in) — the row is a dropdown over it.
   * Never set next to `choices`, which are a list of their own.
   */
  optionsPath?: string;
  /** The titled card a setting sits in ("Account mapping"); "Capabilities" without one. */
  group?: string;
}

/**
 * A checkbox holds a boolean, a multiselect the picked choices (as text, in the
 * choices' own order); every other control holds its text.
 */
export type SettingsFormValues = Record<string, string | boolean | string[]>;

type ConfigObject = Record<string, unknown> | null | undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const formatLabel = (name: string): string =>
  name.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const toType = (raw: unknown): SettingType => {
  const type = typeof raw === "string" ? raw.toLowerCase() : "";
  if (type === "integer" || type === "int") return "integer";
  if (type === "number" || type === "float") return "number";
  if (type === "boolean" || type === "bool") return "boolean";
  if (type === "multiselect") return "multiselect";
  return "string";
};

const toGroup = (raw: unknown): string | undefined =>
  typeof raw === "string" && raw.trim() !== "" ? raw.trim() : undefined;

const toNumber = (raw: unknown): number | undefined =>
  typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;

const isChoiceValue = (raw: unknown): raw is SettingChoice["value"] =>
  typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean";

/**
 * Choices are bare values only: the backend validates with a literal
 * `value in choices`, so a `{ value, label }` entry could never be saved.
 */
const toChoices = (raw: unknown): SettingChoice[] | undefined => {
  if (!Array.isArray(raw)) return undefined;
  const choices = raw
    .filter(isChoiceValue)
    .map((value): SettingChoice => ({ value, label: String(value) }));
  return choices.length > 0 ? choices : undefined;
};

export const parseSettingsSchema = (
  raw: ConnectionCapabilities["settings_schema"],
): SettingField[] => {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): SettingField[] => {
    if (!isRecord(entry) || typeof entry.name !== "string" || entry.name === "") return [];
    const type = toType(entry.type);
    const choices = toChoices(entry.choices);
    // A multiselect is a checkbox per choice. Without choices there is nothing
    // to draw, and no row beats a text box that would save the list as a
    // string — the stored value survives a save either way (`buildSectionPatch`).
    if (type === "multiselect" && !choices) return [];
    return [
      {
        name: entry.name,
        section: "settings",
        label:
          typeof entry.label === "string" && entry.label ? entry.label : formatLabel(entry.name),
        type,
        min: toNumber(entry.min),
        max: toNumber(entry.max),
        choices,
        help: typeof entry.help === "string" && entry.help ? entry.help : undefined,
        advanced: entry.advanced === true ? true : undefined,
        optionsPath: choices ? undefined : toOptionsPath(entry.options_path),
        group: toGroup(entry.group),
      },
    ];
  });
};

/**
 * A connect field's type. It carries no `choices`, so a `multiselect` there has
 * no boxes to tick: it stays the text box an unknown type always was.
 */
const toConnectFieldType = (raw: unknown): SettingType => {
  const type = toType(raw);
  return type === "multiselect" ? "string" : type;
};

const fromConfigSchemaField = (field: IntegrationField): SettingField => ({
  name: field.name,
  section: field.secret ? "credentials" : "config",
  label: field.label,
  type: toConnectFieldType(field.type),
  help: field.help,
  required: field.required && !field.secret ? true : undefined,
  secret: field.secret ? true : undefined,
  advanced: field.advanced ? true : undefined,
});

/** `record[key]` for the record's own keys only — never `Object.prototype`'s. */
const ownValue = <T>(
  record: Readonly<Record<string, T>> | undefined,
  key: string,
): T | undefined => (record && Object.hasOwn(record, key) ? record[key] : undefined);

/**
 * The provider's presentation over its rows: a hidden name is no row at all, a
 * choice gets its readable label, a row without help gets the provider's.
 */
const presentRows = (
  rows: SettingField[],
  presentation: SettingsPresentation | undefined,
): SettingField[] => {
  if (!presentation) return rows;
  const hidden = new Set(presentation.hidden);
  return rows
    .filter((row) => !hidden.has(row.name))
    .map((row) => {
      const labels = ownValue(presentation.choiceLabels, row.name);
      return {
        ...row,
        choices: row.choices?.map((choice) => ({
          ...choice,
          label: ownValue(labels, String(choice.value)) ?? choice.label,
        })),
        help: row.help ?? ownValue(presentation.help, row.name),
      };
    });
};

/**
 * Every row of the connection's page: its connect fields, its settings, then its
 * credentials, as its provider presents them (`lib/provider-settings`). The form
 * keys rows by name, so a name both halves declare (the backend rejects that, but
 * an older row may still carry it) is one row — the setting, which carries the
 * bounds and choices.
 */
export const connectionFormFields = (connection: {
  /** Picks the provider's presentation — exact key. */
  provider_key?: string;
  auth?: Pick<ConnectionAuth, "credentials_schema" | "config_schema">;
  capabilities?: Pick<ConnectionCapabilities, "settings_schema">;
}): SettingField[] => {
  const schema = resolveIntegrationConfigSchema(connection.auth);
  const settings = parseSettingsSchema(connection.capabilities?.settings_schema);
  const settingNames = new Set(settings.map((field) => field.name));
  return presentRows(
    [
      ...schema.config.filter((field) => !settingNames.has(field.name)).map(fromConfigSchemaField),
      ...settings,
      ...schema.credentials.map(fromConfigSchemaField),
    ],
    settingsPresentationOf(connection.provider_key),
  );
};

export interface SettingsCard {
  title: string;
  rows: SettingField[];
}

/** The card of a setting the catalog gave no `group`. */
const UNGROUPED_SETTINGS = "Capabilities";

/**
 * The form's titled cards, empty ones left out: "Auth" — the connect fields and
 * secrets; then the settings, one card per `group` in the order the schema
 * first names each ("Sync", "Account mapping", "Item mapping"), a setting
 * without a group under "Capabilities"; last "Advanced" — the rows of either
 * half flagged `advanced`, whatever their group.
 */
export const settingsCards = (fields: SettingField[]): SettingsCard[] => {
  const groups = new Map<string, SettingField[]>();
  for (const field of fields) {
    if (field.advanced || field.section !== "settings") continue;
    const title = field.group ?? UNGROUPED_SETTINGS;
    groups.set(title, [...(groups.get(title) ?? []), field]);
  }
  return [
    {
      title: "Auth",
      rows: fields.filter((field) => !field.advanced && field.section !== "settings"),
    },
    ...[...groups].map(([title, rows]) => ({ title, rows })),
    { title: "Advanced", rows: fields.filter((field) => field.advanced) },
  ].filter((card) => card.rows.length > 0);
};

/**
 * Form values from what the integration actually runs with: connect fields from
 * `auth.config`, settings from `capabilities.effective_settings`; secrets blank.
 */
export const settingsFormDefaults = (
  fields: SettingField[],
  stored: { config: ConfigObject; effectiveSettings: ConfigObject },
): SettingsFormValues =>
  Object.fromEntries(
    fields.map((field) => {
      if (field.section === "credentials") return [field.name, ""];
      const source = field.section === "settings" ? stored.effectiveSettings : stored.config;
      const value = source?.[field.name];
      if (field.type === "multiselect") return [field.name, pickedChoices(field, value)];
      if (field.type === "boolean" && !field.choices) return [field.name, value === true];
      return [field.name, value === null || value === undefined ? "" : String(value)];
    }),
  );

/**
 * A stored list as the checkbox group holds it: the choices it names, as text,
 * in the choices' own order — so re-checking a box lands back on the same value
 * and the form on "nothing changed". A value the provider no longer offers has
 * no box and is left out.
 */
const pickedChoices = (field: SettingField, stored: unknown): string[] => {
  const held = new Set(Array.isArray(stored) ? stored.map(String) : []);
  return (field.choices ?? [])
    .map((choice) => String(choice.value))
    .filter((value) => held.has(value));
};

/** Two lists naming the same values, whatever their order. */
const sameMembers = (list: readonly unknown[], other: unknown): boolean =>
  Array.isArray(other) &&
  other.length === list.length &&
  list.every((value) => other.includes(value));

/** A form value back in the field's own type; `null` means "no override". */
const toConfigValue = (
  field: SettingField,
  raw: SettingsFormValues[string] | undefined,
): unknown => {
  if (field.type === "multiselect") {
    // Never `null`: an empty list is the answer "none", not a cleared field.
    const picked = new Set(Array.isArray(raw) ? raw : []);
    return (field.choices ?? [])
      .filter((choice) => picked.has(String(choice.value)))
      .map((choice) => choice.value);
  }
  if (field.type === "boolean" && !field.choices) return raw === true;
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text === "") return null;
  if (field.choices) {
    return field.choices.find((choice) => String(choice.value) === text)?.value ?? null;
  }
  if (field.type === "integer" || field.type === "number") return Number(text);
  return text;
};

/** Whether any row of `section` is among the `changed` (the form's dirty) fields. */
export const sectionChanged = (
  fields: SettingField[],
  section: SettingSection,
  changed: ReadonlySet<string>,
): boolean => fields.some((field) => field.section === section && changed.has(field.name));

/**
 * The whole object to PATCH for one half — `config` (base: `auth.config`) or
 * `settings` (base: `capabilities.settings`, the row's overrides) — with the
 * `changed` fields of that half written over the stored one.
 *
 * `defaults` (`capabilities.default_settings`) is how a multiselect goes back to
 * the default: a list naming exactly the default's values is no override, so its
 * key is dropped — the only way out of an override for a control with no "empty".
 */
export const buildSectionPatch = (
  fields: SettingField[],
  section: Exclude<SettingSection, "credentials">,
  stored: ConfigObject,
  values: SettingsFormValues,
  changed: ReadonlySet<string>,
  defaults?: ConfigObject,
): Record<string, unknown> => {
  const written = new Map<string, unknown>();
  const cleared = new Set<string>();
  for (const field of fields) {
    if (field.section !== section || !changed.has(field.name)) continue;
    const value = toConfigValue(field, values[field.name]);
    const isDefaultList = Array.isArray(value) && sameMembers(value, defaults?.[field.name]);
    if (value === null || isDefaultList) cleared.add(field.name);
    else written.set(field.name, value);
  }
  return Object.fromEntries([
    ...Object.entries(stored ?? {}).filter(([name]) => !cleared.has(name)),
    ...written,
  ]);
};

/** The secrets the user typed — `credentials` merges, so the rest stay as stored. */
export const buildCredentialsPatch = (
  fields: SettingField[],
  values: SettingsFormValues,
): Record<string, string> =>
  Object.fromEntries(
    fields.flatMap((field): [string, string][] => {
      const raw = values[field.name];
      return field.section === "credentials" && typeof raw === "string" && raw.trim() !== ""
        ? [[field.name, raw]]
        : [];
    }),
  );

const numberRule = z
  .string()
  .refine((raw) => raw.trim() === "" || Number.isFinite(Number(raw.trim())), {
    message: "Enter a number",
  });

const integerRule = (field: SettingField) =>
  z.string().refine(
    (raw) => {
      const text = raw.trim();
      if (text === "") return true;
      if (!/^-?\d+$/.test(text)) return false;
      const n = Number(text);
      return (
        (field.min === undefined || n >= field.min) && (field.max === undefined || n <= field.max)
      );
    },
    {
      message:
        field.min !== undefined && field.max !== undefined
          ? `Enter a whole number from ${field.min} to ${field.max}`
          : field.min !== undefined
            ? `Enter a whole number of at least ${field.min}`
            : field.max !== undefined
              ? `Enter a whole number up to ${field.max}`
              : "Enter a whole number",
    },
  );

const textRule = (field: SettingField) => {
  if (field.choices) return z.string();
  if (field.type === "integer") return integerRule(field);
  if (field.type === "number") return numberRule;
  return z.string();
};

export const buildSettingsFormSchema = (fields: SettingField[]) =>
  z.object(
    Object.fromEntries(
      fields.map((field): [string, z.ZodBoolean | z.ZodString | z.ZodArray<z.ZodString>] => {
        if (field.type === "multiselect") return [field.name, z.array(z.string())];
        if (field.type === "boolean" && !field.choices) return [field.name, z.boolean()];
        const rule = textRule(field);
        return [
          field.name,
          field.required
            ? rule.refine((raw) => raw.trim() !== "", { message: `${field.label} is required` })
            : rule,
        ];
      }),
    ),
  );
