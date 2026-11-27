"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Control, type Resolver } from "react-hook-form";

import {
  REHIRE_ELIGIBILITY_VALUES,
  SEPARATION_KIND_VALUES,
  convertLeaveFormSchema,
  type ConvertLeaveFormValues,
} from "@/shared/schemas";
import {
  DateField,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
  showWarningToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  useLeaveOffboardingReasonsQuery,
  useLeaveOffboardingTemplatesQuery,
} from "../../hooks/use-leave-convert-options";
import { useConvertLeaveRequestMutation } from "../../hooks/use-leave-request-mutations";
import { formatLeaveDate } from "../../lib/format";
import { CONVERT_LEAVE_DEFAULTS, preselectFromReason, toLeaveConvert } from "../../lib/leave-forms";
import { REHIRE_ELIGIBILITY_LABELS, SEPARATION_KIND_LABELS } from "../../model/type-config";
import type { LeaveRequestRead } from "../../model/types";

const DEFAULT_TEMPLATE = "__default__";

export function ConvertLeaveDialog({
  request,
  onClose,
}: {
  request: LeaveRequestRead;
  onClose: () => void;
}) {
  const [result, setResult] = useState<{ processUuid: string | null } | null>(null);
  const driver = request.driver?.full_name?.trim() || "this driver";

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {result ? (
          <>
            <DialogHeader>
              <DialogTitle>Separation started</DialogTitle>
              <DialogDescription>The offboarding for {driver} is open.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              {result.processUuid ? (
                <Button asChild>
                  <ScopedLink href={`/hr/boarding/offboarding/${result.processUuid}`}>
                    Open the separation
                  </ScopedLink>
                </Button>
              ) : null}
            </DialogFooter>
          </>
        ) : (
          <ConvertLeaveForm
            request={request}
            driver={driver}
            onCancel={onClose}
            onConverted={(processUuid) => setResult({ processUuid })}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ChoiceField({
  control,
  name,
  label,
  values,
  labels,
}: {
  control: Control<ConvertLeaveFormValues>;
  name: "separation_kind" | "rehire_eligibility";
  label: string;
  values: readonly string[];
  labels: Record<string, string>;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger id={`convert_${name}`}>
                <SelectValue placeholder="Select" />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {values.map((value) => (
                <SelectItem key={value} value={value}>
                  {labels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function DateInputField({
  control,
  name,
  label,
  description,
}: {
  control: Control<ConvertLeaveFormValues>;
  name: "effective_on" | "eligible_after_on" | "last_day_worked";
  label: string;
  description?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <DateField id={`convert_${name}`} value={field.value} onChange={field.onChange} />
          </FormControl>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function ConvertLeaveForm({
  request,
  driver,
  onCancel,
  onConverted,
}: {
  request: LeaveRequestRead;
  driver: string;
  onCancel: () => void;
  onConverted: (processUuid: string | null) => void;
}) {
  const mutation = useConvertLeaveRequestMutation();
  const reasonsQuery = useLeaveOffboardingReasonsQuery();
  const templatesQuery = useLeaveOffboardingTemplatesQuery();
  const form = useForm<ConvertLeaveFormValues>({
    resolver: zodResolver(convertLeaveFormSchema) as unknown as Resolver<ConvertLeaveFormValues>,
    defaultValues: CONVERT_LEAVE_DEFAULTS,
  });
  const reasons = reasonsQuery.data ?? [];
  const templates = templatesQuery.data ?? [];
  const rehire = form.watch("rehire_eligibility");

  const chooseReason = (uuid: string) => {
    const reason = reasons.find((r) => r.uuid === uuid);
    if (!reason) return;
    const picked = preselectFromReason(reason);
    if (picked.separation_kind) form.setValue("separation_kind", picked.separation_kind);
    if (picked.rehire_eligibility) form.setValue("rehire_eligibility", picked.rehire_eligibility);
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      const read = await mutation.mutateAsync({
        uuid: request.uuid,
        data: toLeaveConvert(values),
      });
      showSuccessToast("Separation started");
      for (const warning of read.warnings ?? []) showWarningToast(warning);
      onConverted(read.offboarding_process_uuid ?? null);
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not start the separation.");
    }
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Convert to separation</DialogTitle>
        <DialogDescription>
          Starts offboarding for {driver} from the leave of {formatLeaveDate(request.start_date)}.
        </DialogDescription>
      </DialogHeader>
      <Form {...form}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="reason_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Reason <span className="text-destructive">*</span>
                </FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);
                    chooseReason(value);
                  }}
                >
                  <FormControl>
                    <SelectTrigger id="convert_reason">
                      <SelectValue
                        placeholder={reasonsQuery.isPending ? "Loading…" : "Select a reason"}
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {reasons.map((reason) => (
                      <SelectItem key={reason.uuid} value={reason.uuid}>
                        {reason.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {reasonsQuery.isError ? (
                  <FormDescription className="text-destructive">
                    Couldn&apos;t load the reasons. You may not have access to them.
                  </FormDescription>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="reason_note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reason note</FormLabel>
                <FormControl>
                  <Textarea {...field} id="convert_reason_note" rows={2} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="template_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Template</FormLabel>
                <Select
                  value={field.value || DEFAULT_TEMPLATE}
                  onValueChange={(v) => field.onChange(v === DEFAULT_TEMPLATE ? "" : v)}
                >
                  <FormControl>
                    <SelectTrigger id="convert_template">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value={DEFAULT_TEMPLATE}>Company default</SelectItem>
                    {templates.map((template) => (
                      <SelectItem key={template.uuid} value={template.uuid}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <DateInputField
            control={form.control}
            name="effective_on"
            label="Last working day"
            description="Leave empty to use the day before the leave."
          />
          <div className="grid grid-cols-2 gap-3">
            <ChoiceField
              control={form.control}
              name="separation_kind"
              label="Kind"
              values={SEPARATION_KIND_VALUES}
              labels={SEPARATION_KIND_LABELS}
            />
            <ChoiceField
              control={form.control}
              name="rehire_eligibility"
              label="Re-hire"
              values={REHIRE_ELIGIBILITY_VALUES}
              labels={REHIRE_ELIGIBILITY_LABELS}
            />
          </div>
          {rehire === "eligible_after" ? (
            <DateInputField control={form.control} name="eligible_after_on" label="Eligible from" />
          ) : null}
          <DateInputField control={form.control} name="last_day_worked" label="Last day worked" />
          <FormField
            control={form.control}
            name="separation_note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Internal note</FormLabel>
                <FormControl>
                  <Textarea {...field} id="convert_separation_note" rows={2} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="mr-2" /> : null}
              Start separation
            </Button>
          </DialogFooter>
        </form>
      </Form>
    </>
  );
}
