import type {
  AppSafetyInspectionsSchemasRecordsAttentionItem as AttentionItem,
  AttentionAction,
  ConfirmResult,
  ScorePreview,
} from "@/shared/api/generated/models";
import { formatMoney, capitalize } from "@/shared/lib/format";

import { formatBoardDay, formatClock } from "./dates";
import { levelNumber, linkMethodLabel, matchMethodLabel } from "./row-cells";
import type { BoardText } from "./tone";

export type AttentionKind =
  | "driver_unknown"
  | "fmcsa_only_with_violations"
  | "not_ours"
  | "certify_due"
  // Part 3 S1/S1.8 (handoff 12 §5): a pay decision past due, or a clean bonus
  // paid before FMCSA's own record showed violations. Both clear on their own
  // once they no longer apply — no buttons of their own.
  | "pay_decision"
  | "bonus_conflict";

/**
 * The buttons a card can carry. The five match actions belong to a
 * `driver_unknown` card (BAC-508): link a candidate, link anyone else, text a
 * driver, record their answer, dismiss.
 */
export type AttentionActionName =
  | "link_driver"
  | "link_other"
  | "ask_driver"
  | "record_answer"
  | "dismiss"
  | "confirm"
  | "see_fmcsa"
  | "open_dataqs_draft"
  | "mark_ours"
  | "open_repairs";

const MATCH_ACTIONS: ReadonlySet<AttentionActionName> = new Set<AttentionActionName>([
  "link_driver",
  "link_other",
  "ask_driver",
  "record_answer",
  "dismiss",
]);

const ACTION_NAMES: readonly AttentionActionName[] = [
  ...MATCH_ACTIONS,
  "confirm",
  "see_fmcsa",
  "open_dataqs_draft",
  "mark_ours",
  "open_repairs",
];

/** Does this action act on the card's match (its id is the match uuid)? */
export const isMatchAction = (action: AttentionActionName): boolean => MATCH_ACTIONS.has(action);

/** One card button, resolved to the id its generated call takes. */
export interface ParsedAttentionAction {
  action: AttentionActionName;
  /** The match uuid for the match actions; the inspection uuid for every other action. */
  id: string;
  /** `link_driver`: the candidate (required); `ask_driver`: whom to text when the backend named one. */
  driver: { uuid: string; fullName: string } | null;
}

