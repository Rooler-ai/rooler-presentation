"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  SubmissionDisputeStatus,
  type SubmissionDisputeQueueItem,
} from "@/shared/api/generated/models";

import { useResolveDisputeMutation } from "../../hooks/use-submission-mutations";
import { formatApDate, formatApStatus } from "../../lib/formatters";

interface ResolveDisputeFormValues {
  resolution_text: string;
}

const DISPUTE_BADGE: Record<SubmissionDisputeStatus, string> = {
  [SubmissionDisputeStatus.open]:
    "border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400",
  [SubmissionDisputeStatus.resolved]:
    "border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
};

export interface ResolveDisputeDrawerProps {
  /** The dispute to resolve; `null` keeps the drawer closed. */
  dispute: SubmissionDisputeQueueItem | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * Drawer form to resolve a submission's dispute —
 * POST /accounting/submissions/{uuid}/dispute/resolve. Shows the raised reason
 * for context and captures a resolution note; the submission stays disapproved.
 */
export function ResolveDisputeDrawer({ dispute, onOpenChange }: ResolveDisputeDrawerProps) {
  const resolveMutation = useResolveDisputeMutation();

  const form = useForm<ResolveDisputeFormValues>({
    defaultValues: { resolution_text: "" },
    mode: "onSubmit",
  });

  // Prefill with any existing resolution each time a dispute is opened.
  useEffect(() => {
    if (dispute) form.reset({ resolution_text: dispute.resolution_text ?? "" });
  }, [dispute, form]);

  const isPending = resolveMutation.isPending;

  const onSubmit = (values: ResolveDisputeFormValues) => {
    if (!dispute) return;
    const resolution = values.resolution_text.trim();
    resolveMutation.mutate(
      {
        submissionUuid: dispute.submission_uuid,
        data: { resolution_text: resolution || null },
      },
      {
        onSuccess: () => {
          showSuccessToast("Dispute resolved.");
          onOpenChange(false);
        },
        onError: (error) => showErrorToast(getErrorMessage(error)),
      },
    );
  };

  return (
    <Sheet open={Boolean(dispute)} onOpenChange={(open) => !open && onOpenChange(false)}>
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>Resolve dispute</SheetTitle>
          <SheetDescription>
            Record how this dispute was resolved. The submission stays disapproved until it is
            explicitly re-approved.
          </SheetDescription>
        </SheetHeader>

        {dispute ? (
          <div className="flex flex-col gap-4 px-4 py-4">
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">
                  {dispute.reason_code ? formatApStatus(dispute.reason_code) : "Dispute"}
                </span>
                <Badge className={cn("font-medium", DISPUTE_BADGE[dispute.status])}>
                  {formatApStatus(dispute.status)}
                </Badge>
              </div>
              {dispute.reason_text ? (
                <p className="text-sm text-muted-foreground">{dispute.reason_text}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                Opened {formatApDate(dispute.opened_at)}
                {dispute.submission_reference ? ` · ${dispute.submission_reference}` : ""}
              </p>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
                <FormField
                  control={form.control}
                  name="resolution_text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Resolution</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={4}
                          placeholder="Describe how the dispute was resolved…"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <SheetFooter className="px-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Resolving…
                      </>
                    ) : (
                      "Resolve dispute"
                    )}
                  </Button>
                </SheetFooter>
              </form>
            </Form>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
