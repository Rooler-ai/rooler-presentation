"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AssetVehicleKind, type AssetTypeRead } from "@/shared/api/generated/models";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";

import {
  useCreateAssetTypeMutation,
  useUpdateAssetTypeMutation,
} from "../hooks/use-asset-type-mutations";
import { ASSET_VEHICLE_KIND_LABELS } from "../model/labels";

/**
 * An asset type is the organization's (`AssetTypeCreate` carries no
 * `company_uuid` since 2026-11-05): one catalogue for every company, so the
 * form has no company field — the asset picks its company when it is added.
 */
const assetTypeFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  applies_to: z.enum([AssetVehicleKind.truck, AssetVehicleKind.trailer, AssetVehicleKind.both]),
  is_active: z.boolean(),
  display_order: z.coerce.number<number>().int().min(0),
});

type AssetTypeFormValues = z.infer<typeof assetTypeFormSchema>;

const EMPTY_FORM: AssetTypeFormValues = {
  name: "",
  applies_to: AssetVehicleKind.both,
  is_active: true,
  display_order: 0,
};

export interface AssetTypeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Set to edit; omit/null to create. */
  assetType?: AssetTypeRead | null;
}

export function AssetTypeFormDialog({ open, onOpenChange, assetType }: AssetTypeFormDialogProps) {
  const isEdit = Boolean(assetType);
  const createMutation = useCreateAssetTypeMutation();
  const updateMutation = useUpdateAssetTypeMutation();
  const isPending = isEdit ? updateMutation.isPending : createMutation.isPending;

  const form = useForm<AssetTypeFormValues>({
    resolver: zodResolver(assetTypeFormSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      assetType
        ? {
            name: assetType.name,
            applies_to: assetType.applies_to,
            is_active: assetType.is_active,
            display_order: assetType.display_order,
          }
        : EMPTY_FORM,
    );
  }, [open, assetType, form]);

  const onSubmit = (values: AssetTypeFormValues) => {
    if (isEdit && assetType) {
      updateMutation.mutate(
        { uuid: assetType.uuid, data: values },
        {
          onSuccess: () => {
            showSuccessToast("Asset type updated");
            onOpenChange(false);
          },
          onError: (error) => showApiErrorToast(error),
        },
      );
      return;
    }

    createMutation.mutate(values, {
      onSuccess: () => {
        showSuccessToast("Asset type created");
        onOpenChange(false);
      },
      onError: (error) => showApiErrorToast(error),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-[420px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit asset type" : "New asset type"}
          </DialogTitle>
          <DialogClose className="cursor-pointer text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            id="asset-type-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4 p-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input autoFocus maxLength={255} placeholder="e.g. Reefer unit" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="applies_to"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Applies to</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(
                        [
                          AssetVehicleKind.truck,
                          AssetVehicleKind.trailer,
                          AssetVehicleKind.both,
                        ] as const
                      ).map((kind) => (
                        <SelectItem key={kind} value={kind}>
                          {ASSET_VEHICLE_KIND_LABELS[kind]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="display_order"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display order</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={1} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="space-y-0">
                  <div className="flex h-[50px] items-center justify-between rounded-xl border border-line bg-surface px-3">
                    <Label
                      htmlFor="asset-type-active"
                      className="cursor-pointer text-sm font-medium text-label"
                    >
                      Active
                    </Label>
                    <FormControl>
                      <Switch
                        id="asset-type-active"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </div>
                </FormItem>
              )}
            />
          </form>
        </Form>

        <div className="flex justify-end gap-2 p-4">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label transition-colors hover:bg-surface-secondary disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="asset-type-form"
            disabled={isPending}
            className="h-9 w-25 rounded-xl bg-primary text-sm font-medium text-white transition-colors hover:bg-primary/75 disabled:opacity-60"
          >
            {isEdit ? (isPending ? "Saving…" : "Save") : isPending ? "Creating…" : "Create"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
