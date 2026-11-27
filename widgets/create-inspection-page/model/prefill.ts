import type { ReadonlyURLSearchParams } from "next/navigation";

import type { InspectionLockedField } from "@/features/inspection";
import type { CreateInspectionFormValues } from "@/shared/schemas";
import { TARGET_COMPANY_PARAM } from "@/shared/tenancy";

/** `?first_driver=` … — the create page's seed params. */
const PARAM_TO_FIELD = {
  first_driver: "first_driver_uuid",
  second_driver: "second_driver_uuid",
  truck: "truck_uuid",
  trailer: "trailer_uuid",
  load: "load_uuid",
} as const satisfies Record<string, keyof CreateInspectionFormValues>;

/** Fields a host may pin — the unit whose page the create was opened from. */
const LOCKABLE: ReadonlyArray<InspectionLockedField> = [
  "first_driver_uuid",
  "second_driver_uuid",
  "truck_uuid",
  "trailer_uuid",
  "load_uuid",
];

export type InspectionPrefill = {
  values: Partial<CreateInspectionFormValues>;
  lockedFields: ReadonlyArray<InspectionLockedField>;
};

/**
 * Read what a host seeded the create page with. A vehicle's Inspections tab
 * links here with its own unit pinned (`?truck=…&lock=truck_uuid`) and the crew
 * it found prefilled but free to change — the same contract the form dialog
 * took as `createDefaults` / `lockedFields` props, moved onto the URL so the
 * page can be linked to rather than opened.
 *
 * Unknown params and unlockable field names are ignored: the URL is user-
 * editable, and a typo should open a blank form, not break one.
 */
export function readInspectionPrefill(params: ReadonlyURLSearchParams): InspectionPrefill {
  const values: Partial<CreateInspectionFormValues> = {};

  for (const [param, field] of Object.entries(PARAM_TO_FIELD)) {
    const value = params.get(param);
    if (value) values[field] = value as never;
  }

  const locked = (params.get("lock") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry): entry is InspectionLockedField =>
      LOCKABLE.includes(entry as InspectionLockedField),
    )
    // Pinning a field the URL never filled in would leave it disabled and empty.
    .filter((field) => Boolean(values[field]));

  return { values, lockedFields: locked };
}

/**
 * Build the link a host uses to open this page with its unit pinned.
 * `companyUuid` — the pinned unit's company — rides as the create-only
 * `?target_company=` hint, so under several selected companies the form opens
 * on that company (its pickers scoped to it) instead of asking for one.
 */
export function buildInspectionPrefillHref(
  base: string,
  values: Partial<CreateInspectionFormValues>,
  lockedFields: ReadonlyArray<InspectionLockedField> = [],
  companyUuid?: string | null,
): string {
  const params = new URLSearchParams();
  if (companyUuid) params.set(TARGET_COMPANY_PARAM, companyUuid);

  for (const [param, field] of Object.entries(PARAM_TO_FIELD)) {
    const value = values[field];
    if (typeof value === "string" && value) params.set(param, value);
  }
  if (lockedFields.length > 0) params.set("lock", lockedFields.join(","));

  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
