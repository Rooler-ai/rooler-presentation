/**
 * The Recovery demand card's pure rules (FRONTEND-320 #14, Part 3 S4 / S4.1):
 * the chip's colour, the header lines, the item form's checks with the
 * board's sentences, the answer form's checks and the preview. The card shows
 * the backend's own strings (`chip_label`, item `label` / `detail`,
 * `offer.line`, the send `toast`) as given; these only cover what the page
 * says before it posts.
 */
import { isAxiosError } from "axios";

import { parseRate } from "@/entities/safety/lib/loss-of-use";
import type { DemandItemRead, DemandSentRead } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

// ── The chip ──────────────────────────────────────────────────────────────────

/** Text colour of the outline chip, per `chip`. */
export const DEMAND_CHIP_CLASS: Record<string, string> = {
  not_sent: "text-label-secondary",
  sent_waiting: "text-accent-blue",
  update_not_sent: "text-accent-orange",
  offer_in: "text-accent-violet",
  offer_accepted: "text-accent-green",
  partly_paid: "text-accent-orange",
  paid_in_full: "text-accent-green",
  denied: "text-accent-red",
  closed: "text-label-secondary",
};

/** The chip's words when the backend leaves `chip_label` out. */
export const DEMAND_CHIP_LABELS: Record<string, string> = {
  not_sent: "Not sent",
  sent_waiting: "Sent · waiting",
  update_not_sent: "Update not sent",
  offer_in: "Offer in",
  offer_accepted: "Offer accepted",
  partly_paid: "Partly paid",
  paid_in_full: "Paid in full",
  denied: "Denied",
  closed: "Closed",
};

// ── Header lines ──────────────────────────────────────────────────────────────

const shortDate = (value: string | null | undefined): string => {
  if (!value) return "";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};
export { shortDate as demandShortDate };

const CHANNEL_WORDS: Record<string, string> = { email: "by email", mail: "by mail" };

/** "Oct 12, by email · updated Nov 3" — "" before the first demand. */
export const sentLine = (sent: DemandSentRead | null | undefined): string => {
  if (!sent?.date) return "";
  const channel = sent.channel ? (CHANNEL_WORDS[sent.channel] ?? `by ${sent.channel}`) : "";
  const head = [shortDate(sent.date), channel].filter(Boolean).join(", ");
  return sent.updated_date ? `${head} · updated ${shortDate(sent.updated_date)}` : head;
};

/** "Oct 19, call · next follow-up Oct 26". */
export const lastContactLine = (
  at: string | null | undefined,
  kind: string | null | undefined,
  nextFollowUp: string | null | undefined,
): string => {
  const head = [shortDate(at), kind ?? ""].filter(Boolean).join(", ");
  const next = nextFollowUp ? `next follow-up ${shortDate(nextFollowUp)}` : "";
  return [head, next].filter(Boolean).join(" · ");
};

// ── Adding an item ────────────────────────────────────────────────────────────

/** The board's six kinds, in its order (repair comes from the repair task, not here). */
export const DEMAND_ITEM_KINDS = [
  { value: "loss_of_use", label: "Loss of use" },
  { value: "rental", label: "Rental" },
  { value: "towing", label: "Towing" },
  { value: "lost_load", label: "Lost load" },
  { value: "deductible", label: "Deductible" },
  { value: "other", label: "Other" },
] as const;
export type DemandItemKind = (typeof DEMAND_ITEM_KINDS)[number]["value"];

export const DAY_KINDS: readonly string[] = ["loss_of_use", "rental"];

export const LOST_LOAD_OUTCOMES = [
  { value: "cancelled", label: "Cancelled" },
  { value: "outside_carrier", label: "Given to another carrier" },
  { value: "own_truck", label: "Moved to another of our trucks" },
] as const;

export const DEDUCTIBLE_COVERAGES = [
  { value: "physical_damage", label: "Physical damage" },
  { value: "auto_liability", label: "Auto liability" },
  { value: "cargo", label: "Cargo" },
  { value: "other", label: "Other" },
] as const;

