"use client";

import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { Switch } from "@/shared/ui/components/switch";
import { Spinner } from "@/shared/ui/components/spinner";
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
  CompanyField,
  DateField,
  EntitySelect,
  setCompanyChoiceError,
  showApiErrorToast,
} from "@/shared/ui";
import { AssigneeSelect } from "@/entities/member";
import { cn } from "@/shared/lib/cn";
import {
  useSingleCompanyId,
  useResetOnCompanyChange,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";

import {
  maintenanceDefaultValues,
  maintenanceFormSchema,
  maintenanceFormValuesToRequest,
  type MaintenanceFormValues,
} from "../model/maintenance-form-schema";
import { useBulkCreateMaintenanceMutation } from "../hooks/use-maintenance-mutations";
import { getVehiclePickError } from "../lib/vehicle-pick-error";

export interface MaintenanceFormProps {
  onCancel: () => void;
  onSaved: () => void;
  /** `yyyy-MM-dd` to pre-fill "Next due" — set when the form opens from a calendar day. */
  initialDueDate?: string;
}

/** Compact validation message (smaller than the default FormMessage). */
function FieldError({ className }: { className?: string }) {
  return <FormMessage className={cn("text-[11px] leading-tight", className)} />;
}

export function MaintenanceForm({ onCancel, onSaved, initialDueDate }: MaintenanceFormProps) {
  const createMutation = useBulkCreateMaintenanceMutation();

  const form = useForm<MaintenanceFormValues>({
    resolver: zodResolver(maintenanceFormSchema) as unknown as Resolver<MaintenanceFormValues>,
    defaultValues: { ...maintenanceDefaultValues(), next_due_date: initialDueDate ?? "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const { control, watch, setValue, setError } = form;
  const singleCompanyId = useSingleCompanyId();
  const companyUuid = useTargetCompanyUuid(useWatch({ control, name: "company_uuid" }) || null);

  // Vehicles and a procedure picked for one company are a 400 under another,
  // and the assignee must have access to the company, so the operator's company
  // change (not the field's own preset) empties them.
  useResetOnCompanyChange(form, ["truck_uuids", "trailer_uuids"], []);
  useResetOnCompanyChange(form, ["procedure_category_uuid", "procedure_uuid", "assignee_uuid"], "");
  const categoryUuid = watch("procedure_category_uuid");
  const trackByDate = watch("track_by_date");
  const trackByMiles = watch("track_by_miles");
  const isRecurring = watch("is_recurring");
  // The "at least one tracking method" rule is attached to track_by_date in the
  // schema; surface it once at the group level so both cards reflect it.
  const trackingError = form.formState.errors.track_by_date?.message as string | undefined;

  const isBusy = createMutation.isPending || form.formState.isSubmitting;

  const handleValidSubmit = async (values: MaintenanceFormValues) => {
    try {
      const created = await createMutation.mutateAsync(
        withCompanyUuid(
          maintenanceFormValuesToRequest(values),
          values.company_uuid,
          singleCompanyId,
        ),
      );
      toast.success(
        created.length === 1
          ? "Maintenance created"
          : `${created.length} maintenance items created — one per vehicle`,
      );
      onSaved();
    } catch (error) {
      if (setCompanyChoiceError(error, setError)) return;
      // The form keeps its state and nothing was created (all-or-nothing): a
      // 400 about the vehicles — another company's, or one in the pool — lands
      // under the pickers, where the user removes that chip and submits again.
      const vehicleError = getVehiclePickError(error);
      if (vehicleError) {
        setError("truck_uuids", { type: "server", message: vehicleError });
        return;
      }
      showApiErrorToast(error, "Failed to create maintenance");
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleValidSubmit)} className="flex flex-col gap-6">
        <div className="space-y-4">
          <CompanyField />
          <FormField
            control={control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Name <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="Maintenance name" autoComplete="off" {...field} />
                </FormControl>
                <FieldError />
              </FormItem>
            )}
          />

          {/* One item per vehicle: trucks and trailers mix, every other field is
              shared by all of them. At least one, at most 200 in total. Each
              picker takes the full width — the chips of a fleet need the room. */}
          <FormField
            control={control}
            name="truck_uuids"
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>
                  Trucks <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <EntitySelect
                    multiple
                    entityType="truck"
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="Select trucks"
                    params={{ companyUuid, allowUnavailable: true }}
                    disabled={!companyUuid}
                  />
                </FormControl>
                <FieldError />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="trailer_uuids"
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>Trailers</FormLabel>
                <FormControl>
                  <EntitySelect
                    multiple
                    entityType="trailer"
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="Select trailers"
                    params={{ companyUuid, allowUnavailable: true }}
                    disabled={!companyUuid}
                  />
                </FormControl>
                <FieldError />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 items-start gap-3">
            <FormField
              control={control}
              name="procedure_category_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="procedure_category"
                      params={{ companyUuid }}
                      value={field.value || null}
                      onChange={(uuid) => {
                        field.onChange(uuid ?? "");
                        setValue("procedure_uuid", "");
                      }}
                      allowNone
                      placeholder="Select category"
                    />
                  </FormControl>
                  <FieldError />
                </FormItem>
              )}
            />
            <FormField
              control={control}
              name="procedure_uuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Procedure</FormLabel>
                  <FormControl>
                    <EntitySelect
                      entityType="procedure"
                      value={field.value || null}
                      onChange={(uuid) => field.onChange(uuid ?? "")}
                      allowNone
                      disabled={!categoryUuid}
                      placeholder={categoryUuid ? "Select procedure" : "Select category first"}
                      params={{ category_uuid: categoryUuid || undefined, companyUuid }}
                    />
                  </FormControl>
                  <FieldError />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={control}
            name="assignee_uuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assignee</FormLabel>
                <FormControl>
                  <AssigneeSelect
                    value={field.value || null}
                    onChange={(uuid) => field.onChange(uuid ?? "")}
                    companyUuid={companyUuid}
                    placeholder="Select assignee"
                  />
                </FormControl>
                <FieldError />
              </FormItem>
            )}
          />

          {/* Tracking method — backend requires at least one of date / miles */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                Tracking method <span className="text-destructive">*</span>
              </span>
              {trackingError ? (
                <span className="text-[11px] leading-tight text-destructive">{trackingError}</span>
              ) : null}
            </div>

            {/* Tracking by date */}
            <FormField
              control={control}
              name="track_by_date"
              render={({ field }) => (
                <FormItem
                  className={cn("rounded-lg border p-3", trackingError && "border-destructive")}
                >
                  <div className="flex items-center justify-between">
                    <FormLabel className="cursor-pointer">Track by date</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </div>
                  {trackByDate ? (
                    <div className="mt-3 space-y-3">
                      <FormField
                        control={control}
                        name="next_due_date"
                        render={({ field: f }) => (
                          <FormItem>
                            <FormLabel>
                              Next due date <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <DateField
                                value={f.value}
                                onChange={f.onChange}
                                placeholder="Pick a date"
                              />
                            </FormControl>
                            <FieldError />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 items-start gap-3">
                        <FormField
                          control={control}
                          name="date_interval_days"
                          render={({ field: f }) => (
                            <FormItem>
                              <FormLabel>
                                Interval (days)
                                {isRecurring ? <span className="text-destructive"> *</span> : null}
                              </FormLabel>
                              <FormControl>
                                <Input inputMode="numeric" placeholder="e.g. 90" {...f} />
                              </FormControl>
                              <FieldError />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={control}
                          name="date_advance_notice_days"
                          render={({ field: f }) => (
                            <FormItem>
                              <FormLabel>Advance notice (days)</FormLabel>
                              <FormControl>
                                <Input inputMode="numeric" placeholder="e.g. 14" {...f} />
                              </FormControl>
                              <FieldError />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  ) : null}
                </FormItem>
              )}
            />

            {/* Tracking by miles */}
            <FormField
              control={control}
              name="track_by_miles"
              render={({ field }) => (
                <FormItem
                  className={cn("rounded-lg border p-3", trackingError && "border-destructive")}
                >
                  <div className="flex items-center justify-between">
                    <FormLabel className="cursor-pointer">Track by miles</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </div>
                  {trackByMiles ? (
                    <div className="mt-3 space-y-3">
                      <FormField
                        control={control}
                        name="next_due_miles"
                        render={({ field: f }) => (
                          <FormItem>
                            <FormLabel>Next due (mi)</FormLabel>
                            <FormControl>
                              <Input inputMode="numeric" placeholder="e.g. 150000" {...f} />
                            </FormControl>
                            {/* One figure cannot fit several odometers — empty
                                means "each vehicle's odometer + interval". */}
                            <FormDescription className="text-[11px] leading-tight">
                              Leave empty to count from each vehicle&apos;s current odometer plus
                              the interval.
                            </FormDescription>
                            <FieldError />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 items-start gap-3">
                        <FormField
                          control={control}
                          name="odometer_interval_miles"
                          render={({ field: f }) => (
                            <FormItem>
                              <FormLabel>
                                Interval (mi)
                                {isRecurring ? <span className="text-destructive"> *</span> : null}
                              </FormLabel>
                              <FormControl>
                                <Input inputMode="numeric" placeholder="e.g. 25000" {...f} />
                              </FormControl>
                              <FieldError />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={control}
                          name="miles_advance_notice"
                          render={({ field: f }) => (
                            <FormItem>
                              <FormLabel>Advance notice (mi)</FormLabel>
                              <FormControl>
                                <Input inputMode="numeric" placeholder="e.g. 1000" {...f} />
                              </FormControl>
                              <FieldError />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  ) : null}
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={control}
            name="is_recurring"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-3">
                <FormLabel className="cursor-pointer">Recurring</FormLabel>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Note</FormLabel>
                <FormControl>
                  <Textarea rows={3} placeholder="Optional note" {...field} />
                </FormControl>
                <FieldError />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
            Cancel
          </Button>
          <Button type="submit" disabled={isBusy} className="flex-1">
            {isBusy ? (
              <>
                <Spinner className="mr-2" />
                Saving...
              </>
            ) : (
              "Create Maintenance"
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
