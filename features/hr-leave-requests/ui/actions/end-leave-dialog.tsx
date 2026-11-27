"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";

import { endLeaveFormSchema, type EndLeaveFormValues } from "@/shared/schemas";
import { DateField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { useEndLeaveRequestMutation } from "../../hooks/use-leave-request-mutations";
import { formatLeaveDate, localTodayIso } from "../../lib/format";
import type { LeaveRequestRead, ReturnCheck } from "../../model/types";
import { ReturnChecklist } from "./return-checklist";

interface EndLeaveDialogProps {
  request: LeaveRequestRead;
  onClose: () => void;
}

/** End leave, then the checklist the answer brings back. */
export function EndLeaveDialog({ request, onClose }: EndLeaveDialogProps) {
  const [checklist, setChecklist] = useState<ReturnCheck[] | null>(null);
  const driver = request.driver?.full_name?.trim() || "this driver";

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        {checklist ? (
          <>
            <DialogHeader>
              <DialogTitle>Leave ended</DialogTitle>
              <DialogDescription>
                The dispatch status for {driver} is back. Review the return checklist.
              </DialogDescription>
            </DialogHeader>
            <ReturnChecklist items={checklist} />
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <EndLeaveForm
            request={request}
            driver={driver}
            onCancel={onClose}
            onEnded={setChecklist}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EndLeaveForm({
  request,
  driver,
  onCancel,
  onEnded,
}: {
  request: LeaveRequestRead;
  driver: string;
  onCancel: () => void;
  onEnded: (checklist: ReturnCheck[]) => void;
}) {
  const mutation = useEndLeaveRequestMutation();
  const form = useForm<EndLeaveFormValues>({
    resolver: zodResolver(endLeaveFormSchema) as unknown as Resolver<EndLeaveFormValues>,
    defaultValues: { returned_on: localTodayIso() },
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      const read = await mutation.mutateAsync({
        uuid: request.uuid,
        data: { returned_on: values.returned_on },
      });
      showSuccessToast("Leave ended");
      onEnded(read.return_checklist ?? []);
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not end the leave.");
    }
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>End leave for {driver}?</DialogTitle>
        <DialogDescription>
          Expected back {formatLeaveDate(request.end_date)}. This restores the dispatch status and
          checks the CDL and medical card.
        </DialogDescription>
      </DialogHeader>
      <Form {...form}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="returned_on"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Return date</FormLabel>
                <FormControl>
                  <DateField
                    id="returned_on"
                    value={field.value}
                    onChange={field.onChange}
                    min={request.start_date}
                    max={localTodayIso()}
                  />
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
              End leave
            </Button>
          </DialogFooter>
        </form>
      </Form>
    </>
  );
}
