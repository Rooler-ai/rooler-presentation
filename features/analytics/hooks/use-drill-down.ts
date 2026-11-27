"use client";

import { useCallback } from "react";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { drillDownQueryConfigs } from "../api/drill-down";
import { arInvoicesByAgingHref, filteredListHref } from "../lib/drill-down";

/** The lists a named analytics row can open, narrowed to that name or number. */
export type DrillDownKind = "truck" | "driver" | "broker" | "dispatcher";

/**
 * How a row's label is matched against the list: one field, or a person's
 * name split into the first- and last-name fields the people lists filter on
 * (`first_name` / `last_name`; they have no single name field).
 */
type DrillDownMatcher =
  { kind: "field"; field: string } | { kind: "person"; first: string; last: string };

interface DrillDownTarget {
  config: (typeof drillDownQueryConfigs)[keyof typeof drillDownQueryConfigs];
  /** The list page, app-relative. */
  path: string;
  /**
   * The ways the label may be matched, in order of preference — the backends
   * spell a field differently per list, and `query-config` is the only
   * authority on which one exists.
   */
  matchers: readonly DrillDownMatcher[];
  /** Operators in order of preference — the first the config advertises is used. */
  ops: readonly string[];
}

const EXACT_THEN_CONTAINS = ["$eq", "$icontains", "$contains", "$ilike"] as const;
/**
 * A person's name comes back from the analytics endpoints as a display string
 * ("OMER SARIBOGA"), not necessarily as the record spells it, so the people
 * lists are asked to contain it rather than equal it.
 */
const CONTAINS_THEN_EXACT = ["$contains", "$icontains", "$ilike", "$eq"] as const;

const PERSON_NAME_MATCHERS: readonly DrillDownMatcher[] = [
  { kind: "person", first: "first_name", last: "last_name" },
  { kind: "person", first: "user.first_name", last: "user.last_name" },
  { kind: "field", field: "full_name" },
  { kind: "field", field: "name" },
];

const TARGETS: Record<DrillDownKind, DrillDownTarget> = {
  truck: {
    config: drillDownQueryConfigs.trucks,
    path: "/fleet/trucks",
    matchers: [
      { kind: "field", field: "truck_number" },
      { kind: "field", field: "number" },
      { kind: "field", field: "unit_number" },
    ],
    ops: EXACT_THEN_CONTAINS,
  },
  driver: {
    config: drillDownQueryConfigs.drivers,
    path: "/hr/drivers",
    matchers: PERSON_NAME_MATCHERS,
    ops: CONTAINS_THEN_EXACT,
  },
  broker: {
    config: drillDownQueryConfigs.brokers,
    path: "/customers/brokers",
    matchers: [
      { kind: "field", field: "name" },
      { kind: "field", field: "company_name" },
    ],
    ops: EXACT_THEN_CONTAINS,
  },
  dispatcher: {
    config: drillDownQueryConfigs.dispatchers,
    path: "/hr/dispatchers",
    matchers: PERSON_NAME_MATCHERS,
    ops: CONTAINS_THEN_EXACT,
  },
};

/** "Carlos Diaz" → first "Carlos", last "Diaz"; a one-word label has no last name. */
const splitPersonName = (label: string): { first: string; last: string } => {
  const [first = "", ...rest] = label.split(/\s+/);
  return { first, last: rest.join(" ") };
};

/**
 * `href(label)` → the entity's list narrowed to that label, or `null` while
 * the list's `query-config` is unknown or doesn't filter on the field — the
 * row then stays plain text rather than linking to an unfiltered list. The
 * analytics rows carry names and numbers, never uuids, so a list narrowed to
 * the name is as far as a click can go until the backend sends ids.
 */
export function useListDrillDown(
  kind: DrillDownKind,
): (label: string | null | undefined) => string | null {
  const target = TARGETS[kind];
  const { data: config } = useQueryConfig(target.config.entity, target.config.fetch);
  const firstOp = (field: string) =>
    target.ops.find((candidate) => supportsFilter(config, field, candidate));

  // The first matcher every field of which the list filters on.
  const match = (() => {
    for (const matcher of target.matchers) {
      if (matcher.kind === "field") {
        const op = firstOp(matcher.field);
        if (op) return { matcher, ops: { [matcher.field]: op } };
      } else {
        const first = firstOp(matcher.first);
        const last = firstOp(matcher.last);
        if (first && last)
          return { matcher, ops: { [matcher.first]: first, [matcher.last]: last } };
      }
    }
    return null;
  })();

  return useCallback(
    (label) => {
      const value = label?.trim();
      if (!value || !match) return null;
      const { matcher, ops } = match;
      if (matcher.kind === "field") {
        return filteredListHref(target.path, [
          { field: matcher.field, op: ops[matcher.field]!, value },
        ]);
      }
      const { first, last } = splitPersonName(value);
      const rules = [{ field: matcher.first, op: ops[matcher.first]!, value: first }];
      if (last) rules.push({ field: matcher.last, op: ops[matcher.last]!, value: last });
      return filteredListHref(target.path, rules);
    },
    [target, match],
  );
}

/**
 * `href(bucketKey)` → the AR invoices list narrowed to one aging bucket by
 * due date, `null` until the list's config says it filters on `due_date`.
 */
export function useArAgingDrillDown(): (bucketKey: string) => string | null {
  const { entity, fetch } = drillDownQueryConfigs.arInvoices;
  const { data: config } = useQueryConfig(entity, fetch);
  const supported =
    supportsFilter(config, "due_date", "$gte") && supportsFilter(config, "due_date", "$lte");

  return useCallback(
    (bucketKey) => (supported ? arInvoicesByAgingHref(bucketKey) : null),
    [supported],
  );
}

/**
 * `href(uuid, label)` → the entity's own page when the row carries its uuid
 * (BAC-514), else the list narrowed to the label (`useListDrillDown`), else
 * `null`. One hook per card, so a row's link is the best the data allows.
 */
export function useEntityDrillDown(
  kind: DrillDownKind,
): (uuid: string | null | undefined, label: string | null | undefined) => string | null {
  const { driverPageHref, truckPageHref, brokerPageHref, dispatcherPageHref } =
    useEntityDetailUrlOpeners();
  const listHref = useListDrillDown(kind);
  const pageHref = {
    driver: driverPageHref,
    truck: truckPageHref,
    broker: brokerPageHref,
    dispatcher: dispatcherPageHref,
  }[kind];

  return useCallback(
    (uuid, label) => (uuid ? pageHref(uuid) : listHref(label)),
    [pageHref, listHref],
  );
}
