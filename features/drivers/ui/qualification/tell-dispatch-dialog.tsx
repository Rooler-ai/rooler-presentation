"use client";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { BannerDriver } from "@/shared/api/generated/models";
import { httpStatusOf } from "@/shared/lib";
import { dispatchNoticeFormSchema, type DispatchNoticeFormValues } from "@/shared/schemas";
import { FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useCreateDispatchNoticeMutation } from "../../hooks/use-drivers-qualification";
import { dispatchNoticeToastMessage, reasonKeysFor } from "../../lib/qualification";

const FORM_ID = "drivers-tell-dispatch-form";

export interface TellDispatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Who can be told about — the banner's drivers, or the one row. */
  drivers: BannerDriver[];
  /** Ticked when the dialog opens; defaults to every driver. */
  initialSelected?: string[];
  /** The banner's `reason_keys`: the request sends only these (of the ticked drivers' reasons). */
  allowedReasonKeys?: string[];
}

/**
 * "Tell dispatch" (`POST /drivers/dispatch-notices`): each ticked driver's
 * dispatcher — or, with none, their managing team — hears that the driver
 * can't be given a load, in the app and on Telegram. It only informs: the
 * dispatch guard is what refuses the load.
 *
 * 409 (already told today about this set) and 422 (someone is no longer
 * blocked, a reason no longer applies, nobody to tell) show the server's
 * sentence and close the dialog — the summary and list refetch either way.
 */
export function TellDispatchDialog({
  open,
  onOpenChange,
  drivers,
  initialSelected,
  allowedReasonKeys,
}: TellDispatchDialogProps) {
  const notice = useCreateDispatchNoticeMutation();
  const form = useForm<DispatchNoticeFormValues>({
    resolver: zodResolver(
      dispatchNoticeFormSchema,
    ) as unknown as Resolver<DispatchNoticeFormValues>,
    defaultValues: { driver_uuids: [] },
  });
  const { reset } = form;

  useEffect(() => {
    if (open) reset({ driver_uuids: initialSelected ?? drivers.map((d) => d.uuid) });
  }, [open, reset, drivers, initialSelected]);

  const onSubmit = async (values: DispatchNoticeFormValues) => {
    const reasonKeys = reasonKeysFor(drivers, values.driver_uuids, allowedReasonKeys);
    try {
      const read = await notice.mutateAsync({
        driver_uuids: values.driver_uuids,
        ...(reasonKeys.length > 0 ? { reason_keys: reasonKeys } : {}),
      });
      showSuccessToast(dispatchNoticeToastMessage(read));
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Couldn’t tell dispatch.");
      const status = httpStatusOf(error);
      // The set we showed is out of date; the refetched summary is the truth.
      if (status === 409 || status === 422) onOpenChange(false);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!notice.isPending) onOpenChange(next);
      }}
      title="Tell dispatch"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => onOpenChange(false)}
            disabled={notice.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={notice.isPending}
          >
            {notice.isPending ? <Spinner className="size-4" /> : null}
            Tell dispatch
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
          noValidate
        >
          <p className="text-sm/5 text-label-secondary">
            Each driver&apos;s dispatcher (or their managing team) is told in the app and on
            Telegram that the driver can&apos;t be given a load until this is fixed.
          </p>
          <FormField
            control={form.control}
            name="driver_uuids"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-2">
                <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
                  {drivers.map((driver) => {
                    const checked = field.value.includes(driver.uuid);
                    return (
                      <li key={driver.uuid}>
                        <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2.5">
                          <Checkbox
                            checked={checked}
                            disabled={notice.isPending}
                            className="mt-0.5"
                            onCheckedChange={(next) =>
                              field.onChange(
                                next === true
                                  ? [...field.value, driver.uuid]
                                  : field.value.filter((uuid) => uuid !== driver.uuid),
                              )
                            }
                          />
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm/5 font-semibold text-label">
                              {driver.name}
                            </span>
                            {driver.reasons && driver.reasons.length > 0 ? (
                              <span className="text-sm/5 text-label-tertiary">
                                {driver.reasons.map((reason) => reason.label).join(" · ")}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}
