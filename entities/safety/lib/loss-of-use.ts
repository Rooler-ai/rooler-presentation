import { formatMoney } from "@/shared/lib/format";
import type {
  AppSafetyIncidentFilesSchemasIncidentFilesCheckRead as CheckRead,
  MatterRead,
  RecoveryItemRead,
} from "@/shared/api/generated/models";

/**
 * Loss of use, shared by the claim page's recovery form and the incident
 * file's loss-of-use box. Unit tests import it relatively; feature libs and
 * models deep-import `@/entities/safety/lib/loss-of-use` (never the barrel).
 */

/**
 * Whether the matter card mounts the loss-of-use box: a physical damage claim —
 * "Recovery" (against the other side) or "Your equipment". The box itself
 * decides what to show (`lossOfUseBoxMode`): "isn't in the demand yet" + Add
 * only on a recovery (handoff 33), while an own-equipment claim still shows
 * loss of use it already carries. Driver injury, cargo and liability never do.
 */
export const lossOfUseApplies = (matter: Pick<MatterRead, "kind" | "direction">): boolean =>
  matter.kind === "claim" &&
  (matter.direction === "Recovery" || matter.direction === "Your equipment");

/** The claim's `loss_of_use` recovery items, in the server's order. */
export const lossOfUseItems = (items: RecoveryItemRead[] | null | undefined): RecoveryItemRead[] =>
  (items ?? []).filter((item) => item.kind === "loss_of_use");

/** The sum of the items' server amounts. */
export const lossOfUseTotal = (items: RecoveryItemRead[]): number =>
  items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

const daysText = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

/** "7 days × $85.00 = $595.00" — or the amount alone when days / rate are missing. */
export const lossOfUseItemLine = (item: RecoveryItemRead): string =>
  item.days != null && item.rate != null && item.rate !== ""
    ? `${daysText(item.days)} × ${formatMoney(item.rate)} = ${formatMoney(item.amount)}`
    : formatMoney(item.amount);

/** "$85", "85.50", "1,200" → number (NaN when empty or not a number). */
export const parseRate = (value: string | null | undefined): number => {
  const cleaned = (value ?? "").replace(/[$,\s]/g, "");
  return cleaned === "" ? Number.NaN : Number(cleaned);
};

/** A days value the backend accepts: a whole number 1 to 60. */
export const isValidDays = (value: string): boolean => {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const days = Number(trimmed);
  return days >= 1 && days <= 60;
};

export const LOSS_OF_USE_IDLE_PREVIEW = "Days × rate is added to the demand.";

/** The form's live preview: "7 days × $85.00 = $595.00", or the idle line until both fields are valid. */
export const lossOfUsePreview = (days: string, rate: string): string => {
  const perDay = parseRate(rate);
  if (!isValidDays(days) || !(perDay > 0)) return LOSS_OF_USE_IDLE_PREVIEW;
  const n = Number(days.trim());
  return `${daysText(n)} × ${formatMoney(perDay)} = ${formatMoney(n * perDay)}`;
};

export const LOSS_OF_USE_MISSING_FALLBACK = "Loss of use isn’t in the demand yet.";

/**
 * The file's `loss_of_use` warning line about this matter's claim. The line
 * names its claim (`claim_uuid`, handoff 34); a line without one (an older
 * backend) is used only when it can belong to this matter alone — a Recovery
 * matter that is the file's only one.
 */
export const lossOfUseCheckFor = (
  matter: Pick<MatterRead, "uuid" | "direction">,
  checks: CheckRead[],
  recoveryMatterCount: number,
): CheckRead | null => {
  const warns = checks.filter((check) => check.key === "loss_of_use" && check.level !== "ok");
  const own = warns.find((check) => check.claim_uuid === matter.uuid);
  if (own) return own;
  if (matter.direction !== "Recovery" || recoveryMatterCount !== 1) return null;
  return warns.find((check) => !check.claim_uuid) ?? null;
};

/**
 * The amber line while the claim has no loss of use: the text of the file's
 * check about this claim ("Loss of use isn't in the recovery demand. Trailer
 * 5307 couldn't work from Oct 2 to Oct 9."), else the plain fallback.
 */
export const lossOfUseMissingHint = (
  matter: Pick<MatterRead, "uuid" | "direction">,
  checks: CheckRead[],
  recoveryMatterCount: number,
): string =>
  lossOfUseCheckFor(matter, checks, recoveryMatterCount)?.text || LOSS_OF_USE_MISSING_FALLBACK;
