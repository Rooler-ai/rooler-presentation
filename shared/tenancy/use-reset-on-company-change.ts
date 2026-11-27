"use client";

import { useEffect, useRef } from "react";
import type { FieldValues, Path, PathValue, UseFormReturn } from "react-hook-form";

/**
 * Empties a create form's company-dependent pickers (truck, trailer, driver…)
 * to `empty` ("", null, []) when the operator changes `company_uuid`: a unit
 * picked for one company is a 400 under another. Only a user `change` counts —
 * `<CompanyField>`'s own preset (a `setValue`) must not wipe a value the host
 * pinned. `fields` / `empty` are read through a ref, so an inline array is fine.
 */
export const useResetOnCompanyChange = <T extends FieldValues, F extends Path<T>>(
  form: UseFormReturn<T>,
  fields: readonly F[],
  empty: PathValue<T, F>,
): void => {
  const latest = useRef({ fields, empty });
  useEffect(() => {
    latest.current = { fields, empty };
  });

  const { watch, setValue } = form;
  useEffect(() => {
    const subscription = watch((_values, { name, type }) => {
      if (name !== "company_uuid" || type !== "change") return;
      for (const field of latest.current.fields) setValue(field, latest.current.empty);
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue]);
};
