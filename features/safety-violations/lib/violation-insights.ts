import {
  PTIStepAppliesTo,
  type PTITemplateStepCreate,
  type ViolationInsights,
} from "@/shared/api/generated/models";

import { levelNumber, shortDay } from "./violation-board";

/**
 * The insight cards of `GET /safety/violations/insights` (the daily job's,
 * rule-based), narrowed from the generated `{[key]: unknown}` payloads.
 * `codes`, `checklists`, `already_checked` and `since_step` come with the
 * backend's handoff 26 (2026-11-22) and are missing on cards stored before
 * the job ran after that deploy — every one of them is optional here.
 */

/** The PTI step body, exactly `{label, is_required, applies_to}`. */
export type SuggestedStep = Required<
  Pick<PTITemplateStepCreate, "label" | "is_required" | "applies_to">
>;

/** Why a checklist is listed for a code. */
export type ChecklistPick = "cited_drivers" | "default";

/** One `checklists[]` entry: where the code's step belongs. */
export interface CodeChecklist {
  uuid: string;
  name: string;
  isDefault: boolean;
  pickedBecause: ChecklistPick | null;
  /** How many of the cited drivers run it (`cited_drivers` picks). */
  citedDrivers: number;
  hasStep: boolean;
  stepLabel: string | null;
  stepAddedOn: string | null;
  /** How drivers answered that step in the period; null when it has none. */
  results: { passed: number; failed: number } | null;
}

/** `since_step`: citations in the same-length windows before and after the step. */
export interface SinceStep {
  addedOn: string;
  days: number;
  before: number;
  after: number;
}

/** One repeat code (`payload.codes[]`, or the top-level fields on an old card). */
export interface CodeInsight {
  code: string;
  description: string | null;
  count: number;
  points: number;
  unitCount: number;
  onlyLevel: string | null;
  step: SuggestedStep | null;
  /** Set only when exactly one checklist is listed and it lacks the step. */
  ptiTemplateUuid: string | null;
  checklists: CodeChecklist[];
  /** true: every listed checklist checks it; false: one doesn't; null: unknown / none listed. */
  alreadyChecked: boolean | null;
  sinceStep: SinceStep | null;
}

