/**
 * §36 close-out of a roadside inspection (`docs/guides/fleet/02-truck-inspections-repairs.md`):
 * the values the backend sends as plain strings, typed once with their labels
 * so the detail page, the truck tab and the dialogs agree.
 */

/**
 * Where the close-out stands — derived on every read, never stored. null =
 * no vehicle violations, nothing to close out.
 */
export type CloseOutState =
  "needs_repair" | "ready_to_sign" | "signed" | "awaiting_policy" | "to_send" | "closed_out";

export const CLOSE_OUT_STATE_LABEL: Record<CloseOutState, string> = {
  needs_repair: "Repairs due",
  ready_to_sign: "Ready to sign",
  signed: "Signed",
  awaiting_policy: "Does the state want it back?",
  to_send: "Send to the state",
  closed_out: "Closed out",
};

export const closeOutStateLabel = (state: string | null | undefined): string | null =>
  state ? (CLOSE_OUT_STATE_LABEL[state as CloseOutState] ?? state) : null;

/** Tone of a state's pill: still to do = amber (red once overdue), done = green. */
export const closeOutStateTone = (
  state: string | null | undefined,
  overdue: boolean,
): "bad" | "warn" | "ok" | "muted" => {
  if (!state) return "muted";
  if (state === "closed_out") return "ok";
  if (overdue && (state === "needs_repair" || state === "ready_to_sign")) return "bad";
  return "warn";
};

/** Outline pill colours per tone (design tokens). */
export const CLOSE_OUT_TONE_PILL_CLASS = {
  bad: "border-accent-red text-accent-red",
  warn: "border-accent-orange text-accent-orange",
  ok: "border-accent-green text-accent-green",
  muted: "text-label-secondary",
} as const;

/** Whose violation it is. Driver violations never need a repair and never block signing. */
export type ViolationUnitSlot = "truck" | "trailer" | "driver";

/** "Who fixed it" — the kind plus free text (there is no shop list behind it). */
export type RepairedByKind = "in_house" | "outside_shop" | "driver";

export const REPAIRED_BY_KIND_OPTIONS: readonly { value: RepairedByKind; label: string }[] = [
  { value: "in_house", label: "Our shop" },
  { value: "outside_shop", label: "An outside shop" },
  { value: "driver", label: "The driver" },
];

export const repairedByKindLabel = (kind: string | null | undefined): string | null =>
  kind ? (REPAIRED_BY_KIND_OPTIONS.find((option) => option.value === kind)?.label ?? kind) : null;

/** After signing: does the inspecting state want the signed report back? */
export type StateReturnStatus = "unknown_policy" | "not_requested" | "to_send" | "sent";
export type StateReturnPolicy = "asks" | "does_not_ask";

/** Where a driver-reported defect came from. `pti` reads "pre-trip inspection" (no Samsara DVIR sync yet). */
export const DEFECT_SOURCE_LABEL: Record<string, string> = {
  roadside_inspection: "Roadside inspection",
  pti: "Pre-trip inspection",
  dvir: "Driver vehicle inspection report",
};
