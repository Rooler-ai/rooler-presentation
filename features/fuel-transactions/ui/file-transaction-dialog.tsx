"use client";

import { useEffect, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { CompanySummary, TransactionAssignRequest } from "@/shared/api/generated/models";
import { useSingleCompanyId } from "@/shared/tenancy";
import { EntitySelect, SegmentedControl, showApiErrorToast, showSuccessToast } from "@/shared/ui";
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
  ASSIGN_TARGETS,
  ASSIGN_TARGET_LABELS,
  assignToCompanyBody,
  assignToCompanySchema,
  emptyAssignToCompanyValues,
  type AssignTarget,
  type AssignToCompanyFormValues,
} from "../model/assign-to-company.schema";

const TARGET_OPTIONS = ASSIGN_TARGETS.map((value) => ({
  value,
  label: ASSIGN_TARGET_LABELS[value],
}));

export interface FileTransactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Assign purchase" / "Assign toll". */
  title: string;
  /** Which row is being filed — amount, card / agency, date. */
  description: ReactNode;
  /** "purchase" / "toll" — the hint names the row's date by it. */
  noun: string;
  /** The request: resolves to the filed row, whose `company` names the toast. */
  onAssign: (body: TransactionAssignRequest) => Promise<{ company?: CompanySummary | null }>;
  isPending: boolean;
}

/**
 * Files an unassigned fuel purchase or toll: under a company picked directly,
 * or under the company a truck / driver was at on the row's date. Every
 * accessible company is offered — not only the selected ones — because an
 * unassigned row is org-wide and may belong anywhere the operator works.
 *
 * The success toast is the confirmation: an assigned row leaves the
 * Unassigned view, and under `?company=<B>` a row filed to A leaves the list.
 *
 * Generic over the request so fuel and tolls share one form; a slice outside
 * them should lift this file (and its schema) into `shared/` first.
 */
export function FileTransactionDialog({
  open,
  onOpenChange,
  title,
  description,
  noun,
  onAssign,
  isPending,
}: FileTransactionDialogProps) {
  // Under one selected company that company is the likely answer — preset it.
  const singleCompanyId = useSingleCompanyId();
  const form = useForm<AssignToCompanyFormValues>({
    resolver: zodResolver(assignToCompanySchema),
    defaultValues: emptyAssignToCompanyValues(singleCompanyId),
  });

  // A fresh form per opening: the previous row's picks must not carry over.
  useEffect(() => {
    if (open) form.reset(emptyAssignToCompanyValues(singleCompanyId));
  }, [open, singleCompanyId, form]);

  const target = form.watch("target");

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const filed = await onAssign(assignToCompanyBody(values));
      const companyName = filed.company?.name?.trim();
      showSuccessToast(companyName ? `Assigned to ${companyName}` : "Assigned");
      onOpenChange(false);
    } catch (error) {
      // 422 pool unit / unit-company mismatch, 403 inaccessible company, 409
      // already charged — the backend's sentence says which.
      showApiErrorToast(error, "Failed to assign");
    }
  });

  const unitHint = (unit: "truck" | "driver") =>
    `Filed under the company this ${unit} was at on the ${noun}'s date. A ${unit} that was in the pool that day can't file it — pick the company instead.`;

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="target"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>File by</FormLabel>
                  <FormControl>
                    <SegmentedControl<AssignTarget>
                      value={field.value}
                      onValueChange={field.onChange}
                      options={TARGET_OPTIONS}
                      ariaLabel="File by"
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {target === "company" ? (
              <FormField
                control={form.control}
                name="company_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="company"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        placeholder="Choose a company"
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : target === "truck" ? (
              <FormField
                control={form.control}
                name="truck_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Truck</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="truck"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        placeholder="Choose a truck"
                        // Out-of-service trucks still bought fuel / crossed tolls.
                        params={{ allowUnavailable: true }}
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormDescription>{unitHint("truck")}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <FormField
                control={form.control}
                name="driver_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Driver</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="driver"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        placeholder="Choose a driver"
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormDescription>{unitHint("driver")}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Assigning…" : "Assign"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
