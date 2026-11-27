import { z } from "zod";

import {
  DrugTestResultRequestResult,
  type DrugTestResultRequest,
} from "@/shared/api/generated/models";

/**
 * The Record result dialog (`POST …/drug-test/result`). Dates are ISO
 * `yyyy-mm-dd` strings, "" while unset. The rules mirror the backend's
 * (docs/guides/hr/06 "Drug test"): the collection date is required unless the
 * driver refused, no date is in the future, and the MRO can't verify before
 * the collection. `today` is a parameter so the rule is testable.
 */
export const drugTestResultFormSchema = (today: string) =>
  z
    .object({
      result: z
        .string()
        .refine((s) => Object.values<string>(DrugTestResultRequestResult).includes(s), {
          message: "Pick the result",
        }),
      collected_on: z.string(),
      mro_verified_on: z.string(),
    })
    .superRefine((values, ctx) => {
      if (!values.collected_on && values.result !== DrugTestResultRequestResult.refusal) {
        ctx.addIssue({
          code: "custom",
          path: ["collected_on"],
          message: "Enter the collection date",
        });
      }
      if (values.collected_on > today) {
        ctx.addIssue({
          code: "custom",
          path: ["collected_on"],
          message: "The collection date can't be in the future",
        });
      }
      if (values.mro_verified_on > today) {
        ctx.addIssue({
          code: "custom",
          path: ["mro_verified_on"],
          message: "The MRO verified date can't be in the future",
        });
      }
      if (
        values.mro_verified_on &&
        values.collected_on &&
        values.mro_verified_on < values.collected_on
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["mro_verified_on"],
          message: "The MRO verified date can't be before the collection",
        });
      }
    });

export type DrugTestResultFormValues = z.infer<ReturnType<typeof drugTestResultFormSchema>>;

export const DRUG_TEST_RESULT_FORM_DEFAULTS: DrugTestResultFormValues = {
  result: "",
  collected_on: "",
  mro_verified_on: "",
};

/** The clinic's document is required for every result but a cancelled test. */
export const drugTestResultNeedsFile = (result: string) =>
  result !== DrugTestResultRequestResult.cancelled;

/**
 * The form → the request body, short of `file_uuid` (the file goes in the
 * same multipart request, `…/result/upload`); unset dates go as `null`.
 */
export const toDrugTestResultRequest = (
  values: DrugTestResultFormValues,
): Omit<DrugTestResultRequest, "file_uuid"> => ({
  result: values.result as DrugTestResultRequest["result"],
  collected_on: values.collected_on || null,
  mro_verified_on: values.mro_verified_on || null,
});