export const ITEM_ERRORS = {
  days: "Enter 1 to 60 days.",
  rate: "Enter the rate per day.",
  amount: "Enter an amount above $0.",
  unit: "Choose the truck or trailer.",
  start: "Enter the first day it couldn’t work.",
  lossOfUseTwice: "Loss of use is already in the demand.",
  rentalOverlap:
    "Rental and loss of use can’t cover the same days. Remove the rental first, or claim them for different days.",
  noDeductible: "Nothing was filed with our insurer, so there’s no deductible to recover.",
  coverage: "Choose the coverage the deductible was paid under.",
  load: "Choose the load.",
  outcome:
    "Say what happened to the load: cancelled, moved to another of our trucks, or given to another carrier.",
  bumped:
    "A load moved to another of our own trucks isn’t a loss, unless it bumped another load. Choose the load it bumped.",
  nothingLost: "After the costs avoided and the fee received, nothing was lost on this load.",
  lostOn: "Enter when the load was reassigned.",
  lostLoadProof: "Attach the rate confirmation and the cancellation, TONU or reassignment record.",
} as const;

/** The item form's values (strings as typed). `unit` is "truck:{uuid}" / "trailer:{uuid}". */
export interface DemandItemValues {
  kind: DemandItemKind;
  unit: string;
  startsOn: string;
  days: string;
  rate: string;
  vendor: string;
  amount: string;
  description: string;
  coverageKind: string;
  loadUuid: string;
  outcome: string;
  /** Lost load: when it was cancelled or reassigned (a cancelled load in Rooler has its own date). */
  lostOn: string;
  bumpedLoadUuid: string;
  revenueLost: string;
  extraCost: string;
  avoidedFuel: string;
  avoidedDriverPay: string;
  feeReceived: string;
}

export const emptyItemValues = (kind: DemandItemKind = "loss_of_use"): DemandItemValues => ({
  kind,
  unit: "",
  startsOn: "",
  days: "",
  rate: "",
  vendor: "",
  amount: "",
  description: "",
  coverageKind: "",
  loadUuid: "",
  outcome: "",
  lostOn: "",
  bumpedLoadUuid: "",
  revenueLost: "",
  extraCost: "",
  avoidedFuel: "",
  avoidedDriverPay: "",
  feeReceived: "",
});

const isWholeDays = (value: string): boolean => {
  const t = value.trim();
  if (!/^\d+$/.test(t)) return false;
  const n = Number(t);
  return n >= 1 && n <= 60;
};

const positive = (value: string): boolean => {
  const n = parseRate(value);
  return Number.isFinite(n) && n > 0;
};

const orZero = (value: string): number => {
  const n = parseRate(value);
  return Number.isFinite(n) ? n : 0;
};

