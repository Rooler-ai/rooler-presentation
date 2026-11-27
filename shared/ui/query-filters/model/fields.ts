import { fieldWidget, isRenderableWidget } from "./kind";
import { foldLinkedFields } from "./linked-fields";
import type { QueryConfig } from "./types";

/** A section of the field list — `query-config`'s `group`, or the tail bucket. */
export interface FieldGroup {
  /** Section heading; `null` for fields the backend left ungrouped. */
  heading: string | null;
  fields: string[];
}

/**
 * The fields to offer, in display order.
 *
 * Order comes from `query-config.order` (the backend's own ranking: quick
 * filters first, then the model's declared order, then the rest). Anything
 * `order` omits is appended so a newly added field is never invisible.
 * Widgets we can't render yet are dropped.
 *
 * @param allow — optional caller allowlist (a board that deliberately shows a
 *   subset). Intersected with what the endpoint advertises, and it decides the
 *   order when given, since the caller's list mirrors its columns.
 */
export function orderedFields(config: QueryConfig | undefined, allow?: string[]): string[] {
  const filterable = config?.filterable ?? {};
  const renderable = (field: string) =>
    Boolean(filterable[field]) && isRenderableWidget(fieldWidget(filterable[field]));

  // A linked pair (dispatcher / managing team) is one filter — see `linked-fields`.
  if (allow) return foldLinkedFields(config, allow.filter(renderable));

  const seen = new Set<string>();
  const out: string[] = [];
  for (const field of config?.order ?? []) {
    if (seen.has(field) || !renderable(field)) continue;
    seen.add(field);
    out.push(field);
  }
  for (const field of Object.keys(filterable)) {
    if (seen.has(field) || !renderable(field)) continue;
    seen.add(field);
    out.push(field);
  }
  return foldLinkedFields(config, out);
}

/**
 * Split an ordered field list into `group` sections, each keeping the incoming
 * order. Groups appear in the order their first field does — so the backend's
 * `order` drives the sections too. Ungrouped fields collect into one trailing
 * section (heading `null`), which the UI labels "Other" when it isn't the only
 * one.
 */
export function groupedFields(config: QueryConfig | undefined, fields: string[]): FieldGroup[] {
  const filterable = config?.filterable ?? {};
  const groups: FieldGroup[] = [];
  const byHeading = new Map<string, FieldGroup>();
  const ungrouped: FieldGroup = { heading: null, fields: [] };

  for (const field of fields) {
    const heading = filterable[field]?.group || null;
    if (!heading) {
      ungrouped.fields.push(field);
      continue;
    }
    let group = byHeading.get(heading);
    if (!group) {
      group = { heading, fields: [] };
      byHeading.set(heading, group);
      groups.push(group);
    }
    group.fields.push(field);
  }

  if (ungrouped.fields.length) groups.push(ungrouped);
  return groups;
}

/** A quick filter the BOARD adds on top of the backend's list. */
export interface QuickFilterInclude {
  field: string;
  /** Place it right after this field; appended to the end when absent or not shown. */
  after?: string;
}

/**
 * The fields the toolbar surfaces as standalone controls, per
 * `query-config.quick_filters`, minus anything the board owns by other means
 * (Loads drives `effective_status` from its tabs, so it excludes it), plus any
 * the board adds itself (`include`) — still only fields the endpoint advertises
 * as filterable, so a name the backend does not know renders nothing.
 */
export function quickFilterFields(
  config: QueryConfig | undefined,
  exclude: string[] = [],
  include: QuickFilterInclude[] = [],
): string[] {
  const skip = new Set(exclude);
  const filterable = config?.filterable ?? {};
  const usable = (field: string) =>
    !skip.has(field) &&
    Boolean(filterable[field]) &&
    isRenderableWidget(fieldWidget(filterable[field]));

  const fields = (config?.quick_filters ?? []).filter(usable);
  for (const { field, after } of include) {
    if (fields.includes(field) || !usable(field)) continue;
    const anchor = after ? fields.indexOf(after) : -1;
    if (anchor === -1) fields.push(field);
    else fields.splice(anchor + 1, 0, field);
  }
  return foldLinkedFields(config, fields);
}