const MATCH_PATH = /\/inspection-matches\/([^/?#]+)\/(?:resolve|ask-driver|answer|dismiss)\b/;
const INSPECTION_PATH =
  /\/inspections\/([^/?#]+)\/(?:confirm|fmcsa|not-ours-dispute|mark-ours|close-out)\b/;

/**
 * `actions[]` → what each button calls. The card gives full API paths; the
 * board calls the matching generated function, so the id is read off the path
 * (the match uuid exists nowhere else). Unknown actions, unreadable paths and
 * a `link_driver` without its driver are dropped.
 */
export const parseAttentionAction = (action: AttentionAction): ParsedAttentionAction | null => {
  const name = action.action as AttentionActionName;
  if (!ACTION_NAMES.includes(name)) return null;

  if (MATCH_ACTIONS.has(name)) {
    const match = MATCH_PATH.exec(action.path);
    const driver = action.driver;
    if (!match?.[1]) return null;
    if (name === "link_driver" && !driver?.uuid) return null;
    return {
      action: name,
      id: decodeURIComponent(match[1]),
      driver: driver?.uuid
        ? { uuid: driver.uuid, fullName: driver.full_name?.trim() || "this driver" }
        : null,
    };
  }

  const match = INSPECTION_PATH.exec(action.path);
  if (!match?.[1]) return null;
  return { action: name, id: decodeURIComponent(match[1]), driver: null };
};

type Params = Record<string, unknown>;

/** The card's own page — the title links there; what can be done is the backend's `actions[]`. */
export const attentionHref = (item: AttentionItem): string =>
  `/safety/inspection/${item.inspection.uuid}`;

const str = (params: Params, key: string): string | null => {
  const value = params[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
};

const num = (params: Params, key: string): number | null => {
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const params = (item: AttentionItem): Params => item.reason?.params ?? {};

/** "Gallup, NM" — the place a card's title names. */
const place = (p: Params): string =>
  [str(p, "location"), str(p, "state")].filter(Boolean).join(", ") || "Unknown place";

/** "Oct 7, 11:40 AM" from the reason's date and time. */
const when = (p: Params, now: Date): string =>
  [formatBoardDay(str(p, "inspection_date"), now), formatClock(str(p, "inspection_time"))]
    .filter(Boolean)
    .join(", ");

const levelText = (p: Params): string | null => {
  const n = levelNumber(str(p, "level"));
  return n ? `Level ${n}` : null;
};

interface ReasonUnit {
  unit_kind?: string;
  unit_number?: string | null;
  match_method?: string;
}

/** "truck 231 and trailer 5311 matched by VIN" from `units[]`; matched units only. */
export const unitsPhrase = (p: Params): string | null => {
  const raw = Array.isArray(p.units) ? (p.units as ReasonUnit[]) : [];
  const matched = raw.filter((u) => u && u.match_method && u.match_method !== "none");
  if (matched.length === 0) return null;
  const name = (u: ReasonUnit) =>
    `${u.unit_kind === "trailer" ? "trailer" : u.unit_kind === "truck" ? "truck" : "unit"}${
      u.unit_number ? ` ${u.unit_number}` : ""
    }`;
  const methods = new Set(matched.map((u) => u.match_method));
  if (methods.size === 1) {
    const how = matchMethodLabel(matched[0]?.match_method);
    return `${matched.map(name).join(" and ")}${how ? ` matched by ${how}` : ""}`;
  }
  return matched
    .map((u) => {
      const how = matchMethodLabel(u.match_method);
      return `${name(u)}${how ? ` by ${how}` : ""}`;
    })
    .join(" and ");
};

/** A card's title (design §3). */
export const attentionTitle = (item: AttentionItem, now: Date = new Date()): string => {
  const p = params(item);
  switch (item.kind as AttentionKind) {
    case "driver_unknown":
      return `Which driver was inspected at ${str(p, "location") ?? place(p)}?`;
    case "fmcsa_only_with_violations":
      return `${place(p)}: on FMCSA, but nobody turned in the report`;
    case "not_ours":
      // The carrier's own name has no endpoint here (G13).
      return `${place(p)}: charged to you, but not our truck`;
    case "certify_due": {
      const by = formatBoardDay(str(p, "certify_by"), now);
      return by ? `${place(p)}: fix and sign by ${by}` : `${place(p)}: fix and sign`;
    }
    case "pay_decision": {
      const due = formatBoardDay(str(p, "due_on"), now);
      return due ? `Pay decision overdue since ${due}.` : "Pay decision overdue.";
    }
    case "bonus_conflict": {
      const violations = num(p, "violations");
      return violations !== null
        ? `Paid as clean, but FMCSA shows ${plural(violations, "violation", "violations")}.`
        : "Paid as clean, but FMCSA shows violations.";
    }
    default:
      return place(p);
  }
};

/** A card's status pill. */
export const attentionPill = (item: AttentionItem): BoardText => {
  const p = params(item);
  switch (item.kind as AttentionKind) {
    case "driver_unknown":
      // Once a driver was texted the card waits on them (`match.status` asked → open again on an answer).
      return item.match?.status === "asked"
        ? { text: "Waiting on the driver", tone: "info" }
        : { text: "Needs a person", tone: "attention" };
    case "fmcsa_only_with_violations": {
      const overdue = num(p, "overdue_days");
      if (overdue !== null && overdue > 0) {
        return { text: `Sign-off overdue ${plural(overdue, "day", "days")}`, tone: "danger" };
      }
      const left = num(p, "days_left");
      return left === null
        ? { text: "Sign-off due", tone: "warning" }
        : { text: `${plural(left, "day", "days")} left`, tone: "warning" };
    }
    case "not_ours": {
      const points = num(p, "points");
      return { text: points === null ? "Not ours" : `${points} points`, tone: "danger" };
    }
    case "certify_due": {
      const fixed = num(p, "fixed") ?? 0;
      const total = num(p, "total") ?? 0;
      const overdue = num(p, "overdue_days");
      if (overdue !== null && overdue > 0) {
        return {
          text: `${fixed} of ${total} fixed · overdue ${plural(overdue, "day", "days")}`,
          tone: "danger",
        };
      }
      const left = num(p, "days_left");
      return {
        text: `${fixed} of ${total} fixed${left === null ? "" : ` · ${plural(left, "day", "days")} left`}`,
        tone: "warning",
      };
    }
    case "pay_decision": {
      const count = num(p, "count") ?? 1;
      return { text: plural(count, "decision", "decisions"), tone: "danger" };
    }
    case "bonus_conflict":
      return { text: "Bonus may be wrong", tone: "danger" };
    default:
      return { text: "", tone: "secondary" };
  }
};

/** The violations + points part of a facts line. */
const violationsPhrase = (p: Params, withPoints: boolean): string | null => {
  const count = num(p, "violation_count");
  if (count === null) return null;
  if (count === 0) return "clean";
  const points = num(p, "points");
  return `${plural(count, "violation", "violations")}${
    withPoints && points !== null ? `, ${points} points` : ""
  }`;
};

/** The driver and how they were found ("Marcus Reed by ELD log"). */
const driverPhrase = (p: Params): string | null => {
  const driver = str(p, "driver");
  if (!driver) return null;
  const link = (p.driver_link ?? null) as { method?: unknown; how?: unknown } | null;
  const how =
    (typeof link?.how === "string" && link.how.trim()) ||
    (typeof link?.method === "string" ? linkMethodLabel(link.method) : "");
  return how ? `${driver} by ${how}` : driver;
};

/** A card's facts line (design §3). */
export const attentionFacts = (item: AttentionItem, now: Date = new Date()): string => {
  const p = params(item);
  const parts: Array<string | null> = [when(p, now)];

  switch (item.kind as AttentionKind) {
    case "driver_unknown": {
      const found = formatBoardDay(str(p, "found_at"), now);
      parts.push(
        str(p, "state"),
        levelText(p),
        unitsPhrase(p),
        violationsPhrase(p, false),
        found ? `found in the ${found} FMCSA sync` : null,
      );
      break;
    }
    case "fmcsa_only_with_violations":
      parts.push(levelText(p), unitsPhrase(p), driverPhrase(p), violationsPhrase(p, true));
      break;
    case "not_ours": {
      const count = num(p, "violation_count");
      const oos = num(p, "oos_count");
      parts.push(
        levelText(p),
        count === null
          ? null
          : `${plural(count, "violation", "violations")}${oos ? `, ${oos} out of service` : ""}`,
      );
      break;
    }
    case "certify_due": {
      const truck = item.inspection.truck?.truck_number;
      const points = num(p, "points");
      parts.push(
        levelText(p),
        truck ? `truck ${truck}` : unitsPhrase(p),
        str(p, "driver"),
        points === null ? null : `${points} points`,
      );
      break;
    }
    case "pay_decision": {
      const count = num(p, "count");
      parts.push(count === null ? null : plural(count, "decision", "decisions"));
      break;
    }
    case "bonus_conflict": {
      const violations = num(p, "violations");
      const bonusPaid = str(p, "bonus_paid");
      parts.push(
        violations === null ? null : `${plural(violations, "violation", "violations")} on FMCSA`,
        bonusPaid ? `bonus paid ${formatMoney(bonusPaid)}` : null,
      );
      break;
    }
  }
  return parts.filter((part): part is string => Boolean(part)).join(" · ");
};

const firstName = (full: string | null | undefined): string | null =>
  full?.trim().split(/\s+/)[0] || null;

/**
 * A card's explanation paragraph. `driver_unknown` shows the server's
 * `reason_text` as sent; the other kinds are built from the structured params
 * (`descriptions[]`, `points_by_basic_names`, `open[]`) — the mockup's richer
 * prose has no source (G8).
 */
export const attentionExplanation = (item: AttentionItem, now: Date = new Date()): string => {
  const p = params(item);
  switch (item.kind as AttentionKind) {
    case "driver_unknown":
      return str(p, "reason_text") ?? "";
    case "fmcsa_only_with_violations": {
      const descriptions = Array.isArray(p.descriptions)
        ? (p.descriptions as unknown[]).filter(
            (d): d is string => typeof d === "string" && !!d.trim(),
          )
        : [];
      const wrote = descriptions.length
        ? `The inspector wrote up: ${descriptions.map((d) => d.trim().replace(/\.$/, "")).join("; ")}. `
        : "";
      const by = formatBoardDay(str(p, "certify_by"), now);
      const overdue = (num(p, "overdue_days") ?? 0) > 0;
      const due = by ? (overdue ? `, so that was due ${by}` : `, by ${by}`) : "";
      const who = firstName(str(p, "driver")) ?? "the driver";
      return `${wrote}A report with a violation has to be fixed and signed within 15 days${due}. Rooler can add the inspection now, open a work order for the repairs, and ask ${who} for the paper copy.`;
    }
    case "not_ours": {
      const byName = (p.points_by_basic_names ?? {}) as Record<string, unknown>;
      const basics = Object.entries(byName)
        .filter(([, value]) => typeof value === "number" && value > 0)
        .map(([name, value]) => `${name} ${value as number}`);
      const points = num(p, "points");
      if (points === null) return "";
      return basics.length
        ? `It adds ${points} points: ${basics.join(" · ")}.`
        : `It adds ${points} points.`;
    }
    case "certify_due": {
      const open = Array.isArray(p.open)
        ? (p.open as Array<{
            code?: string;
            description?: string | null;
            work_order_number?: string | null;
          }>)
        : [];
      if (open.length === 0)
        return "Once the repairs are done, a company official signs the report.";
      const lines = open.map((line) => {
        const what = line.description?.trim() || line.code || "A violation";
        return `${what.replace(/\.$/, "")}${
          line.work_order_number
            ? `, on work order ${line.work_order_number}`
            : ", with no work order yet"
        }`;
      });
      return `Still open: ${lines.join("; ")}. Once ${open.length === 1 ? "it’s" : "they’re"} fixed, a company official signs the report.`;
    }
    default:
      return "";
  }
};

/** The label of a card's button. */
export const attentionActionLabel = (
  parsed: ParsedAttentionAction,
  item: AttentionItem,
): string => {
  switch (parsed.action) {
    case "link_driver":
      return `Link to ${parsed.driver?.fullName ?? "this driver"}`;
    case "link_other":
      return "Someone else…";
    case "ask_driver":
      return parsed.driver ? `Ask ${parsed.driver.fullName}` : "Ask a driver…";
    case "record_answer":
      return "Record their answer";
    case "dismiss":
      return "Not ours";
    case "confirm":
      return "Add it and open a work order";
    case "see_fmcsa":
      return "See what FMCSA has";
    case "open_dataqs_draft":
      return "Open the DataQs draft";
    case "mark_ours":
      return "Mark as ours";
    case "open_repairs": {
      const truck = item.inspection.truck?.truck_number;
      return truck ? `Open truck ${truck} repairs` : "Open the repairs";
    }
  }
};

/** The `driver_unknown` toast: with the score change when the match sent a preview (G7). */
export const linkDriverToast = (
  driver: { uuid: string; fullName: string },
  previews: readonly ScorePreview[] | null | undefined,
): string => {
  const preview = previews?.find((p) => p.driver.uuid === driver.uuid);
  const before = preview?.inspection_score_now;
  const after = preview?.inspection_score_after;
  if (typeof before === "number" && typeof after === "number" && before !== after) {
    return `Linked to ${driver.fullName}. Their inspection score goes from ${before} to ${after}.`;
  }
  return `Linked to ${driver.fullName}.`;
};

/**
 * The confirm toast, from the response (G6, G16): the work-order number is read
 * off the returned violations' `not_fixed` status, the unit off equipment.
 */
export const confirmToast = (result: ConfirmResult): string => {
  const { inspection } = result;
  const violations = inspection.violations ?? [];
  const equipment = inspection.equipment ?? [];

  const orders = new Map<string, string | null>();
  for (const violation of violations) {
    const wo = violation.status?.params?.work_order_number;
    if (typeof wo !== "string" || !wo || orders.has(wo)) continue;
    const unit = equipment.find((e) => e.unit_position === violation.unit_position);
    const number =
      unit?.matched_trailer?.trailer_number ??
      unit?.matched_truck?.truck_number ??
      unit?.company_unit_number ??
      null;
    const kind = unit?.matched_trailer || unit?.unit_kind === "trailer" ? "trailer" : "truck";
    orders.set(wo, unit && number ? `${kind} ${number}` : null);
  }

  const parts: string[] = [];
  const opened = result.work_orders_opened;
  if (opened > 0) {
    const entries = [...orders.entries()];
    const only = entries.length === 1 ? entries[0] : undefined;
    if (opened === 1 && only) {
      parts.push(`Work order ${only[0]} opened${only[1] ? ` for ${only[1]}` : ""}`);
    } else if (entries.length > 0) {
      parts.push(`${opened} work orders opened (${entries.map(([wo]) => wo).join(", ")})`);
    } else {
      parts.push(opened === 1 ? "A work order was opened" : `${opened} work orders opened`);
    }
  }

  const who = firstName(inspection.first_driver?.full_name) ?? "the driver";
  if (result.report_requested) {
    parts.push(`${who} was asked for the paper copy`);
  } else if (result.report_request_scheduled_for) {
    parts.push(`${who} will be asked for the paper copy after quiet hours`);
  } else if (result.report_request_skipped === "no_driver") {
    parts.push("there is no driver to ask for the paper copy");
  } else if (result.report_request_skipped === "no_phone") {
    parts.push(`${who} has no phone number on file, so nobody was asked for the paper copy`);
  } else if (result.report_request_skipped === "sms_opt_out") {
    parts.push(`${who} opted out of texts, so nobody was asked for the paper copy`);
  }

  return parts.length ? `Added. ${capitalize(parts.join("; "))}.` : "Added.";
};

/**
 * Candidate driver names per inspection, from the open `driver_unknown` cards —
 * the list row's "Carlos or Luis" (G12). The card's `match.candidates` when it
 * carries the match (BAC-508), else the `link_driver` buttons.
 */
export const candidateNamesByInspection = (
  items: readonly AttentionItem[] | undefined,
): Map<string, string[]> => {
  const byInspection = new Map<string, string[]>();
  for (const item of items ?? []) {
    if (item.kind !== "driver_unknown") continue;
    const fromMatch = (item.match?.candidates ?? []).map((c) => c.full_name?.trim());
    const fromActions = (item.actions ?? [])
      .filter((a) => a.action === "link_driver")
      .map((a) => a.driver?.full_name?.trim());
    const names = (fromMatch.length ? fromMatch : fromActions).filter((name): name is string =>
      Boolean(name),
    );
    if (names.length) byInspection.set(item.inspection.uuid, names);
  }
  return byInspection;
};
