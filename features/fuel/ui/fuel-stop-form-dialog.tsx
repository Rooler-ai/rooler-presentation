"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import { CompanyField, setCompanyChoiceError } from "@/shared/ui";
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
import { Input } from "@/shared/ui/components/input";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { useFuelStopQuery, useCreateFuelStopMutation, useUpdateFuelStopMutation } from "../hooks";
import {
  fuelStopCreateFormSchema,
  fuelStopFormSchema,
  fuelStopFormValuesToCreate,
  fuelStopFormValuesToUpdate,
  fuelStopToFormValues,
  parseFuelStopConflict,
  type FuelStopConflictDetail,
  type FuelStopFormValues,
} from "../lib/fuel-stop-form.schema";

export interface FuelStopFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this stop; otherwise it creates a new one. */
  stopUuid?: string | null;
}

/**
 * Manual create/edit of a fuel stop (BAC-333). Fuel stops are per company:
 * under several selected companies the create form asks which company the
 * stop is added to (`CompanyField` + `withCompanyUuid`); under one it is
 * preset and hidden. The catalog key is the chain's own store number, unique
 * within the company: a duplicate create 409s with the existing stop's uuid,
 * which powers the "edit that one instead" switch below.
 */
export function FuelStopFormDialog({
  open,
  onOpenChange,
  stopUuid = null,
}: FuelStopFormDialogProps) {
  // A 409 can hand us a different uuid to edit — that override lives here.
  const [editUuid, setEditUuid] = useState<string | null>(stopUuid);
  const [conflict, setConflict] = useState<FuelStopConflictDetail | null>(null);

  const isEdit = Boolean(editUuid);
  const stopQuery = useFuelStopQuery(open ? editUuid : null);
  const createMutation = useCreateFuelStopMutation();
  const updateMutation = useUpdateFuelStopMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<FuelStopFormValues>({
    // The create form also validates the target company; an edit leaves it alone.
    resolver: zodResolver(isEdit ? fuelStopFormSchema : fuelStopCreateFormSchema),
    defaultValues: fuelStopToFormValues(null),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Track the target across opens; prefill once the edit read lands.
  useEffect(() => {
    if (!open) return;
    setEditUuid(stopUuid);
    setConflict(null);
    if (!stopUuid) form.reset(fuelStopToFormValues(null));
  }, [open, stopUuid, form]);

  useEffect(() => {
    if (open && editUuid && stopQuery.data) {
      form.reset(fuelStopToFormValues(stopQuery.data));
    }
  }, [open, editUuid, stopQuery.data, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) {
      form.reset(fuelStopToFormValues(null));
      setConflict(null);
    }
    onOpenChange(value);
  };

  const handleSubmit = async (values: FuelStopFormValues) => {
    setConflict(null);
    try {
      if (isEdit && editUuid) {
        if (!stopQuery.data) return;
        const patch = fuelStopFormValuesToUpdate(values, stopQuery.data);
        if (!patch) {
          // An empty PATCH body is a 422 on the backend — don't send one.
          toast.info("Nothing to change.");
          return;
        }
        await updateMutation.mutateAsync({ uuid: editUuid, data: patch });
        toast.success("Station updated.");
      } else {
        await createMutation.mutateAsync(
          withCompanyUuid(fuelStopFormValuesToCreate(values), values.company_uuid, singleCompanyId),
        );
        toast.success("Station added.");
      }
      handleOpenChange(false);
    } catch (error) {
      const conflictDetail = parseFuelStopConflict(error);
      if (conflictDetail) {
        setConflict(conflictDetail);
        return;
      }
      // "Needs exactly one company" lands on the company field, not in a toast.
      if (setCompanyChoiceError(error, form.setError)) return;
      showApiErrorToast(error, "Could not save the station.");
    }
  };

  const switchToConflictTarget = () => {
    if (!conflict) return;
    setEditUuid(conflict.existing_uuid);
    setConflict(null);
    // The stop query refetches for the new uuid and prefills via the effect.
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit station" : "Add station"}</DialogTitle>
          <DialogDescription>
            Fuel stops are per company: what you add here only that company sees and routes against.
            Use the chain&apos;s own store number as the Stop ID — imports dedupe on it.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-6">
            <div className="space-y-4">
              {/* Create only: a stop never moves company. Hidden with the value
                  preset while one company resolves. */}
              {isEdit ? null : <CompanyField variant="stacked" />}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fuel_stop_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stop ID</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g. 471" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="chain"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Chain</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="loves / pilot / ta" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="station_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Station name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Love's Travel Stop #471" autoComplete="off" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="street_address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Street address</FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="off" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input {...field} autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="TX or Texas" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="zip"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ZIP</FormLabel>
                      <FormControl>
                        <Input {...field} autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="lat"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Latitude</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="decimal" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lng"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Longitude</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="decimal" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="current_price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Price (CPG)</FormLabel>
                      <FormControl>
                        <Input {...field} inputMode="decimal" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Plain <p>: FormDescription needs a FormField context and this
                  note spans the whole form. */}
              <p className="text-sm text-label-tertiary">
                Left empty, coordinates are geocoded from the address within seconds. Prices are
                append-only history — an emptied price field leaves the current one untouched.
              </p>
            </div>

            {conflict ? (
              <div className="flex flex-col gap-2 rounded-xl border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-sm text-label">
                <p>
                  {conflict.message}
                  {conflict.existing_is_deleted
                    ? " The existing entry is soft-deleted, which is why searching doesn't find it."
                    : null}
                </p>
                {!conflict.existing_is_deleted && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="self-start"
                    onClick={switchToConflictTarget}
                  >
                    Edit the existing station instead
                  </Button>
                )}
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || (isEdit && stopQuery.isLoading)}>
                {isSubmitting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {isEdit ? "Save changes" : "Add station"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
