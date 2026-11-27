"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { AssetVehicleKind, InventoryAssetRead } from "@/shared/api/generated/models";
import {
  companyUuidSchema,
  useResetOnCompanyChange,
  useSingleCompanyId,
  withCompanyUuid,
} from "@/shared/tenancy";
import { useUploadFiles } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  CompanyField,
  UploadDropzone,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { EditEntityField, EditTextField } from "@/shared/ui/edit-fields";
import { FormModal, FormModalFooter } from "@/shared/ui/form-modal";
import { IconShare01 } from "@/shared/ui/icons";

import { useUploadAssetFilesMutation } from "../hooks/use-asset-files";
import {
  useCreateInventoryAssetMutation,
  useUpdateInventoryAssetMutation,
} from "../hooks/use-inventory-asset-mutations";
import { ASSET_FILES_ACCEPT } from "../model/asset-files";

/** The most identical pieces one Add creates at a time (one row per piece, the backend's model). */
export const MAX_PIECES_PER_ADD = 50;

const moneyString = z
  .string()
  .trim()
  .regex(/^\d*\.?\d*$/, "Numbers only")
  .optional();

/**
 * `company_uuid` — whose stock a NEW asset is (`InventoryAssetCreate`; the
 * asset types themselves are the organization's). Under several selected
 * companies an empty company is organization stock any company can draw
 * from; with a truck named, the backend takes the truck's company. Never
 * sent on edit, which doesn't move an asset.
 */
const inventoryAssetFormSchema = z
  .object({
    company_uuid: companyUuidSchema(false),
    asset_type_uuid: z.string().min(1, "Pick the type"),
    name: z.string().trim().min(1, "Name is required").max(255),
    /** How many identical pieces to add — the frame's "Item" (6804:87760); one row each. */
    quantity: z
      .string()
      .trim()
      .regex(/^\d*$/, "Whole numbers only")
      .refine((value) => value === "" || Number(value) >= 1, "At least 1")
      .refine(
        (value) => value === "" || Number(value) <= MAX_PIECES_PER_ADD,
        `Up to ${MAX_PIECES_PER_ADD} at a time`,
      ),
    amount: moneyString,
    reference: z.string().trim().max(255).optional(),
    site_uuid: z.string().nullable(),
  })
  .superRefine((values, ctx) => {
    // A serial belongs to one piece: several pieces with the same reference would be wrong.
    if (Number(values.quantity || 1) > 1 && values.reference) {
      ctx.addIssue({
        code: "custom",
        path: ["reference"],
        message: "One reference per piece — add pieces with a serial one at a time",
      });
    }
  });

type InventoryAssetFormValues = z.infer<typeof inventoryAssetFormSchema>;

const EMPTY_FORM: InventoryAssetFormValues = {
  company_uuid: "",
  asset_type_uuid: "",
  name: "",
  quantity: "1",
  amount: "",
  reference: "",
  site_uuid: null,
};

const orNull = (value: string | undefined): string | null =>
  value && value.trim() ? value.trim() : null;

export interface InventoryAssetFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Set to edit; omit/null to create. */
  asset?: InventoryAssetRead | null;
  /** The truck tab's "Add asset": the new piece goes straight onto this truck (a give-out). */
  defaultTruckUuid?: string;
  /**
   * The type page's "Add asset": the type is the page's, so the picker is
   * replaced by its name (`defaultAssetTypeName`).
   */
  defaultAssetTypeUuid?: string;
  defaultAssetTypeName?: string | null;
  defaultAppliesTo?: AssetVehicleKind | null;
}

/**
 * Add / edit an asset (Figma 6804:87753, the 440px modal): name, type, how
 * many identical pieces and their unit price, the reference, and — the
 * backend's stock model — the warehouse (an active yard or shop site) the
 * pieces sit at. Several pieces are several rows, created one after another.
 * A new asset sits in stock unless the dialog came from a truck's tab, where
 * it goes straight onto the truck. Edit changes the details and, while the
 * asset is in stock, its warehouse — never the holder: that is Assign / Move
 * / Return. The frame's file drop takes a new asset's photo and receipt
 * (BAC-521, ask 4): the files go up once the piece exists — pictures to its
 * Photos (the first is its picture), a PDF to Receipts — for one piece at a
 * time; an existing asset's files live on its page.
 */
