import type { OffboardingReasonCreate, OffboardingReasonRead } from "./types";

export interface ReasonFormValues {
  name: string;
  separation_kind: string;
  /** `eligible`, `review` or empty: the read's true / false / null. */
  rehire: string;
}

export function reasonToFormValues(reason: OffboardingReasonRead | null): ReasonFormValues {
  const eligible = reason?.rehire_eligible;
  return {
    name: reason?.name ?? "",
    separation_kind: reason?.separation_kind ?? "",
    rehire: eligible === true ? "eligible" : eligible === false ? "review" : "",
  };
}

export function reasonFormToPayload(values: ReasonFormValues): OffboardingReasonCreate {
  return {
    name: values.name.trim(),
    separation_kind: (values.separation_kind || null) as OffboardingReasonCreate["separation_kind"],
    rehire_eligible:
      values.rehire === "eligible" ? true : values.rehire === "review" ? false : null,
  };
}
