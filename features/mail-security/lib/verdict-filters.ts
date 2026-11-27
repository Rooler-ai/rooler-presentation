import type { MailSecurityMailSecurityListVerdictsParams } from "@/shared/api/generated/models";
import type { EnumValueOption, FilterRule, QueryConfig } from "@/shared/ui/query-filters";

/**
 * `GET /mail-security/verdicts` takes three plain params beside the querykit
 * `filters` envelope — `include_clean`, `category`, `connection_uuid`. The
 * query-config doesn't list them, so the Filters panel gets them as
 * hand-authored fields (the live / gross board arrangement) and their rules
 * are lifted out into the params here instead of the `filters` JSON.
 */
export const VERDICT_PARAM_FIELDS = ["include_clean", "category", "connection_uuid"] as const;
type VerdictParamField = (typeof VERDICT_PARAM_FIELDS)[number];

const isParamField = (field: string): field is VerdictParamField =>
  (VERDICT_PARAM_FIELDS as readonly string[]).includes(field);

const enumField = (label: string, values: EnumValueOption[]) => ({
  type: "enum",
  kind: "select",
  label,
  operators: ["$eq"],
  values,
});

/**
 * The server's verdict query-config plus the three param fields. `mailboxes`
 * are the viewer's own connections (`connection_uuid` is left out without
 * any); `categories` the category labels. `undefined` while the config loads.
 */
export function withVerdictParamFields(
  config: QueryConfig | undefined,
  { mailboxes, categories }: { mailboxes: EnumValueOption[]; categories: EnumValueOption[] },
): QueryConfig | undefined {
  if (!config) return undefined;
  return {
    ...config,
    filterable: {
      ...config.filterable,
      include_clean: {
        type: "boolean",
        kind: "boolean",
        label: "Include clean",
        operators: ["$eq"],
      },
      category: enumField("Category", categories),
      ...(mailboxes.length > 0 ? { connection_uuid: enumField("My mailbox", mailboxes) } : {}),
    },
  };
}

type VerdictParamValues = Pick<
  MailSecurityMailSecurityListVerdictsParams,
  "include_clean" | "category" | "connection_uuid"
>;

const firstValue = (rule: FilterRule): string =>
  (Array.isArray(rule.value) ? (rule.value[0] ?? "") : rule.value).trim();

/**
 * Split the panel's rules: the param-field rules → `include_clean` /
 * `category` / `connection_uuid` (an empty value is dropped), everything else
 * stays for `rulesToFiltersParam`.
 */
export function splitVerdictRules(rules: readonly FilterRule[]): {
  filterRules: FilterRule[];
  params: VerdictParamValues;
} {
  const filterRules: FilterRule[] = [];
  const params: VerdictParamValues = {};
  for (const rule of rules) {
    if (!isParamField(rule.field)) {
      filterRules.push(rule);
      continue;
    }
    const value = firstValue(rule);
    if (!value) continue;
    if (rule.field === "include_clean") params.include_clean = value === "true";
    else params[rule.field] = value;
  }
  return { filterRules, params };
}