/** One `dvir_repeat` item. */
export interface DvirRepeatItem {
  reportedBy: string | null;
  unitLabel: string | null;
  component: string | null;
  reportedOn: string | null;
  inspectedDriver: string | null;
  inspectionDate: string | null;
  /** The violation's code is one of the card's codes. */
  matchesCodeCard: boolean;
  /** The driver's report (an issue) — "Open issue". */
  issueUuid: string | null;
  issueNumber: number | null;
  /** The roadside inspection that repeated it — "Open inspection". */
  inspectionUuid: string | null;
  reportNumber: string | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const nameOf = (v: unknown): string | null => (isRecord(v) ? str(v.name) : null);

const APPLIES_TO = new Set<string>(Object.values(PTIStepAppliesTo));

function parseStep(raw: unknown): SuggestedStep | null {
  if (!isRecord(raw)) return null;
  const label = str(raw.label);
  const appliesTo = str(raw.applies_to);
  if (!label || !appliesTo || !APPLIES_TO.has(appliesTo)) return null;
  // `component` is not a PTI step field: never forwarded.
  return {
    label,
    is_required: raw.is_required === true,
    applies_to: appliesTo as PTIStepAppliesTo,
  };
}

function parseChecklist(raw: unknown): CodeChecklist | null {
  if (!isRecord(raw)) return null;
  const uuid = str(raw.uuid);
  if (!uuid) return null;
  const picked = str(raw.picked_because);
  const results = isRecord(raw.results)
    ? { passed: num(raw.results.passed), failed: num(raw.results.failed) }
    : null;
  return {
    uuid,
    name: str(raw.name) ?? "Checklist",
    isDefault: raw.is_default === true,
    pickedBecause: picked === "cited_drivers" || picked === "default" ? picked : null,
    citedDrivers: num(raw.cited_drivers),
    hasStep: raw.has_step === true,
    stepLabel: str(raw.step_label),
    stepAddedOn: str(raw.step_added_on),
    results,
  };
}

function parseSinceStep(raw: unknown): SinceStep | null {
  if (!isRecord(raw)) return null;
  const addedOn = str(raw.added_on);
  if (!addedOn) return null;
  return { addedOn, days: num(raw.days), before: num(raw.before), after: num(raw.after) };
}

function parseCode(p: Record<string, unknown>): CodeInsight | null {
  const code = str(p.code);
  if (!code) return null;
  const checklists = Array.isArray(p.checklists)
    ? p.checklists.map(parseChecklist).filter((c): c is CodeChecklist => c !== null)
    : [];
  return {
    code,
    description: str(p.description),
    count: num(p.count),
    points: num(p.points),
    unitCount: num(p.unit_count),
    onlyLevel: str(p.only_level),
    step: parseStep(p.suggested_step),
    ptiTemplateUuid: str(p.pti_template_uuid),
    checklists,
    alreadyChecked: typeof p.already_checked === "boolean" ? p.already_checked : null,
    sinceStep: parseSinceStep(p.since_step),
  };
}

/**
 * Every repeat code of the `top_code` card, most points first. A card stored
 * before `codes[]` existed carries only the top-level (first) code.
 */
export function parseCodeInsights(insights: ViolationInsights | undefined): CodeInsight[] {
  const card = insights?.cards.find((c) => c.kind === "top_code");
  const p = card?.payload;
  if (!p) return [];
  if (Array.isArray(p.codes) && p.codes.length > 0) {
    return p.codes
      .filter(isRecord)
      .map(parseCode)
      .filter((c): c is CodeInsight => c !== null);
  }
  const top = parseCode(p);
  return top ? [top] : [];
}

/** The `top_code` card's period, or null without a card. */
export function codeCardPeriodDays(insights: ViolationInsights | undefined): number | null {
  const card = insights?.cards.find((c) => c.kind === "top_code");
  return card ? card.period_days : null;
}

/** The `dvir_repeat` items (empty when the card is missing). */
export function parseDvirRepeat(insights: ViolationInsights | undefined): DvirRepeatItem[] {
  const card = insights?.cards.find((c) => c.kind === "dvir_repeat");
  const items = card?.payload.items;
  if (!Array.isArray(items)) return [];
  return items.filter(isRecord).map((item) => ({
    reportedBy: nameOf(item.reported_by),
    unitLabel: str(item.unit_label),
    component: str(item.component_label) ?? str(item.title),
    reportedOn: str(item.reported_on),
    inspectedDriver: nameOf(item.inspected_driver),
    inspectionDate: str(item.inspection_date),
    matchesCodeCard: item.matches_code_card === true || item.matches_top_code === true,
    issueUuid: str(item.issue_uuid),
    issueNumber: typeof item.issue_number === "number" ? item.issue_number : null,
    inspectionUuid: str(item.inspection_uuid),
    reportNumber: str(item.report_number),
  }));
}

/** "In the last 2 years" for 730, "In the last 180 days" otherwise. */
export const periodPhrase = (days: number): string => {
  if (days === 365) return "In the last year";
  if (days === 730) return "In the last 2 years";
  if (days === 180) return "In the last 6 months";
  return `In the last ${days} days`;
};

const levelPhrase = (level: string): string => {
  const n = levelNumber(level);
  return n === "2" ? "Level 2 walk-around" : `Level ${n} inspection`;
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/** "Came up 5 times on 5 different units, 66 points, every time on a Level 2 walk-around." */
export function codeSentence(insight: CodeInsight): string {
  const times = insight.count === 1 ? "once" : `${insight.count} times`;
  const units = plural(insight.unitCount, "1 unit", "different units");
  const points = plural(insight.points, "1 point", "points");
  const level = insight.onlyLevel ? `, every time on a ${levelPhrase(insight.onlyLevel)}` : "";
  return `Came up ${times} on ${units}, ${points}${level}.`;
}

/** Why the checklist is listed: "Run by 3 of the cited drivers" / "Your default checklist". */
export function checklistReason(checklist: CodeChecklist): string | null {
  if (checklist.pickedBecause === "cited_drivers") {
    return checklist.citedDrivers === 1
      ? "Run by 1 of the cited drivers"
      : `Run by ${checklist.citedDrivers} of the cited drivers`;
  }
  if (checklist.pickedBecause === "default") return "Your default checklist";
  return null;
}

/**
 * "Already checks this (“Check clearance lamps”). Drivers passed it 40 times
 * and failed it once, so the check is being missed, not left off."
 */
export function alreadyCheckedSentence(checklist: CodeChecklist): string {
  const step = checklist.stepLabel ? ` (“${checklist.stepLabel}”)` : "";
  const r = checklist.results;
  if (!r) return `Already checks this${step}.`;
  const passed = r.passed === 1 ? "once" : `${r.passed} times`;
  const failed = r.failed === 1 ? "once" : `${r.failed} times`;
  return `Already checks this${step}. Drivers passed it ${passed} and failed it ${failed}, so the check is being missed, not left off.`;
}

/** "Since the step was added on Mar 1: 9 violations in the 60 days before, 2 in the 60 days after." */
export function sinceStepSentence(since: SinceStep, today: Date): string {
  return `Since the step was added on ${shortDay(since.addedOn, today)}: ${plural(
    since.before,
    "1 violation",
    "violations",
  )} in the ${since.days} days before, ${since.after} in the ${since.days} days after.`;
}

/**
 * "Carlos Medina reported Truck 226’s clearance lamp on the Oct 11 inspection
 * report, and it was still out when Luis Ortega was inspected on Oct 13."
 */
export function dvirSentence(item: DvirRepeatItem, today: Date): string {
  const who = item.reportedBy ?? "A driver";
  const what = item.unitLabel
    ? `${item.unitLabel}’s ${item.component ?? "defect"}`
    : (item.component ?? "the defect");
  const reported = item.reportedOn
    ? ` on the ${shortDay(item.reportedOn, today)} inspection report`
    : "";
  const inspected = item.inspectedDriver
    ? `${item.inspectedDriver} was inspected`
    : "it was inspected";
  const when = item.inspectionDate ? ` on ${shortDay(item.inspectionDate, today)}` : "";
  return `${who} reported ${what}${reported}, and it was still out when ${inspected}${when}.`;
}

/** A banner / dialog card: one repeat code or one DVIR repeat. */
export type InsightWarning =
  | { key: string; kind: "code"; title: string; detail: string; tone: "warning"; code: CodeInsight }
  | {
      key: string;
      kind: "dvir";
      title: string;
      detail: string;
      tone: "danger";
      item: DvirRepeatItem;
    };

/**
 * The page's warnings, most urgent first: the DVIR repeats (a defect a driver
 * already reported, still out at the inspection), then the repeat codes by
 * points as the backend sends them.
 */
export function insightWarnings(
  codes: CodeInsight[],
  dvir: DvirRepeatItem[],
  today: Date,
): InsightWarning[] {
  return [
    ...dvir.map((item, i): InsightWarning => ({
      key: `dvir-${i}`,
      kind: "dvir",
      title: "Already on a driver’s inspection report",
      detail: dvirSentence(item, today),
      tone: "danger",
      item,
    })),
    ...codes.map((code): InsightWarning => ({
      key: `code-${code.code}`,
      kind: "code",
      title: code.description ? `${code.code} · ${code.description}` : code.code,
      detail: codeSentence(code),
      tone: "warning",
      code,
    })),
  ];
}
