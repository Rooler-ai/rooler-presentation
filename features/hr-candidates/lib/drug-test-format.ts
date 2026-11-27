import type { DrugTestRead, SlotTileRead } from "@/shared/api/generated/models";
import { DrugTestResultRequestResult } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

/** What the clinic's result reads as — the DER's view only (49 CFR 40.321). */
const RESULT_LABELS: Record<DrugTestResultRequestResult, string> = {
  negative: "Negative",
  negative_dilute: "Negative (dilute)",
  positive: "Positive",
  refusal: "Refusal to test",
  cancelled: "Cancelled",
};

/** The Record result dialog's Result options, in the order a clinic report lists them. */
export const DRUG_TEST_RESULT_OPTIONS = Object.values(DrugTestResultRequestResult).map((value) => ({
  value,
  label: RESULT_LABELS[value],
}));

export const drugTestResultLabel = (value: string): string =>
  RESULT_LABELS[value as DrugTestResultRequestResult] ?? value;

/** A test with a result on file — recorded, or cancelled at the clinic. */
const hasResult = (test: DrugTestRead) => test.status === "recorded" || test.status === "cancelled";

/**
 * The drug-test body's note line (Figma 5450:88386). The DER (`restricted` is
 * filled) reads the result and its dates; anyone else reads what the backend
 * says they may — `restricted_note` on a failed test, the status label once a
 * result is in (it never names the result), and before that the provider note
 * ("No drug test provider connected. Record the result from the clinic instead.").
 */
export function describeDrugTest(test: DrugTestRead): string {
  const restricted = test.restricted;
  if (restricted?.result) {
    return [
      drugTestResultLabel(restricted.result),
      restricted.collected_on ? `Collected ${formatDate(restricted.collected_on)}` : null,
      restricted.mro_verified_on ? `MRO verified ${formatDate(restricted.mro_verified_on)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (test.restricted_note) return test.restricted_note;
  if (hasResult(test)) return test.status_label;
  return test.provider_note;
}

/**
 * The DER's commands on the test. Record result while no pass / fail is on
 * file (nothing yet, or the clinic cancelled the test and a new one is
 * needed); Clear result once one is — a result is never replaced in place,
 * and a failed test is never overridden. Nothing on a hired / archived case.
 */
export function drugTestActions(
  test: DrugTestRead | undefined,
  { isDer, readOnly }: { isDer: boolean; readOnly: boolean },
): { record: boolean; clear: boolean } {
  if (!test || !isDer || readOnly) return { record: false, clear: false };
  return {
    record: test.passed === null || test.passed === undefined,
    clear: hasResult(test),
  };
}

/** The qualification-file slot `POST …/drug-test/result` files the clinic's document on. */
const DRUG_TEST_RESULT_SLOT = "drug_test_result";

/**
 * The DQ document holding the DER's result file: the `drug_test_result` tile
 * whose file is the one the result record points at (`restricted.file_uuid`),
 * so "View result file" opens through `GET /hr/hiring/documents/{uuid}/url` —
 * the route that checks the slot's permission and logs the view (49 CFR
 * 40.321). Undefined for anyone without the file, or before the grid has it.
 */
export function drugTestResultDocumentUuid(
  fileUuid: string | null | undefined,
  tiles: readonly SlotTileRead[] | undefined,
): string | undefined {
  if (!fileUuid || !tiles) return undefined;
  return tiles.find(
    (tile) => tile.doc_type === DRUG_TEST_RESULT_SLOT && tile.document?.file?.uuid === fileUuid,
  )?.document?.uuid;
}
