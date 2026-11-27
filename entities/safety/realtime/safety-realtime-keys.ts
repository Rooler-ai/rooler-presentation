import type { QueryKey } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";

import { safetyKeys, type SafetyKeyRoot } from "../api/query-keys";
import { isSafetyArea } from "../model/areas";

/** Boards whose changes move the SMS measures. */
const MOVES_SMS_OUTLOOK = new Set<string>(["inspections", "violations", "crashes", "disputes"]);

/** The Violations board reads its statuses from the inspections and their disputes (handoff 02). */
const MOVES_VIOLATIONS = new Set<string>(["inspections", "disputes"]);

/**
 * A pay decision shows on the driver's Discipline card (its step's
 * `pay_decision_status`), which lives under the events root (handoff safety 11).
 */
const MOVES_EVENTS = new Set<string>(["pay_decisions"]);

/**
 * A pay decision also shows on the inspection page (its Pay card and Pay
 * close-out, under the inspections root) and on the incident file's Driver's
 * share (the claims group) — handoff safety 12 §5, §6.
 */
const MOVES_INSPECTIONS = new Set<string>(["pay_decisions"]);
const MOVES_CLAIMS_GROUP = new Set<string>(["pay_decisions"]);

/**
 * A license hold or a CDL disqualification is a blocking item on the
 * Compliance board (`license_action_hold`, `cdl_disqualification`, the late
 * `conviction_notice`) — handoff safety 14 §5.
 */
const MOVES_COMPLIANCE = new Set<string>(["citations"]);

/** A claim, its incident file and the file's legal hold render on each other's pages. */
const CLAIMS_GROUP: readonly SafetyKeyRoot[] = ["claims", "incident_files", "legal_hold"];

/**
 * Areas that ride `safety:company-{id}` but have no Safety board — their own
 * handlers refetch them: fleet insurance (`useFleetInsuranceRealtime`) and the
 * drivers' qualification / safety score (`useDriversRealtime`,
 * `useDriverSafetyScoreRealtime`). Without this they'd count as unknown areas
 * and refetch the whole Safety tree.
 */
const OUTSIDE_SAFETY_BOARDS = new Set<string>(["insurance", "drivers"]);

export const isOutsideSafetyBoards = (area: string): boolean => OUTSIDE_SAFETY_BOARDS.has(area);

/**
 * The query roots to refetch for a batch of `safety.changed` areas:
 * - the area's own root, always the summary (the tab badges);
 * - the violations too for inspections and disputes;
 * - the SMS outlook too for inspections, violations, crashes and disputes;
 * - the driver events, the inspections and the claims group too for pay
 *   decisions (the Discipline card, the inspection's Pay card, the file's
 *   Driver's share);
 * - claims, incident files and legal hold as one group.
 * An area this client doesn't know refetches the whole Safety tree.
 */
export const safetyKeysForAreas = (scopeKey: QueryScope, areas: Iterable<string>): QueryKey[] => {
  const roots = new Set<SafetyKeyRoot>(["summary"]);
  for (const area of areas) {
    if (!isSafetyArea(area)) return [safetyKeys.all(scopeKey)];
    if (CLAIMS_GROUP.includes(area)) CLAIMS_GROUP.forEach((root) => roots.add(root));
    else roots.add(area);
    if (MOVES_VIOLATIONS.has(area)) roots.add("violations");
    if (MOVES_SMS_OUTLOOK.has(area)) roots.add("sms_outlook");
    if (MOVES_EVENTS.has(area)) roots.add("events");
    if (MOVES_INSPECTIONS.has(area)) roots.add("inspections");
    if (MOVES_CLAIMS_GROUP.has(area)) CLAIMS_GROUP.forEach((root) => roots.add(root));
    if (MOVES_COMPLIANCE.has(area)) roots.add("compliance");
  }
  return [...roots].map((root) => safetyKeys.area(scopeKey, root));
};
