"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PostAccidentTestRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EditSelectField, EditTextareaField, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useCorrectPostAccidentTestMutation,
  useRecordPostAccidentTestMutation,
} from "../../hooks/use-crash-mutations";
import { useCrashDetailQuery } from "../../hooks/use-crash-queries";
import {
  crashTimeZone,
  crashZoneLabel,
  fromZoneWallTime,
  toZoneWallTime,
} from "../../lib/crash-format";
import {
  POST_ACCIDENT_TEST_KIND_LABELS,
  alcoholPastStop,
  isCollectedLate,
  recordTestErrorField,
  recordTestFormSchema,
  toCrashTestCorrection,
  toPostAccidentTestUpdate,
  type RecordTestContext,
  type RecordTestFormValues,
} from "../../lib/record-test-form";
import { CrashZonedDateTimeField } from "./crash-zoned-date-time-field";

const EMPTY: Omit<RecordTestFormValues, "status" | "collected"> = {
  lateReason: "",
  reason: "",
  refusalNote: "",
  correctionReason: "",
};

const asDate = (value: string | null | undefined): Date | null => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/**
 * Record a post-accident test — or, with `mode="correct"`, correct a recorded
 * one with why (handoff 41 item 9). Done takes the collection time on the
 * crash's clock (labelled with its zone, starting at now, no day before the
 * crash) and, past the due time, "Why it was late"; not done takes why;
 * "Driver refused" shows only with `drug_test:order`. Past the 8-hour stop an
 * alcohol test offers only Not done. The server's sentences land under their
 * field; anything else shows above the buttons.
 */
