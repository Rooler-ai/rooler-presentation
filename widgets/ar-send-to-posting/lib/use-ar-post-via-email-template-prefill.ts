"use client";

import { useEffect, useRef } from "react";
import type { UseFormReturn } from "react-hook-form";

import { useArBatchEmailTemplatesQuery } from "@features/accounting/ar";
import type { ArPostViaEmailFormValues } from "@/shared/schemas";

/**
 * Prefills subject/body from batch email templates once per mount.
 * Skips fields the user has already edited (including before the request completes).
 *
 * `loadUuids` narrows the preview to those lines — the templates interpolate
 * `batch_load_count` / `batch_total_amount`, and for a line-scoped resend those
 * must describe the selected lines, not the batch they came from.
 */
export function useArPostViaEmailTemplatePrefill(
  form: UseFormReturn<ArPostViaEmailFormValues>,
  batchUuid: string,
  loadUuids?: string[],
) {
  const templatesQuery = useArBatchEmailTemplatesQuery(batchUuid, { loadUuids });
  const appliedRef = useRef(false);
  const scopeKey = loadUuids?.length ? [...loadUuids].sort().join(",") : "";

  useEffect(() => {
    appliedRef.current = false;
  }, [batchUuid, scopeKey]);

  useEffect(() => {
    if (!templatesQuery.isSuccess || !templatesQuery.data || appliedRef.current) {
      return;
    }

    const { subject, body } = templatesQuery.data;

    if (!form.getFieldState("subject").isDirty) {
      form.setValue("subject", subject?.rendered_preview ?? "", { shouldDirty: false });
    }
    if (!form.getFieldState("body").isDirty) {
      form.setValue("body", body?.rendered_preview ?? "", { shouldDirty: false });
    }

    appliedRef.current = true;
  }, [templatesQuery.isSuccess, templatesQuery.data, form]);

  return templatesQuery;
}
