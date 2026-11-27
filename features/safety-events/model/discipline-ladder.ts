import { z } from "zod";

import type {
  DisciplineLadderRead,
  DisciplineLadderUpdate,
  LadderStepInput,
} from "@/shared/api/generated/models";
import { CONTRACT_TYPE_LABELS, CONTRACT_TYPE_VALUES } from "@/shared/schemas";

/**
 * Warnings, then charges (handoff 10): one company ladder per behavior — which
 * event types count, over how many days, and the ordered steps (the last one
 * repeats). The form keeps amounts as strings so "25.00" round-trips untouched.
 */

export const LADDER_STEP_ACTIONS = ["warning", "charge", "review"] as const;
export type LadderStepAction = (typeof LADDER_STEP_ACTIONS)[number];

export const LADDER_STEP_LABEL: Record<LadderStepAction, string> = {
  warning: "Warning",
  charge: "Charge",
  review: "Review",
};

export const LADDER_WINDOW_MIN_DAYS = 1;
export const LADDER_WINDOW_MAX_DAYS = 3650;
export const DEFAULT_CHARGE_AMOUNT = "25.00";

const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

const isAmount = (raw: string) => {
  const amount = raw.trim();
  return AMOUNT_RE.test(amount) && Number(amount) > 0;
};

/**
 * The contract types a charge step can price differently (handoff safety 11
 * "Ladder settings"), in the contract select's order, with its labels.
 */
export const LADDER_CONTRACT_TYPES = CONTRACT_TYPE_VALUES.map((key) => ({
  key,
  label: CONTRACT_TYPE_LABELS[key],
}));
export type LadderContractType = (typeof CONTRACT_TYPE_VALUES)[number];

/** One text per contract type; `""` = that type pays the step's `amount`. */
export type ContractTypeAmounts = Record<LadderContractType, string>;

export const emptyContractTypeAmounts = (): ContractTypeAmounts =>
  Object.fromEntries(CONTRACT_TYPE_VALUES.map((key) => [key, ""])) as ContractTypeAmounts;

/** How many contract types have their own amount. */
export const countContractTypeAmounts = (amounts: ContractTypeAmounts): number =>
  Object.values(amounts).filter((value) => value.trim() !== "").length;

export const disciplineLadderFormSchema = z
  .object({
    active: z.boolean(),
    windowDays: z
      .number({ error: "Enter the number of days." })
      .int("Whole days only.")
      .min(LADDER_WINDOW_MIN_DAYS, `At least ${LADDER_WINDOW_MIN_DAYS} day.`)
      .max(LADDER_WINDOW_MAX_DAYS, `At most ${LADDER_WINDOW_MAX_DAYS} days.`),
    eventTypes: z.array(z.string()).min(1, "Choose at least one event type."),
    /** `null` = the ladder has no speed threshold (only speeding ladders carry one). */
    minOverMph: z.number().int("Whole miles per hour only.").min(0).max(100).nullable(),
    steps: z
      .array(
        z.object({
          action: z.enum(LADDER_STEP_ACTIONS),
          amount: z.string(),
          /** `amount_by_contract_type`, every key present; `""` = uses `amount`. */
          amountByContractType: z.record(z.enum(CONTRACT_TYPE_VALUES), z.string()),
        }),
      )
      .min(1, "Add at least one step."),
    noticeTemplate: z.string(),
  })
  .superRefine((values, ctx) => {
    values.steps.forEach((step, index) => {
      if (step.action !== "charge") return;
      if (!isAmount(step.amount)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", index, "amount"],
          message: "Enter an amount above $0.",
        });
      }
      CONTRACT_TYPE_VALUES.forEach((key) => {
        const value = step.amountByContractType[key] ?? "";
        if (value.trim() === "" || isAmount(value)) return;
        ctx.addIssue({
          code: "custom",
          path: ["steps", index, "amountByContractType", key],
          message: "Enter an amount above $0, or leave it empty.",
        });
      });
    });
  });

export type DisciplineLadderFormValues = z.infer<typeof disciplineLadderFormSchema>;
export type DisciplineLadderFormStep = DisciplineLadderFormValues["steps"][number];

export const ladderToFormValues = (ladder: DisciplineLadderRead): DisciplineLadderFormValues => ({
  active: ladder.active,
  windowDays: ladder.window_days,
  eventTypes: [...ladder.match.event_types],
  minOverMph: ladder.match.min_over_mph ?? null,
  steps: ladder.steps.map((step) => ({
    action: step.action,
    amount: step.action === "charge" ? (step.amount ?? DEFAULT_CHARGE_AMOUNT) : "",
    amountByContractType: contractTypeAmountsToForm(
      step.action === "charge" ? step.amount_by_contract_type : null,
    ),
  })),
  noticeTemplate: ladder.notice_template ?? "",
});

