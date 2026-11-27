/**
 * Parsing + form helpers for an integration's connect form — the `auth` half of every
 * provider and connection payload (how to reach the provider):
 *
 *    auth.credentials_schema: [{ name, label, type, required, secret, default?, help?, advanced? }]
 *    auth.config_schema:      [{ name, label, type, required, secret, default?, help?, advanced? }]
 *
 * The list a field sits in decides where it is submitted: `credentials_schema`
 * entries go in the `credentials` object, `config_schema` entries in `config`.
 *
 * Credentials are rendered as password inputs and are never returned by reads
 * (write-only). Config values round-trip on the connection's `auth.config`. How the
 * integration *behaves* (sync interval, …) is the other half, `capabilities` — not here.
 */

import type { ConnectionAuth, ProviderAuth } from "@/shared/api/generated/models";

export type IntegrationField = {
  name: string;
  label: string;
  /** Raw backend type: `string` | `integer` | `number` | `boolean`. */
  type: string;
  required: boolean;
  default?: unknown;
  /** True when the field must be rendered as a write-only password input. */
  secret?: boolean;
  /** Inline help text to display under the input. */
  help?: string;
  /** Safe to tuck behind an "Advanced" disclosure. */
  advanced?: boolean;
};

export type IntegrationConfigSchema = {
  credentials: IntegrationField[];
  config: IntegrationField[];
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const formatLabel = (name: string): string =>
  name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const fieldFromDescriptor = (item: unknown, secret: boolean): IntegrationField | null => {
  if (!isRecord(item) || typeof item.name !== "string" || item.name === "") return null;
  const field: IntegrationField = {
    name: item.name,
    label: typeof item.label === "string" && item.label ? item.label : formatLabel(item.name),
    type: typeof item.type === "string" ? item.type : "string",
    required: item.required === true,
  };
  if (item.default !== undefined) field.default = item.default;
  if (secret) field.secret = true;
  if (typeof item.help === "string" && item.help.trim() !== "") field.help = item.help;
  if (item.advanced === true) field.advanced = true;
  return field;
};

const parseFieldList = (raw: unknown, secret: boolean): IntegrationField[] =>
  Array.isArray(raw)
    ? raw.flatMap((item) => {
        const field = fieldFromDescriptor(item, secret);
        return field ? [field] : [];
      })
    : [];

/**
 * A provider's or connection's `auth` as credential + config field lists. The list is
 * the answer to "is it a secret" — every `credentials_schema` entry renders as a
 * password input.
 */
export const resolveIntegrationConfigSchema = (
  auth:
    Pick<ProviderAuth | ConnectionAuth, "credentials_schema" | "config_schema"> | null | undefined,
): IntegrationConfigSchema => ({
  credentials: parseFieldList(auth?.credentials_schema, true),
  config: parseFieldList(auth?.config_schema, false),
});

export const isBooleanField = (t: string): boolean => t.toLowerCase() === "boolean";

export const isIntegerField = (t: string): boolean => {
  const n = t.toLowerCase();
  return n === "integer" || n === "number";
};

/** Coerce a raw form value into the JSON value the API expects for a field. */
export const coerceFieldValue = (field: IntegrationField, raw: unknown): unknown => {
  if (isBooleanField(field.type)) return Boolean(raw);
  if (isIntegerField(field.type)) {
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (typeof raw === "string") {
      const t = raw.trim();
      if (t === "") return null;
      const n = Number(t);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }
  if (typeof raw === "string") return raw;
  return raw == null ? "" : String(raw);
};

/** Form-input value for a config field (strings for text/number inputs, booleans for switches). */
const initialConfigValue = (field: IntegrationField, raw: unknown): unknown => {
  if (isBooleanField(field.type)) {
    if (typeof raw === "boolean") return raw;
    if (typeof field.default === "boolean") return field.default;
    return false;
  }
  if (isIntegerField(field.type)) {
    if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
    if (typeof raw === "string" && raw.trim() !== "") return raw;
    if (typeof field.default === "number") return String(field.default);
    return "";
  }
  if (typeof raw === "string") return raw;
  if (raw != null && typeof raw !== "object") return String(raw);
  return typeof field.default === "string" ? field.default : "";
};

/**
 * Initial form values. Config fields are prefilled from the connection's stored
 * `auth.config` (or schema defaults); credential fields always start empty because
 * secrets are write-only and never returned by reads.
 */
export const buildFormDefaults = (
  schema: IntegrationConfigSchema,
  existingConfig: Record<string, unknown> | null | undefined,
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const field of schema.config) {
    out[field.name] = initialConfigValue(field, existingConfig?.[field.name]);
  }
  for (const field of schema.credentials) {
    out[field.name] = "";
  }
  return out;
};

/** Full `config` object (config replaces the whole object on create/update). */
export const buildConfigObject = (
  schema: IntegrationConfigSchema,
  values: Record<string, unknown>,
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const field of schema.config) {
    const v = coerceFieldValue(field, values[field.name]);
    if (v === null) continue;
    if (v === "" && !field.required) continue;
    out[field.name] = v;
  }
  return out;
};

/**
 * `credentials` map to send: only fields the user actually entered. On create
 * these are the secrets; on update, each entered field rotates that secret
 * (omitted fields keep their stored value — the API merges credentials).
 */
export const buildCredentialsObject = (
  schema: IntegrationConfigSchema,
  values: Record<string, unknown>,
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const field of schema.credentials) {
    const raw = values[field.name];
    if (typeof raw === "string" && raw.trim() !== "") out[field.name] = raw;
  }
  return out;
};

const canonicalConfig = (
  schema: IntegrationConfigSchema,
  config: Record<string, unknown> | null | undefined,
): string => {
  const names = new Set(schema.config.map((f) => f.name));
  const entries = Object.entries(config ?? {})
    .filter(([k]) => names.has(k))
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
};

/** Whether the built config differs from the connection's stored config. */
export const configChanged = (
  schema: IntegrationConfigSchema,
  built: Record<string, unknown>,
  existing: Record<string, unknown> | null | undefined,
): boolean => canonicalConfig(schema, built) !== canonicalConfig(schema, existing);

/**
 * Returns a human-readable error for the first invalid required field, or null.
 * On `edit`, empty required credentials are allowed (the stored secret is kept).
 */
export const validateForm = (
  schema: IntegrationConfigSchema,
  values: Record<string, unknown>,
  mode: "create" | "edit",
): string | null => {
  for (const field of schema.config) {
    if (!field.required || isBooleanField(field.type)) continue;
    const v = coerceFieldValue(field, values[field.name]);
    if (isIntegerField(field.type)) {
      if (v === null) return `${field.label}: value is required`;
      continue;
    }
    if (typeof v !== "string" || v.trim() === "") return `${field.label}: value is required`;
  }
  for (const field of schema.credentials) {
    if (!field.required) continue;
    const raw = values[field.name];
    const filled = typeof raw === "string" && raw.trim() !== "";
    if (!filled && mode === "create") return `${field.label}: value is required`;
  }
  return null;
};
