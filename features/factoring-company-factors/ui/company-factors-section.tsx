"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import type { CompanyFactorRead } from "@/shared/api/generated/models";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { useSingleCompanyId } from "@/shared/tenancy";
import { useSelectedCompanies } from "@/entities/user";

import {
  companyFactorFormSchema,
  emptyCompanyFactorFormValues,
  type CompanyFactorFormValues,
} from "../lib/company-factor-form.schema";
import {
  companyFactorReadToFormValues,
  mapCompanyFactorFormValuesToPayload,
} from "../lib/company-factor-form-mappers";
import {
  useCompanyFactorsListQuery,
  useCreateCompanyFactorMutation,
  useUpdateCompanyFactorMutation,
  useDeleteCompanyFactorMutation,
  useSetDefaultCompanyFactorMutation,
  useUploadCompanyFactorLogoMutation,
  useUploadCompanyFactorStampMutation,
  useDeleteCompanyFactorLogoMutation,
  useDeleteCompanyFactorStampMutation,
} from "../hooks";
import { CompanyFactorCard } from "./company-factor-card";
import {
  CompanyFactorFormDrawer,
  EMPTY_PENDING_FACTOR_IMAGES,
  type PendingFactorImages,
} from "./company-factor-form-drawer";

export type CompanyFactorsSectionProps = {
  /** Provider catalog rows from `@features/factoring-providers` — passed by widget to avoid cross-feature imports. */
  providerOptions?: readonly { uuid: string; label: string }[];
};