export function RecordTestDialog({
  crashUuid,
  test,
  onOpenChange,
  mode = "record",
}: {
  crashUuid: string;
  /** The test being recorded; null closes the dialog. */
  test: PostAccidentTestRead | null;
  onOpenChange: (open: boolean) => void;
  mode?: "record" | "correct";
}) {
  const correcting = mode === "correct";
  const crash = useCrashDetailQuery(crashUuid).data;
  const canOrderTests = useCan(PERMISSIONS.DRUG_TEST_ORDER);
  const record = useRecordPostAccidentTestMutation(crashUuid);
  const correct = useCorrectPostAccidentTestMutation(crashUuid);
  const pending = record.isPending || correct.isPending;
  const [formError, setFormError] = useState<string | null>(null);

  // "Now" is taken when the dialog opens, so the defaults and the rules agree.
  const [openedAt, setOpenedAt] = useState(() => new Date());
  const timeZone = crashTimeZone(crash);
  const context = useMemo<RecordTestContext>(
    () => ({
      now: openedAt,
      occurredAt: asDate(crash?.occurred_at),
      kind: test?.kind ?? "",
      dueBy: asDate(test?.due_by),
      stopBy: asDate(test?.stop_by),
      toInstant: (wall) => fromZoneWallTime(wall, timeZone),
      correcting,
    }),
    [openedAt, crash?.occurred_at, test, timeZone, correcting],
  );

  // The rules depend on the test and the moment it opened: the resolver reads them at submit time.
  const contextRef = useRef(context);
  useEffect(() => {
    contextRef.current = context;
  }, [context]);
  const resolver: Resolver<RecordTestFormValues> = (values, resolverContext, options) =>
    (
      zodResolver(
        recordTestFormSchema(contextRef.current),
      ) as unknown as Resolver<RecordTestFormValues>
    )(values, resolverContext, options);
  const form = useForm<RecordTestFormValues>({
    resolver,
    defaultValues: { status: "done", collected: "", ...EMPTY },
  });
  const status = useWatch({ control: form.control, name: "status" });
  const collected = useWatch({ control: form.control, name: "collected" });

  const onlyNotDone = !correcting && alcoholPastStop(context.kind, context.stopBy, context.now);
  const statusOptions = useMemo(
    () => [
      ...(onlyNotDone ? [] : [{ value: "done", label: "Done" }]),
      { value: "not_done", label: "Not done" },
      ...(!correcting && canOrderTests ? [{ value: "refused", label: "Driver refused" }] : []),
    ],
    [onlyNotDone, correcting, canOrderTests],
  );

  useEffect(() => {
    if (!test) return;
    const now = new Date();
    setOpenedAt(now);
    setFormError(null);
    const pastStop = !correcting && alcoholPastStop(test.kind, asDate(test.stop_by), now);
    const collectedAt = correcting && test.collected_at ? test.collected_at : now;
    form.reset({
      status: correcting
        ? test.status === "done"
          ? "done"
          : "not_done"
        : test.reason_needed || pastStop
          ? "not_done"
          : "done",
      collected: toZoneWallTime(collectedAt, timeZone),
      ...EMPTY,
      lateReason: correcting ? (test.late_reason ?? "") : "",
      reason: correcting ? (test.not_done_reason ?? "") : "",
    });
    // Re-seed only when another test opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [test?.uuid, correcting]);

  const late = status === "done" && isCollectedLate(context.toInstant(collected), context.dueBy);
  const minDay = context.occurredAt
    ? toZoneWallTime(context.occurredAt, timeZone).slice(0, 10)
    : undefined;
  const maxDay = toZoneWallTime(context.now, timeZone).slice(0, 10);

  // The HTTP failure itself is reported by the axios interceptor; this only places the words.
  const onError = (error: unknown) => {
    const message = getApiErrorMessage(
      error,
      correcting ? "Couldn't correct the test." : "Couldn't record the test.",
    );
    const field = recordTestErrorField(message);
    if (field) form.setError(field, { message }, { shouldFocus: true });
    else setFormError(message);
  };

  const onSubmit = form.handleSubmit((values) => {
    if (!test) return;
    setFormError(null);
    if (correcting)
      correct.mutate(
        { testUuid: test.uuid, body: toCrashTestCorrection(values, context) },
        { onSuccess: () => onOpenChange(false), onError },
      );
    else
      record.mutate(
        { testUuid: test.uuid, body: toPostAccidentTestUpdate(values, context) },
        { onSuccess: () => onOpenChange(false), onError },
      );
  });

  const kind = test ? (POST_ACCIDENT_TEST_KIND_LABELS[test.kind] ?? test.kind) : "Test";
  const driver = test?.driver?.full_name;
  const title = [correcting ? `Correct the ${kind.toLowerCase()}` : kind, driver]
    .filter(Boolean)
    .join(" · ");

  return (
    <FormModal
      open={test !== null}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={title}
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-20 gap-1.5 rounded-xl px-4"
            disabled={pending}
            onClick={() => void onSubmit()}
          >
            {pending ? <Spinner className="size-4" /> : null}
            {correcting ? "Save the correction" : "Record the test"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <EditSelectField
            control={form.control}
            name="status"
            label="Was the test done?"
            options={statusOptions}
            disabled={pending}
            required
          />
          {onlyNotDone ? (
            <p className="text-xs/4 font-medium text-label-secondary">
              After 8 hours an alcohol test isn’t given. Record why it wasn’t done.
            </p>
          ) : null}
          {status === "done" ? (
            <>
              <FormField
                control={form.control}
                name="collected"
                render={({ field, fieldState }) => (
                  <FormItem className="flex flex-col gap-1.5">
                    <span className="text-[13px] text-label-secondary">When it was collected</span>
                    <FormControl>
                      <CrashZonedDateTimeField
                        value={field.value}
                        onChange={field.onChange}
                        zoneLabel={crashZoneLabel(crash)}
                        min={minDay}
                        max={maxDay}
                        invalid={Boolean(fieldState.error)}
                        disabled={pending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {late ? (
                <EditTextareaField
                  control={form.control}
                  name="lateReason"
                  label="Why it was late"
                  placeholder="At least 10 characters"
                  disabled={pending}
                />
              ) : null}
            </>
          ) : status === "not_done" ? (
            <EditTextareaField
              control={form.control}
              name="reason"
              label="Why it wasn’t done"
              placeholder="At least 10 characters"
              disabled={pending}
            />
          ) : (
            <EditTextareaField
              control={form.control}
              name="refusalNote"
              label="Note (only the designated employer representative sees it)"
              disabled={pending}
            />
          )}
          {correcting ? (
            <EditTextareaField
              control={form.control}
              name="correctionReason"
              label="Why it’s being corrected"
              placeholder="At least 10 characters"
              disabled={pending}
            />
          ) : null}
          {formError ? (
            <p role="alert" className="text-[13px]/5 font-medium text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
