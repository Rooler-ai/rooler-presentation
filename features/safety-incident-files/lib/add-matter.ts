import type {
  FaultReadDecision,
  MatterCreate,
  WorkflowTemplateRead,
} from "@/shared/api/generated/models";

import type { AddMatterValues } from "../model/schemas";
import {
  templateHasStages,
  toMatterStages,
  type EditableStage,
  type StageFacts,
} from "./stage-editor";

/** The file's fault decision (`IncidentFileRead.fault.decision`); `null` = none recorded. */
export type FaultDecision = FaultReadDecision | null | undefined;

/**
 * Physical damage's direction when the fault decision settles it (handoff 32
 * §3): at fault → `own`, not at fault → `recovery`. `null` for shared or
 * undecided fault (and no decision at all): then "Who pays for the damage" asks.
 */
export const directionFromFault = (decision: FaultDecision): "own" | "recovery" | null => {
  if (decision === "at_fault") return "own";
  if (decision === "not_at_fault") return "recovery";
  return null;
};

/** The read-only line in place of "Who pays for the damage" when the fault decides it. */
export const decidedDirectionLine = (decision: FaultDecision): string | null => {
  if (decision === "at_fault") return "At fault: your equipment";
  if (decision === "not_at_fault") return "Not at fault: recovery";
  return null;
};

/**
 * The physical damage tile's chip once it is picked: it follows "Who pays for
 * the damage" — the fault decision when it settles it, else the user's choice
 * (own → "Your equipment", recovery → "Recovery").
 */
export const physicalDamageChip = (
  decision: FaultDecision,
  direction: AddMatterValues["direction"],
): "Your equipment" | "Recovery" =>
  (directionFromFault(decision) ?? direction) === "own" ? "Your equipment" : "Recovery";

const STAGE_DIRECTIONS = ["against_us", "recovery", "own"] as const;
const asDirection = (value: unknown): StageFacts["direction"] =>
  STAGE_DIRECTIONS.find((d) => d === value) ?? null;

/**
 * The facts a template stage's `when` is checked against in "Add a matter"
 * (handoff 45). `direction` is the matter's resulting direction: for physical
 * damage the fault decision when it settles it, else the "Who pays" answer;
 * for any other kind the template's own direction. Whether the hurt driver is
 * an employee and whether cargo is above the deductible aren't known in the
 * dialog (`null`), so a condition on them never strikes a stage here.
 */
export const matterStageFacts = (
  template: Pick<WorkflowTemplateRead, "kind" | "direction"> | null | undefined,
  faultDecision: FaultDecision,
  direction: AddMatterValues["direction"],
): StageFacts => ({
  direction:
    template?.kind === "physical_damage"
      ? (directionFromFault(faultDecision) ?? direction)
      : asDirection(template?.direction),
  employee: null,
  above_deductible: null,
});

/** What the file is about, for the dialog's intro: "…comes out of this crash". */
const FILE_KIND_NOUN: Record<string, string> = {
  crash: "crash",
  injury: "injury",
  cargo: "cargo claim",
};

/** The dialog's intro, worded for the file's kind (`IncidentFileRead.kind`); unknown → "incident". */
export const addMatterIntro = (fileKind: string | null | undefined): string =>
  `Each matter is a claim or a review that comes out of this ${
    (fileKind && FILE_KIND_NOUN[fileKind]) || "incident"
  }. Pick the kind; Rooler suggests the stages, and you can rename them, mark them not applicable or add your own.`;

/**
 * `POST /incident-files/{uuid}/matters`: the kind, the title and owner (empty →
 * Rooler's default title and the file owner), the stages when the kind has
 * them, the direction for physical damage (only when the file's fault doesn't
 * decide it — the backend's decision wins anyway), the note for the
 * preventability review and the driver for a driver injury (empty → the
 * file's driver).
 */
export const toMatterCreate = (
  values: AddMatterValues,
  template: WorkflowTemplateRead,
  stages: readonly EditableStage[],
  faultDecision: FaultDecision = null,
): MatterCreate => ({
  kind: template.kind,
  title: values.title || null,
  owner_user_uuid: values.owner || null,
  ...(templateHasStages(template) ? { stages: toMatterStages(stages) } : {}),
  ...(template.kind === "physical_damage"
    ? {
        ...(directionFromFault(faultDecision) === null ? { direction: values.direction } : {}),
        ...(values.damageTo ? { damage_to: values.damageTo } : {}),
      }
    : {}),
  ...(template.kind === "preventability" ? { note: values.note || null } : {}),
  ...(template.kind === "driver_injury" && values.driverUuid
    ? { driver_uuid: values.driverUuid }
    : {}),
});

/**
 * A 422 whose `detail` is a plain sentence (the preventability review's real
 * reason, "Choose the driver who was hurt.") — `null` for anything else.
 */
export const unprocessableDetail = (error: unknown): string | null => {
  if (typeof error !== "object" || error === null) return null;
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === "string" && detail.trim() ? detail.trim() : null;
};

/** Whether a 422 sentence is about the injured driver, so it belongs on the driver field. */
export const isDriverDetail = (detail: string): boolean =>
  detail === "Choose the driver who was hurt." || detail.startsWith("driver_uuid ");

/** The sentence after a created auto liability matter: how the insurer was told. */
export const insurerNoticeLine = (notice: unknown): string | null => {
  if (typeof notice !== "object" || notice === null) return null;
  const { emailed, to, task } = notice as { emailed?: unknown; to?: unknown; task?: unknown };
  if (emailed === true) {
    return typeof to === "string" && to
      ? `Rooler emailed your liability insurer at ${to}.`
      : "Rooler emailed your liability insurer.";
  }
  if (typeof task === "string" && task) return `“${task}” is on the claim, due today.`;
  return null;
};