export const CompanyFactorsSection = ({ providerOptions = [] }: CompanyFactorsSectionProps) => {
  const listQuery = useCompanyFactorsListQuery();
  const createMutation = useCreateCompanyFactorMutation();
  const updateMutation = useUpdateCompanyFactorMutation();
  const deleteMutation = useDeleteCompanyFactorMutation();
  const setDefaultMutation = useSetDefaultCompanyFactorMutation();
  // The page sits under `RequireSingleCompany`, so this is never null here; the
  // card still takes it as a prop because "default" is per company, and a
  // card mounted under several companies must not read one company's default.
  const singleCompanyId = useSingleCompanyId();
  const selectedCompanies = useSelectedCompanies();

  /**
   * Make a factor the ONE selected company's default — what a new AR batch of
   * that company bills through when it names no factor. The backend replaces
   * that company's previous default in the same transaction (other companies
   * keep theirs), so the list refetches rather than patching a single row.
   */
  const handleMakeDefault = useCallback(
    async (row: CompanyFactorRead) => {
      // The card offers the button only under one company; the request always
      // names it (`?company_uuid=`), so the "kept per company" 422 cannot fire.
      if (!singleCompanyId) return;
      const companyName = selectedCompanies.find((c) => c.uuid === singleCompanyId)?.name?.trim();
      try {
        await setDefaultMutation.mutateAsync({
          factorUuid: row.uuid,
          companyUuid: singleCompanyId,
        });
        showSuccessToast(
          companyName
            ? `${row.name} is now the default factor for ${companyName}.`
            : `${row.name} is now the default factor.`,
        );
      } catch (error: unknown) {
        showApiErrorToast(error, "Could not set the default factor");
      }
    },
    [setDefaultMutation, singleCompanyId, selectedCompanies],
  );
  const uploadLogoMutation = useUploadCompanyFactorLogoMutation();
  const uploadStampMutation = useUploadCompanyFactorStampMutation();
  const deleteLogoMutation = useDeleteCompanyFactorLogoMutation();
  const deleteStampMutation = useDeleteCompanyFactorStampMutation();
  /** Which uploaded image the trash overlay asked to remove — drives the ConfirmDialog. */
  const [assetRemoveTarget, setAssetRemoveTarget] = useState<{
    row: CompanyFactorRead;
    kind: "logo" | "stamp";
  } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const canCreate = useCan(PERMISSIONS.COMPANY_FACTOR_CREATE);
  const [editing, setEditing] = useState<CompanyFactorRead | null>(null);
  /** Stamp / Logo files picked in the drawer — uploaded once the row exists. */
  const [pendingImages, setPendingImages] = useState<PendingFactorImages>(
    EMPTY_PENDING_FACTOR_IMAGES,
  );
  const [deleteTarget, setDeleteTarget] = useState<CompanyFactorRead | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetUuid, setUploadTargetUuid] = useState<string | null>(null);

  const form = useForm<CompanyFactorFormValues>({
    resolver: zodResolver(companyFactorFormSchema),
    defaultValues: emptyCompanyFactorFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (!drawerOpen) return;
    form.reset(editing ? companyFactorReadToFormValues(editing) : emptyCompanyFactorFormValues());
  }, [drawerOpen, editing, form]);

  const factors = listQuery.data?.items ?? [];
  // `editing` is the snapshot the drawer opened on; the wells read the live row
  // so a stamp/logo removed while editing disappears from the drawer too.
  const editingRow = editing ? (factors.find((f) => f.uuid === editing.uuid) ?? editing) : null;

  const handleOpenCreate = () => {
    setEditing(null);
    setPendingImages(EMPTY_PENDING_FACTOR_IMAGES);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (row: CompanyFactorRead) => {
    setEditing(row);
    setPendingImages(EMPTY_PENDING_FACTOR_IMAGES);
    setDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    setEditing(null);
    setPendingImages(EMPTY_PENDING_FACTOR_IMAGES);
  };

  /**
   * The images go through their own multipart endpoints, so they follow the
   * row: create/update first, then each picked file. A failed upload leaves
   * the saved row in place and is reported on its own — the card's well takes
   * a retry.
   */
  const uploadPendingImages = async (factorUuid: string) => {
    if (pendingImages.stamp) {
      try {
        await uploadStampMutation.mutateAsync({ factorUuid, stamp: pendingImages.stamp });
      } catch (error: unknown) {
        showApiErrorToast(error, "Could not upload the stamp");
      }
    }
    if (pendingImages.logo) {
      try {
        await uploadLogoMutation.mutateAsync({ factorUuid, logo: pendingImages.logo });
      } catch (error: unknown) {
        showApiErrorToast(error, "Could not upload the logo");
      }
    }
  };

  const handleSubmitForm = form.handleSubmit(async (values) => {
    try {
      const body = mapCompanyFactorFormValuesToPayload(values);
      if (editing) {
        await updateMutation.mutateAsync({
          factorUuid: editing.uuid,
          data: {
            provider_uuid: body.provider_uuid,
            name: body.name,
            street1: body.street1,
            street2: body.street2,
            city: body.city,
            state: body.state,
            zip: body.zip,
            fee: body.fee ?? null,
            contract_expiry_date: body.contract_expiry_date,
          },
        });
        showSuccessToast("Factor updated.");
        await uploadPendingImages(editing.uuid);
      } else {
        const created = await createMutation.mutateAsync({
          name: body.name,
          provider_uuid: body.provider_uuid,
          street1: body.street1,
          street2: body.street2,
          city: body.city,
          state: body.state,
          zip: body.zip,
          fee: body.fee,
          contract_expiry_date: body.contract_expiry_date,
        });
        showSuccessToast("Factor created.");
        await uploadPendingImages(created.factor.uuid);
      }
      handleCloseDrawer();
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not save the factor");
    }
  });

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Factor removed.");
      setDeleteTarget(null);
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not remove the factor");
    }
  };

  const handlePickLogo = (factorUuid: string) => {
    setUploadTargetUuid(factorUuid);
    logoInputRef.current?.click();
  };

  const handlePickStamp = (factorUuid: string) => {
    setUploadTargetUuid(factorUuid);
    stampInputRef.current?.click();
  };

  const handleLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !uploadTargetUuid) return;
    try {
      await uploadLogoMutation.mutateAsync({ factorUuid: uploadTargetUuid, logo: file });
      showSuccessToast("Logo uploaded.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not upload the logo");
    } finally {
      setUploadTargetUuid(null);
    }
  };

  const handleStampFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !uploadTargetUuid) return;
    try {
      await uploadStampMutation.mutateAsync({ factorUuid: uploadTargetUuid, stamp: file });
      showSuccessToast("Stamp uploaded.");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not upload the stamp");
    } finally {
      setUploadTargetUuid(null);
    }
  };

  const handleConfirmRemoveAsset = async () => {
    if (!assetRemoveTarget) return;
    const { row, kind } = assetRemoveTarget;
    try {
      if (kind === "logo") await deleteLogoMutation.mutateAsync(row.uuid);
      else await deleteStampMutation.mutateAsync(row.uuid);
      showSuccessToast(kind === "logo" ? "Logo removed." : "Stamp removed.");
      setAssetRemoveTarget(null);
    } catch (error: unknown) {
      showApiErrorToast(
        error,
        kind === "logo" ? "Could not remove the logo" : "Could not remove the stamp",
      );
    }
  };

  const isSaving =
    createMutation.isPending ||
    updateMutation.isPending ||
    uploadStampMutation.isPending ||
    uploadLogoMutation.isPending;
  const isDeleting = deleteMutation.isPending;
  const isAssetBusy =
    uploadLogoMutation.isPending ||
    uploadStampMutation.isPending ||
    deleteLogoMutation.isPending ||
    deleteStampMutation.isPending;

  const providerSelectDisabled = useMemo(
    () => providerOptions.length === 0,
    [providerOptions.length],
  );

  return (
    <>
      <SettingsSection
        id="factoring-factors"
        title="Factors"
        description="The organization's factoring companies — shared by every company in it."
        action={
          canCreate ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4"
              onClick={handleOpenCreate}
            >
              <IconPlus aria-hidden />
              Add factor
            </Button>
          ) : null
        }
      >
        {listQuery.isLoading ? (
          <div className="flex flex-col gap-2 p-3" aria-busy>
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        ) : listQuery.isError ? (
          <div className="p-3">
            <CompactErrorFallback
              message="Couldn't load the factors."
              onRetry={() => void listQuery.refetch()}
            />
          </div>
        ) : factors.length === 0 ? (
          <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
            No factors yet.{canCreate ? " Add the first one with Add factor." : null}
          </p>
        ) : (
          factors.map((row) => {
            const providerDisplayName = row.provider_uuid
              ? (providerOptions.find((o) => o.uuid === row.provider_uuid)?.label ?? null)
              : null;
            return (
              <CompanyFactorCard
                key={row.uuid}
                factor={row}
                singleCompanyId={singleCompanyId}
                providerDisplayName={providerDisplayName}
                uploadsDisabled={isAssetBusy}
                onEdit={handleOpenEdit}
                onMakeDefault={(factor) => void handleMakeDefault(factor)}
                isSettingDefault={setDefaultMutation.isPending}
                onRemove={setDeleteTarget}
                onPickLogo={handlePickLogo}
                onPickStamp={handlePickStamp}
                onRemoveLogo={(factor) => setAssetRemoveTarget({ row: factor, kind: "logo" })}
                onRemoveStamp={(factor) => setAssetRemoveTarget({ row: factor, kind: "stamp" })}
              />
            );
          })
        )}
      </SettingsSection>

      {/* Outside the section body — its direct children are hairline-divided. */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => void handleLogoFileChange(e)}
      />
      <input
        ref={stampInputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => void handleStampFileChange(e)}
      />

      <CompanyFactorFormDrawer
        open={drawerOpen}
        form={form}
        editing={editingRow}
        isSaving={isSaving}
        providerOptions={providerOptions}
        providerSelectDisabled={providerSelectDisabled}
        images={pendingImages}
        onImagesChange={setPendingImages}
        onRemoveExisting={(kind) => {
          if (editingRow) setAssetRemoveTarget({ row: editingRow, kind });
        }}
        onSubmit={() => void handleSubmitForm()}
        onCancel={handleCloseDrawer}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Remove factor?"
        description={
          <>
            This removes <span className="font-medium">{deleteTarget?.name}</span> from company
            factoring factors.
          </>
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ConfirmDialog
        open={assetRemoveTarget !== null}
        onOpenChange={(open) => !open && setAssetRemoveTarget(null)}
        title={assetRemoveTarget?.kind === "logo" ? "Remove logo?" : "Remove stamp?"}
        description={
          <>
            This removes the {assetRemoveTarget?.kind} from{" "}
            <span className="font-medium">{assetRemoveTarget?.row.name}</span>. You can upload a new
            one afterwards.
          </>
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={deleteLogoMutation.isPending || deleteStampMutation.isPending}
        onConfirm={() => void handleConfirmRemoveAsset()}
      />
    </>
  );
};