/** "2026-10-02" + 7 → "2026-10-09". */
export const addDays = (day: string, days: number): string => {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** Whole days from one ISO day to another (the backend's `ends_on − starts_on`). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** revenue lost + extra cost − fuel and driver pay avoided − the fee received. */
export const lostLoadTotal = (v: DemandItemValues): number =>
  orZero(v.revenueLost) +
  orZero(v.extraCost) -
  orZero(v.avoidedFuel) -
  orZero(v.avoidedDriverPay) -
  orZero(v.feeReceived);

/** "7 days × $85.00 = $595.00" for the day kinds, the amount otherwise; "" until it adds up. */
export const itemPreview = (v: DemandItemValues): string => {
  if (DAY_KINDS.includes(v.kind)) {
    if (!isWholeDays(v.days) || !positive(v.rate)) return "";
    const days = Number(v.days.trim());
    const rate = parseRate(v.rate);
    return `${days} days × ${formatMoney(rate)} = ${formatMoney(days * rate)}`;
  }
  if (v.kind === "lost_load") {
    const total = lostLoadTotal(v);
    return total > 0 ? formatMoney(total) : "";
  }
  return positive(v.amount) ? formatMoney(parseRate(v.amount)) : "";
};

/** The item's amount as the toast says it. */
export const itemAmount = (v: DemandItemValues): number => {
  if (DAY_KINDS.includes(v.kind)) return Number(v.days.trim()) * parseRate(v.rate);
  if (v.kind === "lost_load") return lostLoadTotal(v);
  return parseRate(v.amount);
};

const unitOf = (unit: string): { truck: string | null; trailer: string | null } => {
  const [kind, uuid] = unit.split(":");
  return {
    truck: kind === "truck" ? (uuid ?? null) : null,
    trailer: kind === "trailer" ? (uuid ?? null) : null,
  };
};

const sameUnit = (unit: string, item: DemandItemRead): boolean => {
  const { truck, trailer } = unitOf(unit);
  // An item with no unit (a Part 2 loss of use) counts against every unit.
  if (!item.truck_uuid && !item.trailer_uuid) return true;
  return (
    (truck !== null && item.truck_uuid === truck) ||
    (trailer !== null && item.trailer_uuid === trailer)
  );
};

const overlaps = (aFrom: string, aTo: string, bFrom: string, bTo: string): boolean =>
  aFrom < bTo && bFrom < aTo;

export interface ItemCheckContext {
  /** The demand's live items (minus the one being corrected). */
  items: readonly DemandItemRead[];
  /** Whether the claim was filed with our insurer (`insurance.filed_at`). */
  insurerFiled: boolean;
}

/** The first problem with the item, in the board's words; null when it can be sent. */
export const checkDemandItem = (v: DemandItemValues, ctx: ItemCheckContext): string | null => {
  if (DAY_KINDS.includes(v.kind)) {
    if (!v.unit) return ITEM_ERRORS.unit;
    if (!v.startsOn) return ITEM_ERRORS.start;
    if (!isWholeDays(v.days)) return ITEM_ERRORS.days;
    if (!positive(v.rate)) return ITEM_ERRORS.rate;
    const endsOn = addDays(v.startsOn, Number(v.days.trim()));
    if (
      v.kind === "loss_of_use" &&
      ctx.items.some((i) => i.kind === "loss_of_use" && sameUnit(v.unit, i))
    )
      return ITEM_ERRORS.lossOfUseTwice;
    const other = v.kind === "loss_of_use" ? "rental" : "loss_of_use";
    const clash = ctx.items.some(
      (i) =>
        i.kind === other &&
        sameUnit(v.unit, i) &&
        Boolean(i.starts_on) &&
        overlaps(
          v.startsOn,
          endsOn,
          i.starts_on!.slice(0, 10),
          (i.ends_on ?? addDays(i.starts_on!.slice(0, 10), i.days ?? 1)).slice(0, 10),
        ),
    );
    if (clash) return ITEM_ERRORS.rentalOverlap;
    return null;
  }
  if (v.kind === "lost_load") {
    if (!v.loadUuid) return ITEM_ERRORS.load;
    if (!v.outcome) return ITEM_ERRORS.outcome;
    if (v.outcome === "own_truck" && !v.bumpedLoadUuid) return ITEM_ERRORS.bumped;
    if (v.outcome !== "cancelled" && !v.lostOn) return ITEM_ERRORS.lostOn;
    if (lostLoadTotal(v) <= 0) return ITEM_ERRORS.nothingLost;
    return null;
  }
  if (v.kind === "deductible") {
    if (!ctx.insurerFiled) return ITEM_ERRORS.noDeductible;
    if (!v.coverageKind) return ITEM_ERRORS.coverage;
  }
  if (!positive(v.amount)) return ITEM_ERRORS.amount;
  return null;
};

const money = (value: string): string | null => {
  const n = parseRate(value);
  return Number.isFinite(n) ? String(n) : null;
};

/** The POST / PATCH body for a checked item. */
export const demandItemBody = (v: DemandItemValues) => {
  if (DAY_KINDS.includes(v.kind)) {
    const { truck, trailer } = unitOf(v.unit);
    return {
      kind: v.kind,
      truck_uuid: truck,
      trailer_uuid: trailer,
      starts_on: v.startsOn,
      days: Number(v.days.trim()),
      rate_per_day: money(v.rate),
      ...(v.kind === "rental" ? { vendor_name: v.vendor.trim() || null } : {}),
    };
  }
  if (v.kind === "lost_load") {
    return {
      kind: v.kind,
      load_uuid: v.loadUuid,
      lost_load_outcome: v.outcome as "cancelled" | "outside_carrier" | "own_truck",
      bumped_load_uuid: v.outcome === "own_truck" ? v.bumpedLoadUuid : null,
      lost_on: v.lostOn || null,
      revenue_lost: money(v.revenueLost),
      extra_cost: money(v.extraCost),
      avoided_fuel: money(v.avoidedFuel),
      avoided_driver_pay: money(v.avoidedDriverPay),
      fee_received: money(v.feeReceived),
    };
  }
  return {
    kind: v.kind,
    amount: money(v.amount),
    description: v.description.trim() || null,
    ...(v.kind === "deductible" ? { coverage_kind: v.coverageKind } : {}),
  };
};

/** Whether the form can correct this item (a repair comes from the repair task's own form). */
export const canCorrectItem = (item: DemandItemRead): boolean =>
  DEMAND_ITEM_KINDS.some((k) => k.value === item.kind);

/** An item's form values, for correcting it. */
export const itemToValues = (item: DemandItemRead): DemandItemValues => {
  const base = emptyItemValues(
    (DEMAND_ITEM_KINDS.some((k) => k.value === item.kind) ? item.kind : "other") as DemandItemKind,
  );
  const str = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    ...base,
    unit: item.trailer_uuid
      ? `trailer:${item.trailer_uuid}`
      : item.truck_uuid
        ? `truck:${item.truck_uuid}`
        : "",
    startsOn: item.starts_on?.slice(0, 10) ?? "",
    days:
      item.starts_on && item.ends_on
        ? String(daysBetween(item.starts_on.slice(0, 10), item.ends_on.slice(0, 10)))
        : str(item.days),
    rate: str(item.rate),
    vendor: item.vendor_name ?? "",
    amount: str(item.amount),
    description: item.description ?? "",
    coverageKind: item.coverage_kind ?? "",
    loadUuid: item.load_uuid ?? "",
    outcome: item.lost_load_outcome ?? "",
    bumpedLoadUuid: typeof item.bumped_load_uuid === "string" ? item.bumped_load_uuid : "",
    lostOn: item.kind === "lost_load" ? (item.starts_on?.slice(0, 10) ?? "") : "",
    revenueLost: str(item.revenue_lost),
    extraCost: str(item.extra_cost),
    avoidedFuel: str(item.avoided_fuel),
    avoidedDriverPay: str(item.avoided_driver_pay),
    feeReceived: str(item.fee_received),
  };
};

// ── Their answer ──────────────────────────────────────────────────────────────

export const ANSWER_KINDS = [
  { value: "payment", label: "Payment" },
  { value: "offer", label: "Offer" },
  { value: "denial", label: "Denial" },
  { value: "documents_requested", label: "Asked for documents" },
] as const;
export type AnswerKind = (typeof ANSWER_KINDS)[number]["value"];

export const ANSWER_LABELS: Record<string, string> = Object.fromEntries(
  ANSWER_KINDS.map((k) => [k.value, k.label]),
);

/** The first problem with an answer; null when it can be recorded. */
export const checkAnswer = (
  kind: AnswerKind | "",
  amount: string,
  stillOwed: number | null | undefined,
): string | null => {
  if (!kind) return "Choose what they answered.";
  if (kind !== "payment" && kind !== "offer") return null;
  if (!positive(amount)) return ITEM_ERRORS.amount;
  if (kind === "payment" && stillOwed != null && parseRate(amount) > stillOwed + 0.004)
    return `It’s more than the ${formatMoney(stillOwed)} still owed.`;
  return null;
};

// ── Errors ────────────────────────────────────────────────────────────────────

/**
 * The backend's sentence for a refused write the form should show in place
 * (a 422, or a 409 such as the overlap whose `detail` is `{message, …}`);
 * null for anything else (that's a toast).
 */
export const demandInlineError = (error: unknown): string | null => {
  if (!isAxiosError(error)) return null;
  const status = error.response?.status;
  if (status !== 422 && status !== 409) return null;
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object" && !Array.isArray(detail)) {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  if (Array.isArray(detail)) {
    const first = detail[0] as { msg?: unknown } | undefined;
    if (typeof first?.msg === "string") return first.msg;
  }
  return null;
};
