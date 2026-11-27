import type { SafetyChangedEvent } from "@/shared/realtime/types";

/**
 * Driver coaching signals on `safety:company-{id}` (handoff 10 "Realtime"):
 * `area: "drivers"`, `entity: "driver"`, `uuid` = the driver. Each one refreshes
 * everything under `safetyKeys.events(cid)` — the driver's events list and
 * summary, discipline, notices, training history and the coaching & lessons queue. The pay decision kinds
 * (handoff safety 11) ride here too: a charge step's decision status shows on
 * the driver's Discipline card, outside the Safety layout.
 */
export const SAFETY_COACHING_KINDS: ReadonlySet<string> = new Set([
  "training.assigned",
  "training.completed",
  "training.excused",
  "training.overdue",
  // Handoff 15: a failed quiz → one more try, or the coach takes it over.
  "training.retry_needed",
  "discipline.step_recorded",
  "discipline.step_released",
  "discipline.step_voided",
  "driver_notice.sent",
  "driver_notice.acknowledged",
  "pay_decision.proposed",
  "pay_decision.decided",
  "pay_decision.reopened",
  "pay_decision.reversed",
  "pay_decision.superseded",
]);

export const isSafetyCoachingSignal = (event: Pick<SafetyChangedEvent, "area" | "kind">) =>
  event.area === "drivers" && SAFETY_COACHING_KINDS.has(event.kind);
