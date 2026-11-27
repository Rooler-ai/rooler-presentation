"use client";

import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CirclePlus, Pencil, Trash2 } from "lucide-react";

import { useOffboardingReasonsQuery } from "@/entities/offboarding-reason";
import { ApiError, getErrorMessage, normalizeError } from "@/shared/lib/errors";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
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
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";

import {
  useCreateOffboardingReasonMutation,
  useDeleteOffboardingReasonMutation,
  useUpdateOffboardingReasonMutation,
} from "../hooks/use-offboarding-reason-mutations";
import type { OffboardingReasonRead } from "../model/types";
import {
  reasonFormToPayload,
  reasonToFormValues,
  type ReasonFormValues,
} from "../model/reason-form";

const NOT_SET = "__not_set__";

const reasonSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(120, "Use at most 120 characters"),
  separation_kind: z.string(),
  rehire: z.string(),
});

/**
 * The reasons a separation can give, under the offboarding templates. A reason
 * some separation already uses can't be deleted; it can be hidden.
 */
export function OffboardingReasonsSection() {
  const { data, isLoading } = useOffboardingReasonsQuery();
  const update = useUpdateOffboardingReasonMutation();
  const remove = useDeleteOffboardingReasonMutation();
  const canUpdate = useCan(PERMISSIONS.OFFBOARDING_TEMPLATE_UPDATE);

  const [formTarget, setFormTarget] = useState<OffboardingReasonRead | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OffboardingReasonRead | null>(null);
  const [hideOffer, setHideOffer] = useState<{
    reason: OffboardingReasonRead;
    message: string;
  } | null>(null);

  const reasons = data ?? [];

  const setActive = async (reason: OffboardingReasonRead, isActive: boolean) => {
    try {
      await update.mutateAsync({ uuid: reason.uuid, data: { is_active: isActive } });
      showSuccessToast(isActive ? "Reason shown" : "Reason hidden");
    } catch (error) {
      showApiErrorToast(error, "Could not update the reason.");
    }
  };

  const handleDelete = async (reason: OffboardingReasonRead) => {
    try {
      await remove.mutateAsync(reason.uuid);
      showSuccessToast("Reason deleted");
    } catch (error) {
      const normalized = normalizeError(error);
      if (normalized instanceof ApiError && normalized.statusCode === 409) {
        setHideOffer({ reason, message: getErrorMessage(error) });
      } else {
        showApiErrorToast(error, "Could not delete the reason.");
      }
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-label">Separation reasons</h2>
          <p className="text-sm text-label-secondary">
            Offered when a driver is offboarded. A hidden reason isn&apos;t offered any more.
          </p>
        </div>
        <Can permission={PERMISSIONS.OFFBOARDING_TEMPLATE_CREATE}>
          <Button size="sm" className="h-8" onClick={() => setFormTarget("new")}>
            <CirclePlus className="mr-2 h-4 w-4" />
            Add reason
          </Button>
        </Can>
      </header>

      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <ul className="divide-y divide-line">
          {reasons.map((reason) => (
            <li key={reason.uuid} className="flex items-center justify-between gap-4 py-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="truncate text-sm text-label">{reason.name}</span>
                {reason.code ? (
                  <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                    {reason.code}
                  </Badge>
                ) : null}
                {reason.separation_kind ? (
                  <span className="text-xs capitalize text-label-secondary">
                    {reason.separation_kind}
                  </span>
                ) : null}
                {reason.rehire_eligible !== null && reason.rehire_eligible !== undefined ? (
                  <span className="text-xs text-label-secondary">
                    {reason.rehire_eligible ? "Re-hire: eligible" : "Re-hire: review"}
                  </span>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {canUpdate ? (
                  <Switch
                    checked={reason.is_active}
                    onCheckedChange={(checked) => void setActive(reason, checked)}
                    aria-label={reason.is_active ? "Hide reason" : "Show reason"}
                  />
                ) : (
                  <Badge variant={reason.is_active ? "default" : "outline"}>
                    {reason.is_active ? "Shown" : "Hidden"}
                  </Badge>
                )}
                {canUpdate ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Edit reason"
                    onClick={() => setFormTarget(reason)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
                <Can permission={PERMISSIONS.OFFBOARDING_TEMPLATE_DELETE}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    aria-label="Delete reason"
                    onClick={() => setDeleteTarget(reason)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </Can>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReasonFormDialog target={formTarget} onClose={() => setFormTarget(null)} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => (!o ? setDeleteTarget(null) : undefined)}
        title="Delete this reason?"
        description={deleteTarget?.name ?? ""}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) void handleDelete(deleteTarget);
          setDeleteTarget(null);
        }}
      />

      <ConfirmDialog
        open={hideOffer !== null}
        onOpenChange={(o) => (!o ? setHideOffer(null) : undefined)}
        title="Hide it instead?"
        description={hideOffer?.message ?? ""}
        confirmLabel="Hide it"
        onConfirm={() => {
          if (hideOffer) void setActive(hideOffer.reason, false);
          setHideOffer(null);
        }}
      />
    </section>
  );
}

function ReasonFormDialog({
  target,
  onClose,
}: {
  target: OffboardingReasonRead | "new" | null;
  onClose: () => void;
}) {
  const create = useCreateOffboardingReasonMutation();
  const update = useUpdateOffboardingReasonMutation();
  const reason = target && target !== "new" ? target : null;
  const isPending = create.isPending || update.isPending;

  const form = useForm<ReasonFormValues>({
    resolver: zodResolver(reasonSchema) as unknown as Resolver<ReasonFormValues>,
    defaultValues: reasonToFormValues(null),
  });

  useEffect(() => {
    if (target !== null) form.reset(reasonToFormValues(reason));
  }, [target, reason, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    const payload = reasonFormToPayload(values);
    try {
      if (reason) await update.mutateAsync({ uuid: reason.uuid, data: payload });
      else await create.mutateAsync(payload);
      showSuccessToast("Reason saved");
      onClose();
    } catch (error) {
      showApiErrorToast(error, "Could not save the reason.");
    }
  });

  return (
    <Dialog open={target !== null} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{reason ? "Edit reason" : "New reason"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form id="offboarding-reason-form" onSubmit={handleSubmit} className="grid gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} autoComplete="off" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="separation_kind"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Preselect kind</FormLabel>
                  <Select
                    value={field.value || NOT_SET}
                    onValueChange={(v) => field.onChange(v === NOT_SET ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NOT_SET}>Not set</SelectItem>
                      <SelectItem value="voluntary">Voluntary</SelectItem>
                      <SelectItem value="involuntary">Involuntary</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rehire"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Preselect re-hire</FormLabel>
                  <Select
                    value={field.value || NOT_SET}
                    onValueChange={(v) => field.onChange(v === NOT_SET ? "" : v)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NOT_SET}>Not set</SelectItem>
                      <SelectItem value="eligible">Can be re-hired</SelectItem>
                      <SelectItem value="review">Needs review</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="offboarding-reason-form" disabled={isPending}>
            {isPending ? <Spinner className="mr-2" /> : null}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
