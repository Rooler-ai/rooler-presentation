/**
 * `GET /user-messages/variables/available` is typed as a bare
 * `{ [key: string]: unknown }` — the backend documents four keys but the spec
 * declares none of them, so every one is parsed defensively and independently.
 *
 * The rule throughout: a key we cannot read becomes empty, never a guess. The
 * variable whitelist is enforced server-side, so offering a variable that is
 * not really allowed would produce a 400 at save time — an empty picker is a
 * far better failure than a wrong one.
 */

export interface TemplateVariableGroup {
  /** Category name from the payload ("Load", "Driver", …); "Other" when ungrouped. */
  label: string;
  /** Bare variable names — `{{` / `}}` are added when one is inserted. */
  variables: string[];
}

export interface TemplateFilter {
  name: string;
  description: string | null;
}

export interface TemplateVariablesCatalog {
  groups: TemplateVariableGroup[];
  filters: TemplateFilter[];
  /** True when nothing usable could be read — the editor hides its picker. */
  isEmpty: boolean;
}

const UNGROUPED_LABEL = "Other";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Strings only, trimmed, blanks dropped, order preserved, duplicates removed. */
const toNameList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const name = item.trim();
    if (name && !seen.has(name)) seen.add(name);
  }
  return [...seen];
};

/**
 * `categories` is documented as category → variable names. When it is missing
 * or unreadable we fall back to the flat `variables` list under one heading,
 * so the picker still works on a payload that only carries the whitelist.
 */
const toGroups = (categories: unknown, flat: string[]): TemplateVariableGroup[] => {
  const groups: TemplateVariableGroup[] = [];

  if (isRecord(categories)) {
    for (const [label, raw] of Object.entries(categories)) {
      const variables = toNameList(raw);
      if (variables.length) groups.push({ label: label.trim() || UNGROUPED_LABEL, variables });
    }
  }

  if (!groups.length) {
    return flat.length ? [{ label: UNGROUPED_LABEL, variables: flat }] : [];
  }

  // Anything in the whitelist that no category claimed still has to be
  // offerable — the server accepts it, so dropping it would be our bug.
  const grouped = new Set(groups.flatMap((group) => group.variables));
  const orphans = flat.filter((name) => !grouped.has(name));
  if (orphans.length) groups.push({ label: UNGROUPED_LABEL, variables: orphans });

  return groups;
};

/**
 * `filters` is documented as "filters with descriptions" but arrives either as
 * a name → description map or a plain list of names, so both are accepted.
 */
const toFilters = (value: unknown): TemplateFilter[] => {
  if (Array.isArray(value)) {
    return toNameList(value).map((name) => ({ name, description: null }));
  }
  if (isRecord(value)) {
    return Object.entries(value)
      .filter(([name]) => name.trim())
      .map(([name, description]) => ({
        name: name.trim(),
        description: typeof description === "string" && description.trim() ? description : null,
      }));
  }
  return [];
};

export const parseTemplateVariables = (payload: unknown): TemplateVariablesCatalog => {
  const source = isRecord(payload) ? payload : {};
  const groups = toGroups(source.categories, toNameList(source.variables));
  const filters = toFilters(source.filters);

  return { groups, filters, isEmpty: groups.length === 0 && filters.length === 0 };
};

/**
 * Insert `{{name}}` into `content` at the caret, replacing any selection.
 * Returns the new text plus where the caret should land after it, so the
 * editor can keep typing where the variable ended rather than jumping.
 */
export const insertVariable = (
  content: string,
  name: string,
  selectionStart: number,
  selectionEnd: number,
): { content: string; caret: number } => {
  const token = `{{${name}}}`;
  const start = Math.max(0, Math.min(selectionStart, content.length));
  const end = Math.max(start, Math.min(selectionEnd, content.length));

  return {
    content: `${content.slice(0, start)}${token}${content.slice(end)}`,
    caret: start + token.length,
  };
};
