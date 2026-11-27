/**
 * Labels of the truck's cab select — one source for the Specifications card
 * (read) and its edit-mode form. The vehicle type's values and labels are
 * shared with the load page: `@/shared/lib/vehicle-type`.
 */

/** The cab half of "Tractor, sleeper" (`cab_type` on the truck). */
export const CAB_TYPE_LABELS: Record<string, string> = { sleeper: "Sleeper", day_cab: "Day cab" };

/** A known value's label, the raw value for one this build has no label for, `null` when unset. */
export const specLabel = (
  labels: Record<string, string>,
  value: string | null | undefined,
): string | null => (value ? (labels[value] ?? value) : null);

export const toSelectOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