/** "25" → "25.00"; anything unparsable is sent as typed (the schema already rejected it). */
const normalizeAmount = (raw: string): string => {
  const value = Number(raw.trim());
  return Number.isFinite(value) ? value.toFixed(2) : raw.trim();
};

/**
 * The read's `amount_by_contract_type` → one text per contract type (unknown
 * keys dropped; an amount saved as a number shown as typed).
 */
const contractTypeAmountsToForm = (
  amounts: Record<string, string | number> | null | undefined,
): ContractTypeAmounts => {
  const form = emptyContractTypeAmounts();
  if (!amounts) return form;
  for (const key of CONTRACT_TYPE_VALUES) {
    const value = amounts[key];
    if (value !== undefined && value !== null) form[key] = String(value);
  }
  return form;
};

/** Only the filled contract types, each as a 2-decimal string; `null` = none. */
const contractTypeAmountsToBody = (amounts: ContractTypeAmounts): Record<string, string> | null => {
  const filled = CONTRACT_TYPE_VALUES.filter((key) => (amounts[key] ?? "").trim() !== "");
  if (filled.length === 0) return null;
  return Object.fromEntries(filled.map((key) => [key, normalizeAmount(amounts[key])]));
};

/**
 * The PUT's `steps`. A charge step sends `amount_by_contract_type` only with the
 * contract types that have their own amount; none → the key is left out (the
 * steps replace the ladder's, so that also clears an earlier override).
 */
export const formStepsToBody = (steps: DisciplineLadderFormStep[]): LadderStepInput[] =>
  steps.map((step) => {
    if (step.action !== "charge") return { action: step.action };
    const byContractType = contractTypeAmountsToBody(step.amountByContractType);
    return {
      action: "charge",
      amount: normalizeAmount(step.amount),
      ...(byContractType ? { amount_by_contract_type: byContractType } : {}),
    };
  });

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

const sameAmounts = (
  a: LadderStepInput["amount_by_contract_type"],
  b: LadderStepInput["amount_by_contract_type"],
) => {
  const left = Object.entries(a ?? {});
  const right = b ?? {};
  return (
    left.length === Object.keys(right).length &&
    left.every(([key, value]) => String(value) === String(right[key]))
  );
};

const sameSteps = (a: LadderStepInput[], b: LadderStepInput[]) =>
  a.length === b.length &&
  a.every(
    (step, index) =>
      step.action === b[index]!.action &&
      (step.amount ?? null) === (b[index]!.amount ?? null) &&
      sameAmounts(step.amount_by_contract_type, b[index]!.amount_by_contract_type),
  );

/**
 * `PUT /settings/safety/discipline-ladders/{behavior_key}` with only what
 * changed against the loaded ladder (fields left out keep their value). An
 * empty template is `null` — Rooler's wording.
 */
export const formValuesToLadderBody = (
  values: DisciplineLadderFormValues,
  loaded: DisciplineLadderRead,
): DisciplineLadderUpdate => {
  const body: DisciplineLadderUpdate = {};
  if (values.active !== loaded.active) body.active = values.active;
  if (values.windowDays !== loaded.window_days) body.window_days = values.windowDays;

  const loadedTypes = [...loaded.match.event_types].sort();
  const types = [...values.eventTypes].sort();
  const loadedMin = loaded.match.min_over_mph ?? null;
  if (!sameList(types, loadedTypes) || values.minOverMph !== loadedMin) {
    body.match = {
      event_types: values.eventTypes,
      ...(values.minOverMph !== null ? { min_over_mph: values.minOverMph } : {}),
    };
  }

  const steps = formStepsToBody(values.steps);
  if (!sameSteps(steps, formStepsToBody(ladderToFormValues(loaded).steps))) body.steps = steps;

  const template = values.noticeTemplate.trim() ? values.noticeTemplate : null;
  if (template !== (loaded.notice_template ?? null)) body.notice_template = template;
  return body;
};

/** A failed save's sentence: FastAPI `detail` as a string, or the first `msg`. */
export const readLadderSaveError = (error: unknown): string | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const first = detail.find(
      (item): item is { msg: string } =>
        typeof item === "object" && item !== null && typeof item.msg === "string",
    );
    return first?.msg ?? null;
  }
  return null;
};

type ResponseLike = { status?: number; data?: unknown };

const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};