export function InventoryAssetFormDialog({
  open,
  onOpenChange,
  asset,
  defaultTruckUuid,
  defaultAssetTypeUuid,
  defaultAssetTypeName,
  defaultAppliesTo,
}: InventoryAssetFormDialogProps) {
  const formId = useId();
  const isEdit = Boolean(asset);
  const createMutation = useCreateInventoryAssetMutation();
  const updateMutation = useUpdateInventoryAssetMutation();
  const [isAdding, setIsAdding] = useState(false);
  const isPending = isEdit ? updateMutation.isPending : isAdding;

  const singleCompanyId = useSingleCompanyId();
  const [appliesTo, setAppliesTo] = useState<AssetVehicleKind | null>(null);
  // The frame's file drop (6804:88250): held here until the asset exists, then
  // uploaded to it. No `onFilesChange`, so `clearFiles` keeps its identity.
  const fileDrop = useUploadFiles({ multiple: true, accept: ASSET_FILES_ACCEPT });
  const { clearFiles } = fileDrop.actions;
  const uploadFiles = useUploadAssetFilesMutation();

  const form = useForm<InventoryAssetFormValues>({
    resolver: zodResolver(inventoryAssetFormSchema),
    defaultValues: EMPTY_FORM,
  });

  // The warehouse picker lists the asset's company's yards and shops — the
  // company picked for a new asset (preset to the one selected company), the
  // asset's own on edit; none for organization stock, which may sit at any.
  const companyUuid = form.watch("company_uuid") || singleCompanyId;
  useResetOnCompanyChange(form, ["site_uuid"], null);
  const siteParams = useMemo(
    () => ({
      role: ["parking", "shop"] as const,
      active: true,
      companyUuid: companyUuid ?? undefined,
    }),
    [companyUuid],
  );

  useEffect(() => {
    if (!open) return;
    setAppliesTo(asset?.asset_type.applies_to ?? defaultAppliesTo ?? null);
    form.reset(
      asset
        ? {
            company_uuid: asset.company?.uuid ?? "",
            asset_type_uuid: asset.asset_type.uuid,
            name: asset.name,
            quantity: "1",
            amount: asset.amount ?? "",
            reference: asset.reference ?? "",
            site_uuid: asset.site?.uuid ?? null,
          }
        : { ...EMPTY_FORM, asset_type_uuid: defaultAssetTypeUuid ?? "" },
    );
    clearFiles();
  }, [open, asset, defaultAssetTypeUuid, defaultAppliesTo, form, clearFiles]);

  // Opened from a type's page: the type is settled, nothing to pick.
  const typeLocked = !isEdit && Boolean(defaultAssetTypeUuid);
  // The warehouse: for stock on the way in (not for a piece going straight
  // onto a truck), and for an asset that sits in stock on edit.
  const showWarehouse = isEdit ? asset?.status === "in_stock" : !defaultTruckUuid;
  const quantity = Number(form.watch("quantity") || 1);
  // A photo and a receipt belong to one piece: several pieces take theirs on
  // their own pages, so the well sleeps and what was picked holds the Add back.
  const pickedFiles = fileDrop.state.files.length;
  const filesNeedOnePiece = quantity > 1;

  const onSubmit = async (values: InventoryAssetFormValues) => {
    const details = {
      asset_type_uuid: values.asset_type_uuid,
      name: values.name,
      amount: orNull(values.amount),
      reference: orNull(values.reference),
    };

    if (isEdit && asset) {
      // PATCH never moves an asset — the holder is the actions' to change
      // (assign / move / return); the warehouse only while it sits in stock.
      const data =
        asset.status === "in_stock" ? { ...details, site_uuid: values.site_uuid } : details;
      updateMutation.mutate(
        { uuid: asset.uuid, data },
        {
          onSuccess: () => {
            showSuccessToast("Asset updated");
            onOpenChange(false);
          },
          onError: (error) => showApiErrorToast(error),
        },
      );
      return;
    }

    // Created straight onto a truck = given out (the warehouse is then moot);
    // otherwise it sits in stock, at the warehouse picked if any.
    const payload = withCompanyUuid(
      {
        ...details,
        truck_uuid: defaultTruckUuid ?? null,
        site_uuid: defaultTruckUuid ? null : values.site_uuid,
      },
      values.company_uuid,
      singleCompanyId,
    );
    const pieces = Math.max(1, Number(values.quantity || 1));
    const files = fileDrop.getValidFiles();
    // The line under the well says why.
    if (pieces > 1 && files.length > 0) return;
    setIsAdding(true);
    let added = 0;
    let createdUuid: string | null = null;
    try {
      for (let i = 0; i < pieces; i += 1) {
        const created = await createMutation.mutateAsync(payload);
        createdUuid ??= created.uuid;
        added += 1;
      }
    } catch (error) {
      if (!setCompanyChoiceError(error, form.setError)) {
        showApiErrorToast(
          error,
          added > 0 ? `Added ${added} of ${pieces}; the rest failed.` : "Couldn't add the asset.",
        );
      }
      setIsAdding(false);
      return;
    }

    // The asset exists either way: a failed upload is said, never a reason to
    // keep the dialog open over a piece that is already in the list.
    if (files.length > 0 && createdUuid) {
      try {
        await uploadFiles.mutateAsync({ assetUuid: createdUuid, files });
        showSuccessToast("Asset added");
      } catch (error) {
        logger.captureException(error, { source: "inventory-assets/add/upload-files" });
        showApiErrorToast(
          error,
          "The asset was added, but its files didn't upload. Add them on the asset's page.",
        );
      }
    } else {
      showSuccessToast(pieces === 1 ? "Asset added" : `${pieces} assets added`);
    }
    setIsAdding(false);
    onOpenChange(false);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
      title={isEdit ? "Edit asset" : "Add asset"}
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={isEdit ? "Save" : pieces(quantity)}
          isPending={isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => {
            event.stopPropagation();
            void form.handleSubmit(onSubmit)(event);
          }}
          noValidate
          className="flex flex-col gap-2"
        >
          {/* An existing asset's photo and files live on its page (the rail, Documents). */}
          {isEdit ? null : (
            <div className="flex flex-col gap-1.5">
              <UploadDropzone
                files={fileDrop}
                disabled={filesNeedOnePiece || isPending}
                title="Drag and drop files here, or click to browse"
                caption="PDF, JPG or PNG"
                captionClassName="leading-5 text-label-tertiary"
                icon={
                  <IconShare01 className="mb-2.5 size-8 text-label-secondary" aria-hidden="true" />
                }
                zoneClassName="h-45 border-label-quaternary bg-surface-card"
              />
              {filesNeedOnePiece ? (
                <p
                  role={pickedFiles > 0 ? "alert" : undefined}
                  className={cn(
                    "text-xs/4 font-medium",
                    pickedFiles > 0 ? "text-destructive" : "text-label-tertiary",
                  )}
                >
                  {pickedFiles > 0
                    ? "Files go on one asset: set Quantity to 1, or remove them and add them on each asset's page."
                    : "Files go on one asset. For several pieces, add them on each asset's page."}
                </p>
              ) : null}
            </div>
          )}

          <EditTextField control={form.control} name="name" label="Name" required />

          {typeLocked ? (
            <div className="flex h-[50px] items-center rounded-xl border border-line bg-surface-secondary px-3 text-sm text-label">
              <span className="mr-2 text-label-secondary">Type</span>
              {defaultAssetTypeName || "This type"}
            </div>
          ) : (
            <EditEntityField
              control={form.control}
              name="asset_type_uuid"
              label="Type"
              entityType="asset_type"
              required
              onSelect={(option) =>
                setAppliesTo(
                  (option as { appliesTo?: AssetVehicleKind | null } | null)?.appliesTo ?? null,
                )
              }
            />
          )}

          {isEdit ? (
            <EditTextField
              control={form.control}
              name="amount"
              label="Unit price"
              inputMode="decimal"
            />
          ) : (
            <div className="flex gap-2">
              <EditTextField
                control={form.control}
                name="quantity"
                label="Quantity"
                inputMode="numeric"
              />
              <EditTextField
                control={form.control}
                name="amount"
                label="Unit price"
                inputMode="decimal"
              />
            </div>
          )}

          <EditTextField control={form.control} name="reference" label="Reference" />

          {showWarehouse ? (
            <EditEntityField
              control={form.control}
              name="site_uuid"
              label="Warehouse"
              entityType="site"
              params={siteParams}
            />
          ) : null}

          {defaultTruckUuid && !isEdit ? (
            <p className="text-xs/4 font-medium text-label-tertiary">
              Goes straight onto this truck — a give-out
              {appliesTo === "trailer"
                ? " (the type is for trailers; the backend will refuse)"
                : ""}
              .
            </p>
          ) : null}

          {/* Edit never moves an asset; a truck tab's "Add asset" takes the truck's company. */}
          {isEdit || defaultTruckUuid ? null : (
            <CompanyField
              description="Leave empty for organization stock any company can draw from."
              disabled={isPending}
            />
          )}
        </form>
      </Form>
    </FormModal>
  );
}

/** "Add" / "Add 3" — the footer says how many pieces one press creates. */
const pieces = (quantity: number): string =>
  Number.isFinite(quantity) && quantity > 1 ? `Add ${quantity}` : "Add";
