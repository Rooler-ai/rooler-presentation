/** Raw Stripe subscription statuses — no enum model on the backend, so mirrored here. */
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "unpaid"
  | "paused";

export interface StatusDotConfig {
  label: string;
  dotColor: string;
}

export interface SubscriptionStatusConfig extends StatusDotConfig {
  /** Text-colour token class for the redesigned status pill (Figma 3019:80060). */
  toneClassName: string;
}

const TONE_GREEN = "text-accent-green";
const TONE_ORANGE = "text-accent-orange";
const TONE_RED = "text-accent-red";
const TONE_MUTED = "text-label-secondary";

export const SUBSCRIPTION_STATUS_CONFIG: Record<SubscriptionStatus, SubscriptionStatusConfig> = {
  trialing: { label: "Trial", dotColor: "#2563eb", toneClassName: "text-primary" },
  active: { label: "Active", dotColor: "#059669", toneClassName: TONE_GREEN },
  past_due: { label: "Past due", dotColor: "#d97706", toneClassName: TONE_ORANGE },
  canceled: { label: "Canceled", dotColor: "#64748b", toneClassName: TONE_MUTED },
  incomplete: { label: "Incomplete", dotColor: "#d97706", toneClassName: TONE_ORANGE },
  incomplete_expired: { label: "Expired", dotColor: "#64748b", toneClassName: TONE_MUTED },
  unpaid: { label: "Unpaid", dotColor: "#dc2626", toneClassName: TONE_RED },
  paused: { label: "Paused", dotColor: "#64748b", toneClassName: TONE_MUTED },
};

const FALLBACK_STATUS_CONFIG: SubscriptionStatusConfig = {
  label: "Unknown",
  dotColor: "#64748b",
  toneClassName: TONE_MUTED,
};

export const subscriptionStatusConfig = (status: string): SubscriptionStatusConfig =>
  SUBSCRIPTION_STATUS_CONFIG[status as SubscriptionStatus] ?? FALLBACK_STATUS_CONFIG;

/**
 * Whether the subscription still grants entitlement / is worth managing (vs.
 * showing the plan picker to (re)subscribe). Errs toward "live" for any status
 * not explicitly terminal, since Stripe's status list can grow.
 */
export const isLiveSubscriptionStatus = (status: string): boolean =>
  status !== "canceled" && status !== "incomplete_expired";
