import type {
  AIReviewRead,
  AppHrHiringSchemasScreeningCheckRead,
  OrderRequestReason,
  ScreeningBoardRead,
} from "@/shared/api/generated/models";

/**
 * Pure mapping of the Screening step's board (`GET /hr/hiring-cases/{uuid}/screening`,
 * docs/guides/hr/06-screening-checks.md) onto what its cards draw. The review's
 * `blockers`, `deductions` and `facts` are untyped dicts in the spec — the
 * readers below take the shapes `app/hr/hiring/services/hiring_rules.py` and
 * `screening_ai.py` write, and drop anything else.
 */

export type ScreeningCheck = AppHrHiringSchemasScreeningCheckRead;

/** A board action (`CheckRead.actions`) — what the server lets this viewer do on a card. */
export type ScreeningAction =
  | "order"
  | "record_result"
  | "remind"
  | "refresh"
  | "ai_review"
  | "decide"
  | "fail"
  | "override"
  | "undo";

export const hasAction = (check: ScreeningCheck, action: ScreeningAction) =>
  (check.actions ?? []).includes(action);

/** Done for the progress strip: the step finishes once every check is passed or overridden. */
const DONE_STATUSES = new Set(["passed", "overridden"]);
export const isCheckDone = (status: string) => DONE_STATUSES.has(status);

/** Still out with the driver or the vendor — the clock glyph. */
const WAITING_STATUSES = new Set(["waiting_driver", "ordered", "waiting_vendor", "received"]);

export type CheckGlyph = "check" | "clock" | "none";

export const checkGlyph = (status: string): CheckGlyph =>
  isCheckDone(status) ? "check" : WAITING_STATUSES.has(status) ? "clock" : "none";

/** The status pill's colour; its text is the server's `status_label`. */
export const checkStatusTone = (status: string): string => {
  switch (status) {
    case "passed":
    case "overridden":
      return "text-accent-green";
    case "failed":
    case "error":
    case "stale":
    case "wrong_person":
      return "text-accent-red";
    case "waiting_driver":
    case "needs_review":
    case "reviewed":
      return "text-accent-orange";
    case "ordered":
    case "waiting_vendor":
    case "received":
      return "text-primary";
    default:
      return "text-label-secondary";
  }
};

/** A blocker the review checked (`hiring_rules._blocker`). */
export interface ReviewBlocker {
  code: string;
  label: string;
  pass: boolean;
  detail: string | null;
}

const asString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

export const reviewBlockers = (review: AIReviewRead): ReviewBlocker[] =>
  (review.blockers ?? []).flatMap((item) => {
    const label = asString(item.label);
    if (!label) return [];
    return [
      {
        code: asString(item.code) ?? label,
        label,
        pass: item.pass === true,
        detail: asString(item.detail),
      },
    ];
  });

/** Points the score lost (`{points: -8, label}`), worst first. */
export interface ReviewDeduction {
  points: number;
  label: string;
}

export const reviewDeductions = (review: AIReviewRead): ReviewDeduction[] =>
  (review.deductions ?? [])
    .flatMap((item) => {
      const label = asString(item.label);
      return label && typeof item.points === "number" ? [{ points: item.points, label }] : [];
    })
    .sort((a, b) => a.points - b.points);

/**
 * "From the report": the short facts the AI read off it (`facts.ai.explanation.facts`).
 * Empty when the facts are hidden (`facts` is null) or the AI wrote none.
 */
export const reviewFactLines = (review: AIReviewRead): string[] => {
  const ai = review.facts?.ai;
  const explanation =
    ai && typeof ai === "object" ? (ai as Record<string, unknown>).explanation : null;
  const facts =
    explanation && typeof explanation === "object"
      ? (explanation as Record<string, unknown>).facts
      : null;
  return Array.isArray(facts) ? facts.flatMap((fact) => asString(fact) ?? []) : [];
};

/**
 * The pass mark a score is held against — the case's hiring settings, carried
 * on `hiring_score_detail.pass_mark` (written with the hiring score after
 * every review). Null before the first review.
 */
export const passMarkOf = (board: ScreeningBoardRead): number | null => {
  const mark = board.hiring_score_detail?.pass_mark;
  return typeof mark === "number" ? mark : null;
};

/** The review's pill: blocked, or passes / below the pass mark with the numbers when scored. */
export const verdictBadge = (
  review: AIReviewRead,
  passMark: number | null,
): { label: string; tone: string } => {
  const score = review.score ?? null;
  const numbers = (sign: string) =>
    score !== null && passMark !== null ? ` · ${score} ${sign} ${passMark}` : "";
  switch (review.verdict) {
    case "passes":
      return { label: `Passes${numbers("≥")}`, tone: "text-accent-green" };
    case "below_pass_mark":
      return { label: `Below pass mark${numbers("<")}`, tone: "text-accent-red" };
    default:
      return { label: "Blocked", tone: "text-accent-red" };
  }
};

/** The short name a re-order button uses — "Re-run MVR", "Request the correct PSP". */
const SHORT_NAME: Record<string, string> = {
  mvr: "MVR",
  cdlis: "CDLIS",
  psp: "PSP",
  clearinghouse_full: "Clearinghouse query",
  clearinghouse_limited: "Clearinghouse query",
  background: "background check",
};

/** Requested and not back yet: a second order is refused ("already requested"). */
const OPEN_ORDER_STATUSES = new Set(["ordered", "waiting_vendor", "waiting_driver", "received"]);

/**
 * Where a check is actually ordered — no screening vendor is connected yet
 * (BAC-456), so the `order` action only records that someone requested it
 * outside Rooler, and the hint says where.
 */
const ORDER_WHERE: Record<string, string> = {
  psp: "Order it on psp.fmcsa.dot.gov, then record the result here.",
  clearinghouse_full: "Run it in the FMCSA Clearinghouse, then record the result here.",
  clearinghouse_limited: "Run it in the FMCSA Clearinghouse, then record the result here.",
};
const ORDER_WHERE_DEFAULT = "Order it from your screening provider, then record the result here.";

/**
 * What the `order` action means on this card, or null when it should not be
 * offered: "Mark … as requested" on a check nobody requested (nothing is ordered
 * from Rooler — `hint` says where to order it); "Request the correct …" on a
 * report about someone else (`wrong_person`); "Re-run …" on an outdated, failed
 * to run or blocked one. A check already out, or one whose review stands,
 * offers no order — the server would refuse the first, and the second is
 * decided, not re-pulled.
 */
export const orderActionOf = (
  check: ScreeningCheck,
): { label: string; reason: OrderRequestReason; hint: string } | null => {
  if (!hasAction(check, "order") || OPEN_ORDER_STATUSES.has(check.status)) return null;
  const name = SHORT_NAME[check.check_type] ?? check.label;
  const hint = ORDER_WHERE[check.check_type] ?? ORDER_WHERE_DEFAULT;
  if (check.status === "not_ordered" || !check.uuid) {
    return { label: `Mark ${name} as requested`, reason: null, hint };
  }
  if (check.status === "wrong_person") {
    return { label: `Request the correct ${name}`, reason: "wrong_person", hint };
  }
  if (
    check.status === "stale" ||
    check.status === "error" ||
    (check.status === "needs_review" && check.latest_review?.verdict === "blocked")
  ) {
    return { label: `Re-run ${name}`, reason: "rerun", hint };
  }
  return null;
};

/** Consumer reports: a fail on one starts an FCRA adverse action draft. */
export const CONSUMER_REPORT_TYPES = new Set(["mvr", "cdlis", "psp", "background"]);
