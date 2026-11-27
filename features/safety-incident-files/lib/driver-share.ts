// The deep path keeps this unit-testable: the barrel drags hooks into the graph.
import { COMPANY_FAULT_LABELS } from "@/entities/safety/model/fault";
import type { CoverageShareRead, DriverShareRead } from "@/shared/api/generated/models";
import { capitalize, formatMoney } from "@/shared/lib/format";

/** What a row shows when the backend has no value for it (e.g. fault not decided). */
const NONE = "—";

/** A decimal-string / number amount is $0 (the server's pattern allows "0", "0.00", "-0.00"…). */
export const isZeroAmount = (value: string | number | null | undefined): boolean => {
  if (value === null || value === undefined || value === "") return true;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed === 0;
};

/**
 * "Not charged: not at fault" (handoff 12 §6): shown instead of a bare $0 row
 * when a coverage's `share` is 0 because the file isn't at fault or shared.
 * Null when the fault itself would explain a real charge (at fault / shared —
 * a $0 share there just means no cost yet, so the card shows the amount).
 * Any other fault value reads the server's own text for the coverage (its
 * `note`) when it sends one, else a bare "Not charged".
 */
export const driverShareNotChargedLine = (
  companyFault: string,
  serverNote?: string | null,
): string | null => {
  switch (companyFault) {
    case "at_fault":
    case "shared":
      return null;
    case "not_at_fault":
      return "Not charged: not at fault";
    case "undetermined":
      return "Not charged: fault isn’t decided yet";
    default:
      return serverNote?.trim() || "Not charged";
  }
};

/** A coverage's heading: the server's `coverage_label` with its first letter capitalised. */
export const driverShareCoverageHeading = (label: string): string => {
  const text = label.trim();
  return text ? capitalize(text) : text;
};

/** `company_fault` → its words ("At fault", "Shared"…); the raw value when unknown. */
export const driverShareFaultLabel = (companyFault: string): string =>
  COMPANY_FAULT_LABELS[companyFault] ?? companyFault;

/**
 * The card's subtitle (handoff 34 §13): the backend's ready `subtitle` ("At
 * fault · Company driver · paid per mile"), else its `fault_label` and
 * `contract_type_label` joined. Null when there's nothing to say.
 */
export const driverShareSubtitle = (
  data: Pick<DriverShareRead, "subtitle" | "fault_label" | "contract_type_label" | "company_fault">,
): string | null => {
  const ready = data.subtitle?.trim();
  if (ready) return ready;
  const parts = [
    data.fault_label?.trim() || driverShareFaultLabel(data.company_fault),
    data.contract_type_label?.trim(),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** A percent row ("Driver’s share", "At fault"): "—" while the backend sends null (fault not decided). */
export const driverSharePercent = (value: number | null | undefined): string =>
  value === null || value === undefined ? NONE : `${value}%`;

/**
 * Money in above money out — the claim page's words for a negative cost
 * (its charge form and Fault and coverage), so both screens read alike.
 */
export const NEGATIVE_COST_NOTE = "Money in is more than money out";

/** What "Owes" says when the cost is negative and so nothing is owed (as on the claim page). */
export const NEGATIVE_COST_OWES = "None: money in is more than money out";

const amountOf = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** An amount with a real minus sign ("−$2,000.00"); "—" when unknown. */
export const formatSignedMoney = (value: string | number | null | undefined): string => {
  const n = amountOf(value);
  if (n === null) return NONE;
  return n < 0 ? `−${formatMoney(Math.abs(n))}` : formatMoney(n);
};

/**
 * The "Our cost so far" row: `company_cost` (paid out minus received over the
 * file's claims of this coverage). A negative cost is flagged — `warn` and the
 * claim page's note — never shown as a plain number.
 */
export const driverShareCost = (
  companyCost: string | number | null | undefined,
): { text: string; warn: boolean; note: string | null } => {
  const n = amountOf(companyCost);
  if (n !== null && n < 0) {
    return { text: formatSignedMoney(n), warn: true, note: NEGATIVE_COST_NOTE };
  }
  return { text: formatSignedMoney(companyCost), warn: false, note: null };
};

/**
 * The "Most you can charge" row, in the claim page's words: our cost up to the
 * cap (handoff 12 §5 — the deductible, or a fixed amount), never below $0.
 * The backend's `cap` is the ceiling alone, so a negative cost still reads
 * $0.00 here, as the claim's charge form does. The caption names the rule.
 */
export const driverShareLimit = (
  coverage: Pick<CoverageShareRead, "company_cost" | "cap" | "cap_kind">,
): { text: string; caption: string } => {
  const cap = amountOf(coverage.cap);
  const cost = amountOf(coverage.company_cost);
  const limit = cap === null ? null : Math.max(0, cost === null ? cap : Math.min(cost, cap));
  const caption =
    coverage.cap_kind === "fixed"
      ? `Our cost up to the fixed ${formatMoney(coverage.cap)} cap`
      : coverage.cap_kind === "deductible"
        ? `Our cost up to the ${formatMoney(coverage.cap)} deductible`
        : coverage.cap_kind;
  return { text: limit === null ? NONE : formatMoney(limit), caption };
};

/**
 * The "Owes" row: "—" while `share` is null (fault not decided — the
 * coverage's note says so), the not-charged line for a $0 share the fault
 * explains, "None: money in is more than money out" for a $0 share on a
 * negative cost, else the amount.
 */
export const driverShareOwes = (
  coverage: Pick<CoverageShareRead, "share" | "note"> &
    Partial<Pick<CoverageShareRead, "company_cost">>,
  companyFault: string,
): string => {
  if (coverage.share === null || coverage.share === undefined || coverage.share === "") return NONE;
  if (isZeroAmount(coverage.share)) {
    const notCharged = driverShareNotChargedLine(companyFault, coverage.note);
    if (notCharged) return notCharged;
    const cost = amountOf(coverage.company_cost);
    if (cost !== null && cost < 0) return NEGATIVE_COST_OWES;
    return formatMoney(coverage.share);
  }
  return formatMoney(coverage.share);
};
