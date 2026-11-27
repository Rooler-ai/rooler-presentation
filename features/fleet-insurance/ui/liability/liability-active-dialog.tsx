"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm, type Resolver } from "react-hook-form";

import type { LiabilityCheckRead } from "@/shared/api/generated/models";
import {
  liabilityActiveAnswerFormSchema,
  type LiabilityActiveAnswerFormValues,
} from "@/shared/schemas";
import { showSuccessToast, ScopedLink } from "@/shared/ui";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { formatDate } from "@/shared/lib/format";

import { useCanReadCoverages, useCoveragesQuery } from "../../hooks/use-coverages";
import { useAnswerLiabilityCheckMutation } from "../../hooks/use-liability";
import { COVERAGES_NO_ACCESS_HINT } from "../../lib/coverages";

/** "It's active" — name the company's auto liability coverage that is in force. */
export function LiabilityActiveDialog({
  check,
  open,
  onOpenChange,
}: {
  check: LiabilityCheckRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const coveragesQuery = useCoveragesQuery({ enabled: open });
  const canReadCoverages = useCanReadCoverages();
  const answer = useAnswerLiabilityCheckMutation();
  const coverages = useMemo(
    () =>
      (coveragesQuery.data ?? [])
        .filter((c) => c.kind === "auto_liability")
        .sort((a, b) => Number(b.active) - Number(a.active)),
    [coveragesQuery.data],
  );

  const form = useForm<LiabilityActiveAnswerFormValues>({
    resolver: zodResolver(
      liabilityActiveAnswerFormSchema,
    ) as unknown as Resolver<LiabilityActiveAnswerFormValues>,
    defaultValues: { coverage_uuid: check.coverage?.uuid ?? "", note: check.note ?? "" },
  });

  useEffect(() => {
    if (open) form.reset({ coverage_uuid: check.coverage?.uuid ?? "", note: check.note ?? "" });
  }, [open, check.coverage?.uuid, check.note, form]);

  // One coverage only: pick it for the person.
  useEffect(() => {
    const only = coverages.length === 1 ? coverages[0] : undefined;
    if (open && only && !form.getValues("coverage_uuid")) form.setValue("coverage_uuid", only.uuid);
  }, [open, coverages, form]);

  const onSubmit = (values: LiabilityActiveAnswerFormValues) => {
    answer.mutate(
      {
        checkUuid: check.uuid,
        data: { answer: "active", coverage_uuid: values.coverage_uuid, note: values.note || null },
      },
      {
        onSuccess: () => {
          showSuccessToast("Recorded: the liability coverage is active.");
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (answer.isPending ? undefined : onOpenChange(next))}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>The liability coverage is active</DialogTitle>
          <DialogDescription>
            Pick the coverage that is in force. The check stays open until FMCSA’s files show the
            filing, then it clears by itself.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="coverage_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Auto liability coverage</FormLabel>
                  {!canReadCoverages ? (
                    <p className="text-sm text-label-secondary">{COVERAGES_NO_ACCESS_HINT}</p>
                  ) : coveragesQuery.isPending ? (
                    <p className="flex items-center gap-2 text-sm text-label-secondary">
                      <Spinner className="size-4" aria-hidden /> Loading coverages…
                    </p>
                  ) : coveragesQuery.isError ? (
                    <p className="text-sm text-accent-red">
                      Couldn’t load the coverages.{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => void coveragesQuery.refetch()}
                      >
                        Try again
                      </button>
                    </p>
                  ) : coverages.length === 0 ? (
                    <p className="text-sm text-label-secondary">
                      The company has no auto liability coverage yet.{" "}
                      <ScopedLink
                        href={`/fleet/insurance?tab=policies`}
                        className="text-label underline"
                      >
                        Add it on the Policies tab
                      </ScopedLink>{" "}
                      first.
                    </p>
                  ) : (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={answer.isPending}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Pick a coverage" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {coverages.map((c) => (
                          <SelectItem key={c.uuid} value={c.uuid}>
                            {c.insurer_name}
                            {c.policy_number ? ` · ${c.policy_number}` : ""}
                            {c.effective_from ? ` · from ${formatDate(c.effective_from)}` : ""}
                            {c.active ? "" : " (inactive)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={2}
                      placeholder="e.g. Agent confirmed by phone"
                      disabled={answer.isPending}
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
                onClick={() => onOpenChange(false)}
                disabled={answer.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={answer.isPending || coverages.length === 0}>
                {answer.isPending ? <Spinner className="me-2 size-4" aria-hidden /> : null}
                It’s active
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
