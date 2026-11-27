"use client";

import { useMemo, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { SmsOverviewResponse } from "@/shared/api/generated/models";
import { getApiErrorMessage, logger } from "@/shared/lib";
import { toIsoDate } from "@/shared/lib/format";
import { EditDateField, EditTextField, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { usePutOwnPercentilesMutation } from "../hooks/use-sms-record";
import {
  ownPercentilesRequest,
  ownPercentilesSchema,
  type OwnPercentilesFormValues,
} from "../model/record-forms";

/** Categories FMCSA computes no percentile for — the server refuses a value for them. */
const NO_PERCENTILE = new Set(["no_violations", "not_enough_data", "not_applicable"]);

const FORM_ID = "sms-own-percentiles-form";

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);

/**
 * "Enter your percentiles" (replaces the mockup's FMCSA Portal switch: FMCSA's
 * private SMS view has no API). One 0–100 field per category that can have a
 * percentile, the snapshot date the FMCSA login shows, and the server's
 * how-to (`overview.portal`). Mounted while open, so each opening starts from
 * the saved values.
 */
export function OwnPercentilesDialog({
  overview,
  onClose,
}: {
  overview: SmsOverviewResponse;
  onClose: () => void;
}) {
  const save = usePutOwnPercentilesMutation();
  const [serverError, setServerError] = useState<string | null>(null);
  const today = toIsoDate(new Date());
  const schema = useMemo(() => ownPercentilesSchema(today), [today]);

  const categories = overview.categories.filter((c) => !NO_PERCENTILE.has(c.status));
  const own = overview.own_percentiles;
  const saved = new Map((own.items ?? []).map((item) => [item.category_key, item.percentile]));

  const form = useForm<OwnPercentilesFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<OwnPercentilesFormValues>,
    defaultValues: {
      snapshot_date: own.status === "current" ? (own.snapshot_date ?? "") : "",
      percentiles: Object.fromEntries(
        categories.map((c) => [c.key, saved.has(c.key) ? String(saved.get(c.key)) : ""]),
      ),
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await save.mutateAsync(ownPercentilesRequest(values));
      onClose();
    } catch (error) {
      // The interceptor / mutation cache report HTTP failures; this only
      // reports a local throw. The 422 is a sentence for the user.
      logger.captureException(error, { source: "sms-record/own-percentiles" });
      setServerError(getApiErrorMessage(error, "Couldn’t save your percentiles."));
    }
  });

  const percentilesError =
    form.formState.errors.percentiles?.root?.message ??
    (form.formState.errors.percentiles as { message?: string } | undefined)?.message;
  const portal = overview.portal;

  return (
    <FormModal
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={portal?.action_label || "Enter your percentiles"}
      size="md"
      keepOnOutsidePress
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={save.isPending}>
            {save.isPending ? <Spinner className="size-4" /> : null}
            Save percentiles
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {portal?.why ? <p className="text-sm/5 text-label-secondary">{portal.why}</p> : null}
        {portal?.steps?.length ? (
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm/5 text-label">
            {portal.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        ) : null}
        {portal?.links?.length ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {portal.links.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer noopener"
                className="text-sm/5 font-medium text-primary hover:underline"
              >
                {link.label}
              </a>
            ))}
          </div>
        ) : null}

        <Form {...form}>
          <form id={FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
            <EditDateField
              control={form.control}
              name="snapshot_date"
              label="Snapshot date in your FMCSA login"
              max={today}
              required
            />
            {categories.length === 0 ? (
              <p className="text-sm/5 text-label-secondary">
                No category has a percentile to enter right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {categories.map((c) => (
                  <EditTextField
                    key={c.key}
                    control={form.control}
                    name={`percentiles.${c.key}`}
                    label={`${c.name} (threshold ${c.threshold})`}
                    inputMode="numeric"
                    sanitize={digitsOnly}
                  />
                ))}
              </div>
            )}
            <p className="text-xs/4 text-label-tertiary">
              Leave a category blank to keep Rooler’s estimate for it.
            </p>
            {percentilesError ? (
              <p role="alert" className="text-[13px]/5 text-accent-red">
                {percentilesError}
              </p>
            ) : null}
            {serverError ? (
              <p role="alert" className="text-[13px]/5 text-accent-red">
                {serverError}
              </p>
            ) : null}
          </form>
        </Form>

        {portal?.privacy ? <p className="text-xs/4 text-label-tertiary">{portal.privacy}</p> : null}
      </div>
    </FormModal>
  );
}
