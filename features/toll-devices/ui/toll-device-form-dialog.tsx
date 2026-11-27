"use client";

import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import type { TollDeviceRead, TollProvider } from "@/shared/api/generated/models";
import { getDuplicateNumberError } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
} from "@/shared/ui";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormField, FormItem } from "@/shared/ui/components/form";
import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";

import {
  useCreateTollDeviceMutation,
  useUpdateTollDeviceMutation,
} from "../hooks/use-toll-device-mutations";
import { TOLL_DEVICE_PROVIDER_LABELS, TOLL_DEVICE_STATUS_LABELS } from "../model/labels";

const PROVIDERS = ["bestpass", "prepass"] as const;
const PROVIDER_OPTIONS = PROVIDERS.map((value) => ({
  value,
  label: TOLL_DEVICE_PROVIDER_LABELS[value],
}));
const STATUS_OPTIONS = Object.entries(TOLL_DEVICE_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const formSchema = z.object({
  device_number: z.string().trim().min(1, "Enter the transponder number"),
  provider: z.enum(PROVIDERS),
  nickname: z.string().trim(),
  status: z.string().trim(),
  is_active: z.boolean(),
  billable: z.boolean(),
  // Create-only — mount the tag on a truck straight away, same as `TollDeviceCreate`.
  // Editing an existing device moves it through assign/unassign instead (the
  // detail toolbar's Reassign/Take off), same precedent as fuel cards.
  // `""` = unset, same draft-friendly convention as every other Edit*Field below.
  truck_uuid: z.string(),
  driver_uuid: z.string(),
  assignment_from: z.string(),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_FORM: FormValues = {
  device_number: "",
  provider: "bestpass",
  nickname: "",
  status: "active",
  is_active: true,
  billable: true,
  truck_uuid: "",
  driver_uuid: "",
  assignment_from: "",
};

const toFormValues = (device: TollDeviceRead): FormValues => ({
  device_number: device.device_number,
  provider: device.provider,
  nickname: device.nickname ?? "",
  status: device.status,
  is_active: device.is_active,
  billable: device.billable ?? true,
  // Edit mode never shows the mount fields — moving an existing device goes
  // through assign/unassign — so these stay at their unset default.
  truck_uuid: "",
  driver_uuid: "",
  assignment_from: "",
});

/** 50px switch row (matches the fuel card form's row, Figma 1083:64375). */
function SwitchRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  return (
    <div className="flex h-[50px] flex-1 items-center justify-between rounded-xl border border-line bg-surface px-3">
      <Label htmlFor={id} className="cursor-pointer text-sm font-medium text-label">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

const footerButtonClassName =
  "h-9 w-25 rounded-xl text-sm font-medium transition-colors disabled:opacity-60";

export interface TollDeviceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit an existing device; omit for create mode. */
  device?: TollDeviceRead | null;
}

/**
 * Add / edit a transponder (design-refresh shell, matching the fuel card
 * form dialog minus the card-face preview — a transponder has no face to
 * show). The number and provider lock once created: `TollDeviceUpdate`
 * doesn't accept either, so editing them would silently discard the change.
 */
export function TollDeviceFormDialog({ open, onOpenChange, device }: TollDeviceFormDialogProps) {
  const isEdit = Boolean(device);
  const createMutation = useCreateTollDeviceMutation();
  const updateMutation = useUpdateTollDeviceMutation();
  const isPending = isEdit ? updateMutation.isPending : createMutation.isPending;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_FORM,
  });
  // The tag is organization-wide, but the driver riding with it works for the
  // truck's company: once a truck is picked, the driver list is that company's
  // (the same rule as the assign dialog).
  const [truckCompanyUuid, setTruckCompanyUuid] = useState<string | null>(null);

  // Reseed whenever the dialog opens — blank for create, from the row being
  // edited otherwise, so reopening never carries the previous device's values.
  useEffect(() => {
    if (!open) return;
    form.reset(device ? toFormValues(device) : EMPTY_FORM);
    setTruckCompanyUuid(null);
  }, [open, device, form]);

  const onSubmit = (values: FormValues) => {
    if (device) {
      updateMutation.mutate(
        {
          deviceUuid: device.uuid,
          data: {
            nickname: values.nickname.trim() || null,
            status: values.status as TollDeviceRead["status"],
            is_active: values.is_active,
            billable: values.billable,
          },
        },
        {
          onSuccess: () => {
            toast.success("Transponder updated");
            onOpenChange(false);
          },
          onError: (error) => showApiErrorToast(error, "Failed to save the transponder"),
        },
      );
      return;
    }

    createMutation.mutate(
      {
        device_number: values.device_number.trim(),
        provider: values.provider as TollProvider,
        nickname: values.nickname.trim() || null,
        status: values.status as TollDeviceRead["status"],
        is_active: values.is_active,
        billable: values.billable,
        truck_uuid: values.truck_uuid || null,
        driver_uuid: values.truck_uuid ? values.driver_uuid || null : null,
        assignment_from: values.truck_uuid ? values.assignment_from || null : null,
      },
      {
        onSuccess: () => {
          toast.success("Transponder added");
          form.reset(EMPTY_FORM);
          onOpenChange(false);
        },
        onError: (error) => {
          // Transponder numbers are unique across the organization: a number
          // another company already carries is a structured 409 on the field.
          const duplicate = getDuplicateNumberError(error);
          if (duplicate?.field === "device_number") {
            form.setError("device_number", { message: duplicate.message });
            return;
          }
          showApiErrorToast(error, "Failed to save the transponder");
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-h-[90vh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-[520px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit transponder" : "Add transponder"}
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            id="toll-device-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-2 p-4"
            noValidate
          >
            <div className="flex gap-2">
              <EditTextField
                control={form.control}
                name="device_number"
                label="Transponder number"
                disabled={isEdit}
              />
              <EditSelectField
                control={form.control}
                name="provider"
                label="Provider"
                options={PROVIDER_OPTIONS}
                disabled={isEdit}
              />
            </div>

            <div className="flex gap-2">
              <EditTextField control={form.control} name="nickname" label="Nickname" />
              {isEdit ? (
                <EditSelectField
                  control={form.control}
                  name="status"
                  label="Status"
                  options={STATUS_OPTIONS}
                />
              ) : null}
            </div>

            <div className="flex gap-2">
              <FormField
                control={form.control}
                name="billable"
                render={({ field }) => (
                  <FormItem className="flex-1 space-y-0">
                    <SwitchRow
                      id="toll-device-billable"
                      label="Bill the driver"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem className="flex-1 space-y-0">
                    <SwitchRow
                      id="toll-device-active"
                      label="Active"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormItem>
                )}
              />
            </div>

            {/* Mount on creation — `TollDeviceCreate` takes the truck/driver/
                date straight away, same as the fuel card form hands a new
                card to a driver or truck in the same call. Optional: leaving
                the truck empty creates an unmounted device. */}
            {!isEdit ? (
              <>
                <EditFieldRow>
                  <EditEntityField
                    control={form.control}
                    name="truck_uuid"
                    label="Truck"
                    entityType="truck"
                    params={{ allowUnavailable: true }}
                    onSelect={(option) => {
                      const next = option?.company?.uuid ?? null;
                      // A driver picked for another company's truck would not fit.
                      if (next !== truckCompanyUuid) form.setValue("driver_uuid", "");
                      setTruckCompanyUuid(next);
                    }}
                  />
                  <EditEntityField
                    control={form.control}
                    name="driver_uuid"
                    label="Driver"
                    entityType="driver"
                    params={{ companyUuid: truckCompanyUuid }}
                  />
                </EditFieldRow>
                <EditDateField
                  control={form.control}
                  name="assignment_from"
                  label="Mounted since"
                />
              </>
            ) : null}
          </form>
        </Form>

        <div className="flex justify-end gap-2 p-4">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={cn(
              footerButtonClassName,
              "border border-line bg-surface text-label hover:bg-surface-secondary",
            )}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="toll-device-form"
            disabled={isPending}
            className={cn(footerButtonClassName, "bg-primary text-white hover:bg-primary/75")}
          >
            {isEdit ? (isPending ? "Saving…" : "Save") : isPending ? "Adding…" : "Add transponder"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
